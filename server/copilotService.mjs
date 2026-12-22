import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { getOraculoContext } from './oraculoService.mjs';
import { selectSkillsForContext, buildGeminiParts } from './skillsService.mjs';
import {
  readSourceFileSafe,
  searchInSourceFile,
  findNormalizedRange,
  cleanPatchEdge,
} from './sourcesService.mjs';

const API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models/';

async function fetchGeminiWithTimeout(url, options, timeoutMs = 300_000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } catch (err) {
    if (err.name === 'AbortError') {
      throw new Error(`Tiempo de espera agotado (${Math.round(timeoutMs / 1000)}s) esperando respuesta del modelo.`);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

function extractJsonBlocks(text) {
  const blocks = [];
  const raw = String(text || '');
  const regex = /```(?:json)?\s*([\s\S]*?)```/gi;
  let m;
  while ((m = regex.exec(raw)) !== null) {
    try {
      blocks.push(JSON.parse(m[1]));
    } catch {
      // ignore invalid json block
    }
  }
  if (blocks.length === 0) {
    const startIdx = raw.indexOf('{');
    const endIdx = raw.lastIndexOf('}');
    if (startIdx !== -1 && endIdx > startIdx) {
      const candidate = raw.slice(startIdx, endIdx + 1);
      try {
        blocks.push(JSON.parse(candidate));
      } catch {
        // ignore
      }
    }
  }
  const schema = blocks.find((b) => b && typeof b === 'object' && Array.isArray(b.fields)) || null;
  const plan = blocks.find((b) => b && typeof b === 'object' && Array.isArray(b.patches)) || null;
  return { schema, plan };
}

const TOOL_DECLARATIONS = [
  {
    name: 'search_in_file',
    description:
      'Busca un texto exacto o parcial dentro de un archivo de forms, node o dotnet y devuelve las posiciones y fragmentos reales alrededor de cada coincidencia.',
    parameters: {
      type: 'object',
      properties: {
        target: { type: 'string', enum: ['forms_src', 'forms', 'node', 'dotnet'] },
        file: { type: 'string', description: 'Ruta relativa del archivo (ej: paises/gt/consorci.html)' },
        query: { type: 'string', description: 'Texto a buscar (ej: allTabIds, data-tab, fmb-dialog-modals)' },
      },
      required: ['target', 'file', 'query'],
    },
  },
  {
    name: 'read_file_slice',
    description:
      'Lee un rango exacto de caracteres (offset, length) de un archivo fuente en forms, node o dotnet.',
    parameters: {
      type: 'object',
      properties: {
        target: { type: 'string', enum: ['forms_src', 'forms', 'node', 'dotnet'] },
        file: { type: 'string' },
        offset: { type: 'integer', description: 'Posición inicial en caracteres (default 0)' },
        length: { type: 'integer', description: 'Cantidad de caracteres a leer (máximo 4000)' },
      },
      required: ['target', 'file'],
    },
  },
  {
    name: 'verify_patches',
    description:
      'Verifica contra los archivos reales en disco si cada parche { target, file, search, replace } coincide antes de mostrar el Plan al usuario.',
    parameters: {
      type: 'object',
      properties: {
        patches: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              target: { type: 'string' },
              file: { type: 'string' },
              description: { type: 'string' },
              search: { type: 'string' },
              replace: { type: 'string' },
            },
            required: ['file', 'search', 'replace'],
          },
        },
      },
      required: ['patches'],
    },
  },
];

function resolveTargetFile(roots, activeScope, target, file) {
  const rootDir = roots[target || 'forms'];
  if (!rootDir || !file) throw new Error(`Target o archivo inválido: ${target}/${file}`);
  const resolvedRoot = path.resolve(rootDir);
  let relFile = String(file);
  if (
    ((target || 'forms') === 'forms' || target === 'forms_src') &&
    activeScope !== 'root' &&
    !relFile.startsWith('paises/') &&
    !relFile.startsWith('global/')
  ) {
    const scoped = path.resolve(resolvedRoot, activeScope, relFile);
    if (fsSync.existsSync(scoped)) {
      relFile = `${activeScope}/${relFile}`;
    }
  }
  const absPath = path.resolve(resolvedRoot, relFile);
  if (!absPath.startsWith(resolvedRoot + path.sep)) {
    throw new Error(`Acceso denegado fuera del directorio raíz: ${relFile}`);
  }
  return { rootDir: resolvedRoot, relFile, absPath };
}

