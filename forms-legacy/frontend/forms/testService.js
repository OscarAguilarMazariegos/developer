console.log('testService.js: Script cargado (v12 - Soporte para CardExpiry y fecha para PayDete).');

// Usamos una bandera global para asegurarnos de que el listener se añada una sola vez.
if (!window.testServiceListenerAttached) {
    console.log('testService.js: Añadiendo listener delegado a document.body.');

    document.body.addEventListener('click', async (event) => {
        // Solo reaccionamos si el clic es en nuestro botón.
        if (event.target.id === 'run-tests-btn') {
            console.log('testService.js: Clic delegado capturado para #run-tests-btn.');

            const runTestsBtn = event.target;
            // --- INICIO DE MODIFICACIÓN: Obtenemos todos los checkboxes ---
            const payDeteCheckbox = document.getElementById('test-payDeteService');
            const cardExpiryCheckbox = document.getElementById('test-cardExpiryService'); // <-- NUEVO
            const mailCheckbox = document.getElementById('test-mailService');
            const callService = document.getElementById('test-callService');            
            const logsOutput = document.getElementById('logs-output');
            // --- FIN DE MODIFICACIÓN ---

            if (runTestsBtn.disabled) {
                console.log('testService.js: El botón está desactivado. Se ignora el clic.');
                return;
            }

            runTestsBtn.disabled = true;
            runTestsBtn.textContent = 'Ejecutando...';
            logsOutput.textContent = 'Iniciando pruebas...\n';

            try {
                let testExecuted = false;

                // --- INICIO DE MODIFICACIÓN: Helper mejorado que acepta parámetros ---
                const executeTest = async (serviceName, params = {}) => {
                    let logMessage = `\n---\nEjecutando prueba para ${serviceName}`;
                    if (params.date) {
                        logMessage += ` con fecha ${params.date}`;
                    }
                    logMessage += `...\n`;
                    logsOutput.textContent += logMessage;
                    
                    const dummyForm = document.createElement('form');
                    
                    const serviceInput = document.createElement('input');
                    serviceInput.type = 'hidden';
                    serviceInput.name = 'service';
                    serviceInput.value = serviceName;
                    dummyForm.appendChild(serviceInput);

                    // Añadir parámetros extra (como la fecha)
                    for (const key in params) {
                        const value = params[key];
                        if (value) { // Solo añadir si hay un valor
                            const paramInput = document.createElement('input');
                            paramInput.type = 'hidden';
                            paramInput.name = key;
                            paramInput.value = value;
                            dummyForm.appendChild(paramInput);
                        }
                    }

                    // Usamos callFormDbAPI para comunicarnos con el backend de forma segura
                    const apiResponse = await callFormDbAPI('testService', dummyForm, false, '');

                    if (apiResponse && apiResponse.data && apiResponse.data.respuesta) {
                        logsOutput.textContent += `Respuesta del servidor: ${apiResponse.data.respuesta}\n`;
                    } else {
                        const responseStr = JSON.stringify(apiResponse);
                        logsOutput.textContent += `Respuesta inesperada del servidor: ${responseStr}\n`;
                        console.warn('Respuesta inesperada de callFormDbAPI:', apiResponse);
                    }
                    logsOutput.textContent += `Prueba para ${serviceName} finalizada.\n---\n`;
                };
                // --- FIN DE MODIFICACIÓN ---

                if (payDeteCheckbox.checked) {
                    testExecuted = true;
                    // Obtenemos la fecha del input y la pasamos a la función de prueba
                    const dateValue = document.getElementById('payDeteService-date').value;
                    await executeTest('payDeteService', { date: dateValue });
                }
                
                // --- INICIO DE NUEVO BLOQUE: Ejecutar prueba para cardExpiryService ---
                if (cardExpiryCheckbox && cardExpiryCheckbox.checked) { // Verificamos que exista
                    testExecuted = true;
                    const dateValue = document.getElementById('payDeteService-date').value;
                    await executeTest('cardExpiryService', { date: dateValue });
                }
                // --- FIN DE NUEVO BLOQUE ---

                if (mailCheckbox.checked) {
                    testExecuted = true;
                    const dateValue = document.getElementById('payDeteService-date').value;
                    await executeTest('mailService', { date: dateValue });
                }

                if (callService.checked) {
                    testExecuted = true;
                    const dateValue = document.getElementById('payDeteService-date').value;
                    await executeTest('callService', { date: dateValue });
                }                

                if (!testExecuted) {
                    logsOutput.textContent += 'Por favor, seleccione al menos un servicio para probar.\n';
                }
 
            } catch (error) {
                logsOutput.textContent += `\nERROR INESPERADO: ${error.toString()}\n`;
                console.error("Error durante la ejecución de la API:", error);
            } finally {
                runTestsBtn.disabled = false;
                runTestsBtn.textContent = 'Ejecutar Pruebas';
                console.log('testService.js: Pruebas finalizadas. Botón reactivado.');
            }
        }
    });

    window.testServiceListenerAttached = true;
    console.log('testService.js: Listener delegado añadido y bandera global establecida.');

} else {
    console.log('testService.js: El listener delegado ya existe. Saltando la configuración.');
}
