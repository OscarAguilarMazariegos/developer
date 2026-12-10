function attachOmniaListeners() {
    console.log('[Homologacion] Módulo de Homologación inicializado. Adjuntando listeners...');

    // 1. Paginación
    document.querySelectorAll('.page-nav-homologacion').forEach(button => {
        button.addEventListener('click', (event) => {
            event.preventDefault();
            const page = button.getAttribute('data-page');
            const searchInput = document.querySelector('input[name="search"]');
            const searchValue = searchInput ? searchInput.value : '';
            window.callFormGenAPI('ListarRamosHomologacion', false, { page: page, search: searchValue });
        });
    });

    // 2. Editar
    document.querySelectorAll('.action-edit').forEach(button => {
        const rowId = button.getAttribute('data-id');
        button.addEventListener('click', (event) => {
            event.preventDefault();
            window.callFormGenAPI('formRamosHomologacion', false, { id: rowId });
        });
    });

    // 3. Eliminar
    document.querySelectorAll('.action-delete').forEach(button => {
        const rowId = button.getAttribute('data-id');
        const nombre = button.getAttribute('data-nombre');
        button.addEventListener('click', (event) => {
            event.preventDefault();
            window.showConfirmDialog(
                '¿Confirmar Eliminación?',
                `¿Estás seguro de que quieres eliminar el mapeo del código <b>${nombre}</b>?`,
                async () => {
                    const virtualForm = document.createElement('form');
                    const idInput = document.createElement('input');
                    idInput.type = 'hidden';
                    idInput.name = 'id';
                    idInput.value = rowId;
                    virtualForm.appendChild(idInput);
                    try {
                        const response = await window.callFormDbAPI('DeleteRamosHomologacion', virtualForm, false);
                        window.showToast('Eliminado', 'Registro eliminado correctamente.', 'success');
                        window.callFormGenAPI('ListarRamosHomologacion', false);
                    } catch (e) {
                        window.showToast('Error', e.message || 'Error al eliminar', 'error');
                    }
                }
            );
        });
    });

    // 4. Ver/Editar JSON (Doble Clic) directo desde el Grid
    document.querySelectorAll('.action-view-json').forEach(td => {
        td.addEventListener('dblclick', (event) => {
            event.preventDefault();
            try {
                const rawJson = td.getAttribute('data-json');
                const fullRow = JSON.parse(rawJson);
                
                const configJson = JSON.stringify(fullRow.configuracionAseguradoras || [], null, 4);
                
                const contentHtml = `
                    <div class="container-fluid p-0">
                        <div class="row">
                            <div class="col-md-6 text-start border-end">
                                <label class="form-label text-muted fw-bold">Lo que tiene guardado actualmente:</label>
                                <pre class="bg-light border p-3 rounded text-dark mb-0" style="font-size:14px; height: 500px; overflow-y: auto; white-space: pre-wrap;">${configJson}</pre>
                            </div>
                            <div class="col-md-6 text-start">
                                <label class="form-label text-muted fw-bold">Lo que puedes editar:</label>
                                <textarea id="modal-grid-json-editor" class="form-control shadow-sm" style="font-family: 'Courier New', monospace; font-size: 14px; width: 100%; height: 500px; resize: none;">${configJson}</textarea>
                            </div>
                        </div>
                    </div>
                `;

                if (window.openSecondaryEditor) {
                    window.openSecondaryEditor(
                        'Editar Lista de Opciones (JSON)', 
                        contentHtml, 
                        async (modalEl) => {
                            try {
                                const newConfigStr = modalEl.querySelector('#modal-grid-json-editor').value;
                                // Validar sintaxis JSON antes de mandar
                                JSON.parse(newConfigStr);
                                
                                // Crear form virtual para el Update
                                const virtualForm = document.createElement('form');
                                
                                const idInput = document.createElement('input');
                                idInput.type = 'hidden'; idInput.name = 'id'; idInput.value = fullRow._id;
                                virtualForm.appendChild(idInput);
                                
                                const riesgoInput = document.createElement('input');
                                riesgoInput.type = 'hidden'; riesgoInput.name = 'riesgo'; riesgoInput.value = fullRow.riesgo;
                                virtualForm.appendChild(riesgoInput);
                                
                                const activoInput = document.createElement('input');
                                activoInput.type = 'hidden'; activoInput.name = 'activo'; activoInput.value = fullRow.activo ? 'on' : 'off';
                                virtualForm.appendChild(activoInput);

                                const jsonInput = document.createElement('input');
                                jsonInput.type = 'hidden'; jsonInput.name = 'configuracionAseguradoras_json'; jsonInput.value = newConfigStr;
                                virtualForm.appendChild(jsonInput);

                                const response = await window.callFormDbAPI('UpdateRamosHomologacion', virtualForm, false);
                                if (window.showToast) window.showToast('JSON guardado correctamente', 'success');
                                
                                // Refrescar el grid en la misma página
                                const activePageNode = document.querySelector('.page-item.active .page-nav-homologacion');
                                const currentPage = activePageNode ? activePageNode.getAttribute('data-page') : 1;
                                const searchInput = document.querySelector('.form-control.search');
                                const currentSearch = searchInput ? searchInput.value : '';
                                
                                window.callFormGenAPI('ListarRamosHomologacion', false, { page: currentPage, search: currentSearch });
                            } catch(err) {
                                if (window.showToast) window.showToast('Error de JSON', 'El formato JSON es inválido. ' + err.message, 'error');
                                else alert('Error: JSON inválido');
                            }
                        }
                    );
                } else {
                    alert('Error: openSecondaryEditor no está disponible en este contexto.');
                }
            } catch(e) {
                console.error('Error parseando JSON del Grid', e);
            }
        });
    });
}

