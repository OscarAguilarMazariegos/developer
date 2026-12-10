const { ObjectId } = require('mongodb');
const { getModelDefinition } = require('./utils.js');
const APIError = require('../../utils/APIError.js');

/**
 * Vincula un catálogo o vista como Herramienta (Tool) dentro de un Proceso / Workflow
 * @param {object} db - Conexión a MongoDB
 * @param {object} params - { coleccion, procesoId, parentField, tituloTool, icono, rolIds }
 * @returns {object} { message, toolId, procesoNombre, success: true }
 */
async function vincularToolAProceso(db, params = {}) {
    const coleccion = String(params.coleccion || '').trim().toLowerCase().replace(/[^a-z0-9_]/g, '');
    const procesoId = params.procesoId;

    if (!coleccion) {
        throw new APIError('El parámetro "coleccion" es obligatorio.', 400);
    }
    if (!procesoId) {
        throw new APIError('Debe seleccionar el Proceso al que desea vincular la herramienta.', 400);
    }

    const { metadata } = getModelDefinition(coleccion);
    const procesosColl = db.collection('procesos');

    // Construir query considerando IDs tipo ObjectId o String (ej: 'wf_reclamos')
    let query = { _id: procesoId };
    if (ObjectId.isValid(procesoId) && String(new ObjectId(procesoId)) === String(procesoId)) {
        query = { $or: [{ _id: new ObjectId(procesoId) }, { _id: procesoId }] };
    }

    const proceso = await procesosColl.findOne(query);
    if (!proceso) {
        throw new APIError(`No se encontró el proceso con ID '${procesoId}'.`, 404);
    }

    const toolId = String(params.toolId || `tool_${coleccion}`).trim();
    const parentField = String(params.parentField || `${coleccion}Id`).trim();
    const tituloTool = String(params.tituloTool || metadata.plural || coleccion).trim();
    let iconoStr = String(params.icono || metadata.icono || 'ti-tools').trim();
    if (!iconoStr.startsWith('ti-')) {
        iconoStr = 'ti-' + iconoStr.replace('ti ti-', '');
    }

    const nuevaHerramienta = {
        id: toolId,
        metodo: 'ListarForm',
        tipo: 'catalogo_dinamico',
        coleccion: coleccion,
        parentField: parentField,
        descripcion: tituloTool,
        icono: iconoStr
    };

    // 1. Actualizar o agregar en herramientasDisponibles
    let herramientas = proceso.herramientasDisponibles || [];
    const indexExistente = herramientas.findIndex(h => (h.id === toolId || (h._id && h._id.toString() === toolId)));
    if (indexExistente !== -1) {
        herramientas[indexExistente] = { ...herramientas[indexExistente], ...nuevaHerramienta };
    } else {
        herramientas.push(nuevaHerramienta);
    }

    // 2. Asignar a los roles del proceso
    let roles = (proceso.roles || []).map(rol => {
        let hList = (rol.herramientas || []).map(h => String(h));
        if (!hList.includes(toolId)) {
            hList.push(toolId);
        }
        return { ...rol, herramientas: hList };
    });

    // 3. Guardar en base de datos
    await procesosColl.updateOne(
        { _id: proceso._id },
        {
            $set: {
                herramientasDisponibles: herramientas,
                roles: roles,
                updatedAt: new Date()
            }
        }
    );

    return {
        message: `¡Herramienta '${tituloTool}' vinculada con éxito al proceso '${proceso.nombre || proceso._id}' con campo padre '${parentField}'!`,
        toolId: toolId,
        procesoNombre: proceso.nombre || proceso._id,
        parentField: parentField,
        success: true
    };
}

module.exports = {
    vincularToolAProceso
};
