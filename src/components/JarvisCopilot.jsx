import { useState, useRef, useEffect } from 'react';
import { Bot, Database, Send, Sparkles, Trash2, CheckCircle2, Loader2, PanelRightClose, Settings, Undo2, RefreshCw, History, Eye, Mic, MicOff, Volume2, VolumeX, Paperclip } from 'lucide-react';
import { groupSkillsByTech } from '../skillsTech.js';
import { readFilesAsAttachments, speakText, stopSpeaking, startVoiceDictation, formatResponseToHtml } from '../mediaVoiceUtils.js';

async function parseJsonSafe(res) {
  const raw = await res.text();
  try {
    return raw ? JSON.parse(raw) : {};
  } catch {
    throw new Error(
      `Respuesta no JSON del servidor (HTTP ${res.status}): ${raw.slice(0, 140) || 'cuerpo vacío'}`
    );
  }
}

function computeLineDiff(oldText = '', newText = '') {
  const a = String(oldText || '').split('\n');
  const b = String(newText || '').split('\n');
  const m = a.length;
  const n = b.length;
  if (m * n > 25000) {
    return [
      ...a.map((line) => ({ type: 'del', line })),
      ...b.map((line) => ({ type: 'add', line })),
    ];
  }
  const dp = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? 1 + dp[i + 1][j + 1] : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const out = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      out.push({ type: 'same', line: a[i] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      out.push({ type: 'del', line: a[i] });
      i++;
    } else {
      out.push({ type: 'add', line: b[j] });
      j++;
    }
  }
  while (i < m) out.push({ type: 'del', line: a[i++] });
  while (j < n) out.push({ type: 'add', line: b[j++] });
  return out;
}

