
/**
 * Archivo de Lógica para el Módulo de Opciones
 * frontend/src/js/forms/opciones.js
 *
 * REFACTORIZADO: Siguiendo el patrón del módulo de usuarios, se centraliza toda la lógica
 * en una función de inicialización que es llamada por callFormApi.js cada vez que
 * el contenido de este módulo se carga o actualiza.
 */
function opciones_index() {
    console.log('[opciones_index] Módulo de opciones inicializado. Adjuntando listeners...');

    // 1. Paginación
    document.querySelectorAll('.page-nav-opcion').forEach(button => {
        button.addEventListener('click', (event) => {
            event.preventDefault();
            const page = button.getAttribute('data-page');
            const searchValue = document.getElementById('input-opcion-search')?.value || '';
            window.callFormGenAPI('ListarOpciones', false, { page: page, search: searchValue });
        });
    });

    // 2. Editar / Eliminar
    document.querySelectorAll('.action-edit').forEach(button => {
        const opcionId = button.getAttribute('data-opcion-id');
        button.addEventListener('click', (event) => {
            event.preventDefault();
            window.callFormGenAPI('formAddOpcion', false, { _id: opcionId });
        });
    });

    document.querySelectorAll('.action-delete').forEach(button => {
        button.addEventListener('click', (event) => {
            event.preventDefault();
            const opcionId = button.getAttribute('data-opcion-id');
            const titulo = button.getAttribute('data-opcion-titulo');
            window.showConfirmDialog(
                '¿Confirmar Eliminación?',
                `¿Estás seguro de que quieres eliminar la Opción <b>${titulo}</b>?`,
                async () => {
                    await window.callFormGenAPI('deleteOpcion', true, { _id: opcionId });
                    window.callFormGenAPI('ListarOpciones');
                }
            );
        });
    });

    // 3. Botones Generales
    const addAction = (selector, facade, needsForm = false) => {
        const element = document.querySelector(selector);
        if (element) {
            // Clona y reemplaza el elemento para eliminar listeners antiguos y evitar duplicados.
            const newElement = element.cloneNode(true);
            element.parentNode.replaceChild(newElement, element);

            newElement.addEventListener('click', (event) => {
                event.preventDefault();
                if (needsForm) {
                    const form = document.getElementById('form-add-opcion');
                    if(form) window.callFormDbAPI(facade, form, true);
                } else {
                    const query = document.getElementById('input-opcion-search')?.value || '';
                    const data = selector.includes('find') ? { search: query } : {};
                    window.callFormGenAPI(facade, false, data);
                }
            });
        }
    };

    addAction('.action-create', 'formAddOpcion');
    addAction('.action-find', 'ListarOpciones');
    addAction('.action-grid', 'ListarOpciones');
    addAction('.action-save', 'InsertOpcion', true);
}

// 4. Exponer la función al scope global
// Esto permite que callFormApi.js (a través de su función incluirLogica) la encuentre y la llame.
window.opciones_index = opciones_index;
