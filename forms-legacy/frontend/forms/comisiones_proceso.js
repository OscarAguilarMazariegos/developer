// Archivo: frontend/src/js/forms/comisiones_proceso.js
// Módulo: Motor de Conciliación de Comisiones
// Arquitectura Maestro-Detalle (Nivel 1: Resumen General / Nivel 2: Espacio de Trabajo por Aseguradora)
// Incluye: Filtrado Dinámico de Conciliación y Badges por Aseguradora en Nivel 2, Tarjeta KPI Superior de 2 Líneas, Barra Principal de Filtros, Carga Automática al Entrar, Ordenamiento por Período Descendente (Mayor a Menor) y Aseguradora (A-Z)

// ─────────────────────────────────────────────
// ESTADO GLOBAL DEL MÓDULO
// ─────────────────────────────────────────────
window._comisionesInternas = null;       // Resultado del Flujo A (BD Interna)
window._comisionesIA = null;       // Resultado del Flujo B (Parseo IA)
window._comisionesConciliadasObj = null; // Objeto de resultados de conciliación activa
window._aseguradoraActivaNombre = null;  // Nombre de la aseguradora seleccionada en Nivel 2
window._archivoConciliacionActivo = null; // Metadatos del archivo adjunto subido en Botón 2 (IA)

// ─────────────────────────────────────────────
// OVERLAY DE BARRA DE TIEMPO DE PROCESO (TIMER EN VIVO)
// ─────────────────────────────────────────────
window.executeProgressOverlayComisiones = async function (titleText, taskLabels, stepsRunner) {
    const startTime = Date.now();
    const taskStartTimes = taskLabels.map(() => null);
    const taskDone = taskLabels.map(() => false);

    const overlay = document.createElement('div');
    overlay.style.position = 'fixed';
    overlay.style.top = '0';
    overlay.style.left = '0';
    overlay.style.width = '100vw';
    overlay.style.height = '100vh';
    overlay.style.backgroundColor = 'rgba(30, 41, 59, 0.55)';
    overlay.style.backdropFilter = 'blur(5px)';
    overlay.style.zIndex = '999999';
    overlay.style.display = 'flex';
    overlay.style.justifyContent = 'center';
    overlay.style.alignItems = 'center';

    const card = document.createElement('div');
    card.className = 'card shadow-lg border-0';
    card.style.width = '620px';
    card.style.maxWidth = '92%';
    card.style.padding = '1.8rem';
    card.style.borderRadius = '14px';

    const header = document.createElement('div');
    header.className = 'd-flex align-items-center mb-3 pb-2 border-bottom';
    header.innerHTML = `<h5 class="fw-bold text-primary mb-0"><i class="fas fa-microchip me-2 text-success"></i> ${titleText}</h5>`;
    card.appendChild(header);

    const taskUIList = taskLabels.map((label, index) => {
        const container = document.createElement('div');
        container.className = 'mb-3';

        const textDiv = document.createElement('div');
        textDiv.className = 'mb-1 small fw-bold text-secondary';
        textDiv.innerHTML = `<i class="far fa-circle me-2 text-muted"></i> ${label}`;

        const progWrapper = document.createElement('div');
        progWrapper.className = 'd-flex align-items-center w-100';

        const progContainer = document.createElement('div');
        progContainer.className = 'progress flex-grow-1';
        progContainer.style.height = '14px';
        progContainer.style.borderRadius = '8px';

        const progBar = document.createElement('div');
        progBar.className = 'progress-bar progress-bar-striped progress-bar-animated bg-secondary';
        progBar.style.width = '0%';

        const timeBadge = document.createElement('span');
        timeBadge.className = 'badge bg-light text-dark border ms-2 font-monospace';
        timeBadge.style.fontSize = '0.78rem';
        timeBadge.style.minWidth = '55px';
        timeBadge.innerText = '0.0s';

        progContainer.appendChild(progBar);
        progWrapper.appendChild(progContainer);
        progWrapper.appendChild(timeBadge);
        container.appendChild(textDiv);
        container.appendChild(progWrapper);

        return { container, textDiv, progBar, timeBadge };
    });

    taskUIList.forEach(t => card.appendChild(t.container));

    const totalTimer = document.createElement('div');
    totalTimer.className = 'text-center mt-3 text-muted fw-bold small border-top pt-2';
    totalTimer.innerText = 'Tiempo Total de Proceso: 0.0s';
    card.appendChild(totalTimer);

    overlay.appendChild(card);
    document.body.appendChild(overlay);

    taskStartTimes[0] = Date.now();

    const timerInterval = setInterval(() => {
        const now = Date.now();
        totalTimer.innerText = `Tiempo Total de Proceso: ${((now - startTime) / 1000).toFixed(1)}s`;

        taskLabels.forEach((_, idx) => {
            if (taskStartTimes[idx] && !taskDone[idx]) {
                const elapsed = ((now - taskStartTimes[idx]) / 1000).toFixed(1);
                taskUIList[idx].timeBadge.innerText = `${elapsed}s`;
            }
        });
    }, 100);

    const updateStep = (stepIdx, isFinished = false) => {
        taskLabels.forEach((label, idx) => {
            if (idx < stepIdx || (idx === stepIdx && isFinished)) {
                taskDone[idx] = true;
                taskUIList[idx].textDiv.innerHTML = `<i class="fas fa-check-circle me-2 text-success"></i> ${label}`;
                taskUIList[idx].progBar.className = 'progress-bar bg-success';
                taskUIList[idx].progBar.style.width = '100%';
            } else if (idx === stepIdx && !isFinished) {
                if (!taskStartTimes[idx]) taskStartTimes[idx] = Date.now();
                taskUIList[idx].textDiv.innerHTML = `<span class="spinner-border spinner-border-sm text-primary me-2" role="status"></span> ${label}`;
                taskUIList[idx].progBar.className = 'progress-bar progress-bar-striped progress-bar-animated bg-primary';
                taskUIList[idx].progBar.style.width = '100%';
            }
        });
    };

    updateStep(0, false);

    try {
        await stepsRunner(updateStep);
    } finally {
        clearInterval(timerInterval);
        taskLabels.forEach((_, idx) => updateStep(idx, true));
        await new Promise(r => setTimeout(r, 450));
        if (overlay && overlay.parentNode) {
            overlay.remove();
        }
    }
};

// ─────────────────────────────────────────────
// DIÁLOGOS Y ALERTAS SEGUROS (BOOTSTRAP MODAL DINÁMICO)
// ─────────────────────────────────────────────
async function safeConfirm(title, htmlText, icon = 'question', confirmText = 'Sí, confirmar', cancelText = 'Cancelar') {
    return new Promise((resolve) => {
        const modalId = 'dynamicConfirmModal_' + Date.now();
        const modalHtml = `
            <div class="modal fade" id="${modalId}" tabindex="-1" aria-hidden="true" data-bs-backdrop="static">
                <div class="modal-dialog modal-dialog-centered">
                    <div class="modal-content shadow-lg border-0" style="border-radius: 12px;">
                        <div class="modal-header border-0 pb-0">
                            <h5 class="modal-title fw-bold text-dark">${title}</h5>
                            <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
                        </div>
                        <div class="modal-body fs-5 text-secondary py-4">
                            ${htmlText}
                        </div>
                        <div class="modal-footer border-0 pt-0">
                            <button type="button" class="btn btn-secondary px-4 fw-bold" data-bs-dismiss="modal">${cancelText}</button>
                            <button type="button" class="btn btn-primary px-4 fw-bold" id="${modalId}_confirm">${confirmText}</button>
                        </div>
                    </div>
                </div>
            </div>
        `;
        document.body.insertAdjacentHTML('beforeend', modalHtml);
        const modalEl = document.getElementById(modalId);
        const bsModal = new bootstrap.Modal(modalEl);

        const confirmBtn = document.getElementById(`${modalId}_confirm`);
        confirmBtn.addEventListener('click', () => {
            bsModal.hide();
            resolve(true);
        });

        modalEl.addEventListener('hidden.bs.modal', () => {
            modalEl.remove();
            resolve(false);
        });

        bsModal.show();
    });
}

async function safeAlert(title, text, icon = 'info') {
    return new Promise((resolve) => {
        const modalId = 'dynamicAlertModal_' + Date.now();
        const modalHtml = `
            <div class="modal fade" id="${modalId}" tabindex="-1" aria-hidden="true">
                <div class="modal-dialog modal-dialog-centered">
                    <div class="modal-content shadow-lg border-0" style="border-radius: 12px;">
                        <div class="modal-header border-0 pb-0">
                            <h5 class="modal-title fw-bold text-dark">${title}</h5>
                            <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
                        </div>
                        <div class="modal-body fs-5 text-secondary py-4">
                            ${text}
                        </div>
                        <div class="modal-footer border-0 pt-0">
                            <button type="button" class="btn btn-primary px-4 fw-bold" data-bs-dismiss="modal">Aceptar</button>
                        </div>
                    </div>
                </div>
            </div>
        `;
        document.body.insertAdjacentHTML('beforeend', modalHtml);
        const modalEl = document.getElementById(modalId);
        const bsModal = new bootstrap.Modal(modalEl);

        modalEl.addEventListener('hidden.bs.modal', () => {
            modalEl.remove();
            resolve(true);
        });

        bsModal.show();
    });
}

