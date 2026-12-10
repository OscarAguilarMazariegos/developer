
/**
 * Inyecta el HTML del modal para asignar usuarios si no existe en el DOM.
 * Se asegura de que el modal esté disponible para ser mostrado cuando se necesite.
 */
function injectAssignUsersModal() {
    // Si el modal ya existe, no hace nada para evitar duplicados.
    if (document.getElementById('modal-assign-users')) {
        return;
    }

    const modalHtml = `
    <div class="modal modal-blur fade" id="modal-assign-users" tabindex="-1">
        <div class="modal-dialog modal-dialog-centered">
            <div class="modal-content">
                <div class="modal-header">
                    <h5 class="modal-title">Asignar Usuarios al Rol: <span id="assign-users-role-name" class="fw-bold"></span></h5>
                    <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
                </div>
                <div class="modal-body">
                    <!-- Campo oculto para saber a qué rol estamos asignando usuarios -->
                    <input type="hidden" id="current-role-id-for-assignment">
                    
                    <!-- Campo de búsqueda para filtrar la lista de usuarios -->
                    <div class="mb-3">
                        <input type="text" id="user-search-input" class="form-control" placeholder="Buscar usuario por nombre o email...">
                    </div>
                    
                    <!-- Contenedor donde se renderizarán los checkboxes de los usuarios -->
                    <div id="user-assignment-checkboxes" style="max-height: 300px; overflow-y: auto;">
                        <!-- Checkboxes de usuarios se renderizan aquí dinámicamente -->
                    </div>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn me-auto" data-bs-dismiss="modal">Cancelar</button>
                    <button type="button" id="btn-save-user-assignments" class="btn btn-primary">Guardar Asignación</button>
                </div>
            </div>
        </div>
    </div>`;

    // Añade el HTML del modal al final del body del documento.
    document.body.insertAdjacentHTML('beforeend', modalHtml);
}




/**
 * @file frontend/src/js/forms/procesosFormLogic.js
 * @description Lógica para el formulario de procesos con ordenamiento y edición funcional.
 */

// Almacenes de datos y estado de edición
// Almacenes de datos y estado de edición
window.roles = window.roles || [];
window.estados = window.estados || [];
window.acciones = window.acciones || [];
window.herramientasDisponibles = window.herramientasDisponibles || [];
window.allUsersCache = window.allUsersCache || []; // Corregido
window.schemaCache = window.schemaCache || {};   // Corregido
window.editingInfo = window.editingInfo || { id: null, type: null };


window.procesosFormLogic_index = function () {
    injectAssignUsersModal();
    injectHerramientasModal();
    addFormEventListeners();

    // 1. CARGAR DATOS SI ES EDICIÓN
    loadInitialData();

    // 2. RENDERIZAR VISTA INICIAL
    renderizarRoles();
    actualizarListboxesDeRoles();
    renderizarDiagramaDeSecuencia();
}

/**
 * Lee los datos inyectados por el backend en el modo edición.
 */
function loadInitialData() {
    const initDataTag = document.getElementById('proceso-data-init');
    if (initDataTag) {
        try {
            const data = JSON.parse(initDataTag.textContent);
            window.roles = data.roles || [];
            window.estados = data.estados || [];
            window.acciones = data.acciones || [];
            window.herramientasDisponibles = data.herramientasDisponibles || [];

            // Cargar la configuración visual, incluyendo los nuevos campos
            if (data.config_visual) {
                const vistaInicialInput = document.getElementById('config-visual-vista-inicial');
                const cardRendererInput = document.getElementById('config-visual-card-renderer');
                const onDoubleClickInput = document.getElementById('config-visual-on-card-double-click');

                if (vistaInicialInput && (data.config_visual.vista_inicial || data.config_visual.vista_por_defecto)) {
                    vistaInicialInput.value = data.config_visual.vista_inicial || data.config_visual.vista_por_defecto;
                }
                if (cardRendererInput && data.config_visual.cardRenderer) {
                    cardRendererInput.value = data.config_visual.cardRenderer;
                }
                if (onDoubleClickInput && data.config_visual.onCardDoubleClick) {
                    onDoubleClickInput.value = data.config_visual.onCardDoubleClick;
                }
            }

            // Pre-seleccionar roles de acceso en el multiselect
            setTimeout(() => {
                const selectAcceso = document.getElementById('proceso-roles-asignados');
                if (selectAcceso && data.roles_acceso) {
                    Array.from(selectAcceso.options).forEach(opt => {
                        if (data.roles_acceso.includes(opt.value)) opt.selected = true;
                    });
                }
            }, 100);
        } catch (e) {
            console.error("Error al parsear datos iniciales:", e);
        }
    }
}

/**
 * Inyecta el modal para gestionar las herramientas del proceso.
 */
