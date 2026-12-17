import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fsSync from 'node:fs';
import path from 'node:path';

const execFileAsync = promisify(execFile);
const lastFetchByRepo = new Map();

async function runGit(cwd, args, timeout = 20000) {
  const { stdout, stderr } = await execFileAsync('git', args, { cwd, timeout });
  return { stdout: String(stdout || ''), stderr: String(stderr || '') };
}

export async function resolveGitRepoRoot(dirPath) {
  if (!dirPath || !fsSync.existsSync(dirPath)) return null;
  try {
    const { stdout } = await runGit(dirPath, ['rev-parse', '--show-toplevel'], 5000);
    return stdout.trim() || null;
  } catch {
    return null;
  }
}

export async function getGitStatus({ dirPath, moduleSlug = '', forceFetch = false }) {
  const repoRoot = await resolveGitRepoRoot(dirPath);
  if (!repoRoot) {
    return {
      isGitRepo: false,
      repoRoot: null,
      branch: null,
      ahead: 0,
      behind: 0,
      dirtyCount: 0,
      conflictsCount: 0,
      changedFiles: [],
      moduleDirtyFiles: [],
      pendingRemoteCommits: [],
      pendingRemoteFiles: [],
      moduleRemotePendingFiles: [],
      recentCommits: [],
      remoteUrl: null,
    };
  }

  let branch = 'HEAD';
  try {
    const bRes = await runGit(repoRoot, ['rev-parse', '--abbrev-ref', 'HEAD'], 5000);
    branch = bRes.stdout.trim() || 'HEAD';
  } catch {
    // ignore
  }

  let remoteUrl = null;
  try {
    const rRes = await runGit(repoRoot, ['remote', 'get-url', 'origin'], 5000);
    remoteUrl = rRes.stdout.trim() || null;
  } catch {
    // ignore
  }

  // Fetch ligero con throttle (cada 45s o forzado) para detectar cambios subidos por otros programadores
  const now = Date.now();
  const lastAt = lastFetchByRepo.get(repoRoot) || 0;
  if (remoteUrl && (forceFetch || now - lastAt > 45_000)) {
    lastFetchByRepo.set(repoRoot, now);
    try {
      await runGit(repoRoot, ['fetch', 'origin', '--quiet'], 8000);
    } catch {
      // non-fatal si no hay red o credenciales
    }
  }

  let ahead = 0;
  let behind = 0;
  try {
    const abRes = await runGit(repoRoot, ['rev-list', '--left-right', '--count', 'HEAD...@{upstream}'], 5000);
    const parts = abRes.stdout.trim().split(/\s+/);
    ahead = Number(parts[0] || 0);
    behind = Number(parts[1] || 0);
  } catch {
    // sin upstream configurado
  }

  const pendingRemoteCommits = [];
  const pendingRemoteFiles = [];
  if (behind > 0) {
    try {
      const pLog = await runGit(
        repoRoot,
        ['log', 'HEAD..@{upstream}', '-n', '15', '--pretty=format:%h|%an|%ae|%ad|%s', '--date=short'],
        5000
      );
      for (const line of pLog.stdout.split('\n')) {
        if (!line.trim()) continue;
        const [hash, author, email, date, ...msgParts] = line.split('|');
        pendingRemoteCommits.push({ hash, author, email, date, message: msgParts.join('|') });
      }
    } catch {
      // ignore
    }
    try {
      const pDiff = await runGit(repoRoot, ['diff', '--name-status', 'HEAD..@{upstream}'], 5000);
      for (const line of pDiff.stdout.split('\n')) {
        if (!line.trim()) continue;
        const [statusCode, ...fileParts] = line.split(/\s+/);
        pendingRemoteFiles.push({ status: statusCode || 'M', file: fileParts.join(' ') });
      }
    } catch {
      // ignore
    }
  }

  const changedFiles = [];
  let conflictsCount = 0;
  try {
    const stRes = await runGit(repoRoot, ['status', '--porcelain'], 5000);
    for (const line of stRes.stdout.split('\n')) {
      if (!line.trim()) continue;
      const code = line.slice(0, 2);
      const file = line.slice(3).trim();
      if (code.includes('U') || code === 'AA' || code === 'DD') conflictsCount++;
      changedFiles.push({ status: code.trim() || 'M', file });
    }
  } catch {
    // ignore
  }

  const slugLower = String(moduleSlug || '').trim().toLowerCase();
  const matchesSlug = (filePath) => {
    const fl = String(filePath || '').toLowerCase();
    return (
      fl.includes(`/${slugLower}.`) ||
      fl.includes(`/${slugLower}_`) ||
      fl.includes(`/${slugLower}/`) ||
      path.basename(fl).startsWith(slugLower)
    );
  };
  const moduleDirtyFiles = slugLower
    ? changedFiles.filter((c) => matchesSlug(c.file)).map((c) => c.file)
    : [];
  const moduleRemotePendingFiles = slugLower
    ? pendingRemoteFiles.filter((c) => matchesSlug(c.file)).map((c) => c.file)
    : [];

  const recentCommits = [];
  try {
    const logRes = await runGit(
      repoRoot,
      ['log', '-n', '8', '--pretty=format:%h|%an|%ae|%ad|%s', '--date=short'],
      5000
    );
    for (const line of logRes.stdout.split('\n')) {
      if (!line.trim()) continue;
      const [hash, author, email, date, ...msgParts] = line.split('|');
      recentCommits.push({ hash, author, email, date, message: msgParts.join('|') });
    }
  } catch {
    // ignore
  }

  return {
    isGitRepo: true,
    repoRoot,
    branch,
    ahead,
    behind,
    dirtyCount: changedFiles.length,
    conflictsCount,
    changedFiles: changedFiles.slice(0, 50),
    moduleDirtyFiles,
    pendingRemoteCommits,
    pendingRemoteFiles: pendingRemoteFiles.slice(0, 50),
    moduleRemotePendingFiles,
    recentCommits,
    remoteUrl,
  };
}

