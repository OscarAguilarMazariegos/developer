import { useEffect, useState } from 'react';
import { Blocks, Cpu, Database, Layers, Rocket, Sparkles } from 'lucide-react';

export default function App() {
  const [health, setHealth] = useState(null);
  const [collections, setCollections] = useState([]);
  const [modules, setModules] = useState([]);
  const [activeTab, setActiveTab] = useState('designer');

  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then(setHealth)
      .catch(() => {});
    fetch('/api/oraculo/collections')
      .then((r) => r.json())
      .then((d) => setCollections(d.collections || []))
      .catch(() => {});
    fetch('/api/forms/published')
      .then((r) => r.json())
      .then((d) => setModules(d.modules || []))
      .catch(() => {});
  }, []);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <header className="border-b border-slate-800 bg-slate-900/70 backdrop-blur px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-sky-500/15 border border-sky-400/40 flex items-center justify-center text-sky-400">
            <Blocks className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base font-bold tracking-tight">
              OMNIA Developer Studio
            </h1>
            <p className="text-xs text-slate-400">
              Forms Low-Code (corredurIA) + Oráculo RAG (fmbconverter) + Publicador Atlas + Antigravity MCP
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs">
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
            v0.1.0 · :{health?.port || 4180}
          </span>
        </div>
      </header>

      <nav className="px-6 pt-3 border-b border-slate-800 flex gap-2 text-xs">
        {[
          { id: 'designer', label: 'Diseñador Forms', icon: Layers },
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
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 py-2.5 border-b-2 inline-flex items-center gap-2 cursor-pointer font-medium transition-colors ${
                active
                  ? 'border-sky-400 text-sky-300'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </nav>

      <main className="flex-1 p-6 max-w-6xl w-full mx-auto space-y-6">
        {activeTab === 'designer' && (
          <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 space-y-4">
            <div className="flex items-center gap-2 text-sky-400 text-sm font-semibold">
              <Sparkles className="w-4 h-4" />
              <span>Proyecto Base Inicializado</span>
            </div>
            <p className="text-sm text-slate-300 leading-relaxed">
              Este entorno ya está listo para abrirse en Antigravity e integrar el motor declarativo de <strong>corredurIA/forms</strong>, el contexto RAG de <strong>fmbconverter/oraculo</strong> y la compilación directa hacia la tríada de archivos de <strong>Atlas Runtime</strong>.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div className="p-4 rounded-xl border border-slate-800 bg-slate-950/60 space-y-1">
                <div className="font-semibold text-slate-200">1. Esquema Declarativo</div>
                <p className="text-slate-400">Campos, subdocumentos, maestro-detalle, fórmulas y reglas visuales en .schema.json.</p>
              </div>
              <div className="p-4 rounded-xl border border-slate-800 bg-slate-950/60 space-y-1">
                <div className="font-semibold text-slate-200">2. Contexto Oráculo RAG</div>
                <p className="text-slate-400">Lectura real de colecciones acsel y métodos disponibles en Node.js/.NET.</p>
              </div>
              <div className="p-4 rounded-xl border border-slate-800 bg-slate-950/60 space-y-1">
                <div className="font-semibold text-slate-200">3. Publicación Versionada</div>
                <p className="text-slate-400">Emisión de .html, _view.js y _logic.js en /forms/versions/ para Atlas.</p>
              </div>
            </div>
          </section>
        )}

        {activeTab === 'oraculo' && (
          <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 space-y-3">
            <h2 className="text-sm font-semibold">Colecciones detectadas en BD acsel</h2>
            {collections.length === 0 ? (
              <p className="text-xs text-slate-400">No se detectaron colecciones locales o MongoDB no está accesible.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {collections.map((c) => (
                  <span key={c} className="px-2.5 py-1 rounded-lg border border-slate-700 bg-slate-950 text-xs font-mono text-sky-300">
                    {c}
                  </span>
                ))}
              </div>
            )}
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
          <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 space-y-2 text-xs text-slate-300">
            <h2 className="text-sm font-semibold text-slate-100">Servidor MCP para Antigravity</h2>
            <p>Archivo listo en <code className="text-sky-300">server/mcpServer.mjs</code> (comando <code className="text-sky-300">npm run mcp</code>) para conectar el diseñador y Oráculo RAG directamente como herramientas MCP en Antigravity.</p>
          </section>
        )}
      </main>
    </div>
  );
}
