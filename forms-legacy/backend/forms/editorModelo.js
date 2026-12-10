const { getModelDefinition, extractFormFields } = require('./utils.js');
const dbService = require('../../services/dbService.js');
const APIError = require('../../utils/APIError.js');

/**
 * Genera la vista visual del Diseñador de Modelos
 * @param {string} method - Método invocado
 * @param {object} datos - { coleccion: '...' } (opcional, si se edita un modelo existente)
 * @param {object} userContext - Contexto del usuario
 * @returns {object} { textbody, logicFile: 'modelEditor.js' }
 */
async function formEditorModelo(method, datos = {}, userContext) {
    let isEditing = false;
    let initialData = {
        coleccion: '',
        singular: '',
        plural: '',
        icono: 'ti ti-list',
        fields: []
    };

    // Consultar menús y procesos existentes para la sección de despliegue
    let menuOptionsHtml = '';
    let procesoOptionsHtml = '';
    try {
        const db = dbService.getDb();
        if (db) {
            const [menusDocs, procesosDocs] = await Promise.all([
                db.collection('menus').find({}, { projection: { _id: 1, titulo: 1 } }).toArray(),
                db.collection('procesos').find({}, { projection: { _id: 1, nombre: 1, descripcion: 1 } }).toArray()
            ]);
            (menusDocs || []).forEach(m => {
                const isConfig = (m.titulo || '').toLowerCase().includes('configur') ? 'selected' : '';
                menuOptionsHtml += `<option value="${m._id.toString()}" ${isConfig}>${m.titulo}</option>`;
            });
            (procesosDocs || []).forEach(p => {
                procesoOptionsHtml += `<option value="${p._id.toString()}">${p.nombre || p._id} ${p.descripcion ? '- ' + p.descripcion : ''}</option>`;
            });
        }
    } catch (err) {
        console.warn('Error cargando menús/procesos en editorModelo:', err.message);
    }

    if (datos && datos.coleccion) {
        try {
            const defObj = getModelDefinition(datos.coleccion);
            if (defObj && defObj.metadata) {
                isEditing = true;
                initialData.coleccion = defObj.metadata.coleccion;
                initialData.singular = defObj.metadata.singular;
                initialData.plural = defObj.metadata.plural;
                initialData.icono = defObj.metadata.icono || 'ti ti-list';

                const extracted = extractFormFields(defObj.definition);
                initialData.fields = extracted.map(f => {
                    const rawProp = defObj.definition[f.name] || {};
                    const ui = rawProp.ui || {};
                    return {
                        name: f.name,
                        label: f.label,
                        component: f.component,
                        placeholder: f.placeholder || ui.placeholder || '',
                        helpText: f.helpText || ui.helpText || '',
                        required: f.required,
                        unique: !!rawProp.unique,
                        uppercase: f.uppercase,
                        searchable: !!ui.searchable,
                        tableVisible: ui.tableVisible !== undefined ? ui.tableVisible : true,
                        readonlyOnEdit: f.readonlyOnEdit,
                        gridCols: f.gridCols || ui.gridCols || 6,
                        order: f.order || ui.order || 1,
                        options: f.options ? f.options.map(o => o.value || o).join(', ') : (ui.options ? ui.options.map(o => o.value || o).join(', ') : ''),
                        buttonConfig: f.buttonConfig || ui.buttonConfig || {},
                        containerConfig: f.containerConfig || ui.containerConfig || {},
                        parentField: f.parentField || ui.parentField || rawProp.parentField || '',
                        extraFilters: f.extraFilters || ui.extraFilters || rawProp.extraFilters || null
                    };
                });
            }
        } catch (e) {
            console.warn('No se pudo cargar modelo para edición, abriendo en blanco:', e.message);
        }
    }

    // Si es nuevo, sugerir los 3 campos estándar
    if (!isEditing || initialData.fields.length === 0) {
        initialData.fields = [
            {
                name: 'codigo',
                label: 'Código',
                component: 'text',
                placeholder: 'Ej: AUTOS, DPI',
                helpText: 'Código identificador en mayúsculas',
                required: true,
                unique: true,
                uppercase: true,
                searchable: true,
                tableVisible: true,
                readonlyOnEdit: true,
                gridCols: 6,
                order: 1
            },
            {
                name: 'descripcion',
                label: 'Descripción',
                component: 'text',
                placeholder: 'Nombre descriptivo del registro',
                helpText: '',
                required: true,
                unique: false,
                uppercase: false,
                searchable: true,
                tableVisible: true,
                readonlyOnEdit: false,
                gridCols: 6,
                order: 2
            },
            {
                name: 'activo',
                label: '¿Activo?',
                component: 'switch',
                placeholder: '',
                helpText: '',
                required: false,
                unique: false,
                uppercase: false,
                searchable: false,
                tableVisible: true,
                readonlyOnEdit: false,
                gridCols: 6,
                order: 3
            }
        ];
    }

    const jsonPreload = JSON.stringify(initialData).replace(/"/g, '&quot;');

    const textbody = `
<div class="card" id="card-model-designer">
    <div class="card-header pb-3 d-block">
        <div class="mb-2">
            <h3 class="card-title fs-2 mb-1">
                <i class="ti ti-layout-grid-add me-2 text-primary"></i>${isEditing ? 'Diseñador de Catálogo: ' + initialData.plural : 'Diseñar Nuevo Catálogo'}
            </h3>
            <p class="text-muted small mb-0">Configura las propiedades generales y los campos del catálogo para generar la base de datos, tabla y formulario automáticamente.</p>
        </div>
        <div class="d-flex flex-wrap align-items-center gap-2 pt-2 border-top mt-2">
            <button type="button" class="btn btn-success action-save-model-schema">
                <i class="ti ti-device-floppy me-1"></i> Guardar y Generar Catálogo
            </button>
            <button type="button" class="btn btn-outline-primary action-open-ia-copilot" id="btn-ia-copilot-model">
                <i class="ti ti-sparkles me-1 text-primary"></i> Diseñar con IA
            </button>
            <button type="button" class="btn btn-outline-secondary action-back-models-list">
                <i class="ti ti-arrow-left me-1"></i> Volver a la Lista
            </button>
        </div>
    </div>
    <div class="card-body">
        <form id="form-model-designer" onsubmit="return false;">
            <!-- DATOS PRECARGADOS -->
            <input type="hidden" id="json-model-preload" value="${jsonPreload}">

            <!-- PROPIEDADES GENERALES DEL MODELO -->
            <div class="row g-3 mb-4 p-3 bg-light rounded border">
                <div class="col-12">
                    <h5 class="text-primary mb-2"><i class="ti ti-info-circle me-1"></i> 1. Información General del Catálogo</h5>
                </div>
                <div class="col-md-2">
                    <label class="form-label required" for="input-model-coleccion">Colección MongoDB</label>
                    <input type="text" class="form-control font-monospace" id="input-model-coleccion" 
                           placeholder="ej: marcas_vehiculos" value="${initialData.coleccion}" 
                           ${isEditing ? 'readonly' : ''} required
                           oninput="this.value = this.value.toLowerCase().replace(/[^a-z0-9_]/g, '')">
                    <small class="form-text text-muted">Slug único (a-z, 0-9, _).</small>
                </div>
                <div class="col-md-3">
                    <label class="form-label required" for="input-model-singular">Nombre Singular</label>
                    <input type="text" class="form-control" id="input-model-singular" 
                           placeholder="ej: Marca de Vehículo" value="${initialData.singular}" required>
                    <small class="form-text text-muted">Ej: "Crear Medicamento".</small>
                </div>
                <div class="col-md-3">
                    <label class="form-label required" for="input-model-plural">Nombre Plural</label>
                    <input type="text" class="form-control" id="input-model-plural" 
                           placeholder="ej: Marcas de Vehículos" value="${initialData.plural}" required>
                    <small class="form-text text-muted">Ej: "Catálogo de Medicamentos".</small>
                </div>
                <div class="col-md-2">
                    <label class="form-label" for="input-model-icono">Icono (Tabler)</label>
                    <div class="input-group">
                        <span class="input-group-text"><i id="preview-model-icon" class="${initialData.icono}"></i></span>
                        <input type="text" class="form-control font-monospace" id="input-model-icono" 
                               placeholder="ti ti-pill" value="${initialData.icono}"
                               oninput="document.getElementById('preview-model-icon').className = this.value || 'ti ti-list'">
                    </div>
                    <small class="form-text text-muted">Clase Tabler Icons.</small>
                </div>
                <div class="col-md-2">
                    <label class="form-label fw-bold" for="input-model-layout">Disposición de Grupos</label>
                    <select class="form-select" id="input-model-layout">
                        <option value="cards" ${initialData.layoutAgrupacion === 'cards' ? 'selected' : ''}>🎴 Tarjetas (Cards)</option>
                        <option value="tabs" ${initialData.layoutAgrupacion === 'tabs' ? 'selected' : ''}>🗂️ Pestañas (Tabs)</option>
                    </select>
                    <small class="form-text text-muted">Estilo de agrupación.</small>
                </div>
            </div>

            <!-- CONSTRUCTOR DE CAMPOS (TABLA LIMPIA) -->
            <div class="row mb-3">
                <div class="col-12 d-flex justify-content-between align-items-center mb-2">
                    <div>
                        <h5 class="text-primary mb-0"><i class="ti ti-columns me-1"></i> 2. Definición de Campos y Formularios</h5>
                        <small class="text-muted">Establece el orden, código, etiqueta, tipo y ancho. Usa <i class="ti ti-settings text-primary"></i> <strong>Configurar</strong> para reglas y opciones avanzadas.</small>
                    </div>
                    <button type="button" class="btn btn-sm btn-primary" id="btn-add-field-row">
                        <i class="ti ti-plus me-1"></i> Agregar Campo
                    </button>
                </div>
                <div class="col-12">
                    <div class="table-responsive border rounded">
                        <table class="table table-vcenter table-hover mb-0" id="table-fields-builder">
                            <thead class="table-light">
                                <tr>
                                    <th style="width: 7%;" class="text-center">Orden</th>
                                    <th style="width: 21%;">Código (Key)</th>
                                    <th style="width: 27%;">Etiqueta UI (Label)</th>
                                    <th style="width: 20%;">Tipo de Input</th>
                                    <th style="width: 13%;">Ancho (Grid)</th>
                                    <th style="width: 12%;" class="text-end">Acciones</th>
                                </tr>
                            </thead>
                            <tbody id="tbody-fields-builder">
                                <!-- Las filas se insertan dinámicamente vía JavaScript -->
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            <!-- 3. DESPLIEGUE Y PUBLICACIÓN EN OMNIA -->
            <div class="row mb-3 p-3 bg-light rounded border">
                <div class="col-12 mb-2">
                    <h5 class="text-primary mb-1"><i class="ti ti-rocket me-1"></i> 3. Despliegue y Publicación Automática en Omnia</h5>
                    <p class="text-muted small mb-3">Selecciona qué acción deseas ejecutar automáticamente al guardar este catálogo:</p>
                </div>

                <div class="col-12">
                    <div class="row g-3">
                        <!-- Opción 1: Módulo Físico (Methods) -->
                        <div class="col-md-4">
                            <div class="card card-sm h-100 border border-primary bg-white shadow-sm deploy-choice-card" id="card-choice-scaffolding" style="cursor: pointer;">
                                <div class="card-body">
                                    <div class="d-flex align-items-center mb-2">
                                        <input class="form-check-input me-2" type="radio" name="deployModeChoice" id="radio-mode-scaffolding" value="scaffolding" checked>
                                        <label class="form-check-label fw-bold text-dark" for="radio-mode-scaffolding">
                                            <i class="ti ti-folder-code text-primary me-1"></i> 1. Módulo Físico (Methods)
                                        </label>
                                    </div>
                                    <p class="text-muted small mb-2">Genera carpeta física en <code>methods/&lt;coleccion&gt;/</code> con los 7 archivos operativos (CRUD) y asocia al menú.</p>
                                    <div class="mt-2 deploy-suboption" id="suboption-scaffolding">
                                        <label class="form-label small fw-bold mb-1">Asociar al Menú:</label>
                                        <select class="form-select form-select-sm" id="designer-deploy-menu-scaffolding">
                                            ${menuOptionsHtml}
                                        </select>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <!-- Opción 2: Menú Dinámico Directo (Zero-Code) -->
                        <div class="col-md-4">
                            <div class="card card-sm h-100 border deploy-choice-card" id="card-choice-dynamic" style="cursor: pointer;">
                                <div class="card-body">
                                    <div class="d-flex align-items-center mb-2">
                                        <input class="form-check-input me-2" type="radio" name="deployModeChoice" id="radio-mode-dynamic" value="menu_dinamico">
                                        <label class="form-check-label fw-bold text-dark" for="radio-mode-dynamic">
                                            <i class="ti ti-bolt text-warning me-1"></i> 2. Menú Dinámico (Zero-Code)
                                        </label>
                                    </div>
                                    <p class="text-muted small mb-2">Crea documento en la colección <code>opciones</code> y lo asocia al menú sin generar archivos en disco.</p>
                                    <div class="mt-2 deploy-suboption" id="suboption-dynamic">
                                        <label class="form-label small fw-bold mb-1">Asociar al Menú:</label>
                                        <select class="form-select form-select-sm" id="designer-deploy-menu-dynamic">
                                            ${menuOptionsHtml}
                                        </select>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <!-- Opción 3: Tool de Proceso (Workflow) -->
                        <div class="col-md-4">
                            <div class="card card-sm h-100 border deploy-choice-card" id="card-choice-process" style="cursor: pointer;">
                                <div class="card-body">
                                    <div class="d-flex align-items-center mb-2">
                                        <input class="form-check-input me-2" type="radio" name="deployModeChoice" id="radio-mode-process" value="tool_proceso">
                                        <label class="form-check-label fw-bold text-dark" for="radio-mode-process">
                                            <i class="ti ti-tool text-success me-1"></i> 3. Tool de Procesos
                                        </label>
                                    </div>
                                    <p class="text-muted small mb-2">Vincula este catálogo como una herramienta embebida dentro de un flujo de trabajo (BPM/Proceso).</p>
                                    <div class="mt-2 deploy-suboption" id="suboption-process">
                                        <label class="form-label small fw-bold mb-1">Proceso Destino:</label>
                                        <select class="form-select form-select-sm mb-2" id="designer-deploy-process-select">
                                            ${procesoOptionsHtml}
                                        </select>
                                        <label class="form-label small fw-bold mb-1">Campo Foráneo Padre (FK):</label>
                                        <input type="text" class="form-control form-control-sm font-monospace" id="designer-deploy-parentfield" placeholder="ej: reclamoId, cotizacionId">
                                    </div>
                                </div>
                            </div>
                        </div>

                        <!-- Opción 4: Solo guardar modelo -->
                        <div class="col-12 mt-2 pt-2 border-top">
                            <div class="form-check">
                                <input class="form-check-input" type="radio" name="deployModeChoice" id="radio-mode-none" value="none">
                                <label class="form-check-label text-muted small" for="radio-mode-none">
                                    <i class="ti ti-device-floppy me-1"></i> Solo guardar el esquema del modelo (sin publicar en menús ni herramientas por ahora)
                                </label>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </form>
    </div>
    <div class="card-footer d-flex justify-content-between align-items-center">
        <span class="text-muted small"><i class="ti ti-shield-check me-1 text-success"></i>Al guardar, el archivo de esquema se compila instantáneamente en <code>forms/modelos/</code>.</span>
        <div>
            <button type="button" class="btn btn-secondary action-back-models-list me-2">
                Cancelar
            </button>
            <button type="button" class="btn btn-success action-save-model-schema">
                <i class="ti ti-device-floppy me-1"></i> Guardar y Generar Catálogo
            </button>
        </div>
    </div>
</div>
`;

    return {
        textbody,
        logicFile: 'modelEditor.js'
    };
}

module.exports = { formEditorModelo };
