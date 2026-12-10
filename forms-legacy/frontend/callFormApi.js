/**
 * Realiza la llamada a la API única (POST /api)
 * Retorna el objeto 'data' del JSON de respuesta en caso de éxito.
 */
async function callFormGenAPI(metodo,notificar=false, datos = {}, confirmar = false, mensajeConfirmacion = '¿Está seguro de proceder con esta acción?',mensaje= 'Operación realizada con éxito!') {

    if (confirmar) {
        if (!window.confirm(mensajeConfirmacion)) {
            console.log('Acción cancelada por el usuario.');
            return; 
        }
    }

    const API_URL = '/api';
    const TOKEN_STORAGE_KEY = 'consultores_token';
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);    
    const mainContentEl = document.getElementById('main-content');

    // Mostrar un spinner global si se va a reemplazar el contenido principal
    if (mainContentEl && (!datos || !datos.noSpinner)) {
        mainContentEl.innerHTML = `
            <div class="d-flex justify-content-center align-items-center flex-column" style="min-height: 50vh;">
                <div class="spinner-border text-primary" style="width: 4rem; height: 4rem;" role="status"></div>
                <div class="text-muted mt-3 fs-3">Procesando petición, por favor espere...</div>
            </div>
        `;
    }

    try {
        const payload = {
            token: token,
            metodo: metodo,
            datos: datos,
        };
        
        const response = await fetch(API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        
        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message || `Error HTTP ${response.status}`);
        }        
        
        if(mainContentEl) {
            if (result.data && result.data.textbody !== undefined) {
                mainContentEl.innerHTML = result.data.textbody;
            } else if (typeof result.data === 'string') {
                mainContentEl.innerHTML = result.data;
            }
        }

        if (result.data && result.data.logicFile) {
            incluirLogica(result.data.logicFile);
        }

        if (notificar && mensaje) {
            showToast(mensaje, 'success');  
        }
        return result.data.respuesta
    } catch (error) {
        console.error(`Error en callFormGenAPI (${metodo}):`, error.message);
        showToast(error.message, 'error');
        // NO se modifica el mainContentEl para preservar el formulario.
    }            
}

/**
 * Realiza llamadas a la API retornando la data cruda o actualizando contenedores.
 * Compatible con herramientas de SAC, Proveedores, Cobranza y Procesos.
 */
async function callSecureAPI(metodo, datos = {}, options = {}) {
    const API_URL = '/api';
    const TOKEN_STORAGE_KEY = 'consultores_token';
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);

    const payload = {
        token: token,
        metodo: metodo,
        datos: datos
    };

    const response = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    });

    const result = await response.json();
    if (!response.ok) {
        throw new Error(result.message || `Error HTTP ${response.status}`);
    }

    if (options.target) {
        const targetEl = document.getElementById(options.target);
        if (targetEl) {
            if (result.data && result.data.textbody !== undefined) {
                targetEl.innerHTML = result.data.textbody;
            } else if (typeof result.data === 'string') {
                targetEl.innerHTML = result.data;
            }
            if (result.data && result.data.logicFile) {
                incluirLogica(result.data.logicFile);
            }
        }
    }

    if (options.notify && options.message) {
        showToast(options.message, 'success');
    }

    return result.data !== undefined ? result.data : result;
}

window.callSecureAPI = callSecureAPI;

async function incluirLogica(logicFile) {
        const logicFileName = logicFile;
        const LOGIC_SCRIPT_ID = 'LOGICA-JS';
        console.log(`Inyectando archivo de lógica: ${logicFileName}`);

        // LIMPIEZA DE EVENTOS GLOBALES DE MÓDULOS ANTERIORES
        if (typeof window.limpiarListenersOmnia === 'function') {
            try { window.limpiarListenersOmnia(); } catch(e) { console.error("Error limpiando listeners globales:", e); }
        }
        window.attachOmniaListeners = undefined;
        window.limpiarListenersOmnia = undefined;

        // A. Limpiar el script anterior si existe
        const oldScript = document.getElementById(LOGIC_SCRIPT_ID);
        if (oldScript) {
            oldScript.remove();
            // currentLogicScript = null; // Reiniciar referencia
            console.log('Script de lógica anterior limpiado.');
        }

        // B. Crear el nuevo elemento script
        const script = document.createElement('script');
        script.src = `../src/js/forms/${logicFileName}?v=${new Date().getTime()}`; // 🚨 Asume que tus scripts están en una carpeta 'js/'
        script.type = 'text/javascript';
        script.id = LOGIC_SCRIPT_ID;
        
        // C. Adjuntar el nuevo script al cuerpo del documento (o al head)
        document.body.appendChild(script);
        // currentLogicScript = script; // Guardar referencia
        
        
        const moduleName = logicFileName.split('.')[0] ;
        const functionName = moduleName + '_index';        
        // D. Opcional: Ejecutar lógica una vez que el script se cargue (útil para funciones asíncronas)
        script.onload = () => {
            console.log(`Archivo ${logicFileName} cargado y ejecutado.`);
            if (typeof attachOmniaListeners === 'function') {
                attachOmniaListeners()
            }
            if (typeof window[functionName] === 'function') {
                
                // 4. Llamar a la función dinámicamente
                console.log(`[Omnia Loader] Función detectada: ${functionName}. Llamando...`);
                window[functionName](); // Esto llama a clientes_index()
                
            } else {
                // Manejo de error si la función no se encuentra
                console.warn(`[Omnia Loader] ADVERTENCIA: La función ${functionName} no se encontró en el scope global (window).`);
            }
        };

        script.onerror = (e) => {
            console.error(`❌ Error al cargar el archivo de lógica: ${logicFileName}`, e);
        };
}


