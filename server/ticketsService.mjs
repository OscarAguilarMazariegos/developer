import crypto from 'node:crypto';
import { MongoClient, ObjectId } from 'mongodb';
import { verifySessionToken } from './authService.mjs';
import { pushNotification, notifyCoordinators } from './collabService.mjs';

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017';
const GOV_DB_NAME = process.env.ATLAS_GOVERNANCE_DB || 'atlas_governance';

const COORDINATOR_ROLES = new Set([
  'ADMIN_RUNTIME',
  'ADMIN',
  'COORDINADOR',
  'COORDINADOR_SOPORTE',
  'SUPERVISOR_QA',
]);

let cachedClient = null;
async function getGovDb() {
  if (!cachedClient) {
    cachedClient = new MongoClient(MONGO_URI);
    await cachedClient.connect();
  }
  return cachedClient.db(GOV_DB_NAME);
}

export function isCoordinatorUser(user) {
  const roles = Array.isArray(user?.roles)
    ? user.roles
    : user?.role
    ? [user.role]
    : [];
  return roles.some((r) => COORDINATOR_ROLES.has(String(r || '').toUpperCase()));
}

function normalizeUserIdentity(user) {
  return {
    username: String(user?.username || user?.email || 'usuario').toLowerCase(),
    fullName: user?.fullName || user?.nombre || user?.username || 'Usuario',
    email: user?.email || '',
    roles: Array.isArray(user?.roles) ? user.roles : user?.role ? [user.role] : [],
  };
}

function toIdQuery(id) {
  if (ObjectId.isValid(id)) {
    return { $or: [{ _id: new ObjectId(id) }, { ticketNumber: id }] };
  }
  return { ticketNumber: id };
}

async function nextTicketNumber(db) {
  const year = new Date().getFullYear();
  const count = await db.collection('atlas_tickets').countDocuments({});
  return `TKT-${year}-${String(count + 1).padStart(4, '0')}`;
}

async function persistDigitalFiles(db, ticketNumber, archivos = [], uploader) {
  const metaList = [];
  const filesCol = db.collection('atlas_ticket_files');
  const now = new Date();
  for (const raw of Array.isArray(archivos) ? archivos : []) {
    if (!raw?.dataBase64 && !raw?.nombre) continue;
    const fileId = `tfile_${crypto.randomBytes(8).toString('hex')}`;
    const b64 = String(raw.dataBase64 || '');
    const sizeBytes = Math.round((b64.length * 3) / 4);
    await filesCol.insertOne({
      _id: fileId,
      ticketNumber,
      nombre: String(raw.nombre || 'archivo_adjunto'),
      mimeType: String(raw.mimeType || 'application/octet-stream'),
      sizeBytes,
      explicacionUsuario: String(raw.explicacionUsuario || '').trim(),
      dataBase64: b64,
      subidoPor: uploader.username,
      createdAt: now,
    });
    metaList.push({
      id: fileId,
      nombre: String(raw.nombre || 'archivo_adjunto'),
      mimeType: String(raw.mimeType || 'application/octet-stream'),
      sizeBytes,
      explicacionUsuario: String(raw.explicacionUsuario || '').trim(),
      subidoPor: uploader.username,
      subidoPorNombre: uploader.fullName,
      createdAt: now,
    });
  }
  return metaList;
}

