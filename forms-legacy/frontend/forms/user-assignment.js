
/**
 * @file frontend/src/js/forms/user-assignment.js
 * @description Lógica para la asignación de usuarios a roles.
 */

// Cache para la lista completa de usuarios
let allUsersCache = [];

/**
 * Inyecta el HTML del modal de asignación de usuarios en el cuerpo del documento.
 * Se llama una sola vez.
 */
function injectAssignUsersModal() {
    const modalHtml = `
        <div class="modal modal-blur fade" id="modal-assign-users" tabindex="-1" aria-hidden="true">
            <div class="modal-dialog modal-lg modal-dialog-centered" role="document">
                <div class="modal-content">
                    <div class="modal-header">
                        <h5 class="modal-title">Asignar Usuarios al Rol: <span id="assign-users-role-name" class="fw-bold"></span></h5>
                        <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
                    </div>
                    <div class="modal-body">
                        <div class="mb-3">
                            <input type="text" id="user-search-input" class="form-control" placeholder="Buscar usuarios por nombre o email...">
                        </div>
                        <div id="user-assignment-checkboxes" style="max-height: 400px; overflow-y: auto; border: 1px solid #dee2e6; padding: 15px; border-radius: .25rem;">
                            <!-- Los checkboxes de los usuarios se renderizarán aquí -->
                        </div>
                        <input type="hidden" id="current-role-id-for-assignment">
                    </div>
                    <div class="modal-footer">
                        <button type="button" class="btn me-auto" data-bs-dismiss="modal">Cancelar</button>
                        <button type="button" id="btn-save-user-assignments" class="btn btn-primary">Guardar Cambios</button>
                    </div>
                </div>
            </div>
        </div>
    `;
    document.body.insertAdjacentHTML('beforeend', modalHtml);

    // Añadir event listeners una vez que el modal está en el DOM
    document.getElementById('btn-save-user-assignments').addEventListener('click', handleSaveUserAssignments);
    document.getElementById('user-search-input').addEventListener('input', () => {
        const roleId = document.getElementById('current-role-id-for-assignment').value;
        renderUserCheckboxes(roleId);
    });
}

/**
 * Abre el modal de asignación y carga la información necesaria.
 * @param {string} roleId - El ID del rol para el cual se asignarán usuarios.
 */
async function openAssignUsersModal(roleId) {
    if (!roleId) return;

    const rol = window.roles.find(r => r.id === roleId);
    if (!rol) {
        console.error(`No se encontró el rol con ID: ${roleId}`);
        return;
    }

    // Guardar el ID del rol y actualizar el título del modal
    document.getElementById('current-role-id-for-assignment').value = roleId;
    document.getElementById('assign-users-role-name').textContent = rol.nombre;
    document.getElementById('user-search-input').value = ''; // Limpiar búsqueda

    await loadAndRenderUsersForAssignment(roleId);

    const modal = bootstrap.Modal.getOrCreateInstance(document.getElementById('modal-assign-users'));
    modal.show();
}

/**
 * Carga la lista de usuarios (si no está en caché) y luego renderiza los checkboxes.
 * @param {string} roleId - El ID del rol actual.
 */
async function loadAndRenderUsersForAssignment(roleId) {
    const container = document.getElementById('user-assignment-checkboxes');
    container.innerHTML = '<p class="text-muted">Cargando usuarios...</p>';

    try {
        if (allUsersCache.length === 0) {
            // Asumiendo que tienes una forma de llamar a una API para obtener todos los usuarios.
            // Si no existe, necesitarás crear un método API 'getallusers'.
            const response = await callFormDbAPI('getallusers', new FormData());
            if (response && response.data && Array.isArray(response.data.textbody)) {
                allUsersCache = response.data.textbody;
            } else {
                throw new Error('La respuesta de la API para obtener usuarios no es válida.');
            }
        }
        renderUserCheckboxes(roleId);
    } catch (error) {
        container.innerHTML = `<p class="text-danger small">Error al cargar usuarios: ${error.message}</p>`;
        console.error("Error en loadAndRenderUsersForAssignment:", error);
    }
}

/**
 * Renderiza los checkboxes para cada usuario basándose en el término de búsqueda.
 * @param {string} roleId - El ID del rol para saber cuáles usuarios ya están asociados.
 */
function renderUserCheckboxes(roleId) {
    const container = document.getElementById('user-assignment-checkboxes');
    const rol = window.roles.find(r => r.id === roleId);
    const associatedUsers = rol.associated_users || [];

    const searchTerm = document.getElementById('user-search-input').value.toLowerCase();

    const filteredUsers = allUsersCache.filter(user =>
        user.nombre.toLowerCase().includes(searchTerm) ||
        user.email.toLowerCase().includes(searchTerm)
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

/**
 * Guarda los usuarios seleccionados en el objeto del rol correspondiente.
 */
function handleSaveUserAssignments() {
    const roleId = document.getElementById('current-role-id-for-assignment').value;
    const rolIndex = window.roles.findIndex(r => r.id === roleId);

    if (rolIndex === -1) {
        console.error("No se pudo guardar, rol no encontrado.");
        return;
    }

    const selectedUserIds = Array.from(document.querySelectorAll('#user-assignment-checkboxes input:checked')).map(cb => cb.value);

    // Añadimos o actualizamos la propiedad 'associated_users'
    window.roles[rolIndex].associated_users = selectedUserIds;

    // Opcional: Actualizar el diagrama o la UI para reflejar que el rol tiene usuarios asignados
    renderizarDiagramaDeSecuencia(); // Asume que esta función puede mostrar un ícono si hay usuarios.

    const modal = bootstrap.Modal.getInstance(document.getElementById('modal-assign-users'));
    modal.hide();

    // Muestra una notificación de éxito
    showToast('Asignación de usuarios guardada correctamente.');
}

/**
 * Función de inicialización para este módulo.
 */
function initUserAssignmentLogic() {
    if (!document.getElementById('modal-assign-users')) {
        injectAssignUsersModal();
    }
}

// Inicializar al cargar el script
initUserAssignmentLogic();

// funciona