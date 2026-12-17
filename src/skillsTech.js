export const TECH_OPTIONS = [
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

export const TECH_LABEL_MAP = Object.fromEntries(TECH_OPTIONS.map((t) => [t.id, t.label]));

export function groupSkillsByTech(builtIn = [], custom = []) {
  const map = new Map();
  for (const s of builtIn) {
    const k = s.tech || 'GLOBAL';
    if (!map.has(k)) map.set(k, []);
    map.get(k).push({ id: s.id, label: `[Base] ${s.name}` });
  }
  for (const s of custom) {
    const k = s.tech || s.ambito || 'GLOBAL';
    if (!map.has(k)) map.set(k, []);
    map.get(k).push({ id: s.id, label: `${s.id} · ${s.titulo}` });
  }
  const orderedKeys = [
    ...TECH_OPTIONS.map((t) => t.id).filter((id) => map.has(id)),
    ...Array.from(map.keys()).filter((k) => !TECH_OPTIONS.some((t) => t.id === k)),
  ];
  return orderedKeys.map((k) => ({
    tech: k,
    label: TECH_LABEL_MAP[k] || k,
    items: map.get(k),
  }));
}
