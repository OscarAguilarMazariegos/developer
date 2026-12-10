// Lógica frontend para Módulo de Comisiones Pactadas

function comisiones_pactadas_index() {
    // 1. Buscador Principal
    const searchInput = document.getElementById('input-comisiones-search');
    const searchBtn = document.getElementById('button-comisiones-search');

    const doSearch = () => {
        const val = searchInput ? searchInput.value.trim() : '';
        callFormGenAPI('COMISIONES_PACTADAS', false, { search: val, page: 1 });
    };

    if (searchBtn) searchBtn.addEventListener('click', doSearch);
    if (searchInput) {
        searchInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') doSearch();
        });
    }

    // 2. Paginación
    const pageButtons = document.querySelectorAll('.action-page');
    pageButtons.forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            const targetPage = btn.getAttribute('data-page');
            const searchVal = searchInput ? searchInput.value.trim() : '';
            if (targetPage && !btn.parentElement.classList.contains('disabled')) {
                callFormGenAPI('COMISIONES_PACTADAS', false, { page: parseInt(targetPage), search: searchVal });
            }
        });
    });

    // 3. Modal Variables y Elementos
    const modalEl = document.getElementById('modal-asignar-comision');
    if (!modalEl) return;
    
    // Obtener la instancia si existe o crearla
    const modalAsignar = bootstrap.Modal.getOrCreateInstance(modalEl, { keyboard: false, backdrop: 'static' });
    const modalBody = document.getElementById('modal-asignar-body-content');
    const btnActualizar = document.getElementById('btn-modal-actualizar');
    const lblPoliza = document.getElementById('lbl-modal-poliza');

    let currentPolizaId = null;
    let primaNetaGlobal = 0;
    let cuotasGlobal = [];

    // Función auxiliar de formateo
    const formatMoney = (val) => typeof Utilidades !== 'undefined' ? Utilidades.formatCurrency(val, 'GTQ') : parseFloat(val).toFixed(2);

    // 4. Construir la UI del Modal
    const renderModalUI = (data) => {
        const pctOriginal = (data.comisionOriginalTotal / data.primaNetaTotal) * 100 || 0;
        const pctActual = data.comisionPactadaActual.porcentaje || 0;
        const montoActual = data.comisionPactadaActual.monto || 0;
        
        let html = `
            <!-- DIV 1: Cabecera -->
            <div class="bg-light p-3 border-bottom">
                <div class="row align-items-end">
                    <div class="col-md-2">
                        <label class="form-label text-muted mb-1 text-xs">Prima Neta Total</label>
                        <div class="h3 mb-0 font-monospace text-primary">${formatMoney(data.primaNetaTotal)}</div>
                    </div>
                    <div class="col-md-2">
                        <label class="form-label text-muted mb-1 text-xs">% Anterior</label>
                        <div class="h3 mb-0 font-monospace text-secondary">${pctOriginal.toFixed(2)}%</div>
                    </div>
                    <div class="col-md-2">
                        <label class="form-label mb-1 text-xs">Comisión Pactada %</label>
                        <input type="text" inputmode="decimal" class="form-control text-end font-monospace" id="mod-pct" placeholder="0.00" value="${pctActual > 0 ? pctActual : ''}" ondblclick="window.abrirHistoricoPactada(window.currentPolizaId, document.getElementById('lbl-modal-poliza').textContent)" title="Doble clic para ver historial de cambios" style="cursor: pointer;">
                    </div>
                    <div class="col-md-2">
                        <label class="form-label mb-1 text-xs">Monto Pactado</label>
                        <input type="text" inputmode="decimal" class="form-control text-end font-monospace" id="mod-monto" placeholder="0.00" value="${montoActual > 0 ? montoActual : ''}" ondblclick="window.abrirHistoricoPactada(window.currentPolizaId, document.getElementById('lbl-modal-poliza').textContent)" title="Doble clic para ver historial de cambios" style="cursor: pointer;">
                    </div>
                    <div class="col-md-4 text-end">
                        <label class="form-label text-muted mb-1 text-xs">Comisión Actual (Monto a Distribuir)</label>
                        <div class="h2 mb-0 font-monospace text-success fw-bold" id="lbl-comision-actual">0.00</div>
                    </div>
                </div>
            </div>
            
            <!-- DIV 2: Cronograma -->
            <div class="p-3">
                <h4 class="mb-3"><i class="ti ti-calendar-time text-primary"></i> Cronograma de Recibos / Facturas</h4>
                <div class="table-responsive">
                    <table class="table table-vcenter table-bordered table-striped card-table table-sm">
                        <thead class="bg-gray-100 text-xs">
                            <tr>
                                <th># Cuota</th>
                                <th>No. Factura</th>
                                <th>Fecha Cobro</th>
                                <th>No. Recibo</th>
                                <th>Fecha Recibo</th>
                                <th class="text-end">Prima Neta</th>
                                <th class="text-end">Total Recibo</th>
                                <th class="text-end" style="width: 150px;">Monto Comisión</th>
                            </tr>
                        </thead>
                        <tbody id="tbody-cuotas">
        `;

        data.cuotas.forEach((c, idx) => {
            const labelCuota = (typeof c.numero_cuota === 'string' && c.numero_cuota.includes('/')) 
                ? c.numero_cuota 
                : `${c.numero_cuota}/${c.total_cuotas}`;

            html += `
                <tr class="cuota-row" data-idx="${idx}">
                    <td class="text-center fw-bold">${labelCuota}</td>
                    <td><input type="text" class="form-control form-control-sm inp-fac-num" value="${c.factura_numero || ''}"></td>
                    <td><input type="date" class="form-control form-control-sm inp-fac-fec" value="${c.factura_fecha || ''}"></td>
                    <td><input type="text" class="form-control form-control-sm inp-rec-num" value="${c.recibo_numero || ''}"></td>
                    <td><input type="date" class="form-control form-control-sm inp-rec-fec" value="${c.recibo_fecha || ''}"></td>
                    <td class="text-end font-monospace">${formatMoney(c.prima_neta)}</td>
                    <td class="text-end font-monospace bg-blue-50">${formatMoney(c.total_recibo)}</td>
                    <td>
                        <input type="text" inputmode="decimal" class="form-control form-control-sm text-end font-monospace fw-bold text-success inp-comision" value="${parseFloat(c.comision).toFixed(2)}">
                    </td>
                </tr>
            `;
        });

        html += `
                        </tbody>
                        <tfoot class="bg-gray-100 fw-bold">
                            <tr>
                                <td colspan="7" class="text-end">Suma de Comisiones:</td>
                                <td class="text-end font-monospace text-primary" id="lbl-suma-cuotas">0.00</td>
                            </tr>
                            <tr id="row-diferencia" style="display:none;">
                                <td colspan="7" class="text-end text-danger">Diferencia con Total:</td>
                                <td class="text-end font-monospace text-danger" id="lbl-dif-cuotas">0.00</td>
                            </tr>
                        </tfoot>
                    </table>
                </div>
            </div>
        `;
        
        modalBody.innerHTML = html;

        // Attach listeners
        const modPct = document.getElementById('mod-pct');
        const modMonto = document.getElementById('mod-monto');
        const lblActual = document.getElementById('lbl-comision-actual');
        const lblSuma = document.getElementById('lbl-suma-cuotas');
        const inputsComision = document.querySelectorAll('.inp-comision');
        const rowDiferencia = document.getElementById('row-diferencia');
        const lblDif = document.getElementById('lbl-dif-cuotas');

        const parseMonto = (val) => {
            if (!val) return 0;
            // Reemplazar coma por punto si el usuario lo escribe manualmente
            const str = val.toString().replace(/,/g, '.');
            return parseFloat(str) || 0;
        };

        const recalcularTodo = (repartir = false) => {
            let comisionActual = 0;
            if (modPct.value === '' && modMonto.value === '') {
                comisionActual = data.comisionOriginalTotal || 0;
            } else {
                const pct = parseMonto(modPct.value);
                const monto = parseMonto(modMonto.value);
                comisionActual = (data.primaNetaTotal * (pct / 100)) + monto;
            }
            lblActual.textContent = formatMoney(comisionActual);

            if (repartir && data.cuotas.length > 0) {
                // Si el usuario cambia el % o monto, auto-repartimos proporcional a la prima neta de cada cuota
                inputsComision.forEach((inp, i) => {
                    const prop = data.cuotas[i].prima_neta / data.primaNetaTotal;
                    inp.value = (comisionActual * prop).toFixed(2);
                });
                
                // Ajuste de centavos a la última cuota
                let sumParcial = 0;
                for(let i = 0; i < inputsComision.length - 1; i++) {
                    sumParcial += parseFloat(inputsComision[i].value) || 0;
                }
                const last = (comisionActual - sumParcial);
                if(inputsComision.length > 0) {
                    inputsComision[inputsComision.length - 1].value = last.toFixed(2);
                }
            }

            // Sumar cuotas manuales
            let suma = 0;
            inputsComision.forEach(inp => {
                suma += parseMonto(inp.value);
            });
            lblSuma.textContent = formatMoney(suma);

            const dif = Math.abs(comisionActual - suma);
            if (dif > 0.05) { // Tolerancia por redondeos
                rowDiferencia.style.display = 'table-row';
                lblDif.textContent = formatMoney(comisionActual - suma);
                btnActualizar.disabled = true;
            } else {
                rowDiferencia.style.display = 'none';
                btnActualizar.disabled = false;
            }
        };

        modPct.addEventListener('input', () => recalcularTodo(true));
        modMonto.addEventListener('input', () => recalcularTodo(true));
        inputsComision.forEach(inp => inp.addEventListener('input', () => recalcularTodo(false)));

        // Llamada inicial para setear valores
        recalcularTodo(false); 
        btnActualizar.disabled = false;
    };

    // 5. Lógica de Asignación (Abrir Modal)
    const assignBtns = document.querySelectorAll('.action-assign');
    assignBtns.forEach(btn => {
        btn.addEventListener('click', async () => {
            const id = btn.getAttribute('data-poliza-id');
            const num = btn.getAttribute('data-poliza-numero');
            currentPolizaId = id;
            window.currentPolizaId = id;
            lblPoliza.textContent = num;
            
            modalBody.innerHTML = `
                <div class="text-center py-5">
                    <div class="spinner-border text-primary" role="status"></div>
                    <div class="mt-2 text-muted">Cargando cronograma y datos actuariales...</div>
                </div>
            `;
            btnActualizar.disabled = true;
            modalAsignar.show();

            try {
                // Hacer POST fetch a omnia router para ejecutar nuestro nuevo método ObtenerDatos
                const response = await fetch('/api', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ 
                        token: localStorage.getItem('consultores_token'),
                        metodo: 'comisiones_pactadas/ObtenerDatos', 
                        datos: { polizaId: id } 
                    })
                });
                
                const result = await response.json();
                if (result.status === 'success' || result.success) {
                    const dataPayload = result.data || result;
                    primaNetaGlobal = dataPayload.primaNetaTotal;
                    cuotasGlobal = dataPayload.cuotas;
                    renderModalUI(dataPayload);
                } else {
                    modalBody.innerHTML = `<div class="alert alert-danger m-3">${result.message || result.mensaje || 'Error al obtener datos'}</div>`;
                }
            } catch (err) {
                modalBody.innerHTML = `<div class="alert alert-danger m-3">Error de red.</div>`;
            }
        });
    });

    // 6. Botón Actualizar (Llamada al Backend)
    if (!btnActualizar.dataset.listenerAttached) {
        btnActualizar.addEventListener('click', async () => {
        const parseMontoLocal = (val) => {
            if (!val) return 0;
            return parseFloat(val.toString().replace(/,/g, '.')) || 0;
        };

        const pct = parseMontoLocal(document.getElementById('mod-pct').value);
        const monto = parseMontoLocal(document.getElementById('mod-monto').value);
        
        const cuotasModificadas = [];
        document.querySelectorAll('.cuota-row').forEach(row => {
            const idx = parseInt(row.getAttribute('data-idx'));
            const cBase = cuotasGlobal[idx];
            cuotasModificadas.push({
                numero_cuota: cBase.numero_cuota,
                factura_numero: row.querySelector('.inp-fac-num').value,
                factura_fecha: row.querySelector('.inp-fac-fec').value,
                recibo_numero: row.querySelector('.inp-rec-num').value,
                recibo_fecha: row.querySelector('.inp-rec-fec').value,
                comision: parseMontoLocal(row.querySelector('.inp-comision').value)
            });
        });

        btnActualizar.disabled = true;
        btnActualizar.innerHTML = '<span class="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span> Guardando...';

        try {
            const response = await fetch('/api', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    token: localStorage.getItem('consultores_token'), 
                    metodo: 'comisiones_pactadas/Asignar', 
                    datos: { 
                        polizaId: currentPolizaId,
                        porcentaje: pct,
                        monto: monto,
                        cuotas_modificadas: cuotasModificadas
                    } 
                })
            });

            const result = await response.json();
            
            btnActualizar.innerHTML = 'Actualizar y Guardar';
            btnActualizar.disabled = false;

            if (result.status === 'success' || result.success) {
                modalAsignar.hide();
                Swal.fire('¡Éxito!', 'La comisión pactada y sus cuotas han sido actualizadas.', 'success').then(() => {
                    const val = searchInput ? searchInput.value.trim() : '';
                    callFormGenAPI('COMISIONES_PACTADAS', false, { search: val, page: 1 });
                });
            } else {
                Swal.fire('Error', result.message || 'Error al guardar.', 'error');
            }
        } catch (err) {
            btnActualizar.innerHTML = 'Actualizar y Guardar';
            btnActualizar.disabled = false;
            Swal.fire('Error', 'Error de red. Intente de nuevo.', 'error');
        }
    });
        btnActualizar.dataset.listenerAttached = 'true';
    }

    // 7. Desasignar
    const unassignBtns = document.querySelectorAll('.action-unassign');
    unassignBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            if (btn.hasAttribute('disabled')) return;
            const id = btn.getAttribute('data-poliza-id');
            const num = btn.getAttribute('data-poliza-numero');

            Swal.fire({
                title: '¿Desasignar Comisión Pactada?',
                text: `La póliza ${num} volverá a usar su comisión normal (Tabla de Riesgos).`,
                icon: 'warning',
                showCancelButton: true,
                confirmButtonColor: '#d33',
                cancelButtonColor: '#3085d6',
                confirmButtonText: 'Sí, Desasignar',
                cancelButtonText: 'Cancelar'
            }).then(async (result) => {
                if (result.isConfirmed) {
                    try {
                        const response = await fetch('/api', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                                token: localStorage.getItem('consultores_token'), 
                                metodo: 'comisiones_pactadas/Asignar', 
                                datos: { polizaId: id, porcentaje: 0, monto: 0 } 
                            })
                        });
                        const res = await response.json();
                        if (res.status === 'success' || res.success) {
                            Swal.fire('¡Desasignado!', 'Se ha vuelto a la comisión normal.', 'success').then(() => {
                                const val = searchInput ? searchInput.value.trim() : '';
                                callFormGenAPI('COMISIONES_PACTADAS', false, { search: val, page: 1 });
                            });
                        } else {
                            Swal.fire('Error', res.message || 'Hubo un error al desasignar.', 'error');
                        }
                    } catch (err) {
                        Swal.fire('Error', 'Error de red.', 'error');
                    }
                }
            });
        });
    });
}

