const mongoose = require('mongoose');

/**
 * Modelo Detalle (Hijo): Bienes Asegurados
 * Vinculado al catálogo Maestro 'tipos_de_bienes' mediante 'tipoBienId'
 */
const SchemaDefinition = {
    sec_identificacion: {
        type: mongoose.Schema.Types.Mixed,
        ui: {
            label: 'Identificación y Datos del Bien',
            component: 'section_header',
            placeholder: 'ti ti-id',
            helpText: 'Datos de matrícula, serial y descripción técnica',
            gridCols: 12,
            order: 1
        }
    },
    codigo: {
        type: String,
        required: [true, 'La identificación o placa es obligatoria'],
        unique: true,
        uppercase: true,
        trim: true,
        ui: {
            label: 'Placa / Serial / Identificador',
            component: 'text',
            placeholder: 'Ej: P-849KLL / VIN-987654321',
            helpText: 'Número de placa o serie en mayúsculas.',
            gridCols: 6,
            order: 2,
            tableVisible: true,
            searchable: true,
            readonlyOnEdit: true
        }
    },
    descripcion: {
        type: String,
        required: [true, 'La descripción del bien es obligatoria'],
        trim: true,
        ui: {
            label: 'Descripción del Bien (Marca, Modelo, Año)',
            component: 'text',
            placeholder: 'Ej: Toyota Hilux 2.8 TDI 4x4 Doble Cabina 2024',
            helpText: 'Detalle de marca, modelo, línea y año.',
            gridCols: 6,
            order: 3,
            tableVisible: true,
            searchable: true
        }
    },
    tipoBienId: {
        type: String,
        trim: true,
        ui: {
            label: 'ID de Categoría Padre (FK)',
            component: 'text',
            placeholder: 'Vínculo automático con el tipo de bien',
            gridCols: 6,
            order: 4,
            tableVisible: false,
            readonly: true
        }
    },
    estadoFisico: {
        type: String,
        trim: true,
        default: 'BUENO',
        ui: {
            label: 'Condición / Estado Físico',
            component: 'select',
            options: [
                { label: 'Nuevo de Agencia (0 km)', value: 'NUEVO' },
                { label: 'Excelente Estado', value: 'EXCELENTE' },
                { label: 'Buen Estado General', value: 'BUENO' },
                { label: 'Regular / Desgaste Normal', value: 'REGULAR' },
                { label: 'En Taller / Reparación', value: 'EN_REPARACION' }
            ],
            gridCols: 6,
            order: 5,
            tableVisible: true
        }
    },

    sec_valoracion: {
        type: mongoose.Schema.Types.Mixed,
        ui: {
            label: 'Valoración Económica y Contacto',
            component: 'section_header',
            placeholder: 'ti ti-coin',
            gridCols: 12,
            order: 6
        }
    },
    valorComercial: {
        type: Number,
        required: [true, 'El valor comercial es obligatorio'],
        ui: {
            label: 'Valor Comercial / Suma Asegurada (Q)',
            component: 'currency',
            placeholder: '0.00',
            gridCols: 6,
            order: 7,
            tableVisible: true
        }
    },
    fechaAdquisicion: {
        type: Date,
        ui: {
            label: 'Fecha de Compra / Factura',
            component: 'date',
            gridCols: 6,
            order: 8,
            tableVisible: true
        }
    },
    telefonoContacto: {
        type: String,
        trim: true,
        ui: {
            label: 'Teléfono de Contacto del Responsable',
            component: 'phone',
            placeholder: '502 5555-1234',
            gridCols: 6,
            order: 9
        }
    },
    emailPropietario: {
        type: String,
        trim: true,
        ui: {
            label: 'Correo Electrónico para Alertas',
            component: 'email',
            placeholder: 'propietario@empresa.com',
            gridCols: 6,
            order: 10
        }
    },
    garantiaVigente: {
        type: Boolean,
        default: false,
        ui: {
            label: '¿Cuenta con Garantía Vigente de Fábrica?',
            component: 'checkbox',
            gridCols: 6,
            order: 11
        }
    },
    activo: {
        type: Boolean,
        default: true,
        ui: {
            label: '¿Bien Activo en Póliza?',
            component: 'switch',
            gridCols: 6,
            order: 12,
            tableVisible: true
        }
    },
    esDeclarativo: {
        type: Boolean,
        default: false,
        ui: {
            label: 'Es Declarativo?',
            component: 'switch',
            gridCols: 6,
            order: 13,
            tableVisible: true
        }
    }
};

const metadata = {
    singular: 'Bien Asegurado',
    plural: 'Bienes Asegurados',
    coleccion: 'bienes',
    icono: 'ti ti-box',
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
