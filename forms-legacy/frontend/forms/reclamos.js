/**
 * Archivo de Lógica para el Módulo de Reclamos
 * frontend/src/js/forms/reclamos.js
 */
function reclamos_index() {
    console.log('[reclamos_index] Módulo de reclamos inicializado. Adjuntando listeners...');

    // 1. Búsqueda
    const searchForm = document.getElementById('form-search-reclamos');
    if (searchForm) {
        searchForm.addEventListener('submit', (event) => {
            event.preventDefault();
            const searchInput = document.getElementById('input-reclamo-search');
            const searchValue = searchInput ? searchInput.value : '';
            window.callFormGenAPI('ListarReclamos', false, { search: searchValue });
        });
    }

    // 2. Paginación
    document.querySelectorAll('.page-nav-reclamo').forEach(button => {
        button.addEventListener('click', (event) => {
            event.preventDefault();
            const page = button.getAttribute('data-page');
            const searchValue = document.getElementById('input-reclamo-search')?.value || '';
            window.callFormGenAPI('ListarReclamos', false, { page: page, search: searchValue });
        });
    });

    // 3. Editar / Eliminar
    document.querySelectorAll('.action-edit').forEach(button => {
        const reclamoId = button.getAttribute('data-reclamo-id');
        button.addEventListener('click', (event) => {
            event.preventDefault();
            window.callFormGenAPI('nuevoReclamo', true, { _id: reclamoId }); 
        });
    });

    document.querySelectorAll('.action-delete').forEach(button => {
        const reclamoId = button.getAttribute('data-reclamo-id');
        const nombre = button.getAttribute('data-reclamo-descripcion');
        button.addEventListener('click', (event) => {
            event.preventDefault();
            window.showConfirmDialog(
                '¿Confirmar Eliminación?',
                `¿Estás seguro de que quieres eliminar el reclamo de <b>${nombre}</b>? Esta acción es irreversible.`,
                async () => {
                    const virtualForm = document.createElement('form');
                    const idInput = document.createElement('input');
                    idInput.type = 'hidden';
                    idInput.name = '_id';
                    idInput.value = reclamoId;
                    virtualForm.appendChild(idInput);
                    await window.callFormDbAPI('deleteReclamos', virtualForm, false);
                    window.callFormGenAPI('ListarReclamos');
                }
            );
        });
    });

    // 4. Botones Generales (Crear, Volver)
    const addAction = (selector, facade, formId, needsForm = false) => {
        const element = document.querySelector(selector);
        if (element) {
            const newElement = element.cloneNode(true);
            element.parentNode.replaceChild(newElement, element);

            newElement.addEventListener('click', (event) => {
                event.preventDefault();
                if (needsForm) {
                    const form = document.getElementById(formId);
                    if (form && form.checkValidity()) {
                        window.callFormDbAPI(facade, form, true).then(result => {
                            if (result && result.message) {
                                window.showToast('Éxito', result.message, 'success');
                                window.callFormGenAPI('ListarReclamos');
                            }
                        });
                    } else if (form) {
                        event.stopPropagation();
                        form.classList.add('was-validated');
                    }
                } else {
                    window.callFormGenAPI(facade, false);
                }
            });
        }
    };
    
    // Asociar acciones con los botones
    addAction('.action-create', 'nuevoReclamo', null, false);
    addAction('.action-grid', 'ListarReclamos', null, false);
}

// Exponer la función al scope global
window.reclamos_index = reclamos_index;
