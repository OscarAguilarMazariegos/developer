/**
 * OMNIA Developer Studio — Antigravity MCP Server (stdio JSON-RPC)
 * Expone Oráculo RAG (acsel + developer + Node.js + .NET) y Publicador Atlas (/forms/).
 */
import readline from 'node:readline';
import { MongoClient } from 'mongodb';
import { listPublishedForms, runOraculoQuery } from './oraculoService.mjs';
import { readSourceFileSafe } from './sourcesService.mjs';

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017';
const ACSEL_DB = process.env.ACSEL_DB || 'acsel';
const DEVELOPER_DB = process.env.DEVELOPER_DB || 'developer';
const FMB_FORMS_DIR =
  process.env.FMB_FORMS_DIR || '/Users/macbookpro/Proyectos/fmbconverter/frontend/public/forms';
const NODE_BACKEND_DIR =
  process.env.NODE_BACKEND_DIR || '/Users/macbookpro/Proyectos/fmbconverter/backend/src';
const DOTNET_BACKEND_DIR =
  process.env.DOTNET_BACKEND_DIR || '/Users/macbookpro/Proyectos/fmbconverter-backend-dotnet/src';

let client = null;
async function getClient() {
  if (!client) {
    client = new MongoClient(MONGO_URI, { serverSelectionTimeoutMS: 2500 });
    await client.connect();
  }
  return client;
}

const getAcselDb = async () => (await getClient()).db(ACSEL_DB);
const getDeveloperDb = async () => (await getClient()).db(DEVELOPER_DB);

const TOOLS = [
  {
    name: 'inspect_acsel_collection',
    description: 'Inspecciona una colección de MongoDB acsel (muestras reales) para diseñar formularios o endpoints.',
    inputSchema: {
      type: 'object',
      properties: { collection: { type: 'string' } },
      required: ['collection'],
    },
  },
  {
    name: 'list_published_atlas_forms',
    description: 'Lista los formularios publicados en FMB_FORMS_DIR/versions/ y sus versiones disponibles.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'read_source_file',
    description: 'Lee un archivo fuente de forms, node o dotnet.',
    inputSchema: {
      type: 'object',
      properties: {
        target: { type: 'string', enum: ['forms', 'node', 'dotnet'] },
        path: { type: 'string' },
      },
      required: ['target', 'path'],
    },
  },
  {
    name: 'oraculo_query',
    description: 'Consulta el Oráculo RAG unificado (acsel + developer + Node.js + .NET + Atlas /forms/).',
    inputSchema: {
      type: 'object',
      properties: { query: { type: 'string' } },
      required: ['query'],
    },
  },
];

function send(id, result, error) {
  const payload = error
    ? { jsonrpc: '2.0', id, error }
    : { jsonrpc: '2.0', id, result };
  process.stdout.write(`${JSON.stringify(payload)}\n`);
}

async function handleToolCall(name, args = {}) {
  if (name === 'inspect_acsel_collection') {
    const db = await getAcselDb();
    const docs = await db.collection(String(args.collection)).find({}).limit(3).toArray();
    return { content: [{ type: 'text', text: JSON.stringify(docs, null, 2) }] };
  }
  if (name === 'list_published_atlas_forms') {
    const modules = await listPublishedForms(FMB_FORMS_DIR);
    return { content: [{ type: 'text', text: JSON.stringify(modules, null, 2) }] };
  }
  if (name === 'read_source_file') {
    const roots = { forms: FMB_FORMS_DIR, node: NODE_BACKEND_DIR, dotnet: DOTNET_BACKEND_DIR };
    const text = await readSourceFileSafe(roots[args.target], args.path, 30000);
    return { content: [{ type: 'text', text }] };
  }
  if (name === 'oraculo_query') {
    const res = await runOraculoQuery({
      getAcselDb,
      getDeveloperDb,
      formsDir: FMB_FORMS_DIR,
      nodeBackendDir: NODE_BACKEND_DIR,
      dotnetBackendDir: DOTNET_BACKEND_DIR,
      acselDbName: ACSEL_DB,
      developerDbName: DEVELOPER_DB,
      query: args.query || '',
    });
    return { content: [{ type: 'text', text: res.answer }] };
  }
  throw new Error(`Herramienta desconocida: ${name}`);
}

const rl = readline.createInterface({ input: process.stdin, terminal: false });

rl.on('line', async (line) => {
  if (!line.trim()) return;
  let req;
  try {
    req = JSON.parse(line);
  } catch {
    return;
  }

  try {
    if (req.method === 'initialize') {
      send(req.id, {
        protocolVersion: '2024-11-05',
        capabilities: { tools: {} },
        serverInfo: { name: 'omnia-developer-mcp', version: '0.2.0' },
      });
    } else if (req.method === 'tools/list') {
      send(req.id, { tools: TOOLS });
    } else if (req.method === 'tools/call') {
      const result = await handleToolCall(req.params?.name, req.params?.arguments);
      send(req.id, result);
    }
  } catch (err) {
    send(req.id, null, { code: -32000, message: err.message });
  }
});
