const { getModelDefinition } = require('./utils.js');
const { insertarOActualizar, recalculateMasterRollups } = require('./service.js');
const APIError = require('../../utils/APIError.js');

/**
 * Façade para insertar o actualizar un registro en cualquier catálogo dinámico
 * @param {object} db - Conexión a DB
 * @param {object} datos - Payload del formulario enviado
 * @param {object} userContext - Contexto del usuario
 * @returns {object} { message, id, refresh }
 */
async function InsertForm(db, datos = {}, userContext) {
    const coleccion = datos.coleccion || datos.model;
    if (!coleccion) {
        throw new APIError('Debe especificar el parámetro "coleccion" para guardar el registro.', 400);
    }

    try {
        const { Model, metadata, definition } = getModelDefinition(coleccion);
        const singular = metadata.singular || 'Registro';

        // Validar campos requeridos en la definición
        for (const [key, prop] of Object.entries(definition)) {
            const comp = prop.ui && prop.ui.component;
            if (['button', 'catalog_container', 'section_header', 'switch', 'checkbox'].includes(comp) || prop.type === Boolean || prop === Boolean || prop.ui?.formula || prop.ui?.rollup) {
                continue;
            }
            if (prop.required && (datos[key] === undefined || datos[key] === null || String(datos[key]).trim() === '')) {
                const label = (prop.ui && prop.ui.label) || key;
                throw new APIError(`El campo '${label}' es obligatorio.`, 400);
            }
        }

        const result = await insertarOActualizar(Model, datos, definition);

        let masterUpdates = null;
        const pField = datos.parentField;
        const pId = datos.parentId;

        if (pField && pId) {
            masterUpdates = await recalculateMasterRollups(db, coleccion, pField, pId);
        }

        // También inspeccionar el documento guardado para cualquier FK que termine en Id
        if (result) {
            const docObj = typeof result.toObject === 'function' ? result.toObject() : result;
            for (const [k, v] of Object.entries(docObj)) {
                if (k.endsWith('Id') && v && k !== '_id') {
                    const up = await recalculateMasterRollups(db, coleccion, k, v);
                    if (up) masterUpdates = up;
                }
            }
        }

        return {
            message: `${singular} guardado con éxito.`,
            id: result._id,
            refresh: true,
            masterUpdates
        };
    } catch (error) {
        console.error(`❌ Error en Façade InsertForm (${coleccion}):`, error);
        if (error instanceof APIError) throw error;
        throw new APIError(`Fallo al guardar en el catálogo '${coleccion}': ${error.message}`, 500);
    }
}

module.exports = { InsertForm };
