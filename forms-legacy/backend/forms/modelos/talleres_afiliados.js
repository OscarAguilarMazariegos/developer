const mongoose = require('mongoose');
const { cleanMongooseSchemaObj } = require('../utils.js');

/**
 * Modelo de Catálogo Dinámico: Talleres Afiliados
 * Generado automáticamente por el Editor Visual de Modelos
 */
const SchemaDefinition = {
    codigo: {
        type: String,
        required: [true, 'El campo Código es obligatorio'],
        unique: true,
        uppercase: true,
        trim: true,
        ui: {
            label: 'Código',
            component: 'text',
            placeholder: '',
            helpText: '',
            gridCols: 6,
            order: 1,
            tableVisible: true,
            searchable: true,
            readonlyOnEdit: false,
            buttonConfig: {},
            containerConfig: {}
        }
    },
    descripcion: {
        type: String,
        required: [true, 'El campo Descripción es obligatorio'],
        trim: true,
        ui: {
            label: 'Descripción',
            component: 'text',
            placeholder: '',
            helpText: '',
            gridCols: 6,
            order: 2,
            tableVisible: true,
            searchable: true,
            readonlyOnEdit: false,
            buttonConfig: {},
            containerConfig: {}
        }
    },
    region: {
        type: String,
        required: false,
        trim: true,
        ui: {
            label: 'Región',
            component: 'textarea',
            placeholder: '',
            helpText: '',
            gridCols: 6,
            order: 3,
            tableVisible: true,
            searchable: true,
            readonlyOnEdit: false,
            buttonConfig: {},
            containerConfig: {}
        }
    },
    activo: {
        type: Boolean,
        required: false,
        trim: true,
        default: false,
        ui: {
            label: '¿Activo?',
            component: 'switch',
            placeholder: '',
            helpText: '',
            gridCols: 6,
            order: 4,
            tableVisible: true,
            searchable: false,
            readonlyOnEdit: false,
            buttonConfig: {},
            containerConfig: {}
        }
    },
};

const metadata = {
    singular: 'Taller Afiliado',
    plural: 'Talleres Afiliados',
    coleccion: 'talleres_afiliados',
    icono: 'ti ti-tool',
    layoutAgrupacion: 'tabs',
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