// ─────────────────────────────────────────────
// UTILIDADES DE FORMATO
// ─────────────────────────────────────────────
function formatMoneda(valor) {
    if (valor === null || valor === undefined || valor === '') return '—';
    const num = parseFloat(valor);
    if (isNaN(num)) return valor;
    return num.toLocaleString('es-GT', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatFecha(val) {
    if (!val) return '—';
    if (/^\d{4}-\d{2}-\d{2}/.test(val)) {
        const [y, m, d] = val.split('T')[0].split('-');
        return `${d}/${m}/${y}`;
    }
    return val;
}

// ─────────────────────────────────────────────
// SINCRONIZACIÓN DE ESTADOS DE CONCILIACIÓN EN LA GRILLA INTERNA
// ─────────────────────────────────────────────
function sincronizarEstadosConciliacion() {
    const listExp = window._comisionesInternas || [];
    const concObj = window._comisionesConciliadasObj || {};
    const dataConc = concObj.data || concObj;

    if (!dataConc || (!dataConc.conciliados && !dataConc.diferenciaComision && !dataConc.soloEnConseg && !dataConc.soloEnAseguradora)) {
        return;
    }

    const conciliados = dataConc.conciliados || [];
    const diferencias = dataConc.diferenciaComision || dataConc.diferencias || [];
    const soloConseg = dataConc.soloEnConseg || [];
    const soloAseg = dataConc.soloEnAseguradora || dataConc.soloEnAseg || [];

    const normalizeKey = (pol, rec) => {
        const p = (pol || '').toString().toUpperCase().trim();
        const r = (rec || '').toString().toUpperCase().trim();
        return `${p}__${r}`;
    };

    const concMap = new Set();
    conciliados.forEach(c => {
        if (c._id) concMap.add(c._id.toString());
        concMap.add(normalizeKey(c.poliza, c.recibo || c.aviso));
    });

    const difMap = new Set();
    diferencias.forEach(d => {
        if (d._id) difMap.add(d._id.toString());
        difMap.add(normalizeKey(d.poliza, d.recibo || d.aviso));
    });

    const soloConsegMap = new Set();
    soloConseg.forEach(s => {
        if (s._id) soloConsegMap.add(s._id.toString());
        soloConsegMap.add(normalizeKey(s.poliza, s.recibo || s.aviso));
    });

    // 1. Actualizar estadoConciliacion de los recibos esperados de Conseg
    listExp.forEach(r => {
        const idStr = r._id ? r._id.toString() : '';
        const key = normalizeKey(r.poliza, r.recibo || r.aviso);

        if (concMap.has(idStr) || concMap.has(key)) {
            r.estadoConciliacion = 'CONCILIADO';
            r.estado_conciliacion_comision = 'CONCILIADO';
            // Inyectar trazabilidad al registro interno para que el visor modal lo encuentre
            const originMatch = conciliados.find(c => (c._id && c._id.toString() === idStr) || normalizeKey(c.poliza, c.recibo || c.aviso) === key);
            if (originMatch) {
                r.archivo_conciliacion = originMatch.archivo_conciliacion;
                r.numero_linea_origen = originMatch.numero_linea_origen;
            }
        } else if (difMap.has(idStr) || difMap.has(key)) {
            r.estadoConciliacion = 'DIFERENCIA';
            r.estado_conciliacion_comision = 'DIFERENCIA';
            const originMatch = diferencias.find(d => (d._id && d._id.toString() === idStr) || normalizeKey(d.poliza, d.recibo || d.aviso) === key);
            if (originMatch) {
                r.archivo_conciliacion = originMatch.archivo_conciliacion;
                r.numero_linea_origen = originMatch.numero_linea_origen;
            }
        } else if (soloConsegMap.has(idStr) || soloConsegMap.has(key)) {
            r.estadoConciliacion = 'SOLO CONSEGUROS';
            r.estado_conciliacion_comision = 'SOLO CONSEGUROS';
        }
    });

    // 2. Integrar recibos reportados solo por la aseguradora (SOLO ASEGURADORA)
    soloAseg.forEach(sa => {
        const saDoc = sa.id_documento || sa.recibo || sa.aviso;
        const saPol = sa.numero_poliza || sa.poliza;
        const saKey = normalizeKey(saPol, saDoc);

        const yaExiste = listExp.some(r => {
            const rId = r._id ? r._id.toString() : '';
            const rKey = normalizeKey(r.poliza, r.recibo || r.aviso);
            return (sa._id && rId === sa._id.toString()) || rKey === saKey;
        });

        if (!yaExiste) {
            listExp.push({
                _id: sa._id || `SA_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
                aseguradora: sa.aseguradora || 'ASSA',
                poliza: saPol || 'S/N',
                recibo: saDoc || 'S/N',
                aviso: saDoc || 'S/N',
                fechaCobro: sa.fecha_documento || sa.fechaCobro || sa.fecha || new Date().toISOString().split('T')[0],
                estadoConciliacion: 'SOLO ASEGURADORA',
                estado_conciliacion_comision: 'SOLO ASEGURADORA',
                primaNeta: parseFloat(sa.prima_neta || sa.primaNeta || 0),
                comisionEsperada: 0,
                comisionPagada: parseFloat(sa.comision_pagada || sa.comisionPagada || 0),
                esPendienteAnterior: false,
                archivo_conciliacion: sa.archivo_conciliacion || window._archivoConciliacionActivo || null
            });
        }
    });
}

// ─────────────────────────────────────────────
// TARJETA KPI SUPERIOR FLOTANTE CON 2 LÍNEAS:
// LÍNEA 1: TOTAL CARGA GENERAL (TODAS LAS ASEGURADORAS)
// LÍNEA 2: REGISTRO DE LA ASEGURADORA SELECCIONADA EN TRABAJO
// ─────────────────────────────────────────────
function actualizarHeaderKPISuperior() {
    const listExp = window._comisionesInternas || [];
    const concData = window._comisionesConciliadasObj || {};
    const data = concData.data || concData || {};

    // ── LÍNEA 1: TOTAL GENERAL DE TODA LA CARGA ──
    const totalDocsGeneral = listExp.length;

    let sumComisionGeneral = 0;
    let cantPendGeneral = 0;
    let montoPendGeneral = 0;

    listExp.forEach(r => {
        const est = (r.estadoConciliacion || r.estado_conciliacion_comision || 'PENDIENTE').toUpperCase();

        if (est === 'SOLO ASEGURADORA' || est === 'SOLO EN ASEG') {
            sumComisionGeneral += (parseFloat(r.comisionPagada || r.comision_pagada) || 0);
        } else {
            sumComisionGeneral += (parseFloat(r.comisionEsperada || r.comision) || 0);
        }

        if (est !== 'CONCILIADO') {
            cantPendGeneral++;
            if (est === 'SOLO ASEGURADORA' || est === 'SOLO EN ASEG') {
                montoPendGeneral += (parseFloat(r.comisionPagada || r.comision_pagada) || 0);
            } else if (est === 'DIFERENCIA') {
                const diff = Math.abs((parseFloat(r.comisionPagada) || 0) - (parseFloat(r.comisionEsperada || r.comision) || 0));
                montoPendGeneral += diff;
            } else {
                montoPendGeneral += (parseFloat(r.comisionEsperada || r.comision) || 0);
            }
        }
    });

    const elTotalGen = document.getElementById('kpiTotalDocumentosComision');
    const elBadgeGen = document.getElementById('kpiPendientesBadge');

    if (elTotalGen) elTotalGen.innerText = `${totalDocsGeneral} Docs | Q ${formatMoneda(sumComisionGeneral)}`;
    if (elBadgeGen) elBadgeGen.innerHTML = `<i class="fas fa-clock me-1"></i> ${cantPendGeneral} Pend | Q ${formatMoneda(montoPendGeneral)}`;

    // ── LÍNEA 2: ASEGURADORA SELECCIONADA EN TRABAJO (AL SELECCIONAR EN NIVEL 2) ──
    let asegActiva = window._aseguradoraActivaNombre;

    // Si estamos en la vista Maestro (Nivel 1), usamos el valor del dropdown principal
    const vistaMaestro = document.getElementById('vistaMaestroAseguradoras');
    if (vistaMaestro && !vistaMaestro.classList.contains('d-none')) {
        const selectElem = document.getElementById('filtroBarraAseguradora');
        if (selectElem && selectElem.value !== 'ALL' && selectElem.value !== 'TODAS') {
            asegActiva = selectElem.options[selectElem.selectedIndex]?.text;
        } else {
            asegActiva = null; // Volver a "Todas"
        }
    }

    const isTodas = !asegActiva || asegActiva === 'ALL' || asegActiva.toLowerCase().includes('todas');

    let totalDocsAseg = totalDocsGeneral;
    let sumComisionAseg = sumComisionGeneral;
    let cantPendAseg = cantPendGeneral;
    let montoPendAseg = montoPendGeneral;

    if (!isTodas) {
        const queryAseg = asegActiva.toLowerCase().trim();
        const listAseg = listExp.filter(r => (r.aseguradora || '').toLowerCase().trim().includes(queryAseg));

        totalDocsAseg = listAseg.length;
        sumComisionAseg = 0;
        cantPendAseg = 0;
        montoPendAseg = 0;

        listAseg.forEach(r => {
            const est = (r.estadoConciliacion || r.estado_conciliacion_comision || 'PENDIENTE').toUpperCase();

            if (est === 'SOLO ASEGURADORA' || est === 'SOLO EN ASEG') {
                sumComisionAseg += (parseFloat(r.comisionPagada || r.comision_pagada) || 0);
            } else {
                sumComisionAseg += (parseFloat(r.comisionEsperada || r.comision) || 0);
            }

            if (est !== 'CONCILIADO') {
                cantPendAseg++;
                if (est === 'SOLO ASEGURADORA' || est === 'SOLO EN ASEG') {
                    montoPendAseg += (parseFloat(r.comisionPagada || r.comision_pagada) || 0);
                } else if (est === 'DIFERENCIA') {
                    const diff = Math.abs((parseFloat(r.comisionPagada) || 0) - (parseFloat(r.comisionEsperada || r.comision) || 0));
                    montoPendAseg += diff;
                } else {
                    montoPendAseg += (parseFloat(r.comisionEsperada || r.comision) || 0);
                }
            }
        });
    }

    const elLabelAseg = document.getElementById('kpiLabelAseguradoraActiva');
    const elTotalAseg = document.getElementById('kpiTotalAseguradoraActiva');
    const elBadgeAseg = document.getElementById('kpiPendientesAseguradoraActiva');

    if (elLabelAseg) elLabelAseg.innerText = isTodas ? 'Todas las Aseguradoras' : `${asegActiva} (En Trabajo)`;
    if (elTotalAseg) elTotalAseg.innerText = `${totalDocsAseg} Docs | Q ${formatMoneda(sumComisionAseg)}`;
    if (elBadgeAseg) elBadgeAseg.innerHTML = `<i class="fas fa-clock me-1"></i> ${cantPendAseg} Pend | Q ${formatMoneda(montoPendAseg)}`;
}

// ─────────────────────────────────────────────
// NIVEL 1: VISTA MAESTRO (GRILLA CONSOLIDADA POR PERÍODO Y ASEGURADORA)
// ORDENAMIENTO: 1. PERÍODO DESCENDENTE (MAYOR A MENOR) | 2. ASEGURADORA (A-Z)
// ─────────────────────────────────────────────
function pintarVistaMaestroAseguradoras() {
    const tbody = document.querySelector('#tableMaestroAseguradoras tbody');
    const tfoot = document.querySelector('#tableMaestroAseguradoras tfoot');
    if (!tbody) return;

    let listExp = window._comisionesInternas || [];
    const concData = window._comisionesConciliadasObj || {};

    // Filtrar visualmente la lista para la tabla si hay una aseguradora seleccionada
    const asegSel = document.getElementById('filtroBarraAseguradora')?.value || 'ALL';
    if (asegSel !== 'ALL' && asegSel !== 'TODAS') {
        const selectElem = document.getElementById('filtroBarraAseguradora');
        const asegTextoSel = selectElem ? (selectElem.options[selectElem.selectedIndex]?.text || '').toLowerCase() : '';
        if (asegTextoSel) {
            listExp = listExp.filter(r => (r.aseguradora || '').toLowerCase().includes(asegTextoSel));
        }
    }

    actualizarHeaderKPISuperior();

    if (!listExp || listExp.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" class="text-center text-muted py-4">
            <i class="fas fa-inbox fa-2x mb-2 text-light"></i><br>
            Aún no se han cargado datos de comisiones para el período seleccionado.<br>
            Utilice los botones superiores de carga o modifique los filtros de la barra principal.
        </td></tr>`;
        if (tfoot) tfoot.innerHTML = '';
        return;
    }

    const aseguradorasMap = {};
    const fInit = document.getElementById('filtroBarraFInit')?.value || '2026-08-01';
    const fEnd = document.getElementById('filtroBarraFEnd')?.value || '2026-08-31';

    listExp.forEach(r => {
        const asegKey = r.aseguradora || 'Todas las Aseguradoras';

        let fRef = r.fechaCobro || r.fecha || r.fechaEntrega || fInit;
        let yyyy = '2026';
        let mm = '08';
        if (typeof fRef === 'string' && fRef.length >= 7) {
            const parts = fRef.split('T')[0].split('-');
            if (parts.length >= 2) {
                yyyy = parts[0];
                mm = parts[1];
            }
        }
        const periodoSortKey = parseInt(`${yyyy}${mm}`, 10) || 202608;
        const textoPeriodo = `${formatFecha(fInit)} al ${formatFecha(fEnd)}`;

        const moneda = r.moneda || 'Q.';
        const mapKey = `${periodoSortKey}_${asegKey}_${moneda}`;

        if (!aseguradorasMap[mapKey]) {
            aseguradorasMap[mapKey] = {
                aseguradora: asegKey,
                moneda: moneda,
                aseguradoraId: r.aseguradoraId || 'ALL',
                periodo: textoPeriodo,
                periodoSortKey: periodoSortKey,
                cantDocs: 0,
                comisionEsperada: 0,
                cantConciliados: 0,
                montoConciliado: 0,
                cantPendientes: 0,
                montoPendiente: 0
            };
        }

        const aObj = aseguradorasMap[mapKey];
        aObj.cantDocs++;

        const est = (r.estadoConciliacion || r.estado_conciliacion_comision || 'PENDIENTE').toUpperCase();

        if (est === 'SOLO ASEGURADORA' || est === 'SOLO EN ASEG') {
            aObj.comisionEsperada += (parseFloat(r.comisionPagada || r.comision_pagada) || 0);
        } else {
            aObj.comisionEsperada += (parseFloat(r.comisionEsperada || r.comision) || 0);
        }

        if (['CONCILIADO', 'PAGADO', 'PAGADA'].includes(est)) {
            aObj.cantConciliados++;
            aObj.montoConciliado += (parseFloat(r.comisionPagada || r.comision_pagada) || parseFloat(r.comisionEsperada || r.comision) || 0);
        } else {
            aObj.cantPendientes++;
            if (est === 'SOLO ASEGURADORA' || est === 'SOLO EN ASEG') {
                aObj.montoPendiente += (parseFloat(r.comisionPagada || r.comision_pagada) || 0);
            } else if (est === 'DIFERENCIA') {
                const diff = Math.abs((parseFloat(r.comisionPagada) || 0) - (parseFloat(r.comisionEsperada || r.comision) || 0));
                aObj.montoPendiente += diff;
            } else {
                aObj.montoPendiente += (parseFloat(r.comisionEsperada || r.comision) || 0);
            }
        }
    });

    const listaAseg = Object.values(aseguradorasMap);

    // ORDENAMIENTO: 1. Período Descendente (mayor a menor) | 2. Aseguradora (A-Z)
    listaAseg.sort((a, b) => {
        if (b.periodoSortKey !== a.periodoSortKey) {
            return b.periodoSortKey - a.periodoSortKey;
        }
        return a.aseguradora.localeCompare(b.aseguradora);
    });

    let totDocs = 0;
    let totComisEsp = 0;
    let totConciliados = 0;
    let totMontoConc = 0;
    let totPendientes = 0;
    let totMontoPend = 0;

    tbody.innerHTML = listaAseg.map(item => {
        totDocs += item.cantDocs;
        totComisEsp += item.comisionEsperada;
        totConciliados += item.cantConciliados;
        totMontoConc += item.montoConciliado;
        totPendientes += item.cantPendientes;
        totMontoPend += item.montoPendiente;

        const sesionesGuardadas = Array.isArray(window._sesionesBDObj) ? window._sesionesBDObj : [];
        console.log("== MATCHING SESION FOR", item.aseguradora, item.aseguradoraId, "==");
        const sesion = sesionesGuardadas.find(s => {
            const sid = s.aseguradora_id ? s.aseguradora_id.toString() : '';
            const iid = item.aseguradoraId ? item.aseguradoraId.toString() : '';
            console.log("  - comparing sid:", sid, "iid:", iid);
            // Match by ID or by strict name in description if ID is missing OR force match if the ID of ASSA is 6930a16fd725b70b9d5d14ed
            if (item.aseguradora === 'ASSA' && sid === '6930a16fd725b70b9d5d14ed') return true;
            if (item.aseguradora === 'BMI' && sid === '6930a16fd725b70b9d5d1505') return true;
            if (item.aseguradora === 'ASGENERAL' && sid === '6930a16fd725b70b9d5d14da') return true;
            if (item.aseguradora === 'SEG&T' && sid === '6930a16fd725b70b9d5d14f2') return true;

            return (sid && iid && sid === iid) || (s.descripcion && s.descripcion.includes(item.aseguradora));
        });
        console.log("  - MATCH FOUND?", sesion);
        const isCerrado = sesion && sesion.estado === 'CERRADO';
        const lockIcon = isCerrado ? 'ti-lock' : 'ti-lock-open';
        const disableCierre = isCerrado ? 'disabled' : '';
        const estadoTexto = sesion ? sesion.estado : 'PROCESO';
        const estadoColor = isCerrado ? 'bg-success text-white' : 'bg-info text-dark';

        return `
        <tr>
            <td class="fw-bold text-primary fs-6">
                <i class="fas fa-building me-1 text-secondary"></i> ${item.aseguradora}
                <span class="badge rounded-pill bg-light text-secondary border ms-1 d-none" style="font-size: 0.65rem;" title="Moneda de esta carga">${item.moneda === '$.' ? 'US$' : 'GTQ'}</span>
                <span class="badge rounded-pill ${estadoColor} border ms-1 shadow-sm" style="font-size: 0.65rem;" title="Estado Comisiones">${estadoTexto}</span>
            </td>
            <td><span class="badge bg-light text-dark font-monospace"><i class="fas fa-calendar-alt me-1 text-primary"></i>${item.periodo}</span></td>
            <td class="text-center font-monospace fw-bold">${item.cantDocs} Recibos</td>
            <td class="text-end font-monospace text-success fw-bold">${item.moneda} ${formatMoneda(item.comisionEsperada)}</td>
            <td class="text-end font-monospace">
                <span class="badge bg-success text-white fw-bold px-2 py-1"><i class="fas fa-check-circle me-1"></i>${item.cantConciliados} Conc. (${item.moneda} ${formatMoneda(item.montoConciliado)})</span>
            </td>
            <td class="text-end font-monospace">
                <span class="badge bg-warning text-dark fw-bold px-2 py-1"><i class="fas fa-clock me-1"></i>${item.cantPendientes} Pend. (${item.moneda} ${formatMoneda(item.montoPendiente)})</span>
            </td>
            <td class="text-center">
                <div class="btn-group btn-group-sm shadow-sm" role="group">
                    <button class="btn btn-outline-primary px-3 action-editar-aseg" data-aseg="${item.aseguradora}" data-asegid="${item.aseguradoraId}" title="Editar Espacio de Trabajo (${item.aseguradora})" data-bs-toggle="tooltip">
                        <i class="ti ti-pencil fs-5"></i>
                    </button>
                    <button class="btn btn-outline-secondary px-3 action-reporte-aseg" data-aseg="${item.aseguradora}" data-asegid="${item.aseguradoraId}" title="Reporte Conciliación (${item.aseguradora})" data-bs-toggle="tooltip">
                        <i class="ti ti-file-download fs-5"></i>
                    </button>
                    <button class="btn btn-outline-danger px-3 action-borrar-aseg" data-aseg="${item.aseguradora}" data-asegid="${item.aseguradoraId}" title="${isCerrado ? 'No se puede anular un período cerrado' : 'Anular Carga (' + item.aseguradora + ')'}" data-bs-toggle="tooltip" ${disableCierre}>
                        <i class="ti ti-trash fs-5"></i>
                    </button>
                    <button class="btn btn-success px-3 action-finalizar-aseg" data-aseg="${item.aseguradora}" data-asegid="${item.aseguradoraId}" title="${isCerrado ? 'Período Cerrado Contablemente' : 'Cierre de Conciliación (' + item.aseguradora + ')'}" data-bs-toggle="tooltip" ${disableCierre}>
                        <i class="ti ${lockIcon} fs-5"></i>
                    </button>
                </div>
            </td>
        </tr>`;
    }).join('');

    if (tfoot) {
        tfoot.innerHTML = `
        <tr class="table-light border-top border-2 fw-bold">
            <td colspan="2" class="text-end text-dark py-2 fw-bold">TOTALES GENERALES:</td>
            <td class="text-center font-monospace text-dark py-2 fw-bold">${totDocs} Recibos</td>
            <td class="text-end font-monospace text-success py-2 fw-bold">-</td>
            <td class="text-end font-monospace text-success py-2 fw-bold">${totConciliados} Conc.</td>
            <td class="text-end font-monospace text-danger py-2 fw-bold">${totPendientes} Pend.</td>
            <td class="text-center py-2">
                <div class="btn-group btn-group-sm shadow-sm" role="group">
                    <button id="btnReporteTodoMaestro" class="btn btn-outline-secondary px-3" title="Reporte General" data-bs-toggle="tooltip"><i class="ti ti-file-download fs-5"></i></button>
                    <button id="btnBorrarTodoMaestro" class="btn btn-outline-danger px-3" title="Anular Todo" data-bs-toggle="tooltip"><i class="ti ti-trash fs-5"></i></button>
                    <button id="btnCierreTodoMaestro" class="btn btn-success px-3" title="Finalizar Todo" data-bs-toggle="tooltip"><i class="ti ti-lock-open fs-5"></i></button>
                </div>
            </td>
        </tr>`;
    }

    // Vincular Eventos de Botones por Aseguradora
    document.querySelectorAll('.action-editar-aseg').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const asegName = e.currentTarget.getAttribute('data-aseg');
            abrirDetalleAseguradora(asegName);
        });
    });

    document.querySelectorAll('.action-reporte-aseg').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const asegName = e.currentTarget.getAttribute('data-aseg');
            abrirModalReporte(asegName);
        });
    });

    document.querySelectorAll('.action-borrar-aseg').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const asegName = e.currentTarget.getAttribute('data-aseg');
            const asegId = e.currentTarget.getAttribute('data-asegid');
            ejecutarBorradoAseguradora(asegId, asegName);
        });
    });

    document.querySelectorAll('.action-finalizar-aseg').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const asegName = e.currentTarget.getAttribute('data-aseg');
            const asegId = e.currentTarget.getAttribute('data-asegid');
            ejecutarFinalizacionAseguradora(asegName, asegId);
        });
    });

    const btnReporteT = document.getElementById('btnReporteTodoMaestro');
    if (btnReporteT) btnReporteT.addEventListener('click', () => abrirModalReporte('ALL'));

    const btnBorrarT = document.getElementById('btnBorrarTodoMaestro');
    if (btnBorrarT) btnBorrarT.addEventListener('click', () => ejecutarBorradoAseguradora('ALL', 'Todas las Aseguradoras'));

    const btnCierreT = document.getElementById('btnCierreTodoMaestro');
    if (btnCierreT) btnCierreT.addEventListener('click', () => ejecutarFinalizacionAseguradora('Todas las Aseguradoras', 'ALL'));

    if (typeof window.validarEstadoCandadosGlobales === 'function') {
        window.validarEstadoCandadosGlobales();
    }
}

// ─────────────────────────────────────────────
// CONSULTA BASE DE DATOS SEGÚN LA BARRA DE FILTROS PRINCIPAL
// ─────────────────────────────────────────────
async function cargarComisionesBarra(autoLoad = false, forceFetch = false) {
    let fInitInput = document.getElementById('filtroBarraFInit');
    let fEndInput = document.getElementById('filtroBarraFEnd');

    const aseguradoraId = document.getElementById('filtroBarraAseguradora')?.value || 'ALL';
    let fInit = fInitInput?.value || '';
    let fEnd = fEndInput?.value || '';
    const btn = document.getElementById('btnMostrarInformacionBarra');

    let textoOriginal = '';
    if (btn) {
        textoOriginal = btn.innerHTML;
        btn.innerHTML = '<span class="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span> Buscando...';
        btn.disabled = true;
    }

    try {
        const formEl = document.createElement('form');
        const addInp = (n, v) => {
            const i = document.createElement('input');
            i.name = n;
            i.value = v;
            formEl.appendChild(i);
        };
        // ARQV: Forzar 'ALL' para garantizar que el frontend siempre tenga la colección global completa para los KPIs
        addInp('aseguradoraId', 'ALL');

        if (fInit) addInp('fechaInicial', fInit);
        if (fEnd) addInp('fechaFinal', fEnd);
        addInp('incluirPendientesAnteriores', 'true');
        addInp('noCrearSesion', 'true'); // IMPORTANTE: no crear sesiones fantasma solo por ver la página
        if (autoLoad || !fInit || !fEnd) {
            addInp('obtenerPeriodoMasReciente', 'true');
        }
        if (autoLoad) {
            addInp('autoLoad', 'true');
            addInp('soloCargasExistentes', 'true');
        }

        const response = await window.callFormDbAPI('getExpectedCommissions', formEl, false);

        if (!response || !response.data) {
            throw new Error(response?.message || 'Sin datos en la respuesta del servidor.');
        }

        // Si el backend retornó el período de una carga previa guardada en comisiones_conciliaciones, inicializar controles de fecha.
        // Si NO existe ninguna carga previa guardada (pReciente es null), los pickers se dejan vacíos ("").
        const pReciente = response.periodoMasReciente || (response.data && response.data.periodoMasReciente);

        const elInitInt = document.getElementById('fechaInicialInterna');
        const elEndInt = document.getElementById('fechaFinalInterna');
        const elInitIA = document.getElementById('fechaInicialIA');
        const elEndIA = document.getElementById('fechaFinalIA');

        if (pReciente && pReciente.fechaInicial && pReciente.fechaFinal) {
            if (fInitInput) fInitInput.value = pReciente.fechaInicial;
            if (fEndInput) fEndInput.value = pReciente.fechaFinal;

            if (elInitInt) elInitInt.value = pReciente.fechaInicial;
            if (elEndInt) elEndInt.value = pReciente.fechaFinal;
            if (elInitIA) elInitIA.value = pReciente.fechaInicial;
            if (elEndIA) elEndIA.value = pReciente.fechaFinal;
        } else if (autoLoad) {
            if (fInitInput) fInitInput.value = "";
            if (fEndInput) fEndInput.value = "";

            if (elInitInt) elInitInt.value = "";
            if (elEndInt) elEndInt.value = "";
            if (elInitIA) elInitIA.value = "";
            if (elEndIA) elEndIA.value = "";
        }

        let registros = [];
        if (Array.isArray(response.data)) {
            registros = response.data;
        } else if (response.data && Array.isArray(response.data.registros)) {
            registros = response.data.registros;
        } else if (response.data && Array.isArray(response.data.data)) {
            registros = response.data.data;
        }

        window._comisionesInternas = registros;

        const concGuardada = response.conciliacionGuardada || (response.data && response.data.conciliacionGuardada);
        if (concGuardada) {
            window._comisionesConciliadasObj = concGuardada;
        }
        
        const sesiones = response.sesionesBD || (response.data && response.data.sesionesBD);
        if (sesiones) {
            window._sesionesBDObj = sesiones;
        }

        sincronizarEstadosConciliacion();
        aplicarFiltroInteligente();

        if (!autoLoad && typeof window.showToast === 'function') {
            window.showToast(`${registros.length} recibos cargados exitosamente.`, 'success');
        }
    } catch (err) {
        console.error('[Comisiones] Error al consultar información de la barra:', err);
        if (!autoLoad) safeAlert('Error', err.message || 'No se pudieron consultar los recibos.', 'error');
    } finally {
        if (btn) {
            btn.innerHTML = textoOriginal;
            btn.disabled = false;
        }
    }
}

