
/**
 * @file frontend/src/js/forms/vistaProcesos.js
 * @description Lógica para el Portal de Trabajo (Operación de Procesos) con análisis automático por IA.
 */

// Usamos var o verificamos existencia para evitar errores de re-declaración si el script se carga múltiples veces
window.portalData = window.portalData || {
    procesos: [],
    userId: null,
    procesoSeleccionado: null,
    rolSeleccionado: null,
    registrosActuales: [],
    configActual: null,
    registroActivo: null,
    herramientaDialog: null,
    analisisDialog: null, // MEJORA: Referencia al nuevo modal de análisis
    vistaActual: 'grid'
};

// Referencia local para conveniencia
var portalData = window.portalData;

window.vistaProcesos_index = function () {
    console.log('Iniciando Portal de Trabajo...');
    portalData.vistaActual = 'grid';
    portalData.procesoSeleccionado = null;
    portalData.rolSeleccionado = null;
    portalData.registrosActuales = [];
    portalData.registroActivo = null;
    portalData.configActual = null;

    const initDataTag = document.getElementById('portal-data-init');
    if (initDataTag) {
        try {
            const data = JSON.parse(initDataTag.textContent);
            portalData.procesos = data.procesos || [];
            portalData.userId = data.userId;
        } catch (e) {
            console.error("Error al parsear datos de inicialización:", e);
        }
    }

    // Inicializar la referencia al modal de Bootstrap
    const dialogEl = document.getElementById('portal-herramienta-dialog');
    if (dialogEl) {
        portalData.herramientaDialog = new bootstrap.Modal(dialogEl);
    }

    // MEJORA: Inicializar referencia al modal de análisis
    const analisisDialogEl = document.getElementById('portal-analisis-dialog');
    if (analisisDialogEl) {
        portalData.analisisDialog = new bootstrap.Modal(analisisDialogEl);
    }

    setupPortalEventListeners();
};

function setupPortalEventListeners() {
    const selectProceso = document.getElementById('portal-select-proceso');
    const selectRol = document.getElementById('portal-select-rol');
    const inputSearch = document.getElementById('portal-search');
    const btnCloseAi = document.getElementById('btn-close-ai');
    const btnSendChat = document.getElementById('btn-send-chat');
    const chatInput = document.getElementById('chat-input');
    const btnRefreshGrid = document.getElementById('btn-refresh-grid');

    // --- INICIO: Lógica para Selector de Vista ---
    document.querySelectorAll('[data-vista]').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const nuevaVista = e.currentTarget.getAttribute('data-vista');
            if (portalData.vistaActual !== nuevaVista) {
                portalData.vistaActual = nuevaVista;
                document.querySelectorAll('[data-vista]').forEach(b => b.classList.remove('active'));
                e.currentTarget.classList.add('active');
                
                const selP = document.getElementById('portal-select-proceso');
                const selR = document.getElementById('portal-select-rol');
                if (selP?.value && selR?.value && portalData.rolSeleccionado) {
                    handleRolChange(portalData.rolSeleccionado);
                }
            }
        });
    });
    // --- FIN: Lógica para Selector de Vista ---

    // Remover listeners previos para evitar duplicidad
    if (selectProceso) {
        const newSelect = selectProceso.cloneNode(true);
        selectProceso.parentNode.replaceChild(newSelect, selectProceso);
        newSelect.addEventListener('change', (e) => handleProcesoChange(e.target.value));
    }

    if (selectRol) {
        const newSelect = selectRol.cloneNode(true);
        selectRol.parentNode.replaceChild(newSelect, selectRol);
        newSelect.addEventListener('change', (e) => handleRolChange(e.target.value));
    }

    if (btnRefreshGrid) {
        const newBtn = btnRefreshGrid.cloneNode(true);
        btnRefreshGrid.parentNode.replaceChild(newBtn, btnRefreshGrid);
        newBtn.addEventListener('click', () => {
            const selP = document.getElementById('portal-select-proceso');
            const selR = document.getElementById('portal-select-rol');
            const procesoVal = selP ? selP.value : '';
            const rolVal = selR ? selR.value : '';

            if (!procesoVal || !rolVal || !portalData.procesoSeleccionado || !portalData.rolSeleccionado) {
                if (typeof window.showToast === 'function') {
                    window.showToast('Por favor selecciona primero un proceso y un rol.', 'warning');
                } else if (typeof showToast === 'function') {
                    showToast('Por favor selecciona primero un proceso y un rol.', 'warning');
                }
                return;
            }

            handleRolChange(portalData.rolSeleccionado);
        });
    }

    if (inputSearch) {
        inputSearch.addEventListener('input', (e) => filtrarVista(e.target.value));
    }

    btnCloseAi?.addEventListener('click', () => toggleAiSidebar(false));

    if (btnSendChat) {
        const newBtn = btnSendChat.cloneNode(true);
        btnSendChat.parentNode.replaceChild(newBtn, btnSendChat);
        newBtn.addEventListener('click', enviarMensajeChat);
    }

    if (chatInput) {
        const newIn = chatInput.cloneNode(true);
        chatInput.parentNode.replaceChild(newIn, chatInput);
        newIn.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') enviarMensajeChat();
        });
    }

    // Escuchar el evento genérico de actualización emitido por los formularios/CRMs
    if (!window._portalGridListenerAttached) {
        window._portalGridListenerAttached = true;
        document.addEventListener('actualizarGrid', function() {
            if (window.portalData && window.portalData.rolSeleccionado) {
                console.log("Evento 'actualizarGrid' capturado. Refrescando la bandeja del Portal de Trabajo...");
                handleRolChange(window.portalData.rolSeleccionado);
            }
        });
    }
}

