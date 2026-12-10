const { getValueByPath } = require('./utils.js');

/**
 * Genera la Card HTML de Tabler con la tabla dinámica para cualquier catálogo
 * @param {Array} records - Lista de documentos
 * @param {Object} meta - Metadata de paginación
 * @param {string} search - Término de búsqueda
 * @param {Object} metadata - Metadata del catálogo (singular, plural, coleccion, icono)
 * @param {Array} columns - Columnas visibles
 * @param {Object} renderContext - { target, targetId, dialogSize, parentField, parentId, extraFilters }
 * @returns {string} Cadena HTML completa
 */
function grid(records = [], meta = {}, search = '', metadata = {}, columns = [], renderContext = {}) {
    const recordsPerView = meta.porPagina || 10;
    const totalColumns = columns.length + 1; // +1 por columna de acciones
    const coleccion = metadata.coleccion || '';
    const singular = metadata.singular || 'Registro';
    const plural = metadata.plural || 'Registros';
    const catIcon = metadata.icono || 'ti ti-list';

    const target = renderContext.target || 'main';
    const targetId = renderContext.targetId || '';
    const dialogSize = renderContext.dialogSize || 'lg';
    const parentField = renderContext.parentField || '';
    const parentId = renderContext.parentId || '';
    const extraFiltersJson = renderContext.extraFilters ? JSON.stringify(renderContext.extraFilters).replace(/"/g, '&quot;') : '';

    // --- Renderizar Encabezados <th> ---
    const headersHtml = columns.map(col => `<th class="text-nowrap">${col.label}</th>`).join('') + '<th class="w-1 text-end text-nowrap">Acciones</th>';

    // --- Renderizar Filas <tr> ---
    let tableRowsHtml = '';
    if (!records || records.length === 0) {
        tableRowsHtml = `<tr><td colspan="${totalColumns}" class="text-center py-4 text-muted">No se encontraron registros de ${plural.toLowerCase()} en el sistema.</td></tr>`;
    } else {
        records.forEach(item => {
            let cellsHtml = '';

            columns.forEach(col => {
                const val = getValueByPath(item, col.key);

                if (col.isBoolean) {
                    const isTrue = val === true || val === 'true';
                    const badgeClass = isTrue ? 'bg-success text-white' : 'bg-danger text-white';
                    const iconClass = isTrue ? 'ti ti-check' : 'ti ti-ban';
                    const label = isTrue ? 'ACTIVO' : 'INACTIVO';
                    cellsHtml += `
                        <td class="text-nowrap">
                            <span class='${badgeClass} rounded px-2 py-1 font-semibold inline-flex items-center gap-1 text-xs'>
                                <i class='${iconClass} text-xs'></i> ${label}
                            </span>
                        </td>`;
                } else if (col.isDate) {
                    const formattedDate = val ? new Date(val).toLocaleDateString('es-GT', { year: 'numeric', month: '2-digit', day: '2-digit' }) : 'N/A';
                    cellsHtml += `<td class="text-nowrap">${formattedDate}</td>`;
                } else if (col.isIcon) {
                    const iconClass = val || 'ti ti-file-text';
                    cellsHtml += `<td class="text-nowrap"><i class="${iconClass} fa-lg"></i> <small class="text-muted ms-1">${val || ''}</small></td>`;
                } else if (col.key === 'codigo' || col.key.includes('codigo')) {
                    cellsHtml += `<td class="text-nowrap"><span class="font-monospace fw-bold">${val || ''}</span></td>`;
                } else if (typeof val === 'number') {
                    cellsHtml += `<td class="text-nowrap font-monospace">${val.toLocaleString('es-GT')}</td>`;
                } else {
                    cellsHtml += `<td class="text-nowrap">${val !== undefined && val !== null ? val : ''}</td>`;
                }
            });

            const itemDisplayName = getValueByPath(item, 'descripcion') || getValueByPath(item, 'nombre') || getValueByPath(item, 'codigo') || item._id;

            cellsHtml += `
                <td class="text-end text-nowrap" nowrap>
                    <button type="button" class="btn btn-icon action-edit-form btn-outline-info btn-sm" 
                            data-id="${item._id}" 
                            title="Editar ${singular}">
                        <i class="ti ti-pencil"></i>
                    </button>
                    <button type="button" class="btn btn-icon action-delete-form btn-outline-danger btn-sm" 
                            data-id="${item._id}" 
                            data-nombre="${itemDisplayName}" 
                            title="Eliminar ${singular}">
                        <i class="ti ti-trash"></i>
                    </button>
                </td>`;

            tableRowsHtml += `<tr>${cellsHtml}</tr>`;
        });
    }

    // --- Paginación ---
    let paginationControlsHtml = '';
    if (meta.totalPaginas > 1) {
        let pageItemsHtml = '';
        pageItemsHtml += `
            <li class="page-item ${meta.paginaActual === 1 ? 'disabled' : ''}">
                <a class="page-link page-nav-form" href="#" data-page="${meta.paginaActual - 1}">
                    <i class="ti ti-chevron-left"></i> Anterior
                </a>
            </li>`;

        for (let i = 1; i <= meta.totalPaginas; i++) {
            const activeClass = i === meta.paginaActual ? ' active' : '';
            pageItemsHtml += `
                <li class="page-item${activeClass}">
                    <a class="page-link page-nav-form" href="#" data-page="${i}">${i}</a>
                </li>`;
        }

        pageItemsHtml += `
            <li class="page-item ${meta.paginaActual === meta.totalPaginas ? 'disabled' : ''}">
                <a class="page-link page-nav-form" href="#" data-page="${meta.paginaActual + 1}">
                    Siguiente <i class="ti ti-chevron-right"></i>
                </a>
            </li>`;

        paginationControlsHtml = `<ul class="pagination m-0 ms-auto" id="pagination-form-list">${pageItemsHtml}</ul>`;
    }

    const start = meta.totalRegistros === 0 ? 0 : (meta.paginaActual - 1) * recordsPerView + 1;
    const end = Math.min(start + (records ? records.length : 0) - 1, meta.totalRegistros || 0);
    const query = search || '';

    // Card con metadata estricta en el contenedor raíz
    return `
        <div class="card catalog-container-card w-100 shadow-none border" id="card-catalog-${coleccion}-${targetId || 'main'}" 
             data-coleccion="${coleccion}" 
             data-current-page="${meta.paginaActual || 1}"
             data-target="${target}"
             data-target-id="${targetId}"
             data-dialog-size="${dialogSize}"
             data-parent-field="${parentField}"
             data-parent-id="${parentId}"
             data-filters="${extraFiltersJson}"
             style="max-width: 100%; overflow: hidden;">
            <div class="card-header d-flex justify-content-between align-items-center py-2 px-3">
                <div class="d-flex align-items-center gap-2">
                    <h3 class="card-title mb-0 fs-4">
                        <i class="${catIcon} me-2 text-primary"></i>Catálogo de ${plural}
                    </h3>
                    <span class="badge bg-purple-lt font-monospace fw-bold" title="Versión de Definición de Esquema"><i class="ti ti-git-branch me-1"></i>v${metadata.version || 1}</span>
                </div>
            </div>
            <div class="card-body p-3" style="max-width: 100%; overflow: hidden;">
                <div class="mb-3 search-box-wrapper">
                    <div class="input-group">
                        <input type="text" class="form-control input-search-catalog" 
                               name="search" 
                               placeholder="Buscar en ${plural.toLowerCase()}..." 
                               value="${query}"
                               autocomplete="off">
                        <button class="btn btn-icon btn-secondary btn-trigger-search" type="button" title="Buscar">
                            <i class="ti ti-search"></i>
                        </button>
                        <button class="btn btn-primary action-create-form" type="button">
                            <i class="ti ti-plus me-1"></i> Crear ${singular}
                        </button>
                    </div>
                </div>
                <div class="table-responsive border rounded" style="max-width: 100%; overflow-x: auto;">
                    <table class="table table-vcenter card-table table-striped table-hover text-nowrap w-100 mb-0">
                        <thead class="table-light">
                            <tr>${headersHtml}</tr>
                        </thead>
                        <tbody id="table-body-dynamic">${tableRowsHtml}</tbody>
                    </table>
                </div>
            </div>
            <div class="card-footer d-flex align-items-center py-2 px-3">
                <p class="m-0 text-secondary small">Mostrando <strong>${start}</strong> a <strong>${end}</strong> de <strong>${meta.totalRegistros || 0}</strong> registros</p>
                <div class="ms-auto">
                    ${paginationControlsHtml}
                </div>
            </div>
        </div>
    `;
}

module.exports = { grid };
