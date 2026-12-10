// SAC Control - Logic for GestionInvitacionesSAC
// Servido dinámicamente cuando el backend retorna logicFile: 'sac_control.js'

async function enviarInvitacion(clientId) {
    if(!confirm('¿Deseas enviar la invitación por correo a este cliente?')) return;
    
    // El contexto de usuario (empresa) suele estar disponible en campos ocultos del layout principal
    const USUARIO = JSON.parse(document.getElementById('userContextData')?.value || '{}');
    const empresa = USUARIO.empresa || 'correduria'; // Fallback
    
    try {
        // callFormGenAPI es una utilidad global del sistema para llamar a métodos del whitelist
        const res = await window.callFormGenAPI('enviarInvitacionChatbot', true, { clientId, empresa });
        
        if(res.success) {
            if (window.showToast) {
                window.showToast('¡Invitación enviada con éxito!', 'success');
            } else {
                alert('¡Invitación enviada con éxito!');
            }
        } else {
            if (window.showToast) {
                window.showToast('Error: ' + (res.message || 'No se pudo enviar.'), 'error');
            } else {
                alert('Error: ' + (res.message || 'No se pudo enviar.'));
            }
        }
    } catch(e) {
        console.error('Error al enviar invitación:', e);
        // alert('Error técnico al enviar invitación.');
    }
}

// Inicialización del módulo (requerido por el motor de carga dinámico)
function sac_control(data) {
    console.log("Iniciando módulo SAC Control...");
}

// Registro global para que los onclick de los botones funcionen
window.sac_control = sac_control;
window.enviarInvitacion = enviarInvitacion;
