
/**
 * @file frontend/src/js/forms/procesosEditLogic.js
 * @description Lógica para el formulario de edición de procesos.
 */

(() => {
    console.log('Cargado procesosEditLogic.js');
    addFormEventListeners();
})();

/**
 * Añade listeners a los botones del formulario de edición.
 */
function addFormEventListeners() {
    const form = document.getElementById('form-editar-proceso');
    const btnCancel = document.getElementById('btn-cancelar');

    if (form) {
        form.addEventListener('submit', handleFormSubmit);
    }

    if (btnCancel) {
        btnCancel.addEventListener('click', handleCancel);
    }
}

/**
 * Gestiona el envío de datos del formulario para actualizar un proceso existente.
 * @param {Event} e - El evento de submit del formulario.
 */
async function handleFormSubmit(e) {
    e.preventDefault();
    console.log('Intentando actualizar el proceso...');

    const form = e.target;
    const formData = new FormData(form);
    const datos = Object.fromEntries(formData.entries());

    // Recuperamos el ID del proceso del atributo data del formulario
    const procesoId = form.getAttribute('data-id');
    datos.id = procesoId;

    if (!datos.nombre || !datos.coleccion_objetivo) {
        alert('Por favor, complete al menos el Nombre y la Colección Controlada.');
        return;
    }

    // Llamamos a un nuevo método en la API para que actualice el proceso.
    const result = await callFormGenAPI('actualizarProceso', true, datos);
    const lista = await callFormGenAPI('listarProcesos', false, {});    

    if (result !== undefined) {
        handleCancel(); // Volvemos al grid principal si la actualización fue exitosa
    }
}

/**
 * Gestiona la cancelación y vuelve al grid principal de procesos.
 */
function handleCancel() {
    const menuOption = Array.from(document.querySelectorAll('#sidebar .nav-link')).find(el => el.textContent.includes('Procesos'));
    if (menuOption) {
        menuOption.click();
    } else {
        console.error("No se encontró la opción de menú 'Procesos' para recargar la vista.");
        alert("No se pudo volver a la pantalla principal.");
    }
}
