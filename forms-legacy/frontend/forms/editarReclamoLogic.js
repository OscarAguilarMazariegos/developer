window.editarReclamoLogic_index = function() {
    let certificadoSelect = null;
    let coberturaSelect = null;

    // --- 1. Inicialización de TomSelect (igual que en nuevoReclamoLogic) ---
    const cobEl = document.getElementById('select-cobertura');
    if (cobEl && !cobEl.tomselect) {
        coberturaSelect = new TomSelect('#select-cobertura', {
            create: false,
            searchField: ['label'],
            valueField: 'id',
            labelField: 'display_name',
            placeholder: 'Seleccione una cobertura...',
            render: {
                option: function(data, escape) {
                    const formattedSuma = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(data.suma || 0);
                    return `<div><span class="d-block font-weight-bold">${escape(data.display_name)}</span><span class="d-block text-muted small">Suma Asegurada: ${formattedSuma}</span></div>`;
                },
                item: function(data, escape) {
                    return `<div>${escape(data.display_name)}</div>`;
                }
            },
            onChange: function(value) {
                const sumaInput = document.getElementById('suma-asegurada-origen');
                if (sumaInput) {
                    if (value) {
                        const opt = this.options[value];
                        sumaInput.value = opt ? new Intl.NumberFormat('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(opt.suma || 0) : '0.00';
                    } else {
                        sumaInput.value = '';
                    }
                }
            }
        });
    }

    const certEl = document.getElementById('buscador-certificado');
    if (certEl && !certEl.tomselect) {
        certificadoSelect = new TomSelect('#buscador-certificado', {
            create: false,
            searchField: ['label'],
            valueField: 'id',
            labelField: 'display_name',
            placeholder: 'Seleccione un certificado...',
            onInitialize: function() {
                const initialVal = this.getValue();
                if (initialVal) {
                    setTimeout(() => {
                        this.trigger('change', initialVal);
                    }, 100);
                }
            },
            onChange: function(value) {
                if (coberturaSelect) {
                    coberturaSelect.clearOptions();
                    coberturaSelect.clear();
                    
                    if (!value) {
                        coberturaSelect.disable();
                        return;
                    }

                    const polizaSelect = document.getElementById('buscador-poliza');
                    const polizaId = polizaSelect ? (polizaSelect.tomselect ? polizaSelect.tomselect.getValue() : polizaSelect.value) : null;
                    
                    let coberturas = [];
                    if (polizaId) {
                        const formEl = document.getElementById('form-editar-reclamo');
                        let certsDict = {};
                        if (formEl && formEl.dataset.certsDict) {
                            try {
                                certsDict = JSON.parse(decodeURIComponent(formEl.dataset.certsDict));
                                const certs = certsDict[polizaId] || [];
                                const cert = certs.find(c => c.id == value);
                                if (cert && cert.coberturas) {
                                    coberturas = cert.coberturas;
                                }
                            } catch(e) {}
                        }
                    }

                    if (coberturas.length > 0) {
                        coberturaSelect.enable();
                        coberturas.forEach(cob => {
                            coberturaSelect.addOption({ id: cob.id, display_name: cob.label, suma: cob.suma });
                        });
                        
                        const selectedId = cobEl.dataset.selected;
                        
                        if (selectedId && coberturas.find(c => c.id == selectedId)) {
                            setTimeout(() => coberturaSelect.setValue(selectedId), 50);
                        } else if (coberturas.length === 1) {
                            coberturaSelect.setValue(coberturas[0].id);
                        }
                    } else {
                        coberturaSelect.disable();
                    }
                }
            }
        });
    } else if (certEl && certEl.tomselect) {
        certificadoSelect = certEl.tomselect;
    }

    const polizaEl = document.getElementById('buscador-poliza');
    if (polizaEl && !polizaEl.tomselect) {
        const tsPoliza = new TomSelect('#buscador-poliza', {
            create: false,
            searchField: ['text'],
            placeholder: 'Escriba para buscar póliza...',
            onInitialize: function() {
                const initialVal = this.getValue();
                if (initialVal) {
                    setTimeout(() => {
                        this.trigger('change', initialVal);
                    }, 100);
                }
            },
            onChange: function(value) {
                if (coberturaSelect) {
                    coberturaSelect.clearOptions();
                    coberturaSelect.clear();
                    coberturaSelect.disable();
                }
                const sumaAsegurada = document.getElementById('suma-asegurada-origen');
                if (sumaAsegurada) sumaAsegurada.value = '';

                if (certificadoSelect) {
                    certificadoSelect.clearOptions();
                    certificadoSelect.clear();
                    
                    if (!value) {
                        certificadoSelect.disable();
                        return;
                    }

                    const formEl = document.getElementById('form-editar-reclamo');
                    let certsDict = {};
                    if (formEl && formEl.dataset.certsDict) {
                        try {
                            certsDict = JSON.parse(decodeURIComponent(formEl.dataset.certsDict));
                        } catch(e) {}
                    }
                    const certs = certsDict[value] || null;
                    
                    if (certs && certs.length > 0) {
                        certificadoSelect.enable();
                        certs.forEach(c => {
                            certificadoSelect.addOption({ id: c.id, display_name: c.label });
                        });
                        
                        const selectedId = certEl.dataset.selected;
                        
                        if (selectedId && certs.find(c => c.id == selectedId)) {
                            setTimeout(() => certificadoSelect.setValue(selectedId), 50);
                        } else if (certs.length === 1) {
                            certificadoSelect.setValue(certs[0].id);
                        }
                    } else {
                        certificadoSelect.disable();
                    }
                }
            }
        });
    }

    // --- 2. Submit principal (Guardar Reclamo) ---
    const formEditar = document.getElementById('form-editar-reclamo');
    if (formEditar) {
        formEditar.onsubmit = async function(e) {
            e.preventDefault();
            
            const formData = new FormData(formEditar);
            const data = Object.fromEntries(formData.entries());

            const sumaStr = document.getElementById('suma-asegurada-origen').value.replace(/,/g, '');
            const sumaAsegurada = parseFloat(sumaStr);
            const montoReclamado = parseFloat(data.monto_reclamado);

            if (!isNaN(sumaAsegurada) && !isNaN(montoReclamado)) {
                if (montoReclamado > sumaAsegurada) {
                    window.showToast('El monto estimado no puede ser mayor a la suma asegurada de la cobertura.', 'error');
                    return;
                }
            }

            // Inyectar el valor numérico limpio al formulario antes de enviarlo
            if (!isNaN(sumaAsegurada)) {
                let hiddenSuma = formEditar.querySelector('input[name="suma_asegurada_origen"]');
                if (!hiddenSuma) {
                    hiddenSuma = document.createElement('input');
                    hiddenSuma.type = 'hidden';
                    hiddenSuma.name = 'suma_asegurada_origen';
                    formEditar.appendChild(hiddenSuma);
                }
                hiddenSuma.value = sumaAsegurada;
            }

            try {
                if (window.callFormDbAPI) {
                    // Editar (InsertReclamos maneja updates si el _id existe)
                    await window.callFormDbAPI('InsertReclamos', formEditar, false).then(async result => {
                        if (result) {
                            window.showToast('Reclamo guardado exitosamente', 'success');
                            if (window.portalData && window.portalData.rolSeleccionado) {
                                document.dispatchEvent(new Event('actualizarGrid'));
                            }
                        }
                    });
                }
            } catch (error) {
                window.showToast('Error al guardar el reclamo.', 'error');
                console.error(error);
            }
        };
    }

    // --- 3. Submit Bitácora ---
    const formBitacora = document.getElementById('form-bitacora');
    if (formBitacora) {
        formBitacora.onsubmit = async function(e) {
            e.preventDefault();
            const formData = new FormData(formBitacora);
            
            try {
                if (window.callFormDbAPI) {
                    // Llamamos al método grabarBitacora del backend, indicando no cerrar modal (false)
                    await window.callFormDbAPI('grabarBitacora', formBitacora, false).then(result => {
                        window.showToast('Gestión registrada correctamente', 'success');
                        
                        // Agregar a la tabla manualmente para no recargar toda la ventana
                        const tbody = document.getElementById('bitacora-tbody');
                        const ahora = new Date().toLocaleString('es-ES');
                        let comentarios = formData.get('comentario');
                        let extraInfo = '';
                        
                        if (formData.get('enviarWhatsapp')) {
                             const phone = formData.get('telefono_destino') || '(Sin Número)';
                             comentarios = `<i class="ti ti-brand-whatsapp text-success" title="Notificado por WhatsApp"></i> ` + comentarios;
                             extraInfo += `<br><small class="text-success fw-bold">WhatsApp: ${phone}</small>`;
                        }
                        if (formData.get('enviarCorreo')) {
                             const email = formData.get('correo_destino') || '(Sin Correo)';
                             comentarios = `<i class="ti ti-mail text-primary" title="Notificado por Correo"></i> ` + comentarios;
                             extraInfo += `<br><small class="text-primary fw-bold">Correo: ${email}</small>`;
                        }
                        
                        comentarios = comentarios + extraInfo;
                        
                        const tr = document.createElement('tr');
                        tr.innerHTML = `
                            <td class="text-nowrap" style="font-size: 0.8rem;">${ahora}</td>
                            <td class="text-muted" style="font-size: 0.8rem;">(Tú)</td>
                            <td style="font-size: 0.85rem;">${comentarios}</td>
                        `;
                        
                        // Quitar el mensaje de 'No hay gestiones' si existe
                        if (tbody.children.length === 1 && tbody.children[0].innerText.includes('No hay gestiones')) {
                            tbody.innerHTML = '';
                        }
                        
                        tbody.prepend(tr);
                        
                        // Limpiar form
                        formBitacora.reset();
                        
                        // Notificar a Kanban si es necesario
                        if (window.portalData && window.portalData.rolSeleccionado) {
                            document.dispatchEvent(new Event('actualizarGrid'));
                        }
                    });
                }
            } catch (error) {
                window.showToast('Error al guardar la bitácora.', 'error');
                console.error(error);
            }
        };
    }

    // --- 4. Submit Upload Archivos ---
    const formUpload = document.getElementById('upload-form');
    if (formUpload) {
        formUpload.onsubmit = async function(e) {
            e.preventDefault();
            
            const fileInput = document.getElementById('file-input');
            if (!fileInput.files || fileInput.files.length === 0) {
                window.showToast('Seleccione un archivo primero.', 'warning');
                return;
            }
            
            const btn = formUpload.querySelector('button[type="submit"]');
            btn.disabled = true;
            btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span> Subiendo...';
            
            try {
                const formData = new FormData(formUpload);
                
                // Replicando lógica de archivoDigital.js
                const userContextEl = document.getElementById('userContextData');
                if (userContextEl && userContextEl.value) {
                    formData.append('userContext', userContextEl.value);
                } else {
                    formData.append('userContext', JSON.stringify({
                        procesoId: formData.get('procesoId'),
                        registroId: formData.get('registroId')
                    }));
                }
                
                // Campos requeridos por el uploader
                formData.append('descripcion', fileInput.files[0].name);
                formData.append('tipo_documento', 'General');
                formData.append('producto_codigo', '');
                
                const response = await fetch('/api/procesos/upload', {
                    method: 'POST',
                    body: formData,
                    headers: {
                        'Authorization': `Bearer ${localStorage.getItem('consultores_token')}`
                    }
                });
                
                const result = await response.json();
                
                if (response.ok && result.success) {
                    window.showToast('Archivo subido con éxito', 'success');
                    
                    if (window.callFormDbAPI) {
                        const refreshForm = document.createElement('form');
                        refreshForm.innerHTML = `<input type="hidden" name="procesoId" value="${formData.get('procesoId')}"><input type="hidden" name="registroId" value="${formData.get('registroId')}">`;
                        await window.callFormDbAPI('refreshGridFiles', refreshForm, false, 'file-list-container');
                    }
                    
                    // Resetear el formulario
                    formUpload.reset();
                } else {
                    throw new Error(result.error || result.respuesta || 'Error al subir el archivo');
                }
            } catch (error) {
                window.showToast(error.message, 'error');
                console.error(error);
            } finally {
                btn.disabled = false;
                btn.innerHTML = '<i class="ti ti-cloud-upload me-2"></i> Subir Archivo';
            }
        };
    }
    // --- 5. Event Listener para Eliminar Archivos ---
    const fileListContainer = document.getElementById('file-list-container');
    if (fileListContainer) {
        // Remover listener anterior si existía para evitar duplicados
        fileListContainer.replaceWith(fileListContainer.cloneNode(true));
        const newFileListContainer = document.getElementById('file-list-container');
        
        newFileListContainer.addEventListener('click', async (e) => {
            const deleteBtn = e.target.closest('.btn-eliminar-archivo');
            if (!deleteBtn) return;

            const fileId = deleteBtn.getAttribute('data-file-id');
            const formUpload = document.getElementById('upload-form');
            if (!fileId || !formUpload) return;

            if (confirm('¿Estás seguro de que deseas eliminar este archivo? Esta acción no se puede deshacer.')) {
                try {
                    const formData = new FormData(formUpload);
                    const procesoId = formData.get('procesoId');
                    const registroId = formData.get('registroId');

                    const form = document.createElement('form');
                    form.innerHTML = `
                        <input type="hidden" name="procesoId" value="${procesoId}">
                        <input type="hidden" name="registroId" value="${registroId}">
                        <input type="hidden" name="fileId" value="${fileId}">
                    `;

                    await window.callFormDbAPI('eliminarArchivo', form, false);
                    
                    // Refrescar grilla
                    const refreshForm = document.createElement('form');
                    refreshForm.innerHTML = `<input type="hidden" name="procesoId" value="${procesoId}"><input type="hidden" name="registroId" value="${registroId}">`;
                    await window.callFormDbAPI('refreshGridFiles', refreshForm, false, 'file-list-container');
                    
                } catch (err) {
                    console.error('Error al intentar eliminar el archivo:', err);
                    window.showToast('Error al eliminar el archivo.', 'error');
                }
            }
        });
    }
};

window.attachOmniaListeners = window.editarReclamoLogic_index;