export default function JarvisCopilot({
  currentModel,
  activeScope = 'root',
  externalPrompt = null,
  activeTicket = null,
  onSendToQa = null,
  onApplySchema,
  onSaveSchema,
  onPatchesApplied,
  onCollapse,
  onOpenSettings,
}) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [useRag, setUseRag] = useState(true);
  const [aiModels, setAiModels] = useState([]);
  const [selectedModel, setSelectedModel] = useState('');
  const [skillsList, setSkillsList] = useState([]);
  const [customSkills, setCustomSkills] = useState([]);
  const [selectedSkill, setSelectedSkill] = useState('auto');
  const [expertRoles, setExpertRoles] = useState([]);
  const [selectedRole, setSelectedRole] = useState('senior_dev');
  const [loading, setLoading] = useState(false);
  const [applyingIdx, setApplyingIdx] = useState(null);
  const [sendingQaIdx, setSendingQaIdx] = useState(null);
  const [qaSentMap, setQaSentMap] = useState({});
  const [latestSnapshot, setLatestSnapshot] = useState(null);
  const [rollingBackLatest, setRollingBackLatest] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [snapshotsHistory, setSnapshotsHistory] = useState([]);
  const [expandedDiffs, setExpandedDiffs] = useState({});
  const [attachments, setAttachments] = useState([]);
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [speakingIdx, setSpeakingIdx] = useState(null);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState('');
  const endRef = useRef(null);
  const lastExternalPromptIdRef = useRef(null);
  const fileInputRef = useRef(null);
  const recognitionRef = useRef(null);

  const refreshLatestSnapshot = () => {
    fetch('/api/copilot/snapshots')
      .then((r) => r.json())
      .then((d) => {
        setLatestSnapshot(d.latestActive || null);
        if (Array.isArray(d.snapshots)) setSnapshotsHistory(d.snapshots);
      })
      .catch(() => {});
  };

  const openHistoryModal = () => {
    refreshLatestSnapshot();
    setHistoryOpen(true);
  };

  const togglePatchDiff = (msgIdx, patchIdx) => {
    const key = `${msgIdx}_${patchIdx}`;
    setExpandedDiffs((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const loadSkillsCatalog = () => {
    fetch('/api/rag/skills')
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.builtIn)) setSkillsList(d.builtIn);
        if (Array.isArray(d.skills)) setCustomSkills(d.skills.filter((s) => s.activo !== false));
      })
      .catch(() => {});
  };

  useEffect(() => {
    refreshLatestSnapshot();
    loadSkillsCatalog();
    fetch('/api/oraculo/roles')
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.roles)) setExpertRoles(d.roles);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetch('/api/ai/models')
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.models) && d.models.length > 0) {
          setAiModels(d.models);
        }
        if (d.defaultModel) {
          setSelectedModel(d.defaultModel);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  useEffect(() => {
    if (!externalPrompt?.id || !externalPrompt?.text) return;
    if (lastExternalPromptIdRef.current === externalPrompt.id) return;
    lastExternalPromptIdRef.current = externalPrompt.id;
    if (externalPrompt.skillOverride) {
      setSelectedSkill(externalPrompt.skillOverride);
    }
    sendPrompt(externalPrompt.text, externalPrompt.skillOverride, externalPrompt.attachments || null);
  }, [externalPrompt]);

  const handleFilesSelected = async (fileList) => {
    try {
      const added = await readFilesAsAttachments(fileList);
      if (added.length > 0) setAttachments((prev) => [...prev, ...added]);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleToggleDictation = () => {
    if (listening) {
      recognitionRef.current?.stop?.();
      setListening(false);
      return;
    }
    setError('');
    const baseInput = input.trim();
    const rec = startVoiceDictation({
      silenceMs: 2000,
      onResult: (transcript) => {
        setInput(baseInput ? `${baseInput} ${transcript}` : transcript);
      },
      onAutoSend: (transcript) => {
        const full = baseInput ? `${baseInput} ${transcript}` : transcript;
        setInput('');
        setListening(false);
        sendPrompt(full);
      },
      onEnd: () => setListening(false),
      onError: (msg) => setError(msg),
    });
    if (rec) {
      recognitionRef.current = rec;
      setListening(true);
    }
  };

  const handleSpeakMessage = (msgIdx, text) => {
    if (speakingIdx === msgIdx) {
      stopSpeaking();
      setSpeakingIdx(null);
      return;
    }
    speakText(text, {
      onStart: () => setSpeakingIdx(msgIdx),
      onEnd: () => setSpeakingIdx(null),
    });
  };

  const sendPrompt = async (overrideText = null, overrideSkill = null, overrideAttachments = null) => {
    const text = (overrideText ?? input).trim();
    const extraAtts = Array.isArray(overrideAttachments) ? overrideAttachments : [];
    if (!text && attachments.length === 0 && extraAtts.length === 0) return;
    if (loading) return;
    const effectiveText = text || 'Analiza los archivos o imágenes adjuntas y dime qué cambios recomiendas o aplícalos.';
    const skillToUse = overrideSkill || selectedSkill;
    const currentAttachments = overrideAttachments
      ? extraAtts
      : overrideText
      ? []
      : attachments;

    const userMsg = {
      role: 'user',
      text: effectiveText,
      attachmentNames: currentAttachments.map((a) => a.name),
      skillOverride: skillToUse || null,
      attachmentsPayload: currentAttachments,
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    if (!overrideText) {
      setInput('');
      setAttachments([]);
    }
    setLoading(true);
    setError('');

    try {
      const res = await fetch('/api/copilot/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: effectiveText,
          model: selectedModel || undefined,
          skillOverride: skillToUse,
          roleId: selectedRole,
          currentModel,
          activeScope,
          history: messages.map((m) => ({ role: m.role, text: m.text })),
          useRag,
          attachments: currentAttachments.map(({ name, mimeType, dataBase64, textContent }) => ({
            name,
            mimeType,
            dataBase64,
            textContent,
          })),
        }),
      });
      const data = await parseJsonSafe(res);
      if (!res.ok) {
        throw new Error(data.error || 'Error al consultar a Jarvis Copilot');
      }
      const nextMsgs = [
        ...nextHistory,
        {
          role: 'assistant',
          text: data.text,
          schema: data.schema || null,
          plan: data.plan || null,
          applied: false,
          ragSummary: data.ragSummary || null,
          activeRole: data.activeRole || null,
          activeSkills: data.activeSkills || [],
          detectedTech: data.detectedTech || '',
          model: data.model,
          retryMeta: {
            text: effectiveText,
            skill: skillToUse || null,
            attachments: currentAttachments,
          },
        },
      ];
      setMessages(nextMsgs);
      if (autoSpeak && data.text) {
        handleSpeakMessage(nextMsgs.length - 1, data.text);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const applyPlanPatches = async (msgIdx, plan) => {
    if (!plan?.patches?.length || applyingIdx !== null) return;
    setApplyingIdx(msgIdx);
    setError('');
    try {
      const token = localStorage.getItem('omnia_dev_token') || '';
      const res = await fetch('/api/copilot/apply-patches', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          patches: plan.patches,
          activeScope,
          program: currentModel?.coleccion || '',
          summary: plan.summary || '',
        }),
      });
      const data = await parseJsonSafe(res);
      if (!res.ok) throw new Error(data.error || 'Error aplicando parches');
      setMessages((prev) =>
        prev.map((m, i) =>
          i === msgIdx
            ? { ...m, applied: true, rolledBack: false, appliedFiles: data.applied || [], backups: data.backups || [] }
            : m
        )
      );
      refreshLatestSnapshot();
      if (onPatchesApplied) onPatchesApplied(data.applied);
    } catch (err) {
      setError(err.message);
    } finally {
      setApplyingIdx(null);
    }
  };

  const rollbackPlanPatches = async (msgIdx, backups) => {
    if (!backups?.length || applyingIdx !== null) return;
    setApplyingIdx(msgIdx);
    setError('');
    try {
      const res = await fetch('/api/copilot/rollback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ backups }),
      });
      const data = await parseJsonSafe(res);
      if (!res.ok) throw new Error(data.error || 'Error revirtiendo cambio');
      setMessages((prev) =>
        prev.map((m, i) => (i === msgIdx ? { ...m, applied: false, rolledBack: true } : m))
      );
      refreshLatestSnapshot();
      if (onPatchesApplied) onPatchesApplied(data.restored);
    } catch (err) {
      setError(err.message);
    } finally {
      setApplyingIdx(null);
    }
  };

  const rollbackLatestSnapshot = async (targetSnapshotId = null) => {
    const snapId = targetSnapshotId || latestSnapshot?.id;
    if (!snapId || rollingBackLatest || applyingIdx !== null) return;
    setRollingBackLatest(true);
    setError('');
    try {
      const res = await fetch('/api/copilot/rollback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ snapshotId: snapId }),
      });
      const data = await parseJsonSafe(res);
      if (!res.ok) throw new Error(data.error || 'Error revirtiendo último cambio');
      refreshLatestSnapshot();
      if (onPatchesApplied) onPatchesApplied(data.restored);
    } catch (err) {
      setError(err.message);
    } finally {
      setRollingBackLatest(false);
    }
  };

  const handleReapplySkill = () => {
    if (loading) return;
    loadSkillsCatalog();
    const lastUserMsg = [...messages].reverse().find((m) => m.role === 'user');
    if (lastUserMsg?.text) {
      sendPrompt(lastUserMsg.text, selectedSkill);
      return;
    }
    const prog = currentModel?.coleccion || 'el programa activo';
    const chosen = [...skillsList, ...customSkills].find((s) => s.id === selectedSkill);
    const skillLabel = chosen ? `"${chosen.name || chosen.titulo}"` : 'los skills correspondientes a su tecnología';
    sendPrompt(`Aplica ${skillLabel} sobre ${prog} y genera el análisis o plan correspondiente.`, selectedSkill);
  };

  const hasModel = Boolean(currentModel?.coleccion && currentModel?.fields?.length);

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/70 flex flex-col lg:absolute lg:inset-0 h-[650px] lg:h-auto overflow-hidden">
      <div className="px-4 py-3 border-b border-slate-800 flex flex-col gap-2.5 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-sky-500/15 border border-sky-400/30 flex items-center justify-center text-sky-400 shrink-0">
              <Bot className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-100 truncate">Jarvis Copilot (Forms + RAG)</div>
              <div className="text-[11px] text-slate-400 truncate">
                {hasModel
                  ? `Contexto: ${currentModel.coleccion} (${currentModel.fields.length} campos)`
                  : 'Modo creación de nuevo esquema'}
              </div>
            </div>
          </div>
          {onCollapse && (
            <button
              type="button"
              onClick={onCollapse}
              title="Ocultar panel de Jarvis Copilot"
              className="p-1.5 rounded-lg border border-slate-700 bg-slate-800/70 text-slate-400 hover:text-slate-200 cursor-pointer shrink-0"
            >
              <PanelRightClose className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {expertRoles.length > 0 && (
          <div className="w-full">
            <select
              value={selectedRole}
              onChange={(e) => setSelectedRole(e.target.value)}
              title="Perfil de especialidad para Jarvis"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-[11px] text-emerald-300 font-medium"
            >
              {expertRoles.map((r) => (
                <option key={r.id} value={r.id}>
                  Perfil: {r.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="flex items-center gap-1.5 flex-wrap">
          {(skillsList.length > 0 || customSkills.length > 0) && (
            <div className="inline-flex items-center gap-1">
              <select
                value={selectedSkill}
                onChange={(e) => setSelectedSkill(e.target.value)}
                title="Skill por tecnología para Jarvis (Auto detecta según el programa activo)"
                className="max-w-[155px] rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] text-violet-300 truncate"
              >
                <option value="auto">Skill: Auto (tech)</option>
                {groupSkillsByTech(skillsList, customSkills).map((grp) => (
                  <optgroup key={grp.tech} label={grp.label}>
                    {grp.items.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.label}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
              <button
                type="button"
                onClick={handleReapplySkill}
                disabled={loading}
                title="Reaplicar el skill seleccionado (o recargar skills) sobre la última consulta o el programa activo"
                className="px-2 py-1 rounded-lg border border-violet-500/40 bg-violet-500/10 hover:bg-violet-500/20 text-violet-300 text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
                Reaplicar
              </button>
            </div>
          )}
          {aiModels.length > 0 && (
            <select
              value={selectedModel}
              onChange={(e) => setSelectedModel(e.target.value)}
              title="Modelo de IA para Jarvis"
              className="max-w-[165px] rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] font-mono text-sky-300 truncate"
            >
              {aiModels.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.id}
                </option>
              ))}
            </select>
          )}
          {latestSnapshot && (
            <button
              type="button"
              onClick={() => rollbackLatestSnapshot()}
              disabled={rollingBackLatest || applyingIdx !== null}
              title={`Deshacer último cambio: ${latestSnapshot.summary || latestSnapshot.id}`}
              className="px-2 py-1 rounded-lg border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
            >
              {rollingBackLatest ? <Loader2 className="w-3 h-3 animate-spin" /> : <Undo2 className="w-3 h-3" />}
              Deshacer
            </button>
          )}
          <button
            type="button"
            onClick={openHistoryModal}
            title="Ver bitácora de cambios y snapshots"
            className="p-1.5 rounded-lg border border-slate-700 bg-slate-800/70 text-slate-300 hover:text-sky-300 hover:border-sky-500/40 cursor-pointer"
          >
            <History className="w-3.5 h-3.5" />
          </button>
          {onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              title="Configuración de rutas, SSH y publicación"
              className="p-1.5 rounded-lg border border-slate-700 bg-slate-800/70 text-slate-300 hover:text-sky-300 hover:border-sky-500/40 cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setUseRag((v) => !v)}
            title="Activar/desactivar contexto Oráculo RAG (acsel + schemas + Atlas)"
            className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              useRag
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                : 'border-slate-700 bg-slate-800 text-slate-400'
            }`}
          >
            <Database className="w-3 h-3" />
            RAG {useRag ? 'ON' : 'OFF'}
          </button>
          <button
            type="button"
            onClick={() => {
              if (autoSpeak) stopSpeaking();
              setAutoSpeak((v) => !v);
            }}
            title="Activar/desactivar lectura automática en voz alta (Text-to-Voice)"
            className={`px-2 py-1 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer transition-colors ${
              autoSpeak
                ? 'border-sky-500/40 bg-sky-500/15 text-sky-300'
                : 'border-slate-700 bg-slate-800 text-slate-400'
            }`}
          >
            {autoSpeak ? <Volume2 className="w-3 h-3" /> : <VolumeX className="w-3 h-3" />}
            Voz
          </button>
          <button
            type="button"
            onClick={() => {
              setMessages([]);
              setError('');
            }}
            title="Limpiar conversación"
            className="p-1.5 rounded-lg border border-slate-700 bg-slate-800/70 text-slate-400 hover:text-slate-200 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3 text-xs">
        {messages.length === 0 && (
          <div className="p-4 rounded-xl border border-slate-800 bg-slate-950/60 space-y-2.5 text-slate-300">
            <div className="flex items-center gap-1.5 font-semibold text-sky-300">
              <Sparkles className="w-4 h-4" />
              <span>Copiloto Empoderado con Oráculo RAG</span>
            </div>
            <p className="text-slate-400 leading-relaxed">
              {hasModel
                ? `Tengo cargado "${currentModel.plural || currentModel.coleccion}" (BD developer) y acceso al RAG de acsel, developer, backends Node.js/.NET y Atlas /forms/. Pídeme editar campos, revisar endpoints o diseñar programas nuevos.`
                : 'Cuéntame qué formulario o programa necesitas diseñar o qué endpoint Node.js/.NET quieres mantener, y usaré el contexto real de acsel, developer y los fuentes.'}
            </p>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {[
                'Analiza este modelo y sugiere mejoras con campos reales de acsel',
                'Agrega un campo calculado con fórmula y una regla showIf',
                'Crea un esquema maestro-detalle con rollup',
              ].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => sendPrompt(s)}
                  className="px-2.5 py-1 rounded-lg border border-slate-700 bg-slate-900 hover:border-sky-500/50 text-[11px] text-slate-300 cursor-pointer text-left"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m, idx) => (
          <div
            key={idx}
            className={`p-3 rounded-xl border ${
              m.role === 'user'
                ? 'border-sky-500/30 bg-sky-500/10 ml-6'
                : 'border-slate-800 bg-slate-950/70 mr-2'
            }`}
          >
            <div className="text-[11px] font-semibold mb-1 text-slate-400 flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span>{m.role === 'user' ? 'Tú' : `Jarvis${m.model ? ` (${m.model})` : ''}`}</span>
                {m.activeRole && (
                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[10px] font-medium">
                    {m.activeRole.short || m.activeRole.name}
                  </span>
                )}
                {m.activeSkills?.length > 0 && m.activeSkills.map((sk) => (
                  <span
                    key={sk.id}
                    className="px-1.5 py-0.5 rounded bg-violet-500/15 border border-violet-500/30 text-violet-300 text-[10px] font-medium"
                  >
                    {sk.name}
                  </span>
                ))}
              </div>
              {m.role === 'assistant' && (
                <button
                  type="button"
                  onClick={() => handleSpeakMessage(idx, m.text)}
                  title={speakingIdx === idx ? 'Detener lectura' : 'Escuchar respuesta en voz alta'}
                  className="px-1.5 py-0.5 rounded border border-slate-700 bg-slate-900 hover:border-sky-500/40 text-slate-300 text-[10px] inline-flex items-center gap-1 cursor-pointer"
                >
                  {speakingIdx === idx ? <VolumeX className="w-3 h-3 text-rose-400" /> : <Volume2 className="w-3 h-3 text-sky-300" />}
                  {speakingIdx === idx ? 'Detener' : 'Escuchar'}
                </button>
              )}
              {(m.role === 'user' || m.retryMeta) && (
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    const meta = m.retryMeta || {
                      text: m.text,
                      skill: m.skillOverride || null,
                      attachments: m.attachmentsPayload || [],
                    };
                    sendPrompt(meta.text, meta.skill, meta.attachments);
                  }}
                  title="Reintentar esta consulta en Oráculo"
                  className="px-1.5 py-0.5 rounded border border-slate-700 bg-slate-900 hover:border-amber-500/40 text-amber-300 text-[10px] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
                  Reintentar
                </button>
              )}
              {m.ragSummary && (
                <span className="text-[10px] text-emerald-400 font-mono">
                  RAG: {m.ragSummary.coleccionesAcsel} acsel · {m.ragSummary.nodeFiles} node · {m.ragSummary.dotnetFiles} .net
                  {m.ragSummary.verifiedOk ? ' · Verificado ✓' : ''}
                </span>
              )}
            </div>
            {m.role === 'assistant' ? (
              <div
                className="text-slate-200 leading-relaxed space-y-1"
                dangerouslySetInnerHTML={{
                  __html: formatResponseToHtml(
                    (m.plan || m.schema) ? m.text.replace(/```(?:json)?[\s\S]*?```/gi, '').trim() : m.text
                  ),
                }}
              />
            ) : (
              <div className="whitespace-pre-wrap text-slate-200 leading-relaxed">{m.text}</div>
            )}
            {m.attachmentNames?.length > 0 && (
              <div className="mt-1.5 flex flex-wrap gap-1">
                {m.attachmentNames.map((n, aIdx) => (
                  <span key={aIdx} className="px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-500/30 text-sky-300 text-[10px] font-mono">
                    📎 {n}
                  </span>
                ))}
              </div>
            )}

            {m.plan && (
              <div className="mt-3 p-3 rounded-xl border border-amber-500/40 bg-slate-900 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-amber-300">
                    Plan de Cambio ({m.plan.patches?.length || 0} archivos)
                  </span>
                  {m.applied && (
                    <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-semibold">
                      Aplicado ✓
                    </span>
                  )}
                  {m.rolledBack && (
                    <span className="px-2 py-0.5 rounded bg-sky-500/20 text-sky-300 text-[10px] font-semibold">
                      Revertido ↺
                    </span>
                  )}
                </div>
                {m.plan.summary && <p className="text-[11px] text-slate-300">{m.plan.summary}</p>}
                <ul className="space-y-1.5 text-[11px] text-slate-400 font-mono">
                  {(m.plan.patches || []).map((p, pIdx) => {
                    const diffOpen = Boolean(expandedDiffs[`${idx}_${pIdx}`]);
                    return (
                      <li key={pIdx} className="space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <span>
                            • [{p.target || 'forms'}] {p.file} — {p.description}
                          </span>
                          <button
                            type="button"
                            onClick={() => togglePatchDiff(idx, pIdx)}
                            className="px-1.5 py-0.5 rounded border border-slate-700 bg-slate-950 hover:border-sky-500/40 text-[10px] text-sky-300 inline-flex items-center gap-1 shrink-0 cursor-pointer"
                          >
                            <Eye className="w-3 h-3" />
                            {diffOpen ? 'Ocultar Diff' : 'Ver Diff'}
                          </button>
                        </div>
                        {diffOpen && (() => {
                          const diffLines = computeLineDiff(p.search, p.replace);
                          const addedCount = diffLines.filter((d) => d.type === 'add').length;
                          const delCount = diffLines.filter((d) => d.type === 'del').length;
                          return (
                            <div className="rounded-lg border border-slate-800 bg-slate-950 p-2 text-[10px] overflow-x-auto space-y-1.5">
                              <div className="flex items-center justify-between text-[10px] border-b border-slate-800 pb-1">
                                <span className="text-slate-400 font-semibold">Cambios detectados</span>
                                <span className="font-mono">
                                  <span className="text-emerald-400 mr-2">+{addedCount}</span>
                                  <span className="text-rose-400">-{delCount}</span>
                                </span>
                              </div>
                              <div className="font-mono leading-relaxed">
                                {diffLines.map((d, lIdx) => (
                                  <div
                                    key={lIdx}
                                    className={`px-1.5 whitespace-pre-wrap rounded-xs ${
                                      d.type === 'add'
                                        ? 'bg-emerald-500/20 text-emerald-200 border-l-2 border-emerald-400'
                                        : d.type === 'del'
                                        ? 'bg-rose-500/20 text-rose-200 border-l-2 border-rose-400 line-through decoration-rose-400/60'
                                        : 'text-slate-400'
                                    }`}
                                  >
                                    {d.type === 'add' ? '+ ' : d.type === 'del' ? '- ' : '  '}
                                    {d.line}
                                  </div>
                                ))}
                              </div>
                            </div>
                          );
                        })()}
                      </li>
                    );
                  })}
                </ul>
                {!m.applied ? (
                  <button
                    type="button"
                    disabled={applyingIdx === idx}
                    onClick={() => applyPlanPatches(idx, m.plan)}
                    className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-[11px] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {applyingIdx === idx ? 'Aplicando...' : 'Confirmar y Aplicar Cambios'}
                  </button>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    {m.backups?.length > 0 && (
                      <button
                        type="button"
                        disabled={applyingIdx === idx}
                        onClick={() => rollbackPlanPatches(idx, m.backups)}
                        className="px-3 py-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 hover:bg-amber-500/25 disabled:opacity-50 text-amber-300 font-semibold text-[11px] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Undo2 className="w-3.5 h-3.5" />
                        {applyingIdx === idx ? 'Revirtiendo...' : 'Deshacer (Restaurar copia)'}
                      </button>
                    )}
                    {activeTicket && onSendToQa && (
                      <button
                        type="button"
                        disabled={sendingQaIdx === idx || Boolean(qaSentMap[idx])}
                        onClick={async () => {
                          setSendingQaIdx(idx);
                          setError('');
                          try {
                            const info = await onSendToQa(activeTicket);
                            setQaSentMap((prev) => ({
                              ...prev,
                              [idx]: info?.qaVersion || 'QA',
                            }));
                          } catch (err) {
                            setError(err.message || 'No se pudo enviar a Pruebas (QA).');
                          } finally {
                            setSendingQaIdx(null);
                          }
                        }}
                        className="px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-60 text-slate-950 font-semibold text-[11px] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {sendingQaIdx === idx
                          ? 'Enviando a QA...'
                          : qaSentMap[idx]
                          ? `Enviado a QA (${qaSentMap[idx]}) ✓`
                          : 'Enviar a Pruebas (QA)'}
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {m.schema && (
              <div className="mt-3 p-3 rounded-xl border border-sky-500/40 bg-slate-900 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-sky-300">
                    Esquema propuesto: {m.schema.plural || m.schema.coleccion}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-sky-500/20 text-sky-300 font-mono text-[10px]">
                    {m.schema.fields?.length || 0} campos
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onApplySchema(m.schema)}
                    className="px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Aplicar al Diseñador
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onApplySchema(m.schema);
                      onSaveSchema(m.schema);
                    }}
                    className="px-3 py-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 font-semibold text-[11px] cursor-pointer"
                  >
                    Aplicar y Guardar en BD developer
                  </button>
                </div>
              </div>
            )}
          </div>
        ))}

        {loading && (
          <div className="p-3 rounded-xl border border-slate-800 bg-slate-950/70 flex items-center gap-2 text-slate-400">
            <Loader2 className="w-4 h-4 animate-spin text-sky-400" />
            <span>Jarvis está consultando Oráculo RAG y diseñando...</span>
          </div>
        )}

        {error && (
          <div className="p-3 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-300">
            {error}
          </div>
        )}
        <div ref={endRef} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendPrompt();
        }}
        className="p-3 border-t border-slate-800 space-y-2 shrink-0"
      >
        {attachments.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {attachments.map((att) => (
              <div
                key={att.id}
                className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border border-slate-700 bg-slate-950 text-[11px] text-slate-200"
              >
                {att.previewUrl && (
                  <img src={att.previewUrl} alt={att.name} className="w-5 h-5 rounded object-cover" />
                )}
                <span className="max-w-[140px] truncate font-mono">{att.name}</span>
                <button
                  type="button"
                  onClick={() => setAttachments((prev) => prev.filter((a) => a.id !== att.id))}
                  className="text-slate-400 hover:text-rose-400 cursor-pointer"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        )}
        <div className="flex items-end gap-1.5">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.length) handleFilesSelected(e.target.files);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Adjuntar archivos o imágenes (también puedes pegar capturas con Ctrl/Cmd+V)"
            className="p-2.5 rounded-xl border border-slate-700 bg-slate-800/80 hover:border-sky-500/40 text-slate-300 hover:text-sky-300 cursor-pointer shrink-0"
          >
            <Paperclip className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleToggleDictation}
            title={listening ? 'Detener dictado' : 'Dictar por voz (Voice-to-Text)'}
            className={`p-2.5 rounded-xl border cursor-pointer shrink-0 transition-colors ${
              listening
                ? 'border-rose-500/60 bg-rose-500/20 text-rose-300 animate-pulse'
                : 'border-slate-700 bg-slate-800/80 hover:border-sky-500/40 text-slate-300 hover:text-sky-300'
            }`}
          >
            {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>
          <textarea
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onPaste={(e) => {
              const items = Array.from(e.clipboardData?.items || []);
              const files = items.filter((it) => it.kind === 'file').map((it) => it.getAsFile()).filter(Boolean);
              if (files.length > 0) {
                e.preventDefault();
                handleFilesSelected(files);
              }
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                sendPrompt();
              }
            }}
            placeholder="Pídele a Jarvis editar campos, o pega/adjunta una imagen o archivo... (Shift+Enter nueva línea)"
            className="flex-1 resize-y min-h-[48px] max-h-[160px] rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-sky-500 leading-relaxed"
          />
          <button
            type="submit"
            disabled={loading || (!input.trim() && attachments.length === 0)}
            className="px-3.5 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-40 text-slate-950 font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
            Enviar
          </button>
        </div>
      </form>

      {historyOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-2xl max-h-[80vh] rounded-2xl border border-slate-700 bg-slate-900 p-5 flex flex-col gap-3 text-xs shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-sky-400" />
                <h3 className="text-sm font-semibold text-slate-100">Bitácora de Cambios y Snapshots</h3>
              </div>
              <button
                type="button"
                onClick={() => setHistoryOpen(false)}
                className="text-slate-400 hover:text-slate-200 cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
              {snapshotsHistory.length === 0 ? (
                <div className="py-8 text-center text-slate-400">
                  Aún no hay cambios registrados en la bitácora.
                </div>
              ) : (
                snapshotsHistory.map((snap) => (
                  <div
                    key={snap.id}
                    className={`rounded-xl border p-3 space-y-1.5 ${
                      snap.rolledBack
                        ? 'border-slate-800 bg-slate-950/40 opacity-65'
                        : 'border-slate-700 bg-slate-950/70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                          {new Date(snap.timestamp).toLocaleString()}
                        </span>
                        {snap.program && (
                          <span className="px-2 py-0.5 rounded bg-sky-500/15 border border-sky-500/30 text-sky-300 text-[10px] font-semibold">
                            {snap.program}
                          </span>
                        )}
                        <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 text-[10px] font-mono">
                          {snap.scope || 'root'}
                        </span>
                        {snap.rolledBack ? (
                          <span className="px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300 text-[10px]">
                            Revertido ↺
                          </span>
                        ) : (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 text-[10px]">
                            Aplicado ✓
                          </span>
                        )}
                      </div>
                      {!snap.rolledBack && (
                        <button
                          type="button"
                          disabled={rollingBackLatest}
                          onClick={() => rollbackLatestSnapshot(snap.id)}
                          className="px-2.5 py-1 rounded-lg border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          <Undo2 className="w-3 h-3" />
                          Revertir
                        </button>
                      )}
                    </div>
                    {snap.summary && <p className="text-slate-200">{snap.summary}</p>}
                    <div className="flex flex-wrap gap-1">
                      {(snap.files || []).map((f) => (
                        <span
                          key={f.backupId}
                          className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-[10px] font-mono text-slate-400"
                        >
                          [{f.target}] {f.relFile}
                        </span>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
