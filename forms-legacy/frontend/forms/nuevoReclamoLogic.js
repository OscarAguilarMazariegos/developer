// frontend/src/js/forms/nuevoReclamoLogic.js
console.log('Script nuevoReclamoLogic.js cargado correctamente.');

window.nuevoReclamoLogic_index = function() {
    console.log('Inicializando listeners de nuevoReclamoLogic_index...');
    let certificadoSelect;
    let coberturaSelect;

    const cobEl = document.getElementById('select-cobertura');
    if (cobEl && !cobEl.tomselect) {
        coberturaSelect = new TomSelect('#select-cobertura', {
            valueField: 'id',
            labelField: 'display_name',
            searchField: ['display_name'],
            options: [],
            create: false,
            placeholder: 'Seleccione una cobertura...',
            onChange: function(value) {
                const sumaAsegurada = document.getElementById('suma-asegurada-origen');
                if (sumaAsegurada) {
                    if (value) {
                        const option = this.options[value];
                        sumaAsegurada.value = option && option.suma ? Number(option.suma).toLocaleString('es-GT', { minimumFractionDigits: 2 }) : '';
                    } else {
                        sumaAsegurada.value = '';
                    }
                }
            }
        });
    } else if (cobEl && cobEl.tomselect) {
        coberturaSelect = cobEl.tomselect;
    }

    const certEl = document.getElementById('buscador-certificado');
    if (certEl && !certEl.tomselect) {
        certificadoSelect = new TomSelect('#buscador-certificado', {
            valueField: 'id',
            labelField: 'display_name',
            searchField: ['display_name'],
            options: [],
            create: false,
            placeholder: 'Seleccione un certificado...',
            onChange: function(value) {
                console.log('Certificado seleccionado:', value);
                
                const sumaAsegurada = document.getElementById('suma-asegurada-origen');
                if (sumaAsegurada) sumaAsegurada.value = '';

                if (coberturaSelect) {
                    coberturaSelect.clearOptions();
                    coberturaSelect.clear();
                    
                    if (!value) {
                        coberturaSelect.disable();
                        return;
                    }

                    // Encontrar poliza actual para ubicar el certificado en el diccionario
                    const polizaSelect = document.getElementById('buscador-poliza');
                    const polizaId = polizaSelect ? (polizaSelect.tomselect ? polizaSelect.tomselect.getValue() : polizaSelect.value) : null;
                    
                    let coberturas = [];
                    if (polizaId) {
                        const formEl = document.getElementById('form-nuevo-reclamo');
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
                        
                        // Autoseleccionar si hay ID válido o si solo hay 1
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
                console.log('Póliza seleccionada:', value);
                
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

                    const formEl = document.getElementById('form-nuevo-reclamo');
                    let certsDict = {};
                    if (formEl && formEl.dataset.certsDict) {
                        try {
                            certsDict = JSON.parse(decodeURIComponent(formEl.dataset.certsDict));
                        } catch(e) {
                            console.error('Error parseando dict de certificados:', e);
                        }
                    }
                    const certs = certsDict[value] || null;
                    
                    if (certs && certs.length > 0) {
                        certificadoSelect.enable();
                        certs.forEach(c => {
                            certificadoSelect.addOption({ id: c.id, display_name: c.label });
                        });
                        
                        const selectedId = certEl.dataset.selected;
                        
                        // Si hay un ID preseleccionado válido, úsalo. Si no, si es un solo certificado (Individual), autoseleccionar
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

    const form = document.getElementById('form-nuevo-reclamo');
    if (form) {
        form.onsubmit = async function(e) {
            e.preventDefault();
            
            // Extraer y limpiar datos
            const formData = new FormData(form);
            const data = Object.fromEntries(formData.entries());

            // Validación: Monto Reclamado no puede exceder Suma Asegurada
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
                let hiddenSuma = form.querySelector('input[name="suma_asegurada_origen"]');
                if (!hiddenSuma) {
                    hiddenSuma = document.createElement('input');
                    hiddenSuma.type = 'hidden';
                    hiddenSuma.name = 'suma_asegurada_origen';
                    form.appendChild(hiddenSuma);
                }
                hiddenSuma.value = sumaAsegurada;
            }

            // Llamada real a la API
            try {
                if (window.callFormDbAPI) {
                    // Se graba el reclamo con 'false' para NO cerrar el diálogo modal
                    await window.callFormDbAPI('InsertReclamos', form, false).then(async result => {
                        if (result) {
                            window.showToast('Reclamo guardado exitosamente', 'success');
                            
                            // El usuario solicitó NO limpiar el formulario para permitir modificaciones
                            // (Se omiten los reset de form y tomselect)
                            
                            // Refrescar el Kanban del Workflow
                            if (window.portalData && window.portalData.rolSeleccionado) {
                                // En lugar de llamar solo a la API, despachamos el evento que recarga visualmente todo el Kanban
                                document.dispatchEvent(new Event('actualizarGrid'));
                            }
                            
                            // 2. Si estamos en la vista de Grilla Nativa (Listado de Reclamos normal)
                            if (document.getElementById('form-search-reclamos') && typeof window.callFormGenAPI === 'function') {
                                window.callFormGenAPI('ListarReclamos');
                            }
                        }
                    });
                } else {
                    console.error('API no disponible para enviar datos.');
                }
            } catch (error) {
                window.showToast('Error al guardar el reclamo.', 'error');
                console.error(error);
            }
        };
    }
};

window.attachOmniaListeners = window.nuevoReclamoLogic_index;
