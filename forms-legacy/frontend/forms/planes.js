// Archivo: logic/planes.js

// Funciones globales para la gestión de Bienes en Planes
window.toggleGrupoBienes = function(tipo, isChecked, event) {
    if (event && typeof event.stopPropagation === 'function') event.stopPropagation();
    const checkboxes = document.querySelectorAll('.check-bien-tipo-' + tipo);
    checkboxes.forEach(cb => { cb.checked = isChecked; });
    window.actualizarEstadoGrupoBienes(tipo);
};

window.actualizarEstadoGrupoBienes = function(tipo) {
    const checkboxes = document.querySelectorAll('.check-bien-tipo-' + tipo);
    const headerCb = document.getElementById('check-group-header-' + tipo);
    const badgeCount = document.getElementById('badge-count-tipo-' + tipo);

    let total = checkboxes.length;
    let marcados = 0;
    checkboxes.forEach(cb => { if (cb.checked) marcados++; });

    if (headerCb) {
        headerCb.checked = (marcados > 0);
    }
    if (badgeCount) {
        badgeCount.textContent = marcados + ' / ' + total + ' Seleccionados';
    }
};

window.marcarTodosBienes = function(isChecked) {
    document.querySelectorAll('.check-bien-item').forEach(cb => { cb.checked = isChecked; });
    document.querySelectorAll('.check-grupo-header').forEach(cb => { cb.checked = isChecked; });
    document.querySelectorAll('[id^="badge-count-tipo-"]').forEach(badge => {
        const tipo = badge.id.replace('badge-count-tipo-', '');
        const total = document.querySelectorAll('.check-bien-tipo-' + tipo).length;
        badge.textContent = (isChecked ? total : 0) + ' / ' + total + ' Seleccionados';
        const headerCb = document.getElementById('check-group-header-' + tipo);
        if (headerCb) headerCb.checked = isChecked;
    });
};

// Este archivo adjunta los event listeners a los botones del Grid y el Formulario
// generados por los Façades del backend.

/**
 * Genera el HTML de una nueva fila para Dato Particular
 * @param {number} index - El índice/posición para los nombres de campo.
 * @returns {string} HTML de la fila.
 */
function generarFilaDatoParticularHTML(index) {
    const tipoDatoOptions = {
        STRING: 'STRING',
        DATE: 'DATE',
        NUMBER: 'NUMBER',
        DECIMAL:'DECIMAL'
    };

    const inputDatoOptions = {
        TEXT: 'TEXT',
        DATE: 'DATE',
        NUMBER: 'NUMBER',
        DECIMAL:'DECIMAL',
        MONEY:'MONEY',
        LIST:'LIST',
        CHECKBOX:'CHECKBOX',                        
        RADIOBUTTON:'RADIOBUTTON',                                
        RADIOBUTTON:'SLIDER',          
    };
    const requeridoDatoOptions = {
        S: 'S',
        N: 'N'
    };
    
    let optionsHtml = '';
    for (const key in tipoDatoOptions) {
        optionsHtml += `<option value="${key}" ${key === 'STRING' ? 'selected' : ''}>${tipoDatoOptions[key]}</option>`;
    }

    let inputHTML = '';
    for (const key in inputDatoOptions) {
        inputHTML += `<option value="${key}" ${key === 'STRING' ? 'selected' : ''}>${inputDatoOptions[key]}</option>`;
    }    

    let requireHtml = '';
    for (const key in requeridoDatoOptions) {
        requireHtml += `<option value="${key}" ${key === 'STRING' ? 'selected' : ''}>${requeridoDatoOptions[key]}</option>`;
    }        

    return `
        <tr data-index="${index}">
            <td class="text-center">
                <input type="number" class="form-control form-control-sm dato-orden-input" 
                       name="datosParticulares_orden[${index}]" 
                       value="${index + 1}" min="1" required>
            </td>
            <td>
                <input type="text" class="form-control form-control-sm" 
                       name="datosParticulares_etiqueta[${index}]" 
                       value="" 
                       placeholder="Ej: Monto Asegurado" required>
            </td>
            <td>
                <select class="form-select form-select-sm" 
                        name="datosParticulares_tipo[${index}]" required>
                    ${optionsHtml}
                </select>
            </td>
                <!-- 3. Input de html -->
                <td style="width: 15%;">
                    <select class="form-select form-select-sm"
                            name="datosParticulares_input[${index}]" required>
                        ${inputHTML}
                    </select>
                </td>                

                <!-- 3. Requerido  -->
                <td style="width: 15%;">
                    <select class="form-select form-select-sm"
                            name="datosParticulares_requerido[${index}]" required>
                        ${requireHtml}
                    </select>
                </td>      

            <td>
                <input type="text" class="form-control form-control-sm" 
                       name="datosParticulares_default[${index}]" 
                       value="" 
                       placeholder="Ej: $100000 o 2024-01-01">
            </td> 
                <!-- 5. Columna LISTA (El 50% del ancho, ajustado para el JSON) -->
                <td class="align-top" style="width: 50%;">
                    <textarea class="form-control form-control-sm"
                            rows="4"
                            readonly
                            style="cursor: pointer; font-family: monospace; font-size: 10px;"
                            onclick="if(window.openListaEditor) window.openListaEditor(this);"
                            name="datosParticulares_lista[${index}]"
                            placeholder='Clic para editar en pantalla completa...'></textarea>
                </td>            
            <td class="text-center">
                <button type="button" class="btn btn-sm btn-outline-danger btn-icon action-remove-dato" title="Eliminar este campo">
                    <i class="ti ti-trash"></i>
                </button>
            </td>
        </tr>
    `;
}

/**
 * Re-indexa todas las filas de Datos Particulares para asegurar el orden y la unicidad de los nombres de campo.
 */
