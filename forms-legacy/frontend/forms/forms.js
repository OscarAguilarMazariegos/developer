/**
 * Lógica Universal para Formularios y Catálogos Dinámicos (Master-Detail, Subforms & Widgets)
 * frontend/src/js/forms/forms.js
 */

// Mapa de controladores de cancelación para evitar que respuestas lentas sobrescriban la UI activa
window.__formsActiveAbortControllers = window.__formsActiveAbortControllers || {};

/**
 * Función Universal para inyectar HTML en el destino correspondiente (main, div o dialog)
 */
window.renderHtmlToTarget = function(html, target = 'main', targetId = '', dialogSize = 'lg', title = 'Catálogo') {
    if (target === 'dialog') {
        if (typeof window.showConfirmDialog === 'function') {
            window.showConfirmDialog(
                title || 'Catálogo',
                html,
                null,
                dialogSize || 'lg',
                null,
                true // Ocultar botón de cancelar por defecto
            );
        } else {
            console.error('showConfirmDialog no está disponible.');
        }
    } else if (target === 'div' && targetId) {
        const container = document.getElementById(targetId);
        if (container) {
            container.innerHTML = html;
        } else {
            console.warn(`No se encontró el contenedor div con id '${targetId}'.`);
        }
    } else {
        const mainEl = document.getElementById('main-content');
        if (mainEl) mainEl.innerHTML = html;
    }

    // Auto-ejecutar inicialización de elementos embebidos y fórmulas reactivas
    setTimeout(() => {
        if (typeof window.forms_index === 'function') {
            window.forms_index();
        }
        document.querySelectorAll('.form-dynamic-entity').forEach(form => {
            if (typeof window.recalculateFormReactiveState === 'function') {
                window.recalculateFormReactiveState(form);
            }
        });
    }, 80);
};

/**
 * Helper para extraer contexto exacto desde el contenedor de tarjeta o formulario principal
 */
window.getFormsActiveContext = function(el) {
    const container = el ? el.closest('.catalog-container-card, .form-dynamic-entity, .embedded-catalog-box') : document.querySelector('.catalog-container-card, .form-dynamic-entity');
    if (!container) {
        return {
            coleccion: '',
            target: 'main',
            targetId: '',
            dialogSize: 'lg',
            parentField: '',
            parentId: '',
            extraFilters: null
        };
    }

    let extraFilters = null;
    const rawFilters = container.getAttribute('data-filters');
    if (rawFilters) {
        try { extraFilters = JSON.parse(rawFilters); } catch(e) {}
    }

    return {
        coleccion: container.getAttribute('data-coleccion') || container.getAttribute('data-catalog') || '',
        target: container.getAttribute('data-target') || 'main',
        targetId: container.getAttribute('data-target-id') || '',
        dialogSize: container.getAttribute('data-dialog-size') || 'lg',
        parentField: container.getAttribute('data-parent-field') || '',
        parentId: container.getAttribute('data-parent-id') || '',
        extraFilters: extraFilters
    };
};

/**
 * Refresca o navega dentro del mismo target (main, div o dialog) con cancelación de peticiones obsoletas
 */
window.refreshFormsView = async function(metodo, datos, title = 'Catálogo') {
    const token = localStorage.getItem('consultores_token');
    const targetKey = `${datos.target}_${datos.targetId || 'main'}`;

    // Cancelar petición previa pendiente en este mismo contenedor si existiera
    if (window.__formsActiveAbortControllers[targetKey]) {
        try {
            window.__formsActiveAbortControllers[targetKey].abort();
        } catch(e) {}
    }

    const abortController = new AbortController();
    window.__formsActiveAbortControllers[targetKey] = abortController;

    try {
        console.log(`[refreshFormsView] Solicitando ${metodo} con datos:`, datos);
        const response = await fetch('/api', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token, metodo, datos }),
            signal: abortController.signal
        });

        const result = await response.json();
        if (!response.ok) throw new Error(result.message || 'Error en la petición');

        if (result.data && result.data.textbody) {
            window.renderHtmlToTarget(
                result.data.textbody,
                datos.target,
                datos.targetId,
                datos.dialogSize,
                title
            );
        }
    } catch (e) {
        if (e.name === 'AbortError') {
            console.log(`[refreshFormsView] Petición cancelada para ${targetKey}`);
            return;
        }
        console.error('Error al refrescar vista forms:', e);
        if (typeof window.showToast === 'function') window.showToast(e.message, 'error');
    } finally {
        if (window.__formsActiveAbortControllers[targetKey] === abortController) {
            delete window.__formsActiveAbortControllers[targetKey];
        }
    }
};

