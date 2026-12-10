const mongoose = require('mongoose');

/**
 * Modelo de Catálogo Dinámico: Facturas de Reclamo (Detalle / Hijo del Workflow de Reclamos)
 * Permite llevar el desglose contable de gastos de un reclamo en tiempo real.
 */
const SchemaDefinition = {
    sec_datos_factura: {
        type: mongoose.Schema.Types.Mixed,
        ui: {
            label: '1. Datos Generales del Comprobante',
            component: 'section_header',
            placeholder: 'ti ti-file-invoice',
            helpText: 'Información fiscal y comercial de la factura',
            gridCols: 12,
            order: 1
        }
    },
    numeroFactura: {
        type: String,
        required: [true, 'El número o serie de factura es obligatorio'],
        uppercase: true,
        trim: true,
        ui: {
            label: 'Número / Serie de Factura',
            component: 'text',
            placeholder: 'Ej: FAC-A-0098234',
            helpText: 'Número fiscal o serie del documento.',
            gridCols: 6,
            order: 2,
            tableVisible: true,
            searchable: true
        }
    },
    proveedor: {
        type: String,
        required: [true, 'El nombre del proveedor o taller es obligatorio'],
        trim: true,
        ui: {
            label: 'Proveedor / Taller / Hospital',
            component: 'text',
            placeholder: 'Ej: Hospital Herrera Llerandi / Taller Los Próceres',
            helpText: 'Nombre del emisor de la factura.',
            gridCols: 6,
            order: 3,
            tableVisible: true,
            searchable: true
        }
    },
    nitProveedor: {
        type: String,
        trim: true,
        uppercase: true,
        ui: {
            label: 'NIT / Identificación Tributaria',
            component: 'text',
            placeholder: 'Ej: 1234567-K',
            gridCols: 6,
            order: 4,
            tableVisible: false
        }
    },
    concepto: {
        type: String,
        required: [true, 'El concepto o descripción del gasto es obligatorio'],
        trim: true,
        ui: {
            label: 'Concepto del Gasto / Reparación',
            component: 'text',
            placeholder: 'Ej: Reparación de bumper delantero y radiador',
            helpText: 'Detalle del servicio o insumos amparados.',
            gridCols: 6,
            order: 5,
            tableVisible: true,
            searchable: true
        }
    },
    reclamoId: {
        type: String,
        trim: true,
        ui: {
            label: 'ID del Reclamo (Vínculo Workflow)',
            component: 'text',
            placeholder: 'Vínculo automático con el reclamo',
            gridCols: 6,
            order: 6,
            tableVisible: false,
            readonly: true
        }
    },

    sec_montos: {
        type: mongoose.Schema.Types.Mixed,
        ui: {
            label: '2. Montos, Deducciones y Liquidación',
            component: 'section_header',
            placeholder: 'ti ti-currency-dollar',
            helpText: 'Valores económicos de reclamo y ajuste',
            gridCols: 12,
            order: 7
        }
    },
    montoTotal: {
        type: Number,
        required: [true, 'El monto total de la factura es obligatorio'],
        ui: {
            label: 'Monto Total Facturado (Q)',
            component: 'currency',
            placeholder: '0.00',
            gridCols: 4,
            order: 8,
            tableVisible: true
        }
    },
    montoAprobado: {
        type: Number,
        ui: {
            label: 'Monto Aprobado por la Cía (Q)',
            component: 'currency',
            placeholder: '0.00',
            gridCols: 4,
            order: 9,
            tableVisible: true
        }
    },
    montoDeducible: {
        type: Number,
        default: 0,
        ui: {
            label: 'Deducible / Copago a cargo (Q)',
            component: 'currency',
            placeholder: '0.00',
            gridCols: 4,
            order: 10,
            tableVisible: true
        }
    },
    fechaEmision: {
        type: Date,
        ui: {
            label: 'Fecha de Emisión de Factura',
            component: 'date',
            gridCols: 6,
            order: 11,
            tableVisible: true
        }
    },
    estadoFactura: {
        type: String,
        trim: true,
        default: 'PENDIENTE',
        ui: {
            label: 'Estado de Revisión',
            component: 'select',
            options: [
                { label: 'Pendiente de Revisión', value: 'PENDIENTE' },
                { label: 'Revisada por Analista', value: 'REVISADA' },
                { label: 'Aprobada para Pago', value: 'APROBADA' },
                { label: 'Declinada / Rechazada', value: 'RECHAZADA' },
                { label: 'Liquidada / Pagada', value: 'LIQUIDADA' }
            ],
            gridCols: 6,
            order: 12,
            tableVisible: true
        }
    },
    activo: {
        type: Boolean,
        default: true,
        ui: {
            label: '¿Factura Válida / Activa?',
            component: 'switch',
            gridCols: 6,
            order: 13,
            tableVisible: true
        }
    }
};

const metadata = {
    singular: 'Factura de Reclamo',
    plural: 'Facturas del Reclamo',
    coleccion: 'facturas_reclamos',
    icono: 'ti ti-file-invoice',
    defaultSort: { createdAt: -1 }
};

const schema = new mongoose.Schema(SchemaDefinition, { timestamps: true });
const Model = mongoose.models[metadata.coleccion] || mongoose.model(metadata.coleccion, schema);

module.exports = {
    Model,
    schema,
    metadata,
    definition: SchemaDefinition
};