function reindexarDatosParticulares() {
    const tableBody = document.getElementById('datos-particulares-body');
    const rows = tableBody.querySelectorAll('tr[data-index]');
    
    // Si no hay filas, mostrar el mensaje de placeholder
    if (rows.length === 0) {
        tableBody.innerHTML = '<tr><td colspan="5" class="text-center text-muted p-4">No hay campos dinámicos definidos. Use el botón "Agregar Campo".</td></tr>';
        return; // Detener la reindexación si no hay filas.
    } else {
        // Remover el mensaje de placeholder si existe
        const placeholderRow = tableBody.querySelector('tr td[colspan="5"]');
        if (placeholderRow) placeholderRow.parentElement.remove();
    }


    rows.forEach((row, newIndex) => {
        // 1. Actualizar el atributo data-index de la fila
        row.setAttribute('data-index', newIndex);

        // 3. Actualizar los nombres de los campos (name="campo[index]")
        const inputs = row.querySelectorAll('input, select, textarea');
        inputs.forEach(input => {
            if (input.name) {
                // Actualizar el índice en el nombre del campo: prefijo[indice]
                input.name = input.name.replace(/\[\d+\]$/, `[${newIndex}]`);
            }
        });
        
        // 4. Actualizar el valor del orden solo si está vacío o si queremos que siga la secuencia por defecto
        // Sin embargo, si el usuario quiere editarlo manualmente, es mejor no sobrescribirlo aquí 
        // a menos que sea una nueva fila o estemos forzando re-ordenamiento.
        // Por ahora, solo aseguramos que el name esté bien indexado (paso 3).
    });
}


