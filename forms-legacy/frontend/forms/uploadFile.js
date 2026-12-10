// Dependencias: Tabler, Dropzone.js

/**
 * Carga un recurso (JS o CSS) dinámicamente y ejecuta un callback al finalizar.
 * @param {string} url - La URL del recurso.
 * @param {string} type - El tipo de recurso ('js' o 'css').
 * @param {function} callback - La función a ejecutar cuando el recurso se haya cargado.
 */
function loadGenericAsset(url, type, callback) {
    let element;
    if (type === 'js') {
        element = document.createElement('script');
        element.src = url;
    } else if (type === 'css') {
        element = document.createElement('link');
        element.href = url;
        element.rel = 'stylesheet';
    }

    if (element) {
        element.onload = () => {
            console.log(`[AssetLoader] ${url} cargado con éxito.`);
            if (callback) callback();
        };
        element.onerror = (e) => {
            console.error(`[AssetLoader] Error al cargar ${url}`, e);
        };
        document.head.appendChild(element);
    } else if (callback) {
        callback();
    }
}

/**
 * Genera el HTML para el formulario de subida de archivos genérico.
 * @returns {string} El HTML del formulario.
 */
function getGenericUploadForm() {
    return `
        <div class="card">
            <div class="card-header">
                <h3 class="card-title">Herramienta de Subida de Archivos Digitales</h3>
            </div>
            <div class="card-body">
                <div class="mb-3">
                    <label for="upload-collection" class="form-label">Nombre de la Colección</label>
                    <input type="text" id="upload-collection" class="form-control" placeholder="Ej: clientes, polizas, etc.">
                </div>
                <div class="mb-3">
                    <label for="upload-record-id" class="form-label">ID del Registro</label>
                    <input type="text" id="upload-record-id" class="form-control" placeholder="El ObjectId del documento al que se adjuntará el archivo">
                </div>
                
                <form class="dropzone" id="generic-dropzone" action="/api/tools/uploadFile" method="post" enctype="multipart/form-data">
                    <div class="fallback">
                        <input name="file" type="file" />
                    </div>
                    <div class="dz-message">
                        <h3 class="dropzone-msg-title">Arrastra y suelta el archivo o haz clic para seleccionar</h3>
                        <span class="dropzone-msg-desc">Asegúrate de haber completado los campos de colección y ID del registro.</span>
                    </div>
                </form>
                
                <div id="generic-upload-status" class="mt-3"></div>
            </div>
        </div>
    `;
}

/**
 * Inicializa el formulario de subida genérico y la lógica de Dropzone.
 */
function initializeGenericUpload() {
    const mainContainer = document.getElementById('main-content');
    if (!mainContainer) {
        console.error('El contenedor principal #main-content no fue encontrado.');
        return;
    }
    mainContainer.innerHTML = getGenericUploadForm();

    if (typeof Dropzone === 'undefined') {
        console.error('Dropzone.js no está definido. La librería no se ha cargado correctamente.');
        return;
    }

    Dropzone.autoDiscover = false;

    const statusDiv = document.getElementById('generic-upload-status');
    const collectionInput = document.getElementById('upload-collection');
    const recordIdInput = document.getElementById('upload-record-id');

    try {
        const myDropzone = new Dropzone("#generic-dropzone", {
            autoProcessQueue: true, // Se procesará automáticamente al añadir un archivo
            maxFiles: 1,
            addRemoveLinks: true,
            dictDefaultMessage: 'Arrastra un archivo aquí para subirlo',
            dictRemoveFile: 'Quitar archivo',

            init: function() {
                this.on("sending", (file, xhr, formData) => {
                    const collection = collectionInput.value.trim();
                    const recordId = recordIdInput.value.trim();

                    if (!collection || !recordId) {
                        this.cancelUpload(file); // Cancelar la subida
                        const errorMsg = "Por favor, especifica la colección y el ID del registro antes de subir un archivo.";
                        statusDiv.innerHTML = `<div class="alert alert-danger">${errorMsg}</div>`;
                        alert(errorMsg); // Alerta para visibilidad inmediata
                        return;
                    }
                    
                    // Adjuntar los datos del formulario al payload
                    formData.append('collection', collection);
                    formData.append('recordId', recordId);

                    // Si existe contexto de usuario, añadirlo también
                    const token = localStorage.getItem('consultores_token');
                    if(token) {
                      const userContext = JSON.stringify({ userId: token.userId, roles: token.roles }); // Adapta esto a tu estructura de token
                      formData.append('userContext', userContext);
                    }

                    statusDiv.innerHTML = `<div class="spinner-border text-primary" role="status"></div> Subiendo archivo...`;
                });

                this.on("success", (file, response) => {
                    if (response && response.success) {
                        statusDiv.innerHTML = `<div class="alert alert-success">¡Éxito! Archivo subido y asociado correctamente. ID del Archivo: <strong>${response.archivoId}</strong></div>`;
                    } else {
                        const errorMessage = response.message || 'Ocurrió un error desconocido durante la subida.';
                        statusDiv.innerHTML = `<div class="alert alert-danger">Error: ${errorMessage}</div>`;
                    }
                    // Quitar el archivo de la vista después de un tiempo para permitir nueva subida
                    setTimeout(() => this.removeFile(file), 5000);
                });

                this.on("error", (file, errorMessage, xhr) => {
                    let message = (typeof errorMessage === 'string') ? errorMessage : (errorMessage.message || 'Error de subida.');
                    if (xhr && xhr.responseText) {
                        try {
                            const res = JSON.parse(xhr.responseText);
                            message = res.message || message;
                        } catch (e) { /* No hacer nada si no es JSON */ }
                    }
                    statusDiv.innerHTML = `<div class="alert alert-danger">Fallo en la subida: ${message}</div>`;
                });
            }
        });
    } catch (e) {
      console.error('No se pudo inicializar Dropzone:', e.message);
      mainContainer.innerHTML = `<div class="alert alert-danger">Error al cargar la herramienta de subida. Es posible que ya exista una instancia de Dropzone en esta página.</div>`;
    }
}

/**
 * Punto de entrada principal para la funcionalidad de subida genérica.
 * Carga las dependencias (CSS y JS de Dropzone) y luego inicializa el formulario.
 */
function uploadFile_index() {
    // Rutas a los assets de Dropzone (ajusta si es necesario)
    const dropzoneJsPath = './vendor/dropzone/js/dropzone.min.js';
    const dropzoneCssPath = './vendor/dropzone/css/dropzone.min.css';

    // Cargar CSS, luego JS, y finalmente inicializar
    loadGenericAsset(dropzoneCssPath, 'css', () => {
        loadGenericAsset(dropzoneJsPath, 'js', () => {
            initializeGenericUpload();
        });
    });
}
