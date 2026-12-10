const path = require('path');
const fs = require('fs');
const mongoose = require('mongoose');
const APIError = require('../../utils/APIError.js');

/**
 * Obtiene un valor anidado usando dot-notation (ej. 'identificacion.primerNombre')
 * @param {object} obj - Objeto contenedor
 * @param {string} pathStr - Ruta separada por puntos
 * @returns {*} Valor encontrado o undefined
 */
function getValueByPath(obj, pathStr) {
    if (!obj || !pathStr) return undefined;
    const parts = pathStr.split('.');
    let current = obj;
    for (const part of parts) {
        if (current === undefined || current === null) return undefined;
        current = current[part];
    }
    return current;
}

/**
 * Asigna un valor anidado en un objeto usando dot-notation
 * @param {object} obj - Objeto destino
 * @param {string} pathStr - Ruta separada por puntos
 * @param {*} value - Valor a asignar
 */
function setValueByPath(obj, pathStr, value) {
    if (!obj || !pathStr) return;
    const parts = pathStr.split('.');
    let current = obj;
    for (let i = 0; i < parts.length - 1; i++) {
        const part = parts[i];
        if (!current[part] || typeof current[part] !== 'object') {
            current[part] = {};
        }
        current = current[part];
    }
    current[parts[parts.length - 1]] = value;
}

/**
 * Limpia recursivamente metadatos no reconocidos por Mongoose (como _ui en grupos)
 */
function cleanMongooseSchemaObj(obj) {
    if (typeof obj !== 'object' || obj === null) return obj;
    if (Array.isArray(obj)) return obj.map(cleanMongooseSchemaObj);
    const result = {};
    for (const [k, v] of Object.entries(obj)) {
        if (k === '_ui') continue;
        if (typeof v === 'object' && v !== null && !(v instanceof mongoose.Schema) && typeof v.constructor === 'function' && v.constructor.name === 'Object') {
            result[k] = cleanMongooseSchemaObj(v);
        } else {
            result[k] = v;
        }
    }
    return result;
}

const { getModelFromDbOrCache, modelsCache } = require('./dbModelsService.js');

/**
 * Carga dinámicamente la definición del modelo desde la memoria RAM o BD
 * @param {string} coleccion - Nombre del catálogo o archivo
 * @param {object} db - Conexión opcional a base de datos
 * @returns {object} { Model, schema, metadata, definition }
 */