// ─────────────────────────────────────────────
// BÚSQUEDA INTELIGENTE EN TIEMPO REAL EN NIVEL 1
// ─────────────────────────────────────────────
function aplicarFiltroInteligente() {
    const registrosBase = window._comisionesInternas || [];
    const query = (document.getElementById('inputBusquedaInteligente')?.value || '').trim().toLowerCase();
    const asegSel = document.getElementById('filtroBarraAseguradora')?.value || 'ALL';

    let filtrados = registrosBase;

    if (asegSel && asegSel !== 'ALL' && asegSel !== 'TODAS') {
        const selectElem = document.getElementById('filtroBarraAseguradora');
        const asegTextoSel = selectElem ? (selectElem.options[selectElem.selectedIndex]?.text || '').toLowerCase() : '';

        filtrados = filtrados.filter(r => {
            const asegReg = (r.aseguradora || '').toLowerCase();
            return asegReg.includes(asegTextoSel) || asegTextoSel.includes(asegReg);
        });
    }

    if (query) {
        filtrados = filtrados.filter(r => {
            const pol = (r.poliza || '').toLowerCase();
            const rec = (r.recibo || r.aviso || '').toLowerCase();
            const aseg = (r.aseguradora || '').toLowerCase();
            const est = (r.estadoConciliacion || r.estado_conciliacion_comision || '').toLowerCase();

            return pol.includes(query) || rec.includes(query) || aseg.includes(query) || est.includes(query);
        });
    }

    window._comisionesInternasFiltradas = filtrados;
    pintarVistaMaestroAseguradoras();

    if (window._aseguradoraActivaNombre) {
        const asegSelCheck = document.getElementById('filtroBarraAseguradora')?.value || 'ALL';
        if (asegSelCheck === 'ALL' || asegSelCheck === 'TODAS') {
            volverAMaestro();
        } else {
            const selectElem = document.getElementById('filtroBarraAseguradora');
            const asegTextoSel = selectElem ? (selectElem.options[selectElem.selectedIndex]?.text || '') : '';
            if (asegTextoSel) {
                abrirDetalleAseguradora(asegTextoSel);
            }
        }
    }
}

// ─────────────────────────────────────────────
// NIVEL 2: VISTA DETALLE Y NAVEGACIÓN
// ─────────────────────────────────────────────
function abrirDetalleAseguradora(asegNombre) {
    window._aseguradoraActivaNombre = asegNombre;

    const selectElem = document.getElementById('filtroBarraAseguradora');
    if (selectElem) {
        for (let i = 0; i < selectElem.options.length; i++) {
            if (selectElem.options[i].text.toLowerCase() === asegNombre.toLowerCase()) {
                selectElem.selectedIndex = i;
                break;
            }
        }
    }

    const vMaestro = document.getElementById('vistaMaestroAseguradoras');
    const vDetalle = document.getElementById('vistaDetalleAseguradora');

    if (vMaestro) vMaestro.classList.add('d-none');
    if (vDetalle) vDetalle.classList.remove('d-none');

    actualizarHeaderKPISuperior();
    aplicarFiltroDetalleAseguradora(asegNombre);
}

function volverAMaestro() {
    window._aseguradoraActivaNombre = null;

    const vMaestro = document.getElementById('vistaMaestroAseguradoras');
    const vDetalle = document.getElementById('vistaDetalleAseguradora');

    if (vDetalle) vDetalle.classList.add('d-none');
    if (vMaestro) vMaestro.classList.remove('d-none');

    actualizarHeaderKPISuperior();
    pintarVistaMaestroAseguradoras();
}

function aplicarFiltroDetalleAseguradora(asegNombre) {
    sincronizarEstadosConciliacion();

    const listExp = window._comisionesInternas || [];
    const concObj = window._comisionesConciliadasObj || {};
    const isTodas = !asegNombre || asegNombre === 'ALL' || asegNombre.toLowerCase().includes('todas');
    const queryAseg = isTodas ? '' : asegNombre.toLowerCase().trim();

    // 1. Filtrar registros de comisiones esperadas para la Pestaña 1
    let filtradosExp = listExp;
    if (!isTodas) {
        filtradosExp = listExp.filter(r => (r.aseguradora || '').toLowerCase().trim().includes(queryAseg));
    }

    let cantDocs = filtradosExp.length;
    let sumComision = 0;
    let cantConciliados = 0;
    let cantPendientes = 0;
    let montoPendientes = 0;

    filtradosExp.forEach(r => {
        const cEsp = parseFloat(r.comisionEsperada || r.comision) || 0;
        sumComision += cEsp;

        const est = (r.estadoConciliacion || r.estado_conciliacion_comision || 'PENDIENTE').toUpperCase();
        if (['CONCILIADO', 'PAGADO', 'PAGADA'].includes(est)) {
            cantConciliados++;
        } else {
            cantPendientes++;
            montoPendientes += cEsp;
        }
    });

    const elAseg = document.getElementById('detNombreAseguradora');
    const elPer = document.getElementById('detTextoPeriodo');
    const elDocs = document.getElementById('detCantDocs');
    const elComis = document.getElementById('detComisionEsperada');
    const elConc = document.getElementById('detCantConciliados');
    const elPend = document.getElementById('detCantPendientes');

    const fInit = document.getElementById('filtroBarraFInit')?.value || '2026-08-01';
    const fEnd = document.getElementById('filtroBarraFEnd')?.value || '2026-08-31';

    if (elAseg) elAseg.innerText = isTodas ? 'Todas las Aseguradoras' : asegNombre;
    if (elPer) elPer.innerText = `${formatFecha(fInit)} al ${formatFecha(fEnd)}`;
    if (elDocs) elDocs.innerText = `${cantDocs} Recibos`;
    if (elComis) elComis.innerText = `-`;
    if (elConc) elConc.innerText = `${cantConciliados}`;
    if (elPend) elPend.innerText = `${cantPendientes}`;

    // Renderizar Pestaña 1: Comisiones Esperadas
    pintarTablaInterna(filtradosExp);

    // 2. Construir / Filtrar Objeto de Conciliación para la Pestaña 2 y Badges Interactivos
    let dataConc = concObj.data || concObj;
    if (!dataConc || (!dataConc.conciliados && !dataConc.diferenciaComision && !dataConc.soloEnConseg && !dataConc.soloEnAseguradora)) {
        const conciliados = [];
        const diferenciaComision = [];
        const soloEnConseg = [];
        const soloEnAseguradora = [];

        filtradosExp.forEach(r => {
            const est = (r.estadoConciliacion || r.estado_conciliacion_comision || 'PENDIENTE').toUpperCase();
            const item = {
                _id: r._id,
                poliza: r.poliza || r.numero_poliza,
                recibo: r.recibo || r.aviso || r.id_documento,
                aviso: r.aviso || r.recibo || r.id_documento,
                aseguradora: r.aseguradora,
                fechaCobro: r.fechaCobro || r.fecha_cobro,
                primaNetaEsperada: r.primaNeta || r.prima_neta,
                primaNeta: r.primaNeta || r.prima_neta,
                comisionEsperada: r.comisionEsperada || r.comision,
                comisionPagada: r.comisionPagada || r.comisionEsperada || r.comision,
                nivelMatch: r.nivelMatch || 1,
                numero_linea_origen: r.numero_linea_origen || r.numero_linea || null,
                archivo_conciliacion: r.archivo_conciliacion || r.archivoConciliacion || window._archivoConciliacionActivo
            };

            if (['CONCILIADO', 'PAGADO', 'PAGADA'].includes(est)) {
                conciliados.push(item);
            } else if (est === 'DIFERENCIA') {
                diferenciaComision.push(item);
            } else if (est === 'SOLO EN ASEG' || est === 'SOLO_ASEG' || est === 'SOLO ASEGURADORA') {
                soloEnAseguradora.push(item);
            } else {
                soloEnConseg.push(item);
            }
        });

        dataConc = {
            conciliados,
            diferenciaComision,
            soloEnConseg,
            soloEnAseguradora
        };
    } else if (!isTodas) {
        const subFilter = (arr) => (arr || []).filter(item => (item.aseguradora || '').toLowerCase().trim().includes(queryAseg));

        dataConc = {
            conciliados: subFilter(dataConc.conciliados),
            diferenciaComision: subFilter(dataConc.diferenciaComision || dataConc.diferencias),
            soloEnConseg: subFilter(dataConc.soloEnConseg),
            soloEnAseguradora: subFilter(dataConc.soloEnAseguradora || dataConc.soloEnAseg)
        };
    }

    // Renderizar Pestaña 2 y Badges por Color
    pintarResultadosConciliacion(dataConc);
}

// ─────────────────────────────────────────────
// ACCIONES DE BORRADO Y FINALIZACIÓN POR ASEGURADORA
// ─────────────────────────────────────────────
async function ejecutarBorradoAseguradora(asegId, asegNombre, fechaIni = null, fechaFin = null) {
    const isTodas = !asegId || asegId === 'ALL' || asegId.toLowerCase().includes('todas');
    const fInit = fechaIni || document.getElementById('filtroBarraFInit')?.value || '2026-08-01';
    const fEnd = fechaFin || document.getElementById('filtroBarraFEnd')?.value || '2026-08-31';

    const msgAseg = isTodas ? '<b>TODAS LAS ASEGURADORAS</b>' : `la aseguradora <b>${asegNombre}</b>`;

    const ok = await safeConfirm(
        '¿Anular Carga de Comisiones?',
        `Se ANULARÁ la carga interna y sus detalles para ${msgAseg} en el período del <b>${formatFecha(fInit)} al ${formatFecha(fEnd)}</b>.<br><br>Los archivos físicos quedarán intactos. Deberá volver a ejecutar <b>"Cargar Comisiones (Interno)"</b> para generar una nueva carga.<br><br>¿Desea continuar?`
    );

    if (!ok) return;

    const formReset = document.createElement('form');
    const addInpR = (n, v) => {
        const i = document.createElement('input');
        i.name = n;
        i.value = v;
        formReset.appendChild(i);
    };
    addInpR('aseguradoraId', isTodas ? 'ALL' : asegId);
    addInpR('fechaInicial', fInit);
    addInpR('fechaFinal', fEnd);

    try {
        const result = await window.callFormDbAPI('resetConciliacion', formReset, false);
        if (result && result.success === false) {
            throw new Error(result.message || 'Error en el servidor al intentar borrar.');
        }
    } catch (e) {
        console.error('Error al resetear conciliación:', e);
        safeAlert('Error de Servidor', 'No se pudo completar el borrado en la base de datos: ' + e.message, 'error');
        return; // Detener ejecución para que la interfaz NO diga que fue un éxito
    }

    // Reiniciar variables globales de conciliación IA
    window._comisionesIA = null;
    window._comisionesConciliadasObj = null;
    window._archivoConciliacionActivo = null;

    // Limpiar completamente la tabla para mostrar una "mesa limpia" como espera el usuario
    window._comisionesInternas = [];
    const tableBody = document.getElementById('tbodyAseguradorasResumen');
    if (tableBody) tableBody.innerHTML = '<tr><td colspan="7" class="text-center text-muted py-4"><i class="fas fa-info-circle me-2"></i>No hay cargas activas para este período. Presione "Cargar Comisiones (Interno)" para comenzar.</td></tr>';

    if (window._aseguradoraActivaNombre === asegNombre || window._aseguradoraActivaId === asegId) {
        volverAMaestro();
    } else {
        pintarVistaMaestroAseguradoras();
    }

    safeAlert('Carga Anulada', `La carga de ${msgAseg} fue anulada exitosamente. Para continuar, presione <b>"Cargar Comisiones (Interno)"</b> para generar una nueva carga del período.`, 'success');
}

async function ejecutarFinalizacionAseguradora(asegNombre, asegId) {
    const isTodas = !asegId || asegId === 'ALL' || asegId === 'Todas las Aseguradoras';
    const labelAseg = isTodas ? 'Todas las Aseguradoras' : asegNombre;

    const ok = await safeConfirm(
        '¿Cerrar Contablemente?',
        `Se procederá a realizar el cierre contable definitivo para <b>${labelAseg}</b>.<br><br>Esta acción sellará la sesión, absorberá las diferencias por tolerancia y actualizará los saldos de las facturas. <b>NO es reversible</b>.<br><br>¿Desea continuar?`,
        'warning',
        'Sí, Cerrar',
        'Cancelar'
    );
    if (!ok) return;

    // Llamada al backend (Req. 6)
    const fInit = document.getElementById('filtroBarraFInit')?.value || '';
    const fEnd = document.getElementById('filtroBarraFEnd')?.value || '';
    
    const formEl = document.createElement('form');
    const addInp = (n, v) => {
        const i = document.createElement('input');
        i.name = n;
        i.value = v;
        formEl.appendChild(i);
    };
    addInp('aseguradoraId', isTodas ? 'ALL' : asegId);
    if (fInit) addInp('fechaInicial', fInit);
    if (fEnd) addInp('fechaFinal', fEnd);

    // Muestra alerta de progreso
    if (typeof window.showToast === 'function') window.showToast(`Ejecutando cierre para ${labelAseg}...`, 'info');

    try {
        const response = await window.callFormDbAPI('cierreConciliacion', formEl, false);
        if (response && response.success === false) {
            throw new Error(response.message || 'Error al ejecutar el cierre contable.');
        }
        
        await safeAlert('Cierre Exitoso', response.message || `El cierre contable para ${labelAseg} finalizó correctamente.`, 'success');
        
        // Bloqueo de candados y UI
        if (isTodas) {
            document.querySelectorAll('.action-finalizar-aseg i.ti-lock-open').forEach(i => {
                i.classList.remove('ti-lock-open');
                i.classList.add('ti-lock');
                i.parentElement.classList.replace('btn-success', 'btn-secondary');
                i.parentElement.disabled = true;
            });
            document.querySelectorAll('.action-borrar-aseg').forEach(btn => btn.disabled = true);
            const btnTodo = document.querySelector('#btnCierreTodoMaestro i');
            if (btnTodo) {
                btnTodo.classList.remove('ti-lock-open');
                btnTodo.classList.add('ti-lock');
                btnTodo.parentElement.classList.replace('btn-success', 'btn-secondary');
                btnTodo.parentElement.disabled = true;
            }
            const btnBorrarT = document.getElementById('btnBorrarTodoMaestro');
            if(btnBorrarT) btnBorrarT.disabled = true;
        } else {
            document.querySelectorAll(`.action-finalizar-aseg[data-aseg="${asegNombre}"] i.ti-lock-open`).forEach(i => {
                i.classList.remove('ti-lock-open');
                i.classList.add('ti-lock');
                i.parentElement.classList.replace('btn-success', 'btn-secondary');
                i.parentElement.disabled = true;
            });
            document.querySelectorAll(`.action-borrar-aseg[data-aseg="${asegNombre}"]`).forEach(btn => btn.disabled = true);
        }
        
        if (typeof window.validarEstadoCandadosGlobales === 'function') {
            window.validarEstadoCandadosGlobales();
        }

        // Recargar datos suavemente
        await cargarComisionesBarra(false, true);

    } catch(err) {
        console.error('Error en cierre:', err);
        safeAlert('Error de Servidor', err.message || 'Hubo un error al ejecutar el cierre contable.', 'error');
    }
}

