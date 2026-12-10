const mongoose = require('mongoose');

/**
 * Modelo Maestro: Tipos de Bienes
 * Ejemplo Integral de Modelo Maestro-Detalle con todos los componentes del Diseñador
 */
const SchemaDefinition = {
    // SECCIÓN 1: INFORMACIÓN GENERAL
    sec_info_general: {
        type: mongoose.Schema.Types.Mixed,
        ui: {
            label: '1. Información General del Tipo de Bien',
            component: 'section_header',
            placeholder: 'ti ti-info-circle',
            helpText: 'Clasificación principal y parámetros del catálogo',
            gridCols: 12,
            order: 1
        }
    },
    codigo: {
        type: String,
        required: [true, 'El código es obligatorio'],
        unique: true,
        uppercase: true,
        trim: true,
        ui: {
            label: 'Código de Categoría',
            component: 'text',
            placeholder: 'Ej: VEHICULOS, INMUEBLES, MAQUINARIA',
            helpText: 'Identificador único en mayúsculas (máx 15 caracteres).',
            gridCols: 4,
            order: 2,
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
            label: 'Nombre de la Categoría de Bienes',
            component: 'text',
            placeholder: 'Ej: Vehículos Terrestres de Uso Particular y Comercial',
            helpText: 'Nombre descriptivo completo.',
            gridCols: 8,
            order: 3,
            tableVisible: true,
            searchable: true
        }
    },
    categoriaPrincipal: {
        type: String,
        trim: true,
        ui: {
            label: 'Categoría Arancelaria / Ramo',
            component: 'select',
            options: [
                { label: 'Bienes Muebles (Vehículos, Equipos)', value: 'MUEBLE' },
                { label: 'Bienes Inmuebles (Edificios, Bodegas)', value: 'INMUEBLE' },
                { label: 'Equipos Electrónicos y Cómputo', value: 'ELECTRONICO' },
                { label: 'Maquinaria Pesada e Industrial', value: 'MAQUINARIA' },
                { label: 'Mercaderías en Tránsito', value: 'MERCADERIA' }
            ],
            gridCols: 6,
            order: 4,
            tableVisible: true
        }
    },
    nivelRiesgo: {
        type: String,
        trim: true,
        default: 'MEDIO',
        ui: {
            label: 'Nivel de Riesgo Inherente',
            component: 'select',
            options: [
                { label: 'Riesgo Bajo (A)', value: 'BAJO' },
                { label: 'Riesgo Medio (B)', value: 'MEDIO' },
                { label: 'Riesgo Alto (C)', value: 'ALTO' },
                { label: 'Riesgo Crítico / Especial (D)', value: 'CRITICO' }
            ],
            gridCols: 6,
            order: 5,
            tableVisible: true
        }
    },

    // SECCIÓN 2: PARÁMETROS ECONÓMICOS Y REGLAS
    sec_parametros: {
        type: mongoose.Schema.Types.Mixed,
        ui: {
            label: '2. Parámetros Económicos y Depreciación',
            component: 'section_header',
            placeholder: 'ti ti-calculator',
            helpText: 'Reglas para el cálculo de sumas aseguradas e inspecciones',
            gridCols: 12,
            order: 6
        }
    },
    tasaDepreciacionAnual: {
        type: Number,
        default: 20,
        ui: {
            label: 'Tasa Anual de Depreciación (%)',
            component: 'number',
            placeholder: '20',
            helpText: 'Porcentaje estimado de depreciación por año de uso.',
            gridCols: 4,
            order: 7,
            tableVisible: true
        }
    },
    valorMinimoAsegurable: {
        type: Number,
        default: 5000,
        ui: {
            label: 'Suma Mínima Asegurable (Q)',
            component: 'currency',
            placeholder: '5000.00',
            gridCols: 4,
            order: 8,
            tableVisible: true
        }
    },
    fechaUltimaActualizacion: {
        type: Date,
        ui: {
            label: 'Fecha de Última Revisión Tarifaria',
            component: 'date',
            gridCols: 4,
            order: 9
        }
    },
    observacionesTecnicas: {
        type: String,
        trim: true,
        ui: {
            label: 'Normas y Directrices de Inspección',
            component: 'textarea',
            placeholder: 'Especificaciones para los ajustadores e inspectores al momento de evaluar este tipo de bien...',
            gridCols: 12,
            order: 10
        }
    },
    requiereInspeccionPrevia: {
        type: Boolean,
        default: true,
        ui: {
            label: '¿Requiere Inspección Previa Obligatoria?',
            component: 'switch',
            gridCols: 6,
            order: 11,
            tableVisible: true
        }
    },
    activo: {
        type: Boolean,
        default: true,
        ui: {
            label: '¿Categoría Activa para Emisión?',
            component: 'switch',
            gridCols: 6,
            order: 12,
            tableVisible: true
        }
    },

    // SECCIÓN 3: GESTIÓN DE BIENES VINCULADOS (MAESTRO-DETALLE)
    sec_bienes_vinculados: {
        type: mongoose.Schema.Types.Mixed,
        ui: {
            label: '3. Bienes Asegurados Vinculados a esta Categoría',
            component: 'section_header',
            placeholder: 'ti ti-box',
            helpText: 'Gestión maestro-detalle: acceso en diálogo o tabla incrustada',
            gridCols: 12,
            order: 13
        }
    },
    btnAdministrarBienesModal: {
        type: mongoose.Schema.Types.Mixed,
        ui: {
            label: 'Abrir Gestor de Bienes en Diálogo Modal',
            component: 'button',
            gridCols: 12,
            order: 14,
            buttonConfig: {
                catalog: 'bienes',
                target: 'dialog',
                dialogSize: 'xl',
                btnStyle: 'btn-outline-primary',
                btnIcon: 'ti ti-external-link',
                parentField: 'tipoBienId'
            },
            parentField: 'tipoBienId',
            helpText: 'Abre la ventana emergente de bienes filtrada exclusivamente para esta categoría.'
        }
    },
    contenedorBienesEmbebidos: {
        type: mongoose.Schema.Types.Mixed,
        ui: {
            label: 'Listado Incrustado de Bienes (Tiempo Real)',
            component: 'catalog_container',
            gridCols: 12,
            order: 15,
            containerConfig: {
                catalog: 'bienes',
                autoLoad: true,
                targetId: 'div-bienes-tipo-embebido'
            },
            parentField: 'tipoBienId',
            helpText: 'Tabla interactiva embebida con búsqueda, creación y edición de bienes hijos.'
        }
    }
};

const metadata = {
    singular: 'Tipo de Bien',
    plural: 'Tipos de Bienes',
    coleccion: 'tipos_de_bienes',
    icono: 'ti ti-category-2',
    defaultSort: { codigo: 1 }
};

const schema = new mongoose.Schema(SchemaDefinition, { timestamps: true });
const Model = mongoose.models[metadata.coleccion] || mongoose.model(metadata.coleccion, schema);

module.exports = {
    Model,
    schema,
    metadata,
    definition: SchemaDefinition
};
