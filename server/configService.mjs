import fsSync from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export function buildDefaultProfiles(envDefaults = {}) {
  return [
    {
      id: 'local',
      name: 'Local (MacBook)',
      themeColor: 'sky',
      sourceMode: 'local',
      publishMode: 'local',
      srcFormsDir: envDefaults.srcFormsDir || '',
      formsDir: envDefaults.formsDir || '',
      nodeBackendDir: envDefaults.nodeBackendDir || '',
      dotnetBackendDir: envDefaults.dotnetBackendDir || '',
      precompileScript: envDefaults.precompileScript || '',
      sshHost: '',
      sshPort: 22,
      sshKeyPath: '',
      sshRemoteSrcDir: '',
      sshRemotePublishDir: '',
      defaultGeminiModel: envDefaults.defaultGeminiModel || 'gemini-2.5-flash',
    },
    {
      id: 'ubuntu-hostinger',
      name: 'Ubuntu Hostinger (72.60.126.71)',
      themeColor: 'amber',
      sourceMode: 'ssh',
      publishMode: 'ssh',
      srcFormsDir: envDefaults.srcFormsDir || '',
      formsDir: envDefaults.formsDir || '',
      nodeBackendDir: envDefaults.nodeBackendDir || '',
      dotnetBackendDir: envDefaults.dotnetBackendDir || '',
      precompileScript: envDefaults.precompileScript || '',
      sshHost: 'ubuntu@72.60.126.71',
      sshPort: 22,
      sshKeyPath: '/Users/macbookpro/hostinger.pem',
      sshRemoteSrcDir: '/var/www/fmbconverter/frontend/src/forms',
      sshRemotePublishDir: '/var/www/fmbconverter/frontend/public/forms',
      defaultGeminiModel: envDefaults.defaultGeminiModel || 'gemini-2.5-flash',
    },
    {
      id: 'ubuntu-nube',
      name: 'Ubuntu Nube (54.204.178.245)',
      themeColor: 'emerald',
      sourceMode: 'ssh',
      publishMode: 'ssh',
      srcFormsDir: envDefaults.srcFormsDir || '',
      formsDir: envDefaults.formsDir || '',
      nodeBackendDir: envDefaults.nodeBackendDir || '',
      dotnetBackendDir: envDefaults.dotnetBackendDir || '',
      precompileScript: envDefaults.precompileScript || '',
      sshHost: 'ubuntu@54.204.178.245',
      sshPort: 22,
      sshKeyPath: '/Users/macbookpro/serverenlanube.pem',
      sshRemoteSrcDir: '/var/www/fmbconverter/frontend/src/forms',
      sshRemotePublishDir: '/var/www/fmbconverter/frontend/public/forms',
      defaultGeminiModel: envDefaults.defaultGeminiModel || 'gemini-2.5-flash',
    },
  ];
}

export function getDefaultSettings(envDefaults = {}) {
  return buildDefaultProfiles(envDefaults)[0];
}

async function ensureSeededProfiles(db, envDefaults) {
  const col = db.collection('studio_profiles');
  const existing = await col.find({}).toArray();
  if (existing.length === 0) {
    const seeds = buildDefaultProfiles(envDefaults);
    await col.insertMany(seeds.map((p) => ({ ...p, _id: p.id, createdAt: new Date().toISOString() })));
    return seeds;
  }
  return existing.map(({ _id, ...rest }) => rest);
}

export async function listProfilesState(getDeveloperDb, envDefaults) {
  const defaults = buildDefaultProfiles(envDefaults);
  try {
    const db = await getDeveloperDb();
    const profiles = await ensureSeededProfiles(db, envDefaults);
    const meta = await db.collection('studio_settings').findOne({ _id: 'active_profile' });
    const activeProfileId =
      meta?.profileId && profiles.some((p) => p.id === meta.profileId)
        ? meta.profileId
        : profiles[0].id;
    const activeProfile = profiles.find((p) => p.id === activeProfileId) || profiles[0];
    return { activeProfileId, profiles, activeProfile };
  } catch {
    return { activeProfileId: defaults[0].id, profiles: defaults, activeProfile: defaults[0] };
  }
}

