/**
 * Archivo de Lógica para el Módulo de Soporte Técnico (Frontend)
 * * Responsabilidades:
 * 1. Manejar el envío de formularios de creación y atención de tickets.
 * 2. Gestionar transiciones de estado (Autorizar, Cancelar, etc.).
 * 3. Controlar la actualización de la grilla principal tras acciones.
 */
(function () {
    // Función auxiliar para cerrar la vista actual y refrescar la grilla principal
    // Basado en la lógica de cierre de CRM
    function closeAndRefresh(element) {
        const modal = element.closest('.modal');
        if (modal) {
            const modalInstance = bootstrap.Modal.getInstance(modal);
            if (modalInstance) {
                modalInstance.hide();
                modal.addEventListener('hidden.bs.modal', function () {
                    const event = new CustomEvent('actualizarGrid');
                    document.dispatchEvent(event);
                }, { once: true });
            }
        } else {
            const event = new CustomEvent('actualizarGrid');
            document.dispatchEvent(event);
        }
    }

    if (!window._soporteEventListenersAttached) {
        window._soporteEventListenersAttached = true;

        // Listener para formularios de Soporte (Creación y Atención)
        document.addEventListener('submit', function (event) {
            const formId = event.target.id;

            if (formId === 'form-add-ticket' || formId === 'form-edit-ticket' || formId === 'form-atender-ticket' || formId === 'form-desarrollar-ticket') {
                event.preventDefault();
                const realForm = event.target;

                console.log(`[Soporte] Procesando envío de formulario: ${formId}`);

                // Construcción de formulario virtual para compatibilidad con callFormDbAPI
                const virtualForm = document.createElement('form');
                const formData = new FormData(realForm);

                // Poblar el formulario virtual con los datos del formulario real (Soporte para múltiples valores)
                formData.forEach((value, key) => {
                    if (Array.isArray(value)) {
                        value.forEach(v => {
                            const input = document.createElement('input');
                            input.type = 'hidden';
                            input.name = key;
                            input.value = v;
                            virtualForm.appendChild(input);
                        });
                    } else {
                        const input = document.createElement('input');
                        input.type = 'hidden';
                        input.name = key;
                        input.value = value;
                        virtualForm.appendChild(input);
                    }
                });

                // Lógica de estados automáticos según el formulario
                if (formId === 'form-atender-ticket') {
                    console.log("[Soporte] Inyectando estado PRUEBAS para resolución.");
                    const statusInput = document.createElement('input');
                    statusInput.type = 'hidden';
                    statusInput.name = 'estado';
                    statusInput.value = 'PRUEBAS';
                    virtualForm.appendChild(statusInput);
                }

                if (formId === 'form-desarrollar-ticket') {
                    console.log("[Soporte] Inyectando estado ATENDIENDOSE para inicio de desarrollo.");
                    const statusInput = document.createElement('input');
                    statusInput.type = 'hidden';
                    statusInput.name = 'estado';
                    statusInput.value = 'ATENDIENDOSE';
                    virtualForm.appendChild(statusInput);
                }

                console.log(`[Soporte] Llamando a callFormDbAPI('grabarTicket') para ${formId}`);

                window.callFormDbAPI('grabarTicket', virtualForm, true)
                    .then(resultado => {
                        console.log('[Soporte] Resultado de la operación:', resultado);
                        if (resultado && resultado.status === 'success') {
                            closeAndRefresh(realForm);
                        }
                    })
                    .catch(error => {
                        console.error('[Soporte] Error en la llamada a la API:', error);
                    });
            }
        });

        // Listener para botones de acción rápida en el workflow (Autorizar, Devolver, etc.)
        document.addEventListener('click', function (event) {
            const btn = event.target.closest('.btn-wf-action');
            if (btn) {
                event.preventDefault();

                const registroId = btn.getAttribute('data-id');
                const nuevoEstado = btn.getAttribute('data-estado');

                if (!registroId || !nuevoEstado) return;

                console.log(`[Soporte] Acción de workflow detectada: ${nuevoEstado} para registro ${registroId}`);

                // Confirmación visual antes de cambiar estado
                if (window.confirm(`¿Desea cambiar el estado del ticket a ${nuevoEstado}?`)) {
                    const virtualForm = document.createElement('form');

                    const idInput = document.createElement('input');
                    idInput.type = 'hidden';
                    idInput.name = '_id';
                    idInput.value = registroId;
                    virtualForm.appendChild(idInput);

                    const stateInput = document.createElement('input');
                    stateInput.type = 'hidden';
                    stateInput.name = 'estado';
                    stateInput.value = nuevoEstado;
                    virtualForm.appendChild(stateInput);

                    window.callFormDbAPI('grabarTicket', virtualForm, true)
                        .then(resultado => {
                            if (resultado && resultado.status === 'success') {
                                console.log(`[Soporte] Cambio de estado a ${nuevoEstado} exitoso.`);
                                closeAndRefresh(btn);
                            }
                        });
                }
            }
        });

        // Reutilización de la clase action-grid para cerrar vistas
        document.addEventListener('click', function (event) {
            if (event.target.closest('.action-grid')) {
                event.preventDefault();
                closeAndRefresh(event.target);
            }
        });
    }
})();