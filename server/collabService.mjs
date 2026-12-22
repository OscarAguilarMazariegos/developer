import crypto from 'node:crypto';
import { MongoClient, ObjectId } from 'mongodb';
import { verifySessionToken } from './authService.mjs';

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017';
const GOV_DB_NAME = process.env.ATLAS_GOVERNANCE_DB || 'atlas_governance';

const COORDINATOR_ROLES = [
  'ADMIN_RUNTIME',
  'ADMIN',
  'COORDINADOR',
  'COORDINADOR_SOPORTE',
  'SUPERVISOR_QA',
];

let cachedClient = null;
export async function getCollabGovDb() {
  if (!cachedClient) {
    cachedClient = new MongoClient(MONGO_URI);
    await cachedClient.connect();
  }
  return cachedClient.db(GOV_DB_NAME);
}

export async function pushNotification(db, {
  recipientUsername,
  title,
  message,
  type = 'INFO',
  sourceApp = 'developer',
  refId = '',
  refNumber = '',
  moduloCodigo = '',
  createdBy = null,
}) {
  const target = String(recipientUsername || '').trim().toLowerCase();
  if (!target) return null;
  const doc = {
    _id: `notif_${crypto.randomBytes(8).toString('hex')}`,
    recipientUsername: target,
    title: String(title || 'Notificación'),
    message: String(message || ''),
    type: String(type || 'INFO').toUpperCase(),
    sourceApp,
    refId: String(refId || ''),
    refNumber: String(refNumber || ''),
    moduloCodigo: String(moduloCodigo || ''),
    read: false,
    createdBy: createdBy || { username: 'sistema', fullName: 'Sistema OMNIA' },
    createdAt: new Date(),
  };
  await db.collection('atlas_notifications').insertOne(doc);
  return doc;
}

export async function notifyCoordinators(db, payload) {
  const coords = await db
    .collection('atlas_users')
    .find({
      activo: { $ne: false },
      roles: { $in: COORDINATOR_ROLES },
    })
    .toArray();
  const seen = new Set();
  for (const c of coords) {
    const uname = String(c.username || '').trim().toLowerCase();
    if (!uname || seen.has(uname)) continue;
    if (payload.excludeUsername && uname === payload.excludeUsername.toLowerCase()) continue;
    seen.add(uname);
    await pushNotification(db, { ...payload, recipientUsername: uname });
  }
}

