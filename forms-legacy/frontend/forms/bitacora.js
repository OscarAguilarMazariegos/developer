/**
 * Captura los datos del DOM y el contexto para estructurar el objeto 'form'
 * tal como lo espera el segundo parámetro de callFormDBAPI.
 */
window.closeModal = function() {
    // 1. Buscamos el elemento del modal que contiene nuestro formulario
    const modalElement = document.querySelector('.modal.show'); 
    
    if (modalElement) {
        // 2. Si usamos Bootstrap 5 (estándar en Tabler)
        const modalInstance = bootstrap.Modal.getInstance(modalElement) || new bootstrap.Modal(modalElement);
        modalInstance.hide();
    } else {
        // Opción B: Si simplemente estás usando un contenedor que se oculta
        const backupModal = document.getElementById('modal-report'); // ID común en Tabler
        if (backupModal) {
            const modalInstance = bootstrap.Modal.getInstance(backupModal) || new bootstrap.Modal(backupModal);
            modalInstance.hide();
        }
    }
    console.log('[Omnia] Modal cerrado');
};

function initializeBitacora() {
    const form = document.getElementById('form-bitacora');
    if (!form) return;

    // Evitar registrar múltiples event listeners en el mismo formulario
    if (form.dataset.bitacoraInitialized === 'true') return;
    form.dataset.bitacoraInitialized = 'true';

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        e.stopPropagation();

        // Bloqueo estricto contra doble clic o envíos concurrentes
        if (form.dataset.submitting === 'true') return;
        form.dataset.submitting = 'true';
        
        const btnSave = form.querySelector('.action-save-bitacora');

        // 1. Preparar Interfaz
        if (btnSave) {
            btnSave.disabled = true;
            btnSave.dataset.originalHtml = btnSave.innerHTML;
            btnSave.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span> Registrando...';
        }

        try {
            const response = await callFormDbAPI('grabarBitacora', form, true);
            const responseGrid = await callFormDbAPI('listarBitacora', form, false, '_gridBitacora');
            
            // Limpiar textarea y checkboxes tras registro exitoso
            const textareaComentario = form.querySelector('#comentario') || form.querySelector('textarea[name="comentario"]');
            if (textareaComentario) textareaComentario.value = '';
            
            const checkWa = form.querySelector('input[name="enviarWhatsapp"]');
            if (checkWa) checkWa.checked = false;
            
            const checkEmail = form.querySelector('input[name="enviarCorreo"]');
            if (checkEmail) checkEmail.checked = false;

        } catch (error) {
            console.error('[Bitácora Error]', error);
            alert('Error al guardar: ' + error.message);
        } finally {
            form.dataset.submitting = 'false';
            if (btnSave) {
                btnSave.disabled = false;
                if (btnSave.dataset.originalHtml) {
                    btnSave.innerHTML = btnSave.dataset.originalHtml;
                }
            }
        }
    });
}

window.bitacora_index = initializeBitacora;

// Inicialización automática
initializeBitacora();