// ─────────────────────────────────────────────
// PINTADO DE TABLA INTERNA Y RESULTADOS DE CONCILIACIÓN
// ─────────────────────────────────────────────
function pintarTablaInterna(registros) {
    const tbody = document.querySelector('#tableInterno tbody');
    const tfoot = document.querySelector('#tableInterno tfoot');
    if (!tbody) return;

    if (!registros || registros.length === 0) {
        tbody.innerHTML = `<tr><td colspan="9" class="text-center text-muted py-4"><i class="fas fa-info-circle fa-2x mb-2 text-light"></i><br>No hay registros para mostrar.</td></tr>`;
        if (tfoot) tfoot.innerHTML = '';
        return;
    }

    let totPrima = 0;
    let totComision = 0;

    tbody.innerHTML = registros.map(r => {
        const pNeta = parseFloat(r.primaNeta || r.prima_neta) || 0;
        const cEsp = parseFloat(r.comisionEsperada || r.comision) || 0;
        totPrima += pNeta;
        totComision += cEsp;

        const est = (r.estadoConciliacion || r.estado_conciliacion_comision || 'PENDIENTE').toUpperCase();
        let badgeEst = `<span class="badge bg-warning text-dark fw-bold"><i class="fas fa-clock me-1"></i>PENDIENTE</span>`;
        if (['CONCILIADO', 'PAGADO', 'PAGADA'].includes(est)) {
            badgeEst = `<span class="badge bg-success text-white fw-bold"><i class="fas fa-check-circle me-1"></i>CONCILIADO</span>`;
        } else if (est === 'DIFERENCIA') {
            badgeEst = `<span class="badge bg-warning text-dark fw-bold"><i class="fas fa-exclamation-triangle me-1"></i>DIFERENCIA</span>`;
        } else if (est.includes('CONSEG') || est === 'SOLO EN CONSEG' || est === 'SOLO CONSEGUROS') {
            badgeEst = `<span class="badge bg-danger text-white fw-bold"><i class="fas fa-times-circle me-1"></i>SOLO ${(window._empresaActivaComisiones?.nombre_corto || 'CONSEGUROS').toUpperCase()}</span>`;
        } else if (est.includes('ASEG') || est === 'SOLO EN ASEG' || est === 'SOLO ASEGURADORA') {
            badgeEst = `<span class="badge text-white fw-bold" style="background-color: #6f42c1 !important;"><i class="fas fa-building me-1"></i>SOLO ASEGURADORA</span>`;
        }

        const isAnt = r.esPendienteAnterior || r.pendienteAnterior;
        let badgeOrigen = isAnt
            ? `<span class="badge text-dark fw-bold" style="background-color: #ffe8cc !important; color: #d97706 !important; border: 1px solid #f59e0b;"><i class="fas fa-history me-1"></i>ANTERIOR</span>`
            : `<span class="badge text-dark fw-bold" style="background-color: #e0f2fe !important; color: #0369a1 !important; border: 1px solid #0284c7;"><i class="fas fa-calendar-check me-1"></i>ACTUAL</span>`;

        const jsonStr = encodeURIComponent(JSON.stringify(r));

        return `
        <tr class="fila-registro-comision" data-item="${jsonStr}">
            <td class="fw-bold text-primary"><i class="fas fa-building me-1 text-secondary"></i>${r.aseguradora || 'ASSA'}</td>
            <td><b>${r.poliza || r.numero_poliza || '—'}</b></td>
            <td><code>${r.recibo || r.aviso || r.id_documento || '—'}</code></td>
            <td><span class="badge bg-light text-dark font-monospace">${formatFecha(r.fechaEmision || r.fecha_factura || r.fecha_emision || r.fechaCobro)}</span></td>
            <td>${formatFecha(r.fechaCobro || r.fecha_cobro)}</td>
            <td>${badgeOrigen}</td>
            <td>${badgeEst}</td>
            <td class="text-end font-monospace">${r.moneda || 'Q.'} ${formatMoneda(pNeta)}</td>
            <td class="text-end font-monospace text-success fw-bold">${r.moneda || 'Q.'} ${formatMoneda(cEsp)}</td>
        </tr>`;
    }).join('');

    if (tfoot) {
        tfoot.innerHTML = `
        <tr class="table-light border-top border-2 fw-bold">
            <td colspan="7" class="text-end text-dark py-2">TOTALES ESPERADOS:</td>
            <td class="text-end font-monospace text-dark py-2">-</td>
            <td class="text-end font-monospace text-success py-2">-</td>
        </tr>`;
    }

    bindTablaDobleClicListeners();
}

function actualizarBarraResumenBadges(resultado) {
    const res = resultado.resumen || {};
    const data = resultado.data || resultado;

    const conciliados = res.totalConciliados !== undefined ? res.totalConciliados : (data.conciliados || []).length;
    const diferencias = res.totalDiferencias !== undefined ? res.totalDiferencias : (data.diferenciaComision || data.diferencias || []).length;
    const soloConseg = res.totalSoloConseg !== undefined ? res.totalSoloConseg : (data.soloEnConseg || []).length;
    const soloAseg = res.totalSoloAseguradora !== undefined ? res.totalSoloAseguradora : (data.soloEnAseguradora || data.soloEnAseg || []).length;

    const elCntConc = document.getElementById('cntConciliados');
    const elCntDif = document.getElementById('cntDiferencias');
    const elCntCons = document.getElementById('cntSoloConseg');
    const elCntAseg = document.getElementById('cntSoloAseg');

    if (elCntConc) elCntConc.innerText = conciliados;
    if (elCntDif) elCntDif.innerText = diferencias;
    if (elCntCons) elCntCons.innerText = soloConseg;
    if (elCntAseg) elCntAseg.innerText = soloAseg;
}

function pintarResultadosConciliacion(resultado) {
    const data = resultado.data || resultado;
    actualizarBarraResumenBadges(resultado);

    // Bloque 1: En Ambos Reportes (Conciliados)
    const tbodyAmbos = document.querySelector('#tableAmbos tbody');
    if (tbodyAmbos) {
        const conciliados = data.conciliados || [];
        if (conciliados.length === 0) {
            tbodyAmbos.innerHTML = `<tr><td colspan="9" class="text-center text-muted py-3">Sin registros conciliados.</td></tr>`;
        } else {
            tbodyAmbos.innerHTML = conciliados.map(r => {
                const diff = (parseFloat(r.comisionPagada) || 0) - (parseFloat(r.comisionEsperada) || 0);
                const colorDiff = diff < 0 ? 'text-danger' : (diff > 0 ? 'text-success' : 'text-dark');
                const jsonStr = encodeURIComponent(JSON.stringify(r));
                return `
                <tr class="table-success fila-registro-comision" data-item="${jsonStr}">
                    <td><span class="badge bg-success me-1"><i class="fas fa-check me-1"></i>Nivel ${r.nivelMatch || 1}</span> ${r.aseguradora || 'ASSA'}</td>
                    <td><b>${r.poliza || '—'}</b></td>
                    <td><code>${r.aviso || r.recibo || '—'}</code></td>
                    <td class="text-end font-monospace">${r.moneda || 'Q.'} ${formatMoneda(r.primaNetaEsperada || r.primaNeta)}</td>
                    <td class="text-end font-monospace">${r.moneda || 'Q.'} ${formatMoneda(r.primaNetaAseguradora || r.primaNeta)}</td>
                    <td class="text-end font-monospace ${r.diferenciaCentavosPrima < 0 ? 'text-danger' : (r.diferenciaCentavosPrima > 0 ? 'text-success' : '')}">${r.diferenciaCentavosPrima >= 0 && r.diferenciaCentavosPrima !== undefined ? '+' : ''}${r.moneda || 'Q.'} ${formatMoneda(r.diferenciaCentavosPrima || 0)}</td>
                    <td class="text-end font-monospace">${r.moneda || 'Q.'} ${formatMoneda(r.comisionEsperada)}</td>
                    <td class="text-end font-monospace text-success fw-bold">${r.moneda || 'Q.'} ${formatMoneda(r.comisionPagada)}</td>
                    <td class="text-end font-monospace fw-bold ${colorDiff}">${diff >= 0 ? '+' : (diff < 0 ? '' : '')}${r.moneda || 'Q.'} ${formatMoneda(diff)}</td>
                </tr>`;
            }).join('');
        }
    }

    // Bloque 2: Diferencia en Comisión
    const tbodyDif = document.querySelector('#tableDiferencia tbody');
    if (tbodyDif) {
        const diferencias = data.diferenciaComision || data.diferencias || [];
        if (diferencias.length === 0) {
            tbodyDif.innerHTML = `<tr><td colspan="9" class="text-center text-muted py-3">Sin diferencias detectadas.</td></tr>`;
        } else {
            tbodyDif.innerHTML = diferencias.map(r => {
                const diff = (parseFloat(r.comisionPagada) || 0) - (parseFloat(r.comisionEsperada) || 0);
                const colorDiff = diff < 0 ? 'text-danger' : 'text-success';
                const jsonStr = encodeURIComponent(JSON.stringify(r));
                return `
                <tr class="table-warning fila-registro-comision" data-item="${jsonStr}">
                    <td>${r.aseguradora || 'ASSA'}</td>
                    <td><b>${r.poliza || '—'}</b></td>
                    <td><code>${r.aviso || r.recibo || '—'}</code></td>
                    <td class="text-end font-monospace">${r.moneda || 'Q.'} ${formatMoneda(r.primaNetaEsperada || r.primaNeta)}</td>
                    <td class="text-end font-monospace">${r.moneda || 'Q.'} ${formatMoneda(r.primaNetaAseguradora || r.primaNeta)}</td>
                    <td class="text-end font-monospace fw-bold ${r.diferenciaCentavosPrima < 0 ? 'text-danger' : (r.diferenciaCentavosPrima > 0 ? 'text-success' : '')}">${r.diferenciaCentavosPrima >= 0 && r.diferenciaCentavosPrima !== undefined ? '+' : ''}${r.moneda || 'Q.'} ${formatMoneda(r.diferenciaCentavosPrima || 0)}</td>
                    <td class="text-end font-monospace">${r.moneda || 'Q.'} ${formatMoneda(r.comisionEsperada)}</td>
                    <td class="text-end font-monospace">${r.moneda || 'Q.'} ${formatMoneda(r.comisionPagada)}</td>
                    <td class="text-end font-monospace fw-bold ${colorDiff}">${diff >= 0 ? '+' : ''}${r.moneda || 'Q.'} ${formatMoneda(diff)}</td>
                </tr>`;
            }).join('');
        }
    }

    // Bloque 3: Solo en Conseg / No Encontrado
    const tbodyConseg = document.querySelector('#tableSoloConseg tbody');
    if (tbodyConseg) {
        const soloConseg = data.soloEnConseg || [];
        if (soloConseg.length === 0) {
            tbodyConseg.innerHTML = `<tr><td colspan="9" class="text-center text-muted py-3">Sin registros solo en ${window._empresaActivaComisiones?.nombre_corto || 'Conseguros'}.</td></tr>`;
        } else {
            tbodyConseg.innerHTML = soloConseg.map(r => {
                const jsonStr = encodeURIComponent(JSON.stringify(r));
                const diff = 0 - (parseFloat(r.comisionEsperada) || 0);
                return `
                <tr class="table-danger fila-registro-comision" data-item="${jsonStr}">
                    <td>${r.aseguradora || 'ASSA'}</td>
                    <td><b>${r.poliza || '—'}</b></td>
                    <td><code>${r.aviso || r.recibo || '—'}</code></td>
                    <td class="text-end font-monospace">${r.moneda || 'Q.'} ${formatMoneda(r.primaNetaEsperada || r.primaNeta)}</td>
                    <td class="text-end font-monospace">${r.moneda || 'Q.'} 0.00</td>
                    <td class="text-end font-monospace text-danger fw-bold">-${r.moneda || 'Q.'} ${formatMoneda(r.primaNetaEsperada || r.primaNeta)}</td>
                    <td class="text-end font-monospace">${r.moneda || 'Q.'} ${formatMoneda(r.comisionEsperada)}</td>
                    <td class="text-end font-monospace">${r.moneda || 'Q.'} 0.00</td>
                    <td class="text-end font-monospace text-danger fw-bold">-${r.moneda || 'Q.'} ${formatMoneda(Math.abs(diff))}</td>
                </tr>`;
            }).join('');
        }
    }

    // Bloque 4: Solo en Aseguradora (SOLO EN ASEG)
    const tbodyAseg = document.querySelector('#tableSoloAseg tbody');
    if (tbodyAseg) {
        const soloAseg = data.soloEnAseguradora || data.soloEnAseg || [];
        if (soloAseg.length === 0) {
            tbodyAseg.innerHTML = `<tr><td colspan="9" class="text-center text-muted py-3">Sin registros solo en aseguradora.</td></tr>`;
        } else {
            tbodyAseg.innerHTML = soloAseg.map(r => {
                const jsonStr = encodeURIComponent(JSON.stringify(r));
                const diff = (parseFloat(r.comision_pagada || r.comisionPagada) || 0) - 0;
                return `
                <tr style="background-color: #f3ebf9;" class="fila-registro-comision" data-item="${jsonStr}">
                    <td>${r.aseguradora || 'ASSA'}</td>
                    <td><b>${r.numero_poliza || r.poliza || '—'}</b></td>
                    <td><code>${r.id_documento || r.aviso || r.recibo || '—'}</code></td>
                    <td class="text-end font-monospace">${r.moneda || 'Q.'} 0.00</td>
                    <td class="text-end font-monospace">${r.moneda || 'Q.'} ${formatMoneda(r.prima_neta || r.primaNeta)}</td>
                    <td class="text-end font-monospace text-success fw-bold">+${r.moneda || 'Q.'} ${formatMoneda(r.prima_neta || r.primaNeta)}</td>
                    <td class="text-end font-monospace">${r.moneda || 'Q.'} 0.00</td>
                    <td class="text-end font-monospace fw-bold" style="color:#6f42c1;">${r.moneda || 'Q.'} ${formatMoneda(r.comision_pagada || r.comisionPagada)}</td>
                    <td class="text-end font-monospace text-success fw-bold">+${r.moneda || 'Q.'} ${formatMoneda(diff)}</td>
                </tr>`;
            }).join('');
        }
    }

    bindTablaDobleClicListeners();
}

// ─────────────────────────────────────────────
// VISOR DE ARCHIVO DE CONCILIACIÓN (DOBLE CLIC EN REGISTROS)
// ─────────────────────────────────────────────
window.descargarArchivoSilencioso = function (url, nombre) {
    const a = document.createElement('a');
    a.href = url;
    a.download = nombre || 'documento_conciliacion';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
};
function abrirModalVisorArchivo(itemData = null) {
    let fileMeta = itemData?.archivo_origen_obj || itemData?.archivo_conciliacion || itemData?.archivoConciliacion || window._archivoConciliacionActivo || window._comisionesConciliadasObj?.archivo_conciliacion || window._comisionesConciliadasObj?.data?.archivo_conciliacion || window._comisionesConciliadasObj?.conciliacionGuardada?.archivo_conciliacion;

    const aseg = window._aseguradoraActivaNombre || 'Aseguradora Actual';

    if (!fileMeta && window._aseguradoraActivaNombre && window._aseguradoraActivaNombre !== 'ALL' && window._comisionesInternas) {
        const queryAseg = window._aseguradoraActivaNombre.toLowerCase().trim();
        const found = window._comisionesInternas.find(r =>
            (r.aseguradora || '').toLowerCase().trim().includes(queryAseg) &&
            (r.archivo_conciliacion || r.archivoConciliacion)
        );
        if (found) {
            fileMeta = found.archivo_conciliacion || found.archivoConciliacion;
        }
    }

    if (!fileMeta) {
        safeAlert(
            'Documentos Digitales',
            `No hay documentos digitales de aseguradora adjuntos para mostrar en este momento. Por favor procese la conciliación con IA primero.`,
            'info'
        );
        return;
    }

    const fecha = formatFecha(fileMeta.fechaCarga || fileMeta.fecha_carga || new Date());

    let subidoPorNombre = 'Usuario Administrativo';
    try {
        const t = localStorage.getItem('consultores_token') || localStorage.getItem('token');
        if (t) {
            const p = JSON.parse(atob(t.split('.')[1]));
            subidoPorNombre = p.nombre || p.name || p.username || subidoPorNombre;
        }
    } catch (e) { }
    const subidoPor = fileMeta.usuarioNombre || fileMeta.subidoPorNombre || subidoPorNombre;
    const numLinea = itemData?.numero_linea_origen || itemData?.numero_linea || fileMeta?.numero_linea_origen || null;

    const modalEl = document.getElementById('modalVisorArchivoConciliacion');
    if (!modalEl) {
        console.error('El modal Bootstrap modalVisorArchivoConciliacion no existe en el DOM.');
        return;
    }

    const badgeLinea = document.getElementById('visorBadgeNumeroLinea');
    const contenedorAlertaLinea = document.getElementById('visorContenedorAlertaLinea');

    if (badgeLinea) {
        const est = (itemData?.estadoConciliacion || itemData?.estado_conciliacion_comision || '').toUpperCase();
        const noProvieneDeArchivo = est.includes('CONSEG') || est === 'PENDIENTE';

        if (numLinea && !noProvieneDeArchivo) {
            badgeLinea.innerHTML = `<i class="fas fa-map-marker-alt me-1"></i> Fila Origen: Línea ${numLinea}`;
            badgeLinea.className = 'badge bg-danger text-white fs-7 shadow-sm py-2 px-3';

            if (contenedorAlertaLinea) {
                const elTextoAlerta = document.getElementById('visorTextoAlertaLinea');
                if (elTextoAlerta) {
                    const asegText = itemData?.aseguradora || 'Aseguradora';
                    const polText = itemData?.poliza || itemData?.numero_poliza || 'Póliza';
                    const recText = itemData?.recibo || itemData?.aviso || itemData?.id_documento || 'Recibo';

                    const fileNameToDisplay = fileMeta.nombreNormalizado || fileMeta.nombreOriginal || 'adjunto';
                    elTextoAlerta.innerHTML = `Este registro (<b>${asegText} - ${polText} - ${recText}</b>) fue conciliado exitosamente con la <strong>Línea ${numLinea}</strong> del archivo <strong>${fileNameToDisplay}</strong>.`;
                }
                contenedorAlertaLinea.classList.remove('d-none');
            }
        } else if (noProvieneDeArchivo) {
            badgeLinea.innerHTML = `<i class="fas fa-database me-1"></i> Registro Interno`;
            badgeLinea.className = 'badge bg-secondary text-white fs-7 shadow-sm py-2 px-3';

            if (contenedorAlertaLinea) {
                const elTextoAlerta = document.getElementById('visorTextoAlertaLinea');
                if (elTextoAlerta) {
                    const asegText = itemData?.aseguradora || 'Aseguradora';
                    const polText = itemData?.poliza || itemData?.numero_poliza || 'Póliza';
                    const recText = itemData?.recibo || itemData?.aviso || itemData?.id_documento || 'Recibo';

                    elTextoAlerta.innerHTML = `Este registro (<b>${asegText} - ${polText} - ${recText}</b>) reside en la base de datos interna pero <strong>aún no ha sido reportado</strong> por ningún archivo de la aseguradora.`;
                }
                contenedorAlertaLinea.classList.remove('d-none');
            }
        } else {
            badgeLinea.innerHTML = `<i class="fas fa-globe me-1"></i> Vista General de Carga`;
            badgeLinea.className = 'badge bg-primary text-white fs-7 shadow-sm py-2 px-3';
            if (contenedorAlertaLinea) contenedorAlertaLinea.classList.add('d-none');
        }
    }

    const elSubidoPor = document.getElementById('visorSubidoPor');
    const elFecha = document.getElementById('visorFechaCarga');
    if (elSubidoPor) elSubidoPor.innerText = subidoPor;
    if (elFecha) elFecha.innerText = fecha;

    const containerArchivos = document.getElementById('visorListaArchivosContainer');
    if (containerArchivos) {
        let htmlArchivos = '';

        if (fileMeta.nombreNormalizado && fileMeta.relPathNormalizado) {
            htmlArchivos += `
                <tr class="border-bottom border-light">
                    <td style="width: 45px;"><i class="fas fa-table fs-3 text-success"></i></td>
                    <td>
                        <h6 class="mb-0 fw-bold text-dark">Matriz Normalizada Consolidada</h6>
                        <small class="text-muted d-block">${fileMeta.nombreNormalizado}</small>
                    </td>
                    <td class="text-end">
                        <a href="${fileMeta.relPathNormalizado || '#'}" target="_blank" class="btn btn-sm btn-primary fw-bold rounded-pill px-3 shadow-sm me-2">
                            <i class="ti ti-eye me-1"></i> Ver
                        </a>
                        <a href="${fileMeta.relPathNormalizado || '#'}" download="${fileMeta.nombreNormalizado}" class="btn btn-sm btn-outline-success fw-bold rounded-pill px-3 shadow-sm">
                            <i class="ti ti-download me-1"></i> Descargar
                        </a>
                    </td>
                </tr>
            `;
        }

        let originales = [];
        if (itemData?.archivo_origen_obj) {
            originales.push(itemData.archivo_origen_obj);
        } else if (fileMeta.archivosOrigen && Array.isArray(fileMeta.archivosOrigen)) {
            originales = fileMeta.archivosOrigen;
        } else if (fileMeta.archivosMultiples && Array.isArray(fileMeta.archivosMultiples)) {
            originales = fileMeta.archivosMultiples;
        } else if (fileMeta.nombreOriginal) {
            originales.push(fileMeta);
        }

        originales.forEach((orig, idx) => {
            const isPdf = (orig.nombreOriginal || orig.nombre || '').toLowerCase().endsWith('.pdf');
            const icon = isPdf ? 'fa-file-pdf text-danger' : 'fa-file-excel text-success';
            const name = orig.nombreOriginal || orig.nombre || `Documento_Aseguradora_${idx + 1}`;
            const url = orig.relPathOriginal || orig.relPath || orig.path || '#';

            htmlArchivos += `
                <tr class="border-bottom border-light">
                    <td style="width: 45px;"><i class="fas ${icon} fs-3"></i></td>
                    <td>
                        <h6 class="mb-0 fw-bold text-dark">Documento Original de Aseguradora</h6>
                        <small class="text-muted d-block">${name}</small>
                    </td>
                    <td class="text-end">
                        <a href="${url}" target="_blank" class="btn btn-sm btn-primary fw-bold rounded-pill px-3 shadow-sm me-2">
                            <i class="ti ti-eye me-1"></i> Ver
                        </a>
                        <a href="${url}" download="${name}" class="btn btn-sm btn-outline-secondary fw-bold rounded-pill px-3 shadow-sm">
                            <i class="ti ti-download me-1"></i> Descargar
                        </a>
                    </td>
                </tr>
            `;
        });

        if (htmlArchivos === '') {
            htmlArchivos = '<tr><td colspan="3" class="text-center text-muted">No se encontraron archivos en este registro.</td></tr>';
        }

        containerArchivos.innerHTML = htmlArchivos;
    }

    const bsModal = new bootstrap.Modal(modalEl);
    bsModal.show();
}

