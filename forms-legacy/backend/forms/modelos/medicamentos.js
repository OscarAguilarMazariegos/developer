const mongoose = require('mongoose');
const { cleanMongooseSchemaObj } = require('../utils.js');

/**
 * Modelo de Catálogo Dinámico: Medicamentos
 * Generado automáticamente por el Editor Visual de Modelos
 */
const SchemaDefinition = {
    header_basico: {
        type: mongoose.Schema.Types.Mixed,
        required: false,
        trim: true,
        ui: {
            label: 'Información Básica del Medicamento',
            component: 'section_header',
            placeholder: '',
            helpText: '',
            gridCols: 12,
            order: 1,
            tableVisible: true,
            searchable: false,
            readonlyOnEdit: false,
            buttonConfig: {},
            containerConfig: {}
        }
    },
    nombre_comercial: {
        type: String,
        required: [true, 'El campo Nombre Comercial es obligatorio'],
        uppercase: true,
        trim: true,
        ui: {
            label: 'Nombre Comercial',
            component: 'text',
            placeholder: '',
            helpText: '',
            gridCols: 6,
            order: 2,
            tableVisible: true,
            searchable: false,
            readonlyOnEdit: false,
            buttonConfig: {},
            containerConfig: {}
        }
    },
    nombre_generico: {
        type: String,
        required: [true, 'El campo Nombre Genérico / Principio Activo es obligatorio'],
        uppercase: true,
        trim: true,
        ui: {
            label: 'Nombre Genérico / Principio Activo',
            component: 'text',
            placeholder: '',
            helpText: '',
            gridCols: 6,
            order: 3,
            tableVisible: true,
            searchable: false,
            readonlyOnEdit: false,
            buttonConfig: {},
            containerConfig: {}
        }
    },
    codigo_nacional: {
        type: String,
        required: false,
        uppercase: true,
        trim: true,
        ui: {
            label: 'Código Nacional / SKU',
            component: 'text',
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
    registro_sanitario: {
        type: String,
        required: false,
        uppercase: true,
        trim: true,
        ui: {
            label: 'Registro Sanitario',
            component: 'text',
            placeholder: '',
            helpText: '',
            gridCols: 6,
            order: 5,
            tableVisible: true,
            searchable: false,
            readonlyOnEdit: false,
            buttonConfig: {},
            containerConfig: {}
        }
    },
    fabricante: {
        type: String,
        required: false,
        uppercase: true,
        trim: true,
        ui: {
            label: 'Fabricante',
            component: 'text',
            placeholder: '',
            helpText: '',
            gridCols: 6,
            order: 6,
            tableVisible: true,
            searchable: false,
            readonlyOnEdit: false,
            buttonConfig: {},
            containerConfig: {}
        }
    },
    header_presentacion: {
        type: mongoose.Schema.Types.Mixed,
        required: false,
        trim: true,
        ui: {
            label: 'Detalles de Presentación y Clasificación',
            component: 'section_header',
            placeholder: '',
            helpText: '',
            gridCols: 12,
            order: 7,
            tableVisible: true,
            searchable: false,
            readonlyOnEdit: false,
            buttonConfig: {},
            containerConfig: {}
        }
    },
    dosis: {
        type: String,
        required: false,
        trim: true,
        ui: {
            label: 'Dosis (mg/ml)',
            component: 'text',
            placeholder: '',
            helpText: '',
            gridCols: 6,
            order: 8,
            tableVisible: true,
            searchable: false,
            readonlyOnEdit: false,
            buttonConfig: {},
            containerConfig: {}
        }
    },
    forma_farmaceutica: {
        type: String,
        required: false,
        uppercase: true,
        trim: true,
        ui: {
            label: 'Forma Farmacéutica',
            component: 'text',
            placeholder: '',
            helpText: '',
            gridCols: 6,
            order: 9,
            tableVisible: true,
            searchable: false,
            readonlyOnEdit: false,
            buttonConfig: {},
            containerConfig: {}
        }
    },
    presentacion: {
        type: String,
        required: false,
        uppercase: true,
        trim: true,
        ui: {
            label: 'Presentación',
            component: 'text',
            placeholder: '',
            helpText: '',
            gridCols: 6,
            order: 10,
            tableVisible: true,
            searchable: false,
            readonlyOnEdit: false,
            buttonConfig: {},
            containerConfig: {}
        }
    },
    clasificacion_terapeutica: {
        type: String,
        required: false,
        uppercase: true,
        trim: true,
        ui: {
            label: 'Clasificación Terapéutica (ATC)',
            component: 'text',
            placeholder: '',
            helpText: '',
            gridCols: 6,
            order: 11,
            tableVisible: true,
            searchable: false,
            readonlyOnEdit: false,
            buttonConfig: {},
            containerConfig: {}
        }
    },
    tipo_medicamento: {
        type: String,
        required: false,
        uppercase: true,
        trim: true,
        ui: {
            label: 'Tipo de Medicamento',
            component: 'text',
            placeholder: '',
            helpText: '',
            gridCols: 6,
            order: 12,
            tableVisible: true,
            searchable: false,
            readonlyOnEdit: false,
            buttonConfig: {},
            containerConfig: {}
        }
    },
    header_control: {
        type: mongoose.Schema.Types.Mixed,
        required: false,
        trim: true,
        ui: {
            label: 'Control y Estado',
            component: 'section_header',
            placeholder: '',
            helpText: '',
            gridCols: 12,
            order: 13,
            tableVisible: true,
            searchable: false,
            readonlyOnEdit: false,
            buttonConfig: {},
            containerConfig: {}
        }
    },
    requiere_receta: {
        type: Boolean,
        required: [true, 'El campo Requiere Receta Médica es obligatorio'],
        trim: true,
        default: false,
        ui: {
            label: 'Requiere Receta Médica',
            component: 'switch',
            placeholder: '',
            helpText: '',
            gridCols: 6,
            order: 14,
            tableVisible: true,
            searchable: false,
            readonlyOnEdit: false,
            buttonConfig: {},
            containerConfig: {}
        }
    },
    activo: {
        type: Boolean,
        required: [true, 'El campo Activo en Catálogo es obligatorio'],
        trim: true,
        default: false,
        ui: {
            label: 'Activo en Catálogo',
            component: 'switch',
            placeholder: '',
            helpText: '',
            gridCols: 6,
            order: 15,
            tableVisible: true,
            searchable: false,
            readonlyOnEdit: false,
            buttonConfig: {},
            containerConfig: {}
        }
    },
    header_economico: {
        type: mongoose.Schema.Types.Mixed,
        required: false,
        trim: true,
        ui: {
            label: 'Información Económica',
            component: 'section_header',
            placeholder: '',
            helpText: '',
            gridCols: 12,
            order: 16,
            tableVisible: true,
            searchable: false,
            readonlyOnEdit: false
        }
    },
    precio_referencia: {
        type: Number,
        required: false,
        trim: true,
        ui: {
            label: 'Precio de Referencia',
            component: 'currency',
            placeholder: '',
            helpText: '',
            gridCols: 6,
            order: 17,
            tableVisible: true,
            searchable: false,
            readonlyOnEdit: false
        }
    },
    observaciones: {
        type: String,
        required: false,
        trim: true,
        ui: {
            label: 'Observaciones',
            component: 'textarea',
            placeholder: '',
            helpText: '',
            gridCols: 12,
            order: 18,
            tableVisible: true,
            searchable: false,
            readonlyOnEdit: false,
            buttonConfig: {},
            containerConfig: {}
        }
    },
};

const metadata = {
    singular: 'Medicamento',
    plural: 'Medicamentos',
    coleccion: 'medicamentos',
    icono: 'ti ti-pill',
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
