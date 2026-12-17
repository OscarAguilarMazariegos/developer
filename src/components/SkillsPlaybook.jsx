import { useState, useEffect } from 'react';
import { Sparkles, Plus, Pencil, Trash2, Search, CheckCircle2, XCircle, Loader2, Play } from 'lucide-react';

const TECH_OPTIONS = [
  { id: 'GLOBAL', label: 'GLOBAL (Todas las tecnologías)' },
  { id: 'forms_fmb', label: 'FMB · Formularios Oracle Forms (JSX)' },
  { id: 'forte_4gl', label: 'Forté · Módulos Forté 4GL' },
  { id: 'reports_rdf', label: 'RDF · Reportes Oracle Reports' },
  { id: 'sql', label: 'SQL · Consultas y Datos (Oracle / Mongo)' },
  { id: 'plsql', label: 'PL/SQL · Paquetes, Triggers y Procedimientos' },
  { id: 'backend_node', label: 'Node.js · Backend / BFF' },
  { id: 'backend_dotnet', label: '.NET · Backend C#' },
  { id: 'schema_designer', label: 'Designer · Esquemas Nuevos' },
];

const TECH_LABEL_MAP = Object.fromEntries(TECH_OPTIONS.map((t) => [t.id, t.label]));

const CATEGORY_OPTIONS = ['SOPORTE', 'AST_CODIGO', 'DATOS_MONGO', 'ARQUITECTURA'];

const EMPTY_FORM = {
  id: '',
  titulo: '',
  categoria: 'SOPORTE',
  tech: 'GLOBAL',
  triggers: '',
  instruccion: '',
  activo: true,
};

