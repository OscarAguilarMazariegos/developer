const path = require('path');
const fs = require('fs');
const { ObjectId } = require('mongoose').Types;
const APIError = require('../../utils/APIError.js');
const { getValueByPath, setValueByPath } = require('./utils.js');

/**
 * Consulta registros paginados para cualquier modelo
 */
async function listarPaginado(Model, page = 1, limit = 10, query = {}, sort = { createdAt: -1 }) {
    const pagina = Math.max(1, parseInt(page, 10) || 1);
    const limite = Math.max(1, parseInt(limit, 10) || 10);
    const skip = (pagina - 1) * limite;

    try {
        const totalRegistros = await Model.countDocuments(query);
        const records = await Model.find(query)
            .sort(sort)
            .skip(skip)
            .limit(limite)
            .lean();

        const totalPaginas = Math.ceil(totalRegistros / limite) || 1;

        return {
            records,
            meta: {
                totalRegistros,
                porPagina: limite,
                paginaActual: pagina,
                totalPaginas,
                tieneSiguiente: pagina < totalPaginas,
                tieneAnterior: pagina > 1
            }
        };
    } catch (error) {
        console.error('❌ Error en listarPaginado genérico:', error);
        throw new APIError(`Fallo al consultar registros: ${error.message}`, 500);
    }
}

/**
 * Obtiene un documento por su ID
 */
async function obtenerPorId(Model, id) {
    if (!id || !ObjectId.isValid(id)) {
        return null;
    }
    return await Model.findById(id).lean();
}

/**
 * Recorre recursivamente la definición para sanear y estructurar los campos
 */
function sanitizePayload(definition, incomingData, currentPrefix = '', payload = {}) {
    for (const [key, prop] of Object.entries(definition)) {
        if (['_id', '__v', 'createdAt', 'updatedAt', '_ui'].includes(key)) continue;

        const pathStr = currentPrefix ? `${currentPrefix}.${key}` : key;

        // Comprobar si es un subdocumento anidado
        const isLeafField = prop && (
            prop.type !== undefined ||
            prop === String || prop === Number || prop === Boolean || prop === Date ||
            (prop.ui && prop.ui.component)
        );

        if (!isLeafField && typeof prop === 'object' && prop !== null) {
            // Recursión sobre el nodo hijo
            sanitizePayload(prop, incomingData, pathStr, payload);
            continue;
        }

        // Ignorar widgets de UI pura
        const comp = prop && prop.ui && prop.ui.component;
        if (['button', 'catalog_container', 'section_header'].includes(comp)) continue;

        // Obtener valor desde incomingData (puede venir plano con dot-notation o en objeto)
        let val = incomingData[pathStr];
        if (val === undefined) {
            val = getValueByPath(incomingData, pathStr);
        }

        // Si viene como array debido a inputs duplicados en FormData, extraer el valor real no vacío
        if (Array.isArray(val)) {
            const filtered = val.filter(v => v !== '' && v !== null && v !== undefined);
            val = filtered.length > 0 ? filtered[filtered.length - 1] : '';
        }

        if (val !== undefined) {
            // Booleano
            if (prop && (prop.type === Boolean || prop === Boolean)) {
                const bVal = val === true || val === 'true' || val === 'on' || val === '1';
                setValueByPath(payload, pathStr, bVal);
            }
            // Número
            else if (prop && (prop.type === Number || prop === Number)) {
                if (val === '' || val === null) {
                    const def = prop.default !== undefined ? prop.default : null;
                    setValueByPath(payload, pathStr, def);
                } else {
                    const num = Number(val);
                    setValueByPath(payload, pathStr, isNaN(num) ? val : num);
                }
            }
            // String
            else if (prop && (prop.type === String || prop === String)) {
                let strVal = String(val);
                // Limpiar comas finales causadas por serializaciones accidentales
                if (strVal.endsWith(',')) strVal = strVal.replace(/,+$/, '');
                if (prop.trim) strVal = strVal.trim();
                if (prop.uppercase) strVal = strVal.toUpperCase();
                setValueByPath(payload, pathStr, strVal);
            }
            // Fecha
            else if (prop && (prop.type === Date || prop === Date)) {
                setValueByPath(payload, pathStr, val ? new Date(val) : null);
            }
            // Otro
            else {
                setValueByPath(payload, pathStr, val);
            }
        } else if (prop && (prop.type === Boolean || prop === Boolean)) {
            setValueByPath(payload, pathStr, false);
        }
    }

    return payload;
}

/**
 * Inserta o actualiza un registro dinámico con soporte nativo de subdocumentos
 */