function injectHerramientasModal() {
    if (document.getElementById('modal-gestionar-herramientas')) return;
    const modalHtml = `
        <div class="modal modal-blur fade" id="modal-gestionar-herramientas" tabindex="-1" aria-labelledby="modalHerramientasLabel" aria-hidden="true">
            <div class="modal-dialog modal-xl modal-dialog-centered" role="document">
                <div class="modal-content">
                    <div class="modal-header">
                        <h5 class="modal-title" id="modalHerramientasLabel"><i class="ti ti-tool me-2 text-primary"></i>Administrar Herramientas del Proceso</h5>
                        <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
                    </div>
                    <div class="modal-body">
                        <div class="row">
                            <!-- Formulario de Herramienta -->
                            <div class="col-md-5 border-end">
                                <form id="form-herramienta" class="p-3 border rounded bg-light">
                                    <div class="row">
                                        <div class="col-md-6 mb-2">
                                            <label for="herramienta-tipo" class="form-label fw-bold">Tipo de Herramienta</label>
                                            <select class="form-select" id="herramienta-tipo" onchange="window.toggleTipoHerramientaProceso && window.toggleTipoHerramientaProceso(this.value)">
                                                <option value="estandar">⚙️ Estándar (Script / Backend)</option>
                                                <option value="catalogo_dinamico">📦 Catálogo Dinámico (Maestro-Detalle)</option>
                                            </select>
                                        </div>
                                        <div class="col-md-6 mb-2">
                                            <label for="herramienta-id" class="form-label fw-bold">ID Único</label>
                                            <input type="text" class="form-control font-monospace" id="herramienta-id" placeholder="ej: medicamentos">
                                        </div>
                                    </div>

                                    <div class="mb-2">
                                        <label for="herramienta-descripcion" class="form-label fw-bold">Título / Etiqueta del Botón</label>
                                        <input type="text" class="form-control" id="herramienta-descripcion" placeholder="ej: Catálogo de Medicamentos">
                                    </div>

                                    <!-- Campos para Catálogo Dinámico (Maestro-Detalle) -->
                                    <div class="row p-2 mb-2 bg-white border rounded" id="sec-herramienta-dinamica" style="display: none;">
                                        <div class="col-12 mb-1">
                                            <h6 class="text-primary mb-0 small"><i class="ti ti-link me-1"></i> Configuración de Catálogo e ID Padre</h6>
                                        </div>
                                        <div class="col-md-6 mb-2">
                                            <label for="herramienta-coleccion" class="form-label small fw-bold">Colección Dinámica</label>
                                            <input type="text" class="form-control form-control-sm font-monospace" id="herramienta-coleccion" placeholder="ej: medicamentos">
                                            <small class="text-muted" style="font-size: 0.75rem;">Nombre del modelo en forms/modelos/.</small>
                                        </div>
                                        <div class="col-md-6 mb-2">
                                            <label for="herramienta-parentfield" class="form-label small fw-bold">Campo Foráneo (FK)</label>
                                            <input type="text" class="form-control form-control-sm font-monospace" id="herramienta-parentfield" placeholder="ej: reclamoId">
                                            <small class="text-muted" style="font-size: 0.75rem;">Campo donde se guardará el ID padre.</small>
                                        </div>
                                    </div>

                                    <!-- Campos para Herramienta Estándar -->
                                    <div class="row" id="sec-herramienta-estandar">
                                        <div class="col-md-12 mb-2">
                                            <label for="herramienta-metodo" class="form-label fw-bold">Método Backend</label>
                                            <input type="text" class="form-control font-monospace" id="herramienta-metodo" placeholder="ej: archivoDigital">
                                        </div>
                                        <div class="col-md-6 mb-2">
                                            <label for="herramienta-sourcefile" class="form-label small">Source File</label>
                                            <input type="text" class="form-control form-control-sm" id="herramienta-sourcefile" placeholder="ej: adjuntarView.js">
                                        </div>
                                        <div class="col-md-6 mb-2">
                                            <label for="herramienta-carpeta" class="form-label small">Carpeta</label>
                                            <input type="text" class="form-control form-control-sm" id="herramienta-carpeta" placeholder="ej: procesos">
                                        </div>
                                    </div>

                                    <div class="mb-2">
                                        <label for="herramienta-icono" class="form-label">Ícono (Tabler)</label>
                                        <input type="text" class="form-control font-monospace" id="herramienta-icono" placeholder="ti-pill, ti-file-invoice">
                                    </div>

                                    <div class="mt-3">
                                        <button type="button" id="btn-guardar-herramienta" class="btn btn-primary w-100">
                                            <i class="ti ti-device-floppy me-1"></i>Guardar Herramienta
                                        </button>
                                        <button type="reset" class="btn btn-link w-100 mt-1" onclick="document.getElementById('herramienta-id').disabled=false; window.toggleTipoHerramientaProceso('estandar');">Limpiar Formulario</button>
                                    </div>
                                </form>
                            </div>

                            <!-- Listado de Herramientas -->
                            <div class="col-md-7">
                                <div class="table-responsive">
                                    <table class="table table-vcenter card-table table-striped">
                                        <thead>
                                            <tr>
                                                <th>Método / Tipo</th>
                                                <th>Título</th>
                                                <th>ID</th>
                                                <th class="w-1">Acciones</th>
                                            </tr>
                                        </thead>
                                        <tbody id="lista-herramientas-disponibles">
                                            <!-- Se puebla dinámicamente -->
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div class="modal-footer">
                        <button type="button" class="btn btn-primary" data-bs-dismiss="modal">Listo / Cerrar</button>
                    </div>
                </div>
            </div>
        </div>
    `;
    document.body.insertAdjacentHTML('beforeend', modalHtml);
}


/**
 * Abre el modal de asignación de usuarios.
 */
async function openAssignUsersModal(roleId) {
    if (!roleId) return;
    const rol = window.roles.find(r => r.id === roleId);
    if (!rol) return console.error(`No se encontró el rol con ID: ${roleId}`);

    document.getElementById('current-role-id-for-assignment').value = roleId;
    document.getElementById('assign-users-role-name').textContent = rol.nombre;
    document.getElementById('user-search-input').value = '';

    const container = document.getElementById('user-assignment-checkboxes');
    container.innerHTML = '<p class="text-muted">Cargando usuarios...</p>';

    const modal = bootstrap.Modal.getOrCreateInstance(document.getElementById('modal-assign-users'));
    modal.show();

    try {
        if (allUsersCache.length === 0) {
            const formObject = document.createElement('form');
            const searchInput = document.createElement('input');
            searchInput.name = 'search';
            searchInput.value = '';
            formObject.appendChild(searchInput);

            const response = await callFormDbAPI('getallusers', formObject);
            if (response && response.data && Array.isArray(response.data.textbody)) {
                allUsersCache = response.data.textbody;
            } else {
                throw new Error('La respuesta de la API no es válida.');
            }
        }
        renderUserCheckboxes(roleId);
    } catch (error) {
        container.innerHTML = `<p class="text-danger small">Error: ${error.message}</p>`;
    }
}

