const mongoose = require('mongoose');
const { cleanMongooseSchemaObj } = require('../utils.js');

/**
 * Modelo de Catálogo: Prospectos (Clientes Potenciales)
 * Demostración de Nodos Anidados / Subdocumentos Embebidos (Nested Object Cards)
 */
const SchemaDefinition = {
    // CAMPOS RAÍZ
    codigo: {
        type: String,
        required: [true, 'El código del prospecto es obligatorio'],
        unique: true,
        uppercase: true,
        trim: true,
        ui: {
            label: 'Código de Prospecto',
            component: 'text',
            placeholder: 'Ej: PROS-2026-001',
            gridCols: 4,
            order: 1,
            tableVisible: true,
            searchable: true,
            readonlyOnEdit: true
        }
    },
    tipoPersona: {
        type: String,
        default: 'INDIVIDUAL',
        trim: true,
        ui: {
            label: 'Tipo de Persona',
            component: 'select',
            options: [
                { label: 'Persona Individual', value: 'INDIVIDUAL' },
                { label: 'Persona Jurídica (Empresa)', value: 'JURIDICA' }
            ],
            gridCols: 4,
            order: 2,
            tableVisible: true
        }
    },
    estadoProspecto: {
        type: String,
        default: 'NUEVO',
        trim: true,
        ui: {
            label: 'Estado del Lead',
            component: 'select',
            options: [
                { label: 'Nuevo / Sin Contactar', value: 'NUEVO' },
                { label: 'En Contacto / Calificación', value: 'CONTACTADO' },
                { label: 'En Cotización Activa', value: 'COTIZANDO' },
                { label: 'Cliente Ganado (Emitido)', value: 'GANADO' },
                { label: 'Descartado / Perdido', value: 'PERDIDO' }
            ],
            gridCols: 4,
            order: 3,
            tableVisible: true
        }
    },

    // NODO ANIDADO 1: DATOS PERSONALES (Renderizado como Card Agrupador)
    identificacion: {
        _ui: {
            label: '1. Datos Personales y de Identificación',
            icon: 'ti ti-id',
            order: 4,
            helpText: 'Nombres y datos legales del titular o representante'
        },
        primerNombre: {
            type: String,
            required: [true, 'El primer nombre es obligatorio'],
            trim: true,
            ui: {
                label: 'Primer Nombre',
                component: 'text',
                placeholder: 'Ej: Carlos',
                gridCols: 6,
                tableVisible: true,
                searchable: true
            }
        },
        segundoNombre: {
            type: String,
            trim: true,
            ui: {
                label: 'Segundo Nombre',
                component: 'text',
                placeholder: 'Ej: Alberto',
                gridCols: 6
            }
        },
        primerApellido: {
            type: String,
            required: [true, 'El primer apellido es obligatorio'],
            trim: true,
            ui: {
                label: 'Primer Apellido',
                component: 'text',
                placeholder: 'Ej: Mendoza',
                gridCols: 6,
                tableVisible: true,
                searchable: true
            }
        },
        segundoApellido: {
            type: String,
            trim: true,
            ui: {
                label: 'Segundo Apellido',
                component: 'text',
                placeholder: 'Ej: Aguilar',
                gridCols: 6
            }
        },
        nit: {
            type: String,
            uppercase: true,
            trim: true,
            ui: {
                label: 'NIT / Identificación Fiscal',
                component: 'text',
                placeholder: 'Ej: 1234567-8',
                gridCols: 6
            }
        },
        fechaNacimiento: {
            type: Date,
            ui: {
                label: 'Fecha de Nacimiento',
                component: 'date',
                gridCols: 6
            }
        }
    },

    // NODO ANIDADO 2: INFORMACIÓN DE CONTACTO (Card Agrupador)
    contacto: {
        _ui: {
            label: '2. Información de Contacto y Ubicación',
            icon: 'ti ti-address-book',
            order: 5,
            helpText: 'Canales directos para el seguimiento comercial'
        },
        telefono: {
            type: String,
            required: [true, 'El teléfono es obligatorio'],
            trim: true,
            ui: {
                label: 'Teléfono Móvil (WhatsApp)',
                component: 'phone',
                placeholder: '502 5555-1234',
                gridCols: 6,
                tableVisible: true
            }
        },
        email: {
            type: String,
            required: [true, 'El correo electrónico es obligatorio'],
            trim: true,
            ui: {
                label: 'Correo Electrónico',
                component: 'email',
                placeholder: 'carlos.mendoza@correo.com',
                gridCols: 6,
                tableVisible: true
            }
        },
        departamento: {
            type: String,
            trim: true,
            default: 'Guatemala',
            ui: {
                label: 'Departamento',
                component: 'select',
                options: [
                    'Guatemala',
                    'Sacatepéquez',
                    'Quetzaltenango',
                    'Escuintla',
                    'Chimaltenango',
                    'Alta Verapaz',
                    'Petén'
                ],
                gridCols: 6
            }
        },
        direccionDomiciliar: {
            type: String,
            trim: true,
            ui: {
                label: 'Dirección Domiciliar / Fiscal',
                component: 'textarea',
                placeholder: '5ta Avenida 12-34 Zona 10, Edificio Plaza...',
                gridCols: 6
            }
        }
    },

    // NODO ANIDADO 3: PERFIL DE INTERÉS Y ASEGURABILIDAD (Card Agrupador)
    perfilInteres: {
        _ui: {
            label: '3. Perfil de Interés y Necesidades de Seguro',
            icon: 'ti ti-shield-check',
            order: 6,
            helpText: 'Ramo de seguro cotizado y presupuesto estimado'
        },
        ramoInteres: {
            type: String,
            trim: true,
            default: 'AUTOS',
            ui: {
                label: 'Ramo de Interés Principal',
                component: 'select',
                options: [
                    { label: 'Seguro de Autos / Flotillas', value: 'AUTOS' },
                    { label: 'Gastos Médicos Mayores (GMM)', value: 'GMM' },
                    { label: 'Vida Individual / Familiar', value: 'VIDA' },
                    { label: 'Incendio, Terremoto y Contenido', value: 'INCENDIO' },
                    { label: 'Transporte y Carga Terrestre', value: 'TRANSPORTE' },
                    { label: 'Responsabilidad Civil / Fianzas', value: 'RC_FIANZAS' }
                ],
                gridCols: 6,
                tableVisible: true
            }
        },
        presupuestoMensualAprox: {
            type: Number,
            default: 1500,
            ui: {
                label: 'Presupuesto Mensual Estimado (Q)',
                component: 'currency',
                placeholder: '1500.00',
                gridCols: 6
            }
        },
        poseePolizaVigente: {
            type: Boolean,
            default: false,
            ui: {
                label: '¿Cuenta con Póliza Vigente en otra Compañía?',
                component: 'switch',
                gridCols: 6
            }
        },
        observacionesOportunidad: {
            type: String,
            trim: true,
            ui: {
                label: 'Notas de la Oportunidad / Requerimientos Especiales',
                component: 'textarea',
                placeholder: 'Interesado en cobertura completa con 0% deducible...',
                gridCols: 12
            }
        }
    }
};

const metadata = {
    singular: 'Prospecto',
    plural: 'Prospectos',
    coleccion: 'prospectos',
    icono: 'ti ti-user-star',
    defaultSort: { createdAt: -1 }
};

const schema = new mongoose.Schema(cleanMongooseSchemaObj(SchemaDefinition), { timestamps: true });
const Model = mongoose.models[metadata.coleccion] || mongoose.model(metadata.coleccion, schema);

module.exports = {
    Model,
    schema,
    metadata,
    definition: SchemaDefinition
};
