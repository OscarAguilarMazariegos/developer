import { useEffect, useRef, useState } from 'react';
import {
  Blocks,
  Code2,
  Cpu,
  Database,
  Eye,
  Layers,
  Loader2,
  LogOut,
  PanelRightOpen,
  Plus,
  RefreshCw,
  Rocket,
  Save,
  Search,
  Table2,
} from 'lucide-react';
import JarvisCopilot from './components/JarvisCopilot.jsx';
import SettingsModal from './components/SettingsModal.jsx';
import LandingLogin from './components/LandingLogin.jsx';
import { getSkinTheme } from './themeSkins.js';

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
  const [programFileName, setProgramFileName] = useState('');
  const [programFileContent, setProgramFileContent] = useState('');
  const [programViewMode, setProgramViewMode] = useState('preview');
  const [copilotOpen, setCopilotOpen] = useState(true);
  const [iframeKey, setIframeKey] = useState(0);
  const [publishing, setPublishing] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [profiles, setProfiles] = useState([]);
  const [activeProfile, setActiveProfile] = useState(null);
  const [atlasThemes, setAtlasThemes] = useState([]);
  const [atlasTheme, setAtlasTheme] = useState('legado');
  const iframeRef = useRef(null);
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
  const [ragLoading, setRagLoading] = useState(false);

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
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    const targetTheme = mapAtlasThemeToConverter(atlasTheme);
    win.postMessage({ type: 'FMB_CHANGE_THEME', theme: targetTheme }, '*');
    if (targetTheme !== atlasTheme) {
      win.postMessage({ type: 'FMB_CHANGE_THEME', theme: atlasTheme }, '*');
    }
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

  const openSourceFile = async (filePath) => {
    setSelectedSourceFile(filePath);
    try {
      const res = await fetch(
        `/api/sources/file?target=${encodeURIComponent(sourceTarget)}&path=${encodeURIComponent(filePath)}`
      );
      const data = await res.json();
      setSourceContent(data.content || data.error || '');
    } catch (err) {
      setSourceContent(`Error: ${err.message}`);
    }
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

  const handleOraculoQuery = async (e) => {
    e.preventDefault();
    if (!ragQuery.trim() || ragLoading) return;
    setRagLoading(true);
    setRagAnswer('');
    try {
      const res = await fetch('/api/oraculo/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: ragQuery }),
      });
      const data = await res.json();
      setRagAnswer(data.answer || data.error || 'Sin respuesta');
    } catch (err) {
      setRagAnswer(`Error: ${err.message}`);
    } finally {
      setRagLoading(false);
    }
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

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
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
          { id: 'publisher', label: `Publicador Atlas (${modules.length} módulos)`, icon: Rocket },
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
        {activeTab === 'designer' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <section
              className={`${
                copilotOpen ? 'lg:col-span-8' : 'lg:col-span-12'
              } rounded-2xl border border-slate-800 bg-slate-900/60 p-4 space-y-3 transition-all`}
            >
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
                    className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-mono text-sky-300"
                  >
                    {!selectedProgram && <option value="__new__">{currentModel.coleccion} (nuevo programa)</option>}
                    {programs.map((p) => (
                      <option key={p.slug} value={p.slug}>
                        {p.moduleCode} · {p.nombre} [{p.backendPreferido || 'nodejs'}]
                      </option>
                    ))}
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
                              { id: 'legado', label: 'Legado' },
                              { id: 'macos', label: 'macOS' },
                              { id: 'bento', label: 'Bento' },
                              { id: 'acordeon', label: 'Acordeón' },
                              { id: 'iphone-glass', label: 'iPhone Glass' },
                              { id: 'tabler', label: 'Tabler Web' },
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
              <section className="lg:col-span-4">
                <JarvisCopilot
                  currentModel={currentModel}
                  activeScope={activeScope}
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
            <div className="space-y-2">
              <h2 className="text-sm font-semibold">Consultar Oráculo RAG (acsel + schemas + Atlas /forms/)</h2>
              <form onSubmit={handleOraculoQuery} className="flex gap-2">
                <input
                  type="text"
                  value={ragQuery}
                  onChange={(e) => setRagQuery(e.target.value)}
                  placeholder="Ej: ¿Qué campos tienen las colecciones de pólizas o clientes en acsel?"
                  className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100"
                />
                <button
                  type="submit"
                  disabled={ragLoading}
                  className="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {ragLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                  Consultar
                </button>
              </form>
              {ragAnswer && (
                <div className="p-4 rounded-xl border border-slate-800 bg-slate-950/70 text-xs whitespace-pre-wrap text-slate-200 leading-relaxed">
                  {ragAnswer}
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
    </div>
  );
}
