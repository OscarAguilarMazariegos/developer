const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');
const APIError = require('../../utils/APIError.js');

/**
 * Caché en memoria RAM de modelos dinámicos compilados
 * Mapa: coleccion -> { Model, schema, metadata, definition, fields, rawDoc }
 */
const modelsCache = new Map();
let isCacheInitialized = false;

/**
 * Convierte un tipo en string o constructor a tipo Mongoose Schema Type
 */
function resolveMongooseType(typeStr) {
    if (!typeStr) return mongoose.Schema.Types.Mixed;
    if (typeStr === String || typeStr === 'String' || typeStr === 'text' || typeStr === 'select' || typeStr === 'textarea' || typeStr === 'phone' || typeStr === 'email') return String;
    if (typeStr === Number || typeStr === 'Number' || typeStr === 'number' || typeStr === 'currency') return Number;
    if (typeStr === Boolean || typeStr === 'Boolean' || typeStr === 'switch' || typeStr === 'checkbox') return Boolean;
    if (typeStr === Date || typeStr === 'Date' || typeStr === 'date') return Date;
    return mongoose.Schema.Types.Mixed;
}

/**
 * Compila un SchemaDefinition y Mongoose Model a partir de la lista de campos almacenada en BD
 */
function compileMongooseModelFromDefinition(doc) {
    if (!doc || !doc.coleccion) return null;

    const colName = doc.coleccion;
    const fields = doc.fields || [];
    const schemaObj = {};
    const definitionObj = {};

    fields.forEach(f => {
        const fieldKey = f.name;
        if (!fieldKey || fieldKey === '_id' || fieldKey === '__v') return;

        const mType = resolveMongooseType(f.type || f.component);
        const isReq = !!f.required;
        const isUniq = !!f.unique;
        const isUpper = !!f.uppercase;
        const isTrim = f.trim !== false;
        const defVal = f.default !== undefined ? f.default : undefined;

        const fieldProp = {
            type: mType,
            required: isReq ? [true, `El campo ${f.label || fieldKey} es obligatorio`] : false,
            trim: isTrim,
            ui: {
                label: f.label || fieldKey,
                component: f.component || 'text',
                placeholder: f.placeholder || '',
                helpText: f.helpText || '',
                gridCols: f.gridCols !== undefined ? f.gridCols : 6,
                order: f.order !== undefined ? f.order : 1,
                tableVisible: f.tableVisible !== false,
                searchable: !!f.searchable,
                readonlyOnEdit: !!f.readonlyOnEdit,
                options: f.options || [],
                buttonConfig: f.buttonConfig || undefined,
                containerConfig: f.containerConfig || undefined,
                parentField: f.parentField || undefined,
                extraFilters: f.extraFilters || undefined,
                formula: f.formula || undefined,
                showIf: f.showIf || undefined,
                rollup: f.rollup || undefined
            }
        };

        if (isUniq) fieldProp.unique = true;
        if (isUpper) fieldProp.uppercase = true;
        if (defVal !== undefined) fieldProp.default = defVal;

        definitionObj[fieldKey] = fieldProp;

        // Limpiar para Mongoose schema
        const cleanProp = { ...fieldProp };
        delete cleanProp.ui;
        schemaObj[fieldKey] = cleanProp;
    });

    const metadata = {
        singular: doc.singular || colName,
        plural: doc.plural || colName,
        coleccion: colName,
        icono: doc.icono || 'ti ti-list',
        layoutAgrupacion: doc.layoutAgrupacion || 'cards',
        defaultSort: doc.defaultSort || { createdAt: -1 },
        version: doc.version || 1
    };

    let schema;
    if (mongoose.models[colName]) {
        schema = mongoose.models[colName].schema;
    } else {
        schema = new mongoose.Schema(schemaObj, { timestamps: true, strict: false });
    }

    const Model = mongoose.models[colName] || mongoose.model(colName, schema, colName);

    return {
        Model,
        schema,
        metadata,
        definition: definitionObj,
        fields: fields,
        rawDoc: doc
    };
}

/**
 * Inicializa o refresca el caché en memoria cargando todos los modelos de MongoDB
 */
async function initModelsCache(db) {
    if (!db) return;
    try {
        const col = db.collection('model_definitions');
        const docs = await col.find({ activo: { $ne: false } }).toArray();

        modelsCache.clear();

        for (const doc of docs) {
            const compiled = compileMongooseModelFromDefinition(doc);
            if (compiled) {
                modelsCache.set(doc.coleccion, compiled);
            }
        }

        isCacheInitialized = true;
        console.log(`✅ [dbModelsService] ${modelsCache.size} modelos dinámicos cargados en memoria RAM.`);
    } catch (error) {
        console.error('⚠️ Error al inicializar caché de modelos:', error.message);
    }
}

/**
 * Obtiene el modo de persistencia configurado (HYBRID, MONGO o FILE)
 */