async function getNowFromDate(){
    const now = new Date(); // Obtiene la fecha y hora actual

    // Opciones para la hora (formato 12 horas con AM/PM)
    const timeOptions = { hour: '2-digit', minute: '2-digit', hour12: true }; 
    // Opciones para la fecha (día y mes abreviado)
    const dateOptions = { day: '2-digit', month: 'short' }; 

    const timestamp = 
        now.toLocaleDateString('es-ES', dateOptions) + ' ' + 
        now.toLocaleTimeString('es-ES', timeOptions);    
    return timestamp;
}

async function stripHtmlRobust(htmlString) {
    if (typeof htmlString !== 'string') return '';
    
    // 1. Crea un div temporal fuera del DOM visible
    const div = document.createElement('div');
    
    // 2. Le inyecta la cadena HTML. El navegador la interpreta.
    div.innerHTML = htmlString;
    
    // 3. Extrae solo el contenido de texto (el método seguro)
    return div.textContent || div.innerText || '';
}

/**
 * Convierte un objeto File a Base64 de forma asíncrona.
 * (Función no usada en el flujo principal, pero se mantiene como utilidad)
 * @param {File} file El objeto File a convertir.
 * @returns {Promise<object>} Objeto con mimeType y base64Data.
 */
function fileToBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        
        reader.onload = (event) => {
            // Estructura de Base64 que espera la API de Gemini:
            resolve({
                mimeType: file.type || 'application/octet-stream',
                base64Data: event.target.result.split(',')[1] // Elimina el prefijo 'data:...'
            });
        };
        
        reader.onerror = (error) => {
            reject(error);
        };

        reader.readAsDataURL(file); // Inicia la conversión
    });
}

/**
 * Función Asíncrona para procesar datos de un payload.
 * Convierte cualquier objeto File no nulo a Base64 y lo incluye en el objeto de datos.
 * @param {object} payload - El objeto con 'query' y 'media_file' (el objeto File).
 * @returns {Promise<object>} - Un objeto con los datos listos (texto y Base64).
 */
async function processFormDataAsync(payload) {
    
    // Inicia el objeto solo con la propiedad 'query' y 'conversacion'
    const processed = { 
        query: payload.query,
        conversacion: payload.conversacion || ''
    }; 
    // Extrae la referencia al objeto File
    const file = payload.media_file;

    // --- DEBUG 1 (processFormDataAsync): Verifica la llegada del archivo antes de la validación
    console.log(`[processFormDataAsync DEBUG 1] Archivo recibido: ${!!file}. Nombre: ${file?.name}. Tipo de constructor: ${file ? file.constructor.name : 'N/A'}`);


    // Si el archivo existe Y es una instancia de File (lo que debe pasar)
    if (file && file instanceof File) {
        // --- DEBUG 2 (processFormDataAsync): Entrando a la ruta de conversión
        console.log(`[processFormDataAsync DEBUG 2] Archivo pasa la validación 'instanceof File'. Iniciando Promesa (Base64).`);
        
        // --- RUTA ASÍNCRONA: Conversión de archivo a Base64 ---
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            
            reader.onload = () => {
                try {
                    // Separar Base64 del Data URL 
                    const base64Data = reader.result.split(',')[1]; 
                    
                    // Al cargar, añade la propiedad 'media_file' con solo la data Base64
                    processed.media_file = base64Data; 
                    processed.mimeType = file.type || 'application/octet-stream';
                    processed.fileName = file.name || 'documento_adjunto.pdf';

                    // --- DEBUG 3 (processFormDataAsync): Conversión exitosa
                    console.log('[processFormDataAsync DEBUG 3] Conversión a Base64 exitosa. Resolviendo payload con media_file, mimeType y fileName.');
                    resolve(processed);
                } catch (e) {
                    console.error('[processFormDataAsync ERROR] Error al procesar Base64:', e);
                    reject(new Error("Error al procesar la cadena Base64 del archivo."));
                }
            };
            
            reader.onerror = error => {
                console.error('[processFormDataAsync ERROR] Fallo durante la lectura del archivo:', error);
                reject(new Error("Fallo en la lectura del archivo para Base64."));
            };
            
            reader.readAsDataURL(file); // Inicia la conversión
        });
    }

    // --- RUTA SÍNCRONA: No hay archivo o la validación falló ---
    if (file) {
        // --- DEBUG 4 (processFormDataAsync): Archivo existe, pero NO es un File (Fallo en la validación)
        console.error(`[processFormDataAsync DEBUG 4] ALERTA: media_file fue recibido (${file.constructor.name}), pero NO es un objeto File. Archivo ignorado.`);
    }

    // --- DEBUG 5 (processFormDataAsync): Retornando sin conversión
    console.log('[processFormDataAsync DEBUG 5] No se detectó un archivo File o la validación falló. Retornando solo texto.');
    // Retorna el objeto que solo contiene las propiedades de texto
    return processed;
}



