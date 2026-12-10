/**
* Módulo Frontend: Gestión de Declaraciones Mensuales y Prima en Depósito para Pólizas de Incendio y Bienes
 */

(function () {
    let currentPolizaId = null;
    let currentCertSubId = null;
    let currentNumcert = '1';
    let currentCertNombre = '';

    async function apiCall(metodo, datos = {}) {
        const token = localStorage.getItem('consultores_token') || localStorage.getItem('token') || '';
        const response = await fetch('/api', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token, metodo, datos })
        });
        const result = await response.json();
        if (!response.ok || result.status === 'error') {
            throw new Error(result.message || `Error HTTP ${response.status}`);
        }
        return result;

    }

    function notificar(msg, tipo = 'info') {
        if (typeof window.showToast === 'function') {
            window.showToast(msg, tipo);
        } else if (typeof showToast === 'function') {
            showToast(msg, tipo);
        } else {
            alert(msg);
        }
    }

    function confirmarAccion(titulo, mensaje, onConfirm) {
        if (typeof window.showConfirmDialog === 'function') {
            window.showConfirmDialog(titulo, mensaje, onConfirm);
        } else if (typeof showConfirmDialog === 'function') {
            showConfirmDialog(titulo, mensaje, onConfirm);
        } else {
            if (confirm(`${titulo}\n\n${mensaje}`)) {
                onConfirm();
            }
        }
    }

    window.cargarDeclaracionesPoliza = async function (polizaId, certSubId = null, numcert = '1') {
        currentPolizaId = polizaId;
        currentCertSubId = certSubId;
        currentNumcert = numcert ? String(numcert) : '1';
        const container = document.getElementById('contenedor-declaraciones-poliza');
        if (!container) return;

        currentCertNombre = container.getAttribute('data-cert-nombre') || currentCertNombre || '';

        if (!polizaId || polizaId === 'undefined' || polizaId === 'null') {
            container.innerHTML = `
                <div class="alert alert-info border-0 shadow-sm">
                    <i class="ti ti-info-circle me-2 fs-3"></i> Debe guardar la póliza antes de administrar sus declaraciones mensuales y prima en depósito.
                </div>`;
            return;
        }

        container.innerHTML = `
            <div class="text-center py-4">
                <div class="spinner-border text-primary" role="status"></div>
                <p class="mt-2 text-muted">Cargando módulo actuarial de Declaraciones & Prima en Depósito...</p>
            </div>`;

        try {
            const resp = await apiCall('listarDeclaraciones', { polizaId, certSubId: currentCertSubId, numcert: currentNumcert });

            if (resp && resp.status === 'success' && resp.data) {
                if (resp.data.nombreAsegurado) currentCertNombre = resp.data.nombreAsegurado;
                if (resp.data.numcert) currentNumcert = String(resp.data.numcert);
                renderModuloDeclaraciones(container, resp.data);
            } else {
                container.innerHTML = `<div class="alert alert-danger">Error al cargar declaraciones: ${resp.message || 'Error desconocido'}</div>`;
            }
        } catch (e) {
            container.innerHTML = `<div class="alert alert-danger"><i class="ti ti-alert-triangle me-2"></i>Error de comunicación: ${e.message}</div>`;
        }
    };

    let currentPolizaData = null;

    function renderModuloDeclaraciones(container, data) {
        currentPolizaData = data;
        const config = data.declaracionConfig || {};
        const resumen = data.resumenActuarial || {};
        const declaraciones = data.declaraciones || [];
        const periodosEsperados = data.periodosEsperados || [];
        const alertas = data.alertas || [];

        const fmtGTQ = (val) => (parseFloat(val) || 0).toLocaleString('es-GT', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

        let htmlAlertas = '';
        if (alertas.length > 0) {
            htmlAlertas = alertas.map(a => `
                <div class="alert alert-${a.tipo === 'DANGER' ? 'danger' : (a.tipo === 'WARNING' ? 'warning' : 'info')} alert-dismissible mb-2" role="alert">
                    <div class="d-flex align-items-center">
                        <i class="ti ti-${a.tipo === 'DANGER' ? 'alert-octagon' : (a.tipo === 'WARNING' ? 'alert-triangle' : 'info-circle')} me-2 fs-3"></i>
                        <div>${a.mensaje}</div>
                    </div>
                </div>`).join('');
        }

        const balanceColor = resumen.balanceDiferencial > 0 ? 'text-danger' : (resumen.balanceDiferencial < 0 ? 'text-success' : 'text-secondary');
        const balanceTag = resumen.resultadoTipo === 'COBRO_ADICIONAL' 
            ? `<span class="badge bg-danger">COBRO ADICIONAL REAJUSTE</span>` 
            : (resumen.resultadoTipo === 'DEVOLUCION' ? `<span class="badge bg-success">DEVOLUCIÓN A FAVOR</span>` : `<span class="badge bg-secondary">SIN DIFERENCIAL</span>`);

        container.innerHTML = `
            <div class="card mb-3 shadow-sm border-0">
                <div class="card-header bg-primary text-white d-flex justify-content-between align-items-center py-2 flex-wrap gap-2">
                    <div>
                        <h3 class="card-title text-white mb-0 fs-3 d-flex align-items-center flex-wrap gap-2">
                            <i class="ti ti-building-warehouse me-1"></i>Póliza de Incendio / Bienes: Declaraciones & Prima en Depósito
                        </h3>
                        <div class="fs-5 text-white-50 mt-1 d-flex align-items-center flex-wrap gap-2">
                            <span class="badge bg-white text-primary fw-bold"><i class="ti ti-certificate me-1"></i>Certificado N° ${currentNumcert}</span>
                            <span class="text-white fw-bold">${currentCertNombre || ''}</span>
                        </div>
                    </div>
                    <div>
                        <button type="button" class="btn btn-sm btn-light text-primary fw-bold shadow-sm action-registrar-declaracion" onclick="window.abrirModalRegistrarDeclaracion()">
                            <i class="ti ti-plus me-1"></i>Registrar Declaración
                        </button>
                        <button type="button" class="btn btn-sm btn-warning text-dark fw-bold ms-2 shadow-sm" onclick="generarInformeReajuste('${currentNumcert}', '${currentCertSubId || ''}')">
                            <i class="ti ti-calculator me-1"></i>Calcular Reajuste Actuarial
                        </button>
                    </div>
                </div>
                <div class="card-body">
                    ${htmlAlertas}

                    <!-- RESUMEN ACTUARIAL EN CARDS -->
                    <div class="row g-3 mb-4">
                        <div class="col-md-3">
                            <div class="card bg-light border-0 shadow-sm p-3 h-100">
                                <span class="text-muted small">Límite Máximo Resp. (LMR)</span>
                                <h3 class="fs-4 text-primary my-1">Q ${fmtGTQ(resumen.lmrCertificado !== undefined ? resumen.lmrCertificado : (config.limiteMaximoResponsabilidad || 0))}</h3>
                                <span class="small text-muted">${currentNumcert ? `Suma Declarativa Cert. ${currentNumcert}` : 'Suma Máxima Asegurable'}</span>
                            </div>
                        </div>
                        <div class="col-md-3">
                            <div class="card bg-light border-0 shadow-sm p-3 h-100">
                                <span class="text-muted small">Prima Anual Real (Coberturas)</span>
                                <h3 class="fs-4 text-primary my-1">Q ${fmtGTQ(resumen.primaAnualCertificado !== undefined ? resumen.primaAnualCertificado : (resumen.primaAnualTotal || 0))}</h3>
                                <span class="small text-muted">${currentNumcert ? `Prima Declarativa Cert. ${currentNumcert}` : 'Prima Configurada Pre-Emisión'}</span>
                            </div>
                        </div>
                        <div class="col-md-3">
                            <div class="card bg-light border-0 shadow-sm p-3 h-100">
                                <span class="text-muted small">% Prima en Depósito</span>
                                <h3 class="fs-4 text-dark my-1">${resumen.pctPrimaMinimaDeposito || config.pctPrimaMinimaDeposito || 50}%</h3>
                                <span class="small text-muted">Porcentaje Retenible Inicial</span>
                            </div>
                        </div>
                        <div class="col-md-3">
                            <div class="card bg-light border-0 shadow-sm p-3 h-100">
                                <span class="text-muted small">Prima en Depósito Original</span>
                                <h3 class="fs-4 text-dark my-1">Q ${fmtGTQ(resumen.primaDepositoOriginal || 0)}</h3>
                                <span class="small text-muted">${currentNumcert ? `Depósito Inicial Cert. ${currentNumcert}` : 'Cobro Inicial / 1er Recibo'}</span>
                            </div>
                        </div>
                        <div class="col-md-4">
                            <div class="card bg-light border-0 shadow-sm p-3 h-100">
                                <span class="text-muted small">Monto Declarado Acumulado</span>
                                <h3 class="fs-4 text-info my-1">Q ${fmtGTQ(resumen.montoDeclaradoAcumulado || 0)}</h3>
                                <span class="small text-muted">Suma Declaraciones Anteriores</span>
                            </div>
                        </div>
                        <div class="col-md-4">
                            <div class="card bg-light border-0 shadow-sm p-3 h-100">
                                <span class="text-muted small">Saldo Prima en Depósito</span>
                                <h3 class="fs-4 text-success my-1">Q ${fmtGTQ(resumen.saldoPrimaDeposito || 0)}</h3>
                                <span class="small text-muted">Original menos Acumulado</span>
                            </div>
                        </div>
                        <div class="col-md-4">
                            <div class="card bg-light border-0 shadow-sm p-3 h-100">
                                <span class="text-muted small">Reajuste / Diferencial Estimado</span>
                                <h3 class="fs-4 ${balanceColor} my-1">Q ${fmtGTQ(Math.abs(resumen.balanceDiferencial || 0))}</h3>
                                <div>${balanceTag}</div>
                            </div>
                        </div>
                    </div>

                    <!-- ACCORDEON: CONFIGURACIÓN DE LA PÓLIZA -->
                    <div class="accordion mb-4" id="accConfigDeclaraciones">
                        <div class="accordion-item border">
                            <h2 class="accordion-header" id="headingConfig">
                                <button class="accordion-button collapsed py-2" type="button" data-bs-toggle="collapse" data-bs-target="#collapseConfig">
                                    <i class="ti ti-settings me-2 text-primary"></i>Configuración Actuarial de Declaraciones & Prima en Depósito
                                </button>
                            </h2>
                            <div id="collapseConfig" class="accordion-collapse collapse" data-bs-parent="#accConfigDeclaraciones">
                                <div class="accordion-body bg-light">
                                    <form id="formConfigDeclaracion" onsubmit="guardarConfiguracionDeclaracion(event)">
                                        <div class="row g-3">
                                            <div class="col-md-3">
                                                <label class="form-check form-switch mt-4">
                                                    <input class="form-check-input" type="checkbox" id="cfg_aplicaDeclaracion" ${config.aplicaDeclaracion ? 'checked' : ''}>
                                                    <span class="form-check-label fw-bold">Sujeta a Declaración Mensual</span>
                                                </label>
                                            </div>
                                            <div class="col-md-3">
                                                <label class="form-label required">Límite Máximo Responsabilidad (LMR)</label>
                                                <input type="number" step="0.01" class="form-control" id="cfg_limiteMaximoResponsabilidad" value="${config.limiteMaximoResponsabilidad || 0}" required>
                                            </div>
                                            <div class="col-md-3">
                                                <label class="form-label required">Prima en Depósito ($P_d$)</label>
                                                <input type="number" step="0.01" class="form-control" id="cfg_primaDeposito" value="${config.primaDeposito || 0}" required>
                                            </div>
                                            <div class="col-md-3">
                                                <label class="form-label required">% Prima Mínima Retenible</label>
                                                <input type="number" step="1" class="form-control" id="cfg_pctPrimaMinimaDeposito" value="${config.pctPrimaMinimaDeposito || 50}" required>
                                            </div>
                                            <div class="col-md-3">
                                                <label class="form-label">Periodicidad de Declaración</label>
                                                <select class="form-select" id="cfg_periodicidad">
                                                    <option value="MENSUAL" ${config.periodicidad === 'MENSUAL' ? 'selected' : ''}>MENSUAL</option>
                                                    <option value="TRIMESTRAL" ${config.periodicidad === 'TRIMESTRAL' ? 'selected' : ''}>TRIMESTRAL</option>
                                                    <option value="SEMESTRAL" ${config.periodicidad === 'SEMESTRAL' ? 'selected' : ''}>SEMESTRAL</option>
                                                </select>
                                            </div>
                                            <div class="col-md-3">
                                                <label class="form-label">Día Límite de Entrega</label>
                                                <input type="number" min="1" max="31" class="form-control" id="cfg_diaLimiteEntrega" value="${config.diaLimiteEntrega || 15}">
                                            </div>
                                            <div class="col-md-3">
                                                <label class="form-label">Tasa de Declaración</label>
                                                <input type="number" step="0.0001" class="form-control" id="cfg_tasaDeclaracion" value="${config.tasaDeclaracion || 0}">
                                            </div>
                                            <div class="col-md-3">
                                                <label class="form-label">Modo de Tasa</label>
                                                <select class="form-select" id="cfg_modoTasa">
                                                    <option value="PORCENTAJE" ${config.modoTasa === 'PORCENTAJE' ? 'selected' : ''}>PORCENTAJE (%)</option>
                                                    <option value="POR_MILLAR" ${config.modoTasa === 'POR_MILLAR' ? 'selected' : ''}>POR MILLAR (‰)</option>
                                                </select>
                                            </div>
                                            <div class="col-md-12 text-end">
                                                <button type="submit" class="btn btn-primary btn-sm">
                                                    <i class="ti ti-device-floppy me-1"></i>Guardar Parámetros Actuariales
                                                </button>
                                            </div>
                                        </div>
                                    </form>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- TABLA DE HISTÓRICO TRANSACCIONAL DE DECLARACIONES Y PRIMA EN DEPÓSITO -->
                    <h4 class="text-primary border-bottom pb-2 mb-3 d-flex justify-content-between align-items-center flex-wrap gap-2">
                        <span><i class="ti ti-history me-2"></i>Histórico Transaccional de Declaraciones & Prima en Depósito</span>
                        <span class="badge bg-dark fs-6">Certificado N° ${currentNumcert || '1'}${currentCertNombre ? ` — ${currentCertNombre}` : ''}</span>
                    </h4>
                    <div class="table-responsive">
                        <table class="table table-hover table-striped table-bordered align-middle text-nowrap">
                            <thead class="table-light">
                                <tr>
                                    <th>Cert.</th>
                                    <th>Tipo Operación</th>
                                    <th>Periodo / Concepto</th>
                                    <th>Fecha Presentación</th>
                                    <th>Valor Declarado / LMR (Q)</th>
                                    <th>Prima a Cobrar / Depósito (Q)</th>
                                    <th>Prima Depósito Orig. (Q)</th>
                                    <th>Monto Declarado Acum. (Q)</th>
                                    <th>Saldo Depósito (Q)</th>
                                    <th>Estado</th>
                                    <th>Registrado por</th>
                                    <th class="text-center">Acciones</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${declaraciones.length === 0 ? `
                                    <tr>
                                        <td colspan="12" class="text-center py-4 text-muted">
                                            <i class="ti ti-inbox fs-2 d-block mb-1"></i>
                                            No hay transacciones registradas aún para este certificado. Haga clic en <strong class="text-primary">+ Registrar Declaración</strong> para ingresar los datos.
                                        </td>
                                    </tr>` : declaraciones.map(d => {
                                    const isPrima = d.tipoRegistro === 'PRIMA_DEPOSITO';
                                    const badgeTipo = isPrima 
                                        ? '<span class="fw-bold text-dark"><i class="ti ti-cash me-1 text-secondary"></i>PRIMA EN DEPÓSITO</span>'
                                        : '<span class="fw-bold text-dark"><i class="ti ti-file-report me-1 text-secondary"></i>DECLARACIÓN PERIÓDICA</span>';
                                    
                                    let badgeEstado = '<span class="badge bg-success">A TIEMPO</span>';
                                    if (d.estado === 'EXCEDIDO_LMR') {
                                        badgeEstado = '<span class="badge bg-danger">EXCEDIÓ LMR</span>';
                                    } else if (d.estado === 'ATRASADO') {
                                        badgeEstado = '<span class="badge bg-warning text-dark">ENTREGA ATRASADA</span>';
                                    }

                                    const fPres = d.fechaPresentacion ? new Date(d.fechaPresentacion).toISOString().split('T')[0] : 'N/A';
                                    
                                    let conceptoText = '';
                                    if (isPrima) {
                                        const pctShow = d.pctPrimaMinimaDeposito || resumen.pctPrimaMinimaDeposito || config.pctPrimaMinimaDeposito || 50;
                                        const pAnualShow = d.primaAnualTotal || resumen.primaAnualTotal || 0;
                                        conceptoText = `Prima en Depósito Inicial (Emisión)
                                            <span class="d-block text-muted small mt-1">
                                                <i class="ti ti-info-circle me-1 text-primary"></i><strong>${pctShow}%</strong> Depósito de Prima Anual Real: <strong>Q ${fmtGTQ(pAnualShow)}</strong>
                                            </span>`;
                                    } else {
                                        const fDStr = d.periodoDesde ? new Date(d.periodoDesde).toISOString().split('T')[0] : '';
                                        const fHStr = d.periodoHasta ? new Date(d.periodoHasta).toISOString().split('T')[0] : '';
                                        conceptoText = `${d.periodo || ''} ${fDStr && fHStr ? `(${fDStr} al ${fHStr})` : ''} [${d.numPeriodos || 1} mes(es)]`;
                                    }

                                    const valMonto = isPrima ? (d.limiteMaximoResponsabilidad || d.valorDeclarado || 0) : d.valorDeclarado;
                                    const primaMonto = isPrima ? (d.primaDeposito || d.primaACobrar || 0) : d.primaACobrar;
                                    const primaDepOrig = d.primaDepositoOriginal !== undefined ? d.primaDepositoOriginal : (isPrima ? primaMonto : (resumen.primaDepositoOriginal || 0));
                                    const montoDecAcum = d.montoDeclaradoAcumulado !== undefined ? d.montoDeclaradoAcumulado : 0;
                                    const saldoDep = (primaDepOrig === 0) ? 0 : (d.saldoPrimaDeposito !== undefined ? d.saldoPrimaDeposito : (primaDepOrig - montoDecAcum));

                                    return `
                                        <tr>
                                            <td class="fw-bold text-secondary">N° ${d.numcert || '1'}</td>
                                            <td>${badgeTipo}</td>
                                            <td class="fw-bold text-dark">${conceptoText}</td>
                                            <td><i class="ti ti-calendar me-1 text-muted"></i>${fPres}</td>
                                            <td class="fw-bold text-dark">Q ${fmtGTQ(valMonto)}</td>
                                            <td class="fw-bold text-primary">Q ${fmtGTQ(primaMonto)}</td>
                                            <td class="fw-bold text-dark">Q ${fmtGTQ(primaDepOrig)}</td>
                                            <td class="fw-bold text-info">Q ${fmtGTQ(montoDecAcum)}</td>
                                            <td class="fw-bold text-success">Q ${fmtGTQ(saldoDep)}</td>
                                            <td>${badgeEstado}</td>
                                            <td class="small text-muted">${d.registro ? (d.registro.usuario || 'Sistema') : 'Sistema'}</td>
                                            <td class="text-center">
                                                <button type="button" class="btn btn-sm btn-outline-secondary me-1" onclick="editarDeclaracion('${d._id}')" title="Editar transacción">
                                                    <i class="ti ti-pencil me-1"></i>Editar
                                                </button>
                                                <button type="button" class="btn btn-sm btn-outline-danger" onclick="eliminarDeclaracionItem('${d._id}')" title="Eliminar transacción">
                                                    <i class="ti ti-trash me-1"></i>Eliminar
                                                </button>
                                            </td>
                                        </tr>`;
                                }).join('')}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>`;;
    }

    window.editarDeclaracion = function (declaracionId) {
        window.abrirModalRegistrarDeclaracion(declaracionId);
    };

    // Guardar Parámetros de la Configuración Actuarial
    window.guardarConfiguracionDeclaracion = async function (e) {
        e.preventDefault();
        if (!currentPolizaId) return;

        const payload = {
            polizaId: currentPolizaId,
            declaracionConfig: {
                aplicaDeclaracion: document.getElementById('cfg_aplicaDeclaracion').checked,
                limiteMaximoResponsabilidad: document.getElementById('cfg_limiteMaximoResponsabilidad').value,
                primaDeposito: document.getElementById('cfg_primaDeposito').value,
                pctPrimaMinimaDeposito: document.getElementById('cfg_pctPrimaMinimaDeposito').value,
                periodicidad: document.getElementById('cfg_periodicidad').value,
                diaLimiteEntrega: document.getElementById('cfg_diaLimiteEntrega').value,
                tasaDeclaracion: document.getElementById('cfg_tasaDeclaracion').value,
                modoTasa: document.getElementById('cfg_modoTasa').value
            }
        };

        try {
            const resp = await apiCall('guardarConfigDeclaracion', payload);

            if (resp && resp.status === 'success') {
                notificar('Configuración de declaraciones actualizada con éxito.', 'success');
                window.cargarDeclaracionesPoliza(currentPolizaId, currentCertSubId, currentNumcert);
            } else {
                notificar(resp.message || 'No se pudo guardar la configuración.', 'error');
            }
        } catch (e) {
            notificar(e.message, 'error');
        }
    };

    // Modal para Registrar o Editar Declaración Mensual / Prima en Depósito
    window.abrirModalRegistrarDeclaracion = function (defAnio, defMes, declaracionId = null) {
        const now = new Date();
        const defaultAnio = defAnio || now.getFullYear();
        const defaultMes = defMes || (now.getMonth() + 1);

        const fmtISO = (d) => {
            if (!d || isNaN(d.getTime())) return '';
            const year = d.getFullYear();
            const month = String(d.getMonth() + 1).padStart(2, '0');
            const day = String(d.getDate()).padStart(2, '0');
            return `${year}-${month}-${day}`;
        };

        const parseFechaSegura = (val) => {
            if (!val) return null;
            if (val instanceof Date) return isNaN(val.getTime()) ? null : val;
            const strVal = String(val).split('T')[0];
            const parts = strVal.split('-');
            if (parts.length === 3) {
                const d = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
                return isNaN(d.getTime()) ? null : d;
            }
            const d = new Date(val);
            return isNaN(d.getTime()) ? null : d;
        };

        const vDesdeStr = currentPolizaData?.vigenciaDesde || document.getElementById('input-vigenciaDesde')?.value || document.getElementById('cert-vigencia-desde')?.value;
        const vHastaStr = currentPolizaData?.vigenciaHasta || document.getElementById('input-vigenciaHasta')?.value || document.getElementById('cert-vigencia-hasta')?.value;
        const dtVDesde = parseFechaSegura(vDesdeStr);
        const dtVHasta = parseFechaSegura(vHastaStr);

        let dtStart = null;
        if (currentPolizaData?.declaraciones && currentPolizaData.declaraciones.length > 0) {
            const sortedDecs = [...currentPolizaData.declaraciones].sort((a, b) => {
                const dA = parseFechaSegura(a.periodoHasta || a.fechaDeclaracion || a.fechaPresentacion);
                const dB = parseFechaSegura(b.periodoHasta || b.fechaDeclaracion || b.fechaPresentacion);
                const tA = dA ? dA.getTime() : 0;
                const tB = dB ? dB.getTime() : 0;
                return tB - tA;
            });
            const lastDec = sortedDecs[0];
            if (lastDec) {
                const dLast = parseFechaSegura(lastDec.periodoHasta || lastDec.fechaDeclaracion || lastDec.fechaPresentacion);
                if (dLast) {
                    dtStart = new Date(dLast.getFullYear(), dLast.getMonth(), dLast.getDate());
                }
            }
        }

        if (!dtStart) {
            dtStart = dtVDesde ? new Date(dtVDesde) : new Date(defaultAnio, defaultMes - 1, 1);
        }

        function calculateFechaHasta(startDate, numMonths) {
            if (!startDate) return new Date();
            const y = startDate.getFullYear();
            const m = startDate.getMonth();
            const d = startDate.getDate();
            return new Date(y, m + numMonths, d);
        }

        let dtEnd = calculateFechaHasta(dtStart, 1);
        if (dtVHasta && dtEnd > dtVHasta) dtEnd = new Date(dtVHasta);

        const firstDayMonth = fmtISO(dtStart);
        const lastDayMonth = fmtISO(dtEnd);

        const config = currentPolizaData?.declaracionConfig || {};
        const resumen = currentPolizaData?.resumenActuarial || {};
        const yaTieneDeposito = Boolean(
            config.depositoDocId || 
            (currentPolizaData?.declaraciones && currentPolizaData.declaraciones.some(d => d.tipoRegistro === 'PRIMA_DEPOSITO')) ||
            (resumen.primaDepositoOriginal !== undefined && resumen.primaDepositoOriginal !== null)
        );
        const tieneDepositoInicial = yaTieneDeposito || parseFloat(config.primaDeposito || 0) > 0;
        const tasaEmision = parseFloat(config.tasaDeclaracion || 0);
        const modoTasa = config.modoTasa || 'PORCENTAJE';

        let valPrimaDepositoOrig = 0;
        if (resumen.primaDepositoOriginal !== undefined && resumen.primaDepositoOriginal !== null && !isNaN(parseFloat(resumen.primaDepositoOriginal))) {
            valPrimaDepositoOrig = parseFloat(resumen.primaDepositoOriginal);
        } else if (resumen.primaDeposito !== undefined && resumen.primaDeposito !== null && !isNaN(parseFloat(resumen.primaDeposito))) {
            valPrimaDepositoOrig = parseFloat(resumen.primaDeposito);
        } else if (config.primaDeposito !== undefined && config.primaDeposito !== null && !isNaN(parseFloat(config.primaDeposito))) {
            valPrimaDepositoOrig = parseFloat(config.primaDeposito);
        }

        const priorDecs = (currentPolizaData?.declaraciones || []).filter(d => d.tipoRegistro === 'DECLARACION_PERIODICA');
        const valMontoDeclaradoAcum = priorDecs.reduce((sum, d) => sum + (parseFloat(d.primaACobrar) || 0), 0);
        
        // REGLA: Si la Prima en Depósito Original es cero, el Saldo Prima en Depósito es cero;
        // caso contrario debe realizar el cálculo normal para establecer el nuevo saldo según el monto declarado.
        const valSaldoPrimaDep = (valPrimaDepositoOrig === 0) ? 0 : (valPrimaDepositoOrig - valMontoDeclaradoAcum);

        // Lista de bienes declarativos para cúmulo de emisión y desglose mensual
        const fuenteBienes = (currentPolizaData && currentPolizaData.todosBienes && currentPolizaData.todosBienes.length > 0)
            ? currentPolizaData.todosBienes
            : (currentPolizaData?.bienes || []);

        const bienesDeclarativos = fuenteBienes.filter(b => 
            b.esDeclarativo === true || 
            String(b.esDeclarativo).toLowerCase() === 'true' || 
            String(b.esDeclarativo).toLowerCase() === 'si' || 
            String(b.esDeclarativo).toUpperCase() === 'S' || 
            b.esDeclarativo === 1
        );

        // Calcular cúmulo de la suma y prima acumulada ÚNICAMENTE de los bienes marcados como DECLARATIVOS
        let sumaCumuloBienes = 0;
        let primaAcumuladaBienes = 0;

        bienesDeclarativos.forEach(b => {
            const sVal = parseFloat(b.sumaDeclarada || b.sumaAsegurada || b.valorDeclarado || b.valor || 0);
            let tVal = parseFloat(b.tasa || 0);
            if (tVal <= 0) tVal = tasaEmision;

            let pVal = 0;
            if (b.primaCalculada !== undefined && !isNaN(parseFloat(b.primaCalculada)) && parseFloat(b.primaCalculada) > 0) {
                pVal = parseFloat(b.primaCalculada);
            } else if (b.prima !== undefined && !isNaN(parseFloat(b.prima)) && parseFloat(b.prima) > 0) {
                pVal = parseFloat(b.prima);
            } else {
                pVal = modoTasa === 'POR_MILLAR' ? (sVal * tVal / 1000) : (sVal * tVal / 100);
            }

            sumaCumuloBienes += sVal;
            primaAcumuladaBienes += pVal;
        });

        const listaCerts = (currentPolizaData && Array.isArray(currentPolizaData.listaCertificados) && currentPolizaData.listaCertificados.length > 0)
            ? currentPolizaData.listaCertificados
            : [{
                numcert: currentNumcert,
                certSubId: currentCertSubId,
                nombreAsegurado: currentCertNombre || `Certificado ${currentNumcert}`,
                esTurno: true,
                seleccionado: true,
                cantidadBienes: bienesDeclarativos.length,
                bienes: bienesDeclarativos,
                nombresBienes: bienesDeclarativos.map(b => b.nombre || b.codigo).join(', '),
                sumaDeclarativa: sumaCumuloBienes,
                primaDeclarativa: primaAcumuladaBienes
            }];

        const certsSeleccionadosInicial = listaCerts.filter(c => c.seleccionado);
        if (certsSeleccionadosInicial.length > 0) {
            sumaCumuloBienes = certsSeleccionadosInicial.reduce((sum, c) => sum + parseFloat(c.sumaDeclarativa || 0), 0);
            primaAcumuladaBienes = certsSeleccionadosInicial.reduce((sum, c) => sum + parseFloat(c.primaDeclarativa || 0), 0);
        } else if (bienesDeclarativos.length === 0 && fuenteBienes.length === 0) {
            sumaCumuloBienes = parseFloat(config.limiteMaximoResponsabilidad || 0);
            if (tasaEmision > 0) {
                primaAcumuladaBienes = modoTasa === 'POR_MILLAR' ? (sumaCumuloBienes * tasaEmision / 1000) : (sumaCumuloBienes * tasaEmision / 100);
            }
        }

        const numsIniciales = certsSeleccionadosInicial.map(c => String(c.numcert).trim());
        let primasPreviasIniciales = 0;
        if (currentPolizaData && Array.isArray(currentPolizaData.declaraciones) && numsIniciales.length > 0) {
            const nSet = new Set(numsIniciales);
            currentPolizaData.declaraciones.forEach(d => {
                if (d.tipoRegistro !== 'PRIMA_DEPOSITO') return;
                if (declaracionId && String(d._id) === String(declaracionId)) return;
                if (Array.isArray(d.certificadosAsociados) && d.certificadosAsociados.length > 0) {
                    d.certificadosAsociados.forEach(c => {
                        if (nSet.has(String(c.numcert).trim())) {
                            if (c.primaDeposito !== undefined && !isNaN(parseFloat(c.primaDeposito))) {
                                primasPreviasIniciales += parseFloat(c.primaDeposito);
                            } else {
                                primasPreviasIniciales += parseFloat(d.primaDeposito || 0);
                            }
                        }
                    });
                } else if (nSet.has(String(d.numcert).trim())) {
                    primasPreviasIniciales += parseFloat(d.primaDeposito || 0);
                }
            });
        }

        const primaMaximaInicial = Math.max(0, Math.round((primaAcumuladaBienes - primasPreviasIniciales) * 100) / 100);
        const pctMaximoInicial = primaAcumuladaBienes > 0 ? Math.min(100, Math.round(((primaMaximaInicial * 100) / primaAcumuladaBienes) * 100) / 100) : 100;

        let pctDepositoInicial = (config.pctPrimaMinimaDeposito !== undefined && config.pctPrimaMinimaDeposito !== null && !isNaN(parseFloat(config.pctPrimaMinimaDeposito))) 
            ? parseFloat(config.pctPrimaMinimaDeposito) 
            : 50;

        if (pctDepositoInicial > pctMaximoInicial) {
            pctDepositoInicial = pctMaximoInicial;
        }

        let primaDepositoInicial = 0;
        if (primaAcumuladaBienes > 0 && pctDepositoInicial > 0) {
            primaDepositoInicial = (primaAcumuladaBienes * pctDepositoInicial) / 100;
            if (primaDepositoInicial > primaMaximaInicial) primaDepositoInicial = primaMaximaInicial;
        }

        window.obtenerSumaPreviaBien = function (bienId, codigo, excludeDecId = null) {
            if (!currentPolizaData || !Array.isArray(currentPolizaData.declaraciones)) return 0;
            let total = 0;
            currentPolizaData.declaraciones.forEach(d => {
                if (d.tipoRegistro !== 'DECLARACION_PERIODICA' && d.tipoRegistro) return;
                if (excludeDecId && String(d._id) === String(excludeDecId)) return;
                if (Array.isArray(d.desgloseUbicaciones) && d.desgloseUbicaciones.length > 0) {
                    d.desgloseUbicaciones.forEach(u => {
                        if ((bienId && String(u.bienId) === String(bienId)) || (codigo && String(u.codigo).toUpperCase() === String(codigo).toUpperCase())) {
                            total += parseFloat(u.sumaDeclarada || 0);
                        }
                    });
                }
            });
            return total;
        };

        let htmlRowsBienes = '';
        if (bienesDeclarativos.length > 0) {
            htmlRowsBienes = bienesDeclarativos.map((b, idx) => {
                const sAsegurada = parseFloat(b.sumaAsegurada || b.sumaDeclarada || 0);
                const sPrevia = window.obtenerSumaPreviaBien(b.bienId, b.codigo, declaracionId);
                const sVal = parseFloat(b.sumaDeclarada || 0);
                const tVal = parseFloat(b.tasa || tasaEmision);
                const pVal = modoTasa === 'POR_MILLAR' ? (sVal * tVal / 1000) : (sVal * tVal / 100);

                return `
                    <tr class="row-bien-item" data-idx="${idx}" data-bien-id="${b.bienId || ''}" data-codigo="${b.codigo || ''}" data-nombre="${b.nombre || ''}" data-suma-asegurada="${sAsegurada}" data-suma-previa="${sPrevia}">
                        <td>
                            <div class="d-flex align-items-center">
                                <strong class="text-dark">${b.codigo && b.codigo !== 'N/A' ? `[${b.codigo}] ` : ''}${b.nombre}</strong>
                                <span class="badge bg-success text-white ms-2" style="font-size: 0.72rem; letter-spacing: 0.5px;">DECLARATIVO</span>
                            </div>
                            ${b.descripcion ? `<span class="small text-muted d-block mt-1">${b.descripcion}</span>` : ''}
                            <div class="small text-muted mt-1">
                                <span>Suma Original: <strong class="text-dark">Q ${sAsegurada.toLocaleString('es-GT', {minimumFractionDigits: 2})}</strong></span>
                                ${sPrevia > 0 ? `<span class="ms-2">| Acumulado Anterior: <strong class="text-info">Q ${sPrevia.toLocaleString('es-GT', {minimumFractionDigits: 2})}</strong></span>` : ''}
                            </div>
                        </td>
                        <td>
                            <input type="number" step="0.01" class="form-control fw-bold text-end input-suma-bien" data-idx="${idx}" value="${sVal}" oninput="recalcularTotalesModalDeclaracion()" placeholder="0.00" required>
                            <div class="alerta-exceso-suma text-danger small mt-1 d-none fw-bold" style="font-size: 0.75rem;">
                                <i class="ti ti-alert-triangle me-1"></i>Excede Suma Asegurada
                            </div>
                        </td>
                        <td>
                            <div class="input-group">
                                <input type="number" step="0.0001" class="form-control text-end input-tasa-bien" data-idx="${idx}" value="${tVal}" oninput="recalcularTotalesModalDeclaracion()" placeholder="${tasaEmision}" required>
                                <span class="input-group-text bg-light text-muted fw-bold small">${modoTasa === 'POR_MILLAR' ? '‰' : '%'}</span>
                            </div>
                        </td>
                        <td>
                            <input type="number" step="0.01" class="form-control fw-bold text-primary text-end input-prima-bien" id="prima_bien_${idx}" value="${pVal.toFixed(2)}" readonly>
                        </td>
                    </tr>`;
            }).join('');
        } else {
            htmlRowsBienes = `
                <tr>
                    <td colspan="4" class="text-center py-4 bg-light">
                        <i class="ti ti-alert-circle text-warning fs-1 d-block mb-2"></i>
                        <h6 class="text-dark fw-bold mb-1">No hay bienes marcados como "Declarativos" en este certificado</h6>
                        <p class="text-muted small mb-0">
                            Para registrar declaraciones periódicas, vaya al bloque de <strong>Bienes del Certificado</strong> y active el indicador <strong>"Es Declarativo?"</strong> en los inventarios o mercaderías aplicables.
                        </p>
                    </td>
                </tr>`;
        }

        const htmlRowsCerts = listaCerts.map((c) => {
            const isTurno = c.esTurno;
            const sDec = parseFloat(c.sumaDeclarativa || 0);
            const pDec = parseFloat(c.primaDeclarativa || 0);

            return `
                <tr class="row-cert-deposito-item ${isTurno ? 'table-primary-subtle' : ''}" data-numcert="${c.numcert}">
                    <td class="text-center align-middle">
                        <input type="checkbox" class="form-check-input chk-cert-deposito" 
                               id="chk_cert_${c.numcert}" 
                               data-numcert="${c.numcert}" 
                               data-cert-id="${c.certSubId || ''}" 
                               data-nombre="${c.nombreAsegurado || ''}" 
                               data-suma="${sDec}" 
                               data-prima="${pDec}" 
                               ${c.seleccionado ? 'checked' : ''} 
                               onchange="recalcularCertificadosSeleccionados()">
                    </td>
                    <td class="align-middle">
                        <label class="form-check-label fw-bold cursor-pointer mb-0 text-dark" for="chk_cert_${c.numcert}">
                            Certificado N° ${c.numcert}
                        </label>
                        ${isTurno ? '<span class="badge bg-primary text-white ms-1" style="font-size: 0.68rem; font-weight: 700;">EN TURNO</span>' : ''}
                    </td>
                    <td class="align-middle">
                        <strong class="text-dark small d-block">${c.nombreAsegurado || '—'}</strong>
                        ${c.nombresBienes ? `<span class="small text-muted d-block text-truncate" style="max-width: 250px;" title="${c.nombresBienes}">${c.nombresBienes}</span>` : '<span class="text-muted small">Sin bienes</span>'}
                    </td>
                    <td class="text-center align-middle">
                        <span class="badge ${c.cantidadBienes > 0 ? 'bg-success text-white' : 'bg-secondary text-white'} fw-bold" style="font-size: 0.75rem;">
                            ${c.cantidadBienes} bien(es)
                        </span>
                    </td>
                    <td class="text-end align-middle fw-bold text-dark">
                        Q ${sDec.toLocaleString('es-GT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td class="text-end align-middle fw-bold text-primary">
                        Q ${pDec.toLocaleString('es-GT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                </tr>
            `;
        }).join('');

        const htmlModal = `
            <div class="modal fade" id="modalDeclaracion" tabindex="-1" aria-hidden="true" style="z-index: 1060;">
                <div class="modal-dialog modal-xl modal-dialog-centered">
                    <div class="modal-content shadow-lg border-0">
                        <div class="modal-header bg-primary text-white py-3">
                            <div>
                                <h5 class="modal-title text-white fs-3 mb-1"><i class="ti ti-file-report me-2"></i>Registro de Declaración de Inventarios / Bienes & Prima en Depósito</h5>
                                <div class="fs-6 text-white-50 d-flex align-items-center flex-wrap gap-2">
                                    <span class="badge bg-white text-primary fw-bold">Certificado N° ${currentNumcert}</span>
                                    <span class="text-white fw-bold">${currentCertNombre || ''}</span>
                                </div>
                            </div>
                            <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal" aria-label="Close"></button>
                        </div>
                        <div class="modal-body p-4">
                            <form id="formRegistroDeclaracion">
                                <input type="hidden" id="dec_id" value="${declaracionId || ''}">

                                <!-- SELECTOR DE TIPO DE REGISTRO -->
                                <div class="card bg-light border-0 p-3 mb-3">
                                    <label class="form-label fw-bold text-dark mb-2"><i class="ti ti-category me-1"></i>Tipo de Operación a Registrar</label>
                                    <div class="d-flex gap-4">
                                        <div class="form-check">
                                            <input class="form-check-input" type="radio" name="optTipoRegistro" id="optEmisionPrima" value="PRIMA_DEPOSITO" ${!tieneDepositoInicial ? 'checked' : ''} onchange="toggleTipoRegistroModal()">
                                            <label class="form-check-label fw-bold text-primary" for="optEmisionPrima">
                                                Prima a Cobrar en Emisión (Prima en Depósito Inicial)
                                            </label>
                                        </div>
                                        <div class="form-check">
                                            <input class="form-check-input" type="radio" name="optTipoRegistro" id="optDeclaracionPeriodica" value="DECLARACION_PERIODICA" ${tieneDepositoInicial ? 'checked' : ''} onchange="toggleTipoRegistroModal()">
                                            <label class="form-check-label fw-bold text-dark" for="optDeclaracionPeriodica">
                                                Declaración Periódica por Bienes
                                            </label>
                                        </div>
                                    </div>
                                </div>

                                <!-- SECCIÓN: PRIMA EN DEPÓSITO INICIAL -->
                                <div id="secPrimaDeposito" class="card border-primary p-3 mb-3 ${tieneDepositoInicial ? 'd-none' : ''}">
                                    <h6 class="text-primary fw-bold mb-3"><i class="ti ti-calculator me-1"></i>Cálculo de Prima en Depósito en Emisión</h6>
                                    <div class="row g-3">
                                        <div class="col-md-3">
                                            <div class="d-flex align-items-end mb-1" style="min-height: 36px;">
                                                <label class="form-label fw-bold text-dark small mb-0">Suma Asegurada (Q)</label>
                                            </div>
                                            <input type="number" step="0.01" class="form-control form-control-lg fw-bold" id="dec_emisionSumaAsegurada" value="${sumaCumuloBienes}" oninput="recalcularPrimaDepositoEmision(true)" placeholder="0.00">
                                            <span class="d-block text-muted filter-info small mt-1" style="min-height: 32px;">Cúmulo de la suma de los bienes declarativos</span>
                                        </div>
                                        <div class="col-md-3">
                                            <div class="d-flex align-items-end mb-1" style="min-height: 36px;">
                                                <label class="form-label fw-bold text-dark small mb-0">Prima Acumulada (Q)</label>
                                            </div>
                                            <input type="number" step="0.01" class="form-control form-control-lg fw-bold" id="dec_emisionPrimaAcumulada" value="${primaAcumuladaBienes.toFixed(2)}" oninput="recalcularPrimaDepositoEmision(false)" placeholder="0.00">
                                            <span class="d-block text-muted filter-info small mt-1" style="min-height: 32px;">Prima acumulada de los bienes declarativos</span>
                                        </div>
                                        <div class="col-md-3">
                                            <div class="d-flex align-items-end mb-1" style="min-height: 36px;">
                                                <label class="form-label fw-bold text-dark small mb-0">% Prima en Depósito</label>
                                            </div>
                                            <input type="number" step="0.01" min="0" max="100" class="form-control form-control-lg fw-bold" id="dec_pctPrimaDeposito" value="${pctDepositoInicial}" oninput="recalcularDesdePctPrimaDeposito()" placeholder="Ej: 50">
                                            <span class="d-block text-muted filter-info small mt-1" style="min-height: 32px;">Porcentaje digitado por el usuario</span>
                                        </div>
                                        <div class="col-md-3">
                                            <div class="d-flex align-items-end mb-1" style="min-height: 36px;">
                                                <label class="form-label fw-bold text-primary small mb-0">Prima en Depósito (Q) *</label>
                                            </div>
                                            <input type="number" step="0.01" class="form-control form-control-lg fw-bold text-primary fs-5" id="dec_primaDeposito" value="${primaDepositoInicial > 0 ? primaDepositoInicial.toFixed(2) : ''}" oninput="recalcularDesdeMontoPrimaDeposito()" placeholder="0.00">
                                            <span class="d-block text-muted filter-info small mt-1" style="min-height: 32px;">Prima Acumulada × % Depósito</span>
                                        </div>
                                    </div>

                                    <!-- BANNER INFORMATIVO DE PRIMAS EN DEPÓSITO PREVIAS Y DISPONIBLE -->
                                    <div id="boxAlertaPrimasPreviasDeposito" class="mt-3 ${primasPreviasIniciales > 0 ? '' : 'd-none'}">
                                        <div class="alert alert-info py-2 px-3 mb-0 d-flex align-items-center justify-content-between flex-wrap gap-2 small">
                                            <div>
                                                <i class="ti ti-info-circle me-1 fs-5 align-middle"></i>
                                                <span>Prima Anual Actual: <strong id="lbl_banner_prima_anual">Q ${primaAcumuladaBienes.toLocaleString('es-GT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong></span>
                                                <span class="mx-2">|</span>
                                                <span>Primas Previas en Depósito: <strong id="lbl_banner_primas_previas" class="text-secondary">Q ${primasPreviasIniciales.toLocaleString('es-GT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong> (<span id="lbl_banner_pct_previo">${((primasPreviasIniciales * 100) / (primaAcumuladaBienes || 1)).toFixed(2)}%</span>)</span>
                                                <span class="mx-2">|</span>
                                                <span>Disponible Máximo: <strong id="lbl_banner_prima_maxima" class="text-success">Q ${primaMaximaInicial.toLocaleString('es-GT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong> (<span id="lbl_banner_pct_maximo">${pctMaximoInicial.toFixed(2)}%</span>)</span>
                                            </div>
                                        </div>
                                    </div>

                                    <!-- GRILLA DE CERTIFICADOS ASOCIADOS A LA PRIMA EN DEPÓSITO -->
                                    <div class="mt-4 pt-3 border-top">
                                        <div class="d-flex align-items-center justify-content-between mb-2 flex-wrap gap-2">
                                            <div>
                                                <h6 class="text-primary fw-bold mb-0">
                                                    <i class="ti ti-checklist me-1"></i>Certificados Asociados a la Prima en Depósito
                                                </h6>
                                                <small class="text-muted">
                                                    Seleccione los certificados cuyos bienes declarativos integrarán el cálculo de la Prima en Depósito.
                                                </small>
                                            </div>
                                            <div class="btn-group btn-group-sm">
                                                <button type="button" class="btn btn-outline-primary btn-sm" onclick="seleccionarTodosCertificadosDeposito(true)">
                                                    <i class="ti ti-checks me-1"></i>Marcar Todos
                                                </button>
                                                <button type="button" class="btn btn-outline-secondary btn-sm" onclick="seleccionarTodosCertificadosDeposito(false)">
                                                    <i class="ti ti-square me-1"></i>Solo Certificado en Turno
                                                </button>
                                            </div>
                                        </div>

                                        <div class="table-responsive border rounded bg-white mt-2" style="max-height: 250px; overflow-y: auto;">
                                            <table class="table table-sm table-hover align-middle mb-0">
                                                <thead class="table-light text-uppercase small text-muted sticky-top">
                                                    <tr>
                                                        <th style="width: 50px;" class="text-center">Sel.</th>
                                                        <th style="width: 150px;">No. Certificado</th>
                                                        <th>Titular / Asegurado</th>
                                                        <th class="text-center" style="width: 120px;">Bienes Decl.</th>
                                                        <th class="text-end" style="width: 170px;">Suma Declarativa (Q)</th>
                                                        <th class="text-end" style="width: 170px;">Prima Declarativa (Q)</th>
                                                    </tr>
                                                </thead>
                                                <tbody id="tbodyCertificadosDeposito">
                                                    ${htmlRowsCerts}
                                                </tbody>
                                                <tfoot class="table-light fw-bold sticky-bottom border-top">
                                                    <tr>
                                                        <td colspan="4" class="text-end text-dark">Total Certificados Seleccionados:</td>
                                                        <td class="text-end text-dark fs-6" id="lbl_total_suma_certificados">Q 0.00</td>
                                                        <td class="text-end text-primary fs-6" id="lbl_total_prima_certificados">Q 0.00</td>
                                                    </tr>
                                                </tfoot>
                                            </table>
                                        </div>
                                    </div>
                                </div>

                                <!-- SECCIÓN: DECLARACIÓN PERIÓDICA POR BIENES -->
                                <div id="secDeclaracionPeriodica" class="${!tieneDepositoInicial ? 'd-none' : ''}">
                                    
                                    <!-- ESTADO Y SALDO DE PRIMA EN DEPÓSITO -->
                                    <div class="card bg-light border-primary p-3 mb-3 shadow-sm">
                                        <h6 class="text-primary fw-bold mb-3"><i class="ti ti-coins me-1"></i>Estado y Saldo de Prima en Depósito</h6>
                                        <div class="row g-3">
                                            <div class="col-md-4">
                                                <label class="form-label fw-bold text-dark small mb-1">Prima en Depósito (Original)</label>
                                                <input type="number" step="0.01" class="form-control form-control-lg fw-bold bg-white" id="dec_primaDepositoOriginal" value="${valPrimaDepositoOrig.toFixed(2)}" readonly>
                                                <span class="d-block text-muted filter-info small mt-1">Extraído del 1er registro / recibo</span>
                                            </div>
                                            <div class="col-md-4">
                                                <label class="form-label fw-bold text-dark small mb-1">Monto Declarado Acumulado</label>
                                                <input type="number" step="0.01" class="form-control form-control-lg fw-bold bg-white text-info" id="dec_montoDeclaradoAcumulado" value="${valMontoDeclaradoAcum.toFixed(2)}" readonly>
                                                <span class="d-block text-muted filter-info small mt-1">Suma acumulada declaraciones anteriores</span>
                                            </div>
                                            <div class="col-md-4">
                                                <label class="form-label fw-bold text-primary small mb-1">Saldo Prima en Depósito</label>
                                                <input type="number" step="0.01" class="form-control form-control-lg fw-bold bg-white text-primary fs-5" id="dec_saldoPrimaDeposito" value="${valSaldoPrimaDep.toFixed(2)}" readonly>
                                                <span class="d-block text-muted filter-info small mt-1">Prima Depósito Original − Acumulado</span>
                                            </div>
                                        </div>
                                    </div>

                                    <!-- DEFINICIÓN DEL PERIODO A DECLARAR -->
                                    <div class="card bg-white border p-3 mb-3 shadow-sm">
                                        <h6 class="text-primary fw-bold mb-3"><i class="ti ti-calendar-event me-1"></i>Período a Declarar</h6>
                                        <div class="row g-3">
                                            <div class="col-md-4">
                                                <label class="form-label required fw-bold small">Periodos a Declarar (Meses)</label>
                                                <input type="number" step="1" min="1" max="12" class="form-control fw-bold" id="dec_numPeriodos" value="1" oninput="recalcularFechasPeriodosModal()" onchange="recalcularFechasPeriodosModal()" required>
                                                <span class="d-block text-muted filter-info small mt-1">Máximo 12 periodos (meses)</span>
                                            </div>
                                            <div class="col-md-4">
                                                <label class="form-label required fw-bold small">Fecha Desde *</label>
                                                <input type="date" class="form-control fw-bold" id="dec_periodoDesde" value="${firstDayMonth}" onchange="recalcularFechasPeriodosModal(); validarFechasVigenciaModal();" required>
                                                <span class="d-block text-muted filter-info small mt-1">Inicio del periodo (dentro de vigencia)</span>
                                            </div>
                                            <div class="col-md-4">
                                                <label class="form-label required fw-bold small">Fecha Hasta *</label>
                                                <input type="date" class="form-control fw-bold" id="dec_periodoHasta" value="${lastDayMonth}" onchange="validarFechasVigenciaModal()" required>
                                                <span class="d-block text-muted filter-info small mt-1">Calculado automáticamente</span>
                                            </div>
                                        </div>
                                    </div>

                                    <!-- DESGLOSE DE BIENES -->
                                    <div class="d-flex justify-content-between align-items-center mb-2">
                                        <h5 class="text-primary fw-bold mb-0"><i class="ti ti-building me-1"></i>Bienes Declarados (Suma, Tasa y Prima a Cobrar)</h5>
                                        <span class="badge bg-light text-dark border">Tasa Sugerida de Emisión: <strong>${tasaEmision}${modoTasa === 'POR_MILLAR' ? '‰' : '%'}</strong></span>
                                    </div>

                                    <div class="table-responsive mb-3">
                                        <table class="table table-bordered align-middle mb-0">
                                            <thead class="table-light">
                                                <tr>
                                                    <th style="width: 35%;">Bien / Ubicación</th>
                                                    <th style="width: 22%;" class="text-end">Suma Declarada (Q)</th>
                                                    <th style="width: 18%;" class="text-end">Tasa (${modoTasa === 'POR_MILLAR' ? '‰' : '%'})</th>
                                                    <th style="width: 25%;" class="text-end">Prima a Cobrar en Recibo (Q)</th>
                                                </tr>
                                            </thead>
                                            <tbody id="tbodyBienesModal">
                                                ${htmlRowsBienes}
                                            </tbody>
                                            <tfoot class="table-primary fw-bold">
                                                <tr>
                                                    <td class="align-middle">TOTALES DE LA DECLARACIÓN</td>
                                                    <td class="text-end align-middle">
                                                        <span id="lbl_total_suma_declarada" class="fs-5 fw-bold">Q 0.00</span>
                                                        <input type="hidden" id="dec_valorDeclarado" value="0">
                                                    </td>
                                                    <td class="text-end align-middle">
                                                        <span id="lbl_tasa_global" class="fs-5 fw-bold">${tasaEmision}${modoTasa === 'POR_MILLAR' ? '‰' : '%'}</span>
                                                    </td>
                                                    <td class="text-end align-middle">
                                                        <span id="lbl_total_prima_declarada" class="fs-4 text-primary fw-bold">Q 0.00</span>
                                                    </td>
                                                </tr>
                                            </tfoot>
                                        </table>
                                    </div>

                                    <div class="row g-3">
                                        <div class="col-md-12">
                                            <label class="form-label fw-bold">Fecha de Presentación del Documento</label>
                                            <input type="date" class="form-control" id="dec_fechaPresentacion" value="${now.toISOString().split('T')[0]}">
                                        </div>
                                        <div class="col-md-12">
                                            <label class="form-label fw-bold">Observaciones / Soporte Contable</label>
                                            <textarea class="form-control" id="dec_observaciones" rows="2" placeholder="Observaciones o referencia de inventario contable..."></textarea>
                                        </div>
                                    </div>
                                </div>
                            </form>
                        </div>
                        <div class="modal-footer">
                            <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Cancelar</button>
                            <button type="button" class="btn btn-primary btn-lg" id="btnGuardarModalDeclaracion" onclick="guardarRegistroDeclaracionItem()">
                                <i class="ti ti-device-floppy me-1"></i>${!tieneDepositoInicial ? 'Grabar Prima en Depósito' : 'Grabar Declaración'}
                            </button>
                        </div>
                    </div>
                </div>
            </div>`;

        const oldModal = document.getElementById('modalDeclaracion');
        if (oldModal) oldModal.remove();

        document.body.insertAdjacentHTML('beforeend', htmlModal);
        const modalDecEl = document.getElementById('modalDeclaracion');
        if (modalDecEl) {
            modalDecEl.addEventListener('hidden.bs.modal', function () {
                const parentModal = document.getElementById('modalDeclaracionesCertificado');
                if (parentModal && parentModal.classList.contains('show')) {
                    document.body.classList.add('modal-open');
                }
            });
        }
        const bsModal = new bootstrap.Modal(modalDecEl);
        bsModal.show();

        window.recalcularTotalesModalDeclaracion();
        window.recalcularCertificadosSeleccionados();
    };

    window.recalcularFechasPeriodosModal = function () {
        const elNum = document.getElementById('dec_numPeriodos');
        const elDesde = document.getElementById('dec_periodoDesde');
        const elHasta = document.getElementById('dec_periodoHasta');
        if (!elNum || !elDesde || !elHasta) return;

        let numP = parseInt(elNum.value, 10);
        if (isNaN(numP) || numP < 1) {
            numP = 1;
            elNum.value = 1;
        } else if (numP > 12) {
            numP = 12;
            elNum.value = 12;
        }

        let fDesdeVal = elDesde.value;
        if (!fDesdeVal) return;

        const parts = fDesdeVal.split('-');
        if (parts.length !== 3) return;
        let dtDesde = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
        if (isNaN(dtDesde.getTime())) return;

        let dtHasta = new Date(dtDesde.getFullYear(), dtDesde.getMonth() + numP, dtDesde.getDate());

        const vHastaStr = currentPolizaData?.vigenciaHasta || document.getElementById('input-vigenciaHasta')?.value || document.getElementById('cert-vigencia-hasta')?.value;
        if (vHastaStr) {
            const vParts = String(vHastaStr).split('T')[0].split('-');
            if (vParts.length === 3) {
                const dtVHasta = new Date(parseInt(vParts[0], 10), parseInt(vParts[1], 10) - 1, parseInt(vParts[2], 10));
                if (!isNaN(dtVHasta.getTime()) && dtHasta > dtVHasta) {
                    dtHasta = new Date(dtVHasta);
                }
            }
        }

        const fmtISO = (d) => {
            const year = d.getFullYear();
            const month = String(d.getMonth() + 1).padStart(2, '0');
            const day = String(d.getDate()).padStart(2, '0');
            return `${year}-${month}-${day}`;
        };

        elHasta.value = fmtISO(dtHasta);
    };

    window.validarFechasVigenciaModal = function () {
        const elDesde = document.getElementById('dec_periodoDesde');
        const elHasta = document.getElementById('dec_periodoHasta');
        if (!elDesde || !elHasta) return;

        const vDesdeStr = currentPolizaData?.vigenciaDesde || document.getElementById('input-vigenciaDesde')?.value || document.getElementById('cert-vigencia-desde')?.value;
        const vHastaStr = currentPolizaData?.vigenciaHasta || document.getElementById('input-vigenciaHasta')?.value || document.getElementById('cert-vigencia-hasta')?.value;

        let dtVDesde = vDesdeStr ? new Date(vDesdeStr + (vDesdeStr.includes('T') ? '' : 'T00:00:00')) : null;
        let dtVHasta = vHastaStr ? new Date(vHastaStr + (vHastaStr.includes('T') ? '' : 'T23:59:59')) : null;

        let dtDesde = elDesde.value ? new Date(elDesde.value + 'T00:00:00') : null;
        let dtHasta = elHasta.value ? new Date(elHasta.value + 'T00:00:00') : null;

        const fmtISO = (d) => {
            const year = d.getFullYear();
            const month = String(d.getMonth() + 1).padStart(2, '0');
            const day = String(d.getDate()).padStart(2, '0');
            return `${year}-${month}-${day}`;
        };

        if (dtDesde) {
            if (dtVDesde && dtDesde < dtVDesde) elDesde.value = fmtISO(dtVDesde);
            if (dtVHasta && dtDesde > dtVHasta) elDesde.value = fmtISO(dtVDesde || dtVHasta);
        }

        if (dtHasta) {
            if (dtVHasta && dtHasta > dtVHasta) elHasta.value = fmtISO(dtVHasta);
            if (dtDesde && dtHasta < dtDesde) elHasta.value = elDesde.value;
        }
    };

    window.seleccionarTodosCertificadosDeposito = function (marcarTodos) {
        document.querySelectorAll('.chk-cert-deposito').forEach(chk => {
            if (marcarTodos) {
                chk.checked = true;
            } else {
                const num = chk.getAttribute('data-numcert');
                chk.checked = (String(num) === String(currentNumcert));
            }
        });
        window.recalcularCertificadosSeleccionados();
    };

    

    window.obtenerMetricasCertificadosAsociados = function () {
        const checkedBoxes = document.querySelectorAll('.chk-cert-deposito:checked');
        let sumSuma = 0;
        let sumPrima = 0;
        const nums = [];

        checkedBoxes.forEach(chk => {
            sumSuma += parseFloat(chk.getAttribute('data-suma') || 0);
            sumPrima += parseFloat(chk.getAttribute('data-prima') || 0);
            nums.push(String(chk.getAttribute('data-numcert') || '').trim());
        });

        if (sumPrima <= 0) {
            const elPrima = document.getElementById('dec_emisionPrimaAcumulada');
            sumPrima = parseFloat(elPrima?.value || 0);
            if (sumPrima <= 0) {
                const elSuma = document.getElementById('dec_emisionSumaAsegurada');
                sumPrima = parseFloat(elSuma?.value || 0);
            }
        }
        if (sumSuma <= 0) {
            const elSuma = document.getElementById('dec_emisionSumaAsegurada');
            sumSuma = parseFloat(elSuma?.value || 0);
        }

        const decIdActual = document.getElementById('dec_id')?.value;
        let primasPrevias = 0;

        if (currentPolizaData && Array.isArray(currentPolizaData.declaraciones) && nums.length > 0) {
            const numsSet = new Set(nums);
            currentPolizaData.declaraciones.forEach(d => {
                if (d.tipoRegistro !== 'PRIMA_DEPOSITO') return;
                if (decIdActual && String(d._id) === String(decIdActual)) return;

                if (Array.isArray(d.certificadosAsociados) && d.certificadosAsociados.length > 0) {
                    d.certificadosAsociados.forEach(c => {
                        if (numsSet.has(String(c.numcert).trim())) {
                            primasPrevias += parseFloat(c.primaDeposito || 0);
                        }
                    });
                } else if (numsSet.has(String(d.numcert).trim())) {
                    primasPrevias += parseFloat(d.primaDeposito || 0);
                }
            });
        }

        const primaMaxima = Math.max(0, Math.round((sumPrima - primasPrevias) * 100) / 100);
        const pctMaximo = sumPrima > 0 ? Math.min(100, Math.round(((primaMaxima * 100) / sumPrima) * 100) / 100) : 100;

        return {
            checkedBoxes,
            nums,
            sumSuma,
            sumPrima,
            primasPrevias,
            primaMaxima,
            pctMaximo
        };
    };

    window.recalcularDesdePctPrimaDeposito = function () {
        const elPct = document.getElementById('dec_pctPrimaDeposito');
        const elPrimaDep = document.getElementById('dec_primaDeposito');
        if (!elPct || !elPrimaDep) return;

        const metricas = window.obtenerMetricasCertificadosAsociados();
        const { sumPrima, primaMaxima, pctMaximo, primasPrevias } = metricas;

        let pct = parseFloat(elPct.value || 0);
        if (pct > pctMaximo) {
            pct = pctMaximo;
            elPct.value = (pctMaximo % 1 === 0) ? pctMaximo.toFixed(0) : pctMaximo.toFixed(2);
            if (primasPrevias > 0) {
                notificar(`Las primas en depósito acumuladas no deben exceder la prima anual actual de los bienes de los certificados asociados (Q ${sumPrima.toLocaleString('es-GT', { minimumFractionDigits: 2 })}). Ya existen Q ${primasPrevias.toLocaleString('es-GT', { minimumFractionDigits: 2 })} registrados; el porcentaje máximo disponible es ${elPct.value}%.`, 'warning');
            } else {
                notificar('El porcentaje de prima en depósito no puede exceder el 100% de la prima acumulada anual actual de los bienes de los certificados asociados.', 'warning');
            }
        } else if (pct < 0) {
            pct = 0;
            elPct.value = 0;
        }

        if (sumPrima > 0) {
            let primaDep = (sumPrima * pct) / 100;
            if (primaDep > primaMaxima) {
                primaDep = primaMaxima;
            }
            elPrimaDep.value = primaDep.toFixed(2);
        }
    };

    window.recalcularDesdeMontoPrimaDeposito = function () {
        const elPct = document.getElementById('dec_pctPrimaDeposito');
        const elPrimaDep = document.getElementById('dec_primaDeposito');
        if (!elPct || !elPrimaDep) return;

        const metricas = window.obtenerMetricasCertificadosAsociados();
        const { sumPrima, primaMaxima, primasPrevias } = metricas;

        let primaDep = parseFloat(elPrimaDep.value || 0);

        if (primaDep < 0) {
            primaDep = 0;
            elPrimaDep.value = '0.00';
        }

        if (sumPrima > 0) {
            if (primaDep > primaMaxima) {
                primaDep = primaMaxima;
                elPrimaDep.value = primaMaxima.toFixed(2);
                if (primasPrevias > 0) {
                    notificar(`Las primas en depósito acumuladas no deben exceder la prima anual actual de los bienes de los certificados asociados (Q ${sumPrima.toLocaleString('es-GT', { minimumFractionDigits: 2 })}). Ya existen Q ${primasPrevias.toLocaleString('es-GT', { minimumFractionDigits: 2 })} registrados; el monto máximo disponible es Q ${primaMaxima.toLocaleString('es-GT', { minimumFractionDigits: 2 })}.`, 'warning');
                } else {
                    notificar(`El monto de la prima en depósito no puede exceder la prima acumulada anual actual de los bienes de los certificados asociados (Q ${sumPrima.toLocaleString('es-GT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}).`, 'warning');
                }
            }
            let pct = (primaDep * 100) / sumPrima;
            if (pct > 100) pct = 100;
            if (pct < 0) pct = 0;
            elPct.value = (pct % 1 === 0) ? pct.toFixed(0) : pct.toFixed(2);
        }
    };

    window.recalcularCertificadosSeleccionados = function () {
        const metricas = window.obtenerMetricasCertificadosAsociados();
        const { sumSuma, sumPrima, primaMaxima, pctMaximo } = metricas;

        const elSuma = document.getElementById('dec_emisionSumaAsegurada');
        const elPrima = document.getElementById('dec_emisionPrimaAcumulada');
        const elPct = document.getElementById('dec_pctPrimaDeposito');
        const elPrimaDep = document.getElementById('dec_primaDeposito');
        const lblSuma = document.getElementById('lbl_total_suma_certificados');
        const lblPrima = document.getElementById('lbl_total_prima_certificados');

        const fmtGTQ = (v) => (v || 0).toLocaleString('es-GT', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

        if (elSuma) elSuma.value = sumSuma.toFixed(2);
        if (elPrima) elPrima.value = sumPrima.toFixed(2);
        if (lblSuma) lblSuma.innerText = `Q ${fmtGTQ(sumSuma)}`;
        if (lblPrima) lblPrima.innerText = `Q ${fmtGTQ(sumPrima)}`;

        if (sumPrima > 0) {
            const rawPct = elPct?.value?.trim();
            const rawMonto = elPrimaDep?.value?.trim();
            if (rawPct === '0' || rawPct === '0.00' || rawMonto === '0' || rawMonto === '0.00') {
                if (rawPct === '0' || rawPct === '0.00') {
                    if (elPrimaDep && (rawMonto === '' || rawMonto === '0' || rawMonto === '0.00')) elPrimaDep.value = '0.00';
                }
            } else {
                let pctVal = parseFloat(elPct?.value || 0);
                let montoVal = parseFloat(elPrimaDep?.value || 0);

                if (pctVal > pctMaximo) {
                    pctVal = pctMaximo;
                    if (elPct) elPct.value = (pctMaximo % 1 === 0) ? pctMaximo.toFixed(0) : pctMaximo.toFixed(2);
                }
                if (montoVal > primaMaxima) {
                    montoVal = primaMaxima;
                    if (elPrimaDep) elPrimaDep.value = primaMaxima.toFixed(2);
                }

                if (pctVal > 0) {
                    let calcMonto = (sumPrima * pctVal) / 100;
                    if (calcMonto > primaMaxima) calcMonto = primaMaxima;
                    if (elPrimaDep) elPrimaDep.value = calcMonto.toFixed(2);
                } else if (montoVal > 0 && elPct) {
                    let calcPct = (montoVal * 100) / sumPrima;
                    if (calcPct > pctMaximo) calcPct = pctMaximo;
                    elPct.value = (calcPct % 1 === 0) ? calcPct.toFixed(0) : calcPct.toFixed(2);
                }
            }
        }

        const bannerBox = document.getElementById('boxAlertaPrimasPreviasDeposito');
        if (bannerBox) {
            if (metricas.primasPrevias > 0) {
                bannerBox.classList.remove('d-none');
                const pctPrevio = sumPrima > 0 ? (metricas.primasPrevias * 100) / sumPrima : 0;
                const elBAnual = document.getElementById('lbl_banner_prima_anual');
                const elBPrev = document.getElementById('lbl_banner_primas_previas');
                const elBPctPrev = document.getElementById('lbl_banner_pct_previo');
                const elBMax = document.getElementById('lbl_banner_prima_maxima');
                const elBPctMax = document.getElementById('lbl_banner_pct_maximo');
                if (elBAnual) elBAnual.innerText = `Q ${fmtGTQ(sumPrima)}`;
                if (elBPrev) elBPrev.innerText = `Q ${fmtGTQ(metricas.primasPrevias)}`;
                if (elBPctPrev) elBPctPrev.innerText = `${pctPrevio.toFixed(2)}%`;
                if (elBMax) elBMax.innerText = `Q ${fmtGTQ(primaMaxima)}`;
                if (elBPctMax) elBPctMax.innerText = `${pctMaximo.toFixed(2)}%`;
            } else {
                bannerBox.classList.add('d-none');
            }
        }
    };

    window.toggleTipoRegistroModal = function () {
        const isPrima = document.getElementById('optEmisionPrima')?.checked;
        const secPrima = document.getElementById('secPrimaDeposito');
        const secDec = document.getElementById('secDeclaracionPeriodica');
        const btnGuardar = document.getElementById('btnGuardarModalDeclaracion');

        if (btnGuardar) {
            btnGuardar.innerHTML = isPrima 
                ? '<i class="ti ti-device-floppy me-1"></i>Grabar Prima en Depósito' 
                : '<i class="ti ti-device-floppy me-1"></i>Grabar Declaración';
        }

        if (isPrima) {
            if (secPrima) secPrima.classList.remove('d-none');
            if (secDec) secDec.classList.add('d-none');
            window.recalcularPrimaDepositoEmision();
        } else {
            if (secPrima) secPrima.classList.add('d-none');
            if (secDec) secDec.classList.remove('d-none');
            window.recalcularTotalesModalDeclaracion();
        }
    };

    window.recalcularPrimaDepositoEmision = function (recalcPrimaAcum = false) {
        const elSuma = document.getElementById('dec_emisionSumaAsegurada');
        const elPrimaAcum = document.getElementById('dec_emisionPrimaAcumulada');
        const elPct = document.getElementById('dec_pctPrimaDeposito');
        const elPrimaDep = document.getElementById('dec_primaDeposito');
        if (!elPct || !elPrimaDep) return;

        const config = currentPolizaData?.declaracionConfig || {};
        const tasaEmision = parseFloat(config.tasaDeclaracion || 0);
        const modoTasa = config.modoTasa || 'PORCENTAJE';

        const suma = parseFloat(elSuma?.value || 0);

        if (recalcPrimaAcum && elPrimaAcum && tasaEmision > 0) {
            const pVal = modoTasa === 'POR_MILLAR' ? (suma * tasaEmision / 1000) : (suma * tasaEmision / 100);
            elPrimaAcum.value = pVal.toFixed(2);
        }

        const metricas = window.obtenerMetricasCertificadosAsociados();
        const { sumPrima, primaMaxima, pctMaximo, primasPrevias } = metricas;

        let pct = parseFloat(elPct.value || 0);
        if (pct > pctMaximo) { 
            pct = pctMaximo; 
            elPct.value = (pctMaximo % 1 === 0) ? pctMaximo.toFixed(0) : pctMaximo.toFixed(2); 
            if (primasPrevias > 0) {
                notificar(`Las primas en depósito acumuladas no deben exceder la prima anual actual de los bienes de los certificados asociados (Q ${sumPrima.toLocaleString('es-GT', { minimumFractionDigits: 2 })}). Ya existen Q ${primasPrevias.toLocaleString('es-GT', { minimumFractionDigits: 2 })} registrados; porcentaje máximo disponible: ${elPct.value}%.`, 'warning');
            } else {
                notificar('El porcentaje de prima en depósito no puede exceder el 100% de la prima acumulada anual actual de los bienes de los certificados asociados.', 'warning');
            }
        } else if (pct < 0) { 
            pct = 0; 
            elPct.value = 0; 
        }

        if (sumPrima > 0) {
            const rawPct = elPct.value?.trim();
            const rawMonto = elPrimaDep.value?.trim();
            if (rawPct === '0' || rawPct === '0.00') {
                elPrimaDep.value = '0.00';
            } else if (rawMonto === '0' || rawMonto === '0.00') {
                elPct.value = '0.00';
            } else if (pct > 0) {
                let primaDep = (sumPrima * pct) / 100;
                if (primaDep > primaMaxima) {
                    primaDep = primaMaxima;
                    notificar(`El monto de la prima en depósito no puede exceder la prima acumulada anual actual de los bienes de los certificados asociados (Q ${sumPrima.toLocaleString('es-GT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}).`, 'warning');
                }
                elPrimaDep.value = primaDep.toFixed(2);
            } else {
                let monto = parseFloat(elPrimaDep.value || 0);
                if (monto > primaMaxima) {
                    monto = primaMaxima;
                    elPrimaDep.value = primaMaxima.toFixed(2);
                    notificar(`El monto de la prima en depósito no puede exceder la prima acumulada anual actual de los bienes de los certificados asociados (Q ${sumPrima.toLocaleString('es-GT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}).`, 'warning');
                }
                if (monto > 0) {
                    let calcPct = (monto * 100) / sumPrima;
                    if (calcPct > pctMaximo) calcPct = pctMaximo;
                    elPct.value = (calcPct % 1 === 0) ? calcPct.toFixed(0) : calcPct.toFixed(2);
                }
            }
        }
    };

    window.recalcularTotalesModalDeclaracion = function () {
        const rows = document.querySelectorAll('#tbodyBienesModal tr.row-bien-item');
        const config = currentPolizaData?.declaracionConfig || {};
        const modoTasa = config.modoTasa || 'PORCENTAJE';

        let totalSuma = 0;
        let totalPrima = 0;

        rows.forEach(row => {
            const inputSuma = row.querySelector('.input-suma-bien');
            const inputTasa = row.querySelector('.input-tasa-bien');
            const inputPrima = row.querySelector('.input-prima-bien');

            const sAsegurada = parseFloat(row.getAttribute('data-suma-asegurada') || 0);
            const sPrevia = parseFloat(row.getAttribute('data-suma-previa') || 0);
            const sVal = parseFloat(inputSuma ? inputSuma.value : 0) || 0;
            const tVal = parseFloat(inputTasa ? inputTasa.value : 0) || 0;

            const alertaEl = row.querySelector('.alerta-exceso-suma');
            if (sAsegurada > 0 && (sPrevia + sVal) > sAsegurada) {
                if (inputSuma) inputSuma.classList.add('is-invalid');
                if (alertaEl) {
                    alertaEl.classList.remove('d-none');
                    alertaEl.innerHTML = `<i class="ti ti-alert-triangle me-1"></i>Acumulado Q ${(sPrevia + sVal).toLocaleString('es-GT', {minimumFractionDigits: 2})} excede Suma Asegurada (Q ${sAsegurada.toLocaleString('es-GT', {minimumFractionDigits: 2})})`;
                }
            } else {
                if (inputSuma) inputSuma.classList.remove('is-invalid');
                if (alertaEl) alertaEl.classList.add('d-none');
            }

            const pVal = modoTasa === 'POR_MILLAR' ? (sVal * tVal / 1000) : (sVal * tVal / 100);
            if (inputPrima) inputPrima.value = pVal.toFixed(2);

            totalSuma += sVal;
            totalPrima += pVal;
        });

        const fmtGTQ = (v) => (v || 0).toLocaleString('es-GT', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        const tasaGlobal = totalSuma > 0 ? (modoTasa === 'POR_MILLAR' ? (totalPrima * 1000 / totalSuma) : (totalPrima * 100 / totalSuma)) : parseFloat(config.tasaDeclaracion || 0);

        const lblSuma = document.getElementById('lbl_total_suma_declarada');
        const lblPrima = document.getElementById('lbl_total_prima_declarada');
        const lblTasa = document.getElementById('lbl_tasa_global');
        const inputValorDec = document.getElementById('dec_valorDeclarado');

        if (lblSuma) lblSuma.innerText = `Q ${fmtGTQ(totalSuma)}`;
        if (lblPrima) lblPrima.innerText = `Q ${fmtGTQ(totalPrima)}`;
        if (lblTasa) lblTasa.innerText = `${tasaGlobal.toFixed(4)}${modoTasa === 'POR_MILLAR' ? '‰' : '%'}`;
        if (inputValorDec) inputValorDec.value = totalSuma;

        // REGLA: Si la Prima en Depósito Original es cero, el Saldo Prima en Depósito es cero;
        // caso contrario debe realizar el cálculo normal para establecer el nuevo saldo según el monto declarado.
        const elPrimaOrig = document.getElementById('dec_primaDepositoOriginal');
        const elMontoAcum = document.getElementById('dec_montoDeclaradoAcumulado');
        const elSaldo = document.getElementById('dec_saldoPrimaDeposito');

        const primaOrig = parseFloat(elPrimaOrig?.value || 0);
        const montoAcumPrevio = parseFloat(elMontoAcum?.value || 0);

        if (elSaldo) {
            if (primaOrig === 0) {
                elSaldo.value = '0.00';
            } else {
                const nuevoSaldo = primaOrig - (montoAcumPrevio + totalPrima);
                elSaldo.value = nuevoSaldo.toFixed(2);
            }
        }
    };

    window.editarDeclaracion = function (id, anio, mes, valor, obs) {
        window.abrirModalRegistrarDeclaracion(anio, mes);
        setTimeout(() => {
            const optDec = document.getElementById('optDeclaracionPeriodica');
            if (optDec) {
                optDec.checked = true;
                window.toggleTipoRegistroModal();
            }
            document.getElementById('dec_id').value = id;
            if (document.getElementById('dec_valorDeclarado')) document.getElementById('dec_valorDeclarado').value = valor;
            if (document.getElementById('dec_observaciones')) document.getElementById('dec_observaciones').value = obs || '';
        }, 200);
    };

    window.guardarRegistroDeclaracionItem = async function () {
        if (!currentPolizaId) return;

        const isPrima = document.getElementById('optEmisionPrima') ? document.getElementById('optEmisionPrima').checked : false;
        const decId = document.getElementById('dec_id')?.value;

        let payload = {};

        if (isPrima) {
            const valSuma = parseFloat(document.getElementById('dec_emisionSumaAsegurada')?.value || 0);
            const valPrimaAcum = parseFloat(document.getElementById('dec_emisionPrimaAcumulada')?.value || 0);
            const base = valPrimaAcum > 0 ? valPrimaAcum : valSuma;
            let valPct = parseFloat(document.getElementById('dec_pctPrimaDeposito')?.value || 0);

            const elPrima = document.getElementById('dec_primaDeposito');
            const rawPrimaStr = elPrima?.value !== undefined && elPrima?.value !== null ? elPrima.value.trim() : '';
            const elPct = document.getElementById('dec_pctPrimaDeposito');
            const rawPctStr = elPct?.value !== undefined && elPct?.value !== null ? elPct.value.trim() : '';

            let valPrima = parseFloat(rawPrimaStr || 0);

            const metricas = window.obtenerMetricasCertificadosAsociados ? window.obtenerMetricasCertificadosAsociados() : {};
            const sumPrimaAsoc = metricas.sumPrima || (valPrimaAcum > 0 ? valPrimaAcum : valSuma);
            const primaMaxPermitida = metricas.primaMaxima !== undefined ? metricas.primaMaxima : sumPrimaAsoc;
            const pctMaxPermitido = metricas.pctMaximo !== undefined ? metricas.pctMaximo : 100;
            const primasPrevias = metricas.primasPrevias || 0;

            // Validar que las primas en depósito acumuladas no excedan la prima anual actual de los bienes de los certificados asociados
            if (valPct > pctMaxPermitido + 0.001) {
                if (primasPrevias > 0) {
                    notificar(`Las primas en depósito acumuladas no deben exceder la prima anual actual de los bienes de los certificados asociados (Q ${sumPrimaAsoc.toLocaleString('es-GT', { minimumFractionDigits: 2 })}). Ya existen Q ${primasPrevias.toLocaleString('es-GT', { minimumFractionDigits: 2 })} registrados; el porcentaje máximo disponible es ${pctMaxPermitido}%.`, 'warning');
                } else {
                    notificar('El porcentaje de prima en depósito no puede exceder el 100% sobre la prima anual actual de los bienes de los certificados asociados.', 'warning');
                }
                if (elPct) { elPct.value = pctMaxPermitido; elPct.focus(); }
                return;
            }

            if (sumPrimaAsoc > 0 && valPrima > primaMaxPermitida + 0.01) {
                if (primasPrevias > 0) {
                    notificar(`Las primas en depósito acumuladas no deben exceder la prima anual actual de los bienes de los certificados asociados (Q ${sumPrimaAsoc.toLocaleString('es-GT', { minimumFractionDigits: 2 })}). Ya existen Q ${primasPrevias.toLocaleString('es-GT', { minimumFractionDigits: 2 })} registrados; el monto máximo disponible es Q ${primaMaxPermitida.toLocaleString('es-GT', { minimumFractionDigits: 2 })}.`, 'warning');
                } else {
                    notificar(`El monto de la prima en depósito (Q ${valPrima.toLocaleString('es-GT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}) no puede exceder la prima anual actual de los bienes de los certificados asociados (Q ${sumPrimaAsoc.toLocaleString('es-GT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}).`, 'warning');
                }
                if (elPrima) { elPrima.value = primaMaxPermitida.toFixed(2); elPrima.focus(); }
                return;
            }

            if (valPct < 0) {
                valPct = 0;
                if (elPct) elPct.value = 0;
            }

            if (valPrima < 0) {
                valPrima = 0;
                if (elPrima) elPrima.value = '0.00';
            }

            const esCeroExplicito = (rawPrimaStr === '0' || rawPrimaStr === '0.00' || rawPctStr === '0' || rawPctStr === '0.00');

            if (esCeroExplicito) {
                valPrima = 0;
                valPct = 0;
                if (elPrima) elPrima.value = '0.00';
                if (elPct) elPct.value = '0.00';
            } else {
                // Si el monto no fue digitado pero sí hay base y porcentaje:
                if (valPrima <= 0 && sumPrimaAsoc > 0 && valPct > 0) {
                    valPrima = (sumPrimaAsoc * valPct) / 100;
                    if (valPrima > primaMaxPermitida) valPrima = primaMaxPermitida;
                    if (elPrima) elPrima.value = valPrima.toFixed(2);
                } else if (valPrima > 0 && valPct <= 0 && sumPrimaAsoc > 0) {
                    valPct = (valPrima * 100) / sumPrimaAsoc;
                    if (valPct > pctMaxPermitido) valPct = pctMaxPermitido;
                    if (elPct) elPct.value = (valPct % 1 === 0) ? valPct.toFixed(0) : valPct.toFixed(2);
                }
            }

            // Recopilar certificados asociados seleccionados
            const certsSeleccionados = [];
            document.querySelectorAll('.chk-cert-deposito:checked').forEach(chk => {
                certsSeleccionados.push({
                    numcert: chk.getAttribute('data-numcert'),
                    certSubId: chk.getAttribute('data-cert-id') || undefined,
                    nombre: chk.getAttribute('data-nombre') || '',
                    sumaDeclarativa: parseFloat(chk.getAttribute('data-suma') || 0),
                    primaDeclarativa: parseFloat(chk.getAttribute('data-prima') || 0),
                    primaDeposito: valPrima === 0 ? 0 : undefined
                });
            });

            if (certsSeleccionados.length === 0) {
                notificar('Debe seleccionar al menos un certificado asociado a la Prima en Depósito.', 'warning');
                return;
            }

            payload = {
                polizaId: currentPolizaId,
                certSubId: currentCertSubId,
                numcert: currentNumcert,
                declaracionId: decId || undefined,
                tipoRegistro: 'PRIMA_DEPOSITO',
                limiteMaximoResponsabilidad: valSuma,
                primaAcumulada: valPrimaAcum,
                pctPrimaMinimaDeposito: valPct,
                primaDeposito: valPrima,
                primaDepositoOriginal: valPrima,
                montoDeclaradoAcumulado: 0,
                saldoPrimaDeposito: valPrima,
                certificadosAsociados: certsSeleccionados,
                fechaPresentacion: document.getElementById('dec_fechaPresentacion')?.value,
                observaciones: document.getElementById('dec_observaciones')?.value
            };
        } else {
            const rows = document.querySelectorAll('#tbodyBienesModal tr.row-bien-item');
            const desgloseUbicaciones = [];

            rows.forEach(row => {
                const bienId = row.getAttribute('data-bien-id');
                const codigo = row.getAttribute('data-codigo');
                const nombre = row.getAttribute('data-nombre');
                const sumaDeclarada = parseFloat(row.querySelector('.input-suma-bien').value || 0);
                const tasa = parseFloat(row.querySelector('.input-tasa-bien').value || 0);
                const primaCalculada = parseFloat(row.querySelector('.input-prima-bien').value || 0);

                desgloseUbicaciones.push({
                    bienId,
                    codigo,
                    nombre,
                    sumaDeclarada,
                    tasa,
                    primaCalculada
                });
            });

            if (desgloseUbicaciones.length === 0) {
                notificar('No hay bienes marcados como "Declarativos" para registrar en la declaración periódica. Active "Es Declarativo?" en los bienes del certificado correspondiente.', 'warning');
                return;
            }

            // Validar que la suma declarada acumulada por bien no exceda la suma original del bien declarativo
            let bienExcedido = null;
            rows.forEach(row => {
                const bienId = row.getAttribute('data-bien-id');
                const codigo = row.getAttribute('data-codigo');
                const nombre = row.getAttribute('data-nombre');
                const sAsegurada = parseFloat(row.getAttribute('data-suma-asegurada') || 0);
                const sPrevia = parseFloat(row.getAttribute('data-suma-previa') || 0);
                const sDeclarada = parseFloat(row.querySelector('.input-suma-bien')?.value || 0);
                const sAcumulada = sPrevia + sDeclarada;

                if (sAsegurada > 0 && sAcumulada > sAsegurada) {
                    bienExcedido = {
                        nombre,
                        sAsegurada,
                        sAcumulada
                    };
                }
            });

            if (bienExcedido) {
                const errorMsg = 'Se ha excedido la Suma Asegurada del Bien, deb realizar un endoso de Aumento de Suma antes de proceder con la Declaracion';
                notificar(errorMsg, 'warning');
                return; // Detiene el proceso de la declaración
            }

            const config = currentPolizaData?.declaracionConfig || {};

            const fDesde = document.getElementById('dec_periodoDesde')?.value || new Date().toISOString().split('T')[0];
            const fHasta = document.getElementById('dec_periodoHasta')?.value || fDesde;

            const partsD = fDesde.split('-');
            const partsH = fHasta.split('-');

            const anioDesde = parseInt(partsD[0], 10) || new Date().getFullYear();
            const mesDesde = parseInt(partsD[1], 10) || (new Date().getMonth() + 1);
            const anioHasta = parseInt(partsH[0], 10) || anioDesde;
            const mesHasta = parseInt(partsH[1], 10) || mesDesde;
            const numPeriodos = parseInt(document.getElementById('dec_numPeriodos')?.value || 1, 10);

            const elPrimaOrig = document.getElementById('dec_primaDepositoOriginal');
            const elMontoAcum = document.getElementById('dec_montoDeclaradoAcumulado');
            const elSaldoDep = document.getElementById('dec_saldoPrimaDeposito');

            payload = {
                polizaId: currentPolizaId,
                certSubId: currentCertSubId,
                numcert: currentNumcert,
                declaracionId: decId || undefined,
                tipoRegistro: 'DECLARACION_PERIODICA',
                numPeriodos,
                anioDesde,
                mesDesde,
                anioHasta,
                mesHasta,
                anio: anioDesde,
                mes: mesDesde,
                periodoDesde: fDesde,
                periodoHasta: fHasta,
                tasaEmisionSugerida: config.tasaDeclaracion || 0,
                valorDeclarado: document.getElementById('dec_valorDeclarado')?.value || 0,
                primaDepositoOriginal: elPrimaOrig ? parseFloat(elPrimaOrig.value || 0) : 0,
                montoDeclaradoAcumulado: elMontoAcum ? parseFloat(elMontoAcum.value || 0) : 0,
                saldoPrimaDeposito: (elPrimaOrig && parseFloat(elPrimaOrig.value || 0) === 0) ? 0 : (elSaldoDep ? parseFloat(elSaldoDep.value || 0) : 0),
                desgloseUbicaciones,
                fechaPresentacion: document.getElementById('dec_fechaPresentacion')?.value,
                observaciones: document.getElementById('dec_observaciones')?.value
            };
        }

        try {
            const resp = await apiCall('registrarDeclaracion', payload);

            if (resp && resp.status === 'success') {
                const elModal = document.getElementById('modalDeclaracion');
                if (elModal) {
                    const bsModal = bootstrap.Modal.getInstance(elModal);
                    if (bsModal) bsModal.hide();
                }
                notificar(resp.message || 'Declaración registrada con éxito.', 'success');
                window.cargarDeclaracionesPoliza(currentPolizaId, currentCertSubId, currentNumcert);
            } else {
                notificar(resp.message || 'Error al guardar la declaración.', 'error');
            }
        } catch (e) {
            notificar(e.message, 'error');
        }
    };

    window.eliminarDeclaracionItem = function (declaracionId) {
        confirmarAccion('¿Eliminar declaración?', '¿Está seguro de que desea eliminar este registro de declaración? Esta acción no se puede deshacer.', async () => {
            try {
                const resp = await apiCall('eliminarDeclaracion', { declaracionId });

                if (resp && resp.status === 'success') {
                    notificar('La declaración ha sido eliminada con éxito.', 'success');
                    window.cargarDeclaracionesPoliza(currentPolizaId, currentCertSubId, currentNumcert);
                } else {
                    notificar(resp.message || 'Error al eliminar la declaración.', 'error');
                }
            } catch (e) {
                notificar(e.message, 'error');
            }
        });
    };

    // Generar Liquidación / Informe de Reajuste Actuarial
    window.generarInformeReajuste = async function (pNumcert, pCertSubId) {
        if (!currentPolizaId) return;

        const targetNumcert = pNumcert || currentNumcert || '1';
        const targetCertSubId = pCertSubId || currentCertSubId || null;

        try {
            const resp = await apiCall('calcularReajustePrima', { 
                polizaId: currentPolizaId,
                numcert: targetNumcert,
                certSubId: targetCertSubId
            });

            if (!resp || resp.status !== 'success' || !resp.data) {
                notificar('No se pudo generar la liquidación actuarial.', 'error');
                return;
            }

            const data = resp.data;
            const res = data.resumenActuarial;
            const fmt = (v) => (parseFloat(v) || 0).toLocaleString('es-GT', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

            const pctMin = (res.pctPrimaMinimaDeposito !== undefined && res.pctPrimaMinimaDeposito !== null) 
                ? res.pctPrimaMinimaDeposito 
                : (data.declaracionConfig?.pctPrimaMinimaDeposito || 50);

            const primaDep = res.primaDepositoOriginal || res.primaDeposito || 0;
            const primaAnualTotal = (res.primaAnualCertificado !== undefined && res.primaAnualCertificado !== null && res.primaAnualCertificado > 0)
                ? res.primaAnualCertificado
                : (res.primaAnualTotal || (pctMin > 0 ? (primaDep * 100) / pctMin : primaDep * 2));
            const primaCancelar = res.primaCancelar !== undefined ? res.primaCancelar : Math.max(0, primaAnualTotal - primaDep);
            const lmrVal = (res.lmrCertificado !== undefined && res.lmrCertificado !== null && res.lmrCertificado > 0)
                ? res.lmrCertificado
                : (data.declaracionConfig?.limiteMaximoResponsabilidad || 0);

            const numcertDisplay = data.numcert || targetNumcert || '1';

            const personaInforme = data.nombreAsegurado || currentCertNombre || '';

            const htmlReporte = `
                <div class="modal fade" id="modalInformeReajuste" tabindex="-1" aria-hidden="true">
                    <div class="modal-dialog modal-lg modal-dialog-centered">
                        <div class="modal-content">
                            <div class="modal-header bg-dark text-white">
                                <div>
                                    <h5 class="modal-title text-white mb-0"><i class="ti ti-calculator me-2"></i>Informe Actuarial de Liquidación y Reajuste de Prima</h5>
                                    <div class="small text-white-50 mt-1">Certificado N° <b>${numcertDisplay}</b>${personaInforme ? ' — <b>' + personaInforme + '</b>' : ''}</div>
                                </div>
                                <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal" aria-label="Close"></button>
                            </div>
                            <div class="modal-body p-4">
                                <div class="text-center mb-4">
                                    <h2 class="text-primary fw-bold">PÓLIZA DE INCENDIO / BIENES: ${data.numeroPoliza} - CERTIFICADO ${numcertDisplay}</h2>
                                    ${personaInforme ? `<h4 class="text-dark fw-bold mb-1">${personaInforme}</h4>` : ''}
                                    <p class="text-muted">Liquidación de Prima por Declaración Mensual & Prima en Depósito (Certificado ${numcertDisplay})</p>
                                </div>

                                <table class="table table-bordered align-middle">
                                    <tr class="table-light">
                                        <th>Límite Máximo Responsabilidad (LMR):</th>
                                        <td class="text-end fw-bold">Q ${fmt(lmrVal)}</td>
                                    </tr>
                                    <tr>
                                        <th>Prima Anual Real Configurada en Coberturas (Previa a Emisión):</th>
                                        <td class="text-end fw-bold text-primary">Q ${fmt(primaAnualTotal)}</td>
                                    </tr>
                                    <tr>
                                        <th>% Prima en Depósito Retenible Aplicado:</th>
                                        <td class="text-end fw-bold text-dark">${pctMin}%</td>
                                    </tr>
                                    <tr>
                                        <th>Total Periodos Declarados:</th>
                                        <td class="text-end">${res.numDeclaradas} periodo(s)</td>
                                    </tr>
                                    <tr>
                                        <th>Suma Total Declarada:</th>
                                        <td class="text-end">Q ${fmt(res.sumaValores)}</td>
                                    </tr>
                                    <tr class="table-primary">
                                        <th class="fs-4">Promedio Inventario Expuesto (Q ${fmt(res.sumaValores)} ÷ ${res.numDeclaradas} periodos):</th>
                                        <td class="text-end fs-4 fw-bold text-primary">Q ${fmt(res.promedioExposicion)}</td>
                                    </tr>
                                    <tr>
                                        <th>Tasa de Prima Aplicada:</th>
                                        <td class="text-end">${res.tasaAplicada} (${res.modoTasa})</td>
                                    </tr>
                                    <tr>
                                        <th>Prima Real Devengada (Q ${fmt(res.promedioExposicion)} × ${res.tasaAplicada}${res.modoTasa === 'POR_MILLAR' ? '‰' : '%'}):</th>
                                        <td class="text-end fw-bold">Q ${fmt(res.primaRealDevengada)}</td>
                                    </tr>
                                    <tr>
                                        <th>Prima Mínima Retenible (${pctMin}% de Q ${fmt(primaDep)}):</th>
                                        <td class="text-end fw-bold">Q ${fmt(res.primaMinimaRetenible)}</td>
                                    </tr>
                                    <tr class="table-light">
                                        <th class="fs-4">Prima Definitiva Reajustada [Máx(Q ${fmt(res.primaRealDevengada)}, Q ${fmt(res.primaMinimaRetenible)})]:</th>
                                        <td class="text-end fs-4 fw-bold text-dark">Q ${fmt(res.primaAjustada)}</td>
                                    </tr>
                                    <tr>
                                        <th>Prima en Depósito Pagada (Cobro Inicial en Emisión - ${pctMin}% de Q ${fmt(primaAnualTotal)}):</th>
                                        <td class="text-end fw-bold">Q ${fmt(primaDep)}</td>
                                    </tr>
                                    <tr class="table-warning">
                                        <th class="fs-4 text-dark"><i class="ti ti-alert-circle me-2 text-dark fs-3"></i>Prima a Cancelar (Anulación / Cancelación a la Fecha) (Q ${fmt(primaAnualTotal)} − Q ${fmt(primaDep)}):</th>
                                        <td class="text-end fs-4 fw-bold text-dark">
                                            Q ${fmt(primaCancelar)} <span class="fs-6 text-muted fw-normal">(CANCELACIÓN CONTABLE / SIN DEVOLUCIÓN)</span>
                                        </td>
                                    </tr>
                                    <tr class="${res.balanceDiferencial > 0 ? 'table-danger' : (res.balanceDiferencial < 0 ? 'table-success' : 'table-secondary')}">
                                        <th class="fs-3">RESULTADO REAJUSTE DE PRIMA:</th>
                                        <td class="text-end fs-3 fw-bold">
                                            ${res.balanceDiferencial > 0 ? 'Q ' + fmt(res.balanceDiferencial) + ' (COBRO ADICIONAL)' : (res.balanceDiferencial < 0 ? 'Q ' + fmt(Math.abs(res.balanceDiferencial)) + ' (DEVOLUCIÓN A FAVOR)' : 'Q 0.00 (SIN DIFERENCIA)')}
                                        </td>
                                    </tr>
                                </table>
                            </div>
                            <div class="modal-footer">
                                <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Cerrar</button>
                                <button type="button" class="btn btn-primary" onclick="window.print()">
                                    <i class="ti ti-printer me-1"></i>Imprimir Liquidación
                                </button>
                            </div>
                        </div>
                    </div>
                </div>`;

            const oldModal = document.getElementById('modalInformeReajuste');
            if (oldModal) oldModal.remove();

            document.body.insertAdjacentHTML('beforeend', htmlReporte);
            const bsModal = new bootstrap.Modal(document.getElementById('modalInformeReajuste'));
            bsModal.show();
        } catch (e) {
            notificar(e.message, 'error');
        }
    };

    document.addEventListener('click', function (e) {
        const target = e.target.closest('#li-tab-Declaraciones, [href="#tab-Declaraciones"]');
        if (target) {
            const pid = target.getAttribute('data-poliza-id');
            if (pid) {
                window.cargarDeclaracionesPoliza(pid);
            }
        }
    });
})();
