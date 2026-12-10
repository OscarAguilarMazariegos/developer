
/**
 * Archivo de Lógica para el Módulo de Áreas de Negocio
 * frontend/src/js/forms/areas.js
 */
function areas_index() {
    console.log('[areas_index] Módulo de áreas inicializado. Adjuntando listeners...');

    // 1. Búsqueda
    const searchForm = document.getElementById('form-search-areas');
    if (searchForm) {
        searchForm.addEventListener('submit', (event) => {
            event.preventDefault();
            const searchInput = document.getElementById('input-area-search');
            const searchValue = searchInput ? searchInput.value : '';
            window.callFormGenAPI('ListarAreas', false, { search: searchValue });
        });
    }

    // 2. Paginación
    document.querySelectorAll('.page-nav-area').forEach(button => {
        button.addEventListener('click', (event) => {
            event.preventDefault();
            const page = button.getAttribute('data-page');
            const searchValue = document.getElementById('input-area-search')?.value || '';
            window.callFormGenAPI('ListarAreas', false, { page: page, search: searchValue });
        });
    });

    // 3. Editar / Eliminar
    document.querySelectorAll('.action-edit').forEach(button => {
        const areaId = button.getAttribute('data-area-id');
        button.addEventListener('click', (event) => {
            event.preventDefault();
            window.callFormGenAPI('formAddAreas', true, { _id: areaId }); // Corregido a plural
        });
    });

    document.querySelectorAll('.action-delete').forEach(button => {
        const areaId = button.getAttribute('data-area-id');
        const nombre = button.getAttribute('data-area-descripcion');
        button.addEventListener('click', (event) => {
            event.preventDefault();
            window.showConfirmDialog(
                '¿Confirmar Eliminación?',
                `¿Estás seguro de que quieres eliminar el Área <b>${nombre}</b>? Esta acción es irreversible.`,
                async () => {
                    const virtualForm = document.createElement('form');
                    const idInput = document.createElement('input');
                    idInput.type = 'hidden';
                    idInput.name = '_id';
                    idInput.value = areaId;
                    virtualForm.appendChild(idInput);
                    await window.callFormDbAPI('deleteArea', virtualForm, false);
                    window.callFormGenAPI('ListarAreas');
                }
            );
        });
    });

    // 4. Botones Generales (Crear, Guardar, Volver)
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
                                window.callFormGenAPI('ListarAreas');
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
    
    // Asociar acciones con los botones (con los nombres correctos de la whitelist)
    addAction('.action-create', 'formAddAreas', null, false);
    addAction('.action-grid', 'ListarAreas', null, false);
    addAction('.action-save', 'InsertAreas', 'form-add-area', true);
}

// Exponer la función al scope global
window.areas_index = areas_index;