function handleProcesoChange(procesoId) {
    portalData.procesoSeleccionado = portalData.procesos.find(p => p._id === procesoId);
    const selectRol = document.getElementById('portal-select-rol');

    if (!portalData.procesoSeleccionado || !selectRol) return;

    const rolesUsuario = portalData.procesoSeleccionado.roles.filter(rol =>
        rol.associated_users && Array.isArray(rol.associated_users) &&
        rol.associated_users.some(uId => uId.toString() === portalData.userId.toString())
    );

    selectRol.innerHTML = '<option value="" selected disabled>Seleccione un rol...</option>' +
        rolesUsuario.map(r => `<option value="${r.id}">${r.nombre}</option>`).join('');

    // 1. Configurar la vista inicial por defecto del proceso si está definida en config_visual
    const configVisual = portalData.procesoSeleccionado.config_visual || {};
    const vistaDefecto = configVisual.vista_inicial || configVisual.vista_por_defecto || configVisual.defaultView || 'grid';
    portalData.vistaActual = vistaDefecto;

    document.querySelectorAll('[data-vista]').forEach(b => {
        if (b.getAttribute('data-vista') === vistaDefecto) {
            b.classList.add('active');
        } else {
            b.classList.remove('active');
        }
    });

    selectRol.disabled = false;
    document.getElementById('portal-main-content').innerHTML = '<div class="text-center p-5"><p class="text-muted">Seleccione un rol para continuar.</p></div>';
    document.getElementById('portal-toolbar-container').innerHTML = '';

    // Limpiar el filtro de estados al cambiar de proceso
    const filtersContainer = document.getElementById('portal-filters-container');
    if (filtersContainer) filtersContainer.innerHTML = '<select id="portal-estado-filter" class="form-select" disabled><option value="">Todos</option></select>';

    toggleAiSidebar(false);
}

async function handleRolChange(rolId) {
    portalData.rolSeleccionado = rolId;
    const container = document.getElementById('portal-main-content');
    container.innerHTML = '<div class="text-center p-5"><div class="spinner-border text-primary"></div><p class="mt-2">Cargando bandeja...</p></div>';

    try {
        const form = document.createElement('form');
        const iP = document.createElement('input'); iP.name = 'procesoId'; iP.value = portalData.procesoSeleccionado._id; form.appendChild(iP);
        const iR = document.createElement('input'); iR.name = 'rolId'; iR.value = rolId; form.appendChild(iR);
        const iV = document.createElement('input'); iV.name = 'vista'; iV.value = portalData.vistaActual; form.appendChild(iV);

        const response = await callFormDbAPI('cargarRegistrosBandeja', form);

        // Resetear selección de registro y ocultar panel lateral de IA
        portalData.registroActivo = null;
        toggleAiSidebar(false);

        if (response && response.data && response.data.textbody) {
            const result = response.data.textbody;
            portalData.registrosActuales = result.registros || [];
            portalData.configActual = result;

            const rolConfig = portalData.procesoSeleccionado.roles.find(r => r.id === rolId);
            if (rolConfig && rolConfig.associated_states && rolConfig.associated_states.length > 0) {
                const statesParaFiltrar = (portalData.configActual.estados || []).filter(e => rolConfig.associated_states.includes(e.id));
                renderEstadoFilter(statesParaFiltrar);
            } else {
                const filtersContainer = document.getElementById('portal-filters-container');
                if (filtersContainer) filtersContainer.innerHTML = '';
            }

            renderPortalToolbar(result.herramientas);

            // Lógica de renderizado de tarjetas Kanban optimizada (Instantánea en 1 solo viaje)
            let renderedCardBodies = result.renderedCardBodies || {};
            const configVisual = (portalData.procesoSeleccionado && portalData.procesoSeleccionado.config_visual) ? portalData.procesoSeleccionado.config_visual : {};
            const customRendererName = configVisual.cardRenderer;

            // Fallback de contingencia por si no vinieran pre-renderizadas
            if (portalData.vistaActual === 'kanban' && customRendererName && Object.keys(renderedCardBodies).length === 0) {
                const allRecords = Object.values(portalData.registrosActuales).flat();
                if (allRecords.length > 0) {
                    try {
                        const rendererForm = document.createElement('form');
                        const iP_r = document.createElement('input'); iP_r.name = 'procesoId'; iP_r.value = portalData.procesoSeleccionado._id; rendererForm.appendChild(iP_r);
                        const iRenderer = document.createElement('input'); iRenderer.name = 'rendererName'; iRenderer.value = customRendererName; rendererForm.appendChild(iRenderer);
                        const iRegs = document.createElement('input'); iRegs.name = 'registros'; iRegs.value = JSON.stringify(allRecords); rendererForm.appendChild(iRegs);
                        const iProceso = document.createElement('input'); iProceso.name = 'proceso'; iProceso.value = JSON.stringify(portalData.procesoSeleccionado); rendererForm.appendChild(iProceso);

                        const rendererResponse = await callFormDbAPI('renderKanbanCards', rendererForm);
                        if (rendererResponse && rendererResponse.data && rendererResponse.data.textbody) {
                            renderedCardBodies = rendererResponse.data.textbody;
                        }
                    } catch (eFallback) {
                        console.warn("[Kanban] Fallback a renderizador estándar:", eFallback);
                    }
                }
            }

            if (portalData.vistaActual === 'kanban') {
                renderKanbanView(result.registros, result.estados, result.columnas, renderedCardBodies);
            } else {
                renderPortalGrid(result.registros, result.columnas);
            }

        } else {
            throw new Error("No se recibieron datos válidos del servidor.");
        }
    } catch (error) {
        container.innerHTML = `<div class="alert alert-danger">${error.message}</div>`;
    }
}

function renderEstadoFilter(states) {
    const container = document.getElementById('portal-filters-container');
    if (!container) return;
    if (!states || states.length === 0) {
        container.innerHTML = '<select id="portal-estado-filter" class="form-select" disabled><option value="">Todos</option></select>';
        return;
    }

    container.innerHTML = `
        <select id="portal-estado-filter" class="form-select border-secondary-subtle">
            <option value="">Todos los Estados (${states.length})</option>
            ${states.map(s => `<option value="${s.id}">${s.label || s.nombre || s.id}</option>`).join('')}
        </select>
    `;

    document.getElementById('portal-estado-filter').addEventListener('change', () => {
        const searchInput = document.getElementById('portal-search');
        const searchTerm = searchInput ? searchInput.value : '';
        filtrarVista(searchTerm);
    });
}

function renderPortalToolbar(herramientas) {
    const container = document.getElementById('portal-toolbar-container');
    if (!container) return;
    const herramientasArray = [].concat(herramientas || []);

    if (herramientasArray.length === 0) {
        container.innerHTML = '';
        return;
    }

    container.innerHTML = herramientasArray.map(h => {
        const herramientaId = h._id || h.id;
        return `<button class="btn btn-white shadow-sm border-0 btn-sm" onclick="window.ejecutarHerramientaPortal('${herramientaId}', '${h.metodo}', '${h.descripcion}')">
                    <i class="ti ${h.icono || 'ti-tool'} me-2 text-primary"></i>${h.descripcion}
                </button>`;
    }).join('');
}


