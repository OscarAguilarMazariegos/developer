/**
 * OMNIA - Lógica de Frontend para Organigrama
 */
if (typeof organigramaListenersAdded === 'undefined') {
    var organigramaListenersAdded = true;

    function Organigrama_index() {
        const container = document.getElementById('omnia_main_tree');
        const bc = document.getElementById('omnia_org_breadcrumb');
        const filterSelect = document.getElementById('omnia_org_filter_select');
        
        if (!container || !bc) return;

        // --- FILTRO UNIFICADO ---
        if (filterSelect) {
            filterSelect.addEventListener('change', (e) => {
                const val = e.target.value;
                if (!val) return resetearVista();
                
                // Llamada al API para re-renderizar con el filtro
                window.callFormGenAPI("crearVisualizacionOrganigrama", false, { filtro: val });
            });
        }

        container.addEventListener('click', async (e) => {
            const btnFicha = e.target.closest('.omnia-btn-ficha');
            if (btnFicha) {
                const id = btnFicha.getAttribute('data-id');
                const card = btnFicha.closest('.omnia_org_card');
                const nombre = card ? card.getAttribute('data-nombre') : 'Empleado';
                mostrarFichaEmpleado(id, nombre);
            }
        });

        // Restauración del Doble Click para enfocar ramas
        container.addEventListener('dblclick', (e) => {
            if (e.target.closest('.omnia-btn-ficha')) return;

            const card = e.target.closest('.omnia_org_card');
            if (card) {
                const id = card.getAttribute('data-node-id');
                const nombre = card.getAttribute('data-nombre');
                if (id && nombre) {
                    enfocarNodo(id, nombre);
                }
            }
        });

        bc.addEventListener('click', (e) => {
            const item = e.target.closest('.bc-item');
            if (!item) return;
            const targetId = item.getAttribute('data-target');
            if (targetId === 'root') resetearVista();
            else enfocarNodo(targetId, item.innerText.replace(' > ', ''), true);
        });
    }

    function enfocarNodo(nodeId, nombre, desdeBC = false) {
        const todosLosLi = document.querySelectorAll('.omnia_org_li');
        const targetLi = document.querySelector(`.omnia_org_li[data-id="${nodeId}"]`);

        if (!targetLi) return;

        document.querySelectorAll('.is-temp-root').forEach(el => el.classList.remove('is-temp-root'));
        document.querySelectorAll('.ghost-parent').forEach(el => el.classList.remove('ghost-parent'));

        todosLosLi.forEach(li => li.classList.add('omnia_org_hidden'));

        let current = targetLi.parentElement.closest('.omnia_org_li');
        while (current) {
            current.classList.remove('omnia_org_hidden');
            current.classList.add('ghost-parent');
            current = current.parentElement.closest('.omnia_org_li');
        }

        targetLi.classList.remove('omnia_org_hidden');
        targetLi.classList.add('is-temp-root');

        const nivelBase = parseInt(targetLi.getAttribute('data-nivel'));
        const descendientes = targetLi.querySelectorAll('.omnia_org_li');
        descendientes.forEach(d => {
            const nivelD = parseInt(d.getAttribute('data-nivel'));
            if (nivelD <= nivelBase + 2) {
                d.classList.remove('omnia_org_hidden');
            }
        });

        if (!desdeBC) {
            const bc = document.getElementById('omnia_org_breadcrumb');
            const span = document.createElement('span');
            span.className = 'bc-item';
            span.setAttribute('data-target', nodeId);
            span.innerText = ` > ${nombre}`;
            bc.appendChild(span);
        } else {
            recortarBC(nodeId);
        }
    }

    function recortarBC(id) {
        const items = Array.from(document.querySelectorAll('.bc-item'));
        let borrar = false;
        items.forEach(it => {
            if (borrar) it.remove();
            if (it.getAttribute('data-target') === id) borrar = true;
        });
    }

    function resetearVista() {
        const bc = document.getElementById('omnia_org_breadcrumb');
        bc.innerHTML = '<span class="bc-item" data-target="root">📍 Inicio</span>';
        document.querySelectorAll('.is-temp-root, .ghost-parent').forEach(el => {
            el.classList.remove('is-temp-root', 'ghost-parent');
        });

        document.querySelectorAll('.omnia_org_li').forEach(n => {
            const nivel = parseInt(n.getAttribute('data-nivel') || '99');
            if (nivel <= 3) n.classList.remove('omnia_org_hidden');
            else n.classList.add('omnia_org_hidden');
        });
    }

    async function mostrarFichaEmpleado(id, nombre) {
        try {
            // Llamada al backend para obtener el HTML de la ficha
            const response = await callAPI('ObtenerFichaEmpleado', { empleadoId: id });
            
            if (response.success) {
                // Crear el modal dinámicamente si no existe, o reutilizar uno
                let modalEl = document.getElementById('omnia-ficha-modal');
                if (!modalEl) {
                    modalEl = document.createElement('div');
                    modalEl.id = 'omnia-ficha-modal';
                    modalEl.className = 'modal modal-blur fade';
                    modalEl.tabIndex = -1;
                    modalEl.setAttribute('role', 'dialog');
                    modalEl.innerHTML = `
                        <div class="modal-dialog modal-lg modal-dialog-centered" role="document">
                            <div class="modal-content">
                                <div class="modal-header">
                                    <h5 class="modal-title">Ficha de Colaborador: <span id="ficha-nombre-titulo"></span></h5>
                                    <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
                                </div>
                                <div class="modal-body" id="ficha-modal-body">
                                </div>
                                <div class="modal-footer">
                                    <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Cerrar</button>
                                </div>
                            </div>
                        </div>`;
                    document.body.appendChild(modalEl);
                }

                document.getElementById('ficha-nombre-titulo').innerText = nombre;
                document.getElementById('ficha-modal-body').innerHTML = response.html;

                const modal = new bootstrap.Modal(modalEl);
                modal.show();
            }
        } catch (error) {
            console.error("Error al cargar la ficha:", error);
            alert("No se pudo cargar la información del empleado.");
        }
    }

    window.Organigrama = Organigrama_index;
    Organigrama_index();
}