function renderUserCheckboxes(roleId) {
    const container = document.getElementById('user-assignment-checkboxes');
    const rol = window.roles.find(r => r.id === roleId);
    const associatedUsers = rol.associated_users || [];
    const searchTerm = document.getElementById('user-search-input').value.toLowerCase();

    const filteredUsers = allUsersCache.filter(user =>
        (user.nombre || "").toLowerCase().includes(searchTerm) ||
        (user.email || "").toLowerCase().includes(searchTerm)
    );

    if (filteredUsers.length === 0) {
        container.innerHTML = '<p class="text-muted">No se encontraron usuarios.</p>';
        return;
    }

    container.innerHTML = filteredUsers.map(user => {
        const uid = user._id.$oid || user._id;
        const isChecked = associatedUsers.includes(uid);
        return `
            <div class="form-check">
                <input class="form-check-input" type="checkbox" value="${uid}" id="user-assign-${uid}" ${isChecked ? 'checked' : ''}>
                <label class="form-check-label" for="user-assign-${uid}">
                    <strong>${user.nombre}</strong> (${user.email})
                </label>
            </div>
        `;
    }).join('');
}

function handleSaveUserAssignments() {
    const roleId = document.getElementById('current-role-id-for-assignment').value;
    const rolIndex = window.roles.findIndex(r => r.id === roleId);
    if (rolIndex === -1) return;

    const selectedUserIds = Array.from(document.querySelectorAll('#user-assignment-checkboxes input:checked')).map(cb => cb.value);
    window.roles[rolIndex].associated_users = selectedUserIds;

    // --- INICIO DE LA CORRECCIÓN ---
    // Se llama a la función correcta para refrescar la vista de los roles.
    renderizarRoles();
    // --- FIN DE LA CORRECCIÓN ---

    bootstrap.Modal.getInstance(document.getElementById('modal-assign-users')).hide();
    if (typeof showToast === 'function') showToast('Asignación guardada.');
}


function addFormEventListeners() {
    // --- INICIO DE LA CORRECCIÓN ---
    // Se añaden los listeners que faltaban
    document.getElementById('btn-save-user-assignments')?.addEventListener('click', handleSaveUserAssignments);
    document.getElementById('btn-guardar-rol')?.addEventListener('click', handleGuardarRol);
    // --- FIN DE LA CORRECCIÓN ---

    document.getElementById('form-nuevo-proceso')?.addEventListener('submit', handleFormSubmit);
    document.getElementById('btn-cancelar')?.addEventListener('click', handleCancel);
    document.getElementById('btn-guardar-estado')?.addEventListener('click', handleGuardarEstado);
    document.getElementById('btn-guardar-accion')?.addEventListener('click', handleGuardarAccion);
    document.getElementById('btn-ver-json')?.addEventListener('click', handleVerJson);
    document.getElementById('btn-administrar-herramientas')?.addEventListener('click', handleAdministrarHerramientas);

    // Listener para el botón de guardar herramienta dentro de su propio modal
    document.addEventListener('click', (e) => {
        if (e.target && e.target.id === 'btn-guardar-herramienta') {
            handleGuardarHerramienta();
        }
    });

    // Listener para Refrescar Diagrama
    document.getElementById('btn-refrescar-diagrama')?.addEventListener('click', () => {
        renderizarDiagramaDeSecuencia();
        if (typeof showToast === 'function') showToast('Diagrama actualizado');
    });

    // Listener para el campo de búsqueda de usuarios
    const userSearchInput = document.getElementById('user-search-input');
    if (userSearchInput) {
        userSearchInput.addEventListener('keyup', () => {
            const roleId = document.getElementById('current-role-id-for-assignment').value;
            renderUserCheckboxes(roleId);
        });
    }

    // Se añade un listener al modal de acciones para poblarlo al crear una nueva.
    const accionModal = document.getElementById('modal-agregar-accion');
    if (accionModal) {
        accionModal.addEventListener('show.bs.modal', function () {
            // La función `populateAccionModal` se llama solo si no estamos en modo edición,
            // ya que la edición se encarga de poblar los datos por su cuenta en `setupEdit`.
            if (window.editingInfo.type !== 'accion') {
                populateAccionModal();
            }
        });
    }



}


function handleVerJson() {
    const processData = buildProcessDataObject();
    const jsonOutput = document.getElementById('json-output');
    jsonOutput.textContent = JSON.stringify(processData, null, 2);
    bootstrap.Modal.getOrCreateInstance(document.getElementById('modal-ver-json')).show();
}

function buildProcessDataObject() {
    const vistaInicial = document.getElementById('config-visual-vista-inicial')?.value || 'grid';
    const cardRenderer = document.getElementById('config-visual-card-renderer')?.value.trim();
    const onCardDoubleClick = document.getElementById('config-visual-on-card-double-click')?.value.trim();

    return {
        _id: document.getElementById('_id').value,
        nombre: document.getElementById('nombre').value,
        descripcion: document.getElementById('descripcion').value,
        coleccion_objetivo: document.getElementById('coleccion_objetivo').value,
        coleccion_base: document.getElementById('coleccion_base')?.value || undefined,
        config_visual: {
            vista_inicial: vistaInicial,
            columnas_mostrar: [], // Este valor podría necesitar ser poblado dinámicamente si es relevante
            filtros_base: {},
            cardRenderer: cardRenderer || undefined,
            onCardDoubleClick: onCardDoubleClick || undefined
        },
        roles: window.roles,
        estados: window.estados,
        acciones: window.acciones,
        herramientasDisponibles: window.herramientasDisponibles,
        ia_rules: document.getElementById('ia_rules').value,
        roles_acceso: Array.from(document.getElementById('proceso-roles-asignados').selectedOptions).map(opt => opt.value)
    };
}

