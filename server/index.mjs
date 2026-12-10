import http from 'node:http';
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
import { fileURLToPath } from 'node:url';
import { MongoClient } from 'mongodb';
import { listPublishedForms, runOraculoQuery } from './oraculoService.mjs';
import { runJarvisCopilot } from './copilotService.mjs';
import {
  walkSourceFiles,
  readSourceFileSafe,
  findNormalizedRange,
  cleanPatchEdge,
} from './sourcesService.mjs';
import {
  listProfilesState,
  saveProfile,
  activateProfile,
  deleteProfile,
  loadSettings,
  saveSettings,
  testSettingsPaths,
} from './configService.mjs';
import { authenticateUser, verifySessionToken } from './authService.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const PORT = Number(process.env.PORT || 4180);
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017';
const DEVELOPER_DB = process.env.DEVELOPER_DB || 'developer';
const ACSEL_DB = process.env.ACSEL_DB || 'acsel';
const GOVERNANCE_DB = process.env.GOVERNANCE_DB || 'atlas_governance';

const FMB_FORMS_DIR =
  process.env.FMB_FORMS_DIR ||
  (fsSync.existsSync('/var/www/fmbconverter/frontend/public/forms')
    ? '/var/www/fmbconverter/frontend/public/forms'
    : '/Users/macbookpro/Proyectos/fmbconverter/frontend/public/forms');
const FMB_PUBLIC_DIR = path.resolve(FMB_FORMS_DIR, '..');
const FMB_SRC_FORMS_DIR =
  process.env.FMB_SRC_FORMS_DIR ||
  path.resolve(FMB_PUBLIC_DIR, '..', 'src', 'forms');
const FMB_PRECOMPILE_SCRIPT =
  process.env.FMB_PRECOMPILE_SCRIPT ||
  path.resolve(FMB_PUBLIC_DIR, '..', '..', 'analyzer', 'generators', 'precompile_view.js');

const NODE_BACKEND_DIR =
  process.env.NODE_BACKEND_DIR || '/Users/macbookpro/Proyectos/fmbconverter/backend/src';
const DOTNET_BACKEND_DIR =
  process.env.DOTNET_BACKEND_DIR || '/Users/macbookpro/Proyectos/fmbconverter-backend-dotnet/src';

const ENV_SETTINGS_DEFAULTS = {
  srcFormsDir: FMB_SRC_FORMS_DIR,
  formsDir: FMB_FORMS_DIR,
  nodeBackendDir: NODE_BACKEND_DIR,
  dotnetBackendDir: DOTNET_BACKEND_DIR,
  precompileScript: FMB_PRECOMPILE_SCRIPT,
  defaultGeminiModel: process.env.ATLAS_GEMINI_MODEL || 'gemini-2.5-flash',
};

let runtimeSettings = { ...ENV_SETTINGS_DEFAULTS };

let mongoClient = null;
async function getMongoClient() {
  if (!mongoClient) {
    mongoClient = new MongoClient(MONGO_URI, { serverSelectionTimeoutMS: 2500 });
    await mongoClient.connect();
  }
  return mongoClient;
}

async function getAcselDb() {
  const client = await getMongoClient();
  return client.db(ACSEL_DB);
}

async function getDeveloperDb() {
  const client = await getMongoClient();
  return client.db(DEVELOPER_DB);
}

async function getGovernanceDb() {
  const client = await getMongoClient();
  return client.db(GOVERNANCE_DB);
}

let cachedAiModels = null;
let cachedAiModelsAt = 0;