function renderPortalGrid(registros, columnas) {
    const container = document.getElementById('portal-main-content');
    if (!container) return;
    if (!registros || registros.length === 0) {
        container.innerHTML = '<div class="card border-0 shadow-sm" style="min-height: 500px;"><div class="card-body text-center p-5"><p class="text-muted">Sin registros que coincidan con los filtros.</p></div></div>';
        return;
    }

    const colsAMostrar = columnas || [];

    let html = `
    <div class="card border-0 shadow-sm">
        <div class="card-body p-0 table-responsive">
            <table class="table table-vcenter table-hover card-table">
                <thead>
                    <tr>
                        ${colsAMostrar.map(c => `<th class="text-uppercase small fw-bold text-nowrap">${c.replace(/_/g, ' ')}</th>`).join('')}
                        <th class="text-center">Acciones</th>
                    </tr>
                </thead>
                <tbody>
                    ${registros.map(reg => {
        const estadoCfg = portalData.configActual.estados.find(e => e.id === reg.estado || e.label === reg.estado);
        const borderColor = estadoCfg ? estadoCfg.color : 'transparent';

        const accionesRegistro = (portalData.configActual.acciones || []).filter(a => !a.estado_origen || a.estado_origen === reg.estado);
        const isActive = portalData.registroActivo && portalData.registroActivo._id === reg._id;

        return `
                        <tr onclick="window.abrirDetalleRegistro('${reg._id}')" 
                            class="registro-row ${isActive ? 'active bg-primary-lt' : ''}"
                            data-id="${reg._id}"
                            style="cursor:pointer; border-left: 4px solid ${borderColor}; transition: all 0.2s;">
                            ${colsAMostrar.map(c => {
            if (c === 'estado') {
                return `<td class="text-center">${renderBadgeEstado(reg[c])}</td>`;
            }
            let val = reg[c];
            if (typeof val === 'object' && val !== null) val = '<span class="text-muted small">[Data]</span>';
            return `<td>${val || '-'}</td>`;
        }).join('')}
                            <td class="text-center" onclick="event.stopPropagation()">
                                <div class="dropdown">
                                    <button class="btn btn-ghost-secondary btn-icon btn-sm dropdown-toggle" data-bs-toggle="dropdown" aria-expanded="false">
                                        <i class="ti ti-dots-vertical"></i>
                                    </button>
                                    <div class="dropdown-menu dropdown-menu-end shadow-lg border-0">
                                        ${portalData.configActual.config_visual?.onCardDoubleClick ? 
                                            `<a class="dropdown-item text-primary" href="#" onclick="window.ejecutarAccionTarjetaKanban('${portalData.configActual.config_visual.onCardDoubleClick}', '${reg._id}')"><i class="ti ti-pencil me-2"></i> Editar Registro</a>` 
                                            : ''}
                                        ${(portalData.configActual.estados && portalData.configActual.estados.length > 0 && reg.estado === portalData.configActual.estados[0].id) ? 
                                            `<a class="dropdown-item text-danger" href="#" onclick="window.eliminarRegistroProcesoFrontend('${reg._id}')"><i class="ti ti-trash me-2"></i> Eliminar Registro</a>` 
                                            : ''}
                                        <div class="dropdown-divider"></div>
                                        <div class="dropdown-header">Transiciones disponibles</div>
                                        ${accionesRegistro.length > 0 ?
                accionesRegistro.map(a => `<a class="dropdown-item d-flex align-items-center gap-2" href="#" onclick="window.ejecutarAccionProcesoIA('${portalData.procesoSeleccionado._id}', '${reg._id}', '${a.id}')"><i class="ti ti-arrow-forward text-muted"></i>${a.label}</a>`).join('')
                : '<span class="dropdown-item disabled">Sin acciones</span>'}
                                    </div>
                                </div>
                            </td>
                        </tr>
                    `}).join('')}
                </tbody>
            </table>
        </div>
    </div>
    `;
    container.innerHTML = html;
}


// =================================================================================================
// Lógica y Renderizadores Personalizados para Kanban
// =================================================================================================

/**
 * @namespace kanbanCardRenderers
 * @description (DEPRECADO) Almacena funciones de frontend. El nuevo sistema llama a un método de backend para renderizar las tarjetas.
 */
const kanbanCardRenderers = {
    plantillaCobranza: (reg) => {
        const monto = reg.monto_deuda || reg.monto || 0;
        const diasMora = reg.dias_mora || 0;
        return `
            <div class="mt-2 text-muted" style="font-size: 0.8rem;">
                <p class="mb-1"><strong>Deudor:</strong> ${reg.nombre_deudor || 'N/A'}</p>
                <p class="mb-1"><strong>Monto:</strong> <span class="badge bg-red-lt">$${monto.toLocaleString()}</span></p>
                <p class="mb-0"><strong>Días en mora:</strong> ${diasMora}</p>
            </div>
        `;
    }
};

/**
 * @namespace kanbanCardActions
 * @description (DEPRECADO) Almacena funciones de frontend. La nueva implementación llama a herramientas de backend directamente.
 */
const kanbanCardActions = {
    // Este objeto se mantiene por si se necesita en el futuro, pero la lógica principal ha cambiado.
};

/**
 * Renderizador por defecto para tarjetas Kanban si no se especifica uno personalizado.
 * @param {object} reg El objeto del registro.
 * @param {string[]} colsAMostrar Las columnas a mostrar según la configuración.
 * @returns {string} El HTML interno para la tarjeta.
 */
function defaultCardRenderer(reg, colsAMostrar) {
    // Muestra los campos 2 y 3 (índices 1 y 2) para más contexto.
    return colsAMostrar.slice(1, 3).map(col => `
        <p class="card-text small text-muted mb-1">
            <strong class="text-dark">${col.replace(/_/g, ' ')}:</strong> ${reg[col] || '-'}
        </p>
    `).join('');
}

