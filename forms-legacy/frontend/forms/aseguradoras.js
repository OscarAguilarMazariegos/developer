
/**
 * Archivo de Lógica para el Módulo de Aseguradoras
 * frontend/src/js/forms/aseguradoras.js
 */
function aseguradoras_index() {
    console.log('[aseguradoras_index] Módulo de aseguradoras inicializado. Adjuntando listeners...');

    // 1. Búsqueda
    const searchForm = document.getElementById('form-search-aseguradoras');
    if (searchForm) {
        searchForm.addEventListener('submit', (event) => {
            event.preventDefault();
            const searchInput = document.getElementById('input-aseguradora-search');
            const searchValue = searchInput ? searchInput.value : '';
            window.callFormGenAPI('ListarAseguradoras', false, { search: searchValue });
        });
    }

    // 2. Paginación
    document.querySelectorAll('.page-nav-aseguradora').forEach(button => {
        button.addEventListener('click', (event) => {
            event.preventDefault();
            const page = button.getAttribute('data-page');
            const searchValue = document.getElementById('input-aseguradora-search')?.value || '';
            window.callFormGenAPI('ListarAseguradoras', false, { page: page, search: searchValue });
        });
    });

    // 3. Editar / Eliminar
    document.querySelectorAll('.action-edit').forEach(button => {
        const aseguradoraId = button.getAttribute('data-aseguradora-id');
        button.addEventListener('click', (event) => {
            event.preventDefault();
            // ÚNICA MODIFICACIÓN: Se cambia el segundo parámetro a 'false' para deshabilitar la notificación.
            window.callFormGenAPI('formAddAseguradora', false, { _id: aseguradoraId });
        });
    });

    document.querySelectorAll('.action-delete').forEach(button => {
        const aseguradoraId = button.getAttribute('data-aseguradora-id');
        const nombre = button.getAttribute('data-aseguradora-nombre');
        button.addEventListener('click', (event) => {
            event.preventDefault();
            window.showConfirmDialog(
                '¿Confirmar Eliminación?',
                `¿Estás seguro de que quieres eliminar la Aseguradora <b>${nombre}</b>? Esta acción es irreversible.`,
                async () => {
                    const virtualForm = document.createElement('form');
                    const idInput = document.createElement('input');
                    idInput.type = 'hidden';
                    idInput.name = '_id';
                    idInput.value = aseguradoraId;
                    virtualForm.appendChild(idInput);
                    await window.callFormDbAPI('deleteAseguradora', virtualForm, false);
                    window.callFormGenAPI('ListarAseguradoras');
                }
            );
        });
    });

    // 4. Lógica de Recargos Dinámicos (planesPago)
    const actualizarBadges = () => {
        const bPrimas = document.getElementById('badge-count-primasMinimas');
        const tbPrimas = document.getElementById('tbody-primas-minimas');
        if (bPrimas && tbPrimas) bPrimas.textContent = `${tbPrimas.children.length} registros`;

        const bPlanes = document.getElementById('badge-count-planesPago');
        const tbPlanes = document.getElementById('tbody-planes-pago');
        if (bPlanes && tbPlanes) bPlanes.textContent = `${tbPlanes.children.length} registros`;

        const bTasa = document.getElementById('badge-count-tasaAutos');
        const tbTasa = document.getElementById('tbody-tasa-autos');
        if (bTasa && tbTasa) bTasa.textContent = `${tbTasa.children.length} registros`;

        const bDanos = document.getElementById('badge-count-deducibleDanos');
        const tbDanos = document.getElementById('tbody-deducible-danos');
        if (bDanos && tbDanos) bDanos.textContent = `${tbDanos.children.length} registros`;

        const bRobo = document.getElementById('badge-count-deducibleRobo');
        const tbRobo = document.getElementById('tbody-deducible-robo');
        if (bRobo && tbRobo) bRobo.textContent = `${tbRobo.children.length} registros`;

        const bRc = document.getElementById('badge-count-primaNetaRc');
        const tbRc = document.getElementById('tbody-prima-neta-rc');
        if (bRc && tbRc) bRc.textContent = `${tbRc.children.length} registros`;
    };

    const tbodyPlanesPago = document.getElementById('tbody-planes-pago');
    const btnAddPlanPago = document.getElementById('btn-add-plan-pago');
    const inputInitData = document.getElementById('planes-pago-data-init');

    let planPagoIndex = 0;

    const renderPlanPagoRow = (plan = {}) => {
        const tr = document.createElement('tr');
        
        const metodo = plan.metodo || 'VISACUOTAS';
        const cantidad = plan.cantidad_pagos || 10;
        const recargo = plan.porcentaje_recargo || 0;

        tr.innerHTML = `
            <td>
                <select class="form-select form-select-sm" name="planesPago[${planPagoIndex}][metodo]" required>
                    <option value="VISACUOTAS" ${metodo === 'VISACUOTAS' ? 'selected' : ''}>Visacuotas / Financiamiento</option>
                    <option value="FRACCIONADO_DIRECTO" ${metodo === 'FRACCIONADO_DIRECTO' ? 'selected' : ''}>Fraccionado Directo</option>
                    <option value="CONTADO" ${metodo === 'CONTADO' ? 'selected' : ''}>Contado</option>
                </select>
            </td>
            <td>
                <input type="number" class="form-control form-control-sm" name="planesPago[${planPagoIndex}][cantidad_pagos]" value="${cantidad}" min="1" max="24" required>
            </td>
            <td>
                <input type="number" step="0.01" class="form-control form-control-sm" name="planesPago[${planPagoIndex}][porcentaje_recargo]" value="${recargo}" required>
            </td>
            <td>
                <button type="button" class="btn btn-sm btn-outline-danger btn-icon btn-remove-plan-pago" title="Eliminar regla">
                    <i class="ti ti-trash"></i>
                </button>
            </td>
        `;

        tr.querySelector('.btn-remove-plan-pago').addEventListener('click', () => {
            tr.remove();
            actualizarBadges();
        });

        tbodyPlanesPago.appendChild(tr);
        planPagoIndex++;
        actualizarBadges();
    };

    if (tbodyPlanesPago && btnAddPlanPago) {
        btnAddPlanPago.addEventListener('click', () => renderPlanPagoRow());

        if (inputInitData && inputInitData.value) {
            try {
                const initData = JSON.parse(decodeURIComponent(inputInitData.value));
                if (Array.isArray(initData)) {
                    // Ordenar por método y luego por cantidad de pagos
                    initData.sort((a, b) => {
                        const metodoA = a.metodo || '';
                        const metodoB = b.metodo || '';
                        if (metodoA === metodoB) {
                            return (a.cantidad_pagos || 0) - (b.cantidad_pagos || 0);
                        }
                        return metodoA.localeCompare(metodoB);
                    });
                    tbodyPlanesPago.innerHTML = ''; // Limpiar para evitar duplicidad visual si el script corre dos veces
                    initData.forEach(plan => renderPlanPagoRow(plan));
                }
            } catch (e) {
                console.error("Error parseando data inicial de planesPago:", e);
            }
        }
    }

    // 4.5 Lógica de Primas Mínimas (primasMinimas)
    const tbodyPrimasMinimas = document.getElementById('tbody-primas-minimas');
    const btnAddPrimaMinima = document.getElementById('btn-add-prima-minima');
    const inputCatalogPrimas = document.getElementById('primas-minimas-catalog');
    const inputInitDataPrimas = document.getElementById('primas-minimas-data-init');

    let primaMinimaIndex = 0;
    let catalogPrimas = [];

    if (inputCatalogPrimas && inputCatalogPrimas.value) {
        try {
            catalogPrimas = JSON.parse(decodeURIComponent(inputCatalogPrimas.value));
        } catch (e) {
            console.error("Error parseando catálogo de primas minimas", e);
        }
    }

    const renderPrimaMinimaRow = (prima = {}) => {
        const tr = document.createElement('tr');
        
        const tipoActual = prima.tipo || '';
        const quetzales = prima.monto_quetzales || 0;
        const dolares = prima.monto_dolares || 0;

        let optionsHTML = '<option value="">Seleccione un tipo...</option>';
        catalogPrimas.forEach(cat => {
            const isSelected = (cat.codigo === tipoActual) ? 'selected' : '';
            optionsHTML += `<option value="${cat.codigo}" ${isSelected}>${cat.descripcion}</option>`;
        });

        tr.innerHTML = `
            <td>
                <select class="form-select form-select-sm" name="primasMinimas[${primaMinimaIndex}][tipo]" required>
                    ${optionsHTML}
                </select>
            </td>
            <td>
                <input type="number" step="0.01" class="form-control form-control-sm" name="primasMinimas[${primaMinimaIndex}][monto_quetzales]" value="${quetzales}" min="0">
            </td>
            <td>
                <input type="number" step="0.01" class="form-control form-control-sm" name="primasMinimas[${primaMinimaIndex}][monto_dolares]" value="${dolares}" min="0">
            </td>
            <td>
                <button type="button" class="btn btn-sm btn-outline-danger btn-icon btn-remove-prima-minima" title="Eliminar regla">
                    <i class="ti ti-trash"></i>
                </button>
            </td>
        `;

        tr.querySelector('.btn-remove-prima-minima').addEventListener('click', () => {
            tr.remove();
            actualizarBadges();
        });

        tbodyPrimasMinimas.appendChild(tr);
        primaMinimaIndex++;
        actualizarBadges();
    };

    if (tbodyPrimasMinimas && btnAddPrimaMinima) {
        btnAddPrimaMinima.addEventListener('click', () => renderPrimaMinimaRow());

        if (inputInitDataPrimas && inputInitDataPrimas.value) {
            try {
                const initDataPrimas = JSON.parse(decodeURIComponent(inputInitDataPrimas.value));
                if (Array.isArray(initDataPrimas)) {
                    tbodyPrimasMinimas.innerHTML = ''; // Limpiar para evitar duplicidad visual
                    initDataPrimas.forEach(prima => renderPrimaMinimaRow(prima));
                }
            } catch (e) {
                console.error("Error parseando data inicial de primasMinimas:", e);
            }
        }
    }

    // ==============================================================
    // 4.6 LÓGICA DE TABLAS TARIFARIAS VEHICULARES (4 NODOS)
    // ==============================================================
    const inputCatalogVehTipo = document.getElementById('vehtipo-catalog');
    let catalogVehTipo = [];
    if (inputCatalogVehTipo && inputCatalogVehTipo.value) {
        try {
            catalogVehTipo = JSON.parse(decodeURIComponent(inputCatalogVehTipo.value));
        } catch (e) {
            console.error("Error parseando catálogo VEHTIPO:", e);
        }
    }

    const generarOpcionesVehTipo = (seleccionado = '') => {
        let html = '<option value="">Seleccione tipo de vehículo...</option>';
        catalogVehTipo.forEach(cat => {
            const desc = cat.descripcion || cat.codigo;
            const isSel = (desc.toUpperCase() === String(seleccionado).toUpperCase() || cat.codigo === seleccionado) ? 'selected' : '';
            html += `<option value="${desc}" ${isSel}>${desc}</option>`;
        });
        return html;
    };

    // --- 1. TASA AUTOS (tasaAutos) ---
    const tbodyTasaAutos = document.getElementById('tbody-tasa-autos');
    const btnAddTasaAuto = document.getElementById('btn-add-tasa-auto');
    const inputInitTasaAutos = document.getElementById('tasa-autos-data-init');
    let tasaAutoIndex = 0;

    const renderTasaAutoRow = (item = {}) => {
        if (!tbodyTasaAutos) return;
        const tr = document.createElement('tr');
        const tipo = item.tipoVehiculo || '';
        const tasa = item.tasa !== undefined ? item.tasa : 0;

        tr.innerHTML = `
            <td>
                <select class="form-select form-select-sm" name="tasaAutos[${tasaAutoIndex}][tipoVehiculo]" required>
                    ${generarOpcionesVehTipo(tipo)}
                </select>
            </td>
            <td>
                <input type="number" step="0.01" class="form-control form-control-sm" name="tasaAutos[${tasaAutoIndex}][tasa]" value="${tasa}" min="0" required>
            </td>
            <td>
                <button type="button" class="btn btn-sm btn-outline-danger btn-icon btn-remove-row" title="Eliminar regla">
                    <i class="ti ti-trash"></i>
                </button>
            </td>
        `;
        tr.querySelector('.btn-remove-row').addEventListener('click', () => {
            tr.remove();
            actualizarBadges();
        });
        tbodyTasaAutos.appendChild(tr);
        tasaAutoIndex++;
        actualizarBadges();
    };

    if (tbodyTasaAutos && btnAddTasaAuto) {
        btnAddTasaAuto.addEventListener('click', () => renderTasaAutoRow());
        if (inputInitTasaAutos && inputInitTasaAutos.value) {
            try {
                const initData = JSON.parse(decodeURIComponent(inputInitTasaAutos.value));
                if (Array.isArray(initData)) {
                    tbodyTasaAutos.innerHTML = '';
                    initData.forEach(item => renderTasaAutoRow(item));
                }
            } catch(e) { console.error("Error parseando tasaAutos data:", e); }
        }
    }

    // --- 2. DEDUCIBLES DAÑOS (deducibleDanos) ---
    const tbodyDedDanos = document.getElementById('tbody-deducible-danos');
    const btnAddDedDanos = document.getElementById('btn-add-deducible-danos');
    const inputInitDedDanos = document.getElementById('deducible-danos-data-init');
    let dedDanosIndex = 0;

    const renderDedDanosRow = (item = {}) => {
        if (!tbodyDedDanos) return;
        const tr = document.createElement('tr');
        const tipo = item.tipoVehiculo || '';
        const pct = item.porcentaje !== undefined ? item.porcentaje : 3;
        const min = item.minimo !== undefined ? item.minimo : 0;

        tr.innerHTML = `
            <td>
                <select class="form-select form-select-sm" name="deducibleDanos[${dedDanosIndex}][tipoVehiculo]" required>
                    ${generarOpcionesVehTipo(tipo)}
                </select>
            </td>
            <td>
                <input type="number" step="0.01" class="form-control form-control-sm" name="deducibleDanos[${dedDanosIndex}][porcentaje]" value="${pct}" min="0" required>
            </td>
            <td>
                <input type="number" step="0.01" class="form-control form-control-sm" name="deducibleDanos[${dedDanosIndex}][minimo]" value="${min}" min="0">
            </td>
            <td>
                <button type="button" class="btn btn-sm btn-outline-danger btn-icon btn-remove-row" title="Eliminar regla">
                    <i class="ti ti-trash"></i>
                </button>
            </td>
        `;
        tr.querySelector('.btn-remove-row').addEventListener('click', () => {
            tr.remove();
            actualizarBadges();
        });
        tbodyDedDanos.appendChild(tr);
        dedDanosIndex++;
        actualizarBadges();
    };

    if (tbodyDedDanos && btnAddDedDanos) {
        btnAddDedDanos.addEventListener('click', () => renderDedDanosRow());
        if (inputInitDedDanos && inputInitDedDanos.value) {
            try {
                const initData = JSON.parse(decodeURIComponent(inputInitDedDanos.value));
                if (Array.isArray(initData)) {
                    tbodyDedDanos.innerHTML = '';
                    initData.forEach(item => renderDedDanosRow(item));
                }
            } catch(e) { console.error("Error parseando deducibleDanos data:", e); }
        }
    }

    // --- 3. DEDUCIBLES ROBO (deducibleRobo) ---
    const tbodyDedRobo = document.getElementById('tbody-deducible-robo');
    const btnAddDedRobo = document.getElementById('btn-add-deducible-robo');
    const inputInitDedRobo = document.getElementById('deducible-robo-data-init');
    let dedRoboIndex = 0;

    const renderDedRoboRow = (item = {}) => {
        if (!tbodyDedRobo) return;
        const tr = document.createElement('tr');
        const tipo = item.tipoVehiculo || '';
        const pct = item.porcentaje !== undefined ? item.porcentaje : 3;
        const min = item.minimo !== undefined ? item.minimo : 0;

        tr.innerHTML = `
            <td>
                <select class="form-select form-select-sm" name="deducibleRobo[${dedRoboIndex}][tipoVehiculo]" required>
                    ${generarOpcionesVehTipo(tipo)}
                </select>
            </td>
            <td>
                <input type="number" step="0.01" class="form-control form-control-sm" name="deducibleRobo[${dedRoboIndex}][porcentaje]" value="${pct}" min="0" required>
            </td>
            <td>
                <input type="number" step="0.01" class="form-control form-control-sm" name="deducibleRobo[${dedRoboIndex}][minimo]" value="${min}" min="0">
            </td>
            <td>
                <button type="button" class="btn btn-sm btn-outline-danger btn-icon btn-remove-row" title="Eliminar regla">
                    <i class="ti ti-trash"></i>
                </button>
            </td>
        `;
        tr.querySelector('.btn-remove-row').addEventListener('click', () => {
            tr.remove();
            actualizarBadges();
        });
        tbodyDedRobo.appendChild(tr);
        dedRoboIndex++;
        actualizarBadges();
    };

    if (tbodyDedRobo && btnAddDedRobo) {
        btnAddDedRobo.addEventListener('click', () => renderDedRoboRow());
        if (inputInitDedRobo && inputInitDedRobo.value) {
            try {
                const initData = JSON.parse(decodeURIComponent(inputInitDedRobo.value));
                if (Array.isArray(initData)) {
                    tbodyDedRobo.innerHTML = '';
                    initData.forEach(item => renderDedRoboRow(item));
                }
            } catch(e) { console.error("Error parseando deducibleRobo data:", e); }
        }
    }

    // --- 4. PRIMA NETA RC (primaNetaVehitipoRc) ---
    const tbodyPrimaRc = document.getElementById('tbody-prima-neta-rc');
    const btnAddPrimaRc = document.getElementById('btn-add-prima-neta-rc');
    const inputInitPrimaRc = document.getElementById('prima-neta-rc-data-init');
    let primaRcIndex = 0;

    const renderPrimaRcRow = (item = {}) => {
        if (!tbodyPrimaRc) return;
        const tr = document.createElement('tr');
        const tipo = item.tipoVehiculo || '';
        const prima = item.primaNeta !== undefined ? item.primaNeta : 1800;

        tr.innerHTML = `
            <td>
                <select class="form-select form-select-sm" name="primaNetaVehitipoRc[${primaRcIndex}][tipoVehiculo]" required>
                    ${generarOpcionesVehTipo(tipo)}
                </select>
            </td>
            <td>
                <input type="number" step="0.01" class="form-control form-control-sm" name="primaNetaVehitipoRc[${primaRcIndex}][primaNeta]" value="${prima}" min="0" required>
            </td>
            <td>
                <button type="button" class="btn btn-sm btn-outline-danger btn-icon btn-remove-row" title="Eliminar regla">
                    <i class="ti ti-trash"></i>
                </button>
            </td>
        `;
        tr.querySelector('.btn-remove-row').addEventListener('click', () => {
            tr.remove();
            actualizarBadges();
        });
        tbodyPrimaRc.appendChild(tr);
        primaRcIndex++;
        actualizarBadges();
    };

    if (tbodyPrimaRc && btnAddPrimaRc) {
        btnAddPrimaRc.addEventListener('click', () => renderPrimaRcRow());
        if (inputInitPrimaRc && inputInitPrimaRc.value) {
            try {
                const initData = JSON.parse(decodeURIComponent(inputInitPrimaRc.value));
                if (Array.isArray(initData)) {
                    tbodyPrimaRc.innerHTML = '';
                    initData.forEach(item => renderPrimaRcRow(item));
                }
            } catch(e) { console.error("Error parseando primaNetaVehitipoRc data:", e); }
        }
    }

    // --- BOTONES DE PRECARGA DESDE VEHTIPO ---
    document.querySelectorAll('.btn-precargar-vehtipo').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            const target = btn.getAttribute('data-target');
            if (!catalogVehTipo || catalogVehTipo.length === 0) {
                window.showToast('Alerta', 'No se encontraron tipos en el catálogo VEHTIPO', 'warning');
                return;
            }

            if (target === 'tasaAutos' && tbodyTasaAutos) {
                tbodyTasaAutos.innerHTML = '';
                tasaAutoIndex = 0;
                catalogVehTipo.forEach(cat => {
                    const desc = cat.descripcion || cat.codigo;
                    const tasaDef = desc.includes('PICKUP') ? 2.50 : 2.25;
                    renderTasaAutoRow({ tipoVehiculo: desc, tasa: tasaDef });
                });
            } else if (target === 'deducibleDanos' && tbodyDedDanos) {
                tbodyDedDanos.innerHTML = '';
                dedDanosIndex = 0;
                catalogVehTipo.forEach(cat => {
                    const desc = cat.descripcion || cat.codigo;
                    const pctDef = desc.includes('PICKUP') ? 5 : 3;
                    const minDef = desc.includes('PICKUP') ? 2500 : 0;
                    renderDedDanosRow({ tipoVehiculo: desc, porcentaje: pctDef, minimo: minDef });
                });
            } else if (target === 'deducibleRobo' && tbodyDedRobo) {
                tbodyDedRobo.innerHTML = '';
                dedRoboIndex = 0;
                catalogVehTipo.forEach(cat => {
                    const desc = cat.descripcion || cat.codigo;
                    const pctDef = desc.includes('PICKUP') ? 5 : 3;
                    const minDef = desc.includes('PICKUP') ? 2500 : 0;
                    renderDedRoboRow({ tipoVehiculo: desc, porcentaje: pctDef, minimo: minDef });
                });
            } else if (target === 'primaNetaRc' && tbodyPrimaRc) {
                tbodyPrimaRc.innerHTML = '';
                primaRcIndex = 0;
                catalogVehTipo.forEach(cat => {
                    const desc = cat.descripcion || cat.codigo;
                    let primaDef = 1800;
                    if (desc.includes('CAMIÓN') || desc.includes('CABEZAL') || desc.includes('TRAILER') || desc.includes('AUTOBÚS')) primaDef = 5000;
                    else if (desc.includes('MOTO') || desc.includes('CUATRIMOTO')) primaDef = 1200;
                    renderPrimaRcRow({ tipoVehiculo: desc, primaNeta: primaDef });
                });
            }
            actualizarBadges();
        });
    });

    // Actualización inicial de todos los badges de los acordeones
    actualizarBadges();

    // 5. Botones Generales (Crear, Guardar, Volver)
    const addAction = (selector, facade, formId, needsForm = false) => {
        const element = document.querySelector(selector);
        if (element) {
            const newElement = element.cloneNode(true);
            element.parentNode.replaceChild(newElement, element);

            newElement.addEventListener('click', (event) => {
                event.preventDefault();
                if (needsForm) {
                    const form = document.getElementById(formId);
                    if (form && form.checkValidity()) {
                         window.callFormDbAPI(facade, form, true).then(result => {
                            if (result && result.message) {
                                window.showToast('Éxito', result.message, 'success');
                                window.callFormGenAPI('ListarAseguradoras');
                            }
                        });
                    } else if (form) {
                        event.stopPropagation();
                        form.classList.add('was-validated');
                    }
                } else {
                    window.callFormGenAPI(facade, false);
                }
            });
        }
    };
    
    addAction('.action-create', 'formAddAseguradora', null, false);
    addAction('.action-grid', 'ListarAseguradoras', null, false);
    addAction('.action-save', 'InsertAseguradora', 'form-add-aseguradora', true);

    // 6. Descargar Excel de Aseguradoras
    const defaultColsSectionsAseguradoras = [
        {
            id: 'sec_datos_principales_aseguradora',
            title: 'Datos Principales',
            icon: 'ti ti-building',
            colorClass: 'text-primary',
            cols: [
                { key: 'activo', label: 'Estado (Activa/Inactiva)', checked: true },
                { key: 'codigo', label: 'Código Aseguradora', checked: true },
                { key: 'nombre_corto', label: 'Nombre Corto', checked: true },
                { key: 'descripcion', label: 'Razón Social / Descripción', checked: true }
            ]
        },
        {
            id: 'sec_operativo_cotizador_aseguradora',
            title: 'Parámetros Operativos y Cotizador',
            icon: 'ti ti-calculator',
            colorClass: 'text-primary',
            cols: [
                { key: 'emailCotizacionesAuto', label: 'Email Cotizaciones Autos', checked: true },
                { key: 'indSeMuestraEnCotizador', label: 'Se Muestra en Cotizador', checked: true },
                { key: 'esUsualParaCotizar', label: 'Usual para Cotizar', checked: true },
                { key: 'notas', label: 'Notas / Observaciones', checked: true }
            ]
        },
        {
            id: 'sec_calculo_aseguradora',
            title: 'Configuración de Cálculo',
            icon: 'ti ti-settings',
            colorClass: 'text-primary',
            cols: [
                { key: 'metodoRetroactivo', label: 'Método Retroactivo (MESES/DÍAS)', checked: true },
                { key: 'usaPrimaDiaria', label: 'Usa Prima Diaria', checked: true },
                { key: 'normalizaDiaPrimero', label: 'Normaliza Día Primero', checked: true },
                { key: 'diaCorte', label: 'Día de Corte', checked: true },
                { key: 'diasAnio', label: 'Días del Año (360/365)', checked: true },
                { key: 'documento_accesorio', label: 'Doc. Accesorio', checked: true }
            ]
        },
        {
            id: 'sec_auditoria_aseguradora',
            title: 'Auditoría',
            icon: 'ti ti-calendar',
            colorClass: 'text-primary',
            cols: [
                { key: 'createdAt', label: 'Fecha de Creación', checked: true }
            ]
        }
    ];

    document.querySelectorAll('.action-descargar-excel-aseguradoras').forEach(button => {
        button.addEventListener('click', async (event) => {
            event.preventDefault();
            if (typeof window.abrirSelectorColumnasExcel === 'function') {
                const searchQuery = document.getElementById('input-aseguradora-search')?.value || '';
                await window.abrirSelectorColumnasExcel({
                    polizaId: 'global',
                    reportName: 'aseguradoras_excel',
                    reportType: 'reporteAseguradorasExcel',
                    modalTitle: 'Seleccionar Columnas del Reporte de Aseguradoras',
                    defaultFileName: 'Reporte_Aseguradoras.xlsx',
                    defaultSections: defaultColsSectionsAseguradoras,
                    getPayloadExtra: () => ({ search: searchQuery })
                });
            }
        });
    });
}

// Exponer la función al scope global para ser llamada por el motor de la aplicación.
window.aseguradoras_index = aseguradoras_index;