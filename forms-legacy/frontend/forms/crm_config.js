async function crm_config_index() {
    const formSelector = '#puntuacionForm';

    // 1. Limpiar listeners anteriores (si usas jQuery para el submit)
    
    const btGrabar = document.getElementById('btn_grabar_crmConfig');
    const formElement = document.querySelector(formSelector); // Obtenemos el formulario real

    if (btGrabar) {
        // --- AQUÍ ESTÁ EL CAMBIO: agregamos 'async' ---
        btGrabar.onclick = async function(event) {
            event.preventDefault();
            console.log('[CRM_CONFIG] Evento capturado. Se previene la recarga.');


            try {
                // 2. Ahora el await sí funcionará correctamente
                // Usamos formElement en lugar de 'this' para asegurar que enviamos los inputs
                const response = await callFormDbAPI('crmUpdateConfig', formElement, true);

                if (response && (response.status === 'success' || response.success)) {
                    feedbackDiv.html('<div class="alert alert-success"><b>¡Éxito!</b> Las reglas se han guardado. Recargando...</div>').show();
                    
                    setTimeout(() => {
                        console.log('[CRM_CONFIG] Recargando la vista...');
                        callFormGenAPI('crmConfig', false, {});
                    }, 2000);
                } else {
                    const errorMessage = response?.message || 'Error desconocido en la API.';
                }

            } catch (error) {
                console.error("[CRM_CONFIG] Error crítico:", error);
            }
        };
    }

    console.log('[CRM_CONFIG] Manejador instalado correctamente.');
}