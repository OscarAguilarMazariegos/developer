import { useState, useEffect } from 'react';
import { GitBranch, GitCommit, ArrowDown, ArrowUp, RefreshCw, Loader2, CheckCircle2, AlertTriangle } from 'lucide-react';

export default function GitPanelModal({ open, onClose, authUser, onGitUpdated }) {
  const [target, setTarget] = useState('forms_src');
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [commitMsg, setCommitMsg] = useState('');
  const [branchInput, setBranchInput] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const authHeaders = () => {
    const token = localStorage.getItem('omnia_dev_token') || '';
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  };

  const loadStatus = async (t = target, forceFetch = true) => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/git/status?target=${encodeURIComponent(t)}${forceFetch ? '&fetch=1' : ''}`);
      const data = await res.json();
      setStatus(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) {
      setNotice('');
      setError('');
      loadStatus(target);
    }
  }, [open, target]);

  if (!open) return null;

  const userBranch = `studio/${String(authUser?.username || 'dev').replace(/[^a-zA-Z0-9._-]+/g, '-')}`;

  const runAction = async (url, body = {}, successFallback = 'Listo') => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ target, ...body }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error ejecutando operación Git');
      setNotice(data.output || data.reason || (data.hash ? `Commit ${data.hash} creado (${data.author})` : successFallback));
      await loadStatus(target);
      onGitUpdated?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-3xl max-h-[88vh] rounded-2xl border border-slate-700 bg-slate-900 p-5 flex flex-col gap-4 text-xs shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <GitBranch className="w-4 h-4 text-sky-400" />
            <div>
              <h3 className="text-sm font-semibold text-slate-100">Control Git & Workspace del Programador</h3>
              <p className="text-[11px] text-slate-400">
                Autor conectado:{' '}
                <span className="text-emerald-300 font-semibold">
                  {authUser?.fullName || authUser?.username} ({authUser?.email || `${authUser?.username}@omniagt.com`})
                </span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-200 cursor-pointer"
          >
            ✕
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-1.5">
            {[
              { id: 'forms_src', label: 'Forms + Node (fmbconverter)' },
              { id: 'dotnet', label: 'Backend .NET' },
            ].map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setTarget(r.id)}
                className={`px-3 py-1.5 rounded-xl border font-medium cursor-pointer ${
                  target === r.id
                    ? 'border-sky-400 bg-sky-500/15 text-sky-300'
                    : 'border-slate-700 bg-slate-950 text-slate-400 hover:text-slate-200'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => loadStatus(target)}
            disabled={loading}
            className="px-2.5 py-1.5 rounded-xl border border-slate-700 bg-slate-950 text-slate-300 hover:border-sky-500/40 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Actualizar
          </button>
        </div>

        {notice && (
          <div className="px-3 py-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-300">
            {notice}
          </div>
        )}
        {error && (
          <div className="px-3 py-2 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-300">
            {error}
          </div>
        )}

        <div className="flex-1 overflow-y-auto space-y-4 pr-1">
          {!status?.isGitRepo ? (
            <div className="p-6 rounded-xl border border-dashed border-slate-700 text-center text-slate-400 space-y-1">
              <AlertTriangle className="w-5 h-5 text-amber-400 mx-auto" />
              <p className="font-semibold text-slate-200">Esta carpeta aún no tiene un repositorio Git inicializado.</p>
              <p className="text-[11px]">
                Cuando la carpeta tenga `.git` conectado al remoto, aquí verás tu rama, archivos modificados y botones Pull/Commit/Push.
              </p>
            </div>
          ) : (
            <>
              <div className="p-3.5 rounded-xl border border-slate-800 bg-slate-950/70 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-1 rounded-lg border border-sky-500/40 bg-sky-500/15 text-sky-300 font-mono font-semibold">
                    rama: {status.branch}
                  </span>
                  {status.conflictsCount > 0 ? (
                    <span className="px-2 py-1 rounded-lg bg-rose-500/20 text-rose-300 font-semibold">
                      ⚠ {status.conflictsCount} conflictos
                    </span>
                  ) : status.dirtyCount > 0 ? (
                    <span className="px-2 py-1 rounded-lg bg-amber-500/20 text-amber-300 font-semibold">
                      ● {status.dirtyCount} cambios sin commit
                    </span>
                  ) : (
                    <span className="px-2 py-1 rounded-lg bg-emerald-500/15 text-emerald-300 font-semibold inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Limpio
                    </span>
                  )}
                  <span className="px-2 py-1 rounded-lg border border-slate-800 bg-slate-900 text-slate-300 font-mono">
                    ↑{status.ahead} · ↓{status.behind}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => runAction('/api/git/pull', {}, 'Pull completado')}
                    className="px-3 py-1.5 rounded-xl border border-slate-700 bg-slate-900 hover:border-sky-500/40 text-slate-200 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <ArrowDown className="w-3.5 h-3.5 text-sky-300" />
                    Pull
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => runAction('/api/git/push', {}, 'Push completado')}
                    className="px-3 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                    Push
                  </button>
                </div>
              </div>

              {status.behind > 0 && (
                <div className="p-3.5 rounded-xl border border-amber-500/40 bg-amber-500/10 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="font-semibold text-amber-300">
                      Pendiente por bajar de GitHub (↓{status.behind} {status.behind === 1 ? 'commit' : 'commits'})
                    </span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => runAction('/api/git/pull', {}, 'Pull completado')}
                      className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-[11px] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <ArrowDown className="w-3 h-3" />
                      Hacer Pull ahora
                    </button>
                  </div>
                  {status.pendingRemoteCommits?.length > 0 && (
                    <div className="space-y-1 text-[11px]">
                      {status.pendingRemoteCommits.map((c) => (
                        <div key={c.hash} className="flex items-start justify-between gap-2 border-b border-amber-500/20 pb-1">
                          <div className="min-w-0">
                            <span className="font-mono text-amber-300 mr-2">{c.hash}</span>
                            <span className="text-slate-100">{c.message}</span>
                          </div>
                          <span className="text-amber-200/80 shrink-0 font-mono text-[10px]">
                            {c.author} · {c.date}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                  {status.pendingRemoteFiles?.length > 0 && (
                    <div className="space-y-1 pt-1">
                      <div className="text-[10px] font-semibold text-amber-200">
                        Archivos modificados en remoto ({status.pendingRemoteFiles.length}):
                      </div>
                      <div className="max-h-28 overflow-y-auto space-y-0.5 font-mono text-[11px]">
                        {status.pendingRemoteFiles.map((f, idx) => (
                          <div key={idx} className="flex items-center gap-2 text-slate-200">
                            <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px]">{f.status}</span>
                            <span className="truncate">{f.file}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="p-3.5 rounded-xl border border-slate-800 bg-slate-950/60 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-slate-300">Rama de trabajo del programador</span>
                  {status.branch !== userBranch && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => runAction('/api/git/branch', { branchName: userBranch, create: true }, `Cambiado a ${userBranch}`)}
                      className="px-2.5 py-1 rounded-lg border border-emerald-500/40 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 text-[11px] font-semibold cursor-pointer"
                    >
                      Usar mi rama ({userBranch})
                    </button>
                  )}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={branchInput}
                    onChange={(e) => setBranchInput(e.target.value)}
                    placeholder={`Ej: feat/ticket-123-${authUser?.username || 'dev'}`}
                    className="flex-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-slate-100 font-mono"
                  />
                  <button
                    type="button"
                    disabled={busy || !branchInput.trim()}
                    onClick={() => runAction('/api/git/branch', { branchName: branchInput, create: true })}
                    className="px-3 py-1.5 rounded-xl border border-slate-700 bg-slate-800 hover:border-sky-500/40 text-slate-200 cursor-pointer disabled:opacity-50"
                  >
                    Cambiar / Crear rama
                  </button>
                </div>
              </div>

              {status.dirtyCount > 0 && (
                <div className="p-3.5 rounded-xl border border-slate-800 bg-slate-950/60 space-y-2.5">
                  <div className="font-semibold text-amber-300">Archivos con cambios locales ({status.dirtyCount})</div>
                  <div className="max-h-32 overflow-y-auto space-y-1 font-mono text-[11px]">
                    {status.changedFiles.map((c, idx) => (
                      <div key={idx} className="flex items-center gap-2 text-slate-300">
                        <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 text-[10px]">{c.status}</span>
                        <span className="truncate">{c.file}</span>
                      </div>
                    ))}
                  </div>
                  <div className="flex gap-2 pt-1">
                    <input
                      type="text"
                      value={commitMsg}
                      onChange={(e) => setCommitMsg(e.target.value)}
                      placeholder={`Mensaje de commit (ej: Ajuste en consorci por ${authUser?.username})`}
                      className="flex-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-slate-100"
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        runAction('/api/git/commit', {
                          message: commitMsg.trim() || `[Studio · ${authUser?.username || 'dev'}] Actualización`,
                        }).then(() => setCommitMsg(''))
                      }
                      className="px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <GitCommit className="w-3.5 h-3.5" />}
                      Commit
                    </button>
                  </div>
                </div>
              )}

              {status.recentCommits?.length > 0 && (
                <div className="p-3.5 rounded-xl border border-slate-800 bg-slate-950/60 space-y-2">
                  <div className="font-semibold text-slate-300">Últimos commits en {status.branch}</div>
                  <div className="space-y-1.5 text-[11px]">
                    {status.recentCommits.map((c) => (
                      <div key={c.hash} className="flex items-start justify-between gap-2 border-b border-slate-800/60 pb-1">
                        <div className="min-w-0">
                          <span className="font-mono text-sky-300 mr-2">{c.hash}</span>
                          <span className="text-slate-200">{c.message}</span>
                        </div>
                        <span className="text-slate-400 shrink-0 font-mono text-[10px]">
                          {c.author} · {c.date}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