function renderKanbanView(registrosAgrupados, estados, columnas, renderedCardBodies = {}) {
    const container = document.getElementById('portal-main-content');
    if (!container) return;

    const colsAMostrar = columnas.filter(c => c !== 'estado' && c !== '_id');
    const configVisual = (portalData.procesoSeleccionado && portalData.procesoSeleccionado.config_visual) ? portalData.procesoSeleccionado.config_visual : {};

    const html = `
        <div class="kanban-board-container d-flex gap-3" style="overflow-x: auto; padding-bottom: 1rem;">
            ${(estados || []).map(estado => {
        const registros = registrosAgrupados[estado.id] || [];
        const color = estado.color || '#6c757d';
        return `
                <div class="card kanban-column" data-estado-id="${estado.id}" style="min-width: 300px; width: 300px;">
                    <div class="card-status-top" style="background-color: ${color};"></div>
                    <div class="card-header">
                        <h5 class="card-title mb-0 d-flex justify-content-between align-items-center w-100">
                            <span class="text-uppercase small fw-bold">${estado.label}</span>
                            <span class="badge bg-danger-lt kanban-column-counter" data-estado-id="${estado.id}">${registros.length}</span>
                        </h5>
                    </div>
                    <div class="card-body kanban-cards-container p-3" data-estado-id="${estado.id}" style="min-height: 150px; max-height: 60vh; overflow-y: auto; background-color: #f8f9fa;">
                        ${registros.map(reg => {
            let cardBodyHtml = '';
            let customActionIconHtml = '';

            // Lógica de renderizado de cuerpo de tarjeta
            if (renderedCardBodies && renderedCardBodies[reg._id]) {
                cardBodyHtml = renderedCardBodies[reg._id];
            } else {
                cardBodyHtml = defaultCardRenderer(reg, colsAMostrar);
            }

            // Icono de acción personalizada
            const customActionName = configVisual.onCardDoubleClick;
            if (customActionName) {
                const actionCall = `event.stopPropagation(); window.ejecutarAccionTarjetaKanban('${customActionName}', '${reg._id}')`;
                customActionIconHtml = `<i class="ti ti-bolt text-muted" style="cursor:pointer;" title="Ejecutar: ${customActionName}" onclick="${actionCall}"></i>`;
            }

            const accionesRegistro = (portalData.configActual.acciones || []).filter(a => !a.estado_origen || a.estado_origen === reg.estado);
            return `
                            <div class="card kanban-card mb-3" data-id="${reg._id}" data-estado-origen="${reg.estado}" style="border-left: 4px solid ${color}; box-shadow: 0 1px 4px ${color}40;">
                                <div class="card-body p-3">
                                    <div class="d-flex justify-content-between align-items-start gap-2">
                                        <div class="d-flex align-items-center gap-2 flex-grow-1">
                                            <i class="ti ti-grip-vertical text-muted kanban-drag-handle" style="cursor: grab;" title="Arrastrar para mover"></i>
                                            ${customActionIconHtml}
                                            <h6 class="card-title mb-0 ms-1" style="font-size: 0.9rem; cursor:pointer;" onclick="window.abrirDetalleRegistro('${reg._id}')">${reg[colsAMostrar[0]] || 'Sin Título'}</h6>
                                        </div>
                                        <div class="dropdown">
                                            <button class="btn btn-ghost-secondary btn-icon btn-sm dropdown-toggle" data-bs-toggle="dropdown" aria-expanded="false" onclick="event.stopPropagation()">
                                                <i class="ti ti-dots-vertical"></i>
                                            </button>
                                            <div class="dropdown-menu dropdown-menu-end shadow-lg border-0">
                                                 <div class="dropdown-header">Transiciones</div>
                                                 ${accionesRegistro.length > 0 ?
                    accionesRegistro.map(a => `<a class="dropdown-item" href="#" onclick="event.stopPropagation(); window.ejecutarAccionProcesoIA('${portalData.procesoSeleccionado._id}', '${reg._id}', '${a.id}')">${a.label}</a>`).join('')
                    : '<span class="dropdown-item disabled">Sin acciones</span>'}
                                            </div>
                                        </div>
                                    </div>
                                    <div style="padding-left: 24px;">
                                        ${cardBodyHtml}
                                    </div>
                                </div>
                            </div>
                        `}).join('')}
                        ${registros.length === 0 ? '<p class="text-muted small text-center mt-3">Arrastra una tarjeta aquí.</p>' : ''}
                    </div>
                </div>
            `}).join('')}
        </div>`;

    container.innerHTML = html;
    initKanbanDragAndDrop();
}

function initKanbanDragAndDrop() {
    if (typeof Sortable === 'undefined') {
        console.error('La librería SortableJS no está cargada y es necesaria para el Drag & Drop.');
        return;
    }

    const containers = document.querySelectorAll('.kanban-cards-container');

    containers.forEach(container => {
        if (container.sortableInstance) {
            container.sortableInstance.destroy();
        }

        container.sortableInstance = new Sortable(container, {
            group: 'kanban-board',
            handle: '.kanban-drag-handle',
            animation: 150,
            ghostClass: 'kanban-card-ghost',
            onEnd: async function (evt) {
                if (evt.from === evt.to) return;

                const registroId = evt.item.getAttribute('data-id');
                const fromStateId = evt.from.getAttribute('data-estado-id');
                const toStateId = evt.to.getAttribute('data-estado-id');

                const accion = portalData.configActual.acciones.find(a => a.estado_origen === fromStateId && a.estado_destino === toStateId);

                if (accion) {
                    const accionIniciada = await window.ejecutarAccionProcesoIA(portalData.procesoSeleccionado._id, registroId, accion.id);

                    if (!accionIniciada) {
                        evt.from.appendChild(evt.item);
                    }
                } else {
                    evt.from.appendChild(evt.item);
                    alert(`La transición del estado '${fromStateId}' a '${toStateId}' no está permitida en este proceso.`);
                }

                // Recalcular contadores de tarjetas en cada columna
                document.querySelectorAll('.kanban-column').forEach(column => {
                    const counter = column.querySelector('.kanban-column-counter');
                    if (counter) {
                        const totalVisibles = column.querySelectorAll('.kanban-card:not([style*="display: none"])').length;
                        counter.textContent = totalVisibles;
                    }
                });
            }
        });
    });
}

