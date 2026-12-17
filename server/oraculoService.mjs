import fs from 'node:fs/promises';
import path from 'node:path';
import { walkSourceFiles, findRelevantSourceSnippets } from './sourcesService.mjs';
import { selectSkillsForContext, buildGeminiParts } from './skillsService.mjs';

const API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models/';

function extractFieldPaths(doc, prefix = '', out = new Set()) {
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) return out;
  for (const [key, val] of Object.entries(doc)) {
    if (key === '_id') continue;
    const full = prefix ? `${prefix}.${key}` : key;
    out.add(full);
    if (val && typeof val === 'object' && !Array.isArray(val) && !(val instanceof Date)) {
      if (full.split('.').length < 3) {
        extractFieldPaths(val, full, out);
      }
    }
  }
  return out;
}

/**
 * Lista los módulos publicados en FMB_FORMS_DIR/versions/.
 */
export async function listPublishedForms(formsDir) {
  const versionsRoot = path.join(formsDir, 'versions');
  try {
    const dirs = await fs.readdir(versionsRoot, { withFileTypes: true });
    const modules = [];
    for (const d of dirs) {
      if (!d.isDirectory() || d.name.startsWith('._')) continue;
      const files = await fs.readdir(path.join(versionsRoot, d.name));
      const versions = files
        .filter((f) => f.endsWith('.html') && !f.startsWith('._'))
        .map((f) => f.replace(/\.html$/i, ''))
        .sort()
        .reverse();
      modules.push({ moduleCode: d.name.toUpperCase(), versions });
    }
    return modules.sort((a, b) => a.moduleCode.localeCompare(b.moduleCode));
  } catch {
    return [];
  }
}

/**
 * Construye el contexto RAG unificado:
 * 1) BD developer (model_definitions, menus, opciones, whitelist)
 * 2) BD acsel (colecciones reales + muestras)
 * 3) Fuentes Backend Node.js (NODE_BACKEND_DIR)
 * 4) Fuentes Backend .NET (DOTNET_BACKEND_DIR)
 * 5) Formularios publicados en Atlas (FMB_FORMS_DIR/versions/)
 */