async function handleFormSubmit(e) {
    e.preventDefault();
    const processData = buildProcessDataObject();

    const isEdit = document.getElementById('_id').readOnly;
    const methodName = isEdit ? 'actualizarProceso' : 'crearProceso';

    const result = await callFormGenAPI(methodName, true, processData);
    const refresh = await callFormGenAPI('generarVistaPrincipal', false, {});

    if (result !== undefined) {
        handleCancel();
    }
}



window.setupEdit = async function (type, id) {
    window.editingInfo = { type, id };
    const modalId = `modal-agregar-${type}`;
    const modalElement = document.getElementById(modalId);
    if (!modalElement) return;

    const modal = bootstrap.Modal.getOrCreateInstance(modalElement);

    let item;
    if (type === 'accion') {
        populateAccionModal();
        item = window.acciones.find(i => i.id === id);
    } else if (type === 'rol') {
        item = window.roles.find(i => i.id === id);
    } else if (type === 'estado') {
        item = window.estados.find(i => i.id === id);
    }

    if (!item) return;

    const form = modalElement.querySelector('form');
    if (form) form.reset();

    for (const key in item) {
        const inputId = `${type}-${key.replace(/_/g, '-')}`;
        const input = modalElement.querySelector(`#${inputId}`);
        if (input) {
            if (input.multiple) {
                const values = item[key] || [];
                Array.from(input.options).forEach(opt => opt.selected = values.includes(opt.value));
            } else {
                input.value = item[key];
            }
        }
    }

    const modalFooter = modalElement.querySelector('.modal-footer');
    const existingDeleteBtn = modalFooter.querySelector('.btn-delete-item');
    if (existingDeleteBtn) existingDeleteBtn.remove();

    if ((type === 'estado' || type === 'accion') && modalFooter) {
        const deleteBtn = document.createElement('button');
        deleteBtn.type = 'button';
        deleteBtn.className = 'btn btn-danger btn-delete-item';
        deleteBtn.innerHTML = '<i class="ti ti-trash me-1"></i> Eliminar';

        if (type === 'estado') {
            deleteBtn.onclick = () => handleDeleteEstado(id);
        } else { // type === 'accion'
            deleteBtn.onclick = () => handleDeleteAccion(id);
        }

        modalFooter.prepend(deleteBtn);
    }

    if (type === 'rol') {
        // Poblar manualmente el campo de IA especializado, ya que su ID no sigue la convención del bucle genérico.
        const iaInput = modalElement.querySelector('#rol-ia-especializado');
        if (iaInput) {
            iaInput.value = item.ia_rol_especializado || '';
        }

        document.getElementById('rol-user-assignment-container')?.remove();
        document.getElementById('rol-associated-columns-container')?.remove();
        document.getElementById('rol-herramientas-container')?.remove();
        document.getElementById('rol-estados-container')?.remove();

        const descriptionField = modalElement.querySelector('#rol-descripcion');
        const userAssignmentContainer = document.createElement('div');
        userAssignmentContainer.id = 'rol-user-assignment-container';
        userAssignmentContainer.innerHTML = `
            <hr><h6>Asignación de Usuarios</h6>
            <button type="button" class="btn btn-outline-primary" onclick="openAssignUsersModal('${item.id}')">
                <i class="ti ti-users me-1"></i> Asignar Usuarios (${(item.associated_users || []).length})
            </button>
        `;
        descriptionField.parentNode.insertBefore(userAssignmentContainer, descriptionField.nextSibling);

        const columnsContainer = document.createElement('div');
        columnsContainer.id = 'rol-associated-columns-container';
        columnsContainer.innerHTML = `<hr><h6>Columnas Asociadas</h6><div id="columnas-checkboxes" style="max-height: 200px; overflow-y: auto; border: 1px solid #dee2e6; padding: 10px;"></div>`;
        userAssignmentContainer.parentNode.insertBefore(columnsContainer, userAssignmentContainer.nextSibling);
        await loadAndRenderColumns(item, 'columnas-checkboxes');

        const herramientasContainer = document.createElement('div');
        herramientasContainer.id = 'rol-herramientas-container';
        herramientasContainer.innerHTML = `<hr><h6>Herramientas del Rol</h6><div id="herramientas-checkboxes" style="max-height: 200px; overflow-y: auto; border: 1px solid #dee2e6; padding: 10px;"></div>`;
        columnsContainer.parentNode.insertBefore(herramientasContainer, columnsContainer.nextSibling);
        renderHerramientasParaRol(item, 'herramientas-checkboxes');

        const estadosContainer = document.createElement('div');
        estadosContainer.id = 'rol-estados-container';
        estadosContainer.innerHTML = `<hr><h6>Asignación de Estados</h6><div id="estados-checkboxes" style="max-height: 200px; overflow-y: auto; border: 1px solid #dee2e6; padding: 10px;"></div>`;
        herramientasContainer.parentNode.insertBefore(estadosContainer, herramientasContainer.nextSibling);
        await loadAndRenderEstados(item, 'estados-checkboxes');
    }

    modalElement.querySelector(`#${type}-id`).disabled = true;
    modal.show();

    modalElement.addEventListener('hidden.bs.modal', () => {
        const deleteBtn = modalElement.querySelector('.btn-delete-item');
        if (deleteBtn) {
            deleteBtn.remove();
        }

        if (type === 'rol') {
            document.getElementById('rol-user-assignment-container')?.remove();
            document.getElementById('rol-associated-columns-container')?.remove();
            document.getElementById('rol-herramientas-container')?.remove();
            document.getElementById('rol-estados-container')?.remove();
        }
        window.editingInfo = { id: null, type: null };
        const idInput = modalElement.querySelector(`#${type}-id`);
        if (idInput) idInput.disabled = false;

        const formToReset = modalElement.querySelector('form');
        if (formToReset) formToReset.reset();

    }, { once: true });
}

