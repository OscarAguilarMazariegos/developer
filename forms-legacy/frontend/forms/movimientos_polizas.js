/**
 * Archivo de Lógica para el Módulo de Movimientos por Póliza
 * frontend/src/js/forms/movimientos_polizas.js
 */
function movimientos_polizas_index() {
    console.log('[movimientos_polizas_index] Módulo inicializado. Adjuntando listeners...');

    // 1. Búsqueda
    const searchForm = document.getElementById('form-search-movimientos');
    if (searchForm) {
        searchForm.addEventListener('submit', (event) => {
            event.preventDefault();
            const searchInput = document.getElementById('input-movimientos-search');
            const searchValue = searchInput ? searchInput.value : '';
            window.callFormGenAPI('ListarMovimientosPolizas', false, { search: searchValue });
        });
    }

    // 2. Paginación
    document.querySelectorAll('.page-nav-movimiento').forEach(button => {
        button.addEventListener('click', (event) => {
            event.preventDefault();
            const page = button.getAttribute('data-page');
            const searchValue = document.getElementById('input-movimientos-search')?.value || '';
            window.callFormGenAPI('ListarMovimientosPolizas', false, { page: page, search: searchValue });
        });
    });

    // 3. Editar
    document.querySelectorAll('.action-edit').forEach(button => {
        const id = button.getAttribute('data-id');
        button.addEventListener('click', (event) => {
            event.preventDefault();
            window.callFormGenAPI('ObtenerMovimientoPoliza', false, { _id: id });
        });
    });

    // 4. Eliminar
    document.querySelectorAll('.action-delete').forEach(button => {
        const id = button.getAttribute('data-id');
        const codigo = button.getAttribute('data-codigo');
        button.addEventListener('click', (event) => {
            event.preventDefault();
            window.showConfirmDialog(
                '¿Confirmar Eliminación?',
                `¿Estás seguro de que quieres eliminar el Movimiento Actuarial <b>${codigo}</b>? Esta acción es irreversible.`,
                async () => {
                    const virtualForm = document.createElement('form');
                    const idInput = document.createElement('input');
                    idInput.type = 'hidden';
                    idInput.name = '_id';
                    idInput.value = id;
                    virtualForm.appendChild(idInput);
                    await window.callFormDbAPI('EliminarMovimientoPoliza', virtualForm, false);
                    window.callFormGenAPI('ListarMovimientosPolizas');
                }
            );
        });
    });

    // 5. Botones Generales (Crear, Guardar)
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
                                window.callFormGenAPI('ListarMovimientosPolizas');
                            } else if (typeof result === 'string') {
                                window.showToast('Éxito', result, 'success');
                                window.callFormGenAPI('ListarMovimientosPolizas');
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
    
    addAction('.action-create', 'ObtenerMovimientoPoliza', null, false);
    addAction('.action-grid', 'ListarMovimientosPolizas', null, false);
    addAction('.action-save', 'InsertarMovimientoPoliza', 'form-add-movimiento', true);
}

window.movimientos_polizas_index = movimientos_polizas_index;
