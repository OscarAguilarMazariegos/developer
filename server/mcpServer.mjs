/**
 * OMNIA Developer Studio — Antigravity MCP Server (stdio JSON-RPC scaffold)
 * Expone capacidades de Oráculo RAG (acsel) y Publicador Atlas (/forms/).
 */
import readline from 'node:readline';

const rl = readline.createInterface({ input: process.stdin, terminal: false });

rl.on('line', (line) => {
  if (!line.trim()) return;
  try {
    const req = JSON.parse(line);
    if (req.method === 'initialize') {
      process.stdout.write(
        `${JSON.stringify({
          jsonrpc: '2.0',
          id: req.id,
          result: {
            protocolVersion: '2024-11-05',
            capabilities: { tools: {} },
            serverInfo: { name: 'omnia-developer-mcp', version: '0.1.0' },
          },
        })}\n`
      );
    } else if (req.method === 'tools/list') {
      process.stdout.write(
        `${JSON.stringify({
          jsonrpc: '2.0',
          id: req.id,
          result: {
            tools: [
              {
                name: 'inspect_acsel_collection',
                description: 'Inspecciona una colección de acsel (Oráculo RAG) para diseñar formularios.',
                inputSchema: {
                  type: 'object',
                  properties: { collection: { type: 'string' } },
                  required: ['collection'],
                },
              },
              {
                name: 'list_published_atlas_forms',
                description: 'Lista los formularios publicados en /forms/ y sus versiones disponibles.',
                inputSchema: { type: 'object', properties: {} },
              },
            ],
          },
        })}\n`
      );
    }
  } catch {
    // Ignore malformed lines
  }
});