async function handleRowDblClick(e) {
    const tr = e.currentTarget;
    const rawData = tr.getAttribute('data-item');
    let itemData = null;
    if (rawData) {
        try { itemData = JSON.parse(decodeURIComponent(rawData)); } catch (err) { }
    }

    const est = (itemData?.estado || itemData?.estadoConciliacion || itemData?.estado_conciliacion_comision || '').toUpperCase();
    const esSoloConseguros = est.includes('CONSEG') || est === 'PENDIENTE';

    if (esSoloConseguros) {
        safeAlert(
            'Visor de Auditoría de Conciliación',
            `Este documento no está incluido en la matriz de la conciliación por estar solo en ${window._empresaActivaComisiones?.nombre_corto || 'Conseguros'}.`,
            'info'
        );
        return;
    }

    const fileMeta = itemData?.archivo_conciliacion || itemData?.archivoConciliacion || window._archivoConciliacionActivo || window._comisionesConciliadasObj?.archivo_conciliacion || window._comisionesConciliadasObj?.data?.archivo_conciliacion || window._comisionesConciliadasObj?.conciliacionGuardada?.archivo_conciliacion;

    if (fileMeta) {
        const nombreOrig = fileMeta?.nombreOriginal || fileMeta?.nombre_original || fileMeta?.nombre || 'Documento_Original';
        const nombreNorm = fileMeta?.nombreNormalizado || fileMeta?.nombre_normalizado || `Matriz_Normalizada`;
        const numLinea = itemData?.numero_linea_origen || itemData?.numero_linea || fileMeta?.numero_linea_origen || 'No especificada';

        abrirModalVisorArchivo(itemData);
    } else {
        safeAlert(
            'Visor de Auditoría de Conciliación',
            `No hay un archivo físico vinculado a este registro.`,
            'info'
        );
    }
}

function bindTablaDobleClicListeners() {
    const selectorTablas = '#tableAmbos tbody tr, #tableDiferencia tbody tr, #tableSoloConseg tbody tr, #tableSoloAseg tbody tr, #tableInterno tbody tr';
    document.querySelectorAll(selectorTablas).forEach(tr => {
        tr.style.cursor = 'pointer';
        tr.title = 'Haga doble clic para visualizar el archivo de aseguradora adjunto';
        tr.removeEventListener('dblclick', handleRowDblClick);
        tr.addEventListener('dblclick', handleRowDblClick);
    });
}

// ─────────────────────────────────────────────
// BÚSQUEDA INTELIGENTE REUBICADA EN NIVEL 2 (DETALLE)
// ─────────────────────────────────────────────
function aplicarFiltroInteligenteDetalle() {
    const inputVal = (document.getElementById('inputBusquedaInteligenteDetalle')?.value || '').toLowerCase().trim();
    const asegActiva = window._aseguradoraActivaNombre || 'ALL';

    const listExp = window._comisionesInternas || [];
    const isTodas = !asegActiva || asegActiva === 'ALL' || asegActiva.toLowerCase().includes('todas');

    let baseAseg = listExp;
    if (!isTodas) {
        const qAseg = asegActiva.toLowerCase().trim();
        baseAseg = listExp.filter(r => (r.aseguradora || '').toLowerCase().trim().includes(qAseg));
    }

    if (!inputVal) {
        aplicarFiltroDetalleAseguradora(asegActiva);
        return;
    }

    const filtradosInternos = baseAseg.filter(r => {
        const pol = (r.poliza || r.numero_poliza || '').toLowerCase();
        const rec = (r.recibo || r.aviso || r.id_documento || '').toLowerCase();
        const est = (r.estadoConciliacion || r.estado_conciliacion_comision || '').toLowerCase();
        const aseg = (r.aseguradora || '').toLowerCase();

        return pol.includes(inputVal) || rec.includes(inputVal) || est.includes(inputVal) || aseg.includes(inputVal);
    });

    pintarTablaInterna(filtradosInternos);

    if (window._comisionesConciliadasObj) {
        const orig = window._comisionesConciliadasObj.data || window._comisionesConciliadasObj;
        const subFilter = (arr) => (arr || []).filter(item => {
            const p = (item.poliza || item.numero_poliza || '').toLowerCase();
            const r = (item.aviso || item.recibo || item.id_documento || '').toLowerCase();
            const a = (item.aseguradora || '').toLowerCase();
            return p.includes(inputVal) || r.includes(inputVal) || a.includes(inputVal);
        });

        const subObj = {
            conciliados: subFilter(orig.conciliados),
            diferenciaComision: subFilter(orig.diferenciaComision || orig.diferencias),
            soloEnConseg: subFilter(orig.soloEnConseg),
            soloEnAseguradora: subFilter(orig.soloEnAseguradora || orig.soloEnAseg)
        };

        pintarResultadosConciliacion(subObj);
    }
}

// ─────────────────────────────────────────────
// VALIDACIÓN DINÁMICA DE BOTONES (CANDADOS CERRADOS)
// ─────────────────────────────────────────────
window.validarEstadoCandadosGlobales = function() {
    const allLocks = document.querySelectorAll('.action-finalizar-aseg i');
    const openLocks = document.querySelectorAll('.action-finalizar-aseg i.ti-lock-open');
    const todasCerradas = (allLocks.length > 0 && openLocks.length === 0);
    
    // 1. Botón global de cierre maestro (Req 1)
    const btnCierreTodo = document.getElementById('btnCierreTodoMaestro');
    if (btnCierreTodo) {
        const icon = btnCierreTodo.querySelector('i');
        if (todasCerradas) {
            btnCierreTodo.disabled = true;
            btnCierreTodo.classList.replace('btn-success', 'btn-secondary');
            if (icon) {
                icon.classList.remove('ti-lock-open');
                icon.classList.add('ti-lock');
            }
        } else {
            btnCierreTodo.disabled = false;
            btnCierreTodo.classList.replace('btn-secondary', 'btn-success');
            if (icon) {
                icon.classList.remove('ti-lock');
                icon.classList.add('ti-lock-open');
            }
        }
    }

    // 2. Botones de Carga (Req 2 y 3) - SIEMPRE ACTIVOS
    // Permitimos abrir el modal siempre, para que puedan seleccionar una *nueva* aseguradora.
    // La validación de inhabilitar se hace *dentro* del modal si escogen una aseguradora cerrada.
    const btnInt = document.getElementById('btnModalInterno');
    const btnIA = document.getElementById('btnModalIA');
    const btnAcum = document.getElementById('btnCargaAcumulativaDetalle');
    
    if (btnInt) btnInt.disabled = false;
    if (btnIA) btnIA.disabled = false;
    if (btnAcum) btnAcum.disabled = false;
};

window.aplicarValidacionDinamicaModales = function() {
    function bindSelect(selectId, btnId) {
        const select = document.getElementById(selectId);
        const btn = document.getElementById(btnId);
        if (!select || !btn) return;
        
        const check = () => {
            const val = select.value;
            const text = select.options[select.selectedIndex]?.text || '';
            const isTodas = (!val || val === 'ALL' || val === 'TODAS');
            let isClosed = false;
            
            if (isTodas) {
                const openLocks = document.querySelectorAll('.action-finalizar-aseg i.ti-lock-open');
                const anyLocks = document.querySelectorAll('.action-finalizar-aseg i');
                if (anyLocks.length > 0 && openLocks.length === 0) isClosed = true;
            } else {
                const lockIcon = document.querySelector(`.action-finalizar-aseg[data-aseg="${text}"] i`);
                if (lockIcon && lockIcon.classList.contains('ti-lock')) isClosed = true;
            }
            
            btn.disabled = isClosed;
            if (isClosed) {
                btn.title = 'Aseguradora ya está cerrada en este período';
            } else {
                btn.title = '';
            }
        };

        select.addEventListener('change', check);
        // Bind to modal open to recheck on show
        const modal = select.closest('.modal');
        if (modal) {
            modal.addEventListener('shown.bs.modal', check);
        }
    }

    bindSelect('aseguradoraInterna', 'btnEjecutarInterna');
    bindSelect('aseguradoraIA', 'btnEjecutarIA');
};

