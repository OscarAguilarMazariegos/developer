/**
 * @file frontend/src/js/forms/generarLinkPago.js
 * @description Lógica de cliente para la herramienta de Generación y Despacho de Enlaces VisaLink y Pay Bi (Banco Industrial).
 */

window.cambiarPasarelaModal = async function (facturaId, pasarela) {
    const dialogBody = document.getElementById('portal-herramienta-dialog-body');
    if (!dialogBody) return;

    dialogBody.innerHTML = '<div class="text-center p-5"><div class="spinner-border text-primary"></div><p class="mt-2">Cambiando pasarela de pago...</p></div>';

    try {
        const form = document.createElement('form');
        const addField = (name, val) => {
            const inp = document.createElement('input');
            inp.name = name;
            inp.value = val || '';
            form.appendChild(inp);
        };

        addField('registroId', facturaId);
        addField('pasarela', pasarela);

        const response = await window.callFormDbAPI('generarLinkPago', form);
        if (response && response.data && typeof response.data.textbody !== 'undefined') {
            dialogBody.innerHTML = response.data.textbody;
            if (response.data.logicFile && typeof incluirLogica === 'function') {
                incluirLogica(response.data.logicFile);
            }
        }
    } catch (e) {
        console.error('[generarLinkPago] Error cambiando pasarela:', e);
        dialogBody.innerHTML = `<div class="alert alert-danger">Error al cargar pasarela: ${e.message}</div>`;
    }
};

window.despacharLinkPagoPorCanal = async function (canal, facturaId, paymentUrl, clienteNombre, telefono, email, poliza, monto, moneda, btnElement, pasarela = 'visalink') {
    if (!btnElement) return;

    const originalHtml = btnElement.innerHTML;
    btnElement.disabled = true;
    btnElement.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span> Enviando...';

    try {
        const form = document.createElement('form');
        const addField = (name, val) => {
            const inp = document.createElement('input');
            inp.name = name;
            inp.value = val || '';
            form.appendChild(inp);
        };

        addField('subAction', canal);
        addField('facturaId', facturaId);
        addField('paymentUrl', paymentUrl);
        addField('clienteNombre', clienteNombre);
        addField('telefono', telefono);
        addField('email', email);
        addField('poliza', poliza);
        addField('monto', monto);
        addField('moneda', moneda);
        addField('pasarela', pasarela);

        const response = await window.callFormDbAPI('generarLinkPago', form);

        if (response && response.data && response.data.textbody) {
            const res = response.data.textbody;
            if (res.success) {
                if (typeof window.showToast === 'function') {
                    window.showToast(res.message, 'success');
                } else {
                    alert(res.message);
                }
                btnElement.innerHTML = '<i class="ti ti-check me-1"></i> ¡Enviado!';
                setTimeout(() => {
                    btnElement.innerHTML = originalHtml;
                    btnElement.disabled = false;
                }, 3000);
            } else {
                if (typeof window.showToast === 'function') {
                    window.showToast(res.message || 'Error al despachar enlace.', 'danger');
                } else {
                    alert(res.message || 'Error al despachar enlace.');
                }
                btnElement.innerHTML = originalHtml;
                btnElement.disabled = false;
            }
        } else {
            throw new Error('Respuesta inválida del servidor.');
        }
    } catch (error) {
        console.error('[generarLinkPago] Error en despacho:', error);
        if (typeof window.showToast === 'function') {
            window.showToast(error.message || 'Error de red al despachar enlace.', 'danger');
        } else {
            alert(error.message || 'Error de red al despachar enlace.');
        }
        btnElement.innerHTML = originalHtml;
        btnElement.disabled = false;
    }
};
