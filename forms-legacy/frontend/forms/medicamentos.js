/**
 * Lógica de Frontend generada para 'Medicamentos'
 * frontend/src/js/forms/medicamentos.js
 */
function medicamentos_index() {
    console.log('[medicamentos_index] Módulo Medicamentos inicializado.');

    // Búsqueda
    const searchForm = document.getElementById('form-search-medicamentos');
    if (searchForm) {
        searchForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const val = document.getElementById('input-search-medicamentos')?.value || '';
            window.callFormGenAPI('ListarMedicamentos', false, { search: val });
        });
    }

    // Paginación
    document.querySelectorAll('.page-nav').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            const page = btn.getAttribute('data-page');
            const searchVal = document.getElementById('input-search-medicamentos')?.value || '';
            window.callFormGenAPI('ListarMedicamentos', false, { page, search: searchVal });
        });
    });

    // Editar
    document.querySelectorAll('.action-edit').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            const id = btn.getAttribute('data-id');
            window.callFormGenAPI('formAddMedicamentos', false, { _id: id });
        });
    });

    // Eliminar
    document.querySelectorAll('.action-delete').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            const id = btn.getAttribute('data-id');
            const executeDelete = async () => {
                const vf = document.createElement('form');
                const inp = document.createElement('input');
                inp.type = 'hidden';
                inp.name = '_id';
                inp.value = id;
                vf.appendChild(inp);
                await window.callFormDbAPI('deleteMedicamentos', vf, false);
                window.callFormGenAPI('ListarMedicamentos');
            };

            if (typeof window.showConfirmDialog === 'function') {
                window.showConfirmDialog('Confirmar Eliminación', '¿Estás seguro de eliminar este registro?', executeDelete);
            } else if (confirm('¿Eliminar este registro?')) {
                executeDelete();
            }
        });
    });

    // Crear Nuevo
    document.querySelectorAll('.action-create').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            window.callFormGenAPI('formAddMedicamentos', false);
        });
    });

    // Volver a la Lista
    document.querySelectorAll('.action-grid').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            window.callFormGenAPI('ListarMedicamentos', false);
        });
    });

    // Guardar Formulario
    document.querySelectorAll('.action-save').forEach(btn => {
        btn.addEventListener('click', async (e) => {
            e.preventDefault();
            const form = document.getElementById('form-medicamentos');
            if (form) {
                if (form.checkValidity()) {
                    const res = await window.callFormDbAPI('InsertMedicamentos', form, true);
                    if (res && res.message) {
                        window.showToast(res.message, 'success');
                    }
                    window.callFormGenAPI('ListarMedicamentos');
                } else {
                    form.classList.add('was-validated');
                }
            }
        });
    });
}

function attachOmniaListeners() {
    medicamentos_index();
}

window.attachOmniaListeners = attachOmniaListeners;
window.medicamentos_index = medicamentos_index;
