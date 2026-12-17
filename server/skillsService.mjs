import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SKILLS_DIR = path.resolve(__dirname, '../skills');
const DB_DIR = path.resolve(__dirname, '../db');
const RAG_SKILLS_FILE = path.join(DB_DIR, 'rag_skills.json');

const DEFAULT_PLAYBOOK_SKILLS = [
  {
    id: 'SKL_001',
    titulo: 'Inspector de Colecciones y Semillas acsel',
    categoria: 'DATOS_MONGO',
    tech: 'GLOBAL',
    triggers: ['acsel', 'coleccion', 'colección', 'mongo', 'semilla', 'tabla', 'lov', 'campos'],
    activo: true,
    instruccion:
      'Cuando la consulta involucre colecciones operativas, semillas o tablas de LOV en MongoDB acsel, detalla las colecciones existentes, sus campos inferidos y cómo se relacionan con los módulos activos.',
    fechaCreacion: '2026-12-16T00:00:00.000Z',
  },
  {
    id: 'SKL_002',
    titulo: 'Análisis de Impacto ante Cambios (What-If)',
    categoria: 'ARQUITECTURA',
    tech: 'GLOBAL',
    triggers: ['impacto', 'que pasa si', 'qué pasa si', 'afecta', 'dependencia', 'quien llama', 'quién llama'],
    activo: true,
    instruccion:
      'Estructura el análisis de impacto en secciones claras: 1) Qué hace el módulo/función, 2) Qué vistas o controladores lo invocan, 3) Qué tablas/colecciones acsel lee o modifica, y 4) Riesgos principales antes de aplicar el cambio.',
    fechaCreacion: '2026-12-16T00:00:00.000Z',
  },
  {
    id: 'SKL_003',
    titulo: 'Soporte Formularios FMB (JSX / forms_src)',
    categoria: 'SOPORTE',
    tech: 'forms_fmb',
    triggers: ['tab', 'pestaña', 'pestana', 'bloque', 'consorci', 'formulario', 'fmb', 'showif', 'campo'],
    activo: true,
    instruccion:
      'En formularios FMB, verifica siempre el fuente legible en forms_src (.html JSX) y su _logic.js asociado antes de proponer cambios, sincronizando allTabIds, botón data-tab y panel accordion-section.',
    fechaCreacion: '2026-12-16T00:00:00.000Z',
  },
  {
    id: 'SKL_004',
    titulo: 'Soporte Módulos Forté 4GL (forte_*)',
    categoria: 'SOPORTE',
    tech: 'forte_4gl',
    triggers: ['forte', 'asegurado', 'cobertura', 'checkbox', 'lista', 'estado', 'backend'],
    activo: true,
    instruccion:
      'En módulos Forté 4GL (forte_*), analiza el HTML autocontenido en forms/, su forteAst y los endpoints Node.js en business/ y persistence/. Nunca apliques convenciones de FMB (allTabIds / fmb-dialog-modals).',
    fechaCreacion: '2026-12-16T00:00:00.000Z',
  },
  {
    id: 'SKL_005',
    titulo: 'Soporte Reportes RDF (RPT_*)',
    categoria: 'SOPORTE',
    tech: 'reports_rdf',
    triggers: ['reporte', 'rpt_', 'columna', 'sql', 'data model', 'parametro', 'parámetro', 'ejecutar', 'ciecaja'],
    activo: true,
    instruccion:
      'En reportes RDF (RPT_*), cruza los parámetros P_*, la consulta SQL/Data Model, el método BFF OP_RPT_*_EJECUTAR en whitelist/business y las tablas renderizadas en el HTML del reporte.',
    fechaCreacion: '2026-12-16T00:00:00.000Z',
  },
];

