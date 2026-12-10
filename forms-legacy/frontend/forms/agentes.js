// Archivo: frontend/src/js/forms/agentes.js

if (typeof agentesListenersAdded === 'undefined') {
    var agentesListenersAdded = true;

    function attachAgentesDelegationListener() {
        console.log("Iniciando DELEGACIÓN DE EVENTOS para Agentes.");

        document.addEventListener('click', function(event) {
            const target = event.target.closest('button, a');
            if (!target) return;

            const actionClass = Array.from(target.classList).find(cls => 
                cls.startsWith('action-agente-') || cls === 'page-link'
            );

            if (!actionClass) return;
            
            // Si estamos en un grid de agentes (buscando el input de búsqueda específico)
            const isAgenteGrid = document.getElementById('input-agente-search') !== null;
            if (!isAgenteGrid && actionClass !== 'action-agente-edit' && actionClass !== 'action-agente-delete') return;

            event.preventDefault();
            console.log(`[Agentes] Acción: ${actionClass}`);

            if (actionClass === 'action-agente-create') {
                window.callFormGenAPI('formAddAgente', false);
            } 
            else if (actionClass === 'action-agente-find' || actionClass === 'action-agente-grid') {
                const searchInput = document.getElementById('input-agente-search');
                const searchValue = searchInput ? searchInput.value : '';
                window.callFormGenAPI('ListarAgentes', false, { search: searchValue, page: 1 });
            }
            else if (actionClass === 'action-agente-edit') {
                const id = target.getAttribute("data-agente-id");
                window.callFormGenAPI("formAddAgente", false, { _id: id });
            }
            else if (actionClass === 'action-agente-delete') {
                const id = target.getAttribute("data-agente-id");
                const nombre = target.getAttribute("data-agente-nombre");
                window.showConfirmDialog("¿Confirmar Eliminación?", `¿Eliminar al agente <b>${nombre}</b>?`, async () => {
                    await window.callFormGenAPI("DeleteAgente", true, { _id: id });
                    const query = document.getElementById('input-agente-search');
                    window.callFormGenAPI('ListarAgentes', false, { search: query ? query.value : '', page: 1 });
                });
            }
            else if (actionClass === 'page-link' && isAgenteGrid) {
                const page = target.dataset.page;
                const query = document.getElementById('input-agente-search');
                if (page) window.callFormGenAPI('ListarAgentes', false, { search: query ? query.value : '', page: parseInt(page) });
            }
        });

        // Manejar Enter en el buscador
        document.addEventListener('keydown', function(e) {
            if (e.key === 'Enter' && e.target.id === 'input-agente-search') {
                e.preventDefault();
                window.callFormGenAPI('ListarAgentes', false, { search: e.target.value, page: 1 });
            }
        });
    }

    if (document.readyState === 'complete' || document.readyState === 'interactive') {
        attachAgentesDelegationListener();
    } else {
        window.addEventListener('load', attachAgentesDelegationListener);
    }
}

/**
 * Función de inicialización para el formulario de Agentes.
 */
function agentes(data) {
    console.log("agentes: Inicializando formulario.");

    const form = document.getElementById('form-agente');
    if (!form) return;

    // Inicializar LocationManager para País, Departamento y Municipio
    const countrySelect = document.getElementById("select-pais-agente");
    const deptSelect = document.getElementById("select-depto-agente");
    const muniSelect = document.getElementById("select-muni-agente");
    if (countrySelect && deptSelect && muniSelect) {
        new window.LocationManager(countrySelect, deptSelect, muniSelect);
    }

    // Manejar el botón cancelar
    const btnCancel = form.querySelector('.action-agente-cancel');
    if (btnCancel) {
        btnCancel.onclick = () => {
            window.callFormGenAPI('ListarAgentes', false);
        };
    }

    // Manejar el submit del formulario
    form.onsubmit = async (e) => {
        e.preventDefault();
        // Usar la utilidad estándar del sistema para enviar formularios a métodos de DB
        await window.callFormDbAPI('InsertAgente', form, true);
        // Después de guardar, volver al listado
        window.callFormGenAPI('ListarAgentes', false);
    };
}

// Registro global
window.agentes = agentes;
window.agentes_index = agentes;