async function executeAgentTool(name, args, { roots, activeScope }) {
  try {
    if (name === 'search_in_file') {
      const { rootDir, relFile } = resolveTargetFile(roots, activeScope, args.target, args.file);
      const hits = await searchInSourceFile(rootDir, relFile, args.query, 5);
      return { file: relFile, hitsCount: hits.length, hits };
    }

    if (name === 'read_file_slice') {
      const { rootDir, relFile } = resolveTargetFile(roots, activeScope, args.target, args.file);
      const full = await readSourceFileSafe(rootDir, relFile, 500000);
      const offset = Math.max(0, Number(args.offset || 0));
      const length = Math.min(4000, Math.max(200, Number(args.length || 2000)));
      return {
        file: relFile,
        totalLength: full.length,
        offset,
        slice: full.slice(offset, offset + length),
      };
    }

    if (name === 'verify_patches') {
      const patches = Array.isArray(args.patches) ? args.patches : [];
      const results = [];
      const fileBuffers = new Map();
      let allOk = true;
      for (let i = 0; i < patches.length; i++) {
        const p = patches[i];
        try {
          const { relFile, absPath } = resolveTargetFile(roots, activeScope, p.target || 'forms', p.file);
          const content = fileBuffers.has(absPath)
            ? fileBuffers.get(absPath)
            : await fs.readFile(absPath, 'utf8');
          const searchStr = cleanPatchEdge(p.search);
          const replaceStr = cleanPatchEdge(p.replace ?? '');

          if (searchStr.trim() === replaceStr.trim()) {
            allOk = false;
            results.push({ index: i + 1, file: relFile, matched: false, error: 'Parche sin cambios (search y replace son idénticos).' });
            continue;
          }

          let nextContent = null;
          let mode = 'NOT_FOUND';
          if (content.includes(searchStr)) {
            nextContent = content.replace(searchStr, () => replaceStr);
            mode = 'exact';
          } else {
            const range = findNormalizedRange(content, searchStr);
            if (range) {
              nextContent = content.slice(0, range.start) + replaceStr + content.slice(range.end);
              mode = 'normalized';
            }
          }

          if (nextContent === null) {
            allOk = false;
            results.push({ index: i + 1, file: relFile, matched: false, mode });
          } else {
            fileBuffers.set(absPath, nextContent);
            results.push({ index: i + 1, file: relFile, matched: true, mode });
          }
        } catch (err) {
          allOk = false;
          results.push({ index: i + 1, file: p.file, matched: false, error: err.message });
        }
      }

      // Validar sintaxis JS resultante si todos los parches coincidieron
      const syntaxErrors = [];
      for (const [absPath, nextContent] of fileBuffers.entries()) {
        if (/\.(js|mjs|cjs)$/i.test(absPath)) {
          try {
            new vm.Script(nextContent, { filename: path.basename(absPath) });
          } catch (syntaxErr) {
            allOk = false;
            syntaxErrors.push({ file: path.basename(absPath), error: syntaxErr.message });
          }
        }
      }

      return { allOk, results, syntaxErrors };
    }

    return { error: `Herramienta desconocida: ${name}` };
  } catch (err) {
    return { error: err.message };
  }
}

/**
 * Copiloto Jarvis de OMNIA Developer Studio con ciclo agéntico (Programador Senior Dirigido)
 * + Oráculo RAG (BD developer + BD acsel + Backend Node.js + Backend .NET + Atlas /forms/).
 */
