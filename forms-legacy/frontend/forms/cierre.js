/**
 * @fileoverview Lógica del frontend para el Módulo de Cierre.
 * Sigue el patrón de adjuntar listeners después de cada recarga de contenido.
 * @version 2.5.0
 * @author IA de CorredurIA (adaptado al estilo del proyecto)
 */

/**
 * Función principal que busca todos los elementos de acción en la vista de Cierre
 * y les adjunta los event listeners correspondientes.
 * Debe ser llamada cada vez que el contenido del grid se actualiza.
 */
function attachCierreListeners() {
    const gridContainerId = 'cierre-filtros';
    const formId = 'form-cierre-filtros';

    // 1. Listener para el botón de Filtrar
    const botonFiltrar = document.querySelector('.action-filter');
    if (botonFiltrar) {
        // Se clona y reemplaza el botón para limpiar listeners antiguos y evitar duplicados.
        const newBotonFiltrar = botonFiltrar.cloneNode(true);
        botonFiltrar.parentNode.replaceChild(newBotonFiltrar, botonFiltrar);
        
        newBotonFiltrar.addEventListener('click', (e) => {
            e.preventDefault();
            const form = document.getElementById(formId);
            if (!form) {
                console.error(`Error: No se encontró el formulario #${formId}`);
                return;
            }
            
            console.log('Filtrando pólizas...');
            callFormDbAPI('ListarCierre', form, false, gridContainerId)
                .then(() => {
                    // ** CLAVE: Volver a adjuntar los listeners al nuevo contenido **
                    attachCierreListeners(); 
                })
                .catch(error => {
                     console.error('Error en filtrarPolizas:', error);
                     showToast('Error de comunicación con el servidor al filtrar.', 'danger'); // REEMPLAZO de alert
                });
        });
    }

    // 2. Listener para el botón de Procesar Cierre
    const botonProcesar = document.querySelector('.action-save');
    if (botonProcesar) {
        const newBotonProcesar = botonProcesar.cloneNode(true);
        botonProcesar.parentNode.replaceChild(newBotonProcesar, botonProcesar);

        newBotonProcesar.addEventListener('click', (e) => {
            e.preventDefault();
            
            const checkboxes = document.querySelectorAll('.facturar-poliza-check:checked');
            if (checkboxes.length === 0) {
                showToast('Debe seleccionar al menos una póliza para procesar.', 'warning'); // REEMPLAZO de alert
                return;
            }

            const procesarCierre =  async () => {
                const form = document.getElementById(formId);
                
                // Create a container for our temporary inputs to easily manage them
                const tempInputsContainer = document.createElement('div');
                tempInputsContainer.id = 'temp-cierre-inputs';

                // Add the poliza IDs as hidden inputs to the container
                Array.from(checkboxes).forEach(chk => {
                    const input = document.createElement('input');
                    input.type = 'hidden';
                    input.name = 'polizasIds[]'; // Use array notation for the backend
                    input.value = chk.value;
                    tempInputsContainer.appendChild(input);
                });
                
                // Append the container to the form
                form.appendChild(tempInputsContainer);

                console.log('Procesando cierre via callFormDbAPI...');

                // Use callFormDbAPI, which serializes and sends the form data
                await callFormDbAPI('ProcesarCierre', form, true, gridContainerId);
                await callFormDbAPI('ListarCierre', form, false, gridContainerId);
                showToast('Cierre realizado con éxito.', 'success'); // REEMPLAZO de alert

            };

            procesarCierre();
        });
    }

    // 3. Listener para el checkbox de "Seleccionar Todos"
    const checkAll = document.getElementById('check-all-polizas');
    if (checkAll) {
        checkAll.addEventListener('change', () => {
            const isChecked = checkAll.checked;
            document.querySelectorAll('.facturar-poliza-check').forEach(chk => {
                chk.checked = isChecked;
            });
        });
    }
    
    console.log("Listeners de Cierre adjuntados.");
}

/**
 * Función de entrada que el framework buscará y ejecutará (`cierre_index`).
 * Carga la vista inicial y luego adjunta los listeners por primera vez.
 */
function cierre_index() {
    console.log("Cargando vista de cierre...");
    
    attachCierreListeners();
}
