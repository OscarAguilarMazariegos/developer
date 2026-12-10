const mongoose = require('mongoose');
const { cleanMongooseSchemaObj } = require('../utils.js');

/**
 * Modelo de Catálogo Dinámico: Parentescos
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
            readonlyOnEdit: true
        }
    },
    descripcion: {
        type: String,
        required: [true, 'El campo Descripción / Nombre del Parentesco es obligatorio'],
        trim: true,
        ui: {
            label: 'Descripción / Nombre del Parentesco',
            component: 'text',
            placeholder: '',
            helpText: '',
            gridCols: 6,
            order: 2,
            tableVisible: true,
            searchable: true,
            readonlyOnEdit: false
        }
    },
    prueba: {
        type: Number,
        required: false,
        trim: true,
        ui: {
            label: 'Prueba',
            component: 'number',
            placeholder: '',
            helpText: '',
            gridCols: 6,
            order: 3,
            tableVisible: true,
            searchable: false,
            readonlyOnEdit: false
        }
    },
    permiteBeneficiario: {
        type: Boolean,
        required: false,
        trim: true,
        default: false,
        ui: {
            label: '¿Aplica para Beneficiario de Póliza?',
            component: 'switch',
            placeholder: '',
            helpText: '',
            gridCols: 6,
            order: 4,
            tableVisible: true,
            searchable: false,
            readonlyOnEdit: false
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
            order: 5,
            tableVisible: true,
            searchable: false,
            readonlyOnEdit: false
        }
    },
};

const metadata = {
    singular: 'Parentesco',
    plural: 'Parentescos',
    coleccion: 'parentescos',
    icono: 'ti ti-users-group',
    layoutAgrupacion: 'cards',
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
