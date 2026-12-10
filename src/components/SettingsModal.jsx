import { useEffect, useState } from 'react';
import { CheckCircle2, FolderCog, Loader2, Palette, Plus, Save, Server, Terminal, Trash2, X } from 'lucide-react';
import { SKIN_THEMES } from '../themeSkins.js';

export default function SettingsModal({ open, onClose, onSaved }) {
  const [tab, setTab] = useState('sources');
  const [profiles, setProfiles] = useState([]);
  const [form, setForm] = useState(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState(null);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    setNotice('');
    setTestResult(null);
    fetch('/api/profiles')
      .then((r) => r.json())
      .then((d) => {
        setProfiles(d.profiles || []);
        setForm(d.activeProfile || (d.profiles && d.profiles[0]) || {});
      })
      .catch(() => setNotice('No se pudo cargar la configuración de perfiles.'))
      .finally(() => setLoading(false));
  }, [open]);

  if (!open) return null;

  const updateField = (key, value) => {
    setForm((prev) => ({ ...(prev || {}), [key]: value }));
  };

  const handleSelectProfile = (id) => {
    const found = profiles.find((p) => p.id === id);
    if (found) {
      setForm({ ...found });
      setTestResult(null);
      setNotice('');
    }
  };

  const handleNewProfile = () => {
    const base = form || {};
    setForm({
      ...base,
      id: `perfil-${Date.now()}`,
      name: 'Nuevo Perfil',
      themeColor: 'violet',
      sourceMode: 'ssh',
      publishMode: 'ssh',
    });
    setTestResult(null);
    setNotice('Editando nuevo perfil. Dale Guardar para registrarlo.');
  };

  const handleDeleteProfile = async () => {
    if (!form?.id || profiles.length <= 1) return;
    try {
      const res = await fetch(`/api/profiles/${encodeURIComponent(form.id)}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'No se pudo eliminar');
      setProfiles(data.profiles || []);
      setForm(data.activeProfile || data.profiles?.[0]);
      setNotice('Perfil eliminado.');
      if (onSaved) onSaved(data);
    } catch (err) {
      setNotice(`Error: ${err.message}`);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form || saving) return;
    setSaving(true);
    setNotice('');
    try {
      const res = await fetch('/api/profiles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profile: form, activate: true }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error guardando perfil');
      setProfiles(data.profiles || []);
      setForm(data.activeProfile || form);
      setNotice(`Perfil "${form.name}" guardado y activado.`);
      if (onSaved) onSaved(data);
    } catch (err) {
      setNotice(`Error: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    if (!form || testing) return;
    setTesting(true);
    setTestResult(null);
    try {
      const res = await fetch('/api/settings/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ settings: form }),
      });
      const data = await res.json();
      setTestResult(data.checks || null);
    } catch (err) {
      setNotice(`Error al probar: ${err.message}`);
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-3xl rounded-2xl border border-slate-800 bg-slate-900 text-slate-100 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <FolderCog className="w-5 h-5 text-sky-400" />
            <div>
              <h2 className="text-sm font-bold">Perfiles, Rutas SSH y Skin del Estudio</h2>
              <p className="text-[11px] text-slate-400">
                Guarda múltiples perfiles (Local, Ubuntu Cloud, Staging) con su color identificador
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg border border-slate-700 bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-2.5 border-b border-slate-800 bg-slate-950/50 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <span className="text-slate-400">Perfil:</span>
            <select
              value={form?.id || ''}
              onChange={(e) => handleSelectProfile(e.target.value)}
              className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 font-medium text-sky-300"
            >
              {!profiles.some((p) => p.id === form?.id) && form?.id && (
                <option value={form.id}>{form.name} (nuevo)</option>
              )}
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} [{p.sourceMode === 'ssh' ? 'SSH' : 'Local'}]
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleNewProfile}
              className="px-2.5 py-1.5 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 text-xs inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Nuevo Perfil
            </button>
          </div>
          {profiles.length > 1 && (
            <button
              type="button"
              onClick={handleDeleteProfile}
              title="Eliminar perfil seleccionado"
              className="p-1.5 rounded-lg border border-slate-700 bg-slate-800 text-slate-400 hover:text-rose-400 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="px-5 pt-2.5 border-b border-slate-800 flex gap-2 text-xs">
          {[
            { id: 'sources', label: 'Fuentes a Editar', icon: FolderCog },
            { id: 'publish', label: 'Publicación Atlas', icon: Server },
            { id: 'ssh', label: 'Conexión SSH', icon: Terminal },
            { id: 'skin', label: 'Skin / Color', icon: Palette },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`px-3 py-2 border-b-2 inline-flex items-center gap-1.5 cursor-pointer font-medium ${
                  tab === t.id
                    ? 'border-sky-400 text-sky-300'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
          {loading || !form ? (
            <div className="py-10 flex items-center justify-center gap-2 text-slate-400">
              <Loader2 className="w-4 h-4 animate-spin text-sky-400" />
              <span>Cargando perfiles...</span>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">Nombre del Perfil</label>
                  <input
                    value={form.name || ''}
                    onChange={(e) => updateField('name', e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-medium"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">ID del Perfil</label>
                  <input
                    value={form.id || ''}
                    onChange={(e) => updateField('id', e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-slate-400"
                  />
                </div>
              </div>

              {tab === 'sources' && (
                <div className="space-y-3">
                  <div>
                    <label className="text-[11px] text-slate-400 block mb-1">Modo de acceso a fuentes</label>
                    <select
                      value={form.sourceMode || 'local'}
                      onChange={(e) => updateField('sourceMode', e.target.value)}
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-sky-300"
                    >
                      <option value="local">Local (sistema de archivos)</option>
                      <option value="ssh">Remoto vía SSH</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-400 block mb-1">
                      Path local de fuentes legibles de Forms (FMB_SRC_FORMS_DIR)
                    </label>
                    <input
                      value={form.srcFormsDir || ''}
                      onChange={(e) => updateField('srcFormsDir', e.target.value)}
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-400 block mb-1">Path Backend Node.js</label>
                    <input
                      value={form.nodeBackendDir || ''}
                      onChange={(e) => updateField('nodeBackendDir', e.target.value)}
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-400 block mb-1">Path Backend .NET</label>
                    <input
                      value={form.dotnetBackendDir || ''}
                      onChange={(e) => updateField('dotnetBackendDir', e.target.value)}
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono"
                    />
                  </div>
                </div>
              )}

              {tab === 'publish' && (
                <div className="space-y-3">
                  <div>
                    <label className="text-[11px] text-slate-400 block mb-1">Modo de publicación</label>
                    <select
                      value={form.publishMode || 'local'}
                      onChange={(e) => updateField('publishMode', e.target.value)}
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-sky-300"
                    >
                      <option value="local">Local (FMB_FORMS_DIR)</option>
                      <option value="ssh">Remoto vía SSH / SCP</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-400 block mb-1">
                      Path local de publicación Atlas Runtime (FMB_FORMS_DIR)
                    </label>
                    <input
                      value={form.formsDir || ''}
                      onChange={(e) => updateField('formsDir', e.target.value)}
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-400 block mb-1">Script precompilador JSX</label>
                    <input
                      value={form.precompileScript || ''}
                      onChange={(e) => updateField('precompileScript', e.target.value)}
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono"
                    />
                  </div>
                </div>
              )}

              {tab === 'ssh' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div className="md:col-span-2">
                      <label className="text-[11px] text-slate-400 block mb-1">Host SSH (usuario@servidor)</label>
                      <input
                        value={form.sshHost || ''}
                        onChange={(e) => updateField('sshHost', e.target.value)}
                        placeholder="ubuntu@72.60.126.71"
                        className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-slate-400 block mb-1">Puerto SSH</label>
                      <input
                        type="number"
                        value={form.sshPort || 22}
                        onChange={(e) => updateField('sshPort', e.target.value)}
                        className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-400 block mb-1">Ruta llave privada SSH (.pem / id_ed25519)</label>
                    <input
                      value={form.sshKeyPath || ''}
                      onChange={(e) => updateField('sshKeyPath', e.target.value)}
                      placeholder="/Users/macbookpro/hostinger.pem"
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-400 block mb-1">Path remoto SSH de fuentes a editar</label>
                    <input
                      value={form.sshRemoteSrcDir || ''}
                      onChange={(e) => updateField('sshRemoteSrcDir', e.target.value)}
                      placeholder="/var/www/fmbconverter/frontend/src/forms"
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-400 block mb-1">Path remoto SSH para publicar</label>
                    <input
                      value={form.sshRemotePublishDir || ''}
                      onChange={(e) => updateField('sshRemotePublishDir', e.target.value)}
                      placeholder="/var/www/fmbconverter/frontend/public/forms"
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono"
                    />
                  </div>
                </div>
              )}

              {tab === 'skin' && (
                <div className="space-y-3">
                  <label className="text-[11px] text-slate-400 block">
                    Color / Skin visual del estudio para este perfil
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {Object.values(SKIN_THEMES).map((s) => {
                      const active = (form.themeColor || 'sky') === s.id;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => updateField('themeColor', s.id)}
                          className={`p-3 rounded-xl border text-left flex items-center gap-2.5 cursor-pointer transition-colors ${
                            active
                              ? 'border-white/50 bg-slate-800 text-white'
                              : 'border-slate-800 bg-slate-950 text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          <span className={`w-3.5 h-3.5 rounded-full shrink-0 ${s.dot}`} />
                          <span className="font-medium text-xs">{s.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {notice && (
                <div className="px-3 py-2 rounded-xl border border-sky-500/30 bg-sky-500/10 text-sky-200">
                  {notice}
                </div>
              )}

              {testResult && (
                <div className="p-3 rounded-xl border border-slate-800 bg-slate-950 space-y-1.5 font-mono text-[11px]">
                  <div className="font-semibold text-slate-300">Resultado de verificación:</div>
                  {Object.entries(testResult.local || {}).map(([k, ok]) => (
                    <div key={k} className={ok ? 'text-emerald-400' : 'text-amber-400'}>
                      • {k}: {ok ? 'OK' : 'No encontrado'}
                    </div>
                  ))}
                  {testResult.ssh && (
                    <div className={testResult.ssh.ok ? 'text-emerald-400' : 'text-rose-400'}>
                      • SSH: {testResult.ssh.ok ? testResult.ssh.output : testResult.ssh.error}
                    </div>
                  )}
                </div>
              )}
            </>
          )}

          <div className="pt-2 border-t border-slate-800 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleTest}
              disabled={testing || loading}
              className="px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              {testing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
              Probar Rutas / SSH
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-2 rounded-xl border border-slate-700 text-slate-300 hover:text-white cursor-pointer"
              >
                Cerrar
              </button>
              <button
                type="submit"
                disabled={saving || loading}
                className="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                {saving ? 'Guardando...' : 'Guardar y Activar Perfil'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
