const { getModelDefinition, extractFormFields, getValueByPath } = require('./utils.js');
const { obtenerPorId } = require('./service.js');
const APIError = require('../../utils/APIError.js');

/**
 * Renderiza un campo individual o widget de formulario
 */
function renderSingleField(field, RECORD_DATA, isEditing, parentId = '', idPrefix = '', parentField = '') {
    const colClass = `col-md-${field.gridCols !== undefined ? field.gridCols : 6}`;
    const inputId = `${idPrefix}input-${field.name.replace(/\./g, '-')}`;
    
    // Obtención de valor con soporte nativo de dot-notation y herencia de parentId
    let rawVal = getValueByPath(RECORD_DATA, field.name);
    if (rawVal === undefined || rawVal === null || rawVal === '') {
        if (parentId && (field.name === 'tipoBienId' || field.name === 'reclamoId' || (parentField && field.name === parentField) || field.parentField === field.name)) {
            rawVal = parentId;
        } else {
            rawVal = isEditing ? '' : (field.default !== undefined ? field.default : '');
        }
    }

    // Si es un campo de clave foránea o está oculto, devolver como input hidden limpio (sin ocupar espacio visual)
    const isForeignKey = (parentField && field.name === parentField) || 
                         (parentId && (field.name === 'tipoBienId' || field.name === 'reclamoId')) || 
                         (field.name.endsWith('Id') && (field.readonly || field.component === 'hidden'));

    if (field.component === 'hidden' || (field.ui && field.ui.hidden) || isForeignKey) {
        return `<input type="hidden" class="form-field-input" name="${field.name}" id="${inputId}" value="${rawVal}">`;
    }

    const hasFormula = !!field.formula;
    const hasRollup = !!field.rollup;
    const isCalculated = hasFormula || hasRollup;
    const isReadonly = isCalculated || field.readonly || (isEditing && field.readonlyOnEdit);
    const requiredAttr = field.required && !isCalculated ? 'required' : '';
    const readonlyAttr = isReadonly ? 'readonly style="background-color: #f8fafc; cursor: not-allowed;"' : '';
    const requiredLabelClass = field.required && !isCalculated ? 'required' : '';
    const helpTextHtml = field.helpText ? `<small class="form-text text-muted">${field.helpText}</small>` : '';

    const calcBadge = hasFormula 
        ? ` <span class="badge bg-blue-lt ms-1" style="font-size: 0.65rem; vertical-align: middle;" title="Calculado: ${field.formula.replace(/"/g, '&quot;')}"><i class="ti ti-calculator me-1"></i>Calculado</span>`
        : (hasRollup ? ` <span class="badge bg-purple-lt ms-1" style="font-size: 0.65rem; vertical-align: middle;" title="Rollup Agregación"><i class="ti ti-sum me-1"></i>Rollup: ${field.rollup.operation || 'SUM'}</span>` : '');

    const formulaDataAttr = hasFormula ? `data-formula="${field.formula.replace(/"/g, '&quot;')}"` : '';
    const rollupDataAttr = hasRollup ? `data-rollup="${JSON.stringify(field.rollup).replace(/"/g, '&quot;')}"` : '';
    const showIfContainerAttr = field.showIf ? `data-show-if="${field.showIf.replace(/"/g, '&quot;')}"` : '';
    const containerClasses = `${colClass} form-field-container`;

    // 1. SEPARADOR DE SECCIÓN (Widget Visual)
    if (field.component === 'section_header') {
        const secIcon = (field.placeholder || 'ti ti-category');
        return `
            <div class="col-12 mt-4 mb-2 form-field-container" data-field-name="${field.name}" ${showIfContainerAttr}>
                <h4 class="text-primary border-bottom pb-2 mb-1 d-flex align-items-center">
                    <i class="${secIcon} me-2"></i> ${field.label}
                </h4>
                ${helpTextHtml}
            </div>
        `;
    }

    // 2. BOTÓN DE ACCIÓN / CATÁLOGO (Widget Interactivo)
    if (field.component === 'button') {
        const btnCfg = field.buttonConfig || {};
        const btnStyle = btnCfg.btnStyle || 'btn-outline-primary';
        const btnIcon = btnCfg.btnIcon || 'ti ti-external-link';
        const btnCatalog = btnCfg.catalog || '';
        const btnTarget = btnCfg.target || 'dialog';
        const btnDialogSize = btnCfg.dialogSize || 'lg';
        const btnParentField = field.parentField || btnCfg.parentField || '';
        const btnParentId = RECORD_DATA._id || parentId || '';
        const btnFiltersJson = field.extraFilters ? JSON.stringify(field.extraFilters).replace(/"/g, '&quot;') : '';

        return `
            <div class="${containerClasses} d-flex align-items-end mb-2" data-field-name="${field.name}" ${showIfContainerAttr}>
                <button type="button" class="btn ${btnStyle} w-100" 
                        data-action="open-catalog"
                        data-catalog="${btnCatalog}"
                        data-target="${btnTarget}"
                        data-dialog-size="${btnDialogSize}"
                        data-parent-field="${btnParentField}"
                        data-parent-id="${btnParentId}"
                        data-filters="${btnFiltersJson}">
                    <i class="${btnIcon} me-1"></i> ${field.label}
                </button>
                ${helpTextHtml}
            </div>
        `;
    }

    // 3. CONTENEDOR DIV / SUB-CATÁLOGO EMBEBIDO (Widget Maestro-Detalle)
    if (field.component === 'catalog_container') {
        const cntCfg = field.containerConfig || {};
        const cntCatalog = cntCfg.catalog || '';
        const cntAutoLoad = cntCfg.autoLoad !== false;
        const containerDivId = cntCfg.targetId || `embedded-cat-${field.name.replace(/\./g, '-')}-${new Date().getTime()}`;
        const cntParentField = field.parentField || cntCfg.parentField || '';
        const cntParentId = RECORD_DATA._id || parentId || '';
        const cntFiltersJson = field.extraFilters ? JSON.stringify(field.extraFilters).replace(/"/g, '&quot;') : '';

        return `
            <div class="${containerClasses} mb-3" data-field-name="${field.name}" ${showIfContainerAttr}>
                <div class="card border">
                    <div class="card-header bg-light d-flex justify-content-between align-items-center py-2">
                        <strong class="text-secondary"><i class="ti ti-table me-1"></i>${field.label}</strong>
                        <small class="text-muted">${cntCatalog ? 'Catálogo: ' + cntCatalog : ''}</small>
                    </div>
                    <div class="card-body p-0">
                        <div id="${containerDivId}" class="embedded-catalog-box"
                             data-autoload="${cntAutoLoad}"
                             data-embedded-catalog="${cntCatalog}"
                             data-target="div"
                             data-target-id="${containerDivId}"
                             data-parent-field="${cntParentField}"
                             data-parent-id="${cntParentId}"
                             data-filters="${cntFiltersJson}">
                            <div class="p-3 text-center text-muted">
                                <i class="ti ti-loader animate-spin me-1"></i> Cargando contenido embebido...
                            </div>
                        </div>
                    </div>
                </div>
                ${helpTextHtml}
            </div>
        `;
    }

    // 4. COMPONENTES ESTÁNDAR
    switch (field.component) {
        case 'checkbox':
        case 'switch': {
            const isChecked = rawVal === true || rawVal === 'true' || rawVal === 1;
            return `
                <div class="${containerClasses}" data-field-name="${field.name}" ${showIfContainerAttr}>
                    <div class="form-check form-switch mt-4">
                        <input class="form-check-input form-field-input ${isCalculated ? 'form-field-calculated' : ''}" type="checkbox" name="${field.name}" id="${inputId}" 
                               value="true" ${isChecked ? 'checked' : ''} ${readonlyAttr} ${formulaDataAttr} ${rollupDataAttr}>
                        <label class="form-check-label ${requiredLabelClass}" for="${inputId}">
                            ${field.label}${calcBadge}
                        </label>
                    </div>
                    ${helpTextHtml}
                </div>
            `;
        }

        case 'select': {
            const optionsHtml = (field.options || []).map(opt => {
                const optVal = typeof opt === 'object' ? opt.value : opt;
                const optLabel = typeof opt === 'object' ? opt.label : opt;
                const isSelected = String(rawVal) === String(optVal) ? 'selected' : '';
                return `<option value="${optVal}" ${isSelected}>${optLabel}</option>`;
            }).join('');

            return `
                <div class="${containerClasses}" data-field-name="${field.name}" ${showIfContainerAttr}>
                    <label class="form-label ${requiredLabelClass}" for="${inputId}">${field.label}${calcBadge}</label>
                    <select class="form-select form-field-input ${isCalculated ? 'form-field-calculated' : ''}" name="${field.name}" id="${inputId}" ${requiredAttr} ${readonlyAttr} ${formulaDataAttr} ${rollupDataAttr}>
                        <option value="">-- Seleccione una opción --</option>
                        ${optionsHtml}
                    </select>
                    ${helpTextHtml}
                </div>
            `;
        }

        case 'textarea': {
            return `
                <div class="${containerClasses}" data-field-name="${field.name}" ${showIfContainerAttr}>
                    <label class="form-label ${requiredLabelClass}" for="${inputId}">${field.label}${calcBadge}</label>
                    <textarea class="form-control form-field-input ${isCalculated ? 'form-field-calculated' : ''}" name="${field.name}" id="${inputId}" rows="3" 
                              placeholder="${field.placeholder}" ${requiredAttr} ${readonlyAttr} ${formulaDataAttr} ${rollupDataAttr}>${rawVal}</textarea>
                    ${helpTextHtml}
                </div>
            `;
        }

        case 'date': {
            let dateVal = '';
            if (rawVal) {
                const d = new Date(rawVal);
                if (!isNaN(d.getTime())) {
                    dateVal = d.toISOString().split('T')[0];
                }
            }
            return `
                <div class="${containerClasses}" data-field-name="${field.name}" ${showIfContainerAttr}>
                    <label class="form-label ${requiredLabelClass}" for="${inputId}">${field.label}${calcBadge}</label>
                    <input type="date" class="form-control form-field-input ${isCalculated ? 'form-field-calculated' : ''}" name="${field.name}" id="${inputId}" 
                           value="${dateVal}" ${requiredAttr} ${readonlyAttr} ${formulaDataAttr} ${rollupDataAttr}>
                    ${helpTextHtml}
                </div>
            `;
        }

        case 'number':
        case 'currency': {
            const minAttr = field.min !== null ? `min="${field.min}"` : '';
            const maxAttr = field.max !== null ? `max="${field.max}"` : '';
            const stepAttr = field.component === 'currency' ? 'step="0.01"' : 'step="any"';
            return `
                <div class="${containerClasses}" data-field-name="${field.name}" ${showIfContainerAttr}>
                    <label class="form-label ${requiredLabelClass}" for="${inputId}">${field.label}${calcBadge}</label>
                    <input type="number" class="form-control form-field-input ${isCalculated ? 'form-field-calculated' : ''}" name="${field.name}" id="${inputId}" 
                           placeholder="${field.placeholder}" value="${rawVal}" ${stepAttr} ${minAttr} ${maxAttr} ${requiredAttr} ${readonlyAttr} ${formulaDataAttr} ${rollupDataAttr}>
                    ${helpTextHtml}
                </div>
            `;
        }

        default: {
            const inputType = field.component === 'email' ? 'email' : (field.component === 'phone' ? 'tel' : 'text');
            const onInputAttr = field.uppercase ? `oninput="this.value = this.value.toUpperCase().replace(/\\s/g, '')"` : '';
            const maxLenAttr = field.maxlength ? `maxlength="${field.maxlength}"` : '';
            return `
                <div class="${containerClasses}" data-field-name="${field.name}" ${showIfContainerAttr}>
                    <label class="form-label ${requiredLabelClass}" for="${inputId}">${field.label}${calcBadge}</label>
                    <input type="${inputType}" class="form-control form-field-input ${isCalculated ? 'form-field-calculated' : ''}" name="${field.name}" id="${inputId}" 
                           placeholder="${field.placeholder}" value="${rawVal}" ${maxLenAttr} ${onInputAttr} ${requiredAttr} ${readonlyAttr} ${formulaDataAttr} ${rollupDataAttr}>
                    ${helpTextHtml}
                </div>
            `;
        }
    }
}

/**
 * Renderiza el cuerpo de campos del formulario soportando Tabs o Cards según la metadata
 */
function renderFormFieldsLayout(fields, RECORD_DATA, isEditing, parentId, idPrefix, parentField, layoutAgrupacion, coleccion, targetId) {
    // Si la disposición es 'tabs', agrupamos en pestañas
    if (layoutAgrupacion === 'tabs') {
        const tabs = [];
        let currentTab = {
            id: 'tab-gral',
            title: 'Datos Generales',
            icon: 'ti ti-info-circle',
            helpText: '',
            fieldsHtml: []
        };

        const hasSubdocGroups = fields.some(f => f.isGroup);
        const hasSectionHeaders = fields.some(f => !f.isGroup && f.component === 'section_header');

        if (hasSubdocGroups) {
            fields.forEach((item, idx) => {
                if (item.isGroup) {
                    const childHtml = item.childFields.map(child => renderSingleField(child, RECORD_DATA, isEditing, parentId, idPrefix, parentField)).join('');
                    tabs.push({
                        id: `tab-${idx}-${String(item.groupLabel || 'grupo').toLowerCase().replace(/[^a-z0-9]/g, '')}`,
                        title: item.groupLabel,
                        icon: item.groupIcon || 'ti ti-folder',
                        helpText: item.helpText || '',
                        fieldsHtml: [childHtml]
                    });
                } else {
                    currentTab.fieldsHtml.push(renderSingleField(item, RECORD_DATA, isEditing, parentId, idPrefix, parentField));
                }
            });
            if (currentTab.fieldsHtml.length > 0) {
                tabs.unshift(currentTab);
            }
        } else if (hasSectionHeaders) {
            let sectionCount = 0;
            fields.forEach((item) => {
                if (item.component === 'section_header') {
                    if (currentTab.fieldsHtml.length > 0) {
                        tabs.push(currentTab);
                    }
                    sectionCount++;
                    currentTab = {
                        id: `tab-${sectionCount}-${String(item.label || 'seccion').toLowerCase().replace(/[^a-z0-9]/g, '')}`,
                        title: item.label,
                        icon: item.placeholder || 'ti ti-category',
                        helpText: item.helpText || '',
                        fieldsHtml: []
                    };
                } else {
                    currentTab.fieldsHtml.push(renderSingleField(item, RECORD_DATA, isEditing, parentId, idPrefix, parentField));
                }
            });
            if (currentTab.fieldsHtml.length > 0) {
                tabs.push(currentTab);
            }
        } else {
            // No tiene grupos ni secciones, renderizar todo directo
            return fields.map(item => renderSingleField(item, RECORD_DATA, isEditing, parentId, idPrefix, parentField)).join('');
        }

        if (tabs.length <= 1) {
            return fields.map(item => renderSingleField(item, RECORD_DATA, isEditing, parentId, idPrefix, parentField)).join('');
        }

        const tabNavs = tabs.map((t, idx) => `
            <li class="nav-item" role="presentation">
                <a href="#${idPrefix}${t.id}" class="nav-link ${idx === 0 ? 'active' : ''}" data-bs-toggle="tab" role="tab">
                    <i class="${t.icon} me-1 text-primary"></i> ${t.title}
                </a>
            </li>
        `).join('');

        const tabPanes = tabs.map((t, idx) => `
            <div class="tab-pane fade ${idx === 0 ? 'show active' : ''}" id="${idPrefix}${t.id}" role="tabpanel">
                ${t.helpText ? `<p class="text-muted small mb-3">${t.helpText}</p>` : ''}
                <div class="row g-3">
                    ${t.fieldsHtml.join('')}
                </div>
            </div>
        `).join('');

        return `
            <div class="col-12">
                <div class="card border-0 shadow-none mb-0">
                    <div class="card-header border-bottom px-0 pt-0 bg-transparent">
                        <ul class="nav nav-tabs card-header-tabs w-100 mb-0" role="tablist">
                            ${tabNavs}
                        </ul>
                    </div>
                    <div class="card-body px-0 pt-3 pb-0">
                        <div class="tab-content">
                            ${tabPanes}
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    // Disposición 'cards' (por defecto)
    return fields.map(item => {
        if (item.isGroup) {
            const childHtml = item.childFields.map(child => renderSingleField(child, RECORD_DATA, isEditing, parentId, idPrefix, parentField)).join('');
            return `
                <div class="col-12 mb-3">
                    <div class="card border rounded bg-light-subtle shadow-none">
                        <div class="card-header bg-light py-2 px-3">
                            <h4 class="card-title text-primary mb-0 fs-4">
                                <i class="${item.groupIcon || 'ti ti-folder'} me-2"></i>${item.groupLabel}
                            </h4>
                        </div>
                        <div class="card-body p-3">
                            ${item.helpText ? `<p class="text-muted small mb-3">${item.helpText}</p>` : ''}
                            <div class="row g-3">
                                ${childHtml}
                            </div>
                        </div>
                    </div>
                </div>
            `;
        }
        return renderSingleField(item, RECORD_DATA, isEditing, parentId, idPrefix, parentField);
    }).join('');
}

/**
 * Devuelve el fragmento de HTML del formulario dinámico para cualquier catálogo
 */
async function formAddDynamic(method, datos = {}, userContext) {
    const coleccion = datos.coleccion || datos.model;
    if (!coleccion) {
        throw new APIError('Debe especificar el parámetro "coleccion" para generar el formulario.', 400);
    }

    const target = datos.target || 'main';
    const targetId = datos.targetId || '';
    const dialogSize = datos.dialogSize || 'lg';
    const parentField = datos.parentField || '';
    const parentId = datos.parentId || '';
    const extraFiltersJson = datos.extraFilters ? (typeof datos.extraFilters === 'string' ? datos.extraFilters : JSON.stringify(datos.extraFilters)) : '';

    const isSubform = target === 'div' && !!targetId;
    const idPrefix = isSubform ? `${coleccion}_${targetId}_` : '';

    const { Model, metadata, definition } = getModelDefinition(coleccion);
    const singular = metadata.singular || 'Registro';
    const catIcon = metadata.icono || 'ti ti-forms';
    const layoutAgrupacion = metadata.layoutAgrupacion || metadata.layout || 'cards';

    let RECORD_DATA = {};
    let isEditing = false;

    // Carga de datos si viene en modo edición
    if (datos && datos._id) {
        const doc = await obtenerPorId(Model, datos._id);
        if (doc) {
            RECORD_DATA = doc;
            isEditing = true;
        }
    }

    const fields = extractFormFields(definition);

    // Generación de controles según disposición (Tabs vs Cards)
    const inputsHtml = renderFormFieldsLayout(fields, RECORD_DATA, isEditing, parentId, idPrefix, parentField, layoutAgrupacion, coleccion, targetId);

    const titleText = isEditing 
        ? `Editar ${singular}: ${RECORD_DATA.descripcion || RECORD_DATA.nombre || RECORD_DATA.codigo || RECORD_DATA._id}`
        : `Crear Nuevo ${singular}`;

    // Si es un subformulario embebido dentro de un div o modal, usamos un <div> contenedor con onsubmit falso para evitar conflictos
    const wrapperTag = isSubform ? 'div' : 'form';
    const wrapperId = `form-${coleccion}-${target}-${targetId || 'main'}`;

    const textbody = `
<${wrapperTag} id="${wrapperId}" 
      class="form-dynamic-entity ${isSubform ? 'subform-dynamic-entity' : ''}"
      data-coleccion="${coleccion}" 
      data-target="${target}" 
      data-target-id="${targetId}" 
      data-dialog-size="${dialogSize}"
      data-parent-field="${parentField}"
      data-parent-id="${parentId}"
      data-filters="${extraFiltersJson}"
      onsubmit="return false;">
    <input type="hidden" name="coleccion" class="form-field-input" value="${coleccion}">
    ${isEditing ? `<input type="hidden" name="_id" class="form-field-input" value="${RECORD_DATA._id}">` : ''}
    ${parentField && parentId ? `<input type="hidden" name="${parentField}" class="form-field-input" value="${parentId}">` : ''}

    <div class="card shadow-none border">
        <div class="card-header d-flex justify-content-between align-items-center py-2 px-3">
            <h3 class="card-title mb-0 fs-4">
                <i class="${catIcon} me-2 text-primary"></i>${titleText}
            </h3>
        </div>
        <div class="card-body p-3">
            <div class="row g-3">
                ${inputsHtml}
            </div>
        </div>
        <div class="card-footer text-end py-2 px-3">
            <button type="button" class="btn btn-secondary action-back-list me-2 btn-sm">
                <i class="ti ti-arrow-left me-1"></i> Ir al Listado
            </button>
            <button type="button" class="btn btn-primary action-save-form btn-sm">
                <i class="ti ti-device-floppy me-1"></i> ${isEditing ? 'Actualizar ' + singular : 'Guardar ' + singular}
            </button>
        </div>
    </div>
</${wrapperTag}>
    `;

    return {
        textbody,
        logicFile: 'forms.js'
    };
}

module.exports = { formAddDynamic };