function renderEstadoFilter(states) {
    const container = document.getElementById('portal-filters-container');
    if (!container) return;
    if (!states || states.length === 0) {
        container.innerHTML = '<select id="portal-estado-filter" class="form-select" disabled><option value="">Todos</option></select>';
        return;
    }

    portalData.estadosDisponibles = states;

    const checkboxesHtml = states.map(s => {
        const color = s.color || '#6c757d';
        return `
            <label class="form-check m-0 p-1 rounded d-flex align-items-center gap-2 cursor-pointer" style="transition: background 0.15s ease;">
                <input class="form-check-input chk-portal-estado m-0" type="checkbox" value="${s.id}" checked>
                <span class="badge shadow-sm" style="background-color: ${color}22; color: ${color}; border: 1px solid ${color}55; font-weight: 600; font-size: 0.75rem;">
                    <span class="status-dot status-dot-animated me-1" style="background-color: ${color}"></span>
                    ${s.label || s.nombre || s.id}
                </span>
            </label>
        `;
    }).join('');

    container.innerHTML = `
        <div class="dropdown w-100" id="portal-estado-dropdown-container">
            <button class="btn btn-white w-100 dropdown-toggle text-start d-flex justify-content-between align-items-center border-secondary-subtle shadow-none" type="button" id="portal-btn-estados" data-bs-toggle="dropdown" data-bs-auto-close="outside" aria-expanded="false">
                <span class="text-truncate" id="portal-label-estados">Todos los Estados (${states.length})</span>
            </button>
            <div class="dropdown-menu w-100 p-2 shadow-lg border-0" aria-labelledby="portal-btn-estados" style="max-height: 300px; overflow-y: auto; z-index: 1050; min-width: 250px;">
                <div class="d-flex justify-content-between pb-2 mb-2 border-bottom">
                    <button type="button" class="btn btn-sm btn-link p-0 text-decoration-none fw-bold" id="btn-select-all-estados">Seleccionar todos</button>
                    <button type="button" class="btn btn-sm btn-link p-0 text-decoration-none text-muted" id="btn-clear-all-estados">Limpiar</button>
                </div>
                <div id="portal-estados-checkbox-list" class="d-flex flex-column gap-1">
                    ${checkboxesHtml}
                </div>
            </div>
        </div>
    `;

    const updateLabelAndFilter = () => {
        const checkedBoxes = Array.from(document.querySelectorAll('.chk-portal-estado:checked'));
        const total = states.length;
        const labelElem = document.getElementById('portal-label-estados');
        
        if (labelElem) {
            if (checkedBoxes.length === total) {
                labelElem.textContent = `Todos los Estados (${total})`;
            } else if (checkedBoxes.length === 0) {
                labelElem.textContent = `Ningún Estado seleccionado`;
            } else if (checkedBoxes.length === 1) {
                const matched = states.find(s => s.id === checkedBoxes[0].value);
                labelElem.textContent = matched?.label || matched?.nombre || checkedBoxes[0].value;
            } else {
                labelElem.textContent = `${checkedBoxes.length} de ${total} Estados seleccionados`;
            }
        }

        const searchInput = document.getElementById('portal-search');
        const searchTerm = searchInput ? searchInput.value : '';
        filtrarVista(searchTerm);
    };

    // Listeners para checkboxes
    document.querySelectorAll('.chk-portal-estado').forEach(chk => {
        chk.addEventListener('change', updateLabelAndFilter);
    });

    // Seleccionar todos
    document.getElementById('btn-select-all-estados')?.addEventListener('click', (e) => {
        e.preventDefault();
        document.querySelectorAll('.chk-portal-estado').forEach(chk => chk.checked = true);
        updateLabelAndFilter();
    });

    // Limpiar todos
    document.getElementById('btn-clear-all-estados')?.addEventListener('click', (e) => {
        e.preventDefault();
        document.querySelectorAll('.chk-portal-estado').forEach(chk => chk.checked = false);
        updateLabelAndFilter();
    });
}

function renderPortalToolbar(herramientas) {
    const container = document.getElementById('portal-toolbar-container');
    if (!container) return;
    const herramientasArray = [].concat(herramientas || []);

    if (herramientasArray.length === 0) {
        container.innerHTML = '';
        return;
    }

    container.innerHTML = herramientasArray.map(h => `
        <button class="btn btn-sm btn-outline-primary d-inline-flex align-items-center shadow-sm" onclick="window.ejecutarHerramientaPortal('${h._id || h.id}', '${h.metodo || h.id}', '${h.nombre || h.descripcion || h.id}')">
            <i class="${h.icono || 'ti ti-tool'} me-1"></i>${h.nombre || h.descripcion || h.id}
        </button>
    `).join('');
}

function renderBadgeEstado(estadoId) {
    if (!portalData.configActual || !portalData.configActual.estados)
        return `<span class="badge bg-secondary-lt text-uppercase">${estadoId || 'N/A'}</span>`;
    const estadoCfg = portalData.configActual.estados.find(e => e.id === estadoId || e.label === estadoId);
    if (!estadoCfg) return `<span class="badge bg-secondary-lt text-uppercase">${estadoId || 'N/A'}</span>`;
    const color = estadoCfg.color || '#6c757d';
    return `<span class="badge shadow-sm d-inline-flex align-items-center gap-1" style="background-color: ${color}22; color: ${color}; border: 1px solid ${color}55; padding: 3px 10px; font-weight: 600;"><span class="status-dot status-dot-animated" style="background-color: ${color}"></span>${estadoCfg.label.toUpperCase()}</span>`;
}

function getSelectedEstados() {
    const chks = document.querySelectorAll('.chk-portal-estado');
    if (chks.length === 0) {
        const estadoSelect = document.getElementById('portal-estado-filter');
        return estadoSelect && estadoSelect.value ? [estadoSelect.value] : [];
    }
    const checked = Array.from(document.querySelectorAll('.chk-portal-estado:checked')).map(c => c.value);
    if (checked.length === chks.length) return []; // Todos seleccionados
    return checked;
}

function filtrarVista(termino) {
    const t = (termino || '').toLowerCase();
    const selectedEstados = getSelectedEstados();
    const chksCount = document.querySelectorAll('.chk-portal-estado').length;
    const checkedCount = document.querySelectorAll('.chk-portal-estado:checked').length;
    const ningunEstadoSeleccionado = (chksCount > 0 && checkedCount === 0);

    if (portalData.vistaActual === 'grid') {
        if (ningunEstadoSeleccionado) {
            renderPortalGrid([], portalData.configActual.columnas);
            return;
        }
        const filtrados = (portalData.registrosActuales || []).filter(reg => {
            const estadoMatch = selectedEstados.length === 0 || selectedEstados.includes(reg.estado);
            if (!estadoMatch) return false;
            const textoMatch = Object.values(reg).some(val => String(val).toLowerCase().includes(t));
            return textoMatch;
        });
        renderPortalGrid(filtrados, portalData.configActual.columnas);
    } else if (portalData.vistaActual === 'kanban') {
        document.querySelectorAll('.kanban-card').forEach(card => {
            if (ningunEstadoSeleccionado) {
                card.style.display = 'none';
                return;
            }
            const estadoOrigen = card.getAttribute('data-estado-origen');
            const cardText = card.textContent.toLowerCase();

            const estadoMatch = selectedEstados.length === 0 || selectedEstados.includes(estadoOrigen);
            const textoMatch = cardText.includes(t);

            card.style.display = (estadoMatch && textoMatch) ? '' : 'none';
        });

        // Actualizar dinámicamente los contadores de cada columna Kanban según las tarjetas visibles
        document.querySelectorAll('.kanban-column').forEach(column => {
            const counter = column.querySelector('.kanban-column-counter');
            if (counter) {
                const totalVisibles = column.querySelectorAll('.kanban-card:not([style*="display: none"])').length;
                counter.textContent = totalVisibles;
            }
        });
    }
}

