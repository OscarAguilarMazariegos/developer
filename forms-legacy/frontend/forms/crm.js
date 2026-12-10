/**
 * Archivo de Lógica para el Módulo de CRM (Frontend)
 *
 * Responsabilidades:
 * 1. Manejar el envío del formulario de creación y edición de prospectos.
 * 2. Gestionar la confirmación y ejecución de la eliminación de registros.
 * 3. Controlar los botones de acción como 'Cancelar' o 'Cerrar' para cerrar la vista actual.
 */
(function () {
    // Función auxiliar para cerrar la vista actual y refrescar la grilla principal
    function closeAndRefresh(element) {
        const modal = element.closest('.modal');
        if (modal) {
            const modalInstance = bootstrap.Modal.getInstance(modal);
            if (modalInstance) {
                modalInstance.hide();
                // El evento de refresco se dispara cuando el modal se oculta completamente
                modal.addEventListener('hidden.bs.modal', function () {
                    const event = new CustomEvent('actualizarGrid');
                    document.dispatchEvent(event);
                }, { once: true });
            }
        } else {
            // Si no es un modal, refrescamos la grilla directamente
            const event = new CustomEvent('actualizarGrid');
            document.dispatchEvent(event);
        }
    }

    if (!window._crmEventListenersAttached) {
        window._crmEventListenersAttached = true;

        // Listener para el formulario de creación/edición de Prospectos/Clientes
        document.addEventListener('submit', function (event) {
            if (event.target.id === 'form-add-crm') {
                event.preventDefault();
                const realForm = event.target;

                // --- LÓGICA CORRECTA: CONSTRUIR Y PASAR UN OBJETO FORM A callFormDbAPI ---
                const virtualForm = document.createElement('form');
                const formData = new FormData(realForm);

                // Poblar el formulario virtual con los datos del formulario real
                formData.forEach((value, key) => {
                    // Para campos con múltiples valores (como select-multiple), necesitamos crear un input por cada valor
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

                console.log("Llamando a callFormDbAPI con un formulario virtual.");

                // Llamamos a la función correcta, pasando el objeto de formulario construido dinámicamente
                window.callFormDbAPI('grabarProspecto', virtualForm, true)
                    .then(resultado => {
                        console.log('Respuesta de grabarProspecto:', resultado);
                        if (resultado && resultado.status === 'success') {
                            closeAndRefresh(realForm);
                        }
                        // El toast de éxito o error ya lo maneja callFormDbAPI
                    })
                    .catch(error => {
                        console.error('Error en la llamada a callFormDbAPI:', error);
                    });
            }
        });

        // Listener para el botón de confirmación de eliminación.
        document.addEventListener('click', function (event) {
            if (event.target.id === 'confirmar-eliminacion-crm') {
                const idParaEliminar = event.target.getAttribute('data-id');
                if (!idParaEliminar) {
                    window.showToast('No se pudo encontrar el ID del registro a eliminar.', 'error');
                    return;
                }

                console.log(`Solicitando eliminación del registro con ID: ${idParaEliminar}`);

                const virtualForm = document.createElement('form');
                const inputId = document.createElement('input');
                inputId.type = 'hidden';
                inputId.name = '_id';
                inputId.value = idParaEliminar;
                virtualForm.appendChild(inputId);

                window.callFormDbAPI('eliminarProspectoDb', virtualForm, true)
                    .then(resultado => {
                        console.log('Respuesta de eliminarProspectoDb:', resultado);
                        if (resultado && (resultado.success || resultado.status === 'success')) {
                            closeAndRefresh(event.target);
                        }
                    })
                    .catch(error => {
                        console.error('Error al llamar a eliminarProspectoDb:', error);
                    });
            }
        });

        // Listener para los botones 'Cancelar' o 'Cerrar' que regresan a la vista de la tabla.
        document.addEventListener('click', function (event) {
            if (event.target.closest('.action-grid')) {
                event.preventDefault();
                console.log("Acción 'action-grid' detectada. Cerrando la vista actual.");
                closeAndRefresh(event.target);
            }
        });
    }

    // Función para exportar a Excel el análisis de cotizaciones
    window.descargarExcelAnalisis = function () {
        if (typeof TableToExcel === 'undefined') {
            if (window.showToast) window.showToast('Librería TableToExcel no encontrada.', 'error');
            else alert('Librería TableToExcel no encontrada.');
            return;
        }

        // Find the wrapper of the analysis
        const container = document.getElementById('portal-herramienta-dialog-body') || document.getElementById('portal-analisis-dialog-body') || document.body;

        const tables = container.querySelectorAll('table');
        if (tables.length === 0) {
            if (window.showToast) window.showToast('No hay tablas para exportar.', 'warning');
            else alert('No hay tablas para exportar.');
            return;
        }

        const fileName = `Analisis_Cotizaciones_${new Date().toISOString().split('T')[0]}.xlsx`;

        // If there are multiple tables, bundle them into a single temporary table for export
        const hiddenTable = document.createElement('table');
        hiddenTable.style.display = 'none'; // oculto para no afectar UI
        tables.forEach(table => {
            hiddenTable.innerHTML += table.innerHTML;
            hiddenTable.innerHTML += '<tr><td></td></tr>'; // Separador
        });

        // Agregarlo al DOM temporalmente para asegurar que TableToExcel lo detecte bien
        document.body.appendChild(hiddenTable);

        try {
            TableToExcel.convert(hiddenTable, {
                name: fileName,
                sheet: { name: "Análisis Comparativo" }
            });
        } catch (e) {
            console.error('Error exportando Excel:', e);
            if (window.showToast) window.showToast('Error al exportar a Excel.', 'error');
            else alert('Error al exportar a Excel.');
        } finally {
            document.body.removeChild(hiddenTable);
        }
    };

})();
// 