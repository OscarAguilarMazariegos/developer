import { useCallback, useEffect, useState } from 'react';
import {
  Bot,
  CheckCircle2,
  FileText,
  Image as ImageIcon,
  Inbox,
  MessageSquare,
  RefreshCw,
  Send,
  UserCheck,
  X,
} from 'lucide-react';

const STATUS_BADGES = {
  PENDIENTE_COORDINACION: { label: 'Pendiente Coordinación', cls: 'border-amber-500/40 bg-amber-500/15 text-amber-300' },
  ASIGNADO: { label: 'Asignado', cls: 'border-sky-500/40 bg-sky-500/15 text-sky-300' },
  EN_ANALISIS_ORACULO: { label: 'En Análisis Oráculo', cls: 'border-purple-500/40 bg-purple-500/15 text-purple-300' },
  EN_PRUEBAS_QA: { label: 'En Pruebas (QA)', cls: 'border-yellow-500/40 bg-yellow-500/15 text-yellow-300' },
  EN_PROCESO: { label: 'En Proceso', cls: 'border-blue-500/40 bg-blue-500/15 text-blue-300' },
  RESUELTO: { label: 'Resuelto', cls: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300' },
  CERRADO: { label: 'Cerrado', cls: 'border-slate-500/40 bg-slate-500/15 text-slate-300' },
  DECLINADO: { label: 'Declinado / Anulado', cls: 'border-rose-500/40 bg-rose-500/15 text-rose-300' },
};

export default function TicketsBacklogView({ authFetch, onSendTicketToOraculo }) {
  const [scope, setScope] = useState('mine');
  const [tickets, setTickets] = useState([]);
  const [engineers, setEngineers] = useState([]);
  const [isCoordinator, setIsCoordinator] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [selectedId, setSelectedId] = useState(null);
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [statusFilter, setStatusFilter] = useState('PENDIENTES');
  const [previewFile, setPreviewFile] = useState(null);

  // Coordinador assign state
  const [assignUsername, setAssignUsername] = useState('');
  const [assignPriority, setAssignPriority] = useState('MEDIA');
  const [assignComment, setAssignComment] = useState('');
  const [assigning, setAssigning] = useState(false);
  const [declining, setDeclining] = useState(false);

  // Bitácora / estado update
  const [replyMsg, setReplyMsg] = useState('');
  const [nextStatus, setNextStatus] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [sendingToOraculo, setSendingToOraculo] = useState(false);
  const [promotingProd, setPromotingProd] = useState(false);

  const loadTickets = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await authFetch(`/api/tickets?scope=${encodeURIComponent(scope)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'No se pudieron cargar los tickets.');
      setTickets(data.tickets || []);
      setEngineers(data.engineers || []);
      setIsCoordinator(Boolean(data.isCoordinator));
      if (data.isCoordinator) {
        setStatusFilter((prev) => (prev === 'PENDIENTES' ? 'ALL' : prev));
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [authFetch, scope]);

  const loadDetail = useCallback(
    async (id) => {
      if (!id) return;
      try {
        const res = await authFetch(`/api/tickets/${encodeURIComponent(id)}`);
        const data = await res.json();
        if (res.ok && data.ticket) {
          setSelectedTicket(data.ticket);
          setAssignUsername(data.ticket.asignadoA?.username || '');
          setAssignPriority(data.ticket.prioridad || 'MEDIA');
        }
      } catch {
        // ignore
      }
    },
    [authFetch]
  );

  useEffect(() => {
    loadTickets();
  }, [loadTickets]);

  useEffect(() => {
    if (selectedId) loadDetail(selectedId);
    else setSelectedTicket(null);
  }, [selectedId, loadDetail]);

  const handleAssign = async (e) => {
    e.preventDefault();
    if (!selectedTicket?.id || !assignUsername) return;
    setAssigning(true);
    setError('');
    try {
      const res = await authFetch(`/api/tickets/${encodeURIComponent(selectedTicket.id)}/assign`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          asignadoUsername: assignUsername,
          prioridad: assignPriority,
          comentario: assignComment.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error al asignar ticket.');
      setAssignComment('');
      setSelectedTicket(data.ticket);
      loadTickets();
    } catch (err) {
      setError(err.message);
    } finally {
      setAssigning(false);
    }
  };

  const handleDeclineTicket = async () => {
    if (!selectedTicket?.id) return;
    setDeclining(true);
    setError('');
    try {
      const res = await authFetch(
        `/api/tickets/${encodeURIComponent(selectedTicket.id)}/decline`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ motivo: assignComment.trim() }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error al declinar el ticket.');
      setAssignComment('');
      setSelectedTicket(data.ticket);
      loadTickets();
    } catch (err) {
      setError(err.message);
    } finally {
      setDeclining(false);
    }
  };

  const handleUpdateBitacora = async (e) => {
    e.preventDefault();
    if (!selectedTicket?.id) return;
    if (!replyMsg.trim() && !nextStatus) return;
    setSendingReply(true);
    setError('');
    try {
      const res = await authFetch(`/api/tickets/${encodeURIComponent(selectedTicket.id)}/bitacora`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mensaje: replyMsg.trim() || `Estado actualizado a ${nextStatus}.`,
          tipo: isCoordinator ? 'COORDINADOR' : 'SOPORTE',
          nuevoEstado: nextStatus || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error al registrar seguimiento.');
      setReplyMsg('');
      setNextStatus('');
      setSelectedTicket(data.ticket);
      loadTickets();
    } catch (err) {
      setError(err.message);
    } finally {
      setSendingReply(false);
    }
  };

  const handleSendToOraculo = async () => {
    if (!selectedTicket?.id) return;
    setSendingToOraculo(true);
    setError('');
    try {
      const res = await authFetch(
        `/api/tickets/${encodeURIComponent(selectedTicket.id)}?includeFiles=1`
      );
      const data = await res.json();
      if (!res.ok || !data.ticket) {
        throw new Error(data.error || 'No se pudo obtener el expediente completo del ticket.');
      }
      await authFetch(`/api/tickets/${encodeURIComponent(selectedTicket.id)}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          estado: 'EN_ANALISIS_ORACULO',
          tipo: 'ORACULO',
          rol: 'ORACULO',
          comentario: 'Expediente enviado automáticamente a Oráculo Técnico para diagnóstico y propuesta de solución.',
        }),
      });
      onSendTicketToOraculo(data.ticket);
    } catch (err) {
      setError(err.message);
    } finally {
      setSendingToOraculo(false);
    }
  };

  const handlePromoteToProd = async () => {
    if (!selectedTicket?.id) return;
    setPromotingProd(true);
    setError('');
    try {
      const res = await authFetch(
        `/api/tickets/${encodeURIComponent(selectedTicket.id)}/promote-prod`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({}),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'No se pudo publicar en Producción.');
      if (data.ticket) setSelectedTicket(data.ticket);
      loadTickets();
    } catch (err) {
      setError(err.message);
    } finally {
      setPromotingProd(false);
    }
  };

  const handleOpenFile = async (fileMeta) => {
    try {
      const res = await authFetch(`/api/tickets/file/${encodeURIComponent(fileMeta.id)}`);
      const data = await res.json();
      if (res.ok && data.file) {
        setPreviewFile(data.file);
      }
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl border border-sky-500/40 bg-sky-500/15 flex items-center justify-center">
            <Inbox className="w-5 h-5 text-sky-300" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-100">
              Backlog de Soporte y Coordinación
            </h2>
            <p className="text-xs text-slate-400">
              Revisa tickets de usuarios, asigna como Coordinador y envía el caso completo directo a Oráculo sin redactar nada.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'mine', label: 'Mi Backlog' },
            ...(isCoordinator
              ? [
                  { id: 'coordinacion', label: 'Por Coordinar' },
                  { id: 'all', label: 'Todos' },
                ]
              : []),
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setScope(tab.id)}
              className={`px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer ${
                scope === tab.id
                  ? 'border-sky-500/60 bg-sky-500/20 text-sky-200'
                  : 'border-slate-800 bg-slate-950 text-slate-400 hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
          <button
            type="button"
            onClick={loadTickets}
            className="px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-950 hover:border-sky-500/40 text-xs text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Actualizar</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-200 text-xs flex items-center justify-between">
          <span>{error}</span>
          <button type="button" onClick={() => setError('')} className="cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-3 space-y-2.5 max-h-[75vh] overflow-y-auto">
          {(() => {
            const isArchived = (t) => t.estado === 'CERRADO' || t.estado === 'DECLINADO';
            const filterDefs = [
              { id: 'ALL', label: 'Todos', count: tickets.length },
              { id: 'PENDIENTES', label: 'Pendientes', count: tickets.filter((t) => !isArchived(t)).length },
              { id: 'PENDIENTE_COORDINACION', label: 'Por Coord.', count: tickets.filter((t) => t.estado === 'PENDIENTE_COORDINACION').length },
              { id: 'ASIGNADO', label: 'Asignados', count: tickets.filter((t) => t.estado === 'ASIGNADO').length },
              { id: 'EN_ANALISIS_ORACULO', label: 'Oráculo', count: tickets.filter((t) => t.estado === 'EN_ANALISIS_ORACULO').length },
              { id: 'EN_PROCESO', label: 'En Proceso', count: tickets.filter((t) => t.estado === 'EN_PROCESO').length },
              { id: 'EN_PRUEBAS_QA', label: 'En QA', count: tickets.filter((t) => t.estado === 'EN_PRUEBAS_QA').length },
              { id: 'RESUELTO', label: 'Resueltos', count: tickets.filter((t) => t.estado === 'RESUELTO').length },
              { id: 'CERRADO', label: 'Cerrados', count: tickets.filter((t) => t.estado === 'CERRADO').length },
              { id: 'DECLINADO', label: 'Declinados', count: tickets.filter((t) => t.estado === 'DECLINADO').length },
            ];
            const visibleTickets = tickets.filter((t) => {
              if (statusFilter === 'ALL') return true;
              if (statusFilter === 'PENDIENTES') return !isArchived(t);
              return t.estado === statusFilter;
            });
            return (
              <>
                <div className="flex flex-wrap gap-1 pb-2 border-b border-slate-800">
                  {filterDefs
                    .filter((f) => f.id === 'ALL' || f.id === 'PENDIENTES' || f.count > 0 || statusFilter === f.id)
                    .map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setStatusFilter(f.id)}
                        className={`px-2 py-0.5 rounded-md border text-[10px] font-semibold cursor-pointer transition-colors ${
                          statusFilter === f.id
                            ? 'border-sky-500/70 bg-sky-500/20 text-sky-200'
                            : 'border-slate-800 bg-slate-950/70 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {f.label} ({f.count})
                      </button>
                    ))}
                </div>
                {visibleTickets.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-400">
                    No hay tickets en este filtro.
                  </div>
                ) : (
                  visibleTickets.map((t) => {
              const st = STATUS_BADGES[t.estado] || STATUS_BADGES.PENDIENTE_COORDINACION;
              const active = selectedId === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSelectedId(t.id)}
                  className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer space-y-1.5 ${
                    active
                      ? 'border-sky-500/70 bg-sky-500/10'
                      : 'border-slate-800 bg-slate-950/60 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-bold text-sky-300">
                      {t.ticketNumber}
                    </span>
                    <span className={`px-2 py-0.5 rounded-full border text-[10px] font-semibold ${st.cls}`}>
                      {st.label}
                    </span>
                  </div>
                  <div className="text-xs font-semibold text-slate-100 line-clamp-2">{t.titulo}</div>
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span>{t.creadoPor?.fullName || t.creadoPor?.username}</span>
                    <span>{(t.archivosDigitales || []).length} archivo(s)</span>
                  </div>
                    </button>
                  );
                })
                )}
              </>
            );
          })()}
        </div>

        <div className="lg:col-span-8 rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
          {selectedTicket ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-sky-300">
                      {selectedTicket.ticketNumber}
                    </span>
                    <span className="text-[11px] px-2 py-0.5 rounded border border-slate-700 text-slate-300">
                      {selectedTicket.prioridad}
                    </span>
                    <span className="text-[11px] px-2 py-0.5 rounded border border-slate-700 text-slate-300">
                      {selectedTicket.moduloNombre || selectedTicket.moduloCodigo}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-slate-100 mt-1">{selectedTicket.titulo}</h3>
                  <div className="text-xs text-slate-400 mt-0.5">
                    Reportó: <strong className="text-slate-200">{selectedTicket.creadoPor?.fullName}</strong> · Asignado a:{' '}
                    <strong className="text-slate-200">{selectedTicket.asignadoA?.fullName || 'Sin asignar'}</strong>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleSendToOraculo}
                  disabled={sendingToOraculo}
                  className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-sky-600 hover:from-purple-500 hover:to-sky-500 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer shadow-lg disabled:opacity-50"
                >
                  <Bot className="w-4 h-4" />
                  <span>{sendingToOraculo ? 'Cargando expediente...' : 'Enviar caso a Oráculo (Auto-Solución)'}</span>
                </button>
              </div>

              {selectedTicket.descripcion && (
                <div className="p-3 rounded-xl border border-slate-800 bg-slate-950/70 text-xs text-slate-200 whitespace-pre-wrap">
                  {selectedTicket.descripcion}
                </div>
              )}

              {selectedTicket.estado === 'RESUELTO' && (
                <div className="p-3.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-emerald-300">
                      El usuario aprobó la solución en Pruebas (QA)
                    </div>
                    <div className="text-[11px] text-emerald-200/80">
                      Ya puedes promover la versión QA a Producción y cerrar definitivamente el ciclo del ticket.
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={promotingProd}
                    onClick={handlePromoteToProd}
                    className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{promotingProd ? 'Publicando...' : 'Publicar en Producción y Cerrar Ticket'}</span>
                  </button>
                </div>
              )}

              {/* Panel de Coordinador */}
              {isCoordinator && selectedTicket.estado !== 'CERRADO' && selectedTicket.estado !== 'DECLINADO' && (
                <form
                  onSubmit={handleAssign}
                  className="p-3 rounded-xl border border-amber-500/30 bg-amber-500/5 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                      <UserCheck className="w-4 h-4" />
                      <span>Panel de Coordinación (Revisar, Asignar o Declinar)</span>
                    </div>
                    <button
                      type="button"
                      disabled={declining}
                      onClick={handleDeclineTicket}
                      className="px-2.5 py-1 rounded-lg border border-rose-500/40 bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                      title="Anular o declinar este ticket notificando al usuario"
                    >
                      {declining ? 'Declinando...' : 'Declinar / Anular'}
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <select
                      value={assignUsername}
                      onChange={(e) => setAssignUsername(e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-950 text-xs text-slate-100"
                      required
                    >
                      <option value="">Seleccionar técnico...</option>
                      {engineers.map((eng) => (
                        <option key={eng.username} value={eng.username}>
                          {eng.fullName} (@{eng.username})
                        </option>
                      ))}
                    </select>
                    <select
                      value={assignPriority}
                      onChange={(e) => setAssignPriority(e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-950 text-xs text-slate-100"
                    >
                      <option value="BAJA">Prioridad: Baja</option>
                      <option value="MEDIA">Prioridad: Media</option>
                      <option value="ALTA">Prioridad: Alta</option>
                      <option value="CRITICA">Prioridad: Crítica</option>
                    </select>
                    <button
                      type="submit"
                      disabled={assigning || !assignUsername}
                      className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      {assigning ? 'Asignando...' : 'Confirmar Asignación'}
                    </button>
                  </div>
                  <input
                    type="text"
                    value={assignComment}
                    onChange={(e) => setAssignComment(e.target.value)}
                    placeholder="Instrucción opcional del coordinador para el técnico..."
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-950 text-xs text-slate-100"
                  />
                </form>
              )}

              {/* Archivo Digital */}
              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5 text-sky-400" />
                  <span>Archivo Digital del Usuario ({(selectedTicket.archivosDigitales || []).length})</span>
                </div>
                {(selectedTicket.archivosDigitales || []).length === 0 ? (
                  <p className="text-xs text-slate-500">Sin archivos adjuntos.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {selectedTicket.archivosDigitales.map((f) => (
                      <div
                        key={f.id}
                        className="p-2.5 rounded-xl border border-slate-800 bg-slate-950/60 flex items-start justify-between gap-2"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="text-xs font-semibold text-slate-200 truncate">{f.nombre}</div>
                          <div className="text-[11px] text-slate-400">
                            {f.explicacionUsuario || 'Sin explicación adjunta.'}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleOpenFile(f)}
                          className="px-2.5 py-1 rounded-lg border border-sky-500/40 text-sky-300 text-[11px] font-medium shrink-0 cursor-pointer"
                        >
                          Ver
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Bitácora */}
              <div className="space-y-2 border-t border-slate-800 pt-3">
                <div className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                  <MessageSquare className="w-3.5 h-3.5 text-sky-400" />
                  <span>Bitácora del Caso</span>
                </div>
                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {(selectedTicket.bitacora || []).map((entry) => (
                    <div
                      key={entry.id}
                      className="p-2.5 rounded-xl border border-slate-800 bg-slate-950/60 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between text-[11px] text-slate-400">
                        <span>
                          <strong className="text-slate-200">{entry.autorNombre || entry.autor}</strong> · {entry.rol}
                        </span>
                        <span>{new Date(entry.createdAt).toLocaleString()}</span>
                      </div>
                      <div className="text-slate-200 whitespace-pre-wrap">{entry.mensaje}</div>
                    </div>
                  ))}
                </div>

                <form onSubmit={handleUpdateBitacora} className="space-y-2 pt-2">
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                    <input
                      type="text"
                      value={replyMsg}
                      onChange={(e) => setReplyMsg(e.target.value)}
                      placeholder="Nota de confirmación o respuesta al usuario..."
                      className="sm:col-span-2 px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-950 text-xs text-slate-100"
                    />
                    <select
                      value={nextStatus}
                      onChange={(e) => setNextStatus(e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-950 text-xs text-slate-100"
                    >
                      <option value="">Mantener estado</option>
                      <option value="EN_PROCESO">En Proceso</option>
                      <option value="RESUELTO">Resuelto</option>
                      <option value="CERRADO">Cerrado</option>
                    </select>
                    <button
                      type="submit"
                      disabled={sendingReply || (!replyMsg.trim() && !nextStatus)}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{sendingReply ? 'Guardando...' : 'Actualizar'}</span>
                    </button>
                  </div>
                </form>
              </div>
            </div>
          ) : (
            <div className="p-10 text-center text-xs text-slate-400">
              Selecciona un ticket del backlog para revisarlo, asignarlo o enviarlo directo a Oráculo.
            </div>
          )}
        </div>
      </div>

      {previewFile && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="max-w-3xl w-full rounded-2xl border border-slate-700 bg-slate-900 p-4 space-y-3 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <div>
                <div className="text-sm font-bold text-slate-100">{previewFile.nombre}</div>
                <div className="text-xs text-slate-400">
                  Explicación del usuario: {previewFile.explicacionUsuario || 'Sin explicación'}
                </div>
              </div>
              <button type="button" onClick={() => setPreviewFile(null)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            {String(previewFile.mimeType || '').startsWith('image/') ? (
              <img
                src={`data:${previewFile.mimeType};base64,${previewFile.dataBase64}`}
                alt={previewFile.nombre}
                className="max-h-[65vh] mx-auto rounded border border-slate-700"
              />
            ) : (
              <div className="p-6 text-center space-y-3">
                <FileText className="w-10 h-10 mx-auto text-slate-400" />
                <a
                  href={`data:${previewFile.mimeType};base64,${previewFile.dataBase64}`}
                  download={previewFile.nombre}
                  className="inline-block px-4 py-2 rounded-lg bg-sky-600 text-white text-xs font-semibold"
                >
                  Descargar {previewFile.nombre}
                </a>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
