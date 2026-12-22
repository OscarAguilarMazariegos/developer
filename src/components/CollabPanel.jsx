import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Bell,
  Check,
  CheckSquare,
  CircleDot,
  Plus,
  Send,
  X,
} from 'lucide-react';

export default function CollabPanel({ currentUsername = '', onOpenTicketsTab = null }) {
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [messagesList, setMessagesList] = useState([]);
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [allUsers, setAllUsers] = useState([]);
  const [notifOpen, setNotifOpen] = useState(false);
  const [tasksOpen, setTasksOpen] = useState(false);
  const [toasts, setToasts] = useState([]);

  const [showNewTask, setShowNewTask] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [msgFilter, setMsgFilter] = useState('UNREAD');
  const [composeKind, setComposeKind] = useState('TASK');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [assignedToUsername, setAssignedToUsername] = useState('');
  const [priority, setPriority] = useState('MEDIA');
  const [dueDate, setDueDate] = useState('');
  const [creating, setCreating] = useState(false);
  const [taskError, setTaskError] = useState('');

  const seenIdsRef = useRef(new Set());
  const firstLoadRef = useRef(true);

  const authHeaders = () => {
    const tok = localStorage.getItem('omnia_dev_token') || '';
    return {
      'Content-Type': 'application/json',
      ...(tok ? { Authorization: `Bearer ${tok}` } : {}),
    };
  };

  const fetchFeed = useCallback(async () => {
    const tok = localStorage.getItem('omnia_dev_token') || '';
    if (!tok) return;
    try {
      const res = await fetch('/api/collab/feed?app=developer', {
        headers: { Authorization: `Bearer ${tok}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      const list = data.notifications || [];
      setUnreadCount(Number(data.unreadCount || 0));
      setNotifications(list);
      setTasks(data.tasks || []);
      setMessagesList(data.messages || []);
      setOnlineUsers(data.onlineUsers || []);
      setAllUsers(data.allUsers || []);

      if (firstLoadRef.current) {
        firstLoadRef.current = false;
        for (const n of list) seenIdsRef.current.add(n.id);
      } else {
        const fresh = list.filter((n) => !n.read && !seenIdsRef.current.has(n.id));
        for (const n of list) seenIdsRef.current.add(n.id);
        if (fresh.length > 0) {
          setToasts((prev) => [...fresh.slice(0, 3), ...prev].slice(0, 4));
          if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
            for (const n of fresh.slice(0, 2)) {
              try {
                new Notification(n.title, { body: n.message });
              } catch {
                // ignore
              }
            }
          }
        }
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    fetchFeed();
    const timer = setInterval(fetchFeed, 8000);
    return () => clearInterval(timer);
  }, [fetchFeed]);

  useEffect(() => {
    if (toasts.length === 0) return;
    const t = setTimeout(() => setToasts((prev) => prev.slice(0, -1)), 6500);
    return () => clearTimeout(t);
  }, [toasts]);

  const markRead = async (id = null, all = false) => {
    try {
      const res = await fetch('/api/collab/notifications/read', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify(all ? { all: true } : { id }),
      });
      const data = await res.json();
      if (res.ok) {
        setUnreadCount(Number(data.unreadCount || 0));
        setNotifications((prev) =>
          prev.map((n) => (all || n.id === id ? { ...n, read: true } : n))
        );
      }
    } catch {
      // ignore
    }
  };

  const handleCreateTask = async (e) => {
    e.preventDefault();
    if (!title.trim() || !assignedToUsername) return;
    if (!assignedToUsername) return;
    if (composeKind === 'TASK' && !title.trim()) return;
    if (composeKind === 'MESSAGE' && !description.trim()) return;
    setCreating(true);
    setTaskError('');
    try {
      const endpoint = composeKind === 'MESSAGE' ? '/api/collab/messages' : '/api/collab/tasks';
      const payload =
        composeKind === 'MESSAGE'
          ? { recipientUsername: assignedToUsername, message: description.trim(), sourceApp: 'developer' }
          : {
              title: title.trim(),
              description: description.trim(),
              assignedToUsername,
              priority,
              dueDate,
              sourceApp: 'developer',
            };
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'No se pudo enviar.');
      setTitle('');
      setDescription('');
      setDueDate('');
      setShowNewTask(false);
      fetchFeed();
    } catch (err) {
      setTaskError(err.message);
    } finally {
      setCreating(false);
    }
  };

  const markMessageRead = async (msgId) => {
    try {
      const res = await fetch('/api/collab/messages/read', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ id: msgId }),
      });
      if (res.ok) {
        setMessagesList((prev) =>
          prev.map((m) => (m.id === msgId ? { ...m, read: true } : m))
        );
      }
    } catch {
      // ignore
    }
  };

  const updateTaskStatus = async (taskId, status) => {
    try {
      const res = await fetch(`/api/collab/tasks/${encodeURIComponent(taskId)}/status`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ status, sourceApp: 'developer' }),
      });
      if (res.ok) fetchFeed();
    } catch {
      // ignore
    }
  };

  const pendingTasksCount = tasks.filter(
    (t) => t.status !== 'COMPLETADA' && t.assignedTo?.username === String(currentUsername || '').toLowerCase()
  ).length;

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setTasksOpen((p) => !p);
          setNotifOpen(false);
        }}
        className="px-2.5 py-1 rounded-full border border-slate-700 bg-slate-800/70 hover:border-sky-500/40 text-slate-200 inline-flex items-center gap-1.5 cursor-pointer text-xs"
        title="Mensajes y Tareas entre usuarios conectados (Developer ↔ Atlas)"
      >
        <CheckSquare className="w-3.5 h-3.5 text-sky-400" />
        <span>Mensajes / Tareas</span>
        {pendingTasksCount > 0 && (
          <span className="px-1.5 rounded-full text-[10px] font-bold bg-sky-500 text-slate-950">
            {pendingTasksCount}
          </span>
        )}
      </button>

      <div className="relative">
        <button
          type="button"
          onClick={() => {
            setNotifOpen((p) => !p);
            setTasksOpen(false);
            if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
              Notification.requestPermission().catch(() => { });
            }
          }}
          className="px-2.5 py-1 rounded-full border border-slate-700 bg-slate-800/70 hover:border-sky-500/40 text-slate-200 inline-flex items-center gap-1 cursor-pointer text-xs"
          title="Notificaciones Push"
        >
          <Bell className={`w-3.5 h-3.5 ${unreadCount > 0 ? 'text-amber-400' : 'text-sky-400'}`} />
          {unreadCount > 0 && (
            <span className="px-1.5 rounded-full text-[10px] font-bold bg-rose-500 text-white">
              {unreadCount}
            </span>
          )}
        </button>

        {notifOpen && createPortal(
          <div className="fixed right-4 top-14 w-[calc(100vw-2rem)] sm:w-80 z-[9999] rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl overflow-hidden">
            <div className="px-3 py-2.5 border-b border-slate-800 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-100">Notificaciones ({unreadCount})</span>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={() => markRead(null, true)}
                  className="text-[11px] text-sky-400 hover:underline cursor-pointer"
                >
                  Marcar leídas
                </button>
              )}
            </div>
            <div className="max-h-80 overflow-y-auto divide-y divide-slate-800">
              {notifications.length === 0 ? (
                <div className="p-5 text-center text-xs text-slate-400">Sin notificaciones aún.</div>
              ) : (
                notifications.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => {
                      markRead(n.id);
                      setNotifOpen(false);
                      if (n.type === 'TASK') setTasksOpen(true);
                      if (n.type === 'TASK' || n.type === 'MESSAGE') setTasksOpen(true);
                      else if (onOpenTicketsTab) onOpenTicketsTab();
                    }}
                    className={`w-full text-left p-3 text-xs space-y-1 cursor-pointer ${n.read ? 'opacity-70 bg-transparent' : 'bg-sky-500/10'
                      }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-100">{n.title}</span>
                      <span className="text-[10px] text-slate-400 uppercase">{n.sourceApp}</span>
                    </div>
                    <div className="text-[11px] text-slate-300">{n.message}</div>
                    <div className="text-[10px] text-slate-500">{new Date(n.createdAt).toLocaleString()}</div>
                  </button>
                ))
              )}
            </div>
          </div>,
          document.body
        )}
      </div>

      {tasksOpen && createPortal(
        <aside className="fixed top-14 right-3 bottom-3 w-[calc(100vw-1.5rem)] sm:w-[440px] z-50 rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl flex flex-col overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
            <div>
              <h3 className="text-xs font-bold text-slate-100">Tareas Colaborativas (Developer ↔ Atlas)</h3>
              <h3 className="text-xs font-bold text-slate-100">Mensajes y Tareas (Developer ↔ Atlas)</h3>
              <p className="text-[11px] text-slate-400">{onlineUsers.length} usuario(s) conectado(s) ahora</p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowNewTask((p) => !p)}
                className="px-2.5 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Nueva</span>
              </button>
              <button
                type="button"
                onClick={() => setTasksOpen(false)}
                className="p-1.5 rounded-lg border border-slate-700 text-slate-300 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-3">
            {onlineUsers.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {onlineUsers.map((u) => (
                  <span
                    key={u.username}
                    className="px-2 py-0.5 rounded-full border border-slate-700 bg-slate-950 text-[10px] text-slate-300 inline-flex items-center gap-1"
                  >
                    <CircleDot className="w-2.5 h-2.5 text-emerald-400" />
                    <span>{u.fullName}</span>
                    <span className="text-slate-500">({u.app})</span>
                  </span>
                ))}
              </div>
            )}

            {taskError && (
              <div className="p-2 rounded border border-rose-500/40 bg-rose-500/10 text-rose-200 text-xs">
                {taskError}
              </div>
            )}

            {showNewTask && (
              <form onSubmit={handleCreateTask} className="p-3 rounded-xl border border-slate-800 bg-slate-950/70 space-y-2.5">
                <div className="flex gap-1.5">
                  {[
                    { id: 'TASK', label: 'Tarea' },
                    { id: 'MESSAGE', label: 'Solo Mensaje' },
                  ].map((k) => (
                    <button
                      key={k.id}
                      type="button"
                      onClick={() => setComposeKind(k.id)}
                      className={`flex-1 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                        composeKind === k.id
                          ? 'border-sky-500/60 bg-sky-500/20 text-sky-200'
                          : 'border-slate-800 text-slate-400'
                      }`}
                    >
                      {k.label}
                    </button>
                  ))}
                </div>
                {composeKind === 'TASK' && (
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Título de la tarea *"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-900 text-xs text-slate-100"
                    required
                  />
                )}
                <div className={composeKind === 'TASK' ? 'grid grid-cols-2 gap-2' : ''}>
                  <select
                    value={assignedToUsername}
                    onChange={(e) => setAssignedToUsername(e.target.value)}
                    className="w-full px-2 py-1.5 rounded-lg border border-slate-700 bg-slate-900 text-xs text-slate-100"
                    required
                  >
                    <option value="">Para usuario...</option>
                    {allUsers.map((u) => (
                      <option key={u.username} value={u.username}>
                        {u.fullName} (@{u.username})
                      </option>
                    ))}
                  </select>
                  {composeKind === 'TASK' && (
                    <select
                      value={priority}
                      onChange={(e) => setPriority(e.target.value)}
                      className="px-2 py-1.5 rounded-lg border border-slate-700 bg-slate-900 text-xs text-slate-100"
                    >
                      <option value="BAJA">Baja</option>
                      <option value="MEDIA">Media</option>
                      <option value="ALTA">Alta</option>
                      <option value="URGENTE">Urgente</option>
                    </select>
                  )}
                </div>
                {composeKind === 'TASK' && (
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-900 text-xs text-slate-100"
                  />
                )}
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={composeKind === 'MESSAGE' ? 'Escribe tu mensaje directo *...' : 'Instrucciones o detalle...'}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-900 text-xs text-slate-100"
                  required={composeKind === 'MESSAGE'}
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowNewTask(false)}
                    className="px-2.5 py-1 text-xs text-slate-400 cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={creating}
                    className="px-3 py-1.5 rounded-lg bg-sky-500 text-slate-950 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Send className="w-3 h-3" />
                    <span>{creating ? 'Enviando...' : composeKind === 'MESSAGE' ? 'Enviar Mensaje' : 'Asignar Tarea'}</span>
                  </button>
                </div>
              </form>
            )}

            {(() => {
              const unreadMsgs = messagesList.filter((m) => !m.read);
              const readMsgs = messagesList.filter((m) => Boolean(m.read));
              const visibleMsgs =
                msgFilter === 'UNREAD'
                  ? unreadMsgs
                  : msgFilter === 'READ'
                  ? readMsgs
                  : messagesList;
              const visibleTasks = showHistory ? tasks : tasks.filter((t) => t.status !== 'COMPLETADA');
              const completedTasksCount = tasks.filter((t) => t.status === 'COMPLETADA').length;
              return (
                <>
                  {messagesList.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                          Mensajes ({visibleMsgs.length})
                        </div>
                        <div className="flex items-center gap-1">
                          {[
                            { id: 'UNREAD', label: `No leídos (${unreadMsgs.length})` },
                            { id: 'READ', label: `Leídos (${readMsgs.length})` },
                            { id: 'ALL', label: `Todos (${messagesList.length})` },
                          ].map((f) => (
                            <button
                              key={f.id}
                              type="button"
                              onClick={() => setMsgFilter(f.id)}
                              className={`px-2 py-0.5 rounded border text-[10px] font-semibold cursor-pointer ${
                                msgFilter === f.id
                                  ? 'border-sky-500/60 bg-sky-500/20 text-sky-200'
                                  : 'border-slate-800 text-slate-400'
                              }`}
                            >
                              {f.label}
                            </button>
                          ))}
                        </div>
                      </div>
                      {visibleMsgs.length === 0 ? (
                        <div className="p-2 text-[11px] text-slate-400 text-center">
                          {msgFilter === 'UNREAD' ? 'Sin mensajes no leídos.' : 'Sin mensajes leídos.'}
                        </div>
                      ) : (
                        visibleMsgs.map((m) => {
                          const canMarkRead =
                            !m.read &&
                            String(m.to?.username || '').toLowerCase() === String(currentUsername || '').toLowerCase();
                          return (
                            <div
                              key={m.id}
                              className={`p-2.5 rounded-xl border text-xs space-y-1 ${
                                m.read
                                  ? 'border-slate-800 bg-slate-950/60'
                                  : 'border-sky-500/50 bg-sky-500/10'
                              }`}
                            >
                              <div className="flex items-center justify-between text-[10px] text-slate-400">
                                <span><strong className="text-slate-200">{m.from?.fullName}</strong> → <strong className="text-slate-200">{m.to?.fullName}</strong></span>
                                <span>{new Date(m.createdAt).toLocaleTimeString()}</span>
                              </div>
                              <div className="text-slate-200">{m.message}</div>
                              {canMarkRead && (
                                <div className="flex justify-end">
                                  <button
                                    type="button"
                                    onClick={() => markMessageRead(m.id)}
                                    className="text-[10px] font-semibold text-sky-400 hover:underline cursor-pointer"
                                  >
                                    Marcar leído
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}

                  {(completedTasksCount > 0 || showHistory) && (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => setShowHistory((p) => !p)}
                        className="text-[11px] text-sky-400 hover:underline cursor-pointer"
                      >
                        {showHistory ? 'Solo tareas pendientes' : `Ver tareas completadas (${completedTasksCount})`}
                      </button>
                    </div>
                  )}

                  <div className="space-y-2">
                    {visibleTasks.length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-400">No tienes tareas pendientes.</div>
                    ) : (
                      visibleTasks.map((t) => (
                        <div key={t.id} className="p-3 rounded-xl border border-slate-800 bg-slate-950/60 space-y-1.5 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[11px] font-bold text-sky-300">
                              {t.taskNumber} · {t.priority}
                            </span>
                            <select
                              value={t.status}
                              onChange={(e) => updateTaskStatus(t.id, e.target.value)}
                              className="px-2 py-0.5 rounded border border-slate-700 bg-slate-900 text-[11px] text-slate-200 cursor-pointer"
                            >
                              <option value="PENDIENTE">Pendiente</option>
                              <option value="EN_PROGRESO">En Progreso</option>
                              <option value="COMPLETADA">Completada</option>
                            </select>
                          </div>
                          <div className="font-semibold text-slate-100">{t.title}</div>
                          {t.description && <div className="text-[11px] text-slate-400">{t.description}</div>}
                          <div className="text-[10px] text-slate-500 flex justify-between">
                            <span>De: {t.createdBy?.fullName} → Para: {t.assignedTo?.fullName}</span>
                            {t.dueDate && <span>Límite: {t.dueDate}</span>}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </>
              );
            })()}
          </div>
        </aside>,
        document.body
      )}

      {toasts.length > 0 && createPortal(
        <div className="fixed bottom-4 right-4 z-50 space-y-2 w-80 max-w-[calc(100vw-2rem)]">
          {toasts.map((t) => (
            <div key={t.id} className="p-3 rounded-xl border border-sky-500/60 bg-slate-900 shadow-2xl text-xs space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-slate-100 flex items-center gap-1.5">
                  <Bell className="w-3.5 h-3.5 text-sky-400" />
                  {t.title}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    markRead(t.id);
                    setToasts((prev) => prev.filter((x) => x.id !== t.id));
                  }}
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="text-[11px] text-slate-300">{t.message}</div>
            </div>
          ))}
        </div>,
        document.body
      )}
    </>
  );
}