function getStorageMode() {
    return (process.env.MODELS_STORAGE_MODE || 'HYBRID').toUpperCase();
}

/**
 * Obtiene la definición y el Mongoose Model de un catálogo (desde caché, MongoDB o archivo según configuración)
 */
async function getModelFromDbOrCache(db, colName) {
    if (!colName) throw new APIError('Nombre de colección requerido.', 400);
    const cleanName = colName.trim().toLowerCase().replace(/[^a-z0-9_]/g, '');
    const mode = getStorageMode();

    // Si el modo es FILE (Prioridad archivos físicos)
    if (mode === 'FILE') {
        const filePath = path.join(__dirname, 'modelos', `${cleanName}.js`);
        if (fs.existsSync(filePath)) {
            try {
                if (require.cache[filePath]) delete require.cache[filePath];
                const mod = require(filePath);
                if (mod && mod.metadata) {
                    const definition = mod.definition || (mod.schema ? mod.schema.obj : {});
                    let Model = mod.Model;
                    if (!Model && mod.metadata.coleccion) {
                        const cName = mod.metadata.coleccion;
                        let schema = mod.schema || new mongoose.Schema(definition, { timestamps: true, strict: false });
                        Model = mongoose.models[cName] || mongoose.model(cName, schema, cName);
                    }
                    const compiled = {
                        Model,
                        schema: mod.schema,
                        metadata: mod.metadata,
                        definition: definition,
                        fields: Object.entries(definition).map(([k, p]) => ({ name: k, label: p.ui?.label || k, component: p.ui?.component || 'text', ...p.ui }))
                    };
                    modelsCache.set(cleanName, compiled);
                    return compiled;
                }
            } catch (e) {
                console.error(`Error al cargar modelo en archivo '${cleanName}':`, e);
            }
        }
    }

    // 1. Si está en caché, retorno inmediato en 0ms
    if (modelsCache.has(cleanName)) {
        return modelsCache.get(cleanName);
    }

    // 2. Si hay conexión a DB y no es modo estricto FILE, consultar MongoDB
    if (db && mode !== 'FILE') {
        try {
            const col = db.collection('model_definitions');
            const doc = await col.findOne({ coleccion: cleanName, activo: { $ne: false } });
            if (doc) {
                const compiled = compileMongooseModelFromDefinition(doc);
                if (compiled) {
                    modelsCache.set(cleanName, compiled);
                    return compiled;
                }
            }
        } catch (e) {
            console.error(`Error al consultar modelo '${cleanName}' en MongoDB:`, e.message);
        }
    }

    // 3. Fallback a archivo físico en disco (retrocompatibilidad)
    const filePath = path.join(__dirname, 'modelos', `${cleanName}.js`);
    if (fs.existsSync(filePath)) {
        try {
            if (require.cache[filePath]) delete require.cache[filePath];
            const mod = require(filePath);
            if (mod && mod.metadata) {
                const definition = mod.definition || (mod.schema ? mod.schema.obj : {});
                let Model = mod.Model;
                if (!Model && mod.metadata.coleccion) {
                    const cName = mod.metadata.coleccion;
                    let schema = mod.schema || new mongoose.Schema(definition, { timestamps: true, strict: false });
                    Model = mongoose.models[cName] || mongoose.model(cName, schema, cName);
                }
                const compiled = {
                    Model,
                    schema: mod.schema,
                    metadata: mod.metadata,
                    definition: definition,
                    fields: Object.entries(definition).map(([k, p]) => ({ name: k, label: p.ui?.label || k, component: p.ui?.component || 'text', ...p.ui }))
                };
                modelsCache.set(cleanName, compiled);
                return compiled;
            }
        } catch (e) {
            console.error(`Error al cargar modelo en fallback de archivo '${cleanName}':`, e);
        }
    }

    throw new APIError(`El catálogo '${cleanName}' no existe ni en MongoDB ni en archivos locales.`, 404);
}

/**
 * Guarda o actualiza (upsert) un modelo en la colección model_definitions de MongoDB
 */
