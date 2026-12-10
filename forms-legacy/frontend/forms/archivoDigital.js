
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

// --- FUNCIÓN PARA REFRESCAR LA LISTA DE ARCHIVOS (VERSIÓN FINAL Y CORRECTA) ---
async function refreshGridFiles() {
    const fileListContainer = document.getElementById('file-list-container');
    const userContextEl = document.getElementById('userContextData');
    if (!userContextEl || !userContextEl.value || !fileListContainer) {
        console.error('Contexto de usuario o contenedor de archivos no encontrados.');
        return;
    }

    try {
        const userContext = JSON.parse(userContextEl.value);
        const { procesoId, registroId } = userContext;
        if (!procesoId || !registroId) {
            console.error('ID de Proceso o ID de Registro no encontrados en el contexto.');
            return;
        }

        // CORRECTO: Crear un formulario en memoria para generar FormData
        const form = document.createElement('form');
        const procesoIdInput = document.createElement('input');
        procesoIdInput.type = 'hidden';
        procesoIdInput.name = 'procesoId';
        procesoIdInput.value = procesoId;
        form.appendChild(procesoIdInput);

        const registroIdInput = document.createElement('input');
        registroIdInput.type = 'hidden';
        registroIdInput.name = 'registroId';
        registroIdInput.value = registroId;
        form.appendChild(registroIdInput);
        

        // Llamada a la API usando el helper que espera módulo, método y FormData
        const result = await callFormDbAPI('refreshGridFiles', form, false, 'file-list-container' );

    } catch (error) {
        console.error('Error al refrescar la lista de archivos:', error);
        fileListContainer.innerHTML = `<div class="alert alert-danger">Error al recargar la lista de archivos.</div>`;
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
      url: "/api/procesos/upload",
      autoProcessQueue: false,
      paramName: "file", // Asegurar que el nombre del campo sea 'file'
      maxFiles: null, // Permitir múltiples archivos
      uploadMultiple: true, // Enviar todos en una sola petición
      parallelUploads: 20, // Cantidad de archivos a procesar en paralelo
      acceptedFiles: ".pdf,.doc,.docx,.xls,.xlsx,.csv,.jpg,.png",
      addRemoveLinks: true,
      dictDefaultMessage: 'Arrastra archivos aquí para subirlos',
      dictRemoveFile: 'Quitar archivo',
      init: function() {
        const submitButton = document.createElement("button");
        submitButton.className = "btn btn-primary";
        submitButton.textContent = "Subir y Procesar Archivos";
        uploadActionsContainer.appendChild(submitButton);
  
        submitButton.addEventListener("click", (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (this.getQueuedFiles().length > 0) {
              this.processQueue();
          } else {
              alert("Por favor, selecciona al menos un archivo para subir.");
          }
        });
  
        this.on("sendingmultiple", (files, xhr, formData) => {
          const userContextEl = document.getElementById('userContextData');
          if (userContextEl && userContextEl.value) {
            formData.append('userContext', userContextEl.value);
          }
          
          const descripcion = document.getElementById('archivo-descripcion')?.value || '';
          const tipoDocumento = document.getElementById('archivo-tipo-documento')?.value || '';
          const productoCodigo = document.getElementById('archivo-producto-codigo')?.value || '';

          formData.append('descripcion', descripcion);
          formData.append('tipo_documento', tipoDocumento);
          formData.append('producto_codigo', productoCodigo);

          uploadStatus.innerHTML = '<div class="spinner-border text-primary" role="status"></div> Subiendo y procesando archivos...';
        });
  
        this.on("successmultiple", (files, response) => {
            let parsedResponse;
            try {
                parsedResponse = (typeof response === "object") ? response : JSON.parse(response);
            } catch (e) {
                uploadStatus.innerHTML = `<div class="alert alert-danger">Error crítico al interpretar la respuesta del servidor.</div>`;
                return;
            }

            if (parsedResponse && parsedResponse.success) {
                uploadStatus.innerHTML = `<div class="alert alert-success">${parsedResponse.message}</div>`;
                refreshGridFiles();
            } else {
                uploadStatus.innerHTML = `<div class="alert alert-danger">Error: ${parsedResponse.message || 'La operación de subida falló.'}</div>`;
            }
            // Quitar archivos después de unos segundos
            setTimeout(() => {
                files.forEach(file => this.removeFile(file));
            }, 3000);
        });
   
        this.on("errormultiple", (files, errorMessage, xhr) => {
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
  
  function archivoDigital_index() {
    const dropzoneJsPath = 'vendor/dropzone/js/dropzone.min.js';
    const dropzoneCssPath = 'vendor/dropzone/css/dropzone.min.css';
  
    loadAsset(dropzoneCssPath, 'css', () => {
      loadAsset(dropzoneJsPath, 'js', () => {
        initializeUpload();
        
        // --- NUEVO: Listener delegado para eliminar archivos ---
        const fileListContainer = document.getElementById('file-list-container');
        if (fileListContainer) {
            fileListContainer.addEventListener('click', async (e) => {
                const deleteBtn = e.target.closest('.btn-eliminar-archivo');
                if (!deleteBtn) return;

                const fileId = deleteBtn.getAttribute('data-file-id');
                const userContextEl = document.getElementById('userContextData');
                
                if (!fileId || !userContextEl) return;

                if (confirm('¿Estás seguro de que deseas eliminar este archivo? Esta acción no se puede deshacer.')) {
                    try {
                        const userContext = JSON.parse(userContextEl.value);
                        const { procesoId, registroId } = userContext;

                        const form = document.createElement('form');
                        const pIdInput = document.createElement('input'); 
                        pIdInput.type = 'hidden'; pIdInput.name = 'procesoId'; pIdInput.value = procesoId;
                        form.appendChild(pIdInput);

                        const rIdInput = document.createElement('input'); 
                        rIdInput.type = 'hidden'; rIdInput.name = 'registroId'; rIdInput.value = registroId;
                        form.appendChild(rIdInput);

                        const fIdInput = document.createElement('input'); 
                        fIdInput.type = 'hidden'; fIdInput.name = 'fileId'; fIdInput.value = fileId;
                        form.appendChild(fIdInput);

                        await callFormDbAPI('eliminarArchivo', form);
                        refreshGridFiles();
                    } catch (err) {
                        console.error('Error al intentar eliminar el archivo:', err);
                        alert('Error al eliminar el archivo.');
                    }
                }
            });
        }
      });
    });
  }