/**
 * omnia_file_handler.js
 * * Contiene la lógica para gestionar el estado de los archivos adjuntos
 * y la función de envío principal del formulario de chat de Omnia.
 */

// 1. Objeto Global para mantener el estado del archivo
const OmniaState = {
    attachedFile: null 
};

/**
 * Función para capturar el archivo adjunto cuando el usuario lo selecciona.
 */
function handleFileUpload(event) {
    const fileInput = event.target;
    const displayElement = document.getElementById('file-name-display');

    // --- DEBUG AÑADIDO: Confirmar que la función se ejecuta ---
    console.log("[handleFileUpload DEBUG A] Función iniciada al cambiar el input.");

    if (fileInput.files && fileInput.files[0]) {
        OmniaState.attachedFile = fileInput.files[0];
        const sizeMB = (OmniaState.attachedFile.size / 1024 / 1024).toFixed(2);
        displayElement.textContent = `Adjunto: ${OmniaState.attachedFile.name} (${sizeMB} MB)`;
        
        // --- DEBUG B: Confirmar que se capturó y se almacenó en el estado ---
        console.log(`[handleFileUpload DEBUG B] Archivo CAPTURADO. Nombre: ${OmniaState.attachedFile.name}. Estado Global: ${!!OmniaState.attachedFile}`);
    
    } else {
        OmniaState.attachedFile = null;
        displayElement.textContent = "";
        console.log("[handleFileUpload DEBUG C] Archivo adjunto eliminado (Input vacío).");
    }
}
    /**
     * Simula el inicio del procesamiento de la IA.
     * En tu aplicación real, llamarías a esta función justo antes de la llamada a la API de la IA.
     */
    function startProcessing() {
        const statusDiv = document.getElementById('ia-status');        
        console.log("Iniciando procesamiento de Omnia...");
        // Muestra el indicador de carga
        statusDiv.style.display = 'flex'; 
    }

    /**
     * Simula la finalización del procesamiento de la IA.
     * En tu aplicación real, llamarías a esta función después de recibir la respuesta de la API.
     */
    function stopProcessing() {
        const statusDiv = document.getElementById('ia-status');
        console.log("Procesamiento de Omnia finalizado.");
        // Oculta el indicador de carga
        statusDiv.style.display = 'none';
    }

/**
 * Recoge la consulta y el archivo adjunto, convierte el archivo a Base64
 * y realiza la llamada a la API de Omnia con la lógica de manejo de respuesta.
 */