function parseFrontmatter(raw) {
  const text = String(raw || '');
  const match = text.match(/^---\s*\n([\s\S]*?)\n---\s*\n?([\s\S]*)$/);
  if (!match) {
    return { meta: {}, body: text.trim() };
  }
  const meta = {};
  for (const line of match[1].split('\n')) {
    const idx = line.indexOf(':');
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim();
    const val = line.slice(idx + 1).trim().replace(/^["']|["']$/g, '');
    if (key) meta[key] = val;
  }
  return { meta, body: match[2].trim() };
}

export async function loadAllSkills() {
  if (!fsSync.existsSync(SKILLS_DIR)) return [];
  const entries = await fs.readdir(SKILLS_DIR, { withFileTypes: true });
  const skills = [];
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const skillPath = path.join(SKILLS_DIR, entry.name, 'SKILL.md');
    if (!fsSync.existsSync(skillPath)) continue;
    const raw = await fs.readFile(skillPath, 'utf8');
    const { meta, body } = parseFrontmatter(raw);
    skills.push({
      id: meta.id || entry.name,
      name: meta.name || entry.name,
      tech: meta.tech || 'general',
      description: meta.description || '',
      instructions: body,
    });
  }
  return skills.sort((a, b) => a.name.localeCompare(b.name));
}

export async function readCustomSkills() {
  await fs.mkdir(DB_DIR, { recursive: true });
  if (!fsSync.existsSync(RAG_SKILLS_FILE)) {
    await fs.writeFile(RAG_SKILLS_FILE, JSON.stringify(DEFAULT_PLAYBOOK_SKILLS, null, 2), 'utf8');
    return [...DEFAULT_PLAYBOOK_SKILLS];
  }
  try {
    const raw = await fs.readFile(RAG_SKILLS_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function saveCustomSkills(skills) {
  await fs.mkdir(DB_DIR, { recursive: true });
  await fs.writeFile(RAG_SKILLS_FILE, JSON.stringify(skills, null, 2), 'utf8');
}

export async function matchCustomSkillsForQuery({ query = '', tech = 'GLOBAL', allowGlobal = true }) {
  const custom = await readCustomSkills();
  const q = String(query || '').toLowerCase();
  const matched = [];
  for (const s of custom) {
    if (s.activo === false) continue;
    const skillTech = String(s.tech || s.ambito || 'GLOBAL');
    const isGlobal = skillTech.toUpperCase() === 'GLOBAL';
    const isSqlSkill = skillTech === 'sql' && /\b(sql|query|consulta|select|join|tabla|columna|oracle|mongo)\b/i.test(q);
    const isPlsqlSkill = skillTech === 'plsql' && /\b(pl\/?sql|procedure|function|trigger|package|pr_|cursor)\b/i.test(q);
    if (!isGlobal && !isSqlSkill && !isPlsqlSkill && skillTech !== tech) continue;
    if (isGlobal && !allowGlobal) continue;

    const triggers = Array.isArray(s.triggers) ? s.triggers : [];
    const hit = triggers.length === 0 || triggers.some((t) => q.includes(String(t || '').toLowerCase()));
    if (hit) {
      matched.push(s);
    }
  }
  return matched;
}

export function detectProgramTechnology({ currentModel, ragContext, userPrompt = '', collectionHint = '' }) {
  const col = String(currentModel?.coleccion || collectionHint || '').toLowerCase();
  const srcFile = String(ragContext?.editableSourceFile || '').toLowerCase();
  const baseName = path.basename(srcFile);
  const prompt = String(userPrompt || '').toLowerCase();

  if (col.startsWith('forte_') || baseName.startsWith('forte_') || srcFile.includes('/forte_') || /\bforte[_ ]/i.test(prompt)) {
    return 'forte_4gl';
  }
  if (col.startsWith('rpt_') || baseName.startsWith('rpt_') || srcFile.includes('/rpt_') || /\b(rpt_|reporte\s+rdf|ciecaja)\b/i.test(prompt)) {
    return 'reports_rdf';
  }
  if (ragContext?.editableSourceTarget === 'forms_src' || ragContext?.editableSourceTarget === 'forms') {
    return 'forms_fmb';
  }
  if (/\b(\.net|c#|csharp|controller\.cs|dotnet)\b/i.test(prompt)) {
    return 'backend_dotnet';
  }
  if (/\b(whitelist|bff|endpoint|node\.js|nodejs|persistence|business\/)\b/i.test(prompt) && !col) {
    return 'backend_node';
  }
  if ((currentModel?.fields && currentModel.fields.length > 0) || /\b(nuevo esquema|nuevo programa|model_definitions|rollup|showif)\b/i.test(prompt)) {
    return 'schema_designer';
  }
  return 'forms_fmb';
}

export const EXPERT_ROLES = [
  {
    id: 'senior_dev',
    name: 'Programador Senior Full-Stack',
    short: 'Senior Full-Stack',
    description: 'Visión integral UI + BFF + Persistencia; analiza impacto, código real y soluciones listas para implementar.',
    preferredTechs: ['backend_node'],
    preferredSkillIds: ['SKL_002'],
    systemPersona:
      'Actúas como Programador Senior Full-Stack especialista en Atlas. Evalúas impacto de punta a punta (UI, BFF, Node.js/.NET y MongoDB acsel), propones código limpio, reutilizable y sin duplicación, y señalas riesgos técnicos antes de tocar producción.',
  },
  {
    id: 'data_architect',
    name: 'Arquitecto de Datos (Oracle / MongoDB)',
    short: 'Arquitecto Datos',
    description: 'Experto en colecciones acsel, esquemas, relaciones, índices, semillas, SQL y PL/SQL.',
    preferredTechs: ['sql', 'plsql'],
    preferredSkillIds: ['SKL_001', 'SKL_002'],
    systemPersona:
      'Actúas como Arquitecto de Datos Senior (Oracle + MongoDB acsel). Priorizas la integridad referencial, estructura de documentos/colecciones, llaves (IDEPOL, IDECON, etc.), consultas SQL/Data Model eficientes, índices y consistencia de semillas.',
  },
  {
    id: 'backend_expert',
    name: 'Experto en Backend (Node.js BFF / .NET)',
    short: 'Experto Backend',
    description: 'Especialista en fachada BFF /api, whitelist, capas business/persistence y controladores C# .NET.',
    preferredTechs: ['backend_node', 'backend_dotnet'],
    preferredSkillIds: ['SKL_007'],
    systemPersona:
      'Actúas como Arquitecto/Experto en Backend (Node.js BFF y .NET). Te enfocas en contratos de la fachada POST /api, WhitelistService, desacoplamiento en capas business/ y persistence/, manejo de tokens, adaptadores por país y resiliencia.',
  },
  {
    id: 'frontend_expert',
    name: 'Experto en Frontend (FMB / Forté / RDF)',
    short: 'Experto Frontend',
    description: 'Especialista en React/JSX (forms_src), _logic.js, HTML autocontenido Forté, Reportes RDF y temas Atlas.',
    preferredTechs: [],
    preferredSkillIds: ['SKL_003', 'SKL_004', 'SKL_005'],
    systemPersona:
      'Actúas como Experto en Frontend Atlas (React/JSX en forms_src, _logic.js, módulos Forté 4GL y Reportes RDF). Priorizas UX, consistencia de pestañas/bloques, validaciones en pantalla, soporte multi-tema (legacy, macOS, oscuro) y cero errores de render.',
  },
  {
    id: 'qa_engineer',
    name: 'Ingeniero QA / UAT',
    short: 'Ingeniero QA',
    description: 'Enfocado en matrices de pruebas, casos positivos/negativos, regresiones y datos reales de acsel.',
    preferredTechs: [],
    preferredSkillIds: ['SKL_008', 'SKL_001'],
    systemPersona:
      'Actúas como Ingeniero QA / UAT Senior. Diseñas matrices de prueba exhaustivas (camino feliz, casos límite, negativos y regresiones) usando datos reales observados en acsel, validaciones de campos y mensajes esperados.',
  },
  {
    id: 'support_sre',
    name: 'Especialista de Soporte & Diagnóstico',
    short: 'Soporte / SRE',
    description: 'Enfocado en causa raíz de tickets, errores de runtime, trazabilidad multi-capa y fixes seguros.',
    preferredTechs: ['backend_node'],
    preferredSkillIds: ['SKL_007', 'SKL_002'],
    systemPersona:
      'Actúas como Especialista Senior de Soporte y Diagnóstico (SRE). Buscas la causa raíz exacta en logs, errores HTTP/BFF, permisos de whitelist, sintaxis o datos faltantes en acsel, y propones la corrección mínima segura con plan de rollback.',
  },
  {
    id: 'functional_analyst',
    name: 'Analista Funcional & Documentador',
    short: 'Analista Funcional',
    description: 'Traduce lógica técnica a lenguaje de negocio, manuales operativos y especificaciones funcionales.',
    preferredTechs: [],
    preferredSkillIds: ['SKL_006', 'SKL_009'],
    systemPersona:
      'Actúas como Analista Funcional Senior. Traduces código, consultas y reglas técnicas en explicaciones claras de negocio, flujos paso a paso para usuarios finales, manuales operativos y especificaciones funcionales.',
  },
  {
    id: 'security_auditor',
    name: 'Auditor de Seguridad & Arquitectura BFF',
    short: 'Auditor Seguridad',
    description: 'Enfocado en cifrado ECDH/AES-GCM, validación de payloads, whitelist BFF, roles y prevención de brechas.',
    preferredTechs: ['backend_node', 'backend_dotnet'],
    preferredSkillIds: ['SKL_002'],
    systemPersona:
      'Actúas como Auditor de Seguridad de Aplicaciones. Revisas exposición de endpoints, validación de tokens/sesión, whitelist de métodos BFF, manejo de datos sensibles de asegurados, cifrado E2E (ECDH P-256 + AES-256-GCM) y riesgos de inyección.',
  },
];

export function listExpertRoles() {
  return EXPERT_ROLES.map(({ id, name, short, description }) => ({ id, name, short, description }));
}

export function getExpertRole(roleId) {
  return EXPERT_ROLES.find((r) => r.id === roleId) || EXPERT_ROLES[0];
}

export function buildGeminiParts(promptText, attachments = []) {
  const list = Array.isArray(attachments) ? attachments : [];
  const textBlocks = [];
  const inlineParts = [];

  for (const att of list) {
    if (!att || typeof att !== 'object') continue;
    const name = String(att.name || 'archivo').slice(0, 140);
    const mime = String(att.mimeType || '').toLowerCase();
    if (att.textContent) {
      textBlocks.push(`\n\n[ARCHIVO ADJUNTO: ${name} (${mime || 'texto'})]\n${String(att.textContent).slice(0, 24000)}`);
    } else if (att.dataBase64 && (mime.startsWith('image/') || mime === 'application/pdf' || mime.startsWith('audio/') || mime.startsWith('video/'))) {
      inlineParts.push({
        inlineData: {
          mimeType: mime,
          data: String(att.dataBase64),
        },
      });
    }
  }

  const fullText = `${promptText}${textBlocks.join('')}`;
  return [{ text: fullText }, ...inlineParts];
}

export async function selectSkillsForContext({ currentModel, ragContext, userPrompt = '', skillOverride = 'auto', roleId = 'senior_dev' }) {
  const all = await loadAllSkills();
  const activeRole = getExpertRole(roleId);
  const detectedTech = detectProgramTechnology({ currentModel, ragContext, userPrompt });

  if (skillOverride && skillOverride !== 'auto') {
    const chosenBuiltIn = all.find((s) => s.id === skillOverride);
    if (chosenBuiltIn) {
      const customMatched = await matchCustomSkillsForQuery({ query: userPrompt, tech: chosenBuiltIn.tech });
      const merged = [
        chosenBuiltIn,
        ...customMatched.map((c) => ({
          id: c.id,
          name: c.titulo,
          tech: c.tech || 'GLOBAL',
          description: c.categoria || '',
          instructions: c.instruccion,
        })),
      ];
      return {
        detectedTech: chosenBuiltIn.tech,
        activeRole,
        activeSkills: merged,
        allSkills: all,
      };
    }

    const customAll = await readCustomSkills();
    const chosenCustom = customAll.find((c) => c.id === skillOverride);
    if (chosenCustom) {
      const targetTech =
        chosenCustom.tech && chosenCustom.tech !== 'GLOBAL' && chosenCustom.tech !== 'sql' && chosenCustom.tech !== 'plsql'
          ? chosenCustom.tech
          : detectedTech;
      const baseTechSkills = all.filter((s) => s.tech === targetTech);
      const customObj = {
        id: chosenCustom.id,
        name: chosenCustom.titulo,
        tech: chosenCustom.tech || 'GLOBAL',
        description: chosenCustom.categoria || '',
        instructions: chosenCustom.instruccion,
      };
      return {
        detectedTech: targetTech,
        activeRole,
        activeSkills: [...baseTechSkills, customObj],
        allSkills: all,
      };
    }
  }

  const primary = all.filter((s) => s.tech === detectedTech);
  const selected = [...primary];

  // Si es UI (FMB, Forté o RDF) y la solicitud pide cambios de backend/SQL/BFF, incluir solo el skill backend pertinente
  const isUiTech = detectedTech === 'forms_fmb' || detectedTech === 'forte_4gl' || detectedTech === 'reports_rdf';
  if (isUiTech) {
    const prompt = String(userPrompt || '');
    if (/\b(\.net|c#|csharp|\.cs)\b/i.test(prompt)) {
      const dotnet = all.find((s) => s.tech === 'backend_dotnet');
      if (dotnet && !selected.some((s) => s.id === dotnet.id)) selected.push(dotnet);
    } else if (/\b(backend|node|bff|whitelist|sql|consulta|oracle|mongo|persistence|business|endpoint)\b/i.test(prompt)) {
      const node = all.find((s) => s.tech === 'backend_node');
      if (node && !selected.some((s) => s.id === node.id)) selected.push(node);
    }
  }

  // Agregar skills base sugeridos por el perfil activo (ej. backend_node / backend_dotnet para Experto Backend)
  for (const prefTech of activeRole.preferredTechs || []) {
    if (prefTech === 'forms_fmb' || prefTech === 'forte_4gl' || prefTech === 'reports_rdf') continue;
    for (const s of all.filter((item) => item.tech === prefTech)) {
      if (!selected.some((x) => x.id === s.id)) selected.push(s);
    }
  }

  // Agregar skills personalizados del Playbook que coincidan por tecnología/triggers O por afinidad del perfil
  const customAll = await readCustomSkills();
  const customMatched = await matchCustomSkillsForQuery({ query: userPrompt, tech: detectedTech });
  const rolePreferredCustom = customAll.filter((c) => {
    if (c.activo === false) return false;
    if (!(activeRole.preferredSkillIds || []).includes(c.id)) return false;
    const cTech = String(c.tech || 'GLOBAL');
    return cTech === 'GLOBAL' || cTech === 'sql' || cTech === 'plsql' || cTech === detectedTech;
  });

  for (const c of [...customMatched, ...rolePreferredCustom]) {
    if (!selected.some((s) => s.id === c.id)) {
      selected.push({
        id: c.id,
        name: c.titulo,
        tech: c.tech || 'GLOBAL',
        description: c.categoria || '',
        instructions: c.instruccion,
      });
    }
  }

  return {
    detectedTech,
    activeRole,
    activeSkills: selected,
    allSkills: all,
  };
}
