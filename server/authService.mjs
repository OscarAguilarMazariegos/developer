import crypto from 'node:crypto';
import fsSync from 'node:fs';
import path from 'node:path';

const SESSION_SECRET = process.env.ATLAS_JWT_SECRET || 'omnia-developer-studio-secret-2026';

export function verifyPassword(plainPassword, storedHash) {
  if (!plainPassword || !storedHash) return false;
  const raw = String(storedHash);

  // Formato atlas_governance.atlas_users: scrypt$<salt>$<hex64>
  if (raw.startsWith('scrypt$')) {
    const parts = raw.split('$');
    if (parts.length !== 3) return false;
    const [, salt, originalHex] = parts;
    const derived = crypto.scryptSync(String(plainPassword), salt, 64);
    const expected = Buffer.from(originalHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  }

  // Formato fmbconverter users.json: <salt>:<hex64>
  if (raw.includes(':')) {
    const [salt, originalHex] = raw.split(':');
    const derived = crypto.pbkdf2Sync(String(plainPassword), salt, 100000, 64, 'sha512');
    const expected = Buffer.from(originalHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  }

  return false;
}

export function signSessionToken(user) {
  const payload = {
    username: user.username,
    email: user.email,
    fullName: user.fullName || user.username,
    roles: user.roles || ['desarrollador'],
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token) {
  if (!token || !token.includes('.')) return null;
  const [encoded, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!payload.exp || Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

export async function authenticateUser({ identifier, password, getGovernanceDb, nodeBackendDir }) {
  const idClean = String(identifier || '').trim().toLowerCase();
  if (!idClean || !password) {
    throw new Error('Ingresa tu usuario o correo y tu contraseña.');
  }

  // 1) Buscar en atlas_governance.atlas_users (username o email)
  let userRecord = null;
  try {
    const govDb = await getGovernanceDb();
    userRecord = await govDb.collection('atlas_users').findOne({
      $or: [{ username: idClean }, { email: idClean }],
    });
  } catch {
    // non-fatal
  }

  // 2) Fallback: buscar en fmbconverter/backend/db/users.json
  if (!userRecord && nodeBackendDir) {
    const usersJsonPath = path.resolve(nodeBackendDir, '..', 'db', 'users.json');
    if (fsSync.existsSync(usersJsonPath)) {
      try {
        const list = JSON.parse(fsSync.readFileSync(usersJsonPath, 'utf8'));
        if (Array.isArray(list)) {
          userRecord =
            list.find(
              (u) =>
                (u.email && u.email.toLowerCase() === idClean) ||
                (u.username && u.username.toLowerCase() === idClean)
            ) || null;
        }
      } catch {
        // ignore
      }
    }
  }

  if (!userRecord || userRecord.activo === false || userRecord.estado === false) {
    throw new Error('Usuario o contraseña inválidos.');
  }

  if (!verifyPassword(password, userRecord.passwordHash)) {
    throw new Error('Usuario o contraseña inválidos.');
  }

  const user = {
    username: userRecord.username || userRecord.email,
    email: userRecord.email || '',
    fullName: userRecord.fullName || userRecord.nombre || userRecord.username || userRecord.email,
    roles: userRecord.roles || ['desarrollador'],
  };
  const token = signSessionToken(user);
  return { user, token };
}
