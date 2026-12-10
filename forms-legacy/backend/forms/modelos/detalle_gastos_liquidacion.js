const mongoose = require('mongoose');
const { cleanMongooseSchemaObj } = require('../utils.js');

/**
 * Modelo de Catálogo Dinámico: Gastos de Liquidación
 * Generado automáticamente por el Editor Visual de Modelos
 */
const SchemaDefinition = {
    header_factura: {
        type: mongoose.Schema.Types.Mixed,
        required: false,
        trim: true,
        ui: {
            label: 'Datos del Comprobante',
            component: 'section_header',
            placeholder: 'ti ti-receipt',
            helpText: '',
            gridCols: 6,
            order: 1,
            tableVisible: true,
            searchable: false,
            readonlyOnEdit: false
        }
    },
    liquidacionId: {
        type: String,
        required: false,
        trim: true,
        ui: {
            label: 'ID Liquidación',
            component: 'hidden',
            placeholder: '',
            helpText: '',
            gridCols: 6,
            order: 2,
            tableVisible: true,
            searchable: false,
            readonlyOnEdit: false
        }
    },
    numero_factura: {
        type: String,
        required: [true, 'El campo No. Factura / Recibo es obligatorio'],
        uppercase: true,
        trim: true,
        ui: {
            label: 'No. Factura / Recibo',
            component: 'text',
            placeholder: '',
            helpText: '',
            gridCols: 6,
            order: 3,
            tableVisible: true,
            searchable: false,
            readonlyOnEdit: false
        }
    },
    proveedor_medico: {
        type: String,
        required: [true, 'El campo Proveedor / Médico / Hospital es obligatorio'],
        trim: true,
        ui: {
            label: 'Proveedor / Médico / Hospital',
            component: 'text',
            placeholder: '',
            helpText: '',
            gridCols: 6,
            order: 4,
            tableVisible: true,
            searchable: false,
            readonlyOnEdit: false
        }
    },
    tipo_gasto: {
        type: String,
        required: [true, 'El campo Tipo de Gasto es obligatorio'],
        trim: true,
        ui: {
            label: 'Tipo de Gasto',
            component: 'select',
            placeholder: '',
            helpText: '',
            gridCols: 6,
            order: 5,
            tableVisible: true,
            searchable: false,
            readonlyOnEdit: false,
            options: [
          {
                    "label": "HONORARIOS_MEDICOS",
                    "value": "HONORARIOS_MEDICOS"
          },
          {
                    "label": "MEDICAMENTOS",
                    "value": "MEDICAMENTOS"
          },
          {
                    "label": "HOSPITALIZACION",
                    "value": "HOSPITALIZACION"
          },
          {
                    "label": "LABORATORIO",
                    "value": "LABORATORIO"
          },
          {
                    "label": "OTROS",
                    "value": "OTROS"
          }
]
        }
    },
    cantidad: {
        type: Number,
        required: [true, 'El campo Cantidad es obligatorio'],
        trim: true,
        default: 1,
        ui: {
            label: 'Cantidad',
            component: 'number',
            placeholder: '',
            helpText: '',
            gridCols: 3,
            order: 6,
            tableVisible: true,
            searchable: false,
            readonlyOnEdit: false
        }
    },
    precio_unitario: {
        type: Number,
        required: [true, 'El campo Precio Unitario (Q) es obligatorio'],
        trim: true,
        default: 0,
        ui: {
            label: 'Precio Unitario (Q)',
            component: 'currency',
            placeholder: '',
            helpText: '',
            gridCols: 3,
            order: 7,
            tableVisible: true,
            searchable: false,
            readonlyOnEdit: false
        }
    },
    header_descuentos: {
        type: mongoose.Schema.Types.Mixed,
        required: false,
        trim: true,
        ui: {
            label: 'Descuentos de Red Médica',
            component: 'section_header',
            placeholder: 'ti ti-percentage',
            helpText: '',
            gridCols: 6,
            order: 8,
            tableVisible: true,
            searchable: false,
            readonlyOnEdit: false
        }
    },
    aplica_descuento_red: {
        type: Boolean,
        required: false,
        trim: true,
        default: false,
        ui: {
            label: '¿Aplica Descuento de Red de Proveedor?',
            component: 'switch',
            placeholder: '',
            helpText: '',
            gridCols: 6,
            order: 9,
            tableVisible: true,
            searchable: false,
            readonlyOnEdit: false
        }
    },
    porcentaje_descuento: {
        type: Number,
        required: false,
        trim: true,
        default: 0,
        ui: {
            label: 'Porcentaje Descuento (%)',
            component: 'number',
            placeholder: '',
            helpText: '',
            gridCols: 6,
            order: 10,
            tableVisible: true,
            searchable: false,
            readonlyOnEdit: false,
            showIf: 'aplica_descuento_red === true'
        }
    },
    monto_descuento: {
        type: Number,
        required: false,
        trim: true,
        ui: {
            label: 'Monto Descontado (Q)',
            component: 'currency',
            placeholder: '',
            helpText: '',
            gridCols: 6,
            order: 11,
            tableVisible: true,
            searchable: false,
            readonlyOnEdit: false,
            formula: 'ROUND(IF(aplica_descuento_red, (cantidad * precio_unitario) * (porcentaje_descuento / 100), 0), 2)'
        }
    },
    monto_total_gasto: {
        type: Number,
        required: false,
        trim: true,
        ui: {
            label: 'Total Gasto Neto (Q)',
            component: 'currency',
            placeholder: '',
            helpText: '',
            gridCols: 6,
            order: 12,
            tableVisible: true,
            searchable: false,
            readonlyOnEdit: false,
            formula: 'ROUND((cantidad * precio_unitario) - monto_descuento, 2)'
        }
    },
};

const metadata = {
    singular: 'Gasto de Liquidación',
    plural: 'Gastos de Liquidación',
    coleccion: 'detalle_gastos_liquidacion',
    icono: 'ti ti-file-invoice',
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