function attachOmniaListeners() {
    console.log("Iniciando attachOmniaListeners para Planes: Adjuntando listeners...");
    
    // --- Selectores Globales ---  
    const form  = document.getElementById('form-add-plan'); // ID del formulario
    
    // --- Selectores Específicos del Grid ---\
    const tableBody = document.getElementById('planes-table-body');
    

    // ===============================================
    // 1. GRID: MANEJO DE EVENTOS (Editar, Eliminar, Paginación)
    // ===============================================
    if (tableBody) {
        // Delegación de eventos para botones dentro de la tabla
        tableBody.addEventListener('click', (event) => {
            const button = event.target.closest('.action-edit');
            if (!button) return;
            
            event.preventDefault(); 
            const planId = button.getAttribute('data-plan-id');

            if (button.classList.contains('action-edit')) {
                // Llama al Façade que genera el formulario con datos del plan
                callFormGenAPI('formAddPlanes', false, { _id: planId });
            } else if (button.classList.contains('action-delete')) {
                const planCodigo = button.getAttribute('data-plan-codigo');
                // Uso de confirmación personalizada (NO alert/confirm)
                confirmAction('Eliminar Plan', 
                    `¿Está seguro de que desea eliminar el Plan **${planCodigo}** de forma permanente? Esta acción no se puede deshacer.`,
                    'danger',
                    () => {
                        // Función de confirmación: llama al backend para eliminar
                        callFormDbAPI('deletePlanes', { _id: planId }, true);
                    }
                );
            }
        });
    }

    // Delegación de eventos para los controles de paginación
    const paginationControls = document.getElementById('pagination-controls');
    if (paginationControls) {
        paginationControls.addEventListener('click', (event) => {
            const pageLink = event.target.closest('.action-page');
            if (!pageLink || pageLink.parentElement.classList.contains('disabled')) return;
            
            event.preventDefault();
            const page = pageLink.getAttribute('data-page');
            const searchInput = document.getElementById('input-plan-search');
            const searchTerm = searchInput ? searchInput.value : '';

            // Llama a la Façade con los parámetros de página y búsqueda
            callFormGenAPI('ListarPlanes', false, { page: page, search: searchTerm });
        });
    }


    // ===============================================
    // 2. FORMULARIO: DATOS PARTICULARES DINÁMICOS
    // ===============================================
    if (form) {
        const tableBodyDatos = document.getElementById('datos-particulares-body');
        const addButton = form.querySelector('.action-add-dato');
        
        // Listener para agregar un nuevo campo (fila)
        if (addButton) {
            addButton.addEventListener('click', () => {
                let lastIndex = -1;
                const lastRow = tableBodyDatos.lastElementChild;
                
                // Si la última fila es el mensaje de placeholder, lo ignoramos
                if (lastRow && lastRow.querySelector('td[colspan="5"]')) {
                     lastIndex = -1;
                } else if (lastRow) {
                    lastIndex = parseInt(lastRow.getAttribute('data-index'));
                }
                
                const newIndex = lastIndex + 1;
                const newRowHtml = generarFilaDatoParticularHTML(newIndex);
                
                // Si hay un mensaje de placeholder, lo reemplazamos
                const placeholderRow = tableBodyDatos.querySelector('tr td[colspan="5"]');
                if (placeholderRow) {
                    tableBodyDatos.innerHTML = newRowHtml;
                } else {
                    tableBodyDatos.insertAdjacentHTML('beforeend', newRowHtml);
                }
                
                // Asegurar que todos los campos estén correctamente indexados
                reindexarDatosParticulares();
            });
        }
        
        // Listener delegado para eliminar un campo (fila)
        if (tableBodyDatos) {
            tableBodyDatos.addEventListener('click', (event) => {
                const removeButton = event.target.closest('.action-remove-dato');
                if (!removeButton) return;
                
                event.preventDefault();
                const row = removeButton.closest('tr');
                if (row) {
                    row.remove();
                    reindexarDatosParticulares(); // Re-indexar después de eliminar
                }
            });
            
            // Re-indexar al cargar (para asegurar que los índices iniciales son correctos)
            reindexarDatosParticulares();
        }

        // ===============================================
        // 2.1 LOGICA DE INTERFAZ: FECHA DE CANCELACIÓN
        // ===============================================
        const activoInput = document.getElementById('input-activo');
        if (activoInput) {
            const toggleFechaCancelacion = (isActivo) => {
                const div = document.getElementById('div-fecha-cancelacion');
                const input = document.getElementById('input-fecha-cancelacion');
                if (!div || !input) return;
                
                if (isActivo) {
                    div.style.display = 'none';
                    input.removeAttribute('required');
                    input.value = ''; // Limpiar valor si se vuelve a activar
                } else {
                    div.style.display = 'block';
                    input.setAttribute('required', 'required');
                    // Solo poner la fecha de hoy si está vacío
                    if (!input.value) {
                        input.value = new Date().toISOString().split('T')[0];
                    }
                }
            };

            // Escuchar cambios
            activoInput.addEventListener('change', (e) => toggleFechaCancelacion(e.target.checked));
            
            // Estado inicial
            toggleFechaCancelacion(activoInput.checked);
        }

        // ===============================================
        // 2.2 LOGICA DE INTERFAZ: VISIBILIDAD PESTAÑA BIENES
        // ===============================================
        const indBienesInput = form.querySelector('input[name="indBienes"]');
        const navItemTabBienes = document.getElementById('nav-item-tab-bienes');
        if (indBienesInput && navItemTabBienes) {
            indBienesInput.addEventListener('change', (e) => {
                const isSi = e.target.checked;
                navItemTabBienes.style.display = isSi ? '' : 'none';
                if (!isSi && navItemTabBienes.querySelector('a.active')) {
                    const basicTabTrigger = document.querySelector('.nav-link[href="#tab-datos-basicos"]');
                    if (basicTabTrigger) {
                        const tab = new bootstrap.Tab(basicTabTrigger);
                        tab.show();
                    }
                }
            });
        }

        // ===============================================
        // 2.3 LOGICA DE INTERFAZ: ACORDEÓN Y BIENES
        // ===============================================
        const accordionBienes = document.getElementById('accordionBienesPlan');
        if (accordionBienes) {
            accordionBienes.addEventListener('click', (e) => {
                const cobBtn = e.target.closest('.action-open-bien-cob-modal');
                if (cobBtn) {
                    e.preventDefault();
                    e.stopPropagation();
                    const bienId = cobBtn.getAttribute('data-bien-id');
                    const bienNombre = cobBtn.getAttribute('data-bien-nombre');
                    const bienCodigo = cobBtn.getAttribute('data-bien-codigo');
                    if (typeof window.abrirModalCoberturasBien === 'function') {
                        window.abrirModalCoberturasBien(bienId, bienNombre, bienCodigo);
                    }
                    return;
                }
                if (e.target.closest('.check-grupo-header') || e.target.closest('.header-bien-tipo-title')) {
                    e.stopPropagation();
                }
            });

            accordionBienes.addEventListener('change', (e) => {
                const headerCb = e.target.closest('.check-grupo-header');
                if (headerCb) {
                    e.stopPropagation();
                    const tipo = headerCb.getAttribute('data-tipo');
                    window.toggleGrupoBienes(tipo, headerCb.checked, e);
                    return;
                }

                const itemCb = e.target.closest('.check-bien-item');
                if (itemCb) {
                    e.stopPropagation();
                    const tipo = itemCb.getAttribute('data-tipo');
                    window.actualizarEstadoGrupoBienes(tipo);
                    return;
                }
            });
        }
    }
    const botSave = document.querySelectorAll('.action-save');    
    

    botSave.forEach(button => {
        if (button._listenerAttached) return;
        button._listenerAttached = true;
        
        button.addEventListener('click', async (event) => {
            event.preventDefault(); 
            if (button.disabled) return;
            
            // Deshabilitar el botón para evitar doble clic
            const originalContent = button.innerHTML;
            button.disabled = true;
            button.innerHTML = '<span class="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span> Guardando...';

            try {
                // 1. Identificar la pestaña activa antes de guardar
                const activeTabLink = document.querySelector('#form-add-plan .nav-link.active');
                const activeTabTarget = activeTabLink ? (activeTabLink.getAttribute('data-bs-target') || activeTabLink.getAttribute('href')) : null;

                // 2. Ejecutar el guardado
                const response = await callFormDbAPI('InsertPlanes', form, true);
                
                // 3. Si tuvo éxito, refrescar los datos del formulario
                if (response && response.status === 'success') {
                    // Obtener el ID del plan (de la respuesta o del formulario si ya existía)
                    const planId = (response.data && response.data._id) || form.querySelector('input[name="_id"]')?.value;
                    
                    if (planId) {
                        console.log(`Refrescando formulario para el plan: ${planId}`);
                        // Recargar el formulario con los datos actualizados de la DB
                        await callFormGenAPI('formAddPlanes', false, { _id: planId });
                        
                        // 4. Restaurar la pestaña que el usuario tenía activa
                        if (activeTabTarget) {
                            const tabTrigger = document.querySelector(`.nav-link[data-bs-target="${activeTabTarget}"], .nav-link[href="${activeTabTarget}"]`);
                            if (tabTrigger) {
                                // Usar el constructor de Bootstrap para mostrar la pestaña
                                const tab = new bootstrap.Tab(tabTrigger);
                                tab.show();
                            }
                        }
                    }
                }
            } finally {
                // Restaurar el botón
                button.disabled = false;
                button.innerHTML = originalContent;
            }
        });
    });  

    const botGrid = document.querySelectorAll('.action-grid');       
    botGrid.forEach(button => {
        button.addEventListener('click', (event) => {
            event.preventDefault(); 
            // Regresar al listado
            callFormGenAPI('ListarPlanes');
        });
    });  
    
    const botDelete = document.querySelectorAll('.action-delete');
    botDelete.forEach(button => {
        const opcionId = button.getAttribute('data-plan-id');
        const titulo = button.getAttribute('data-plan-codigo');        
        button.addEventListener('click', (event) => {
            event.preventDefault(); 
            // Se asume la existencia de una función de diálogo de confirmación
            window.showConfirmDialog(
                '¿Confirmar Eliminación?', 
                `¿Estás seguro de que quieres eliminar el plan con <b>${titulo}</b>? Esta acción es irreversible y podría afectar roles.`,
                async () => {
                    // 1. Llamar al Façade de eliminación
                    await window.callFormGenAPI('deletePlanes', true, { _id: opcionId }); 
                    
                    // 2. Después de eliminar, refrescar el listado
                    // Façade: ListarOpciones
                    window.callFormGenAPI('ListarPlanes');
                }
            );
        });
    });

    // ===============================================
    // 3. CONFIGURADOR MAESTRO DE COBERTURAS
    // ==    // ===============================================
    // 3. CONFIGURADOR MAESTRO DE COBERTURAS (Delegación de eventos)
    // ===============================================
    
    // Asignar limpieza global de listeners para evitar duplicados al cambiar de pantalla
    window.limpiarListenersOmnia = () => {
        if (document.body._maestroListenerAttached) {
            document.body.removeEventListener('click', document.body._maestroListenerCallback);
            document.body._maestroListenerAttached = false;
        }
    };

    // Forzar la limpieza antes de adjuntar nuevamente (deduplicación estricta)
    window.limpiarListenersOmnia();
    
    document.body._maestroListenerCallback = async (event) => {
        // Botón Editar Configuración
        const btnEdit = event.target.closest('.action-conf-cob-maestra-edit');
        if (btnEdit) {
            event.preventDefault();
            const planId = btnEdit.getAttribute('data-conf-plan-planId');
            const ramoId = btnEdit.getAttribute('data-conf-plan-ramoId');
            const cobId = btnEdit.getAttribute('data-conf-plan-cobId');
            
            const forma = document.createElement('form');
            forma.innerHTML = `
                <input type="hidden" name="planId" value="${planId}">
                <input type="hidden" name="ramoId" value="${ramoId}">
                <input type="hidden" name="cobId" value="${cobId}">
            `;
            
            let message = await window.callFormDbAPI('configCoberturaEnPlanMaestro', forma, false); 
            
            window.showConfirmDialog(
                'Configurando Cobertura en Plan Maestro', 
                message.data.textbody,
                async () => {
                    const formObj = document.getElementById('form-config-cobertura-maestra');
                    if (formObj) {
                        const savedPlanId = formObj.querySelector('input[name="planId"]').value;
                        await callFormDbAPI('saveConfigCobMaestra', formObj, true);
                        await callFormGenAPI('formAddPlanes', false, { _id: savedPlanId });
                        const tabTrigger = document.querySelector('.nav-link[href="#tab-config-coberturas"]');
                        if (tabTrigger) {
                            const tab = new bootstrap.Tab(tabTrigger);
                            tab.show();
                        }
                    }
                },
                'lg-xl'
            );
            
            // Esperar a que el HTML del modal se inyecte para activar el JS dinámico
            setTimeout(() => {
                const tipoTarifa = document.getElementById('select-tipoTarifa');
                if (tipoTarifa) {
                    const toggleViews = () => {
                        const bloquesEstandar = document.querySelectorAll('.block-configuracion');
                        const bloqueDinamico = document.querySelector('.block-tarifario-dinamico');
                        if (tipoTarifa.value === 'TARIFARIO_DINAMICO') {
                            bloquesEstandar.forEach(el => { 
                                el.style.display = 'none'; 
                                el.style.setProperty('display', 'none', 'important'); 
                                el.querySelectorAll('input, select, textarea').forEach(inp => inp.removeAttribute('required'));
                            });
                            if(bloqueDinamico) { 
                                bloqueDinamico.style.display = 'flex'; 
                                bloqueDinamico.querySelectorAll('textarea').forEach(inp => inp.setAttribute('required', 'true'));
                            }
                        } else {
                            bloquesEstandar.forEach(el => { 
                                el.style.display = 'flex'; 
                                el.style.setProperty('display', 'flex', 'important'); 
                                el.querySelectorAll('select').forEach(inp => inp.setAttribute('required', 'true'));
                            });
                            if(bloqueDinamico) { 
                                bloqueDinamico.style.display = 'none'; 
                                bloqueDinamico.querySelectorAll('textarea').forEach(inp => inp.removeAttribute('required'));
                            }
                        }
                    };
                    tipoTarifa.addEventListener('change', toggleViews);
                    toggleViews(); // Ejecutar validación inicial
                }
            }, 300);
            return;
        }

        // Botón Eliminar Configuración
        const btnDelete = event.target.closest('.action-conf-cob-maestra-delete');
        if (btnDelete) {
            event.preventDefault();
            const planId = btnDelete.getAttribute('data-conf-plan-planId');
            const ramoId = btnDelete.getAttribute('data-conf-plan-ramoId');
            const cobId = btnDelete.getAttribute('data-conf-plan-cobId');
            
            const tr = btnDelete.closest('tr');
            const cobName = tr ? tr.querySelectorAll('td')[2].innerText.trim() : 'esta cobertura';

            window.showConfirmDialog('Eliminar Configuración', 
                `¿Está seguro de que desea eliminar la configuración guardada para la cobertura <b>${cobName}</b> en el Plan Maestro? Regresará a sus valores genéricos.`,
                async () => {
                    const forma = document.createElement('form');
                    forma.innerHTML = `
                        <input type="hidden" name="planId" value="${planId}">
                        <input type="hidden" name="ramoId" value="${ramoId}">
                        <input type="hidden" name="cobId" value="${cobId}">
                    `;
                    await callFormDbAPI('deleteConfigCobMaestra', forma, true);
                    await callFormGenAPI('formAddPlanes', false, { _id: planId });
                    const tabTrigger = document.querySelector('.nav-link[href="#tab-config-coberturas"]');
                    if (tabTrigger) {
                        const tab = new bootstrap.Tab(tabTrigger);
                        tab.show();
                    }
                }
            );
            return;
        }
    };
    
    document.body.addEventListener('click', document.body._maestroListenerCallback);
    document.body._maestroListenerAttached = true;
}
// Función auxiliar para abrir un modal secundario sin destruir el principal
window.openSecondaryEditor = function(title, contentHtml, onConfirm) {
    const modalId = 'secondary-editor-modal-' + Date.now();
    const modalHtml = `
    <div class="modal modal-blur fade" id="${modalId}" tabindex="-1" role="dialog" aria-hidden="true" style="z-index: 1060;">
        <div class="modal-dialog modal-lg modal-dialog-centered" role="document">
            <div class="modal-content shadow-lg border-0">
                <div class="modal-header bg-light">
                    <h5 class="modal-title">${title}</h5>
                    <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Cerrar"></button>
                </div>
                <div class="modal-body">
                    <div class="w-100">${contentHtml}</div>
                </div>
                <div class="modal-footer bg-light">
                    <button type="button" class="btn btn-danger" data-bs-dismiss="modal">Cancelar</button>
                    <button type="button" class="btn btn-success ms-auto btn-confirm-secondary">
                        <i class="ti ti-check me-1"></i> Guardar Cambios
                    </button>
                </div>
            </div>
        </div>
    </div>`;

    document.body.insertAdjacentHTML('beforeend', modalHtml);
    const modalElement = document.getElementById(modalId);
    
    // Necesario para que el backdrop quede por encima del primer modal (z-index del modal es 1060, normal es 1050)
    const bsModal = new bootstrap.Modal(modalElement, { backdrop: 'static' }); 
    
    modalElement.querySelector('.btn-confirm-secondary').addEventListener('click', () => {
        if (onConfirm) onConfirm(modalElement);
        bsModal.hide();
    });

    modalElement.addEventListener('hidden.bs.modal', () => {
        modalElement.remove();
        // Restaurar scroll del body si el modal principal sigue abierto
        if (document.querySelector('#confirmation-modal.show')) {
            document.body.classList.add('modal-open');
        }
    });

    bsModal.show();
    
    // Ajustar z-index del backdrop creado
    setTimeout(() => {
        const backdrops = document.querySelectorAll('.modal-backdrop');
        if (backdrops.length > 1) {
            backdrops[backdrops.length - 1].style.zIndex = '1055';
        }
    }, 100);
};

