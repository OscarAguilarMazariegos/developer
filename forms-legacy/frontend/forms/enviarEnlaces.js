/**
 * @file frontend/src/js/forms/enviarEnlaces.js
 * @description Lógica del Frontend para el Despacho de Enlaces y Notificaciones (SAC_ENVIAR_ENLACES)
 */

window.ejecutarDespachoNotificaciones = async function(btn) {
    const form = (btn && btn.closest) ? btn.closest('form') : document.getElementById('form-notificaciones');
    if (!form) {
        console.error("No se encontró el formulario 'form-notificaciones'.");
        return;
    }
    
    const formData = new FormData(form);
    const payload = Object.fromEntries(formData.entries());
    payload.action = 'ejecutar';
    
    const originalText = btn ? btn.innerHTML : 'Despachar Notificaciones';
    if (btn) {
        btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span> Despachando...';
        btn.disabled = true;
    }

    try {
        const response = await window.callSecureAPI('SAC_ENVIAR_ENLACES', payload, { notify: false, target: null });
        
        if (response && response.textbody) {
            const targetContainer = form.closest('.card') || form.parentElement;
            targetContainer.innerHTML = response.textbody;
            
            if (typeof showToast === 'function') {
                showToast('Notificaciones enviadas exitosamente', 'success');
            }
        }
    } catch (error) {
        console.error('[Dispatch Error]', error);
        alert('Error al despachar: ' + error.message);
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = originalText;
        }
    }
};

function attachOmniaListeners() {
    const form = document.getElementById('form-notificaciones');
    if (form) {
        form.onsubmit = function(e) {
            e.preventDefault();
            const btn = form.querySelector('.action-submit-dynamic-tool') || form.querySelector('button[type=button]');
            window.ejecutarDespachoNotificaciones(btn);
        };
    }
}

window.enviarEnlaces_index = function() {
    attachOmniaListeners();
};

// Auto-inicializar
attachOmniaListeners();
