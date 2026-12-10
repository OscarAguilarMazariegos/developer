
/**
 * @file frontend/src/js/forms/procesosLogic.js
 * @description Lógica para la vista principal de procesos (el grid).
 */

// Punto de entrada que será llamado por el loader
window.procesosLogic_index = function() {
    console.log('procesosLogic.js cargado para añadir interactividad.');
    addEventListenersToButtons();
}

/**
 * Añade event listeners a los botones de la vista.
 */
function addEventListenersToButtons() {
    // Botón para Nuevo Proceso
    const btnNuevoProceso = document.getElementById('btn-nuevo-proceso');
    if (btnNuevoProceso) {
        btnNuevoProceso.addEventListener('click', handleNuevoProcesoClick);
    }

    // Delegación de eventos para la tabla (Editar y Eliminar)
    const gridContainer = document.getElementById('grid-procesos-container');
    if (gridContainer) {
        gridContainer.addEventListener('click', async (e) => {
            const btnEditar = e.target.closest('.btn-editar');
            const btnEliminar = e.target.closest('.btn-eliminar');

            if (btnEditar) {
                const id = btnEditar.getAttribute('data-id');
                console.log('Editando proceso:', id);
                // Llama a la vista de edición pasando el ID
                callFormGenAPI('generarVistaFormularioEdicion', true, { id: id });
            }

            if (btnEliminar) {
                const id = btnEliminar.getAttribute('data-id');
                if (confirm('¿Está seguro de eliminar este proceso? Esta acción no se puede deshacer.')) {
                    try {
                        const result = await callFormGenAPI('eliminarProceso', true, { id: id });
                        if (result !== undefined) {
                            // Recargar la vista actual (el grid)
                            window.procesosLogic_index();
                            // Si el callFormGenAPI no recarga la vista automáticamente, forzamos el click en el menú
                            document.querySelector('#sidebar .nav-link[data-view-id="generarVistaPrincipal"]')?.click();
                        }
                    } catch (error) {
                        console.error('Error al eliminar:', error);
                        alert('Error al intentar eliminar el proceso.');
                    }
                }
            }
        });
    }
}

/**
 * Maneja el clic en el botón "Nuevo Proceso", solicitando el formulario de creación.
 */
function handleNuevoProcesoClick() {
    console.log('Solicitando formulario para nuevo proceso...');
    callFormGenAPI('generarVistaFormularioCreacion', true);
}

// Para asegurar que se ejecute si se carga fuera del contexto del loader
if (typeof window.procesosLogic_index !== 'function') {
    window.procesosLogic_index();
}