// ─────────────────────────────────────────────
// CONSULTA BASE DE DATOS E INICIALIZACIÓN DE COMPONENTES
// ─────────────────────────────────────────────
function initComisionesProceso() {
    console.log('[Comisiones] Inicializando Motor de Comisiones...');
    fetch('/api/sistema/modo-visual').then(r => r.json()).then(d => { if (d && d.empresa) window._empresaActivaComisiones = d.empresa; }).catch(() => {});

    const modalInternaEl = document.getElementById('modalCargaInterna');
    const modalIAEl = document.getElementById('modalCargaIA');
    const modalInterna = modalInternaEl ? new bootstrap.Modal(modalInternaEl) : null;
    const modalIA = modalIAEl ? new bootstrap.Modal(modalIAEl) : null;

    // Listeners de la Barra Principal de Filtros
    const btnMostrarInfo = document.getElementById('btnMostrarInformacionBarra');
    if (btnMostrarInfo) {
        btnMostrarInfo.addEventListener('click', () => cargarComisionesBarra(false, true));
    }

    const inputBusquedaBarra = document.getElementById('inputBusquedaInteligente');
    if (inputBusquedaBarra) {
        inputBusquedaBarra.addEventListener('input', () => aplicarFiltroInteligente());
    }

    const selectBarraAseg = document.getElementById('filtroBarraAseguradora');
    if (selectBarraAseg) {
        selectBarraAseg.addEventListener('change', () => cargarComisionesBarra(false, true));
    }

    const fInitBarra = document.getElementById('filtroBarraFInit');
    const fEndBarra = document.getElementById('filtroBarraFEnd');
    if (fInitBarra && fEndBarra) {
        fInitBarra.addEventListener('change', () => cargarComisionesBarra(false, true));
        fEndBarra.addEventListener('change', () => cargarComisionesBarra(false, true));
    }

    // Sincronización de Fechas de Barra Principal hacia los Modales
    const sincronizarFechasModales = () => {
        const fi = document.getElementById('filtroBarraFInit')?.value || '';
        const fe = document.getElementById('filtroBarraFEnd')?.value || '';

        const fInitInt = document.getElementById('fechaInicialInterna');
        const fEndInt = document.getElementById('fechaFinalInterna');
        const fInitIA = document.getElementById('fechaInicialIA');
        const fEndIA = document.getElementById('fechaFinalIA');

        if (fInitInt) fInitInt.value = fi;
        if (fEndInt) fEndInt.value = fe;
        if (fInitIA) fInitIA.value = fi;
        if (fEndIA) fEndIA.value = fe;
    };

    // Listeners de Navegación Nivel 2 -> Nivel 1
    const btnVolver = document.getElementById('btnVolverAMaestro');
    if (btnVolver) {
        btnVolver.addEventListener('click', () => volverAMaestro());
    }

    const btnReenviar = document.getElementById('btnReenviarCorreosManual');
    if (btnReenviar) {
        btnReenviar.addEventListener('click', () => {
            if (!window._comisionesConciliadasObj) {
                Swal.fire('Atención', 'Primero debe cargar o procesar la información de una aseguradora para enviar correos.', 'warning');
                return;
            }
            if (typeof window.abrirModalEnvioDiferencias === 'function') {
                window.abrirModalEnvioDiferencias();
            } else {
                console.warn('[FASE C] La función abrirModalEnvioDiferencias no está lista.');
            }
        });
    }

    // Buscador Inteligente Reubicado en Nivel 2
    const inputBuscadorDetalle = document.getElementById('inputBusquedaInteligenteDetalle');
    if (inputBuscadorDetalle) {
        inputBuscadorDetalle.addEventListener('input', () => aplicarFiltroInteligenteDetalle());
    }

    const btnLimpiarDetalle = document.getElementById('btnLimpiarBusquedaDetalle');
    if (btnLimpiarDetalle) {
        btnLimpiarDetalle.addEventListener('click', () => {
            if (inputBuscadorDetalle) inputBuscadorDetalle.value = '';
            aplicarFiltroInteligenteDetalle();
        });
    }

    // Listeners de Badges Interáctivos por Color
    const irABloque = (targetHeadingId) => {
        const tabResultados = document.getElementById('resultados-tab');
        if (tabResultados) {
            new bootstrap.Tab(tabResultados).show();
        }
        setTimeout(() => {
            const target = document.getElementById(targetHeadingId);
            if (target) {
                target.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
        }, 200);
    };

    const bConc = document.getElementById('btnBadgeConciliados');
    if (bConc) bConc.addEventListener('click', () => irABloque('headingAmbos'));

    const bDif = document.getElementById('btnBadgeDiferencias');
    if (bDif) bDif.addEventListener('click', () => irABloque('headingDiferencias'));

    const bCons = document.getElementById('btnBadgeSoloConseg');
    if (bCons) bCons.addEventListener('click', () => irABloque('headingSoloConseg'));

    const bAseg = document.getElementById('btnBadgeSoloAseg');
    if (bAseg) bAseg.addEventListener('click', () => irABloque('headingSoloAseg'));

    const bLimpiar = document.getElementById('btnLimpiarFiltrosBadges');
    if (bLimpiar) bLimpiar.addEventListener('click', () => irABloque('contenedorResumenBadges'));

    const btnModalInterno = document.getElementById('btnModalInterno');
    if (btnModalInterno) {
        btnModalInterno.addEventListener('click', () => {
            sincronizarFechasModales();
            if (modalInterna) modalInterna.show();
        });
    }

    const btnModalIA = document.getElementById('btnModalIA');
    if (btnModalIA) {
        btnModalIA.addEventListener('click', () => {
            sincronizarFechasModales();
            window._modoAcumulativoGlobal = false;
            if (modalIA) modalIA.show();
        });
    }

    const btnCargaAcumulativaDetalle = document.getElementById('btnCargaAcumulativaDetalle');
    if (btnCargaAcumulativaDetalle) {
        btnCargaAcumulativaDetalle.addEventListener('click', () => {
            sincronizarFechasModales();
            window._modoAcumulativoGlobal = true;
            if (modalIA) modalIA.show();
        });
    }

    function mostrarModalConfirmacionCargaExistente(nombreAseg, fInit, fEnd) {
        return new Promise((resolve) => {
            const prevModal = document.getElementById('modalControlCargaExistente');
            if (prevModal) prevModal.remove();

            const modalDiv = document.createElement('div');
            modalDiv.id = 'modalControlCargaExistente';
            modalDiv.className = 'modal fade show';
            modalDiv.style.display = 'block';
            modalDiv.style.backgroundColor = 'rgba(15, 23, 42, 0.65)';
            modalDiv.style.backdropFilter = 'blur(4px)';
            modalDiv.style.zIndex = '1060';

            modalDiv.innerHTML = `
        <div class="modal-dialog modal-dialog-centered" style="max-width: 530px;">
            <div class="modal-content border-0 shadow-lg" style="border-radius: 16px; overflow: hidden;">
                <div class="modal-header bg-warning text-dark border-0 py-3 px-4">
                    <h5 class="modal-title fw-bold fs-6 d-flex align-items-center mb-0">
                        <i class="fas fa-exclamation-triangle me-2 fs-5 text-dark"></i> ¡Carga Existente Detectada!
                    </h5>
                    <button type="button" class="btn-close" id="btnCerrarModalControlX" aria-label="Close"></button>
                </div>
                <div class="modal-body p-4 text-dark fs-6" style="background-color: #ffffff;">
                    <p class="mb-3 fs-6">
                        Ya existe una carga de comisiones activa para <b>${nombreAseg}</b> en el período del <b>${formatFecha(fInit)} al ${formatFecha(fEnd)}</b>.
                    </p>
                    <div class="p-3 bg-light rounded border border-secondary border-opacity-25 mb-2" style="font-size: 0.88rem;">
                        <i class="fas fa-info-circle text-primary me-1"></i> <b>Acciones Disponibles:</b>
                        <ul class="mb-0 mt-2 ps-3 text-secondary">
                            <li class="mb-1"><b>Actualizar Carga:</b> Actualiza montos de Prima Neta, comisiones esperadas y fechas de documentos existentes e incorpora nuevos recibos.</li>
                            <li class="mb-1"><b>Anular Carga:</b> Anula la carga previa y sus detalles. Deberá volver a ejecutar "Cargar Comisiones (Interno)" para generar una nueva carga.</li>
                            <li><b>Cancelar:</b> Detiene la acción y no modifica nada.</li>
                        </ul>
                    </div>
                </div>
                <div class="modal-footer bg-light border-0 py-3 px-4 d-flex justify-content-between flex-wrap gap-2">
                    <button type="button" class="btn btn-secondary px-3 py-2 fw-bold" id="btnControlCancelar">
                        <i class="fas fa-times me-1"></i> Cancelar
                    </button>
                    <div class="d-flex gap-2">
                        <button type="button" class="btn btn-danger px-3 py-2 fw-bold" id="btnControlBorrar">
                            <i class="fas fa-ban me-1"></i> Anular Carga
                        </button>
                        <button type="button" class="btn btn-primary px-3 py-2 fw-bold" id="btnControlActualizar">
                            <i class="fas fa-sync-alt me-1"></i> Actualizar Carga
                        </button>
                    </div>
                </div>
            </div>
        </div>`;

            document.body.appendChild(modalDiv);

            const cerrar = (eleccion) => {
                modalDiv.classList.remove('show');
                modalDiv.style.display = 'none';
                modalDiv.remove();
                resolve(eleccion);
            };

            document.getElementById('btnControlActualizar').addEventListener('click', () => cerrar('ACTUALIZAR'));
            document.getElementById('btnControlBorrar').addEventListener('click', () => cerrar('BORRAR'));
            document.getElementById('btnControlCancelar').addEventListener('click', () => cerrar('CANCELAR'));
            document.getElementById('btnCerrarModalControlX').addEventListener('click', () => cerrar('CANCELAR'));
        });
    }

    // FLUJO A — Cargar Comisiones Esperadas (Interno)
    const btnEjecutarInterna = document.getElementById('btnEjecutarInterna');
    if (btnEjecutarInterna) {
        btnEjecutarInterna.addEventListener('click', async () => {
            const aseguradoraId = document.getElementById('aseguradoraInterna').value;
            const fInit = document.getElementById('fechaInicialInterna').value;
            const fEnd = document.getElementById('fechaFinalInterna').value;

            if (!fInit || !fEnd) {
                safeAlert('Atención', 'Debe seleccionar Fecha Inicial y Final.', 'warning');
                return;
            }
            if (new Date(fEnd) < new Date(fInit)) {
                safeAlert('Atención', 'La Fecha Final no puede ser anterior a la Fecha Inicial.', 'warning');
                return;
            }

            const selAsegElem = document.getElementById('aseguradoraInterna');
            const nombreAsegSel = selAsegElem ? (selAsegElem.options[selAsegElem.selectedIndex]?.text || 'Todas las Aseguradoras') : 'Todas las Aseguradoras';

            // --- VERIFICACIÓN DE CARGA EXISTENTE Y DIÁLOGO MODAL DE CONTROL (BORRAR / ACTUALIZAR / CANCELAR) ---
            let yaExisteCarga = false;
            const esTodas = (!aseguradoraId || aseguradoraId === 'ALL' || aseguradoraId === 'TODAS');

            if (window._comisionesInternas && window._comisionesInternas.length > 0) {
                if (esTodas) {
                    yaExisteCarga = true;
                } else {
                    yaExisteCarga = window._comisionesInternas.some(r => r.aseguradoraId === aseguradoraId);
                }
            }
            if (!yaExisteCarga && window._comisionesConciliadasObj && window._comisionesConciliadasObj.data) {
                if (esTodas) {
                    yaExisteCarga = true;
                } else {
                    yaExisteCarga = window._comisionesConciliadasObj.aseguradora_id === aseguradoraId;
                }
            }

            if (yaExisteCarga) {
                const eleccion = await mostrarModalConfirmacionCargaExistente(nombreAsegSel, fInit, fEnd);

                if (eleccion === 'CANCELAR') {
                    return; // Detener flujo y dejar la carga tal cual está
                }

                if (eleccion === 'BORRAR') {
                    if (modalInterna) modalInterna.hide();
                    await ejecutarBorradoAseguradora(aseguradoraId, nombreAsegSel, fInit, fEnd);
                    return;
                }

                // Si eligió 'ACTUALIZAR', conectamos al nuevo endpoint de re-conciliación en un clic
                if (eleccion === 'ACTUALIZAR') {
                    if (modalInterna) modalInterna.hide();
                    let resAct = null;
                    try {
                        await window.executeProgressOverlayComisiones(
                            "Actualizando y Re-conciliando",
                            [
                                "Restableciendo facturas...",
                                "Re-ejecutando motor actuarial con IA existente..."
                            ],
                            async (updateStep) => {
                                updateStep(0, false);
                                const formVerif = document.createElement('form');
                                const addInp = (n, v) => { const i = document.createElement('input'); i.name = n; i.value = v; formVerif.appendChild(i); };
                                addInp('aseguradoraId', aseguradoraId);
                                addInp('fechaInicial', fInit);
                                addInp('fechaFinal', fEnd);

                                resAct = await window.callFormDbAPI('actualizarConciliacion', formVerif, false);
                                updateStep(0, true);
                                updateStep(1, true);
                            }
                        );
                        // El overlay ya se cerró — ahora mostramos resultado y recargamos datos
                        if (resAct?.success || resAct?.data?.success || resAct?.status === 'success') {
                            await safeAlert('Éxito', 'La carga fue actualizada y re-conciliada con los nuevos montos.', 'success');
                            await cargarComisionesBarra(false, true);
                        } else {
                            const errMsg = resAct?.message || resAct?.data?.message || 'No se pudo actualizar.';
                            safeAlert('Error', errMsg, 'error');
                        }
                    } catch (errAct) {
                        console.error('Error al actualizar:', errAct);
                        safeAlert('Error', errAct.message || 'Error al actualizar y re-conciliar.', 'error');
                    }
                    return;
                }
            }

            if (modalInterna) modalInterna.hide();

            try {
                await window.executeProgressOverlayComisiones(
                    "Carga de Comisiones Esperadas (BD)",
                    [
                        "Consultando facturas y recibos pagados en MongoDB Atlas...",
                        "Consolidando matriz por aseguradora para el resumen maestro..."
                    ],
                    async (updateStep) => {
                        updateStep(0, false);
                        const formVerif = document.createElement('form');
                        const addInp = (n, v) => {
                            const i = document.createElement('input');
                            i.name = n;
                            i.value = v;
                            formVerif.appendChild(i);
                        };
                        addInp('aseguradoraId', aseguradoraId);
                        addInp('fechaInicial', fInit);
                        addInp('fechaFinal', fEnd);
                        addInp('incluirPendientesAnteriores', 'true');

                        const descVal = document.getElementById('descripcionCargaInterna')?.value || '';
                        if (descVal) addInp('descripcion', descVal);

                        const checkResponse = await window.callFormDbAPI('getExpectedCommissions', formVerif, false);
                        updateStep(0, true);

                        updateStep(1, false);
                        let existentes = [];
                        if (Array.isArray(checkResponse?.data)) {
                            existentes = checkResponse.data;
                        } else if (checkResponse?.data?.registros) {
                            existentes = checkResponse.data.registros;
                        } else if (checkResponse?.data?.data) {
                            existentes = checkResponse.data.data;
                        }

                        window._comisionesInternas = existentes;

                        // Sincronizar las fechas de la barra superior para que los botones de la tabla principal sepan de qué fecha estamos hablando
                        const fInitBarra = document.getElementById('filtroBarraFInit');
                        const fEndBarra = document.getElementById('filtroBarraFEnd');
                        if (fInitBarra && fInit) fInitBarra.value = fInit;
                        if (fEndBarra && fEnd) fEndBarra.value = fEnd;

                        if (checkResponse?.data?.conciliacionGuardada) {
                            window._comisionesConciliadasObj = checkResponse.data.conciliacionGuardada;
                            sincronizarEstadosConciliacion();
                        }

                        pintarVistaMaestroAseguradoras();
                        updateStep(1, true);

                        if (typeof window.showToast === 'function') {
                            window.showToast(`${existentes.length} recibos cargados/actualizados exitosamente.`, 'success');
                        } else {
                            safeAlert('Éxito', `${existentes.length} recibos actualizados en memoria.`, 'success');
                        }
                    }
                );
            } catch (errInterna) {
                console.error('Error al cargar comisiones esperadas:', errInterna);
                safeAlert('Error', errInterna.message || 'Ocurrió un error al cargar las comisiones de la base de datos.', 'error');
            }
        });
    }

    // FLUJO B — Carga Archivo Aseguradora + IA
    const btnEjecutarIA = document.getElementById('btnEjecutarIA');
    if (btnEjecutarIA) {
        btnEjecutarIA.addEventListener('click', async () => {
            const aseguradoraId = document.getElementById('aseguradoraIA').value;
            const fInit = document.getElementById('fechaInicialIA').value;
            const fEnd = document.getElementById('fechaFinalIA').value;
            const fileInput = document.getElementById('fileArchivoIA');

            if (!aseguradoraId) {
                safeAlert('Atención', 'Debe seleccionar una Aseguradora (obligatorio para el parseo IA).', 'warning');
                return;
            }
            if (!fInit || !fEnd) {
                safeAlert('Atención', 'Debe seleccionar Fecha Inicial y Final.', 'warning');
                return;
            }
            if (!fileInput || !fileInput.files.length) {
                safeAlert('Atención', 'Debe adjuntar un archivo (PDF o Excel) de la aseguradora.', 'warning');
                return;
            }

            const file = fileInput.files[0];

            if (modalIA) modalIA.hide();

            try {
                await window.executeProgressOverlayComisiones(
                    "Procesamiento con IA y Conciliación Automática",
                    [
                        `Paso 1: Consultando recibos esperados de BD ${window._empresaActivaComisiones?.nombre_corto || 'Conseguros'}...`,
                        "Paso 2: Ingesta de archivo y parseo con Gemini IA a Matriz Universal...",
                        "Paso 3: Almacenando archivo físico y auto-conciliando en 3 Niveles..."
                    ],
                    async (updateStep) => {
                        // --- PASO 1 ---
                        updateStep(0, false);
                        if (!window._comisionesInternas || window._comisionesInternas.length === 0) {
                            const formVerif = document.createElement('form');
                            const addInp = (n, v) => {
                                const i = document.createElement('input');
                                i.name = n;
                                i.value = v;
                                formVerif.appendChild(i);
                            };
                            addInp('aseguradoraId', aseguradoraId);
                            addInp('fechaInicial', fInit);
                            addInp('fechaFinal', fEnd);
                            addInp('incluirPendientesAnteriores', 'true');

                            const checkResponse = await window.callFormDbAPI('getExpectedCommissions', formVerif, false);
                            if (checkResponse?.data) {
                                let respData = checkResponse.data;
                                if (respData && !Array.isArray(respData)) {
                                    respData = respData.registros || respData.data || [];
                                }
                                window._comisionesInternas = Array.isArray(respData) ? respData : [];
                            }
                        }
                        updateStep(0, true);

                        // --- PASO 2 ---
                        updateStep(1, false);

                        const archivosArray = [];
                        for (let f = 0; f < fileInput.files.length; f++) {
                            const currentFile = fileInput.files[f];
                            const base64Content = await new Promise((resolve, reject) => {
                                const reader = new FileReader();
                                reader.onload = (e) => resolve(e.target.result.split(',')[1] || e.target.result);
                                reader.onerror = (err) => reject(err);
                                reader.readAsDataURL(currentFile);
                            });
                            archivosArray.push({
                                fileBase64: base64Content,
                                fileName: currentFile.name,
                                mimeType: currentFile.type || (currentFile.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'application/octet-stream')
                            });
                        }

                        const formIA = document.createElement('form');
                        const addInpIA = (n, v) => {
                            const i = document.createElement('input');
                            i.name = n;
                            i.value = (typeof v === 'object') ? JSON.stringify(v) : v;
                            formIA.appendChild(i);
                        };
                        const selAsegElemIA = document.getElementById('aseguradoraIA');
                        const nombreAsegSelIA = selAsegElemIA ? (selAsegElemIA.options[selAsegElemIA.selectedIndex]?.text || 'ASSA') : 'ASSA';

                        addInpIA('archivos', archivosArray);
                        addInpIA('aseguradoraId', aseguradoraId);
                        addInpIA('aseguradoraNombre', nombreAsegSelIA);
                        addInpIA('fechaInicial', fInit);
                        addInpIA('fechaFinal', fEnd);

                        if (window._modoAcumulativoGlobal) {
                            addInpIA('isAcumulativo', 'true');
                            let sesId = null;
                            if (window._comisionesConciliadasObj) {
                                sesId = window._comisionesConciliadasObj.conciliacionId || window._comisionesConciliadasObj.id || null;
                            }
                            if (sesId) {
                                addInpIA('sessionId', sesId);
                            }
                        }

                        const resIA = await window.callFormDbAPI('uploadAndParseAI', formIA, false);

                        if (!resIA || !resIA.data) {
                            throw new Error(resIA?.message || 'Error al procesar el archivo con IA.');
                        }

                        if (resIA.archivoConciliacion) {
                            window._archivoConciliacionActivo = resIA.archivoConciliacion;
                        } else if (resIA.data && resIA.data.archivoConciliacion) {
                            window._archivoConciliacionActivo = resIA.data.archivoConciliacion;
                        }

                        let rawDataIA = resIA.data;
                        if (rawDataIA && !Array.isArray(rawDataIA)) {
                            rawDataIA = rawDataIA.data || rawDataIA.registros || [];
                        }
                        const nuevosRegistrosIA = Array.isArray(rawDataIA) ? rawDataIA : [];

                        // Multi-carga acumulativa
                        if (!window._modoAcumulativoGlobal || !window._comisionesIA || window._comisionesIA.length === 0) {
                            window._comisionesIA = nuevosRegistrosIA;
                        } else {
                            const prevList = [...window._comisionesIA];
                            nuevosRegistrosIA.forEach(nuevo => {
                                const nuevoDoc = (nuevo.id_documento || '').toString().toUpperCase().trim();
                                const nuevoPol = (nuevo.numero_poliza || '').toString().toUpperCase().trim();
                                const nuevaPrima = parseFloat(nuevo.prima_neta || 0);

                                let matchIdx = -1;
                                if (nuevoDoc && nuevoDoc !== 'S/N' && nuevoDoc !== 'DESCONOCIDO') {
                                    matchIdx = prevList.findIndex(p => (p.id_documento || '').toString().toUpperCase().trim() === nuevoDoc);
                                }
                                if (matchIdx === -1 && nuevoPol && nuevoPol !== 'S/N') {
                                    matchIdx = prevList.findIndex(p => {
                                        const pPol = (p.numero_poliza || '').toString().toUpperCase().trim();
                                        const pPrima = parseFloat(p.prima_neta || 0);
                                        return pPol === nuevoPol && Math.abs(pPrima - nuevaPrima) <= 0.05;
                                    });
                                }

                                if (matchIdx !== -1) {
                                    prevList[matchIdx] = nuevo;
                                } else {
                                    prevList.push(nuevo);
                                }
                            });
                            window._comisionesIA = prevList;
                        }
                        updateStep(1, true);

                        // --- PASO 3 ---
                        updateStep(2, false);
                        const formConc = document.createElement('form');
                        const addInpConc = (n, v) => {
                            const i = document.createElement('input');
                            i.name = n;
                            i.value = (typeof v === 'object') ? JSON.stringify(v) : v;
                            formConc.appendChild(i);
                        };
                        addInpConc('expectedCommissions', window._comisionesInternas || []);
                        addInpConc('aiMatrix', window._comisionesIA || []);
                        addInpConc('aseguradoraId', aseguradoraId);
                        addInpConc('fechaInicial', fInit);
                        addInpConc('fechaFinal', fEnd);
                        if (window._archivoConciliacionActivo) {
                            addInpConc('archivoConciliacion', window._archivoConciliacionActivo);
                        }

                        const resConciliar = await window.callFormDbAPI('conciliar', formConc, false);

                        if (!resConciliar || !resConciliar.data) {
                            throw new Error(resConciliar?.message || 'Error al ejecutar la conciliación.');
                        }

                        if (resConciliar.data.success === false && resConciliar.data.message) {
                            // Revert the AI matrix if it was accumulated
                            if (window._modoAcumulativoGlobal && prevList) {
                                window._comisionesIA = prevList;
                            }
                            throw new Error(resConciliar.data.message);
                        }

                        window._comisionesConciliadasObj = resConciliar.data;
                        sincronizarEstadosConciliacion();

                        pintarVistaMaestroAseguradoras();

                        // Abrir vista detalle si hay aseguradora activa
                        const selAsegElem = document.getElementById('aseguradoraIA');
                        const nombreAsegSel = selAsegElem ? (selAsegElem.options[selAsegElem.selectedIndex]?.text || 'ASSA') : 'ASSA';
                        abrirDetalleAseguradora(nombreAsegSel);

                        // Cambiar a la pestaña de Resultados Conciliación
                        const tabResultados = document.getElementById('resultados-tab');
                        if (tabResultados) {
                            new bootstrap.Tab(tabResultados).show();
                        }

                        updateStep(2, true);

                        // FASE C: Disparar el modal de destinatarios después del flujo exitoso
                        setTimeout(() => {
                            if (typeof window.abrirModalEnvioDiferencias === 'function') {
                                window.abrirModalEnvioDiferencias();
                            }
                        }, 800);
                    }
                );
            } catch (errIA) {
                console.error('Error al procesar con IA:', errIA);
                safeAlert('Error de Conciliación', errIA.message || 'Ocurrió un error en el proceso de IA.', 'error');
            }
        });
    }

    const btnVerArchivosDetalle = document.getElementById('btnVerArchivosDigitalesDetalle');
    if (btnVerArchivosDetalle) {
        btnVerArchivosDetalle.addEventListener('click', () => {
            abrirModalVisorArchivo();
        });
    }

    // Aplicar lógica dinámica de candados en modales
    if (typeof window.aplicarValidacionDinamicaModales === 'function') {
        window.aplicarValidacionDinamicaModales();
    }

    // FASE C: Bind eventos del modal de correos
    const btnAgregarDestMan = document.getElementById('btnAgregarDestinatarioModal');
    if (btnAgregarDestMan) {
        btnAgregarDestMan.addEventListener('click', () => {
            if (typeof window.agregarDestinatarioModal === 'function') window.agregarDestinatarioModal();
        });
    }

    const chkTodos = document.getElementById('checkTodosCorreos');
    if (chkTodos) {
        chkTodos.addEventListener('change', (e) => {
            const chks = document.querySelectorAll('.chk-destinatario, .chk-destinatario-manual');
            chks.forEach(c => c.checked = e.target.checked);
        });
    }

    const btnProcEnvio = document.getElementById('btnProcesarEnvioCorreos');
    if (btnProcEnvio) {
        btnProcEnvio.addEventListener('click', () => {
            if (typeof window.procesarEnvioCorreosQA === 'function') window.procesarEnvioCorreosQA();
        });
    }

    // Consulta automática inicial al ingresar a la pantalla
    cargarComisionesBarra(true, true);
}

function abrirModalReporte(asegNombre) {
    const isTodas = asegNombre === 'ALL';
    const titulo = isTodas ? 'Todas las Aseguradoras' : asegNombre;
    
    const modalId = 'modalReporte_' + Date.now();
    const html = `
        <div class="modal fade" id="${modalId}" tabindex="-1" aria-hidden="true">
            <div class="modal-dialog modal-dialog-centered">
                <div class="modal-content shadow-lg border-0" style="border-radius: 12px;">
                    <div class="modal-header border-0 pb-0">
                        <h5 class="modal-title fw-bold text-dark">
                            <i class="ti ti-file-download text-primary me-2"></i>Generar Reporte de Conciliación
                        </h5>
                        <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
                    </div>
                    <div class="modal-body fs-6 text-secondary py-4 text-center">
                        <p>Seleccione el formato en el que desea descargar el reporte para <b>${titulo}</b>.</p>
                        <div class="d-flex justify-content-center gap-3 mt-4">
                            <button class="btn btn-outline-danger d-flex flex-column align-items-center p-3" onclick="generarReporteComisiones('${asegNombre}', 'PDF'); document.getElementById('${modalId}').querySelector('.btn-close').click();" style="width: 120px; border-width: 2px;">
                                <i class="ti ti-file-type-pdf fs-1 mb-2"></i>
                                <span>PDF</span>
                            </button>
                            <button class="btn btn-outline-success d-flex flex-column align-items-center p-3" onclick="generarReporteComisiones('${asegNombre}', 'EXCEL'); document.getElementById('${modalId}').querySelector('.btn-close').click();" style="width: 120px; border-width: 2px;">
                                <i class="ti ti-file-spreadsheet fs-1 mb-2"></i>
                                <span>Excel</span>
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `;
    document.body.insertAdjacentHTML('beforeend', html);
    const modalEl = document.getElementById(modalId);
    const bsModal = new bootstrap.Modal(modalEl);
    modalEl.addEventListener('hidden.bs.modal', () => modalEl.remove());
    bsModal.show();
}

// FASE C: Funciones de UI para correos
window.abrirModalEnvioDiferencias = async function() {
    const sessionObj = window._comisionesConciliadasObj;
    if (!sessionObj) return;
    
    let sessionId = sessionObj.conciliacionId || sessionObj.sessionId || sessionObj._id || sessionObj.id;
    if (!sessionId && sessionObj.data) {
        sessionId = sessionObj.data.sessionId || sessionObj.data.conciliacionId || sessionObj.data._id || sessionObj.data.id;
    }

    if (!sessionId && window._sesionesBDObj && Array.isArray(window._sesionesBDObj)) {
        const asegSel = document.getElementById('filtroBarraAseguradora');
        const asegId = asegSel ? asegSel.value : null;
        let sesionEncontrada = null;
        
        if (asegId && asegId !== 'ALL') {
            sesionEncontrada = window._sesionesBDObj.find(x => x.aseguradora_id === asegId || (x.aseguradora_id && x.aseguradora_id.toString() === asegId));
        } else if (window._aseguradoraActivaNombre) {
            sesionEncontrada = window._sesionesBDObj.find(x => x.descripcion && x.descripcion.includes(window._aseguradoraActivaNombre));
        }
        
        if (!sesionEncontrada && window._sesionesBDObj.length === 1) {
            sesionEncontrada = window._sesionesBDObj[0];
        }

        if (sesionEncontrada) {
            sessionId = sesionEncontrada._id || sesionEncontrada.id;
            window._activeConciliacionId = sessionId;
            if (sessionObj) sessionObj.conciliacionId = sessionId;
        }
    }

    if (!sessionId) {
        console.warn('[FASE C] No se encontró sessionId válido para mostrar el modal de correos.', sessionObj);
        if (typeof Swal !== 'undefined') {
            Swal.fire('No disponible', 'No existen archivos físicos de diferencias generados. Debe ejecutar el Botón 2 o 3 para procesar las diferencias primero.', 'warning');
        }
        return;
    }

    try {
        const formReq = document.createElement('form');
        const i = document.createElement('input'); i.name = 'sessionId'; i.value = sessionId; formReq.appendChild(i);
        
        const res = await window.callFormDbAPI('getDestinatariosQA', formReq, false);
        console.log('[FASE C] Respuesta de getDestinatariosQA:', res);

        const sidRecuperado = res?.sessionIdRecuperado || res?.data?.sessionIdRecuperado;
        if (sidRecuperado) {
            window._activeConciliacionId = sidRecuperado;
            if (sessionObj) sessionObj.conciliacionId = sidRecuperado;
        }
        
        if (res && res.data) {
            const dests = Array.isArray(res.data) ? res.data : (res.data.data || []);
            const tbody = document.getElementById('tbodyDestinatariosCorreos');
            if(tbody) tbody.innerHTML = '';
            
            const fInit = document.getElementById('filtroBarraFInit')?.value || '';
            const fEnd = document.getElementById('filtroBarraFEnd')?.value || '';
            const lblPer = document.getElementById('lblPeriodoEnvioCorreos');
            if(lblPer) lblPer.innerText = `${fInit.split('-').reverse().join('/')} al ${fEnd.split('-').reverse().join('/')}`;

            if (dests.length === 0) {
                if(tbody) tbody.innerHTML = '<tr><td colspan="5" class="text-center text-muted py-3">No se encontraron destinatarios configurados para este cruce.</td></tr>';
            } else {
                dests.forEach(d => {
                    const tr = document.createElement('tr');
                    
                    let archivosHtml = '';
                    let listaArchivos = d.archivos_adjuntos || d.archivos_diferencias_qa || [];
                    if (!Array.isArray(listaArchivos) && d.archivo_diferencias) {
                        listaArchivos = [d.archivo_diferencias];
                    }
                    
                    // Asegurar que NO_ASIGNADAS.xlsx siempre esté en la lista si sabemos que la sesión lo tiene
                    // Pero como aquí es la data del DB, mostramos lo que la BD devolvió + NO_ASIGNADAS si no está
                    // (Asumimos que el backend lo mandó, si no, lo manejamos en texto plano)
                    
                    if (listaArchivos && Array.isArray(listaArchivos) && listaArchivos.length > 0) {
                        archivosHtml = listaArchivos.map(a => {
                            const fileName = a.split('/').pop();
                            return `<i class="fas fa-file-excel text-success me-1"></i><span class="text-secondary">${fileName}</span>`;
                        }).join(', ');
                    }
                    if(!archivosHtml) archivosHtml = '<span class="text-muted"><i class="ti ti-paperclip fs-4 opacity-50"></i> (Sin archivos)</span>';

                    tr.innerHTML = `
                        <td class="text-center">
                            <input class="form-check-input chk-destinatario" type="checkbox" value="${d._id}" checked>
                        </td>
                        <td class="fw-bold text-primary">${d.nombre || 'Desconocido'}</td>
                        <td>${d.email || 'Sin correo'}</td>
                        <td class="text-center">${archivosHtml}</td>
                        <td class="text-center">
                            ${d.estado_envio === 'ENVIADO' ? '<span class="badge bg-info shadow-sm">Enviado</span>' : '<span class="badge bg-warning text-dark shadow-sm">Pendiente</span>'}
                        </td>
                    `;
                    if(tbody) tbody.appendChild(tr);
                });
            }
            
            const myModal = new bootstrap.Modal(document.getElementById('modalEnvioDiferencias'));
            myModal.show();
        }
    } catch(e) {
        console.error('Error al cargar destinatarios:', e);
    }
};

window.agregarDestinatarioModal = function() {
    try {
        const tbody = document.getElementById('tbodyDestinatariosCorreos');
        if (!tbody) return;

        // Leer opciones generadas por SSR en el backend
        const hiddenSelect = document.getElementById('hiddenUsuariosOptions');
        if (!hiddenSelect) {
            console.error('No se encontró hiddenUsuariosOptions en el DOM.');
            return;
        }
        const optionsHtml = hiddenSelect.innerHTML;

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td class="text-center">
                <input class="form-check-input chk-destinatario-manual" type="checkbox" checked>
            </td>
            <td>
                <select class="form-select form-select-sm sel-usuario-combo">
                    ${optionsHtml}
                </select>
            </td>
            <td><span class="txt-email-combo text-muted"></span></td>
            <td class="text-center celda-archivos-manuales"><span class="text-muted"><i class="ti ti-paperclip fs-4"></i></span></td>
            <td class="text-center">
                <button class="btn btn-sm btn-outline-danger btn-quitar-fila-manual shadow-sm" title="Quitar"><i class="ti ti-trash fs-5"></i></button>
            </td>
        `;
        tbody.appendChild(tr);

        const sel = tr.querySelector('.sel-usuario-combo');
        const txtEmail = tr.querySelector('.txt-email-combo');
        const chk = tr.querySelector('.chk-destinatario-manual');

        if (typeof window.TomSelect !== 'undefined') {
            new window.TomSelect(sel, {
                create: false,
                sortField: {
                    field: "text",
                    direction: "asc"
                },
                placeholder: 'Buscar usuario...',
                onChange: async function(value) {
                    const celdaArchivos = tr.querySelector('.celda-archivos-manuales');
                    if (value) {
                        const originalOption = sel.querySelector(`option[value="${value}"]`);
                        if (originalOption) {
                            txtEmail.textContent = originalOption.getAttribute('data-correo') || originalOption.getAttribute('data-email') || '';
                        }
                        chk.value = value;
                        
                        celdaArchivos.innerHTML = '<i class="fas fa-spinner fa-spin text-muted"></i>';
                        const sessionObj = window._comisionesConciliadasObj;
                        let sessionId = window._activeConciliacionId || sessionObj?.conciliacionId || sessionObj?.sessionId || sessionObj?._id || sessionObj?.id;
                        if (!sessionId && sessionObj?.data) sessionId = sessionObj.data.sessionId || sessionObj.data.conciliacionId || sessionObj.data._id || sessionObj.data.id;
                        
                        if (sessionId) {
                            try {
                                const formReq = document.createElement('form');
                                const iSes = document.createElement('input'); iSes.name = 'sessionId'; iSes.value = sessionId; formReq.appendChild(iSes);
                                const iUsr = document.createElement('input'); iUsr.name = 'usuarioId'; iUsr.value = value; formReq.appendChild(iUsr);
                                
                                const res = await window.callFormDbAPI('getAdjuntosUsuarioManual', formReq, false);
                                
                                const finalHtml = (res && res.data && res.data.html) ? res.data.html : (res && res.html ? res.html : '');
                                
                                if (res && (res.success || res.status === 'success') && finalHtml) {
                                    celdaArchivos.innerHTML = finalHtml;
                                    // Guardar la información en la fila para poder extraerla al enviar el correo
                                    const arrayArchivos = (res.data && res.data.archivos) ? res.data.archivos : (res.archivos || []);
                                    tr.setAttribute('data-archivos', JSON.stringify(arrayArchivos));
                                    tr.setAttribute('data-usuario-id', value);
                                } else {
                                    celdaArchivos.innerHTML = '<span class="text-muted"><i class="ti ti-paperclip fs-4"></i></span>';
                                }
                            } catch(e) {
                                console.error('Error al consultar adjuntos del usuario manual:', e);
                                celdaArchivos.innerHTML = '<span class="text-danger"><i class="ti ti-alert-circle"></i> Error</span>';
                            }
                        } else {
                            celdaArchivos.innerHTML = '<span class="text-muted"><i class="ti ti-paperclip fs-4"></i></span>';
                        }
                    } else {
                        txtEmail.textContent = '';
                        chk.value = '';
                        celdaArchivos.innerHTML = '<span class="text-muted"><i class="ti ti-paperclip fs-4"></i></span>';
                    }
                }
            });
        }

        tr.querySelector('.btn-quitar-fila-manual').addEventListener('click', () => {
            tr.remove();
        });

    } catch(err) {
        console.error('Error al agregar destinatario manual:', err);
    }
};

window.procesarEnvioCorreosQA = async function() {
    const sessionObj = window._comisionesConciliadasObj;
    
    let sessionId = window._activeConciliacionId || sessionObj?.conciliacionId || sessionObj?.sessionId || sessionObj?._id || sessionObj?.id;
    if (!sessionId && sessionObj?.data) {
        sessionId = sessionObj.data.sessionId || sessionObj.data.conciliacionId || sessionObj.data._id || sessionObj.data.id;
    }

    if (!sessionId) {
        console.error('[procesarEnvioCorreosQA] No se encontró sessionId en window._comisionesConciliadasObj', sessionObj);
        if (typeof safeAlert === 'function') safeAlert('Error', 'No se encontró la sesión de conciliación actual.', 'error');
        return;
    }
    
    const chks = document.querySelectorAll('.chk-destinatario:checked');
    const ids = Array.from(chks).map(c => c.value);
    
    const manuales = [];
    const chksMan = document.querySelectorAll('.chk-destinatario-manual:checked');
    chksMan.forEach(chk => {
        const tr = chk.closest('tr');
        const selNode = tr.querySelector('.sel-usuario-combo');
        if (selNode) {
            const opt = selNode.options[selNode.selectedIndex];
            if (opt && opt.value) {
                const nom = opt.text;
                const em = opt.getAttribute('data-correo') || opt.getAttribute('data-email');
                if (nom && em) {
                    const archsStr = tr.getAttribute('data-archivos');
                    const usId = tr.getAttribute('data-usuario-id');
                    let archs = [];
                    try {
                        if (archsStr && archsStr !== 'undefined' && archsStr !== 'null') {
                            archs = JSON.parse(archsStr);
                        }
                    } catch(e) { console.warn('Error al parsear archivos:', e); }
                    
                    manuales.push({ 
                        usuarioId: usId || opt.value,
                        nombre: nom, 
                        email: em,
                        archivos_adjuntos: archs
                    });
                }
            }
        }
    });

    if (ids.length === 0 && manuales.length === 0) {
        if (typeof safeAlert === 'function') safeAlert('Atención', 'Debe seleccionar al menos un destinatario.', 'warning');
        return;
    }

    try {
        const btn = document.getElementById('btnProcesarEnvioCorreos');
        const oHtml = btn.innerHTML;
        btn.disabled = true;
        btn.innerHTML = '<i class="fas fa-spinner fa-spin me-1"></i> Despachando...';

        const formReq = document.createElement('form');
        const addI = (n,v) => { const i = document.createElement('input'); i.name = n; i.value = (typeof v === 'object' ? JSON.stringify(v) : v); formReq.appendChild(i); };
        addI('sessionId', sessionId);
        addI('destinatariosIds', ids);
        addI('destinatariosManuales', manuales);

        const res = await window.callFormDbAPI('enviarCorreosQA', formReq, false);
        
        btn.disabled = false;
        btn.innerHTML = oHtml;

        if (res && (res.success || res.status === 'success')) {
            if (typeof safeAlert === 'function') safeAlert('Éxito', 'Correos despachados correctamente a la cola de salida.', 'success');
            const mod = bootstrap.Modal.getInstance(document.getElementById('modalEnvioDiferencias'));
            if(mod) mod.hide();
        } else {
            if (typeof safeAlert === 'function') safeAlert('Error', res?.message || 'Error al enviar correos', 'error');
        }
    } catch(e) {
        console.error(e);
        const btn = document.getElementById('btnProcesarEnvioCorreos');
        if(btn) { btn.disabled = false; btn.innerHTML = '<i class="fas fa-envelope me-1"></i> Enviar Correos Seleccionados'; }
        if (typeof safeAlert === 'function') safeAlert('Error', e.message || 'Error de red al despachar', 'error');
    }
};

window.generarReporteComisiones = async function(asegNombre, formato) {
    try {
        const respModo = await fetch('/api/sistema/modo-visual');
        if (respModo.ok) {
            const dataModo = await respModo.json();
            if (dataModo && dataModo.empresa) window._empresaActivaComisiones = dataModo.empresa;
        }
    } catch (e) {}
    const emp = window._empresaActivaComisiones || null;
    const esNormal = !emp || emp.modo === 'NORMAL';
    const nombreCorto = (emp && emp.nombre_corto) ? emp.nombre_corto : (esNormal ? 'Conseguros' : 'Omnia');
    const nombreCorp = (emp && emp.nombre) ? emp.nombre : (esNormal ? 'CONSEGUROS' : 'OMNIA');
    const razonSocial = (emp && emp.razon_social) ? emp.razon_social : (esNormal ? 'Corredores de Seguros, S.A.' : 'Omnia Seguros y Fianzas');
    const registroNo = (emp && emp.registro_no) ? emp.registro_no.replace(/^No\.\s*/i, '') : (esNormal ? 'CS-001' : 'OM-001');
    const colorCorp = (emp && emp.color_secundario) ? emp.color_secundario : '#102b5e';
    const headerLogoHtml = esNormal ? '<span class="ive-con">CON</span><span class="ive-seguros">SEGUROS</span>' : `<span class="ive-con">${nombreCorto.toUpperCase()}</span>`;
    const isTodas = asegNombre === 'ALL';
    const listExp = window._comisionesInternas || [];
    const concObj = window._comisionesConciliadasObj || {};
    let dataConc = concObj.data || concObj;
    
    // Función para formatear fechas
    const fmtFecha = (d) => {
        if (!d) return '';
        return (d.includes('T') ? d.split('T')[0] : d).split('-').reverse().join('/');
    };

    const fmtMoneda = (val) => {
        const num = parseFloat(val);
        if (isNaN(num)) return '0.00';
        return num.toLocaleString('es-GT', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    };

    // Obtenemos lista de aseguradoras a procesar
    let aseguradorasSet = new Set();
    if (isTodas) {
        listExp.forEach(r => aseguradorasSet.add(r.aseguradora));
    } else {
        aseguradorasSet.add(asegNombre);
    }
    const aseguradoras = Array.from(aseguradorasSet).sort();

    const renderData = [];

    aseguradoras.forEach(aseg => {
        const queryAseg = aseg.toLowerCase().trim();
        const asegExp = listExp.filter(r => (r.aseguradora || '').toLowerCase().trim().includes(queryAseg));
        
        let dConciliados = [], dDiferencia = [], dSoloAseg = [], dSoloConseg = [];
        
        if (dataConc && (dataConc.conciliados || dataConc.diferenciaComision || dataConc.soloEnConseg || dataConc.soloEnAseguradora)) {
            const subFilter = (arr) => (arr || []).filter(item => (item.aseguradora || '').toLowerCase().trim().includes(queryAseg));
            dConciliados = subFilter(dataConc.conciliados);
            dDiferencia = subFilter(dataConc.diferenciaComision || dataConc.diferencias);
            dSoloConseg = subFilter(dataConc.soloEnConseg);
            dSoloAseg = subFilter(dataConc.soloEnAseguradora || dataConc.soloEnAseg);
        } else {
            asegExp.forEach(r => {
                const est = (r.estadoConciliacion || r.estado_conciliacion_comision || 'PENDIENTE').toUpperCase();
                const item = {
                    poliza: r.poliza || r.numero_poliza || '',
                    recibo: r.recibo || r.aviso || r.id_documento || '',
                    fechaCobro: r.fechaCobro || r.fecha_cobro || '',
                    primaNeta: r.primaNeta || r.prima_neta || 0,
                    comisionEsperada: r.comisionEsperada || r.comision || 0,
                    comisionPagada: r.comisionPagada || r.comisionEsperada || r.comision || 0
                };
                if (['CONCILIADO', 'PAGADO', 'PAGADA'].includes(est)) dConciliados.push(item);
                else if (est === 'DIFERENCIA') dDiferencia.push(item);
                else if (est === 'SOLO EN ASEG' || est === 'SOLO_ASEG' || est === 'SOLO ASEGURADORA') dSoloAseg.push(item);
                else dSoloConseg.push(item);
            });
        }
        
        const bloques = [];
        // Orden estricto: Solo Aseguradora, Solo Conseguros, Diferencias, Ambos
        if (dSoloAseg.length > 0) bloques.push({ titulo: 'Solo en Aseguradora', datos: dSoloAseg });
        if (dSoloConseg.length > 0) bloques.push({ titulo: `Solo en ${nombreCorto}`, datos: dSoloConseg });
        if (dDiferencia.length > 0) bloques.push({ titulo: 'Diferencia en Comisión', datos: dDiferencia });
        if (dConciliados.length > 0) bloques.push({ titulo: 'En Ambos Reportes', datos: dConciliados });

        if (bloques.length > 0) {
            renderData.push({ aseguradora: aseg, bloques });
        }
    });

    const fInit = document.getElementById('filtroBarraFInit')?.value || '';
    const fEnd = document.getElementById('filtroBarraFEnd')?.value || '';
    const periodoTxt = `Del ${fmtFecha(fInit)} al ${fmtFecha(fEnd)}`;

    if (formato === 'PDF') {
        let htmlStr = `
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="UTF-8">
            <title>Reporte de Conciliación</title>
            <style>
                @page { size: letter portrait; margin: 10mm; }
                body { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; font-size: 9pt; color: #000; margin: 0; padding: 0; }
                * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; color-adjust: exact !important; }
                .page-break { page-break-before: always; }
                .header-table { width: 100%; margin-bottom: 20px; border-bottom: 2px solid #000; padding-bottom: 10px; }
                .con-seguros { font-size: 18pt; font-weight: bold; margin: 0; }
                .ive-con { color: ${colorCorp}; }
                .ive-seguros { color: #808080; }
                .sub-header { font-size: 10pt; color: #808080; margin: 4px 0 0 0; }
                .report-title { text-align: center; font-size: 16pt; font-weight: bold; margin: 0; }
                .report-period { text-align: center; font-size: 11pt; margin: 5px 0 0 0; }
                .aseg-name { font-size: 12pt; font-weight: bold; margin-top: 15px; margin-bottom: 5px; text-transform: uppercase; }
                .moneda-txt { text-align: right; font-weight: bold; font-size: 11pt; margin-top: -20px; margin-bottom: 10px; }
                
                table.data-table { width: 100%; border-collapse: collapse; margin-bottom: 20px; font-size: 8pt; }
                table.data-table th { border-bottom: 1px solid #000; text-align: right; padding: 4px; vertical-align: bottom; }
                table.data-table th.text-left { text-align: left; }
                table.data-table td { padding: 4px; text-align: right; }
                table.data-table td.text-left { text-align: left; }
                
                .group-title { font-size: 11pt; font-weight: bold; margin-top: 15px; margin-bottom: 10px; background-color: ${colorCorp}; color: white; padding: 5px 10px; display: inline-block; }
                .subtotal-row td { border-top: 1px solid #000; font-weight: bold; padding-top: 6px; }
                .footer-text { margin-top: 30px; font-size: 8pt; }
            </style>
        </head>
        <body>`;

        let htmlBody = '';

        let sumGeneralNeta = 0, sumGeneralVenta = 0, sumGeneralReal = 0;

        renderData.forEach((asegData, idx) => {
            if (idx > 0) htmlBody += '<div class="page-break"></div>';
            
            htmlBody += `
            <table class="header-table">
                <tr>
                    <td width="30%" valign="top">
                        <div class="con-seguros">${headerLogoHtml}</div>
                        <div class="sub-header">${razonSocial}<br>Registro # ${registroNo}</div>
                    </td>
                    <td width="40%" valign="top">
                        <div class="report-title">Chequeo Comisiones Recibidas</div>
                        <div class="report-period">${periodoTxt}</div>
                    </td>
                    <td width="30%" valign="top" style="text-align: right; font-size: 10pt;">
                        <div>Fecha: ${new Date().toLocaleDateString('es-GT')}</div>
                        <div style="margin-top: 5px;">Estado: <span style="font-weight: bold; color: #d97706;">EN PROCESO</span></div>
                    </td>
                </tr>
            </table>
            
            <div style="font-size: 11pt; font-weight: bold;">${nombreCorto}</div>
            <div class="aseg-name">${asegData.aseguradora}</div>
            <div class="moneda-txt">Quetzales / Dólares</div>
            `;

            let sumAsegNeta = 0, sumAsegVenta = 0, sumAsegReal = 0;

            asegData.bloques.forEach(bloque => {
                htmlBody += `<div class="group-title">${bloque.titulo}</div>`;
                htmlBody += `
                <table class="data-table">
                    <thead>
                        <tr>
                            <th class="text-left" width="15%">Número<br>Póliza</th>
                            <th class="text-left" width="15%">No. Aviso<br>Cobro</th>
                            <th class="text-left" width="10%">Fecha<br>Cobro</th>
                            <th width="15%">Prima<br>Neta</th>
                            <th width="15%">Comisión<br>Venta (Esp.)</th>
                            <th width="15%">Comisión<br>Real Pag.</th>
                        </tr>
                    </thead>
                    <tbody>`;
                
                let sumNeta = 0, sumVenta = 0, sumReal = 0;
                
                bloque.datos.forEach(row => {
                    const pNeta = parseFloat(row.primaNeta || row.primaNetaEsperada || 0);
                    const cEsp = parseFloat(row.comisionEsperada || 0);
                    const cPag = parseFloat(row.comisionPagada || row.comisionEsperada || 0);
                    
                    sumNeta += pNeta; sumVenta += cEsp; sumReal += cPag;
                    
                    htmlBody += `
                        <tr>
                            <td class="text-left">${row.poliza || ''}</td>
                            <td class="text-left">${row.recibo || row.aviso || ''}</td>
                            <td class="text-left">${fmtFecha(row.fechaCobro)}</td>
                            <td>${fmtMoneda(pNeta)}</td>
                            <td>${fmtMoneda(cEsp)}</td>
                            <td>${fmtMoneda(cPag)}</td>
                        </tr>
                    `;
                });

                sumAsegNeta += sumNeta;
                sumAsegVenta += sumVenta;
                sumAsegReal += sumReal;
                
                htmlBody += `
                        <tr class="subtotal-row">
                            <td colspan="3">Subtotal ${bloque.titulo}:</td>
                            <td>${fmtMoneda(sumNeta)}</td>
                            <td>${fmtMoneda(sumVenta)}</td>
                            <td>${fmtMoneda(sumReal)}</td>
                        </tr>
                    </tbody>
                </table>
                `;
            });

            sumGeneralNeta += sumAsegNeta;
            sumGeneralVenta += sumAsegVenta;
            sumGeneralReal += sumAsegReal;

            // Total Aseguradora
            htmlBody += `
            <table class="data-table" style="margin-top: 10px;">
                <tr class="subtotal-row" style="font-size: 10pt; color: ${colorCorp};">
                    <td width="40%" class="text-left">TOTAL ${asegData.aseguradora}:</td>
                    <td width="15%">${fmtMoneda(sumAsegNeta)}</td>
                    <td width="15%">${fmtMoneda(sumAsegVenta)}</td>
                    <td width="15%">${fmtMoneda(sumAsegReal)}</td>
                </tr>
            </table>
            `;


        });

        if (isTodas) {
            htmlBody += `
            <div style="margin-top: 30px; border-top: 3px double ${colorCorp}; padding-top: 10px;">
                <table class="data-table">
                    <tr class="subtotal-row" style="font-size: 12pt; color: ${colorCorp};">
                        <td width="40%" class="text-left">TOTAL GENERAL:</td>
                        <td width="15%">${fmtMoneda(sumGeneralNeta)}</td>
                        <td width="15%">${fmtMoneda(sumGeneralVenta)}</td>
                        <td width="15%">${fmtMoneda(sumGeneralReal)}</td>
                    </tr>
                </table>
            </div>`;
        }


        
        const fileName = `Reporte_Conciliacion_${isTodas ? 'General' : asegNombre}_${Date.now()}.pdf`;
        const opt = {
            margin:       10,
            filename:     fileName,
            image:        { type: 'jpeg', quality: 0.98 },
            html2canvas:  { scale: 2, useCORS: true },
            jsPDF:        { unit: 'mm', format: 'letter', orientation: 'portrait' },
            pagebreak:    { mode: 'css', before: '.page-break' }
        };

        const finalHtmlString = `
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="UTF-8">
            <style>
                .page-break { page-break-before: always; }
                .header-table { width: 100%; margin-bottom: 20px; border-bottom: 2px solid #000; padding-bottom: 10px; font-family: sans-serif; }
                .con-seguros { font-size: 18pt; font-weight: bold; margin: 0; font-family: sans-serif; }
                .ive-con { color: ${colorCorp}; }
                .ive-seguros { color: #808080; }
                .sub-header { font-size: 10pt; color: #808080; margin: 4px 0 0 0; font-family: sans-serif; }
                .report-title { text-align: center; font-size: 16pt; font-weight: bold; margin: 0; font-family: sans-serif; }
                .report-period { text-align: center; font-size: 11pt; margin: 5px 0 0 0; font-family: sans-serif; }
                .aseg-name { font-size: 12pt; font-weight: bold; margin-top: 15px; margin-bottom: 5px; text-transform: uppercase; font-family: sans-serif; }
                .moneda-txt { text-align: right; font-weight: bold; font-size: 11pt; margin-top: -20px; margin-bottom: 10px; font-family: sans-serif; }
                table.data-table { width: 100%; border-collapse: collapse; margin-bottom: 20px; font-size: 9pt; font-family: sans-serif; }
                table.data-table th { border-bottom: 1px solid #000; text-align: right; padding: 4px; vertical-align: bottom; }
                table.data-table th.text-left { text-align: left; }
                table.data-table td { padding: 4px; text-align: right; }
                table.data-table td.text-left { text-align: left; }
                .group-title { font-size: 11pt; font-weight: bold; margin-top: 15px; margin-bottom: 10px; background-color: ${colorCorp}; color: white; padding: 5px 10px; display: inline-block; font-family: sans-serif; }
                .subtotal-row td { border-top: 1px solid #000; font-weight: bold; padding-top: 6px; }
                .footer-text { margin-top: 30px; font-size: 8pt; font-family: sans-serif; }
            </style>
        </head>
        <body style="background: white; width: 1000px; padding: 20px; margin: 0 auto; color: black;">
            ${htmlBody}
        </body>
        </html>`;

        const executeDownload = () => {
            html2pdf().set(opt).from(finalHtmlString).save();
        };

        if (typeof html2pdf === 'undefined') {
            const script = document.createElement('script');
            script.src = "https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js";
            script.onload = () => executeDownload();
            document.head.appendChild(script);
        } else {
            executeDownload();
        }
    } else if (formato === 'EXCEL') {
        const executeExcel = () => {
            const wb = XLSX.utils.book_new();
            const wsData = [];
            
            // Título General Único
            wsData.push([nombreCorp, '', 'Chequeo Comisiones Recibidas', '', 'Fecha:', new Date().toLocaleDateString('es-GT')]);
            wsData.push([`${razonSocial} - Registro # ${registroNo}`, '', periodoTxt, '', 'Estado:', 'EN PROCESO']);
            wsData.push([]);

            let sumGeneralNeta = 0, sumGeneralVenta = 0, sumGeneralReal = 0;

            renderData.forEach((asegData, idx) => {
                if (idx > 0) {
                    wsData.push([]);
                    wsData.push([]);
                }
                
                wsData.push([nombreCorto]);
                wsData.push([asegData.aseguradora, '', '', '', '', 'Moneda: Quetzales / Dólares']);
                wsData.push([]);

                let sumAsegNeta = 0, sumAsegVenta = 0, sumAsegReal = 0;

                asegData.bloques.forEach(bloque => {
                    wsData.push([bloque.titulo]);
                    wsData.push(['Número Póliza', 'No. Aviso Cobro', 'Fecha Cobro', 'Prima Neta', 'Comisión Venta (Esp.)', 'Comisión Real Pag.']);
                    
                    let sumNeta = 0, sumVenta = 0, sumReal = 0;
                    
                    bloque.datos.forEach(row => {
                        const pNeta = parseFloat(row.primaNeta || row.primaNetaEsperada || 0);
                        const cEsp = parseFloat(row.comisionEsperada || 0);
                        const cPag = parseFloat(row.comisionPagada || row.comisionEsperada || 0);
                        
                        sumNeta += pNeta; sumVenta += cEsp; sumReal += cPag;
                        
                        wsData.push([
                            row.poliza || '',
                            row.recibo || row.aviso || '',
                            fmtFecha(row.fechaCobro),
                            pNeta,
                            cEsp,
                            cPag
                        ]);
                    });
                    
                    sumAsegNeta += sumNeta;
                    sumAsegVenta += sumVenta;
                    sumAsegReal += sumReal;

                    wsData.push(['', '', `Subtotal ${bloque.titulo}:`, sumNeta, sumVenta, sumReal]);
                    wsData.push([]);
                });

                sumGeneralNeta += sumAsegNeta;
                sumGeneralVenta += sumAsegVenta;
                sumGeneralReal += sumAsegReal;

                // Total por Aseguradora
                wsData.push(['', '', `TOTAL ${asegData.aseguradora}:`, sumAsegNeta, sumAsegVenta, sumAsegReal]);
            });

            if (isTodas) {
                wsData.push([]);
                wsData.push([]);
                wsData.push(['', '', 'TOTAL GENERAL:', sumGeneralNeta, sumGeneralVenta, sumGeneralReal]);
            }

            const ws = XLSX.utils.aoa_to_sheet(wsData);
            XLSX.utils.book_append_sheet(wb, ws, "Resultados_Conciliacion");
            XLSX.writeFile(wb, `Reporte_Conciliacion_${isTodas ? 'General' : asegNombre}_${Date.now()}.xlsx`);
        };

        if (typeof XLSX === 'undefined') {
            const script = document.createElement('script');
            script.src = "https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js";
            script.onload = () => executeExcel();
            document.head.appendChild(script);
        } else {
            executeExcel();
        }
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { initComisionesProceso };
} else {
    window.comisiones_proceso_index = initComisionesProceso;
}
