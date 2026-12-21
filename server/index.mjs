import http from 'node:http';
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import crypto from 'node:crypto';
import esbuild from 'esbuild';

const execFileAsync = promisify(execFile);
import { fileURLToPath } from 'node:url';
import { MongoClient } from 'mongodb';
import { listPublishedForms, runOraculoQuery } from './oraculoService.mjs';
import { runJarvisCopilot } from './copilotService.mjs';
import { loadAllSkills, readCustomSkills, saveCustomSkills, listExpertRoles } from './skillsService.mjs';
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
import { handleDeveloperTicketsRequest } from './ticketsService.mjs';
import { handleDeveloperCollabRequest } from './collabService.mjs';
import {
  getGitStatus,
  gitCommit,
  gitPull,
  gitPush,
  gitSwitchOrCreateBranch,
} from './gitService.mjs';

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
const BFF_NODE_URL = process.env.BFF_NODE_URL || 'http://127.0.0.1:4100';

let bffChildProc = null;
let bffStartingPromise = null;

function isLocalBffUrl(urlStr) {
  return /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?/i.test(String(urlStr || ''));
}

async function ensureLocalBffRunning() {
  if (!isLocalBffUrl(BFF_NODE_URL)) return false;
  if (bffStartingPromise) return bffStartingPromise;

  bffStartingPromise = (async () => {
    const backendRoot = path.resolve(NODE_BACKEND_DIR, '..');
    const serverJs = path.join(backendRoot, 'server.js');
    if (!fsSync.existsSync(serverJs)) return false;

    if (!bffChildProc || bffChildProc.killed) {
      const bffPort = new URL(BFF_NODE_URL).port || '4100';
      bffChildProc = spawn(process.execPath, [serverJs], {
        cwd: backendRoot,
        env: { ...process.env, PORT: bffPort },
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      bffChildProc.stdout.on('data', (d) => {
        const msg = d.toString('utf8').trim();
        if (msg) console.log(`[BFF :4100] ${msg}`);
      });
      bffChildProc.stderr.on('data', (d) => {
        const msg = d.toString('utf8').trim();
        if (msg) console.error(`[BFF :4100] ${msg}`);
      });
      bffChildProc.on('exit', () => {
        bffChildProc = null;
      });
    }

    for (let i = 0; i < 16; i++) {
      await new Promise((r) => setTimeout(r, 250));
      try {
        const probe = await fetch(`${BFF_NODE_URL}/api/handshake`);
        if (probe.ok || probe.status < 500) return true;
      } catch {
        // still booting
      }
    }
    return false;
  })();

  try {
    return await bffStartingPromise;
  } finally {
    bffStartingPromise = null;
  }
}

function restartManagedBffIfRunning() {
  if (bffChildProc && !bffChildProc.killed) {
    bffChildProc.kill('SIGTERM');
    bffChildProc = null;
  }
}

function getFmbJwtSecret() {
  if (process.env.FMB_JWT_SECRET) return process.env.FMB_JWT_SECRET;
  try {
    const envPath = path.resolve(NODE_BACKEND_DIR, '..', '.env');
    if (fsSync.existsSync(envPath)) {
      const raw = fsSync.readFileSync(envPath, 'utf8');
      const m = raw.match(/^JWT_SECRET=(.+)$/m);
      if (m) return m[1].trim();
    }
  } catch {
    // ignore
  }
  return 'fmbconverter-secret-key-2026';
}

function signBffJwt() {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const nowSec = Math.floor(Date.now() / 1000);
  const payload = Buffer.from(
    JSON.stringify({
      userId: 'omnia-developer-studio',
      id: 'omnia-developer-studio',
      username: 'developer',
      roles: ['administrador', 'ADMIN', 'OPERADOR', 'SUPERVISOR', 'ADMIN_RUNTIME'],
      paisesHabilitados: ['GT', 'SV', 'HN', 'NI', 'CR', 'PA', 'MX'],
      iat: nowSec,
      exp: nowSec + 3600,
    })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getFmbJwtSecret())
    .update(`${header}.${payload}`)
    .digest('base64url');
  return `${header}.${payload}.${sig}`;
}

process.on('SIGINT', () => {
  restartManagedBffIfRunning();
  process.exit(0);
});
process.on('SIGTERM', () => {
  restartManagedBffIfRunning();
  process.exit(0);
});

const ENV_SETTINGS_DEFAULTS = {
  srcFormsDir: FMB_SRC_FORMS_DIR,
  formsDir: FMB_FORMS_DIR,
  nodeBackendDir: NODE_BACKEND_DIR,
  dotnetBackendDir: DOTNET_BACKEND_DIR,
  precompileScript: FMB_PRECOMPILE_SCRIPT,
  defaultGeminiModel: process.env.ATLAS_GEMINI_MODEL || 'gemini-3.8-flash',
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

const RECOMMENDED_CODING_MODELS = [
  'gemini-4-hydrogen',
  'gemini-4-argon',
  'gemini-4-neon',
  'gemini-3.1-pro-preview-customtools',
  'gemini-3.8-flash',
  'gemini-2.5-flash',
];

let cachedAiModels = null;
let cachedAiModelsAt = 0;

async function fetchCompatibleAiModels() {
  const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_AI_API_KEY || '';
  const envDefault = process.env.ATLAS_GEMINI_MODEL || '';
  const fallbackDefault = envDefault || 'gemini-3.8-flash';
  if (!apiKey) {
    return {
      defaultModel: fallbackDefault,
      models: RECOMMENDED_CODING_MODELS.map((id) => ({ id, displayName: id })),
    };
  }
  if (cachedAiModels && Date.now() - cachedAiModelsAt < 300_000) {
    const defaultModel =
      envDefault && cachedAiModels.some((m) => m.id === envDefault)
        ? envDefault
        : cachedAiModels[0]?.id || fallbackDefault;
    return { defaultModel, models: cachedAiModels };
  }
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models?pageSize=100&key=${encodeURIComponent(apiKey)}`
  );
  if (!res.ok) {
    return {
      defaultModel: fallbackDefault,
      models: RECOMMENDED_CODING_MODELS.map((id) => ({ id, displayName: id })),
    };
  }
  const data = await res.json();
  const byId = new Map();
  for (const m of data.models || []) {
    if (!(m.supportedGenerationMethods || []).includes('generateContent')) continue;
    const id = m.name.replace(/^models\//, '');
    byId.set(id, {
      id,
      displayName: m.displayName || id,
      inputLimit: m.inputTokenLimit || null,
      outputLimit: m.outputTokenLimit || null,
    });
  }
  const allowOrder = envDefault && !RECOMMENDED_CODING_MODELS.includes(envDefault)
    ? [envDefault, ...RECOMMENDED_CODING_MODELS]
    : RECOMMENDED_CODING_MODELS;
  const models = allowOrder.map((id) => byId.get(id)).filter(Boolean);
  const finalModels = models.length > 0 ? models : Array.from(byId.values()).sort((a, b) => a.id.localeCompare(b.id));
  cachedAiModels = finalModels;
  cachedAiModelsAt = Date.now();
  const defaultModel =
    envDefault && finalModels.some((m) => m.id === envDefault)
      ? envDefault
      : finalModels[0]?.id || fallbackDefault;
  return { defaultModel, models: finalModels };
}

function getRootForTarget(target) {
  if (target === 'forms_src') return FMB_SRC_FORMS_DIR;
  if (target === 'node') return NODE_BACKEND_DIR;
  if (target === 'dotnet') return DOTNET_BACKEND_DIR;
  if (target === 'forms') return FMB_FORMS_DIR;
  if (target === 'legacy') return path.join(ROOT_DIR, 'forms-legacy');
  return null;
}

const COPILOT_SNAPSHOT_LIMIT = 30;

function getCopilotBackupDir() {
  return path.join(FMB_FORMS_DIR, 'versions', '_copilot_backups');
}

async function readSnapshotsIndex() {
  const indexPath = path.join(getCopilotBackupDir(), 'snapshots_index.json');
  try {
    if (!fsSync.existsSync(indexPath)) return [];
    const raw = await fs.readFile(indexPath, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeSnapshotsIndex(snapshots) {
  const dir = getCopilotBackupDir();
  await fs.mkdir(dir, { recursive: true });
  const trimmed = snapshots.slice(0, COPILOT_SNAPSHOT_LIMIT);
  await fs.writeFile(path.join(dir, 'snapshots_index.json'), JSON.stringify(trimmed, null, 2), 'utf8');
}

async function validatePatchedSyntax(targetPath, relFile, content) {
  if (/\.json$/i.test(targetPath)) {
    try {
      JSON.parse(content);
      return null;
    } catch (err) {
      return `JSON inválido en ${relFile}: ${err.message}`;
    }
  }
  const extMatch = targetPath.match(/\.(jsx|tsx|ts|mjs|cjs|js)$/i);
  if (extMatch) {
    const ext = extMatch[1].toLowerCase();
    const loader = ext === 'mjs' || ext === 'cjs' ? 'js' : ext;
    try {
      await esbuild.transform(content, { loader, sourcefile: relFile });
      return null;
    } catch (err) {
      return `Error de sintaxis (${loader.toUpperCase()}) en ${relFile}: ${err.message}`;
    }
  }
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

function getRequestUser(req) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  return verifySessionToken(token) || null;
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

    if (urlPath === '/api/tickets' || urlPath.startsWith('/api/tickets/')) {
      const user = getRequestUser(req);
      const r = await handleDeveloperTicketsRequest({ req, parsedUrl, user });
      return sendJson(res, r.status, r.payload);
    }

    if (urlPath.startsWith('/api/collab/')) {
      const user = getRequestUser(req);
      const r = await handleDeveloperCollabRequest({ req, parsedUrl, user });
      return sendJson(res, r.status, r.payload);
    }

    // Proxy del Dispatcher único (/api y /api/handshake) hacia el BFF de fmbconverter (auto-inicia en local si está apagado)
    if ((urlPath === '/api' && method === 'POST') || (urlPath === '/api/handshake' && method === 'GET')) {
      try {
        const chunks = [];
        for await (const chunk of req) chunks.push(chunk);
        let rawBody = Buffer.concat(chunks);
        let reqPais = 'GT';
        if (method === 'POST' && rawBody.length > 0) {
          try {
            const parsed = JSON.parse(rawBody.toString('utf8'));
            if (parsed && typeof parsed === 'object') {
              if (parsed.operacion && !parsed.metodo && !parsed.alias) {
                parsed.metodo = parsed.operacion;
              }
              if (parsed.pais) reqPais = String(parsed.pais).toUpperCase();
              if (!parsed.token && !parsed.enc) {
                parsed.token = signBffJwt();
              }
              rawBody = Buffer.from(JSON.stringify(parsed), 'utf8');
            }
          } catch {
            // keep rawBody as-is
          }
        }
        const targetUrl = `${BFF_NODE_URL}${parsedUrl.pathname}${parsedUrl.search}`;
        const fetchOpts = {
          method,
          headers: {
            'Content-Type': req.headers['content-type'] || 'application/json',
            Authorization: req.headers.authorization || `Bearer ${signBffJwt()}`,
            'x-atlas-gateway': 'trusted',
            'x-atlas-user': 'developer',
            'x-atlas-roles': 'ADMIN,OPERADOR,SUPERVISOR,ADMIN_RUNTIME',
            'x-atlas-pais': reqPais,
          },
          body: method === 'POST' ? rawBody : undefined,
        };

        let bffRes;
        try {
          bffRes = await fetch(targetUrl, fetchOpts);
        } catch {
          const booted = await ensureLocalBffRunning();
          if (!booted) throw new Error(`No se pudo iniciar el BFF local en ${BFF_NODE_URL}`);
          bffRes = await fetch(targetUrl, fetchOpts);
        }

        const text = await bffRes.text();
        res.writeHead(bffRes.status, {
          'Content-Type': bffRes.headers.get('content-type') || 'application/json; charset=utf-8',
        });
        res.end(text);
        return;
      } catch (err) {
        return sendJson(res, 502, {
          status: 'error',
          message: `BFF Node.js (${BFF_NODE_URL}) no disponible: ${err.message}`,
        });
      }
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
        geminiModel: process.env.ATLAS_GEMINI_MODEL || 'gemini-3.8-flash',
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
        { id: 'bento-keynote', label: 'Bento Keynote', orden: 7 },
        { id: 'linear-raycast', label: 'Linear / Raycast', orden: 8 },
        { id: 'macos-sonoma', label: 'macOS Sonoma Glass', orden: 9 },
        { id: 'cyberpunk-hud', label: 'Cyberpunk Neon HUD', orden: 10 },
        { id: 'android-material', label: 'Android Material You', orden: 11 },
        { id: 'ubuntu-yaru', label: 'Ubuntu Yaru Dark', orden: 12 },
        { id: 'meta-social', label: 'Meta Social', orden: 13 },
        { id: 'bento-equidad', label: 'Bento La Equidad', orden: 14 },
      ];
      try {
        const govDb = await getGovernanceDb();
        const docs = await govDb
          .collection('atlas_themes')
          .find({ activo: { $ne: false } })
          .sort({ orden: 1 })
          .toArray();
        const byId = new Map();
        for (const t of docs) {
          byId.set(t.id, { id: t.id, label: t.label || t.id, orden: t.orden || 0 });
        }
        for (const f of fallback) {
          if (!byId.has(f.id)) byId.set(f.id, f);
        }
        const themes = Array.from(byId.values()).sort((a, b) => (a.orden || 99) - (b.orden || 99));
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
          if (!code || code.startsWith('.')) continue;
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

    if (urlPath === '/api/oraculo/roles' && method === 'GET') {
      return sendJson(res, 200, { roles: listExpertRoles() });
    }

    // Git Status, Commit, Pull, Push y Ramas (asociado al usuario conectado)
    if (urlPath === '/api/git/status' && method === 'GET') {
      const target = parsedUrl.searchParams.get('target') || 'forms_src';
      const moduleSlug = parsedUrl.searchParams.get('slug') || '';
      const forceFetch = parsedUrl.searchParams.get('fetch') === '1';
      const dirPath = getRootForTarget(target) || FMB_FORMS_DIR;
      const status = await getGitStatus({ dirPath, moduleSlug, forceFetch });
      return sendJson(res, 200, status);
    }

    if (urlPath === '/api/git/commit' && method === 'POST') {
      const body = await readJsonBody(req);
      const reqUser = getRequestUser(req);
      const dirPath = getRootForTarget(body.target || 'forms_src') || FMB_FORMS_DIR;
      const authorName = reqUser?.fullName || reqUser?.username || 'OMNIA Developer';
      const authorEmail = reqUser?.email || `${reqUser?.username || 'developer'}@omniagt.com`;
      const result = await gitCommit({
        dirPath,
        files: Array.isArray(body.files) ? body.files : [],
        message: body.message || `[Studio · ${reqUser?.username || 'dev'}] Actualización manual`,
        authorName,
        authorEmail,
      });
      return sendJson(res, 200, result);
    }

    if (urlPath === '/api/git/pull' && method === 'POST') {
      const body = await readJsonBody(req);
      const dirPath = getRootForTarget(body.target || 'forms_src') || FMB_FORMS_DIR;
      const result = await gitPull({ dirPath });
      return sendJson(res, 200, result);
    }

    if (urlPath === '/api/git/push' && method === 'POST') {
      const body = await readJsonBody(req);
      const dirPath = getRootForTarget(body.target || 'forms_src') || FMB_FORMS_DIR;
      const result = await gitPush({ dirPath });
      return sendJson(res, 200, result);
    }

    if (urlPath === '/api/git/branch' && method === 'POST') {
      const body = await readJsonBody(req);
      const dirPath = getRootForTarget(body.target || 'forms_src') || FMB_FORMS_DIR;
      const result = await gitSwitchOrCreateBranch({
        dirPath,
        branchName: body.branchName,
        create: Boolean(body.create),
      });
      return sendJson(res, 200, result);
    }

    if (urlPath === '/api/skills' && method === 'GET') {
      const skills = await loadAllSkills();
      return sendJson(res, 200, {
        skills: skills.map(({ id, name, tech, description }) => ({ id, name, tech, description })),
      });
    }

    // Playbook de Skills (CRUD compatible con fmbconverter)
    if (urlPath === '/api/rag/skills' && method === 'GET') {
      const skills = await readCustomSkills();
      const builtIn = await loadAllSkills();
      return sendJson(res, 200, {
        status: 'success',
        total: skills.length,
        skills,
        builtIn: builtIn.map(({ id, name, tech, description }) => ({ id, name, tech, description })),
      });
    }

    if (urlPath === '/api/rag/skills' && method === 'POST') {
      const body = await readJsonBody(req);
      const { titulo, categoria, tech, ambito, triggers, instruccion, activo } = body || {};
      if (!String(titulo || '').trim() || !String(instruccion || '').trim()) {
        return sendJson(res, 400, { error: 'El título y la instrucción son obligatorios.' });
      }
      const skills = await readCustomSkills();
      const nextNum =
        skills.reduce((mx, s) => {
          const m = String(s.id || '').match(/(\d+)$/);
          return Math.max(mx, m ? Number(m[1]) : 0);
        }, 0) + 1;
      const nextId = `SKL_${String(nextNum).padStart(3, '0')}`;
      const triggersArr = Array.isArray(triggers)
        ? triggers.map((t) => String(t).trim()).filter(Boolean)
        : String(triggers || '')
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean);
      const nuevo = {
        id: nextId,
        titulo: String(titulo).trim(),
        categoria: String(categoria || 'SOPORTE').trim(),
        tech: String(tech || ambito || 'GLOBAL').trim() || 'GLOBAL',
        triggers: triggersArr,
        activo: activo !== false,
        instruccion: String(instruccion).trim(),
        fechaCreacion: new Date().toISOString(),
      };
      skills.push(nuevo);
      await saveCustomSkills(skills);
      return sendJson(res, 201, { status: 'success', skill: nuevo });
    }

    if (urlPath.startsWith('/api/rag/skills/') && method === 'PUT') {
      const skillId = decodeURIComponent(urlPath.slice('/api/rag/skills/'.length));
      const updates = await readJsonBody(req);
      const skills = await readCustomSkills();
      const idx = skills.findIndex((s) => s.id === skillId);
      if (idx === -1) {
        return sendJson(res, 404, { error: 'Skill no encontrado.' });
      }
      const nextTriggers =
        updates.triggers === undefined
          ? skills[idx].triggers
          : Array.isArray(updates.triggers)
          ? updates.triggers.map((t) => String(t).trim()).filter(Boolean)
          : String(updates.triggers || '')
              .split(',')
              .map((t) => t.trim())
              .filter(Boolean);
      skills[idx] = {
        ...skills[idx],
        ...updates,
        id: skills[idx].id,
        triggers: nextTriggers,
        fechaModificacion: new Date().toISOString(),
      };
      await saveCustomSkills(skills);
      return sendJson(res, 200, { status: 'success', skill: skills[idx] });
    }

    if (urlPath.startsWith('/api/rag/skills/') && method === 'DELETE') {
      const skillId = decodeURIComponent(urlPath.slice('/api/rag/skills/'.length));
      const skills = await readCustomSkills();
      const next = skills.filter((s) => s.id !== skillId);
      if (next.length === skills.length) {
        return sendJson(res, 404, { error: 'Skill no encontrado.' });
      }
      await saveCustomSkills(next);
      return sendJson(res, 200, { status: 'success', message: 'Skill eliminado.' });
    }

    // Jarvis Copilot (Forms + Oráculo RAG + Backends Node.js/.NET)
    if (urlPath === '/api/copilot/chat' && method === 'POST') {
      const body = await readJsonBody(req);
      const result = await runJarvisCopilot({
        prompt: body.prompt,
        modelOverride: body.model || '',
        skillOverride: body.skillOverride || 'auto',
        roleId: body.roleId || 'senior_dev',
        attachments: Array.isArray(body.attachments) ? body.attachments : [],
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
        if (searchStr.trim() === replaceStr.trim()) {
          return sendJson(res, 400, {
            error: `El parche #${pIdx + 1} para ${relFile} no contiene cambios (search y replace son idénticos).`,
          });
        }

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

      // 2) Validar sintaxis (JS/JSX/TS/JSON) de los archivos modificados antes de escribir
      for (const [targetPath, entry] of fileCache.entries()) {
        const syntaxErr = await validatePatchedSyntax(targetPath, entry.relFile, entry.content);
        if (syntaxErr) {
          return sendJson(res, 400, {
            error: `${syntaxErr}. Pide a Jarvis regenerar el plan.`,
          });
        }
      }

      // 3) Respaldar TODOS los targets, escribir y republicar si se editó forms_src (con rollback atómico si falla JSX)
      const republished = [];
      const backupsCreated = [];
      const backupDir = getCopilotBackupDir();
      await fs.mkdir(backupDir, { recursive: true });
      const writtenEntries = [];

      for (const [targetPath, entry] of fileCache.entries()) {
        const safeName = `${entry.target}_${entry.relFile.replace(/[\\/]/g, '__')}`;
        const backupId = `${stamp}_${safeName}`;
        await fs.writeFile(path.join(backupDir, backupId), entry.original, 'utf8');
        backupsCreated.push({ backupId, target: entry.target, relFile: entry.relFile, targetPath });

        await fs.writeFile(targetPath, entry.content, 'utf8');
        writtenEntries.push([targetPath, entry]);

        if (entry.target === 'node') {
          restartManagedBffIfRunning();
        }
        if (entry.target === 'forms_src') {
          try {
            const pub = await republishFromSrcHtml(entry.relFile);
            if (pub) republished.push(pub.republished);
          } catch (compileErr) {
            for (const [wPath, wEntry] of writtenEntries) {
              await fs.writeFile(wPath, wEntry.original, 'utf8');
            }
            return sendJson(res, 400, {
              error: `Error al compilar JSX en ${entry.relFile} (todos los cambios fueron revertidos automáticamente): ${compileErr.message}`,
            });
          }
        }
      }

      const snapshotId = `snap_${stamp}`;
      const snapshots = await readSnapshotsIndex();
      const reqUser = getRequestUser(req);
      const summaryText =
        body.summary || staged.map((s) => s.description || s.file).filter(Boolean).slice(0, 2).join(' · ');

      snapshots.unshift({
        id: snapshotId,
        timestamp: new Date().toISOString(),
        user: reqUser?.username || '',
        program: body.program || '',
        scope: activeScope,
        summary: summaryText,
        rolledBack: false,
        files: backupsCreated.map(({ backupId, target, relFile }) => ({ backupId, target, relFile })),
      });
      await writeSnapshotsIndex(snapshots);

      // Auto-commit en Git asociado al usuario conectado (no fatal si no es repo Git)
      const gitCommits = [];
      if (body.autoCommit !== false) {
        const authorName = reqUser?.fullName || reqUser?.username || 'OMNIA Developer';
        const authorEmail = reqUser?.email || `${reqUser?.username || 'developer'}@omniagt.com`;
        const byRoot = new Map();
        for (const [targetPath, entry] of fileCache.entries()) {
          const rootDir = getRootForTarget(entry.target);
          if (!rootDir) continue;
          if (!byRoot.has(rootDir)) byRoot.set(rootDir, []);
          byRoot.get(rootDir).push(targetPath);
        }
        for (const [rootDir, files] of byRoot.entries()) {
          try {
            const cRes = await gitCommit({
              dirPath: rootDir,
              files,
              message: `[Studio · ${reqUser?.username || 'dev'}] ${body.program ? `${body.program}: ` : ''}${summaryText}`,
              authorName,
              authorEmail,
            });
            if (cRes?.ok && !cRes?.skipped) gitCommits.push(cRes);
          } catch {
            // non-fatal if repo is not initialized on host
          }
        }
      }

      return sendJson(res, 200, {
        ok: true,
        snapshotId,
        applied: staged,
        republished,
        gitCommits,
        backups: backupsCreated.map(({ backupId, target, relFile }) => ({ backupId, target, relFile })),
      });
    }

    if (urlPath === '/api/copilot/snapshots' && method === 'GET') {
      const snapshots = await readSnapshotsIndex();
      const latestActive = snapshots.find((s) => !s.rolledBack) || null;
      return sendJson(res, 200, { snapshots: snapshots.slice(0, 15), latestActive });
    }

    // Revertir un cambio aplicado usando su respaldo exacto o el último snapshot activo
    if (urlPath === '/api/copilot/rollback' && method === 'POST') {
      const body = await readJsonBody(req);
      let backups = Array.isArray(body.backups) ? body.backups : [];
      const snapshots = await readSnapshotsIndex();
      let targetSnap = null;

      if (backups.length === 0) {
        targetSnap = body.snapshotId
          ? snapshots.find((s) => s.id === body.snapshotId)
          : snapshots.find((s) => !s.rolledBack);
        if (targetSnap && Array.isArray(targetSnap.files)) {
          backups = targetSnap.files;
        }
      } else if (body.snapshotId) {
        targetSnap = snapshots.find((s) => s.id === body.snapshotId) || null;
      }

      if (backups.length === 0) {
        return sendJson(res, 400, { error: 'No hay respaldos o snapshots disponibles para revertir.' });
      }
      const backupDir = getCopilotBackupDir();
      const restored = [];
      let restoredNode = false;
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
        if (b.target === 'node') restoredNode = true;
        if (b.target === 'forms_src') {
          await republishFromSrcHtml(b.relFile);
        }
        restored.push(b.relFile);
      }
      if (restoredNode) {
        restartManagedBffIfRunning();
      }
      if (targetSnap) {
        targetSnap.rolledBack = true;
        await writeSnapshotsIndex(snapshots);
      } else if (backups.length > 0) {
        const firstId = backups[0].backupId;
        const matched = snapshots.find((s) => (s.files || []).some((f) => f.backupId === firstId));
        if (matched) {
          matched.rolledBack = true;
          await writeSnapshotsIndex(snapshots);
        }
      }
      return sendJson(res, 200, { ok: true, restored, snapshotId: targetSnap?.id || null });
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
        skillOverride: body.skillOverride || 'auto',
        roleId: body.roleId || 'senior_dev',
        attachments: Array.isArray(body.attachments) ? body.attachments : [],
      });
      return sendJson(res, 200, result);
    }

    if (urlPath === '/api/programs/expediente' && method === 'GET') {
      const slug = sanitizeSlug(parsedUrl.searchParams.get('slug') || '');
      const scope = String(parsedUrl.searchParams.get('scope') || 'root').trim();
      if (!slug) {
        return sendJson(res, 400, { error: 'Falta parámetro slug.' });
      }
      const dirPart = scope && scope !== 'root' ? scope : '';
      const prefix = dirPart ? `${dirPart}/` : '';

      const formsSrc = [];
      for (const rel of [`${prefix}${slug}.html`, `${prefix}${slug}_logic.js`]) {
        if (FMB_SRC_FORMS_DIR && fsSync.existsSync(path.join(FMB_SRC_FORMS_DIR, rel))) {
          formsSrc.push(rel);
        }
      }

      const forms = [];
      for (const rel of [`${prefix}${slug}.html`, `${prefix}${slug}_view.js`, `${prefix}${slug}_logic.js`]) {
        if (FMB_FORMS_DIR && fsSync.existsSync(path.join(FMB_FORMS_DIR, rel))) {
          forms.push(rel);
        }
      }

      const slugLower = slug.toLowerCase();
      const nodeAll = NODE_BACKEND_DIR ? await walkSourceFiles(NODE_BACKEND_DIR, 400) : [];
      const node = nodeAll
        .filter((f) => {
          const fl = f.toLowerCase();
          return fl.includes(`/${slugLower}/`) || fl.includes(`/${slugLower}.`) || fl.endsWith(`${slugLower}.js`);
        })
        .slice(0, 20);

      const dotnetAll = DOTNET_BACKEND_DIR ? await walkSourceFiles(DOTNET_BACKEND_DIR, 400) : [];
      const dotnet = dotnetAll
        .filter((f) => f.toLowerCase().includes(slugLower))
        .slice(0, 20);

      const tech = slugLower.startsWith('forte_')
        ? 'forte_4gl'
        : slugLower.startsWith('rpt_')
        ? 'reports_rdf'
        : formsSrc.length > 0
        ? 'forms_fmb'
        : 'forms_fmb';

      return sendJson(res, 200, {
        slug,
        scope,
        tech,
        layers: { formsSrc, forms, node, dotnet },
      });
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
        const isQaOnly = String(body.env || '').toUpperCase() === 'QA';
        await govDb.collection('atlas_modules').updateOne(
          { moduleCode: modName.toUpperCase() },
          {
            $set: isQaOnly
              ? { updatedAt: new Date(), ultimaVersion: nextVersion, versionQa: nextVersion }
              : { updatedAt: new Date(), ultimaVersion: nextVersion },
          }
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
        res.writeHead(200, {
          'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
          'Cache-Control': 'no-store, no-cache, must-revalidate',
        });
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

server.requestTimeout = 900_000; // 15 min para modelos con razonamiento
server.headersTimeout = 905_000;
server.keepAliveTimeout = 120_000;

server.listen(PORT, () => {
  console.log(`OMNIA Developer Studio escuchando en http://localhost:${PORT}`);
});
