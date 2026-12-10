function initializeNuevaSolicitudQA() {
    const form = document.getElementById('form-nueva-solicitud-qa');
    if (!form) return;

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const btnSave = form.querySelector('.action-save-qa');
        
        // 1. Preparar Interfaz
        btnSave.disabled = true;
        const originalText = btnSave.innerHTML;
        btnSave.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span> Registrando...';

        try {
            // Se envía el formulario completo. El campo oculto action='guardar' ya viene desde el backend.
            const response = await callFormDbAPI('nuevaSolicitudQA', form, false);
            console.log('[QA] Respuesta recibida:', response);
            
            const responseData = response?.data || {};

            if (response && response.status === 'error') {
                throw new Error(response.message || 'Error en el servidor');
            }
            
            if (responseData.success) {
                showToast(responseData.message || 'Solicitud QA creada con éxito.', 'success');
                
                // Cerrar el modal
                const modalElement = document.getElementById('portal-herramienta-dialog');
                if (modalElement) {
                    const modalInstance = bootstrap.Modal.getInstance(modalElement) || new bootstrap.Modal(modalElement);
                    modalInstance.hide();
                }

                // Refrescar el grid/kanban simulando un clic en el botón de refrescar nativo
                const refreshBtn = document.getElementById('btn-refresh-grid');
                if (refreshBtn) refreshBtn.click();
            } else {
                throw new Error('El backend no procesó la acción de guardado.');
            }

        } catch (error) {
            console.error('[QA Error]', error);
            showToast(error.message || 'Error al guardar', 'error');
            
            // Revertir botón en caso de falla
            btnSave.disabled = false;
            btnSave.innerHTML = originalText;
        }
    });
}

// Inicialización automática
initializeNuevaSolicitudQA();