// Función global para abrir el editor de listas JSON
window.openListaEditor = function(textareaElement) {
    const currentValue = textareaElement.value;
    const contentHtml = `
        <div class="container-fluid p-0">
            <div class="row">
                <div class="col-12 text-start">
                    <label class="form-label text-muted">Asegúrese de utilizar formato JSON válido, ejemplo:</label>
                    <pre class="bg-white border p-2 rounded text-muted" style="font-size:11px; width: 100%; white-space: pre-wrap;">[
    {"valor": "Q5000", "etiqueta": "Q5,000"},
    {"valor": "Q10000", "etiqueta": "Q10,000"}
]</pre>
                    <textarea id="modal-lista-editor-textarea" class="form-control" rows="15" style="font-family: monospace; font-size: 13px; width: 100%; min-width: 100%;" placeholder="Ingrese el JSON aquí...">${currentValue}</textarea>
                </div>
            </div>
        </div>
    `;

    window.openSecondaryEditor(
        'Editar Lista de Opciones (JSON)', 
        contentHtml, 
        (modalEl) => {
            textareaElement.value = modalEl.querySelector('#modal-lista-editor-textarea').value;
            textareaElement.classList.add('border-success');
            setTimeout(() => textareaElement.classList.remove('border-success'), 1500);
        }
    );
};