/**
 * Función Global para abrir cualquier catálogo desde JS con soporte Maestro-Detalle y Filtros
 */
window.abrirCatalogo = async function(params = {}) {
    const coleccion = params.coleccion || params.catalog;
    if (!coleccion) {
        console.error('abrirCatalogo: Debe especificar la propiedad "coleccion".');
        return;
    }

    const target = params.target || 'dialog';
    const targetId = params.targetId || '';
    const dialogSize = params.dialogSize || 'lg';
    const title = params.title || '';
    const search = params.search || '';
    const page = params.page || 1;
    const parentField = params.parentField || '';
    const parentId = params.parentId || '';
    const extraFilters = params.extraFilters || params.filters || null;

    const token = localStorage.getItem('consultores_token');
    const targetKey = `${target}_${targetId || 'main'}`;

    if (window.__formsActiveAbortControllers[targetKey]) {
        try { window.__formsActiveAbortControllers[targetKey].abort(); } catch(e) {}
    }

    const abortController = new AbortController();
    window.__formsActiveAbortControllers[targetKey] = abortController;

    try {
        const response = await fetch('/api', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                token: token,
                metodo: 'ListarForm',
                datos: {
                    coleccion: coleccion,
                    search: search,
                    page: page,
                    target: target,
                    targetId: targetId,
                    dialogSize: dialogSize,
                    parentField: parentField,
                    parentId: parentId,
                    extraFilters: extraFilters
                }
            }),
            signal: abortController.signal
        });

        const result = await response.json();
        if (!response.ok) throw new Error(result.message || 'Error al cargar catálogo');

        if (result.data && result.data.textbody) {
            const catalogTitle = title || (result.data.metadata ? result.data.metadata.plural : 'Catálogo');
            window.renderHtmlToTarget(result.data.textbody, target, targetId, dialogSize, catalogTitle);
        }
    } catch (err) {
        if (err.name === 'AbortError') return;
        console.error(`Error en abrirCatalogo (${coleccion}):`, err);
        if (typeof window.showToast === 'function') {
            window.showToast(err.message, 'error');
        }
    } finally {
        if (window.__formsActiveAbortControllers[targetKey] === abortController) {
            delete window.__formsActiveAbortControllers[targetKey];
        }
    }
};

/**
 * Función principal forms_index (se encarga del auto-load de contenedores embebidos exactamente UNA sola vez)
 */
function forms_index() {
    document.querySelectorAll('.embedded-catalog-box[data-autoload="true"]').forEach(box => {
        if (box.dataset.autoloadDone || box.dataset.autoloading) {
            return;
        }

        const cat = box.getAttribute('data-embedded-catalog') || box.getAttribute('data-catalog');
        const pField = box.getAttribute('data-parent-field');
        const pId = box.getAttribute('data-parent-id');
        let filters = null;
        try { filters = JSON.parse(box.getAttribute('data-filters') || ''); } catch(e) {}

        if (pField && !pId) {
            box.innerHTML = `
                <div class="p-4 text-center text-muted">
                    <i class="ti ti-info-circle fs-2 text-primary d-block mb-2"></i>
                    <strong>Guarda primero este registro principal</strong> para habilitar la vinculación y visualización automática de sus elementos de detalle.
                </div>
            `;
            box.dataset.autoloadDone = 'true';
            return;
        }

        box.dataset.autoloading = 'true';
        box.dataset.autoloadDone = 'true';

        if (cat) {
            window.abrirCatalogo({
                coleccion: cat,
                target: 'div',
                targetId: box.id,
                parentField: pField,
                parentId: pId,
                extraFilters: filters
            });
        }
    });
}