export async function processCollabRequest({ method, urlPath, queryParams = {}, body = {}, user, defaultApp = 'developer' }) {
  if (!user) {
    return { status: 401, payload: { error: 'Sesión inválida o expirada.' } };
  }

  const db = await getCollabGovDb();
  const username = String(user.username || user.email || '').trim().toLowerCase();
  const fullName = user.fullName || user.nombre || user.username || 'Usuario';
  const appName = String(queryParams.app || body.sourceApp || defaultApp);
  const now = new Date();

  if (username) {
    await db.collection('atlas_presence').updateOne(
      { _id: username },
      { $set: { username, fullName, app: appName, lastSeenAt: now } },
      { upsert: true }
    );
  }

  if (method === 'GET' && urlPath === '/api/collab/feed') {
    const onlineCutoff = new Date(Date.now() - 75 * 1000);
    const [notifications, unreadCount, tasks, messages, onlineDocs, allUserDocs] = await Promise.all([
      db
        .collection('atlas_notifications')
        .find({ recipientUsername: username })
        .sort({ createdAt: -1 })
        .limit(30)
        .toArray(),
      db
        .collection('atlas_notifications')
        .countDocuments({ recipientUsername: username, read: false }),
      db
        .collection('atlas_tasks')
        .find({
          $or: [
            { 'assignedTo.username': username },
            { 'createdBy.username': username },
          ],
        })
        .sort({ updatedAt: -1, createdAt: -1 })
        .limit(80)
        .toArray(),
      db
        .collection('atlas_messages')
        .find({
          $or: [
            { 'to.username': username },
            { 'from.username': username },
          ],
        })
        .sort({ createdAt: -1 })
        .limit(40)
        .toArray(),
      db
        .collection('atlas_presence')
        .find({ lastSeenAt: { $gte: onlineCutoff } })
        .sort({ fullName: 1 })
        .toArray(),
      db
        .collection('atlas_users')
        .find({ activo: { $ne: false } }, { projection: { username: 1, fullName: 1, email: 1, roles: 1 } })
        .sort({ fullName: 1, username: 1 })
        .toArray(),
    ]);

    return {
      status: 200,
      payload: {
        unreadCount,
        notifications: notifications.map((n) => ({ ...n, id: String(n._id) })),
        tasks: tasks.map((t) => ({ ...t, id: String(t._id) })),
        messages: messages.map((m) => ({ ...m, id: String(m._id) })),
        onlineUsers: onlineDocs.map((p) => ({
          username: p.username,
          fullName: p.fullName,
          app: p.app,
          lastSeenAt: p.lastSeenAt,
        })),
        allUsers: allUserDocs.map((u) => ({
          username: String(u.username || '').toLowerCase(),
          fullName: u.fullName || u.username,
          email: u.email || '',
          roles: u.roles || [],
        })),
      },
    };
  }

  if (method === 'POST' && urlPath === '/api/collab/notifications/read') {
    if (body.all) {
      await db
        .collection('atlas_notifications')
        .updateMany({ recipientUsername: username, read: false }, { $set: { read: true } });
    } else if (body.id) {
      await db
        .collection('atlas_notifications')
        .updateOne({ _id: String(body.id), recipientUsername: username }, { $set: { read: true } });
    }
    const unreadCount = await db
      .collection('atlas_notifications')
      .countDocuments({ recipientUsername: username, read: false });
    return { status: 200, payload: { ok: true, unreadCount } };
  }

  if (method === 'POST' && urlPath === '/api/collab/messages') {
    const recipientUsername = String(body.recipientUsername || '').trim().toLowerCase();
    const message = String(body.message || '').trim();
    if (!recipientUsername || !message) {
      return { status: 400, payload: { error: 'Selecciona destinatario y escribe un mensaje.' } };
    }
    const targetUser = await db.collection('atlas_users').findOne({ username: recipientUsername });
    const to = targetUser
      ? { username: targetUser.username, fullName: targetUser.fullName || targetUser.username }
      : { username: recipientUsername, fullName: recipientUsername };

    const doc = {
      from: { username, fullName },
      to,
      message,
      read: false,
      sourceApp: appName,
      createdAt: now,
    };
    const res = await db.collection('atlas_messages').insertOne(doc);
    await pushNotification(db, {
      recipientUsername: to.username,
      title: `Mensaje de ${fullName}`,
      message,
      type: 'MESSAGE',
      sourceApp: appName,
      refId: String(res.insertedId),
      createdBy: { username, fullName },
    });
    return { status: 201, payload: { message: { ...doc, _id: res.insertedId, id: String(res.insertedId) } } };
  }

  if (method === 'POST' && urlPath === '/api/collab/messages/read') {
    if (body.all) {
      await db
        .collection('atlas_messages')
        .updateMany({ 'to.username': username, read: { $ne: true } }, { $set: { read: true } });
    } else if (body.id && ObjectId.isValid(String(body.id))) {
      await db
        .collection('atlas_messages')
        .updateOne({ _id: new ObjectId(String(body.id)), 'to.username': username }, { $set: { read: true } });
    }
    return { status: 200, payload: { ok: true } };
  }

  if (method === 'POST' && urlPath === '/api/collab/tasks') {
    const title = String(body.title || '').trim();
    const assignedUsername = String(body.assignedToUsername || '').trim().toLowerCase();
    if (!title) {
      return { status: 400, payload: { error: 'El título de la tarea es obligatorio.' } };
    }
    if (!assignedUsername) {
      return { status: 400, payload: { error: 'Selecciona a quién asignarle la tarea.' } };
    }
    const targetUser = await db.collection('atlas_users').findOne({ username: assignedUsername });
    const assignedTo = targetUser
      ? { username: targetUser.username, fullName: targetUser.fullName || targetUser.username }
      : { username: assignedUsername, fullName: assignedUsername };

    const count = await db.collection('atlas_tasks').countDocuments({});
    const taskNumber = `TSK-${new Date().getFullYear()}-${String(count + 1).padStart(4, '0')}`;
    const doc = {
      taskNumber,
      title,
      description: String(body.description || '').trim(),
      priority: String(body.priority || 'MEDIA').toUpperCase(),
      status: 'PENDIENTE',
      dueDate: String(body.dueDate || '').trim(),
      moduloCodigo: String(body.moduloCodigo || '').trim(),
      assignedTo,
      createdBy: { username, fullName },
      sourceApp: appName,
      createdAt: now,
      updatedAt: now,
      completedAt: null,
    };
    const res = await db.collection('atlas_tasks').insertOne(doc);

    await pushNotification(db, {
      recipientUsername: assignedTo.username,
      title: `Nueva tarea asignada (${taskNumber})`,
      message: `${fullName} te asignó: ${title}${doc.dueDate ? ` · Límite: ${doc.dueDate}` : ''}`,
      type: 'TASK',
      sourceApp: appName,
      refId: String(res.insertedId),
      refNumber: taskNumber,
      moduloCodigo: doc.moduloCodigo,
      createdBy: { username, fullName },
    });

    return {
      status: 201,
      payload: { task: { ...doc, _id: res.insertedId, id: String(res.insertedId) } },
    };
  }

  if (method === 'POST' && urlPath.startsWith('/api/collab/tasks/') && urlPath.endsWith('/status')) {
    const id = decodeURIComponent(urlPath.slice('/api/collab/tasks/'.length, -'/status'.length));
    const status = String(body.status || '').toUpperCase();
    if (!['PENDIENTE', 'EN_PROGRESO', 'COMPLETADA'].includes(status)) {
      return { status: 400, payload: { error: 'Estado de tarea inválido.' } };
    }
    const query = ObjectId.isValid(id) ? { _id: new ObjectId(id) } : { taskNumber: id };
    const existing = await db.collection('atlas_tasks').findOne(query);
    if (!existing) {
      return { status: 404, payload: { error: 'Tarea no encontrada.' } };
    }
    const setFields = { status, updatedAt: now };
    if (status === 'COMPLETADA') setFields.completedAt = now;
    await db.collection('atlas_tasks').updateOne({ _id: existing._id }, { $set: setFields });
    const updated = await db.collection('atlas_tasks').findOne({ _id: existing._id });

    const creatorUname = String(existing.createdBy?.username || '').toLowerCase();
    if (creatorUname && creatorUname !== username) {
      await pushNotification(db, {
        recipientUsername: creatorUname,
        title: `Tarea ${existing.taskNumber} → ${status}`,
        message: `${fullName} actualizó "${existing.title}" a ${status}.`,
        type: 'TASK',
        sourceApp: appName,
        refId: String(existing._id),
        refNumber: existing.taskNumber,
        createdBy: { username, fullName },
      });
    }

    return { status: 200, payload: { task: { ...updated, id: String(updated._id) } } };
  }

  return { status: 404, payload: { error: 'Ruta de colaboración no encontrada.' } };
}

export async function handleDeveloperCollabRequest({ req, parsedUrl, user }) {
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
  return processCollabRequest({
    method: req.method || 'GET',
    urlPath: parsedUrl.pathname,
    queryParams,
    body,
    user: resolvedUser,
    defaultApp: 'developer',
  });
}
