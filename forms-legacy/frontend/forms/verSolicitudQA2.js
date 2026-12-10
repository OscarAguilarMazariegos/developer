/**
 * Controlador de Frontend: verSolicitudQA2.js
 * Maneja las interacciones del modal visor de auditoría (Tabs, re-auditoría con IA y cambios de estado).
 */

// FUNCIONES GLOBALES DE CONTROL PARA SUSTITUCIÓN DE ARCHIVOS (vN)
window.togglePanelSustituirQA2 = function(targetId, btnEl) {
    let targetPanel = document.getElementById(targetId);
    if (!targetPanel && btnEl) {
        targetPanel = btnEl.closest('.card')?.querySelector('#' + targetId);
    }
    if (!targetPanel) {
        console.error('[QA2] Panel de sustitución no encontrado:', targetId);
        return;
    }

    const isVisible = !targetPanel.classList.contains('d-none') && targetPanel.style.display !== 'none';

    if (!isVisible) {
        targetPanel.classList.remove('d-none');
        targetPanel.style.display = 'block';
        targetPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } else {
        targetPanel.classList.add('d-none');
        targetPanel.style.display = 'none';
        delete targetPanel.dataset.base64;
        delete targetPanel.dataset.filename;
        delete targetPanel.dataset.mimetype;
        delete targetPanel.dataset.filesize;

        const fileInput = targetPanel.querySelector('.input-file-sustituir');
        if (fileInput) fileInput.value = '';

        const infoEl = targetPanel.querySelector('.file-info-sustituir');
        if (infoEl) {
            infoEl.innerHTML = '';
            infoEl.classList.add('d-none');
            infoEl.style.display = 'none';
        }
    }
};

window.procesarArchivoSustitucionQA2 = async function(inputEl) {
    if (!inputEl || !inputEl.files || !inputEl.files[0]) return;
    const file = inputEl.files[0];
    const panel = inputEl.closest('.panel-sustitucion-contenedor');
    const dropzone = inputEl.closest('.dropzone-sustituir');
    const infoEl = dropzone ? dropzone.querySelector('.file-info-sustituir') : panel?.querySelector('.file-info-sustituir');
    const acceptStr = dropzone ? dropzone.getAttribute('data-accept') || '' : '';
    const validExts = acceptStr ? acceptStr.split(',').map(s => s.trim().toLowerCase()) : [];

    const ext = '.' + file.name.split('.').pop().toLowerCase();
    if (validExts.length > 0 && !validExts.includes(ext)) {
        if (typeof showToast === 'function') {
            showToast(`Formato no permitido (${ext}). Formatos aceptados: ${validExts.join(', ')}`, 'warning');
        } else {
            alert(`Formato no permitido (${ext}). Formatos aceptados: ${validExts.join(', ')}`);
        }
        inputEl.value = '';
        return;
    }

    if (infoEl) {
        infoEl.className = 'file-info-sustituir text-primary fw-bold small mt-2';
        infoEl.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span> Procesando archivo...';
        infoEl.classList.remove('d-none');
        infoEl.style.display = 'block';
    }

    try {
        const conv = typeof fileToBase64 === 'function'
            ? await fileToBase64(file)
            : await new Promise((res, rej) => {
                const reader = new FileReader();
                reader.onload = (ev) => res({ mimeType: file.type || 'application/octet-stream', base64Data: ev.target.result.split(',')[1] });
                reader.onerror = rej;
                reader.readAsDataURL(file);
            });

        if (panel) {
            panel.dataset.base64 = conv.base64Data;
            panel.dataset.filename = file.name;
            panel.dataset.mimetype = conv.mimeType;
            panel.dataset.filesize = file.size;
        }

        const sizeMb = (file.size / 1024 / 1024).toFixed(2);
        if (infoEl) {
            infoEl.className = 'file-info-sustituir text-success fw-bold small mt-2';
            infoEl.innerHTML = `<i class="ti ti-check me-1"></i>${file.name} (${sizeMb} MB) cargado y listo`;
            infoEl.classList.remove('d-none');
            infoEl.style.display = 'block';
        }
    } catch (err) {
        console.error('[QA2 Sustituir] Error leyendo archivo:', err);
        if (infoEl) {
            infoEl.className = 'file-info-sustituir text-danger fw-bold small mt-2';
            infoEl.innerHTML = `<i class="ti ti-alert-triangle me-1"></i>Error al procesar archivo`;
            infoEl.style.display = 'block';
        }
    }
};