async function sendOmniaMessage() {
    // 🟢 CONFIGURACIÓN DINÁMICA (Ruta Relativa)
    // Funciona en Windows (localhost:4000/api) y Ubuntu (192.168.X.X:4000/api)
    const API_URL = '/api';
	
    const TOKEN_STORAGE_KEY = 'consultores_token'; 
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);    
    
    // Parámetros de la llamada:
    const metodo = 'ia';
    const divDestino = 'ia-conversacion';
    const notificar = true;
    const contendorDestino = document.getElementById(divDestino);
    const queryInput = document.getElementById('chat-input');
    
    // 1. Capturar la referencia del archivo y la consulta de texto
    const userQuery = queryInput.value.trim();
    const file = OmniaState.attachedFile; 
    
    // --- DEBUG 1 (sendOmniaMessage): Confirmación del estado de 'file' al inicio
    console.log(`[sendOmniaMessage DEBUG 1] Estado inicial de 'file': ${!!file}. Tipo: ${file ? file.constructor.name : 'N/A'}. Nombre: ${file?.name}`);


    // Estilos para el mensaje del usuario (derecha)    
    const userClasses = 'self-end bg-indigo-600 text-red rounded-t-xl rounded-bl-xl p-3 max-w-[60%] shadow-lg';
    // Estilos para el mensaje de la IA/Error (izquierda)
    const aiClasses = 'self-start bg-gray-200 text-gray-800 rounded-t-xl rounded-br-xl p-3 max-w-[60%] shadow-md';

    // 2. VALIDACIÓN (Usando la variable local 'file')
    if (!userQuery && !file) {
        // Asumiendo que existe una función showToast() que muestra notificaciones
        showToast("Debe ingresar un mensaje o adjuntar un archivo para enviar.", 'error');
        return; 
    }

    // 3. Agregar mensaje del usuario al chat ANTES de la llamada asíncrona
    if(contendorDestino) {
        startProcessing();
        const hoy = await getNowFromDate(); 
        const queryDisplay = userQuery || (file ? `[Archivo adjunto: ${file.name}]` : '...');
        contendorDestino.innerHTML += `<div class="${userClasses}"><b>Usuario:</b> <i>${hoy}</i> <br>${userQuery}</div>`;
        contendorDestino.scrollTop = contendorDestino.scrollHeight;
    }


    // 4. Construir el payload de transición (con el objeto File en 'file')
    const combinedPayload = {
        'query': userQuery,
        'media_file': file, // <-- Objeto File local.
        'conversacion': await stripHtmlRobust(contendorDestino.innerHTML)
    };
    
    // --- DEBUG 2 (sendOmniaMessage): Confirmación del estado de 'file' en combinedPayload
    console.log(`[sendOmniaMessage DEBUG 2] 'file' en combinedPayload antes de la limpieza: ${!!combinedPayload.media_file}. Nombre: ${combinedPayload.media_file?.name}`);


    // 5. Limpieza de UI y estado ( feedback inmediato y **reset del estado global**)
    queryInput.value = '';
    const fileInput = document.getElementById('file-upload');
    const displayElement = document.getElementById('file-name-display');

    if (fileInput) fileInput.value = ''; 
    if (displayElement) displayElement.textContent = ""; 
    // Limpiar el estado global *después* de que la variable local 'file' fue usada en combinedPayload.
    OmniaState.attachedFile = null; 
    console.log("[sendOmniaMessage DEBUG 3] OmniaState.attachedFile reseteado a null.");


    // 6. Procesar y convertir el archivo a Base64
    let dataObject;
    try {
        // dataObject = { query: "...", media_file: "..." (Base64), mimeType: "..." }
        dataObject = await processFormDataAsync(combinedPayload);
        
        const debugData = { ...dataObject };
        if (debugData.media_file) debugData.media_file = `[Base64] ${debugData.media_file.substring(0, 50)}... (Longitud: ${debugData.media_file.length})`;
        
        // --- DEBUG 4 (sendOmniaMessage): Verificación del objeto final antes de enviar al backend
        console.log("[Omnia.Send DEBUG 4] PAYLOAD FINAL (datos) a enviar:", debugData);

    } catch (error) {
        showToast(`Error al leer el archivo: ${error.message}`, 'error');
        // Eliminar el último mensaje de usuario si la conversión falla
        if (contendorDestino && contendorDestino.lastElementChild) {
            contendorDestino.lastElementChild.remove();
        }
        return;
    }

    // 7. Construir el payload FINAL para la API
    const payload = {
        token: token,
        metodo: metodo,
        datos: dataObject, // Este objeto ya tiene el archivo en Base64 O NO
    };
    
    // 8. Ejecutar la llamada FETCH a la API
    let apiResponse;
    try {
        const response = await fetch(API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });     

        apiResponse = await response.json(); 

        if (notificar) {
             if (!response.ok || (apiResponse && apiResponse.status === 'error')) {
                const errorMessage = apiResponse?.message || apiResponse?.mensaje || `Error HTTP ${response.status}: ${response.statusText}`;
                showToast(errorMessage, 'error');
            }
        }
        
        // 9. Actualización del DOM (Conversación de la IA)
        if (contendorDestino && apiResponse.data && apiResponse.data.textbody) {
                const hoy = await getNowFromDate(); 
                contendorDestino.innerHTML += `<div class="${aiClasses}"><b>OmnIA:</b> <i>(${hoy})</i><br> ` + apiResponse.data.textbody + `</div>`;
                contendorDestino.scrollTop = contendorDestino.scrollHeight;
                stopProcessing();
        }
            
        return apiResponse;

    } catch (error) {
        console.error('Error en la conexión o proceso de fetch:', error);
        
        if (notificar) {
            showToast(`Error de red o conexión al llamar a ${metodo}.`, 'error');
        }

        const mainContentEl = document.getElementById('main-content'); 
        if (mainContentEl) {
             mainContentEl.innerHTML = `Hubo un error llamando a la forma. ${metodo}, DETALLE: ${error.message}`;
        }
        
        return { status: 'error', message: `Error de conexión: ${error.message}` };
    }    
}





/**
 * @param {string} metodo Nombre del método de la API a ejecutar (ej: 'InsertClient').
 * @param {HTMLFormElement} formObject El objeto del formulario.
 * @param {boolean} notificar Si es true, muestra un Toast en caso de éxito o error.
 */
