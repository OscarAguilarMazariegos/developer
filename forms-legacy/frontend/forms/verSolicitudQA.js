function initializeVerSolicitudQA() {
    const form = document.getElementById('form-ver-solicitud-qa');
    if (!form) return;

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const btnSave = form.querySelector('.action-update-qa');
        
        btnSave.disabled = true;
        const originalText = btnSave.innerHTML;
        btnSave.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span> Actualizando...';

        try {
            const response = await callFormDbAPI('verSolicitudQA', form, false);
            
            const responseData = response?.data || {};

            if (response && response.status === 'error') {
                throw new Error(response.message || 'Error en el servidor');
            }
            
            if (responseData.success) {
                showToast(responseData.message || 'Actualizado con éxito.', 'success');
                
                // Cerrar el modal
                const modalElement = document.getElementById('portal-herramienta-dialog');
                if (modalElement) {
                    const modalInstance = bootstrap.Modal.getInstance(modalElement) || new bootstrap.Modal(modalElement);
                    modalInstance.hide();
                }

                // Refrescar el grid/kanban
                const refreshBtn = document.getElementById('btn-refresh-grid');
                if (refreshBtn) refreshBtn.click();
            } else {
                throw new Error('El backend no procesó la acción de actualización.');
            }

        } catch (error) {
            console.error('[QA Edit Error]', error);
            showToast(error.message || 'Error al actualizar', 'error');
            
            btnSave.disabled = false;
            btnSave.innerHTML = originalText;
        }
    });
}

// Inicialización automática
initializeVerSolicitudQA();
