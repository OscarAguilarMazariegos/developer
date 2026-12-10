// --- VALIDACIÓN DE NIT ---
function validacionNIT(nit) {
    let nd, add = 0;
    if (nd = /^(\d+)\-?([\dkK])$/.exec(nit)) {
        nd[2] = (nd[2].toLowerCase() === 'k') ? 10 : parseInt(nd[2]);
        for (let i = 0; i < nd[1].length; i++) {
            add += ((((i - nd[1].length) * -1) + 1) * nd[1][i]);
        }
        return ((11 - (add % 11)) % 11) === nd[2];
    } else {
        return false;
    }
}

function showNitExistsDialog(nombreCliente, onDownload, onCancel) {
    // Eliminar modal anterior si existe
    const existing = document.getElementById('nit-exists-modal');
    if (existing) existing.remove();

    const modalHtml = `
    <div class="modal fade show" id="nit-exists-modal" tabindex="-1" style="display: block; background: rgba(0,0,0,0.5); z-index: 1060;" role="dialog">
        <div class="modal-dialog modal-dialog-centered" role="document">
            <div class="modal-content shadow-lg border-0">
                <div class="modal-header">
                    <h5 class="modal-title text-danger d-flex align-items-center gap-2">
                        <i class="ti ti-alert-triangle fs-1"></i>
                        <span>NIT Ya Existente</span>
                    </h5>
                    <button type="button" class="btn-close" id="btn-nit-close" aria-label="Cerrar"></button>
                </div>
                <div class="modal-body p-4">
                    <p class="mb-3 text-muted fs-3">
                        El NIT ingresado ya se encuentra registrado para el cliente:
                    </p>
                    <div class="p-3 bg-light rounded border mb-3 text-center">
                        <strong class="text-dark fs-2">${nombreCliente}</strong>
                    </div>
                    <p class="mb-0 text-muted fs-3 text-center fw-bold">
                        ¿Desea recuperar los datos?
                    </p>
                </div>
                <div class="modal-footer p-3 d-flex justify-content-between">
                    <button type="button" class="btn btn-danger px-4 py-2" id="btn-nit-cancel">
                        Cancelar
                    </button>
                    <button type="button" class="btn btn-success px-4 py-2 ms-auto" id="btn-nit-download">
                        <i class="ti ti-check me-1"></i> Continuar
                    </button>
                </div>
            </div>
        </div>
    </div>`;

    document.body.insertAdjacentHTML('beforeend', modalHtml);
    document.body.classList.add('modal-open');

    const modal = document.getElementById('nit-exists-modal');
    
    const closeModal = () => {
        modal.remove();
        document.body.classList.remove('modal-open');
    };

    modal.querySelector('#btn-nit-download').onclick = () => {
        closeModal();
        if (typeof onDownload === 'function') onDownload();
    };

    modal.querySelector('#btn-nit-cancel').onclick = () => {
        closeModal();
        if (typeof onCancel === 'function') onCancel();
    };

    modal.querySelector('#btn-nit-close').onclick = () => {
        closeModal();
        if (typeof onCancel === 'function') onCancel();
    };
}

// --- LÓGICA DE PAGINACIÓN ---
function fetchPage(page) {
    const searchTerm = document.getElementById('input-client-search')?.value || '';
    window.callFormGenAPI("ListarClientes", false, { search: searchTerm, page: page });
}

// ========================================================================================
// DELEGACIÓN DE EVENTOS PRINCIPAL
// ========================================================================================
if (typeof clientesListenersAdded === 'undefined') {
    var clientesListenersAdded = true;

    const validateEmail = (email) => {
        return String(email)
            .toLowerCase()
            .match(
                /^(([^<>()[\]\\.,;:\s@"]+(\.[^<>()[\]\\.,;:\s@"]+)*)|(".+"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))$/
            );
    };

    const attachClientesDelegationListener = () => {
        console.log("Iniciando DELEGACIÓN DE EVENTOS para Clientes.");

        document.addEventListener('click', function (event) {
            const target = event.target.closest('button, a');
            if (!target) return;

            let actionClass = Array.from(target.classList).find(cls =>
                ['action-client-create', 'action-IA', 'action-client-find', 'action-client-grid', 'action-client-save'].includes(cls)
            );

            if (!actionClass) {
                if (target.classList.contains('action-edit') && target.hasAttribute('data-client-id')) actionClass = 'action-edit';
                else if (target.classList.contains('action-delete') && target.hasAttribute('data-client-id')) actionClass = 'action-delete';
                else if (target.classList.contains('page-link') && document.getElementById('input-client-search')) actionClass = 'page-link';
            }

            if (!actionClass) return; // <-- Deja pasar el clic si no es un botón de clientes
            event.preventDefault();
            console.log(`[Clientes] Acción: ${actionClass}`);

            if (actionClass === 'action-client-create') {
                window.callFormGenAPI('formAddClient', false);
            }
            else if (actionClass === 'action-IA') {
                window.callFormGenAPI('formIA', { opcion: 'cliente' });
            }
            else if (actionClass === 'action-client-find' || actionClass === 'action-client-grid') {
                const searchInput = document.getElementById('input-client-search');
                const searchValue = searchInput ? searchInput.value : '';
                window.callFormGenAPI('ListarClientes', false, { search: searchValue, page: 1 });
            }
            else if (actionClass === 'action-edit') {
                const clientId = target.getAttribute("data-client-id");
                window.callFormGenAPI("formAddClient", false, { _id: clientId });
            }
            else if (actionClass === 'action-client-save') {
                const clientForm = document.getElementById('form-add-client');
                if (clientForm) {
                    const tipoPersona = clientForm.querySelector('[name="identificacion.tipopersona"]')?.value;
                    const isJuridica = tipoPersona === 'JURIDICA';

                    const requiredFields = [
                        { name: 'identificacion.nit', label: 'NIT' },
                        { name: 'datosGenerales.fechaNacimiento', label: isJuridica ? 'Fecha de Constitución' : 'Fecha de Nacimiento' },
                        { name: 'contacto.telefonoCelular', label: isJuridica ? 'PBX' : 'Teléfono Celular' },
                        { name: 'contacto.correoPrincipal', label: 'Email' }
                    ];

                    if (isJuridica) {
                        requiredFields.push({ name: 'identificacion.representanteLegal_id', label: 'Representante Legal' });
                        requiredFields.push({ name: 'identificacion.vencimientoRepresentanteLegal', label: 'Vencimiento Representante Legal' });
                    } else {
                        requiredFields.push({ name: 'identificacion.dpi.serie', label: 'Documento Identificacion' });
                        requiredFields.push({ name: 'identificacion.fechaVencimientoDPI', label: 'Vencimiento Documento' });
                    }

                    // Validación de campos obligatorios
                    for (const field of requiredFields) {
                        const input = clientForm.querySelector(`[name="${field.name}"]`);
                        if (input && !input.value.trim()) {
                            window.showToast(`El campo "${field.label}" es obligatorio.`, 'error');
                            input.focus();
                            return;
                        }
                    }

                    // Validación de NIT
                    const nitInput = clientForm.querySelector('[name="identificacion.nit"]');
                    if (nitInput && nitInput.value.trim()) {
                        const rawNit = nitInput.value.trim();
                        const nitLimpio = rawNit.toUpperCase().replace(/[^A-Z0-9]/g, '');
                        const esCF = (nitLimpio === 'CF');

                        const nombrePrimerInput = clientForm.querySelector('[name="identificacion.nombres.primer"]');
                        const nombreVal = (nombrePrimerInput ? nombrePrimerInput.value : '').trim().toUpperCase();
                        const esClientePrueba = nombreVal.startsWith('CLIENTE');

                        if (esCF) {
                            if (esClientePrueba) {
                                nitInput.value = 'CF';
                            } else {
                                window.showToast("El NIT Consumidor Final (CF) solo es permitido para clientes de prueba (cuyo nombre inicie con CLIENTE).", 'error');
                                nitInput.focus();
                                return;
                            }
                        } else if (!validacionNIT(rawNit)) {
                            window.showToast("El NIT ingresado no es válido.", 'error');
                            nitInput.focus();
                            return;
                        }
                    }

                    const statusSelect = document.getElementById('status-cliente');
                    const motivoBajaSelect = document.querySelector('[name="motivoBaja"]');

                    // Validación: si el cliente está inactivo, el motivo de baja es obligatorio.
                    if (statusSelect && statusSelect.value === 'INACTIVO') {
                        if (!motivoBajaSelect || !motivoBajaSelect.value) {
                            window.showToast('Para inactivar un cliente, debe seleccionar un motivo de la lista.', 'error');
                            return; // Detiene el guardado
                        }
                    }

                    // Validación: teléfonos duplicados
                    const telefonosInputs = clientForm.querySelectorAll('input[name^="telefonos"][name$=".numero"]');
                    if (telefonosInputs.length > 0) {
                        const numTelefonos = Array.from(telefonosInputs)
                            .map(input => input.value.trim())
                            .filter(val => val !== '');
                        const telefonosSet = new Set(numTelefonos);
                        if (numTelefonos.length !== telefonosSet.size) {
                            window.showToast('No se permite ingresar números de teléfono duplicados. Por favor revise la pestaña de Teléfonos.', 'error');
                            return; // Detiene el guardado
                        }
                    }

                    // Validación de correos electrónicos
                    const emailPrincipal = clientForm.querySelector('[name="contacto.correoPrincipal"]');
                    if (emailPrincipal && emailPrincipal.value.trim() && !validateEmail(emailPrincipal.value.trim())) {
                        window.showToast("El correo principal no es válido.", 'error');
                        emailPrincipal.focus();
                        return;
                    }

                    const emailsContactos = clientForm.querySelectorAll('input[name^="contactos"][name$=".email"]');
                    for (const emailInput of emailsContactos) {
                        if (emailInput.value.trim() && !validateEmail(emailInput.value.trim())) {
                            window.showToast("Uno de los correos de contacto no es válido.", 'error');
                            emailInput.focus();
                            return;
                        }
                    }
                    window.callFormDbAPI('InsertClient', clientForm, true).then(res => {
                        if (res && res.status === 'success' && res.data && res.data.nuevoEstado) {
                            const statusSelect = document.getElementById('status-cliente');
                            if (statusSelect) {
                                statusSelect.value = res.data.nuevoEstado;
                                // Disparar el evento change para actualizar la visibilidad de los campos de baja si aplica
                                statusSelect.dispatchEvent(new Event('change'));
                            }
                            // Si es inserción nueva, asentar el ID
                            if (res.data.clienteId && !clientForm.querySelector('[name="_id"]')) {
                                const idInput = document.createElement('input');
                                idInput.type = 'hidden';
                                idInput.name = '_id';
                                idInput.value = res.data.clienteId;
                                clientForm.appendChild(idInput);
                            }
                        }
                    });
                }
            }
            else if (actionClass === 'action-delete') {
                const clientId = target.getAttribute("data-client-id");
                const nombre = target.getAttribute("data-client-nombre");
                window.showConfirmDialog("¿Confirmar Eliminación?", `¿Eliminar a <b>${nombre}</b>?`, async () => {
                    await window.callFormGenAPI("deleteClient", true, { _id: clientId });
                    const query = document.getElementById('input-client-search');
                    window.callFormGenAPI('ListarClientes', false, { search: query ? query.value : '', page: 1 });
                });
            }
            else if (actionClass === 'page-link') {
                const page = target.dataset.page;
                const query = document.getElementById('input-client-search');
                if (page) window.callFormGenAPI('ListarClientes', false, { search: query ? query.value : '', page: parseInt(page) });
            }
        });
    }

    if (document.readyState === 'complete' || document.readyState === 'interactive') {
        attachClientesDelegationListener();
    } else {
        window.addEventListener('load', attachClientesDelegationListener);
    }
}