function initializeVerSolicitudQA2() {
    const rootEl = document.querySelector('.qa2-visor-expediente');
    if (!rootEl) return;
    if (rootEl.dataset.qa2Initialized === 'true') {
        return;
    }
    rootEl.dataset.qa2Initialized = 'true';

    // 1. Manejador para Re-auditar con IA
    const reauditarBtns = document.querySelectorAll('.action-reauditar-qa2');
    reauditarBtns.forEach(btn => {
        btn.addEventListener('click', async (e) => {
            const registroId = btn.getAttribute('data-id');
            if (!registroId) return;

            btn.disabled = true;
            const originalText = btn.innerHTML;
            btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span> Ejecutando Auditoría con Gemini...';

            try {
                const vForm = document.createElement('form');
                const add = (k, v) => { const i = document.createElement('input'); i.name = k; i.value = v; vForm.appendChild(i); };
                add('action', 'reauditar');
                add('registroId', registroId);

                const response = await callFormDbAPI('verSolicitudQA2', vForm, false, 'portal-herramienta-dialog-body');
                console.log('[QA2 Re-auditar] Respuesta:', response);

                showToast('Auditoría completada con éxito.', 'success');

                // Refrescar el grid o recargar la vista
                const refreshBtn = document.getElementById('btn-refresh-grid');
                if (refreshBtn) refreshBtn.click();

            } catch (err) {
                console.error('[QA2 Re-auditar Error]', err);
                showToast(err.message || 'Error al ejecutar auditoría', 'error');
                btn.disabled = false;
                btn.innerHTML = originalText;
            }
        });
    });

    // 2. Manejador para Cambio Manual de Estado
    const estadoBtns = document.querySelectorAll('.btn-cambiar-estado-qa2');
    estadoBtns.forEach(btn => {
        btn.addEventListener('click', async (e) => {
            const registroId = btn.getAttribute('data-id');
            const nuevoEstado = btn.getAttribute('data-estado');
            const accionId = btn.getAttribute('data-accion') || '';
            if (!registroId || !nuevoEstado) return;

            // Si el estado requiere notificación (INCORRECTO o REMISION), abrir pantalla modal de confirmación
            if (nuevoEstado === 'INCORRECTO' || nuevoEstado === 'REMISION') {
                if (typeof window.abrirModalNotificacionQA2 === 'function') {
                    window.abrirModalNotificacionQA2({ registroId, nuevoEstado, accionId });
                    return;
                }
            }

            btn.disabled = true;
            const originalText = btn.innerHTML;
            btn.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span> Actualizando...';

            try {
                const vForm = document.createElement('form');
                const iR = document.createElement('input'); iR.name = 'registroId'; iR.value = registroId; vForm.appendChild(iR);
                const iE = document.createElement('input'); iE.name = 'nuevoEstado'; iE.value = nuevoEstado; vForm.appendChild(iE);
                if (accionId) {
                    const iA = document.createElement('input'); iA.name = 'accionId'; iA.value = accionId; vForm.appendChild(iA);
                }

                const response = await callFormDbAPI('cambiarEstadoQA2', vForm, false);
                const resData = response?.data || {};

                if (resData.success) {
                    showToast(`Estado actualizado a ${nuevoEstado}.`, 'success');
                    const modalEl = document.getElementById('portal-herramienta-dialog');
                    if (modalEl) {
                        const modalInstance = bootstrap.Modal.getInstance(modalEl);
                        if (modalInstance) modalInstance.hide();
                    }
                    const refreshBtn = document.getElementById('btn-refresh-grid');
                    if (refreshBtn) refreshBtn.click();
                } else {
                    throw new Error(resData.message || 'Error al cambiar estado.');
                }
            } catch (err) {
                console.error('[QA2 Cambiar Estado Error]', err);
                showToast(err.message || 'Error al cambiar estado', 'error');
                btn.disabled = false;
                btn.innerHTML = originalText;
            }
        });
    });

    // 3. Manejador para Guardar Cambios de Metadatos y Gestión Reactiva de Catálogos
    const formUpdate = document.getElementById('form-actualizar-datos-qa2');
    if (formUpdate) {
        // Gestión reactiva de catálogos en el formulario de edición
        let editMetaData = { unidades: [], usuarios: [] };
        const editMetaScript = document.getElementById('edit-qa2-meta-data');
        if (editMetaScript) {
            try {
                editMetaData = JSON.parse(editMetaScript.textContent);
            } catch (e) {
                console.error('[QA2 Edit] Error parseando edit-qa2-meta-data:', e);
            }
        }

        const areaSelect = formUpdate.querySelector('#edit-qa2-area');
        const areaCodigoInput = formUpdate.querySelector('#edit-qa2-area-codigo');
        const areaNombreInput = formUpdate.querySelector('#edit-qa2-area-nombre');
        const ramoInput = formUpdate.querySelector('#edit-qa2-ramo');

        const unidadSelect = formUpdate.querySelector('#edit-qa2-unidad');
        const unidadCodigoInput = formUpdate.querySelector('#edit-qa2-unidad-codigo');
        const unidadNombreInput = formUpdate.querySelector('#edit-qa2-unidad-nombre');

        const ejecutivoSelect = formUpdate.querySelector('#edit-qa2-ejecutivo');
        const ejecutivoNombreInput = formUpdate.querySelector('#edit-qa2-ejecutivo-nombre');
        const ejecutivoEmailInput = formUpdate.querySelector('#edit-qa2-ejecutivo-email');

        // Sincronizar Área
        if (areaSelect) {
            const syncEditArea = () => {
                const opt = areaSelect.options[areaSelect.selectedIndex];
                if (opt) {
                    const cod = opt.getAttribute('data-codigo') || '';
                    const nom = opt.getAttribute('data-nombre') || opt.text || '';
                    if (areaCodigoInput) areaCodigoInput.value = cod;
                    if (areaNombreInput) areaNombreInput.value = nom;
                    if (ramoInput) ramoInput.value = nom;
                }
            };
            areaSelect.addEventListener('change', syncEditArea);
            syncEditArea();
        }

        // Sincronizar Ejecutivo
        const syncEditEjecutivo = () => {
            if (!ejecutivoSelect) return;
            const opt = ejecutivoSelect.options[ejecutivoSelect.selectedIndex];
            if (opt && opt.value) {
                if (ejecutivoNombreInput) ejecutivoNombreInput.value = opt.getAttribute('data-nombre') || '';
                if (ejecutivoEmailInput) ejecutivoEmailInput.value = opt.getAttribute('data-email') || '';
            } else {
                if (ejecutivoNombreInput) ejecutivoNombreInput.value = '';
                if (ejecutivoEmailInput) ejecutivoEmailInput.value = '';
            }
        };

        if (ejecutivoSelect) {
            ejecutivoSelect.addEventListener('change', syncEditEjecutivo);
            syncEditEjecutivo();
        }

        // Filtrar ejecutivos al cambiar Unidad Comercial
        if (unidadSelect) {
            unidadSelect.addEventListener('change', () => {
                const optU = unidadSelect.options[unidadSelect.selectedIndex];
                if (optU) {
                    if (unidadCodigoInput) unidadCodigoInput.value = optU.getAttribute('data-codigo') || '';
                    if (unidadNombreInput) unidadNombreInput.value = optU.getAttribute('data-nombre') || '';
                }

                const unidadId = unidadSelect.value;
                if (!ejecutivoSelect) return;

                ejecutivoSelect.innerHTML = '<option value="">-- Seleccionar Ejecutivo Asignado --</option>';

                let usuariosFiltrados = editMetaData.usuarios || [];
                if (unidadId) {
                    const unidadEncontrada = (editMetaData.unidades || []).find(u => (u._id || '').toString() === unidadId.toString());
                    if (unidadEncontrada && Array.isArray(unidadEncontrada.integrantes) && unidadEncontrada.integrantes.length > 0) {
                        const memberIds = unidadEncontrada.integrantes.map(i => {
                            if (typeof i.usuario === 'object' && i.usuario) return (i.usuario._id || i.usuario).toString();
                            return (i.usuario || '').toString();
                        });
                        usuariosFiltrados = (editMetaData.usuarios || []).filter(usr => memberIds.includes((usr._id || '').toString()));
                    }
                }

                usuariosFiltrados.forEach(usr => {
                    const opt = document.createElement('option');
                    opt.value = usr._id;
                    opt.setAttribute('data-nombre', usr.nombre || usr.username || '');
                    opt.setAttribute('data-email', usr.email || '');
                    opt.textContent = `${usr.nombre || usr.username} <${usr.email || 'sin email'}>`;
                    ejecutivoSelect.appendChild(opt);
                });

                syncEditEjecutivo();
            });
        }

        formUpdate.addEventListener('submit', async (e) => {
            e.preventDefault();
            const btnSave = formUpdate.querySelector('.action-save-update-qa2');
            btnSave.disabled = true;
            const originalText = btnSave.innerHTML;
            btnSave.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span> Guardando...';

            try {
                const response = await callFormDbAPI('verSolicitudQA2', formUpdate, false);
                const resData = response?.data || {};

                if (resData.success) {
                    showToast('Datos actualizados con éxito.', 'success');
                    const modalEl = document.getElementById('portal-herramienta-dialog');
                    if (modalEl) {
                        const modalInstance = bootstrap.Modal.getInstance(modalEl);
                        if (modalInstance) modalInstance.hide();
                    }
                    const refreshBtn = document.getElementById('btn-refresh-grid');
                    if (refreshBtn) refreshBtn.click();
                } else {
                    throw new Error(resData.message || 'Error al actualizar.');
                }
            } catch (err) {
                console.error('[QA2 Update Error]', err);
                showToast(err.message || 'Error al actualizar', 'error');
                btnSave.disabled = false;
                btnSave.innerHTML = originalText;
            }
        });
    }

    // 4. Manejador para Desplegar/Ocultar Paneles de Sustitución
    const toggleSustituirBtns = document.querySelectorAll('.btn-toggle-panel-sustituir');
    toggleSustituirBtns.forEach(btn => {
        btn.addEventListener('click', (e) => {
            const targetId = btn.getAttribute('data-target');
            if (targetId && typeof window.togglePanelSustituirQA2 === 'function') {
                window.togglePanelSustituirQA2(targetId, btn);
            }
        });
    });

    // 5. Manejador para Botón Cancelar en Paneles de Sustitución
    const cancelarSustituirBtns = document.querySelectorAll('.btn-cancelar-sustituir');
    cancelarSustituirBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const targetId = btn.getAttribute('data-target');
            if (targetId && typeof window.togglePanelSustituirQA2 === 'function') {
                window.togglePanelSustituirQA2(targetId, btn);
            }
        });
    });

    // 6. Manejador para Zonas de Arrastre / Selección de Archivo en Sustitución
    const dropzonesSustituir = document.querySelectorAll('.dropzone-sustituir');
    dropzonesSustituir.forEach(dropzone => {
        const panel = dropzone.closest('.panel-sustitucion-contenedor');
        const input = dropzone.querySelector('.input-file-sustituir');
        const infoEl = dropzone.querySelector('.file-info-sustituir');
        const acceptStr = dropzone.getAttribute('data-accept') || '';
        const validExts = acceptStr.split(',').map(s => s.trim().toLowerCase());

        if (!panel || !input) return;

        dropzone.addEventListener('click', (e) => {
            if (e.target !== input) input.click();
        });

        const procesarArchivo = async (file) => {
            if (!file) return;
            const ext = '.' + file.name.split('.').pop().toLowerCase();
            if (validExts.length > 0 && !validExts.includes(ext)) {
                if (typeof showToast === 'function') {
                    showToast(`Formato no permitido. Formatos aceptados: ${validExts.join(', ')}`, 'warning');
                } else {
                    alert(`Formato no permitido. Formatos aceptados: ${validExts.join(', ')}`);
                }
                return;
            }

            if (infoEl) {
                infoEl.className = 'file-info-sustituir text-primary fw-bold small mt-2';
                infoEl.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span> Procesando archivo...';
                infoEl.classList.remove('d-none');
            }

            try {
                const conv = typeof fileToBase64 === 'function'
                    ? await fileToBase64(file)
                    : await new Promise((res, rej) => {
                        const reader = new FileReader();
                        reader.onload = (ev) => res({ mimeType: file.type || 'application/octet-stream', base64Data: ev.target.result.split(',')[1] });
                        reader.onerror = rej;
                        reader.readAsDataURL(file);
                    });

                panel.dataset.base64 = conv.base64Data;
                panel.dataset.filename = file.name;
                panel.dataset.mimetype = conv.mimeType;
                panel.dataset.filesize = file.size;

                const sizeMb = (file.size / 1024 / 1024).toFixed(2);
                if (infoEl) {
                    infoEl.className = 'file-info-sustituir text-success fw-bold small mt-2';
                    infoEl.innerHTML = `<i class="ti ti-check me-1"></i>${file.name} (${sizeMb} MB) listo`;
                    infoEl.classList.remove('d-none');
                }
            } catch (err) {
                console.error('[QA2 Sustituir] Error leyendo archivo:', err);
                if (infoEl) {
                    infoEl.className = 'file-info-sustituir text-danger fw-bold small mt-2';
                    infoEl.innerHTML = `<i class="ti ti-alert-triangle me-1"></i>Error al leer archivo`;
                }
            }
        };

        input.addEventListener('change', (e) => {
            if (e.target.files && e.target.files[0]) {
                procesarArchivo(e.target.files[0]);
            }
        });

        ['dragenter', 'dragover'].forEach(evName => {
            dropzone.addEventListener(evName, (e) => {
                e.preventDefault();
                e.stopPropagation();
                dropzone.style.borderColor = '#0056b3';
                dropzone.style.backgroundColor = '#e8f4fd';
            });
        });

        ['dragleave', 'drop'].forEach(evName => {
            dropzone.addEventListener(evName, (e) => {
                e.preventDefault();
                e.stopPropagation();
                dropzone.style.backgroundColor = '#ffffff';
            });
        });

        dropzone.addEventListener('drop', (e) => {
            const dt = e.dataTransfer;
            if (dt && dt.files && dt.files[0]) {
                procesarArchivo(dt.files[0]);
            }
        });
    });

    // 7. Manejador para Botón de Explorar Archivo dentro de Dropzone
    const explorarBtns = document.querySelectorAll('.btn-explorar-archivo');
    explorarBtns.forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const panel = btn.closest('.panel-sustitucion-contenedor');
            const fileInput = panel?.querySelector('.input-file-sustituir');
            if (fileInput) fileInput.click();
        });
    });

    // 8. Manejador para Botón Unificado 'Iniciar Re-Auditoría con IA y Guardar' (Pestaña 2)
    const btnIniciarReauditoria = document.querySelector('.btn-iniciar-reauditoria-qa2');
    if (btnIniciarReauditoria) {
        btnIniciarReauditoria.addEventListener('click', async () => {
            const registroId = btnIniciarReauditoria.getAttribute('data-id');
            if (!registroId) return;

            // Recopilar todos los paneles que tengan archivo cargado
            const panels = document.querySelectorAll('.panel-sustitucion-contenedor');
            const docsParaSubir = [];

            panels.forEach(p => {
                const dropzone = p.querySelector('.dropzone-sustituir');
                const rol = dropzone?.getAttribute('data-rol') || p.id.replace('panel-sustituir-', '');
                const base64 = p.dataset.base64;
                const filename = p.dataset.filename;
                const mimetype = p.dataset.mimetype;
                const motivoInput = p.querySelector('.input-motivo-sustituir');
                const motivo = motivoInput ? motivoInput.value.trim() : '';

                if (base64 && filename) {
                    docsParaSubir.push({
                        tipo_documento_rol: rol,
                        archivo_nombre: filename,
                        archivo_mimetype: mimetype || 'application/octet-stream',
                        archivo_base64Data: base64,
                        motivo: motivo
                    });
                }
            });

            if (docsParaSubir.length === 0) {
                if (typeof showToast === 'function') {
                    showToast('Debe seleccionar o arrastrar al menos un archivo antes de iniciar la re-auditoría.', 'warning');
                } else {
                    alert('Debe seleccionar o arrastrar al menos un archivo antes de iniciar la re-auditoría.');
                }
                return;
            }

            btnIniciarReauditoria.disabled = true;
            const originalHtml = btnIniciarReauditoria.innerHTML;
            btnIniciarReauditoria.innerHTML = `<span class="spinner-border spinner-border-sm me-2"></span> Guardando ${docsParaSubir.length} versión(es) y Auditando con IA...`;

            try {
                const vForm = document.createElement('form');
                const addField = (n, v) => {
                    const inp = document.createElement('input');
                    inp.name = n; inp.value = v;
                    vForm.appendChild(inp);
                };

                addField('action', 'sustituir_documento');
                addField('registroId', registroId);
                addField('documentos', JSON.stringify(docsParaSubir));
                addField('reauditar', 'true');

                const response = await callFormDbAPI('verSolicitudQA2', vForm, false, 'portal-herramienta-dialog-body');
                console.log('[QA2 Re-Auditoría Exitosa]', response);

                if (typeof showToast === 'function') {
                    showToast(`Nueva(s) versión(es) guardada(s) y re-auditoría completada exitosamente.`, 'success');
                }

                // Refrescar el grid/kanban de fondo
                const refreshBtn = document.getElementById('btn-refresh-grid');
                if (refreshBtn) refreshBtn.click();

            } catch (err) {
                console.error('[QA2 Re-Auditoría Error]', err);
                if (typeof showToast === 'function') {
                    showToast(err.message || 'Error al guardar y re-auditar.', 'error');
                } else {
                    alert(err.message || 'Error al guardar y re-auditar.');
                }
                btnIniciarReauditoria.disabled = false;
                btnIniciarReauditoria.innerHTML = originalHtml;
            }
        });
    }

    // 9. Manejador para Botón Cancelar del Modal (Pestaña 2)
    const btnCancelarModal = document.querySelector('.btn-cancelar-modal-qa2');
    if (btnCancelarModal) {
        btnCancelarModal.addEventListener('click', () => {
            if (window.portalData?.herramientaDialog) {
                window.portalData.herramientaDialog.hide();
            }
            const modalEl = document.getElementById('portal-herramienta-dialog');
            if (modalEl) {
                const inst = bootstrap.Modal.getInstance(modalEl);
                if (inst) inst.hide();
            }
        });
    }

    // Compatibilidad adicional para botones individuales legacy si existieran
    const guardarSustituirBtns = document.querySelectorAll('.btn-guardar-sustituir');
    guardarSustituirBtns.forEach(btn => {
        btn.addEventListener('click', async () => {
            if (btnIniciarReauditoria) {
                btnIniciarReauditoria.click();
            }
        });
    });
}