window.abrirDetalleRegistro = async function (id) {
    let registro = null;
    if (portalData.vistaActual === 'grid') {
        registro = portalData.registrosActuales.find(r => r._id === id);
    } else {
        for (const estado in portalData.registrosActuales) {
            const encontrado = portalData.registrosActuales[estado].find(r => r._id === id);
            if (encontrado) {
                registro = encontrado;
                break;
            }
        }
    }
    if (!registro) return;

    document.querySelectorAll('.registro-row, .kanban-card').forEach(r => r.classList.remove('active', 'bg-primary-lt'));
    document.querySelectorAll(`[data-id="${id}"]`).forEach(r => r.classList.add('active', 'bg-primary-lt'));

    portalData.registroActivo = registro;

    // Verificar si el rol seleccionado tiene un prompt de IA configurado
    const rolConfig = portalData.procesoSeleccionado?.roles?.find(r => r.id === portalData.rolSeleccionado);
    const tienePromptIA = Boolean(
        (rolConfig?.ia_rol_especializado && rolConfig.ia_rol_especializado.trim().length > 0) ||
        (rolConfig?.prompt && rolConfig.prompt.trim().length > 0) ||
        (rolConfig?.ia_prompt && rolConfig.ia_prompt.trim().length > 0)
    );

    if (!tienePromptIA) {
        // Si el rol no tiene prompt, mantener el panel derecho oculto y pantalla completa (col-12)
        toggleAiSidebar(false);
        return;
    }

    toggleAiSidebar(true);

    const chatMessages = document.getElementById('chat-messages');
    const estadoCfg = portalData.configActual.estados.find(e => e.id === registro.estado || e.label === registro.estado);
    const color = estadoCfg ? estadoCfg.color : '#0054a6';

    chatMessages.innerHTML = `
        <div class="chat-msg system mb-3">
            <div class="p-2 rounded bg-white shadow-sm border-start border-3" style="border-color: ${color} !important;">
                <p class="mb-1 fw-bold small" style="color: ${color}">Analizando: ${registro.nombre || registro._id}</p>
                <div id="ai-init-loading" class="mt-2 small text-muted">
                    <span class="animated-dots">Iniciando análisis por IA...</span>
                </div>
            </div>
        </div>
    `;

    realizarAnalisisIA("Realiza un análisis rápido de este registro y dime qué acciones me recomiendas según el flujo de trabajo.");
};

async function realizarAnalisisIA(mensaje) {
    const chatMessages = document.getElementById('chat-messages');
    const loadingIndicator = document.getElementById('ai-init-loading');

    if (!portalData.rolSeleccionado || portalData.rolSeleccionado === 'undefined') {
        const errorMsg = "No se ha seleccionado un rol. Por favor, elija un rol de la lista para poder realizar el análisis.";
        if (loadingIndicator) {
            loadingIndicator.innerHTML = `<span class="text-danger">${errorMsg}</span>`;
        } else {
            addChatMessage('ia', `<p class="text-danger">${errorMsg}</p>`);
        }
        console.error("realizarAnalisisIA abortado:", errorMsg);
        return;
    }

    try {
        const form = document.createElement('form');
        const iP = document.createElement('input'); iP.name = 'procesoId'; iP.value = portalData.procesoSeleccionado._id; form.appendChild(iP);
        const iR = document.createElement('input'); iR.name = 'registroId'; iR.value = portalData.registroActivo._id; form.appendChild(iR);
        const iM = document.createElement('input'); iM.name = 'mensajeUsuario'; iM.value = mensaje; form.appendChild(iM);
        const iRol = document.createElement('input'); iRol.name = 'rolId'; iRol.value = portalData.rolSeleccionado; form.appendChild(iRol);

        const response = await callFormDbAPI('analizarConIA', form);

        if (loadingIndicator) loadingIndicator.remove();

        if (response && response.data && response.data.textbody) {
            addChatMessage('ia', response.data.textbody.respuesta);
        } else {
            addChatMessage('ia', "No pude obtener un análisis automático.");
        }
    } catch (error) {
        if (loadingIndicator) loadingIndicator.innerHTML = `<span class="text-danger">Error: ${error.message}</span>`;
        console.error("Error en análisis IA:", error);
    }
}


function toggleAiSidebar(show) {
    const sidebar = document.getElementById('portal-ai-sidebar');
    const gridColumn = document.getElementById('portal-main-content');
    if (!sidebar || !gridColumn) return;
    if (show) { sidebar.classList.remove('d-none'); gridColumn.classList.replace('col-12', 'col-md-9'); }
    else { sidebar.classList.add('d-none'); gridColumn.classList.replace('col-md-9', 'col-12'); }
}

// CORRECCIÓN: Función modificada para mostrar un extracto visual y guardar el texto completo en un template
function addChatMessage(role, text) {
    const container = document.getElementById('chat-messages');
    if (!container) return;

    let content = '';
    if (role === 'ia') {
        const fullText = text;
        
        let accionesHtml = '';
        if (portalData.registroActivo) {
            accionesHtml = (portalData.configActual.acciones || [])
                .filter(a => !a.estado_origen || a.estado_origen === portalData.registroActivo.estado)
                .map(a => `<button class="btn btn-sm btn-outline-primary mt-2 me-1" onclick="window.ejecutarAccionProcesoIA('${portalData.procesoSeleccionado._id}', '${portalData.registroActivo._id}', '${a.id}')">${a.nombre}</button>`)
                .join('');
        }

        content = `
            <div style="position: relative; max-height: 210px; overflow: hidden; font-size: 0.8rem; line-height: 1.4;">
                ${fullText}
                <div style="position: absolute; bottom: 0; left: 0; width: 100%; height: 40px; background: linear-gradient(to top, rgba(255,255,255,1) 30%, rgba(255,255,255,0));"></div>
            </div>
            <button class="btn btn-sm btn-link p-0 mt-1" onclick="window.mostrarAnalisisCompleto(this)">Leer más...</button>
            <template>${fullText}</template>
            <hr class="my-2">
            <div class="mt-2">
                <h6 class="small fw-bold">Acciones Sugeridas</h6>
                ${accionesHtml || '<p class="small text-muted">No hay acciones disponibles.</p>'}
            </div>
        `;
    } else {
        content = `<div class="p-2 rounded shadow-sm ms-auto bg-primary text-white" style="max-width: 90%; font-size: 0.8rem; line-height: 1.3;">${text}</div>`;
    }

    const div = document.createElement('div');
    div.className = `chat-msg ${role} mb-2`;
    if (role === 'ia') {
        div.innerHTML = `<div class="p-2 rounded shadow-sm bg-white border">${content}</div>`;
    } else {
        div.innerHTML = content;
    }

    container.appendChild(div);
    container.scrollTop = container.scrollHeight;
}

