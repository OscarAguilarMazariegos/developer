
/**
 * Archivo de Lógica para el Módulo de Roles
 * frontend/src/js/forms/roles.js
 * REFACTORIZADO: Se moderniza la estructura para ser consistente con `menus.js` y `usuarios.js`.
 * Se implementa la lógica de borrado y refresco en dos pasos para garantizar estabilidad.
 */
function roles_index() {
    console.log('[roles_index] Módulo de roles inicializado. Adjuntando listeners...');

    // 1. Paginación
    document.querySelectorAll('.page-nav-rol').forEach(button => {
        button.addEventListener('click', (event) => {
            event.preventDefault();
            const page = button.getAttribute('data-page');
            const searchValue = document.getElementById('input-rol-search')?.value || '';
            window.callFormGenAPI('ListarRoles', false, { page: page, search: searchValue });
        });
    });

    // 2. Editar / Eliminar
    document.querySelectorAll('.action-edit-rol').forEach(button => {
        button.addEventListener('click', (event) => {
            event.preventDefault();
            const rolId = button.getAttribute('data-rol-id');
            window.callFormGenAPI('formAddRol', false, { _id: rolId });
        });
    });

    document.querySelectorAll('.action-delete-rol').forEach(button => {
        button.addEventListener('click', (event) => {
            event.preventDefault();
            const rolId = button.getAttribute('data-rol-id');
            const nombre = button.getAttribute('data-rol-nombre');
            window.showConfirmDialog(
                '¿Confirmar Eliminación?',
                `¿Estás seguro de que quieres eliminar el Rol <b>${nombre}</b>?`,
                async () => {
                    // Paso 1: Crear formulario virtual para el borrado silencioso.
                    const virtualForm = document.createElement('form');
                    const idInput = document.createElement('input');
                    idInput.type = 'hidden';
                    idInput.name = '_id';
                    idInput.value = rolId;
                    virtualForm.appendChild(idInput);

                    // Paso 2: Ejecutar el borrado con la función de BD (sin [object Object]) y sin auto-refresco.
                    await window.callFormDbAPI('deleteRol', virtualForm, false);

                    // Paso 3: Refrescar la lista explícitamente ahora que el borrado ha terminado.
                    window.callFormGenAPI('ListarRoles');
                }
            );
        });
    });

    // 3. Botones Generales (Crear, Buscar, Guardar)
    const addAction = (selector, facade, formId, needsForm = false) => {
        const element = document.querySelector(selector);
        if (element) {
            // Reemplazar el nodo para limpiar listeners antiguos es una buena práctica en SPAs
            const newElement = element.cloneNode(true);
            element.parentNode.replaceChild(newElement, element);

            newElement.addEventListener('click', (event) => {
                event.preventDefault();
                if (needsForm) {
                    const form = document.getElementById(formId);
                    if (form) window.callFormDbAPI(facade, form, true);
                } else {
                    const query = document.getElementById('input-rol-search')?.value || '';
                    const data = selector.includes('find') ? { search: query } : {};
                    window.callFormGenAPI(facade, false, data);
                }
            });
        }
    };

    addAction('.action-create-rol', 'formAddRol', null, false);
    addAction('.action-find-rol', 'ListarRoles', null, false);
    addAction('.action-grid-rol', 'ListarRoles', null, false);
    addAction('.action-save-rol', 'InsertRol', 'form-add-role', true);
}

// Exponer la función al scope global para que sea llamada por el motor de la aplicación.
window.roles_index = roles_index;