export async function runJarvisCopilot({
  prompt,
  modelOverride = '',
  currentModel = null,
  activeScope = 'root',
  history = [],
  useRag = true,
  collectionHint = '',
  getAcselDb,
  getDeveloperDb,
  formsDir,
  srcFormsDir,
  nodeBackendDir,
  dotnetBackendDir,
  acselDbName,
  developerDbName,
  skillOverride = 'auto',
  roleId = 'senior_dev',
  attachments = [],
}) {
  const userPrompt = String(prompt || '').trim();
  if (!userPrompt) {
    throw new Error('Debe ingresar una consulta o instrucción para Jarvis.');
  }

  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_AI_API_KEY || '';
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY no está configurada en .env.');
  }
  const model = String(modelOverride || '').trim() || process.env.ATLAS_GEMINI_MODEL || 'gemini-3.8-flash';

  let ragContext = null;
  if (useRag) {
    ragContext = await getOraculoContext({
      getAcselDb,
      getDeveloperDb,
      formsDir,
      srcFormsDir,
      nodeBackendDir,
      dotnetBackendDir,
      acselDbName,
      developerDbName,
      query: userPrompt,
      activeModel: currentModel,
      activeScope,
      collectionHint,
    });
  }

  const hasExisting =
    currentModel &&
    currentModel.coleccion &&
    Array.isArray(currentModel.fields) &&
    currentModel.fields.length > 0;

  const modelContextBlock = hasExisting
    ? `
[CONTEXTO: MODELO ACTUALMENTE CARGADO EN EL DISEÑADOR (BD developer.model_definitions)]:
Colección: "${currentModel.coleccion}"
Singular: "${currentModel.singular || ''}"
Plural: "${currentModel.plural || ''}"
Campos Actuales (${currentModel.fields.length}):
${JSON.stringify(currentModel.fields, null, 2)}`
    : '';

  const ragContextBlock = ragContext
    ? `
[CONTEXTO ORÁCULO RAG EN VIVO (developer + acsel + Node.js + .NET + Atlas /forms/)]:
${JSON.stringify(ragContext, null, 2)}`
    : '';

  const historyText = (history || [])
    .slice(-8)
    .map((m) => `${m.role === 'user' ? 'Desarrollador' : 'Jarvis'}: ${m.text}`)
    .join('\n');

  const { detectedTech, activeRole, activeSkills } = await selectSkillsForContext({
    currentModel,
    ragContext,
    userPrompt,
    skillOverride,
    roleId,
  });

  const roleBlock = activeRole
    ? `\n[PERFIL ACTIVO: ${activeRole.name}]\n${activeRole.systemPersona}\n`
    : '';

  const skillsBlock = activeSkills.length
    ? activeSkills
        .map((s) => `[SKILL ACTIVO: ${s.name} (${s.tech})]\n${s.instructions}`)
        .join('\n\n')
    : '';

  const systemPrompt = `Eres Jarvis, un Programador Senior y Arquitecto de Software de OMNIA Developer Studio.
Ayudas a dar mantenimiento a aplicaciones Atlas (Forms FMB, Forté 4GL, Reportes RDF, backends Node.js y .NET) y a diseñar nuevos programas en la BD developer.
${roleBlock}
TECNOLOGÍA DETECTADA DEL PROGRAMA ACTIVO: ${detectedTech}
${skillsBlock}

FLUJO DE TRABAJO OBLIGATORIO (COMO PROGRAMADOR SENIOR):
1. Sigue estrictamente únicamente las reglas del [SKILL ACTIVO] arriba indicado; NO mezcles convenciones de otras tecnologías.
2. Si necesitas inspeccionar código adicional que NO esté en \`formaActivaSnippets\` (por ejemplo en \`_logic.js\`, Node.js o .NET), usa \`search_in_file\` o \`read_file_slice\`. **IMPORTANTE:** Cuando la solicitud o un \`[SKILL ACTIVO]\` pida un cambio global (*"todos los títulos y etiquetas de campos"*), NO te limites al primer fragmento de \`formaActivaSnippets\`: usa \`search_in_file\` para localizar todas las etiquetas (\`<label\`, \`<h1\`, \`<h2\`, \`<h3\`, etc.) en el archivo completo, o agrega un bloque \`<style>\` con selectores **específicos** (ej. \`h1, h2, h3, h4, label { ... }\` — NUNCA uses \`*\`, \`body\`, \`div\`, \`span\`, \`p\`, \`input\` ni \`button\` para no afectar textos generales ni inputs). Si ya tienes todos los fragmentos necesarios, ve directo a preparar tus parches.
3. Cuando vayas a proponer parches sobre archivos existentes (\`forms_src\`, \`forms\`, \`node\`, \`dotnet\`):
   - En \`search\`, NO incluyas números de línea como \`158: \` ni separadores; copia únicamente el código exacto del archivo.
   - **OBLIGATORIO:** Llama a \`verify_patches\` con tus parches. Si \`allOk\` es \`false\`, usa \`search_in_file\` para corregir el \`search\` que falló y vuelve a llamar a \`verify_patches\`. En cuanto \`allOk\` sea \`true\`, responde inmediatamente al usuario con el **Plan de Cambio** y el bloque \`\`\`json ... \`\`\` al final.
4. En tu respuesta final al desarrollador, explica el **Plan de Cambio** en español claro (sin pegar el bloque JSON en el texto narrativo; solo pon el bloque \`\`\`json ... \`\`\` al final con \`summary\` y \`patches\` ya verificados):

\`\`\`json
{
  "summary": "Resumen corto del plan de cambio",
  "patches": [
    {
      "target": "forms",
      "file": "paises/gt/consorci_view.js",
      "description": "Qué modifica este parche",
      "search": "fragmento exacto verificado",
      "replace": "fragmento nuevo con el cambio aplicado"
    }
  ]
}
\`\`\`

5. Si el desarrollador pide crear o editar un programa nuevo en \`developer.model_definitions\`, incluye al final UN bloque \`\`\`json ... \`\`\` con \`coleccion\`, \`singular\`, \`plural\`, \`icono\`, \`layoutAgrupacion\` y \`fields\`.
${modelContextBlock}
${ragContextBlock}

HISTORIAL RECIENTE:
${historyText || '(inicio de conversación)'}

SOLICITUD ACTUAL DEL DESARROLLADOR:
${userPrompt}`;

  const roots = { forms_src: srcFormsDir, forms: formsDir, node: nodeBackendDir, dotnet: dotnetBackendDir };
  const url = `${API_BASE}${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const contents = [{ role: 'user', parts: buildGeminiParts(systemPrompt, attachments) }];
  const toolsUsed = [];
  let verifiedOk = false;
  let lastVerifiedPatches = null;
  let finalText = '';

  for (let step = 0; step < 7; step++) {
    const res = await fetchGeminiWithTimeout(
      url,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents,
          tools: [{ functionDeclarations: TOOL_DECLARATIONS }],
          generationConfig: { temperature: 0.25, maxOutputTokens: 8192 },
        }),
      },
      300_000
    );

    if (!res.ok) {
      const errBody = await res.text();
      throw new Error(`Gemini API (${res.status}): ${errBody.slice(0, 200)}`);
    }

    const data = await res.json();
    const parts = data?.candidates?.[0]?.content?.parts || [];
    const fnCalls = parts.filter((p) => p.functionCall);

    if (fnCalls.length === 0) {
      finalText = parts.map((p) => p.text || '').join('\n').trim() || 'Sin respuesta de Jarvis.';
      break;
    }

    contents.push({ role: 'model', parts });
    const responseParts = [];
    for (const fc of fnCalls) {
      const { name, args } = fc.functionCall;
      toolsUsed.push(name);
      const toolResult = await executeAgentTool(name, args || {}, { roots, activeScope });
      if (name === 'verify_patches' && toolResult.allOk) {
        verifiedOk = true;
        lastVerifiedPatches = Array.isArray(args?.patches) ? args.patches : null;
      }
      if (step >= 4 && name !== 'verify_patches') {
        toolResult._hint = 'Ya tienes suficiente contexto. Genera tus parches y llama a verify_patches ahora.';
      }
      responseParts.push({
        functionResponse: {
          name,
          response: toolResult,
        },
      });
    }
    contents.push({ role: 'user', parts: responseParts });
  }

  if (!finalText) {
    // Última llamada forzando modo NONE (sin más tool calls) manteniendo la validez del historial
    const lastTurn = contents[contents.length - 1];
    if (lastTurn && lastTurn.role === 'user') {
      lastTurn.parts.push({
        text: 'Deja de usar herramientas y entrega ahora tu respuesta final en español con el Plan de Cambio y el bloque ```json ... ```.',
      });
    }
    const finalRes = await fetchGeminiWithTimeout(
      url,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents,
          tools: [{ functionDeclarations: TOOL_DECLARATIONS }],
          toolConfig: { functionCallingConfig: { mode: 'NONE' } },
          generationConfig: { temperature: 0.25, maxOutputTokens: 8192 },
        }),
      },
      300_000
    );
    if (finalRes.ok) {
      const finalData = await finalRes.json();
      finalText =
        finalData?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('\n').trim() ||
        'No se pudo generar respuesta final.';
    } else {
      finalText = `Error en respuesta final de Gemini (${finalRes.status}).`;
    }
  }

  let { schema, plan } = extractJsonBlocks(finalText);
  if ((!plan || !plan.patches?.length) && lastVerifiedPatches?.length) {
    plan = { summary: 'Solución verificada por Oráculo', patches: lastVerifiedPatches };
    verifiedOk = true;
  } else if (plan?.patches?.length) {
    const check = await executeAgentTool('verify_patches', { patches: plan.patches }, { roots, activeScope });
    if (check.allOk) {
      verifiedOk = true;
    } else if (lastVerifiedPatches?.length) {
      plan = { ...plan, patches: lastVerifiedPatches };
      verifiedOk = true;
    }
  }

  return {
    text: finalText,
    schema,
    plan,
    model,
    detectedTech,
    activeRole: activeRole ? { id: activeRole.id, name: activeRole.name, short: activeRole.short } : null,
    activeSkills: activeSkills.map(({ id, name, tech }) => ({ id, name, tech })),
    ragSummary: ragContext
      ? {
          coleccionesAcsel: ragContext.coleccionesAcsel.length,
          modelosDeveloper: ragContext.modelosDeveloper.length,
          nodeFiles: ragContext.backendNode.totalFiles,
          dotnetFiles: ragContext.backendDotnet.totalFiles,
          modulosPublicadosAtlas: ragContext.modulosPublicadosAtlas.length,
          toolsUsed: Array.from(new Set(toolsUsed)),
          verifiedOk,
          mongoNota: ragContext.mongoNota,
        }
      : null,
  };
}