async function fetchCompatibleAiModels() {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_AI_API_KEY || '';
  const defaultModel = process.env.ATLAS_GEMINI_MODEL || 'gemini-2.5-flash';
  if (!apiKey) {
    return { defaultModel, models: [{ id: defaultModel, displayName: defaultModel }] };
  }
  if (cachedAiModels && Date.now() - cachedAiModelsAt < 300_000) {
    return { defaultModel, models: cachedAiModels };
  }
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models?pageSize=100&key=${encodeURIComponent(apiKey)}`
  );
  if (!res.ok) {
    return { defaultModel, models: [{ id: defaultModel, displayName: defaultModel }] };
  }
  const data = await res.json();
  const models = (data.models || [])
    .filter((m) => (m.supportedGenerationMethods || []).includes('generateContent'))
    .map((m) => ({
      id: m.name.replace(/^models\//, ''),
      displayName: m.displayName || m.name.replace(/^models\//, ''),
      inputLimit: m.inputTokenLimit || null,
      outputLimit: m.outputTokenLimit || null,
    }))
    .sort((a, b) => a.id.localeCompare(b.id));
  cachedAiModels = models;
  cachedAiModelsAt = Date.now();
  return { defaultModel, models };
}

function getRootForTarget(target) {
  if (target === 'forms_src') return FMB_SRC_FORMS_DIR;
  if (target === 'node') return NODE_BACKEND_DIR;
  if (target === 'dotnet') return DOTNET_BACKEND_DIR;
  if (target === 'forms') return FMB_FORMS_DIR;
  if (target === 'legacy') return path.join(ROOT_DIR, 'forms-legacy');
  return null;
}

async function republishFromSrcHtml(relFile) {
  const cleanRel = String(relFile || '').replace(/^\/+/, '');
  const baseName = path.basename(cleanRel);
  const match = baseName.match(/^([a-z0-9_-]+)(?:\.html|_logic\.js)$/i);
  if (!match) return null;
  const modName = match[1].toLowerCase();
  const dirPart = path.dirname(cleanRel);
  const srcHtml = path.join(FMB_SRC_FORMS_DIR, dirPart, `${modName}.html`);
  if (!fsSync.existsSync(srcHtml)) return null;

  await fs.mkdir(FMB_FORMS_DIR, { recursive: true });
  const rootDestHtml = path.join(FMB_FORMS_DIR, `${modName}.html`);
  await fs.copyFile(srcHtml, rootDestHtml);

  if (fsSync.existsSync(FMB_PRECOMPILE_SCRIPT)) {
    await execFileAsync(process.execPath, [FMB_PRECOMPILE_SCRIPT, rootDestHtml], { timeout: 30000 });
  }

  const rootViewJs = path.join(FMB_FORMS_DIR, `${modName}_view.js`);
  const srcLogic = path.join(FMB_SRC_FORMS_DIR, dirPart, `${modName}_logic.js`);
  if (dirPart && dirPart !== '.') {
    const terrDir = path.join(FMB_FORMS_DIR, dirPart);
    await fs.mkdir(terrDir, { recursive: true });
    await fs.copyFile(rootDestHtml, path.join(terrDir, `${modName}.html`));
    if (fsSync.existsSync(rootViewJs)) {
      await fs.copyFile(rootViewJs, path.join(terrDir, `${modName}_view.js`));
    }
    if (fsSync.existsSync(srcLogic)) {
      await fs.copyFile(srcLogic, path.join(FMB_FORMS_DIR, `${modName}_logic.js`));
      await fs.copyFile(srcLogic, path.join(terrDir, `${modName}_logic.js`));
    }
  }
  return { republished: `${dirPart && dirPart !== '.' ? `${dirPart}/` : ''}${modName}.html` };
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

function sendJson(res, status, payload) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload));
}

async function readJsonBody(req) {
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  return raw ? JSON.parse(raw) : {};
}

function sanitizeSlug(name) {
  return String(name || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

const server = http.createServer(async (req, res) => {
  const parsedUrl = new URL(req.url || '/', `http://localhost:${PORT}`);
  const urlPath = parsedUrl.pathname;
  const method = req.method || 'GET';

  try {
    if (urlPath === '/api/auth/login' && method === 'POST') {
      const body = await readJsonBody(req);
      try {
        const session = await authenticateUser({
          identifier: body.username || body.email || body.identifier,
          password: body.password,
          getGovernanceDb,
          nodeBackendDir: NODE_BACKEND_DIR,
        });
        return sendJson(res, 200, { ok: true, ...session });
      } catch (authErr) {
        return sendJson(res, 401, { error: authErr.message });
      }
    }

    if (urlPath === '/api/auth/me' && method === 'GET') {
      const authHeader = req.headers.authorization || '';
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      const user = verifySessionToken(token);
      if (!user) return sendJson(res, 401, { authenticated: false });
      return sendJson(res, 200, { authenticated: true, user });
    }

    if (urlPath === '/api/health' && method === 'GET') {
      let mongoOk = false;
      let developerDbOk = false;
      try {
        const db = await getAcselDb();
        await db.command({ ping: 1 });
        mongoOk = true;
        const devDb = await getDeveloperDb();
        await devDb.command({ ping: 1 });
        developerDbOk = true;
      } catch {
        mongoOk = false;
      }
      return sendJson(res, 200, {
        ok: true,
        service: 'omnia-developer',
        port: PORT,
        mongoOk,
        developerDbOk,
        developerDb: DEVELOPER_DB,
        geminiConfigured: Boolean(process.env.GEMINI_API_KEY || process.env.GOOGLE_AI_API_KEY),
        geminiModel: process.env.ATLAS_GEMINI_MODEL || 'gemini-2.5-flash',
        formsDir: FMB_FORMS_DIR,
        nodeBackendDir: NODE_BACKEND_DIR,
        dotnetBackendDir: DOTNET_BACKEND_DIR,
        timestamp: new Date().toISOString(),
      });
    }

    if (urlPath === '/api/atlas/themes' && method === 'GET') {
      const fallback = [
        { id: 'iphone-glass', label: 'iPhone Glass', orden: 1 },
        { id: 'legado', label: 'Legado', orden: 2 },
        { id: 'macos', label: 'macOS', orden: 3 },
        { id: 'bento', label: 'Bento', orden: 4 },
        { id: 'tabler', label: 'Tabler Web', orden: 5 },
        { id: 'acordeon', label: 'Acordeón', orden: 6 },
      ];
      try {
        const govDb = await getGovernanceDb();
        const docs = await govDb
          .collection('atlas_themes')
          .find({ activo: { $ne: false } })
          .sort({ orden: 1 })
          .toArray();
        const themes = docs.length
          ? docs.map((t) => ({ id: t.id, label: t.label || t.id, orden: t.orden || 0 }))
          : fallback;
        return sendJson(res, 200, { themes });
      } catch {
        return sendJson(res, 200, { themes: fallback });
      }
    }

    if (urlPath === '/api/ai/models' && method === 'GET') {
      const payload = await fetchCompatibleAiModels();
      return sendJson(res, 200, payload);
    }

    if (urlPath === '/api/profiles' && method === 'GET') {
      const state = await listProfilesState(getDeveloperDb, ENV_SETTINGS_DEFAULTS);
      runtimeSettings = state.activeProfile;
      return sendJson(res, 200, state);
    }

    if (urlPath === '/api/profiles' && method === 'POST') {
      const body = await readJsonBody(req);
      const state = await saveProfile(
        getDeveloperDb,
        ENV_SETTINGS_DEFAULTS,
        body.profile || body,
        body.activate !== false
      );
      runtimeSettings = state.activeProfile;
      return sendJson(res, 200, { ok: true, ...state });
    }

    if (urlPath === '/api/profiles/activate' && method === 'POST') {
      const body = await readJsonBody(req);
      const state = await activateProfile(getDeveloperDb, ENV_SETTINGS_DEFAULTS, body.profileId);
      runtimeSettings = state.activeProfile;
      return sendJson(res, 200, { ok: true, ...state });
    }

    if (urlPath.startsWith('/api/profiles/') && method === 'DELETE') {
      const id = decodeURIComponent(urlPath.replace('/api/profiles/', ''));
      const state = await deleteProfile(getDeveloperDb, ENV_SETTINGS_DEFAULTS, id);
      runtimeSettings = state.activeProfile;
      return sendJson(res, 200, { ok: true, ...state });
    }

    if (urlPath === '/api/settings' && method === 'GET') {
      runtimeSettings = await loadSettings(getDeveloperDb, ENV_SETTINGS_DEFAULTS);
      return sendJson(res, 200, { settings: runtimeSettings });
    }

    if (urlPath === '/api/settings' && method === 'POST') {
      const body = await readJsonBody(req);
      runtimeSettings = await saveSettings(getDeveloperDb, ENV_SETTINGS_DEFAULTS, body.settings || body);
      return sendJson(res, 200, { ok: true, settings: runtimeSettings });
    }

    if (urlPath === '/api/settings/test' && method === 'POST') {
      const body = await readJsonBody(req);
      const checks = await testSettingsPaths(body.settings || runtimeSettings);
      return sendJson(res, 200, { checks });
    }

    // Programas / Formularios reales de los backends (atlas_governance + FMB_FORMS_DIR + paises + developer.model_definitions)
    if (urlPath === '/api/programs' && method === 'GET') {
      const published = await listPublishedForms(FMB_FORMS_DIR);
      const versionsMap = new Map(published.map((p) => [p.moduleCode.toLowerCase(), p.versions]));

      const scopes = ['root', 'global'];
      let countries = [];
      try {
        const paisesDir = path.join(FMB_FORMS_DIR, 'paises');
        const entries = await fs.readdir(paisesDir, { withFileTypes: true });
        for (const e of entries) {
          if (e.isDirectory() && !e.name.startsWith('.')) {
            scopes.push(`paises/${e.name}`);
          }
        }
      } catch {
        // ignore
      }

      const programMap = new Map();

      // 1) Registrar archivos por scope (root, global, paises/<country>)
      for (const scope of scopes) {
        const dir = scope === 'root' ? FMB_FORMS_DIR : path.join(FMB_FORMS_DIR, scope);
        let filesInScope = [];
        try {
          filesInScope = await fs.readdir(dir);
        } catch {
          continue;
        }
        for (const f of filesInScope) {
          if (f.startsWith('._')) continue;
          const m = f.match(/^([a-z0-9_-]+)(?:\.html|_view\.js|_logic\.js)$/i);
          if (!m) continue;
          const code = m[1].toLowerCase();
          if (!programMap.has(code)) {
            programMap.set(code, {
              moduleCode: code.toUpperCase(),
              slug: code,
              nombre: code.toUpperCase(),
              source: 'atlas-forms',
              backendPreferido: 'nodejs',
              categoria: 'Atlas Form',
              estadoCertificacion: null,
              activo: true,
              filesByScope: {},
              versions: versionsMap.get(code) || [],
            });
          }
          const prog = programMap.get(code);
          prog.filesByScope[scope] = prog.filesByScope[scope] || [];
          prog.filesByScope[scope].push(scope === 'root' ? f : `${scope}/${f}`);
        }
      }

      // 2) Enriquecer con atlas_governance.atlas_modules y atlas_countries
      try {
        const govDb = await getGovernanceDb();
        const [mods, countryDocs] = await Promise.all([
          govDb.collection('atlas_modules').find({}).toArray(),
          govDb.collection('atlas_countries').find({}).sort({ code: 1 }).toArray(),
        ]);
        countries = countryDocs.map((c) => ({ code: c.code, name: c.name, activo: c.activo !== false }));
        for (const mod of mods) {
          const code = String(mod.moduleCode || '').trim().toLowerCase();
          if (!code) continue;
          const existing = programMap.get(code) || {
            moduleCode: code.toUpperCase(),
            slug: code,
            filesByScope: {},
            versions: versionsMap.get(code) || [],
          };
          programMap.set(code, {
            ...existing,
            moduleCode: code.toUpperCase(),
            slug: code,
            nombre: mod.nombre || existing.nombre || code.toUpperCase(),
            source: 'atlas-governance',
            backendPreferido: mod.backendPreferido || 'nodejs',
            categoria: mod.categoria || 'Módulo Atlas',
            estadoCertificacion: mod.estadoCertificacion || null,
            activo: mod.activo !== false,
            paisesHabilitados: mod.paisesHabilitados || [],
            hasGlobal: Boolean(mod.hasGlobal),
          });
        }
      } catch {
        // non-fatal if governance DB unavailable
      }

      // 3) Agregar programas nuevos creados en developer.model_definitions
      try {
        const devDb = await getDeveloperDb();
        const customModels = await devDb.collection('model_definitions').find({}).toArray();
        for (const cm of customModels) {
          const code = String(cm.coleccion || '').trim().toLowerCase();
          if (!code) continue;
          programMap.set(code, {
            ...(programMap.get(code) || {}),
            moduleCode: code.toUpperCase(),
            slug: code,
            nombre: cm.plural || cm.singular || code.toUpperCase(),
            source: 'developer-new',
            backendPreferido: 'nodejs',
            categoria: 'Programa Nuevo (Forms)',
            activo: true,
            filesByScope: programMap.get(code)?.filesByScope || {},
            versions: programMap.get(code)?.versions || [],
            schema: cm,
          });
        }
      } catch {
        // non-fatal
      }

      const programs = Array.from(programMap.values()).sort((a, b) =>
        a.moduleCode.localeCompare(b.moduleCode)
      );
      return sendJson(res, 200, { programs, countries, scopes });
    }

    // Forms Models CRUD directamente contra MongoDB developer.model_definitions
    if (urlPath === '/api/forms/models' && method === 'GET') {
      const devDb = await getDeveloperDb();
      const docs = await devDb.collection('model_definitions').find({}).sort({ coleccion: 1 }).toArray();
      const models = docs.map((d) => ({
        coleccion: d.coleccion,
        singular: d.singular || d.coleccion,
        plural: d.plural || d.coleccion,
        icono: d.icono || 'ti ti-list',
        layoutAgrupacion: d.layoutAgrupacion || 'cards',
        fieldsCount: Array.isArray(d.fields) ? d.fields.length : 0,
        schema: d,
      }));
      return sendJson(res, 200, { models });
    }

    if (urlPath.startsWith('/api/forms/models/') && method === 'GET') {
      const slug = sanitizeSlug(decodeURIComponent(urlPath.replace('/api/forms/models/', '')));
      const devDb = await getDeveloperDb();
      const doc = await devDb.collection('model_definitions').findOne({ coleccion: slug });
      if (!doc) return sendJson(res, 404, { error: 'Modelo no encontrado en developer.model_definitions' });
      return sendJson(res, 200, { schema: doc });
    }

    if (urlPath === '/api/forms/models' && method === 'POST') {
      const body = await readJsonBody(req);
      const input = body.schema || body;
      const slug = sanitizeSlug(input?.coleccion);
      if (!slug) {
        return sendJson(res, 400, { error: 'El campo "coleccion" es obligatorio.' });
      }
      const { _id, ...rest } = input;
      const normalized = {
        ...rest,
        coleccion: slug,
        singular: input.singular || slug,
        plural: input.plural || slug,
        icono: input.icono || 'ti ti-list',
        layoutAgrupacion: input.layoutAgrupacion || 'cards',
        fields: Array.isArray(input.fields)
          ? input.fields.map((f, idx) => ({ ...f, order: f.order ?? idx + 1, gridCols: f.gridCols ?? 6 }))
          : [],
        updatedAt: new Date(),
      };
      const devDb = await getDeveloperDb();
      await devDb.collection('model_definitions').updateOne(
        { coleccion: slug },
        { $set: normalized },
        { upsert: true }
      );
      return sendJson(res, 200, { ok: true, schema: normalized });
    }

    // Explorador de fuentes (Node.js, .NET, Atlas Forms, Forms Legacy)
    if (urlPath === '/api/sources/tree' && method === 'GET') {
      const target = parsedUrl.searchParams.get('target') || 'node';
      const rootDir = getRootForTarget(target);
      if (!rootDir) return sendJson(res, 400, { error: 'Target inválido (use node, dotnet, forms, legacy)' });
      const files = await walkSourceFiles(rootDir, 300);
      return sendJson(res, 200, { target, rootDir, files });
    }

    if (urlPath === '/api/sources/file' && method === 'GET') {
      const target = parsedUrl.searchParams.get('target') || 'node';
      const file = parsedUrl.searchParams.get('path') || '';
      const rootDir = getRootForTarget(target);
      if (!rootDir) return sendJson(res, 400, { error: 'Target inválido' });
      const content = await readSourceFileSafe(rootDir, file, 100000);
      return sendJson(res, 200, { target, path: file, content });
    }

    // Jarvis Copilot (Forms + Oráculo RAG + Backends Node.js/.NET)
    if (urlPath === '/api/copilot/chat' && method === 'POST') {
      const body = await readJsonBody(req);
      const result = await runJarvisCopilot({
        prompt: body.prompt,
        modelOverride: body.model || '',
        currentModel: body.currentModel || null,
        activeScope: body.activeScope || 'root',
        history: body.history || [],
        useRag: body.useRag !== false,
        collectionHint: body.collectionHint || '',
        getAcselDb,
        getDeveloperDb,
        formsDir: FMB_FORMS_DIR,
        srcFormsDir: FMB_SRC_FORMS_DIR,
        nodeBackendDir: NODE_BACKEND_DIR,
        dotnetBackendDir: DOTNET_BACKEND_DIR,
        acselDbName: ACSEL_DB,
        developerDbName: DEVELOPER_DB,
      });
      return sendJson(res, 200, result);
    }

    // Aplicar parches confirmados por el usuario (con respaldo automático para forms)
    if (urlPath === '/api/copilot/apply-patches' && method === 'POST') {
      const body = await readJsonBody(req);
      const patches = Array.isArray(body.patches) ? body.patches : [];
      const activeScope = body.activeScope || 'root';
      if (patches.length === 0) {
        return sendJson(res, 400, { error: 'No hay parches para aplicar.' });
      }

      const staged = [];
      const stamp = new Date().toISOString().replace(/[:.]/g, '-');

      // 1) Validar y preparar todos los parches en memoria antes de escribir (atómico)
      const fileCache = new Map();
      for (let pIdx = 0; pIdx < patches.length; pIdx++) {
        const p = patches[pIdx];
        const target = p.target || 'forms';
        const rootDir = getRootForTarget(target);
        if (!rootDir || !p.file) {
          return sendJson(res, 400, { error: `Parche inválido: target=${target}, file=${p.file}` });
        }
        const resolvedRoot = path.resolve(rootDir);
        let relFile = p.file;
        if (
          (target === 'forms' || target === 'forms_src') &&
          activeScope !== 'root' &&
          !relFile.startsWith('paises/') &&
          !relFile.startsWith('global/')
        ) {
          const scopedCandidate = path.resolve(resolvedRoot, activeScope, relFile);
          if (fsSync.existsSync(scopedCandidate)) {
            relFile = `${activeScope}/${relFile}`;
          }
        }

        const targetPath = path.resolve(resolvedRoot, relFile);
        if (!targetPath.startsWith(resolvedRoot + path.sep)) {
          return sendJson(res, 403, { error: `Ruta fuera de alcance: ${relFile}` });
        }
        if (!p.search) {
          return sendJson(res, 400, { error: `El parche para ${relFile} no incluye texto "search".` });
        }

        const searchStr = cleanPatchEdge(p.search);
        const replaceStr = cleanPatchEdge(p.replace ?? '');

        const currentContent = fileCache.has(targetPath)
          ? fileCache.get(targetPath).content
          : await fs.readFile(targetPath, 'utf8');
        if (!fileCache.has(targetPath)) {
          fileCache.set(targetPath, { original: currentContent, content: currentContent, target, relFile });
        }

        let nextContent = null;
        if (currentContent.includes(searchStr)) {
          nextContent = currentContent.replace(searchStr, () => replaceStr);
        } else {
          const range = findNormalizedRange(currentContent, searchStr);
          if (range) {
            nextContent =
              currentContent.slice(0, range.start) +
              replaceStr +
              currentContent.slice(range.end);
          }
        }

        if (nextContent === null) {
          return sendJson(res, 409, {
            error: `No se encontró el fragmento #${pIdx + 1} (${searchStr.slice(0, 70)}...) en ${relFile}. Pide a Jarvis regenerar el plan.`,
          });
        }

        fileCache.get(targetPath).content = nextContent;
        staged.push({ target, file: relFile, description: p.description || '' });
      }

      // 2) Validar sintaxis JS de los archivos modificados antes de escribir
      for (const [targetPath, entry] of fileCache.entries()) {
        if (/\.(js|mjs|cjs)$/i.test(targetPath)) {
          try {
            new vm.Script(entry.content, { filename: entry.relFile });
          } catch (syntaxErr) {
            return sendJson(res, 400, {
              error: `El parche dañaría la sintaxis JS de ${entry.relFile}: ${syntaxErr.message}. Pide a Jarvis regenerar el plan.`,
            });
          }
        }
      }

      // 3) Respaldar, escribir y republicar si se editó forms_src (con rollback automático si falla JSX)
      const republished = [];
      const backupsCreated = [];
      const backupDir = path.join(FMB_FORMS_DIR, 'versions', '_copilot_backups');

      for (const [targetPath, entry] of fileCache.entries()) {
        if (entry.target === 'forms' || entry.target === 'forms_src') {
          await fs.mkdir(backupDir, { recursive: true });
          const safeName = `${entry.target}_${path.basename(entry.relFile)}`;
          const backupId = `${stamp}_${safeName}`;
          await fs.writeFile(path.join(backupDir, backupId), entry.original, 'utf8');
          backupsCreated.push({ backupId, target: entry.target, relFile: entry.relFile, targetPath });
        }
        await fs.writeFile(targetPath, entry.content, 'utf8');
        if (entry.target === 'forms_src') {
          try {
            const pub = await republishFromSrcHtml(entry.relFile);
            if (pub) republished.push(pub.republished);
          } catch (compileErr) {
            await fs.writeFile(targetPath, entry.original, 'utf8');
            return sendJson(res, 400, {
              error: `Error al compilar JSX en ${entry.relFile} (cambio revertido automáticamente): ${compileErr.message}`,
            });
          }
        }
      }

      return sendJson(res, 200, {
        ok: true,
        applied: staged,
        republished,
        backups: backupsCreated.map(({ backupId, target, relFile }) => ({ backupId, target, relFile })),
      });
    }

    // Revertir un cambio aplicado usando su respaldo exacto
    if (urlPath === '/api/copilot/rollback' && method === 'POST') {
      const body = await readJsonBody(req);
      const backups = Array.isArray(body.backups) ? body.backups : [];
      if (backups.length === 0) {
        return sendJson(res, 400, { error: 'No hay respaldos especificados para revertir.' });
      }
      const backupDir = path.join(FMB_FORMS_DIR, 'versions', '_copilot_backups');
      const restored = [];
      for (const b of backups) {
        const rootDir = getRootForTarget(b.target || 'forms_src');
        if (!rootDir || !b.relFile || !b.backupId) continue;
        const resolvedRoot = path.resolve(rootDir);
        const targetPath = path.resolve(resolvedRoot, b.relFile);
        const backupPath = path.resolve(backupDir, path.basename(b.backupId));
        if (!targetPath.startsWith(resolvedRoot + path.sep) || !fsSync.existsSync(backupPath)) {
          continue;
        }
        const original = await fs.readFile(backupPath, 'utf8');
        await fs.writeFile(targetPath, original, 'utf8');
        if (b.target === 'forms_src') {
          await republishFromSrcHtml(b.relFile);
        }
        restored.push(b.relFile);
      }
      return sendJson(res, 200, { ok: true, restored });
    }

    // Oráculo RAG
    if (urlPath === '/api/oraculo/collections' && method === 'GET') {
      try {
        const db = await getAcselDb();
        const cols = await db.listCollections().toArray();
        return sendJson(res, 200, {
          database: ACSEL_DB,
          collections: cols.map((c) => c.name).sort(),
        });
      } catch (err) {
        return sendJson(res, 200, {
          database: ACSEL_DB,
          collections: [],
          note: err.message,
        });
      }
    }

    if (urlPath === '/api/oraculo/query' && method === 'POST') {
      const body = await readJsonBody(req);
      const result = await runOraculoQuery({
        getAcselDb,
        getDeveloperDb,
        formsDir: FMB_FORMS_DIR,
        srcFormsDir: FMB_SRC_FORMS_DIR,
        nodeBackendDir: NODE_BACKEND_DIR,
        dotnetBackendDir: DOTNET_BACKEND_DIR,
        acselDbName: ACSEL_DB,
        developerDbName: DEVELOPER_DB,
        query: body.query || '',
        history: body.history || [],
        collectionHint: body.collectionHint || '',
      });
      return sendJson(res, 200, result);
    }

    if (urlPath === '/api/forms/published' && method === 'GET') {
      const modules = await listPublishedForms(FMB_FORMS_DIR);
      return sendJson(res, 200, { formsDir: FMB_FORMS_DIR, modules });
    }

    // Compilar, minificar y crear nueva versión en /forms/versions/<modulo>/ para Atlas Runtime
    if (urlPath === '/api/forms/publish-version' && method === 'POST') {
      const body = await readJsonBody(req);
      const modName = sanitizeSlug(body.moduleCode || body.slug || '');
      const scope = String(body.activeScope || 'root').trim();
      if (!modName) {
        return sendJson(res, 400, { error: 'Falta moduleCode / slug para publicar.' });
      }

      const dirPart = scope && scope !== 'root' ? scope : '';
      const srcHtmlRel = dirPart ? `${dirPart}/${modName}.html` : `${modName}.html`;
      if (fsSync.existsSync(path.join(FMB_SRC_FORMS_DIR, srcHtmlRel))) {
        await republishFromSrcHtml(srcHtmlRel);
      }

      const pubBase = dirPart ? path.join(FMB_FORMS_DIR, dirPart) : FMB_FORMS_DIR;
      const htmlFile = path.join(pubBase, `${modName}.html`);
      const viewFile = path.join(pubBase, `${modName}_view.js`);
      const logicFile = path.join(pubBase, `${modName}_logic.js`);

      if (!fsSync.existsSync(htmlFile)) {
        return sendJson(res, 404, { error: `No se encontró ${modName}.html compilado para versionar.` });
      }

      const verDir = path.join(FMB_FORMS_DIR, 'versions', modName);
      await fs.mkdir(verDir, { recursive: true });
      const existing = await fs.readdir(verDir);
      let maxMinor = -1;
      let major = 1;
      for (const f of existing) {
        const m = f.match(/^v(\d+)\.(\d+)\.html$/i);
        if (m) {
          const maj = Number(m[1]);
          const min = Number(m[2]);
          if (maj > major || (maj === major && min > maxMinor)) {
            major = maj;
            maxMinor = min;
          }
        }
      }
      const nextVersion = maxMinor === -1 ? 'v1.0' : `v${major}.${maxMinor + 1}`;

      await fs.copyFile(htmlFile, path.join(verDir, `${nextVersion}.html`));
      if (fsSync.existsSync(viewFile)) {
        await fs.copyFile(viewFile, path.join(verDir, `${nextVersion}_view.js`));
      }
      if (fsSync.existsSync(logicFile)) {
        await fs.copyFile(logicFile, path.join(verDir, `${nextVersion}_logic.js`));
      }

      try {
        const govDb = await getGovernanceDb();
        await govDb.collection('atlas_modules').updateOne(
          { moduleCode: modName.toUpperCase() },
          { $set: { updatedAt: new Date(), ultimaVersion: nextVersion } }
        );
      } catch {
        // non-fatal
      }

      return sendJson(res, 200, {
        ok: true,
        moduleCode: modName.toUpperCase(),
        version: nextVersion,
        scope,
      });
    }
  } catch (err) {
    return sendJson(res, 500, { error: err.message || 'Error interno del servidor' });
  }

  // Servir assets en vivo de fmbconverter (/forms/, /vendor/, /js/) para el visor HTML
  if (
    urlPath.startsWith('/forms/') ||
    urlPath.startsWith('/vendor/') ||
    urlPath.startsWith('/js/')
  ) {
    const assetCandidate = path.resolve(FMB_PUBLIC_DIR, `.${urlPath}`);
    if (
      assetCandidate.startsWith(FMB_PUBLIC_DIR + path.sep) &&
      fsSync.existsSync(assetCandidate) &&
      fsSync.statSync(assetCandidate).isFile()
    ) {
      try {
        const content = await fs.readFile(assetCandidate);
        const ext = path.extname(assetCandidate).toLowerCase();
        res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
        res.end(content);
        return;
      } catch {
        // fall through to 404
      }
    }
    res.writeHead(404);
    res.end('Asset not found');
    return;
  }

  // Static frontend serving
  const relPath = urlPath === '/' ? '/index.html' : urlPath;
  const candidate = path.join(DIST_DIR, relPath);
  const filePath =
    candidate.startsWith(DIST_DIR) && fsSync.existsSync(candidate) && fsSync.statSync(candidate).isFile()
      ? candidate
      : path.join(DIST_DIR, 'index.html');

  try {
    const content = await fs.readFile(filePath);
    const ext = path.extname(filePath);
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    res.end(content);
  } catch {
    res.writeHead(404);
    res.end('Not found');
  }
});

server.listen(PORT, () => {
  console.log(`OMNIA Developer Studio escuchando en http://localhost:${PORT}`);
});
