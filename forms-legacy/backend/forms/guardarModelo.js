const { generateAndSaveModelFile } = require('./modelGenerator.js');
const APIError = require('../../utils/APIError.js');

/**
 * Façade para guardar o actualizar la definición de un modelo de catálogo
 * @param {object} db - Conexión a DB
 * @param {object} datos - Payload con la estructura del modelo
 * @param {object} userContext - Contexto del usuario
 * @returns {object} { message, coleccion, refresh }
 */
async function guardarModeloForm(db, datos = {}, userContext) {
    let payload = datos;

    // Si viene como JSON stringificado dentro de un campo 'schemaPayload'
    if (typeof datos.schemaPayload === 'string') {
        try {
            payload = JSON.parse(datos.schemaPayload);
        } catch (e) {
            throw new APIError('Formato de datos de esquema inválido.', 400);
        }
    }

    if (!payload.coleccion) {
        throw new APIError('El nombre de la colección es obligatorio.', 400);
    }

    try {
        const filePath = await generateAndSaveModelFile(payload, db);

        return {
            message: `¡Catálogo '${payload.plural || payload.coleccion}' guardado en MongoDB y compilado con éxito!`,
            coleccion: payload.coleccion,
            file: filePath,
            refresh: true
        };
    } catch (error) {
        console.error('❌ Error en guardarModeloForm:', error);
        if (error instanceof APIError) throw error;
        throw new APIError(`Fallo al guardar la definición del modelo: ${error.message}`, 500);
    }
}

module.exports = { guardarModeloForm };
