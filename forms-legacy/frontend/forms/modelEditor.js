/**
 * Frontend Logic para el Editor Visual de Modelos y Catálogos (Master-Detail & Widgets)
 * frontend/src/js/forms/modelEditor.js
 */
function modelEditor_index() {
    console.log('[modelEditor_index] Inicializando listeners del Editor de Modelos.');

    // ==========================================
    // 1. LISTENERS DE LA VISTA DE LISTADO
    // ==========================================

    document.querySelectorAll('.action-new-model-schema').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            window.callFormGenAPI('formEditorModelo', false);
        });
    });

    document.querySelectorAll('.action-edit-model-schema').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            const coleccion = btn.getAttribute('data-coleccion');
            window.callFormGenAPI('formEditorModelo', false, { coleccion: coleccion });
        });
    });

    document.querySelectorAll('.action-edit-model-ia').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            const coleccion = btn.getAttribute('data-coleccion');
            window.sessionStorage.setItem('__auto_open_ia_copilot', 'true');
            window.callFormGenAPI('formEditorModelo', false, { coleccion: coleccion });
        });
    });

    document.querySelectorAll('.action-preview-catalog').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            const coleccion = btn.getAttribute('data-coleccion');
            window.callFormGenAPI('ListarForm', false, { coleccion: coleccion });
        });
    });

    document.querySelectorAll('.action-delete-model-file').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            const coleccion = btn.getAttribute('data-coleccion');
            const plural = btn.getAttribute('data-plural') || coleccion;

            const executeDelete = async () => {
                const virtualForm = document.createElement('form');
                const colInput = document.createElement('input');
                colInput.type = 'hidden';
                colInput.name = 'coleccion';
                colInput.value = coleccion;
                virtualForm.appendChild(colInput);

                const res = await window.callFormDbAPI('eliminarModeloForm', virtualForm, false);
                if (res && res.message) {
                    window.showToast(res.message, 'success');
                }
                window.callFormGenAPI('ListarModelosForms', false);
            };

            if (typeof window.showConfirmDialog === 'function') {
                window.showConfirmDialog(
                    '¿Eliminar Modelo de Catálogo?',
                    `¿Estás seguro de que deseas eliminar la definición del catálogo <b>${plural}</b> (<code>${coleccion}.js</code>)?`,
                    executeDelete
                );
            } else if (confirm(`¿Estás seguro de eliminar el catálogo ${plural}?`)) {
                executeDelete();
            }
        });
    });

    // ==========================================
    // 1.1 MODAL DE DESPLIEGUE (SCAFFOLDING, MENÚ, TOOL)
    // ==========================================
    const deployModalEl = document.getElementById('modal-deploy-catalog');
    let deployModalInstance = null;
    if (deployModalEl && typeof bootstrap !== 'undefined' && bootstrap.Modal) {
        deployModalInstance = new bootstrap.Modal(deployModalEl);
    }

    document.querySelectorAll('.action-deploy-model').forEach(btn => {
        btn.addEventListener('click', async (e) => {
            e.preventDefault();
            const coleccion = btn.getAttribute('data-coleccion');
            const plural = btn.getAttribute('data-plural') || coleccion;
            const icono = btn.getAttribute('data-icono') || 'ti ti-list';

            const hidCol = document.getElementById('deploy-hidden-coleccion');
            const hidPlu = document.getElementById('deploy-hidden-plural');
            const hidIco = document.getElementById('deploy-hidden-icono');
            const modTitle = document.getElementById('deploy-modal-title');
            const pField = document.getElementById('deploy-process-parentfield');
            const pTitle = document.getElementById('deploy-process-title');

            if (hidCol) hidCol.value = coleccion;
            if (hidPlu) hidPlu.value = plural;
            if (hidIco) hidIco.value = icono;
            if (modTitle) modTitle.textContent = `${plural} (${coleccion})`;

            const camelFk = coleccion.replace(/_([a-z])/g, (m, p) => p.toUpperCase()) + 'Id';
            if (pField) pField.value = camelFk;
            if (pTitle) pTitle.value = plural;

            const feedbackAlert = document.getElementById('deploy-feedback-alert');
            if (feedbackAlert) {
                feedbackAlert.className = 'alert d-none mt-3';
                feedbackAlert.innerHTML = '';
            }

            // Resetear a pestaña 1
            document.querySelectorAll('.deploy-tab-btn').forEach(b => b.classList.remove('active'));
            document.getElementById('tab-btn-scaffolding')?.classList.add('active');
            document.querySelectorAll('.deploy-tab-pane').forEach(p => {
                p.classList.add('d-none');
                p.classList.remove('d-block');
            });
            const p1 = document.getElementById('tab-scaffolding');
            if (p1) {
                p1.classList.remove('d-none');
                p1.classList.add('d-block');
            }

            if (deployModalInstance) {
                deployModalInstance.show();
            } else if (typeof $ !== 'undefined' && $('#modal-deploy-catalog').modal) {
                $('#modal-deploy-catalog').modal('show');
            }

            // Cargar datos de menús y procesos
            try {
                const callFn = window.callAPI || window.callFormGenAPI;
                const context = await callFn('obtenerContextoDespliegue', {});
                const data = context && context.data ? context.data : context;

                if (data && data.menus) {
                    let menuOpts = '';
                    data.menus.forEach(m => {
                        const isSelected = m.titulo.toLowerCase().includes('configur') ? 'selected' : '';
                        menuOpts += `<option value="${m.id}" ${isSelected}>${m.titulo}</option>`;
                    });
                    const menuScaffolding = document.getElementById('deploy-scaffolding-menu');
                    const menuDynamic = document.getElementById('deploy-dynamic-menu');
                    if (menuScaffolding) menuScaffolding.innerHTML = menuOpts;
                    if (menuDynamic) menuDynamic.innerHTML = menuOpts;
                }

                if (data && data.procesos) {
                    let procOpts = '';
                    data.procesos.forEach(p => {
                        procOpts += `<option value="${p.id}">${p.nombre} ${p.descripcion ? '- ' + p.descripcion : ''}</option>`;
                    });
                    const procSelect = document.getElementById('deploy-process-select');
                    if (procSelect) procSelect.innerHTML = procOpts;
                }
            } catch (err) {
                console.error('Error cargando contexto de despliegue:', err);
            }
        });
    });

    // Listener explícito para cambiar pestañas en el modal de despliegue
    document.querySelectorAll('.deploy-tab-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            const targetTabId = btn.getAttribute('data-target-tab');

            document.querySelectorAll('.deploy-tab-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');

            document.querySelectorAll('.deploy-tab-pane').forEach(pane => {
                pane.classList.add('d-none');
                pane.classList.remove('d-block');
            });
            const targetPane = document.getElementById(targetTabId);
            if (targetPane) {
                targetPane.classList.remove('d-none');
                targetPane.classList.add('d-block');
            }
        });
    });

    const btnExecDeploy = document.getElementById('btn-execute-deploy');
    if (btnExecDeploy) {
        btnExecDeploy.addEventListener('click', async (e) => {
            e.preventDefault();
            const coleccion = document.getElementById('deploy-hidden-coleccion')?.value;
            const plural = document.getElementById('deploy-hidden-plural')?.value;
            const icono = document.getElementById('deploy-hidden-icono')?.value;
            const feedbackAlert = document.getElementById('deploy-feedback-alert');

            // Determinar pestaña activa por el botón seleccionado
            let modo = 'scaffolding';
            if (document.getElementById('tab-btn-dynamic')?.classList.contains('active')) {
                modo = 'menu_dinamico';
            } else if (document.getElementById('tab-btn-process')?.classList.contains('active')) {
                modo = 'tool_proceso';
            }

            const payload = {
                modo: modo,
                coleccion: coleccion,
                plural: plural,
                icono: icono
            };

            if (modo === 'scaffolding') {
                const sel = document.getElementById('deploy-scaffolding-menu');
                payload.menuId = sel ? sel.value : null;
                payload.menuTitulo = sel && sel.selectedIndex >= 0 ? sel.options[sel.selectedIndex].text : 'Configuración';
            } else if (modo === 'menu_dinamico') {
                const sel = document.getElementById('deploy-dynamic-menu');
                payload.menuId = sel ? sel.value : null;
                payload.menuTitulo = sel && sel.selectedIndex >= 0 ? sel.options[sel.selectedIndex].text : 'Configuración';
            } else if (modo === 'tool_proceso') {
                const procSel = document.getElementById('deploy-process-select');
                payload.procesoId = procSel ? procSel.value : null;
                payload.parentField = document.getElementById('deploy-process-parentfield')?.value;
                payload.tituloTool = document.getElementById('deploy-process-title')?.value;
            }

            btnExecDeploy.disabled = true;
            btnExecDeploy.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span> Desplegando...';

            try {
                const callFn = window.callAPI || window.callFormGenAPI;
                const result = await callFn('desplegarCatalogo', payload);
                const resData = result && result.data ? result.data : result;

                if (feedbackAlert) {
                    feedbackAlert.className = 'alert alert-success mt-3';
                    feedbackAlert.innerHTML = `<i class="ti ti-check me-2"></i><strong>¡Éxito!</strong> ${resData.message || 'Despliegue completado.'}`;
                }

                if (typeof window.showToast === 'function') {
                    window.showToast(resData.message || 'Despliegue exitoso', 'success');
                }

                setTimeout(() => {
                    if (deployModalInstance) deployModalInstance.hide();
                    else if (typeof $ !== 'undefined' && $('#modal-deploy-catalog').modal) $('#modal-deploy-catalog').modal('hide');
                    if (typeof fetchAndRenderMenu === 'function') fetchAndRenderMenu();
                    window.callFormGenAPI('ListarModelosForms', false);
                }, 1800);
            } catch (error) {
                console.error('Error al desplegar catálogo:', error);
                if (feedbackAlert) {
                    feedbackAlert.className = 'alert alert-danger mt-3';
                    feedbackAlert.innerHTML = `<i class="ti ti-alert-triangle me-2"></i><strong>Error:</strong> ${error.message}`;
                }
            } finally {
                btnExecDeploy.disabled = false;
                btnExecDeploy.innerHTML = '<i class="ti ti-check me-1"></i> Ejecutar Despliegue';
            }
        });
    }

    // ==========================================
    // 2. LISTENERS DE LA VISTA DEL DISEÑADOR
    // ==========================================

    const designerCard = document.getElementById('card-model-designer');
    if (!designerCard) return;

    // Manejador interactivo de selección de tarjetas de despliegue en el diseñador
    document.querySelectorAll('.deploy-choice-card').forEach(card => {
        card.addEventListener('click', (e) => {
            if (['select', 'option', 'input'].includes(e.target.tagName.toLowerCase()) && e.target.type !== 'radio') {
                return;
            }
            const radio = card.querySelector('input[type="radio"]');
            if (radio) {
                radio.checked = true;
                document.querySelectorAll('.deploy-choice-card').forEach(c => {
                    c.classList.remove('border-primary', 'bg-white', 'shadow-sm');
                });
                card.classList.add('border-primary', 'bg-white', 'shadow-sm');
            }
        });
    });

    // Auto-completar campo padre en Tool de Proceso al cambiar la colección
    const colInputEl = document.getElementById('input-model-coleccion');
    if (colInputEl) {
        colInputEl.addEventListener('input', () => {
            const val = colInputEl.value.trim();
            const parentFieldEl = document.getElementById('designer-deploy-parentfield');
            if (parentFieldEl && (!parentFieldEl.value || parentFieldEl.value.endsWith('Id'))) {
                const camel = val.replace(/_([a-z])/g, (m, p) => p.toUpperCase());
                parentFieldEl.value = camel ? `${camel}Id` : '';
            }
        });
    }

    const tbodyFields = document.getElementById('tbody-fields-builder');
    const btnAddField = document.getElementById('btn-add-field-row');
    const preloadInput = document.getElementById('json-model-preload');

    // Función para crear una fila en el diseñador
    const createFieldRowHtml = (field = {}, index = 1) => {
        const key = field.name || '';
        const label = field.label || '';
        const component = field.component || 'text';
        const gridCols = field.gridCols !== undefined ? field.gridCols : (['catalog_container', 'section_header'].includes(component) ? 12 : 6);
        const order = field.order !== undefined ? field.order : index;

        const rowData = {
            placeholder: field.placeholder || '',
            helpText: field.helpText || '',
            options: field.options || '',
            required: !!field.required,
            unique: !!field.unique,
            uppercase: !!field.uppercase,
            searchable: !!field.searchable,
            tableVisible: field.tableVisible !== false,
            readonlyOnEdit: !!field.readonlyOnEdit,
            buttonConfig: field.buttonConfig || {},
            containerConfig: field.containerConfig || {},
            parentField: field.parentField || '',
            extraFilters: field.extraFilters || null,
            formula: field.formula || '',
            showIf: field.showIf || '',
            rollup: field.rollup || null
        };

        const hasRules = !!(rowData.formula || rowData.rollup || rowData.showIf);
        const rulesBadge = rowData.formula 
            ? '<span class="badge bg-blue-lt ms-1" style="font-size: 0.65rem;"><i class="ti ti-calculator me-1"></i>Calc</span>' 
            : (rowData.rollup ? '<span class="badge bg-purple-lt ms-1" style="font-size: 0.65rem;"><i class="ti ti-sum me-1"></i>Rollup</span>' : '');

        const row = document.createElement('tr');
        row.className = 'field-row';
        row.dataset.props = JSON.stringify(rowData);

        row.innerHTML = `
            <td class="text-center">
                <input type="number" class="form-control form-control-sm text-center field-order" 
                       value="${order}" min="1" step="1" style="max-width: 65px; margin: 0 auto;">
            </td>
            <td>
                <input type="text" class="form-control form-control-sm font-monospace field-name" 
                       placeholder="ej: codigo" value="${key}" required
                       oninput="this.value = this.value.replace(/[^a-zA-Z0-9_]/g, '')">
            </td>
            <td>
                <div class="d-flex align-items-center">
                    <input type="text" class="form-control form-control-sm field-label" 
                           placeholder="ej: Código del Documento" value="${label}" required>
                    <span class="field-rules-badge">${rulesBadge}</span>
                </div>
            </td>
            <td>
                <select class="form-select form-select-sm field-component">
                    <option value="text" ${component === 'text' ? 'selected' : ''}>Texto (Text)</option>
                    <option value="number" ${component === 'number' ? 'selected' : ''}>Número (Number)</option>
                    <option value="currency" ${component === 'currency' ? 'selected' : ''}>Moneda / Decimal (Currency)</option>
                    <option value="switch" ${component === 'switch' ? 'selected' : ''}>Switch / Booleano (Sí/No)</option>
                    <option value="checkbox" ${component === 'checkbox' ? 'selected' : ''}>Checkbox</option>
                    <option value="select" ${component === 'select' ? 'selected' : ''}>Selector (Dropdown / Enum)</option>
                    <option value="textarea" ${component === 'textarea' ? 'selected' : ''}>Texto Largo (Textarea)</option>
                    <option value="date" ${component === 'date' ? 'selected' : ''}>Fecha (Date)</option>
                    <option value="phone" ${component === 'phone' ? 'selected' : ''}>Teléfono (Phone)</option>
                    <option value="email" ${component === 'email' ? 'selected' : ''}>Correo Electrónico (Email)</option>
                    <option value="button" ${component === 'button' ? 'selected' : ''}>🔘 Botón de Acción / Catálogo</option>
                    <option value="catalog_container" ${component === 'catalog_container' ? 'selected' : ''}>📦 Sub-Catálogo Embebido (Div)</option>
                    <option value="section_header" ${component === 'section_header' ? 'selected' : ''}>🏷️ Título de Sección (Separador)</option>
                </select>
            </td>
            <td>
                <select class="form-select form-select-sm field-gridcols">
                    <option value="6" ${gridCols == 6 ? 'selected' : ''}>50% (Media)</option>
                    <option value="12" ${gridCols == 12 ? 'selected' : ''}>100% (Completa)</option>
                    <option value="4" ${gridCols == 4 ? 'selected' : ''}>33% (1/3)</option>
                    <option value="3" ${gridCols == 3 ? 'selected' : ''}>25% (1/4)</option>
                </select>
            </td>
            <td class="text-end">
                <div class="d-inline-flex align-items-center gap-1">
                    <button type="button" class="btn btn-sm btn-outline-primary btn-config-field-props" title="Configurar Reglas, Fórmulas y Maestro-Detalle">
                        <i class="ti ti-settings me-1"></i> Configurar
                    </button>
                    <button type="button" class="btn btn-sm btn-icon btn-outline-danger btn-remove-field-row" title="Eliminar campo">
                        <i class="ti ti-trash"></i>
                    </button>
                </div>
            </td>
        `;

        row.querySelector('.btn-config-field-props').addEventListener('click', () => {
            openFieldConfigDialog(row);
        });

        row.querySelector('.btn-remove-field-row').addEventListener('click', () => {
            row.remove();
        });

        return row;
    };

    // Abre el modal de configuración avanzada para cualquier componente
    const openFieldConfigDialog = (row) => {
        const fieldNameInput = row.querySelector('.field-name');
        const fieldLabelInput = row.querySelector('.field-label');
        const componentSelect = row.querySelector('.field-component');

        const key = fieldNameInput ? fieldNameInput.value.trim() : '';
        const label = fieldLabelInput ? fieldLabelInput.value.trim() : (key || 'Campo');
        const component = componentSelect ? componentSelect.value : 'text';

        let props = {};
        try {
            props = JSON.parse(row.dataset.props || '{}');
        } catch (e) {
            props = {};
        }

        // Obtener lista de otros campos disponibles en el formulario para ayudar con la fórmula
        const otherFieldNames = Array.from(document.querySelectorAll('#tbody-fields-builder .field-name'))
            .map(i => i.value.trim())
            .filter(n => n && n !== key);

        const isButton = component === 'button';
        const isContainer = component === 'catalog_container';
        const isSection = component === 'section_header';
        const isSelect = component === 'select';

        const btnCfg = props.buttonConfig || {};
        const cntCfg = props.containerConfig || {};
        const rollupCfg = props.rollup || {};

        let modalContentHtml = '';

        // 1. MODAL PARA BOTÓN DE ACCIÓN / CATÁLOGO
        if (isButton) {
            const filtersStr = props.extraFilters ? JSON.stringify(props.extraFilters) : '';
            modalContentHtml = `
            <div class="p-2">
                <div class="alert alert-info py-2 mb-3">
                    <i class="ti ti-info-circle me-1"></i> Configura la acción que ejecutará este botón cuando el usuario haga clic.
                </div>
                <div class="row g-3">
                    <div class="col-md-6">
                        <label class="form-label font-semibold" for="modal-btn-catalog">Catálogo a Abrir (Colección)</label>
                        <input type="text" class="form-control font-monospace" id="modal-btn-catalog" 
                               placeholder="ej: parentescos, aseguradoras" value="${btnCfg.catalog || ''}">
                        <small class="text-muted">Nombre del catálogo en forms/modelos/.</small>
                    </div>
                    <div class="col-md-3">
                        <label class="form-label font-semibold" for="modal-btn-target">Destino de Visualización</label>
                        <select class="form-select" id="modal-btn-target">
                            <option value="dialog" ${btnCfg.target !== 'div' ? 'selected' : ''}>Diálogo (Modal)</option>
                            <option value="div" ${btnCfg.target === 'div' ? 'selected' : ''}>Div Embebido</option>
                        </select>
                    </div>
                    <div class="col-md-3">
                        <label class="form-label font-semibold" for="modal-btn-dialogsize">Tamaño del Diálogo</label>
                        <select class="form-select" id="modal-btn-dialogsize">
                            <option value="lg" ${btnCfg.dialogSize === 'lg' || !btnCfg.dialogSize ? 'selected' : ''}>Grande (lg)</option>
                            <option value="xl" ${btnCfg.dialogSize === 'xl' ? 'selected' : ''}>Extra Grande (xl)</option>
                            <option value="md" ${btnCfg.dialogSize === 'md' ? 'selected' : ''}>Mediano (md)</option>
                            <option value="sm" ${btnCfg.dialogSize === 'sm' ? 'selected' : ''}>Pequeño (sm)</option>
                        </select>
                    </div>
                    <div class="col-md-6">
                        <label class="form-label" for="modal-btn-style">Estilo Visual (Color)</label>
                        <select class="form-select" id="modal-btn-style">
                            <option value="btn-outline-primary" ${btnCfg.btnStyle === 'btn-outline-primary' ? 'selected' : ''}>Outline Primario (Azul)</option>
                            <option value="btn-primary" ${btnCfg.btnStyle === 'btn-primary' ? 'selected' : ''}>Sólido Primario (Azul)</option>
                            <option value="btn-outline-success" ${btnCfg.btnStyle === 'btn-outline-success' ? 'selected' : ''}>Outline Éxito (Verde)</option>
                            <option value="btn-outline-info" ${btnCfg.btnStyle === 'btn-outline-info' ? 'selected' : ''}>Outline Info (Cyan)</option>
                            <option value="btn-secondary" ${btnCfg.btnStyle === 'btn-secondary' ? 'selected' : ''}>Secundario (Gris)</option>
                        </select>
                    </div>
                    <div class="col-md-6">
                        <label class="form-label" for="modal-btn-icon">Clase de Icono (Tabler)</label>
                        <input type="text" class="form-control font-monospace" id="modal-btn-icon" 
                               placeholder="ej: ti ti-plus, ti ti-users-group" value="${btnCfg.btnIcon || 'ti ti-external-link'}">
                    </div>
                    
                    <div class="col-12 border-top pt-2">
                        <h6 class="text-primary mb-1"><i class="ti ti-link me-1"></i> Relación Maestro-Detalle (Clave Foránea)</h6>
                    </div>
                    <div class="col-md-6">
                        <label class="form-label" for="modal-parent-field">Campo en el Catálogo Hijo (FK)</label>
                        <input type="text" class="form-control font-monospace" id="modal-parent-field" 
                               placeholder="ej: polizaId, clienteId, aseguradoraId" value="${props.parentField || btnCfg.parentField || ''}">
                        <small class="text-muted">El catálogo hijo filtrará y guardará automáticamente con el _id del padre actual.</small>
                    </div>
                    <div class="col-md-6">
                        <label class="form-label" for="modal-extra-filters">Filtros Fijos de Consulta (JSON)</label>
                        <input type="text" class="form-control font-monospace" id="modal-extra-filters" 
                               placeholder='ej: {"activo": true, "tipo": "AUTO"}' value="${filtersStr}">
                        <small class="text-muted">Filtros MongoDB obligatorios para la consulta.</small>
                    </div>
                </div>
            </div>
            `;
        }
        // 2. MODAL PARA CONTENEDOR DIV EMBEBIDO
        else if (isContainer) {
            const filtersStr = props.extraFilters ? JSON.stringify(props.extraFilters) : '';
            modalContentHtml = `
            <div class="p-2">
                <div class="alert alert-info py-2 mb-3">
                    <i class="ti ti-table me-1"></i> Este contenedor incrustará una tabla de catálogo directamente dentro del formulario.
                </div>
                <div class="row g-3">
                    <div class="col-md-6">
                        <label class="form-label font-semibold" for="modal-cnt-catalog">Catálogo a Incrustar (Colección)</label>
                        <input type="text" class="form-control font-monospace" id="modal-cnt-catalog" 
                               placeholder="ej: beneficiarios, coberturas" value="${cntCfg.catalog || ''}">
                    </div>
                    <div class="col-md-6">
                        <div class="form-check form-switch mt-4">
                            <input class="form-check-input" type="checkbox" id="modal-cnt-autoload" ${cntCfg.autoLoad !== false ? 'checked' : ''}>
                            <label class="form-check-label font-semibold" for="modal-cnt-autoload">Auto-cargar al abrir formulario</label>
                        </div>
                    </div>
                    <div class="col-12 border-top pt-2">
                        <h6 class="text-primary mb-1"><i class="ti ti-link me-1"></i> Relación Maestro-Detalle y Filtros</h6>
                    </div>
                    <div class="col-md-6">
                        <label class="form-label" for="modal-parent-field">Campo Foráneo en el Hijo (FK)</label>
                        <input type="text" class="form-control font-monospace" id="modal-parent-field" 
                               placeholder="ej: polizaId" value="${props.parentField || cntCfg.parentField || ''}">
                    </div>
                    <div class="col-md-6">
                        <label class="form-label" for="modal-extra-filters">Filtros Fijos (JSON)</label>
                        <input type="text" class="form-control font-monospace" id="modal-extra-filters" 
                               placeholder='ej: {"activo": true}' value="${filtersStr}">
                    </div>
                </div>
            </div>
            `;
        }
        // 3. MODAL PARA SEPARADOR DE SECCIÓN
        else if (isSection) {
            modalContentHtml = `
            <div class="p-2">
                <div class="row g-3">
                    <div class="col-12">
                        <label class="form-label font-semibold" for="modal-sec-icon">Icono de la Sección (Tabler)</label>
                        <input type="text" class="form-control font-monospace" id="modal-sec-icon" 
                               placeholder="ej: ti ti-shield, ti ti-user" value="${props.placeholder || 'ti ti-category'}">
                    </div>
                    <div class="col-12">
                        <label class="form-label" for="modal-cfg-helptext">Descripción o Subtítulo</label>
                        <input type="text" class="form-control" id="modal-cfg-helptext" 
                               placeholder="ej: Ingrese la información correspondiente al asegurado" value="${props.helpText || ''}">
                    </div>
                    <div class="col-12">
                        <label class="form-label font-semibold text-success" for="modal-cfg-showif">
                            <i class="ti ti-eye me-1"></i> Mostrar Sección Solo Si (showIf)
                        </label>
                        <input type="text" class="form-control font-monospace" id="modal-cfg-showif" 
                               placeholder="ej: tipo_persona === 'JURIDICA'" value="${props.showIf || ''}">
                    </div>
                </div>
            </div>
            `;
        }
        // 4. MODAL ESTÁNDAR PARA CAMPOS DE DATOS
        else {
            modalContentHtml = `
            <div class="p-2" id="modal-field-config-form">
                <div class="row g-3">
                    <div class="col-12 bg-light p-2 rounded border mb-2">
                        <strong>Campo:</strong> <code>${key || '(sin nombre)'}</code> &nbsp;|&nbsp; 
                        <strong>Etiqueta:</strong> <span>${label}</span> &nbsp;|&nbsp; 
                        <strong>Tipo:</strong> <span class="badge bg-primary-lt">${component}</span>
                    </div>

                    <div class="col-12">
                        <label class="form-label font-semibold" for="modal-cfg-placeholder">
                            ${isSelect ? 'Opciones del Selector (separadas por comas)' : 'Placeholder / Texto Guía'}
                        </label>
                        <input type="text" class="form-control" id="modal-cfg-placeholder" 
                               placeholder="${isSelect ? 'ej: ACTIVO, SUSPENDIDO, CANCELADO' : 'ej: Ingrese el valor...'}" 
                               value="${isSelect ? (props.options || '') : (props.placeholder || '')}">
                    </div>

                    <div class="col-12">
                        <label class="form-label" for="modal-cfg-helptext">Texto de Ayuda al Pie</label>
                        <input type="text" class="form-control" id="modal-cfg-helptext" 
                               placeholder="ej: Ingrese el monto con decimales" value="${props.helpText || ''}">
                    </div>

                    <!-- FÓRMULAS Y CÁLCULOS REACTIVOS -->
                    <div class="col-12 p-3 bg-light-subtle border rounded">
                        <h6 class="text-primary mb-2"><i class="ti ti-calculator me-1"></i> 🧮 Fórmula de Cálculo (Mismo Registro)</h6>
                        <input type="text" class="form-control font-monospace" id="modal-cfg-formula" 
                               placeholder="ej: (monto_reclamado * 0.12) - deducible" value="${props.formula || ''}">
                        <small class="text-muted d-block mt-1">
                            Campos disponibles: ${otherFieldNames.length > 0 ? otherFieldNames.map(f => `<code>${f}</code>`).join(', ') : '<em>(agrega más campos para usarlos aquí)</em>'}.
                            <br>Funciones: <code>ROUND(val, 2)</code>, <code>IF(cond, si, no)</code>, <code>CONCAT(a, b)</code>, <code>DIFF_YEARS(fecha, TODAY())</code>.
                        </small>
                    </div>

                    <!-- AGREGACIONES ROLLUP MAESTRO-DETALLE -->
                    <div class="col-12 p-3 bg-light-subtle border rounded">
                        <h6 class="text-purple mb-2"><i class="ti ti-sum me-1"></i> 📊 Agregación Maestro-Detalle (Rollup Field)</h6>
                        <div class="row g-2">
                            <div class="col-md-4">
                                <label class="form-label small font-semibold" for="modal-rollup-col">Colección Hija</label>
                                <input type="text" class="form-control form-control-sm font-monospace" id="modal-rollup-col" 
                                       placeholder="ej: medicamentos" value="${rollupCfg.collection || ''}">
                            </div>
                            <div class="col-md-3">
                                <label class="form-label small font-semibold" for="modal-rollup-fk">Clave Foránea (FK)</label>
                                <input type="text" class="form-control form-control-sm font-monospace" id="modal-rollup-fk" 
                                       placeholder="ej: reclamoId" value="${rollupCfg.foreignKey || ''}">
                            </div>
                            <div class="col-md-2">
                                <label class="form-label small font-semibold" for="modal-rollup-op">Operación</label>
                                <select class="form-select form-select-sm" id="modal-rollup-op">
                                    <option value="SUM" ${rollupCfg.operation === 'SUM' || !rollupCfg.operation ? 'selected' : ''}>SUM (Suma)</option>
                                    <option value="COUNT" ${rollupCfg.operation === 'COUNT' ? 'selected' : ''}>COUNT (Conteo)</option>
                                    <option value="AVG" ${rollupCfg.operation === 'AVG' ? 'selected' : ''}>AVG (Promedio)</option>
                                    <option value="MIN" ${rollupCfg.operation === 'MIN' ? 'selected' : ''}>MIN (Mínimo)</option>
                                    <option value="MAX" ${rollupCfg.operation === 'MAX' ? 'selected' : ''}>MAX (Máximo)</option>
                                </select>
                            </div>
                            <div class="col-md-3">
                                <label class="form-label small font-semibold" for="modal-rollup-target">Campo a Evaluar</label>
                                <input type="text" class="form-control form-control-sm font-monospace" id="modal-rollup-target" 
                                       placeholder="ej: precio_total" value="${rollupCfg.targetField || ''}">
                            </div>
                        </div>
                        <small class="text-muted d-block mt-1">El maestro recalculará este total automáticamente cuando se añadan, editen o borren hijos.</small>
                    </div>

                    <!-- REGLA DE VISIBILIDAD CONDICIONAL (SHOWIF) -->
                    <div class="col-12 p-3 bg-light-subtle border rounded">
                        <h6 class="text-success mb-2"><i class="ti ti-eye me-1"></i> 👁️ Mostrar Solo Si (Visibilidad Condicional)</h6>
                        <input type="text" class="form-control font-monospace" id="modal-cfg-showif" 
                               placeholder="ej: tipo_persona === 'JURIDICA' o requiere_receta === true" value="${props.showIf || ''}">
                        <small class="text-muted d-block mt-1">Expresión JS evaluada en tiempo real. Si es falsa, el campo se oculta automáticamente.</small>
                    </div>

                    <div class="col-12">
                        <label class="form-label font-semibold border-bottom pb-1">Banderas del Sistema</label>
                        <div class="row g-2 pt-1">
                            <div class="col-md-6">
                                <div class="form-check form-switch">
                                    <input class="form-check-input" type="checkbox" id="modal-cfg-required" ${props.required ? 'checked' : ''}>
                                    <label class="form-check-label font-semibold" for="modal-cfg-required">Campo Obligatorio (Requerido)</label>
                                </div>
                            </div>
                            <div class="col-md-6">
                                <div class="form-check form-switch">
                                    <input class="form-check-input" type="checkbox" id="modal-cfg-unique" ${props.unique ? 'checked' : ''}>
                                    <label class="form-check-label font-semibold" for="modal-cfg-unique">Valor Único en BD</label>
                                </div>
                            </div>
                            <div class="col-md-6">
                                <div class="form-check form-switch">
                                    <input class="form-check-input" type="checkbox" id="modal-cfg-uppercase" ${props.uppercase ? 'checked' : ''}>
                                    <label class="form-check-label font-semibold" for="modal-cfg-uppercase">Convertir a Mayúsculas</label>
                                </div>
                            </div>
                            <div class="col-md-6">
                                <div class="form-check form-switch">
                                    <input class="form-check-input" type="checkbox" id="modal-cfg-searchable" ${props.searchable ? 'checked' : ''}>
                                    <label class="form-check-label font-semibold" for="modal-cfg-searchable">Incluir en Buscador</label>
                                </div>
                            </div>
                            <div class="col-md-6">
                                <div class="form-check form-switch">
                                    <input class="form-check-input" type="checkbox" id="modal-cfg-tablevisible" ${props.tableVisible !== false ? 'checked' : ''}>
                                    <label class="form-check-label font-semibold" for="modal-cfg-tablevisible">Mostrar en Tabla</label>
                                </div>
                            </div>
                            <div class="col-md-6">
                                <div class="form-check form-switch">
                                    <input class="form-check-input" type="checkbox" id="modal-cfg-readonlyonedit" ${props.readonlyOnEdit ? 'checked' : ''}>
                                    <label class="form-check-label font-semibold" for="modal-cfg-readonlyonedit">Bloquear al Editar</label>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            `;
        }

        const onSaveConfig = () => {
            let updatedProps = { ...props };

            if (isButton) {
                let filters = null;
                const filtersInput = document.getElementById('modal-extra-filters')?.value.trim();
                if (filtersInput) {
                    try { filters = JSON.parse(filtersInput); } catch (e) {}
                }

                updatedProps.buttonConfig = {
                    catalog: document.getElementById('modal-btn-catalog')?.value.trim() || '',
                    target: document.getElementById('modal-btn-target')?.value || 'dialog',
                    dialogSize: document.getElementById('modal-btn-dialogsize')?.value || 'lg',
                    btnStyle: document.getElementById('modal-btn-style')?.value || 'btn-outline-primary',
                    btnIcon: document.getElementById('modal-btn-icon')?.value.trim() || 'ti ti-external-link'
                };
                updatedProps.parentField = document.getElementById('modal-parent-field')?.value.trim() || '';
                updatedProps.extraFilters = filters;
            } else if (isContainer) {
                let filters = null;
                const filtersInput = document.getElementById('modal-extra-filters')?.value.trim();
                if (filtersInput) {
                    try { filters = JSON.parse(filtersInput); } catch (e) {}
                }

                updatedProps.containerConfig = {
                    catalog: document.getElementById('modal-cnt-catalog')?.value.trim() || '',
                    autoLoad: document.getElementById('modal-cnt-autoload')?.checked !== false
                };
                updatedProps.parentField = document.getElementById('modal-parent-field')?.value.trim() || '';
                updatedProps.extraFilters = filters;
            } else if (isSection) {
                updatedProps.placeholder = document.getElementById('modal-sec-icon')?.value.trim() || 'ti ti-category';
                updatedProps.helpText = document.getElementById('modal-cfg-helptext')?.value.trim() || '';
                updatedProps.showIf = document.getElementById('modal-cfg-showif')?.value.trim() || '';
            } else {
                const isSel = component === 'select';
                const placeholderVal = document.getElementById('modal-cfg-placeholder')?.value.trim() || '';
                const helpTextVal = document.getElementById('modal-cfg-helptext')?.value.trim() || '';

                updatedProps.placeholder = !isSel ? placeholderVal : '';
                updatedProps.options = isSel ? placeholderVal : '';
                updatedProps.helpText = helpTextVal;
                updatedProps.required = document.getElementById('modal-cfg-required')?.checked || false;
                updatedProps.unique = document.getElementById('modal-cfg-unique')?.checked || false;
                updatedProps.uppercase = document.getElementById('modal-cfg-uppercase')?.checked || false;
                updatedProps.searchable = document.getElementById('modal-cfg-searchable')?.checked || false;
                updatedProps.tableVisible = document.getElementById('modal-cfg-tablevisible')?.checked || false;
                updatedProps.readonlyOnEdit = document.getElementById('modal-cfg-readonlyonedit')?.checked || false;

                // Fórmulas, Rollup y ShowIf
                updatedProps.formula = document.getElementById('modal-cfg-formula')?.value.trim() || '';
                updatedProps.showIf = document.getElementById('modal-cfg-showif')?.value.trim() || '';

                const rollupCol = document.getElementById('modal-rollup-col')?.value.trim() || '';
                if (rollupCol) {
                    updatedProps.rollup = {
                        collection: rollupCol,
                        foreignKey: document.getElementById('modal-rollup-fk')?.value.trim() || '',
                        operation: document.getElementById('modal-rollup-op')?.value || 'SUM',
                        targetField: document.getElementById('modal-rollup-target')?.value.trim() || ''
                    };
                } else {
                    delete updatedProps.rollup;
                }
            }

            row.dataset.props = JSON.stringify(updatedProps);

            // Actualizar badge visual en la fila
            const badgeContainer = row.querySelector('.field-rules-badge');
            if (badgeContainer) {
                const b = updatedProps.formula 
                    ? '<span class="badge bg-blue-lt ms-1" style="font-size: 0.65rem;"><i class="ti ti-calculator me-1"></i>Calc</span>' 
                    : (updatedProps.rollup ? '<span class="badge bg-purple-lt ms-1" style="font-size: 0.65rem;"><i class="ti ti-sum me-1"></i>Rollup</span>' : '');
                badgeContainer.innerHTML = b;
            }

            window.showToast('Configuración aplicada al campo.', 'info');
        };

        if (typeof window.showConfirmDialog === 'function') {
            window.showConfirmDialog(
                `Configurar: ${label || key}`,
                modalContentHtml,
                onSaveConfig,
                'lg',
                'Aplicar Configuración'
            );
        }
    };

    // Precargar campos si existen
    if (preloadInput && preloadInput.value && tbodyFields) {
        try {
            const initialObj = JSON.parse(preloadInput.value);
            tbodyFields.innerHTML = '';
            if (Array.isArray(initialObj.fields)) {
                initialObj.fields.forEach((f, idx) => {
                    tbodyFields.appendChild(createFieldRowHtml(f, f.order || (idx + 1)));
                });
            }
        } catch (err) {
            console.error('Error parseando json-model-preload:', err);
        }
    }

    // Botón Agregar Fila
    if (btnAddField && tbodyFields) {
        btnAddField.addEventListener('click', () => {
            const currentRows = tbodyFields.querySelectorAll('.field-row').length;
            tbodyFields.appendChild(createFieldRowHtml({
                name: '',
                label: '',
                component: 'text',
                placeholder: '',
                gridCols: 6,
                order: currentRows + 1,
                required: false,
                unique: false,
                uppercase: false,
                searchable: false,
                tableVisible: true
            }, currentRows + 1));
        });
    }

    // Botones Volver a la Lista
    document.querySelectorAll('.action-back-models-list').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            window.callFormGenAPI('ListarModelosForms', false);
        });
    });

    // Botón Guardar Modelo
    document.querySelectorAll('.action-save-model-schema').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();

            const coleccion = document.getElementById('input-model-coleccion')?.value.trim();
            const singular = document.getElementById('input-model-singular')?.value.trim();
            const plural = document.getElementById('input-model-plural')?.value.trim();
            const icono = document.getElementById('input-model-icono')?.value.trim() || 'ti ti-list';

            if (!coleccion) {
                window.showToast('Debes ingresar el nombre de la colección (Slug).', 'warning');
                document.getElementById('input-model-coleccion')?.focus();
                return;
            }
            if (!singular || !plural) {
                window.showToast('Debes ingresar los nombres singular y plural del catálogo.', 'warning');
                return;
            }

            const fieldRows = document.querySelectorAll('.field-row');
            if (fieldRows.length === 0) {
                window.showToast('Debes agregar al menos un campo al modelo.', 'warning');
                return;
            }

            const fields = [];
            let hasError = false;

            fieldRows.forEach((row, index) => {
                const name = row.querySelector('.field-name')?.value.trim();
                const label = row.querySelector('.field-label')?.value.trim();
                const component = row.querySelector('.field-component')?.value;
                const gridCols = row.querySelector('.field-gridcols')?.value;
                const order = row.querySelector('.field-order')?.value;

                let props = {};
                try {
                    props = JSON.parse(row.dataset.props || '{}');
                } catch (e) {
                    props = {};
                }

                if (!name || !label) {
                    hasError = true;
                    row.classList.add('table-danger');
                } else {
                    row.classList.remove('table-danger');
                }

                fields.push({
                    name,
                    label,
                    component,
                    placeholder: component !== 'select' ? (props.placeholder || '') : '',
                    options: component === 'select' ? (props.options || '') : '',
                    helpText: props.helpText || '',
                    gridCols: parseInt(gridCols, 10) || 6,
                    order: parseInt(order, 10) || (index + 1),
                    required: !!props.required,
                    unique: !!props.unique,
                    uppercase: !!props.uppercase,
                    searchable: !!props.searchable,
                    tableVisible: props.tableVisible !== false,
                    readonlyOnEdit: !!props.readonlyOnEdit,
                    buttonConfig: props.buttonConfig || null,
                    containerConfig: props.containerConfig || null,
                    parentField: props.parentField || null,
                    extraFilters: props.extraFilters || null,
                    formula: props.formula || null,
                    showIf: props.showIf || null,
                    rollup: props.rollup || null
                });
            });

            if (hasError) {
                window.showToast('Por favor completa el Campo (Key) y la Etiqueta (Label) de todos los campos.', 'warning');
                return;
            }

            fields.sort((a, b) => a.order - b.order);

            const layoutAgrupacion = document.getElementById('input-model-layout')?.value || 'cards';

            const payload = {
                coleccion,
                singular,
                plural,
                icono,
                layoutAgrupacion,
                fields
            };

            const virtualForm = document.createElement('form');
            const schemaInput = document.createElement('input');
            schemaInput.type = 'hidden';
            schemaInput.name = 'schemaPayload';
            schemaInput.value = JSON.stringify(payload);
            virtualForm.appendChild(schemaInput);

            window.callFormDbAPI('guardarModeloForm', virtualForm, true).then(async result => {
                if (result && result.message) {
                    const deployChoice = document.querySelector('input[name="deployModeChoice"]:checked')?.value || 'none';
                    let deployMessage = '';

                    if (deployChoice !== 'none') {
                        try {
                            const callFn = window.callAPI || window.callFormGenAPI;
                            let deployPayload = {
                                modo: deployChoice,
                                coleccion: coleccion,
                                plural: plural,
                                icono: icono
                            };

                            if (deployChoice === 'scaffolding') {
                                const sel = document.getElementById('designer-deploy-menu-scaffolding');
                                deployPayload.menuId = sel ? sel.value : null;
                                deployPayload.menuTitulo = sel && sel.selectedIndex >= 0 ? sel.options[sel.selectedIndex].text : 'Configuración';
                            } else if (deployChoice === 'menu_dinamico') {
                                const sel = document.getElementById('designer-deploy-menu-dynamic');
                                deployPayload.menuId = sel ? sel.value : null;
                                deployPayload.menuTitulo = sel && sel.selectedIndex >= 0 ? sel.options[sel.selectedIndex].text : 'Configuración';
                            } else if (deployChoice === 'tool_proceso') {
                                const procSel = document.getElementById('designer-deploy-process-select');
                                deployPayload.procesoId = procSel ? procSel.value : null;
                                deployPayload.parentField = document.getElementById('designer-deploy-parentfield')?.value || `${coleccion}Id`;
                                deployPayload.tituloTool = plural;
                            }

                            const deployRes = await callFn('desplegarCatalogo', deployPayload);
                            const depData = deployRes && deployRes.data ? deployRes.data : deployRes;
                            if (depData && depData.message) {
                                deployMessage = depData.message;
                            }
                        } catch (depErr) {
                            console.error('Error al desplegar catálogo tras guardar:', depErr);
                            window.showToast(`Catálogo guardado, pero ocurrió un detalle al desplegar: ${depErr.message}`, 'warning');
                        }
                    }

                    const finalMsg = deployMessage ? `${result.message} ${deployMessage}` : result.message;
                    window.showToast(finalMsg, 'success');

                    if (typeof fetchAndRenderMenu === 'function') {
                        fetchAndRenderMenu();
                    }
                    window.callFormGenAPI('ListarModelosForms', false);
                }
            }).catch(err => {
                console.error('Error al guardar modelo:', err);
            });
        });
    });

    // ==========================================
    // 3. DIÁLOGO DEL COPILOTO IA (Jarvis)
    // ==========================================
    const getCurrentDesignerState = () => {
        const colInput = document.getElementById('input-model-coleccion');
        const singInput = document.getElementById('input-model-singular');
        const plurInput = document.getElementById('input-model-plural');
        const iconInput = document.getElementById('input-model-icono');
        const layoutSelect = document.getElementById('select-model-layout');

        const rows = document.querySelectorAll('#tbody-fields-builder .field-row');
        const fields = [];
        rows.forEach((row, idx) => {
            let rowData = {};
            try { rowData = JSON.parse(row.dataset.props || '{}'); } catch(e) {}
            fields.push({
                name: row.querySelector('.field-name')?.value || '',
                label: row.querySelector('.field-label')?.value || '',
                component: row.querySelector('.field-component')?.value || 'text',
                gridCols: parseInt(row.querySelector('.field-gridcols')?.value, 10) || 6,
                order: parseInt(row.querySelector('.field-order')?.value, 10) || (idx + 1),
                required: !!rowData.required,
                unique: !!rowData.unique,
                uppercase: !!rowData.uppercase,
                searchable: rowData.searchable !== false,
                tableVisible: rowData.tableVisible !== false,
                readonlyOnEdit: !!rowData.readonlyOnEdit,
                options: rowData.options || undefined,
                formula: rowData.formula || undefined,
                showIf: rowData.showIf || undefined,
                rollup: rowData.rollup || undefined,
                buttonConfig: rowData.buttonConfig || undefined,
                containerConfig: rowData.containerConfig || undefined,
                parentField: rowData.parentField || undefined,
                extraFilters: rowData.extraFilters || undefined
            });
        });

        return {
            coleccion: colInput ? colInput.value.trim() : '',
            singular: singInput ? singInput.value.trim() : '',
            plural: plurInput ? plurInput.value.trim() : '',
            icono: iconInput ? iconInput.value.trim() : 'ti ti-list',
            layoutAgrupacion: layoutSelect ? layoutSelect.value : 'cards',
            fields: fields
        };
    };

    // ==========================================
    // 🪄 ASISTENTE IA (COPILOT) PARA MODELOS
    // ==========================================
    window.__modelCopilotChatHistory = window.__modelCopilotChatHistory || [];

    const openModelCopilotDialog = (autoPrompt = null) => {
        const currentModel = getCurrentDesignerState();
        const hasExistingModel = !!(currentModel.coleccion && currentModel.fields.length > 0);

        const renderChatHistoryHtml = () => {
            if (window.__modelCopilotChatHistory.length === 0) {
                return `
                    <div class="chat-msg ia mb-3 p-3 bg-light rounded border">
                        <div class="d-flex align-items-center mb-1 text-primary fw-bold">
                            <i class="ti ti-robot me-1 fs-3"></i> Jarvis - Asistente de Arquitectura de Datos
                        </div>
                        <div class="text-secondary small">
                            ${hasExistingModel 
                                ? `¡Hola! He cargado en mi contexto el catálogo <b>${currentModel.plural || currentModel.coleccion}</b> con sus ${currentModel.fields.length} campos. ¿Qué deseas modificar o agregar? Puedes pedirme por ejemplo: <i>"Agrega un campo de descuento con fórmula", "Crea una versión 2 optimizada" o "Agrega un desglose de facturas con Rollup"</i>.`
                                : `¡Hola! Soy Jarvis. Cuéntame qué catálogo o formulario deseas crear (por ejemplo: <i>"Necesito un formulario para Talleres Afiliados con datos de contacto, especialidades, si tiene grúa y convenio con aseguradoras"</i>) y te diseñaré la mejor estructura de campos y secciones.`}
                        </div>
                    </div>
                `;
            }

            return window.__modelCopilotChatHistory.map(msg => {
                if (msg.role === 'user') {
                    return `
                        <div class="chat-msg user mb-3 p-3 bg-primary-lt rounded border text-end">
                            <div class="fw-bold mb-1 text-primary"><i class="ti ti-user me-1"></i> Consultor</div>
                            <div class="small">${msg.text}</div>
                        </div>
                    `;
                } else {
                    return `
                        <div class="chat-msg ia mb-3 p-3 bg-light rounded border">
                            <div class="d-flex align-items-center mb-1 text-primary fw-bold">
                                <i class="ti ti-robot me-1 fs-3"></i> Jarvis - Asistente de Arquitectura de Datos
                            </div>
                            <div class="small">${msg.html || msg.text}</div>
                            ${msg.schema ? `
                                <div class="mt-3 p-3 bg-white rounded border border-primary-subtle text-start shadow-sm">
                                    <div class="d-flex justify-content-between align-items-center mb-2">
                                        <strong class="text-primary fs-5">
                                            <i class="${msg.schema.icono || 'ti ti-layout-grid'} me-1"></i> ${msg.schema.plural || msg.schema.coleccion}
                                        </strong>
                                        <span class="badge bg-primary">${msg.schema.fields ? msg.schema.fields.length : 0} campos estructurados</span>
                                    </div>
                                    <p class="text-muted small mb-3">Colección sugerida: <code>${msg.schema.coleccion}</code> | Singular: <code>${msg.schema.singular}</code></p>
                                    
                                    <div class="d-flex flex-column gap-2">
                                        ${hasExistingModel ? `
                                            <button type="button" class="btn btn-success btn-apply-schema-action" data-mode="replace" data-schema="${encodeURIComponent(JSON.stringify(msg.schema))}">
                                                <i class="ti ti-refresh me-1"></i> 🟢 Guardar y Publicar Nueva Versión en '${currentModel.coleccion}'
                                            </button>
                                        ` : `
                                            <button type="button" class="btn btn-success btn-apply-schema-action" data-mode="replace" data-schema="${encodeURIComponent(JSON.stringify(msg.schema))}">
                                                <i class="ti ti-sparkles me-1"></i> ✨ Guardar y Publicar Catálogo en MongoDB
                                            </button>
                                        `}
                                        <button type="button" class="btn btn-outline-primary btn-apply-schema-action" data-mode="new_catalog" data-schema="${encodeURIComponent(JSON.stringify(msg.schema))}">
                                            <i class="ti ti-plus me-1"></i> 🔵 Crear como Catálogo Nuevo Separado
                                        </button>
                                    </div>
                                </div>
                            ` : ''}
                        </div>
                    `;
                }
            }).join('');
        };

        const modalDialogHtml = `
            <div id="modal-copilot-container" class="d-flex flex-column" style="height: 540px;">
                <div class="alert ${hasExistingModel ? 'alert-blue' : 'alert-info'} py-2 px-3 mb-2 small d-flex align-items-center justify-content-between">
                    <div>
                        <i class="${hasExistingModel ? 'ti ti-edit' : 'ti ti-sparkles'} me-1 text-primary"></i> 
                        ${hasExistingModel 
                            ? `<b>Editando Modelo Actual:</b> <code>${currentModel.coleccion}</code> (${currentModel.fields.length} campos cargados en el contexto de IA).`
                            : `<b>Diseñador Asistido por IA:</b> Dialoga en lenguaje natural con Jarvis para proponer, modificar o refinar tu catálogo.`}
                    </div>
                    <button type="button" class="btn btn-sm btn-outline-secondary btn-clear-copilot-chat" title="Limpiar Conversación"><i class="ti ti-trash"></i></button>
                </div>
                
                <div id="copilot-chat-messages" class="flex-grow-1 overflow-auto p-3 border rounded mb-2 bg-white" style="max-height: 400px;">
                    ${renderChatHistoryHtml()}
                </div>

                <div class="input-group">
                    <input type="text" id="copilot-prompt-input" class="form-control" placeholder="${hasExistingModel ? 'Indica qué cambios o campos deseas modificar en ' + (currentModel.plural || currentModel.coleccion) + '...' : 'Escribe tu requerimiento (ej: \'Crea un formulario para Talleres Afiliados...\')'}" autocomplete="off">
                    <button class="btn btn-primary" id="btn-copilot-send-prompt" type="button">
                        <i class="ti ti-send me-1"></i> Enviar a Jarvis
                    </button>
                </div>
            </div>
        `;

        if (typeof window.showConfirmDialog === 'function') {
            window.showConfirmDialog(
                hasExistingModel ? `🪄 Jarvis Copilot: Modificar '${currentModel.plural || currentModel.coleccion}'` : '🪄 Diseñar Catálogo con Asistente IA (Jarvis)',
                modalDialogHtml,
                null,
                'lg',
                null,
                true // Ocultar botón confirmar predeterminado
            );
        }

        const attachApplyButtons = () => {
            document.querySelectorAll('.btn-apply-schema-action').forEach(btn => {
                btn.onclick = () => {
                    const rawSchema = btn.getAttribute('data-schema');
                    const mode = btn.getAttribute('data-mode') || 'replace';
                    if (!rawSchema) return;

                    try {
                        const schema = JSON.parse(decodeURIComponent(rawSchema));
                        const current = getCurrentDesignerState();

                        let targetCollection = current.coleccion || schema.coleccion || '';
                        let targetSingular = current.singular || schema.singular || '';
                        let targetPlural = current.plural || schema.plural || '';

                        if (mode === 'new_catalog') {
                            targetCollection = (schema.coleccion && schema.coleccion !== current.coleccion) 
                                ? schema.coleccion 
                                : `${current.coleccion || 'nuevo'}_copia`;
                            targetSingular = schema.singular || current.singular;
                            targetPlural = schema.plural || current.plural;
                        }

                        // Llenar datos generales en el diseñador
                        if (document.getElementById('input-model-coleccion')) {
                            document.getElementById('input-model-coleccion').value = targetCollection;
                        }
                        if (document.getElementById('input-model-singular')) {
                            document.getElementById('input-model-singular').value = targetSingular;
                        }
                        if (document.getElementById('input-model-plural')) {
                            document.getElementById('input-model-plural').value = targetPlural;
                        }
                        if (document.getElementById('input-model-icono')) {
                            document.getElementById('input-model-icono').value = schema.icono || 'ti ti-list';
                            const prev = document.getElementById('preview-model-icon');
                            if (prev) prev.className = schema.icono || 'ti ti-list';
                        }
                        if (document.getElementById('select-model-layout') && schema.layoutAgrupacion) {
                            document.getElementById('select-model-layout').value = schema.layoutAgrupacion;
                        }

                        // Reemplazar campos en la tabla
                        if (tbodyFields && schema.fields && Array.isArray(schema.fields)) {
                            tbodyFields.innerHTML = '';
                            schema.fields.forEach((f, idx) => {
                                const row = createFieldRowHtml(f, f.order || (idx + 1));
                                tbodyFields.appendChild(row);
                            });
                        }

                        // Cerrar modal del copiloto
                        const modalEl = document.getElementById('confirmation-modal');
                        if (modalEl) {
                            const closeBtn = modalEl.querySelector('[data-bs-dismiss="modal"], .btn-close');
                            if (closeBtn) closeBtn.click();
                            else modalEl.style.display = 'none';
                        }
                        const backdrop = document.getElementById('confirmation-modal-backdrop');
                        if (backdrop) backdrop.remove();
                        document.body.classList.remove('modal-open');

                        // Guardar automáticamente en MongoDB y compilar modelo
                        const payload = {
                            coleccion: targetCollection,
                            singular: targetSingular,
                            plural: targetPlural,
                            icono: schema.icono || 'ti ti-list',
                            layoutAgrupacion: schema.layoutAgrupacion || 'cards',
                            fields: schema.fields || []
                        };

                        const saveForm = document.createElement('form');
                        const schemaInput = document.createElement('input');
                        schemaInput.type = 'hidden';
                        schemaInput.name = 'schemaPayload';
                        schemaInput.value = JSON.stringify(payload);
                        saveForm.appendChild(schemaInput);

                        window.callFormDbAPI('guardarModeloForm', saveForm, true).then(result => {
                            if (result && result.message) {
                                window.showToast(result.message, 'success');
                                window.callFormGenAPI('ListarModelosForms', false);
                            }
                        }).catch(err => {
                            console.error('Error al guardar modelo desde Copilot:', err);
                            window.showToast(`Error al guardar: ${err.message}`, 'error');
                        });
                    } catch(e) {
                        console.error('Error al aplicar esquema:', e);
                    }
                };
            });
        };

        const sendPrompt = async (forcedText = null) => {
            const input = document.getElementById('copilot-prompt-input');
            const promptText = forcedText || (input ? input.value.trim() : '');
            if (!promptText) return;

            if (input) {
                input.value = '';
                input.disabled = true;
            }

            const chatMessages = document.getElementById('copilot-chat-messages');
            chatMessages.innerHTML += `
                <div class="chat-msg user mb-3 p-3 bg-primary-lt rounded border text-end">
                    <div class="fw-bold mb-1 text-primary"><i class="ti ti-user me-1"></i> Consultor</div>
                    <div class="small">${promptText}</div>
                </div>
                <div id="copilot-thinking-indicator" class="chat-msg ia mb-3 p-3 bg-light rounded border">
                    <div class="d-flex align-items-center text-primary small">
                        <i class="ti ti-loader animate-spin me-2"></i> Jarvis está analizando los cambios y estructurando los campos...
                    </div>
                </div>
            `;
            chatMessages.scrollTop = chatMessages.scrollHeight;

            window.__modelCopilotChatHistory.push({ role: 'user', text: promptText });

            try {
                const currentModel = getCurrentDesignerState();
                const hasExisting = !!(currentModel.coleccion && currentModel.fields.length > 0);

                let contextBlock = '';
                if (hasExisting) {
                    contextBlock = `\n\n[CONTEXTO: MODELO ACTUALMENTE CARGADO EN PANTALLA]:\n${JSON.stringify(currentModel, null, 2)}\n\nINSTRUCCIÓN DE MODIFICACIÓN: El consultor está editando este modelo existente. Mantén los campos existentes que sigan siendo válidos y aplica las modificaciones, adiciones o eliminaciones solicitadas.`;
                }

                const virtualForm = document.createElement('form');
                const pInput = document.createElement('textarea');
                pInput.name = 'prompt';
                pInput.value = promptText;
                virtualForm.appendChild(pInput);

                const cInput = document.createElement('textarea');
                cInput.name = 'currentModel';
                cInput.value = JSON.stringify(currentModel);
                virtualForm.appendChild(cInput);

                const response = await window.callFormDbAPI('copilotModelos', virtualForm, false);
                const indicator = document.getElementById('copilot-thinking-indicator');
                if (indicator) indicator.remove();

                let aiText = '';
                if (response) {
                    if (typeof response === 'string') aiText = response;
                    else if (response.textbody) aiText = response.textbody;
                    else if (response.data && response.data.textbody) aiText = response.data.textbody;
                    else if (response.data && typeof response.data === 'string') aiText = response.data;
                    else if (response.data && typeof response.data === 'object') {
                        aiText = response.data.text || response.data.response || response.data.textbody || JSON.stringify(response.data);
                    } else if (response.message) {
                        aiText = response.message;
                    }
                }
                if (!aiText) aiText = 'He procesado tu solicitud.';
                
                // Extraer bloque JSON si existe
                let schemaObj = null;
                const jsonMatch = typeof aiText === 'string' ? (aiText.match(/```json\s*([\s\S]*?)\s*```/) || aiText.match(/\{[\s\S]*"coleccion"[\s\S]*"fields"[\s\S]*\}/)) : null;
                if (jsonMatch) {
                    try {
                        const rawJson = jsonMatch[1] || jsonMatch[0];
                        schemaObj = JSON.parse(rawJson);
                    } catch(e) {
                        console.warn('No se pudo parsear el JSON propuesto por la IA:', e);
                    }
                }

                // Renderizar respuesta de la IA con formato HTML limpio
                const formatMarkdownToHtml = (txt) => {
                    if (!txt) return '';
                    let cleaned = txt.replace(/```json[\s\S]*?```/g, '').trim();
                    if (!cleaned) {
                        cleaned = 'He estructurado el modelo y sus campos correspondientes. Puedes revisarlo a continuación:';
                    }
                    return cleaned
                        .replace(/\*\*(.*?)\*\*/g, '<b>$1</b>')
                        .replace(/^\s*[\-\*]\s+(.*)$/gm, '<li class="ms-3 mb-1">$1</li>')
                        .replace(/\n\n/g, '<br><br>')
                        .replace(/\n/g, '<br>')
                        .replace(/<br><li/g, '<li')
                        .replace(/<\/li><br>/g, '</li>');
                };

                const formattedHtml = typeof aiText === 'string' ? formatMarkdownToHtml(aiText) : 'He procesado tu solicitud.';

                const aiBubbleHtml = `
                    <div class="chat-msg ia mb-3 p-3 bg-light rounded border">
                        <div class="d-flex align-items-center mb-1 text-primary fw-bold">
                            <i class="ti ti-robot me-1 fs-3"></i> Jarvis - Asistente de Arquitectura de Datos
                        </div>
                        <div class="small">${formattedHtml}</div>
                        ${schemaObj ? `
                            <div class="mt-3 p-3 bg-white rounded border border-primary-subtle text-start shadow-sm">
                                <div class="d-flex justify-content-between align-items-center mb-2">
                                    <strong class="text-primary fs-5">
                                        <i class="${schemaObj.icono || 'ti ti-layout-grid'} me-1"></i> ${schemaObj.plural || schemaObj.coleccion}
                                    </strong>
                                    <span class="badge bg-primary">${schemaObj.fields ? schemaObj.fields.length : 0} campos estructurados</span>
                                </div>
                                <p class="text-muted small mb-3">Colección sugerida: <code>${schemaObj.coleccion}</code> | Singular: <code>${schemaObj.singular}</code></p>
                                
                                <div class="d-flex flex-column gap-2">
                                    ${hasExisting ? `
                                        <button type="button" class="btn btn-success btn-apply-schema-action" data-mode="replace" data-schema="${encodeURIComponent(JSON.stringify(schemaObj))}">
                                            <i class="ti ti-refresh me-1"></i> 🟢 Reemplazar / Modificar Versión Actual (${currentModel.coleccion})
                                        </button>
                                        <button type="button" class="btn btn-outline-purple btn-apply-schema-action" data-mode="new_version" data-schema="${encodeURIComponent(JSON.stringify(schemaObj))}">
                                            <i class="ti ti-git-branch me-1"></i> 🟣 Guardar como Nueva Versión (${currentModel.coleccion}_v2)
                                        </button>
                                    ` : `
                                        <button type="button" class="btn btn-success btn-apply-schema-action" data-mode="replace" data-schema="${encodeURIComponent(JSON.stringify(schemaObj))}">
                                            <i class="ti ti-sparkles me-1"></i> ✨ Aplicar este Esquema al Diseñador
                                        </button>
                                    `}
                                    <button type="button" class="btn btn-outline-primary btn-apply-schema-action" data-mode="new_catalog" data-schema="${encodeURIComponent(JSON.stringify(schemaObj))}">
                                        <i class="ti ti-plus me-1"></i> 🔵 Crear como Catálogo Nuevo Independiente
                                    </button>
                                </div>
                            </div>
                        ` : ''}
                    </div>
                `;

                chatMessages.innerHTML += aiBubbleHtml;
                chatMessages.scrollTop = chatMessages.scrollHeight;

                window.__modelCopilotChatHistory.push({
                    role: 'ia',
                    text: typeof aiText === 'string' ? aiText : '',
                    html: formattedHtml,
                    schema: schemaObj
                });

                attachApplyButtons();

            } catch (err) {
                console.error('Error al consultar Copilot IA:', err);
                const indicator = document.getElementById('copilot-thinking-indicator');
                if (indicator) indicator.remove();
                chatMessages.innerHTML += `
                    <div class="chat-msg ia mb-3 p-3 bg-danger-lt rounded border text-danger small">
                        <i class="ti ti-alert-triangle me-1"></i> Ocurrió un error al contactar con la IA: ${err.message}
                    </div>
                `;
            } finally {
                if (input) {
                    input.disabled = false;
                    input.focus();
                }
            }
        };

        setTimeout(() => {
            const btnSend = document.getElementById('btn-copilot-send-prompt');
            const inputPrompt = document.getElementById('copilot-prompt-input');
            const btnClear = document.querySelector('.btn-clear-copilot-chat');

            if (btnSend) btnSend.onclick = () => sendPrompt();
            if (inputPrompt) {
                inputPrompt.onkeydown = (e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        sendPrompt();
                    }
                };
                inputPrompt.focus();
            }
            if (btnClear) {
                btnClear.onclick = () => {
                    window.__modelCopilotChatHistory = [];
                    const cm = document.getElementById('copilot-chat-messages');
                    if (cm) cm.innerHTML = renderChatHistoryHtml();
                };
            }
            attachApplyButtons();

            if (autoPrompt) {
                sendPrompt(autoPrompt);
            }
        }, 100);
    };

    // Vincular botón "Diseñar con IA" en la cabecera
    document.querySelectorAll('.action-open-ia-copilot').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            openModelCopilotDialog();
        });
    });

    // Si se solicitó abrir automáticamente el asistente de IA desde la lista de catálogos
    if (window.sessionStorage.getItem('__auto_open_ia_copilot') === 'true') {
        window.sessionStorage.removeItem('__auto_open_ia_copilot');
        setTimeout(() => {
            openModelCopilotDialog();
        }, 250);
    }
}

// Exponer funciones globales
window.modelEditor_index = modelEditor_index;
window.model_editor_index = modelEditor_index;
