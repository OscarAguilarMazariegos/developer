/**
 * Controlador de Frontend: nuevaSolicitudQA2.js
 * Gestiona el modal tri-documental (Carátula Solicitud, Flota/Censo, Póliza Emitida)
 * y la codificación asíncrona a Base64 con fileToBase64.
 */

function initializeNuevaSolicitudQA2() {
    const form = document.getElementById('form-nueva-solicitud-qa2');
    if (!form) return;
    if (form.dataset.qa2Initialized === 'true') {
        return;
    }
    form.dataset.qa2Initialized = 'true';

    // Almacén de archivos procesados a Base64
    const archivosCargados = {
        caratula_solicitud: null,
        detalle_flota: null,
        poliza_emitida: null
    };

    // -------------------------------------------------------------
    // GESTIÓN REACTIVA DE METADATOS ORGANIZACIONALES
    // -------------------------------------------------------------
    let metaData = { unidades: [], usuarios: [] };
    const metaScript = document.getElementById('qa2-meta-data');
    if (metaScript) {
        try {
            metaData = JSON.parse(metaScript.textContent);
        } catch (e) {
            console.error('[QA2] Error parseando qa2-meta-data:', e);
        }
    }

    const areaSelect = document.getElementById('qa2-area');
    const areaCodigoInput = document.getElementById('qa2-area-codigo');
    const areaNombreInput = document.getElementById('qa2-area-nombre');
    const ramoInput = document.getElementById('qa2-ramo');

    const unidadSelect = document.getElementById('qa2-unidad');
    const unidadCodigoInput = document.getElementById('qa2-unidad-codigo');
    const unidadNombreInput = document.getElementById('qa2-unidad-nombre');

    const ejecutivoSelect = document.getElementById('qa2-ejecutivo');
    const ejecutivoNombreInput = document.getElementById('qa2-ejecutivo-nombre');
    const ejecutivoEmailInput = document.getElementById('qa2-ejecutivo-email');

    // Manejo de cambio en Área
    if (areaSelect) {
        const syncArea = () => {
            const opt = areaSelect.options[areaSelect.selectedIndex];
            if (opt) {
                const cod = opt.getAttribute('data-codigo') || '';
                const nom = opt.getAttribute('data-nombre') || opt.text || '';
                if (areaCodigoInput) areaCodigoInput.value = cod;
                if (areaNombreInput) areaNombreInput.value = nom;
                if (ramoInput) ramoInput.value = nom;
            }
        };
        areaSelect.addEventListener('change', syncArea);
        syncArea();
    }

    // Manejo de cambio en Ejecutivo
    const syncEjecutivo = () => {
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
        ejecutivoSelect.addEventListener('change', syncEjecutivo);
    }

    // Filtrar ejecutivos por Unidad Comercial
    const actualizarEjecutivosPorUnidad = (unidadId) => {
        if (!ejecutivoSelect) return;
        const currentSelectedEj = ejecutivoSelect.value;
        ejecutivoSelect.innerHTML = '<option value="">-- Seleccionar Ejecutivo Asignado --</option>';

        let usuariosFiltrados = metaData.usuarios || [];

        if (unidadId) {
            const unidadEncontrada = (metaData.unidades || []).find(u => (u._id || '').toString() === unidadId.toString());
            if (unidadEncontrada && Array.isArray(unidadEncontrada.integrantes) && unidadEncontrada.integrantes.length > 0) {
                const memberIds = unidadEncontrada.integrantes.map(i => {
                    if (typeof i.usuario === 'object' && i.usuario) return (i.usuario._id || i.usuario).toString();
                    return (i.usuario || '').toString();
                });
                usuariosFiltrados = (metaData.usuarios || []).filter(usr => memberIds.includes((usr._id || '').toString()));
            }
        }

        usuariosFiltrados.forEach(usr => {
            const opt = document.createElement('option');
            opt.value = usr._id;
            opt.setAttribute('data-nombre', usr.nombre || usr.username || '');
            opt.setAttribute('data-email', usr.email || '');
            opt.textContent = `${usr.nombre || usr.username} <${usr.email || 'sin email'}>`;
            if (usr._id === currentSelectedEj) {
                opt.selected = true;
            }
            ejecutivoSelect.appendChild(opt);
        });

        if (usuariosFiltrados.length === 1) {
            ejecutivoSelect.selectedIndex = 1;
        }

        syncEjecutivo();
    };

    // Manejo de cambio en Unidad Comercial
    if (unidadSelect) {
        const syncUnidad = () => {
            const opt = unidadSelect.options[unidadSelect.selectedIndex];
            if (opt && opt.value) {
                if (unidadCodigoInput) unidadCodigoInput.value = opt.getAttribute('data-codigo') || '';
                if (unidadNombreInput) unidadNombreInput.value = opt.getAttribute('data-nombre') || opt.text || '';
                actualizarEjecutivosPorUnidad(opt.value);
            } else {
                if (unidadCodigoInput) unidadCodigoInput.value = '';
                if (unidadNombreInput) unidadNombreInput.value = '';
                actualizarEjecutivosPorUnidad(null);
            }
        };
        unidadSelect.addEventListener('change', syncUnidad);
        syncUnidad();
    }

    // Configuración de las 3 Dropzones
    const dropzonesConfig = [
        {
            key: 'caratula_solicitud',
            dropzoneId: 'dropzone-caratula',
            inputId: 'file-caratula',
            cardId: 'card-drop-caratula',
            nombre: 'Carátula de Solicitud',
            extensionesValidas: ['.pdf', '.docx', '.xlsx', '.xls'],
            obligatorio: true
        },
        {
            key: 'detalle_flota',
            dropzoneId: 'dropzone-flota',
            inputId: 'file-flota',
            cardId: 'card-drop-flota',
            nombre: 'Detalle de Flota / Censo',
            extensionesValidas: ['.xlsx', '.xls', '.docx', '.pdf'],
            obligatorio: false
        },
        {
            key: 'poliza_emitida',
            dropzoneId: 'dropzone-poliza',
            inputId: 'file-poliza',
            cardId: 'card-drop-poliza',
            nombre: 'Póliza Oficial Emitida',
            extensionesValidas: ['.pdf'],
            obligatorio: true
        }
    ];

    // Formatear tamaño de archivo amigable
    const formatBytes = (bytes) => {
        if (!bytes || bytes === 0) return '0 B';
        const k = 1024;
        const dm = 1;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
    };

    // Procesar archivo seleccionado
    const procesarArchivoDropzone = async (cfg, file) => {
        if (!file) return;

        const ext = '.' + file.name.split('.').pop().toLowerCase();
        if (!cfg.extensionesValidas.includes(ext)) {
            if (typeof showToast === 'function') {
                showToast(`Formato no permitido para ${cfg.nombre}. Formatos aceptados: ${cfg.extensionesValidas.join(', ')}`, 'warning');
            } else {
                alert(`Formato no permitido para ${cfg.nombre}. Formatos aceptados: ${cfg.extensionesValidas.join(', ')}`);
            }
            return;
        }

        // Límite de 50MB
        if (file.size > 50 * 1024 * 1024) {
            alert(`El archivo supera el límite de 50MB (${formatBytes(file.size)})`);
            return;
        }

        const dropzoneEl = document.getElementById(cfg.dropzoneId);
        const infoEl = dropzoneEl.querySelector('.file-info');

        // Indicador de lectura
        if (infoEl) {
            infoEl.className = 'file-info mt-2 text-primary fw-bold small';
            infoEl.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span> Leyendo archivo...';
            infoEl.classList.remove('d-none');
        }

        try {
            // Usamos fileToBase64 nativo del portal (definido en callFormApi.js)
            const conversion = typeof fileToBase64 === 'function' 
                ? await fileToBase64(file)
                : await new Promise((resolve, reject) => {
                    const reader = new FileReader();
                    reader.onload = (e) => resolve({ mimeType: file.type || 'application/octet-stream', base64Data: e.target.result.split(',')[1] });
                    reader.onerror = reject;
                    reader.readAsDataURL(file);
                });

            archivosCargados[cfg.key] = {
                rol: cfg.key,
                nombre: file.name,
                mimeType: conversion.mimeType,
                base64Data: conversion.base64Data,
                tamano: file.size
            };

            // Éxito visual en la dropzone
            if (infoEl) {
                infoEl.className = 'file-info mt-2 text-success fw-bold small';
                infoEl.innerHTML = `<i class="ti ti-check me-1"></i>${file.name} (${formatBytes(file.size)})`;
            }
            dropzoneEl.style.borderColor = '#28a745';
            dropzoneEl.style.backgroundColor = '#f4fbf5';

        } catch (error) {
            console.error(`[QA2] Error procesando archivo ${cfg.nombre}:`, error);
            if (infoEl) {
                infoEl.className = 'file-info mt-2 text-danger fw-bold small';
                infoEl.innerHTML = `<i class="ti ti-alert-triangle me-1"></i>Error al leer archivo`;
            }
        }
    };

    // Vincular eventos a cada una de las 3 dropzones
    dropzonesConfig.forEach(cfg => {
        const dropzoneEl = document.getElementById(cfg.dropzoneId);
        const inputEl = document.getElementById(cfg.inputId);
        if (!dropzoneEl || !inputEl) return;

        // Clic abre diálogo de archivos
        dropzoneEl.addEventListener('click', () => inputEl.click());

        // Evento de selección manual
        inputEl.addEventListener('change', (e) => {
            if (e.target.files && e.target.files[0]) {
                procesarArchivoDropzone(cfg, e.target.files[0]);
            }
        });

        // Eventos Drag & Drop
        ['dragenter', 'dragover'].forEach(eventName => {
            dropzoneEl.addEventListener(eventName, (e) => {
                e.preventDefault();
                e.stopPropagation();
                dropzoneEl.style.borderColor = '#0056b3';
                dropzoneEl.style.backgroundColor = '#e8f4fd';
            }, false);
        });

        ['dragleave', 'drop'].forEach(eventName => {
            dropzoneEl.addEventListener(eventName, (e) => {
                e.preventDefault();
                e.stopPropagation();
                if (eventName === 'dragleave') {
                    dropzoneEl.style.borderColor = cfg.obligatorio ? '#3498db' : '#17a2b8';
                    dropzoneEl.style.backgroundColor = '#fafcfe';
                }
            }, false);
        });

        dropzoneEl.addEventListener('drop', (e) => {
            const dt = e.dataTransfer;
            const files = dt.files;
            if (files && files.length > 0) {
                procesarArchivoDropzone(cfg, files[0]);
            }
        }, false);
    });

    // -------------------------------------------------------------
    // SUBMIT DEL FORMULARIO
    // -------------------------------------------------------------
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (form.dataset.submitting === 'true') {
            return;
        }

        // Validaciones obligatorias
        if (!areaSelect || !areaSelect.value) {
            showToast('Debe seleccionar el Área de Negocio.', 'warning');
            return;
        }

        if (!unidadSelect || !unidadSelect.value) {
            showToast('Debe seleccionar la Unidad Comercial correspondiente.', 'warning');
            return;
        }

        if (!ejecutivoSelect || !ejecutivoSelect.value) {
            showToast('Debe seleccionar el Ejecutivo Asignado a la cuenta.', 'warning');
            return;
        }

        if (!archivosCargados.caratula_solicitud) {
            showToast('Debe adjuntar la Carátula de Solicitud (Slip Conseguros).', 'warning');
            return;
        }

        if (!archivosCargados.poliza_emitida) {
            showToast('Debe adjuntar la Póliza Oficial Emitida por la aseguradora.', 'warning');
            return;
        }

        form.dataset.submitting = 'true';
        const btnSave = document.getElementById('btn-save-qa2');
        const originalText = btnSave.innerHTML;
        btnSave.disabled = true;
        btnSave.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span> Guardando y Auditando con IA...';

        try {
            // Empaquetar arreglo de archivos en el input oculto
            const archivosArray = Object.values(archivosCargados).filter(a => a !== null);
            document.getElementById('qa2-archivos-json').value = JSON.stringify(archivosArray);

            const response = await callFormDbAPI('nuevaSolicitudQA2', form, false);
            console.log('[QA2] Respuesta recibida:', response);

            const responseData = response?.data || {};

            if (response && response.status === 'error') {
                throw new Error(response.message || 'Error en el servidor');
            }

            if (responseData.success) {
                const nuevoId = responseData.data?._id;
                showToast(responseData.message || 'Auditoría QA creada exitosamente.', 'success');

                // Refrescar el grid o kanban de fondo (una sola llamada)
                const refreshBtn = document.getElementById('btn-refresh-grid');
                if (refreshBtn) {
                    refreshBtn.click();
                } else if (window.portalData && typeof window.handleRolChange === 'function') {
                    window.handleRolChange(window.portalData.rolSeleccionado);
                }

                // REGLA CRÍTICA DE NEGOCIO (Sr. Ramón Palomo):
                // Cuando se suben archivos por 1era vez y se genera la auditoría, SIEMPRE DEBE MOSTRAR
                // AUTOMÁTICAMENTE EL DICTAMEN EN EL MODAL. El usuario es quien decide dónde colocarlo.
                const dialogBody = document.getElementById('portal-herramienta-dialog-body');
                const dialogTitle = document.getElementById('portal-herramienta-dialog-title');
                if (dialogTitle) dialogTitle.innerHTML = '<i class="ti ti-file-analytics me-2"></i> Expediente y Dictamen Control de Calidad IA';

                if (dialogBody && nuevoId) {
                    dialogBody.innerHTML = `
                        <div class="d-flex justify-content-center align-items-center flex-column p-5 text-center">
                            <div class="spinner-border text-primary mb-3" style="width: 3.5rem; height: 3.5rem;" role="status"></div>
                            <h4 class="text-dark fw-bold m-0">Auditoría IA Finalizada</h4>
                            <p class="text-muted small mt-1">Cargando dictamen y expediente de emisión...</p>
                        </div>
                    `;

                    const vForm = document.createElement('form');
                    const iA = document.createElement('input'); iA.name = 'action'; iA.value = 'ver'; vForm.appendChild(iA);
                    const iId = document.createElement('input'); iId.name = 'registroId'; iId.value = nuevoId.toString(); vForm.appendChild(iId);
                    const iId2 = document.createElement('input'); iId2.name = '_id'; iId2.value = nuevoId.toString(); vForm.appendChild(iId2);

                    await callFormDbAPI('verSolicitudQA2', vForm, false, 'portal-herramienta-dialog-body');
                } else {
                    const modalElement = document.getElementById('portal-herramienta-dialog');
                    if (modalElement) {
                        const modalInstance = bootstrap.Modal.getInstance(modalElement) || new bootstrap.Modal(modalElement);
                        modalInstance.hide();
                    }
                }
            } else {
                throw new Error(responseData.message || 'El backend no confirmó el guardado.');
            }

        } catch (error) {
            console.error('[QA2 Submit Error]', error);
            showToast(error.message || 'Error al guardar la solicitud.', 'error');
            form.dataset.submitting = 'false';
            btnSave.disabled = false;
            btnSave.innerHTML = originalText;
        }
    });
}

// Inicialización automática e integración con Omnia Loader
initializeNuevaSolicitudQA2();
window.nuevaSolicitudQA2_index = initializeNuevaSolicitudQA2;
