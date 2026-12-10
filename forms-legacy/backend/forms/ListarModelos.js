const { listExistingModels } = require('./modelGenerator.js');
const APIError = require('../../utils/APIError.js');

/**
 * Façade para listar todos los modelos de catálogos configurados
 * @param {object} db - Conexión a DB
 * @param {object} datos - Payload
 * @param {object} userContext - Contexto del usuario
 * @returns {object} { textbody, logicFile: 'modelEditor.js' }
 */
async function ListarModelosForms(db, datos = {}, userContext) {
    try {
        const models = await listExistingModels(db);

        let rowsHtml = '';
        if (models.length === 0) {
            rowsHtml = `<tr><td colspan="5" class="text-center py-4 text-muted">No hay modelos de catálogos configurados todavía. ¡Crea el primero!</td></tr>`;
        } else {
            models.forEach(m => {
                const sourceBadge = m.source === 'mongo'
                    ? '<span class="badge bg-green-lt font-monospace small"><i class="ti ti-database me-1"></i>MongoDB</span>'
                    : '<span class="badge bg-secondary-lt font-monospace small"><i class="ti ti-file-code me-1"></i>Archivo</span>';

                rowsHtml += `
                    <tr>
                        <td>
                            <div class="d-flex align-items-center">
                                <span class="avatar avatar-sm bg-primary-lt me-2">
                                    <i class="${m.icono} fs-3"></i>
                                </span>
                                <div>
                                    <strong class="text-dark">${m.plural}</strong>
                                    <div class="text-muted small">${m.singular}</div>
                                </div>
                            </div>
                        </td>
                        <td><span class="badge bg-blue-lt font-monospace">${m.coleccion}</span></td>
                        <td><span class="badge bg-purple-lt font-monospace fw-bold">v${m.version || 1}</span></td>
                        <td><span class="badge bg-secondary">${m.fieldsCount} campos</span></td>
                        <td>${sourceBadge}</td>
                        <td class="text-end" nowrap>
                            <button type="button" class="btn btn-sm btn-outline-success action-deploy-model me-1" 
                                    data-coleccion="${m.coleccion}" data-plural="${m.plural}" data-icono="${m.icono}" title="Desplegar / Publicar Catálogo">
                                <i class="ti ti-rocket me-1"></i> Desplegar
                            </button>
                            <button type="button" class="btn btn-sm btn-outline-primary action-preview-catalog me-1" 
                                    data-coleccion="${m.coleccion}" title="Ver Catálogo en Vivo">
                                <i class="ti ti-external-link me-1"></i> Abrir
                            </button>
                            <button type="button" class="btn btn-sm btn-icon btn-outline-primary action-edit-model-ia me-1" 
                                    data-coleccion="${m.coleccion}" title="Editar y Versionar con IA">
                                <i class="ti ti-sparkles"></i>
                            </button>
                            <button type="button" class="btn btn-sm btn-icon btn-outline-info action-edit-model-schema me-1" 
                                    data-coleccion="${m.coleccion}" title="Editar Definición Visualmente">
                                <i class="ti ti-pencil"></i>
                            </button>
                            <button type="button" class="btn btn-sm btn-icon btn-outline-danger action-delete-model-file" 
                                    data-coleccion="${m.coleccion}" data-plural="${m.plural}" title="Eliminar Modelo">
                                <i class="ti ti-trash"></i>
                            </button>
                        </td>
                    </tr>
                `;
            });
        }

        const textbody = `
        <div class="card">
            <div class="card-header d-flex justify-content-between align-items-center">
                <div>
                    <h3 class="card-title mb-0">
                        <i class="ti ti-database-cog me-2 text-primary"></i>Editor de Modelos y Catálogos
                    </h3>
                    <p class="text-muted small mb-0">Diseña y administra catálogos y colecciones secundarias de forma 100% visual y automática.</p>
                </div>
                <div>
                    <button type="button" class="btn btn-primary action-new-model-schema">
                        <i class="ti ti-plus me-1"></i> Diseñar Nuevo Catálogo
                    </button>
                </div>
            </div>
            <div class="card-body p-0">
                <div class="table-responsive">
                    <table class="table table-vcenter card-table table-striped table-hover">
                        <thead>
                            <tr>
                                <th>Nombre del Catálogo</th>
                                <th>Colección MongoDB</th>
                                <th>Versión</th>
                                <th>Campos</th>
                                <th>Almacenamiento / Origen</th>
                                <th class="w-1 text-end">Acciones</th>
                            </tr>
                        </thead>
                        <tbody>${rowsHtml}</tbody>
                    </table>
                </div>
            </div>
            <div class="card-footer text-muted d-flex justify-content-between align-items-center">
                <span>Total de Catálogos Registrados: <strong>${models.length}</strong></span>
                <span class="small"><i class="ti ti-info-circle me-1"></i>Los cambios en los esquemas se aplican de forma inmediata sin reiniciar el servidor.</span>
            </div>
        </div>

        <!-- Modal de Despliegue de Catálogo -->
        <div class="modal modal-blur fade" id="modal-deploy-catalog" tabindex="-1" role="dialog" aria-hidden="true">
            <div class="modal-dialog modal-lg modal-dialog-centered" role="document">
                <div class="modal-content">
                    <div class="modal-header bg-primary text-white">
                        <h5 class="modal-title text-white">
                            <i class="ti ti-rocket me-2"></i>Desplegar Catálogo: <span id="deploy-modal-title" class="fw-bold"></span>
                        </h5>
                        <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal" aria-label="Close"></button>
                    </div>
                    <div class="modal-body">
                        <input type="hidden" id="deploy-hidden-coleccion" value="">
                        <input type="hidden" id="deploy-hidden-plural" value="">
                        <input type="hidden" id="deploy-hidden-icono" value="">

                        <p class="text-muted mb-3">Selecciona la modalidad en la que deseas desplegar y habilitar este catálogo en Omnia:</p>

                        <!-- Botones de Pestaña Segmentados (Sin dependencias frágiles de Bootstrap) -->
                        <div class="row g-2 mb-3" id="deploy-tab-btn-group">
                            <div class="col-4">
                                <button type="button" class="btn btn-outline-primary w-100 py-2 active deploy-tab-btn" data-target-tab="tab-scaffolding" id="tab-btn-scaffolding">
                                    <i class="ti ti-folder-code d-block fs-2 mb-1"></i>
                                    <span class="fw-bold d-block">1. Módulo Físico</span>
                                    <small class="text-muted d-block" style="font-size: 0.72rem;">(Methods)</small>
                                </button>
                            </div>
                            <div class="col-4">
                                <button type="button" class="btn btn-outline-warning w-100 py-2 deploy-tab-btn" data-target-tab="tab-dynamic" id="tab-btn-dynamic">
                                    <i class="ti ti-bolt d-block fs-2 mb-1"></i>
                                    <span class="fw-bold d-block">2. Menú Dinámico</span>
                                    <small class="text-muted d-block" style="font-size: 0.72rem;">(Zero-Code)</small>
                                </button>
                            </div>
                            <div class="col-4">
                                <button type="button" class="btn btn-outline-success w-100 py-2 deploy-tab-btn" data-target-tab="tab-process" id="tab-btn-process">
                                    <i class="ti ti-tool d-block fs-2 mb-1"></i>
                                    <span class="fw-bold d-block">3. Tool de Proceso</span>
                                    <small class="text-muted d-block" style="font-size: 0.72rem;">(Workflow)</small>
                                </button>
                            </div>
                        </div>

                        <div class="pt-2" id="deployTabPanesContainer">
                            <!-- Tab 1: Scaffolding Físico -->
                            <div class="deploy-tab-pane d-block" id="tab-scaffolding">
                                <div class="alert alert-info">
                                    <h4 class="alert-title"><i class="ti ti-info-circle me-1"></i>Generación Física de Código en backend/src/methods/</h4>
                                    <div class="text-muted small">
                                        Generará una carpeta independiente con los archivos <code>modelo.js</code>, <code>service.js</code>, <code>grid.js</code>, <code>formulario.js</code>, <code>Listar.js</code>, <code>Insert.js</code>, <code>delete.js</code> y el frontend <code>.js</code>, registrará los métodos en whitelist y creará la opción asociada al menú.
                                    </div>
                                </div>
                                <div class="mb-3">
                                    <label class="form-label fw-bold">Menú Destino en Omnia:</label>
                                    <select class="form-select" id="deploy-scaffolding-menu">
                                        <option value="">Cargando menús...</option>
                                    </select>
                                    <small class="form-hint">Elige en qué grupo de menú aparecerá la opción generada.</small>
                                </div>
                            </div>

                            <!-- Tab 2: Menú Dinámico Zero-Code -->
                            <div class="deploy-tab-pane d-none" id="tab-dynamic">
                                <div class="alert alert-warning">
                                    <h4 class="alert-title"><i class="ti ti-bolt me-1"></i>Publicación Directa en BD (Zero-Code)</h4>
                                    <div class="text-muted small">
                                        No crea archivos en disco. Registra un documento en la colección <code>opciones</code> configurado para ser renderizado en tiempo real por el motor dinámico de Omnia con soporte completo de ordenamiento, filtros y búsqueda.
                                    </div>
                                </div>
                                <div class="mb-3">
                                    <label class="form-label fw-bold">Menú Destino en Omnia:</label>
                                    <select class="form-select" id="deploy-dynamic-menu">
                                        <option value="">Cargando menús...</option>
                                    </select>
                                    <small class="form-hint">La opción quedará disponible inmediatamente para los usuarios con permiso en ese menú.</small>
                                </div>
                            </div>

                            <!-- Tab 3: Tool de Proceso -->
                            <div class="deploy-tab-pane d-none" id="tab-process">
                                <div class="alert alert-success">
                                    <h4 class="alert-title"><i class="ti ti-tool me-1"></i>Herramienta de Flujo de Trabajo (BPM / Proceso)</h4>
                                    <div class="text-muted small">
                                        Vincula este catálogo como una herramienta embebida o modal dentro de un proceso de negocio (como Reclamos o Cotizaciones), filtrando automáticamente por el ID del registro padre.
                                    </div>
                                </div>
                                <div class="mb-3">
                                    <label class="form-label fw-bold">Proceso Destino:</label>
                                    <select class="form-select" id="deploy-process-select">
                                        <option value="">Cargando procesos...</option>
                                    </select>
                                </div>
                                <div class="row">
                                    <div class="col-md-6 mb-3">
                                        <label class="form-label fw-bold">Campo Foráneo Padre (FK):</label>
                                        <input type="text" class="form-control font-monospace" id="deploy-process-parentfield" placeholder="ej: reclamoId, cotizacionId, polizaId">
                                        <small class="form-hint">Nombre de la propiedad en este catálogo que almacena el _id del padre.</small>
                                    </div>
                                    <div class="col-md-6 mb-3">
                                        <label class="form-label fw-bold">Título de la Herramienta:</label>
                                        <input type="text" class="form-control" id="deploy-process-title" placeholder="ej: Facturas del Reclamo">
                                        <small class="form-hint">Texto que aparecerá en el botón del toolbar del proceso.</small>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div id="deploy-feedback-alert" class="alert d-none mt-3"></div>
                    </div>
                    <div class="modal-footer">
                        <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Cerrar</button>
                        <button type="button" class="btn btn-primary" id="btn-execute-deploy">
                            <i class="ti ti-check me-1"></i> Ejecutar Despliegue
                        </button>
                    </div>
                </div>
            </div>
        </div>
        `;

        return {
            textbody,
            logicFile: 'modelEditor.js'
        };
    } catch (error) {
        console.error('❌ Error en ListarModelosForms:', error);
        if (error instanceof APIError) throw error;
        throw new APIError(`Fallo al listar modelos: ${error.message}`, 500);
    }
}

module.exports = { ListarModelosForms };
