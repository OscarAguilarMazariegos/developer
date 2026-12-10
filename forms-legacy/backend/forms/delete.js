const { getModelDefinition } = require('./utils.js');
const { eliminarPorId, recalculateMasterRollups } = require('./service.js');
const APIError = require('../../utils/APIError.js');

/**
 * Façade para eliminar un registro en cualquier catálogo dinámico
 * @param {object} db - Conexión a DB
 * @param {object} datos - { coleccion: '...', _id: '...' }
 * @param {object} userContext - Contexto del usuario
 * @returns {object} { message, id, refresh }
 */
async function deleteForm(db, datos = {}, userContext) {
    const coleccion = datos.coleccion || datos.model;
    const id = datos._id;

    if (!coleccion) {
        throw new APIError('Debe especificar el parámetro "coleccion" para eliminar el registro.', 400);
    }
    if (!id) {
        throw new APIError('Debe especificar el ID del registro a eliminar.', 400);
    }

    try {
        const { Model, metadata } = getModelDefinition(coleccion);
        const singular = metadata.singular || 'Registro';

        const doc = await Model.findById(id).lean();
        await eliminarPorId(Model, id);

        let masterUpdates = null;
        if (doc) {
            for (const [k, v] of Object.entries(doc)) {
                if (k.endsWith('Id') && v && k !== '_id') {
                    const up = await recalculateMasterRollups(db, coleccion, k, v);
                    if (up) masterUpdates = up;
                }
            }
        }

        return {
            message: `${singular} eliminado con éxito.`,
            id: id,
            refresh: true,
            masterUpdates
        };
    } catch (error) {
        console.error(`❌ Error en Façade deleteForm (${coleccion}):`, error);
        if (error instanceof APIError) throw error;
        throw new APIError(`Fallo al eliminar en el catálogo '${coleccion}': ${error.message}`, 500);
    }
}

module.exports = { deleteForm };