// CORRECCIÓN: Nueva función para mostrar el análisis desde el template
window.mostrarAnalisisCompleto = function (button) {
    const template = button.nextElementSibling;
    if (template && template.tagName === 'TEMPLATE') {
        document.getElementById('portal-analisis-dialog-body').innerHTML = template.innerHTML;
        portalData.analisisDialog.show();
    } else {
        console.error("No se pudo encontrar el template con el análisis completo de la IA.");
        // Fallback por si acaso
        const fallbackText = button.previousElementSibling.innerHTML;
        document.getElementById('portal-analisis-dialog-body').innerHTML = fallbackText;
        portalData.analisisDialog.show();
    }
};

async function enviarMensajeChat() {
    const input = document.getElementById('chat-input');
    const text = input.value.trim();
    if (!text || !portalData.registroActivo) return;

    addChatMessage('user', text);
    input.value = '';

    const typingId = 'typing-' + Date.now();
    const container = document.getElementById('chat-messages');
    const typingDiv = document.createElement('div');
    typingDiv.id = typingId;
    typingDiv.className = 'chat-msg ia mb-2';
    typingDiv.innerHTML = `<div class="p-2 rounded shadow-sm bg-white border" style="max-width: 90%; font-size: 0.8rem;"><span class="animated-dots">Pensando...</span></div>`;
    container.appendChild(typingDiv);
    container.scrollTop = container.scrollHeight;

    await realizarAnalisisIA(text);
    document.getElementById(typingId)?.remove();
}

window.ejecutarAccionProcesoIA = async function (procesoId, registroId, accionId) {
    if (!confirm('¿Estás seguro de ejecutar esta transición de estado?')) {
        return false;
    }

    try {
        const form = document.createElement('form');
        const iP = document.createElement('input'); iP.name = 'procesoId'; iP.value = procesoId; form.appendChild(iP);
        const iR = document.createElement('input'); iR.name = 'registroId'; iR.value = registroId; form.appendChild(iR);
        const iA = document.createElement('input'); iA.name = 'accionId'; iA.value = accionId; form.appendChild(iA);

        const response = await callFormDbAPI('ejecutarAccionProceso', form);

        if (response && response.data && response.data.success) {
            handleRolChange(portalData.rolSeleccionado);
            addChatMessage('ia', `<div class="alert alert-success p-2 mb-0 small">✓ Acción ejecutada con éxito. El estado ahora es <b>${response.data.nuevoEstado}</b>.</div>`);
        } else {
            alert("Error: " + (response.data?.message || "No se pudo ejecutar la acción."));
        }
        return true;
    } catch (error) {
        console.error("Error al ejecutar acción:", error);
        alert("Error de conexión al ejecutar la acción.");
        return false;
    }
};

/**
 * Ejecuta una herramienta de backend para una tarjeta Kanban específica y muestra el resultado en un modal.
 * @param {string} actionName El nombre del método/herramienta a llamar en el backend.
 * @param {string} registroId El ID del registro específico de la tarjeta.
 */
window.ejecutarAccionTarjetaKanban = async function (actionName, registroId) {
    if (!portalData.herramientaDialog) {
        console.error('El diálogo de la herramienta no se ha inicializado.');
        alert('Error de UI: No se puede abrir el diálogo.');
        return;
    }

    const dialogTitle = document.getElementById('portal-herramienta-dialog-title');
    const dialogBody = document.getElementById('portal-herramienta-dialog-body');

    const todasHerramientas = [
        ...(portalData.procesoSeleccionado?.herramientasDisponibles || []),
        ...(portalData.configActual?.herramientas || [])
    ];

    const herramientaCfg = todasHerramientas.find(h => 
        (h.id === actionName || h._id === actionName)
    ) || todasHerramientas.find(h => 
        h.metodo === actionName
    ) || {};

    const isDynamic = herramientaCfg.tipo === 'catalogo_dinamico' || !!herramientaCfg.coleccion || actionName === 'ListarForm';

    // 1. Manejo para Catálogos Dinámicos (Maestro-Detalle Workflow)
    if (isDynamic) {
        const coleccion = herramientaCfg.coleccion || (actionName !== 'ListarForm' ? actionName : '');
        const parentField = herramientaCfg.parentField || (portalData.procesoSeleccionado?.coleccion_base ? `${portalData.procesoSeleccionado.coleccion_base}Id` : 'reclamoId');

        dialogTitle.textContent = `${herramientaCfg.descripcion || 'Catálogo'} (ID: ${String(registroId).slice(-6)})`;
        dialogBody.innerHTML = '<div class="text-center p-5"><div class="spinner-border text-primary"></div><p class="mt-2">Cargando catálogo dinámico...</p></div>';
        portalData.herramientaDialog.show();

        if (typeof window.abrirCatalogo === 'function') {
            await window.abrirCatalogo({
                coleccion: coleccion,
                target: 'div',
                targetId: 'portal-herramienta-dialog-body',
                parentField: parentField,
                parentId: registroId,
                title: herramientaCfg.descripcion || 'Catálogo Dinámico'
            });
        }
        return;
    }

    // 2. Manejo Estándar (Scripts / Métodos Backend Tradicionales)
    dialogTitle.textContent = `Ejecutando: ${actionName}`;
    dialogBody.innerHTML = '<div class="text-center p-5"><div class="spinner-border text-primary"></div><p class="mt-2">Cargando herramienta...</p></div>';
    portalData.herramientaDialog.show();

    try {
        const form = document.createElement('form');
        const iP = document.createElement('input'); iP.name = 'procesoId'; iP.value = portalData.procesoSeleccionado._id; form.appendChild(iP);
        const iR = document.createElement('input'); iR.name = 'rolId'; iR.value = portalData.rolSeleccionado; form.appendChild(iR);

        const iReg = document.createElement('input');
        iReg.name = 'registroId';
        iReg.value = registroId;
        form.appendChild(iReg);

        const response = await callFormDbAPI(actionName, form);

        if (response && response.data && typeof response.data.textbody !== 'undefined') {
            dialogBody.innerHTML = response.data.textbody;
            
            // Cargar archivo de lógica si lo incluye
            if (response.data.logicFile && typeof incluirLogica === 'function') {
                incluirLogica(response.data.logicFile);
            }
        } else {
            dialogBody.innerHTML = '<div class="alert alert-warning">La herramienta se ejecutó pero no devolvió contenido visible.</div>';
        }

    } catch (error) {
        console.error(`Error al ejecutar la herramienta '${actionName}':`, error);
        dialogBody.innerHTML = `<div class="alert alert-danger"><b>Error al cargar la herramienta:</b><br>${error.message}</div>`;
    }
};