export async function getOraculoContext({
  getAcselDb,
  getDeveloperDb,
  formsDir,
  srcFormsDir,
  nodeBackendDir,
  dotnetBackendDir,
  acselDbName = 'acsel',
  developerDbName = 'developer',
  query = '',
  activeModel = null,
  activeScope = 'root',
  collectionHint = '',
}) {
  const [publishedModules, nodeFiles, dotnetFiles] = await Promise.all([
    listPublishedForms(formsDir),
    walkSourceFiles(nodeBackendDir, 200),
    walkSourceFiles(dotnetBackendDir, 200),
  ]);

  const activeSlug = activeModel?.coleccion ? String(activeModel.coleccion).toLowerCase() : '';
  const combinedQuery = `${query} ${collectionHint} ${activeSlug}`.trim();
  const [nodeSnippets, dotnetSnippets] = await Promise.all([
    findRelevantSourceSnippets(nodeBackendDir, nodeFiles, combinedQuery, 4, activeSlug),
    findRelevantSourceSnippets(dotnetBackendDir, dotnetFiles, combinedQuery, 4, activeSlug),
  ]);

  const context = {
    source: 'omnia-developer-oraculo-rag',
    acselDatabase: acselDbName,
    developerDatabase: developerDbName,
    modelosDeveloper: [],
    coleccionesDeveloper: [],
    developerStats: {},
    coleccionesAcsel: [],
    muestrasAcsel: {},
    backendNode: {
      totalFiles: nodeFiles.length,
      filesSample: nodeFiles.slice(0, 60),
      relevantSnippets: nodeSnippets,
    },
    backendDotnet: {
      totalFiles: dotnetFiles.length,
      filesSample: dotnetFiles.slice(0, 60),
      relevantSnippets: dotnetSnippets,
    },
    modulosPublicadosAtlas: publishedModules.slice(0, 30),
    formaActivaSnippets: {},
    mongoNota: null,
  };

  if (activeModel?.coleccion && (srcFormsDir || formsDir)) {
    const slug = String(activeModel.coleccion).toLowerCase();
    const prefix = activeScope && activeScope !== 'root' ? `${activeScope}/` : '';
    context.activeScope = activeScope || 'root';

    const srcHtmlRel = `${prefix}${slug}.html`;
    let usedReadableSrc = false;
    if (srcFormsDir) {
      try {
        const srcHtml = await fs.readFile(path.join(srcFormsDir, srcHtmlRel), 'utf8');
        usedReadableSrc = true;
        context.editableSourceTarget = 'forms_src';
        context.editableSourceFile = srcHtmlRel;

        const lines = srcHtml.split('\n');
        const findLine = (needle, from = 0) => lines.findIndex((l, idx) => idx >= from && l.includes(needle));
        const tabIdsLine = findLine('allTabIds');
        const lastDataTabLine = lines.map((l, idx) => (l.includes('data-tab=') ? idx : -1)).filter((i) => i !== -1).pop() ?? -1;
        const modalsLine = findLine('id="fmb-dialog-modals"');
        const modalOpenLine = findLine('modalOpen &&');
        const endLine = modalsLine !== -1 ? modalsLine : modalOpenLine;

        const sliceLines = (center, before, after) =>
          center === -1
            ? ''
            : lines
                .slice(Math.max(0, center - before), Math.min(lines.length, center + after))
                .map((l, i) => `${Math.max(0, center - before) + i + 1}: ${l}`)
                .join('\n');

        const sections = [
          sliceLines(tabIdsLine !== -1 ? tabIdsLine : 150, 10, 35),
          sliceLines(lastDataTabLine, 20, 30),
          sliceLines(endLine, 25, 10),
        ].filter(Boolean);
        context.formaActivaSnippets[`[forms_src] ${srcHtmlRel}`] =
          sections.join('\n\n/* --- FRAGMENTO_SIGUIENTE (NO COPIAR) --- */\n\n') ||
          lines.slice(0, 120).join('\n');
      } catch {
        usedReadableSrc = false;
      }
    }

    const logicBase = usedReadableSrc && srcFormsDir ? srcFormsDir : formsDir;
    const logicRel = `${prefix}${slug}_logic.js`;
    try {
      const rawLogic = await fs.readFile(path.join(logicBase, logicRel), 'utf8');
      context.formaActivaSnippets[`[${usedReadableSrc ? 'forms_src' : 'forms'}] ${logicRel}`] = rawLogic.slice(0, 18000);
    } catch {
      // ignore
    }

    if (!usedReadableSrc && formsDir) {
      context.editableSourceTarget = 'forms';
      const viewRel = `${prefix}${slug}_view.js`;
      const pubHtmlRel = `${prefix}${slug}.html`;
      let hasCompiledView = false;
      try {
        const viewRaw = await fs.readFile(path.join(formsDir, viewRel), 'utf8');
        hasCompiledView = true;
        const chunks = [viewRaw.slice(0, 3500)];
        const lastDataTab = viewRaw.lastIndexOf('"data-tab"');
        const irAPestanaIdx = viewRaw.indexOf('Ir a Pestaña');
        const tabBarAnchor = lastDataTab > 3500 ? lastDataTab : irAPestanaIdx;
        if (tabBarAnchor > 3500) {
          chunks.push(viewRaw.slice(Math.max(0, tabBarAnchor - 400), tabBarAnchor + 2200));
        }
        const modalsMarker = viewRaw.indexOf('id:"fmb-dialog-modals"');
        const modalOpenIdx = viewRaw.indexOf('modalOpen&&');
        const endAnchor = modalsMarker > 3500 ? modalsMarker : modalOpenIdx;
        if (endAnchor > 3500) {
          chunks.push(viewRaw.slice(Math.max(0, endAnchor - 120), endAnchor + 180));
        }
        context.formaActivaSnippets[viewRel] = chunks.join('\n\n/* --- FRAGMENTO_SIGUIENTE (NO COPIAR ESTA LINEA) --- */\n\n');
      } catch {
        hasCompiledView = false;
      }

      // Módulos Forte 4GL (forte_*) o HTML autocontenidos sin _view.js
      if (!hasCompiledView) {
        try {
          const pubHtmlRaw = await fs.readFile(path.join(formsDir, pubHtmlRel), 'utf8');
          context.editableSourceFile = pubHtmlRel;
          context.formaActivaSnippets[`[forms] ${pubHtmlRel}`] = pubHtmlRaw.slice(0, 24000);
        } catch {
          // ignore if not present
        }
      }

      // Si es un módulo Forte (forte_*) o Reporte RDF (rpt_*), cargar su AST si existe
      if (slug.startsWith('forte_') || slug.startsWith('rpt_')) {
        const treeFile = slug.startsWith('forte_') ? 'forte_tree.json' : 'rdf_tree.json';
        const astPath = path.resolve(formsDir, '..', '..', '..', 'analyzer', 'extracted', slug, treeFile);
        try {
          const rawAst = await fs.readFile(astPath, 'utf8');
          context.forteAst = JSON.parse(rawAst);
        } catch {
          // ignore if not present
        }
      }
    }
  }

  if (typeof getDeveloperDb === 'function') {
    try {
      const devDb = await getDeveloperDb();
      const [devCols, modelDefs, menusCount, opcionesCount, whitelistCount] = await Promise.all([
        devDb.listCollections().toArray(),
        devDb.collection('model_definitions').find({}).toArray(),
        devDb.collection('menus').countDocuments().catch(() => 0),
        devDb.collection('opciones').countDocuments().catch(() => 0),
        devDb.collection('whitelist').countDocuments().catch(() => 0),
      ]);
      context.coleccionesDeveloper = devCols.map((c) => c.name).sort();
      context.modelosDeveloper = modelDefs.map((m) => ({
        coleccion: m.coleccion,
        singular: m.singular,
        plural: m.plural,
        fieldsCount: Array.isArray(m.fields) ? m.fields.length : 0,
        campos: (m.fields || []).map((f) => `${f.name} (${f.component})`),
      }));
      context.developerStats = {
        modelsCount: modelDefs.length,
        menusCount,
        opcionesCount,
        whitelistCount,
      };
    } catch {
      // non-fatal
    }
  }

  try {
    const db = await getAcselDb();
    const cols = await db.listCollections().toArray();
    const colNames = cols.map((c) => c.name).sort();
    context.coleccionesAcsel = colNames.slice(0, 50);

    const tokens = combinedQuery
      .toLowerCase()
      .split(/[^a-z0-9_]+/)
      .filter((t) => t.length >= 3);

    const matchedCols = colNames.filter((name) =>
      tokens.some((t) => name.toLowerCase().includes(t))
    );
    const targets = (matchedCols.length ? matchedCols : colNames.slice(0, 2)).slice(0, 3);

    for (const colName of targets) {
      const docs = await db.collection(colName).find({}).limit(3).toArray();
      const fieldSet = new Set();
      docs.forEach((d) => extractFieldPaths(d, '', fieldSet));
      context.muestrasAcsel[colName] = {
        sampleCount: docs.length,
        inferredFields: Array.from(fieldSet).slice(0, 40),
        sample: docs[0] || null,
      };
    }
  } catch (err) {
    context.mongoNota = `MongoDB (${acselDbName}) no disponible: ${err.message}`;
  }

  return context;
}

