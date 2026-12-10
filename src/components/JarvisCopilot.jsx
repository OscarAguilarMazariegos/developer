import { useState, useRef, useEffect } from 'react';
import { Bot, Database, Send, Sparkles, Trash2, CheckCircle2, Loader2, PanelRightClose, Settings, Undo2 } from 'lucide-react';

export default function JarvisCopilot({ currentModel, activeScope = 'root', onApplySchema, onSaveSchema, onPatchesApplied, onCollapse, onOpenSettings }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [useRag, setUseRag] = useState(true);
  const [aiModels, setAiModels] = useState([]);
  const [selectedModel, setSelectedModel] = useState('');
  const [loading, setLoading] = useState(false);
  const [applyingIdx, setApplyingIdx] = useState(null);
  const [error, setError] = useState('');
  const endRef = useRef(null);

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

  const sendPrompt = async (overrideText = null) => {
    const text = (overrideText ?? input).trim();
    if (!text || loading) return;

    const userMsg = { role: 'user', text };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    if (!overrideText) setInput('');
    setLoading(true);
    setError('');

    try {
      const res = await fetch('/api/copilot/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: text,
          model: selectedModel || undefined,
          currentModel,
          activeScope,
          history: messages.map((m) => ({ role: m.role, text: m.text })),
          useRag,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Error al consultar a Jarvis Copilot');
      }
      setMessages([
        ...nextHistory,
        {
          role: 'assistant',
          text: data.text,
          schema: data.schema || null,
          plan: data.plan || null,
          applied: false,
          ragSummary: data.ragSummary || null,
          model: data.model,
        },
      ]);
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
      const res = await fetch('/api/copilot/apply-patches', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ patches: plan.patches, activeScope }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error aplicando parches');
      setMessages((prev) =>
        prev.map((m, i) =>
          i === msgIdx
            ? { ...m, applied: true, rolledBack: false, appliedFiles: data.applied || [], backups: data.backups || [] }
            : m
        )
      );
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
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error revirtiendo cambio');
      setMessages((prev) =>
        prev.map((m, i) => (i === msgIdx ? { ...m, applied: false, rolledBack: true } : m))
      );
      if (onPatchesApplied) onPatchesApplied(data.restored);
    } catch (err) {
      setError(err.message);
    } finally {
      setApplyingIdx(null);
    }
  };

  const hasModel = Boolean(currentModel?.coleccion && currentModel?.fields?.length);

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/70 flex flex-col h-[calc(100vh-200px)] min-h-[600px]">
      <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-sky-500/15 border border-sky-400/30 flex items-center justify-center text-sky-400">
            <Bot className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs font-bold text-slate-100">Jarvis Copilot (Forms + RAG)</div>
            <div className="text-[11px] text-slate-400">
              {hasModel
                ? `Contexto: ${currentModel.coleccion} (${currentModel.fields.length} campos)`
                : 'Modo creación de nuevo esquema'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap justify-end">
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
              setMessages([]);
              setError('');
            }}
            title="Limpiar conversación"
            className="p-1.5 rounded-lg border border-slate-700 bg-slate-800/70 text-slate-400 hover:text-slate-200 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
          {onCollapse && (
            <button
              type="button"
              onClick={onCollapse}
              title="Ocultar panel de Jarvis Copilot"
              className="p-1.5 rounded-lg border border-slate-700 bg-slate-800/70 text-slate-400 hover:text-slate-200 cursor-pointer"
            >
              <PanelRightClose className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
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
            <div className="text-[11px] font-semibold mb-1 text-slate-400 flex items-center justify-between gap-2">
              <span>{m.role === 'user' ? 'Tú' : `Jarvis${m.model ? ` (${m.model})` : ''}`}</span>
              {m.ragSummary && (
                <span className="text-[10px] text-emerald-400 font-mono">
                  RAG: {m.ragSummary.coleccionesAcsel} acsel · {m.ragSummary.nodeFiles} node · {m.ragSummary.dotnetFiles} .net
                  {m.ragSummary.verifiedOk ? ' · Verificado ✓' : ''}
                </span>
              )}
            </div>
            <div className="whitespace-pre-wrap text-slate-200 leading-relaxed">
              {(m.plan || m.schema)
                ? m.text.replace(/```json[\s\S]*?```/gi, '').trim()
                : m.text}
            </div>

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
                <ul className="space-y-1 text-[11px] text-slate-400 font-mono">
                  {(m.plan.patches || []).map((p, pIdx) => (
                    <li key={pIdx}>
                      • [{p.target || 'forms'}] {p.file} — {p.description}
                    </li>
                  ))}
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
                  m.backups?.length > 0 && (
                    <button
                      type="button"
                      disabled={applyingIdx === idx}
                      onClick={() => rollbackPlanPatches(idx, m.backups)}
                      className="px-3 py-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 hover:bg-amber-500/25 disabled:opacity-50 text-amber-300 font-semibold text-[11px] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Undo2 className="w-3.5 h-3.5" />
                      {applyingIdx === idx ? 'Revirtiendo...' : 'Deshacer (Restaurar copia)'}
                    </button>
                  )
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
        className="p-3 border-t border-slate-800 flex items-end gap-2"
      >
        <textarea
          rows={2}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              sendPrompt();
            }
          }}
          placeholder="Pídele a Jarvis editar campos, fórmulas, rollups o crear un formulario... (Shift+Enter para nueva línea)"
          className="flex-1 resize-y min-h-[48px] max-h-[160px] rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-sky-500 leading-relaxed"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="px-3.5 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-40 text-slate-950 font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          <Send className="w-3.5 h-3.5" />
          Enviar
        </button>
      </form>
    </div>
  );
}