export async function processTicketApiRequest({ method, urlPath, queryParams = {}, body = {}, user }) {
  if (!user) {
    return { status: 401, payload: { error: 'Sesión inválida o expirada.' } };
  }

  const db = await getGovDb();
  const actor = normalizeUserIdentity(user);
  const coordinator = isCoordinatorUser(actor);
  const ticketsCol = db.collection('atlas_tickets');

  if (method === 'GET' && urlPath.startsWith('/api/tickets/file/')) {
    const fileId = decodeURIComponent(urlPath.slice('/api/tickets/file/'.length));
    const fileDoc = await db.collection('atlas_ticket_files').findOne({ _id: fileId });
    if (!fileDoc) {
      return { status: 404, payload: { error: 'Archivo digital no encontrado.' } };
    }
    return { status: 200, payload: { file: fileDoc } };
  }

  if (method === 'GET' && urlPath === '/api/tickets') {
    const scope = String(queryParams.scope || 'all');
    const estado = String(queryParams.estado || '').trim();
    const q = String(queryParams.q || '').trim();

    const filter = {};
    if (scope === 'mine') {
      filter['asignadoA.username'] = actor.username;
    } else if (scope === 'created') {
      filter['creadoPor.username'] = actor.username;
    } else if (scope === 'coordinacion') {
      filter.estado = 'PENDIENTE_COORDINACION';
    }
    if (estado) {
      filter.estado = estado;
    }
    if (q) {
      filter.$or = [
        { ticketNumber: { $regex: q, $options: 'i' } },
        { titulo: { $regex: q, $options: 'i' } },
        { descripcion: { $regex: q, $options: 'i' } },
        { moduloCodigo: { $regex: q, $options: 'i' } },
        { moduloNombre: { $regex: q, $options: 'i' } },
      ];
    }

    const [tickets, users] = await Promise.all([
      ticketsCol.find(filter).sort({ updatedAt: -1, createdAt: -1 }).limit(200).toArray(),
      db
        .collection('atlas_users')
        .find({ activo: { $ne: false } }, { projection: { username: 1, fullName: 1, email: 1, roles: 1 } })
        .sort({ fullName: 1, username: 1 })
        .toArray(),
    ]);

    return {
      status: 200,
      payload: {
        tickets: tickets.map((t) => ({ ...t, id: String(t._id) })),
        engineers: users.map((u) => ({
          username: u.username,
          fullName: u.fullName || u.username,
          email: u.email || '',
          roles: u.roles || [],
        })),
        isCoordinator: coordinator,
        currentUser: actor,
      },
    };
  }

  if (method === 'POST' && urlPath === '/api/tickets') {
    const titulo = String(body.titulo || '').trim();
    const descripcion = String(body.descripcion || '').trim();
    const archivos = Array.isArray(body.archivos) ? body.archivos : [];
    if (!titulo) {
      return { status: 400, payload: { error: 'El título del ticket es obligatorio.' } };
    }
    if (!descripcion && archivos.length === 0) {
      return { status: 400, payload: { error: 'Describe el problema o adjunta al menos una captura explicada.' } };
    }

    const now = new Date();
    const ticketNumber = await nextTicketNumber(db);
    const savedFiles = await persistDigitalFiles(db, ticketNumber, archivos, actor);

    const doc = {
      ticketNumber,
      titulo,
      moduloCodigo: String(body.moduloCodigo || 'GENERAL').trim(),
      moduloNombre: String(body.moduloNombre || body.moduloCodigo || 'General / Plataforma').trim(),
      descripcion,
      prioridad: String(body.prioridad || 'MEDIA').toUpperCase(),
      estado: 'PENDIENTE_COORDINACION',
      creadoPor: actor,
      asignadoA: null,
      coordinadoPor: null,
      archivosDigitales: savedFiles,
      bitacora: [
        {
          id: `bit_${crypto.randomBytes(6).toString('hex')}`,
          autor: actor.username,
          autorNombre: actor.fullName,
          rol: 'USUARIO',
          tipo: 'USUARIO',
          mensaje:
            descripcion ||
            `Ticket creado con ${savedFiles.length} archivo(s) digital(es) adjunto(s).`,
          archivosIds: savedFiles.map((f) => f.id),
          createdAt: now,
        },
      ],
      oraculoResumen: '',
      createdAt: now,
      updatedAt: now,
      resolvedAt: null,
    };

    const result = await ticketsCol.insertOne(doc);
    await notifyCoordinators(db, {
      title: `Nuevo ticket ${ticketNumber}`,
      message: `${actor.fullName} reportó: ${titulo}`,
      type: 'TICKET',
      sourceApp: 'atlas',
      refId: String(result.insertedId),
      refNumber: ticketNumber,
      moduloCodigo: doc.moduloCodigo,
      createdBy: actor,
      excludeUsername: actor.username,
    });
    return {
      status: 201,
      payload: {
        ticket: { ...doc, _id: result.insertedId, id: String(result.insertedId) },
      },
    };
  }

  if (method === 'GET' && urlPath.startsWith('/api/tickets/')) {
    const id = decodeURIComponent(urlPath.slice('/api/tickets/'.length));
    const ticket = await ticketsCol.findOne(toIdQuery(id));
    if (!ticket) {
      return { status: 404, payload: { error: 'Ticket no encontrado.' } };
    }
    let filesWithData = ticket.archivosDigitales || [];
    if (queryParams.includeFiles === '1' && filesWithData.length > 0) {
      const ids = filesWithData.map((f) => f.id);
      const rawFiles = await db
        .collection('atlas_ticket_files')
        .find({ _id: { $in: ids } })
        .toArray();
      const map = new Map(rawFiles.map((rf) => [rf._id, rf]));
      filesWithData = filesWithData.map((f) => ({
        ...f,
        dataBase64: map.get(f.id)?.dataBase64 || '',
      }));
    }
    return {
      status: 200,
      payload: {
        ticket: {
          ...ticket,
          id: String(ticket._id),
          archivosDigitales: filesWithData,
        },
      },
    };
  }

  if (method === 'POST' && urlPath.startsWith('/api/tickets/') && urlPath.endsWith('/assign')) {
    if (!coordinator) {
      return {
        status: 403,
        payload: { error: 'Solo el rol Coordinador puede revisar y asignar tickets.' },
      };
    }
    const id = decodeURIComponent(urlPath.slice('/api/tickets/'.length, -'/assign'.length));
    const ticket = await ticketsCol.findOne(toIdQuery(id));
    if (!ticket) {
      return { status: 404, payload: { error: 'Ticket no encontrado.' } };
    }

    const targetUsername = String(body.asignadoUsername || '').trim().toLowerCase();
    if (!targetUsername) {
      return { status: 400, payload: { error: 'Selecciona un técnico para asignar el ticket.' } };
    }
    const engineerDoc = await db.collection('atlas_users').findOne({ username: targetUsername });
    const asignadoA = engineerDoc
      ? {
          username: engineerDoc.username,
          fullName: engineerDoc.fullName || engineerDoc.username,
          email: engineerDoc.email || '',
        }
      : { username: targetUsername, fullName: targetUsername, email: '' };

    const now = new Date();
    const comentario = String(body.comentario || '').trim();
    const nextPriority = body.prioridad ? String(body.prioridad).toUpperCase() : ticket.prioridad;
    const nextStatus =
      ticket.estado === 'PENDIENTE_COORDINACION' || ticket.estado === 'ASIGNADO'
        ? 'ASIGNADO'
        : ticket.estado;

    const bitacoraEntry = {
      id: `bit_${crypto.randomBytes(6).toString('hex')}`,
      autor: actor.username,
      autorNombre: actor.fullName,
      rol: 'COORDINADOR',
      tipo: 'COORDINADOR',
      mensaje:
        comentario ||
        `Caso revisado y asignado a ${asignadoA.fullName} (@${asignadoA.username}). Prioridad: ${nextPriority}.`,
      archivosIds: [],
      createdAt: now,
    };

    await ticketsCol.updateOne(
      { _id: ticket._id },
      {
        $set: {
          asignadoA,
          coordinadoPor: { username: actor.username, fullName: actor.fullName },
          prioridad: nextPriority,
          estado: nextStatus,
          updatedAt: now,
        },
        $push: { bitacora: bitacoraEntry },
      }
    );

    const updated = await ticketsCol.findOne({ _id: ticket._id });
    await pushNotification(db, {
      recipientUsername: asignadoA.username,
      title: `Ticket asignado: ${ticket.ticketNumber}`,
      message: `${actor.fullName} te asignó "${ticket.titulo}" (${nextPriority}).`,
      type: 'TICKET',
      sourceApp: 'developer',
      refId: String(ticket._id),
      refNumber: ticket.ticketNumber,
      moduloCodigo: ticket.moduloCodigo,
      createdBy: actor,
    });
    return { status: 200, payload: { ticket: { ...updated, id: String(updated._id) } } };
  }

  if (method === 'POST' && urlPath.startsWith('/api/tickets/') && urlPath.endsWith('/bitacora')) {
    const id = decodeURIComponent(urlPath.slice('/api/tickets/'.length, -'/bitacora'.length));
    const ticket = await ticketsCol.findOne(toIdQuery(id));
    if (!ticket) {
      return { status: 404, payload: { error: 'Ticket no encontrado.' } };
    }

    const mensaje = String(body.mensaje || '').trim();
    const archivos = Array.isArray(body.archivos) ? body.archivos : [];
    if (!mensaje && archivos.length === 0 && !body.nuevoEstado) {
      return { status: 400, payload: { error: 'Agrega un comentario o un archivo digital.' } };
    }

    const now = new Date();
    const savedFiles = await persistDigitalFiles(db, ticket.ticketNumber, archivos, actor);
    const tipo = String(body.tipo || (coordinator ? 'COORDINADOR' : 'SOPORTE')).toUpperCase();

    const bitacoraEntry = {
      id: `bit_${crypto.randomBytes(6).toString('hex')}`,
      autor: actor.username,
      autorNombre: actor.fullName,
      rol: tipo,
      tipo,
      mensaje:
        mensaje ||
        `Adjuntó ${savedFiles.length} archivo(s) digital(es) adicional(es).`,
      archivosIds: savedFiles.map((f) => f.id),
      createdAt: now,
    };

    const setFields = { updatedAt: now };
    if (body.nuevoEstado) {
      setFields.estado = String(body.nuevoEstado).toUpperCase();
      if (setFields.estado === 'RESUELTO' || setFields.estado === 'CERRADO') {
        setFields.resolvedAt = now;
      }
    }
    if (body.oraculoResumen) {
      setFields.oraculoResumen = String(body.oraculoResumen);
    }

    const updateDoc = {
      $set: setFields,
      $push: { bitacora: bitacoraEntry },
    };
    if (savedFiles.length > 0) {
      updateDoc.$push.archivosDigitales = { $each: savedFiles };
    }

    await ticketsCol.updateOne({ _id: ticket._id }, updateDoc);
    const updated = await ticketsCol.findOne({ _id: ticket._id });
    const creatorU = String(ticket.creadoPor?.username || '').toLowerCase();
    const assigneeU = String(ticket.asignadoA?.username || '').toLowerCase();
    const targetU = actor.username === creatorU ? assigneeU : creatorU;
    if (targetU && targetU !== actor.username) {
      await pushNotification(db, {
        recipientUsername: targetU,
        title: `Bitácora ${ticket.ticketNumber}`,
        message: `${actor.fullName}: ${bitacoraEntry.mensaje}`,
        type: 'BITACORA',
        sourceApp: tipo === 'USUARIO' ? 'atlas' : 'developer',
        refId: String(ticket._id),
        refNumber: ticket.ticketNumber,
        moduloCodigo: ticket.moduloCodigo,
        createdBy: actor,
      });
    }
    return { status: 200, payload: { ticket: { ...updated, id: String(updated._id) } } };
  }

  if (method === 'POST' && urlPath.startsWith('/api/tickets/') && urlPath.endsWith('/status')) {
    const id = decodeURIComponent(urlPath.slice('/api/tickets/'.length, -'/status'.length));
    const ticket = await ticketsCol.findOne(toIdQuery(id));
    if (!ticket) {
      return { status: 404, payload: { error: 'Ticket no encontrado.' } };
    }
    const estado = String(body.estado || '').toUpperCase();
    if (!estado) {
      return { status: 400, payload: { error: 'El nuevo estado es obligatorio.' } };
    }

    const now = new Date();
    const setFields = { estado, updatedAt: now };
    if (estado === 'RESUELTO' || estado === 'CERRADO') {
      setFields.resolvedAt = now;
    }
    if (body.oraculoResumen) {
      setFields.oraculoResumen = String(body.oraculoResumen);
    }

    const bitacoraEntry = {
      id: `bit_${crypto.randomBytes(6).toString('hex')}`,
      autor: actor.username,
      autorNombre: actor.fullName,
      rol: String(body.rol || (coordinator ? 'COORDINADOR' : 'SOPORTE')).toUpperCase(),
      tipo: String(body.tipo || 'SOPORTE').toUpperCase(),
      mensaje: String(body.comentario || `Estado actualizado a ${estado}.`),
      archivosIds: [],
      createdAt: now,
    };

    await ticketsCol.updateOne(
      { _id: ticket._id },
      { $set: setFields, $push: { bitacora: bitacoraEntry } }
    );
    const updated = await ticketsCol.findOne({ _id: ticket._id });
    if (estado === 'EN_PRUEBAS_QA' && ticket.creadoPor?.username) {
      await pushNotification(db, {
        recipientUsername: ticket.creadoPor.username,
        title: `Listo en Pruebas (QA): ${ticket.ticketNumber}`,
        message: `Cambia a Pruebas (QA) en Atlas para validar "${ticket.titulo}" y dar tu aprobación.`,
        type: 'QA',
        sourceApp: 'developer',
        refId: String(ticket._id),
        refNumber: ticket.ticketNumber,
        moduloCodigo: ticket.moduloCodigo,
        createdBy: actor,
      });
    } else if ((estado === 'RESUELTO' || estado === 'EN_PROCESO') && ticket.asignadoA?.username && ticket.asignadoA.username !== actor.username) {
      await pushNotification(db, {
        recipientUsername: ticket.asignadoA.username,
        title: `${estado === 'RESUELTO' ? 'QA Aprobado' : 'Devuelto de QA'}: ${ticket.ticketNumber}`,
        message: `${actor.fullName}: ${bitacoraEntry.mensaje}`,
        type: 'QA',
        sourceApp: 'atlas',
        refId: String(ticket._id),
        refNumber: ticket.ticketNumber,
        moduloCodigo: ticket.moduloCodigo,
        createdBy: actor,
      });
    }
    return { status: 200, payload: { ticket: { ...updated, id: String(updated._id) } } };
  }

  if (method === 'POST' && urlPath.startsWith('/api/tickets/') && urlPath.endsWith('/decline')) {
    if (!coordinator) {
      return {
        status: 403,
        payload: { error: 'Solo el rol Coordinador puede anular o declinar tickets.' },
      };
    }
    const id = decodeURIComponent(urlPath.slice('/api/tickets/'.length, -'/decline'.length));
    const ticket = await ticketsCol.findOne(toIdQuery(id));
    if (!ticket) {
      return { status: 404, payload: { error: 'Ticket no encontrado.' } };
    }

    const now = new Date();
    const motivo = String(body.motivo || body.comentario || '').trim() || 'Ticket declinado / anulado por Coordinación.';
    const bitacoraEntry = {
      id: `bit_${crypto.randomBytes(6).toString('hex')}`,
      autor: actor.username,
      autorNombre: actor.fullName,
      rol: 'COORDINADOR',
      tipo: 'COORDINADOR',
      mensaje: `Ticket declinado / anulado: ${motivo}`,
      archivosIds: [],
      createdAt: now,
    };

    await ticketsCol.updateOne(
      { _id: ticket._id },
      {
        $set: {
          estado: 'DECLINADO',
          coordinadoPor: { username: actor.username, fullName: actor.fullName },
          resolvedAt: now,
          updatedAt: now,
        },
        $push: { bitacora: bitacoraEntry },
      }
    );
    const updated = await ticketsCol.findOne({ _id: ticket._id });

    if (ticket.creadoPor?.username) {
      await pushNotification(db, {
        recipientUsername: ticket.creadoPor.username,
        title: `Ticket declinado: ${ticket.ticketNumber}`,
        message: `${actor.fullName}: ${motivo}`,
        type: 'TICKET',
        sourceApp: 'developer',
        refId: String(ticket._id),
        refNumber: ticket.ticketNumber,
        moduloCodigo: ticket.moduloCodigo,
        createdBy: actor,
      });
    }

    return { status: 200, payload: { ticket: { ...updated, id: String(updated._id) } } };
  }

  if (method === 'POST' && urlPath.startsWith('/api/tickets/') && urlPath.endsWith('/promote-prod')) {
    const id = decodeURIComponent(urlPath.slice('/api/tickets/'.length, -'/promote-prod'.length));
    const ticket = await ticketsCol.findOne(toIdQuery(id));
    if (!ticket) {
      return { status: 404, payload: { error: 'Ticket no encontrado.' } };
    }

    const modCode = String(ticket.moduloCodigo || '').trim().toUpperCase();
    let promotedVersion = '';
    if (modCode && modCode !== 'GENERAL') {
      const modDoc = await db.collection('atlas_modules').findOne({
        moduleCode: { $regex: `^${modCode}$`, $options: 'i' },
      });
      if (modDoc) {
        promotedVersion = modDoc.versionQa || modDoc.ultimaVersion || modDoc.versionActiva || '';
        if (!modDoc.versionQa) {
          try {
            const devPort = Number(process.env.PORT || 4180);
            const pubRes = await fetch(`http://127.0.0.1:${devPort}/api/forms/publish-version`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ moduleCode: modCode }),
            });
            const pubData = await pubRes.json();
            if (pubRes.ok && pubData.version) {
              promotedVersion = pubData.version;
            }
          } catch {
            // fallback to existing version
          }
        }
        await db.collection('atlas_modules').updateOne(
          { _id: modDoc._id },
          {
            $set: {
              estadoCertificacion: 'PRODUCCION',
              ...(promotedVersion ? { versionActiva: promotedVersion, ultimaVersion: promotedVersion } : {}),
              updatedAt: new Date(),
            },
          }
        );
      }
    }

    const now = new Date();
    const bitacoraEntry = {
      id: `bit_${crypto.randomBytes(6).toString('hex')}`,
      autor: actor.username,
      autorNombre: actor.fullName,
      rol: coordinator ? 'COORDINADOR' : 'SOPORTE',
      tipo: coordinator ? 'COORDINADOR' : 'SOPORTE',
      mensaje: `Cambio publicado oficialmente en Producción${
        promotedVersion ? ` (${promotedVersion})` : ''
      }. Ticket cerrado.`,
      archivosIds: [],
      createdAt: now,
    };

    await ticketsCol.updateOne(
      { _id: ticket._id },
      {
        $set: { estado: 'CERRADO', resolvedAt: ticket.resolvedAt || now, updatedAt: now },
        $push: { bitacora: bitacoraEntry },
      }
    );
    const updated = await ticketsCol.findOne({ _id: ticket._id });

    if (ticket.creadoPor?.username) {
      await pushNotification(db, {
        recipientUsername: ticket.creadoPor.username,
        title: `Publicado en Producción: ${ticket.ticketNumber}`,
        message: `${actor.fullName} publicó la corrección${
          promotedVersion ? ` (${promotedVersion})` : ''
        } en Producción y cerró el ticket.`,
        type: 'TICKET',
        sourceApp: 'developer',
        refId: String(ticket._id),
        refNumber: ticket.ticketNumber,
        moduloCodigo: ticket.moduloCodigo,
        createdBy: actor,
      });
    }

    return {
      status: 200,
      payload: {
        ticket: { ...updated, id: String(updated._id) },
        promotedVersion,
      },
    };
  }

  return { status: 404, payload: { error: 'Ruta de tickets no encontrada.' } };
}

export async function handleDeveloperTicketsRequest({ req, parsedUrl, user }) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const resolvedUser = user || verifySessionToken(token);
  const queryParams = Object.fromEntries(parsedUrl.searchParams.entries());
  let body = {};
  if (req.method === 'POST' || req.method === 'PUT') {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const raw = Buffer.concat(chunks).toString('utf8').trim();
    body = raw ? JSON.parse(raw) : {};
  }
  return processTicketApiRequest({
    method: req.method || 'GET',
    urlPath: parsedUrl.pathname,
    queryParams,
    body,
    user: resolvedUser,
  });
}
