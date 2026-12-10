const fs = require('fs');
const path = require('path');
const APIError = require('../../utils/APIError.js');
const { saveModelToDb, listModelsFromDb, deleteModelFromDb } = require('./dbModelsService.js');

/**
 * Genera el código JavaScript para un modelo de catálogo y lo guarda en MongoDB y forms/modelos/
 * @param {object} payload - { coleccion, singular, plural, icono, fields: [...] }
 * @param {object} db - Conexión opcional a base de datos
 * @returns {string} Ruta absoluta del archivo creado
 */
async function generateAndSaveModelFile(payload, db = null) {
    if (!payload.coleccion) {
        throw new APIError('El nombre de la colección es obligatorio.', 400);
    }
    if (!payload.singular || !payload.plural) {
        throw new APIError('Los nombres singular y plural son obligatorios.', 400);
    }
    if (!payload.fields || !Array.isArray(payload.fields) || payload.fields.length === 0) {
        throw new APIError('Debe definir al menos un campo para el modelo.', 400);
    }

    const coleccion = String(payload.coleccion).trim().toLowerCase().replace(/[^a-z0-9_]/g, '');
    const singular = String(payload.singular).trim();
    const plural = String(payload.plural).trim();
    const icono = String(payload.icono || 'ti ti-list').trim();

    let schemaFieldsCode = '';

    payload.fields.forEach((field, index) => {
        const fieldKey = String(field.name || '').trim().replace(/[^a-zA-Z0-9_]/g, '');
        if (!fieldKey) return;

        const label = String(field.label || fieldKey).trim();
        const component = String(field.component || 'text').trim();
        const placeholder = String(field.placeholder || '').trim();
        const helpText = String(field.helpText || '').trim();
        const isRequired = field.required === true || field.required === 'true';
        const isUnique = field.unique === true || field.unique === 'true';
        const isUppercase = field.uppercase === true || field.uppercase === 'true';
        const isSearchable = field.searchable === true || field.searchable === 'true';
        const isTableVisible = field.tableVisible !== false && field.tableVisible !== 'false';
        const isReadonlyOnEdit = field.readonlyOnEdit === true || field.readonlyOnEdit === 'true';
        const gridCols = parseInt(field.gridCols, 10) || 6;
        const order = parseInt(field.order, 10) || (index + 1);

        // Mapeo a tipo Mongoose
        let mongooseType = 'String';
        let defaultVal = null;

        if (component === 'checkbox' || component === 'switch') {
            mongooseType = 'Boolean';
            defaultVal = field.default === true || field.default === 'true' ? 'true' : 'false';
        } else if (component === 'number' || component === 'currency') {
            mongooseType = 'Number';
            if (field.default !== undefined && field.default !== '') {
                defaultVal = Number(field.default);
            }
        } else if (component === 'date') {
            mongooseType = 'Date';
        } else if (['button', 'catalog_container', 'section_header'].includes(component)) {
            // Componentes virtuales de UI no necesariamente persisten datos directos
            mongooseType = 'mongoose.Schema.Types.Mixed';
        }

        // Opciones de select
        let optionsArrayCode = '[]';
        if (component === 'select' && field.options) {
            let opts = [];
            if (typeof field.options === 'string') {
                opts = field.options.split(',').map(o => o.trim()).filter(Boolean).map(o => ({ label: o, value: o }));
            } else if (Array.isArray(field.options)) {
                opts = field.options;
            }
            optionsArrayCode = JSON.stringify(opts, null, 16);
        }

        // Configuración avanzada de Botón, Contenedor o Maestro-Detalle
        let advancedConfigCode = '';
        if (field.buttonConfig) {
            advancedConfigCode += `,\n            buttonConfig: ${JSON.stringify(field.buttonConfig, null, 16)}`;
        }
        if (field.containerConfig) {
            advancedConfigCode += `,\n            containerConfig: ${JSON.stringify(field.containerConfig, null, 16)}`;
        }
        if (field.parentField) {
            advancedConfigCode += `,\n            parentField: '${field.parentField}'`;
        }
        if (field.extraFilters) {
            advancedConfigCode += `,\n            extraFilters: ${JSON.stringify(field.extraFilters, null, 16)}`;
        }
        if (field.formula) {
            advancedConfigCode += `,\n            formula: '${String(field.formula).replace(/'/g, "\\'")}'`;
        }
        if (field.showIf) {
            advancedConfigCode += `,\n            showIf: '${String(field.showIf).replace(/'/g, "\\'")}'`;
        }
        if (field.rollup) {
            advancedConfigCode += `,\n            rollup: ${JSON.stringify(field.rollup, null, 16)}`;
        }

        schemaFieldsCode += `
    ${fieldKey}: {
        type: ${mongooseType},
        required: ${isRequired ? `[true, 'El campo ${label} es obligatorio']` : 'false'},${isUnique ? '\n        unique: true,' : ''}${isUppercase ? '\n        uppercase: true,' : ''}
        trim: true,${defaultVal !== null ? `\n        default: ${defaultVal},` : ''}
        ui: {
            label: '${label.replace(/'/g, "\\'")}',
            component: '${component}',
            placeholder: '${placeholder.replace(/'/g, "\\'")}',
            helpText: '${helpText.replace(/'/g, "\\'")}',
            gridCols: ${gridCols},
            order: ${order},
            tableVisible: ${isTableVisible},
            searchable: ${isSearchable},
            readonlyOnEdit: ${isReadonlyOnEdit}${component === 'select' ? `,\n            options: ${optionsArrayCode}` : ''}${advancedConfigCode}
        }
    },`;
    });

    const fileContent = `const mongoose = require('mongoose');
const { cleanMongooseSchemaObj } = require('../utils.js');

/**
 * Modelo de Catálogo Dinámico: ${plural}
 * Generado automáticamente por el Editor Visual de Modelos
 */
const SchemaDefinition = {${schemaFieldsCode}
};

const metadata = {
    singular: '${singular.replace(/'/g, "\\'")}',
    plural: '${plural.replace(/'/g, "\\'")}',
    coleccion: '${coleccion}',
    icono: '${icono.replace(/'/g, "\\'")}',
    layoutAgrupacion: '${payload.layoutAgrupacion || 'cards'}',
    defaultSort: { createdAt: -1 }
};

const schema = new mongoose.Schema(cleanMongooseSchemaObj(SchemaDefinition), { timestamps: true, strict: false });
const Model = mongoose.models[metadata.coleccion] || mongoose.model(metadata.coleccion, schema, metadata.coleccion);

module.exports = {
    Model,
    schema,
    metadata,
    definition: SchemaDefinition
};
`;

    // Guardar en MongoDB Atlas si se proporciona conexión
    if (db) {
        try {
            await saveModelToDb(db, payload);
        } catch (dbErr) {
            console.error('Error al guardar modelo en MongoDB:', dbErr.message);
        }
    }

    const targetPath = path.join(__dirname, 'modelos', `${coleccion}.js`);
    try {
        fs.writeFileSync(targetPath, fileContent, 'utf8');
        if (require.cache[targetPath]) {
            delete require.cache[targetPath];
        }
    } catch (fsErr) {
        console.warn('No se pudo escribir archivo físico de respaldo:', fsErr.message);
    }

    return targetPath;
}

/**
 * Obtiene la lista de todos los modelos existentes desde MongoDB y memoria
 * @param {object} db - Conexión opcional a base de datos
 * @returns {Promise<Array>} Array de metadatos de cada modelo
 */
async function listExistingModels(db = null) {
    return await listModelsFromDb(db);
}

module.exports = {
    generateAndSaveModelFile,
    listExistingModels,
    deleteModelFromDb
};