async function callFormDbAPI(metodo, formObject, notificar = false, divDestino ='') {
    // 🟢 CONFIGURACIÓN DINÁMICA (Ruta Relativa)
    // Funciona en Windows (localhost:4000/api) y Ubuntu (192.168.X.X:4000/api)
    const API_URL = '/api';
	
    const TOKEN_STORAGE_KEY = 'consultores_token'; 
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);    
    const contendorDestino = document.getElementById(divDestino);                
    let apiResponse = null;
    

    // Estilos para el mensaje del usuario (derecha)    
    const userClasses = 'chat-msg user d-flex flex-column';
    const aiClasses = 'chat-msg ia d-flex flex-column';




    // [CÓDIGO DE PARSEO DE FORMULARIO - NO MODIFICADO]
    let dataObject = {};    
    if (formObject) {
            const formData = new FormData(formObject);        
            // Captura el estado de la conversación (si existe)
            if(contendorDestino) {
                if(divDestino==='ia-conversacion'){
                    startProcessing();
                const hoy = await getNowFromDate(); 
                // Asumiendo que el formulario tiene un campo 'query'
                contendorDestino.innerHTML += `<div class="${userClasses}"><b>Usuario:</b> <i>${hoy}</i> <br>`+formObject.query.value+`</div>`;
                dataObject['conversacion'] = await stripHtmlRobust(contendorDestino.innerHTML);                            
                }
            }

            // Recolectar datos del formulario
            formData.forEach((value, key) => {
                // Ignorar objetos File si no se están procesando (ya que este método no maneja la subida Base64)
                if (value instanceof File) return; 
                
                if (dataObject.hasOwnProperty(key)) {
                    let current = dataObject[key];
                    if (!Array.isArray(current)) {
                        current = [current];
                    }
                    current.push(value);
                    dataObject[key] = current;
                } else {
                    dataObject[key] = value;
                }
            });
    }

    try {

        let response;
        if (formObject) {
             const payload = { token: token, metodo: metodo, datos: dataObject, };            
             response = await fetch(API_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });     
        } else {
             const payload = { token: token, metodo: metodo, datos: {} };                  
             response = await fetch(API_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });     

        }

        // 🛑 PASO CLAVE 1: Leer y parsear la respuesta JSON
        apiResponse = await response.json(); 
        // 🛑 PASO CLAVE 2: Implementación de la Notificación (Toast)
        if (notificar) {
            if (!response.ok || apiResponse) {
                let toastMessage = apiResponse.message || apiResponse.data;
                
                // Si el mensaje es un objeto (como el nuevo retorno de InsertPlanes), extraemos el campo 'message'
                if (typeof toastMessage === 'object' && toastMessage !== null) {
                    toastMessage = toastMessage.message || 'Operación completada';
                }

                if (apiResponse.status === "success") {
                    showToast(toastMessage, 'success');  
                } else {
                    if (window.showConfirmDialog) {
                        window.showConfirmDialog('<i class="ti ti-alert-circle text-danger me-2"></i> Alerta de Operación', toastMessage, null, 'md', 'Entendido', true);
                    } else {
                        showToast(toastMessage, 'error');                      
                    }
                }
            }
        }
        
        // Retornamos la respuesta completa de la API
        if (contendorDestino) {
            if (divDestino === 'ia-conversacion' && apiResponse.data && apiResponse.data.textbody) {
                const hoy = await getNowFromDate(); 
                
                // Burbuja con botón de audio
                const messageHtml = `
                    <div class="${aiClasses}">
                        <div class="d-flex justify-content-between align-items-center mb-1">
                            <b>Oráculo:</b> 
                            <button class="btn btn-ghost-light btn-sm border-0 p-0 text-white chat-btn-speak" style="opacity: 0.7;" title="Escuchar respuesta">
                                <i class="ti ti-volume fs-2"></i>
                            </button>
                        </div>
                        <small class="text-white-50">(${hoy})</small><br> 
                        <div class="msg-content mt-1">${apiResponse.data.textbody}</div>
                    </div>`;
                
                contendorDestino.innerHTML += messageHtml;
                contendorDestino.scrollTop = contendorDestino.scrollHeight;
                stopProcessing();

                // Lógica de Auto-Lectura
                const autoRead = document.getElementById('chat-auto-read')?.checked;
                if (autoRead) {
                    window.speakText(apiResponse.data.textbody);
                }

                // Asignar listener al botón de speak recién creado
                const lastBubble = contendorDestino.lastElementChild;
                const speakBtn = lastBubble.querySelector('.chat-btn-speak');
                speakBtn.addEventListener('click', () => {
                    const text = lastBubble.querySelector('.msg-content').innerText;
                    window.speakText(text);
                });

            } else if (apiResponse) {    
                if (apiResponse.data && apiResponse.data.textbody) {        
                    contendorDestino.innerHTML = apiResponse.data.textbody;
                } else if (apiResponse.data) {
                    contendorDestino.innerHTML = apiResponse.data;
                } else if (apiResponse.message) {
                    contendorDestino.innerHTML = `<div class="alert alert-danger">${apiResponse.message}</div>`;
                }
            }
        }

        if (contendorDestino && apiResponse && apiResponse.data && apiResponse.data.logicFile) {
            incluirLogica(apiResponse.data.logicFile);
        }        
            
        return apiResponse;

    } catch (error) {
        console.error('Error en la conexión o proceso de fetch:', error);
        
        if (notificar) {
            showToast(`Error de red o conexión al llamar a ${metodo}.`, 'error');
        }

        const mainContentEl = document.getElementById('main-content'); 
        if(mainContentEl) mainContentEl.innerHTML =`Hubo un error llamando a la forma. ${metodo}, DETALLE: ${error.message}`;
        
        return { status: 'error', message: `Error de conexión: ${error.message}` };
    }    
}
/**
 * Crea y muestra un diálogo modal con el contenido proporcionado.
 * @param {string} content - El contenido HTML a mostrar en el diálogo.
 */
function createAndShowDialog(content) {
    // Check if an old dialog exists and remove it to prevent duplicates
    const oldDialog = document.getElementById('omnia-dynamic-dialog');
    if (oldDialog) {
        oldDialog.remove();
    }

    const dialog = document.createElement('div');
    dialog.id = 'omnia-dynamic-dialog'; // Give it an ID for easy removal
    dialog.className = 'modal fade'; // Use 'fade' for animation
    dialog.tabIndex = -1;
    dialog.setAttribute('aria-labelledby', 'omnia-dialog-title');
    dialog.setAttribute('aria-hidden', 'true');

    dialog.innerHTML = `
        <div class="modal-dialog modal-xl modal-dialog-scrollable">
            <div class="modal-content">
                <div class="modal-header">
                    <h5 class="modal-title" id="omnia-dialog-title">Resultado</h5>
                    <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
                </div>
                <div class="modal-body">
                    ${content}
                </div>
            </div>
        </div>
    `;

    document.body.appendChild(dialog);

    const modal = new bootstrap.Modal(dialog);
    modal.show();

    // Clean up the DOM after the modal is hidden
    dialog.addEventListener('hidden.bs.modal', () => {
        document.body.removeChild(dialog);
    });
}


