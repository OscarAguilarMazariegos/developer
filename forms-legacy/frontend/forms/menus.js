
/**
 * Archivo de Lógica para el Módulo de Menús
 * frontend/src/js/forms/menus.js
 * SOLUCIÓN REAL Y FINAL: Se combina el borrado silencioso (con formulario virtual) y el refresco explícito.
 */
function menus_index() {
    console.log('[menus_index] Módulo de menús inicializado. Adjuntando listeners...');

    // 1. Paginación
    document.querySelectorAll('.page-nav-menu').forEach(button => {
        button.addEventListener('click', (event) => {
            event.preventDefault();
            const page = button.getAttribute('data-page');
            const searchValue = document.getElementById('input-menu-search')?.value || '';
            window.callFormGenAPI('ListarMenus', false, { page: page, search: searchValue });
        });
    });

    // 2. Editar / Eliminar
    document.querySelectorAll('.action-edit-menu').forEach(button => {
        button.addEventListener('click', (event) => {
            event.preventDefault();
            const menuId = button.getAttribute('data-menu-id');
            window.callFormGenAPI('formAddMenu', false, { _id: menuId });
        });
    });

    document.querySelectorAll('.action-delete-menu').forEach(button => {
        button.addEventListener('click', (event) => {
            event.preventDefault();
            const menuId = button.getAttribute('data-menu-id');
            const titulo = button.getAttribute('data-menu-titulo');
            window.showConfirmDialog(
                '¿Confirmar Eliminación?',
                `¿Estás seguro de que quieres eliminar el Menú <b>${titulo}</b>?`,
                async () => {
                    // Paso 1: Crear formulario virtual para el borrado silencioso.
                    const virtualForm = document.createElement('form');
                    const idInput = document.createElement('input');
                    idInput.type = 'hidden';
                    idInput.name = '_id';
                    idInput.value = menuId;
                    virtualForm.appendChild(idInput);

                    // Paso 2: Ejecutar el borrado con la función de BD (sin [object Object]) y sin auto-refresco.
                    await window.callFormDbAPI('deleteMenu', virtualForm, false);

                    // Paso 3: Refrescar la lista explícitamente ahora que el borrado ha terminado.
                    window.callFormGenAPI('ListarMenus');
                }
            );
        });
    });

    // 3. Botones Generales (Crear, Buscar, Guardar)
    const addAction = (selector, facade, needsForm = false) => {
        const element = document.querySelector(selector);
        if (element) {
            const newElement = element.cloneNode(true);
            element.parentNode.replaceChild(newElement, element);

            newElement.addEventListener('click', (event) => {
                event.preventDefault();
                if (needsForm) {
                    const form = document.getElementById('form-add-menu');
                    if (form) window.callFormDbAPI(facade, form, true);
                } else {
                    const query = document.getElementById('input-menu-search')?.value || '';
                    const data = selector.includes('find') ? { search: query } : {};
                    window.callFormGenAPI(facade, false, data);
                }
            });
        }
    };

    addAction('.action-create', 'formAddMenu');
    addAction('.action-find', 'ListarMenus');
    addAction('.action-grid', 'ListarMenus');
    addAction('.action-save', 'insertMenu', true);
}

// Exponer la función al scope global.
window.menus_index = menus_index;
