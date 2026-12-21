import { useEffect, useRef, useState } from 'react';
import {
  Blocks,
  Code2,
  Cpu,
  Database,
  Eye,
  GitBranch,
  Inbox,
  Layers,
  Loader2,
  LogOut,
  Mic,
  MicOff,
  Moon,
  PanelRightOpen,
  Paperclip,
  Plus,
  RefreshCw,
  Rocket,
  Save,
  Search,
  Sparkles,
  Sun,
  Table2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import JarvisCopilot from './components/JarvisCopilot.jsx';
import SettingsModal from './components/SettingsModal.jsx';
import LandingLogin from './components/LandingLogin.jsx';
import SkillsPlaybook from './components/SkillsPlaybook.jsx';
import GitPanelModal from './components/GitPanelModal.jsx';
import TicketsBacklogView from './components/TicketsBacklogView.jsx';
import CollabPanel from './components/CollabPanel.jsx';
import { getSkinTheme } from './themeSkins.js';
import { groupSkillsByTech } from './skillsTech.js';
import { readFilesAsAttachments, speakText, stopSpeaking, startVoiceDictation, formatResponseToHtml } from './mediaVoiceUtils.js';
import { getInjectedThemeConfig } from './styles/injectedThemes.js';

const EMPTY_SCHEMA = {
  coleccion: 'nuevo_catalogo',
  singular: 'Nuevo Registro',
  plural: 'Nuevos Registros',
  icono: 'ti ti-list',
  layoutAgrupacion: 'cards',
  fields: [],
};

function mapAtlasThemeToConverter(atlasTheme) {
  if (atlasTheme === 'acordeon' || atlasTheme === 'accordion') return 'accordion';
  if (atlasTheme === 'legado' || atlasTheme === 'legacy') return 'legacy';
  if (atlasTheme === 'macos') return 'macos';
  if (atlasTheme === 'bento' || atlasTheme === 'tabler') return 'bento';
  if (atlasTheme === 'iphone-glass') return 'iphone-glass';
  if (
    atlasTheme === 'bento-keynote' ||
    atlasTheme === 'bento-equidad' ||
    atlasTheme === 'linear-raycast' ||
    atlasTheme === 'macos-sonoma' ||
    atlasTheme === 'cyberpunk-hud' ||
    atlasTheme === 'android-material' ||
    atlasTheme === 'ubuntu-yaru'
  ) {
    return 'bento';
  }
  if (atlasTheme === 'meta-social') return 'macos';
  return atlasTheme || 'legacy';
}

export default function App() {
  const [health, setHealth] = useState(null);
  const [collections, setCollections] = useState([]);
  const [modules, setModules] = useState([]);
  const [programs, setPrograms] = useState([]);
  const [availableScopes, setAvailableScopes] = useState(['root', 'global']);
  const [activeScope, setActiveScope] = useState('root');
  const [selectedProgram, setSelectedProgram] = useState(null);
  const [activeTicket, setActiveTicket] = useState(null);
  const [programTechFilter, setProgramTechFilter] = useState('ALL');
  const [programSearch, setProgramSearch] = useState('');
  const [programFileName, setProgramFileName] = useState('');
  const [programFileContent, setProgramFileContent] = useState('');
  const [programViewMode, setProgramViewMode] = useState('preview');
  const [copilotOpen, setCopilotOpen] = useState(true);
  const [iframeKey, setIframeKey] = useState(0);
  const [publishing, setPublishing] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [gitModalOpen, setGitModalOpen] = useState(false);
  const [gitStatus, setGitStatus] = useState(null);
  const [gitPulling, setGitPulling] = useState(false);
  const [profiles, setProfiles] = useState([]);
  const [activeProfile, setActiveProfile] = useState(null);
  const [atlasThemes, setAtlasThemes] = useState([]);
  const [atlasTheme, setAtlasTheme] = useState('legado');
  const [uiMode, setUiMode] = useState(() => localStorage.getItem('omnia_ui_mode') || 'dark');
  const iframeRef = useRef(null);
  const [runtimeError, setRuntimeError] = useState(null);
  const [diagnosePrompt, setDiagnosePrompt] = useState(null);
  const [programExpediente, setProgramExpediente] = useState(null);
  const [expedienteOpen, setExpedienteOpen] = useState(false);
  const [authChecking, setAuthChecking] = useState(true);
  const [authUser, setAuthUser] = useState(null);
  const [activeTab, setActiveTab] = useState('designer');

  const [currentModel, setCurrentModel] = useState(EMPTY_SCHEMA);
  const [editorMode, setEditorMode] = useState('table');
  const [jsonDraft, setJsonDraft] = useState(JSON.stringify(EMPTY_SCHEMA, null, 2));
  const [saveNotice, setSaveNotice] = useState('');

  // Oráculo tab state
  const [ragQuery, setRagQuery] = useState('');
  const [ragAnswer, setRagAnswer] = useState('');
  const [ragSkillsUsed, setRagSkillsUsed] = useState([]);
  const [ragActiveRole, setRagActiveRole] = useState(null);
  const [ragRoleId, setRagRoleId] = useState('senior_dev');
  const [expertRoles, setExpertRoles] = useState([]);
  const [ragSkillOverride, setRagSkillOverride] = useState('auto');
  const [ragSkillOptions, setRagSkillOptions] = useState({ builtIn: [], custom: [] });
  const [ragAttachments, setRagAttachments] = useState([]);
  const [ragListening, setRagListening] = useState(false);
  const [ragSpeaking, setRagSpeaking] = useState(false);
  const [ragAutoSpeak, setRagAutoSpeak] = useState(false);
  const [ragLoading, setRagLoading] = useState(false);
  const ragFileInputRef = useRef(null);
  const ragRecRef = useRef(null);

  // Explorador de fuentes Node.js / .NET / Forms
  const [sourceTarget, setSourceTarget] = useState('node');
  const [sourceFiles, setSourceFiles] = useState([]);
  const [selectedSourceFile, setSelectedSourceFile] = useState('');
  const [sourceContent, setSourceContent] = useState('');

  const loadPrograms = async (selectSlug = null) => {
    try {
      const res = await fetch('/api/programs');
      const data = await res.json();
      const list = data.programs || [];
      setPrograms(list);
      if (Array.isArray(data.scopes) && data.scopes.length > 0) {
        setAvailableScopes(data.scopes);
      }
      if (selectSlug) {
        const found = list.find((p) => p.slug === selectSlug);
        if (found) selectProgram(found);
      } else if (list.length > 0 && !selectedProgram) {
        selectProgram(list[0]);
      }
    } catch {
      // ignore
    }
  };

  const refreshGitStatus = (slug = selectedProgram?.slug || '', forceFetch = false) => {
    fetch(`/api/git/status?target=forms_src&slug=${encodeURIComponent(slug)}${forceFetch ? '&fetch=1' : ''}`)
      .then((r) => r.json())
      .then((d) => setGitStatus(d))
      .catch(() => {});
  };

  useEffect(() => {
    if (!authUser) return;
    const timer = setInterval(() => {
      refreshGitStatus(selectedProgram?.slug || '', false);
    }, 60_000);
    return () => clearInterval(timer);
  }, [authUser, selectedProgram?.slug]);

  const handleQuickGitPull = async () => {
    if (gitPulling) return;
    setGitPulling(true);
    try {
      const token = localStorage.getItem('omnia_dev_token') || '';
      const res = await fetch('/api/git/pull', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ target: 'forms_src' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error al hacer Pull');
      setSaveNotice(`Git sincronizado: ${data.output || 'Pull completado'}`);
      refreshGitStatus(selectedProgram?.slug || '', true);
      setIframeKey((k) => k + 1);
    } catch (err) {
      setSaveNotice(`Error Git Pull: ${err.message}`);
    } finally {
      setGitPulling(false);
    }
  };

  useEffect(() => {
    setRuntimeError(null);
    refreshGitStatus(selectedProgram?.slug || '');
    if (!selectedProgram?.slug || selectedProgram?.schema) {
      setProgramExpediente(null);
      return;
    }
    fetch(
      `/api/programs/expediente?slug=${encodeURIComponent(selectedProgram.slug)}&scope=${encodeURIComponent(activeScope)}`
    )
      .then((r) => r.json())
      .then((d) => setProgramExpediente(d?.layers ? d : null))
      .catch(() => setProgramExpediente(null));
  }, [selectedProgram?.slug, activeScope, iframeKey]);

  const applyThemeToIframe = () => {
    try {
      const win = iframeRef.current?.contentWindow;
      const doc = iframeRef.current?.contentDocument;
      if (!win) return;
      const targetTheme = mapAtlasThemeToConverter(atlasTheme);
      win.postMessage({ type: 'FMB_CHANGE_THEME', theme: targetTheme }, '*');

      if (doc && doc.head && doc.body) {
        const styleId = 'atlas-injected-glass-theme';
        let styleEl = doc.getElementById(styleId);
        doc.body.classList.remove('atlas-glass', 'atlas-skin');
        const injectedCfg = getInjectedThemeConfig(atlasTheme);
        if (injectedCfg) {
          doc.body.classList.add(injectedCfg.bodyClass);
          if (!styleEl) {
            styleEl = doc.createElement('style');
            styleEl.id = styleId;
            doc.head.appendChild(styleEl);
          }
          styleEl.textContent = injectedCfg.css;
        } else if (styleEl) {
          styleEl.remove();
        }
      }
    } catch {
      // Cross-origin or unloading frame
    }
  };

  const attachIframeErrorMonitor = () => {
    try {
      const win = iframeRef.current?.contentWindow;
      if (!win) return;
      applyThemeToIframe();
      if (win.__omniaErrorMonitorAttached) return;
      win.__omniaErrorMonitorAttached = true;

      const report = (message, source = 'runtime') => {
        const clean = String(message || '').trim();
        if (!clean) return;
        setRuntimeError({
          message: clean.slice(0, 500),
          source,
          program: selectedProgram?.moduleCode || selectedProgram?.slug || '',
          scope: activeScope,
          timestamp: new Date().toLocaleTimeString(),
        });
      };

      win.addEventListener('error', (ev) => {
        const detail = ev?.error?.message || ev?.message || 'Error de ejecución en vista previa';
        report(detail, 'js-error');
      });

      win.addEventListener('unhandledrejection', (ev) => {
        const reason = ev?.reason?.message || ev?.reason || 'Promesa rechazada sin capturar';
        report(reason, 'promise');
      });

      const origConsoleError = win.console?.error?.bind(win.console);
      if (origConsoleError) {
        win.console.error = (...args) => {
          origConsoleError(...args);
          const text = args
            .map((a) => (a instanceof Error ? a.message : typeof a === 'object' ? JSON.stringify(a) : String(a)))
            .join(' ');
          if (text && !text.includes('Download the React DevTools')) {
            report(text, 'console.error');
          }
        };
      }

      if (typeof win.fetch === 'function') {
        const origFetch = win.fetch.bind(win);
        win.fetch = async (...args) => {
          const res = await origFetch(...args);
          if (!res.ok) {
            try {
              const clone = res.clone();
              const bodyText = await clone.text();
              const reqUrl = typeof args[0] === 'string' ? args[0] : args[0]?.url || '';
              report(`HTTP ${res.status} en ${reqUrl}: ${bodyText.slice(0, 260)}`, 'http');
            } catch {
              report(`Error HTTP ${res.status}`, 'http');
            }
          }
          return res;
        };
      }
    } catch {
      // Cross-origin or unloaded iframe
    }
  };

  const handleDiagnoseRuntimeError = () => {
    if (!runtimeError) return;
    setCopilotOpen(true);
    const prog = runtimeError.program || selectedProgram?.moduleCode || selectedProgram?.slug || 'programa actual';
    setDiagnosePrompt({
      id: Date.now(),
      text: `Diagnostica y propón la corrección para este error detectado en tiempo de ejecución en ${prog} (scope: ${runtimeError.scope}, origen: ${runtimeError.source}):\n\n${runtimeError.message}`,
    });
  };

  useEffect(() => {
    const token = localStorage.getItem('omnia_dev_token');
    if (!token) {
      setAuthChecking(false);
      return;
    }
    fetch('/api/auth/me', { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.authenticated && d.user) {
          setAuthUser(d.user);
        } else {
          localStorage.removeItem('omnia_dev_token');
        }
      })
      .catch(() => {})
      .finally(() => setAuthChecking(false));
  }, []);

  useEffect(() => {
    if (!authUser) return;
    fetch('/api/health').then((r) => r.json()).then(setHealth).catch(() => {});
    fetch('/api/oraculo/collections')
      .then((r) => r.json())
      .then((d) => setCollections(d.collections || []))
      .catch(() => {});
    fetch('/api/forms/published')
      .then((r) => r.json())
      .then((d) => setModules(d.modules || []))
      .catch(() => {});
    fetch('/api/profiles')
      .then((r) => r.json())
      .then((d) => {
        setProfiles(d.profiles || []);
        setActiveProfile(d.activeProfile || null);
      })
      .catch(() => {});
    fetch('/api/rag/skills')
      .then((r) => r.json())
      .then((d) => {
        setRagSkillOptions({
          builtIn: Array.isArray(d.builtIn) ? d.builtIn : [],
          custom: Array.isArray(d.skills) ? d.skills.filter((s) => s.activo !== false) : [],
        });
      })
      .catch(() => {});
    fetch('/api/oraculo/roles')
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.roles)) setExpertRoles(d.roles);
      })
      .catch(() => {});
    fetch('/api/atlas/themes')
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.themes) && d.themes.length > 0) {
          setAtlasThemes(d.themes);
        }
      })
      .catch(() => {});
    loadPrograms();
  }, [authUser]);

  const handleLogout = () => {
    localStorage.removeItem('omnia_dev_token');
    setAuthUser(null);
  };

  useEffect(() => {
    applyThemeToIframe();
  }, [atlasTheme]);

  const handleActivateProfile = async (profileId) => {
    try {
      const res = await fetch('/api/profiles/activate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profileId }),
      });
      const data = await res.json();
      if (data.activeProfile) {
        setProfiles(data.profiles || []);
        setActiveProfile(data.activeProfile);
        loadPrograms(selectedProgram?.slug);
      }
    } catch {
      // ignore
    }
  };

  const openProgramFile = async (fileName) => {
    setProgramFileName(fileName);
    setProgramFileContent('Cargando...');
    try {
      const res = await fetch(`/api/sources/file?target=forms&path=${encodeURIComponent(fileName)}`);
      const data = await res.json();
      setProgramFileContent(data.content || data.error || '');
    } catch (err) {
      setProgramFileContent(`Error: ${err.message}`);
    }
  };

  const getFilesForScope = (prog, scope) => {
    if (!prog?.filesByScope) return [];
    return prog.filesByScope[scope] || [];
  };

  const resolveDefaultScope = (prog) => {
    const scopes = Object.keys(prog?.filesByScope || {});
    if (scopes.includes('paises/gt')) return 'paises/gt';
    if (scopes.includes('root')) return 'root';
    if (scopes.includes('global')) return 'global';
    return scopes[0] || 'root';
  };

  const selectProgram = (prog, explicitScope = null) => {
    setSelectedProgram(prog);
    setSaveNotice('');
    setIframeKey((k) => k + 1);
    if (prog.schema) {
      applyModelToDesigner(prog.schema);
      setProgramFileName('');
      setProgramFileContent('');
    } else {
      const nextScope = explicitScope || resolveDefaultScope(prog);
      setActiveScope(nextScope);
      setCurrentModel({
        coleccion: prog.slug,
        singular: prog.nombre,
        plural: prog.nombre,
        icono: 'ti ti-app-window',
        layoutAgrupacion: 'cards',
        fields: [],
      });
      const files = getFilesForScope(prog, nextScope);
      const htmlTarget = nextScope === 'root' ? `${prog.slug}.html` : `${nextScope}/${prog.slug}.html`;
      const hasHtml = files.some((f) => f.toLowerCase() === htmlTarget.toLowerCase());
      setProgramViewMode(hasHtml ? 'preview' : 'code');
      const firstFile = files[0];
      if (firstFile) {
        openProgramFile(firstFile);
      } else {
        setProgramFileName('');
        setProgramFileContent('');
      }
    }
  };

  const applyModelToDesigner = (schema) => {
    setCurrentModel(schema);
    setJsonDraft(JSON.stringify(schema, null, 2));
    setSaveNotice('');
  };

  const handleSaveSchema = async (schemaToSave = currentModel) => {
    setSaveNotice('');
    try {
      let payload = schemaToSave;
      if (editorMode === 'json' && schemaToSave === currentModel) {
        payload = JSON.parse(jsonDraft);
        setCurrentModel(payload);
      }
      const res = await fetch('/api/forms/models', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ schema: payload }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error guardando modelo');
      setSaveNotice(`Guardado en developer.model_definitions (${data.schema.coleccion})`);
      await loadPrograms(data.schema.coleccion);
    } catch (err) {
      setSaveNotice(`Error: ${err.message}`);
    }
  };

  const loadSourceTree = async (target = sourceTarget) => {
    setSourceTarget(target);
    setSelectedSourceFile('');
    setSourceContent('');
    try {
      const res = await fetch(`/api/sources/tree?target=${encodeURIComponent(target)}`);
      const data = await res.json();
      setSourceFiles(data.files || []);
    } catch {
      setSourceFiles([]);
    }
  };

  const openSourceFile = async (filePath, targetOverride = null) => {
    const activeTarget = targetOverride || sourceTarget;
    setSelectedSourceFile(filePath);
    try {
      const res = await fetch(
        `/api/sources/file?target=${encodeURIComponent(activeTarget)}&path=${encodeURIComponent(filePath)}`
      );
      const data = await res.json();
      setSourceContent(data.content || data.error || '');
    } catch (err) {
      setSourceContent(`Error: ${err.message}`);
    }
  };

  const jumpToSourceFile = async (target, filePath) => {
    setActiveTab('sources');
    await loadSourceTree(target);
    await openSourceFile(filePath, target);
  };

  const handlePublishVersion = async () => {
    if (!selectedProgram || publishing) return;
    setPublishing(true);
    setSaveNotice('');
    try {
      const res = await fetch('/api/forms/publish-version', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          moduleCode: selectedProgram.slug,
          activeScope,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error publicando versión');
      setSaveNotice(`Publicado en Atlas: ${data.moduleCode} ${data.version} (${data.scope})`);
      setIframeKey((k) => k + 1);
      await loadPrograms(selectedProgram.slug);
      fetch('/api/forms/published')
        .then((r) => r.json())
        .then((d) => setModules(d.modules || []))
        .catch(() => {});
    } catch (err) {
      setSaveNotice(`Error al publicar: ${err.message}`);
    } finally {
      setPublishing(false);
    }
  };

  const handleRagFilesSelected = async (fileList) => {
    try {
      const added = await readFilesAsAttachments(fileList);
      if (added.length > 0) setRagAttachments((prev) => [...prev, ...added]);
    } catch {
      // ignore
    }
  };

  const handleRagToggleDictation = () => {
    if (ragListening) {
      ragRecRef.current?.stop?.();
      setRagListening(false);
      return;
    }
    const baseQuery = ragQuery.trim();
    const rec = startVoiceDictation({
      silenceMs: 2000,
      onResult: (transcript) => {
        setRagQuery(baseQuery ? `${baseQuery} ${transcript}` : transcript);
      },
      onAutoSend: (transcript) => {
        const full = baseQuery ? `${baseQuery} ${transcript}` : transcript;
        setRagQuery(full);
        setRagListening(false);
        runOraculoWithSkills(ragSkillOverride, ragRoleId, full);
      },
      onEnd: () => setRagListening(false),
      onError: () => setRagListening(false),
    });
    if (rec) {
      ragRecRef.current = rec;
      setRagListening(true);
    }
  };

  const handleRagSpeak = (textToRead) => {
    if (ragSpeaking) {
      stopSpeaking();
      setRagSpeaking(false);
      return;
    }
    speakText(textToRead, {
      onStart: () => setRagSpeaking(true),
      onEnd: () => setRagSpeaking(false),
    });
  };

  const runOraculoWithSkills = async (overrideSkill = ragSkillOverride, overrideRole = ragRoleId, queryOverride = null) => {
    const qText = (queryOverride ?? ragQuery).trim();
    if ((!qText && ragAttachments.length === 0) || ragLoading) return;
    const effectiveQuery = qText || 'Analiza los archivos o imágenes adjuntas en el contexto de Atlas.';
    setRagLoading(true);
    setRagAnswer('');
    setRagSkillsUsed([]);
    setRagActiveRole(null);
    stopSpeaking();
    setRagSpeaking(false);
    try {
      const res = await fetch('/api/oraculo/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: effectiveQuery,
          collectionHint: selectedProgram?.slug || '',
          skillOverride: overrideSkill || 'auto',
          roleId: overrideRole || 'senior_dev',
          attachments: ragAttachments.map(({ name, mimeType, dataBase64, textContent }) => ({
            name,
            mimeType,
            dataBase64,
            textContent,
          })),
        }),
      });
      const data = await res.json();
      const answerText = data.answer || data.error || 'Sin respuesta';
      setRagAnswer(answerText);
      setRagSkillsUsed(Array.isArray(data.skillsUsed) ? data.skillsUsed : []);
      setRagActiveRole(data.activeRole || null);
      if (ragAutoSpeak && data.answer) {
        speakText(data.answer, {
          onStart: () => setRagSpeaking(true),
          onEnd: () => setRagSpeaking(false),
        });
      }
    } catch (err) {
      setRagAnswer(`Error: ${err.message}`);
    } finally {
      setRagLoading(false);
    }
  };

  const handleOraculoQuery = async (e) => {
    e.preventDefault();
    await runOraculoWithSkills(ragSkillOverride);
  };

  const handleApplySkillInJarvis = (skill) => {
    setActiveTab('designer');
    setCopilotOpen(true);
    const prog = selectedProgram?.moduleCode || selectedProgram?.slug || currentModel?.coleccion || 'el programa activo';
    setDiagnosePrompt({
      id: Date.now(),
      skillOverride: skill.id,
      text: `Aplica el skill "${skill.titulo}" (${skill.id} · ${skill.tech || 'GLOBAL'}) sobre ${prog} y entrega el análisis o plan de cambio correspondiente.`,
    });
  };

  const skin = getSkinTheme(activeProfile?.themeColor);

  if (authChecking) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center text-xs gap-2">
        <Loader2 className="w-4 h-4 animate-spin text-sky-400" />
        <span>Verificando sesión...</span>
      </div>
    );
  }

  if (!authUser) {
    return <LandingLogin onAuthenticated={(user) => setAuthUser(user)} />;
  }

  const toggleUiMode = () => {
    setUiMode((prev) => {
      const next = prev === 'light' ? 'dark' : 'light';
      localStorage.setItem('omnia_ui_mode', next);
      return next;
    });
  };

  const getProgramTech = (p) => {
    if (p?.schema) return 'designer';
    const slug = String(p?.slug || '').toLowerCase();
    if (slug.startsWith('forte_')) return 'forte';
    if (slug.startsWith('rpt_')) return 'rdf';
    return 'fmb';
  };

  const filteredPrograms = programs.filter((p) => {
    if (programTechFilter !== 'ALL' && getProgramTech(p) !== programTechFilter) return false;
    const q = programSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      String(p.moduleCode || '').toLowerCase().includes(q) ||
      String(p.nombre || '').toLowerCase().includes(q) ||
      String(p.slug || '').toLowerCase().includes(q)
    );
  });

  const handleTechFilterChange = (tech) => {
    setProgramTechFilter(tech);
    const nextList = programs.filter((p) => {
      if (tech !== 'ALL' && getProgramTech(p) !== tech) return false;
      const q = programSearch.trim().toLowerCase();
      if (!q) return true;
      return (
        String(p.moduleCode || '').toLowerCase().includes(q) ||
        String(p.nombre || '').toLowerCase().includes(q)
      );
    });
    if (nextList.length > 0 && (!selectedProgram || !nextList.some((p) => p.slug === selectedProgram.slug))) {
      selectProgram(nextList[0]);
    }
  };

  return (
    <div data-ui-mode={uiMode} className="min-h-screen bg-slate-950 text-slate-100 flex flex-col transition-colors">
      <header className={`border-b border-slate-800 ${skin.headerBorder} bg-slate-900/70 backdrop-blur px-6 py-4 flex flex-wrap items-center justify-between gap-4`}>
        <div className="flex items-center gap-3">
          <div className={`w-10 h-10 rounded-xl border flex items-center justify-center ${skin.logoBox}`}>
            <Blocks className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base font-bold tracking-tight">OMNIA Developer Studio</h1>
            <p className="text-xs text-slate-400">
              Forms Low-Code (corredurIA) + Oráculo RAG (fmbconverter) + Publicador Atlas
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs flex-wrap">
          {profiles.length > 0 && (
            <div className={`px-2.5 py-1 rounded-full border inline-flex items-center gap-1.5 ${skin.pill}`}>
              <span className={`w-2 h-2 rounded-full ${skin.dot}`} />
              <select
                value={activeProfile?.id || ''}
                onChange={(e) => handleActivateProfile(e.target.value)}
                title="Cambiar perfil de entorno (Local / Ubuntu SSH)"
                className="bg-transparent text-xs font-semibold focus:outline-none cursor-pointer"
              >
                {profiles.map((p) => (
                  <option key={p.id} value={p.id} className="bg-slate-900 text-slate-100">
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          <span
            className={`px-2.5 py-1 rounded-full border ${
              health?.geminiConfigured
                ? 'border-sky-500/40 bg-sky-500/10 text-sky-300'
                : 'border-rose-500/40 bg-rose-500/10 text-rose-300'
            }`}
          >
            Gemini: {health?.geminiConfigured ? health.geminiModel : 'Sin API Key'}
          </span>
          <span
            className={`px-2.5 py-1 rounded-full border ${
              health?.mongoOk
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                : 'border-amber-500/40 bg-amber-500/10 text-amber-300'
            }`}
          >
            MongoDB acsel: {health?.mongoOk ? 'Conectado' : 'Sin conexión'}
          </span>
          <span className="px-2.5 py-1 rounded-full border border-slate-700 bg-slate-800/70 text-slate-300 font-mono">
            :{health?.port || 4180}
          </span>
          <CollabPanel
            currentUsername={authUser.username}
            onOpenTicketsTab={() => setActiveTab('tickets')}
          />
          <button
            type="button"
            onClick={() => setGitModalOpen(true)}
            title="Estado Git del código (rama, cambios sin commit, Pull/Push)"
            className={`px-2.5 py-1 rounded-full border inline-flex items-center gap-1.5 cursor-pointer font-mono ${
              !gitStatus?.isGitRepo
                ? 'border-slate-700 bg-slate-800/70 text-slate-400'
                : gitStatus.conflictsCount > 0
                ? 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                : gitStatus.dirtyCount > 0
                ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
            }`}
          >
            <GitBranch className="w-3 h-3" />
            {gitStatus?.isGitRepo ? (
              <>
                <span>{gitStatus.branch}</span>
                <span>
                  {gitStatus.conflictsCount > 0
                    ? `⚠${gitStatus.conflictsCount}`
                    : gitStatus.dirtyCount > 0
                    ? `●${gitStatus.dirtyCount}`
                    : '✓'}
                </span>
                {(gitStatus.ahead > 0 || gitStatus.behind > 0) && (
                  <span className="text-[10px] opacity-85">
                    ↑{gitStatus.ahead} ↓{gitStatus.behind}
                  </span>
                )}
              </>
            ) : (
              <span>git: local</span>
            )}
          </button>
          <button
            type="button"
            onClick={toggleUiMode}
            title={uiMode === 'light' ? 'Cambiar a modo oscuro' : 'Cambiar a modo claro'}
            className="px-2.5 py-1 rounded-full border border-slate-700 bg-slate-800/70 hover:border-sky-500/40 text-slate-300 inline-flex items-center gap-1.5 cursor-pointer"
          >
            {uiMode === 'light' ? <Moon className="w-3.5 h-3.5 text-slate-700" /> : <Sun className="w-3.5 h-3.5 text-amber-300" />}
            <span>{uiMode === 'light' ? 'Oscuro' : 'Claro'}</span>
          </button>
          <button
            type="button"
            onClick={handleLogout}
            title={`Cerrar sesión (${authUser.fullName || authUser.username})`}
            className="px-2.5 py-1 rounded-full border border-slate-700 bg-slate-800/70 hover:border-rose-500/40 hover:text-rose-300 text-slate-300 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <span>{authUser.username}</span>
            <LogOut className="w-3 h-3" />
          </button>
        </div>
      </header>

      <nav className="px-6 pt-3 border-b border-slate-800 flex gap-2 text-xs">
        {[
          { id: 'designer', label: `Programas / Forms (${programs.length})`, icon: Layers },
          { id: 'sources', label: 'Fuentes Node / .NET', icon: Code2 },
          { id: 'oraculo', label: `Oráculo RAG (${collections.length} colecciones)`, icon: Database },
          { id: 'skills', label: 'Skills Playbook', icon: Sparkles },
          { id: 'publisher', label: `Publicador Atlas (${modules.length} módulos)`, icon: Rocket },
          { id: 'tickets', label: 'Tickets / Backlog', icon: Inbox },
          { id: 'antigravity', label: 'Antigravity MCP', icon: Cpu },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                if (tab.id === 'sources' && sourceFiles.length === 0) {
                  loadSourceTree('node');
                }
              }}
              className={`px-3.5 py-2.5 border-b-2 inline-flex items-center gap-2 cursor-pointer font-medium transition-colors ${
                active
                  ? skin.tabActive
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </nav>

      <main className="flex-1 p-4 md:p-6 max-w-[1600px] w-full mx-auto space-y-4">
        {gitStatus?.isGitRepo && gitStatus.behind > 0 && (
          <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 flex-wrap text-amber-200">
              <GitBranch className="w-4 h-4 text-amber-400 shrink-0" />
              <span>
                Hay <strong>{gitStatus.behind}</strong> {gitStatus.behind === 1 ? 'commit nuevo' : 'commits nuevos'} en GitHub pendientes de sincronizar en la rama{' '}
                <code className="px-1.5 py-0.5 rounded bg-slate-950/70 font-mono text-amber-300">{gitStatus.branch}</code>.
              </span>
              {gitStatus.moduleRemotePendingFiles?.length > 0 && (
                <span className="px-2 py-0.5 rounded bg-rose-500/20 border border-rose-500/40 text-rose-200 font-semibold text-[11px]">
                  ⚠ Incluye cambios en {selectedProgram?.moduleCode || 'este programa'}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setGitModalOpen(true)}
                className="px-3 py-1 rounded-lg border border-amber-400/40 bg-slate-950/60 hover:bg-slate-900 text-amber-200 font-medium cursor-pointer"
              >
                Ver qué está pendiente
              </button>
              <button
                type="button"
                disabled={gitPulling}
                onClick={handleQuickGitPull}
                className="px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold cursor-pointer disabled:opacity-50"
              >
                {gitPulling ? 'Sincronizando...' : 'Sincronizar (Pull)'}
              </button>
            </div>
          </div>
        )}
        {activeTab === 'designer' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            <section
              className={`${
                copilotOpen ? 'lg:col-span-8' : 'lg:col-span-12'
              } rounded-2xl border border-slate-800 bg-slate-900/60 p-4 space-y-3 transition-all`}
            >
              <div className="flex flex-wrap items-center gap-1.5 pb-1 border-b border-slate-800/80">
                {[
                  { id: 'ALL', label: 'Todos', count: programs.length },
                  { id: 'fmb', label: 'FMB', count: programs.filter((p) => getProgramTech(p) === 'fmb').length },
                  { id: 'forte', label: 'Forté', count: programs.filter((p) => getProgramTech(p) === 'forte').length },
                  { id: 'rdf', label: 'RDF', count: programs.filter((p) => getProgramTech(p) === 'rdf').length },
                  { id: 'designer', label: 'Designer', count: programs.filter((p) => getProgramTech(p) === 'designer').length },
                ].map((t) => {
                  const active = programTechFilter === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => handleTechFilterChange(t.id)}
                      className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium cursor-pointer transition-colors ${
                        active
                          ? 'border-sky-500/60 bg-sky-500/20 text-sky-200'
                          : 'border-slate-800 bg-slate-950 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {t.label} <span className="opacity-70">({t.count})</span>
                    </button>
                  );
                })}
                <div className="relative flex-1 min-w-[160px] max-w-[260px] ml-auto">
                  <Search className="w-3 h-3 text-slate-500 absolute left-2.5 top-2" />
                  <input
                    type="text"
                    value={programSearch}
                    onChange={(e) => setProgramSearch(e.target.value)}
                    placeholder="Buscar módulo o nombre..."
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 pl-7 pr-2.5 py-1 text-[11px] text-slate-100"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <select
                    value={selectedProgram ? selectedProgram.slug : '__new__'}
                    onChange={(e) => {
                      if (e.target.value === '__new__') {
                        setSelectedProgram(null);
                        applyModelToDesigner({ ...EMPTY_SCHEMA });
                        return;
                      }
                      const found = programs.find((p) => p.slug === e.target.value);
                      if (found) selectProgram(found);
                    }}
                    className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-mono text-sky-300 max-w-[340px]"
                  >
                    {!selectedProgram && <option value="__new__">{currentModel.coleccion} (nuevo programa)</option>}
                    {filteredPrograms.length === 0 ? (
                      <option value="" disabled>
                        Sin coincidencias ({programTechFilter})
                      </option>
                    ) : (
                      filteredPrograms.map((p) => (
                        <option key={p.slug} value={p.slug}>
                          [{getProgramTech(p).toUpperCase()}] {p.moduleCode} · {p.nombre}
                        </option>
                      ))
                    )}
                  </select>
                  {selectedProgram && !selectedProgram.schema && (
                    <>
                      <select
                        value={activeScope}
                        onChange={(e) => selectProgram(selectedProgram, e.target.value)}
                        title="País / Scope del formulario"
                        className="rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs font-mono text-emerald-300"
                      >
                        {availableScopes.map((sc) => {
                          const count = getFilesForScope(selectedProgram, sc).length;
                          return (
                            <option key={sc} value={sc}>
                              {sc === 'root' ? 'Raíz (/forms)' : sc} ({count})
                            </option>
                          );
                        })}
                      </select>
                      <select
                        value={atlasTheme}
                        onChange={(e) => setAtlasTheme(e.target.value)}
                        title="Tema visual de Atlas Runtime en el visor"
                        className="rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs font-medium text-amber-300"
                      >
                        {(atlasThemes.length
                          ? atlasThemes
                          : [
                              { id: 'iphone-glass', label: 'iPhone Glass' },
                              { id: 'legado', label: 'Legado' },
                              { id: 'macos', label: 'macOS' },
                              { id: 'bento', label: 'Bento' },
                              { id: 'tabler', label: 'Tabler Web' },
                              { id: 'acordeon', label: 'Acordeón' },
                              { id: 'bento-keynote', label: 'Bento Keynote' },
                              { id: 'linear-raycast', label: 'Linear / Raycast' },
                              { id: 'macos-sonoma', label: 'macOS Sonoma Glass' },
                              { id: 'cyberpunk-hud', label: 'Cyberpunk Neon HUD' },
                              { id: 'android-material', label: 'Android Material You' },
                              { id: 'ubuntu-yaru', label: 'Ubuntu Yaru Dark' },
                              { id: 'meta-social', label: 'Meta Social' },
                              { id: 'bento-equidad', label: 'Bento La Equidad' },
                            ]
                        ).map((t) => (
                          <option key={t.id} value={t.id}>
                            Tema: {t.label}
                          </option>
                        ))}
                      </select>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedProgram(null);
                      applyModelToDesigner({ ...EMPTY_SCHEMA });
                    }}
                    className="px-2.5 py-1.5 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 text-xs inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Nuevo Programa
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  {selectedProgram && !selectedProgram.schema ? (
                    <>
                      <div className="inline-flex rounded-xl border border-slate-700 bg-slate-950 p-0.5 text-xs">
                        <button
                          type="button"
                          onClick={() => setProgramViewMode('preview')}
                          className={`px-2.5 py-1 rounded-lg inline-flex items-center gap-1.5 cursor-pointer ${
                            programViewMode === 'preview'
                              ? 'bg-sky-500/20 text-sky-300 font-medium'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          <Eye className="w-3.5 h-3.5" /> Vista Previa
                        </button>
                        <button
                          type="button"
                          onClick={() => setProgramViewMode('code')}
                          className={`px-2.5 py-1 rounded-lg inline-flex items-center gap-1.5 cursor-pointer ${
                            programViewMode === 'code'
                              ? 'bg-sky-500/20 text-sky-300 font-medium'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          <Code2 className="w-3.5 h-3.5" /> Código
                        </button>
                      </div>
                      {programViewMode === 'preview' && (
                        <button
                          type="button"
                          onClick={() => setIframeKey((k) => k + 1)}
                          title="Recargar forma"
                          className="p-1.5 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={publishing}
                        onClick={handlePublishVersion}
                        title="Compilar/minificar desde src/forms y crear nueva versión vX.Y para Atlas Runtime"
                        className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Rocket className="w-3.5 h-3.5" />
                        {publishing ? 'Publicando...' : 'Publicar Versión'}
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => setEditorMode(editorMode === 'table' ? 'json' : 'table')}
                        className="px-2.5 py-1.5 rounded-xl border border-slate-700 bg-slate-800 text-xs inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {editorMode === 'table' ? <Code2 className="w-3.5 h-3.5" /> : <Table2 className="w-3.5 h-3.5" />}
                        {editorMode === 'table' ? 'Ver JSON' : 'Ver Tabla'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSaveSchema(currentModel)}
                        className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Save className="w-3.5 h-3.5" /> Guardar
                      </button>
                    </>
                  )}

                  {!copilotOpen && (
                    <button
                      type="button"
                      onClick={() => setCopilotOpen(true)}
                      className="px-3 py-1.5 rounded-xl border border-sky-500/40 bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <PanelRightOpen className="w-3.5 h-3.5" /> Jarvis Copilot
                    </button>
                  )}
                </div>
              </div>

              {saveNotice && (
                <div className="px-3 py-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 text-xs">
                  {saveNotice}
                </div>
              )}

              {selectedProgram && !selectedProgram.schema ? (
                <div className="space-y-3">
                  {programExpediente && (() => {
                    const totalFiles =
                      (programExpediente.layers?.formsSrc?.length || 0) +
                      (programExpediente.layers?.forms?.length || 0) +
                      (programExpediente.layers?.node?.length || 0) +
                      (programExpediente.layers?.dotnet?.length || 0);
                    return (
                      <div className="rounded-xl border border-slate-800 bg-slate-950/50 text-[11px]">
                        <button
                          type="button"
                          onClick={() => setExpedienteOpen((v) => !v)}
                          className="w-full px-3 py-2 flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-slate-900/40 rounded-xl"
                        >
                          <span className="font-semibold text-slate-300">
                            Expediente ({programExpediente.tech}) ·{' '}
                            <span className="text-slate-400 font-normal">
                              {totalFiles} {totalFiles === 1 ? 'archivo' : 'archivos'}
                            </span>
                          </span>
                          <span className="text-[10px] text-sky-300 font-medium">
                            {expedienteOpen ? '▲ Ocultar' : '▼ Mostrar'}
                          </span>
                        </button>
                        {expedienteOpen && (
                          <div className="px-3 pb-2.5 pt-1 border-t border-slate-800/70 flex flex-wrap items-center gap-1.5">
                            {(programExpediente.layers?.formsSrc || []).map((f) => (
                              <button
                                key={`fsrc-${f}`}
                                type="button"
                                onClick={() => jumpToSourceFile('forms_src', f)}
                                title={`Abrir ${f} (forms_src)`}
                                className="px-2 py-0.5 rounded-md border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 font-mono hover:bg-emerald-500/20 cursor-pointer"
                              >
                                src: {f.split('/').pop()}
                              </button>
                            ))}
                            {(programExpediente.layers?.forms || []).map((f) => (
                              <button
                                key={`frm-${f}`}
                                type="button"
                                onClick={() => jumpToSourceFile('forms', f)}
                                title={`Abrir ${f} (forms)`}
                                className="px-2 py-0.5 rounded-md border border-sky-500/30 bg-sky-500/10 text-sky-300 font-mono hover:bg-sky-500/20 cursor-pointer"
                              >
                                ui: {f.split('/').pop()}
                              </button>
                            ))}
                            {(programExpediente.layers?.node || []).map((f) => (
                              <button
                                key={`node-${f}`}
                                type="button"
                                onClick={() => jumpToSourceFile('node', f)}
                                title={`Abrir ${f} (Node.js)`}
                                className="px-2 py-0.5 rounded-md border border-amber-500/30 bg-amber-500/10 text-amber-300 font-mono hover:bg-amber-500/20 cursor-pointer"
                              >
                                node: {f.split('/').slice(-2).join('/')}
                              </button>
                            ))}
                            {(programExpediente.layers?.dotnet || []).map((f) => (
                              <button
                                key={`net-${f}`}
                                type="button"
                                onClick={() => jumpToSourceFile('dotnet', f)}
                                title={`Abrir ${f} (.NET)`}
                                className="px-2 py-0.5 rounded-md border border-violet-500/30 bg-violet-500/10 text-violet-300 font-mono hover:bg-violet-500/20 cursor-pointer"
                              >
                                .net: {f.split('/').pop()}
                              </button>
                            ))}
                            {totalFiles === 0 && (
                              <span className="text-slate-500">Sin archivos relacionados detectados en este scope.</span>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })()}
                  <div className="px-3 py-2 rounded-xl border border-slate-800 bg-slate-950/60 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono font-bold text-sky-300">{selectedProgram.moduleCode}</span>
                      <span className="text-slate-200 font-medium">{selectedProgram.nombre}</span>
                      <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-mono text-[11px]">
                        {selectedProgram.backendPreferido}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {selectedProgram.categoria}
                        {selectedProgram.versions?.length ? ` · ${selectedProgram.versions.length} versiones` : ''}
                      </span>
                      {gitStatus?.isGitRepo && (
                        <button
                          type="button"
                          onClick={() => setGitModalOpen(true)}
                          className={`px-2 py-0.5 rounded text-[10px] font-mono border cursor-pointer ${
                            gitStatus.moduleDirtyFiles?.length > 0
                              ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                              : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                          }`}
                        >
                          {gitStatus.moduleDirtyFiles?.length > 0
                            ? `Git: ● ${gitStatus.moduleDirtyFiles.length} sin commit`
                            : 'Git: Al día ✓'}
                        </button>
                      )}
                    </div>
                    {programViewMode === 'code' && (
                      <div className="flex flex-wrap gap-1.5">
                        {getFilesForScope(selectedProgram, activeScope).map((f) => (
                          <button
                            key={f}
                            type="button"
                            onClick={() => openProgramFile(f)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-mono border cursor-pointer ${
                              programFileName === f
                                ? 'border-sky-400 bg-sky-500/20 text-sky-300'
                                : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
                            }`}
                          >
                            {f}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {runtimeError && (
                    <div className="mb-3 rounded-xl border border-rose-500/40 bg-rose-950/40 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="min-w-0 flex-1">
                        <span className="font-semibold text-rose-300">Error detectado ({runtimeError.source} · {runtimeError.timestamp}): </span>
                        <span className="text-rose-100 font-mono break-all">{runtimeError.message}</span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={handleDiagnoseRuntimeError}
                          className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-medium cursor-pointer"
                        >
                          Diagnosticar con Jarvis
                        </button>
                        <button
                          type="button"
                          onClick={() => setRuntimeError(null)}
                          title="Ocultar aviso"
                          className="px-2 py-1 rounded-lg border border-rose-500/30 text-rose-200 hover:bg-rose-900/50 cursor-pointer"
                        >
                          ✕
                        </button>
                      </div>
                    </div>
                  )}

                  {(() => {
                    const files = getFilesForScope(selectedProgram, activeScope);
                    const htmlPath =
                      activeScope === 'root'
                        ? `${selectedProgram.slug}.html`
                        : `${activeScope}/${selectedProgram.slug}.html`;
                    const hasHtml = files.some((f) => f.toLowerCase() === htmlPath.toLowerCase());
                    if (programViewMode === 'preview' && hasHtml) {
                      const converterTheme = mapAtlasThemeToConverter(atlasTheme);
                      return (
                        <iframe
                          ref={iframeRef}
                          onLoad={attachIframeErrorMonitor}
                          key={`${selectedProgram.slug}-${activeScope}-${iframeKey}`}
                          title={`Visor ${selectedProgram.moduleCode} (${activeScope})`}
                          src={`/forms/${htmlPath}?theme=${encodeURIComponent(converterTheme)}&t=${iframeKey}`}
                          className="w-full h-[calc(100vh-260px)] min-h-[560px] rounded-xl border border-slate-800 bg-slate-950"
                        />
                      );
                    }
                    return (
                      <pre className="h-[calc(100vh-260px)] min-h-[560px] overflow-auto rounded-xl border border-slate-800 bg-slate-950 p-4 text-[11px] font-mono text-slate-200 leading-relaxed">
                        {programFileContent || '// Sin archivos en este scope. Cambia de país/scope o consulta a Jarvis.'}
                      </pre>
                    );
                  })()}
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-3 gap-3 text-xs">
                    <div>
                      <label className="text-[11px] text-slate-400 block mb-1">Colección</label>
                      <input
                        value={currentModel.coleccion || ''}
                        onChange={(e) => {
                          const next = { ...currentModel, coleccion: e.target.value };
                          setCurrentModel(next);
                          setJsonDraft(JSON.stringify(next, null, 2));
                        }}
                        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-sky-300"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-slate-400 block mb-1">Singular</label>
                      <input
                        value={currentModel.singular || ''}
                        onChange={(e) => {
                          const next = { ...currentModel, singular: e.target.value };
                          setCurrentModel(next);
                          setJsonDraft(JSON.stringify(next, null, 2));
                        }}
                        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-slate-400 block mb-1">Plural</label>
                      <input
                        value={currentModel.plural || ''}
                        onChange={(e) => {
                          const next = { ...currentModel, plural: e.target.value };
                          setCurrentModel(next);
                          setJsonDraft(JSON.stringify(next, null, 2));
                        }}
                        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5"
                      />
                    </div>
                  </div>

                  {editorMode === 'table' ? (
                    <div className="overflow-auto max-h-[450px] border border-slate-800 rounded-xl">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-950 text-slate-400 border-b border-slate-800 sticky top-0">
                          <tr>
                            <th className="px-3 py-2">#</th>
                            <th className="px-3 py-2">Campo</th>
                            <th className="px-3 py-2">Etiqueta</th>
                            <th className="px-3 py-2">Componente</th>
                            <th className="px-3 py-2">Cols</th>
                            <th className="px-3 py-2">Reglas</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/70">
                          {(currentModel.fields || []).map((f, i) => (
                            <tr key={`${f.name}-${i}`} className="hover:bg-slate-800/40">
                              <td className="px-3 py-2 text-slate-500 font-mono">{f.order ?? i + 1}</td>
                              <td className="px-3 py-2 font-mono text-sky-300">{f.name}</td>
                              <td className="px-3 py-2 text-slate-200">{f.label}</td>
                              <td className="px-3 py-2 font-mono text-slate-400">{f.component}</td>
                              <td className="px-3 py-2 text-slate-400">{f.gridCols || 6}</td>
                              <td className="px-3 py-2 space-x-1">
                                {f.required && (
                                  <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 text-[10px]">req</span>
                                )}
                                {f.formula && (
                                  <span className="px-1.5 py-0.5 rounded bg-violet-500/15 text-violet-300 text-[10px]">formula</span>
                                )}
                                {f.showIf && (
                                  <span className="px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300 text-[10px]">showIf</span>
                                )}
                                {f.rollup && (
                                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 text-[10px]">rollup</span>
                                )}
                              </td>
                            </tr>
                          ))}
                          {(!currentModel.fields || currentModel.fields.length === 0) && (
                            <tr>
                              <td colSpan={6} className="px-3 py-8 text-center text-slate-500">
                                Sin campos aún. Pídele a Jarvis en el panel derecho que diseñe este programa.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <textarea
                      value={jsonDraft}
                      onChange={(e) => setJsonDraft(e.target.value)}
                      className="w-full h-[450px] rounded-xl border border-slate-800 bg-slate-950 p-3 font-mono text-xs text-sky-200 focus:outline-none focus:border-sky-500"
                    />
                  )}
                </>
              )}
            </section>

            {copilotOpen && (
              <section className="lg:col-span-4 lg:relative min-h-[620px]">
                <JarvisCopilot
                  currentModel={currentModel}
                  activeScope={activeScope}
                  externalPrompt={diagnosePrompt}
                  activeTicket={activeTicket}
                  onSendToQa={async (ticket) => {
                    if (!ticket?.id) return;
                    const modSlug = selectedProgram?.slug || ticket.moduloCodigo;
                    let qaVersion = '';
                    if (modSlug && String(modSlug).toLowerCase() !== 'general') {
                      try {
                        const pubRes = await fetch('/api/forms/publish-version', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({
                            moduleCode: modSlug,
                            activeScope,
                            env: 'QA',
                          }),
                        });
                        const pubData = await pubRes.json();
                        if (pubRes.ok && pubData.version) {
                          qaVersion = pubData.version;
                        }
                      } catch {
                        // non-fatal
                      }
                    }
                    const tok = localStorage.getItem('omnia_dev_token') || '';
                    const stRes = await fetch(`/api/tickets/${encodeURIComponent(ticket.id)}/status`, {
                      method: 'POST',
                      headers: {
                        'Content-Type': 'application/json',
                        ...(tok ? { Authorization: `Bearer ${tok}` } : {}),
                      },
                      body: JSON.stringify({
                        estado: 'EN_PRUEBAS_QA',
                        tipo: 'ORACULO',
                        rol: 'ORACULO',
                        comentario: `Solución aplicada por Oráculo y publicada en Pruebas (QA)${
                          qaVersion ? ` (${qaVersion})` : ''
                        }. Por favor cambia el selector de Atlas a "Pruebas (QA)" para validar este módulo y confirmar.`,
                      }),
                    });
                    const stData = await stRes.json();
                    if (!stRes.ok) {
                      throw new Error(stData.error || 'No se pudo enviar a Pruebas (QA).');
                    }
                    setActiveTicket(stData.ticket || { ...ticket, estado: 'EN_PRUEBAS_QA' });
                    return { qaVersion };
                  }}
                  onCollapse={() => setCopilotOpen(false)}
                  onOpenSettings={() => setSettingsOpen(true)}
                  onPatchesApplied={() => setIframeKey((k) => k + 1)}
                  onApplySchema={(schema) => {
                    setSelectedProgram(null);
                    applyModelToDesigner(schema);
                  }}
                  onSaveSchema={handleSaveSchema}
                />
              </section>
            )}
          </div>
        )}

        {activeTab === 'sources' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section className="lg:col-span-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-4 space-y-3">
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'node', label: 'Node.js' },
                  { id: 'dotnet', label: '.NET' },
                  { id: 'forms', label: 'Atlas /forms/' },
                  { id: 'legacy', label: 'forms-legacy' },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => loadSourceTree(t.id)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer border ${
                      sourceTarget === t.id
                        ? 'border-sky-400 bg-sky-500/15 text-sky-300'
                        : 'border-slate-700 bg-slate-950 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <div className="text-[11px] text-slate-400 font-mono">
                {sourceFiles.length} archivos encontrados
              </div>
              <div className="max-h-[520px] overflow-y-auto space-y-1 pr-1">
                {sourceFiles.map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => openSourceFile(f)}
                    className={`w-full text-left px-2.5 py-1.5 rounded-lg text-[11px] font-mono truncate cursor-pointer ${
                      selectedSourceFile === f
                        ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                        : 'text-slate-300 hover:bg-slate-800/60'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </section>

            <section className="lg:col-span-8 rounded-2xl border border-slate-800 bg-slate-900/60 p-4 space-y-3">
              <div className="text-xs font-mono text-sky-300">
                {selectedSourceFile || 'Selecciona un archivo para inspeccionar'}
              </div>
              <pre className="h-[550px] overflow-auto rounded-xl border border-slate-800 bg-slate-950 p-4 text-[11px] font-mono text-slate-200 leading-relaxed">
                {sourceContent || '// El contenido del archivo aparecerá aquí'}
              </pre>
            </section>
          </div>
        )}

        {activeTab === 'oraculo' && (
          <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 space-y-5">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold">Consultar Oráculo RAG (acsel + schemas + Atlas /forms/)</h2>
                {expertRoles.length > 0 && (
                  <span className="text-[11px] text-slate-400">
                    Perfil activo:{' '}
                    <span className="text-sky-300 font-semibold">
                      {expertRoles.find((r) => r.id === ragRoleId)?.name || 'Programador Senior'}
                    </span>
                  </span>
                )}
              </div>
              {expertRoles.length > 0 && (
                <div className="flex flex-wrap gap-1.5 items-center">
                  <span className="text-[11px] text-slate-400 mr-1">Perfil:</span>
                  {expertRoles.map((r) => {
                    const active = ragRoleId === r.id;
                    return (
                      <button
                        key={r.id}
                        type="button"
                        title={r.description}
                        onClick={() => setRagRoleId(r.id)}
                        className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium cursor-pointer transition-colors ${
                          active
                            ? 'border-sky-500/60 bg-sky-500/20 text-sky-200'
                            : 'border-slate-800 bg-slate-950 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {r.short}
                      </button>
                    );
                  })}
                </div>
              )}
              {ragAttachments.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {ragAttachments.map((att) => (
                    <div
                      key={att.id}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-700 bg-slate-950 text-[11px] text-slate-200"
                    >
                      {att.previewUrl && (
                        <img src={att.previewUrl} alt={att.name} className="w-5 h-5 rounded object-cover" />
                      )}
                      <span className="max-w-[160px] truncate font-mono">{att.name}</span>
                      <button
                        type="button"
                        onClick={() => setRagAttachments((prev) => prev.filter((a) => a.id !== att.id))}
                        className="text-slate-400 hover:text-rose-400 cursor-pointer"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <form onSubmit={handleOraculoQuery} className="flex flex-wrap gap-2 items-center">
                <input
                  ref={ragFileInputRef}
                  type="file"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files?.length) handleRagFilesSelected(e.target.files);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => ragFileInputRef.current?.click()}
                  title="Adjuntar cualquier archivo o imagen (también puedes pegar con Ctrl/Cmd+V)"
                  className="p-2 rounded-xl border border-slate-700 bg-slate-950 hover:border-sky-500/40 text-slate-300 hover:text-sky-300 cursor-pointer"
                >
                  <Paperclip className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleRagToggleDictation}
                  title={ragListening ? 'Detener dictado' : 'Dictar consulta por voz (Voice-to-Text)'}
                  className={`p-2 rounded-xl border cursor-pointer transition-colors ${
                    ragListening
                      ? 'border-rose-500/60 bg-rose-500/20 text-rose-300 animate-pulse'
                      : 'border-slate-700 bg-slate-950 hover:border-sky-500/40 text-slate-300 hover:text-sky-300'
                  }`}
                >
                  {ragListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                </button>
                <input
                  type="text"
                  value={ragQuery}
                  onChange={(e) => setRagQuery(e.target.value)}
                  onPaste={(e) => {
                    const items = Array.from(e.clipboardData?.items || []);
                    const files = items.filter((it) => it.kind === 'file').map((it) => it.getAsFile()).filter(Boolean);
                    if (files.length > 0) {
                      e.preventDefault();
                      handleRagFilesSelected(files);
                    }
                  }}
                  placeholder="Consulta a Oráculo o pega/adjunta una imagen o archivo..."
                  className="flex-1 min-w-[240px] rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (ragAutoSpeak) stopSpeaking();
                    setRagAutoSpeak((v) => !v);
                  }}
                  title="Lectura automática en voz alta (Text-to-Voice)"
                  className={`px-2.5 py-2 rounded-xl border text-xs inline-flex items-center gap-1 cursor-pointer ${
                    ragAutoSpeak
                      ? 'border-sky-500/40 bg-sky-500/15 text-sky-300'
                      : 'border-slate-700 bg-slate-950 text-slate-400'
                  }`}
                >
                  {ragAutoSpeak ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                  Voz
                </button>
                <select
                  value={ragSkillOverride}
                  onChange={(e) => setRagSkillOverride(e.target.value)}
                  title="Elegir skill específico o detección automática por tecnología"
                  className="max-w-[220px] rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-violet-300"
                >
                  <option value="auto">Skill: Auto (tecnología)</option>
                  {groupSkillsByTech(ragSkillOptions.builtIn, ragSkillOptions.custom).map((grp) => (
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
                  type="submit"
                  disabled={ragLoading}
                  className="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {ragLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                  Consultar
                </button>
                {ragQuery.trim() && (
                  <button
                    type="button"
                    disabled={ragLoading}
                    onClick={() => runOraculoWithSkills(ragSkillOverride)}
                    title="Reaplicar los skills seleccionados sobre esta consulta"
                    className="px-3 py-2 rounded-xl border border-fuchsia-500/40 bg-fuchsia-500/15 hover:bg-fuchsia-500/25 text-fuchsia-300 font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${ragLoading ? 'animate-spin' : ''}`} />
                    Reaplicar Skills
                  </button>
                )}
              </form>
              {ragAnswer && (
                <div className="p-4 rounded-xl border border-slate-800 bg-slate-950/70 text-xs space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {ragActiveRole && (
                        <span className="px-2 py-0.5 rounded bg-sky-500/15 border border-sky-500/30 text-sky-300 text-[10px] font-semibold">
                          Perfil: {ragActiveRole.name}
                        </span>
                      )}
                      {ragSkillsUsed.length > 0 && (
                        <>
                          <span className="text-[10px] text-slate-400 font-semibold ml-1">Skills aplicados:</span>
                          {ragSkillsUsed.map((sk) => (
                            <span
                              key={sk.id}
                              className="px-2 py-0.5 rounded bg-fuchsia-500/15 border border-fuchsia-500/30 text-fuchsia-300 text-[10px] font-medium"
                            >
                              {sk.name} ({sk.tech})
                            </span>
                          ))}
                        </>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRagSpeak(ragAnswer)}
                      className="px-2.5 py-1 rounded-lg border border-slate-700 bg-slate-900 hover:border-sky-500/40 text-slate-300 text-[11px] inline-flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      {ragSpeaking ? <VolumeX className="w-3.5 h-3.5 text-rose-400" /> : <Volume2 className="w-3.5 h-3.5 text-sky-300" />}
                      {ragSpeaking ? 'Detener' : 'Escuchar'}
                    </button>
                  </div>
                  <div
                    className="text-slate-200 leading-relaxed space-y-1"
                    dangerouslySetInnerHTML={{ __html: formatResponseToHtml(ragAnswer) }}
                  />
                </div>
              )}
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-slate-400">Colecciones detectadas en BD acsel</h3>
              {collections.length === 0 ? (
                <p className="text-xs text-slate-500">No se detectaron colecciones locales o MongoDB no está accesible.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {collections.map((c) => (
                    <span key={c} className="px-2.5 py-1 rounded-lg border border-slate-700 bg-slate-950 text-xs font-mono text-sky-300">
                      {c}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {activeTab === 'skills' && <SkillsPlaybook onApplySkill={handleApplySkillInJarvis} />}

        {activeTab === 'publisher' && (
          <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 space-y-3">
            <h2 className="text-sm font-semibold">Formularios publicados en /forms/versions/</h2>
            {modules.length === 0 ? (
              <p className="text-xs text-slate-400">Sin módulos versionados detectados en {health?.formsDir || '/forms'}.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {modules.map((m) => (
                  <div key={m.moduleCode} className="p-3 rounded-xl border border-slate-800 bg-slate-950/70 space-y-1.5">
                    <div className="text-xs font-mono font-bold text-sky-300">{m.moduleCode}</div>
                    <div className="text-[11px] text-slate-400">
                      {m.versions.length} versiones ({m.versions.slice(0, 4).join(', ')})
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {activeTab === 'antigravity' && (
          <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 space-y-4 text-xs text-slate-300">
            <h2 className="text-sm font-semibold text-slate-100">Integración con Antigravity (MCP)</h2>
            <p className="leading-relaxed text-slate-400">
              <strong className="text-slate-200">Cómo funciona:</strong> Antigravity puede conectarse a{' '}
              <code className="text-sky-300">server/mcpServer.mjs</code> como un servidor MCP (Model Context Protocol).
              Así, cuando trabajes en el chat de Antigravity, el agente podrá usar directamente estas herramientas de tu entorno:
            </p>
            <ul className="list-disc pl-5 space-y-1 text-slate-300 font-mono text-[11px]">
              <li>inspect_acsel_collection — lee muestras reales de MongoDB acsel</li>
              <li>list_published_atlas_forms — lista módulos y versiones en Atlas /forms/</li>
              <li>read_source_file — lee archivos de forms, Node.js o .NET</li>
              <li>oraculo_query — consulta al Oráculo RAG unificado</li>
            </ul>
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold text-slate-300">
                Configuración para agregar en MCP Servers de Antigravity:
              </div>
              <pre className="p-3 rounded-xl border border-slate-800 bg-slate-950 font-mono text-[11px] text-sky-300 overflow-x-auto">{`{
  "mcpServers": {
    "omnia-developer": {
      "command": "node",
      "args": [
        "--env-file=/Users/macbookpro/Proyectos/developer/.env",
        "/Users/macbookpro/Proyectos/developer/server/mcpServer.mjs"
      ]
    }
  }
}`}</pre>
            </div>
          </section>
        )}

        {activeTab === 'tickets' && (
          <TicketsBacklogView
            authFetch={(url, opts = {}) => {
              const tok = localStorage.getItem('omnia_dev_token') || '';
              return fetch(url, {
                ...opts,
                headers: {
                  ...(opts.headers || {}),
                  ...(tok ? { Authorization: `Bearer ${tok}` } : {}),
                },
              });
            }}
            onSendTicketToOraculo={(ticket) => {
              const modCode = String(ticket.moduloCodigo || '').trim().toLowerCase();
              if (modCode && modCode !== 'general') {
                const match = programs.find(
                  (p) =>
                    String(p.moduleCode || '').toLowerCase() === modCode ||
                    String(p.slug || '').toLowerCase() === modCode
                );
                if (match) {
                  selectProgram(match, activeScope);
                }
              }
              const filesDesc = (ticket.archivosDigitales || [])
                .map(
                  (f, i) =>
                    `${i + 1}. Archivo: ${f.nombre} (${f.mimeType})\n   Explicación del usuario sobre esta evidencia: ${f.explicacionUsuario || 'Sin explicación específica.'}`
                )
                .join('\n');
              const bitacoraTxt = (ticket.bitacora || [])
                .map((b) => `- [${b.rol}] ${b.autorNombre || b.autor}: ${b.mensaje}`)
                .join('\n');
              const promptText =
                `CASO DE SOPORTE AUTOMÁTICO ${ticket.ticketNumber} (Prioridad: ${ticket.prioridad})\n` +
                `Título: ${ticket.titulo}\n` +
                `Módulo reportado: ${ticket.moduloNombre || ticket.moduloCodigo} (${ticket.moduloCodigo})\n` +
                `Reportado por: ${ticket.creadoPor?.fullName || ticket.creadoPor?.username}\n\n` +
                `Descripción del caso:\n${ticket.descripcion || 'Ver explicaciones en las evidencias adjuntas.'}\n\n` +
                (filesDesc ? `Archivo Digital adjunto (lee las imágenes/archivos adjuntos y la explicación de cada uno):\n${filesDesc}\n\n` : '') +
                (bitacoraTxt ? `Bitácora previa:\n${bitacoraTxt}\n\n` : '') +
                `Instrucción: Analiza la causa raíz técnica con base en las evidencias adjuntas y el código del módulo, y propón/prepara la solución concreta (parches o cambios exactos) para que el ingeniero de soporte solo confirme o dirija.`;
              const atts = (ticket.archivosDigitales || [])
                .filter((f) => f.dataBase64)
                .map((f) => ({
                  name: f.nombre,
                  mimeType: f.mimeType || 'application/octet-stream',
                  dataBase64: f.dataBase64,
                }));
              setActiveTicket(ticket);
              setCopilotOpen(true);
              setActiveTab('designer');
              setDiagnosePrompt({
                id: Date.now(),
                text: promptText,
                attachments: atts,
              });
            }}
          />
        )}
      </main>
      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onSaved={(data) => {
          if (data?.profiles) setProfiles(data.profiles);
          if (data?.activeProfile) setActiveProfile(data.activeProfile);
          loadPrograms(selectedProgram?.slug);
        }}
      />
      <GitPanelModal
        open={gitModalOpen}
        onClose={() => setGitModalOpen(false)}
        authUser={authUser}
        onGitUpdated={() => refreshGitStatus(selectedProgram?.slug || '')}
      />
    </div>
  );
}
