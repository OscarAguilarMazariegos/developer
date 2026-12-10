const mongoose = require('mongoose');
const { ObjectId } = mongoose.Types;
const { getModelDefinition } = require('./utils.js');
const APIError = require('../../utils/APIError.js');

/**
 * Convierte snake_case o texto a PascalCase
 */
function toPascalCase(str) {
    return String(str || '')
        .replace(/[^a-zA-Z0-9_]/g, '_')
        .split('_')
        .filter(Boolean)
        .map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
        .join('');
}

/**
 * Publica un catálogo como una opción de menú dinámica (Zero-Code)
 * @param {object} db - Conexión a MongoDB
 * @param {object} params - { coleccion, menuId, menuTitulo }
 * @returns {object} { message, opcionId, menuTitulo, success: true }
 */
async function publicarCatalogoEnMenu(db, params = {}) {
    const coleccion = String(params.coleccion || '').trim().toLowerCase().replace(/[^a-z0-9_]/g, '');
    if (!coleccion) {
        throw new APIError('El parámetro "coleccion" es obligatorio.', 400);
    }

    const { metadata } = getModelDefinition(coleccion);
    const pascal = toPascalCase(coleccion);
    const singular = metadata.singular || pascal;
    const plural = metadata.plural || (pascal + 's');
    const icono = (metadata.icono || 'ti ti-list').replace('ti ti-', '').replace('ti-', '');

    const methodName = `Listar${pascal}`;
    const whitelistColl = db.collection('whitelist');
    const opcionesColl = db.collection('opciones');
    const menusColl = db.collection('menus');

    // 1. Asegurar en Whitelist apuntando al motor dinámico de forms
    const whitelistData = {
        metodo: methodName,
        carpeta: 'forms',
        sourceFile: 'Listar.js',
        descripcion: `Catálogo dinámico de ${plural}`,
        estado: true
    };
    await whitelistColl.updateOne({ metodo: methodName }, { $set: whitelistData }, { upsert: true });

    // 2. Crear o actualizar Opcion
    let menuDoc = null;
    if (params.menuId && ObjectId.isValid(params.menuId)) {
        menuDoc = await menusColl.findOne({ _id: new ObjectId(params.menuId) });
    }
    if (!menuDoc && params.menuTitulo) {
        menuDoc = await menusColl.findOne({ titulo: new RegExp(params.menuTitulo, 'i') });
    }
    if (!menuDoc) {
        menuDoc = await menusColl.findOne({ titulo: /configuración/i }) || await menusColl.findOne({});
    }

    const menuTitulo = menuDoc ? menuDoc.titulo : (params.menuTitulo || 'General');

    const opcionData = {
        titulo: plural,
        opcion: plural,
        descripcion: `Mantenimiento dinámico de ${plural}`,
        icono: icono,
        metodo: methodName,
        sourceFile: 'Listar.js',
        grupo: menuTitulo,
        coleccion: coleccion,
        activo: true,
        updatedAt: new Date()
    };

    let opcionDoc = await opcionesColl.findOne({ metodo: methodName });
    let opcionId;

    if (opcionDoc) {
        await opcionesColl.updateOne({ _id: opcionDoc._id }, { $set: opcionData });
        opcionId = opcionDoc._id;
    } else {
        const insertRes = await opcionesColl.insertOne({
            ...opcionData,
            orden: 50,
            createdAt: new Date()
        });
        opcionId = insertRes.insertedId;
    }

    // 3. Asociar al Menú
    if (menuDoc) {
        let opcionesArr = menuDoc.opciones || [];
        const opStr = opcionesArr.map(id => id.toString());
        if (!opStr.includes(opcionId.toString())) {
            opcionesArr.push(opcionId);
            await menusColl.updateOne(
                { _id: menuDoc._id },
                { $set: { opciones: opcionesArr, updatedAt: new Date() } }
            );
        }
    }

    return {
        message: `¡Opción '${plural}' creada con éxito en el Menú '${menuTitulo}' (Vía Dinámica Zero-Code)!`,
        opcionId: opcionId,
        menuTitulo: menuTitulo,
        methodName: methodName,
        success: true
    };
}

module.exports = {
    publicarCatalogoEnMenu,
    toPascalCase
};
