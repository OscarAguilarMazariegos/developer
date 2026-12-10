
// Para asegurar la robustez, eliminamos explícitamente los listeners anteriores.
if (window.listasClickHandler) {
    document.body.removeEventListener('click', window.listasClickHandler);
}
if (window.listasKeyupHandler) {
    document.body.removeEventListener('keyup', window.listasKeyupHandler);
}
if (window.listasSubmitHandler) {
    document.body.removeEventListener('submit', window.listasSubmitHandler);
}

// --- FUNCIÓN DE GUARDADO REUTILIZABLE ---
async function saveListaForm() {
    const form = document.getElementById('form-add-lval');
    if (!form) return;

    const saveButton = form.querySelector('.action-save');
    if (!saveButton) return; // Salir si no hay botón de guardado

    const originalButtonText = saveButton.innerHTML;
    saveButton.disabled = true;
    saveButton.innerHTML = `<span class="spinner-border spinner-border-sm me-2"></span> Guardando...`;

    try {
        const formData = new FormData(form);
        const datos = { valores: [] };
        const valoresRegex = /^valores\[(\d+)\]\[(codigo|descripcion|activo)\]$/;
        const valoresMap = {};

        for (const [key, value] of formData.entries()) {
            const match = key.match(valoresRegex);
            if (match) {
                const index = match[1];
                const prop = match[2];
                if (!valoresMap[index]) valoresMap[index] = {};
                valoresMap[index][prop] = value;
            } else {
                datos[key] = value;
            }
        }

        datos.activo = datos.activo === 'true';
        datos.valores = Object.values(valoresMap).map(v => ({...v, activo: v.activo === 'true'}));

        const token = localStorage.getItem('consultores_token');
        if (!token) { throw new Error("Token no encontrado. Por favor, inicie sesión de nuevo."); }

        const body = { metodo: 'InsertListas', token, datos };

        const response = await fetch('/api', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });

        const result = await response.json();
        if (!response.ok || result.status === 'error') { throw new Error(result.message || 'Error en el servidor.'); }
        
        // Mostrar notificación de éxito
        if (window.showToast) {
            window.showToast('Éxito', 'El catálogo se ha actualizado correctamente.', 'success');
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
var valorRowTemplate = (index) => {
    const id = `valores_${index}_activo_checkbox`;
    const checkboxHtml = `
        <div class="form-check">
            <input type="hidden" name="valores[${index}][activo]" value="false">
            <input class="form-check-input" type="checkbox" name="valores[${index}][activo]" value="true" id="${id}" checked>
            <label class="form-check-label" for="${id}"></label>
        </div>`;

    return `
    <tr>
        <td><input type="text" name="valores[${index}][codigo]" class="form-control form-control-sm" placeholder="Código" required></td>
        <td><input type="text" name="valores[${index}][descripcion]" class="form-control form-control-sm" placeholder="Descripción del valor" required></td>
        <td class="text-center">${checkboxHtml}</td>
        <td class="text-center">
            <button type="button" class="btn btn-sm btn-icon btn-ghost-danger action-delete-valor"><i class="ti ti-trash"></i></button>
        </td>
    </tr>`;
}

function performSearch() {
    const searchInput = document.getElementById('input-lval-search');
    const searchValue = searchInput ? searchInput.value : '';
    if (window.callFormGenAPI) {
        window.callFormGenAPI('ListarListas', false, { page: 1, search: searchValue });
    }
};

// --- MANEJADORES DE EVENTOS ---
window.listasClickHandler = (event) => {
    const mainContent = event.target.closest('#main-content');
    if (!mainContent) return;
    const target = event.target;

    if (target.closest('#btn-new-lista')) { event.preventDefault(); if (window.callFormGenAPI) window.callFormGenAPI('formAddListas', false, {}); return; }
    if (target.closest('#btn-lval-search')) { event.preventDefault(); performSearch(); return; }
    const pageLink = target.closest('.page-nav-lista');
    if (pageLink) { event.preventDefault(); const page = pageLink.dataset.page; const searchInput = document.getElementById('input-lval-search'); const searchValue = searchInput ? searchInput.value : ''; if (window.callFormGenAPI) window.callFormGenAPI('ListarListas', false, { page: page, search: searchValue }); return; }
    const deleteBtn = target.closest('#listas-table-body .action-delete');
    if (deleteBtn) { event.preventDefault(); const listaId = deleteBtn.getAttribute('data-id'); const descripcion = deleteBtn.getAttribute('data-descripcion'); window.showConfirmDialog('¿Confirmar Eliminación?', `&iquest;Est&aacute;s seguro de que quieres eliminar la lista <b>${descripcion}</b>? Esta acci&oacute;n es irreversible.`, async () => { await window.callFormDbAPI('deleteListas', { _id: listaId }); window.callFormGenAPI('ListarListas'); }); return; }
    const editBtn = target.closest('#listas-table-body .action-edit');
    if (editBtn) { event.preventDefault(); if (window.callFormGenAPI) window.callFormGenAPI('formAddListas', false, { _id: editBtn.dataset.id }); return; }
    if (target.closest('#form-add-lval .action-grid')) { event.preventDefault(); if (window.callFormGenAPI) window.callFormGenAPI('ListarListas', false, {}); return; }
    if (target.closest('.action-add-valor')) { event.preventDefault(); const tbody = document.getElementById('valores-body'); if (!tbody) return; if (document.getElementById('no-valores-row')) { document.getElementById('no-valores-row').remove(); } const newIndex = tbody.children.length; tbody.insertAdjacentHTML('beforeend', valorRowTemplate(newIndex)); return; }

    const deleteValorBtn = target.closest('.action-delete-valor');
    if (deleteValorBtn) {
        event.preventDefault();
        const row = deleteValorBtn.closest('tr');
        const descripcionInput = row.querySelector('input[name$="[descripcion]"]');
        const descripcion = descripcionInput && descripcionInput.value ? descripcionInput.value : 'este valor';
        window.showConfirmDialog('¿Confirmar Eliminación?', `&iquest;Est&aacute;s seguro de que quieres eliminar el valor <b>${descripcion}</b>?`, async () => {
            row.remove(); // 1. Elimina la fila de la vista.
            await saveListaForm(); // 2. Guarda el formulario completo en la BD.
            const tbody = document.getElementById('valores-body');
            if (tbody && tbody.children.length === 0) {
                tbody.innerHTML = `<tr id="no-valores-row"><td colspan="4" class="text-center text-muted py-2">Agregue valores usando el bot&oacute;n +</td></tr>`;
            }
        });
        return;
    }
};

window.listasKeyupHandler = (event) => { if (event.target.id === 'input-lval-search' && event.key === 'Enter') { event.preventDefault(); performSearch(); } };

// --- MANEJADOR DE SUBMIT ---
window.listasSubmitHandler = async (event) => {
    if (event.target.id !== 'form-add-lval') return;
    event.preventDefault();
    await saveListaForm(); // Llama a la función de guardado reutilizable
    // Y después de guardar, regresa al listado general
    if (window.callFormGenAPI) { window.callFormGenAPI('ListarListas', false, {}); }
};


// Se añaden los nuevos listeners.
document.body.addEventListener('click', window.listasClickHandler);
document.body.addEventListener('keyup', window.listasKeyupHandler);
document.body.addEventListener('submit', window.listasSubmitHandler);