async function insertarOActualizar(Model, datos, definition = {}) {
    const payload = sanitizePayload(definition, datos);

    // Inyección de campo padre si viene en datos (Relación Maestro-Detalle)
    if (datos.parentField && datos.parentId) {
        payload[datos.parentField] = datos.parentId;
    }

    try {
        let result;
        if (datos._id && ObjectId.isValid(datos._id)) {
            result = await Model.findByIdAndUpdate(
                datos._id,
                { $set: payload },
                { new: true, runValidators: true }
            );
            if (!result) {
                throw new APIError('Registro no encontrado para actualizar.', 404);
            }
        } else {
            const newDoc = new Model(payload);
            result = await newDoc.save();
        }

        return result;
    } catch (error) {
        console.error('❌ Error en insertarOActualizar genérico:', error);
        if (error.code === 11000) {
            const field = Object.keys(error.keyPattern || {})[0] || 'campo';
            throw new APIError(`Ya existe un registro con el mismo valor para el campo '${field}'. Debe ser único.`, 409);
        }
        if (error instanceof APIError) throw error;
        throw new APIError(`Error al guardar el registro: ${error.message}`, 500);
    }
}

/**
 * Elimina un registro por ID
 */
async function eliminarPorId(Model, id) {
    if (!id || !ObjectId.isValid(id)) {
        throw new APIError('ID inválido para eliminación.', 400);
    }

    try {
        const result = await Model.deleteOne({ _id: new ObjectId(id) });
        if (result.deletedCount === 0) {
            throw new APIError('No se encontró el registro para eliminar.', 404);
        }
        return result;
    } catch (error) {
        console.error('❌ Error en eliminarPorId genérico:', error);
        if (error instanceof APIError) throw error;
        throw new APIError(`Fallo al eliminar registro: ${error.message}`, 500);
    }
}

const { listModelsFromDb, getModelFromDbOrCache } = require('./dbModelsService.js');

/**
 * Recalcula automáticamente campos Rollup en el documento Maestro tras inserción/edición/borrado en detalle
 */
async function recalculateMasterRollups(db, childCollection, parentField, parentId) {
    if (!db || !childCollection || !parentField || !parentId) return null;

    let rollupSummary = null;

    try {
        const allModels = await listModelsFromDb(db);
        for (const item of allModels) {
            const masterModelData = await getModelFromDbOrCache(db, item.coleccion);
            if (!masterModelData || !masterModelData.definition) continue;

            const masterCollection = masterModelData.metadata.coleccion || item.coleccion;

            // Buscar si este modelo maestro tiene campos rollup que dependan de childCollection y parentField
            const rollupFields = [];
            for (const [key, prop] of Object.entries(masterModelData.definition)) {
                const ui = prop && prop.ui;
                if (ui && ui.rollup && ui.rollup.collection === childCollection && (!ui.rollup.foreignKey || ui.rollup.foreignKey === parentField)) {
                    rollupFields.push({ fieldName: key, rollup: ui.rollup });
                }
            }

            if (rollupFields.length === 0) continue;

            const updates = {};
            const childCol = db.collection(childCollection);

            for (const item of rollupFields) {
                const op = (item.rollup.operation || 'SUM').toUpperCase();
                const targetField = item.rollup.targetField || 'monto_total';

                // Match tanto por string como por ObjectId
                const matchQuery = {
                    $or: [
                        { [parentField]: parentId },
                        { [parentField]: String(parentId) }
                    ]
                };
                if (ObjectId.isValid(parentId)) {
                    matchQuery.$or.push({ [parentField]: new ObjectId(parentId) });
                }

                let groupAcc = { $sum: { $convert: { input: `$${targetField}`, to: 'double', onError: 0, onNull: 0 } } };
                if (op === 'COUNT') groupAcc = { $sum: 1 };
                else if (op === 'AVG') groupAcc = { $avg: { $convert: { input: `$${targetField}`, to: 'double', onError: 0, onNull: 0 } } };
                else if (op === 'MIN') groupAcc = { $min: { $convert: { input: `$${targetField}`, to: 'double', onError: null, onNull: null } } };
                else if (op === 'MAX') groupAcc = { $max: { $convert: { input: `$${targetField}`, to: 'double', onError: null, onNull: null } } };

                const aggResult = await childCol.aggregate([
                    { $match: matchQuery },
                    { $group: { _id: null, total: groupAcc } }
                ]).toArray();

                const totalVal = (aggResult && aggResult.length > 0 && aggResult[0].total !== null) ? aggResult[0].total : 0;
                updates[item.fieldName] = op === 'COUNT' ? parseInt(totalVal, 10) : Number(Number(totalVal).toFixed(2));
            }

            if (Object.keys(updates).length > 0) {
                const masterQueryOr = [
                    { _id: parentId },
                    { _id: String(parentId) }
                ];
                if (ObjectId.isValid(parentId)) {
                    masterQueryOr.push({ _id: new ObjectId(parentId) });
                }
                await db.collection(masterCollection).updateOne({ $or: masterQueryOr }, { $set: updates });
                console.log(`✅ [Rollup] Actualizado maestro '${masterCollection}' ID ${parentId} con:`, updates);
                rollupSummary = { masterCollection, parentId: String(parentId), updates };
            }
        }
    } catch (error) {
        console.error('⚠️ Error al recalcular Rollups maestro-detalle:', error);
    }
    return rollupSummary;
}

module.exports = {
    listarPaginado,
    obtenerPorId,
    insertarOActualizar,
    eliminarPorId,
    recalculateMasterRollups
};