/**
 * Consulta directa al Oráculo RAG con Gemini.
 */
export async function runOraculoQuery({
  getAcselDb,
  getDeveloperDb,
  formsDir,
  nodeBackendDir,
  dotnetBackendDir,
  acselDbName,
  developerDbName,
  query,
  history = [],
  collectionHint = '',
  skillOverride = 'auto',
  roleId = 'senior_dev',
  attachments = [],
}) {
  const ctx = await getOraculoContext({
    getAcselDb,
    getDeveloperDb,
    formsDir,
    nodeBackendDir,
    dotnetBackendDir,
    acselDbName,
    developerDbName,
    query,
    collectionHint,
  });

  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_AI_API_KEY || '';
  const model = process.env.ATLAS_GEMINI_MODEL || 'gemini-3.8-flash';

  if (!apiKey) {
    return {
      answer: `Oráculo RAG: ${ctx.coleccionesAcsel.length} colecciones en acsel, ${ctx.modelosDeveloper.length} modelos en developer, ${ctx.backendNode.totalFiles} archivos Node.js, ${ctx.backendDotnet.totalFiles} archivos .NET y ${ctx.modulosPublicadosAtlas.length} módulos Atlas. Configura GEMINI_API_KEY en .env para síntesis generativa.`,
      model: 'rag-summary-fallback',
      context: ctx,
    };
  }

  const historyText = (history || [])
    .slice(-6)
    .map((m) => `${m.role === 'user' ? 'Consultor' : 'Oráculo'}: ${m.text}`)
    .join('\n');

  const { detectedTech, activeRole, activeSkills } = await selectSkillsForContext({
    currentModel: collectionHint ? { coleccion: collectionHint } : null,
    ragContext: ctx,
    userPrompt: query,
    skillOverride,
    roleId,
  });

  const roleBlock = activeRole
    ? `\n\n[PERFIL ACTIVO: ${activeRole.name}]\n${activeRole.systemPersona}`
    : '';

  const skillsBlock = activeSkills.length
    ? `\n\n[SKILLS ACTIVOS PARA ${detectedTech}]:\n${activeSkills
        .map((s) => `- ${s.name} (${s.id}): ${s.instructions}`)
        .join('\n')}`
    : '';

  const prompt = `Eres Oráculo RAG de OMNIA Developer Studio (Forms en BD developer + Persistencia acsel + Backends Node.js y .NET + Atlas Runtime).${roleBlock}
Responde en español, con precisión técnica y usando exclusivamente este contexto real del sistema:
${JSON.stringify(ctx, null, 2)}${skillsBlock}

Historial reciente:
${historyText || '(sin historial)'}

Consulta:
${query}`;

  const url = `${API_BASE}${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 300_000);
  let res;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [{ role: 'user', parts: buildGeminiParts(prompt, attachments) }],
        generationConfig: { temperature: 0.25, maxOutputTokens: 8192 },
      }),
    });
  } catch (err) {
    if (err.name === 'AbortError') {
      throw new Error('Tiempo de espera agotado (300s) esperando respuesta de Oráculo RAG.');
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }

  if (!res.ok) {
    const errBody = await res.text();
    throw new Error(`Gemini API (${res.status}): ${errBody.slice(0, 200)}`);
  }

  const data = await res.json();
  const answer =
    data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('\n').trim() ||
    'Sin respuesta.';

  return {
    answer,
    model,
    detectedTech,
    activeRole: activeRole ? { id: activeRole.id, name: activeRole.name, short: activeRole.short } : null,
    skillsUsed: activeSkills.map(({ id, name, tech }) => ({ id, name, tech })),
    contextSummary: {
      coleccionesAcsel: ctx.coleccionesAcsel.length,
      modelosDeveloper: ctx.modelosDeveloper.length,
      nodeFiles: ctx.backendNode.totalFiles,
      dotnetFiles: ctx.backendDotnet.totalFiles,
      modulosPublicadosAtlas: ctx.modulosPublicadosAtlas.length,
    },
  };
}