window.ejecutarHerramientaPortal = async function (herramientaId, herramientaMetodo, descripcion) {
    if (!portalData.herramientaDialog) {
        console.error('El diálogo de la herramienta no se ha inicializado.');
        alert('Error de UI: No se puede abrir el diálogo.');
        return;
    }

    const dialogTitle = document.getElementById('portal-herramienta-dialog-title');
    const dialogBody = document.getElementById('portal-herramienta-dialog-body');

    // Buscar PRIMERO por ID exacto de la herramienta para evitar colisión de métodos compartidos como ListarForm
    const todasHerramientas = [
        ...(portalData.procesoSeleccionado?.herramientasDisponibles || []),
        ...(portalData.configActual?.herramientas || [])
    ];

    const herramientaCfg = todasHerramientas.find(h => 
        (herramientaId && (h.id === herramientaId || h._id === herramientaId))
    ) || todasHerramientas.find(h => 
        h.metodo === herramientaMetodo
    ) || {};

    const isDynamic = herramientaCfg.tipo === 'catalogo_dinamico' || !!herramientaCfg.coleccion || herramientaMetodo === 'ListarForm';

    // 1. Manejo para Catálogos Dinámicos (Maestro-Detalle Workflow)
    if (isDynamic) {
        const coleccion = herramientaCfg.coleccion || (herramientaId !== 'ListarForm' ? herramientaId : '') || herramientaMetodo;
        const parentField = herramientaCfg.parentField || (portalData.procesoSeleccionado?.coleccion_base ? `${portalData.procesoSeleccionado.coleccion_base}Id` : 'reclamoId');
        const parentId = portalData.registroActivo ? portalData.registroActivo._id : '';

        if (!parentId) {
            if (typeof window.showToast === 'function') {
                window.showToast('Por favor selecciona primero un registro en la tabla o tarjeta Kanban.', 'warning');
            } else {
                alert('Por favor selecciona primero un registro para ver sus elementos vinculados.');
            }
            return;
        }

        const regLabel = portalData.registroActivo.codigo || portalData.registroActivo.numero_reclamo || portalData.registroActivo.nombre || String(parentId).slice(-6);
        dialogTitle.textContent = `${descripcion} (${regLabel})`;
        dialogBody.innerHTML = '<div class="text-center p-5"><div class="spinner-border text-primary"></div><p class="mt-2">Cargando catálogo dinámico...</p></div>';
        portalData.herramientaDialog.show();

        if (typeof window.abrirCatalogo === 'function') {
            await window.abrirCatalogo({
                coleccion: coleccion,
                target: 'div',
                targetId: 'portal-herramienta-dialog-body',
                parentField: parentField,
                parentId: parentId,
                title: descripcion
            });
        }
        return;
    }

    // 2. Manejo Estándar (Scripts / Métodos Backend Tradicionales)
    dialogTitle.textContent = descripcion;
    dialogBody.innerHTML = '<div class="text-center p-5"><div class="spinner-border text-primary"></div><p class="mt-2">Cargando herramienta...</p></div>';
    portalData.herramientaDialog.show();

    try {
        const form = document.createElement('form');
        const iP = document.createElement('input'); iP.name = 'procesoId'; iP.value = portalData.procesoSeleccionado._id; form.appendChild(iP);
        const iR = document.createElement('input'); iR.name = 'rolId'; iR.value = portalData.rolSeleccionado; form.appendChild(iR);

        if (portalData.registroActivo) {
            const iReg = document.createElement('input');
            iReg.name = 'registroId';
            iReg.value = portalData.registroActivo._id;
            form.appendChild(iReg);
        }

        const response = await callFormDbAPI(herramientaMetodo, form);

        if (response && response.data && typeof response.data.textbody !== 'undefined') {
            dialogBody.innerHTML = response.data.textbody;
            
            // Cargar archivo de lógica si lo incluye
            if (response.data.logicFile && typeof incluirLogica === 'function') {
                incluirLogica(response.data.logicFile);
            }
        } else {
            dialogBody.innerHTML = '<div class="alert alert-warning">La herramienta se ejecutó pero no devolvió contenido visible.</div>';
        }

    } catch (error) {
        console.error(`Error al ejecutar la herramienta '${herramientaMetodo}':`, error);
        dialogBody.innerHTML = `<div class="alert alert-danger"><b>Error al cargar la herramienta:</b><br>${error.message}</div>`;
    }
};

window.eliminarRegistroProcesoFrontend = async function (registroId) {
    if (!confirm('¿Está seguro de que desea eliminar permanentemente este registro y sus archivos digitales asociados? Esta acción no se puede deshacer.')) {
        return;
    }
    
    try {
        const form = document.createElement('form');
        const iP = document.createElement('input'); iP.name = 'procesoId'; iP.value = portalData.procesoSeleccionado._id; form.appendChild(iP);
        const iR = document.createElement('input'); iR.name = 'registroId'; iR.value = registroId; form.appendChild(iR);

        const response = await callFormDbAPI('eliminarRegistroProceso', form);
        
        if (response && response.data && response.data.success) {
            window.showToast('Registro eliminado correctamente.', 'success');
            if (portalData.rolSeleccionado) {
                window.handleRolChange(portalData.rolSeleccionado);
            }
        } else {
            alert(response?.data?.message || 'Error al eliminar el registro.');
        }
    } catch (e) {
        console.error('Error al intentar eliminar el registro:', e);
        alert('Ocurrió un error de red o de sistema al eliminar.');
    }
};

window.abrirModalHerramienta = function (metodoOId, titulo) {
    return window.ejecutarHerramientaPortal(metodoOId, metodoOId, titulo || 'Herramienta');
};

window.ejecutarHerramientaModal = function (registroId, metodo, titulo) {
    return window.ejecutarAccionTarjetaKanban(metodo, registroId);
};

// Ejecución inicial segura
if (typeof window.vistaProcesos_index === 'function') {
    window.vistaProcesos_index();
}