/**
 * Llama a un método de la API con datos proporcionados y muestra el resultado en un diálogo.
 * @param {string} method - El método del backend a ejecutar.
 * @param {object} datos - Un objeto JSON con los datos de entrada para el método.
 */
async function callForm(method, datos = {}) {
    const API_URL = '/api';
    const TOKEN_STORAGE_KEY = 'consultores_token';
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);

    try {
        const payload = {
            token: token,
            metodo: method,
            datos: datos,
        };

        const response = await fetch(API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message || `Error HTTP ${response.status}`);
        }

        // Mostrar el resultado en un diálogo modal
        if (result.data && result.data.textbody) {
            createAndShowDialog(result.data.textbody);
        } else {
            const fallbackContent = `<p>Operación completada, pero no se recibió contenido visual.</p><pre>${JSON.stringify(result, null, 2)}</pre>`;
            createAndShowDialog(fallbackContent);
        }

        // Inyectar lógica si se especifica
        if (result.data && result.data.logicFile) {
            incluirLogica(result.data.logicFile);
        }

        return result.data; // Devolver los datos para posible encadenamiento

    } catch (error) {
        console.error(`Error en callForm (${method}):`, error.message);
        createAndShowDialog(`<div class="alert alert-danger">${error.message}</div>`);
    }
}

/**
 * Función global para leer texto usando SpeechSynthesis (Voz del Oráculo)
 * @param {string} text El texto a leer.
 */
window.speakText = function(text) {
    if (!('speechSynthesis' in window)) {
        console.warn("Tu navegador no soporta síntesis de voz.");
        return;
    }

    // Si ya está hablando, la función actúa como STOP
    if (window.speechSynthesis.speaking) {
        window.speechSynthesis.cancel();
        return;
    }

    // Limpiar HTML antes de leer
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = text;
    const cleanText = tempDiv.innerText || tempDiv.textContent;

    const utterance = new SpeechSynthesisUtterance(cleanText);
    
    // Intentar encontrar una voz en español
    const voices = window.speechSynthesis.getVoices();
    const spanishVoice = voices.find(v => v.lang.startsWith('es')) || voices[0];
    
    if (spanishVoice) {
        utterance.voice = spanishVoice;
    }
    
    utterance.pitch = 1.0;
    utterance.rate = 1.0; // Velocidad normal
    utterance.volume = 1.0;

    window.speechSynthesis.speak(utterance);
};

// Asegurar que las voces carguen (algunos navegadores las cargan asíncronamente)
window.speechSynthesis.getVoices();
if (window.speechSynthesis.onvoiceschanged !== undefined) {
    window.speechSynthesis.onvoiceschanged = () => window.speechSynthesis.getVoices();
}

/**
 * Lanzador Universal de Documentos y Papelería (Omnia Reports)
 * Permite emitir cualquier plantilla desde cualquier pantalla/módulo
 * 
 * @param {string} codigoPlantilla - Código de la plantilla (ej: 'CARTA_BIENVENIDA_CLIENTE')
 * @param {string} registroId - ID del registro activo (ej: clienteId, facturaId)
 * @param {string} [coleccion] - Nombre de la colección (ej: 'clientes', 'facturas')
 */
window.emitirDocumentoModal = async function (codigoPlantilla, registroId, coleccion = '') {
    const MODAL_ID = 'modal-emision-documento-omnia';
    let modalEl = document.getElementById(MODAL_ID);
    if (modalEl) modalEl.remove();

    modalEl = document.createElement('div');
    modalEl.id = MODAL_ID;
    modalEl.className = 'modal fade';
    modalEl.tabIndex = -1;
    modalEl.innerHTML = `
        <div class="modal-dialog modal-xl modal-dialog-scrollable">
            <div class="modal-content border-0 shadow-lg">
                <div class="modal-header bg-dark text-white d-flex justify-content-between align-items-center">
                    <h5 class="modal-title mb-0"><i class="ti ti-file-text me-2"></i>Documento Oficial Omnia</h5>
                    <div class="d-flex gap-2">
                        <button type="button" class="btn btn-outline-light btn-sm" onclick="window.print()" title="Imprimir o Guardar PDF">
                            <i class="ti ti-printer me-1"></i> Imprimir / PDF
                        </button>
                        <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal" aria-label="Close"></button>
                    </div>
                </div>
                <div class="modal-body p-4 bg-light d-flex justify-content-center" id="doc-modal-render-container">
                    <div class="text-center p-5">
                        <div class="spinner-border text-primary mb-2"></div>
                        <p>Generando documento oficial...</p>
                    </div>
                </div>
                <div class="modal-footer d-flex justify-content-between bg-white border-top">
                    <div class="text-muted small">
                        <i class="ti ti-shield-check text-success me-1"></i> Documento verificado e interpolado con datos del sistema.
                    </div>
                    <button type="button" class="btn btn-secondary btn-sm" data-bs-dismiss="modal">Cerrar</button>
                </div>
            </div>
        </div>
    `;

    document.body.appendChild(modalEl);
    const bsModal = new bootstrap.Modal(modalEl);
    bsModal.show();

    try {
        const res = await window.callSecureAPI('SYS_DOCUMENTOS_RENDERIZAR', {
            codigo: codigoPlantilla,
            registroId: registroId,
            coleccion: coleccion
        });

        const container = document.getElementById('doc-modal-render-container');
        if (container && res && res.html) {
            container.innerHTML = res.html;
        } else if (container) {
            container.innerHTML = '<div class="alert alert-warning">No se pudo renderizar el documento solicitado.</div>';
        }
    } catch (e) {
        console.error('[EmitirDocumento] Error:', e);
        const container = document.getElementById('doc-modal-render-container');
        if (container) {
            container.innerHTML = `<div class="alert alert-danger"><b>Error al emitir documento:</b><br>${e.message}</div>`;
        }
    }
};