window.attachOmniaListeners = attachOmniaListeners;

// Función auxiliar para abrir un modal secundario sin destruir el principal
window.openSecondaryEditor = window.openSecondaryEditor || function(title, contentHtml, onConfirm) {
    const modalId = 'secondary-editor-modal-' + Date.now();
    const modalHtml = `
    <div class="modal modal-blur fade" id="${modalId}" tabindex="-1" role="dialog" aria-hidden="true" style="z-index: 1060;">
        <div class="modal-dialog modal-xl modal-dialog-centered" role="document">
            <div class="modal-content shadow-lg border-0">
                <div class="modal-header bg-light">
                    <h5 class="modal-title">${title}</h5>
                    <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Cerrar"></button>
                </div>
                <div class="modal-body">
                    <div class="w-100">${contentHtml}</div>
                </div>
                <div class="modal-footer bg-light">
                    <button type="button" class="btn btn-danger" data-bs-dismiss="modal">Cancelar</button>
                    <button type="button" class="btn btn-success ms-auto btn-confirm-secondary">
                        <i class="ti ti-check me-1"></i> Guardar Cambios
                    </button>
                </div>
            </div>
        </div>
    </div>`;

    document.body.insertAdjacentHTML('beforeend', modalHtml);
    const modalElement = document.getElementById(modalId);
    
    const bsModal = new bootstrap.Modal(modalElement, { backdrop: 'static' }); 
    
    modalElement.querySelector('.btn-confirm-secondary').addEventListener('click', () => {
        if (onConfirm) onConfirm(modalElement);
        bsModal.hide();
    });

    modalElement.addEventListener('hidden.bs.modal', () => {
        modalElement.remove();
        if (document.querySelector('#confirmation-modal.show')) {
            document.body.classList.add('modal-open');
        }
    });

    bsModal.show();
    
    setTimeout(() => {
        const backdrops = document.querySelectorAll('.modal-backdrop');
        if (backdrops.length > 1) {
            backdrops[backdrops.length - 1].style.zIndex = '1055';
        }
    }, 100);
};

// Función global para abrir el editor de listas JSON
window.openListaEditor = window.openListaEditor || function(textareaElement) {
    const currentValue = textareaElement.value;
    const contentHtml = `
        <div class="container-fluid p-0">
            <div class="row">
                <div class="col-md-6 text-start border-end">
                    <label class="form-label text-muted fw-bold">Lo que tiene guardado actualmente:</label>
                    <pre class="bg-light border p-3 rounded text-dark mb-0" style="font-size:14px; height: 500px; overflow-y: auto; white-space: pre-wrap;">${currentValue}</pre>
                </div>
                <div class="col-md-6 text-start">
                    <label class="form-label text-muted fw-bold">Lo que puedes editar:</label>
                    <textarea id="modal-lista-editor-textarea" class="form-control shadow-sm" style="font-family: monospace; font-size: 14px; width: 100%; height: 500px; resize: none;" placeholder="Ingrese el JSON aquí...">${currentValue}</textarea>
                </div>
            </div>
        </div>
    `;

    window.openSecondaryEditor(
        'Editar Lista de Opciones (JSON)', 
        contentHtml, 
        (modalEl) => {
            textareaElement.value = modalEl.querySelector('#modal-lista-editor-textarea').value;
            textareaElement.classList.add('border-success');
            setTimeout(() => textareaElement.classList.remove('border-success'), 1500);
        }
    );
};
