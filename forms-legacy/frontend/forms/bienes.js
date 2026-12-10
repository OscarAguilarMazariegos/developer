/**
 * Lógica del Módulo de Bienes para el Frontend
 * frontend/src/js/forms/bienes.js
 */
function bienes_index() {
    console.log('[bienes_index] Módulo de Bienes inicializado. Adjuntando listeners...');

    // 1. Búsqueda
    const searchForm = document.getElementById('form-search-bienes');
    if (searchForm) {
        searchForm.addEventListener('submit', (event) => {
            event.preventDefault();
            const searchInput = document.getElementById('input-bien-search');
            const searchValue = searchInput ? searchInput.value : '';
            window.callFormGenAPI('ListarBienes', false, { search: searchValue });
        });
    }

    // 2. Paginación
    document.querySelectorAll('.page-nav-bien').forEach(button => {
        button.addEventListener('click', (event) => {
            event.preventDefault();
            const page = button.getAttribute('data-page');
            const searchValue = document.getElementById('input-bien-search')?.value || '';
            window.callFormGenAPI('ListarBienes', false, { page: page, search: searchValue });
        });
    });

    // 3. Editar / Eliminar
    document.querySelectorAll('.action-edit').forEach(button => {
        const bienId = button.getAttribute('data-bien-id');
        button.addEventListener('click', (event) => {
            event.preventDefault();
            window.callFormGenAPI('formAddBienes', true, { _id: bienId });
        });
    });

    document.querySelectorAll('.action-delete').forEach(button => {
        const bienId = button.getAttribute('data-bien-id');
        const nombre = button.getAttribute('data-bien-nombre');
        button.addEventListener('click', (event) => {
            event.preventDefault();
            window.showConfirmDialog(
                '¿Confirmar Eliminación?',
                `¿Estás seguro de que quieres eliminar el Bien <b>${nombre}</b>? Esta acción es irreversible.`,
                async () => {
                    const virtualForm = document.createElement('form');
                    const idInput = document.createElement('input');
                    idInput.type = 'hidden';
                    idInput.name = '_id';
                    idInput.value = bienId;
                    virtualForm.appendChild(idInput);
                    await window.callFormDbAPI('deleteBien', virtualForm, false);
                    window.callFormGenAPI('ListarBienes');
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
                            if (result && (result.message || typeof result === 'string')) {
                                window.showToast('Éxito', typeof result === 'string' ? result : result.message, 'success');
                                window.callFormGenAPI('ListarBienes');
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

    addAction('.action-create', 'formAddBienes', null, false);
    addAction('.action-grid', 'ListarBienes', null, false);
    addAction('.action-save', 'InsertBienes', 'form-add-bien', true);
}

function attachOmniaListeners() {
    bienes_index();
}

// Exponer globalmente la función de inicio del módulo
window.attachOmniaListeners = attachOmniaListeners;
window.bienes_index = bienes_index;
