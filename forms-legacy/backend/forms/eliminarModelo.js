const { deleteModelFromDb } = require('./dbModelsService.js');
const APIError = require('../../utils/APIError.js');

/**
 * Façade para eliminar la definición de un modelo de MongoDB y caché
 * @param {object} db - Conexión a DB
 * @param {object} datos - { coleccion: '...' }
 * @param {object} userContext - Contexto del usuario
 * @returns {object} { message, refresh }
 */
async function eliminarModeloForm(db, datos = {}, userContext) {
    const coleccion = String(datos.coleccion || '').trim().toLowerCase().replace(/[^a-z0-9_]/g, '');

    if (!coleccion) {
        throw new APIError('Debe especificar la colección del modelo a eliminar.', 400);
    }

    try {
        await deleteModelFromDb(db, coleccion);

        return {
            message: `Modelo de catálogo '${coleccion}' eliminado con éxito de MongoDB y caché.`,
            refresh: true
        };
    } catch (error) {
        console.error('❌ Error en eliminarModeloForm:', error);
        if (error instanceof APIError) throw error;
        throw new APIError(`Fallo al eliminar definición del modelo: ${error.message}`, 500);
    }
}

module.exports = { eliminarModeloForm };
