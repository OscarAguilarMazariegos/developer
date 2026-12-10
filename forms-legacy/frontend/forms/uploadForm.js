/**
 * frontend/src/js/forms/uploadForm.js
 * 
 * Lógica para manejar el formulario de subida de archivos genérico.
 * Se activa cuando se abre el modal de subida.
 */
 function uploadForm_index(data) {
    console.log("[uploadForm.js] Inicializando lógica de subida.");

    const form = document.getElementById('generic-upload-form');
    let submitBtn = document.getElementById('submit-upload-btn');
    const fileInput = document.getElementById('file-input');
    const progressBar = form.querySelector('.progress-bar');
    const progressContainer = form.querySelector('.progress');
    const modalEl = form.closest('.modal');
    const modalInstance = modalEl ? bootstrap.Modal.getOrCreateInstance(modalEl) : null;

    // Inserta el campo de descripción si no existe, de forma segura.
    if (progressContainer && !form.querySelector('#descripcion-container')) {
        const descripcionContainer = document.createElement('div');
        descripcionContainer.id = 'descripcion-container';
        descripcionContainer.className = 'mb-3';
        descripcionContainer.innerHTML = `
            <label for="descripcion" class="form-label">Observaciones</label>
            <textarea class="form-control" id="descripcion" name="descripcion" rows="3" placeholder="Añade una observación sobre el archivo..."></textarea>
        `;
        // Inserta el nuevo campo justo antes del contenedor de la barra de progreso.
        progressContainer.parentNode.insertBefore(descripcionContainer, progressContainer);
    }

    if (!form || !submitBtn || !fileInput || !modalInstance) {
        console.error("No se encontraron los elementos necesarios en el modal de subida.");
        return;
    }

    // Clonar el botón para eliminar listeners de eventos previos y evitar subidas múltiples.
    const newSubmitBtn = submitBtn.cloneNode(true);
    submitBtn.parentNode.replaceChild(newSubmitBtn, submitBtn);
    submitBtn = newSubmitBtn; // Usar la nueva referencia del botón

    submitBtn.addEventListener('click', async (event) => {
        event.preventDefault();

        if (!fileInput.files || fileInput.files.length === 0) {
            window.showToast('Por favor, seleccione un archivo antes de subirlo.', 'warning');
            return;
        }

        // Deshabilitar botones y mostrar progreso
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<span class="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span> Subiendo...';
        progressContainer.style.display = 'block';

        // Crear FormData y añadir el contexto de usuario
        const formData = new FormData(form);
        const userContext = localStorage.getItem('userContext');
        if (userContext) {
            formData.append('userContext', userContext);
        }

        // Usar XMLHttpRequest para poder seguir el progreso
        const xhr = new XMLHttpRequest();

        xhr.open('POST', '/api/tools/uploadFile', true);

        // Event listener para el progreso de la subida
        xhr.upload.addEventListener('progress', function(e) {
            if (e.lengthComputable) {
                const percentComplete = (e.loaded / e.total) * 100;
                progressBar.style.width = percentComplete + '%';
                progressBar.setAttribute('aria-valuenow', percentComplete);
            }
        });

        // Event listener para cuando la subida se completa
        xhr.onload = function() {
            // Resetear botón
            submitBtn.disabled = false;
            submitBtn.innerHTML = '<i class="ti ti-cloud-upload me-2"></i>Subir Archivo';
            progressContainer.style.display = 'none';

            if (xhr.status >= 200 && xhr.status < 300) {
                try {
                    const response = JSON.parse(xhr.responseText);
                    window.showToast(response.message || 'Archivo subido con éxito', 'success');

                    // Llama a una función específica para refrescar la lista de archivos
                    if (document.getElementById('file-list-container')) {
                         window.callFormDbAPI(
                            'refreshGenericFileList',
                            form,
                            false,
                            'file-list-container' // ID del contenedor a refrescar
                        );
                    }

                    // Limpiar el campo de descripción y el input de archivo
                    const descripcionTextarea = form.querySelector('#descripcion');
                    if(descripcionTextarea) descripcionTextarea.value = '';
                    fileInput.value = '';

                } catch (e) {
                    window.showToast('Error al procesar la respuesta del servidor.', 'danger');
                    console.error("Error parsing response:", e);
                }
            } else {
                try {
                    const errorResponse = JSON.parse(xhr.responseText);
                     window.showToast(errorResponse.message || 'Error al subir el archivo.', 'danger');
                } catch (e) {
                     window.showToast(`Error del servidor: ${xhr.status}. Intente de nuevo.`, 'danger');
                }
            }
        };

        // Event listener para errores de red
        xhr.onerror = function() {
            submitBtn.disabled = false;
            submitBtn.innerHTML = '<i class="ti ti-cloud-upload me-2"></i>Subir Archivo';
            progressContainer.style.display = 'none';
            window.showToast('Error de red. No se pudo conectar con el servidor.', 'danger');
        };

        xhr.send(formData);
    });
}


