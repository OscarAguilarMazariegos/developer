const mongoose = require('mongoose');

const SchemaDefinition = {
    codigo: {
        type: String,
        required: [true, 'El código es obligatorio'],
        unique: true,
        trim: true,
        uppercase: true,
        maxlength: 10,
        ui: {
            label: 'Código',
            component: 'text',
            placeholder: 'Ej: DPI, PAS, NIT',
            helpText: 'Identificador corto en mayúsculas (máx 10 caracteres).',
            gridCols: 6,
            order: 1,
            tableVisible: true,
            searchable: true,
            readonlyOnEdit: true
        }
    },
    descripcion: {
        type: String,
        required: [true, 'La descripción es obligatoria'],
        trim: true,
        ui: {
            label: 'Descripción del Documento',
            component: 'text',
            placeholder: 'Ej: Documento Personal de Identificación',
            helpText: 'Nombre completo y descriptivo.',
            gridCols: 6,
            order: 2,
            tableVisible: true,
            searchable: true
        }
    },
    mascara: {
        type: String,
        trim: true,
        ui: {
            label: 'Máscara o Formato',
            component: 'text',
            placeholder: 'Ej: #### ##### ####',
            helpText: 'Patrón visual opcional para validación de formato.',
            gridCols: 6,
            order: 3,
            tableVisible: true
        }
    },
    activo: {
        type: Boolean,
        default: true,
        ui: {
            label: '¿Catálogo Activo?',
            component: 'switch',
            gridCols: 6,
            order: 4,
            tableVisible: true
        }
    }
};

const metadata = {
    singular: 'Tipo de Documento',
    plural: 'Tipos de Documento',
    coleccion: 'tipos_documento',
    icono: 'ti ti-id',
    defaultSort: { descripcion: 1 }
};

const schema = new mongoose.Schema(SchemaDefinition, { timestamps: true });
const Model = mongoose.models[metadata.coleccion] || mongoose.model(metadata.coleccion, schema);

module.exports = {
    Model,
    schema,
    metadata,
    definition: SchemaDefinition
};
