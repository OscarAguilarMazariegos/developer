
// Para asegurar la robustez, eliminamos explícitamente los listeners anteriores.
if (window.unidadesClickHandler) {
    document.body.removeEventListener('click', window.unidadesClickHandler);
}
if (window.unidadesKeyupHandler) {
    document.body.removeEventListener('keyup', window.unidadesKeyupHandler);
}
if (window.unidadesSubmitHandler) {
    document.body.removeEventListener('submit', window.unidadesSubmitHandler);
}

// --- FUNCIÓN DE GUARDADO REUTILIZABLE (SIMPLIFICADA Y CORREGIDA) ---
async function saveUnidadForm() {
    const form = document.getElementById('form-add-unidades');
    if (!form) return;
    const saveButton = form.querySelector('.action-save');
    if (!saveButton) return;

    const originalButtonText = saveButton.innerHTML;
    saveButton.disabled = true;
    saveButton.innerHTML = `<span class="spinner-border spinner-border-sm me-2"></span> Guardando...`;

    try {
        if (!window.callFormDbAPI) {
            throw new Error("La función de guardado no está disponible.");
        }

        // Directamente pasamos el formulario. La API se encargará de construir el FormData.
        await window.callFormDbAPI('InsertUnidadComercial', form);
        
        if (window.showToast) {
            window.showToast('Éxito', 'Unidad actualizada correctamente.', 'success');
        }

    } catch (error) {
        console.error("Error al guardar:", error);
        if (window.showToast) {
            window.showToast('Error al Guardar', error.message, 'error');
        }
    } finally {
        saveButton.disabled = false;
        saveButton.innerHTML = originalButtonText;
    }
}

// --- PLANTILLAS Y BÚSQUEDA ---
const integranteRowTemplate = (index, userOptions, roleOptions) => {
    return `
    <tr>
        <td><select name="integrantes[${index}][usuario]" class="form-select form-select-sm" required><option value="">Seleccione</option>${userOptions}</select></td>
        <td><select name="integrantes[${index}][rol]" class="form-select form-select-sm" required><option value="">Seleccione</option>${roleOptions}</select></td>
        <td class="text-center"><button type="button" class="btn btn-sm btn-icon btn-ghost-danger action-delete-integrante"><i class="ti ti-trash"></i></button></td>
    </tr>`;
};

function performSearch() {
    const searchInput = document.getElementById('input-unidades-search');
    const searchValue = searchInput ? searchInput.value : '';
    if (window.callFormGenAPI) window.callFormGenAPI('ListarUnidadesComerciales', false, { page: 1, search: searchValue });
}

// --- MANEJADORES DE EVENTOS ---
window.unidadesClickHandler = (event) => {
    const mainContent = event.target.closest('#main-content');
    if (!mainContent) return;
    const target = event.target;

    if (target.closest('#btn-new-unidad')) { event.preventDefault(); if (window.callFormGenAPI) window.callFormGenAPI('formAddUnidades', false, {}); return; }
    if (target.closest('#btn-unidades-search')) { event.preventDefault(); performSearch(); return; }
    const pageLink = target.closest('.page-nav-unidades');
    if (pageLink) { event.preventDefault(); if (window.callFormGenAPI) window.callFormGenAPI('ListarUnidadesComerciales', false, { page: pageLink.dataset.page, search: document.getElementById('input-unidades-search').value }); return; }
    const editBtn = target.closest('#unidades-table-body .action-edit');
    if (editBtn) { event.preventDefault(); if (window.callFormGenAPI) window.callFormGenAPI('formAddUnidades', false, { _id: editBtn.dataset.id }); return; }
    if (target.closest('#form-add-unidades .action-grid')) { event.preventDefault(); if (window.callFormGenAPI) window.callFormGenAPI('ListarUnidadesComerciales', false, {}); return; }
    
    const addIntegranteBtn = target.closest('.action-add-integrante');
    if (addIntegranteBtn) { 
        event.preventDefault(); 
        const tbody = document.getElementById('integrantes-body'); 
        if (!tbody) return; 
        const noIntegrantesRow = document.getElementById('no-integrantes-row');
        if (noIntegrantesRow) noIntegrantesRow.remove();
        
        const userOptions = addIntegranteBtn.dataset.userOptions || '';
        const roleOptions = addIntegranteBtn.dataset.roleOptions || '';
        const newIndex = tbody.children.length;
        
        tbody.insertAdjacentHTML('beforeend', integranteRowTemplate(newIndex, userOptions, roleOptions)); 
        return; 
    }

    const deleteIntegranteBtn = target.closest('.action-delete-integrante');
    if (deleteIntegranteBtn) {
        event.preventDefault();
        const row = deleteIntegranteBtn.closest('tr');
        const userSelect = row.querySelector('select[name$="[usuario]"]');
        const userName = userSelect.options[userSelect.selectedIndex]?.text || 'este integrante';
        
        window.showConfirmDialog('¿Confirmar Eliminación?', `¿Seguro que quieres eliminar a <b>${userName}</b>?`, async () => {
            row.remove();
            await saveUnidadForm(); // Guardar el formulario para persistir la eliminación
            const tbody = document.getElementById('integrantes-body');
            if (tbody && tbody.children.length === 0) {
                tbody.innerHTML = `<tr id="no-integrantes-row"><td colspan="3" class="text-center text-muted py-2">Agregue integrantes usando el botón +</td></tr>`;
            }
        });
        return;
    }
};

window.unidadesKeyupHandler = (event) => { 
    if (event.target.id === 'input-unidades-search' && event.key === 'Enter') { 
        event.preventDefault(); 
        performSearch(); 
    } 
};

window.unidadesSubmitHandler = async (event) => {
    if (event.target.id !== 'form-add-unidades') return;
    event.preventDefault();
    await saveUnidadForm();
    if (window.callFormGenAPI) window.callFormGenAPI('ListarUnidadesComerciales', false, {});
};


document.body.addEventListener('click', window.unidadesClickHandler);
document.body.addEventListener('keyup', window.unidadesKeyupHandler);
document.body.addEventListener('submit', window.unidadesSubmitHandler);

if (document.getElementById('select-productos')) {
    new TomSelect('#select-productos', {
        plugins: ['remove_button'],
        create: false,
        placeholder: 'Buscar y seleccionar productos...'
    });
}