// -----------------------------------------------------------------------------
// DELEGACIÓN GLOBAL DE EVENTOS (Captura Prioritaria con Limpieza de Anteriores)
// -----------------------------------------------------------------------------
if (window.__omniaFormsClickHandler) {
    document.removeEventListener('click', window.__omniaFormsClickHandler, true);
}
if (window.__omniaFormsKeydownHandler) {
    document.removeEventListener('keydown', window.__omniaFormsKeydownHandler, true);
}

window.__omniaFormsClickHandler = async function(event) {
    // 1. Botón Abrir Catálogo Dinámico (SOLO botones o enlaces reales)
    const btnOpenCat = event.target.closest('button[data-action="open-catalog"], a[data-action="open-catalog"], button[data-catalog], a[data-catalog]');
    if (btnOpenCat && !event.target.closest('.action-create-form, .action-edit-form, .action-delete-form, .action-save-form, .action-back-list, .btn-trigger-search, .page-nav-form')) {
        event.preventDefault();
        event.stopPropagation();
        const coleccion = btnOpenCat.getAttribute('data-catalog') || btnOpenCat.getAttribute('data-coleccion');
        const target = btnOpenCat.getAttribute('data-target') || 'dialog';
        const targetId = btnOpenCat.getAttribute('data-target-id') || '';
        const dialogSize = btnOpenCat.getAttribute('data-dialog-size') || 'lg';
        const title = btnOpenCat.getAttribute('data-dialog-title') || btnOpenCat.innerText.trim();
        const parentField = btnOpenCat.getAttribute('data-parent-field') || '';
        const parentId = btnOpenCat.getAttribute('data-parent-id') || '';
        let extraFilters = null;
        try { extraFilters = JSON.parse(btnOpenCat.getAttribute('data-filters') || ''); } catch(e) {}

        if (parentField && !parentId) {
            if (typeof window.showToast === 'function') {
                window.showToast('Por favor guarda primero este registro principal antes de agregarle elementos de detalle.', 'info');
            } else {
                alert('Por favor guarda primero este registro principal antes de agregarle elementos de detalle.');
            }
            return;
        }

        if (coleccion) {
            window.abrirCatalogo({ coleccion, target, targetId, dialogSize, title, parentField, parentId, extraFilters });
        }
        return;
    }

    // 2. Botón Crear Registro (.action-create-form)
    const btnCreate = event.target.closest('.action-create-form');
    if (btnCreate) {
        event.preventDefault();
        event.stopPropagation();
        const ctx = window.getFormsActiveContext(btnCreate);
        console.log('[forms.js] Click Crear Registro:', ctx);
        window.refreshFormsView('formAddDynamic', {
            coleccion: ctx.coleccion,
            target: ctx.target,
            targetId: ctx.targetId,
            dialogSize: ctx.dialogSize,
            parentField: ctx.parentField,
            parentId: ctx.parentId,
            extraFilters: ctx.extraFilters
        });
        return;
    }

    // 3. Botón Volver al Listado (.action-back-list)
    const btnBack = event.target.closest('.action-back-list');
    if (btnBack) {
        event.preventDefault();
        event.stopPropagation();
        const ctx = window.getFormsActiveContext(btnBack);
        console.log('[forms.js] Click Volver al Listado:', ctx);
        window.refreshFormsView('ListarForm', {
            coleccion: ctx.coleccion,
            target: ctx.target,
            targetId: ctx.targetId,
            dialogSize: ctx.dialogSize,
            parentField: ctx.parentField,
            parentId: ctx.parentId,
            extraFilters: ctx.extraFilters
        });
        return;
    }

    // 4. Botón Editar Registro (.action-edit-form)
    const btnEdit = event.target.closest('.action-edit-form');
    if (btnEdit) {
        event.preventDefault();
        event.stopPropagation();
        const id = btnEdit.getAttribute('data-id');
        const ctx = window.getFormsActiveContext(btnEdit);
        console.log('[forms.js] Click Editar Registro:', id, ctx);
        window.refreshFormsView('formAddDynamic', {
            coleccion: ctx.coleccion,
            _id: id,
            target: ctx.target,
            targetId: ctx.targetId,
            dialogSize: ctx.dialogSize,
            parentField: ctx.parentField,
            parentId: ctx.parentId,
            extraFilters: ctx.extraFilters
        });
        return;
    }

    // 5. Botón Eliminar Registro (.action-delete-form)
    const btnDelete = event.target.closest('.action-delete-form');
    if (btnDelete) {
        event.preventDefault();
        event.stopPropagation();
        const id = btnDelete.getAttribute('data-id');
        const nombre = btnDelete.getAttribute('data-nombre') || 'este registro';
        const ctx = window.getFormsActiveContext(btnDelete);

        const executeDelete = async () => {
            const virtualForm = document.createElement('form');
            
            const idInput = document.createElement('input');
            idInput.type = 'hidden';
            idInput.name = '_id';
            idInput.value = id;
            virtualForm.appendChild(idInput);

            const colInput = document.createElement('input');
            colInput.type = 'hidden';
            colInput.name = 'coleccion';
            colInput.value = ctx.coleccion;
            virtualForm.appendChild(colInput);

            const res = await window.callFormDbAPI('deleteForm', virtualForm, false);
            if (res && res.message) {
                window.showToast(res.message, 'success');
            }

            // Sincronizar campos del maestro activo si hubo Rollup
            if (res && res.masterUpdates) {
                const masterUp = res.masterUpdates;
                const parentForms = document.querySelectorAll(`.form-dynamic-entity[data-coleccion="${masterUp.masterCollection}"]`);
                parentForms.forEach(parentForm => {
                    Object.entries(masterUp.updates).forEach(([fieldName, val]) => {
                        const inp = parentForm.querySelector(`input[name="${fieldName}"], select[name="${fieldName}"]`);
                        if (inp) {
                            inp.value = val;
                        }
                    });
                    if (typeof window.recalculateFormReactiveState === 'function') {
                        window.recalculateFormReactiveState(parentForm);
                    }
                });
            }

            // Refrescar cualquier tabla embebida de este catálogo hijo en pantalla
            document.querySelectorAll('.embedded-catalog-box').forEach(box => {
                const boxCat = box.getAttribute('data-embedded-catalog') || box.getAttribute('data-catalog');
                if (boxCat === ctx.coleccion) {
                    const pField = box.getAttribute('data-parent-field');
                    const pId = box.getAttribute('data-parent-id');
                    let filters = null;
                    try { filters = JSON.parse(box.getAttribute('data-filters') || ''); } catch(e) {}
                    window.abrirCatalogo({
                        coleccion: boxCat,
                        target: 'div',
                        targetId: box.id,
                        parentField: pField,
                        parentId: pId,
                        extraFilters: filters
                    });
                }
            });

            window.refreshFormsView('ListarForm', {
                coleccion: ctx.coleccion,
                target: ctx.target,
                targetId: ctx.targetId,
                dialogSize: ctx.dialogSize,
                parentField: ctx.parentField,
                parentId: ctx.parentId,
                extraFilters: ctx.extraFilters
            });
        };

        if (typeof window.showConfirmDialog === 'function') {
            window.showConfirmDialog(
                '¿Confirmar Eliminación?',
                `¿Estás seguro de que deseas eliminar <b>${nombre}</b>? Esta acción no se puede deshacer.`,
                executeDelete
            );
        } else if (confirm(`¿Estás seguro de que deseas eliminar ${nombre}?`)) {
            executeDelete();
        }
        return;
    }

    // 6. Botón Buscar Lupa (.btn-trigger-search)
    const btnSearch = event.target.closest('.btn-trigger-search');
    if (btnSearch) {
        event.preventDefault();
        event.stopPropagation();
        const card = btnSearch.closest('.catalog-container-card');
        const ctx = window.getFormsActiveContext(btnSearch);
        const searchInput = card ? card.querySelector('.input-search-catalog') : null;
        const searchValue = searchInput ? searchInput.value.trim() : '';
        console.log('[forms.js] Click Buscar:', searchValue, ctx);
        window.refreshFormsView('ListarForm', {
            coleccion: ctx.coleccion,
            search: searchValue,
            target: ctx.target,
            targetId: ctx.targetId,
            dialogSize: ctx.dialogSize,
            parentField: ctx.parentField,
            parentId: ctx.parentId,
            extraFilters: ctx.extraFilters
        });
        return;
    }

    // 7. Paginación (.page-nav-form)
    const btnPage = event.target.closest('.page-nav-form');
    if (btnPage) {
        event.preventDefault();
        event.stopPropagation();
        const page = btnPage.getAttribute('data-page');
        const card = btnPage.closest('.catalog-container-card');
        const ctx = window.getFormsActiveContext(btnPage);
        const searchInput = card ? card.querySelector('.input-search-catalog') : null;
        const searchValue = searchInput ? searchInput.value.trim() : '';
        window.refreshFormsView('ListarForm', {
            coleccion: ctx.coleccion,
            page: page,
            search: searchValue,
            target: ctx.target,
            targetId: ctx.targetId,
            dialogSize: ctx.dialogSize,
            parentField: ctx.parentField,
            parentId: ctx.parentId,
            extraFilters: ctx.extraFilters
        });
        return;
    }

    // 8. Botón Guardar Formulario (.action-save-form)
    const btnSave = event.target.closest('.action-save-form');
    if (btnSave) {
        event.preventDefault();
        event.stopPropagation();
        const container = btnSave.closest('.form-dynamic-entity');
        if (!container) return;

        const ctx = window.getFormsActiveContext(container);

        // Validar campos requeridos dentro de este formulario/subformulario específico
        let isValid = true;
        const requiredFields = Array.from(container.querySelectorAll('[required]')).filter(input => {
            const closestEntity = input.closest('.form-dynamic-entity');
            return closestEntity === container && input.type !== 'checkbox' && input.type !== 'radio';
        });

        requiredFields.forEach(input => {
            if (!input.value || input.value.trim() === '') {
                isValid = false;
                input.classList.add('is-invalid');
            } else {
                input.classList.remove('is-invalid');
            }
        });

        if (!isValid) {
            const firstInvalid = container.querySelector('.is-invalid');
            if (firstInvalid) {
                const pane = firstInvalid.closest('.tab-pane');
                if (pane && !pane.classList.contains('active')) {
                    const tabId = pane.id;
                    const tabLink = container.querySelector(`a[href="#${tabId}"]`);
                    if (tabLink && typeof bootstrap !== 'undefined' && bootstrap.Tab) {
                        bootstrap.Tab.getOrCreateInstance(tabLink).show();
                    }
                }
                setTimeout(() => firstInvalid.focus(), 150);
            }
            if (typeof window.showToast === 'function') {
                window.showToast('Por favor completa todos los campos obligatorios.', 'warning');
            }
            return;
        }

        // Construir formulario virtual recolectando solo los inputs de este formulario/subformulario específico (aislamiento estricto)
        const virtualForm = document.createElement('form');
        const addedNames = new Set();
        const allInputs = Array.from(container.querySelectorAll('input[name], select[name], textarea[name]')).filter(input => {
            const closestEntity = input.closest('.form-dynamic-entity');
            return closestEntity === container;
        });

        allInputs.forEach(input => {
            if (!input.name || addedNames.has(input.name)) return;
            addedNames.add(input.name);

            const hidden = document.createElement('input');
            hidden.type = 'hidden';
            hidden.name = input.name;

            // Si es el campo padre y viene un parentId activo, asegurar el valor del padre
            if (input.name === ctx.parentField && ctx.parentId) {
                hidden.value = ctx.parentId;
            } else if (input.type === 'checkbox') {
                hidden.value = input.checked ? 'true' : 'false';
            } else {
                hidden.value = input.value;
            }
            virtualForm.appendChild(hidden);
        });

        // Inyección de claves foráneas solo si no estaban en allInputs
        if (ctx.parentField && ctx.parentId && !addedNames.has(ctx.parentField)) {
            const hiddenParentDirect = document.createElement('input');
            hiddenParentDirect.type = 'hidden';
            hiddenParentDirect.name = ctx.parentField;
            hiddenParentDirect.value = ctx.parentId;
            virtualForm.appendChild(hiddenParentDirect);
        }

        if (ctx.parentField && ctx.parentId) {
            const hiddenParentField = document.createElement('input');
            hiddenParentField.type = 'hidden';
            hiddenParentField.name = 'parentField';
            hiddenParentField.value = ctx.parentField;
            virtualForm.appendChild(hiddenParentField);

            const hiddenParentId = document.createElement('input');
            hiddenParentId.type = 'hidden';
            hiddenParentId.name = 'parentId';
            hiddenParentId.value = ctx.parentId;
            virtualForm.appendChild(hiddenParentId);
        }

        window.callFormDbAPI('InsertForm', virtualForm, true).then(result => {
            if (result && result.message) {
                window.showToast(result.message, 'success');
                window.refreshFormsView('ListarForm', {
                    coleccion: ctx.coleccion,
                    target: ctx.target,
                    targetId: ctx.targetId,
                    dialogSize: ctx.dialogSize,
                    parentField: ctx.parentField,
                    parentId: ctx.parentId,
                    extraFilters: ctx.extraFilters
                });

                // Si se actualizaron Rollups en el documento Maestro, sincronizar campos en el formulario maestro activo
                if (result.masterUpdates) {
                    const masterUp = result.masterUpdates;
                    const parentForms = document.querySelectorAll(`.form-dynamic-entity[data-coleccion="${masterUp.masterCollection}"]`);
                    parentForms.forEach(parentForm => {
                        Object.entries(masterUp.updates).forEach(([fieldName, val]) => {
                            const inp = parentForm.querySelector(`input[name="${fieldName}"], select[name="${fieldName}"]`);
                            if (inp) {
                                inp.value = val;
                            }
                        });
                        if (typeof window.recalculateFormReactiveState === 'function') {
                            window.recalculateFormReactiveState(parentForm);
                        }
                    });
                }

                // Refrescar cualquier tabla embebida de este catálogo hijo en pantalla
                document.querySelectorAll('.embedded-catalog-box').forEach(box => {
                    const boxCat = box.getAttribute('data-embedded-catalog') || box.getAttribute('data-catalog');
                    if (boxCat === ctx.coleccion) {
                        const pField = box.getAttribute('data-parent-field');
                        const pId = box.getAttribute('data-parent-id');
                        let filters = null;
                        try { filters = JSON.parse(box.getAttribute('data-filters') || ''); } catch(e) {}
                        window.abrirCatalogo({
                            coleccion: boxCat,
                            target: 'div',
                            targetId: box.id,
                            parentField: pField,
                            parentId: pId,
                            extraFilters: filters
                        });
                    }
                });
            }
        }).catch(err => {
            console.error('Error al guardar registro:', err);
        });
        return;
    }
};

