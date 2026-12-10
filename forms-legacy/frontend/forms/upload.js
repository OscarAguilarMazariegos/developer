
// Función auxiliar para cargar scripts y CSS dinámicamente
function loadAsset(url, type, callback) {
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
      console.log(`${url} cargado con éxito.`);
      if (callback) callback();
    };
    element.onerror = (e) => {
      console.error(`Error al cargar ${url}`, e);
    };
    document.head.appendChild(element);
  } else if (callback) {
    callback(); // Llama al callback si el tipo no es js o css
  }
}

function getUploadForm() {
  return `
    <div class="card">
      <div class="card-body">
        <form class="dropzone" id="dropzone-default" action="./" autocomplete="off" novalidate>
          <div class="fallback">
            <input name="file" type="file" />
          </div>
          <div class="dz-message">
            <h3 class="dropzone-msg-title">Arrastra y suelta el archivo aquí o haz clic para subir.</h3>
            <span class="dropzone-msg-desc">Sube cualquier tipo de archivo que necesites.</span>
          </div>
        </form>
        <div class="mt-3 d-flex justify-content-start">
            <div id="upload-actions"></div>
        </div>
        <div id="uploadStatus" class="mt-3"></div>
      </div>
    </div>
  `;
}

function initializeUpload() {
  const container = document.getElementById('upload-form-container');
  if (!container) {
    console.error('El contenedor para el formulario de subida no fue encontrado.');
    return;
  }

  container.innerHTML = getUploadForm();

  if (typeof Dropzone === 'undefined') {
      console.error('Dropzone no está definido. Asegúrate de que la librería se haya cargado.');
      return;
  }
  
  Dropzone.autoDiscover = false;

  const uploadStatus = document.getElementById('uploadStatus');
  const uploadActionsContainer = document.getElementById('upload-actions');

  const dropzone = new Dropzone("#dropzone-default", {
    url: "/api/cobranza/upload",
    autoProcessQueue: false,
    maxFiles: 1,
    acceptedFiles: ".pdf,.doc,.docx,.xls,.xlsx,.csv,.jpg,.png",
    addRemoveLinks: true,
    dictDefaultMessage: 'Arrastra un archivo aquí para subirlo',
    dictRemoveFile: 'Quitar archivo',
    init: function() {
      const submitButton = document.createElement("button");
      submitButton.className = "btn btn-primary";
      submitButton.textContent = "Subir y Procesar Archivo";
      uploadActionsContainer.appendChild(submitButton);

      submitButton.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (this.getQueuedFiles().length > 0) {
            this.processQueue();
        } else {
            alert("Por favor, selecciona un archivo para subir.");
        }
      });

      this.on("sending", (file, xhr, formData) => {
        const userContextEl = document.getElementById('userContextData');
        if (userContextEl && userContextEl.value) {
          formData.append('userContext', userContextEl.value);
        }
        uploadStatus.innerHTML = '<div class="spinner-border text-primary" role="status"></div> Subiendo y procesando archivo...';
      });

      // --- INICIO DE MODIFICACIÓN: Corregir el manejador de éxito ---
      this.on("success", (file, response) => {
        if (response && response.success) {
            const { fileName, recordsFound, recordsInserted, recordsUpdated } = response;
            uploadStatus.innerHTML = `<div class="alert alert-success">Proceso completado para <strong>${fileName}</strong>:<br>Registros encontrados: ${recordsFound}<br>Registros insertados: ${recordsInserted}<br>Registros actualizados: ${recordsUpdated}</div>`;
        } else {
            uploadStatus.innerHTML = `<div class="alert alert-danger">Error: ${response.message || 'La operación falló pero no se recibió un mensaje de error.'}</div>`;
        }
        setTimeout(() => this.removeFile(file), 3000);
      });
      // --- FIN DE MODIFICACIÓN ---
 
      this.on("error", (file, errorMessage, xhr) => {
        let message = errorMessage.message || errorMessage;
        if (xhr && xhr.response) {
            try {
                const response = JSON.parse(xhr.response);
                message = response.message || message;
            } catch (e) {
                // No hacer nada
            }
        }
        uploadStatus.innerHTML = `<div class="alert alert-danger">Error en el proceso: ${message}</div>`;
        console.error('Error en el proceso de subida/procesamiento:', errorMessage);
      });
    }
  });
}

function upload_index() {
  const dropzoneJsPath = 'vendor/dropzone/js/dropzone.min.js';
  const dropzoneCssPath = 'vendor/dropzone/css/dropzone.min.css';

  loadAsset(dropzoneCssPath, 'css', () => {
    loadAsset(dropzoneJsPath, 'js', () => {
      initializeUpload();
    });
  });
}