// Función global para abrir el editor de Prompt
window.openPromptEditor = function(textareaElement) {
    const currentValue = textareaElement.value;
    const contentHtml = `
        <div class="container-fluid p-0">
            <div class="row">
                <div class="col-12 text-start">
                    <label class="form-label text-muted">Instrucciones de Tarificación (Lenguaje Natural):</label>
                    <textarea id="modal-prompt-editor-textarea" class="form-control" rows="15" style="font-size: 14px; width: 100%; min-width: 100%; line-height: 1.5;" placeholder="Ej: Si el 'Monto a Afianzar' está entre 0 y 200,000, la prima es 1.75% del monto...">${currentValue}</textarea>
                </div>
            </div>
        </div>
    `;

    window.openSecondaryEditor(
        'Editar Instrucciones de Tarificación', 
        contentHtml, 
        (modalEl) => {
            textareaElement.value = modalEl.querySelector('#modal-prompt-editor-textarea').value;
            textareaElement.classList.add('border-success');
            setTimeout(() => textareaElement.classList.remove('border-success'), 1500);
        }
    );
};

// Funciones globales para la modal de Coberturas del Bien
window.abrirModalCoberturasBien = function(bienId, bienNombre, bienCodigo) {
    const modalEl = document.getElementById('modalCoberturasBien');
    if (!modalEl) {
        console.error("Modal #modalCoberturasBien no encontrado en el DOM.");
        return;
    }
    
    const titleEl = document.getElementById('modalBienNombreTitle');
    if (titleEl) {
        const displayNombre = (bienNombre && bienNombre !== 'null' && bienNombre !== 'undefined') ? bienNombre : (bienCodigo || bienId || '');
        titleEl.textContent = displayNombre;
    }
    const saveBtn = document.getElementById('btn-save-modal-coberturas-bien');
    if (saveBtn) {
        saveBtn.dataset.bienId = bienId;
    }
    
    // Parsear catálogos e información del DOM
    let coberturasDisponibles = [];
    let ramosDisponibles = [];
    let planBienesConfig = {};
    let planConfiguracionesRamos = {};
    
    try {
        const rawCob = document.getElementById('input-coberturasDisponiblesJSON')?.value;
        coberturasDisponibles = rawCob ? JSON.parse(rawCob) : [];
    } catch(e) { console.error("Error parseando input-coberturasDisponiblesJSON", e); }
    
    try {
        const rawRam = document.getElementById('input-ramosDisponiblesJSON')?.value;
        ramosDisponibles = rawRam ? JSON.parse(rawRam) : [];
    } catch(e) { console.error("Error parseando input-ramosDisponiblesJSON", e); }
    
    try {
        const rawConf = document.getElementById('input-bienesConfigJSON')?.value;
        planBienesConfig = rawConf ? JSON.parse(rawConf) : {};
    } catch(e) { console.error("Error parseando input-bienesConfigJSON", e); }

    try {
        const rawConfRamos = document.getElementById('input-planConfiguracionesRamosJSON')?.value;
        planConfiguracionesRamos = rawConfRamos ? JSON.parse(rawConfRamos) : {};
    } catch(e) { console.error("Error parseando input-planConfiguracionesRamosJSON", e); }
    
    // Obtener ramos seleccionados en el plan
    const selectedRamosCheckboxes = document.querySelectorAll('input[name="ramos"]:checked');
    const selectedRamoIds = Array.from(selectedRamosCheckboxes).map(cb => cb.value);
    
    const setCobIds = new Set();

    // 1. Prioridad: Coberturas configuradas en las configuraciones del Plan Maestro (planConfiguracionesRamos)
    if (planConfiguracionesRamos && typeof planConfiguracionesRamos === 'object') {
        Object.keys(planConfiguracionesRamos).forEach(ramoId => {
            if (selectedRamoIds.length === 0 || selectedRamoIds.includes(ramoId)) {
                const ramoConfig = planConfiguracionesRamos[ramoId];
                if (ramoConfig && ramoConfig.coberturas && typeof ramoConfig.coberturas === 'object') {
                    Object.keys(ramoConfig.coberturas).forEach(cobId => {
                        const conf = ramoConfig.coberturas[cobId];
                        if (!conf || conf.activo !== false) {
                            setCobIds.add(cobId);
                        }
                    });
                }
            }
        });
    }

    // 2. Si no hay coberturas en configuracionesRamos, usar la lista de coberturas definidas en el catálogo del Ramo
    if (setCobIds.size === 0 && selectedRamoIds.length > 0) {
        (ramosDisponibles || []).forEach(r => {
            const rIdStr = r._id ? r._id.toString() : '';
            if (selectedRamoIds.includes(rIdStr)) {
                if (r.coberturas && Array.isArray(r.coberturas)) {
                    r.coberturas.forEach(cId => {
                        const idStr = typeof cId === 'object' && cId._id ? cId._id.toString() : (cId ? cId.toString() : '');
                        if (idStr) setCobIds.add(idStr);
                    });
                }
            }
        });
    }

    // Filtrar estrictamente a las coberturas pertenecientes a los ramos del plan
    let coberturasParaBien = [];
    if (setCobIds.size > 0) {
        coberturasParaBien = (coberturasDisponibles || []).filter(c => setCobIds.has(c._id ? c._id.toString() : ''));
    }
    
    const configExistenteBien = (planBienesConfig && planBienesConfig[bienId]) ? planBienesConfig[bienId] : {};
    
    const subtitleEl = document.getElementById('modalBienNombreSubtitle');
    if (subtitleEl) {
        const displayNombre = (bienNombre && bienNombre !== 'null' && bienNombre !== 'undefined') ? bienNombre : (bienCodigo || bienId || '');
        subtitleEl.textContent = displayNombre;
    }
    const badgeEl = document.getElementById('modalBienCodigoBadge');
    if (badgeEl) {
        badgeEl.textContent = bienCodigo || '';
    }
    const switchModalDeclarativo = document.getElementById('modal-bien-es-declarativo');
    if (switchModalDeclarativo) {
        const isDec = (configExistenteBien && configExistenteBien.esDeclarativo !== undefined)
            ? (configExistenteBien.esDeclarativo === true || configExistenteBien.esDeclarativo === 'true')
            : (document.getElementById('switch-declarativo-' + bienId)?.checked || false);
        switchModalDeclarativo.checked = isDec;
    }
    
    const tbody = document.getElementById('tbody-modal-coberturas-bien');
    if (!tbody) return;
    
    if (coberturasParaBien.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="text-center text-muted p-3"><i class="ti ti-info-circle me-1"></i>No hay coberturas configuradas para los ramos de este plan.</td></tr>';
    } else {
        tbody.innerHTML = coberturasParaBien.map(cob => {
            const cobIdStr = cob._id ? cob._id.toString() : '';
            const confCob = configExistenteBien[cobIdStr] || {};
            const pctSuma = confCob.pctSumaBien !== undefined ? confCob.pctSumaBien : 100;
            const pctPrima = confCob.pctPrimaBien !== undefined ? confCob.pctPrimaBien : 0;
            const rawAcum = confCob.acumulaSumaAsegurada;
            const acumula = rawAcum !== undefined
                ? (rawAcum === true || String(rawAcum).toLowerCase() === 'true' || String(rawAcum).toUpperCase() === 'S' || String(rawAcum).toLowerCase() === 'on' || rawAcum === 1)
                : true;
            
            const rawIncluye = confCob.incluyeCobertura !== undefined ? confCob.incluyeCobertura : (confCob.incluirCobertura !== undefined ? confCob.incluirCobertura : confCob.INCLUYECOBERTURA);
            const incluye = rawIncluye !== undefined
                ? (rawIncluye === true || String(rawIncluye).toLowerCase() === 'true' || String(rawIncluye).toUpperCase() === 'S' || String(rawIncluye).toLowerCase() === 'on' || rawIncluye === 1)
                : true;
            
            return `
                <tr data-cob-id="${cobIdStr}">
                    <td class="text-start"><span class="badge bg-blue-lt font-monospace fw-bold">${cob.codigo || ''}</span></td>
                    <td class="fw-semibold text-dark text-start">${cob.descripcion || ''}</td>
                    <td>
                        <div class="input-group input-group-sm">
                            <input type="number" step="0.01" min="0" max="100" class="form-control form-control-sm text-center input-pct-suma" value="${pctSuma}">
                            <span class="input-group-text">%</span>
                        </div>
                    </td>
                    <td>
                        <div class="input-group input-group-sm">
                            <input type="number" step="0.01" min="0" max="100" class="form-control form-control-sm text-center input-pct-prima" value="${pctPrima}">
                            <span class="input-group-text">%</span>
                        </div>
                    </td>
                    <td>
                        <div class="form-check form-switch d-flex justify-content-center">
                            <input class="form-check-input input-switch-acumula" type="checkbox" ${acumula ? 'checked' : ''}>
                        </div>
                    </td>
                    <td>
                        <div class="form-check form-switch d-flex justify-content-center">
                            <input class="form-check-input input-switch-incluir" type="checkbox" ${incluye ? 'checked' : ''}>
                        </div>
                    </td>
                </tr>
            `;
        }).join('');
    }

    // Renderizar TAB 2: ANEXOS (coberturas donde tipo === 'ANEXO')
    const tbodyAnexos = document.getElementById('tbody-modal-anexos-bien');
    if (tbodyAnexos) {
        const anexosDisponibles = (coberturasDisponibles || []).filter(c => c && String(c.tipo || '').toUpperCase() === 'ANEXO');
        if (anexosDisponibles.length === 0) {
            tbodyAnexos.innerHTML = '<tr><td colspan="3" class="text-center text-muted p-3"><i class="ti ti-info-circle me-1"></i>No hay anexos configurados (coberturas tipo ANEXO).</td></tr>';
        } else {
            tbodyAnexos.innerHTML = anexosDisponibles.map(anx => {
                const anxIdStr = anx._id ? anx._id.toString() : '';
                const confAnx = configExistenteBien[anxIdStr] || (anx.codigo ? configExistenteBien[anx.codigo] : {}) || {};
                const rawIncluyeAnx = confAnx.incluyeAnexo !== undefined ? confAnx.incluyeAnexo : (confAnx.incluirAnexo !== undefined ? confAnx.incluirAnexo : false);
                const incluyeAnx = rawIncluyeAnx === true || String(rawIncluyeAnx).toLowerCase() === 'true' || String(rawIncluyeAnx).toUpperCase() === 'S' || String(rawIncluyeAnx).toLowerCase() === 'on' || rawIncluyeAnx === 1;

                return `
                    <tr data-anexo-id="${anxIdStr}" data-anexo-codigo="${anx.codigo || ''}">
                        <td class="text-start"><span class="badge bg-blue-lt font-monospace fw-bold">${anx.codigo || ''}</span></td>
                        <td class="fw-semibold text-dark text-start">${anx.descripcion || ''}</td>
                        <td>
                            <div class="form-check form-switch d-flex justify-content-center">
                                <input class="form-check-input input-switch-incluir-anexo" type="checkbox" ${incluyeAnx ? 'checked' : ''}>
                            </div>
                        </td>
                    </tr>
                `;
            }).join('');
        }
    }

    // Renderizar TAB 3: CLÁUSULAS (coberturas donde tipo === 'CLAUSULA')
    const tbodyClausulas = document.getElementById('tbody-modal-clausulas-bien');
    if (tbodyClausulas) {
        const clausulasDisponibles = (coberturasDisponibles || []).filter(c => c && String(c.tipo || '').toUpperCase() === 'CLAUSULA');
        if (clausulasDisponibles.length === 0) {
            tbodyClausulas.innerHTML = '<tr><td colspan="3" class="text-center text-muted p-3"><i class="ti ti-info-circle me-1"></i>No hay cláusulas configuradas (coberturas tipo CLAUSULA).</td></tr>';
        } else {
            tbodyClausulas.innerHTML = clausulasDisponibles.map(cls => {
                const clsIdStr = cls._id ? cls._id.toString() : '';
                const confCls = configExistenteBien[clsIdStr] || (cls.codigo ? configExistenteBien[cls.codigo] : {}) || {};
                const rawIncluyeCls = confCls.incluyeClausula !== undefined ? confCls.incluyeClausula : (confCls.incluirClausula !== undefined ? confCls.incluirClausula : false);
                const incluyeCls = rawIncluyeCls === true || String(rawIncluyeCls).toLowerCase() === 'true' || String(rawIncluyeCls).toUpperCase() === 'S' || String(rawIncluyeCls).toLowerCase() === 'on' || rawIncluyeCls === 1;

                return `
                    <tr data-clausula-id="${clsIdStr}" data-clausula-codigo="${cls.codigo || ''}">
                        <td class="text-start"><span class="badge bg-blue-lt font-monospace fw-bold">${cls.codigo || ''}</span></td>
                        <td class="fw-semibold text-dark text-start">${cls.descripcion || ''}</td>
                        <td>
                            <div class="form-check form-switch d-flex justify-content-center">
                                <input class="form-check-input input-switch-incluir-clausula" type="checkbox" ${incluyeCls ? 'checked' : ''}>
                            </div>
                        </td>
                    </tr>
                `;
            }).join('');
        }
    }
    
    // Activar primera pestaña por defecto
    const firstTabBtn = document.getElementById('tab-modal-coberturas-tab');
    if (firstTabBtn && window.bootstrap && window.bootstrap.Tab) {
        const tabBs = new bootstrap.Tab(firstTabBtn);
        tabBs.show();
    }
    
    if (window.bootstrap && window.bootstrap.Modal) {
        const modalBs = bootstrap.Modal.getInstance(modalEl) || new bootstrap.Modal(modalEl);
        modalBs.show();
    } else {
        $(modalEl).modal('show');
    }
};

