/**
 * Archivo de lógica de frontend para Esquemas de Cobro
 */

// Inicializa el módulo, atando eventos principales
window.esquemas_cobro_index = function() {
    console.log("Módulo de Esquemas de Cobro Inicializado");
    attachEsquemasListeners();

    // Extraer datos iniciales del formulario y renderizar conceptos
    const initDataInput = document.getElementById('conceptos-data-init');
    if (initDataInput) {
        try {
            window._INITIAL_CONCEPTOS = JSON.parse(decodeURIComponent(initDataInput.value));
            window.renderConceptosIniciales();
        } catch(e) {
            console.error("Error al parsear conceptos iniciales:", e);
        }
    }
};

// Funciones con nombre para los eventos globales de Esquemas de Cobro
function handleEsquemasClick(e) {
    // 1. Paginación
    const navButton = e.target.closest('.page-nav-esquemas');
    if (navButton) {
        e.preventDefault();
        const page = navButton.getAttribute('data-page');
        const searchInput = document.getElementById('input-esquema-search');
        const search = searchInput ? searchInput.value : '';
        window.callFormGenAPI('ListarEsquemas', false, { pagina: page, search: search });
        return;
    }

    // 2. Editar
    const editBtn = e.target.closest('.action-edit');
    if (editBtn) {
        e.preventDefault();
        const id = editBtn.getAttribute('data-esquema-id');
        window.callFormGenAPI('formAddEsquemas', false, { _id: id });
        return;
    }

    // 3. Eliminar (Desactivar)
    const deleteBtn = e.target.closest('.action-delete');
    if (deleteBtn) {
        e.preventDefault();
        const id = deleteBtn.getAttribute('data-esquema-id');
        const nombre = deleteBtn.getAttribute('data-esquema-nombre');

        if (confirm(`¿Está seguro de inactivar/borrar este esquema de cobro "${nombre}"?`)) {
            (async () => {
                try {
                    const fakeForm = document.createElement('form');
                    const inputId = document.createElement('input');
                    inputId.name = '_id';
                    inputId.value = id;
                    fakeForm.appendChild(inputId);
                    
                    await window.callFormDbAPI('DeleteEsquema', fakeForm, true);
                    
                    const currentCard = document.querySelector('.card[data-current-page]');
                    const currentPage = currentCard ? currentCard.getAttribute('data-current-page') : 1;
                    const searchInput = document.getElementById('input-esquema-search');
                    const search = searchInput ? searchInput.value : '';
                    
                    window.callFormGenAPI('ListarEsquemas', false, { pagina: currentPage, search: search });
                } catch (error) {
                    console.error('Error al desactivar esquema:', error);
                }
            })();
        }
        return;
    }
}

function attachEsquemasListeners() {
    const mainContent = document.getElementById('main-content');
    if (!mainContent) return;

    // Remover oyentes anteriores si el módulo se inicializa de nuevo por error
    mainContent.removeEventListener('click', handleEsquemasClick);
    
    // Adjuntar el nuevo oyente centralizado
    mainContent.addEventListener('click', handleEsquemasClick);

    // Exponer el hook para que callFormApi.js pueda limpiar al salir del módulo
    window.limpiarListenersOmnia = function() {
        const mc = document.getElementById('main-content');
        if (mc) {
            mc.removeEventListener('click', handleEsquemasClick);
        }
    };
}

// --- Lógica del Formulario Dinámico de Conceptos ---

window.renderConceptosIniciales = function() {
    const tbody = document.getElementById('tbody-conceptos');
    if (!tbody) return;
    
    tbody.innerHTML = ''; // Limpiar
    
    if (window._INITIAL_CONCEPTOS && window._INITIAL_CONCEPTOS.length > 0) {
        window._INITIAL_CONCEPTOS.forEach((concepto, idx) => {
            window.addConceptoRow(concepto, idx + 1);
        });
    } else {
        // Añadir una fila vacía por defecto
        window.addConceptoRow(null, 1);
    }
};

