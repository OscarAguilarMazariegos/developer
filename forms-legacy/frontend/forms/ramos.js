// Archivo: logic/ramos.js

// Este archivo adjunta los event listeners a los botones del Grid y el Formulario
// generados por los Façades del backend.

function attachOmniaListeners() {
    console.log("Iniciando attachOmniaListeners para Ramos: Adjuntando listeners...");
    
    // --- Selectores Globales ---
    const botCreate = document.querySelectorAll('.action-create');    
    const botSave = document.querySelectorAll('.action-save');    
    const botGrid = document.querySelectorAll('.action-grid');       
    const botFind = document.querySelectorAll('.action-find');       
    const query = document.getElementById('input-ramo-search');     
    const form  = document.getElementById('form-add-ramo'); // ID del formulario
    
    // --- Selectores Específicos del Grid ---
    const botEditar = document.querySelectorAll('.action-edit');
    const botDelete = document.querySelectorAll('.action-delete');

    // ===============================================
    // 1. GRID: EDITAR RAMO
    // ===============================================
    botEditar.forEach(button => {
        const ramoId = button.getAttribute('data-ramo-id');
        button.addEventListener('click', (event) => {
            event.preventDefault(); 
            // Llama al Façade que genera el formulario con datos del ramo
            callFormGenAPI('formAddRamos', false, { _id: ramoId });
        });
    });

    // ===============================================
    // 2. GRID: ELIMINAR RAMO
    // ===============================================
    botDelete.forEach(button => {
        const ramoId = button.getAttribute('data-ramo-id');
        const nombre = button.getAttribute('data-ramo-descripcion');        
        button.addEventListener('click', (event) => {
            event.preventDefault(); 
            
            // Asumiendo la función global para el diálogo de confirmación
            window.showConfirmDialog(
                '¿Confirmar Eliminación?', 
                `¿Estás seguro de que quieres eliminar el Ramo <b> ${nombre}</b>? Esta acción es irreversible.`,
                async () => {
                    // 1. Llamar al Façade de eliminación
                    const response = await window.callFormGenAPI('deleteRamos', true, { _id: ramoId }); 
                    
                    // Recargar la grilla llamando al Façade Listarareas
                    callFormGenAPI('ListarRamos');
                }
            );
        });
    });    

    // ===============================================
    // 3. BOTONES: CREAR NUEVO (Desde el listado o el formulario)
    // ===============================================
    botCreate.forEach(button => {
        button.addEventListener('click', (event) => {
            event.preventDefault(); 
            // Llama al Façade que genera el formulario vacío
            callFormGenAPI('formAddRamos');
        });
    });

    // ===============================================
    // 4. GRID: BUSCAR (Ejecuta el submit del form de búsqueda)
    // ===============================================
    botFind.forEach(button => {
        button.addEventListener('click', (event) => {
            event.preventDefault(); 
             // Llama al Façade de listado con el término de búsqueda
             callFormGenAPI('ListarRamos', false, {search: query.value})
        });
    });       

    // ===============================================
    // 5. FORMULARIO: GUARDAR RAMO (Crear o Actualizar)
    // ===============================================
    // La lógica de guardado está en el atributo onsubmit del formulario HTML
    // ...       

    // ===============================================
    // 6. FORMULARIO: REGRESAR AL LISTADO
    // ===============================================
    botGrid.forEach(button => {
        button.addEventListener('click', (event) => {
            event.preventDefault(); 
            // Regresar al listado llamando al Façade de ListarRamos
            callFormGenAPI('ListarRamos');
        });
    });       
    // Actualizar contador de coberturas seleccionadas
    const updateCoberturasCount = () => {
        const count = document.querySelectorAll('.check-cobertura-item:checked').length;
        const label = document.getElementById('coberturas-label');
        if (label) {
            label.textContent = `Coberturas Asociadas (${count} seleccionadas)`;
        }
    };

    const container = document.getElementById('coberturas-checkboxes-container');
    if (container) {
        container.addEventListener('change', (e) => {
            if (e.target.classList.contains('check-cobertura-item')) {
                updateCoberturasCount();
            }
        });
    }
}

// Asegura que la función se ejecute después de cargar el HTML
window.addEventListener('load', attachOmniaListeners);


// ===============================================
// NUEVA FUNCIÓN: ADAPTADOR PARA LLAMADA DE FACADE API
// ===============================================

/**
 * Función auxiliar para procesar la respuesta JSON del backend y actualizar el contenedor de checkboxes.
 * @param {Array<Object>} responseData - Array de objetos de Cobertura.
 * @param {HTMLElement} containerElement - El contenedor de checkboxes a actualizar.
 */
function procesarRespuestaCoberturas(responseData, containerElement) {
    let coberturas = responseData.data || [];
    let htmlOptions = '';
    
    if (coberturas.length > 0) {
        htmlOptions = coberturas.map(cobertura => {
            const cobId = (cobertura._id && cobertura._id.$oid) ? cobertura._id.$oid : (cobertura._id || '');
            return `
                <div class="col-md-6">
                    <label class="form-check mb-1">
                        <input class="form-check-input check-cobertura-item" type="checkbox" name="coberturas" value="${cobId}">
                        <span class="form-check-label">${cobertura.descripcion} (${cobertura.codigo})</span>
                    </label>
                </div>
            `;
        }).join('');
    } else {
         htmlOptions = '<div class="col-12 text-muted">-- No hay Coberturas activas para esta Área --</div>';
    }
    
    containerElement.innerHTML = htmlOptions;

    // Actualizar la etiqueta del contador a 0
    const label = document.getElementById('coberturas-label');
    if (label) {
        label.textContent = `Coberturas Asociadas (0 seleccionadas)`;
    }
}


/**
 * Filtra y recarga el select de Coberturas usando la función de Façade API (callFormDbAPI).
 * Se ejecuta al cambiar el valor del campo 'area' en el formulario.
 * @param {string} areaId - El ID del Área seleccionada.
 * @param {string} containerId - El ID del contenedor de checkboxes.
 */
function recargarCoberturasConFacadeAPI(areaId, containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;
    
    // 1. Mostrar estado de carga
    container.innerHTML = '<div class="col-12 text-muted"><span class="spinner-border spinner-border-sm me-2"></span>Cargando coberturas...</div>';

    // 2. Manejo de estado vacío
    if (!areaId) {
        procesarRespuestaCoberturas([], container); // Llamar para limpiar y resetear etiqueta
        return;
    }

    // 3. Preparar llamada
    const facadeMethod = 'ListarCoberturasPorArea'; 
    const formObject = document.createElement('form');

    const inputAreaId = document.createElement('input');
    inputAreaId.type = 'hidden';
    inputAreaId.name = 'areaId';
    inputAreaId.value = areaId;

    formObject.appendChild(inputAreaId);

    callFormDbAPI(facadeMethod, formObject, false, '')
        .then(response => {
             // Procesar la respuesta que viene del backend
            procesarRespuestaCoberturas(response.data, container);
        })
        .catch(error => {
            console.error('Error al llamar a la Façade API para coberturas:', error);
            container.innerHTML = `<div class="col-12 text-danger">-- Error de Carga (${facadeMethod}) --</div>`;
        });
}


// Hacemos la nueva función disponible globalmente para el 'onchange' en el HTML
window.recargarCoberturasConFacadeAPI = recargarCoberturasConFacadeAPI;