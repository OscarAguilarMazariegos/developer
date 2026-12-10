/**
 * Archivo de Lógica para el Módulo de Settings (Frontend)
 */
function settings_init() {
    console.log("Lógica del formulario de settings cargada y ejecutándose.");

    function autoGrow(element) {
        if (element) {
            element.style.height = 'auto';
            element.style.height = (element.scrollHeight) + 'px';
        }
    }

    document.querySelectorAll('textarea').forEach(textarea => {
        if (!textarea.hasAttribute('data-autogrow-init')) {
            textarea.setAttribute('data-autogrow-init', 'true');
            textarea.addEventListener('input', () => autoGrow(textarea));
            autoGrow(textarea);
        }
    });

    const settingsForm = document.getElementById('settings-form');
    if (settingsForm && !settingsForm.hasAttribute('data-submit-init')) {
        settingsForm.setAttribute('data-submit-init', 'true');
        settingsForm.addEventListener('submit', async (event) => {
            event.preventDefault();
            const form = event.target;
            const submitButton = form.querySelector('button[type="submit"]');
            const originalButtonText = submitButton.textContent;
            
            submitButton.textContent = 'Guardando...';
            submitButton.disabled = true;
            
            try {
                // 1. Convertimos el formulario a un objeto de datos.
                const formData = new FormData(form);
                const datos = Object.fromEntries(formData.entries());

                // --- ¡¡LA CORRECCIÓN ESTÁ AQUÍ!! ---
                // 2. Añadimos explícitamente el parámetro 'action'.
                //    Esto garantiza que se envíe sin importar lo que pase con el formulario.
                datos.action = 'save_settings';

                // 3. Usamos 'callAPI' para enviar el objeto de datos ahora completo.
                const response = await callAPI('settings', datos);

                if (response && response.success) {
                    Swal.fire({
                        icon: 'success',
                        title: '¡Guardado!',
                        text: response.message || 'La configuración se ha guardado correctamente.',
                        timer: 2500,
                        showConfirmButton: false
                    });
                } else {
                     throw new Error(response.message || 'Ocurrió un error desconocido al guardar.');
                }
                 
            } catch (error) {
                Swal.fire({
                    icon: 'error',
                    title: 'Error',
                    text: error.message
                });
                console.error("Error en el submit de settings:", error);
            } finally {
                submitButton.textContent = originalButtonText;
                submitButton.disabled = false;
            }
        });
    }
}

settings_init();