window.__omniaFormsKeydownHandler = function(event) {
    if (event.key === 'Enter') {
        const searchInput = event.target.closest('.input-search-catalog');
        if (searchInput) {
            event.preventDefault();
            event.stopPropagation();
            const card = searchInput.closest('.catalog-container-card');
            const ctx = window.getFormsActiveContext(searchInput);
            const searchValue = searchInput.value.trim();
            console.log('[forms.js] Enter Buscar:', searchValue, ctx);
            window.refreshFormsView('ListarForm', {
                coleccion: ctx.coleccion,
                search: searchValue,
                target: ctx.target,
                targetId: ctx.targetId,
                dialogSize: ctx.dialogSize,
                parentField: ctx.parentField,
                parentId: ctx.parentId,
                extraFilters: ctx.extraFilters
            });
        }
    }
};

/**
 * =========================================================================
 * MOTOR REACTIVO DE FÓRMULAS, ROLLUPS Y VISIBILIDAD CONDICIONAL (SHOW-IF)
 * =========================================================================
 */

window.evaluateFormulas = function(container) {
    if (!container) return;
    const calcInputs = container.querySelectorAll('input[data-formula], select[data-formula], textarea[data-formula]');
    if (!calcInputs || calcInputs.length === 0) return;

    // Recolectar mapa de valores actuales de todos los inputs del formulario
    const values = {};
    const allInputs = container.querySelectorAll('input[name], select[name], textarea[name]');
    allInputs.forEach(inp => {
        if (!inp.name) return;
        if (inp.type === 'checkbox') {
            values[inp.name] = inp.checked;
        } else if (inp.type === 'number') {
            values[inp.name] = inp.value !== '' ? parseFloat(inp.value) : 0;
        } else {
            const num = parseFloat(inp.value);
            values[inp.name] = !isNaN(num) && inp.value.trim() === String(num) ? num : (inp.value || '');
        }
    });

    calcInputs.forEach(targetInput => {
        const formula = targetInput.getAttribute('data-formula');
        if (!formula) return;

        try {
            // Funciones auxiliares para fórmulas
            const CONCAT = (...args) => args.join('');
            const UPPER = (str) => String(str || '').toUpperCase();
            const LOWER = (str) => String(str || '').toLowerCase();
            const ROUND = (val, dec = 2) => {
                const n = Number(val);
                return isNaN(n) ? 0 : Number(n.toFixed(dec));
            };
            const ABS = (val) => Math.abs(Number(val) || 0);
            const IF = (cond, vTrue, vFalse) => cond ? vTrue : vFalse;
            const TODAY = () => new Date();
            const DIFF_YEARS = (d1, d2) => {
                const date1 = new Date(d1);
                const date2 = d2 ? new Date(d2) : new Date();
                if (isNaN(date1.getTime()) || isNaN(date2.getTime())) return 0;
                let age = date2.getFullYear() - date1.getFullYear();
                const m = date2.getMonth() - date1.getMonth();
                if (m < 0 || (m === 0 && date2.getDate() < date1.getDate())) age--;
                return age < 0 ? 0 : age;
            };
            const DIFF_DAYS = (d1, d2) => {
                const date1 = new Date(d1);
                const date2 = d2 ? new Date(d2) : new Date();
                if (isNaN(date1.getTime()) || isNaN(date2.getTime())) return 0;
                const diffTime = Math.abs(date2 - date1);
                return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
            };

            // Reemplazo seguro de variables (ordenadas de mayor a menor longitud)
            const varNames = Object.keys(values).sort((a, b) => b.length - a.length);
            let expr = formula;

            const contextParamNames = [];
            const contextParamValues = [];

            varNames.forEach((varName, idx) => {
                const regex = new RegExp(`\\b${varName.replace(/\./g, '\\.')}\\b`, 'g');
                if (regex.test(expr)) {
                    const safeParam = `_v_${idx}`;
                    expr = expr.replace(regex, safeParam);
                    contextParamNames.push(safeParam);
                    contextParamValues.push(values[varName] !== undefined ? values[varName] : 0);
                }
            });

            const evalFn = new Function('CONCAT', 'UPPER', 'LOWER', 'ROUND', 'ABS', 'IF', 'TODAY', 'DIFF_YEARS', 'DIFF_DAYS', ...contextParamNames, `return (${expr});`);
            const result = evalFn(CONCAT, UPPER, LOWER, ROUND, ABS, IF, TODAY, DIFF_YEARS, DIFF_DAYS, ...contextParamValues);

            if (result !== undefined && result !== null && !isNaN(result)) {
                const isCurrency = targetInput.step === '0.01' || targetInput.type === 'number';
                const formattedVal = (typeof result === 'number' && isCurrency && !Number.isInteger(result)) ? result.toFixed(2) : String(result);
                if (targetInput.value !== formattedVal) {
                    targetInput.value = formattedVal;
                }
            } else if (typeof result === 'string') {
                if (targetInput.value !== result) {
                    targetInput.value = result;
                }
            }
        } catch (err) {
            // Silencioso mientras el usuario tipea
        }
    });
};

