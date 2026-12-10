import http from 'node:http';
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MongoClient } from 'mongodb';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const PORT = Number(process.env.PORT || 4180);
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017';
const ACSEL_DB = process.env.ACSEL_DB || 'acsel';
const FMB_FORMS_DIR =
  process.env.FMB_FORMS_DIR ||
  (fsSync.existsSync('/var/www/fmbconverter/frontend/public/forms')
    ? '/var/www/fmbconverter/frontend/public/forms'
    : '/Users/macbookpro/Proyectos/fmbconverter/frontend/public/forms');

let mongoClient = null;
async function getAcselDb() {
  if (!mongoClient) {
    mongoClient = new MongoClient(MONGO_URI, { serverSelectionTimeoutMS: 2500 });
    await mongoClient.connect();
  }
  return mongoClient.db(ACSEL_DB);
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

async function listPublishedForms() {
  const versionsRoot = path.join(FMB_FORMS_DIR, 'versions');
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

const server = http.createServer(async (req, res) => {
  const urlPath = (req.url || '/').split('?')[0];

  if (urlPath === '/api/health') {
    let mongoOk = false;
    try {
      const db = await getAcselDb();
      await db.command({ ping: 1 });
      mongoOk = true;
    } catch {
      mongoOk = false;
    }
    return sendJson(res, 200, {
      ok: true,
      service: 'omnia-developer',
      port: PORT,
      mongoOk,
      formsDir: FMB_FORMS_DIR,
      timestamp: new Date().toISOString(),
    });
  }

  if (urlPath === '/api/oraculo/collections') {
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

  if (urlPath === '/api/forms/published') {
    const modules = await listPublishedForms();
    return sendJson(res, 200, { formsDir: FMB_FORMS_DIR, modules });
  }

  // Static frontend serving
  const relPath = urlPath === '/' ? '/index.html' : urlPath;
  const candidate = path.join(DIST_DIR, relPath);
  const filePath = candidate.startsWith(DIST_DIR) && fsSync.existsSync(candidate) && fsSync.statSync(candidate).isFile()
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
