const form = document.getElementById('form-add-cotizacion');

if (form) {
    form.addEventListener('submit', async function (e) {
        e.preventDefault(); // Prevenir recarga de página

        try {
            const response = await callFormDbAPI('grabarCotizacion', form,true);

            if (response && response.data) {
                // alert(response.message || 'Cotización guardada con éxito');

                // Transforma el formulario a modo edición dinámicamente
                const idField = form.querySelector('input[name="_id"]');
                if (!idField) {
                    const newIdField = document.createElement('input');
                    newIdField.type = 'hidden';
                    newIdField.name = '_id';
                    newIdField.value = response.data._id;
                    form.appendChild(newIdField);

                    const cardTitle = form.querySelector('.card-title');
                    if (cardTitle) cardTitle.textContent = `Editar Cotización #${response.data.numero_cotizacion}`;
                    
                    const submitButton = form.querySelector('button[type="submit"]');
                    if (submitButton) submitButton.textContent = 'Actualizar Cotización';
                }

                refrescarGrid();


            } else {
                alert(`Error al guardar: ${response.message || 'Respuesta no válida del servidor'}`);
            }
        } catch (error) {
            console.error('Error en la llamada a la API de guardado:', error);
            alert(`Error de conexión al guardar: ${error.message}`);
        }
    });
}


/**
 * @name refrescarGrid
 * @description Refresca el grid de cotizaciones usando callFormDbAPI.
 * Construye un formulario virtual con los filtros y actualiza el DOM con la respuesta del backend.
 */
async function refrescarGrid() {
    try {
        const selectRol = document.getElementById('portal-select-rol');
        const rolId = selectRol.value
        handleRolChange(rolId);
        
        // Cerramos el diálogo (modal) de la herramienta.
        const modalElem = document.querySelector('.modal.show');
        if (modalElem) {
            const modalInstance = bootstrap.Modal.getInstance(modalElem);
            if (modalInstance) {
                modalInstance.hide();
            }
        }                
    } catch (gridError) {
        console.error('Error al ejecutar refrescarGrid:', gridError);
        alert('Hubo un error al refrescar la lista de cotizaciones.');
    }    
}


// Lógica del botón cancelar
const cancelButton = Array.from(document.querySelectorAll('.action-grid')).pop();
if (cancelButton) {
    cancelButton.addEventListener('click', () => {
        if (window.vistaProcesos_index) {
            window.vistaProcesos_index();
        } else {
            window.location.href = '/cotizaciones.html';
        }
    });
}


// --- INICIO: Lógica para Eliminar Cotización ---

// Usamos delegación de eventos en el documento para escuchar clics en el botón de confirmación,
// ya que este se crea dinámicamente dentro del modal.
document.addEventListener('click', async function(e) {
    // Verificamos si el elemento clickeado es nuestro botón de confirmación.
    if (e.target && e.target.id === 'confirmar-eliminacion-cotizacion') {

        // Obtenemos el ID de la cotización guardado en el atributo 'data-id'.
        const idParaEliminar = e.target.getAttribute('data-id');
        if (!idParaEliminar) {
            alert('Error: No se pudo encontrar el ID de la cotización a eliminar.');
            return;
        }

        try {
            // Mostramos un indicador de carga en el botón para feedback visual.
            e.target.disabled = true;
            e.target.innerHTML = '<span class="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span> Eliminando...';

            // Preparamos los datos para la llamada a la API.
            const formData = document.createElement('form');
            const idInput = document.createElement('input');
            idInput.name = '_id'; // El backend espera este nombre de campo
            idInput.value = idParaEliminar;
            formData.appendChild(idInput);
            

            // Llamamos al método del backend que realiza la eliminación.
            const response = await callFormDbAPI('eliminarCotizacionDb', formData, true);
            refrescarGrid()
        } catch (error) {
            // Si hay un error de red o conexión, lo capturamos aquí.
            console.error('Error al ejecutar la eliminación:', error);
            alert(`Error de conexión: ${error.message}`);
            e.target.disabled = false;
            e.target.textContent = 'Sí, eliminar cotización';
        }
    }
});
// --- FIN: Lógica para Eliminar Cotización ---