window.evaluateVisibilityRules = function(container) {
    if (!container) return;
    const containersWithShowIf = container.querySelectorAll('.form-field-container[data-show-if]');
    if (!containersWithShowIf || containersWithShowIf.length === 0) return;

    // Mapa de valores actuales
    const values = {};
    const allInputs = container.querySelectorAll('input[name], select[name], textarea[name]');
    allInputs.forEach(inp => {
        if (!inp.name) return;
        if (inp.type === 'checkbox') {
            values[inp.name] = inp.checked;
        } else if (inp.type === 'number') {
            values[inp.name] = inp.value !== '' ? parseFloat(inp.value) : 0;
        } else {
            values[inp.name] = inp.value;
        }
    });

    containersWithShowIf.forEach(box => {
        const condition = box.getAttribute('data-show-if');
        if (!condition) return;

        try {
            const varNames = Object.keys(values).sort((a, b) => b.length - a.length);
            let expr = condition;
            const contextParamNames = [];
            const contextParamValues = [];

            varNames.forEach((varName, idx) => {
                const regex = new RegExp(`\\b${varName.replace(/\./g, '\\.')}\\b`, 'g');
                if (regex.test(expr)) {
                    const safeParam = `_c_${idx}`;
                    expr = expr.replace(regex, safeParam);
                    contextParamNames.push(safeParam);
                    contextParamValues.push(values[varName]);
                }
            });

            const evalCond = new Function(...contextParamNames, `return Boolean(${expr});`);
            const isVisible = evalCond(...contextParamValues);

            if (isVisible) {
                box.style.display = '';
                const innerInputs = box.querySelectorAll('[data-original-required]');
                innerInputs.forEach(i => i.setAttribute('required', ''));
            } else {
                box.style.display = 'none';
                const innerInputs = box.querySelectorAll('[required]');
                innerInputs.forEach(i => {
                    i.setAttribute('data-original-required', 'true');
                    i.removeAttribute('required');
                    i.classList.remove('is-invalid');
                });
            }
        } catch (err) {
            // Silencioso
        }
    });
};

window.recalculateFormReactiveState = function(container) {
    if (!container) return;
    window.evaluateFormulas(container);
    window.evaluateVisibilityRules(container);
};

window.__omniaFormsInputHandler = function(event) {
    const target = event.target;
    if (target && target.closest('.form-dynamic-entity')) {
        const container = target.closest('.form-dynamic-entity');
        window.recalculateFormReactiveState(container);
    }
};

window.__omniaFormsChangeHandler = function(event) {
    const target = event.target;
    if (target && target.closest('.form-dynamic-entity')) {
        const container = target.closest('.form-dynamic-entity');
        window.recalculateFormReactiveState(container);
    }
};

document.addEventListener('click', window.__omniaFormsClickHandler, true);
document.addEventListener('keydown', window.__omniaFormsKeydownHandler, true);
document.addEventListener('input', window.__omniaFormsInputHandler, true);
document.addEventListener('change', window.__omniaFormsChangeHandler, true);

// Exponer funciones al scope global
window.forms_index = forms_index;