// Inicialización automática e integración con Omnia Loader
window.verSolicitudQA2_index = initializeVerSolicitudQA2;
initializeVerSolicitudQA2();

/**
 * Modal Reutilizable de Notificación de Control de Calidad (wf_qa2).
 * Permite al usuario de Control de Calidad revisar el destinatario (ejecutivo asignado),
 * consultar el dictamen físico adjunto y decidir si enviar correo o solo cambiar estado.
 * Diseñado conforme a los requerimientos del Sr. Ramón Palomo para ser reutilizable en otras etapas.
 */
window.abrirModalNotificacionQA2 = async function({ registroId, nuevoEstado, accionId, onSuccess } = {}) {
    if (!registroId) {
        console.warn('[abrirModalNotificacionQA2] registroId es requerido.');
        return;
    }

    try {
        // 1. Consultar metadatos de la solicitud y del ejecutivo asignado
        const formReq = document.createElement('form');
        const iR = document.createElement('input'); iR.name = 'registroId'; iR.value = registroId; formReq.appendChild(iR);

        const res = await callFormDbAPI('obtenerDatosNotificacionQA2', formReq, false);
        const raw = res?.data || {};
        const data = (raw.data && typeof raw.data === 'object' && !Array.isArray(raw.data)) ? raw.data : raw;

        const solicitudRef = data.solicitud_ref || 'Sin Referencia';
        const area = data.area_nombre || data.ramo || 'General';
        const aseguradora = data.aseguradora || 'No identificada';
        const unidad = data.unidad_comercial_nombre || 'No asignada';
        const ejecutivoNombre = data.ejecutivo_asignado_nombre || 'No asignado';
        const ejecutivoEmail = (data.ejecutivo_asignado_email || '').trim();
        const tieneCorreo = !!data.tiene_correo;

        // Regla: Si el ejecutivo no tiene correo configurado, NO debe salir la pantalla de envío de correo.
        // Se notifica con mensaje en pantalla y se actualiza el estado directamente sin correo.
        if (!tieneCorreo) {
            const mensajeSinCorreo = 'No se va a enviar correo porque el ejecutivo no tiene definido la dirección de correo electrónica.';
            
            if (nuevoEstado) {
                const vForm = document.createElement('form');
                const add = (k, v) => { const i = document.createElement('input'); i.name = k; i.value = v; vForm.appendChild(i); };
                add('registroId', registroId);
                add('nuevoEstado', nuevoEstado);
                if (accionId) add('accionId', accionId);
                add('enviarCorreo', 'false');
                add('motivo', 'Cambio de estado sin notificación: Ejecutivo sin correo electrónico');

                const resp = await callFormDbAPI('cambiarEstadoQA2', vForm, false);

                const mainModal = document.getElementById('portal-herramienta-dialog');
                if (mainModal) {
                    const mInst = bootstrap.Modal.getInstance(mainModal);
                    if (mInst) mInst.hide();
                }
                const refreshBtn = document.getElementById('btn-refresh-grid');
                if (refreshBtn) refreshBtn.click();

                if (typeof onSuccess === 'function') onSuccess(resp);
            }

            if (typeof showToast === 'function') {
                showToast(mensajeSinCorreo, 'warning', 7000);
            } else if (typeof window.showToast === 'function') {
                window.showToast(mensajeSinCorreo, 'warning', 7000);
            }

            alert(`⚠️ Control de Calidad:\n\n${mensajeSinCorreo}${nuevoEstado ? `\n\nEl estado se ha actualizado a: ${nuevoEstado}` : ''}`);
            return;
        }

        const dictamen = data.dictamen || null;
        const caratula = data.caratula || null;
        const poliza = data.poliza || null;
        const flota = data.flota || null;
        const metricas = data.qa_metricas || {};

        // 2. Parámetros visuales, semánticos y mensaje sugerido según el estado destino
        const esIncorrecto = nuevoEstado === 'INCORRECTO';
        const esRemision = nuevoEstado === 'REMISION';

        let tituloModal = 'Despacho de Notificación de Control de Calidad';
        let bgHeader = '#0284c7';
        let iconoHeader = 'ti-mail';
        let instruccionTexto = 'Se notificará al ejecutivo asignado con el dictamen técnico de auditoría, la carátula y la flota.';

        let mensajeSugerido = '';
        if (esIncorrecto) {
            tituloModal = '🔴 Control de Calidad: Validación con Cliente';
            bgHeader = '#dc2626';
            iconoHeader = 'ti-user-exclamation';
            instruccionTexto = 'Se notificará al Ejecutivo Asignado para que valide con el <b>Cliente</b> si las diferencias encontradas en la póliza fueron pactadas o autorizadas.';
            mensajeSugerido = `Estimado(a) ejecutivo(a):\n\nFavor revisar el dictamen de auditoría adjunto y realizar las validaciones o correcciones con el Cliente.\n\nSe adjuntan la carátula de solicitud y el detalle de flota para el cotejo correspondiente. Por favor verificar si las condiciones emitidas en la póliza fueron aceptadas o si procede el rechazo formal.`;
        } else if (esRemision) {
            tituloModal = '🟠 Control de Calidad: Remisión a Aseguradora';
            bgHeader = '#ea580c';
            iconoHeader = 'ti-building';
            instruccionTexto = `Se notificará al Ejecutivo Asignado para que gestione con la <b>Aseguradora (${aseguradora})</b> la rectificación de la póliza o emisión del endoso respectivo.`;
            mensajeSugerido = `Estimado(a) ejecutivo(a):\n\nFavor revisar el dictamen de auditoría adjunto y realizar las gestiones y validaciones con la Aseguradora (${aseguradora}).\n\nSe adjuntan la carátula de solicitud y el detalle de flota para tramitar las correcciones pertinentes o la emisión del endoso de enmienda respectivo.`;
        } else {
            mensajeSugerido = `Estimado(a) ejecutivo(a):\n\nFavor revisar el dictamen de auditoría y documentos adjuntos correspondientes a la solicitud ${solicitudRef} para las validaciones y gestiones correspondientes.`;
        }

        // 3. Crear o reutilizar el contenedor del modal
        let modalEl = document.getElementById('modalNotificacionQA2');
        if (!modalEl) {
            modalEl = document.createElement('div');
            modalEl.id = 'modalNotificacionQA2';
            modalEl.className = 'modal fade';
            modalEl.tabIndex = -1;
            modalEl.setAttribute('aria-hidden', 'true');
            modalEl.setAttribute('data-bs-backdrop', 'static');
            document.body.appendChild(modalEl);
        }

        modalEl.innerHTML = `
            <div class="modal-dialog modal-dialog-centered modal-lg">
                <div class="modal-content shadow-lg border-0" style="border-radius: 12px; overflow: hidden;">
                    <div class="modal-header py-3 px-4 text-white" style="background-color: ${bgHeader};">
                        <h5 class="modal-title fw-bold mb-0 fs-3">
                            <i class="ti ${iconoHeader} me-2"></i> ${tituloModal}
                        </h5>
                        <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal" aria-label="Close"></button>
                    </div>
                    <div class="modal-body p-4 bg-light">
                        <!-- Instrucción operativa -->
                        <div class="alert alert-info border-0 shadow-sm text-start mb-3" style="background-color: #e0f2fe; color: #0369a1;">
                            <div class="fs-4 fw-normal text-start">
                                <i class="ti ti-info-circle me-1 fs-3"></i> ${instruccionTexto}
                            </div>
                        </div>

                        <!-- Resumen del Expediente -->
                        <div class="p-2 mb-3 bg-white rounded border d-flex flex-wrap justify-content-between align-items-center gap-2" style="font-size: 0.8rem;">
                            <span><b>Ref:</b> <span class="text-primary fw-bold">${solicitudRef}</span></span>
                            <span><b>Área:</b> ${area}</span>
                            <span><b>Unidad:</b> ${unidad}</span>
                            <span><b>Aseguradora:</b> <span class="badge bg-purple-lt">${aseguradora}</span></span>
                        </div>

                        <!-- Ficha de Destinatario (Ejecutivo Asignado) -->
                        <div class="card mb-3 border shadow-sm">
                            <div class="card-header bg-white py-2 px-3 d-flex align-items-center justify-content-between">
                                <span class="fw-bold text-dark"><i class="ti ti-user me-1 text-primary"></i> Ejecutivo Asignado (Destinatario)</span>
                                ${tieneCorreo 
                                    ? `<span class="badge bg-success-lt"><i class="ti ti-check me-1"></i>Correo Habilitado</span>`
                                    : `<span class="badge bg-danger text-white"><i class="ti ti-alert-triangle me-1"></i>Sin Correo Asociado</span>`
                                }
                            </div>
                            <div class="card-body p-3">
                                <div class="row g-2 align-items-center">
                                    <div class="col-sm-6">
                                        <small class="text-muted d-block" style="font-size: 0.75rem;">NOMBRE COMPLETO:</small>
                                        <b class="text-dark fs-3">${ejecutivoNombre}</b>
                                    </div>
                                    <div class="col-sm-6">
                                        <small class="text-muted d-block" style="font-size: 0.75rem;">CORREO ELECTRÓNICO:</small>
                                        ${tieneCorreo 
                                            ? `<span class="badge bg-azure-lt fs-3 text-truncate" style="max-width: 100%;"><i class="ti ti-mail me-1"></i>${ejecutivoEmail}</span>`
                                            : `<span class="text-danger fw-bold"><i class="ti ti-x me-1"></i>No tiene correo configurado en el sistema</span>`
                                        }
                                    </div>
                                </div>
                                ${!tieneCorreo ? `
                                    <div class="alert alert-danger py-2 px-3 mt-3 mb-0 small border-danger">
                                        <i class="ti ti-alert-triangle me-1"></i> <b>Regla de Control:</b> Esta solicitud no tiene correo asociado para el ejecutivo asignado. <u>No se podrá enviar correo</u>. Puede optar por actualizar únicamente el estado.
                                    </div>
                                ` : ''}
                            </div>
                        </div>

                        <!-- Ficha de Documentos Adjuntos al Correo (Dictamen, Carátula y Flota) -->
                        <div class="card mb-3 border shadow-sm">
                            <div class="card-header bg-white py-2 px-3 d-flex align-items-center justify-content-between">
                                <span class="fw-bold text-dark"><i class="ti ti-paperclip me-1 text-primary"></i> Documentos Adjuntos al Correo (Expediente Completo)</span>
                                <span class="badge bg-blue-lt">Se adjuntan al ejecutivo</span>
                            </div>
                            <div class="card-body p-2 d-flex flex-column gap-2">
                                <!-- 1. Dictamen de Auditoría IA -->
                                <div class="d-flex align-items-center justify-content-between p-2 bg-white rounded border">
                                    <div class="d-flex align-items-center gap-2">
                                        <i class="ti ti-file-analytics fs-1 text-primary"></i>
                                        <div>
                                            <b class="text-dark d-block" style="font-size: 0.85rem;">${dictamen ? dictamen.nombre : 'Dictamen de Auditoría IA'}</b>
                                            <small class="text-muted" style="font-size: 0.73rem;">
                                                ${dictamen ? `<span class="badge bg-secondary-subtle text-secondary me-1">v${dictamen.version || 1}</span>` : ''}
                                                Discrepancias: <b>${metricas.discrepancias !== undefined ? metricas.discrepancias : 0} ❌</b> • Alertas: <b>${metricas.alertas !== undefined ? metricas.alertas : 0} ⚠️</b>
                                            </small>
                                        </div>
                                    </div>
                                    ${dictamen && dictamen.ruta ? `
                                        <a href="${dictamen.ruta}" target="_blank" class="btn btn-sm btn-outline-primary fw-bold" style="font-size: 0.75rem;" title="Previsualizar informe">
                                            <i class="ti ti-eye me-1"></i> Ver Dictamen
                                        </a>
                                    ` : '<span class="badge bg-secondary-lt">Adjunto por Sistema</span>'}
                                </div>

                                <!-- 2. Carátula de Solicitud (Slip) -->
                                <div class="d-flex align-items-center justify-content-between p-2 bg-white rounded border">
                                    <div class="d-flex align-items-center gap-2">
                                        <i class="ti ti-file-certificate fs-1 text-success"></i>
                                        <div>
                                            <b class="text-dark d-block" style="font-size: 0.85rem;">Carátula de Solicitud (Slip)</b>
                                            <small class="text-muted" style="font-size: 0.73rem;">
                                                ${caratula ? (caratula.nombre || caratula.diskName || 'Slip de solicitud Conseguros') : 'Slip de condiciones pactadas'}
                                            </small>
                                        </div>
                                    </div>
                                    ${caratula && caratula.ruta ? `
                                        <a href="${caratula.ruta}" target="_blank" class="btn btn-sm btn-outline-success fw-bold" style="font-size: 0.75rem;" title="Ver Carátula">
                                            <i class="ti ti-eye me-1"></i> Ver Carátula
                                        </a>
                                    ` : '<span class="badge bg-success-lt">Adjunto Automático</span>'}
                                </div>

                                <!-- 3. Póliza Oficial Emitida -->
                                <div class="d-flex align-items-center justify-content-between p-2 bg-white rounded border">
                                    <div class="d-flex align-items-center gap-2">
                                        <i class="ti ti-file-check fs-1 text-danger"></i>
                                        <div>
                                            <b class="text-dark d-block" style="font-size: 0.85rem;">Póliza Oficial Emitida</b>
                                            <small class="text-muted" style="font-size: 0.73rem;">
                                                ${poliza ? (poliza.nombre || poliza.diskName || 'Póliza emitida por aseguradora') : 'Póliza oficial recibida'}
                                            </small>
                                        </div>
                                    </div>
                                    ${poliza && poliza.ruta ? `
                                        <a href="${poliza.ruta}" target="_blank" class="btn btn-sm btn-outline-danger fw-bold" style="font-size: 0.75rem;" title="Ver Póliza">
                                            <i class="ti ti-eye me-1"></i> Ver Póliza
                                        </a>
                                    ` : '<span class="badge bg-danger-lt">Adjunto Automático</span>'}
                                </div>

                                <!-- 3. Detalle de Flota / Censo -->
                                <div class="d-flex align-items-center justify-content-between p-2 bg-white rounded border">
                                    <div class="d-flex align-items-center gap-2">
                                        <i class="ti ti-car fs-1 text-azure"></i>
                                        <div>
                                            <b class="text-dark d-block" style="font-size: 0.85rem;">Detalle de Flota / Censo</b>
                                            <small class="text-muted" style="font-size: 0.73rem;">
                                                ${flota ? (flota.nombre || flota.diskName || 'Censo de unidades / ítems') : (area.toLowerCase().includes('auto') ? 'Censo de vehículos del expediente' : 'Listado de ítems / censo')}
                                            </small>
                                        </div>
                                    </div>
                                    ${flota && flota.ruta ? `
                                        <a href="${flota.ruta}" target="_blank" class="btn btn-sm btn-outline-azure fw-bold" style="font-size: 0.75rem;" title="Ver Flota">
                                            <i class="ti ti-eye me-1"></i> Ver Flota
                                        </a>
                                    ` : '<span class="badge bg-azure-lt">Adjunto Automático</span>'}
                                </div>
                            </div>
                        </div>

                        <!-- Mensaje / Instrucción Automática para el Ejecutivo (Modificable por Control de Calidad) -->
                        <div class="mb-1">
                            <label class="form-label fw-bold text-dark small mb-1 d-flex justify-content-between align-items-center">
                                <span><i class="ti ti-message-dots me-1 text-primary"></i> Mensaje para el Ejecutivo Asignado:</span>
                                <span class="badge bg-secondary-lt fw-normal" style="font-size: 0.72rem;">Editable por Control de Calidad</span>
                            </label>
                            <textarea class="form-control" id="txt-motivo-notificacion-qa2" rows="4" style="font-size: 0.85rem; line-height: 1.45;">${mensajeSugerido}</textarea>
                            <small class="text-muted d-block mt-1" style="font-size: 0.75rem;">
                                <i class="ti ti-info-circle me-1"></i> Este mensaje se incluirá en el cuerpo del correo. Puede modificarlo o complementar el texto según el criterio de Control de Calidad antes de enviar.
                            </small>
                        </div>
                    </div>
                    <div class="modal-footer bg-white py-3 px-4 border-top d-flex justify-content-between align-items-center">
                        <button type="button" class="btn btn-secondary px-3 fw-bold" data-bs-dismiss="modal">
                            Cancelar
                        </button>
                        <div class="d-flex gap-2">
                            ${nuevoEstado ? `
                                <button type="button" class="btn btn-outline-secondary fw-bold" id="btn-solo-cambiar-estado-qa2">
                                    <i class="ti ti-arrow-right me-1"></i> Solo Cambiar Estado (Sin Correo)
                                </button>
                            ` : ''}
                            <button type="button" class="btn ${bgHeader === '#dc2626' ? 'btn-danger' : 'btn-primary'} px-4 fw-bold shadow-sm" id="btn-despachar-correo-qa2" ${!tieneCorreo ? 'disabled title="No habilitado porque no tiene correo asociado"' : ''}>
                                <i class="ti ti-send me-1"></i> ${nuevoEstado ? 'Enviar Correo y Cambiar Estado' : 'Enviar Correo'}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;

        const bsModal = new bootstrap.Modal(modalEl);

        // Handler: Solo Cambiar Estado (Sin Correo)
        const btnSoloEstado = modalEl.querySelector('#btn-solo-cambiar-estado-qa2');
        if (btnSoloEstado) {
            btnSoloEstado.addEventListener('click', async () => {
                btnSoloEstado.disabled = true;
                btnSoloEstado.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span> Actualizando...';
                try {
                    const motivo = modalEl.querySelector('#txt-motivo-notificacion-qa2')?.value || '';
                    const vForm = document.createElement('form');
                    const add = (k, v) => { const i = document.createElement('input'); i.name = k; i.value = v; vForm.appendChild(i); };
                    add('registroId', registroId);
                    add('nuevoEstado', nuevoEstado);
                    if (accionId) add('accionId', accionId);
                    add('enviarCorreo', 'false');
                    if (motivo) add('motivo', motivo);

                    const resp = await callFormDbAPI('cambiarEstadoQA2', vForm, false);
                    bsModal.hide();

                    if (typeof showToast === 'function') {
                        showToast(`Estado actualizado a ${nuevoEstado} (sin notificación por correo).`, 'success');
                    }

                    const mainModal = document.getElementById('portal-herramienta-dialog');
                    if (mainModal) {
                        const mInst = bootstrap.Modal.getInstance(mainModal);
                        if (mInst) mInst.hide();
                    }
                    const refreshBtn = document.getElementById('btn-refresh-grid');
                    if (refreshBtn) refreshBtn.click();

                    if (typeof onSuccess === 'function') onSuccess(resp);
                } catch (e) {
                    alert(e.message || 'Error al cambiar estado');
                    btnSoloEstado.disabled = false;
                    btnSoloEstado.innerHTML = '<i class="ti ti-arrow-right me-1"></i> Solo Cambiar Estado (Sin Correo)';
                }
            });
        }

        // Handler: Enviar Correo (y Cambiar Estado si aplica)
        const btnEnviar = modalEl.querySelector('#btn-despachar-correo-qa2');
        if (btnEnviar) {
            btnEnviar.addEventListener('click', async () => {
                if (!tieneCorreo) return;
                btnEnviar.disabled = true;
                btnEnviar.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span> Despachando Correo...';

                try {
                    const motivo = modalEl.querySelector('#txt-motivo-notificacion-qa2')?.value || '';
                    const vForm = document.createElement('form');
                    const add = (k, v) => { const i = document.createElement('input'); i.name = k; i.value = v; vForm.appendChild(i); };
                    add('registroId', registroId);
                    if (motivo) add('motivo', motivo);

                    let resp;
                    if (nuevoEstado) {
                        add('nuevoEstado', nuevoEstado);
                        if (accionId) add('accionId', accionId);
                        add('enviarCorreo', 'true');
                        resp = await callFormDbAPI('cambiarEstadoQA2', vForm, false);
                    } else {
                        resp = await callFormDbAPI('notificarQA2', vForm, false);
                    }

                    bsModal.hide();

                    if (typeof showToast === 'function') {
                        showToast('Correo despachado exitosamente al ejecutivo asignado con el dictamen adjunto.', 'success');
                    }

                    const mainModal = document.getElementById('portal-herramienta-dialog');
                    if (mainModal) {
                        const mInst = bootstrap.Modal.getInstance(mainModal);
                        if (mInst) mInst.hide();
                    }
                    const refreshBtn = document.getElementById('btn-refresh-grid');
                    if (refreshBtn) refreshBtn.click();

                    if (typeof onSuccess === 'function') onSuccess(resp);
                } catch (e) {
                    alert(e.message || 'Error al despachar correo');
                    btnEnviar.disabled = false;
                    btnEnviar.innerHTML = '<i class="ti ti-send me-1"></i> Reintentar Envío';
                }
            });
        }

        bsModal.show();

    } catch (err) {
        console.error('[abrirModalNotificacionQA2 Error]', err);
        alert(err.message || 'Error al preparar la pantalla de notificación');
    }
};
