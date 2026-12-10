/**
 * frontend/src/js/forms/toolBitacoraForm.js
 * 
 * Lógica para manejar el formulario de bitácora genérico.
 * Se activa cuando se abre el modal de bitácora.
 */
function toolBitacoraForm_index(data) {
    console.log("[toolBitacoraForm.js] Inicializando lógica de bitácora.");

    const form = document.getElementById('generic-bitacora-form');
    let submitBtn = document.getElementById('submit-bitacora-btn');
    const comentarioInput = document.getElementById('bitacora-comentario');
    const listContainer = document.getElementById('bitacora-list-container');
    const modalEl = form.closest('.modal');
    const modalInstance = modalEl ? bootstrap.Modal.getOrCreateInstance(modalEl) : null;

    if (!form || !submitBtn || !comentarioInput || !modalInstance) {
        console.error("No se encontraron los elementos necesarios en el modal de bitácora.");
        return;
    }

    // Clonar el botón para eliminar listeners de eventos previos.
    const newSubmitBtn = submitBtn.cloneNode(true);
    submitBtn.parentNode.replaceChild(newSubmitBtn, submitBtn);
    submitBtn = newSubmitBtn;

    submitBtn.addEventListener('click', async (event) => {
        event.preventDefault();

        const comentario = comentarioInput.value.trim();
        if (!comentario) {
            window.showToast('Por favor, escriba un comentario antes de guardar.', 'warning');
            return;
        }

        // Deshabilitar botón para evitar múltiples clics
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<span class="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span> Guardando...';

        try {
            // Preparamos los datos para enviar al método genérico de guardado
            const response = await window.callFormDbAPI(
                'saveBitacoraTool', // Método en el backend
                form,
                true // Con notificaciones automáticas (success/error)
            );

            if (response && response.data && response.data.success) {
                // Limpiar comentario tras el éxito
                comentarioInput.value = '';

                // Refrescar la lista de bitácora
                if (listContainer) {
                    window.callFormDbAPI(
                        'refreshBitacoraToolList',
                        form,
                        false,
                        'bitacora-list-container' // ID del contenedor a refrescar en el modal
                    );
                }
            }
        } catch (error) {
            console.error("Error al guardar la bitácora:", error);
            window.showToast('Error inesperado al guardar la bitácora.', 'danger');
        } finally {
            // Restaurar estado del botón
            submitBtn.disabled = false;
            submitBtn.innerHTML = '<i class="ti ti-device-floppy me-2"></i>Guardar Comentario';
        }
    });
}

// Lógica para cambiar el estado de una anotación desde el historial
window.toggleBitacoraStatus = async function(collection, recordId, bitacoraId, isChecked) {
    const estado = isChecked ? 'ACTIVO' : 'INACTIVO';
    
    // Cambiar la UI inmediatamente para que se sienta rápido
    const badge = document.getElementById(`badge-bitacora-${bitacoraId}`);
    if (badge) {
        badge.className = isChecked ? 'badge bg-success' : 'badge bg-danger';
        badge.innerText = estado;
    }
    
    // Crear un formulario falso para usar la API central del frontend
    const tempForm = document.createElement('form');
    tempForm.innerHTML = `
        <input type="hidden" name="collection" value="${collection}">
        <input type="hidden" name="recordId" value="${recordId}">
        <input type="hidden" name="bitacoraId" value="${bitacoraId}">
        <input type="hidden" name="estado" value="${estado}">
    `;
    
    try {
        const response = await window.callFormDbAPI('updateBitacoraStatusTool', tempForm, true);
        if (!response || !response.data || !response.data.success) {
            // Si falla, revertimos la UI
            if (badge) {
                badge.className = !isChecked ? 'badge bg-success' : 'badge bg-danger';
                badge.innerText = !isChecked ? 'ACTIVO' : 'INACTIVO';
            }
            // Revertir el checkbox
            const checkbox = badge.previousElementSibling;
            if (checkbox) checkbox.checked = !isChecked;
        }
    } catch (e) {
        console.error(e);
        // Si hay error revertir UI
        if (badge) {
            badge.className = !isChecked ? 'badge bg-success' : 'badge bg-danger';
            badge.innerText = !isChecked ? 'ACTIVO' : 'INACTIVO';
        }
        const checkbox = badge.previousElementSibling;
        if (checkbox) checkbox.checked = !isChecked;
    }
};