/**
 * Centro de Papelería Contextual Global (Alt + P)
 * Detecta automáticamente la pantalla/auditoría activa y muestra las cartas compatibles
 */
window.abrirCentroPapeleriaContextual = async function (forceColeccion = '', forceRegistroId = '') {
    const MODAL_ID = 'modal-centro-papeleria-omnia';
    let modalEl = document.getElementById(MODAL_ID);
    if (modalEl) modalEl.remove();

    // Detección inicial rápida desde el DOM activo
    let domColeccion = forceColeccion;
    let domRegistroId = forceRegistroId;

    if (!domRegistroId) {
        // Buscar inputs hidden o atributos comunes en pantalla
        const userContextEl = document.getElementById('userContextData');
        if (userContextEl && userContextEl.value) {
            try {
                const parsed = JSON.parse(userContextEl.value);
                if (parsed.registroId) domRegistroId = parsed.registroId;
                if (parsed.procesoId === 'wf_cobranza') domColeccion = 'facturas';
            } catch (e) {}
        }
        if (!domRegistroId) {
            const elId = document.querySelector('[name="id"], [name="registroId"], [name="clienteId"], [name="polizaId"]');
            if (elId && elId.value) domRegistroId = elId.value;
        }
    }

    modalEl = document.createElement('div');
    modalEl.id = MODAL_ID;
    modalEl.className = 'modal fade';
    modalEl.tabIndex = -1;
    modalEl.innerHTML = `
        <div class="modal-dialog modal-lg modal-dialog-centered modal-dialog-scrollable">
            <div class="modal-content border-0 shadow-lg">
                <div class="modal-header bg-dark text-white d-flex justify-content-between align-items-center">
                    <div class="d-flex align-items-center gap-2">
                        <span class="badge bg-primary text-white p-2"><i class="ti ti-printer fs-4"></i></span>
                        <div>
                            <h5 class="modal-title mb-0 fw-bold">Centro de Papelería Contextual</h5>
                            <small class="text-white-50">Atajo rápido <kbd class="bg-secondary text-white">Alt + P</kbd></small>
                        </div>
                    </div>
                    <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal" aria-label="Close"></button>
                </div>
                
                <div class="modal-body p-4 bg-light" id="hub-papeleria-body">
                    <div class="text-center p-5">
                        <div class="spinner-border text-primary mb-2"></div>
                        <p class="text-muted">Analizando contexto y auditoría activa...</p>
                    </div>
                </div>

                <div class="modal-footer bg-white border-top d-flex justify-content-between">
                    <button type="button" class="btn btn-outline-secondary btn-sm" onclick="abrirBuscadorOtroRegistro()">
                        <i class="ti ti-search me-1"></i> Cambiar de Registro
                    </button>
                    <button type="button" class="btn btn-secondary btn-sm" data-bs-dismiss="modal">Cerrar</button>
                </div>
            </div>
        </div>
    `;

    document.body.appendChild(modalEl);
    const bsModal = new bootstrap.Modal(modalEl);
    bsModal.show();

    try {
        const res = await window.callSecureAPI('SYS_DOCUMENTOS_CONTEXTO_ACTIVO', {
            coleccion: domColeccion,
            registroId: domRegistroId
        });

        const ctx = res.contexto || {};
        const plantillas = res.plantillas || [];
        const bodyEl = document.getElementById('hub-papeleria-body');
        if (!bodyEl) return;

        const entidadTitulo = ctx.resumen?.titulo || 'Registro General';
        const entidadDetalle = ctx.resumen?.detalle || '';
        const coleccionName = (ctx.coleccion || 'clientes').toUpperCase();
        const activeRegId = ctx.registroId || '';

        let plantillasHtml = '';
        if (plantillas.length === 0) {
            plantillasHtml = `
                <div class="col-12 text-center p-4 bg-white border rounded">
                    <i class="ti ti-file-text text-muted fs-1 mb-2"></i>
                    <h5 class="text-muted mb-1">No hay plantillas específicas para ${coleccionName}</h5>
                    <p class="text-muted small">Puedes diseñar una nueva plantilla oficial con IA para esta fuente de datos.</p>
                </div>
            `;
        } else {
            plantillasHtml = plantillas.map(tpl => `
                <div class="col-md-6">
                    <div class="card h-100 shadow-sm border-0 formato-card p-3 d-flex flex-column justify-content-between" style="border-left: 4px solid #206bc4 !important;">
                        <div>
                            <div class="d-flex justify-content-between align-items-start mb-1">
                                <strong class="text-primary">${tpl.nombre || tpl.codigo}</strong>
                                <span class="badge bg-blue-lt small">${tpl.categoria || 'Oficial'}</span>
                            </div>
                            <p class="text-muted small mb-3">${tpl.descripcion || 'Formato membretado listo para emisión.'}</p>
                        </div>
                        <button type="button" class="btn btn-primary btn-sm w-100 shadow-sm mt-auto" 
                                onclick="bootstrap.Modal.getInstance(document.getElementById('${MODAL_ID}')).hide(); window.emitirDocumentoModal('${tpl.codigo}', '${activeRegId}', '${ctx.coleccion}')">
                            <i class="ti ti-printer me-1"></i> Emitir Documento
                        </button>
                    </div>
                </div>
            `).join('');
        }

        bodyEl.innerHTML = `
            <!-- Banner de Contexto Activo -->
            <div class="card border-0 shadow-sm mb-3" style="background: linear-gradient(135deg, #010E34, #1a365d); color: white;">
                <div class="card-body p-3">
                    <div class="d-flex justify-content-between align-items-center">
                        <div>
                            <span class="badge bg-green text-white mb-1"><i class="ti ti-focus-2 me-1"></i> Contexto Activo Detectado</span>
                            <h4 class="mb-0 text-white fw-bold">${entidadTitulo}</h4>
                            <div class="text-white-50 small mt-1"><i class="ti ti-database me-1"></i> ${coleccionName} &bull; ${entidadDetalle}</div>
                        </div>
                        <span class="avatar avatar-lg bg-white-lt text-white rounded-circle">
                            <i class="ti ti-user-check fs-2"></i>
                        </span>
                    </div>
                </div>
            </div>

            <!-- Panel de Búsqueda Alternativa (Oculto por defecto) -->
            <div id="panel-buscador-contexto" class="card border-0 shadow-sm mb-3 d-none">
                <div class="card-body p-3">
                    <label class="form-label small fw-bold">Buscar otro cliente o registro:</label>
                    <div class="input-group input-group-sm">
                        <input type="text" class="form-control" id="input-buscar-contexto-hub" placeholder="Escribe nombre o NIT..." oninput="buscarRegistrosHubContexto()">
                        <button class="btn btn-outline-secondary" type="button" onclick="buscarRegistrosHubContexto()">Buscar</button>
                    </div>
                    <div id="resultados-busqueda-hub" class="list-group list-group-flush mt-2" style="max-height: 160px; overflow-y: auto;"></div>
                </div>
            </div>

            <!-- Lista de Plantillas Disponibles -->
            <h6 class="text-uppercase text-muted fw-bold small mb-2"><i class="ti ti-files me-1"></i> Papelería Disponible para este Registro:</h6>
            <div class="row g-2">
                ${plantillasHtml}
            </div>
        `;

    } catch (e) {
        console.error('[CentroPapeleria] Error cargando contexto:', e);
        const bodyEl = document.getElementById('hub-papeleria-body');
        if (bodyEl) {
            bodyEl.innerHTML = `<div class="alert alert-danger"><b>Error detectando contexto:</b><br>${e.message}</div>`;
        }
    }
};