window.guardarModalCoberturasBien = function() {
    const btn = document.getElementById('btn-save-modal-coberturas-bien');
    if (!btn) return;
    const bienId = btn.dataset.bienId;
    if (!bienId) return;
    
    const rows = document.querySelectorAll('#tbody-modal-coberturas-bien tr[data-cob-id]');
    const bienConfigObj = {};
    rows.forEach(r => {
        const cobId = r.dataset.cobId;
        const pctSumaInput = r.querySelector('.input-pct-suma');
        const pctPrimaInput = r.querySelector('.input-pct-prima');
        const acumulaSwitch = r.querySelector('.input-switch-acumula');
        const incluirSwitch = r.querySelector('.input-switch-incluir');
        
        bienConfigObj[cobId] = {
            pctSumaBien: pctSumaInput ? (parseFloat(pctSumaInput.value) || 0) : 100,
            pctPrimaBien: pctPrimaInput ? (parseFloat(pctPrimaInput.value) || 0) : 100,
            acumulaSumaAsegurada: acumulaSwitch ? acumulaSwitch.checked : true,
            incluyeCobertura: incluirSwitch ? incluirSwitch.checked : true,
            incluirCobertura: incluirSwitch ? incluirSwitch.checked : true
        };
    });

    // Guardar switches de la TAB 2: ANEXOS
    const rowsAnexos = document.querySelectorAll('#tbody-modal-anexos-bien tr[data-anexo-id]');
    rowsAnexos.forEach(r => {
        const anxId = r.dataset.anexoId;
        const anxCodigo = r.dataset.anexoCodigo;
        const incluirSwitch = r.querySelector('.input-switch-incluir-anexo');
        
        const configAnexo = {
            incluyeAnexo: incluirSwitch ? incluirSwitch.checked : false,
            incluirAnexo: incluirSwitch ? incluirSwitch.checked : false
        };

        if (anxId) bienConfigObj[anxId] = { ...(bienConfigObj[anxId] || {}), ...configAnexo };
        if (anxCodigo) bienConfigObj[anxCodigo] = { ...(bienConfigObj[anxCodigo] || {}), ...configAnexo };
    });

    // Guardar switches de la TAB 3: CLÁUSULAS
    const rowsClausulas = document.querySelectorAll('#tbody-modal-clausulas-bien tr[data-clausula-id]');
    rowsClausulas.forEach(r => {
        const clsId = r.dataset.clausulaId;
        const clsCodigo = r.dataset.clausulaCodigo;
        const incluirSwitch = r.querySelector('.input-switch-incluir-clausula');
        
        const configClausula = {
            incluyeClausula: incluirSwitch ? incluirSwitch.checked : false,
            incluirClausula: incluirSwitch ? incluirSwitch.checked : false
        };

        if (clsId) bienConfigObj[clsId] = { ...(bienConfigObj[clsId] || {}), ...configClausula };
        if (clsCodigo) bienConfigObj[clsCodigo] = { ...(bienConfigObj[clsCodigo] || {}), ...configClausula };
    });

    const inputClausulas = document.getElementById('modal-bien-clausulas');
    if (inputClausulas) bienConfigObj._clausulas = inputClausulas.value || '';
    
    // Guardar estado del switch Es Declarativo? del bien
    const switchModalDeclarativo = document.getElementById('modal-bien-es-declarativo');
    if (switchModalDeclarativo) {
        bienConfigObj.esDeclarativo = switchModalDeclarativo.checked;
        const switchTabla = document.getElementById('switch-declarativo-' + bienId);
        if (switchTabla) switchTabla.checked = switchModalDeclarativo.checked;
    }

    let planBienesConfig = {};
    try {
        const rawConf = document.getElementById('input-bienesConfigJSON')?.value;
        planBienesConfig = rawConf ? JSON.parse(rawConf) : {};
    } catch(e) {}
    
    planBienesConfig[bienId] = bienConfigObj;
    
    const hiddenInput = document.getElementById('input-bienesConfigJSON');
    if (hiddenInput) {
        hiddenInput.value = JSON.stringify(planBienesConfig);
    }
    
    const modalEl = document.getElementById('modalCoberturasBien');
    if (window.bootstrap && window.bootstrap.Modal) {
        const modalInstance = bootstrap.Modal.getInstance(modalEl);
        if (modalInstance) modalInstance.hide();
    } else {
        $(modalEl).modal('hide');
    }
};