window.addConceptoRow = function(data = null, orderOverride = null) {
    const tbody = document.getElementById('tbody-conceptos');
    if (!tbody) return;

    const tr = document.createElement('tr');
    
    // Generar options de select dinámicamente según el valor guardado
    const selectedTipo = data ? data.tipo_calculo : 'MONTO_FIJO';
    const tipoOptions = [
        { val: 'ORIGEN', text: 'ORIGEN' },
        { val: 'MONTO_FIJO', text: 'MONTO FIJO' },
        { val: 'PORCENTAJE', text: 'PORCENTAJE' },
        { val: 'PORCENTAJE_SOBRE_SUMA', text: '% SOBRE SUMA' }
    ].map(opt => `<option value="${opt.val}" ${selectedTipo === opt.val ? 'selected' : ''}>${opt.text}</option>`).join('');

    const isProrr = data ? data.prorrateable : false;
    const isComis = data ? data.afecta_comision : false;
    
    // Escapar comillas dobles para que el JSON no rompa el atributo HTML "value"
    const baseCalculoText = data && data.base_calculo ? data.base_calculo.join(', ').replace(/"/g, '&quot;') : '';

    tr.innerHTML = `
        <td class="text-center align-middle">
            <input type="number" class="row-order form-control form-control-sm text-center" name="concepto_orden" value="${orderOverride || ''}" style="width: 60px;" required>
        </td>
        <td>
            <input type="text" class="form-control form-control-sm text-uppercase" name="concepto_codigo" placeholder="CÓDIGO" value="${data ? data.codigo : ''}" required>
        </td>
        <td>
            <input type="text" class="form-control form-control-sm" name="concepto_descripcion" placeholder="Descripción" value="${data ? data.descripcion : ''}" required>
        </td>
        <td>
            <select class="form-select form-select-sm" name="concepto_tipo">
                ${tipoOptions}
            </select>
        </td>
        <td>
            <input type="number" step="0.0001" class="form-control form-control-sm text-end" name="concepto_valor" value="${data ? data.valor : '0'}" required>
        </td>
        <td>
            <input type="text" class="form-control form-control-sm" name="concepto_base" placeholder="Ej: PRIMA_NETA, GASTOS" value="${baseCalculoText}">
        </td>
        <td class="text-center align-middle">
            <input type="hidden" name="concepto_prorrateable" value="false" class="hidden-prorr">
            <input class="form-check-input check-prorr" type="checkbox" onchange="this.previousElementSibling.value = this.checked ? 'true' : 'false';" ${isProrr ? 'checked' : ''}>
        </td>
        <td class="text-center align-middle">
            <input type="hidden" name="concepto_afecta" value="false" class="hidden-afecta">
            <input class="form-check-input check-afecta" type="checkbox" onchange="this.previousElementSibling.value = this.checked ? 'true' : 'false';" ${isComis ? 'checked' : ''}>
        </td>
        <td class="text-center align-middle">
            <button type="button" class="btn btn-icon btn-sm btn-outline-danger" onclick="this.closest('tr').remove(); window.recalcularOrdenConceptos();" title="Quitar Fila"><i class="ti ti-x"></i></button>
        </td>
    `;
    
    // Inicializar los hidden inputs según el estado del checkbox creado
    const chkProrr = tr.querySelector('.check-prorr');
    const hiddenProrr = tr.querySelector('.hidden-prorr');
    hiddenProrr.value = chkProrr.checked ? 'true' : 'false';

    const chkAfecta = tr.querySelector('.check-afecta');
    const hiddenAfecta = tr.querySelector('.hidden-afecta');
    hiddenAfecta.value = chkAfecta.checked ? 'true' : 'false';

    tbody.appendChild(tr);
    window.recalcularOrdenConceptos();
};

window.recalcularOrdenConceptos = function() {
    const tbody = document.getElementById('tbody-conceptos');
    if (!tbody) return;
    const rows = tbody.querySelectorAll('tr');
    rows.forEach((row, idx) => {
        const span = row.querySelector('.row-order');
        if (span) span.textContent = idx + 1;
    });
};

window.saveEsquemaCobro = async function(formElement) {
    try {
        const response = await window.callFormDbAPI('InsertEsquema', formElement, true);
        if (response && response.status === 'success') {
            window.callFormGenAPI('ListarEsquemas', false);
        }
    } catch (error) {
        console.error("Error al guardar esquema:", error);
    }
};
