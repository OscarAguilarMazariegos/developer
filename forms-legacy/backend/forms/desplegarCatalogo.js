const { generarScaffoldingCompleto } = require('./scaffoldingService.js');
const { publicarCatalogoEnMenu } = require('./publicarMenu.js');
const { vincularToolAProceso } = require('./vincularToolProceso.js');
const APIError = require('../../utils/APIError.js');

/**
 * Obtiene la lista de menús y procesos existentes para poblar los selectores del modal de despliegue
 * @param {object} db - Conexión a MongoDB
 * @param {object} datos - Payload
 * @param {object} userContext - Contexto del usuario
 * @returns {object} { menus: Array, procesos: Array }
 */
async function obtenerContextoDespliegue(db, datos = {}, userContext) {
    try {
        const menusColl = db.collection('menus');
        const procesosColl = db.collection('procesos');

        const [menusDocs, procesosDocs] = await Promise.all([
            menusColl.find({}, { projection: { _id: 1, titulo: 1, roles: 1 } }).toArray(),
            procesosColl.find({}, { projection: { _id: 1, nombre: 1, descripcion: 1 } }).toArray()
        ]);

        const menus = menusDocs.map(m => ({
            id: m._id.toString(),
            titulo: m.titulo
        }));

        const procesos = procesosDocs.map(p => ({
            id: p._id.toString(),
            nombre: p.nombre || p._id.toString(),
            descripcion: p.descripcion || ''
        }));

        return {
            menus,
            procesos
        };
    } catch (error) {
        console.error('❌ Error en obtenerContextoDespliegue:', error);
        throw new APIError(`Fallo al obtener contexto de menús y procesos: ${error.message}`, 500);
    }
}

/**
 * Façade central para ejecutar el despliegue en cualquiera de sus 3 modalidades
 * @param {object} db - Conexión a MongoDB
 * @param {object} datos - { modo: 'scaffolding' | 'menu_dinamico' | 'tool_proceso', coleccion, ... }
 * @param {object} userContext - Contexto del usuario
 */
async function desplegarCatalogo(db, datos = {}, userContext) {
    const modo = datos.modo;
    const coleccion = datos.coleccion;

    if (!modo) {
        throw new APIError('Debe especificar el parámetro "modo" (scaffolding, menu_dinamico o tool_proceso).', 400);
    }
    if (!coleccion) {
        throw new APIError('Debe especificar la "coleccion" a desplegar.', 400);
    }

    try {
        let result;
        if (modo === 'scaffolding') {
            result = await generarScaffoldingCompleto(db, datos);
        } else if (modo === 'menu_dinamico') {
            result = await publicarCatalogoEnMenu(db, datos);
        } else if (modo === 'tool_proceso') {
            result = await vincularToolAProceso(db, datos);
        } else {
            throw new APIError(`Modo de despliegue no soportado: '${modo}'.`, 400);
        }

        return result;
    } catch (error) {
        console.error(`❌ Error en desplegarCatalogo (modo: ${modo}, coleccion: ${coleccion}):`, error);
        if (error instanceof APIError) throw error;
        throw new APIError(`Fallo en el despliegue del catálogo: ${error.message}`, 500);
    }
}

module.exports = {
    obtenerContextoDespliegue,
    desplegarCatalogo
};