async function loadAndRenderEstados(rol, containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const allEstados = window.estados || [];
    const associatedEstados = new Set(rol.associated_states || []);

    if (allEstados.length === 0) {
        container.innerHTML = '<p class="text-muted small">No hay estados definidos en este proceso.</p>';
        return;
    }

    container.innerHTML = '';
    allEstados.forEach(estado => {
        const isChecked = associatedEstados.has(estado.id);
        const checkboxHtml = `
            <div class="form-check">
                <input class="form-check-input" type="checkbox" value="${estado.id}" id="estado-rol-${estado.id}" ${isChecked ? 'checked' : ''}>
                <label class="form-check-label" for="estado-rol-${estado.id}">
                    ${estado.label}
                </label>
            </div>
        `;
        container.innerHTML += checkboxHtml;
    });
}

function handleGuardarRol() {
    const id = document.getElementById('rol-id').value.trim();
    const nombre = document.getElementById('rol-nombre').value.trim();
    if (!id || !nombre) return alert('ID y Nombre son obligatorios.');

    const associatedColumns = Array.from(document.querySelectorAll('#columnas-checkboxes input:checked')).map(cb => cb.value);
    const associatedHerramientas = Array.from(document.querySelectorAll('#herramientas-checkboxes input:checked')).map(cb => cb.value);
    const associatedEstados = Array.from(document.querySelectorAll('#estados-checkboxes input:checked')).map(cb => cb.value);
    const iaRolEspecializado = document.getElementById('rol-ia-especializado').value.trim();

    const data = {
        id,
        nombre,
        descripcion: document.getElementById('rol-descripcion').value.trim(),
        filtro_seguridad: document.getElementById('rol-filtro-seguridad').value.trim(),
        associated_columns: associatedColumns,
        herramientas: associatedHerramientas,
        associated_states: associatedEstados,
        ia_rol_especializado: iaRolEspecializado
    };

    if (window.editingInfo.type === 'rol') {
        const index = window.roles.findIndex(r => r.id === window.editingInfo.id);
        if (index !== -1) {
            data.associated_users = window.roles[index].associated_users;
            window.roles[index] = { ...window.roles[index], ...data, id: window.editingInfo.id };
        }
    } else {
        if (window.roles.some(r => r.id === id)) return alert(`El rol ya existe.`);
        window.roles.push(data);
    }
    renderizarRoles();
    actualizarListboxesDeRoles();
    renderizarDiagramaDeSecuencia();
    bootstrap.Modal.getInstance(document.getElementById('modal-agregar-rol')).hide();
}

function renderHerramientasParaRol(rol, containerId) {
    const container = document.getElementById(containerId);
    if (!container || !window.herramientasDisponibles) return;

    if (window.herramientasDisponibles.length === 0) {
        container.innerHTML = '<small class="text-muted">No hay herramientas configuradas en este proceso.</small>';
        return;
    }

    container.innerHTML = window.herramientasDisponibles.map(h => {
        const herramientaId = h._id || h.id;
        if (!herramientaId) return '';

        const isChecked = (rol.herramientas || []).includes(herramientaId);
        const tituloDesc = h.descripcion || h.nombre || '';
        const titlePart = tituloDesc ? ` <span class="text-muted fw-normal">(${tituloDesc})</span>` : '';
        const typeBadge = (h.tipo === 'catalogo_dinamico' || h.coleccion) 
            ? ` <span class="badge bg-purple-lt ms-1" style="font-size: 0.75rem;"><i class="ti ti-box me-1"></i>${h.coleccion || 'Dinámico'}</span>` 
            : '';

        return `
            <div class="form-check mb-2">
                <input class="form-check-input" type="checkbox" value="${herramientaId}" id="h-rol-${herramientaId}" ${isChecked ? 'checked' : ''}>
                <label class="form-check-label d-inline-flex align-items-center flex-wrap" for="h-rol-${herramientaId}">
                    <strong>${herramientaId}</strong>${titlePart}${typeBadge}
                </label>
            </div>
        `;
    }).join('');
}

function handleGuardarEstado() {
    const id = document.getElementById('estado-id').value.trim();
    const label = document.getElementById('estado-label').value.trim();
    if (!id || !label) return alert('Obligatorios.');
    const data = {
        id,
        label,
        descripcion: document.getElementById('estado-descripcion').value.trim(),
        color: document.getElementById('estado-color').value,
        tiempoAcumulado: parseInt(document.getElementById('estado-tiempoAcumulado').value, 10) || 0,
        tiempoEnEtapa: parseInt(document.getElementById('estado-tiempoEnEtapa').value, 10) || 0
    };
    if (window.editingInfo.type === 'estado') {
        const index = window.estados.findIndex(e => e.id === window.editingInfo.id);
        if (index !== -1) window.estados[index] = { ...window.estados[index], ...data, id: window.editingInfo.id };
    } else {
        window.estados.push(data);
    }
    renderizarDiagramaDeSecuencia();
    bootstrap.Modal.getInstance(document.getElementById('modal-agregar-estado')).hide();
}

