import fs from 'node:fs/promises';
import path from 'node:path';

const IGNORE_DIRS = new Set(['node_modules', '.git', 'bin', 'obj', 'dist', 'publish', 'versions']);
const ALLOWED_EXTS = new Set(['.js', '.mjs', '.cjs', '.cs', '.json', '.html', '.css', '.md', '.csproj']);

/**
 * Recorre recursivamente un directorio y devuelve rutas relativas de archivos de código.
 */
export async function walkSourceFiles(rootDir, maxFiles = 250) {
  const results = [];
  if (!rootDir) return results;

  async function walk(current) {
    if (results.length >= maxFiles) return;
    let entries;
    try {
      entries = await fs.readdir(current, { withFileTypes: true });
    } catch {
      return;
    }

    for (const entry of entries) {
      if (results.length >= maxFiles) break;
      if (entry.name.startsWith('.')) continue;
      if (entry.isDirectory()) {
        if (!IGNORE_DIRS.has(entry.name)) {
          await walk(path.join(current, entry.name));
        }
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase();
        if (ALLOWED_EXTS.has(ext)) {
          results.push(path.relative(rootDir, path.join(current, entry.name)));
        }
      }
    }
  }

  await walk(rootDir);
  return results.sort();
}

/**
 * Encuentra el rango [start, end] en haystack ignorando anotaciones PURE y espacios.
 */
export function findNormalizedRange(haystack, needle) {
  const normNeedle = String(needle || '')
    .replace(/\/\*#__PURE__\*\//g, '')
    .replace(/\s+/g, '');
  if (normNeedle.length < 15) return null;

  const chars = [];
  const offsets = [];
  let i = 0;
  while (i < haystack.length) {
    if (haystack.startsWith('/*#__PURE__*/', i)) {
      i += 13;
      continue;
    }
    const ch = haystack[i];
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }
    chars.push(ch);
    offsets.push(i);
    i += 1;
  }

  const normHaystack = chars.join('');
  const matchIdx = normHaystack.indexOf(normNeedle);
  if (matchIdx === -1) return null;

  const start = offsets[matchIdx];
  const end = offsets[matchIdx + normNeedle.length - 1] + 1;
  return { start, end };
}

export function cleanPatchEdge(str) {
  return String(str || '')
    .replace(/^\s*\/\*\s*\.\.\.\s*\*\/\s*/g, '')
    .replace(/\/\*\s*---\s*FRAGMENTO_SIGUIENTE[^*]*\*\/\s*/g, '');
}

/**
 * Busca ocurrencias de un texto en un archivo y devuelve ventanas alrededor.
 */
export async function searchInSourceFile(rootDir, relPath, query, maxMatches = 5) {
  const content = await readSourceFileSafe(rootDir, relPath, 500000);
  const q = String(query || '');
  if (!q) return [];
  const lowContent = content.toLowerCase();
  const lowQ = q.toLowerCase();
  const hits = [];
  let idx = 0;
  while ((idx = lowContent.indexOf(lowQ, idx)) !== -1 && hits.length < maxMatches) {
    hits.push({
      offset: idx,
      snippet: content.slice(Math.max(0, idx - 150), idx + q.length + 650),
    });
    idx += lowQ.length;
  }
  return hits;
}

/**
 * Lee un archivo dentro de rootDir de forma segura (evita path traversal).
 */
export async function readSourceFileSafe(rootDir, relPath, maxBytes = 65536) {
  if (!rootDir || !relPath) {
    throw new Error('Ruta de origen inválida.');
  }
  const resolvedRoot = path.resolve(rootDir);
  const target = path.resolve(resolvedRoot, relPath);
  if (!target.startsWith(resolvedRoot + path.sep) && target !== resolvedRoot) {
    throw new Error('Acceso denegado fuera del directorio raíz.');
  }
  const content = await fs.readFile(target, 'utf8');
  return content.length > maxBytes ? `${content.slice(0, maxBytes)}\n... [truncado]` : content;
}

/**
 * Selecciona archivos relevantes por nombre de ruta O por mención del módulo dentro del código.
 */
export async function findRelevantSourceSnippets(rootDir, files, query, limit = 4, moduleSlug = '') {
  const tokens = String(query || '')
    .toLowerCase()
    .split(/[^a-z0-9_]+/)
    .filter((t) => t.length >= 3);
  const slug = String(moduleSlug || '').trim().toLowerCase();

  if ((tokens.length === 0 && !slug) || files.length === 0) return [];

  const scored = [];
  for (const f of files) {
    const low = f.toLowerCase();
    let score = tokens.reduce((acc, t) => (low.includes(t) ? acc + 2 : acc), 0);
    if (slug && low.includes(slug)) score += 10;

    if (score > 0) {
      scored.push({ file: f, score });
      continue;
    }

    if (slug) {
      try {
        const content = await readSourceFileSafe(rootDir, f, 20000);
        if (content.toLowerCase().includes(slug)) {
          scored.push({ file: f, score: 5, content });
        }
      } catch {
        // skip unreadable
      }
    }
  }

  scored.sort((a, b) => b.score - a.score);
  const top = scored.slice(0, limit);

  const snippets = [];
  for (const item of top) {
    try {
      const content = item.content || (await readSourceFileSafe(rootDir, item.file, 8000));
      snippets.push({ file: item.file, content: content.slice(0, 8000) });
    } catch {
      // skip unreadable
    }
  }
  return snippets;
}