export async function saveProfile(getDeveloperDb, envDefaults, profileInput = {}, activate = true) {
  const db = await getDeveloperDb();
  await ensureSeededProfiles(db, envDefaults);
  const id = String(profileInput.id || profileInput.name || `perfil-${Date.now()}`)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-');

  const base = getDefaultSettings(envDefaults);
  const clean = {
    ...base,
    ...profileInput,
    id,
    sshPort: Number(profileInput.sshPort || 22),
    updatedAt: new Date().toISOString(),
  };
  await db.collection('studio_profiles').updateOne(
    { _id: id },
    { $set: clean },
    { upsert: true }
  );
  if (activate) {
    await db.collection('studio_settings').updateOne(
      { _id: 'active_profile' },
      { $set: { profileId: id, updatedAt: new Date().toISOString() } },
      { upsert: true }
    );
  }
  return listProfilesState(getDeveloperDb, envDefaults);
}

export async function activateProfile(getDeveloperDb, envDefaults, profileId) {
  const db = await getDeveloperDb();
  await ensureSeededProfiles(db, envDefaults);
  await db.collection('studio_settings').updateOne(
    { _id: 'active_profile' },
    { $set: { profileId, updatedAt: new Date().toISOString() } },
    { upsert: true }
  );
  return listProfilesState(getDeveloperDb, envDefaults);
}

export async function deleteProfile(getDeveloperDb, envDefaults, profileId) {
  const db = await getDeveloperDb();
  const count = await db.collection('studio_profiles').countDocuments();
  if (count <= 1) {
    throw new Error('Debe existir al menos un perfil configurado.');
  }
  await db.collection('studio_profiles').deleteOne({ _id: profileId });
  return listProfilesState(getDeveloperDb, envDefaults);
}

export async function loadSettings(getDeveloperDb, envDefaults) {
  const state = await listProfilesState(getDeveloperDb, envDefaults);
  return state.activeProfile;
}

export async function saveSettings(getDeveloperDb, envDefaults, incoming = {}) {
  const state = await saveProfile(getDeveloperDb, envDefaults, incoming, true);
  return state.activeProfile;
}

export async function testSettingsPaths(settings) {
  const checks = {
    local: {
      srcFormsDir: Boolean(settings.srcFormsDir && fsSync.existsSync(settings.srcFormsDir)),
      formsDir: Boolean(settings.formsDir && fsSync.existsSync(settings.formsDir)),
      nodeBackendDir: Boolean(settings.nodeBackendDir && fsSync.existsSync(settings.nodeBackendDir)),
      dotnetBackendDir: Boolean(settings.dotnetBackendDir && fsSync.existsSync(settings.dotnetBackendDir)),
      precompileScript: Boolean(settings.precompileScript && fsSync.existsSync(settings.precompileScript)),
    },
    ssh: null,
  };

  if ((settings.sourceMode === 'ssh' || settings.publishMode === 'ssh') && settings.sshHost) {
    const args = [
      '-o', 'BatchMode=yes',
      '-o', 'StrictHostKeyChecking=accept-new',
      '-o', 'ConnectTimeout=5',
      '-p', String(settings.sshPort || 22),
    ];
    if (settings.sshKeyPath) {
      args.push('-i', path.resolve(settings.sshKeyPath.replace(/^~/, process.env.HOME || '')));
    }
    const remoteCmd = [
      settings.sshRemoteSrcDir ? `test -d "${settings.sshRemoteSrcDir}" && echo SRC_OK || echo SRC_MISSING` : 'echo SRC_SKIP',
      settings.sshRemotePublishDir ? `test -d "${settings.sshRemotePublishDir}" && echo PUB_OK || echo PUB_MISSING` : 'echo PUB_SKIP',
    ].join('; ');
    args.push(settings.sshHost, remoteCmd);

    try {
      const { stdout } = await execFileAsync('ssh', args, { timeout: 8000 });
      checks.ssh = { ok: true, output: stdout.trim() };
    } catch (err) {
      checks.ssh = { ok: false, error: err.message };
    }
  }

  return checks;
}