window.actualizarBienDeclarativo = function(bienId, isChecked) {
    let planBienesConfig = {};
    try {
        const rawConf = document.getElementById('input-bienesConfigJSON')?.value;
        planBienesConfig = rawConf ? JSON.parse(rawConf) : {};
    } catch(e) {
        console.error("Error parseando input-bienesConfigJSON:", e);
    }
    if (!planBienesConfig[bienId]) {
        planBienesConfig[bienId] = {};
    }
    planBienesConfig[bienId].esDeclarativo = isChecked;
    const hiddenInput = document.getElementById('input-bienesConfigJSON');
    if (hiddenInput) {
        hiddenInput.value = JSON.stringify(planBienesConfig);
    }
    const saveBtn = document.getElementById('btn-save-modal-coberturas-bien');
    if (saveBtn && saveBtn.dataset.bienId === bienId) {
        const switchModal = document.getElementById('modal-bien-es-declarativo');
        if (switchModal) switchModal.checked = isChecked;
    }
};

window.onModalDeclarativoChange = function(isChecked) {
    const saveBtn = document.getElementById('btn-save-modal-coberturas-bien');
    const bienId = saveBtn ? saveBtn.dataset.bienId : null;
    if (bienId && window.actualizarBienDeclarativo) {
        window.actualizarBienDeclarativo(bienId, isChecked);
        const switchTabla = document.getElementById('switch-declarativo-' + bienId);
        if (switchTabla) switchTabla.checked = isChecked;
    }
};