window.abrirBuscadorOtroRegistro = function () {
    const panel = document.getElementById('panel-buscador-contexto');
    if (panel) {
        panel.classList.toggle('d-none');
        document.getElementById('input-buscar-contexto-hub')?.focus();
    }
};

window.buscarRegistrosHubContexto = async function () {
    const input = document.getElementById('input-buscar-contexto-hub');
    const container = document.getElementById('resultados-busqueda-hub');
    if (!input || !container) return;

    const termino = input.value.trim();
    if (termino.length < 2) {
        container.innerHTML = '';
        return;
    }

    try {
        const res = await window.callSecureAPI('SYS_DOCUMENTOS_BUSCAR_REGISTROS', {
            coleccion: 'clientes',
            termino: termino
        });

        const items = res.registros || [];
        if (items.length === 0) {
            container.innerHTML = '<div class="text-muted small p-2">No se encontraron registros.</div>';
            return;
        }

        container.innerHTML = items.map(r => `
            <a href="javascript:void(0)" class="list-group-item list-group-item-action p-2 small d-flex justify-content-between align-items-center"
               onclick="window.abrirCentroPapeleriaContextual('clientes', '${r._id}')">
                <div>
                    <strong>${r.nombre || r.cliente_nombre}</strong>
                    <div class="text-muted small">NIT: ${r.nit || 'N/A'}</div>
                </div>
                <span class="badge bg-primary-lt">Seleccionar</span>
            </a>
        `).join('');
    } catch (e) {
        console.error('[BuscarHub] Error:', e);
    }
};

// ── Atajo de Teclado Global (Alt + P / Option + P) ─────────────────────────
document.addEventListener('keydown', function (e) {
    if (e.altKey && (e.key === 'p' || e.key === 'P' || e.code === 'KeyP')) {
        e.preventDefault();
        e.stopPropagation();
        window.abrirCentroPapeleriaContextual();
    }
});