function getModelDefinition(coleccion, db = null) {
    if (!coleccion || typeof coleccion !== 'string') {
        throw new APIError('Debe especificar el nombre de la colección / catálogo.', 400);
    }

    const cleanName = coleccion.trim().toLowerCase().replace(/[^a-z0-9_]/g, '');
    const isFileMode = (process.env.MODELS_STORAGE_MODE || '').toUpperCase() === 'FILE';

    // 1. Si está en modo FILE, cargar directamente de disco con recarga en caliente
    if (isFileMode) {
        const modelPath = path.join(__dirname, 'modelos', `${cleanName}.js`);
        if (fs.existsSync(modelPath)) {
            try {
                if (require.cache[modelPath]) delete require.cache[modelPath];
                const modelModule = require(modelPath);
                if (modelModule && modelModule.metadata) {
                    const definition = modelModule.definition || (modelModule.schema ? modelModule.schema.obj : {});
                    let Model = modelModule.Model;
                    if (!Model && modelModule.metadata.coleccion) {
                        const colName = modelModule.metadata.coleccion;
                        let schema = modelModule.schema;
                        if (!schema) {
                            const cleanedDef = cleanMongooseSchemaObj(definition);
                            schema = new mongoose.Schema(cleanedDef, { timestamps: true, strict: false });
                        }
                        Model = mongoose.models[colName] || mongoose.model(colName, schema, colName);
                    }
                    const compiled = {
                        Model,
                        schema: modelModule.schema,
                        metadata: modelModule.metadata,
                        definition: definition
                    };
                    modelsCache.set(cleanName, compiled);
                    return compiled;
                }
            } catch (error) {
                console.error(`Error al cargar modelo en archivo '${cleanName}':`, error);
            }
        }
    }

    // 2. Si está en el caché en memoria, retorno inmediato en 0ms
    if (modelsCache.has(cleanName)) {
        return modelsCache.get(cleanName);
    }

    // 3. Fallback síncrono a archivo físico para retrocompatibilidad
    const modelPath = path.join(__dirname, 'modelos', `${cleanName}.js`);
    if (fs.existsSync(modelPath)) {
        try {
            if (require.cache[modelPath]) {
                delete require.cache[modelPath];
            }
            const modelModule = require(modelPath);

            if (modelModule && modelModule.metadata) {
                const definition = modelModule.definition || (modelModule.schema ? modelModule.schema.obj : {});
                let Model = modelModule.Model;

                if (!Model && modelModule.metadata.coleccion) {
                    const colName = modelModule.metadata.coleccion;
                    let schema = modelModule.schema;
                    if (!schema) {
                        const cleanedDef = cleanMongooseSchemaObj(definition);
                        schema = new mongoose.Schema(cleanedDef, { timestamps: true, strict: false });
                    }
                    Model = mongoose.models[colName] || mongoose.model(colName, schema, colName);
                }

                const compiled = {
                    Model,
                    schema: modelModule.schema,
                    metadata: modelModule.metadata,
                    definition: definition
                };
                modelsCache.set(cleanName, compiled);
                return compiled;
            }
        } catch (error) {
            console.error(`Error al cargar modelo en archivo '${cleanName}':`, error);
        }
    }

    throw new APIError(`El catálogo '${cleanName}' no existe o no tiene un modelo configurado.`, 404);
}

/**
 * Extrae y normaliza los campos para renderizar el formulario dinámico,
 * soportando recursivamente subdocumentos / objetos anidados (Group Cards)
 * @param {object} definition - Definición del esquema
 * @param {string} prefix - Prefijo de ruta anidada (ej. 'identificacion')
 * @returns {Array} Array de campos ordenados
 */
