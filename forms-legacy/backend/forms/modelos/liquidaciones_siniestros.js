const mongoose = require('mongoose');
const { cleanMongooseSchemaObj } = require('../utils.js');

/**
 * Modelo de Catálogo Dinámico: Liquidaciones de Siniestros
 * Generado automáticamente por el Editor Visual de Modelos
 */
const SchemaDefinition = {
    header_siniestro: {
        type: mongoose.Schema.Types.Mixed,
        required: false,
        trim: true,
        ui: {
            label: 'Información del Siniestro',
            component: 'section_header',
            placeholder: 'ti ti-file-text',
            helpText: '',
            gridCols: 6,
            order: 1,
            tableVisible: true,
            searchable: false,
            readonlyOnEdit: false
        }
    },
    numero_liquidacion: {
        type: String,
        required: [true, 'El campo No. Liquidación es obligatorio'],
        uppercase: true,
        trim: true,
        ui: {
            label: 'No. Liquidación',
            component: 'text',
            placeholder: '',
            helpText: '',
            gridCols: 6,
            order: 2,
            tableVisible: true,
            searchable: false,
            readonlyOnEdit: false
        }
    },
    fecha_liquidacion: {
        type: Date,
        required: [true, 'El campo Fecha de Liquidación es obligatorio'],
        trim: true,
        ui: {
            label: 'Fecha de Liquidación',
            component: 'date',
            placeholder: '',
            helpText: '',
            gridCols: 6,
            order: 3,
            tableVisible: true,
            searchable: false,
            readonlyOnEdit: false
        }
    },
    tipo_asegurado: {
        type: String,
        required: [true, 'El campo Tipo de Asegurado es obligatorio'],
        trim: true,
        ui: {
            label: 'Tipo de Asegurado',
            component: 'select',
            placeholder: '',
            helpText: '',
            gridCols: 6,
            order: 4,
            tableVisible: true,
            searchable: false,
            readonlyOnEdit: false,
            options: [
          {
                    "label": "INDIVIDUAL",
                    "value": "INDIVIDUAL"
          },
          {
                    "label": "EMPRESARIAL",
                    "value": "EMPRESARIAL"
          }
]
        }
    },
    nombre_asegurado: {
        type: String,
        required: false,
        trim: true,
        ui: {
            label: 'Nombre del Asegurado',
            component: 'text',
            placeholder: '',
            helpText: '',
            gridCols: 6,
            order: 5,
            tableVisible: true,
            searchable: false,
            readonlyOnEdit: false,
            showIf: 'tipo_asegurado === \'INDIVIDUAL\''
        }
    },
    razon_social_empresa: {
        type: String,
        required: false,
        trim: true,
        ui: {
            label: 'Razón Social de la Empresa',
            component: 'text',
            placeholder: '',
            helpText: '',
            gridCols: 6,
            order: 6,
            tableVisible: true,
            searchable: false,
            readonlyOnEdit: false,
            showIf: 'tipo_asegurado === \'EMPRESARIAL\''
        }
    },
    tipo_cobertura: {
        type: String,
        required: [true, 'El campo Cobertura Afectada es obligatorio'],
        trim: true,
        ui: {
            label: 'Cobertura Afectada',
            component: 'select',
            placeholder: '',
            helpText: '',
            gridCols: 6,
            order: 7,
            tableVisible: true,
            searchable: false,
            readonlyOnEdit: false,
            options: [
          {
                    "label": "GASTOS_MEDICOS_MAYORES",
                    "value": "GASTOS_MEDICOS_MAYORES"
          },
          {
                    "label": "ACCIDENTES_PERSONALES",
                    "value": "ACCIDENTES_PERSONALES"
          },
          {
                    "label": "DENTAL",
                    "value": "DENTAL"
          },
          {
                    "label": "VIDA",
                    "value": "VIDA"
          }
]
        }
    },
    aplica_coaseguro_especial: {
        type: Boolean,
        required: false,
        trim: true,
        default: true,
        ui: {
            label: '¿Aplica Coaseguro Especial?',
            component: 'switch',
            placeholder: '',
            helpText: '',
            gridCols: 6,
            order: 8,
            tableVisible: true,
            searchable: false,
            readonlyOnEdit: false
        }
    },
    porcentaje_coaseguro: {
        type: Number,
        required: false,
        trim: true,
        default: 20,
        ui: {
            label: 'Porcentaje Coaseguro (%)',
            component: 'number',
            placeholder: '',
            helpText: '',
            gridCols: 6,
            order: 9,
            tableVisible: true,
            searchable: false,
            readonlyOnEdit: false,
            showIf: 'aplica_coaseguro_especial === true'
        }
    },
    header_detalle: {
        type: mongoose.Schema.Types.Mixed,
        required: false,
        trim: true,
        ui: {
            label: 'Facturas y Gastos Presentados',
            component: 'section_header',
            placeholder: 'ti ti-list-details',
            helpText: '',
            gridCols: 6,
            order: 10,
            tableVisible: true,
            searchable: false,
            readonlyOnEdit: false
        }
    },
    btn_nuevo_gasto: {
        type: mongoose.Schema.Types.Mixed,
        required: false,
        trim: true,
        ui: {
            label: 'Agregar Factura o Gasto',
            component: 'button',
            placeholder: '',
            helpText: '',
            gridCols: 12,
            order: 11,
            tableVisible: true,
            searchable: false,
            readonlyOnEdit: false,
            buttonConfig: {
          "catalog": "detalle_gastos_liquidacion",
          "target": "dialog",
          "dialogSize": "lg",
          "btnStyle": "btn-primary",
          "btnIcon": "ti ti-plus",
          "parentField": "liquidacionId"
},
            parentField: 'liquidacionId'
        }
    },
    tabla_gastos: {
        type: mongoose.Schema.Types.Mixed,
        required: false,
        trim: true,
        ui: {
            label: 'Desglose de Facturas del Reclamo',
            component: 'catalog_container',
            placeholder: '',
            helpText: '',
            gridCols: 12,
            order: 12,
            tableVisible: true,
            searchable: false,
            readonlyOnEdit: false,
            containerConfig: {
          "catalog": "detalle_gastos_liquidacion",
          "autoLoad": true,
          "parentField": "liquidacionId"
},
            parentField: 'liquidacionId'
        }
    },
    header_resumen: {
        type: mongoose.Schema.Types.Mixed,
        required: false,
        trim: true,
        ui: {
            label: 'Liquidación y Cheque Final',
            component: 'section_header',
            placeholder: 'ti ti-calculator',
            helpText: '',
            gridCols: 6,
            order: 13,
            tableVisible: true,
            searchable: false,
            readonlyOnEdit: false
        }
    },
    total_gastos_presentados: {
        type: Number,
        required: false,
        trim: true,
        default: 0,
        ui: {
            label: 'Total Gastos Presentados (Q)',
            component: 'currency',
            placeholder: '',
            helpText: '',
            gridCols: 6,
            order: 14,
            tableVisible: true,
            searchable: false,
            readonlyOnEdit: false,
            rollup: {
          "collection": "detalle_gastos_liquidacion",
          "foreignKey": "liquidacionId",
          "operation": "SUM",
          "targetField": "monto_total_gasto"
}
        }
    },
    cantidad_facturas: {
        type: Number,
        required: false,
        trim: true,
        default: 0,
        ui: {
            label: 'Cantidad de Facturas',
            component: 'number',
            placeholder: '',
            helpText: '',
            gridCols: 6,
            order: 15,
            tableVisible: true,
            searchable: false,
            readonlyOnEdit: false,
            rollup: {
          "collection": "detalle_gastos_liquidacion",
          "foreignKey": "liquidacionId",
          "operation": "COUNT",
          "targetField": "monto_total_gasto"
}
        }
    },
    monto_deducible: {
        type: Number,
        required: [true, 'El campo Deducible Aplicable (Q) es obligatorio'],
        trim: true,
        default: 500,
        ui: {
            label: 'Deducible Aplicable (Q)',
            component: 'currency',
            placeholder: '',
            helpText: '',
            gridCols: 6,
            order: 16,
            tableVisible: true,
            searchable: false,
            readonlyOnEdit: false
        }
    },
    subtotal_cubierto: {
        type: Number,
        required: false,
        trim: true,
        ui: {
            label: 'Subtotal Sujeto a Cobertura (Q)',
            component: 'currency',
            placeholder: '',
            helpText: '',
            gridCols: 6,
            order: 17,
            tableVisible: true,
            searchable: false,
            readonlyOnEdit: false,
            formula: 'ROUND(IF(total_gastos_presentados > monto_deducible, total_gastos_presentados - monto_deducible, 0), 2)'
        }
    },
    monto_coaseguro_asegurado: {
        type: Number,
        required: false,
        trim: true,
        ui: {
            label: 'Coaseguro a Cargo Asegurado (Q)',
            component: 'currency',
            placeholder: '',
            helpText: '',
            gridCols: 6,
            order: 18,
            tableVisible: true,
            searchable: false,
            readonlyOnEdit: false,
            formula: 'ROUND(IF(aplica_coaseguro_especial, subtotal_cubierto * (porcentaje_coaseguro / 100), 0), 2)'
        }
    },
    timbres_fiscales: {
        type: Number,
        required: false,
        trim: true,
        ui: {
            label: 'Timbres Fiscales 3% (Q)',
            component: 'currency',
            placeholder: '',
            helpText: '',
            gridCols: 6,
            order: 19,
            tableVisible: true,
            searchable: false,
            readonlyOnEdit: false,
            formula: 'ROUND(subtotal_cubierto * 0.03, 2)'
        }
    },
    total_a_liquidar: {
        type: Number,
        required: false,
        trim: true,
        ui: {
            label: 'TOTAL A PAGAR AL ASEGURADO (Q)',
            component: 'currency',
            placeholder: '',
            helpText: '',
            gridCols: 12,
            order: 20,
            tableVisible: true,
            searchable: false,
            readonlyOnEdit: false,
            formula: 'ROUND(subtotal_cubierto - monto_coaseguro_asegurado - timbres_fiscales, 2)'
        }
    },
};

const metadata = {
    singular: 'Liquidación de Siniestro',
    plural: 'Liquidaciones de Siniestros',
    coleccion: 'liquidaciones_siniestros',
    icono: 'ti ti-report-money',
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