// =========================================================================
// HELPERS PARA PESTAÑA: ANEXOS Y CLÁUSULAS
// =========================================================================
window.filtrarCheckboxes = function(filtro, selectorClase) {
    const query = (filtro || '').toLowerCase().trim();
    document.querySelectorAll(selectorClase).forEach(item => {
        const text = item.textContent.toLowerCase();
        item.style.display = text.includes(query) ? '' : 'none';
    });
};

window.toggleAllCheckboxes = function(selectorCheckboxes, checkState, badgeId) {
    const cbs = document.querySelectorAll(selectorCheckboxes);
    cbs.forEach(cb => { cb.checked = checkState; });
    const badge = document.getElementById(badgeId);
    if (badge) {
        const total = cbs.length;
        const count = checkState ? total : 0;
        const isClausula = badgeId.includes('clausula');
        badge.textContent = `${count} / ${total} ${isClausula ? 'Seleccionadas' : 'Seleccionados'}`;
    }
};

window.actualizarContadorCheckboxes = function(selectorCheckboxes, badgeId) {
    const cbs = document.querySelectorAll(selectorCheckboxes);
    let count = 0;
    cbs.forEach(cb => { if (cb.checked) count++; });
    const badge = document.getElementById(badgeId);
    if (badge) {
        const isClausula = badgeId.includes('clausula');
        badge.textContent = `${count} / ${cbs.length} ${isClausula ? 'Seleccionadas' : 'Seleccionados'}`;
    }
};

document.addEventListener('change', function(e) {
    if (e.target && e.target.matches('.check-anexo-item')) {
        window.actualizarContadorCheckboxes('.check-anexo-item', 'badge-count-anexos');
    } else if (e.target && e.target.matches('.check-clausula-item')) {
        window.actualizarContadorCheckboxes('.check-clausula-item', 'badge-count-clausulas');
    }
});

// Ejecutar la función de adjuntar listeners cuando el DOM esté cargado o la función sea llamada por el framework.
attachOmniaListeners();