const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const { ObjectId } = mongoose.Types;
const { getModelDefinition, extractFormFields, extractTableColumns } = require('./utils.js');
const APIError = require('../../utils/APIError.js');

/**
 * Convierte snake_case o texto a PascalCase
 * Ej: 'talleres_afiliados' -> 'TalleresAfiliados'
 */
function toPascalCase(str) {
    return String(str || '')
        .replace(/[^a-zA-Z0-9_]/g, '_')
        .split('_')
        .filter(Boolean)
        .map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
        .join('');
}

/**
 * Convierte snake_case a camelCase
 * Ej: 'talleres_afiliados' -> 'talleresAfiliados'
 */
function toCamelCase(str) {
    const pascal = toPascalCase(str);
    return pascal.charAt(0).toLowerCase() + pascal.slice(1);
}

/**
 * Genera el paquete completo de CRUD físico para una colección
 * @param {object} db - Instancia de conexión a MongoDB
 * @param {object} params - { coleccion, menuId, menuTitulo }
 * @returns {object} { message, folder, files, opcionId, menuTitulo }
 */
async function generarScaffoldingCompleto(db, params = {}) {
    const coleccion = String(params.coleccion || '').trim().toLowerCase().replace(/[^a-z0-9_]/g, '');
    if (!coleccion) {
        throw new APIError('El parámetro "coleccion" es requerido para generar el código.', 400);
    }

    const { metadata, definition } = getModelDefinition(coleccion);
    const fields = extractFormFields(definition);
    const columns = extractTableColumns(definition);

    const pascal = toPascalCase(coleccion);
    const singular = metadata.singular || pascal;
    const plural = metadata.plural || (pascal + 's');
    const icono = metadata.icono || 'ti ti-list';

    // 1. Directorio destino en methods/
    const targetDir = path.join(__dirname, '..', coleccion);
    if (!fs.existsSync(targetDir)) {
        fs.mkdirSync(targetDir, { recursive: true });
    }

    const generatedFiles = [];

    // ==========================================
    // 1. ARCHIVO: modelo.js
    // ==========================================
    let schemaFieldsCode = '';
    fields.forEach(f => {
        if (['button', 'section_header', 'catalog_container'].includes(f.component)) return;

        let typeStr = 'String';
        if (f.component === 'switch' || f.component === 'checkbox') typeStr = 'Boolean';
        else if (f.component === 'number' || f.component === 'currency') typeStr = 'Number';
        else if (f.component === 'date') typeStr = 'Date';

        schemaFieldsCode += `    ${f.name}: {\n`;
        schemaFieldsCode += `        type: ${typeStr},\n`;
        if (f.required) schemaFieldsCode += `        required: true,\n`;
        if (f.unique) schemaFieldsCode += `        unique: true,\n`;
        if (f.uppercase && typeStr === 'String') schemaFieldsCode += `        uppercase: true,\n`;
        if (typeStr === 'String') schemaFieldsCode += `        trim: true,\n`;
        if (typeStr === 'Boolean') schemaFieldsCode += `        default: ${f.default === false ? 'false' : 'true'},\n`;
        schemaFieldsCode += `    },\n`;
    });

    const modeloContent = `const mongoose = require('mongoose');

/**
 * Esquema generado para la Colección: '${coleccion}' (${plural})
 */
const ${pascal}Schema = new mongoose.Schema({
${schemaFieldsCode}}, {
    timestamps: true
});

module.exports = mongoose.models['${coleccion}'] || mongoose.model('${coleccion}', ${pascal}Schema);
`;
    const modeloPath = path.join(targetDir, 'modelo.js');
    fs.writeFileSync(modeloPath, modeloContent, 'utf8');
    generatedFiles.push('modelo.js');

    // ==========================================
    // 2. ARCHIVO: service.js
    // ==========================================
    const searchableFields = columns.filter(c => c.searchable).map(c => `'${c.key}'`).join(', ');
    const serviceContent = `const Model = require('./modelo.js');
const { ObjectId } = require('mongoose').Types;

/**
 * Servicio de datos para '${coleccion}'
 */
async function listar${pascal}Paginado(page = 1, limit = 10, filterQuery = {}, sortCriteria = { createdAt: -1 }) {
    const p = Math.max(1, parseInt(page, 10) || 1);
    const l = Math.max(1, parseInt(limit, 10) || 10);
    const skip = (p - 1) * l;

    const [records, totalRecords] = await Promise.all([
        Model.find(filterQuery).sort(sortCriteria).skip(skip).limit(l).lean(),
        Model.countDocuments(filterQuery)
    ]);

    return {
        records,
        meta: {
            totalRecords,
            totalPages: Math.ceil(totalRecords / l) || 1,
            currentPage: p,
            limit: l
        }
    };
}

async function obtener${pascal}PorId(id) {
    if (!id) return null;
    const queryId = ObjectId.isValid(id) ? new ObjectId(id) : id;
    return await Model.findById(queryId).lean();
}

async function insertarOActualizar${pascal}(datos = {}) {
    const payload = { ...datos };
    const id = payload._id;
    delete payload._id;

    if (id) {
        const queryId = ObjectId.isValid(id) ? new ObjectId(id) : id;
        const updated = await Model.findByIdAndUpdate(queryId, { $set: payload }, { new: true, runValidators: true });
        return updated;
    } else {
        const newDoc = new Model(payload);
        return await newDoc.save();
    }
}

async function eliminar${pascal}PorId(id) {
    if (!id) return false;
    const queryId = ObjectId.isValid(id) ? new ObjectId(id) : id;
    return await Model.findByIdAndDelete(queryId);
}

module.exports = {
    listar${pascal}Paginado,
    obtener${pascal}PorId,
    insertarOActualizar${pascal},
    eliminar${pascal}PorId
};
`;
    const servicePath = path.join(targetDir, 'service.js');
    fs.writeFileSync(servicePath, serviceContent, 'utf8');
    generatedFiles.push('service.js');

    // ==========================================
    // 3. ARCHIVO: grid.js
    // ==========================================
    let thHeadersHtml = '';
    columns.forEach(col => {
        thHeadersHtml += `                                    <th>${col.label}</th>\n`;
    });

    let tdCellsHtml = '';
    columns.forEach(col => {
        if (col.component === 'switch' || col.component === 'checkbox') {
            tdCellsHtml += `                        <td>
                            \${r.${col.key} ? '<span class="badge bg-success-lt">ACTIVO</span>' : '<span class="badge bg-danger-lt">INACTIVO</span>'}
                        </td>\n`;
        } else {
            tdCellsHtml += `                        <td>\${r.${col.key} !== undefined && r.${col.key} !== null ? r.${col.key} : ''}</td>\n`;
        }
    });

    const gridContent = `/**
 * Renderizador de Tabla para '${plural}'
 */
function grid(records = [], meta = {}, search = '') {
    let rowsHtml = '';
    if (records.length === 0) {
        rowsHtml = \`<tr><td colspan="${columns.length + 1}" class="text-center py-4 text-muted">No se encontraron registros.</td></tr>\`;
    } else {
        records.forEach(r => {
            rowsHtml += \`
                <tr>
${tdCellsHtml}                    <td class="text-end" nowrap>
                        <button type="button" class="btn btn-sm btn-icon btn-outline-primary action-edit me-1" data-id="\${r._id}" title="Editar">
                            <i class="ti ti-pencil"></i>
                        </button>
                        <button type="button" class="btn btn-sm btn-icon btn-outline-danger action-delete" data-id="\${r._id}" title="Eliminar">
                            <i class="ti ti-trash"></i>
                        </button>
                    </td>
                </tr>
            \`;
        });
    }

    const currentPage = meta.currentPage || 1;
    const totalPages = meta.totalPages || 1;
    let paginationHtml = '';
    for (let p = 1; p <= totalPages; p++) {
        const activeClass = p === currentPage ? 'active' : '';
        paginationHtml += \`<li class="page-item \${activeClass}"><a class="page-link page-nav" href="#" data-page="\${p}">\${p}</a></li>\`;
    }

    return \`
    <div class="card">
        <div class="card-header d-flex justify-content-between align-items-center">
            <div>
                <h3 class="card-title mb-0"><i class="${icono} me-2 text-primary"></i>${plural}</h3>
                <p class="text-muted small mb-0">Administración y mantenimiento de ${plural.toLowerCase()}.</p>
            </div>
            <div class="d-flex gap-2">
                <form id="form-search-${coleccion}" class="d-flex gap-2">
                    <input type="text" id="input-search-${coleccion}" class="form-control form-control-sm" placeholder="Buscar..." value="\${search || ''}">
                    <button type="submit" class="btn btn-sm btn-outline-secondary"><i class="ti ti-search"></i></button>
                </form>
                <button type="button" class="btn btn-sm btn-primary action-create">
                    <i class="ti ti-plus me-1"></i> Nuevo ${singular}
                </button>
            </div>
        </div>
        <div class="table-responsive">
            <table class="table table-vcenter card-table table-striped table-hover">
                <thead>
                    <tr>
${thHeadersHtml}                        <th class="w-1 text-end">Acciones</th>
                    </tr>
                </thead>
                <tbody>\${rowsHtml}</tbody>
            </table>
        </div>
        <div class="card-footer d-flex align-items-center justify-content-between">
            <span class="text-muted small">Total: <strong>\${meta.totalRecords || 0}</strong> registros</span>
            <ul class="pagination pagination-sm m-0">\${paginationHtml}</ul>
        </div>
    </div>
    \`;
}

module.exports = { grid };
`;
    const gridPath = path.join(targetDir, 'grid.js');
    fs.writeFileSync(gridPath, gridContent, 'utf8');
    generatedFiles.push('grid.js');

    // ==========================================
    // 4. ARCHIVO: formulario.js
    // ==========================================
    let formFieldsHtml = '';
    fields.forEach(f => {
        if (['button', 'section_header', 'catalog_container'].includes(f.component)) return;

        const colWidth = f.gridCols || 6;
        const reqAttr = f.required ? 'required' : '';
        const reqStar = f.required ? '<span class="text-danger">*</span>' : '';

        if (f.component === 'switch' || f.component === 'checkbox') {
            formFieldsHtml += `
            <div class="col-md-${colWidth} mb-3">
                <label class="form-label d-block">${f.label} ${reqStar}</label>
                <label class="form-check form-switch">
                    <input class="form-check-input" type="checkbox" name="${f.name}" id="field-${f.name}" value="true" \${doc.${f.name} !== false ? 'checked' : ''}>
                    <span class="form-check-label">${f.helpText || 'Habilitar'}</span>
                </label>
            </div>\n`;
        } else if (f.component === 'textarea') {
            formFieldsHtml += `
            <div class="col-md-${colWidth} mb-3">
                <label class="form-label" for="field-${f.name}">${f.label} ${reqStar}</label>
                <textarea class="form-control" name="${f.name}" id="field-${f.name}" rows="3" placeholder="${f.placeholder || ''}" ${reqAttr}>\${doc.${f.name} || ''}</textarea>
            </div>\n`;
        } else if (f.component === 'select') {
            let optionsHtml = '<option value="">-- Seleccione --</option>';
            if (f.options && Array.isArray(f.options)) {
                f.options.forEach(opt => {
                    const val = opt.value !== undefined ? opt.value : opt;
                    const lbl = opt.label !== undefined ? opt.label : opt;
                    optionsHtml += `\\n<option value="${val}" \${doc.${f.name} === '${val}' ? 'selected' : ''}>${lbl}</option>`;
                });
            }
            formFieldsHtml += `
            <div class="col-md-${colWidth} mb-3">
                <label class="form-label" for="field-${f.name}">${f.label} ${reqStar}</label>
                <select class="form-select" name="${f.name}" id="field-${f.name}" ${reqAttr}>${optionsHtml}</select>
            </div>\n`;
        } else {
            let inputType = 'text';
            if (f.component === 'number' || f.component === 'currency') inputType = 'number';
            else if (f.component === 'date') inputType = 'date';
            else if (f.component === 'email') inputType = 'email';

            const uppercaseClass = f.uppercase ? 'text-uppercase' : '';
            formFieldsHtml += `
            <div class="col-md-${colWidth} mb-3">
                <label class="form-label" for="field-${f.name}">${f.label} ${reqStar}</label>
                <input type="${inputType}" class="form-control ${uppercaseClass}" name="${f.name}" id="field-${f.name}" value="\${doc.${f.name} !== undefined ? doc.${f.name} : ''}" placeholder="${f.placeholder || ''}" ${reqAttr}>
                ${f.helpText ? `<small class="form-hint">${f.helpText}</small>` : ''}
            </div>\n`;
        }
    });

    const formularioContent = `const { obtener${pascal}PorId } = require('./service.js');

/**
 * Genera el formulario HTML de creación o edición para '${singular}'
 */
async function formAdd${pascal}(db, datos = {}, userContext) {
    let doc = {};
    const isEdit = !!datos._id;
    if (isEdit) {
        doc = (await obtener${pascal}PorId(datos._id)) || {};
    }

    const title = isEdit ? 'Editar ${singular}' : 'Nuevo ${singular}';

    const formHtml = \`
    <div class="card">
        <div class="card-header d-flex justify-content-between align-items-center">
            <h3 class="card-title mb-0"><i class="${icono} me-2 text-primary"></i>\${title}</h3>
            <button type="button" class="btn btn-sm btn-outline-secondary action-grid">
                <i class="ti ti-arrow-left me-1"></i> Volver a la Lista
            </button>
        </div>
        <div class="card-body">
            <form id="form-${coleccion}" class="needs-validation" novalidate>
                <input type="hidden" name="_id" value="\${doc._id || ''}">
                <div class="row">
${formFieldsHtml}                </div>
                <div class="d-flex justify-content-end gap-2 mt-3 pt-3 border-top">
                    <button type="button" class="btn btn-secondary action-grid">Cancelar</button>
                    <button type="button" class="btn btn-primary action-save">
                        <i class="ti ti-device-floppy me-1"></i> Guardar ${singular}
                    </button>
                </div>
            </form>
        </div>
    </div>
    \`;

    return {
        textbody: formHtml,
        logicFile: '${coleccion}.js'
    };
}

module.exports = { formAdd${pascal} };
`;
    const formularioPath = path.join(targetDir, 'formulario.js');
    fs.writeFileSync(formularioPath, formularioContent, 'utf8');
    generatedFiles.push('formulario.js');

    // ==========================================
    // 5. ARCHIVO: Listar.js
    // ==========================================
    const searchKeysArray = columns.filter(c => c.searchable).map(c => `'${c.key}'`);
    const searchOrLogic = searchKeysArray.length > 0 
        ? `const searchKeys = [${searchKeysArray.join(', ')}];
            filterQuery.$or = searchKeys.map(k => ({ [k]: regex }));`
        : `filterQuery.$or = [{ 'codigo': regex }, { 'descripcion': regex }, { 'nombre': regex }];`;

    const listarContent = `const { listar${pascal}Paginado } = require('./service.js');
const { grid } = require('./grid.js');
const APIError = require('../../utils/APIError.js');

/**
 * Façade para listar '${plural}'
 */
async function Listar${pascal}(db, datos = {}, userContext) {
    try {
        let filterQuery = {};
        if (datos && datos.search && String(datos.search).trim()) {
            const regex = new RegExp(String(datos.search).trim(), 'i');
            ${searchOrLogic}
        }

        const result = await listar${pascal}Paginado(
            datos.page || 1,
            datos.limit || 10,
            filterQuery
        );

        const renderedHtml = grid(result.records, result.meta, datos.search || '');

        return {
            textbody: renderedHtml,
            logicFile: '${coleccion}.js'
        };
    } catch (error) {
        console.error('❌ Error en Listar${pascal}:', error);
        if (error instanceof APIError) throw error;
        throw new APIError('Fallo al listar los registros de ${plural}.', 500);
    }
}

module.exports = { Listar${pascal} };
`;
    const listarPath = path.join(targetDir, 'Listar.js');
    fs.writeFileSync(listarPath, listarContent, 'utf8');
    generatedFiles.push('Listar.js');

    // ==========================================
    // 6. ARCHIVO: Insert.js
    // ==========================================
    const insertContent = `const { insertarOActualizar${pascal} } = require('./service.js');
const APIError = require('../../utils/APIError.js');

/**
 * Façade para insertar o actualizar '${singular}'
 */
async function Insert${pascal}(db, datos = {}, userContext) {
    try {
        const result = await insertarOActualizar${pascal}(datos);
        return {
            message: '${singular} guardado con éxito.',
            id: result._id,
            refresh: true
        };
    } catch (error) {
        console.error('❌ Error en Insert${pascal}:', error);
        if (error.code === 11000) {
            throw new APIError('Ya existe un registro con ese valor único duplicado.', 409);
        }
        if (error instanceof APIError) throw error;
        throw new APIError('Fallo al guardar ${singular}: ' + error.message, 500);
    }
}

module.exports = { Insert${pascal} };
`;
    const insertPath = path.join(targetDir, 'Insert.js');
    fs.writeFileSync(insertPath, insertContent, 'utf8');
    generatedFiles.push('Insert.js');

    // ==========================================
    // 7. ARCHIVO: delete.js
    // ==========================================
    const deleteContent = `const { eliminar${pascal}PorId } = require('./service.js');
const APIError = require('../../utils/APIError.js');

/**
 * Façade para eliminar '${singular}'
 */
async function delete${pascal}(db, datos = {}, userContext) {
    const id = datos._id;
    if (!id) {
        throw new APIError('Debe especificar el ID a eliminar.', 400);
    }

    try {
        await eliminar${pascal}PorId(id);
        return {
            message: '${singular} eliminado con éxito.',
            id: id,
            refresh: true
        };
    } catch (error) {
        console.error('❌ Error en delete${pascal}:', error);
        if (error instanceof APIError) throw error;
        throw new APIError('Fallo al eliminar ${singular}: ' + error.message, 500);
    }
}

module.exports = { delete${pascal} };
`;
    const deletePath = path.join(targetDir, 'delete.js');
    fs.writeFileSync(deletePath, deleteContent, 'utf8');
    generatedFiles.push('delete.js');

    // ==========================================
    // 8. ARCHIVO FRONTEND: frontend/src/js/forms/<coleccion>.js
    // ==========================================
    const frontendDir = path.join(__dirname, '../../../../frontend/src/js/forms');
    if (fs.existsSync(frontendDir)) {
        const frontendContent = `/**
 * Lógica de Frontend generada para '${plural}'
 * frontend/src/js/forms/${coleccion}.js
 */
function ${coleccion}_index() {
    console.log('[${coleccion}_index] Módulo ${plural} inicializado.');

    // Búsqueda
    const searchForm = document.getElementById('form-search-${coleccion}');
    if (searchForm) {
        searchForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const val = document.getElementById('input-search-${coleccion}')?.value || '';
            window.callFormGenAPI('Listar${pascal}', false, { search: val });
        });
    }

    // Paginación
    document.querySelectorAll('.page-nav').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            const page = btn.getAttribute('data-page');
            const searchVal = document.getElementById('input-search-${coleccion}')?.value || '';
            window.callFormGenAPI('Listar${pascal}', false, { page, search: searchVal });
        });
    });

    // Editar
    document.querySelectorAll('.action-edit').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            const id = btn.getAttribute('data-id');
            window.callFormGenAPI('formAdd${pascal}', false, { _id: id });
        });
    });

    // Eliminar
    document.querySelectorAll('.action-delete').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            const id = btn.getAttribute('data-id');
            const executeDelete = async () => {
                const vf = document.createElement('form');
                const inp = document.createElement('input');
                inp.type = 'hidden';
                inp.name = '_id';
                inp.value = id;
                vf.appendChild(inp);
                await window.callFormDbAPI('delete${pascal}', vf, false);
                window.callFormGenAPI('Listar${pascal}');
            };

            if (typeof window.showConfirmDialog === 'function') {
                window.showConfirmDialog('Confirmar Eliminación', '¿Estás seguro de eliminar este registro?', executeDelete);
            } else if (confirm('¿Eliminar este registro?')) {
                executeDelete();
            }
        });
    });

    // Crear Nuevo
    document.querySelectorAll('.action-create').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            window.callFormGenAPI('formAdd${pascal}', false);
        });
    });

    // Volver a la Lista
    document.querySelectorAll('.action-grid').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            window.callFormGenAPI('Listar${pascal}', false);
        });
    });

    // Guardar Formulario
    document.querySelectorAll('.action-save').forEach(btn => {
        btn.addEventListener('click', async (e) => {
            e.preventDefault();
            const form = document.getElementById('form-${coleccion}');
            if (form) {
                if (form.checkValidity()) {
                    const res = await window.callFormDbAPI('Insert${pascal}', form, true);
                    if (res && res.message) {
                        window.showToast(res.message, 'success');
                    }
                    window.callFormGenAPI('Listar${pascal}');
                } else {
                    form.classList.add('was-validated');
                }
            }
        });
    });
}

function attachOmniaListeners() {
    ${coleccion}_index();
}

window.attachOmniaListeners = attachOmniaListeners;
window.${coleccion}_index = ${coleccion}_index;
`;
        fs.writeFileSync(path.join(frontendDir, `${coleccion}.js`), frontendContent, 'utf8');
        generatedFiles.push(`frontend/${coleccion}.js`);
    }

    // ==========================================
    // 9. ACTUALIZAR BASE DE DATOS: Whitelist, Opciones y Menú
    // ==========================================
    const whitelistColl = db.collection('whitelist');
    const opcionesColl = db.collection('opciones');
    const menusColl = db.collection('menus');

    // 9.1 Whitelist de los 4 métodos
    const metodosWhitelist = [
        { metodo: `Listar${pascal}`, carpeta: coleccion, sourceFile: 'Listar.js', descripcion: `Listar ${plural}`, estado: true },
        { metodo: `formAdd${pascal}`, carpeta: coleccion, sourceFile: 'formulario.js', descripcion: `Formulario de ${singular}`, estado: true },
        { metodo: `Insert${pascal}`, carpeta: coleccion, sourceFile: 'Insert.js', descripcion: `Insertar/Actualizar ${singular}`, estado: true },
        { metodo: `delete${pascal}`, carpeta: coleccion, sourceFile: 'delete.js', descripcion: `Eliminar ${singular}`, estado: true }
    ];

    for (const m of metodosWhitelist) {
        await whitelistColl.updateOne({ metodo: m.metodo }, { $set: m }, { upsert: true });
    }

    // 9.2 Crear / Actualizar en Opciones
    const menuTitulo = params.menuTitulo || 'Configuración';
    const opcionData = {
        titulo: plural,
        opcion: plural,
        descripcion: `Mantenimiento del catálogo de ${plural}`,
        icono: icono.replace('ti ti-', '').replace('ti-', ''),
        metodo: `Listar${pascal}`,
        sourceFile: 'Listar.js',
        grupo: menuTitulo,
        activo: true,
        updatedAt: new Date()
    };

    let opcionDoc = await opcionesColl.findOne({ metodo: `Listar${pascal}` });
    let opcionId;
    if (opcionDoc) {
        await opcionesColl.updateOne({ _id: opcionDoc._id }, { $set: opcionData });
        opcionId = opcionDoc._id;
    } else {
        const ins = await opcionesColl.insertOne({ ...opcionData, orden: 50, createdAt: new Date() });
        opcionId = ins.insertedId;
    }

    // 9.3 Asociar al Menú
    let menuDoc = null;
    if (params.menuId && ObjectId.isValid(params.menuId)) {
        menuDoc = await menusColl.findOne({ _id: new ObjectId(params.menuId) });
    }
    if (!menuDoc && params.menuTitulo) {
        menuDoc = await menusColl.findOne({ titulo: new RegExp(params.menuTitulo, 'i') });
    }
    if (!menuDoc) {
        menuDoc = await menusColl.findOne({ titulo: /configuración/i });
    }

    if (menuDoc) {
        let opcionesArr = menuDoc.opciones || [];
        const opStr = opcionesArr.map(id => id.toString());
        if (!opStr.includes(opcionId.toString())) {
            opcionesArr.push(opcionId);
            await menusColl.updateOne({ _id: menuDoc._id }, { $set: { opciones: opcionesArr, updatedAt: new Date() } });
        }
    }

    return {
        message: `¡Módulo '${coleccion}' generado con éxito en backend/src/methods/${coleccion}! Opción asociada al menú '${menuDoc ? menuDoc.titulo : 'General'}'.`,
        folder: targetDir,
        files: generatedFiles,
        opcionId: opcionId,
        menuTitulo: menuDoc ? menuDoc.titulo : null,
        success: true
    };
}

module.exports = {
    generarScaffoldingCompleto,
    toPascalCase,
    toCamelCase
};