export default function SkillsPlaybook({ onApplySkill }) {
  const [skills, setSkills] = useState([]);
  const [builtIn, setBuiltIn] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [searchText, setSearchText] = useState('');
  const [techFilter, setTechFilter] = useState('TODAS');
  const [statusFilter, setStatusFilter] = useState('TODOS');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);

  const loadSkills = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/rag/skills');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error cargando skills');
      setSkills(data.skills || []);
      setBuiltIn(data.builtIn || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSkills();
  }, []);

  const openCreateModal = () => {
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEditModal = (skill) => {
    setForm({
      id: skill.id,
      titulo: skill.titulo || '',
      categoria: skill.categoria || 'SOPORTE',
      tech: skill.tech || skill.ambito || 'GLOBAL',
      triggers: Array.isArray(skill.triggers) ? skill.triggers.join(', ') : '',
      instruccion: skill.instruccion || '',
      activo: skill.activo !== false,
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.titulo.trim() || !form.instruccion.trim()) {
      setError('El título y la instrucción son obligatorios.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const isEdit = Boolean(form.id);
      const res = await fetch(isEdit ? `/api/rag/skills/${encodeURIComponent(form.id)}` : '/api/rag/skills', {
        method: isEdit ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          titulo: form.titulo.trim(),
          categoria: form.categoria,
          tech: form.tech,
          triggers: form.triggers,
          instruccion: form.instruccion.trim(),
          activo: form.activo,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error guardando skill');
      setModalOpen(false);
      await loadSkills();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (skill) => {
    try {
      const res = await fetch(`/api/rag/skills/${encodeURIComponent(skill.id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ activo: skill.activo === false }),
      });
      if (res.ok) await loadSkills();
    } catch {
      // ignore
    }
  };

  const handleDelete = async (skill) => {
    if (!window.confirm(`¿Eliminar el skill "${skill.titulo}" (${skill.id})?`)) return;
    try {
      const res = await fetch(`/api/rag/skills/${encodeURIComponent(skill.id)}`, {
        method: 'DELETE',
      });
      if (res.ok) await loadSkills();
    } catch {
      // ignore
    }
  };

  const filtered = skills.filter((s) => {
    const skillTech = s.tech || s.ambito || 'GLOBAL';
    if (techFilter !== 'TODAS' && skillTech !== techFilter) return false;
    if (statusFilter === 'ACTIVOS' && s.activo === false) return false;
    if (statusFilter === 'INACTIVOS' && s.activo !== false) return false;
    const q = searchText.trim().toLowerCase();
    if (!q) return true;
    return (
      String(s.titulo || '').toLowerCase().includes(q) ||
      String(s.instruccion || '').toLowerCase().includes(q) ||
      (s.triggers || []).some((t) => String(t).toLowerCase().includes(q))
    );
  });

  const activeCount = skills.filter((s) => s.activo !== false).length;
  const filteredBuiltIn = builtIn.filter((b) => techFilter === 'TODAS' || b.tech === techFilter);

  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold flex items-center gap-2 text-slate-100">
            <Sparkles className="w-4 h-4 text-fuchsia-400" />
            Playbook de Skills (Oráculo RAG + Jarvis Copilot)
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            {activeCount} skills activos de {skills.length} personalizados · Segmentados por tecnología para no mezclar reglas de Forms, Forté, Reportes o Backends.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-fuchsia-600 to-indigo-600 hover:from-fuchsia-500 hover:to-indigo-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Nuevo Skill
        </button>
      </div>

      {filteredBuiltIn.length > 0 && (
        <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-3 space-y-2">
          <div className="text-[11px] font-semibold text-slate-400">
            Skills base por tecnología (`skills/*/SKILL.md` — se activan automáticamente según el programa abierto):
          </div>
          <div className="flex flex-wrap gap-1.5">
            {filteredBuiltIn.map((b) => (
              <span
                key={b.id}
                title={b.description}
                className="px-2 py-0.5 rounded-lg border border-violet-500/30 bg-violet-500/10 text-violet-300 text-[11px]"
              >
                {b.name} <span className="text-violet-400/70 font-mono">({b.tech})</span>
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-1.5 items-center">
        <button
          type="button"
          onClick={() => setTechFilter('TODAS')}
          className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium cursor-pointer transition-colors ${
            techFilter === 'TODAS'
              ? 'border-fuchsia-500/60 bg-fuchsia-500/20 text-fuchsia-200'
              : 'border-slate-800 bg-slate-950 text-slate-400 hover:text-slate-200'
          }`}
        >
          Todas
        </button>
        {TECH_OPTIONS.map((t) => {
          const active = techFilter === t.id;
          const shortLabel = t.label.split(' · ')[0].replace(' (Todas las tecnologías)', '');
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTechFilter(t.id)}
              className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium cursor-pointer transition-colors ${
                active
                  ? 'border-fuchsia-500/60 bg-fuchsia-500/20 text-fuchsia-200'
                  : 'border-slate-800 bg-slate-950 text-slate-400 hover:text-slate-200'
              }`}
            >
              {shortLabel}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-2 items-center text-xs">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Buscar por título, trigger o instrucción..."
            className="w-full rounded-xl border border-slate-700 bg-slate-950 pl-8 pr-3 py-2 text-xs text-slate-100"
          />
        </div>
        <select
          value={techFilter}
          onChange={(e) => setTechFilter(e.target.value)}
          className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200"
        >
          <option value="TODAS">Todas las tecnologías</option>
          {TECH_OPTIONS.map((t) => (
            <option key={t.id} value={t.id}>
              {t.label}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200"
        >
          <option value="TODOS">Todos los estados</option>
          <option value="ACTIVOS">Solo activos</option>
          <option value="INACTIVOS">Solo inactivos</option>
        </select>
      </div>

      {error && (
        <div className="px-3 py-2 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-300 text-xs">
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-10 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin" /> Cargando Playbook de Skills...
        </div>
      ) : filtered.length === 0 ? (
        <div className="py-10 text-center rounded-xl border border-dashed border-slate-700 text-xs text-slate-400">
          No se encontraron skills con esos filtros. Crea uno nuevo para especializar a Oráculo y Jarvis.
        </div>
      ) : (
        <div className="space-y-5">
          {(() => {
            const groupsMap = new Map();
            for (const s of filtered) {
              const key = s.tech || s.ambito || 'GLOBAL';
              if (!groupsMap.has(key)) groupsMap.set(key, []);
              groupsMap.get(key).push(s);
            }
            const orderedKeys = [
              ...TECH_OPTIONS.map((t) => t.id).filter((id) => groupsMap.has(id)),
              ...Array.from(groupsMap.keys()).filter((k) => !TECH_OPTIONS.some((t) => t.id === k)),
            ];
            return orderedKeys.map((techKey) => {
              const items = groupsMap.get(techKey) || [];
              return (
                <div key={techKey} className="space-y-2.5">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-1.5">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-md bg-fuchsia-500/15 border border-fuchsia-500/30 text-fuchsia-300 text-[11px] font-semibold">
                        {TECH_LABEL_MAP[techKey] || techKey}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {items.length} {items.length === 1 ? 'skill' : 'skills'}
                      </span>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {items.map((s) => {
                      const isActive = s.activo !== false;
                      const skillTech = s.tech || s.ambito || 'GLOBAL';
                      return (
                        <div
                          key={s.id}
                          className={`rounded-xl border p-4 space-y-2.5 transition-colors ${
                            isActive
                              ? 'border-slate-700 bg-slate-950/70'
                              : 'border-slate-800/70 bg-slate-950/30 opacity-65'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 font-mono text-[10px]">
                                  {s.id}
                                </span>
                                <span className="px-2 py-0.5 rounded bg-fuchsia-500/15 border border-fuchsia-500/30 text-fuchsia-300 text-[10px] font-medium">
                                  {TECH_LABEL_MAP[skillTech] || skillTech}
                                </span>
                                <span className="px-1.5 py-0.5 rounded bg-sky-500/10 text-sky-300 text-[10px]">
                                  {s.categoria}
                                </span>
                              </div>
                              <h3 className="text-xs font-semibold text-slate-100 mt-1.5">{s.titulo}</h3>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              {onApplySkill && isActive && (
                                <button
                                  type="button"
                                  onClick={() => onApplySkill(s)}
                                  title="Aplicar este skill ahora en Jarvis sobre el programa activo"
                                  className="px-2 py-1 rounded-lg border border-fuchsia-500/40 bg-fuchsia-500/15 hover:bg-fuchsia-500/25 text-fuchsia-300 text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Play className="w-3 h-3" />
                                  Aplicar
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleToggleActive(s)}
                                className={`px-2 py-1 rounded-lg border text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                                  isActive
                                    ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                                    : 'border-slate-700 bg-slate-900 text-slate-400'
                                }`}
                              >
                                {isActive ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                                {isActive ? 'Activo' : 'Inactivo'}
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditModal(s)}
                                title="Editar skill"
                                className="p-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-300 cursor-pointer"
                              >
                                <Pencil className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDelete(s)}
                                title="Eliminar skill"
                                className="p-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-rose-900/40 text-rose-400 cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>

                          <p className="text-[11px] text-slate-300 leading-relaxed">{s.instruccion}</p>

                          {Array.isArray(s.triggers) && s.triggers.length > 0 && (
                            <div className="flex flex-wrap gap-1 pt-1">
                              {s.triggers.map((t) => (
                                <span
                                  key={t}
                                  className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-[10px] font-mono text-slate-400"
                                >
                                  {t}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            });
          })()}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSave}
            className="w-full max-w-lg rounded-2xl border border-slate-700 bg-slate-900 p-5 space-y-3.5 text-xs shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-100">
                {form.id ? `Editar Skill (${form.id})` : 'Nuevo Skill del Playbook'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-200 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Título *</label>
              <input
                type="text"
                value={form.titulo}
                onChange={(e) => setForm({ ...form, titulo: e.target.value })}
                placeholder="Ej: Validar coberturas médicas en Forté"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">
                  Tipo de Tecnología * <span className="text-slate-500">(FMB, RDF, Forté, SQL, PL/SQL, etc.)</span>
                </label>
                <select
                  value={form.tech}
                  onChange={(e) => setForm({ ...form, tech: e.target.value })}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100"
                  required
                >
                  {TECH_OPTIONS.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Categoría</label>
                <select
                  value={form.categoria}
                  onChange={(e) => setForm({ ...form, categoria: e.target.value })}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100"
                >
                  {CATEGORY_OPTIONS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">
                Triggers (palabras clave separadas por coma; vacío = siempre activo para su tecnología)
              </label>
              <input
                type="text"
                value={form.triggers}
                onChange={(e) => setForm({ ...form, triggers: e.target.value })}
                placeholder="Ej: cobertura, checkbox, asegurado, gastos medicos"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 font-mono"
              />
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Instrucción para Oráculo y Jarvis *</label>
              <textarea
                rows={4}
                value={form.instruccion}
                onChange={(e) => setForm({ ...form, instruccion: e.target.value })}
                placeholder="Describe exactamente qué debe analizar o cómo debe responder cuando se active este skill..."
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100"
                required
              />
            </div>

            <div className="flex items-center justify-between pt-2">
              <label className="inline-flex items-center gap-2 text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.activo}
                  onChange={(e) => setForm({ ...form, activo: e.target.checked })}
                />
                Skill activo
              </label>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-3 py-2 rounded-xl border border-slate-700 text-slate-300 hover:bg-slate-800 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-xl bg-fuchsia-600 hover:bg-fuchsia-500 text-white font-semibold cursor-pointer disabled:opacity-50"
                >
                  {saving ? 'Guardando...' : 'Guardar Skill'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