function handleGuardarAccion() {
    const id = document.getElementById('accion-id').value.trim();
    const nombre = document.getElementById('accion-nombre').value.trim();
    const rol_ejecutor = document.getElementById('accion-rol-ejecutor').value;
    if (!id || !nombre || !rol_ejecutor) return alert('Obligatorios.');
    const data = { id, nombre, rol_ejecutor, estado_origen: document.getElementById('accion-estado-origen').value, estado_destino: document.getElementById('accion-estado-destino').value, tipo: document.getElementById('accion-tipo').value, roles_permitidos: Array.from(document.getElementById('accion-roles-permitidos').selectedOptions).map(opt => opt.value), prerrequisitos: document.getElementById('accion-prerrequisitos').value.split(',').map(p => p.trim()).filter(p => p) };
    if (window.editingInfo.type === 'accion') {
        const index = window.acciones.findIndex(a => a.id === window.editingInfo.id);
        if (index !== -1) window.acciones[index] = { ...window.acciones[index], ...data, id: window.editingInfo.id };
    } else {
        window.acciones.push(data);
    }
    renderizarDiagramaDeSecuencia();
    bootstrap.Modal.getInstance(document.getElementById('modal-agregar-accion')).hide();
}

async function loadAndRenderColumns(rol, containerId) {
    const container = document.getElementById(containerId);
    const collectionName = document.getElementById('coleccion_objetivo')?.value;
    if (!collectionName) return container.innerHTML = 'Falta colección.';
    try {
        let schema = schemaCache[collectionName];
        if (!schema) {
            const f = document.createElement('form'); const i = document.createElement('input'); i.name = 'collection'; i.value = collectionName; f.appendChild(i);
            const r = await callFormDbAPI('getcolumns', f);
            schema = r?.data?.textbody || [];
            schemaCache[collectionName] = schema;
        }
        container.innerHTML = schema.map(f => `<div class="form-check"><input class="form-check-input" type="checkbox" value="${f}" id="col-${f}" ${(rol.associated_columns || []).includes(f) ? 'checked' : ''}><label class="form-check-label" for="col-${f}">${f}</label></div>`).join('');
    } catch (e) { container.innerHTML = 'Error cargar columnas.'; }
}

function handleAdministrarHerramientas() {
    renderizarHerramientasDisponibles();
    bootstrap.Modal.getOrCreateInstance(document.getElementById('modal-gestionar-herramientas')).show();
}
function renderizarDiagramaDeSecuencia() {
    const container = document.getElementById('secuencia-container');
    if (!container) return;
    container.innerHTML = '';

    if (window.roles.length === 0) {
        container.innerHTML = '<p class="text-muted col-12 text-center">Agregue roles para empezar.</p>';
        return;
    }

    // Ordenamiento numérico estricto por ID
    window.acciones.sort((a, b) => {
        const numA = parseInt(String(a.id || '').replace(/\D/g, '')) || 0;
        const numB = parseInt(String(b.id || '').replace(/\D/g, '')) || 0;
        return numA - numB;
    });

    const stepY = 160;
    const totalHeight = Math.max(300, (window.acciones.length * stepY) + 150);

    const rolesHtml = window.roles.map(rol => `
        <div class="text-center lifeline-container" style="flex: 1; min-width: 150px; position: relative;" data-role-id="${rol.id}">
            <div class="p-2 text-white rounded mb-2 lifeline-header bg-primary" ondblclick="window.setupEdit('rol', '${rol.id}')" style="cursor:pointer;" title="Doble clic para editar Rol">
                <span class="fw-bold">${rol.nombre}</span>
            </div>
            <div class="lifeline-body" style="height: ${totalHeight}px; border-left: 2px dashed #adb5bd; margin: 0 auto; width: 1px;"></div>
        </div>`
    ).join('');
    container.innerHTML = `<div class="d-flex justify-content-around">${rolesHtml}</div>`;

    window.acciones.forEach((accion, index) => {
        const yPos = 80 + (index * stepY);
        const rolEjecutor = window.roles.find(r => r.id === accion.rol_ejecutor);
        const rolDestinoId = accion.roles_permitidos && accion.roles_permitidos.length > 0 ? accion.roles_permitidos[0] : accion.rol_ejecutor;
        const rolDestino = window.roles.find(r => r.id === rolDestinoId);

        const estadoOrigen = window.estados.find(e => e.id === accion.estado_origen);
        if (estadoOrigen && rolEjecutor) {
            const parent = container.querySelector(`.lifeline-container[data-role-id="${rolEjecutor.id}"]`);
            if (parent) {
                const box = document.createElement('div');
                box.className = 'p-2 rounded text-center text-white shadow-sm';
                box.style.cssText = `position: absolute; top: ${yPos - 40}px; left: 50%; transform: translateX(-50%); width: 200px; background-color: ${estadoOrigen.color}; z-index: 5; cursor: pointer; white-space: nowrap; font-size: 0.85rem;`;

                box.innerText = estadoOrigen.label;
                box.title = "Doble clic para editar Estado";
                box.ondblclick = () => window.setupEdit('estado', estadoOrigen.id);
                box.id = `state-box-${accion.id}-origen`;
                parent.appendChild(box);
            }
        }

        const estadoDestino = window.estados.find(e => e.id === accion.estado_destino);
        if (estadoDestino && rolDestino) {
            const parent = container.querySelector(`.lifeline-container[data-role-id="${rolDestinoId}"]`);
            if (parent) {
                const isSelfTransition = rolEjecutor.id === rolDestinoId;
                const topPosition = isSelfTransition ? yPos + 50 : yPos - 40;

                const box = document.createElement('div');
                box.className = 'p-2 rounded text-center text-white shadow-sm';
                box.style.cssText = `position: absolute; top: ${topPosition}px; left: 50%; transform: translateX(-50%); width: 200px; background-color: ${estadoDestino.color}; z-index: 5; cursor: pointer; white-space: nowrap; font-size: 0.85rem;`;
                box.innerText = estadoDestino.label;
                box.title = "Doble clic para editar Estado";
                box.ondblclick = () => window.setupEdit('estado', estadoDestino.id);
                box.id = `state-box-${accion.id}-destino`;
                parent.appendChild(box);
            }
        }
    });

    setTimeout(() => {
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('width', '100%');
        svg.setAttribute('height', '100%');
        svg.style.cssText = 'position: absolute; top: 0; left: 0; pointer-events: none; z-index: 4;';
        svg.innerHTML = '<defs><marker id="arrowhead-seq" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="#343a40"></path></marker></defs>';
        const containerRect = container.getBoundingClientRect();

        window.acciones.forEach(accion => {
            const origenBox = document.getElementById(`state-box-${accion.id}-origen`);
            const destinoBox = document.getElementById(`state-box-${accion.id}-destino`);

            if (origenBox && destinoBox) {
                const rO = origenBox.getBoundingClientRect();
                const rD = destinoBox.getBoundingClientRect();

                const isSelfTransition = rO.left === rD.left;
                let sX, sY, eX, eY;

                if (isSelfTransition) {
                    sX = rO.left - containerRect.left + (rO.width / 2);
                    sY = rO.bottom - containerRect.top;
                    eX = rD.left - containerRect.left + (rD.width / 2);
                    eY = rD.top - containerRect.top;
                } else {
                    sY = rO.top - containerRect.top + (rO.height / 2);
                    eY = sY;

                    if (rO.left < rD.left) {
                        sX = rO.right - containerRect.left;
                        eX = rD.left - containerRect.left;
                    } else {
                        sX = rO.left - containerRect.left;
                        eX = rD.right - containerRect.left;
                    }
                }

                const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
                p.setAttribute('d', `M ${sX} ${sY} L ${eX} ${eY}`);
                p.setAttribute('stroke', '#343a40');
                p.setAttribute('stroke-width', '1.5');
                p.setAttribute('fill', 'none');
                p.setAttribute('marker-end', 'url(#arrowhead-seq)');

                const t = document.createElementNS('http://www.w3.org/2000/svg', 'text');
                t.setAttribute('x', (sX + eX) / 2);
                t.setAttribute('y', (sY + eY) / 2 - 5);
                t.setAttribute('font-size', '11');
                t.setAttribute('text-anchor', 'middle');
                t.style.pointerEvents = 'auto';
                t.style.cursor = 'pointer';
                t.textContent = `(${accion.id}) ${accion.nombre}`;
                t.addEventListener('dblclick', (e) => { e.stopPropagation(); window.setupEdit('accion', accion.id); });

                svg.appendChild(p);
                svg.appendChild(t);
            }
        });
        container.prepend(svg);
    }, 150);
}