window.abrirHistoricoPactada = async function(polizaId, numeroPoliza) {
    const modalEl = document.getElementById('modalHistoricoPactada');
    if (!modalEl) return;
    
    const modal = bootstrap.Modal.getOrCreateInstance(modalEl);
    
    document.getElementById('historico_subtitulo_pactada').innerHTML = `Póliza: <span class="text-primary">${numeroPoliza}</span>`;
    const container = document.getElementById('historico_contenido_pactada');
    
    container.innerHTML = `<div class="text-center py-4"><div class="spinner-border text-primary" role="status"></div><div class="mt-2 text-muted">Cargando historial...</div></div>`;
    modal.show();
    
    try {
        const response = await fetch('/api', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                token: localStorage.getItem('consultores_token'), 
                metodo: 'comisiones_pactadas/Historial', 
                datos: { polizaId } 
            })
        });
        
        const res = await response.json();
        
        if (res.status === 'success' || res.success) {
            let historico = res.data || [];
            // Por el envoltorio de Omnia, res.data puede venir como { success: true, data: [...] }
            if (historico && historico.data && Array.isArray(historico.data)) {
                historico = historico.data;
            } else if (!Array.isArray(historico)) {
                historico = [];
            }
            
            if (historico.length === 0) {
                container.innerHTML = `<div class="alert alert-secondary text-center">No hay modificaciones registradas para esta póliza.</div>`;
            } else {
                let html = '';
                historico.forEach(h => {
                    const formatMoney = (val) => typeof Utilidades !== 'undefined' ? Utilidades.formatCurrency(val, 'GTQ') : parseFloat(val).toFixed(2);
                    
                    const pctAnt = h.porcentaje_anterior !== undefined && h.porcentaje_anterior !== null ? h.porcentaje_anterior + '%' : 'N/A';
                    const pctNue = h.porcentaje_nuevo !== undefined && h.porcentaje_nuevo !== null ? h.porcentaje_nuevo + '%' : 'N/A';
                    
                    const montoAnt = h.monto_anterior ? formatMoney(h.monto_anterior) : 'Q 0.00';
                    const montoNue = h.monto_nuevo ? formatMoney(h.monto_nuevo) : 'Q 0.00';
                    
                    const totalAnt = h.comision_total_anterior ? formatMoney(h.comision_total_anterior) : 'Q 0.00';
                    const totalNue = h.comision_total_nuevo ? formatMoney(h.comision_total_nuevo) : 'Q 0.00';
                    
                    const fechaStr = new Date(h.fecha_modificacion).toLocaleString();
                    const accionBadge = h.accion === 'DESASIGNACION' ? 'bg-danger-lt' : 'bg-success-lt';
                    
                    html += `
                        <div class="card mb-3 border-info shadow-sm">
                            <div class="card-body p-2" style="font-size: 0.85rem;">
                                <div class="d-flex justify-content-between mb-1">
                                    <strong><i class="ti ti-calendar"></i> ${fechaStr}</strong>
                                    <span class="badge ${accionBadge} border"><i class="ti ti-activity"></i> ${h.accion}</span>
                                </div>
                                <div class="mb-2 text-end text-muted" style="font-size: 0.75rem;">
                                    <i class="ti ti-user"></i> ${h.usuario_modificador || 'SISTEMA'}
                                </div>
                                <table class="table table-sm table-bordered mt-2 mb-0 text-center align-middle">
                                    <thead class="bg-light text-muted">
                                        <tr>
                                            <th>Estado</th>
                                            <th>% Pactado</th>
                                            <th>Monto</th>
                                            <th>Comisión Total (Distribuida)</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        <tr class="text-danger">
                                            <td class="fw-bold"><i class="ti ti-arrow-down-right"></i> Anterior</td>
                                            <td>${pctAnt}</td>
                                            <td>${montoAnt}</td>
                                            <td>${totalAnt}</td>
                                        </tr>
                                        <tr class="text-success">
                                            <td class="fw-bold"><i class="ti ti-arrow-up-right"></i> Nuevo</td>
                                            <td class="fw-bold">${pctNue}</td>
                                            <td class="fw-bold">${montoNue}</td>
                                            <td class="fw-bold">${totalNue}</td>
                                        </tr>
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    `;
                });
                container.innerHTML = html;
            }
        } else {
            container.innerHTML = `<div class="alert alert-danger text-center">${res.message || 'Error al obtener historial.'}</div>`;
        }
    } catch (err) {
        console.error("Error cargando historial", err);
        container.innerHTML = `<div class="alert alert-danger text-center">Error de red.</div>`;
    }
};

// Para Omnia Router
if (typeof comisiones_pactadas_index === 'function') {
    comisiones_pactadas_index();
}
