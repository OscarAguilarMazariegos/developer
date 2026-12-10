/**
 * Lógica de frontend para el Dashboard de Telecobro.
 */
console.log('[telecobro.js] Lógica cargada.');

(function() {
    const notifyToast = (msg, type = 'success') => {
        if (typeof window.showToast === 'function') {
            window.showToast(msg, type);
        } else if (typeof showToast === 'function') {
            showToast(msg, type);
        } else if (typeof toastr !== 'undefined' && toastr[type]) {
            toastr[type](msg);
        }
    };

    const initTelecobroEvents = () => {
        // --- 1. GUARDAR CAMBIOS DE LA DEUDA ---
        const btnGuardarDeuda = document.getElementById('btn-guardar-deuda');
        if (btnGuardarDeuda && !btnGuardarDeuda.dataset.bound) {
            btnGuardarDeuda.dataset.bound = 'true';
            btnGuardarDeuda.addEventListener('click', async (e) => {
                e.preventDefault();
                
                const deudaId = document.getElementById('deuda-id').value;
                const payload = {
                    deudaId: deudaId,
                    cliente_nombre: document.getElementById('deuda-cliente_nombre').value,
                    telefono: document.getElementById('deuda-telefono').value,
                    email: document.getElementById('deuda-email').value,
                    descripcion: document.getElementById('deuda-descripcion').value,
                    moneda: document.getElementById('deuda-moneda').value,
                    monto_debido: document.getElementById('deuda-monto_debido').value,
                    cuota: document.getElementById('deuda-cuota').value,
                    fecha_vencimiento: document.getElementById('deuda-fecha_vencimiento').value,
                    estado: document.getElementById('deuda-estado').value
                };

                const originalText = btnGuardarDeuda.innerHTML;
                btnGuardarDeuda.disabled = true;
                btnGuardarDeuda.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Guardando...';

                try {
                    const response = await window.callSecureAPI('COBROS_ACTUALIZAR_DEUDA', payload, { notify: false });
                    if (response && response.status === 'success') {
                        notifyToast(response.mensaje || 'Cambios guardados exitosamente en la base de datos.', 'success');

                        // Refrescar el kanban si la función existe en la ventana padre
                        if (typeof window.cargarRegistrosBandeja === 'function') {
                            window.cargarRegistrosBandeja();
                        }
                    } else {
                        notifyToast(response?.mensaje || 'Error al guardar los cambios.', 'error');
                    }
                } catch (err) {
                    console.error("Error al actualizar deuda:", err);
                    notifyToast("Error al guardar: " + err.message, 'error');
                } finally {
                    btnGuardarDeuda.disabled = false;
                    btnGuardarDeuda.innerHTML = originalText;
                }
            });
        }

        // --- 2. REGISTRAR NUEVA GESTIÓN EN BITÁCORA ---
        const btnAgregarBitacora = document.getElementById('btn-agregar-bitacora');
        if (btnAgregarBitacora && !btnAgregarBitacora.dataset.bound) {
            btnAgregarBitacora.dataset.bound = 'true';
            btnAgregarBitacora.addEventListener('click', async (e) => {
                e.preventDefault();
                
                const deudaId = document.getElementById('deuda-id').value;
                const tipo_contacto = document.getElementById('bitacora-tipo').value;
                const comentario = document.getElementById('bitacora-comentario').value;
                const nuevo_estado = document.getElementById('bitacora-nuevo-estado').value;
                const enviar_wa = document.getElementById('bitacora-enviar-wa')?.checked || false;
                const enviar_email = document.getElementById('bitacora-enviar-email')?.checked || false;

                if (!comentario || comentario.trim() === '') {
                    notifyToast("Por favor ingresa un comentario para la gestión.", 'warning');
                    document.getElementById('bitacora-comentario').focus();
                    return;
                }

                const payload = {
                    deudaId: deudaId,
                    tipo_contacto: tipo_contacto,
                    comentario: comentario,
                    nuevo_estado: nuevo_estado,
                    enviar_wa: enviar_wa,
                    enviar_email: enviar_email
                };

                const originalText = btnAgregarBitacora.innerHTML;
                btnAgregarBitacora.disabled = true;
                btnAgregarBitacora.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Registrando...';

                try {
                    const response = await window.callSecureAPI('COBROS_AGREGAR_BITACORA', payload, { notify: false });
                    if (response && response.status === 'success') {
                        notifyToast(response.mensaje || 'Gestión agregada a la bitácora con éxito.', 'success');

                        // Limpiar formulario
                        document.getElementById('bitacora-comentario').value = '';
                        document.getElementById('bitacora-tipo').value = 'Llamada Efectiva';
                        document.getElementById('bitacora-nuevo-estado').value = '';
                        if (document.getElementById('bitacora-enviar-wa')) document.getElementById('bitacora-enviar-wa').checked = false;
                        if (document.getElementById('bitacora-enviar-email')) document.getElementById('bitacora-enviar-email').checked = false;

                        // Actualizar estado en el formulario de arriba si cambió
                        if (nuevo_estado) {
                            document.getElementById('deuda-estado').value = nuevo_estado;
                            if (typeof window.cargarRegistrosBandeja === 'function') {
                                window.cargarRegistrosBandeja();
                            }
                        }

                        // Agregar la nueva fila a la tabla (sin recargar todo)
                        const tbody = document.getElementById('tbody-bitacora');
                        const noDataRow = tbody.querySelector('.text-muted');
                        if (noDataRow) noDataRow.remove();

                        const fechaStr = new Date().toLocaleString('es-GT', { dateStyle: 'short', timeStyle: 'short' });
                        let tipoBadge = 'bg-secondary';
                        if (tipo_contacto === 'Llamada Efectiva') tipoBadge = 'bg-success';
                        if (tipo_contacto === 'No Contesta') tipoBadge = 'bg-danger';
                        if (tipo_contacto === 'Promesa de Pago') tipoBadge = 'bg-warning text-dark';
                        if (tipo_contacto === 'Mensaje WhatsApp') tipoBadge = 'bg-green';

                        let iconsStr = '';
                        if (enviar_email) {
                            iconsStr += '<i class="ti ti-mail text-primary" title="Notificado por Correo al cliente"></i> ';
                        }
                        if (enviar_wa) {
                            iconsStr += '<i class="ti ti-brand-whatsapp text-success" title="Notificado por WhatsApp al cliente"></i> ';
                        }

                        // Insertar al inicio (arriba)
                        tbody.insertAdjacentHTML('afterbegin', `
                            <tr class="bg-light">
                                <td class="small text-nowrap">${fechaStr}</td>
                                <td class="small font-bold">Tú (Ahora)</td>
                                <td><span class="badge ${tipoBadge} px-2 py-1 small">${tipo_contacto}</span></td>
                                <td class="small" style="white-space: normal; min-width: 250px;">
                                    ${iconsStr}${comentario}
                                </td>
                            </tr>
                        `);
                    }
                } catch (err) {
                    console.error("Error al registrar gestión:", err);
                    alert("Error: " + err.message);
                } finally {
                    btnAgregarBitacora.disabled = false;
                    btnAgregarBitacora.innerHTML = originalText;
                }
            });
        }
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initTelecobroEvents);
    } else {
        initTelecobroEvents();
    }
})();