/**
 * Función de inicialización para componentes dinámicos del formulario de Clientes.
 * Es invocada por el motor principal cada vez que se renderiza el formulario.
 */
function clientes(data) {
    console.log("clientes: Inicializando componentes dinámicos del formulario.");

    const form = document.getElementById('form-add-client');
    if (!form) return;

    // Inicializar TomSelect para el dropdown de Representante Legal
    const selectRepresentante = form.querySelector('.select-representante-busqueda');
    if (selectRepresentante && window.TomSelect && !selectRepresentante.tomselect) {
        new window.TomSelect(selectRepresentante, {
            create: false,
            dropdownParent: 'body',
            sortField: {
                field: "text",
                direction: "asc"
            }
        });
    }

    // --- VALIDACIÓN DE NIT DUPLICADO EN BD ---
    const nitInput = form.querySelector('[name="identificacion.nit"]');
    if (nitInput) {
        nitInput.addEventListener('change', async function() {
            const nitValue = (nitInput.value || '').trim();
            if (!nitValue) return;

            // Si es CF para cliente de prueba, omitir verificación de duplicado
            const nitLimpio = nitValue.toUpperCase().replace(/[^A-Z0-9]/g, '');
            if (nitLimpio === 'CF') return;

            // Validar formato sintáctico
            if (!validacionNIT(nitValue)) return;

            const currentClientIdInput = form.querySelector('[name="_id"]');
            const currentClientId = currentClientIdInput ? currentClientIdInput.value : '';

            try {
                const response = await fetch('/api', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        token: localStorage.getItem('consultores_token'),
                        metodo: 'checkNit',
                        datos: { nit: nitValue }
                    })
                });
                
                const result = await response.json();
                
                if (response.ok && result.status === 'success' && result.data && result.data.exists) {
                    if (result.data._id !== currentClientId) {
                        showNitExistsDialog(
                            result.data.nombreCompleto,
                            // Opción: Descargar Datos
                            () => {
                                window.callFormGenAPI("formAddClient", false, { _id: result.data._id });
                            },
                            // Opción: Cancelar
                            () => {
                                nitInput.value = '';
                                nitInput.focus();
                            }
                        );
                    }
                }
            } catch (err) {
                console.error("Error al validar el NIT en la base de datos:", err);
            }
        });
    }

    // --- LÓGICA DE UBICACIÓN DEL AGENTE RESPONSABLE ---
    const agenteSelect = document.getElementById('select-agente-id');
    const agentePaisDisplay = document.getElementById('agente-pais-display');
    const agenteMuniDisplay = document.getElementById('agente-municipio-display');

    if (agenteSelect && agentePaisDisplay && agenteMuniDisplay) {
        const updateAgenteInfo = () => {
            const agentId = agenteSelect.value;
            const infoStr = agenteSelect.getAttribute('data-agentes-info');
            if (agentId && infoStr) {
                try {
                    const info = JSON.parse(infoStr);
                    const agentData = info[agentId];
                    if (agentData) {
                        agentePaisDisplay.textContent = agentData.pais || 'N/A';
                        agenteMuniDisplay.textContent = agentData.municipio || 'N/A';
                        return;
                    }
                } catch (e) {
                    console.error("Error al parsear info de agentes:", e);
                }
            }
            agentePaisDisplay.textContent = '---';
            agenteMuniDisplay.textContent = '---';
        };

        agenteSelect.addEventListener('change', updateAgenteInfo);
        // Inicializar al cargar (modo edición)
        updateAgenteInfo();
    }

    // --- ENFORCER: MAYÚSCULAS EN NOMBRES Y APELLIDOS ---
    form.addEventListener('input', (event) => {
        const target = event.target;
        if (target.tagName === 'INPUT' && (
            target.name.startsWith('identificacion.nombres.') ||
            target.name.startsWith('identificacion.apellidos.') ||
            target.name === 'identificacion.lugarEmision' ||
            target.name === 'datosGenerales.profesionOficio' ||
            target.name === 'datosGenerales.puesto' ||
            target.name === 'datosGenerales.lugarTrabajo' ||
            (target.name.startsWith('direcciones[') && target.name.endsWith('.direccion'))
        )) {
            const start = target.selectionStart;
            const end = target.selectionEnd;
            target.value = target.value.toUpperCase();
            target.setSelectionRange(start, end);
        }
    });

    // --- MÁSCARA MM-YYYY PARA VENCIMIENTO ---
    form.addEventListener('input', (event) => {
        const target = event.target;
        if (target.classList.contains('mask-vencimiento')) {
            let val = target.value.replace(/\D/g, '');
            // Validar mes al vuelo (si el usuario empieza con algo > 1, asumimos mes 0X)
            if (val.length === 1 && parseInt(val, 10) > 1) {
                val = '0' + val;
            }
            // Si tiene 2 dígitos, asegurar que no pase de 12
            if (val.length >= 2) {
                let m = parseInt(val.substring(0, 2), 10);
                if (m > 12) val = '12' + val.substring(2);
                if (m === 0 && val.length === 2) val = '01' + val.substring(2);
            }
            if (val.length > 2) {
                val = val.substring(0, 2) + '-' + val.substring(2, 6);
            }
            target.value = val;
        }
    });

    form.addEventListener('change', (event) => {
        const target = event.target;
        if (target.classList.contains('mask-vencimiento')) {
            const val = target.value;
            if (val && val.includes('-')) {
                const parts = val.split('-');
                let m = parseInt(parts[0], 10);
                if (isNaN(m) || m < 1) m = 1;
                if (m > 12) m = 12;
                target.value = m.toString().padStart(2, '0') + '-' + (parts[1] || '').substring(0, 4);
            }
        }
    });

    // 0. Gestión del estado del cliente (ACTIVO/INACTIVO)
    const statusSelect = document.getElementById('status-cliente');
    const motivoBajaContainer = document.getElementById('motivo-baja-container');
    const fechaBajaContainer = document.getElementById('fecha-baja-container');
    const motivoBajaSelect = document.querySelector('[name="motivoBaja"]');
    const fechaBajaInput = document.querySelector('[name="fechaBaja"]');

    if (statusSelect && motivoBajaContainer && fechaBajaContainer) {
        const originalStatus = statusSelect.value;

        const toggleBajaFields = (status) => {
            const show = status === 'INACTIVO';
            motivoBajaContainer.style.display = show ? 'block' : 'none';
            fechaBajaContainer.style.display = show ? 'block' : 'none';
            if (motivoBajaSelect) {
                if (show) motivoBajaSelect.setAttribute('required', 'required');
                else motivoBajaSelect.removeAttribute('required');
            }
        };

        statusSelect.addEventListener('change', (event) => {
            const newStatus = event.target.value;
            toggleBajaFields(newStatus);

            // Actualizar color visual del select de estado
            event.target.classList.remove('text-danger', 'text-success', 'text-warning');
            if (newStatus === 'INACTIVO') {
                event.target.classList.add('text-danger');
            } else if (newStatus === 'ACTIVO') {
                event.target.classList.add('text-success');
            } else {
                event.target.classList.add('text-warning');
            }

            if (newStatus === 'INACTIVO') {
                // Si se acaba de cambiar a INACTIVO, poner la fecha de hoy.
                // Solo si no tiene ya un valor (en caso de que se esté editando y ya era inactivo)
                if (fechaBajaInput && !fechaBajaInput.value) {
                    fechaBajaInput.value = new Date().toISOString().split('T')[0];
                }
            } else {
                // Limpiar los campos si se cambia a otro estado
                if (motivoBajaSelect) motivoBajaSelect.value = '';
                if (fechaBajaInput) fechaBajaInput.value = '';
            }
        });

        // Asegurar el estado inicial correcto al cargar el formulario
        toggleBajaFields(originalStatus);
    }

    /**
     * ACTUALIZA EL CAMPO ZONA BASADO EN EL CÓDIGO POSTAL (Solo para Municipio de Guatemala)
     * @param {HTMLElement} zipSelect - El selector de código postal
     */
    function updateZonaFromZip(zipSelect) {
        if (!zipSelect) return;
        const zipValue = zipSelect.value;
        const mainRow = zipSelect.closest('.direccion-row');
        if (!mainRow) return;

        const muniSelect = mainRow.querySelector('.select-muni-direccion');
        const detailRow = mainRow.nextElementSibling;

        if (muniSelect && muniSelect.value === 'GUATEMALA' && zipValue.startsWith('010')) {
            const zonaInput = detailRow?.querySelector('input[name*=".zona"]');
            if (zonaInput) {
                // Extraer los últimos 2 dígitos del ZIP (ej: 01015 -> 15)
                const zona = parseInt(zipValue.substring(3), 10);
                if (!isNaN(zona)) {
                    zonaInput.value = zona.toString();
                }
            }
        }
    }

    /**
     * PUEBLA EL SELECTOR DE CÓDIGO POSTAL
     * @param {Object} muniData - Objeto con los datos del municipio (de divisionGeografica.js)
     * @param {HTMLElement} zipSelect - El elemento <select> de código postal
     */
    function populateZipSelect(muniData, zipSelect) {
        if (!zipSelect) return;

        // Mantener valor actual si existe (importante para modo edición)
        const currentZip = zipSelect.getAttribute('data-zip-current') || zipSelect.value;

        zipSelect.innerHTML = '<option value="">Seleccione...</option>';

        if (muniData && muniData.zip) {
            // Soportar tanto string único como array de strings (prevención futura)
            const zips = Array.isArray(muniData.zip) ? muniData.zip : [muniData.zip];

            zips.forEach(z => {
                const opt = document.createElement('option');
                opt.value = z;
                opt.textContent = z;
                if (z === currentZip) opt.selected = true;
                zipSelect.appendChild(opt);
            });

            // REQUERIMIENTO: Si solo hay uno, seleccionar por defecto
            if (zips.length === 1) {
                zipSelect.value = zips[0];
            }

            zipSelect.disabled = false;
        } else {
            zipSelect.disabled = true;
        }

        // REQUERIMIENTO ADICIONAL: Actualizar zona si aplica
        updateZonaFromZip(zipSelect);

        // Limpiamos el atributo de carga inicial una vez procesado
        zipSelect.removeAttribute('data-zip-current');
    }

    /**
     * Inicializa una instancia de LocationManager para una fila de tabla específica.
     * @param {HTMLElement} rowElement - El elemento <tr> de la fila.
     */
    function initLocationForRow(rowElement) {
        if (!rowElement) return;
        const countrySelect = rowElement.querySelector('.select-pais-direccion');
        const deptSelect = rowElement.querySelector('.select-depto-direccion');
        const muniSelect = rowElement.querySelector('.select-muni-direccion');
        const zipSelect = rowElement.querySelector('.select-zip-direccion');

        if (countrySelect && deptSelect && muniSelect) {
            new window.LocationManager(countrySelect, deptSelect, muniSelect, (val, data) => {
                if (zipSelect) populateZipSelect(data, zipSelect);
            });

            // Disparo inicial para casos de edición (donde el municipio ya viene cargado)
            if (muniSelect.value && zipSelect) {
                // Pequeño delay para asegurar que LocationManager terminó de poblar los options del municipio
                setTimeout(() => {
                    const selectedOption = muniSelect.options[muniSelect.selectedIndex];
                    const fullData = selectedOption && selectedOption.dataset.fullData ? JSON.parse(selectedOption.dataset.fullData) : null;
                    populateZipSelect(fullData, zipSelect);
                }, 50);
            }
        }
    }

    // 1. Inicializar Ubicación Fiscal Principal
    const mainCountry = document.getElementById("select-pais");
    const mainDept = document.getElementById("select-departamento");
    const mainMuni = document.getElementById("select-municipio");
    if (mainCountry && mainDept && mainMuni) {
        new window.LocationManager(mainCountry, mainDept, mainMuni, (val, data) => {
            if (data && data.zip) {
                const zipInput = document.querySelector('input[name="datosGenerales.ubicacionFiscal.codigopostal"]');
                if (zipInput) zipInput.value = Array.isArray(data.zip) ? data.zip[0] : data.zip;
            }
        });
    }

    // 2. Inicializar Ubicación de Nacimiento
    const nacCountry = document.getElementById("select-pais-nacimiento");
    const nacDept = document.getElementById("select-depto-nacimiento");
    const nacMuni = document.getElementById("select-muni-nacimiento");
    if (nacCountry && nacDept && nacMuni) {
        new window.LocationManager(nacCountry, nacDept, nacMuni);
    }

    // 3. Lógica para la tabla de Direcciones
    const direccionesContainer = document.getElementById('direcciones-list-body');
    if (direccionesContainer) {
        // Inicializar LocationManager para filas existentes (Solo las filas principales)
        direccionesContainer.querySelectorAll('.direccion-row').forEach(initLocationForRow);

        // Delegación de eventos para cambios en el Código Postal
        direccionesContainer.addEventListener('change', function (event) {
            if (event.target.classList.contains('select-zip-direccion')) {
                updateZonaFromZip(event.target);
            }
        });

        const botAddDireccion = document.getElementById("btn-add-direccion");
        if (botAddDireccion) {
            botAddDireccion.onclick = function (e) {
                e.preventDefault();
                const template = document.getElementById("direccion-row-template");
                if (!template) return;

                // Calculamos el índice basado en cuántos registros (pares de filas) hay
                const newIndex = direccionesContainer.querySelectorAll('.direccion-row').length;
                const newRowHtml = template.innerHTML.replace(/__INDEX__/g, newIndex);

                // Insertamos el bloque (Fila Principal + Fila Detalle)
                direccionesContainer.insertAdjacentHTML('beforeend', newRowHtml);

                // CORRECCIÓN CRÍTICA: Debemos inicializar la fila PRINCIPAL, no el lastElementChild
                const allMainRows = direccionesContainer.querySelectorAll('.direccion-row');
                const newMainRow = allMainRows[allMainRows.length - 1];

                initLocationForRow(newMainRow);
            };
        }

        // Lógica de delegación para eliminar o CLONAR direcciones
        direccionesContainer.addEventListener('click', function (event) {
            const deleteButton = event.target.closest('.bot-delete-direccion');
            const cloneButton = event.target.closest('.bot-clone-direccion');

            if (cloneButton) {
                event.preventDefault();
                const mainRow = cloneButton.closest('.direccion-row');
                const detailRow = mainRow.nextElementSibling;
                const template = document.getElementById("direccion-row-template");
                if (!template || !mainRow || !detailRow) return;

                // 1. Extraemos los valores actuales
                const values = {
                    tipo: mainRow.querySelector('select[name*=".tipo"]')?.value,
                    pais: mainRow.querySelector('.select-pais-direccion')?.value,
                    depto: mainRow.querySelector('.select-depto-direccion')?.value,
                    muni: mainRow.querySelector('.select-muni-direccion')?.value,
                    zip: mainRow.querySelector('.select-zip-direccion')?.value,
                    principal: mainRow.querySelector('input[name*=".principal"]')?.checked,
                    direccion: detailRow.querySelector('input[name*=".direccion"]')?.value,
                    zona: detailRow.querySelector('input[name*=".zona"]')?.value
                };

                // 2. Creamos nueva fila
                const newIndex = direccionesContainer.querySelectorAll('.direccion-row').length;
                const newRowHtml = template.innerHTML.replace(/__INDEX__/g, newIndex);
                direccionesContainer.insertAdjacentHTML('beforeend', newRowHtml);

                const allMainRows = direccionesContainer.querySelectorAll('.direccion-row');
                const newMainRow = allMainRows[allMainRows.length - 1];
                const newDetailRow = newMainRow.nextElementSibling;

                // 3. Poblamos la nueva fila
                newMainRow.querySelector('select[name*=".tipo"]').value = values.tipo;
                newMainRow.querySelector('input[name*=".principal"]').checked = values.principal;
                newDetailRow.querySelector('input[name*=".direccion"]').value = values.direccion;
                newDetailRow.querySelector('input[name*=".zona"]').value = values.zona;

                // 4. Seteamos datos para LocationManager
                newMainRow.querySelector('.select-pais-direccion').setAttribute('data-country-current', values.pais);
                newMainRow.querySelector('.select-depto-direccion').setAttribute('data-depto-current', values.depto);
                newMainRow.querySelector('.select-muni-direccion').setAttribute('data-muni-current', values.muni);
                newMainRow.querySelector('.select-zip-direccion').setAttribute('data-zip-current', values.zip);

                // 5. Inicializamos lógica de ubicación
                initLocationForRow(newMainRow);
                return;
            }

            if (deleteButton) {
                event.preventDefault();

                // 1. Identificamos ambas filas
                const mainRow = deleteButton.closest('.direccion-row');
                const detailRow = mainRow.nextElementSibling;

                // 2. Obtenemos la información para el mensaje
                // Buscamos el valor del input de dirección que está en la fila de detalle
                const direccionText = detailRow.querySelector('input[name*=".direccion"]')?.value || 'esta dirección';
                const direccionId = mainRow.dataset.direccionId;
                const clienteId = document.querySelector('input[name="_id"]')?.value;

                // Función interna para borrar las dos filas del DOM
                const removeFromDOM = () => {
                    if (detailRow && detailRow.classList.contains('direccion-detail-row')) {
                        detailRow.remove();
                    }
                    mainRow.remove();
                };

                if (direccionId && clienteId) {
                    // Caso: Dirección ya guardada en DB
                    window.showConfirmDialog(
                        "¿Confirmar Eliminación?",
                        `¿Desea eliminar permanentemente <b>${direccionText}</b>? Esta acción no se puede deshacer.`,
                        async () => {
                            // Aquí podrías agregar una llamada al API si fuera necesario borrarla antes de guardar el form
                            removeFromDOM();
                        }
                    );
                } else {
                    // Caso: Dirección nueva (aún no está en DB)
                    window.showConfirmDialog(
                        "Quitar Dirección",
                        `¿Quitar la fila de <b>${direccionText}</b>?`,
                        () => {
                            removeFromDOM();
                        }
                    );
                }
            }
        });

        direccionesContainer.addEventListener('change', handleStatusToggle);
    }

    // 4. Lógica para la tabla de Teléfonos
    const telefonosContainer = document.getElementById('telefonos-list-body');
    if (telefonosContainer) {
        const botAddTelefono = document.getElementById("btn-add-telefono");
        if (botAddTelefono) {
            botAddTelefono.onclick = function (e) {
                e.preventDefault();
                const template = document.getElementById("telefono-row-template");
                if (!template) return;

                const newIndex = telefonosContainer.children.length;
                const newRowHtml = template.innerHTML.replace(/__INDEX__/g, newIndex);
                telefonosContainer.insertAdjacentHTML('beforeend', newRowHtml);
            };
        }

        telefonosContainer.addEventListener('click', function (event) {
            const deleteButton = event.target.closest('.bot-delete-telefono');
            if (deleteButton) {
                event.preventDefault();
                const row = deleteButton.closest('tr');
                const telefonoInfo = row.querySelector('input[name*=".numero"]')?.value || 'este teléfono';
                const telefonoId = row.dataset.telefonoId;
                const clienteId = document.querySelector('input[name="_id"]')?.value;

                if (telefonoId && clienteId) {
                    window.showConfirmDialog(
                        "¿Confirmar Eliminación?",
                        `¿Desea eliminar permanentemente <b>${telefonoInfo}</b>? Esta acción no se puede deshacer.`,
                        async () => {
                            row.remove(); // Por ahora, solo la quitamos visualmente
                        }
                    );
                } else {
                    window.showConfirmDialog("Quitar Teléfono", `¿Quitar la fila de <b>${telefonoInfo}</b>?`, () => row.remove());
                }
            }
        });

        telefonosContainer.addEventListener('change', handleStatusToggle);
    }

    // 5. Lógica para la tabla de Contactos
    const contactosContainer = document.getElementById('contactos-list-body');
    if (contactosContainer) {
        const botAddContacto = document.getElementById("btn-add-contacto");
        if (botAddContacto) {
            botAddContacto.onclick = function (e) {
                e.preventDefault();
                const template = document.getElementById("contacto-row-template");
                if (!template) return;

                // Calculamos el índice basado en cuántos registros (pares de filas) hay
                const newIndex = contactosContainer.querySelectorAll('.contacto-row').length;
                const newRowHtml = template.innerHTML.replace(/__INDEX__/g, newIndex);

                // Insertamos el bloque (Fila Principal + Fila Detalle)
                contactosContainer.insertAdjacentHTML('beforeend', newRowHtml);
            };
        }

        contactosContainer.addEventListener('click', function (event) {
            const deleteButton = event.target.closest('.bot-delete-contacto');
            if (deleteButton) {
                event.preventDefault();

                // 1. Identificamos ambas filas
                const mainRow = deleteButton.closest('.contacto-row');
                const detailRow = mainRow.nextElementSibling;

                // 2. Obtenemos la información para el mensaje
                const contactoInfo = mainRow.querySelector('input[name*=".nombre"]')?.value || 'este contacto';
                const contactoId = mainRow.dataset.contactoId;
                const clienteId = document.querySelector('input[name="_id"]')?.value;

                // Función interna para borrar las dos filas del DOM
                const removeFromDOM = () => {
                    if (detailRow && detailRow.classList.contains('contacto-detail-row')) {
                        detailRow.remove();
                    }
                    mainRow.remove();
                };

                if (contactoId && clienteId) {
                    // Caso: Ya guardado en DB
                    window.showConfirmDialog(
                        "¿Confirmar Eliminación?",
                        `¿Desea eliminar permanentemente a <b>${contactoInfo}</b>? Esta acción no se puede deshacer.`,
                        async () => {
                            removeFromDOM();
                        }
                    );
                } else {
                    // Caso: Nuevo (aún no está en DB)
                    window.showConfirmDialog(
                        "Quitar Contacto",
                        `¿Quitar la fila de <b>${contactoInfo}</b>?`,
                        () => {
                            removeFromDOM();
                        }
                    );
                }
            }
        });

        contactosContainer.addEventListener('change', handleStatusToggle);
    }

    // 6. Lógica para la tabla de Ejecutivos
    const ejecutivosContainer = document.getElementById('ejecutivos-list-body');
    if (ejecutivosContainer) {
        const form = document.getElementById('form-add-client');
        const userAreasMap = JSON.parse(form?.dataset.userAreas || '{}');

        const updateUserArea = (row) => {
            const select = row.querySelector('.ejecutivo-usuario-select');
            const areaDisplay = row.querySelector('.ejecutivo-area-display');
            if (select && areaDisplay) {
                const selectedUserId = select.value;
                areaDisplay.textContent = userAreasMap[selectedUserId] || 'N/A';
            }
        };

        ejecutivosContainer.querySelectorAll('.ejecutivo-row').forEach(updateUserArea);

        const botAddEjecutivo = document.getElementById("btn-add-ejecutivo");
        if (botAddEjecutivo) {
            botAddEjecutivo.onclick = function (e) {
                e.preventDefault();
                const template = document.getElementById("ejecutivo-row-template");
                if (!template) return;

                const newIndex = ejecutivosContainer.children.length;
                const newRowHtml = template.innerHTML.replace(/__INDEX__/g, newIndex);
                ejecutivosContainer.insertAdjacentHTML('beforeend', newRowHtml);
                const newRow = ejecutivosContainer.lastElementChild;
                if (newRow) updateUserArea(newRow);
            };
        }

        ejecutivosContainer.addEventListener('click', function (event) {
            const deleteButton = event.target.closest('.bot-delete-ejecutivo');
            if (deleteButton) {
                event.preventDefault();
                const row = deleteButton.closest('tr');
                const ejecutivoInfo = row.querySelector('select[name*=".usuario_id"] option:checked')?.textContent || 'este ejecutivo';
                window.showConfirmDialog("Quitar Ejecutivo", `¿Quitar la fila del ejecutivo <b>${ejecutivoInfo}</b>?`, () => row.remove());
            }
        });

        ejecutivosContainer.addEventListener('change', function (event) {
            if (event.target.classList.contains('ejecutivo-usuario-select')) {
                const row = event.target.closest('.ejecutivo-row');
                if (row) updateUserArea(row);
            }
            handleStatusToggle(event);
        });
    }

    // 7. Lógica para la tabla de Roles
    const rolesContainer = document.getElementById('roles-list-body');
    if (rolesContainer) {
        const botAddRol = document.getElementById("btn-add-rol");
        if (botAddRol) {
            botAddRol.onclick = function (e) {
                e.preventDefault();
                const template = document.getElementById("rol-row-template");
                if (!template) return;

                const newIndex = rolesContainer.children.length;
                const newRowHtml = template.innerHTML.replace(/__INDEX__/g, newIndex);
                rolesContainer.insertAdjacentHTML('beforeend', newRowHtml);
            };
        }

        rolesContainer.addEventListener('click', function (event) {
            const deleteButton = event.target.closest('.bot-delete-rol');
            if (deleteButton) {
                event.preventDefault();
                const row = deleteButton.closest('tr');
                const rolInfo = row.querySelector('select[name*=".rol"] option:checked')?.textContent || 'este rol';
                window.showConfirmDialog("Quitar Rol", `¿Quitar la fila del rol <b>${rolInfo}</b>?`, () => row.remove());
            }
        });
    }

    // 8. Lógica para la tabla de Afiliadas
    const afiliadasContainer = document.getElementById('afiliadas-list-body');
    if (afiliadasContainer) {
        const botAddAfiliada = document.getElementById("btn-add-afiliada");
        if (botAddAfiliada) {
            botAddAfiliada.onclick = function (e) {
                e.preventDefault();
                const template = document.getElementById("afiliada-row-template");
                if (!template) return;

                const container = document.getElementById("afiliadas-list-body");
                if (!container) return;

                const newIndex = container.children.length;
                const newRowHtml = template.innerHTML.replace(/__INDEX__/g, newIndex);
                container.insertAdjacentHTML('beforeend', newRowHtml);
                
                // Inicializar TomSelect para el nuevo select
                const newSelect = container.lastElementChild.querySelector('.select-afiliada-busqueda');
                if (newSelect && window.TomSelect) {
                    new window.TomSelect(newSelect, {
                        create: false,
                        dropdownParent: 'body',
                        sortField: {
                            field: "text",
                            direction: "asc"
                        }
                    });
                }
            };
        }
        
        // Inicializar TomSelect para los selects existentes al cargar
        const selectsExistentes = afiliadasContainer.querySelectorAll('.select-afiliada-busqueda');
        if (window.TomSelect) {
            selectsExistentes.forEach(select => {
                if (!select.tomselect) {
                    new window.TomSelect(select, {
                        create: false,
                        dropdownParent: 'body',
                        sortField: {
                            field: "text",
                            direction: "asc"
                        }
                    });
                }
            });
        }

        afiliadasContainer.addEventListener('click', function (event) {
            const deleteButton = event.target.closest('.bot-delete-afiliada');
            if (deleteButton) {
                event.preventDefault();
                const row = deleteButton.closest('tr');
                const afiliadaNombre = row.querySelector('select[name*=".afiliada_id"] option:checked')?.textContent || 'esta afiliada';
                window.showConfirmDialog("Quitar Afiliada", `¿Quitar la fila de la afiliada <b>${afiliadaNombre}</b>?`, () => row.remove());
            }
        });

        afiliadasContainer.addEventListener('change', handleStatusToggle);
    }

    // 9. Lógica para la tabla de Medios de Pago
    const mediosPagoContainer = document.getElementById('medios-pago-list-body');
    if (mediosPagoContainer) {
        const botAddMedioPago = document.getElementById("btn-add-medio-pago");
        if (botAddMedioPago) {
            botAddMedioPago.onclick = function (e) {
                e.preventDefault();
                const template = document.getElementById("medio-pago-row-template");
                if (!template) return;

                const newIndex = mediosPagoContainer.children.length;
                const newRowHtml = template.innerHTML.replace(/__INDEX__/g, newIndex);
                mediosPagoContainer.insertAdjacentHTML('beforeend', newRowHtml);
            };
        }

        const handleMedioPagoChange = (row) => {
            const selectMedio = row.querySelector('select[name*=".medioPago"]');
            const tdEntidad = row.querySelector('select[name*=".entidadFinanciera"]')?.closest('td');
            const tdNumero = row.querySelector('input[name*=".numero"]')?.closest('td');
            const tdVencimiento = row.querySelector('input[name*=".vencimiento"]')?.closest('td');

            if (selectMedio) {
                const val = selectMedio.value;
                const isCard = ['TARJETA', 'VISACUOTAS'].includes(val);

                if (tdEntidad) tdEntidad.style.visibility = isCard ? 'visible' : 'hidden';
                if (tdNumero) tdNumero.style.visibility = isCard ? 'visible' : 'hidden';
                if (tdVencimiento) tdVencimiento.style.visibility = isCard ? 'visible' : 'hidden';
            }
        };

        // Inicializar para filas existentes
        mediosPagoContainer.querySelectorAll('tr').forEach(handleMedioPagoChange);

        mediosPagoContainer.addEventListener('change', function (event) {
            if (event.target.name && event.target.name.includes('.medioPago')) {
                const row = event.target.closest('tr');
                handleMedioPagoChange(row);
            }
            handleStatusToggle(event);
        });

        mediosPagoContainer.addEventListener('click', function (event) {
            const deleteButton = event.target.closest('.bot-delete-medio-pago');
            if (deleteButton) {
                event.preventDefault();
                const row = deleteButton.closest('tr');
                const medioPagoInfo = row.querySelector('select[name*=".medioPago"] option:checked')?.textContent || 'este medio de pago';
                window.showConfirmDialog("Quitar Medio de Pago", `¿Quitar la fila de <b>${medioPagoInfo}</b>?`, () => row.remove());
            }
        });
    }

    // 10. Handler genérico para los switches de estado (ACTIVO/INACTIVO)
    function handleStatusToggle(event) {
        if (event.target.classList.contains('status-toggle-input')) {
            const row = event.target.closest('tr');
            const badge = row.querySelector('.status-badge');
            const hiddenInput = row.querySelector('.status-hidden-input');
            const isChecked = event.target.checked;

            badge.textContent = isChecked ? 'ACTIVO' : 'INACTIVO';
            badge.classList.toggle('bg-success', isChecked);
            badge.classList.toggle('bg-danger', !isChecked);

            if (hiddenInput.name.includes('.estado')) {
                hiddenInput.value = isChecked ? 'ACTIVO' : 'INACTIVO';
            } else { // Para campos 'activo'
                hiddenInput.value = isChecked;
            }
        }
    }

    // --- LÓGICA PARA PERSONA JURÍDICA ---
    const selectTipoPersona = document.getElementById('select-tipopersona');
    if (selectTipoPersona) {
        // Placeholders para rastrear posiciones originales en Datos Generales
        const createPlaceholder = (el, id) => {
            if (!el || document.getElementById(id)) return;
            const ph = document.createElement('div');
            ph.id = id;
            ph.style.display = 'none';
            el.parentNode.insertBefore(ph, el);
        };

        const containerNit = document.getElementById('container-identificacion-nit');
        const containerTipoDoc = document.getElementById('container-identificacion-tipoDocumento');
        const containerDpi = document.getElementById('container-identificacion-dpi-serie');
        const containerVencDoc = document.getElementById('container-identificacion-fechaVencimientoDPI');
        const containerLugarEmision = document.getElementById('container-identificacion-lugarEmision');
        const containerConMig = document.getElementById('container-identificacion-condicionMigratoria');
        
        const containerNombre1 = document.getElementById('container-primer-nombre');
        const containerNombre2 = document.getElementById('container-segundo-nombre');
        const containerNombre3 = document.getElementById('container-identificacion-nombres-tercer');
        
        const containerApellido1 = document.getElementById('container-identificacion-apellidos-primer');
        const containerApellido2 = document.getElementById('container-identificacion-apellidos-segundo');
        const containerApellido3 = document.getElementById('container-identificacion-apellidos-tercer');

        const containerSexo = document.getElementById('container-datosGenerales-sexo');
        const containerEstadoCivil = document.getElementById('container-datosGenerales-estadoCivil');
        const containerFechaNac = document.getElementById('container-datosGenerales-fechaNacimiento');
        
        const containerProfesion = document.getElementById('container-datosGenerales-profesionOficio');
        const containerPuesto = document.getElementById('container-datosGenerales-puesto');
        const containerTrabajo = document.getElementById('container-datosGenerales-lugarTrabajo');
        
        const containerPaisNac = document.getElementById('container-lugarNacimiento-pais');
        const containerDeptoNac = document.getElementById('container-lugarNacimiento-depto');
        const containerMuniNac = document.getElementById('container-lugarNacimiento-muni');
        
        const containerNacionalidad = document.getElementById('container-datosGenerales-nacionalidad');
        const containerTelefono = document.getElementById('container-contacto-telefonoCelular');
        const containerEmail = document.getElementById('container-contacto-correoPrincipal');
        
        const containerAgente = document.getElementById('container-agente_id');
        const containerAgentePais = document.getElementById('container-agente-pais');
        const containerAgenteMuni = document.getElementById('container-agente-municipio');
        
        const containerClientePadre = document.getElementById('container-datosGenerales-clientePadre');
        const containerFacturacion = document.getElementById('container-datosGenerales-facturacionAnticipada');
        
        const containerVencRepLegal = document.getElementById('container-vencimiento-representante');

        const fieldsetIdentificacion = document.getElementById('layout-identificacion');
        const fieldsetDatosGenerales = document.getElementById('layout-datos-generales');

        let repLegalTitle = document.getElementById('rep-legal-title');
        if (!repLegalTitle && fieldsetIdentificacion) {
            repLegalTitle = document.createElement('div');
            repLegalTitle.id = 'rep-legal-title';
            repLegalTitle.className = 'col-12 mt-4';
            repLegalTitle.innerHTML = '<h6 class="text-primary border-bottom pb-2 mb-0">Representante Legal</h6>';
            fieldsetIdentificacion.appendChild(repLegalTitle);
        }

        const toggleFormType = (type) => {
            const isJuridica = type === 'JURIDICA';
            const isIndividual = !isJuridica;

            // 1. Cambio de etiquetas
            const lblPrimerNombre = document.getElementById('lbl-primer-nombre'); if (lblPrimerNombre) lblPrimerNombre.textContent = isJuridica ? 'Razón Social' : 'Primer Nombre';
            const lblSegundoNombre = document.getElementById('lbl-segundo-nombre'); if (lblSegundoNombre) lblSegundoNombre.textContent = isJuridica ? 'Nombre Comercial' : 'Segundo Nombre';
            const lblFnac = document.getElementById('lbl-fecha-nacimiento'); if (lblFnac) lblFnac.textContent = isJuridica ? 'Fecha de Constitución' : 'Fecha de Nacimiento';
            const celLabel = document.querySelector('input[name="contacto.telefonoCelular"]')?.previousElementSibling; if (celLabel) celLabel.textContent = isJuridica ? 'PBX' : 'Teléfono Celular';
            
            const lblPaisNac = document.querySelector('#container-lugarNacimiento-pais label');
            if (lblPaisNac) lblPaisNac.textContent = isJuridica ? 'País Origen' : 'País de Nacimiento';

            // Restaurar etiquetas de apellidos para Individual
            const lblApe1 = document.querySelector('#container-identificacion-apellidos-primer label'); if (lblApe1) lblApe1.textContent = 'Primer Apellido';
            const lblApe2 = document.querySelector('#container-identificacion-apellidos-segundo label'); if (lblApe2) lblApe2.textContent = 'Segundo Apellido';

            // 2. Ocultar campos innecesarios y gestionar obligatoriedad
            const fieldsToToggle = [
                'container-identificacion-representanteLegal_id',
                'container-datosGenerales-clientePadre',
                'container-identificacion-tipoDocumento',
                'container-identificacion-nombres-tercer',
                'container-identificacion-apellidos-primer',
                'container-identificacion-apellidos-segundo',
                'container-identificacion-apellidos-tercer',
                'container-identificacion-dpi-serie',
                'container-identificacion-fechaVencimientoDPI',
                'container-identificacion-lugarEmision',
                'container-datosGenerales-sexo',
                'container-datosGenerales-estadoCivil',
                'container-datosGenerales-profesionOficio',
                'container-lugarNacimiento-depto',
                'container-lugarNacimiento-muni',
                'container-datosGenerales-nacionalidad',
                'container-datosGenerales-puesto',
                'container-datosGenerales-lugarTrabajo'
            ];

            fieldsToToggle.forEach(id => {
                const el = document.getElementById(id);
                if (el) {
                    if (id === 'container-identificacion-representanteLegal_id' || id === 'container-datosGenerales-clientePadre') {
                        el.classList.toggle('d-none', !isJuridica);
                        if (id === 'container-identificacion-representanteLegal_id') {
                            el.querySelector('label')?.classList.toggle('required', isJuridica); // Representante legal es obligatorio para Juridica
                        }
                    } else {
                        el.classList.toggle('d-none', isJuridica);
                        // Quitar obligatoriedad para campos de documento en Juridica
                        if (['container-identificacion-tipoDocumento', 'container-identificacion-dpi-serie', 'container-identificacion-fechaVencimientoDPI'].includes(id)) {
                             el.querySelector('label')?.classList.toggle('required', !isJuridica); 
                        }
                    }
                }
            });

            const tabEconomicos = document.getElementById('tab-header-economicos');
            if (tabEconomicos) tabEconomicos.classList.toggle('d-none', !isJuridica);

            const tabAfiliadas = document.getElementById('tab-header-afiliadas');
            if (tabAfiliadas) {
                tabAfiliadas.classList.toggle('d-none', !isJuridica);
                if (!isJuridica && tabAfiliadas.querySelector('a').classList.contains('active')) {
                    const firstTab = document.querySelector('.nav-link[href="#tab-identificacion"]');
                    if (firstTab) firstTab.click();
                }
            }

            const tabIveHeader = document.getElementById('tab-header-ive');
            if (tabIveHeader) {
                tabIveHeader.classList.toggle('d-none', isJuridica);
                if (isJuridica && tabIveHeader.querySelector('a').classList.contains('active')) {
                    const firstTab = document.querySelector('.nav-link[href="#tab-identificacion"]');
                    if (firstTab) firstTab.click();
                }
            }

            // 3. Vencimientos
            const vencDpiNormal = document.querySelector('input[name="identificacion.fechaVencimientoDPI"]')?.closest('.col-md-4');
            if (vencDpiNormal) vencDpiNormal.classList.toggle('d-none', isJuridica);
            if (containerVencRepLegal) {
                containerVencRepLegal.classList.toggle('d-none', !isJuridica);
                containerVencRepLegal.querySelector('label')?.classList.toggle('required', isJuridica);
            }

            // 4. Mover elementos (Reorganización Visual Inteligente)
            const containerRepId = document.getElementById('container-identificacion-representanteLegal_id');

            if (isJuridica) {
                // Reordenar bloque principal para JURÍDICA (Diseño con 3 filas)
                // Fila 1: NIT, Razón Social, Nombre Comercial
                if (containerNit) document.getElementById('ph-nit-row').querySelector('.row').appendChild(containerNit);
                if (containerNombre1) document.getElementById('ph-nit-row').querySelector('.row').appendChild(containerNombre1);
                if (containerNombre2) document.getElementById('ph-nit-row').querySelector('.row').appendChild(containerNombre2);

                // Fila 2: Fecha Constitución, País Origen
                if (containerFechaNac) document.getElementById('ph-doc-row').querySelector('.row').appendChild(containerFechaNac);
                if (containerPaisNac) document.getElementById('ph-doc-row').querySelector('.row').appendChild(containerPaisNac);

                // Fila 3: Representante Legal (dropdown), Vencimiento Representante Legal
                if (containerRepId) document.getElementById('ph-emision-row').querySelector('.row').appendChild(containerRepId);
                if (containerVencRepLegal) document.getElementById('ph-emision-row').querySelector('.row').appendChild(containerVencRepLegal);

                if (repLegalTitle) repLegalTitle.style.display = 'none'; // Ocultar cabecera representante
                
                // --- REORDENAR DATOS GENERALES (JURIDICA) ---
                if (containerTelefono) document.getElementById('ph-dg-row-1').querySelector('.row').appendChild(containerTelefono);
                if (containerEmail) document.getElementById('ph-dg-row-1').querySelector('.row').appendChild(containerEmail);
                if (containerClientePadre) document.getElementById('ph-dg-row-1').querySelector('.row').appendChild(containerClientePadre);

                if (containerAgente) document.getElementById('ph-dg-row-2').querySelector('.row').appendChild(containerAgente);
                if (containerAgentePais) document.getElementById('ph-dg-row-2').querySelector('.row').appendChild(containerAgentePais);
                if (containerAgenteMuni) document.getElementById('ph-dg-row-2').querySelector('.row').appendChild(containerAgenteMuni);

                if (containerFacturacion) document.getElementById('ph-dg-row-3').querySelector('.row').appendChild(containerFacturacion);

            } else {
                if (repLegalTitle) repLegalTitle.style.display = 'none';

                // Reordenar para INDIVIDUAL según diseño solicitado
                if (containerNit) document.getElementById('ph-nit-row').querySelector('.row').appendChild(containerNit);
                
                if (containerTipoDoc) document.getElementById('ph-doc-row').querySelector('.row').appendChild(containerTipoDoc);
                if (containerDpi) document.getElementById('ph-doc-row').querySelector('.row').appendChild(containerDpi);
                if (containerVencDoc) document.getElementById('ph-doc-row').querySelector('.row').appendChild(containerVencDoc);
                
                if (containerLugarEmision) {
                    document.getElementById('ph-emision-row').querySelector('.row').appendChild(containerLugarEmision);
                    if (containerConMig) containerLugarEmision.after(containerConMig);
                }
                
                if (containerNombre1) document.getElementById('ph-nombres-row').querySelector('.row').appendChild(containerNombre1);
                if (containerNombre2) document.getElementById('ph-nombres-row').querySelector('.row').appendChild(containerNombre2);
                if (containerNombre3) document.getElementById('ph-nombres-row').querySelector('.row').appendChild(containerNombre3);
                
                if (containerApellido1) document.getElementById('ph-apellidos-row').querySelector('.row').appendChild(containerApellido1);
                if (containerApellido2) document.getElementById('ph-apellidos-row').querySelector('.row').appendChild(containerApellido2);
                if (containerApellido3) document.getElementById('ph-apellidos-row').querySelector('.row').appendChild(containerApellido3);

                // --- REORDENAR DATOS GENERALES (INDIVIDUAL) ---
                if (containerSexo) document.getElementById('ph-dg-row-1').querySelector('.row').appendChild(containerSexo);
                if (containerEstadoCivil) document.getElementById('ph-dg-row-1').querySelector('.row').appendChild(containerEstadoCivil);
                if (containerFechaNac) document.getElementById('ph-dg-row-1').querySelector('.row').appendChild(containerFechaNac);
                
                if (containerProfesion) document.getElementById('ph-dg-row-2').querySelector('.row').appendChild(containerProfesion);
                if (containerPuesto) document.getElementById('ph-dg-row-2').querySelector('.row').appendChild(containerPuesto);
                if (containerTrabajo) document.getElementById('ph-dg-row-2').querySelector('.row').appendChild(containerTrabajo);
                
                if (containerPaisNac) document.getElementById('ph-dg-row-3').querySelector('.row').appendChild(containerPaisNac);
                if (containerDeptoNac) document.getElementById('ph-dg-row-3').querySelector('.row').appendChild(containerDeptoNac);
                if (containerMuniNac) document.getElementById('ph-dg-row-3').querySelector('.row').appendChild(containerMuniNac);
                
                if (containerNacionalidad) document.getElementById('ph-dg-row-4').querySelector('.row').appendChild(containerNacionalidad);
                if (containerTelefono) document.getElementById('ph-dg-row-4').querySelector('.row').appendChild(containerTelefono);
                if (containerEmail) document.getElementById('ph-dg-row-4').querySelector('.row').appendChild(containerEmail);
                
                if (containerAgente) document.getElementById('ph-dg-row-5').querySelector('.row').appendChild(containerAgente);
                if (containerAgentePais) document.getElementById('ph-dg-row-5').querySelector('.row').appendChild(containerAgentePais);
                if (containerAgenteMuni) document.getElementById('ph-dg-row-5').querySelector('.row').appendChild(containerAgenteMuni);
                
                if (containerClientePadre) document.getElementById('ph-dg-row-6').querySelector('.row').appendChild(containerClientePadre);
                if (containerFacturacion) document.getElementById('ph-dg-row-6').querySelector('.row').appendChild(containerFacturacion);
            }

            // Lógica específica para Condición Migratoria (Solo si es Individual y Pasaporte)
            const selectTipoDocItem = document.querySelector('select[name="identificacion.tipoDocumento"]');
            if (selectTipoDocItem && containerConMig) {
                const updateConMigVisibility = () => {
                    const isPasaporte = selectTipoDocItem.value === 'PASAPORTE';
                    containerConMig.classList.toggle('d-none', isJuridica || !isPasaporte);
                };
                updateConMigVisibility();
                // Agregar listener si no existe
                if (!selectTipoDocItem.dataset.listenerAttached) {
                    selectTipoDocItem.addEventListener('change', updateConMigVisibility);
                    selectTipoDocItem.dataset.listenerAttached = 'true';
                }
            }
        };

        selectTipoPersona.addEventListener('change', (e) => toggleFormType(e.target.value));
        toggleFormType(selectTipoPersona.value); // Ejecutar al inicio
    }

    // --- SINCRONIZACIÓN DE TELÉFONO CELULAR (Implementación Segura con Auto-creación) ---
    try {
        const inputContactoTel = document.getElementById('input-contacto-telefono');
        const telefonosBody = document.getElementById('telefonos-list-body');
        const telTemplate = document.getElementById('telefono-row-template');
        const selectTipoPersonaSync = document.getElementById('select-tipopersona');

        if (inputContactoTel && telefonosBody && telTemplate) {
            const syncToTable = () => {
                if (selectTipoPersonaSync && selectTipoPersonaSync.value === 'JURIDICA') return;
                const val = (inputContactoTel.value || '').trim();
                if (!val) return; // No creamos filas para valores vacíos

                const rows = telefonosBody.querySelectorAll('.telefono-row');
                let found = false;

                for (const row of rows) {
                    const selectTipo = row.querySelector('select[name*=".tipo"]');
                    const inputNum = row.querySelector('input[name*=".numero"]');
                    const currentTipo = (selectTipo?.value || '').toLowerCase();
                    const currentText = (selectTipo?.options[selectTipo.selectedIndex]?.text || '').toLowerCase();

                    if (currentTipo === 'celular' || currentText === 'celular') {
                        if (inputNum && inputNum.value !== val) {
                            inputNum.value = val;
                        }
                        found = true;
                        break;
                    }
                }

                // SI NO SE ENCONTRÓ, CREAMOS UNA FILA NUEVA
                if (!found) {
                    const newIndex = telefonosBody.children.length;
                    const newRowHtml = telTemplate.innerHTML.replace(/__INDEX__/g, newIndex);
                    telefonosBody.insertAdjacentHTML('beforeend', newRowHtml);

                    const newRow = telefonosBody.lastElementChild;
                    if (newRow) {
                        const newSelect = newRow.querySelector('select[name*=".tipo"]');
                        const newInput = newRow.querySelector('input[name*=".numero"]');

                        if (newSelect) {
                            // Intentamos seleccionar "Celular" por valor o por texto
                            for (let i = 0; i < newSelect.options.length; i++) {
                                if (newSelect.options[i].value.toLowerCase() === 'celular' || newSelect.options[i].text.toLowerCase() === 'celular') {
                                    newSelect.selectedIndex = i;
                                    break;
                                }
                            }
                        }
                        if (newInput) newInput.value = val;
                    }
                }
            };

            const syncFromTable = (row) => {
                if (selectTipoPersonaSync && selectTipoPersonaSync.value === 'JURIDICA') return;
                const selectTipo = row.querySelector('select[name*=".tipo"]');
                const inputNum = row.querySelector('input[name*=".numero"]');
                const currentTipo = (selectTipo?.value || '').toLowerCase();
                const currentText = (selectTipo?.options[selectTipo.selectedIndex]?.text || '').toLowerCase();

                if (currentTipo === 'celular' || currentText === 'celular') {
                    if (inputNum && inputContactoTel.value !== inputNum.value) {
                        inputContactoTel.value = inputNum.value;
                    }
                }
            };

            inputContactoTel.addEventListener('input', syncToTable);
            telefonosBody.addEventListener('input', (e) => {
                const row = e.target.closest('.telefono-row') || e.target.closest('tr');
                if (row) syncFromTable(row);
            });
            telefonosBody.addEventListener('change', (e) => {
                const row = e.target.closest('.telefono-row') || e.target.closest('tr');
                if (row) syncFromTable(row);
            });

            // Sincronización inicial diferida
            setTimeout(syncToTable, 200);
        }
    } catch (err) {
        console.error("Error en sincronización de teléfonos:", err);
    }

    // --- LÓGICA DINÁMICA IVE (Actuar por cuenta propia) ---
    const switchActuaPropio = document.getElementById('ive-actua-propio');
    const inputNombreQuienActua = document.getElementById('ive-nombre-quien-actua');
    
    if (switchActuaPropio && inputNombreQuienActua) {
        const updateIveFields = () => {
            // El campo de nombre se activa solo si actuaNombrePropio es FALSE (unchecked)
            inputNombreQuienActua.disabled = switchActuaPropio.checked;
            if (switchActuaPropio.checked) {
                inputNombreQuienActua.classList.add('bg-light');
            } else {
                inputNombreQuienActua.classList.remove('bg-light');
            }
        };
        
        switchActuaPropio.addEventListener('change', updateIveFields);
        updateIveFields(); // Ejecución inicial
    }

    // --- LÓGICA DINÁMICA IVE (Nombre PEP) ---
    const switchParentesco = document.getElementById('ive-parentesco-pep');
    const switchAsociado = document.getElementById('ive-asociado-pep');
    const inputNombrePep = document.getElementById('ive-nombre-pep');
    
    if (switchParentesco && switchAsociado && inputNombrePep) {
        const updatePepFields = () => {
            const isEnabled = switchParentesco.checked || switchAsociado.checked;
            inputNombrePep.disabled = !isEnabled;
            if (!isEnabled) {
                inputNombrePep.classList.add('bg-light');
            } else {
                inputNombrePep.classList.remove('bg-light');
            }
        };
        
        switchParentesco.addEventListener('change', updatePepFields);
        switchAsociado.addEventListener('change', updatePepFields);
        updatePepFields(); // Ejecución inicial
    }

    // --- LÓGICA DE FILTRADO EN CASCADA PARA EJECUTIVOS (Unidad -> Usuario) ---
    const mapData = form.getAttribute('data-unidad-usuarios');
    if (mapData) {
        try {
            const map = JSON.parse(mapData);
            
            const handleCascadeFilter = (unidadSelect) => {
                const unidadId = unidadSelect.value;
                const row = unidadSelect.closest('tr');
                if (!row) return;
                
                const userSelect = row.querySelector('.ejecutivo-usuario-select');
                if (userSelect) {
                    const allowedUsers = map[unidadId] || [];
                    Array.from(userSelect.options).forEach(opt => {
                        if (opt.value === "") {
                            opt.hidden = false;
                            return;
                        }
                        if (!unidadId || allowedUsers.includes(opt.value)) {
                            opt.hidden = false;
                        } else {
                            opt.hidden = true;
                            if (userSelect.value === opt.value) {
                                userSelect.value = '';
                            }
                        }
                    });
                }
            };

            // Ejecutar para los existentes al cargar
            form.querySelectorAll('.unidad-select').forEach(select => {
                handleCascadeFilter(select);
            });

            // Delegar el evento change
            form.addEventListener('change', function(e) {
                if (e.target && e.target.classList.contains('unidad-select')) {
                    handleCascadeFilter(e.target);
                }
            });
        } catch (err) {
            console.error("Error al parsear data-unidad-usuarios:", err);
        }
    }
}

// Registro global de la función de inicialización para que el motor la encuentre
window.clientes = clientes;
window.clientes_index = clientes; // Alias por si se llama desde el índice