function extractFormFields(definition = {}, prefix = '') {
    const fields = [];

    for (const [key, prop] of Object.entries(definition)) {
        if (['_id', '__v', 'createdAt', 'updatedAt', '_ui'].includes(key)) continue;

        const fieldPath = prefix ? `${prefix}.${key}` : key;

        // Comprobación de si es un Subdocumento / Nodo Objeto Anidado
        const isLeafField = prop && (
            prop.type !== undefined ||
            prop === String || prop === Number || prop === Boolean || prop === Date ||
            (prop.ui && prop.ui.component)
        );

        if (!isLeafField && typeof prop === 'object' && prop !== null) {
            // Es un NODO PADRE ANIDADO -> Extraer recursivamente y agrupar en un contenedor
            const groupUi = prop._ui || {};
            const childFields = extractFormFields(prop, fieldPath);
            const groupLabel = groupUi.label || key.charAt(0).toUpperCase() + key.slice(1);
            const groupIcon = groupUi.icon || 'ti ti-folders';
            const groupOrder = groupUi.order !== undefined ? groupUi.order : 50;

            fields.push({
                isGroup: true,
                groupKey: fieldPath,
                groupLabel: groupLabel,
                groupIcon: groupIcon,
                gridCols: groupUi.gridCols || 12,
                order: groupOrder,
                helpText: groupUi.helpText || '',
                childFields: childFields
            });
            continue;
        }

        const ui = (prop && prop.ui) ? prop.ui : {};
        const isRequired = !!(prop && prop.required);
        const defaultValue = (prop && prop.default !== undefined) ? prop.default : '';

        // Determinar tipo de componente
        let component = ui.component;
        if (!component) {
            if (prop && (prop.type === Boolean || prop === Boolean)) {
                component = 'checkbox';
            } else if (prop && (prop.type === Number || prop === Number)) {
                component = 'number';
            } else if (prop && (prop.type === Date || prop === Date)) {
                component = 'date';
            } else if (prop && (prop.enum || Array.isArray(prop.options))) {
                component = 'select';
            } else {
                component = 'text';
            }
        }

        // Determinar opciones de select
        let options = ui.options || [];
        if (options.length === 0 && prop && Array.isArray(prop.enum)) {
            options = prop.enum.map(opt => ({ label: opt, value: opt }));
        }

        fields.push({
            isGroup: false,
            name: fieldPath,
            label: ui.label || key.charAt(0).toUpperCase() + key.slice(1),
            component: component,
            placeholder: ui.placeholder || '',
            helpText: ui.helpText || '',
            required: isRequired,
            default: defaultValue,
            options: options,
            gridCols: ui.gridCols !== undefined ? ui.gridCols : 6,
            order: ui.order !== undefined ? ui.order : 99,
            readonlyOnEdit: !!ui.readonlyOnEdit,
            readonly: !!ui.readonly,
            uppercase: !!(prop && prop.uppercase),
            maxlength: (prop && prop.maxlength) || null,
            min: (prop && prop.min !== undefined) ? prop.min : null,
            max: (prop && prop.max !== undefined) ? prop.max : null,
            format: ui.format || null,
            buttonConfig: ui.buttonConfig || null,
            containerConfig: ui.containerConfig || null,
            parentField: ui.parentField || null,
            extraFilters: ui.extraFilters || null,
            formula: ui.formula || null,
            showIf: ui.showIf || null,
            rollup: ui.rollup || null
        });
    }

    return fields.sort((a, b) => a.order - b.order);
}

/**
 * Extrae las columnas configuradas para la tabla (grid), soportando dot-notation
 * @param {object} definition - Definición del esquema
 * @param {string} prefix - Prefijo para campos anidados
 * @returns {Array} Array de columnas visibles
 */
function extractTableColumns(definition = {}, prefix = '') {
    let columns = [];

    for (const [key, prop] of Object.entries(definition)) {
        if (['_id', '__v', '_ui'].includes(key)) continue;

        const fieldPath = prefix ? `${prefix}.${key}` : key;

        const isLeafField = prop && (
            prop.type !== undefined ||
            prop === String || prop === Number || prop === Boolean || prop === Date ||
            (prop.ui && prop.ui.component)
        );

        if (!isLeafField && typeof prop === 'object' && prop !== null) {
            const nestedCols = extractTableColumns(prop, fieldPath);
            columns = columns.concat(nestedCols);
            continue;
        }

        const ui = (prop && prop.ui) ? prop.ui : {};
        const component = ui.component || '';

        if (['button', 'catalog_container', 'section_header'].includes(component)) {
            continue;
        }

        const isVisible = ui.tableVisible !== undefined ? ui.tableVisible : (prefix ? false : true);

        if (isVisible) {
            columns.push({
                key: fieldPath,
                label: ui.label || key.toUpperCase(),
                order: ui.order !== undefined ? ui.order : 99,
                searchable: !!ui.searchable,
                format: ui.format || null,
                isBoolean: prop && (prop.type === Boolean || prop === Boolean),
                isDate: prop && (prop.type === Date || prop === Date),
                isIcon: key === 'icono' || ui.isIcon
            });
        }
    }

    if (!prefix && !columns.some(c => c.key === 'createdAt')) {
        columns.push({
            key: 'createdAt',
            label: 'CREADO EN',
            order: 900,
            searchable: false,
            isDate: true
        });
    }

    return columns.sort((a, b) => a.order - b.order);
}

module.exports = {
    getValueByPath,
    setValueByPath,
    cleanMongooseSchemaObj,
    getModelDefinition,
    extractFormFields,
    extractTableColumns
};