export async function gitCommit({ dirPath, files = [], message, authorName, authorEmail }) {
  const repoRoot = await resolveGitRepoRoot(dirPath);
  if (!repoRoot) return { ok: false, skipped: true, reason: 'No es un repositorio Git' };

  const cleanMsg = String(message || 'Actualización desde OMNIA Developer Studio').trim();
  const name = String(authorName || 'OMNIA Developer').trim();
  const email = String(authorEmail || 'developer@omniagt.com').trim();

  if (Array.isArray(files) && files.length > 0) {
    const validFiles = files.filter((f) => fsSync.existsSync(path.resolve(repoRoot, f)) || fsSync.existsSync(f));
    if (validFiles.length > 0) {
      await runGit(repoRoot, ['add', '--', ...validFiles]);
    } else {
      await runGit(repoRoot, ['add', '-A']);
    }
  } else {
    await runGit(repoRoot, ['add', '-A']);
  }

  const st = await runGit(repoRoot, ['status', '--porcelain'], 5000);
  if (!st.stdout.trim()) {
    return { ok: true, skipped: true, reason: 'Sin cambios para hacer commit' };
  }

  await runGit(repoRoot, [
    '-c',
    `user.name=${name}`,
    '-c',
    `user.email=${email}`,
    'commit',
    '-m',
    cleanMsg,
    `--author=${name} <${email}>`,
  ]);

  const hashRes = await runGit(repoRoot, ['rev-parse', '--short', 'HEAD'], 5000);
  return { ok: true, hash: hashRes.stdout.trim(), author: `${name} <${email}>` };
}

export async function gitPull({ dirPath }) {
  const repoRoot = await resolveGitRepoRoot(dirPath);
  if (!repoRoot) throw new Error('La carpeta seleccionada no es un repositorio Git.');
  const { stdout, stderr } = await runGit(repoRoot, ['pull', '--no-rebase'], 30000);
  return { ok: true, output: (stdout || stderr || 'Actualizado').trim() };
}

export async function gitPush({ dirPath }) {
  const repoRoot = await resolveGitRepoRoot(dirPath);
  if (!repoRoot) throw new Error('La carpeta seleccionada no es un repositorio Git.');
  const bRes = await runGit(repoRoot, ['rev-parse', '--abbrev-ref', 'HEAD'], 5000);
  const branch = bRes.stdout.trim() || 'main';
  const { stdout, stderr } = await runGit(repoRoot, ['push', '-u', 'origin', branch], 30000);
  return { ok: true, branch, output: (stdout || stderr || `Push a origin/${branch} completado`).trim() };
}

export async function gitSwitchOrCreateBranch({ dirPath, branchName, create = false }) {
  const repoRoot = await resolveGitRepoRoot(dirPath);
  if (!repoRoot) throw new Error('La carpeta seleccionada no es un repositorio Git.');
  const cleanBranch = String(branchName || '')
    .trim()
    .replace(/[^a-zA-Z0-9._/-]+/g, '-');
  if (!cleanBranch) throw new Error('Nombre de rama inválido.');
  if (create) {
    try {
      await runGit(repoRoot, ['checkout', '-b', cleanBranch], 10000);
    } catch {
      await runGit(repoRoot, ['checkout', cleanBranch], 10000);
    }
  } else {
    await runGit(repoRoot, ['checkout', cleanBranch], 10000);
  }
  return { ok: true, branch: cleanBranch };
}