async function saveModelToDb(db, payload) {
    if (!db) throw new APIError('Conexión a base de datos requerida para guardar modelo.', 500);
    if (!payload || !payload.coleccion) throw new APIError('Datos incompletos del modelo.', 400);

    const cleanName = payload.coleccion.trim().toLowerCase().replace(/[^a-z0-9_]/g, '');

    const docToSave = {
        coleccion: cleanName,
        singular: payload.singular || cleanName,
        plural: payload.plural || cleanName,
        icono: payload.icono || 'ti ti-list',
        layoutAgrupacion: payload.layoutAgrupacion || 'cards',
        fields: payload.fields || [],
        activo: true,
        updatedAt: new Date()
    };

    const col = db.collection('model_definitions');
    const existing = await col.findOne({ coleccion: cleanName });

    if (existing) {
        // Guardar snapshot de la versión previa en historial
        try {
            await db.collection('model_versions_history').insertOne({
                coleccion: cleanName,
                version: existing.version || 1,
                singular: existing.singular,
                plural: existing.plural,
                icono: existing.icono,
                layoutAgrupacion: existing.layoutAgrupacion,
                fields: existing.fields,
                savedAt: existing.updatedAt || new Date(),
                archivedAt: new Date()
            });
        } catch(histErr) {
            console.warn('No se pudo guardar snapshot histórico:', histErr.message);
        }

        docToSave.version = (existing.version || 1) + 1;
        await col.updateOne({ _id: existing._id }, { $set: docToSave });
    } else {
        docToSave.version = 1;
        docToSave.createdAt = new Date();
        await col.insertOne(docToSave);
    }

    // Invalida y re-compila en memoria RAM
    const compiled = compileMongooseModelFromDefinition(docToSave);
    if (compiled) {
        modelsCache.set(cleanName, compiled);
    }

    console.log(`✅ [dbModelsService] Modelo '${cleanName}' guardado en MongoDB y actualizado en memoria.`);
    return docToSave;
}

/**
 * Lista todos los modelos disponibles en MongoDB (con fallback a archivos)
 */
async function listModelsFromDb(db) {
    let list = [];
    const seenCollections = new Set();

    // 1. Desde MongoDB si hay conexión
    if (db) {
        try {
            const col = db.collection('model_definitions');
            const docs = await col.find({ activo: { $ne: false } }).sort({ plural: 1 }).toArray();
            for (const doc of docs) {
                seenCollections.add(doc.coleccion);
                list.push({
                    coleccion: doc.coleccion,
                    singular: doc.singular,
                    plural: doc.plural,
                    icono: doc.icono || 'ti ti-list',
                    layoutAgrupacion: doc.layoutAgrupacion || 'cards',
                    fieldsCount: (doc.fields || []).length,
                    version: doc.version || 1,
                    source: 'mongo',
                    definition: doc.fields || []
                });
            }
        } catch (e) {
            console.error('Error al listar modelos desde MongoDB:', e.message);
        }
    }

    // 2. Complementar con los que estén en memoria
    for (const [colName, compiled] of modelsCache.entries()) {
        if (!seenCollections.has(colName)) {
            seenCollections.add(colName);
            list.push({
                coleccion: colName,
                singular: compiled.metadata.singular,
                plural: compiled.metadata.plural,
                icono: compiled.metadata.icono || 'ti ti-list',
                layoutAgrupacion: compiled.metadata.layoutAgrupacion || 'cards',
                fieldsCount: (compiled.fields || []).length,
                source: 'cache',
                definition: compiled.fields || []
            });
        }
    }

    // 3. Fallback a archivos locales si la lista está vacía
    if (list.length === 0) {
        const modelosDir = path.join(__dirname, 'modelos');
        if (fs.existsSync(modelosDir)) {
            const files = fs.readdirSync(modelosDir).filter(f => f.endsWith('.js'));
            for (const file of files) {
                const filePath = path.join(modelosDir, file);
                try {
                    const mod = require(filePath);
                    if (mod && mod.metadata) {
                        const colName = mod.metadata.coleccion || file.replace('.js', '');
                        if (!seenCollections.has(colName)) {
                            seenCollections.add(colName);
                            list.push({
                                coleccion: colName,
                                singular: mod.metadata.singular,
                                plural: mod.metadata.plural,
                                icono: mod.metadata.icono || 'ti ti-list',
                                layoutAgrupacion: mod.metadata.layoutAgrupacion || 'cards',
                                fieldsCount: Object.keys(mod.definition || {}).length,
                                source: 'file'
                            });
                        }
                    }
                } catch (e) {}
            }
        }
    }

    return list.sort((a, b) => (a.plural || a.coleccion).localeCompare(b.plural || b.coleccion));
}

/**
 * Elimina o desactiva un modelo de MongoDB
 */
async function deleteModelFromDb(db, colName) {
    if (!colName) throw new APIError('Nombre de colección requerido.', 400);
    const cleanName = colName.trim().toLowerCase().replace(/[^a-z0-9_]/g, '');

    modelsCache.delete(cleanName);

    if (db) {
        const col = db.collection('model_definitions');
        await col.deleteOne({ coleccion: cleanName });
    }

    // Opcional: borrar archivo físico si existiera
    const filePath = path.join(__dirname, 'modelos', `${cleanName}.js`);
    if (fs.existsSync(filePath)) {
        try { fs.unlinkSync(filePath); } catch (e) {}
    }

    return { message: `Modelo '${cleanName}' eliminado con éxito.` };
}

module.exports = {
    modelsCache,
    initModelsCache,
    getModelFromDbOrCache,
    saveModelToDb,
    listModelsFromDb,
    deleteModelFromDb,
    compileMongooseModelFromDefinition
};