window.toggleTipoHerramientaProceso = function(tipo) {
    const secDinamica = document.getElementById('sec-herramienta-dinamica');
    const secEstandar = document.getElementById('sec-herramienta-estandar');
    const inputMetodo = document.getElementById('herramienta-metodo');
    if (!secDinamica || !secEstandar) return;

    if (tipo === 'catalogo_dinamico') {
        secDinamica.style.display = 'flex';
        secEstandar.style.display = 'none';
        if (!inputMetodo.value || inputMetodo.value === 'ListarForm') {
            inputMetodo.value = 'ListarForm';
        }
    } else {
        secDinamica.style.display = 'none';
        secEstandar.style.display = 'flex';
    }
};

function handleGuardarHerramienta() {
    let id = document.getElementById('herramienta-id')?.value.trim() || '';
    let metodo = document.getElementById('herramienta-metodo')?.value.trim() || '';
    const tipo = document.getElementById('herramienta-tipo')?.value || 'estandar';
    const coleccion = document.getElementById('herramienta-coleccion')?.value.trim() || '';
    const parentField = document.getElementById('herramienta-parentfield')?.value.trim() || '';
    const descripcion = document.getElementById('herramienta-descripcion')?.value.trim() || '';
    const icono = document.getElementById('herramienta-icono')?.value.trim() || (tipo === 'catalogo_dinamico' ? 'ti-file-invoice' : 'ti-tool');

    // Si es catálogo dinámico, autocompletar id y método automáticamente
    if (tipo === 'catalogo_dinamico') {
        if (!coleccion) {
            return alert('Por favor ingresa el nombre de la Colección Dinámica (ej: medicamentos, facturas_reclamos).');
        }
        if (!id) {
            id = coleccion;
        }
        if (!metodo) {
            metodo = 'ListarForm';
        }
    }

    if (!id) return alert('El ID único de la herramienta es obligatorio.');
    if (!metodo) return alert('El Método de la herramienta es obligatorio.');

    const data = {
        id,
        metodo,
        tipo,
        descripcion: descripcion || (tipo === 'catalogo_dinamico' ? `Catálogo de ${coleccion}` : id),
        icono,
        coleccion,
        parentField,
        sourcefile: document.getElementById('herramienta-sourcefile')?.value.trim() || '',
        carpeta: document.getElementById('herramienta-carpeta')?.value.trim() || ''
    };

    const isEdit = document.getElementById('herramienta-id').disabled;
    if (isEdit) {
        const idx = window.herramientasDisponibles.findIndex(h => h.id === id);
        if (idx !== -1) window.herramientasDisponibles[idx] = data;
    } else {
        if (window.herramientasDisponibles.some(h => h.id === id)) return alert('Ya existe una herramienta con este ID.');
        window.herramientasDisponibles.push(data);
    }

    renderizarHerramientasDisponibles();
    document.getElementById('form-herramienta').reset();
    document.getElementById('herramienta-id').disabled = false;
    window.toggleTipoHerramientaProceso('estandar');
}

