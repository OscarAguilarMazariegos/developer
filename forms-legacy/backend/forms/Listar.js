const { getModelDefinition, extractTableColumns } = require('./utils.js');
const { listarPaginado } = require('./service.js');
const { grid } = require('./grid.js');
const APIError = require('../../utils/APIError.js');
const { ObjectId } = require('mongoose').Types;

/**
 * Façade de Generación para Listar cualquier catálogo dinámico
 * @param {object} db - Conexión a DB
 * @param {object} datos - { coleccion, page, limit, search, target, targetId, dialogSize, parentField, parentId, extraFilters }
 * @param {object} userContext - Contexto del usuario
 * @returns {object} { textbody, logicFile: 'forms.js' }
 */
async function ListarForm(db, datos = {}, userContext) {
    const coleccion = datos.coleccion || datos.model;
    if (!coleccion) {
        throw new APIError('Debe especificar el parámetro "coleccion" para listar el catálogo.', 400);
    }

    try {
        const { Model, metadata, definition } = getModelDefinition(coleccion);
        const columns = extractTableColumns(definition);

        // 1. Construir query de filtro base
        let filterQuery = {};

        // 1.1. Relación Maestro-Detalle (Filtro por ID Padre)
        if (datos.parentField && datos.parentId) {
            const pId = datos.parentId;
            if (ObjectId.isValid(pId)) {
                filterQuery[datos.parentField] = { $in: [pId, new ObjectId(pId)] };
            } else {
                filterQuery[datos.parentField] = pId;
            }
        }

        // 1.2. Filtros adicionales fijos (extraFilters)
        if (datos.extraFilters) {
            let filtersObj = datos.extraFilters;
            if (typeof filtersObj === 'string') {
                try {
                    filtersObj = JSON.parse(filtersObj);
                } catch (e) {
                    console.warn('Error parseando extraFilters en ListarForm:', e.message);
                }
            }
            if (typeof filtersObj === 'object' && filtersObj !== null) {
                filterQuery = { ...filterQuery, ...filtersObj };
            }
        }

        // 1.3. Búsqueda por texto (Search bar)
        if (datos.search && String(datos.search).trim()) {
            const searchTerm = String(datos.search).trim();
            const regex = new RegExp(searchTerm, 'i');

            const searchableCols = columns.filter(c => c.searchable).map(c => c.key);
            const finalSearchKeys = searchableCols.length > 0 
                ? searchableCols 
                : Object.keys(definition).filter(k => ['codigo', 'descripcion', 'nombre'].includes(k));

            if (finalSearchKeys.length > 0) {
                const searchOr = finalSearchKeys.map(key => ({ [key]: regex }));
                if (Object.keys(filterQuery).length > 0) {
                    filterQuery = { $and: [filterQuery, { $or: searchOr }] };
                } else {
                    filterQuery.$or = searchOr;
                }
            }
        }

        // 2. Criterio de ordenación
        const sortCriteria = metadata.defaultSort || { createdAt: -1 };

        // 3. Consulta paginada
        const result = await listarPaginado(
            Model, 
            datos.page, 
            datos.limit, 
            filterQuery, 
            sortCriteria
        );

        // 4. Contexto de renderizado (main, div, dialog, master-detail)
        const renderContext = {
            target: datos.target || 'main',
            targetId: datos.targetId || '',
            dialogSize: datos.dialogSize || 'lg',
            parentField: datos.parentField || '',
            parentId: datos.parentId || '',
            extraFilters: datos.extraFilters || null
        };

        // 5. Generar HTML
        const renderedHtml = grid(
            result.records,
            result.meta,
            datos.search,
            metadata,
            columns,
            renderContext
        );

        return {
            textbody: renderedHtml,
            logicFile: 'forms.js',
            coleccion: coleccion,
            metadata: metadata
        };
    } catch (error) {
        console.error(`❌ Error en Façade ListarForm (${coleccion}):`, error);
        if (error instanceof APIError) throw error;
        throw new APIError(`Fallo al listar el catálogo '${coleccion}': ${error.message}`, 500);
    }
}

// Helpers para invocar directamente desde el Menú de Omnia
async function ListarTiposDocumento(db, datos = {}, userContext) {
    return await ListarForm(db, { ...datos, coleccion: 'tipos_documento' }, userContext);
}

async function ListarParentescos(db, datos = {}, userContext) {
    return await ListarForm(db, { ...datos, coleccion: 'parentescos' }, userContext);
}

// Proxy dinámico para permitir llamar a cualquier catálogo desde el menú con Listar<NombreCatalogo>
const methodsExport = {
    ListarForm,
    ListarTiposDocumento,
    ListarParentescos
};

module.exports = new Proxy(methodsExport, {
    get(target, prop) {
        if (prop in target) {
            return target[prop];
        }
        if (typeof prop === 'string' && prop.startsWith('Listar')) {
            const rawName = prop.replace(/^Listar/, '');
            const inferredColeccion = rawName
                .replace(/([A-Z])/g, '_$1')
                .toLowerCase()
                .replace(/^_/, '');

            return async function (db, datos = {}, userContext) {
                return await ListarForm(db, { ...datos, coleccion: datos.coleccion || inferredColeccion }, userContext);
            };
        }
        return undefined;
    }
});