async function refreshList(){
  // === INICIO: LÓGICA PARA CARGAR ARCHIVOS DEL CLIENTE ===
  const fileListContainer = document.getElementById('file-list-container');
  const clientIdInput = document.querySelector('#form-add-client input[name="_id"]');
  // crear formulario form con create element
  const form = document.createElement('form');

  // 2. Crear y añadir el input para 'collection'
  const collectionInputNew = document.createElement('input');
  collectionInputNew.type = 'hidden';
  collectionInputNew.name = 'collection';
  collectionInputNew.value = 'clientes';
  form.appendChild(collectionInputNew);

  // 3. Crear y añadir el input para 'recordId'
  const recordIdInputNew = document.createElement('input');
  recordIdInputNew.type = 'hidden';
  recordIdInputNew.name = 'recordId';
  recordIdInputNew.value = clientIdInput.value;
  form.appendChild(recordIdInputNew);
  
  // if (fileListContainer && clientIdInput && clientIdInput.value) {
      console.log("Cargando lista de archivos para el cliente:", clientIdInput.value);
      window.callFormDbAPI(
          'refreshGenericFileList', 
          form, 
          false, 
          'file-list-container'
      );
  // }
  // === FIN: LÓGICA PARA CARGAR ARCHIVOS DEL CLIENTE ===    
}


/**
 * Invoca al método del backend para eliminar un archivo y actualiza la UI.
 * @param {string} fileId - El ID del archivo a eliminar.
 * @param {string} collection - La colección donde se encuentra el registro padre.
 * @param {string} recordId - El ID del registro padre que contiene el archivo.
 */
async function deleteFile(fileId, collection, recordId) {
    // Llama a la API usando el método 'deleteFile'


    const form = document.createElement('form');

    // 2. Crear y añadir el input para 'collection'
    const collectionInputNew = document.createElement('input');
    collectionInputNew.type = 'hidden';
    collectionInputNew.name = 'collection';
    collectionInputNew.value = collection;
    form.appendChild(collectionInputNew);

    // 3. Crear y añadir el input para 'recordId'
    const recordIdInputNew = document.createElement('input');
    recordIdInputNew.type = 'hidden';
    recordIdInputNew.name = 'recordId';
    recordIdInputNew.value = recordId;
    form.appendChild(recordIdInputNew);

    const fileIdInputNew = document.createElement('input');
    fileIdInputNew.type = 'hidden';
    fileIdInputNew.name = 'fileId';
    fileIdInputNew.value = fileId;
    form.appendChild(fileIdInputNew);

    const response = await callFormDbAPI(
        'deleteFile', // El método del backend a invocar
        form,
        true, 
    );

    window.callFormDbAPI(
        'refreshGenericFileList', 
        form,
        false, 
        'file-list-container' // ID del contenedor a refrescar
    );
   


    // Si la eliminación fue exitosa, elimina el elemento del DOM
    if (response && response.success) {
        const fileElement = document.getElementById(`file-item-${response.deletedFileId}`);
        if (fileElement) {
            // Añadir una animación de "fade out" antes de eliminar
            fileElement.style.transition = 'opacity 0.5s ease';
            fileElement.style.opacity = '0';
            setTimeout(() => {
                fileElement.remove();
            }, 500); // Espera a que termine la animación
        }
    }
    // Si hay un error, callFormGenAPI ya se encarga de mostrar la notificación de error.
}