function setupEditHerramienta(id) {
    const h = window.herramientasDisponibles.find(x => x.id === id);
    if (!h) return;
    const tipo = h.tipo || (h.coleccion ? 'catalogo_dinamico' : 'estandar');

    document.getElementById('herramienta-id').value = h.id;
    document.getElementById('herramienta-id').disabled = true;
    document.getElementById('herramienta-tipo').value = tipo;
    document.getElementById('herramienta-metodo').value = h.metodo;
    document.getElementById('herramienta-descripcion').value = h.descripcion || '';
    document.getElementById('herramienta-icono').value = h.icono || '';

    if (document.getElementById('herramienta-coleccion')) {
        document.getElementById('herramienta-coleccion').value = h.coleccion || '';
    }
    if (document.getElementById('herramienta-parentfield')) {
        document.getElementById('herramienta-parentfield').value = h.parentField || '';
    }
    if (document.getElementById('herramienta-sourcefile')) {
        document.getElementById('herramienta-sourcefile').value = h.sourcefile || '';
    }
    if (document.getElementById('herramienta-carpeta')) {
        document.getElementById('herramienta-carpeta').value = h.carpeta || '';
    }

    window.toggleTipoHerramientaProceso(tipo);
}

function handleDeleteHerramienta(id) {
    if (!confirm('¿Eliminar esta herramienta del proceso?')) return;
    window.herramientasDisponibles = window.herramientasDisponibles.filter(h => h.id !== id);
    window.roles.forEach(r => { if (r.herramientas) r.herramientas = r.herramientas.filter(hid => hid !== id); });
    renderizarHerramientasDisponibles();
}

function renderizarHerramientasDisponibles() {
    const container = document.getElementById('lista-herramientas-disponibles');
    if (!container) return;
    if (window.herramientasDisponibles.length === 0) {
        container.innerHTML = '<tr><td colspan="4" class="text-center text-muted">Sin herramientas configuradas.</td></tr>';
        return;
    }

    container.innerHTML = window.herramientasDisponibles.map(h => {
        const isDynamic = h.tipo === 'catalogo_dinamico' || !!h.coleccion;
        const typeBadge = isDynamic 
            ? `<span class="badge bg-purple-lt"><i class="ti ti-box me-1"></i>Catálogo (${h.coleccion || 'Dinámico'})</span>` 
            : `<span class="badge bg-secondary-lt"><i class="ti ti-code me-1"></i>Script</span>`;

        return `
            <tr>
                <td><strong>${h.metodo}</strong><br>${typeBadge}</td>
                <td>${h.descripcion || '-'}</td>
                <td><code>${h.id}</code></td>
                <td>
                    <button class="btn btn-sm btn-outline-info me-1" onclick="setupEditHerramienta('${h.id}')" title="Editar">
                        <i class="ti ti-pencil"></i>
                    </button>
                    <button class="btn btn-sm btn-outline-danger" onclick="handleDeleteHerramienta('${h.id}')" title="Eliminar">
                        <i class="ti ti-trash"></i>
                    </button>
                </td>
            </tr>
        `;
    }).join('');
}

function renderizarRoles() {
    const container = document.getElementById('roles-container');
    if (!container) return;

    if (window.roles.length === 0) {
        container.innerHTML = '<small class="text-muted">Sin roles definidos.</small>';
        return;
    }

    container.innerHTML = window.roles.map(rol => {
        // Un rol se considera "configurado" si tiene usuarios asignados.
        const isConfigured = rol.associated_users && rol.associated_users.length > 0;
        const badgeClass = isConfigured ? 'bg-green-lt' : 'bg-blue-lt';

        const userIcon = '<i class="ti ti-user me-1"></i>';

        const usersIndicator = (rol.associated_users && rol.associated_users.length > 0)
            ? '<i class="ti ti-key text-muted" style="font-size: 0.7rem; vertical-align: middle;" title="Usuarios asignados"></i>'
            : '';
        const columnsIndicator = (rol.associated_columns && rol.associated_columns.length > 0)
            ? '<i class="ti ti-columns text-muted ms-1" style="font-size: 0.7rem; vertical-align: middle;" title="Columnas asignadas"></i>'
            : '';
        const toolsIndicator = (rol.herramientas && rol.herramientas.length > 0)
            ? '<i class="ti ti-tool text-muted ms-1" style="font-size: 0.7rem; vertical-align: middle;" title="Herramientas asignadas"></i>'
            : '';

        return `
            <span class="badge ${badgeClass} shadow-sm p-2" 
                  style="cursor:pointer; font-size: 0.85rem; border: 1px solid #dee2e6;" 
                  ondblclick="window.setupEdit('rol','${rol.id}')"
                  title="Doble clic para editar">
                ${userIcon}
                <span class="fw-bold">${rol.nombre}</span>
                <span class="ms-1">${usersIndicator}${columnsIndicator}${toolsIndicator}</span>
            </span>`;
    }).join(' ');
}


function actualizarListboxesDeRoles() { ['proceso-roles-asignados', 'accion-rol-ejecutor', 'accion-roles-permitidos'].forEach(l => { const b = document.getElementById(l); if (!b) return; const s = Array.from(b.selectedOptions).map(o => o.value); b.innerHTML = b.multiple ? '' : '<option value="" selected disabled>Elija...</option>'; window.roles.forEach(r => { const o = new Option(r.nombre, r.id); if (s.includes(r.id)) o.selected = true; b.add(o) }) }) }
function populateAccionModal() { const e = document.getElementById('accion-estado-origen'), d = document.getElementById('accion-estado-destino'); e.innerHTML = '<option selected value="">N/A</option>'; window.estados.forEach(s => { e.add(new Option(s.label, s.id)) }); d.innerHTML = '<option selected value="">N/A</option>'; window.estados.forEach(s => { d.add(new Option(s.label, s.id)) }); actualizarListboxesDeRoles() }
function handleCancel() { window.roles = []; window.estados = []; window.acciones = []; window.herramientasDisponibles = []; document.querySelector('#sidebar .nav-link[data-view-id="generarVistaPrincipal"]')?.click(); }
if (typeof window.procesosFormLogic_index !== 'function') { window.procesosFormLogic_index(); }
// funciona