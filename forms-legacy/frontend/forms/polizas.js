
// Helper global para abrir el modal de Declaraciones & Primas en Depósito desde el bien declarativo
window.abrirModalDeclaracionesCertificado = async function(bienId, bienNombre, bienIndex, btnEl) {
    if (!btnEl && bienIndex !== undefined && bienIndex !== null) {
        btnEl = document.getElementById(`btn-declaraciones-bien-${bienIndex}`);
    }

    // 1. Obtener el input de la Suma Asegurada del Bien
    let sumaInput = null;
    if (btnEl && typeof btnEl.closest === 'function') {
        const row = btnEl.closest('tr');
        if (row) {
            sumaInput = row.querySelector('.input-bien-suma') || row.querySelector(`input[name="bienes_sumaAsegurada[${bienIndex}]"]`);
        }
    }
    if (!sumaInput && bienIndex !== undefined && bienIndex !== null) {
        sumaInput = document.querySelector(`input[name="bienes_sumaAsegurada[${bienIndex}]"]`) ||
                    document.querySelector(`tr[data-bien-index="${bienIndex}"] .input-bien-suma`);
    }
    if (!sumaInput && bienId) {
        const btn = document.querySelector(`button[data-bien-id="${bienId}"]`);
        if (btn) {
            const row = btn.closest('tr');
            if (row) sumaInput = row.querySelector('.input-bien-suma');
        }
    }

    // 2. Validar que la SUMA ASEGURADA no sea cero ni esté vacía
    const rawVal = sumaInput ? String(sumaInput.value).trim() : '';
    const sumaVal = parseFloat(rawVal.replace(/,/g, '')) || 0;

    if (!rawVal || sumaVal <= 0) {
        const msg = 'Debe Digitar la Suma Asegurada del Bien';
        if (typeof window.showToast === 'function') {
            window.showToast(msg, 'warning');
        } else if (typeof showToast === 'function') {
            showToast(msg, 'warning');
        } else if (typeof Swal !== 'undefined' && Swal.fire) {
            Swal.fire('Atención', msg, 'warning');
        } else {
            alert(msg);
        }

        if (sumaInput) {
            sumaInput.focus();
            sumaInput.classList.add('is-invalid');
            setTimeout(() => sumaInput.classList.remove('is-invalid'), 3000);
        }
        return;
    }

    // 3. Recalcular la prima de la fila del bien si aplica antes de guardar
    if (typeof window.calcularPrimaFilaBien === 'function' && sumaInput) {
        window.calcularPrimaFilaBien(sumaInput);
    }

    // 4. Si la póliza está en estado modificable (REGISTRO o MODIFICADO), guardar datos del bien antes de navegar
    const estadoInput = document.getElementById('input-estado');
    const estadoPol = estadoInput ? String(estadoInput.value).toUpperCase() : '';
    const esModificable = estadoPol === 'REGISTRO' || estadoPol === 'MODIFICADO';

    if (esModificable) {
        const originalBtnHtml = btnEl ? btnEl.innerHTML : null;
        if (btnEl) {
            btnEl.disabled = true;
            btnEl.innerHTML = `<span class="spinner-border spinner-border-sm me-1" role="status" aria-hidden="true"></span><span style="font-size: 0.72rem; line-height: 1.15; display: inline-block;">Guardando bien...</span>`;
        }

        const formObject = document.getElementById('form-add-poliza') || (sumaInput ? sumaInput.closest('form') : null);
        if (formObject && typeof window.callFormDbAPI === 'function') {
            const operacionEl = document.getElementById('operacion');
            const prevOperacion = operacionEl ? operacionEl.value : '';
            if (operacionEl) {
                operacionEl.value = 'SOLO_GUARDAR';
            }
            try {
                const res = await window.callFormDbAPI('updateCert', formObject, false);
                if (res && res.status === 'error') {
                    console.warn('Aviso al guardar datos del bien:', res.message);
                }
            } catch (errSave) {
                console.warn('Aviso al guardar datos del bien antes de abrir declaraciones:', errSave);
            } finally {
                if (operacionEl) {
                    operacionEl.value = prevOperacion;
                }
            }
        }

        if (btnEl) {
            btnEl.disabled = false;
            btnEl.innerHTML = originalBtnHtml;
        }
    }

    // 5. Navegar a la pantalla / abrir modal de Primas en Depósito y Declaraciones
    const modalEl = document.getElementById('modalDeclaracionesCertificado');
    if (!modalEl) {
        console.error('Modal #modalDeclaracionesCertificado no encontrado en el DOM.');
        return;
    }

    const decContainer = document.getElementById('contenedor-declaraciones-poliza');
    if (decContainer) {
        const certNum = decContainer.getAttribute('data-numcert') || '1';
        const certNom = decContainer.getAttribute('data-cert-nombre') || '';
        const badgeCert = document.getElementById('modalCertificadoBadge');
        if (badgeCert) {
            badgeCert.textContent = `Certificado N° ${certNum}` + (certNom ? ` — ${certNom}` : '');
        }
    }

    const subtituloEl = document.getElementById('modalDeclaracionesBienSubtitulo');
    if (subtituloEl) {
        subtituloEl.textContent = bienNombre ? '(Bien: ' + bienNombre + ')' : '';
    }

    if (decContainer) {
        const pid = decContainer.getAttribute('data-poliza-id');
        const cSubId = decContainer.getAttribute('data-cert-sub-id');
        const nCert = decContainer.getAttribute('data-numcert');

        const invocarCarga = function() {
            if (pid && typeof window.cargarDeclaracionesPoliza === 'function') {
                window.cargarDeclaracionesPoliza(pid, cSubId, nCert);
            }
        };

        if (typeof window.cargarDeclaracionesPoliza === 'function') {
            invocarCarga();
        } else {
            const scriptDec = document.createElement('script');
            scriptDec.src = '../src/js/forms/declaracionesIncendio.js?v=' + Date.now();
            scriptDec.onload = function() {
                invocarCarga();
            };
            document.head.appendChild(scriptDec);
        }
    }

    if (window.bootstrap && window.bootstrap.Modal) {
        const modalBs = bootstrap.Modal.getInstance(modalEl) || new bootstrap.Modal(modalEl);
        modalBs.show();
    } else if (window.$) {
        $(modalEl).modal('show');
    }
};

// Archivo: logic/polizas.js

window.calcularPrimaFilaBien = function (inputEl) {
    if (!inputEl) return;
    const row = inputEl.closest('tr');
    if (!row) return;
    const sumaInput = row.querySelector('.input-bien-suma');
    const tasaInput = row.querySelector('.input-bien-tasa');
    const primaInput = row.querySelector('.input-bien-prima');

    const suma = parseFloat(sumaInput ? sumaInput.value : 0) || 0;
    const tasa = parseFloat(tasaInput ? tasaInput.value : 0) || 0;
    const prima = (suma * tasa) / 100;

    if (primaInput) {
        primaInput.value = prima.toFixed(2);
    }
};

window.eliminarFilaBien = function (btnEl) {
    if (!btnEl) return;
    const row = btnEl.closest('tr');
    if (row) {
        const tbody = row.closest('tbody');
        row.remove();
        if (tbody && tbody.querySelectorAll('tr').length === 0) {
            tbody.innerHTML = `
                <tr id="row-empty-bienes">
                    <td colspan="7" class="text-center py-4 text-muted">
                        <i class="ti ti-info-circle me-1"></i> No se registraron bienes para este certificado.
                    </td>
                </tr>`;
        }
    }
};

if (typeof document !== 'undefined') {
    document.addEventListener('input', function(e) {
        if (!e.target) return;
        
        if (e.target.classList.contains('input-bien-suma') || e.target.classList.contains('input-bien-tasa')) {
            if (typeof window.calcularPrimaFilaBien === 'function') {
                window.calcularPrimaFilaBien(e.target);
            }
        }
        
        // Detector de suciedad matemática
        const isMathRelated = 
            e.target.classList.contains('input-bien-suma') || 
            e.target.classList.contains('input-bien-tasa') || 
            e.target.classList.contains('input-cobertura-suma') || 
            e.target.classList.contains('input-cobertura-tasa') ||
            (e.target.name && String(e.target.name).startsWith('dp_'));
            
        if (isMathRelated) {
            // Actualizar visualmente el estado a PENDIENTE
            const container = document.getElementById('tab_certificados-datos');
            if (container) {
                const h2Elements = container.querySelectorAll('h2');
                h2Elements.forEach(h2 => {
                    if (h2.textContent.includes('ESTADO CÁLCULO:')) {
                        if (!h2.textContent.includes('PENDIENTE')) {
                            const spanOriginal = h2.querySelector('span.fs-4');
                            const textoExtra = spanOriginal ? spanOriginal.outerHTML : '';
                            h2.className = 'text-start text-danger';
                            h2.innerHTML = `<b><i class="ti ti-alert-triangle"></i> ESTADO CÁLCULO: PENDIENTE</b> ${textoExtra}`;
                        }
                    }
                });
            }
            
            // Inyectar el estado en el formulario para que viaje en el Submit Global (Actualizar Póliza)
            const formObj = document.getElementById('form-add-poliza');
            if (formObj) {
                let inputEstado = formObj.querySelector('input[name="estadoMovimiento"]');
                if (!inputEstado) {
                    inputEstado = document.createElement('input');
                    inputEstado.type = 'hidden';
                    inputEstado.name = 'estadoMovimiento';
                    formObj.appendChild(inputEstado);
                }
                inputEstado.value = 'PENDIENTE';
            }
        }
    });
}

/**
 * Inciso 14: Lógica Actuarial para calcular Vigencia Hasta
 * @param {string} fechaDesdeStr - Fecha en formato 'YYYY-MM-DD'
 * @param {string} tipoVigencia - '12H', '24H' o vacío
 * @param {number} diasAnoAseguradora - Días del año parametrizados (default 365)
 * @param {string} areaDesc - Área de negocio del producto seleccionado
 * @returns {string} - Fecha Hasta en formato 'YYYY-MM-DD'
 */
function calcularVigenciaHastaActuarial(fechaDesdeStr, tipoVigencia, diasAnoAseguradora = 365, areaDesc = '') {
    if (!fechaDesdeStr) return '';

    // Regla de Negocio: Fianzas no sabe la vigencia hasta
    if (areaDesc && areaDesc.toUpperCase().includes('FIANZA')) {
        return '';
    }
    const [year, month, day] = fechaDesdeStr.split('-').map(Number);

    let dateHasta;

    if (tipoVigencia === '12H' || tipoVigencia === '24H') {
        // Lógica estándar de aniversario (12H/24H)
        let yearHasta = year + 1;
        let dayHasta = day;

        // Ajuste por año bisiesto si la fecha base es 29 de febrero
        if (month === 2 && day === 29) {
            dayHasta = 28;
        }

        dateHasta = new Date(yearHasta, month - 1, dayHasta);

        if (tipoVigencia === '24H') {
            // Vence el día previo al aniversario
            dateHasta.setDate(dateHasta.getDate() - 1);
        }
    } else {
        // Lógica basada en cantidad de días fijos de la Aseguradora (Vida/GM) u otros sin 12H/24H
        dateHasta = new Date(year, month - 1, day);
        dateHasta.setDate(dateHasta.getDate() + diasAnoAseguradora);
    }

    const y = dateHasta.getFullYear();
    const m = String(dateHasta.getMonth() + 1).padStart(2, '0');
    const d = String(dateHasta.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}


window.executeWithProgressOverlay = async function (polizaId, taskLabels, callback) {
    const startTime = Date.now();
    let task1Start = Date.now();
    let task2Start = null;
    let task3Start = null;
    let task1Done = false;
    let task2Done = false;
    let task3Done = false;

    const progressOverlay = document.createElement('div');
    progressOverlay.style.position = 'fixed';
    progressOverlay.style.top = '0';
    progressOverlay.style.left = '0';
    progressOverlay.style.width = '100vw';
    progressOverlay.style.height = '100vh';
    progressOverlay.style.backgroundColor = 'var(--tblr-bg-surface-backdrop, rgba(30, 41, 59, 0.44))';
    progressOverlay.style.backdropFilter = 'blur(4px)';
    progressOverlay.style.zIndex = '999999';
    progressOverlay.style.display = 'flex';
    progressOverlay.style.flexDirection = 'column';
    progressOverlay.style.justifyContent = 'center';
    progressOverlay.style.alignItems = 'center';

    const card = document.createElement('div');
    card.className = 'card shadow-lg';
    card.style.width = '700px';
    card.style.maxWidth = '90%';
    card.style.padding = '2rem';
    card.style.borderRadius = '12px';
    card.style.backgroundColor = 'var(--tblr-bg-surface, #fff)';
    card.style.color = 'var(--tblr-body-color, #1e293b)';

    const taskList = document.createElement('div');
    taskList.className = 'text-start mt-3 mb-2';
    taskList.style.fontSize = '1.1rem';

    const createTaskUI = (labelText) => {
        const container = document.createElement('div');
        container.className = 'mb-3';

        const textDiv = document.createElement('div');
        textDiv.className = 'mb-1';
        textDiv.innerHTML = `<i class="ti ti-circle me-2 text-secondary"></i> ${labelText}`;

        const progWrapper = document.createElement('div');
        progWrapper.className = 'd-flex align-items-center w-100';
        progWrapper.style.display = 'none'; // Hidden initially

        const progContainer = document.createElement('div');
        progContainer.className = 'progress flex-grow-1';
        progContainer.style.height = '15px';

        const timeBadge = document.createElement('span');
        timeBadge.className = 'badge bg-white text-dark border ms-2';
        timeBadge.style.fontSize = '0.85rem';
        timeBadge.style.minWidth = '50px';
        timeBadge.style.textAlign = 'center';

        const progBar = document.createElement('div');
        progBar.className = 'progress-bar';
        progBar.setAttribute('role', 'progressbar');
        progBar.style.width = '0%';
        progBar.style.fontSize = '0.8rem';

        progContainer.appendChild(progBar);
        progWrapper.appendChild(progContainer);
        progWrapper.appendChild(timeBadge);

        container.appendChild(textDiv);
        container.appendChild(progWrapper);

        return { container, textDiv, progWrapper, timeBadge, progContainer, progBar };
    };

    const task1 = createTaskUI(taskLabels[0]);
    const task2 = createTaskUI(taskLabels[1]);
    const task3 = createTaskUI(taskLabels[2]);

    task1.textDiv.innerHTML = `<span class="spinner-border spinner-border-sm text-primary me-2" role="status"></span> ${taskLabels[0]}`;
    task1.progWrapper.style.display = 'flex';
    task1.progBar.className = 'progress-bar progress-bar-striped progress-bar-animated bg-primary';
    task1.progBar.style.width = '100%';
    task1.progBar.innerText = '';
    task1.timeBadge.innerText = '0.0s';

    taskList.appendChild(task1.container);
    taskList.appendChild(task2.container);
    taskList.appendChild(task3.container);

    card.appendChild(taskList);

    const timerDisplay = document.createElement('div');
    timerDisplay.className = 'text-center mt-2 text-muted fw-bold';
    timerDisplay.style.fontSize = '0.9rem';
    timerDisplay.innerText = 'Tiempo Total: 0s';
    card.appendChild(timerDisplay);

    progressOverlay.appendChild(card);
    document.body.appendChild(progressOverlay);

    const updateLiveTimer = () => {
        timerDisplay.innerText = `Tiempo Total: ${((Date.now() - startTime) / 1000).toFixed(0)}s`;

        if (!task1Done) {
            task1.timeBadge.innerText = `${((Date.now() - task1Start) / 1000).toFixed(1)}s`;
        }
        if (task1Done && !task2Done && task2Start) {
            task2.timeBadge.innerText = `${((Date.now() - task2Start) / 1000).toFixed(1)}s`;
        }
        if (task2Done && !task3Done && task3Start) {
            task3.timeBadge.innerText = `${((Date.now() - task3Start) / 1000).toFixed(1)}s`;
        }
    };

    let intervalId = setInterval(async () => {
        updateLiveTimer();
        try {
            const progressForm = document.createElement('form');
            const inputProg = document.createElement('input');
            inputProg.type = 'hidden';
            inputProg.name = 'polizaId';
            inputProg.value = polizaId;
            progressForm.appendChild(inputProg);

            const res = await window.callFormDbAPI('getProgressRecalculo', progressForm, false);
            if (res && res.status === 'success' && res.data) {
                if (res.data.status === 'descargando') {
                    // Task 1 still active
                } else if (res.data.status === 'guardando') {
                    if (!task1Done) { task1Done = true; task2Start = Date.now(); }
                    if (!task2Done) { task2Done = true; task3Start = Date.now(); }

                    task1.textDiv.innerHTML = `<i class="ti ti-check me-2 text-success"></i> ${taskLabels[0]}`;
                    task1.timeBadge.className = 'badge bg-white text-dark border ms-2';
                    task1.progWrapper.style.display = 'flex';
                    task1.progBar.className = 'progress-bar bg-success';
                    task1.progBar.style.width = '100%';
                    task1.progBar.innerText = '100%';

                    task2.textDiv.innerHTML = `<i class="ti ti-check me-2 text-success"></i> ${taskLabels[1]}`;
                    task2.timeBadge.className = 'badge bg-white text-dark border ms-2';
                    task2.progWrapper.style.display = 'flex';
                    task2.progBar.className = 'progress-bar bg-success';
                    task2.progBar.style.width = '100%';
                    task2.progBar.innerText = '100%';

                    task3.textDiv.innerHTML = `<span class="spinner-border spinner-border-sm text-primary me-2" role="status"></span> ${taskLabels[2]}`;
                    task3.progWrapper.style.display = 'flex';
                    task3.progBar.className = 'progress-bar progress-bar-striped progress-bar-animated bg-primary';
                    task3.progBar.style.width = '100%';
                    task3.progBar.innerText = '';
                } else if (res.data.total > 0 || res.data.status === 'calculando') {
                    if (!task1Done) { task1Done = true; task2Start = Date.now(); }

                    const { current, total } = res.data;
                    const percentage = total > 0 ? Math.round((current / total) * 100) : 0;

                    task1.textDiv.innerHTML = `<i class="ti ti-check me-2 text-success"></i> ${taskLabels[0]}`;
                    task1.timeBadge.className = 'badge bg-white text-dark border ms-2';
                    task1.progWrapper.style.display = 'flex';
                    task1.progBar.className = 'progress-bar bg-success';
                    task1.progBar.style.width = '100%';
                    task1.progBar.innerText = '100%';

                    if (percentage >= 100) {
                        if (!task2Done) { task2Done = true; task3Start = Date.now(); }
                        task2.textDiv.innerHTML = `<i class="ti ti-check me-2 text-success"></i> ${taskLabels[1]}`;
                        task2.timeBadge.className = 'badge bg-white text-dark border ms-2';
                        task2.progWrapper.style.display = 'flex';
                        task2.progBar.className = 'progress-bar bg-success';
                        task2.progBar.style.width = '100%';
                        task2.progBar.innerText = '100%';

                        task3.textDiv.innerHTML = `<span class="spinner-border spinner-border-sm text-primary me-2" role="status"></span> Consolidando resultados...`;
                        task3.progWrapper.style.display = 'flex';
                        task3.progBar.className = 'progress-bar progress-bar-striped progress-bar-animated bg-primary';
                        task3.progBar.style.width = '100%';
                        task3.progBar.innerText = '';
                    } else {
                        task2.textDiv.innerHTML = `<span class="spinner-border spinner-border-sm text-primary me-2" role="status"></span> ${taskLabels[1]} (${current} de ${total})`;
                        task2.progWrapper.style.display = 'flex';
                        task2.progBar.className = 'progress-bar progress-bar-striped progress-bar-animated bg-success';
                        task2.progBar.style.width = `${percentage}%`;
                        task2.progBar.innerText = `${percentage}%`;
                    }
                }
            }
        } catch (e) { }
    }, 1000);

    let liveTimerFast = setInterval(updateLiveTimer, 100);

    try {
        const response = await callback();
        return { response, timeElapsed: ((Date.now() - startTime) / 1000).toFixed(2) };
    } finally {
        clearInterval(intervalId);
        clearInterval(liveTimerFast);

        // Transición visual limpia a 100% en todas las barras antes de cerrar
        try {
            [task1, task2, task3].forEach((t, i) => {
                if (t && t.textDiv && t.progBar) {
                    t.textDiv.innerHTML = `<i class="ti ti-check me-2 text-success"></i> ${taskLabels[i] || 'Proceso completado'}`;
                    t.progWrapper.style.display = 'flex';
                    t.progBar.className = 'progress-bar bg-success';
                    t.progBar.style.width = '100%';
                    t.progBar.innerText = '100%';
                }
            });
        } catch (e) { }

        await new Promise(r => setTimeout(r, 250));
        if (progressOverlay && progressOverlay.parentNode) {
            progressOverlay.remove();
        }
    }
};

function getFormDataValuesFromInput(button, opcion = null) {

    const polizaId = button.getAttribute('data-certificado-id');
    const certificado = button.getAttribute('data-certificado-numero');

    const formObject = document.createElement('form');
    const input_id = document.createElement('input');
    const input_numcert = document.createElement('input');

    input_id.type = 'hidden';
    input_id.name = '_id';
    input_id.value = polizaId;
    formObject.appendChild(input_id);

    input_numcert.type = 'hidden';
    input_numcert.name = 'numcert';
    input_numcert.value = certificado;
    formObject.appendChild(input_numcert);

    const certSubId = button.getAttribute('data-cert-sub-id');
    if (certSubId) {
        const input_certSubId = document.createElement('input');
        input_certSubId.type = 'hidden';
        input_certSubId.name = 'certSubId';
        input_certSubId.value = certSubId;
        formObject.appendChild(input_certSubId);
    }

    if (opcion) {
        const input_opcion = document.createElement('input'); // CORRECCIÓN: Faltaba definir esta variable
        input_opcion.type = 'hidden';
        input_opcion.name = 'opcion';
        input_opcion.value = opcion;
        formObject.appendChild(input_opcion);
    }

    return formObject;

}

// ACTIVAR DINAMICAMENTE TABS
function activateTab(tabTargetId) {
    const tabLink = document.querySelector(`a[href="#${tabTargetId}"]`) || document.getElementById(`li-${tabTargetId}`);
    if (tabLink) {
        if (window.bootstrap && bootstrap.Tab) {
            bootstrap.Tab.getOrCreateInstance(tabLink).show();
        }
        tabLink.click();
    }
}
window.activateTab = activateTab;


function listenerPlanes() {


    const botEditar = document.querySelectorAll('.action-edit-plan');
    botEditar.forEach(button => {
        button.addEventListener('click', async (event) => {
            event.preventDefault();

            const polizaId = button.getAttribute('data-plan-polizaId');
            const planId = button.getAttribute('data-plan-planId');
            const plan_Id = button.getAttribute('data-plan-plan_Id');
            const descPlan = button.getAttribute('data-plan-descPlan');

            const formObject = document.createElement('form');
            const input_polizaId = document.createElement('input');
            const input_planId = document.createElement('input');
            const input_plan_Id = document.createElement('input');
            const input_descplan = document.createElement('input');

            input_polizaId.type = 'hidden';
            input_polizaId.name = 'polizaId';
            input_polizaId.value = polizaId;
            formObject.appendChild(input_polizaId);

            input_planId.type = 'hidden';
            input_planId.name = 'planId';
            input_planId.value = planId;
            formObject.appendChild(input_planId);

            input_plan_Id.type = 'hidden';
            input_plan_Id.name = 'plan_Id';
            input_plan_Id.value = plan_Id;
            formObject.appendChild(input_plan_Id);

            input_descplan.type = 'hidden';
            input_descplan.name = 'descPlan';
            input_descplan.value = descPlan;
            formObject.appendChild(input_descplan);

            const funcBackEnd = 'configPlan';
            const divDestino = 'contenedor-de-planes';
            const tabAMostrar = 'tab-Planes';

            await window.callFormDbAPI(funcBackEnd, formObject, false, divDestino);
            activateTab(tabAMostrar);
            listenerPlanes();
        });
    });




    const botClonarPlan = document.querySelectorAll('.action-clon-plan');
    botClonarPlan.forEach(button => {
        button.addEventListener('click', async (event) => {
            event.preventDefault();

            const polizaId = button.getAttribute('data-plan-polizaId');
            const planId = button.getAttribute('data-plan-planId');
            const plan_Id = button.getAttribute('data-plan-plan_Id');
            const descPlan = button.getAttribute('data-plan-descPlan');

            const formObject = document.createElement('form');
            const input_polizaId = document.createElement('input');
            const input_planId = document.createElement('input');
            const input_plan_Id = document.createElement('input');
            const input_descplan = document.createElement('input');

            input_polizaId.type = 'hidden';
            input_polizaId.name = '_id';
            input_polizaId.value = polizaId;
            formObject.appendChild(input_polizaId);

            input_planId.type = 'hidden';
            input_planId.name = 'planId';
            input_planId.value = planId;
            formObject.appendChild(input_planId);

            input_plan_Id.type = 'hidden';
            input_plan_Id.name = 'plan_Id';
            input_plan_Id.value = plan_Id;
            formObject.appendChild(input_plan_Id);

            const funcBackEnd = 'clonarPlan';
            const divDestino = 'contenedor-de-planes';
            const tabAMostrar = 'tab-Planes';

            await window.callFormDbAPI(funcBackEnd, formObject, true, divDestino);
            await window.callFormDbAPI('refreshGridPlanes', formObject, false, 'contenedor-de-planes');

            activateTab(tabAMostrar);
            listenerPlanes();
        });
    });


    const botAddEditCob = document.querySelectorAll('.action-conf-cob-edit');
    const botDelConfCob = document.querySelectorAll('.action-conf-cob-delete');
    botAddEditCob.forEach(button => {
        button.addEventListener('click', async (event) => {
            event.preventDefault();
            // Se cambiaron las variables para que coincidan con los nuevos atributos de data
            const polizaId = button.getAttribute('data-conf-plan-cob-polizaId');
            const planId = button.getAttribute('data-conf-plan-cob-planId');
            const ramoId = button.getAttribute('data-conf-plan-cob-ramoId');
            const cobId = button.getAttribute('data-conf-plan-cob-cobId');

            const formObject = document.createElement('form');
            const input_polizaId = document.createElement('input');
            const input_planId = document.createElement('input');
            const input_ramoId = document.createElement('input');
            const input_cobId = document.createElement('input');

            input_polizaId.type = 'hidden';
            input_polizaId.name = 'polizaId';
            input_polizaId.value = polizaId;
            formObject.appendChild(input_polizaId);

            input_planId.type = 'hidden';
            input_planId.name = 'planId';
            input_planId.value = planId;
            formObject.appendChild(input_planId);

            input_ramoId.type = 'hidden';
            input_ramoId.name = 'ramoId';
            input_ramoId.value = ramoId;
            formObject.appendChild(input_ramoId);

            input_cobId.type = 'hidden';
            input_cobId.name = 'cobId';
            input_cobId.value = cobId;
            formObject.appendChild(input_cobId);
            MostrarDialogoConfCobert(formObject);
        });
    });

    async function MostrarDialogoConfCobert(forma) {

        let facadeName = 'configCoberturaEnPlan';
        let title = 'Configurando Cobertura';
        let message = await window.callFormDbAPI(facadeName, forma, false);

        // Muestra el diálogo de confirmación
        // Se asume la existencia de una función de diálogo de confirmación (window.showConfirmDialog)
        window.showConfirmDialog(
            title,
            message.data.textbody,
            async () => {

                const addSafely = (targetForm, elementId, inputName) => {
                    const el = document.getElementById(elementId);
                    if (el) {
                        const input = document.createElement('input');
                        input.type = 'hidden';
                        input.name = inputName;
                        if (el.type === 'checkbox') {
                            input.value = el.checked ? 'true' : 'false';
                        } else {
                            input.value = el.value;
                        }
                        targetForm.appendChild(input);
                    }
                };

                addSafely(forma, 'select-tipoTarifa', 'tipoCalculo');
                addSafely(forma, 'select-tipoPrima', 'tipoPrima');
                addSafely(forma, 'select-tipoRedondeo', 'tipoRedondeo');
                addSafely(forma, 'confCob_suma', 'suma');
                addSafely(forma, 'confCob_prima', 'prima');
                addSafely(forma, 'confCob_tasa', 'tasa');
                addSafely(forma, 'select-sumaTipoCalculo', 'sumaTipoCalculo');
                addSafely(forma, 'select-primaTipoCalculo', 'primaTipoCalculo');
                addSafely(forma, 'select-tasaTipoCalculo', 'tasaTipoCalculo');
                addSafely(forma, 'select-riesgoComision', 'riesgoComision');
                addSafely(forma, 'confCob_salarios', 'salarios');
                addSafely(forma, 'confCob_minimo', 'minimo');
                addSafely(forma, 'confCob_maximo', 'maximo');
                addSafely(forma, 'confCob_conDependientes', 'conDependientes');
                addSafely(forma, 'confCob_sinDependientes', 'sinDependientes');
                addSafely(forma, 'confCob_edadReduccion', 'edadReduccion');
                addSafely(forma, 'select-tipoReduccionEdad', 'tipoReduccionEdad');
                addSafely(forma, 'select-tipoReduccionEdad', 'confCob_tipoReduccionEdad');
                addSafely(forma, 'select-baseReduccionEdad', 'baseReduccionEdad');
                addSafely(forma, 'select-baseReduccionEdad', 'confCob_baseReduccionEdad');
                addSafely(forma, 'confCob_pctReduccion', 'pctReduccion');
                addSafely(forma, 'confCob_maximoReduccion', 'maximoReduccion');
                addSafely(forma, 'confCob_edadLimite', 'edadLimite');
                addSafely(forma, 'confCob_edadInclusion', 'edadInclusion');
                addSafely(forma, 'confCob_tiempoEspera', 'tiempoEspera');
                addSafely(forma, 'confCob_ocultarSumaCeroPrimaCero', 'ocultarSumaCeroPrimaCero');
                addSafely(forma, 'confCob_cobraBomberos', 'confCob_cobraBomberos');
                addSafely(forma, 'confCob_nombreCoberturaComercial', 'nombreCoberturaComercial');
                addSafely(forma, 'confCob_indSeMuestraEnCotizadorNombre', 'indSeMuestraEnCotizadorNombre');
                addSafely(forma, 'confCob_descripcionCoberturaComercial', 'descripcionCoberturaComercial');
                addSafely(forma, 'confCob_indSeMuestraEnCotizadorDesc', 'indSeMuestraEnCotizadorDesc');
                addSafely(forma, 'promptTarificacion', 'promptTarificacion');


                // 1. Llamar al Façade correspondiente (deletePolizas o anulaPoliza)
                // Se asume que ambas funciones de Façade aceptan un objeto con el ID                    
                // 2. Después de la acción, refrescar el listado
                await window.callFormDbAPI('saveConfigCob', forma, true);
                const funcBackEnd = 'configPlan';
                const divDestino = 'contenedor-de-planes';
                const tabAMostrar = 'tab-Planes';
                await window.callFormDbAPI(funcBackEnd, forma, false, divDestino);
                activateTab(tabAMostrar);
                listenerPlanes();

            },
            'lg-xl' // <--- TAMAÑO INTERMEDIO DE DIÁLOGO
        );
    }

    botDelConfCob.forEach(button => {
        button.addEventListener('click', async (event) => {
            event.preventDefault();
            // Se cambiaron las variables para que coincidan con los nuevos atributos de data
            const polizaId = button.getAttribute('data-conf-plan-cob-polizaId');
            const planId = button.getAttribute('data-conf-plan-cob-planId');
            const ramoId = button.getAttribute('data-conf-plan-cob-ramoId');
            const cobId = button.getAttribute('data-conf-plan-cob-cobId');
            const msg = button.getAttribute('data-conf-plan-cob-descripcion');

            const formObject = document.createElement('form');
            const input_polizaId = document.createElement('input');
            const input_planId = document.createElement('input');
            const input_ramoId = document.createElement('input');
            const input_cobId = document.createElement('input');

            input_polizaId.type = 'hidden';
            input_polizaId.name = 'polizaId';
            input_polizaId.value = polizaId;
            formObject.appendChild(input_polizaId);

            input_planId.type = 'hidden';
            input_planId.name = 'planId';
            input_planId.value = planId;
            formObject.appendChild(input_planId);

            input_ramoId.type = 'hidden';
            input_ramoId.name = 'ramoId';
            input_ramoId.value = ramoId;
            formObject.appendChild(input_ramoId);

            input_cobId.type = 'hidden';
            input_cobId.name = 'cobId';
            input_cobId.value = cobId;
            formObject.appendChild(input_cobId);
            MostrarDialogoDeleteConfCobert(formObject, msg);
        });
    });


    async function MostrarDialogoDeleteConfCobert(forma, msg) {

        let facadeName = 'configCoberturaEnPlan';
        let title = 'Configurando Cobertura';
        let message = `Por favor confirma la eliminación de la cobertura ${msg}`;

        // Muestra el diálogo de confirmación
        // Se asume la existencia de una función de diálogo de confirmación (window.showConfirmDialog)
        window.showConfirmDialog(
            title,
            message,
            async () => {

                // 1. Llamar al Façade correspondiente (deletePolizas o anulaPoliza)
                // Se asume que ambas funciones de Façade aceptan un objeto con el ID                    
                // 2. Después de la acción, refrescar el listado
                await window.callFormDbAPI('deleteConfigCob', forma, true);
                const funcBackEnd = 'configPlan';
                const divDestino = 'contenedor-de-planes';
                const tabAMostrar = 'tab-Planes';
                await window.callFormDbAPI(funcBackEnd, forma, false, divDestino);
                activateTab(tabAMostrar);
                listenerPlanes();
            },
            'sm' // <--- TAMAÑO DEL DIALOGO
        );
    }


    async function ListarPlanes() {
        const currentTabPlanes = document.getElementById('botRegresarPlanes');
        if (!currentTabPlanes) return;
        const polizaId = currentTabPlanes.getAttribute('data-conf-plan-polizaId');
        const formObject = document.createElement('form');
        const polizaId_input = document.createElement('input');
        polizaId_input.type = 'hidden';
        polizaId_input.name = '_id';
        polizaId_input.value = polizaId;
        formObject.appendChild(polizaId_input);
        await window.callFormDbAPI('refreshGridPlanes', formObject, false, 'contenedor-de-planes');
        // luego agrega los listener a los Planes ya regrescados
        listenerPlanes();
    }
    // Exponer la función de forma global para que el guardado pueda restaurar la grilla antes de enviar
    window.regresarAPlanesGrid = ListarPlanes;

    // Para cuando se presiona el tab de Planes siempre refresque o regrese
    const tabPlanes = document.getElementById('botRegresarPlanes');
    if (tabPlanes) {
        tabPlanes.removeEventListener('click', ListarPlanes);
        tabPlanes.addEventListener('click', ListarPlanes);
    };

    async function changeDescPlan() {
        const polizaId = botChangeDescPlan.getAttribute('data-conf-plan-polizaId');
        const formObject = document.createElement('form');
        const polizaId_input = document.createElement('input');
        polizaId_input.type = 'hidden';
        polizaId_input.name = 'polizaId';
        polizaId_input.value = polizaId;
        formObject.appendChild(polizaId_input);

        const planId = botChangeDescPlan.getAttribute('data-conf-plan-planId');
        const planId_input = document.createElement('input');
        planId_input.type = 'hidden';
        planId_input.name = 'planId';
        planId_input.value = planId;
        formObject.appendChild(planId_input);


        const plan_Id = botChangeDescPlan.getAttribute('data-conf-plan-plan_Id');
        const plan_Id_input = document.createElement('input');
        plan_Id_input.type = 'hidden';
        plan_Id_input.name = 'plan_Id';
        plan_Id_input.value = plan_Id;
        formObject.appendChild(plan_Id_input);

        const nombrePlan = document.getElementById('nombrePlan').value;
        const nombrePlan_input = document.createElement('input');
        nombrePlan_input.type = 'hidden';
        nombrePlan_input.name = 'nombrePlan';
        nombrePlan_input.value = nombrePlan;
        formObject.appendChild(nombrePlan_input);


        await window.callFormDbAPI('actualizarNombrePlan', formObject, true);
        // Refrescar el grid de planes en la pestaña principal para que el cambio sea visible
        await window.callFormDbAPI('refreshGridPlanes', formObject, false, 'contenedor-de-planes');
        listenerPlanes();
    }
    // Para cuando se presiona el tab de Planes siempre refresque
    const botChangeDescPlan = document.getElementById('botChangeDescPlan');
    if (botChangeDescPlan) {
        botChangeDescPlan.removeEventListener('click', changeDescPlan);
        botChangeDescPlan.addEventListener('click', changeDescPlan);
    };


}


function listenerEditCertificado() {
    if (typeof window.toggleCamposOcultos === 'function') {
        window.toggleCamposOcultos();
    }

    if (typeof window.verificarVisibilidadBloqueDeclaraciones === 'function') {
        window.verificarVisibilidadBloqueDeclaraciones();
    }

    // 🔑 AJUSTE DE VISIBILIDAD DE PESTAÑAS (Dependientes / Beneficiarios)
    // Lee los valores ocultos inyectados por formEditCert
    const contenedorDatos = document.getElementById('tab_certificados-datos');
    const inputDep = (contenedorDatos || document).querySelector('#cert-indDependientes');
    const inputBen = (contenedorDatos || document).querySelector('#cert-indBeneficiarios');
    const valDep = inputDep?.value;
    const valBen = inputBen?.value;

    const tabsDep = document.querySelectorAll('#li-sub-Dependientes');
    tabsDep.forEach(tabDep => {
        if (valDep === 'S') {
            tabDep.classList.remove('d-none');
        } else {
            tabDep.classList.add('d-none');
        }
    });

    const tabsBen = document.querySelectorAll('#li-sub-Beneficiarios');
    tabsBen.forEach(tabBen => {
        if (valBen === 'S') {
            tabBen.classList.remove('d-none');
        } else {
            tabBen.classList.add('d-none');
        }
    });

    // 🔄 ESTADO DINÁMICO DEL BOTÓN SEGÚN PESTAÑA ACTIVA
    const updateSaveButtonState = () => {
        const activeSubTab = document.querySelector('#tab-datos .nav-tabs .nav-link.active');
        const href = activeSubTab ? activeSubTab.getAttribute('href') : '';
        const isGenerales = (!href || href === '#tab-sub-datos');

        const botSaveCertIA = document.querySelectorAll('.action-certificado-save-IA');
        botSaveCertIA.forEach(button => {
            button.dataset.mode = isGenerales ? 'IA' : 'SOLO_GUARDAR';
            if (isGenerales) {
                button.innerHTML = `<i class="ti ti-save me-2"></i> Calcular y Grabar`;
                button.classList.remove('btn-success');
                button.classList.add('btn-danger');
            } else {
                button.innerHTML = `<i class="ti ti-device-floppy me-2"></i> Guardar`;
                button.classList.remove('btn-danger');
                button.classList.add('btn-success');
            }
        });
    };

    updateSaveButtonState();

    const subTabLinks = document.querySelectorAll('#tab-datos .nav-tabs a[data-bs-toggle="tab"]');
    subTabLinks.forEach(tabLink => {
        if (!tabLink.dataset.saveStateBound) {
            tabLink.dataset.saveStateBound = 'true';
            tabLink.addEventListener('shown.bs.tab', updateSaveButtonState);
            tabLink.addEventListener('click', () => setTimeout(updateSaveButtonState, 50));
        }
    });

    // editar certificado (IA / SOLO_GUARDAR)
    const botSaveCertIA = document.querySelectorAll('.action-certificado-save-IA');
    botSaveCertIA.forEach(button => {
        if (button.dataset.listenerAttached) return;
        button.dataset.listenerAttached = 'true';
        button.addEventListener('click', async (event) => {
            event.preventDefault();

            // Validar porcentajes de beneficiarios en el DOM antes de guardar
            const rowsBen = document.querySelectorAll('#beneficiarios-body tr:not(.no-data-row)');
            if (rowsBen.length > 0) {
                const porTipo = {};
                let hasData = false;
                rowsBen.forEach(row => {
                    const nombres = row.querySelector('input[name*="[nombres]"]')?.value || '';
                    if (nombres.trim() !== '') {
                        hasData = true;
                        const tipoSelect = row.querySelector('select[name*="[tipo]"]');
                        const tipo = (tipoSelect?.value || 'PRIMARIO').toUpperCase();
                        const pctInput = row.querySelector('input[name*="[porcentaje]"]');
                        const pct = parseFloat(pctInput?.value) || 0;
                        if (!porTipo[tipo]) porTipo[tipo] = 0;
                        porTipo[tipo] += pct;
                    }
                });

                if (hasData) {
                    for (const tipo in porTipo) {
                        if (porTipo[tipo] !== 100) {
                            const errorMsg = `La sumatoria de los porcentajes para los beneficiarios de tipo ${tipo} debe ser exactamente 100%. Actualmente es ${porTipo[tipo]}%.`;
                            if (typeof window.showToast === 'function') {
                                window.showToast(errorMsg, 'error');
                            } else {
                                alert(errorMsg);
                            }
                            return;
                        }
                    }
                }
            }

            const isGeneralesTab = (button.dataset.mode !== 'SOLO_GUARDAR');
            const btnTarget = event.currentTarget;
            const originalContent = btnTarget.innerHTML;
            btnTarget.disabled = true;
            const spinnerText = isGeneralesTab ? 'Calculando primas...' : 'Guardando cambios...';
            btnTarget.innerHTML = `<span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span> ${spinnerText}`;

            try {
                const operacion = document.getElementById('operacion');
                if (operacion) operacion.value = isGeneralesTab ? 'IA' : 'SOLO_GUARDAR';
                const funcBackEnd = 'formEditCert';
                const formObject = document.getElementById('form-add-poliza');
                const divDestino = 'tab_certificados-datos';

                // Guardar y calcular el certificado (IA para Generales, SOLO_GUARDAR para otras pestañas)
                await window.callFormDbAPI('updateCert', formObject, true);

                // Sincronización visual (frontend) para que Datos Generales no quede desfasado
                try {
                    const checkIndCliente = document.querySelector('input[name="pago_indClientePaga"][value="S"]');
                    const isClientePagaDirecto = (checkIndCliente && checkIndCliente.checked) ? 'S' : 'N';

                    if (isClientePagaDirecto === 'S') {
                        const certCant = document.getElementById('pago-cantidad')?.value;
                        const certFrec = document.getElementById('pago-frecuencia')?.value;
                        const certTipoFac = document.getElementById('cert-tipoFacturacion')?.value;
                        const certMetodo = document.getElementById('pago-metodo')?.value;
                        const certInfo = document.getElementById('cert-informacion-pago')?.value;
                        const certRecargo = document.getElementById('pago-recargo')?.value;

                        if (certCant && document.getElementById('input-pagoCantidad')) document.getElementById('input-pagoCantidad').value = certCant;
                        if (certFrec && document.getElementById('input-pagoFrecuencia')) document.getElementById('input-pagoFrecuencia').value = certFrec;
                        if (certTipoFac && document.getElementById('input-tipoFacturacion')) document.getElementById('input-tipoFacturacion').value = certTipoFac;
                        if (certMetodo && document.getElementById('input-pagoMetodo')) document.getElementById('input-pagoMetodo').value = certMetodo;
                        if (certRecargo && document.getElementById('input-pagoRecargo')) document.getElementById('input-pagoRecargo').value = certRecargo;

                        if (certInfo && document.getElementById('input-pagoInformacion')) {
                            const infoSelect = document.getElementById('input-pagoInformacion');
                            if (!Array.from(infoSelect.options).some(opt => opt.value === certInfo)) {
                                infoSelect.add(new Option(certInfo, certInfo));
                            }
                            infoSelect.value = certInfo;
                        }
                        const mainCheck = document.getElementById('input-indClientePaga');
                        if (mainCheck) mainCheck.checked = true;
                    } else {
                        const mainCheck = document.getElementById('input-indClientePaga');
                        if (mainCheck) mainCheck.checked = false;

                        const certInfo = document.getElementById('cert-informacion-pago')?.value;
                        if (certInfo && document.getElementById('input-pagoInformacion')) {
                            const infoSelect = document.getElementById('input-pagoInformacion');
                            if (!Array.from(infoSelect.options).some(opt => opt.value === certInfo)) {
                                infoSelect.add(new Option(certInfo, certInfo));
                            }
                            infoSelect.value = certInfo;
                        }
                    }
                } catch (eSync) {
                    console.warn("[Auto-Save] Error en sincronización visual de Datos Generales", eSync);
                }

                await window.callFormDbAPI(funcBackEnd, formObject, false, divDestino);

                // EXTRAER Y ACTUALIZAR DEPENDIENTES Y BENEFICIARIOS
                const divDep = document.getElementById('hidden-dependientes-data');
                if (divDep) {
                    const tabDep = document.getElementById('tab-sub-Dependientes');
                    if (tabDep) tabDep.innerHTML = divDep.innerHTML;
                    divDep.remove();
                }

                const divBen = document.getElementById('hidden-beneficiarios-data');
                if (divBen) {
                    const tabBen = document.getElementById('tab-sub-Beneficiarios');
                    if (tabBen) tabBen.innerHTML = divBen.innerHTML;
                    divBen.remove();
                }

                listenerEditCertificado();
            } catch (err) {
                console.error("[Certificado Save] Error:", err);
            } finally {
                btnTarget.disabled = false;
                updateSaveButtonState();
            }
        });
    });

    // El listener action-nuevo-movimiento ahora se maneja por Event Delegation Global (abajo)

} // CIERRE de listenerEditCertificado

    /**
     * @description Muestra un diálogo para registrar un nuevo movimiento en un certificado.
     * @param {string} polizaId - El ID de la póliza.
     * @param {string} certificadoNumero - El número del certificado.
     */
    async function MostrarDialogoNuevoMovimiento(polizaId, clienteId, hasta, certificadoNumero, nivel) {
        // 1. Obtener la lista de tipos de movimiento desde el backend
        const formObj = document.createElement('form');

        const inputPolizaId = document.createElement('input');
        inputPolizaId.name = 'polizaId';
        inputPolizaId.value = polizaId; 
        formObj.appendChild(inputPolizaId);

        const inputclienteId = document.createElement('input');
        inputclienteId.name = 'clienteId';
        inputclienteId.value = clienteId; 
        formObj.appendChild(inputclienteId);

        if (nivel) {
            const inputNivel = document.createElement('input');
            inputNivel.name = 'nivel_aplicacion';
            inputNivel.value = nivel; 
            formObj.appendChild(inputNivel);
        }

        let tiposMovimientoOptions = '<option value="">-- Seleccione un tipo --</option>';
        try {
            const response = await window.callFormDbAPI('GetMovimientosPolizasActivos', formObj, false);
            if (response && response.data) {
                const tiposActivos = response.data;
                tiposActivos.forEach(tipo => {
                    const isSelected = tipo.isDefault ? 'selected' : '';
                    // Mantenemos tipo.descripcion como value por compatibilidad con el switch estático temporal
                    tiposMovimientoOptions += `<option value="${tipo.descripcion}" data-codigo="${tipo.codigo}" ${isSelected}>${tipo.codigo} - ${tipo.descripcion}</option>`;
                });
            }
        } catch (error) {
            console.error('Error al cargar los tipos de movimiento:', error);
            tiposMovimientoOptions = '<option value="">Error al cargar datos</option>';
        }

        let planesOptions = '<option value="">-- Seleccione el nuevo plan --</option>';
        try {
            // Se asume la existencia de un método 'getPolizaPlanes' que devuelve los planes de una póliza.
            const response = await window.callFormDbAPI('getPolizaPlanes', formObj, false);
            if (response && response.data && Array.isArray(response.data.planes)) {
                response.data.planes.forEach(plan => {
                    planesOptions += `<option value="${plan._id}">${plan.descripcion}</option>`;
                });
            }
        } catch (error) {
            console.error('Error al cargar los planes de la póliza:', error);
            planesOptions = '<option value="">Error al cargar planes</option>';
        }


        let afiliadasOptions = '<option value="">-- Seleccione la nueva afiliada --</option>';

        try {
            const response = await window.callFormDbAPI('getAfiliadas', formObj, false);


            // AJUSTE CLAVE: Accedemos a response.data.data porque ahí es donde viene el arreglo
            const arregloAfiliadas = response.data;

            if (Array.isArray(arregloAfiliadas)) {
                arregloAfiliadas.forEach(afiliada => {
                    // Comparamos el _id de la afiliada con el propietario del certificado

                    afiliadasOptions += `<option value="${afiliada.codigo}">${afiliada.nombre}</option>`;
                });
            } else {
                console.warn('Omnia Log: No se encontró el arreglo en response.data.data', response);
                afiliadasOptions = '<option value="">No hay afiliadas disponibles</option>';
            }

        } catch (error) {
            console.error('Error al cargar las afiliadas en el diálogo:', error);
            afiliadasOptions = '<option value="">Error al cargar afiliadas</option>';
        }


        const hoy = new Date().toISOString().split('T')[0];
        // 2. Construir el HTML del cuerpo del diálogo
        const dialogBodyHtml = `
            <form id="form-nuevo-movimiento-certificado">
                <input type="hidden" name="polizaId" value="${polizaId}">
                <input type="hidden" name="_id" value="${polizaId}">
                <input type="hidden" name="numcert" value="${certificadoNumero}">
                <input type="hidden" name="certificadoNumero" value="${certificadoNumero}">
    
                <div class="mb-3">
                    <label for="tipoMovimiento" class="form-label required">Tipo de Movimiento</label>
                    <select id="tipoMovimiento" name="movimiento.tipoMovimiento" class="form-select">
                        ${tiposMovimientoOptions}
                    </select>
                </div>
    
               <!-- Sección para CAMBIO DE PLAN (inicialmente oculta) -->
               <div id="nuevo-plan-container" class="mb-3" style="display: none;">
                   <label for="nuevoPlanId" class="form-label required">Nuevo Plan</label>
                   <select id="nuevoPlanId" name="movimiento.nuevoPlanId" class="form-select">
                       ${planesOptions}
                   </select>
               </div>
                                
                <!-- Sección para CAMBIO DE AFILIADA (inicialmente oculta) -->
                <div id="nueva-afiliada-container" class="mb-3" style="display: none;">
                    <label for="nuevaAfiliadaId" class="form-label required">Nueva Afiliada</label>
                    <select id="nuevaAfiliadaId" name="movimiento.nuevaAfiliadaId" class="form-select">
                        ${afiliadasOptions}
                    </select>
                </div>

                <!-- Sección para INCLUSION DE BIENES / UBICACIONES (017) -->
                <div id="inclusion-bienes-container" class="mb-3" style="display: none;">
                    <label for="bienIdIncluir" class="form-label required text-success font-bold">
                        <i class="ti ti-box-plus me-1"></i> Bien / Ubicación a Incluir *
                    </label>
                    <select id="bienIdIncluir" name="movimiento.bienIdIncluir" class="form-select">
                        <option value="">-- Seleccione el bien / ubicación a incluir --</option>
                    </select>
                    <small class="form-text text-muted">Seleccione el bien del plan maestro a incluir en este certificado.</small>
                </div>

                <!-- Sección para EXCLUSION DE BIENES / UBICACIONES (018) -->
                <div id="exclusion-bienes-container" class="mb-3" style="display: none;">
                    <label for="bienIdExcluido" class="form-label required text-danger font-bold">
                        <i class="ti ti-box me-1"></i> Bien / Ubicación a Excluir
                    </label>
                    <select id="bienIdExcluido" name="movimiento.bienIdExcluido" class="form-select">
                        <option value="">-- Seleccione el bien / ubicación a excluir --</option>
                    </select>
                    <small class="form-text text-muted">Seleccione el bien a excluir.</small>
                </div>

                <!-- Sección para INCLUSION DE COBERTURAS (035) -->
                <div id="inclusion-coberturas-container" class="mb-3" style="display: none;">
                    <label for="coberturaIdIncluir" class="form-label required text-success font-bold">
                        <i class="ti ti-shield-plus me-1"></i> Cobertura a Incluir *
                    </label>
                    <select id="coberturaIdIncluir" name="movimiento.coberturaIdIncluir" class="form-select">
                        <option value="">-- Seleccione la cobertura del plan maestro a incluir --</option>
                    </select>
                    <small class="form-text text-muted">Seleccione la cobertura del plan maestro a incluir en este certificado.</small>
                </div>

                <!-- Sección para EXCLUSION DE COBERTURAS (036) -->
                <div id="exclusion-coberturas-container" class="mb-3" style="display: none;">
                    <label for="coberturaIdExcluida" class="form-label required text-danger font-bold">
                        <i class="ti ti-shield-x me-1"></i> Cobertura a Excluir
                    </label>
                    <select id="coberturaIdExcluida" name="movimiento.coberturaIdExcluida" class="form-select">
                        <option value="">-- Seleccione la cobertura a excluir --</option>
                    </select>
                    <small class="form-text text-muted">Seleccione la cobertura a excluir.</small>
                </div>

                <!-- Sección para ENDOSO ACLARATORIO (019) -->
                <div id="aclaratorio-text-container" class="mb-3" style="display: none;">
                    <label for="textoAclaratorio" class="form-label required text-primary font-bold">
                        <i class="ti ti-file-text me-1"></i> Texto / Aclaración del Endoso *
                    </label>
                    <textarea id="textoAclaratorio" name="movimiento.textoAclaratorio" class="form-control" rows="3" placeholder="Ingrese el texto o aclaración del endoso aclaratorio..."></textarea>
                    <small class="form-text text-muted">Texto aclaratorio que se registrará con este endoso a nivel de póliza.</small>
                </div>

                <!-- Sección para AUMENTO DE SUMA ASEGURADA (020) -->
                <div id="aumento-suma-container" class="mb-3" style="display: none;">
                    <!-- Caso: Certificado SOLO con Datos Particulares (Coberturas) -->
                    <div id="aumento-suma-coberturas-sub" class="row">
                        <div class="col-md-6 mb-3">
                            <label for="coberturaIdAumento" class="form-label required text-success font-bold">
                                <i class="ti ti-shield-up me-1"></i> Cobertura a Aumentar *
                            </label>
                            <select id="coberturaIdAumento" name="movimiento.coberturaIdAumento" class="form-select">
                                <option value="">-- Seleccione la cobertura --</option>
                            </select>
                            <small class="form-text text-muted">Seleccione la cobertura a la cual se le aplicará el aumento.</small>
                        </div>
                        <div class="col-md-6 mb-3">
                            <label for="nuevaSumaAsegurada" class="form-label required text-success font-bold">
                                <i class="ti ti-cash me-1"></i> Nueva Suma Asegurada *
                            </label>
                            <input type="number" step="0.01" min="0.01" id="nuevaSumaAsegurada" name="movimiento.nuevaSumaAsegurada" class="form-control" placeholder="0.00">
                            <small class="form-text text-muted">Ingrese la nueva suma asegurada.</small>
                        </div>
                    </div>

                    <!-- Caso: Certificado CON BIENES / UBICACIONES -->
                    <div id="aumento-suma-bienes-sub" style="display: none;">
                        <label class="form-label required text-success font-bold mb-2">
                            <i class="ti ti-building me-1"></i> Aumento de Suma Asegurada por Bien / Ubicación
                        </label>
                        <div class="table-responsive border rounded p-2 bg-light">
                            <table class="table table-sm table-striped mb-0 align-middle">
                                <thead>
                                    <tr>
                                        <th class="text-center" style="width: 90px;">Estado</th>
                                        <th>Código</th>
                                        <th>Bien / Ubicación</th>
                                        <th class="text-end">Suma Actual</th>
                                        <th class="text-end" style="width: 180px;">Nueva Suma</th>
                                    </tr>
                                </thead>
                                <tbody id="bienes-aumento-tbody">
                                    <!-- Se llena dinámicamente -->
                                </tbody>
                            </table>
                        </div>
                        <small class="form-text text-muted mt-1 d-block">Ingrese la nueva suma asegurada para los bienes que desea aumentar.</small>
                    </div>
                </div>

                <!-- Sección para DISMINUCION DE SUMA ASEGURADA (021) -->
                <div id="disminucion-suma-container" class="mb-3" style="display: none;">
                    <!-- Caso: Certificado SOLO con Datos Particulares (Coberturas) -->
                    <div id="disminucion-suma-coberturas-sub" class="row">
                        <div class="col-md-6 mb-3">
                            <label for="coberturaIdDisminucion" class="form-label required text-warning font-bold">
                                <i class="ti ti-shield-down me-1"></i> Cobertura a Disminuir *
                            </label>
                            <select id="coberturaIdDisminucion" name="movimiento.coberturaIdDisminucion" class="form-select">
                                <option value="">-- Seleccione la cobertura --</option>
                            </select>
                            <small class="form-text text-muted">Seleccione la cobertura a la cual se le aplicará la disminución.</small>
                        </div>
                        <div class="col-md-6 mb-3">
                            <label for="nuevaSumaAseguradaDisminucion" class="form-label required text-warning font-bold">
                                <i class="ti ti-cash me-1"></i> Nueva Suma Asegurada *
                            </label>
                            <input type="number" step="0.01" min="0" id="nuevaSumaAseguradaDisminucion" name="movimiento.nuevaSumaAsegurada" class="form-control" placeholder="0.00">
                            <small class="form-text text-muted">Ingrese la nueva suma asegurada.</small>
                        </div>
                    </div>

                    <!-- Caso: Certificado CON BIENES / UBICACIONES -->
                    <div id="disminucion-suma-bienes-sub" style="display: none;">
                        <label class="form-label required text-warning font-bold mb-2">
                            <i class="ti ti-building me-1"></i> Disminución de Suma Asegurada por Bien / Ubicación
                        </label>
                        <div class="table-responsive border rounded p-2 bg-light">
                            <table class="table table-sm table-striped mb-0 align-middle">
                                <thead>
                                    <tr>
                                        <th class="text-center" style="width: 90px;">Estado</th>
                                        <th>Código</th>
                                        <th>Bien / Ubicación</th>
                                        <th class="text-end">Suma Actual</th>
                                        <th class="text-end" style="width: 180px;">Nueva Suma</th>
                                    </tr>
                                </thead>
                                <tbody id="bienes-disminucion-tbody">
                                    <!-- Se llena dinámicamente -->
                                </tbody>
                            </table>
                        </div>
                        <small class="form-text text-muted mt-1 d-block">Ingrese la nueva suma asegurada para los bienes que desea disminuir.</small>
                    </div>
                </div>

               <!--
                <div class="row">
                    <div class="col-md-6 mb-3">
                        <label for="fechaMovimiento" class="form-label required">Fecha del Movimiento</label>
                        <input type="date" id="fechaMovimiento" name="movimiento.fechaMovimiento" class="form-control">
                    </div>
    
                    <div class="col-md-6 mb-3">
                        <label for="apartirDe" class="form-label">A partir de</label>
                        <input type="date" id="apartirDe" name="movimiento.apartirDe" class="form-control">
                    </div>
                   
                </div>
               -->
                <div class="row">
                    <div class="col-md-6 mb-3">
                        <label for="desde" class="form-label">Vigencia Desde</label>
                        <input type="date" id="desde" name="movimiento.desde" class="form-control" value="${hoy}">
                    </div>
                    <div class="col-md-6 mb-3">
                        <label for="hasta" class="form-label">Vigencia Hasta</label>
                        <input type="date" id="hasta" name="movimiento.hasta" class="form-control" value="${hasta}">
                    </div>
                </div>

                <div class="mb-3" id="nuevo-salario" style="display: none;">
                    <label for="nuevoSalario" class="form-label">Nuevo Salario</label>
                    <input type="text" id="nuevoSalario" name="movimiento.nuevoSalario" class="form-control input-mask-number" value="0.00">
                </div>                
    
                <div class="mb-3 form-check" id="container-aplicar-todo" style="display: none;">
                    <input type="checkbox" class="form-check-input" id="aplicarTodoGrupo" name="movimiento.aplicarTodoGrupo">
                    <label class="form-check-label" for="aplicarTodoGrupo">
                        <strong>¿Aplicar a todos los certificados?</strong> 
                        <small class="text-muted d-block">Si se marca, el cambio afectará a todos los certificados de esta póliza.</small>
                    </label>
                </div>

                <div class="row">
                    <div class="col-md-6 mb-3">
                        <label for="estadoActuarial" class="form-label">Estado Movimiento</label>
                        <!-- Solo visual, el backend rige el estado final actuarial según la operación -->
                        <input type="text" id="estadoActuarial" class="form-control" value="REGISTRO" readonly>
                    </div>
                    <div class="col-md-6 mb-3">
                        <label for="estadoMovimiento" class="form-label">Estado Cálculo</label>
                        <!-- Este campo envía la bandera al motor de cálculo -->
                        <input type="text" id="estadoMovimiento" name="movimiento.estadoMovimiento" class="form-control" value="PENDIENTE" readonly>
                    </div>
                </div>
            </form>
        `;

        // 3. Mostrar el diálogo de confirmación
        window.showConfirmDialog(
            `Registrar Nuevo Movimiento al Certificado #${certificadoNumero}`,
            dialogBodyHtml,
            async () => {
                const formObject = document.getElementById('form-nuevo-movimiento-certificado');

                if (formObject) {
                    // Aquí se llamaría a la fachada del backend para guardar el movimiento.
                    // Ejemplo: await window.callFormDbAPI('guardarMovimientoCertificado', formMovimiento, true);

                    // 1. Llamar al Façade correspondiente (deletePolizas o anulaPoliza)
                    // Se asume que ambas funciones de Façade aceptan un objeto con el ID
                    const resMov = await window.callFormDbAPI('crearMovimientoCert', formObject, false);
                    if (resMov && resMov.status === 'error') {
                        const errorMsg = resMov.message || (resMov.data && resMov.data.textbody) || "Ocurrió un error inesperado.";
                        if (typeof window.showToast === 'function') {
                            window.showToast(errorMsg, 'error');
                        }
                        return false;
                    }

                    // Verificar si la operación procesada fue de nivel póliza: 040, 011 u 019
                    const selectTipoMov = formObject.querySelector('[name="movimiento.tipoMovimiento"]');
                    const selectedVal = selectTipoMov ? selectTipoMov.value.toUpperCase() : '';
                    const is040 = selectedVal.includes('040') || selectedVal.includes('REVERSAR');
                    const is011 = selectedVal.includes('011') || (selectedVal.includes('RENOVAC') && !is040);
                    const is019 = selectedVal.includes('019') || selectedVal.includes('ACLARATORIO');

                    const isPolicyRedirect = is040 || is011 || is019 || (resMov && (
                        resMov.isReversarRenovacion || 
                        resMov.isRenovacion || 
                        resMov.isEndosoAclaratorio ||
                        (resMov.data && (resMov.data.isReversarRenovacion || resMov.data.isRenovacion || resMov.data.isEndosoAclaratorio))
                    ));

                    if (isPolicyRedirect) {
                        const numPolizaSearch = (resMov && resMov.data && resMov.data.numeroPoliza)
                            || (resMov && resMov.data && resMov.data.poliza && resMov.data.poliza.numero)
                            || (resMov && resMov.numeroPoliza)
                            || (resMov && resMov.poliza && resMov.poliza.numero)
                            || '';

                        console.log('[polizas.js 011/040] Operación de póliza completada. Redirigiendo a lista de pólizas para consultar:', numPolizaSearch);

                        if (typeof window.callFormGenAPI === 'function') {
                            if (typeof mostrarSpinnerListarPolizas === 'function') {
                                mostrarSpinnerListarPolizas();
                            }
                            await window.callFormGenAPI('ListarPolizas', false, numPolizaSearch ? { page: 1, search: numPolizaSearch } : { page: 1 });
                            return;
                        }
                    }

                    if (resMov && resMov.data && resMov.data.polizaHeader) {
                        const pH = resMov.data.polizaHeader;
                        if (pH.vigenciaHasta) {
                            const inpH = document.getElementById('input-vigenciaHasta') || document.querySelector('input[name="vigencia.hasta"]');
                            if (inpH) inpH.value = pH.vigenciaHasta;
                        }
                        if (pH.vigenciaDesde) {
                            const inpD = document.getElementById('input-vigenciaDesde') || document.querySelector('input[name="vigencia.desde"]');
                            if (inpD) inpD.value = pH.vigenciaDesde;
                        }
                        if (pH.estado) {
                            const inpE = document.getElementById('input-estado') || document.querySelector('select[name="estado"]');
                            if (inpE) inpE.value = pH.estado;
                        }
                    }
                    // 2. Después de la acción, refrescar el listado
                    await window.callFormDbAPI('refreshGridCert', formObject, false, 'contenedor-de-certificados');
                      await window.callFormDbAPI('refreshGridOperaciones', formObject, false, 'contenedor-de-operaciones');
                    // activateTab('tab-Certificados');                              
                    await window.callFormDbAPI('formEditCert', formObject, false, 'tab_certificados-datos');

                    activateTab('tab-datos');
                    // luego agrega los listener a los certificados ya regrescados
                    listenerCerficados();
                    OtrosControles();
                    if (typeof window.toggleCamposOcultos === 'function') {
                        window.toggleCamposOcultos();
                    }

                    console.log('Confirmado. El formulario para enviar es:', formObject);

                    //  window.showToast('Movimiento registrado (simulación).', 'success');

                    // Opcional: Refrescar la vista o el grid si es necesario.
                }
            },
            'md' // Tamaño del diálogo: 'sm', 'md', 'lg', 'xl'
        );

        // 4. Lógica post-renderizado del diálogo para mostrar/ocultar el combo de planes
        const tipoMovimientoSelect = document.getElementById('tipoMovimiento');
        const nuevoPlanContainer = document.getElementById('nuevo-plan-container');
        const nuevoPlanSelect = document.getElementById('nuevoPlanId');

        if (tipoMovimientoSelect && nuevoPlanContainer && nuevoPlanSelect) {
            tipoMovimientoSelect.addEventListener('change', () => {
                // Muestra o esconde Nuevo Plan
                const esCambioDePlan = tipoMovimientoSelect.value === 'CAMBIO DE PLAN';
                nuevoPlanContainer.style.display = esCambioDePlan ? 'block' : 'none';
                nuevoPlanSelect.required = esCambioDePlan;


            });
        }


        const nuevaAfiliadaContainer = document.getElementById('nueva-afiliada-container');
        const nuevaAfiliadaSelect = document.getElementById('nuevaAfiliadaId');

        if (tipoMovimientoSelect) {
            tipoMovimientoSelect.addEventListener('change', () => {
                // Muestra o esconde "Nuevo Plan"
                const esCambioDePlan = tipoMovimientoSelect.value === 'CAMBIO DE PLAN';
                if (nuevoPlanContainer) nuevoPlanContainer.style.display = esCambioDePlan ? 'block' : 'none';
                if (nuevoPlanSelect) nuevoPlanSelect.required = esCambioDePlan;

                // Muestra o esconde "Nueva Afiliada"
                const esCambioDeAfiliada = tipoMovimientoSelect.value === 'CAMBIO DE AFILIADA';
                if (nuevaAfiliadaContainer) nuevaAfiliadaContainer.style.display = esCambioDeAfiliada ? 'block' : 'none';
                if (nuevaAfiliadaSelect) nuevaAfiliadaSelect.required = esCambioDeAfiliada;
            });
        }

        const nuevoSalarioContainer = document.getElementById('nuevo-salario');
        const nuevoSalario = document.getElementById('nuevoSalario');

        if (tipoMovimientoSelect) {
            tipoMovimientoSelect.addEventListener('change', () => {
                const esAmentoDeSalario = tipoMovimientoSelect.value === 'AUMENTO DE SALARIO';
                nuevoSalarioContainer.style.display = esAmentoDeSalario ? 'block' : 'none';
                nuevoSalario.required = esAmentoDeSalario;

                // Autocalcular vigencia para 011 RENOVACIÓN
                const selectedOpt = tipoMovimientoSelect.options[tipoMovimientoSelect.selectedIndex];
                const valUpper = (tipoMovimientoSelect.value || '').toUpperCase();
                const codigoVal = selectedOpt ? (selectedOpt.getAttribute('data-codigo') || '') : '';
                const esRenovacion = codigoVal === '011' || (valUpper.includes('RENOVAC') && !valUpper.includes('REVERSAR'));

                if (esRenovacion) {
                    const desdeInput = document.getElementById('desde');
                    const hastaInput = document.getElementById('hasta');

                    const polizaHastaEl = document.getElementById('input-vigenciaHasta') || document.querySelector('input[name="vigencia.hasta"]');
                    const polizaHastaVal = polizaHastaEl ? polizaHastaEl.value : hasta;

                    if (polizaHastaVal && desdeInput) {
                        desdeInput.value = polizaHastaVal;

                        if (hastaInput) {
                            try {
                                const dParts = polizaHastaVal.split('-');
                                if (dParts.length === 3) {
                                    const nextYear = parseInt(dParts[0], 10) + 1;
                                    hastaInput.value = `${nextYear}-${dParts[1]}-${dParts[2]}`;
                                } else {
                                    const dObj = new Date(polizaHastaVal);
                                    if (!isNaN(dObj.getTime())) {
                                        dObj.setFullYear(dObj.getFullYear() + 1);
                                        hastaInput.value = dObj.toISOString().split('T')[0];
                                    }
                                }
                            } catch (e) {
                                console.warn('[polizas.js] Error autocalculando vigencia 011:', e);
                            }
                        }
                    }
                }
            });
        }

        const inclusionBienesContainer = document.getElementById('inclusion-bienes-container');
        const bienIdIncluirSelect = document.getElementById('bienIdIncluir');

        if (tipoMovimientoSelect) {
            const updateInclusionBienes = async () => {
                const selectedOpt = tipoMovimientoSelect.options[tipoMovimientoSelect.selectedIndex];
                const valUpper = (tipoMovimientoSelect.value || '').toUpperCase();
                const codigoVal = selectedOpt ? (selectedOpt.getAttribute('data-codigo') || '') : '';

                const esInclusionBienes = codigoVal === '017' || valUpper.includes('INCLUSION DE BIENES') || valUpper.includes('INCLUSIÓN DE BIENES') || valUpper.includes('INCLUSION DE UBICACIONES') || valUpper.includes('INCLUSIÓN DE UBICACIONES') || valUpper.includes('017');

                if (inclusionBienesContainer) {
                    inclusionBienesContainer.style.display = esInclusionBienes ? 'block' : 'none';
                    if (bienIdIncluirSelect) {
                        bienIdIncluirSelect.required = esInclusionBienes;
                        bienIdIncluirSelect.disabled = !esInclusionBienes;
                    }
                }

                if (esInclusionBienes && bienIdIncluirSelect && (!bienIdIncluirSelect.dataset.loaded || bienIdIncluirSelect.options.length <= 1)) {
                    bienIdIncluirSelect.innerHTML = '<option value="">-- Cargando bienes disponibles... --</option>';
                    try {
                        const formBienes = document.createElement('form');
                        const inpP = document.createElement('input');
                        inpP.name = 'polizaId';
                        inpP.value = polizaId;
                        formBienes.appendChild(inpP);

                        if (certificadoNumero) {
                            const inpC = document.createElement('input');
                            inpC.name = 'numcert';
                            inpC.value = certificadoNumero;
                            formBienes.appendChild(inpC);
                        }

                        const inpM = document.createElement('input');
                        inpM.name = 'modo';
                        inpM.value = 'inclusion';
                        formBienes.appendChild(inpM);

                        const resBienes = await window.callFormDbAPI('getCertificadoBienes', formBienes, false);
                        let list = [];
                        if (resBienes && resBienes.data) {
                            if (Array.isArray(resBienes.data.bienes)) list = resBienes.data.bienes;
                            else if (Array.isArray(resBienes.data)) list = resBienes.data;
                        } else if (resBienes && Array.isArray(resBienes.bienes)) {
                            list = resBienes.bienes;
                        }

                        const isClean = (str) => {
                            if (!str || typeof str !== 'string') return '';
                            const t = str.trim();
                            if (t === '' || t.toUpperCase() === 'N/A' || t.toUpperCase() === 'UNDEFINED' || t.toUpperCase() === 'NULL') return '';
                            return t;
                        };

                        let opts = '<option value="">-- Seleccione el bien / ubicación a incluir --</option>';
                        if (list.length > 0) {
                            const seenSet = new Set();
                            list.forEach((b, idx) => {
                                const bId = b._id || b.bienId || b.id || b.codigo || `bien-${idx}`;
                                const cleanCod = isClean(b.codigo);
                                const cleanDesc = isClean(b.nombre) || isClean(b.descripcion) || isClean(b.identificacion) || `Bien #${idx + 1}`;

                                const key = b._id ? String(b._id) : (b.bienId ? String(b.bienId) : `${cleanCod}-${cleanDesc}`);
                                if (seenSet.has(key)) return;
                                seenSet.add(key);

                                const rawCode = (cleanCod && !cleanCod.startsWith('bien-')) ? `[${cleanCod}] ` : '';
                                const bSuma = (b.sumaAsegurada && b.sumaAsegurada > 0) ? ` - Suma: Q${Number(b.sumaAsegurada).toLocaleString('es-GT', {minimumFractionDigits: 2})}` : '';
                                opts += `<option value="${bId}">${rawCode}${cleanDesc}${bSuma}</option>`;
                            });
                        } else {
                            opts = '<option value="">-- No hay bienes del plan maestro pendientes de incluir --</option>';
                        }
                        bienIdIncluirSelect.innerHTML = opts;
                        bienIdIncluirSelect.dataset.loaded = 'true';
                    } catch (e) {
                        console.error('Error cargando bienes para inclusión 017:', e);
                        bienIdIncluirSelect.innerHTML = '<option value="">-- Seleccione el bien / ubicación a incluir --</option>';
                    }
                }
            };

            tipoMovimientoSelect.addEventListener('change', updateInclusionBienes);
            setTimeout(updateInclusionBienes, 50);
            setTimeout(updateInclusionBienes, 350);
        }

        const exclusionBienesContainer = document.getElementById('exclusion-bienes-container');
        const bienIdExcluidoSelect = document.getElementById('bienIdExcluido');

        if (tipoMovimientoSelect) {
            const updateExclusionBienes = async () => {
                const selectedOpt = tipoMovimientoSelect.options[tipoMovimientoSelect.selectedIndex];
                const valUpper = (tipoMovimientoSelect.value || '').toUpperCase();
                const codigoVal = selectedOpt ? (selectedOpt.getAttribute('data-codigo') || '') : '';

                const esExclusionBienes = codigoVal === '018' || valUpper.includes('EXCLUSION DE BIENES') || valUpper.includes('EXCLUSIÓN DE BIENES') || valUpper.includes('EXCLUSION DE UBICACIONES') || valUpper.includes('EXCLUSIÓN DE UBICACIONES') || valUpper.includes('018');

                if (exclusionBienesContainer) {
                    exclusionBienesContainer.style.display = esExclusionBienes ? 'block' : 'none';
                    if (bienIdExcluidoSelect) {
                        bienIdExcluidoSelect.required = esExclusionBienes;
                        bienIdExcluidoSelect.disabled = !esExclusionBienes;
                    }
                }

                if (esExclusionBienes && bienIdExcluidoSelect && (!bienIdExcluidoSelect.dataset.loaded || bienIdExcluidoSelect.options.length <= 1)) {
                    bienIdExcluidoSelect.innerHTML = '<option value="">-- Cargando bienes... --</option>';
                    try {
                        const formBienes = document.createElement('form');
                        const inpP = document.createElement('input');
                        inpP.name = 'polizaId';
                        inpP.value = polizaId;
                        formBienes.appendChild(inpP);

                        if (certificadoNumero) {
                            const inpC = document.createElement('input');
                            inpC.name = 'numcert';
                            inpC.value = certificadoNumero;
                            formBienes.appendChild(inpC);
                        }

                        const resBienes = await window.callFormDbAPI('getCertificadoBienes', formBienes, false);
                        let list = [];
                        if (resBienes && resBienes.data) {
                            if (Array.isArray(resBienes.data.bienes)) list = resBienes.data.bienes;
                            else if (Array.isArray(resBienes.data)) list = resBienes.data;
                        } else if (resBienes && Array.isArray(resBienes.bienes)) {
                            list = resBienes.bienes;
                        }

                        const isClean = (str) => {
                            if (!str || typeof str !== 'string') return '';
                            const t = str.trim();
                            if (t === '' || t.toUpperCase() === 'N/A' || t.toUpperCase() === 'UNDEFINED' || t.toUpperCase() === 'NULL') return '';
                            return t;
                        };

                        // Fallback DOM: Si no vinieron bienes de la BD, intentar extraer únicamente de las filas/entradas reales del bien
                        if (list.length === 0) {
                            const containerCert = document.getElementById('tab_certificados-datos') || document.getElementById('form-add-certificado') || document.getElementById('contenedor-de-certificados');
                            const domBienNodes = containerCert ? containerCert.querySelectorAll('tr[data-bien-id], tr[id^="bien-row"], .row-bien, input[name*="bienes_nombre"], input[name*="bienes_descripcion"]') : [];
                            const tempSet = new Set();
                            domBienNodes.forEach((node, idx) => {
                                const row = node.closest('tr') || node.closest('.row') || node;
                                const idInp = row.querySelector('[name*="_id"], [name*="id"], .input-bien-id');
                                const descInp = row.querySelector('[name*="nombre"], [name*="descripcion"], .input-bien-desc');
                                const codInp = row.querySelector('[name*="codigo"], .input-bien-codigo');
                                const bId = row.dataset.bienId || (idInp ? idInp.value : null) || `bien-dom-${idx}`;
                                const rawDesc = (descInp ? descInp.value : null) || row.dataset.bienNombre || row.innerText.trim().split('\n')[0];
                                const bDesc = isClean(rawDesc) || `Bien #${idx + 1}`;
                                const bCode = isClean((codInp ? codInp.value : null) || row.dataset.bienCodigo);

                                if (bDesc && !tempSet.has(bId) && bDesc.toUpperCase() !== 'N/A') {
                                    tempSet.add(bId);
                                    list.push({ _id: bId, codigo: bCode, nombre: bDesc, descripcion: bDesc });
                                }
                            });
                        }

                        let opts = '<option value="">-- Seleccione el bien / ubicación a excluir --</option>';
                        if (list.length > 0) {
                            const seenSet = new Set();
                            list.forEach((b, idx) => {
                                const bId = b._id || b.bienId || b.id || b.codigo || `bien-${idx}`;
                                const cleanCod = isClean(b.codigo);
                                const cleanDesc = isClean(b.nombre) || isClean(b.descripcion) || isClean(b.identificacion) || `Bien #${idx + 1}`;

                                const key = b._id ? String(b._id) : (b.bienId ? String(b.bienId) : `${cleanCod}-${cleanDesc}`);
                                if (seenSet.has(key)) return;
                                seenSet.add(key);

                                const rawCode = (cleanCod && !cleanCod.startsWith('bien-')) ? `[${cleanCod}] ` : '';
                                const bSuma = (b.sumaAsegurada && b.sumaAsegurada > 0) ? ` - Suma: Q${Number(b.sumaAsegurada).toLocaleString('es-GT', {minimumFractionDigits: 2})}` : '';
                                opts += `<option value="${bId}">${rawCode}${cleanDesc}${bSuma}</option>`;
                            });
                        }
                        bienIdExcluidoSelect.innerHTML = opts;
                        bienIdExcluidoSelect.dataset.loaded = 'true';
                    } catch (e) {
                        console.error('Error cargando bienes para exclusión 018:', e);
                        bienIdExcluidoSelect.innerHTML = '<option value="">-- Seleccione el bien / ubicación a excluir --</option>';
                    }
                }
            };

            tipoMovimientoSelect.addEventListener('change', updateExclusionBienes);
            setTimeout(updateExclusionBienes, 50);
            setTimeout(updateExclusionBienes, 350);
        }

        const inclusionCoberturasContainer = document.getElementById('inclusion-coberturas-container');
        const coberturaIdIncluirSelect = document.getElementById('coberturaIdIncluir');

        if (tipoMovimientoSelect) {
            const updateInclusionCoberturas = async () => {
                const selectedOpt = tipoMovimientoSelect.options[tipoMovimientoSelect.selectedIndex];
                const valUpper = (tipoMovimientoSelect.value || '').toUpperCase();
                const codigoVal = selectedOpt ? (selectedOpt.getAttribute('data-codigo') || '') : '';

                const esInclusionCoberturas = codigoVal === '035' || valUpper.includes('INCLUSION DE COBERTURA') || valUpper.includes('INCLUSIÓN DE COBERTURA') || valUpper.includes('INCLUSION DE COBERTURAS') || valUpper.includes('INCLUSIÓN DE COBERTURAS') || valUpper.includes('035');

                if (inclusionCoberturasContainer) {
                    inclusionCoberturasContainer.style.display = esInclusionCoberturas ? 'block' : 'none';
                    if (coberturaIdIncluirSelect) {
                        coberturaIdIncluirSelect.required = esInclusionCoberturas;
                        coberturaIdIncluirSelect.disabled = !esInclusionCoberturas;
                    }
                }

                if (esInclusionCoberturas && coberturaIdIncluirSelect && (!coberturaIdIncluirSelect.dataset.loaded || coberturaIdIncluirSelect.options.length <= 1)) {
                    coberturaIdIncluirSelect.innerHTML = '<option value="">-- Cargando coberturas disponibles... --</option>';
                    try {
                        const formCobs = document.createElement('form');
                        const inpP = document.createElement('input');
                        inpP.name = 'polizaId';
                        inpP.value = polizaId;
                        formCobs.appendChild(inpP);

                        if (certificadoNumero) {
                            const inpC = document.createElement('input');
                            inpC.name = 'numcert';
                            inpC.value = certificadoNumero;
                            formCobs.appendChild(inpC);
                        }

                        const inpM = document.createElement('input');
                        inpM.name = 'modo';
                        inpM.value = 'inclusion';
                        formCobs.appendChild(inpM);

                        const resCobs = await window.callFormDbAPI('getCertificadoCoberturas', formCobs, false);
                        let list = [];
                        if (Array.isArray(resCobs)) {
                            list = resCobs;
                        } else if (resCobs && Array.isArray(resCobs.coberturas)) {
                            list = resCobs.coberturas;
                        } else if (resCobs && resCobs.data) {
                            if (Array.isArray(resCobs.data.coberturas)) list = resCobs.data.coberturas;
                            else if (Array.isArray(resCobs.data)) list = resCobs.data;
                            else if (resCobs.data.data && Array.isArray(resCobs.data.data.coberturas)) list = resCobs.data.data.coberturas;
                            else if (resCobs.data.data && Array.isArray(resCobs.data.data)) list = resCobs.data.data;
                        }

                        const isClean = (str) => {
                            if (!str || typeof str !== 'string') return '';
                            const t = str.trim();
                            if (t === '' || t.toUpperCase() === 'N/A' || t.toUpperCase() === 'UNDEFINED' || t.toUpperCase() === 'NULL') return '';
                            return t;
                        };

                        let opts = '<option value="">-- Seleccione la cobertura del plan maestro a incluir --</option>';
                        if (list.length > 0) {
                            const seenSet = new Set();
                            list.forEach((c, idx) => {
                                const cId = c._id || c.id || c.codigo || `cob-${idx}`;
                                const cleanCod = isClean(c.codigo);
                                const cleanDesc = isClean(c.descripcion) || isClean(c.nombre) || `Cobertura #${idx + 1}`;

                                const key = c._id ? String(c._id) : `${cleanCod}-${cleanDesc}`;
                                if (seenSet.has(key)) return;
                                seenSet.add(key);

                                const rawCode = (cleanCod && !cleanCod.startsWith('cob-')) ? `[${cleanCod}] ` : '';
                                const cSuma = (c.suma && c.suma > 0) ? ` - Suma: Q${Number(c.suma).toLocaleString('es-GT', {minimumFractionDigits: 2})}` : '';
                                opts += `<option value="${cId}">${rawCode}${cleanDesc}${cSuma}</option>`;
                            });
                        } else {
                            opts = '<option value="">-- No hay coberturas del plan maestro pendientes de incluir --</option>';
                        }
                        coberturaIdIncluirSelect.innerHTML = opts;
                        coberturaIdIncluirSelect.dataset.loaded = 'true';
                    } catch (e) {
                        console.error('Error cargando coberturas para inclusión 035:', e);
                        coberturaIdIncluirSelect.innerHTML = '<option value="">-- Seleccione la cobertura del plan maestro a incluir --</option>';
                    }
                }
            };

            tipoMovimientoSelect.addEventListener('change', updateInclusionCoberturas);
            setTimeout(updateInclusionCoberturas, 50);
            setTimeout(updateInclusionCoberturas, 350);
        }

        const exclusionCoberturasContainer = document.getElementById('exclusion-coberturas-container');
        const coberturaIdExcluidaSelect = document.getElementById('coberturaIdExcluida');

        if (tipoMovimientoSelect) {
            const updateExclusionCoberturas = async () => {
                const selectedOpt = tipoMovimientoSelect.options[tipoMovimientoSelect.selectedIndex];
                const valUpper = (tipoMovimientoSelect.value || '').toUpperCase();
                const codigoVal = selectedOpt ? (selectedOpt.getAttribute('data-codigo') || '') : '';

                const esExclusionCoberturas = codigoVal === '036' || valUpper.includes('EXCLUSION DE COBERTURA') || valUpper.includes('EXCLUSIÓN DE COBERTURA') || valUpper.includes('EXCLUSION DE COBERTURAS') || valUpper.includes('EXCLUSIÓN DE COBERTURAS') || valUpper.includes('036');

                if (exclusionCoberturasContainer) {
                    exclusionCoberturasContainer.style.display = esExclusionCoberturas ? 'block' : 'none';
                    if (coberturaIdExcluidaSelect) {
                        coberturaIdExcluidaSelect.required = esExclusionCoberturas;
                        coberturaIdExcluidaSelect.disabled = !esExclusionCoberturas;
                    }
                }

                if (esExclusionCoberturas && coberturaIdExcluidaSelect && (!coberturaIdExcluidaSelect.dataset.loaded || coberturaIdExcluidaSelect.options.length <= 1)) {
                    coberturaIdExcluidaSelect.innerHTML = '<option value="">-- Cargando coberturas... --</option>';
                    try {
                        const formCobs = document.createElement('form');
                        const inpP = document.createElement('input');
                        inpP.name = 'polizaId';
                        inpP.value = polizaId;
                        formCobs.appendChild(inpP);

                        if (certificadoNumero) {
                            const inpC = document.createElement('input');
                            inpC.name = 'numcert';
                            inpC.value = certificadoNumero;
                            formCobs.appendChild(inpC);
                        }

                        const resCobs = await window.callFormDbAPI('getCertificadoCoberturas', formCobs, false);
                        let list = [];
                        if (Array.isArray(resCobs)) {
                            list = resCobs;
                        } else if (resCobs && Array.isArray(resCobs.coberturas)) {
                            list = resCobs.coberturas;
                        } else if (resCobs && resCobs.data) {
                            if (Array.isArray(resCobs.data.coberturas)) list = resCobs.data.coberturas;
                            else if (Array.isArray(resCobs.data)) list = resCobs.data;
                            else if (resCobs.data.data && Array.isArray(resCobs.data.data.coberturas)) list = resCobs.data.data.coberturas;
                            else if (resCobs.data.data && Array.isArray(resCobs.data.data)) list = resCobs.data.data;
                        }

                        const isClean = (str) => {
                            if (!str || typeof str !== 'string') return '';
                            const t = str.trim();
                            if (t === '' || t.toUpperCase() === 'N/A' || t.toUpperCase() === 'UNDEFINED' || t.toUpperCase() === 'NULL') return '';
                            return t;
                        };

                        if (list.length === 0) {
                            const containerCert = document.getElementById('tab_certificados-datos') || document.getElementById('form-add-certificado') || document.getElementById('contenedor-de-certificados') || document;
                            const domCobNodes = containerCert ? containerCert.querySelectorAll('tr[data-cobertura-id], tr[id^="cob-row"], .row-cobertura, input[name*="cobertura"], [name*="coberturas_descripcion"], [name*="cobertura_nombre"]') : [];
                            const tempSet = new Set();
                            domCobNodes.forEach((node, idx) => {
                                const row = node.closest('tr') || node.closest('.row') || node;
                                const idInp = row.querySelector('[name*="_id"], [name*="id"], .input-cob-id');
                                const descInp = row.querySelector('[name*="descripcion"], [name*="nombre"], .input-cob-desc');
                                const codInp = row.querySelector('[name*="codigo"], .input-cob-codigo');
                                const primaInp = row.querySelector('[name*="prima"], .input-cob-prima');
                                const cId = row.dataset.coberturaId || (idInp ? idInp.value : null) || `cob-dom-${idx}`;
                                const rawDesc = (descInp ? descInp.value : null) || row.dataset.coberturaNombre || (row.innerText ? row.innerText.trim().split('\n')[0] : '');
                                const cDesc = isClean(rawDesc);
                                const cCode = isClean((codInp ? codInp.value : null) || row.dataset.coberturaCodigo);
                                const cPrima = Number(primaInp ? primaInp.value : 0) || 0;

                                if (cDesc && !tempSet.has(cId) && cDesc.toUpperCase() !== 'N/A' && !cDesc.toUpperCase().includes('RAMO:')) {
                                    tempSet.add(cId);
                                    list.push({ _id: cId, codigo: cCode, descripcion: cDesc, prima: cPrima });
                                }
                            });
                        }

                        let opts = '<option value="">-- Seleccione la cobertura a excluir --</option>';
                        if (list.length > 0) {
                            const seenSet = new Set();
                            list.forEach((c, idx) => {
                                const cId = c._id || c.id || c.codigo || `cob-${idx}`;
                                const cleanCod = isClean(c.codigo);
                                const cleanDesc = isClean(c.descripcion) || isClean(c.nombre) || `Cobertura #${idx + 1}`;

                                const key = c._id ? String(c._id) : `${cleanCod}-${cleanDesc}`;
                                if (seenSet.has(key)) return;
                                seenSet.add(key);

                                const rawCode = (cleanCod && !cleanCod.startsWith('cob-')) ? `[${cleanCod}] ` : '';
                                const cPrima = (c.prima && c.prima > 0) ? ` - Prima: Q${Number(c.prima).toLocaleString('es-GT', {minimumFractionDigits: 2})}` : '';
                                opts += `<option value="${cId}">${rawCode}${cleanDesc}${cPrima}</option>`;
                            });
                        }
                        coberturaIdExcluidaSelect.innerHTML = opts;
                        coberturaIdExcluidaSelect.dataset.loaded = 'true';
                    } catch (e) {
                        console.error('Error cargando coberturas para exclusión 036:', e);
                        coberturaIdExcluidaSelect.innerHTML = '<option value="">-- Seleccione la cobertura a excluir --</option>';
                    }
                }
            };

            tipoMovimientoSelect.addEventListener('change', updateExclusionCoberturas);
            setTimeout(updateExclusionCoberturas, 50);
            setTimeout(updateExclusionCoberturas, 350);
        }

        const aclatorioContainer = document.getElementById('aclaratorio-text-container');
        const aclatorioInput = document.getElementById('textoAclaratorio');

        if (tipoMovimientoSelect) {
            const updateEndosoAclaratorio = () => {
                const selectedOpt = tipoMovimientoSelect.options[tipoMovimientoSelect.selectedIndex];
                const valUpper = (tipoMovimientoSelect.value || '').toUpperCase();
                const codigoVal = selectedOpt ? (selectedOpt.getAttribute('data-codigo') || '') : '';

                const esAclaratorio = codigoVal === '019' || valUpper.includes('019') || valUpper.includes('ACLARATORIO');

                if (aclatorioContainer) {
                    aclatorioContainer.style.display = esAclaratorio ? 'block' : 'none';
                    if (aclatorioInput) aclatorioInput.required = esAclaratorio;
                }
            };

            tipoMovimientoSelect.addEventListener('change', updateEndosoAclaratorio);
            setTimeout(updateEndosoAclaratorio, 50);
            setTimeout(updateEndosoAclaratorio, 350);
        }

        const aumentoSumaContainer = document.getElementById('aumento-suma-container');
        const aumentoSumaCoberturasSub = document.getElementById('aumento-suma-coberturas-sub');
        const aumentoSumaBienesSub = document.getElementById('aumento-suma-bienes-sub');
        const bienesAumentoTbody = document.getElementById('bienes-aumento-tbody');
        const coberturaIdAumentoSelect = document.getElementById('coberturaIdAumento');
        const nuevaSumaAseguradaInput = document.getElementById('nuevaSumaAsegurada');

        if (tipoMovimientoSelect) {
            const updateAumentoSuma = async () => {
                const selectedOpt = tipoMovimientoSelect.options[tipoMovimientoSelect.selectedIndex];
                const valUpper = (tipoMovimientoSelect.value || '').toUpperCase();
                const codigoVal = selectedOpt ? (selectedOpt.getAttribute('data-codigo') || '') : '';

                const esAumentoSuma = codigoVal === '020' || valUpper.includes('020') || valUpper.includes('AUMENTO DE SUMA');

                if (!esAumentoSuma) {
                    if (aumentoSumaContainer) aumentoSumaContainer.style.display = 'none';
                    if (coberturaIdAumentoSelect) {
                        coberturaIdAumentoSelect.required = false;
                        coberturaIdAumentoSelect.disabled = true;
                    }
                    if (nuevaSumaAseguradaInput) {
                        nuevaSumaAseguradaInput.required = false;
                        nuevaSumaAseguradaInput.disabled = true;
                    }
                    if (bienesAumentoTbody) {
                        bienesAumentoTbody.querySelectorAll('input').forEach(inp => inp.disabled = true);
                    }
                    return;
                }

                if (aumentoSumaContainer) aumentoSumaContainer.style.display = 'block';

                try {
                    const formBienes = document.createElement('form');
                    const inpP = document.createElement('input');
                    inpP.name = 'polizaId';
                    inpP.value = polizaId;
                    formBienes.appendChild(inpP);

                    if (certificadoNumero) {
                        const inpC = document.createElement('input');
                        inpC.name = 'numcert';
                        inpC.value = certificadoNumero;
                        formBienes.appendChild(inpC);
                    }

                    const resBienes = await window.callFormDbAPI('getCertificadoBienes', formBienes, false);
                    let listBienes = [];
                    if (resBienes && resBienes.data) {
                        if (Array.isArray(resBienes.data.bienes)) listBienes = resBienes.data.bienes;
                        else if (Array.isArray(resBienes.data)) listBienes = resBienes.data;
                    } else if (resBienes && Array.isArray(resBienes.bienes)) {
                        listBienes = resBienes.bienes;
                    }

                    if (listBienes && listBienes.length > 0) {
                        // Certificado TIENE BIENES
                        if (aumentoSumaBienesSub) aumentoSumaBienesSub.style.display = 'block';
                        if (aumentoSumaCoberturasSub) aumentoSumaCoberturasSub.style.display = 'none';

                        if (coberturaIdAumentoSelect) {
                            coberturaIdAumentoSelect.required = false;
                            coberturaIdAumentoSelect.disabled = true;
                        }
                        if (nuevaSumaAseguradaInput) {
                            nuevaSumaAseguradaInput.required = false;
                            nuevaSumaAseguradaInput.disabled = true;
                        }

                        let htmlRows = '';
                        listBienes.forEach((b, idx) => {
                            const bId = b._id || b.bienId || b.id || b.codigo || `bien-${idx}`;
                            const cleanCod = b.codigo || '';
                            const cleanDesc = b.nombre || b.descripcion || b.identificacion || `Bien #${idx + 1}`;
                            const sumaActual = Number(b.sumaAsegurada || 0);

                            const bEstado = String(b.estado || 'ACTIVA').toUpperCase().trim();
                            let estadoBadgeClass = 'bg-success-lt text-success';
                            if (bEstado === 'BAJA' || bEstado === 'EXCLUIDA' || bEstado === 'INACTIVA' || bEstado === 'CANCELADA') {
                                estadoBadgeClass = 'bg-danger-lt text-danger';
                            } else if (bEstado === 'PENDIENTE' || bEstado === 'MODIFICADO' || bEstado === 'MODIFICADA') {
                                estadoBadgeClass = 'bg-warning-lt text-warning';
                            } else if (bEstado === 'VENCIDA' || bEstado === 'ANULADA') {
                                estadoBadgeClass = 'bg-secondary-lt text-secondary';
                            }

                            htmlRows += `
                                <tr>
                                    <td class="text-center align-middle" style="width: 90px;"><span class="badge ${estadoBadgeClass} fw-bold" style="font-size: 0.75rem;">${bEstado}</span></td>
                                    <td class="align-middle"><small class="fw-bold">${cleanCod}</small></td>
                                    <td class="align-middle"><span>${cleanDesc}</span></td>
                                    <td class="text-end align-middle">Q${sumaActual.toLocaleString('es-GT', {minimumFractionDigits: 2})}</td>
                                    <td class="align-middle">
                                        <input type="hidden" name="movimiento.bienesAumento[${idx}][bienId]" value="${bId}">
                                        <input type="hidden" name="movimiento.bienesAumento[${idx}][codigo]" value="${cleanCod}">
                                        <input type="hidden" name="movimiento.bienesAumento[${idx}][descripcion]" value="${cleanDesc}">
                                        <input type="hidden" name="movimiento.bienesAumento[${idx}][sumaAnterior]" value="${sumaActual}">
                                        <input type="number" step="0.01" class="form-control form-control-sm text-end input-bien-nueva-suma" 
                                               name="movimiento.bienesAumento[${idx}][nuevaSumaAsegurada]" 
                                               value="${sumaActual}" min="${sumaActual}">
                                    </td>
                                </tr>
                            `;
                        });
                        if (bienesAumentoTbody) {
                            bienesAumentoTbody.innerHTML = htmlRows;
                            bienesAumentoTbody.querySelectorAll('input').forEach(inp => inp.disabled = false);
                        }
                    } else {
                        // Certificado SOLO CON DATOS PARTICULARES / COBERTURAS
                        if (aumentoSumaBienesSub) aumentoSumaBienesSub.style.display = 'none';
                        if (aumentoSumaCoberturasSub) aumentoSumaCoberturasSub.style.display = 'flex';

                        if (bienesAumentoTbody) {
                            bienesAumentoTbody.innerHTML = '';
                        }

                        if (coberturaIdAumentoSelect) {
                            coberturaIdAumentoSelect.required = true;
                            coberturaIdAumentoSelect.disabled = false;
                        }
                        if (nuevaSumaAseguradaInput) {
                            nuevaSumaAseguradaInput.required = true;
                            nuevaSumaAseguradaInput.disabled = false;
                        }

                        if (coberturaIdAumentoSelect && (!coberturaIdAumentoSelect.dataset.loaded || coberturaIdAumentoSelect.options.length <= 1)) {
                            coberturaIdAumentoSelect.innerHTML = '<option value="">-- Cargando coberturas... --</option>';
                            const formCobs = document.createElement('form');
                            const inpP = document.createElement('input');
                            inpP.name = 'polizaId';
                            inpP.value = polizaId;
                            formCobs.appendChild(inpP);

                            if (certificadoNumero) {
                                const inpC = document.createElement('input');
                                inpC.name = 'numcert';
                                inpC.value = certificadoNumero;
                                formCobs.appendChild(inpC);
                            }

                            const resCobs = await window.callFormDbAPI('getCertificadoCoberturas', formCobs, false);
                            let list = [];
                            if (Array.isArray(resCobs)) {
                                list = resCobs;
                            } else if (resCobs && Array.isArray(resCobs.coberturas)) {
                                list = resCobs.coberturas;
                            } else if (resCobs && resCobs.data) {
                                if (Array.isArray(resCobs.data.coberturas)) list = resCobs.data.coberturas;
                                else if (Array.isArray(resCobs.data)) list = resCobs.data;
                                else if (resCobs.data.data && Array.isArray(resCobs.data.data.coberturas)) list = resCobs.data.data.coberturas;
                                else if (resCobs.data.data && Array.isArray(resCobs.data.data)) list = resCobs.data.data;
                            }

                            const isClean = (str) => {
                                if (!str || typeof str !== 'string') return '';
                                const t = str.trim();
                                if (t === '' || t.toUpperCase() === 'N/A' || t.toUpperCase() === 'UNDEFINED' || t.toUpperCase() === 'NULL') return '';
                                return t;
                            };

                            if (list.length === 0) {
                                const containerCert = document.getElementById('tab_certificados-datos') || document.getElementById('form-add-certificado') || document.getElementById('contenedor-de-certificados') || document;
                                const domCobNodes = containerCert ? containerCert.querySelectorAll('tr[data-cobertura-id], tr[id^="cob-row"], .row-cobertura, input[name*="cobertura"], [name*="coberturas_descripcion"], [name*="cobertura_nombre"]') : [];
                                const tempSet = new Set();
                                domCobNodes.forEach((node, idx) => {
                                    const row = node.closest('tr') || node.closest('.row') || node;
                                    const idInp = row.querySelector('[name*="_id"], [name*="id"], .input-cob-id');
                                    const descInp = row.querySelector('[name*="descripcion"], [name*="nombre"], .input-cob-desc');
                                    const codInp = row.querySelector('[name*="codigo"], .input-cob-codigo');
                                    const sumaInp = row.querySelector('[name*="suma"], .input-cob-suma');
                                    const cId = row.dataset.coberturaId || (idInp ? idInp.value : null) || `cob-dom-${idx}`;
                                    const rawDesc = (descInp ? descInp.value : null) || row.dataset.coberturaNombre || (row.innerText ? row.innerText.trim().split('\n')[0] : '');
                                    const cDesc = isClean(rawDesc);
                                    const cCode = isClean((codInp ? codInp.value : null) || row.dataset.coberturaCodigo);
                                    const cSuma = Number(sumaInp ? sumaInp.value : 0) || 0;

                                    if (cDesc && !tempSet.has(cId) && cDesc.toUpperCase() !== 'N/A' && !cDesc.toUpperCase().includes('RAMO:')) {
                                        tempSet.add(cId);
                                        list.push({ _id: cId, codigo: cCode, descripcion: cDesc, suma: cSuma });
                                    }
                                });
                            }

                            let opts = '<option value="">-- Seleccione la cobertura a aplicar aumento --</option>';
                            if (list.length > 0) {
                                const seenSet = new Set();
                                list.forEach((c, idx) => {
                                    const cId = c._id || c.id || c.codigo || `cob-${idx}`;
                                    const cleanCod = isClean(c.codigo);
                                    const cleanDesc = isClean(c.descripcion) || isClean(c.nombre) || `Cobertura #${idx + 1}`;

                                    const key = c._id ? String(c._id) : `${cleanCod}-${cleanDesc}`;
                                    if (seenSet.has(key)) return;
                                    seenSet.add(key);

                                    const rawCode = (cleanCod && !cleanCod.startsWith('cob-')) ? `[${cleanCod}] ` : '';
                                    const cSuma = (c.suma && c.suma > 0) ? ` - Suma Actual: Q${Number(c.suma).toLocaleString('es-GT', {minimumFractionDigits: 2})}` : '';
                                    opts += `<option value="${cId}" data-codigo="${cleanCod}">${rawCode}${cleanDesc}${cSuma}</option>`;
                                });
                            }
                            coberturaIdAumentoSelect.innerHTML = opts;
                            coberturaIdAumentoSelect.dataset.loaded = 'true';
                        }
                    }
                } catch (e) {
                    console.error('Error cargando datos para aumento 020:', e);
                }
            };

            tipoMovimientoSelect.addEventListener('change', updateAumentoSuma);
            setTimeout(updateAumentoSuma, 50);
            setTimeout(updateAumentoSuma, 350);
        }

        const disminucionSumaContainer = document.getElementById('disminucion-suma-container');
        const disminucionSumaCoberturasSub = document.getElementById('disminucion-suma-coberturas-sub');
        const disminucionSumaBienesSub = document.getElementById('disminucion-suma-bienes-sub');
        const bienesDisminucionTbody = document.getElementById('bienes-disminucion-tbody');
        const coberturaIdDisminucionSelect = document.getElementById('coberturaIdDisminucion');
        const nuevaSumaDisminucionInput = document.getElementById('nuevaSumaAseguradaDisminucion');

        if (tipoMovimientoSelect) {
            const updateDisminucionSuma = async () => {
                const selectedOpt = tipoMovimientoSelect.options[tipoMovimientoSelect.selectedIndex];
                const valUpper = (tipoMovimientoSelect.value || '').toUpperCase();
                const codigoVal = selectedOpt ? (selectedOpt.getAttribute('data-codigo') || '') : '';

                const esDisminucionSuma = codigoVal === '021' || valUpper.includes('021') || valUpper.includes('DISMINUCION DE SUMA') || valUpper.includes('DISMINUCIÓN DE SUMA');

                if (!esDisminucionSuma) {
                    if (disminucionSumaContainer) disminucionSumaContainer.style.display = 'none';
                    if (coberturaIdDisminucionSelect) {
                        coberturaIdDisminucionSelect.required = false;
                        coberturaIdDisminucionSelect.disabled = true;
                    }
                    if (nuevaSumaDisminucionInput) {
                        nuevaSumaDisminucionInput.required = false;
                        nuevaSumaDisminucionInput.disabled = true;
                    }
                    if (bienesDisminucionTbody) {
                        bienesDisminucionTbody.querySelectorAll('input').forEach(inp => inp.disabled = true);
                    }
                    return;
                }

                if (disminucionSumaContainer) disminucionSumaContainer.style.display = 'block';

                try {
                    const formBienes = document.createElement('form');
                    const inpP = document.createElement('input');
                    inpP.name = 'polizaId';
                    inpP.value = polizaId;
                    formBienes.appendChild(inpP);

                    if (certificadoNumero) {
                        const inpC = document.createElement('input');
                        inpC.name = 'numcert';
                        inpC.value = certificadoNumero;
                        formBienes.appendChild(inpC);
                    }

                    const resBienes = await window.callFormDbAPI('getCertificadoBienes', formBienes, false);
                    let listBienes = [];
                    if (resBienes && resBienes.data) {
                        if (Array.isArray(resBienes.data.bienes)) listBienes = resBienes.data.bienes;
                        else if (Array.isArray(resBienes.data)) listBienes = resBienes.data;
                    } else if (resBienes && Array.isArray(resBienes.bienes)) {
                        listBienes = resBienes.bienes;
                    }

                    if (listBienes && listBienes.length > 0) {
                        // Certificado TIENE BIENES
                        if (disminucionSumaBienesSub) disminucionSumaBienesSub.style.display = 'block';
                        if (disminucionSumaCoberturasSub) disminucionSumaCoberturasSub.style.display = 'none';

                        if (coberturaIdDisminucionSelect) {
                            coberturaIdDisminucionSelect.required = false;
                            coberturaIdDisminucionSelect.disabled = true;
                        }
                        if (nuevaSumaDisminucionInput) {
                            nuevaSumaDisminucionInput.required = false;
                            nuevaSumaDisminucionInput.disabled = true;
                        }

                        let htmlRows = '';
                        listBienes.forEach((b, idx) => {
                            const bId = b._id || b.bienId || b.id || b.codigo || `bien-${idx}`;
                            const cleanCod = b.codigo || '';
                            const cleanDesc = b.nombre || b.descripcion || b.identificacion || `Bien #${idx + 1}`;
                            const sumaActual = Number(b.sumaAsegurada || 0);

                            const bEstado = String(b.estado || 'ACTIVA').toUpperCase().trim();
                            let estadoBadgeClass = 'bg-success-lt text-success';
                            if (bEstado === 'BAJA' || bEstado === 'EXCLUIDA' || bEstado === 'INACTIVA' || bEstado === 'CANCELADA') {
                                estadoBadgeClass = 'bg-danger-lt text-danger';
                            } else if (bEstado === 'PENDIENTE' || bEstado === 'MODIFICADO' || bEstado === 'MODIFICADA') {
                                estadoBadgeClass = 'bg-warning-lt text-warning';
                            } else if (bEstado === 'VENCIDA' || bEstado === 'ANULADA') {
                                estadoBadgeClass = 'bg-secondary-lt text-secondary';
                            }

                            htmlRows += `
                                <tr>
                                    <td class="text-center align-middle" style="width: 90px;"><span class="badge ${estadoBadgeClass} fw-bold" style="font-size: 0.75rem;">${bEstado}</span></td>
                                    <td class="align-middle"><small class="fw-bold">${cleanCod}</small></td>
                                    <td class="align-middle"><span>${cleanDesc}</span></td>
                                    <td class="text-end align-middle">Q${sumaActual.toLocaleString('es-GT', {minimumFractionDigits: 2})}</td>
                                    <td class="align-middle">
                                        <input type="hidden" name="movimiento.bienesDisminucion[${idx}][bienId]" value="${bId}">
                                        <input type="hidden" name="movimiento.bienesDisminucion[${idx}][codigo]" value="${cleanCod}">
                                        <input type="hidden" name="movimiento.bienesDisminucion[${idx}][descripcion]" value="${cleanDesc}">
                                        <input type="hidden" name="movimiento.bienesDisminucion[${idx}][sumaAnterior]" value="${sumaActual}">
                                        <input type="number" step="0.01" class="form-control form-control-sm text-end input-bien-nueva-suma" 
                                               name="movimiento.bienesDisminucion[${idx}][nuevaSumaAsegurada]" 
                                               value="${sumaActual}" max="${sumaActual}" min="0">
                                    </td>
                                </tr>
                            `;
                        });
                        if (bienesDisminucionTbody) {
                            bienesDisminucionTbody.innerHTML = htmlRows;
                            bienesDisminucionTbody.querySelectorAll('input').forEach(inp => inp.disabled = false);
                        }
                    } else {
                        // Certificado SOLO CON DATOS PARTICULARES / COBERTURAS
                        if (disminucionSumaBienesSub) disminucionSumaBienesSub.style.display = 'none';
                        if (disminucionSumaCoberturasSub) disminucionSumaCoberturasSub.style.display = 'flex';

                        if (bienesDisminucionTbody) {
                            bienesDisminucionTbody.innerHTML = '';
                        }

                        if (coberturaIdDisminucionSelect) {
                            coberturaIdDisminucionSelect.required = true;
                            coberturaIdDisminucionSelect.disabled = false;
                        }
                        if (nuevaSumaDisminucionInput) {
                            nuevaSumaDisminucionInput.required = true;
                            nuevaSumaDisminucionInput.disabled = false;
                        }

                        if (coberturaIdDisminucionSelect && (!coberturaIdDisminucionSelect.dataset.loaded || coberturaIdDisminucionSelect.options.length <= 1)) {
                            coberturaIdDisminucionSelect.innerHTML = '<option value="">-- Cargando coberturas... --</option>';
                            const formCobs = document.createElement('form');
                            const inpP = document.createElement('input');
                            inpP.name = 'polizaId';
                            inpP.value = polizaId;
                            formCobs.appendChild(inpP);

                            if (certificadoNumero) {
                                const inpC = document.createElement('input');
                                inpC.name = 'numcert';
                                inpC.value = certificadoNumero;
                                formCobs.appendChild(inpC);
                            }

                            const resCobs = await window.callFormDbAPI('getCertificadoCoberturas', formCobs, false);
                            let list = [];
                            if (Array.isArray(resCobs)) {
                                list = resCobs;
                            } else if (resCobs && Array.isArray(resCobs.coberturas)) {
                                list = resCobs.coberturas;
                            } else if (resCobs && resCobs.data) {
                                if (Array.isArray(resCobs.data.coberturas)) list = resCobs.data.coberturas;
                                else if (Array.isArray(resCobs.data)) list = resCobs.data;
                                else if (resCobs.data.data && Array.isArray(resCobs.data.data.coberturas)) list = resCobs.data.data.coberturas;
                                else if (resCobs.data.data && Array.isArray(resCobs.data.data)) list = resCobs.data.data;
                            }

                            const isClean = (str) => {
                                if (!str || typeof str !== 'string') return '';
                                const t = str.trim();
                                if (t === '' || t.toUpperCase() === 'N/A' || t.toUpperCase() === 'UNDEFINED' || t.toUpperCase() === 'NULL') return '';
                                return t;
                            };

                            if (list.length === 0) {
                                const containerCert = document.getElementById('tab_certificados-datos') || document.getElementById('form-add-certificado') || document.getElementById('contenedor-de-certificados') || document;
                                const domCobNodes = containerCert ? containerCert.querySelectorAll('tr[data-cobertura-id], tr[id^="cob-row"], .row-cobertura, input[name*="cobertura"], [name*="coberturas_descripcion"], [name*="cobertura_nombre"]') : [];
                                const tempSet = new Set();
                                domCobNodes.forEach((node, idx) => {
                                    const row = node.closest('tr') || node.closest('.row') || node;
                                    const idInp = row.querySelector('[name*="_id"], [name*="id"], .input-cob-id');
                                    const descInp = row.querySelector('[name*="descripcion"], [name*="nombre"], .input-cob-desc');
                                    const codInp = row.querySelector('[name*="codigo"], .input-cob-codigo');
                                    const sumaInp = row.querySelector('[name*="suma"], .input-cob-suma');
                                    const cId = row.dataset.coberturaId || (idInp ? idInp.value : null) || `cob-dom-${idx}`;
                                    const rawDesc = (descInp ? descInp.value : null) || row.dataset.coberturaNombre || (row.innerText ? row.innerText.trim().split('\n')[0] : '');
                                    const cDesc = isClean(rawDesc);
                                    const cCode = isClean((codInp ? codInp.value : null) || row.dataset.coberturaCodigo);
                                    const cSuma = Number(sumaInp ? sumaInp.value : 0) || 0;

                                    if (cDesc && !tempSet.has(cId) && cDesc.toUpperCase() !== 'N/A' && !cDesc.toUpperCase().includes('RAMO:')) {
                                        tempSet.add(cId);
                                        list.push({ _id: cId, codigo: cCode, descripcion: cDesc, suma: cSuma });
                                    }
                                });
                            }

                            let opts = '<option value="">-- Seleccione la cobertura a aplicar disminución --</option>';
                            if (list.length > 0) {
                                const seenSet = new Set();
                                list.forEach((c, idx) => {
                                    const cId = c._id || c.id || c.codigo || `cob-${idx}`;
                                    const cleanCod = isClean(c.codigo);
                                    const cleanDesc = isClean(c.descripcion) || isClean(c.nombre) || `Cobertura #${idx + 1}`;

                                    const key = c._id ? String(c._id) : `${cleanCod}-${cleanDesc}`;
                                    if (seenSet.has(key)) return;
                                    seenSet.add(key);

                                    const rawCode = (cleanCod && !cleanCod.startsWith('cob-')) ? `[${cleanCod}] ` : '';
                                    const cSuma = (c.suma && c.suma > 0) ? ` - Suma Actual: Q${Number(c.suma).toLocaleString('es-GT', {minimumFractionDigits: 2})}` : '';
                                    opts += `<option value="${cId}" data-codigo="${cleanCod}">${rawCode}${cleanDesc}${cSuma}</option>`;
                                });
                            }
                            coberturaIdDisminucionSelect.innerHTML = opts;
                            coberturaIdDisminucionSelect.dataset.loaded = 'true';
                        }
                    }
                } catch (e) {
                    console.error('Error cargando datos para disminución 021:', e);
                }
            };

            tipoMovimientoSelect.addEventListener('change', updateDisminucionSuma);
            setTimeout(updateDisminucionSuma, 50);
            setTimeout(updateDisminucionSuma, 350);
        }

        const aplicarTodoContainer = document.getElementById('container-aplicar-todo');
        const aplicarTodoCheckbox = document.getElementById('aplicarTodoGrupo');

        if (tipoMovimientoSelect) {
            const labelDesde = document.querySelector('label[for="desde"]');
            const updateDateLabel = () => {
                const val = (tipoMovimientoSelect.value || '').toUpperCase();
                if (val.includes('CANCEL') || val.includes('ANUL') || val.includes('EXCLUS') || val.includes('BAJA')) {
                    if (labelDesde) {
                        labelDesde.innerHTML = '<i class="ti ti-calendar-event me-1 text-danger"></i> Fecha de Cancelación / Exclusión';
                        labelDesde.classList.add('text-danger', 'fw-bold', 'required');
                    }
                } else {
                    if (labelDesde) {
                        labelDesde.innerHTML = 'Vigencia Desde';
                        labelDesde.classList.remove('text-danger', 'fw-bold', 'required');
                    }
                }
            };
            tipoMovimientoSelect.addEventListener('change', updateDateLabel);
            updateDateLabel();

            tipoMovimientoSelect.addEventListener('change', () => {
                const valorSeleccionado = tipoMovimientoSelect.value;
                // Lógica para el Checkbox de Facturación
                const esFacturar = valorSeleccionado === 'FACTURAR';
                aplicarTodoContainer.style.display = esFacturar ? 'block' : 'none';

                // Opcional: Desmarcar el check automáticamente si se cambia de opción
                if (!esFacturar) {
                    aplicarTodoCheckbox.checked = false;
                }
            });
        }

        // Control dinámico de campos de fecha (Vigencia Desde / Hasta) según tipo de movimiento
        const desdeInput = document.getElementById('desde');
        const hastaInput = document.getElementById('hasta');

        const actualizarComportamientoFechas = () => {
            if (!tipoMovimientoSelect) return;
            const valUpper = (tipoMovimientoSelect.value || '').toUpperCase();
            const selectedOpt = tipoMovimientoSelect.options[tipoMovimientoSelect.selectedIndex];
            const codigoVal = selectedOpt ? (selectedOpt.getAttribute('data-codigo') || '') : '';

            const esExtensionOReduccion = valUpper.includes('EXTENSION') || valUpper.includes('EXTENSIÓN') || valUpper.includes('REDUCCION') || valUpper.includes('REDUCCIÓN') || codigoVal === '033' || codigoVal === '034';

            if (desdeInput) {
                if (esExtensionOReduccion) {
                    desdeInput.disabled = true;
                    desdeInput.classList.add('bg-light');
                } else {
                    desdeInput.disabled = false;
                    desdeInput.classList.remove('bg-light');
                }
            }
        };

        if (tipoMovimientoSelect) {
            tipoMovimientoSelect.addEventListener('change', actualizarComportamientoFechas);
            setTimeout(actualizarComportamientoFechas, 100);
        }

    }

    // Fin de MostrarDialogoNuevoMovimiento


// LISTENER PARA BOTONES DEL GRID DE CERTIFICADOS
function listenerCerficados() {

    // Lógica de Paginación y Búsqueda de Certificados
    const tabCertificados = document.getElementById('li-tab-Certificados');
    const polizaIdFromTab = tabCertificados ? tabCertificados.getAttribute('data-poliza-id') : null;

    const btnBuscar = document.getElementById('btn-buscar-cert');
    const btnLimpiar = document.getElementById('btn-limpiar-cert');
    const inputBusqueda = document.getElementById('input-busqueda-cert');
    const btnsPagina = document.querySelectorAll('.action-page-cert');

    if (btnBuscar) {
        btnBuscar.addEventListener('click', (e) => {
            e.preventDefault();
            const busqueda = inputBusqueda ? inputBusqueda.value : '';
            ListarCertificados(1, busqueda);
        });
    }

    if (btnLimpiar) {
        btnLimpiar.addEventListener('click', (e) => {
            e.preventDefault();
            if (inputBusqueda) inputBusqueda.value = '';
            ListarCertificados(1, '');
        });
    }

    if (inputBusqueda) {
        inputBusqueda.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                ListarCertificados(1, inputBusqueda.value);
            }
        });
    }

    btnsPagina.forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            if (btn.disabled) return;
            const pagina = parseInt(btn.getAttribute('data-page'), 10) || 1;
            const busqueda = inputBusqueda ? inputBusqueda.value : '';
            ListarCertificados(pagina, busqueda);
        });
    });


    const botAddCert = document.querySelectorAll('.action-add-certificado');
    botAddCert.forEach(button => {
        const polizaId = button.getAttribute('data-poliza-id');
        button.addEventListener('click', async (event) => {
            event.preventDefault();
            MostrarDialogoAddCerts();
        });
    });

    const botCargaMasiva = document.querySelectorAll('.action-carga-masiva');
    botCargaMasiva.forEach(button => {
        const polizaId = button.getAttribute('data-poliza-id');
        button.addEventListener('click', async (event) => {
            event.preventDefault();
            // Llama a la vista Carga Masiva
            await window.callFormGenAPI('formCargaMasiva', false, { search: polizaId, _id: polizaId });
        });
    });

        document.addEventListener('click', async (event) => {
        const button = event.target.closest('.action-descargar-excel-certificados');
        if (!button) return;
        
        event.preventDefault();
        
        let polizaId = button.getAttribute('data-poliza-id');
        if (!polizaId || polizaId === 'undefined' || polizaId === 'null') {
            polizaId = document.querySelector('form input[name="_id"]')?.value || document.querySelector('input[name="_id"]')?.value || '';
        }
        
        const reportType = button.getAttribute('data-report-type') || 'reporteCertificadosExcel';
        const reportName = button.getAttribute('data-report-name') || 'certificados_excel';
        const defaultFileName = reportType === 'reporteFacturacionExcel' ? 'Reporte_Facturacion.xlsx' : 'Reporte_Certificados.xlsx';

        const defaultColsSections = [
            {
                id: 'sec_identificacion',
                title: 'Identificación',
                icon: 'ti ti-id',
                colorClass: 'text-primary',
                cols: [
                    { key: 'no_poliza', label: 'No. Póliza', checked: true },
                    { key: 'no_corredor', label: 'No. Corredor', checked: true },
                    { key: 'no_aseguradora', label: 'No. Aseguradora', checked: true },
                    { key: 'plan', label: 'Plan', checked: true },
                    { key: 'afiliada', label: 'Afiliada', checked: true },
                    { key: 'propietario', label: 'Propietario / Pagador', checked: true },
                    { key: 'nombres_apellidos', label: 'Nombres y Apellidos / Razón Social', checked: true }
                ]
            },
            {
                id: 'sec_fechas',
                title: 'Fechas Adicionales',
                icon: 'ti ti-calendar',
                colorClass: 'text-primary',
                cols: [
                    { key: 'vigencia', label: 'Vigencia (Inicio y Hasta)', checked: true },
                    { key: 'f_ingreso_seguro', label: 'Ingreso Seguro', checked: true },
                    { key: 'f_ingreso_poliza', label: 'Ingreso Póliza', checked: true }
                ]
            },
            {
                id: 'sec_contacto',
                title: 'Ubicación y Contacto',
                icon: 'ti ti-map-pin',
                colorClass: 'text-primary',
                cols: [
                    { key: 'direccion', label: 'Dirección', checked: true },
                    { key: 'pais', label: 'País', checked: true },
                    { key: 'email', label: 'Email', checked: true }
                ]
            },
            {
                id: 'sec_observaciones',
                title: 'Observaciones y Anotaciones',
                icon: 'ti ti-notes',
                colorClass: 'text-primary',
                cols: [
                    { key: 'exclusiones', label: 'Exclusiones', checked: true },
                    { key: 'observaciones', label: 'Observaciones', checked: true }
                ]
            },
            {
                id: 'sec_particulares_coberturas',
                title: 'Datos Particulares y Coberturas',
                icon: 'ti ti-list-details',
                colorClass: 'text-primary',
                cols: [
                    { key: 'datosParticulares', label: 'Datos particulares', checked: true },
                    { key: 'coberturas', label: 'Coberturas, sumas y primas', checked: true }
                ]
            }
        ];

        if (typeof window.abrirSelectorColumnasExcel === 'function') {
            await window.abrirSelectorColumnasExcel({
                polizaId: polizaId,
                reportName: reportName,
                reportType: reportType,
                modalTitle: 'Seleccionar y Ordenar Columnas del Reporte Excel',
                defaultFileName: defaultFileName,
                defaultSections: defaultColsSections
            });
        }
    });

    async function MostrarDialogoAddCerts() {
        const form = document.getElementById('form-add-poliza');
        let facadeName = 'formAddCert';
        let title = 'Agregando Certificados';
        let message = await window.callFormDbAPI(facadeName, form, false);

        window.showConfirmDialog(
            title,
            message.data,
            async () => {
                const formPlanes = document.getElementById('form-batch-certificates');
                await window.callFormDbAPI('createCerts', formPlanes, true);

                // Si la póliza estaba activa, el backend la cambia a MODIFICADO. 
                // Actualizamos el DOM y refrescamos las reglas de inmovilización para liberar la UI.
                const estadoInput = document.getElementById('input-estado');
                if (estadoInput && estadoInput.value === 'ACTIVA') {
                    estadoInput.value = 'MODIFICADO';
                    if (typeof window.aplicarRestriccionesDeEstado === 'function') {
                        window.aplicarRestriccionesDeEstado();
                    }
                }

                await window.callFormDbAPI('refreshGridCert', formPlanes, false, 'contenedor-de-certificados');
                OtrosControles();
                listenerCerficados();
            },
            'lg'
        );
    }


    // editar certificado
    const botEditar = document.querySelectorAll('.action-edit-certificado');
    botEditar.forEach(button => {
        button.addEventListener('click', async (event) => {
            event.preventDefault();
            const funcBackEnd = 'formEditCert';
            const formObject = getFormDataValuesFromInput(button);
            const divDestino = 'tab_certificados-datos';
            const tabAMostrar = 'tab-datos';

            // Mostrar indicador de carga antes de consultar al backend
            const contenedor = document.getElementById(divDestino);
            if (contenedor) {
                contenedor.innerHTML = `
                <div class="d-flex justify-content-center align-items-center" style="height: 300px;">
                    <div class="text-center">
                        <div class="spinner-border text-primary" style="width: 4rem; height: 4rem;" role="status"></div>
                        <h3 class="mt-3 text-secondary">Cargando datos del certificado...</h3>
                        <p class="text-muted">Extrayendo información de la póliza</p>
                    </div>
                </div>`;
            }

            // Cambiar a la pestaña inmediatamente para que el usuario VEA el spinner
            activateTab(tabAMostrar);

            await window.callFormDbAPI(funcBackEnd, formObject, false, divDestino);

            // EXTRAER Y ACTUALIZAR DEPENDIENTES Y BENEFICIARIOS
            // formEditCert devuelve estos HTML dentro de divs ocultos al final del contenido
            const divDep = document.getElementById('hidden-dependientes-data');
            if (divDep) {
                const tabDep = document.getElementById('tab-sub-Dependientes');
                if (tabDep) tabDep.innerHTML = divDep.innerHTML;
                divDep.remove(); // Limpiar el DOM
            }

            const divBen = document.getElementById('hidden-beneficiarios-data');
            if (divBen) {
                const tabBen = document.getElementById('tab-sub-Beneficiarios');
                if (tabBen) tabBen.innerHTML = divBen.innerHTML;
                divBen.remove(); // Limpiar el DOM
            }

            await window.callFormDbAPI('operacionesCert', formObject, false, 'tab-sub-operaciones');

            const decContainer = document.getElementById('contenedor-declaraciones-poliza');
            if (decContainer) {
                // Precargar el script del módulo actuarial de declaraciones para respuesta instantánea al abrir el modal
                if (typeof window.cargarDeclaracionesPoliza !== 'function') {
                    const scriptDec = document.createElement('script');
                    scriptDec.src = '../src/js/forms/declaracionesIncendio.js?v=' + Date.now();
                    document.head.appendChild(scriptDec);
                }
            }

            listenerEditCertificado();
        });
    });

    // eliminar certificado
    const botDelCert = document.querySelectorAll('.action-delete-certificado');
    if (botDelCert) {
        botDelCert.forEach(button => {

            // obtiene la forma con los campos en las propiedades data en el boton
            const formObject = getFormDataValuesFromInput(button);
            // CORRECCIÓN: Obtener el numero de certificado para el mensaje
            const certificado = button.getAttribute('data-certificado-numero');

            button.addEventListener('click', (event) => {
                event.preventDefault();

                let facadeName;
                let title;
                let message;

                facadeName = 'deleteCert';
                title = 'Confirmar Eliminación Permanente';
                message = `¿Estás seguro de que quieres <b>ELIMINAR PERMANENTEMENTE</b> el certificado número <b>${certificado}</b>? Esta acción es irreversible y solo se aplica a pólizas en estado de REGISTRO o RENOVADA.`;

                // Muestra el diálogo de confirmación
                // Se asume la existencia de una función de diálogo de confirmación (window.showConfirmDialog)
                window.showConfirmDialog(
                    title,
                    message,
                    async () => {
                        // 1. Llamar al Façade correspondiente (deletePolizas o anulaPoliza)
                        // Se asume que ambas funciones de Façade aceptan un objeto con el ID
                        // await window.callFormGenAPI(facadeName, true, { _id: polizaId }); 
                        await window.callFormDbAPI(facadeName, formObject, true);

                        // 2. Después de la acción, refrescar el listado
                        await window.callFormDbAPI('refreshGridCert', formObject, false, 'contenedor-de-certificados');
                        // luego agrega los listener a los certificados ya regrescados
                        listenerCerficados();
                        OtrosControles();


                    }
                );
            });
        });
    }




    // Lógica de Eventos (opcional, para una respuesta visual simple)
    document.querySelectorAll('.toolbar-btn').forEach(button => {
        button.addEventListener('click', () => {
            const action = button.querySelector('span')?.textContent || 'Acción de Icono';
            console.log(`Acción ejecutada: \${action}`);
            alert(`Has clickeado: \${action}`); // Usamos alert() aquí solo para la demo
        });
    });

}

// Archivo de lógica de frontend para la gestión de Pólizas (Subformularios Dinámicos).
function OtrosControles() {
    const form = document.getElementById('form-add-poliza');
    if (!form) return;

    // =========================================================
    // LÓGICA DE CATÁLOGOS (PARENTESCO)
    // =========================================================
    let catalogoParentescosDep = []; // Caché en memoria para dependientes (PARENTGM)
    let catalogoParentescosBen = []; // Caché en memoria para beneficiarios (PARENT)

    // 1. Función genérica para cargar la lista desde el Backend
    async function cargarCatalogoParentesco(codigo, callback) {
        try {
            const formObj = document.createElement('form');
            const input = document.createElement('input');
            input.name = 'codigo';
            input.value = codigo;
            formObj.appendChild(input);

            const response = await window.callFormDbAPI('GetListaValores', formObj, false);

            if (response && response.data && response.data.valores) {
                // Filtramos solo los activos (activo=TRUE)
                const catalogo = response.data.valores.filter(x => x.activo === true);
                console.log(`Catálogo Parentescos (${codigo}) cargado:`, catalogo);
                callback(catalogo);
            }
        } catch (error) {
            console.error(`Error cargando parentescos (${codigo}):`, error);
        }
    }

    // 2. Función para poblar un select específico dentro de una fila (TR)
    function poblarSelectParentesco(selectElement, catalogo) {
        if (!selectElement) return;

        const savedValue = (selectElement.getAttribute('data-saved-value') || selectElement.value || '').trim();
        const normSaved = savedValue.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();

        selectElement.innerHTML = '';

        if (!catalogo || catalogo.length === 0) {
            selectElement.innerHTML = `<option value="">Sin datos</option>`;
            return;
        }

        let options = '<option value="">-- Seleccione --</option>';
        catalogo.forEach(item => {
            const desc = (item.descripcion || '').trim();
            const normItem = desc.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
            const isSelected = (savedValue !== '' && normItem === normSaved);
            options += `<option value="${desc}" ${isSelected ? 'selected' : ''}>${desc}</option>`;
        });
        selectElement.innerHTML = options;
    }

    // 3. Función para poblar todos los selects de parentesco (en edición y nuevos)
    function poblarTodosSelectsParentesco() {
        const selectsDep = document.querySelectorAll('.input-parentesco-dependientes');
        selectsDep.forEach(s => poblarSelectParentesco(s, catalogoParentescosDep));

        const selectsBen = document.querySelectorAll('.input-parentesco-beneficiarios');
        selectsBen.forEach(s => poblarSelectParentesco(s, catalogoParentescosBen));
    }

    // Iniciamos la carga de los catálogos apenas carga la lógica
    cargarCatalogoParentesco('PARENTGM', (data) => {
        catalogoParentescosDep = data;
        poblarTodosSelectsParentesco();
    });
    cargarCatalogoParentesco('PARENT', (data) => {
        catalogoParentescosBen = data;
        poblarTodosSelectsParentesco();
    });

    // =========================================================
    // FIN LÓGICA DE CATÁLOGOS
    // =========================================================    

    /**
     * Genera un ID temporal único para las nuevas filas.
     * @returns {string} Un ID temporal.
     */
    function generateTempId() {
        return `temp-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    }


    // --- Lógica General para Manejo de Subformularios Dinámicos ---

    // Configuración para el manejo dinámico
    const dynamicForms = [
        {
            addButtonClass: '.action-add-ejecutivo',
            deleteButtonClass: '.action-delete-ejecutivo',
            bodyId: 'ejecutivos-dynamic-body',
            templateId: 'ejecutivo-row-template',
            noRowsId: 'no-ejecutivos-row',
            dataAttribute: 'data-ejecutivo-id',
            colSpan: 3
        },
        // Añadimos configuración para el subformulario de Planes (si existe)
        {
            addButtonClass: '.action-add-plan',
            deleteButtonClass: '.action-delete-plan',
            bodyId: 'planes-dynamic-body',
            templateId: 'plan-row-template',
            noRowsId: 'no-planes-row',
            dataAttribute: 'data-plan-id',
            colSpan: 2

        },
        // 🔑 AGREGADO: Configuración para el subformulario de BENEFICIARIOS
        {
            addButtonClass: '.action-add-beneficiario',
            deleteButtonClass: '.action-delete-beneficiario',
            bodyId: 'beneficiarios-body',
            templateId: 'beneficiario-row-template',
            noRowsId: 'no-beneficiarios-row',
            dataAttribute: 'data-beneficiario-id',
            colSpan: 6 // Nombres, Apellidos, Tipo, Parentesco, Porcentaje, Acciones            
        }
    ];

    if (!form.dataset.dynamicFormsAttached) {
        form.dataset.dynamicFormsAttached = 'true';
        dynamicForms.forEach(config => {
            const { addButtonClass, deleteButtonClass, bodyId, templateId, noRowsId, dataAttribute, colSpan } = config;

            // 1. Manejar la ADICIÓN de una nueva fila
            form.addEventListener('click', (e) => {
                if (e.target.closest(addButtonClass)) {
                    e.preventDefault();
                    const body = document.getElementById(bodyId);
                    const template = document.getElementById(templateId);

                    if (body && template) {
                        // Eliminar la fila de "Aún no hay..." si existe
                        const noRows = document.getElementById(noRowsId);
                        if (noRows) noRows.remove();


                        const newId = generateTempId();
                        let html = template.innerHTML.trim();

                        // Reemplazar todos los placeholders con el nuevo ID
                        html = html.replace(/__ID_PLACEHOLDER__/g, newId);

                        // Crear la nueva fila y añadirla al cuerpo de la tabla
                        const newRow = document.createElement('tr');
                        newRow.innerHTML = html;
                        newRow.setAttribute(dataAttribute, newId);

                        if (template.content && template.content.querySelector('tr')) {
                            newRow.className = template.content.querySelector('tr').className;
                        }

                        body.appendChild(newRow);

                        // 🔑 INTERCEPTAR PARA LLENAR EL SELECT DE PARENTESCO (Dependientes y Beneficiarios)
                        if (bodyId === 'dependientes-body') {
                            const newSelect = newRow.querySelector('.input-parentesco-dependientes');
                            if (newSelect) poblarSelectParentesco(newSelect, catalogoParentescosDep);
                        } else if (bodyId === 'beneficiarios-body') {
                            const newSelect = newRow.querySelector('.input-parentesco-beneficiarios');
                            if (newSelect) poblarSelectParentesco(newSelect, catalogoParentescosBen);
                        } else if (bodyId === 'ejecutivos-dynamic-body') {
                            const newEjecutivoSelect = newRow.querySelector('.input-ejecutivo-usuario');
                            if (newEjecutivoSelect && typeof TomSelect !== 'undefined') {
                                new TomSelect(newEjecutivoSelect, {
                                    create: false,
                                    sortField: { field: 'text', direction: 'asc' },
                                    placeholder: 'Seleccione...',
                                    dropdownParent: 'body'
                                });
                            }
                        }

                        // Enfocar el primer campo
                        const firstInput = newRow.querySelector('select, input');
                        if (firstInput) firstInput.focus();

                    } else {
                        console.warn(`No se encontró body (#${bodyId}) o template (#${templateId})`);
                    }
                }
            });

            // 2. Manejar la ELIMINACIÓN de una fila
            form.addEventListener('click', (e) => {
                const deleteButton = e.target.closest(deleteButtonClass);
                if (deleteButton) {
                    e.preventDefault();
                    const row = deleteButton.closest(`tr`);
                    if (row) {
                        row.remove();
                        const body = document.getElementById(bodyId);
                        if (body && body.querySelectorAll('tr').length === 0) {
                            let emptyMessage = 'Aún no hay registros asignados.';
                            if (bodyId === 'ejecutivos-dynamic-body') emptyMessage = 'Aún no hay ejecutivos asignados.';
                            else if (bodyId === 'planes-dynamic-body') emptyMessage = 'Aún no hay planes asignados.';
                            else if (bodyId === 'dependientes-body') emptyMessage = 'Aún no hay dependientes registrados.';
                            // 🔑 AGREGADO: Mensaje para beneficiarios
                            else if (bodyId === 'beneficiarios-body') emptyMessage = 'Aún no hay beneficiarios registrados.';

                            body.innerHTML = `<tr id="${noRowsId}" class="no-data-row"><td colspan="${colSpan}" class="text-center py-3 text-muted">${emptyMessage}</td></tr>`;
                        }
                    }
                }
            });
        });

        // =========================================================
        // LÓGICA ESPECÍFICA PARA MODAL DE DEPENDIENTES
        // =========================================================
        if (!window.dependientesModalHandlersAttached) {
            window.dependientesModalHandlersAttached = true;

            // Abrir Modal para Agregar
            document.addEventListener('click', (e) => {
                const addBtn = e.target.closest('.action-add-dependiente');
                if (addBtn) {
                    e.preventDefault();
                    // Buscar el modal relativo al botón (ambos están dentro de un contenedor común, ej. .tab-pane o .card-body)
                    const container = addBtn.closest('.tab-pane') || addBtn.closest('form') || document;
                    const modalEl = container.querySelector('[id="modal-dependiente"]');
                    if (!modalEl) return;
                    const modalDependiente = bootstrap.Modal.getOrCreateInstance(modalEl);
                    const formModalDependiente = modalEl.querySelector('[id="form-modal-dependiente"]');

                    const inputs = formModalDependiente.querySelectorAll('input, select, textarea');
                    inputs.forEach(input => {
                        if (input.type === 'checkbox' || input.type === 'radio') {
                            input.checked = false;
                        } else {
                            input.value = '';
                        }
                    });
                    modalEl.querySelector('[id="modal-dep-id"]').value = '';
                    modalDependiente.show();
                }
            });

            // Abrir Modal para Editar
            document.addEventListener('click', (e) => {
                const editBtn = e.target.closest('.action-edit-dependiente');
                if (editBtn) {
                    e.preventDefault();
                    const container = editBtn.closest('.tab-pane') || editBtn.closest('form') || document;
                    const modalEl = container.querySelector('[id="modal-dependiente"]');
                    if (!modalEl) return;
                    const modalDependiente = bootstrap.Modal.getOrCreateInstance(modalEl);

                    const row = editBtn.closest('tr');
                    const depId = row.getAttribute('data-dependiente-id');

                    modalEl.querySelector('[id="modal-dep-id"]').value = depId;

                    // Cargar valores desde los hidden inputs
                    const getVal = (name) => {
                        const input = row.querySelector(`input[name="dependientes[${depId}][${name}]"]`);
                        return input ? input.value : '';
                    };

                    modalEl.querySelector('[id="modal-dep-nombres"]').value = getVal('nombres');
                    modalEl.querySelector('[id="modal-dep-apellidos"]').value = getVal('apellidos');

                    const rawParentesco = (getVal('parentesco') || '').trim();
                    const selectParentesco = modalEl.querySelector('[id="modal-dep-parentesco"]');
                    if (selectParentesco) {
                        selectParentesco.value = rawParentesco;
                        if (!selectParentesco.value && rawParentesco) {
                            const normRaw = rawParentesco.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
                            for (const opt of selectParentesco.options) {
                                const normOpt = (opt.value || '').normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
                                if (normOpt === normRaw) {
                                    selectParentesco.value = opt.value;
                                    break;
                                }
                            }
                        }
                    }

                    modalEl.querySelector('[id="modal-dep-fecha-nacimiento"]').value = getVal('fechaNacimiento');
                    modalEl.querySelector('[id="modal-dep-sexo"]').value = getVal('sexo');
                    modalEl.querySelector('[id="modal-dep-inicio-vigencia"]').value = getVal('inicioVigencia');
                    modalEl.querySelector('[id="modal-dep-carne"]').value = getVal('numeroCarne');
                    const rawSalud = String(getVal('declaracionSalud') || '').toLowerCase();
                    modalEl.querySelector('[id="modal-dep-salud"]').checked = (rawSalud === 'on' || rawSalud === 'true' || rawSalud === '1');
                    modalEl.querySelector('[id="modal-dep-observaciones"]').value = getVal('observaciones');
                    modalEl.querySelector('[id="modal-dep-exclusiones"]').value = getVal('exclusiones');

                    modalDependiente.show();
                }
            });

            // Eliminar Dependiente
            document.addEventListener('click', (e) => {
                const deleteBtn = e.target.closest('.action-delete-dependiente');
                if (deleteBtn && deleteBtn.closest('#dependientes-body')) {
                    e.preventDefault();

                    const row = deleteBtn.closest('tr');
                    const spanNombre = row ? row.querySelector('.view-nombres-apellidos') : null;
                    const nombreDependiente = spanNombre ? spanNombre.textContent.trim() : '';

                    window.showConfirmDialog(
                        'Confirmar Eliminación',
                        `¿Está seguro que desea eliminar el dependiente ${nombreDependiente}?`,
                        () => {
                            const row = deleteBtn.closest('tr');
                            if (row) {
                                row.remove();
                                const dependientesBody = document.getElementById('dependientes-body');
                                if (dependientesBody && dependientesBody.querySelectorAll('tr:not(.no-data-row)').length === 0) {
                                    dependientesBody.innerHTML = `<tr id="no-dependientes-row" class="no-data-row"><td colspan="6" class="text-center py-3 text-muted">No hay dependientes registrados.</td></tr>`;
                                }
                            }
                        }
                    );
                }
            });

            // Guardar Modal
            document.addEventListener('click', (e) => {
                const saveBtn = e.target.closest('#btn-save-dependiente');
                if (saveBtn) {
                    e.preventDefault();

                    const modalEl = saveBtn.closest('.modal');
                    if (!modalEl) return;

                    const formModalDependiente = modalEl.querySelector('[id="form-modal-dependiente"]');

                    const formatInputDate = (dateStr) => {
                        if (!dateStr) return '';
                        const parts = dateStr.split('-');
                        return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : dateStr;
                    };

                    // Limpiar custom validity previa
                    const inicioVigenciaInput = formModalDependiente.querySelector('#modal-dep-inicio-vigencia');
                    if (inicioVigenciaInput) {
                        inicioVigenciaInput.setCustomValidity('');
                    }

                    const requiredInputs = formModalDependiente.querySelectorAll('[required]');
                    let isValid = true;
                    for (const input of requiredInputs) {
                        if (!input.checkValidity()) {
                            input.reportValidity();
                            isValid = false;
                            break;
                        }
                    }
                    if (!isValid) return;

                    // Validación de inicio de vigencia del dependiente
                    const vigenciaDesdeInput = document.getElementById('cert-vigencia-desde');
                    const vigenciaHastaInput = document.getElementById('cert-vigencia-hasta');

                    if (inicioVigenciaInput && inicioVigenciaInput.value && vigenciaDesdeInput && vigenciaDesdeInput.value && vigenciaHastaInput && vigenciaHastaInput.value) {
                        const inicioVig = new Date(inicioVigenciaInput.value + 'T00:00:00');
                        const certDesde = new Date(vigenciaDesdeInput.value + 'T00:00:00');
                        const certHasta = new Date(vigenciaHastaInput.value + 'T00:00:00');

                        if (inicioVig < certDesde || inicioVig > certHasta) {
                            const errorMsg = `La fecha de inicio de vigencia debe estar entre ${formatInputDate(vigenciaDesdeInput.value)} y ${formatInputDate(vigenciaHastaInput.value)} (Vigencia del Certificado).`;
                            if (typeof window.showToast === 'function') {
                                window.showToast(errorMsg, 'error');
                            } else {
                                alert(errorMsg);
                            }
                            return;
                        }
                    }

                    const modalDependiente = bootstrap.Modal.getOrCreateInstance(modalEl);
                    const container = modalEl.closest('.tab-pane') || modalEl.closest('form') || document;
                    const dependienteTemplate = container.querySelector('[id="dependiente-row-template"]');
                    const dependientesBody = container.querySelector('[id="dependientes-body"]');

                    const depId = modalEl.querySelector('[id="modal-dep-id"]').value || 'temp-dep-' + Date.now();
                    const isNew = !modalEl.querySelector('[id="modal-dep-id"]').value;

                    const data = {
                        nombres: modalEl.querySelector('[id="modal-dep-nombres"]').value,
                        apellidos: modalEl.querySelector('[id="modal-dep-apellidos"]').value,
                        parentesco: modalEl.querySelector('[id="modal-dep-parentesco"]').value,
                        fechaNacimiento: modalEl.querySelector('[id="modal-dep-fecha-nacimiento"]').value,
                        sexo: modalEl.querySelector('[id="modal-dep-sexo"]').value,
                        inicioVigencia: modalEl.querySelector('[id="modal-dep-inicio-vigencia"]').value,
                        numeroCarne: modalEl.querySelector('[id="modal-dep-carne"]').value,
                        declaracionSalud: modalEl.querySelector('[id="modal-dep-salud"]').checked ? 'on' : '',
                        observaciones: modalEl.querySelector('[id="modal-dep-observaciones"]').value,
                        exclusiones: modalEl.querySelector('[id="modal-dep-exclusiones"]').value
                    };

                    let row;
                    if (isNew) {
                        const noDataRow = container.querySelector('[id="no-dependientes-row"]');
                        if (noDataRow) noDataRow.remove();

                        let html = dependienteTemplate.innerHTML.trim().replace(/__ID_PLACEHOLDER__/g, depId);
                        row = document.createElement('tr');
                        row.innerHTML = html;
                        row.setAttribute('data-dependiente-id', depId);
                        dependientesBody.appendChild(row);

                        // Llenar select de parentesco (porque fue clonado vacío)
                        const select = row.querySelector('.input-parentesco-dependientes');
                        if (select && typeof poblarSelectParentesco === 'function' && typeof catalogoParentescosDep !== 'undefined') {
                            poblarSelectParentesco(select, catalogoParentescosDep);
                        }
                    } else {
                        row = dependientesBody.querySelector(`tr[data-dependiente-id="${depId}"]`);
                    }

                    if (row) {
                        row.querySelector('.view-nombres-apellidos').textContent = `${data.nombres} ${data.apellidos}`;
                        row.querySelector('.view-sexo').textContent = data.sexo;
                        row.querySelector('.view-parentesco').textContent = data.parentesco;
                        row.querySelector('.view-fecha-nacimiento').textContent = formatInputDate(data.fechaNacimiento);
                        row.querySelector('.view-inicio-vigencia').textContent = formatInputDate(data.inicioVigencia);

                        const setVal = (name, val) => {
                            const input = row.querySelector(`input[name="dependientes[${depId}][${name}]"]`);
                            if (input) input.value = val;
                        };
                        setVal('nombres', data.nombres);
                        setVal('apellidos', data.apellidos);
                        setVal('parentesco', data.parentesco);
                        setVal('fechaNacimiento', data.fechaNacimiento);
                        setVal('sexo', data.sexo);
                        setVal('inicioVigencia', data.inicioVigencia);
                        setVal('numeroCarne', data.numeroCarne);
                        setVal('declaracionSalud', data.declaracionSalud);
                        setVal('observaciones', data.observaciones);
                        setVal('exclusiones', data.exclusiones);
                    }

                    modalDependiente.hide();
                }
            });
        }
    }

    // Facturar

    const botFacturar = document.querySelectorAll('.action-facturar');
    botFacturar.forEach(button => {
        // Se cambiaron las variables para que coincidan con los nuevos atributos de data
        const polizaId = button.getAttribute('data-poliza-id');
        const formObject = document.createElement('form');
        const inputPolizaId = document.createElement('input');
        inputPolizaId.type = 'hidden';
        inputPolizaId.name = 'polizaId';
        inputPolizaId.value = polizaId;
        formObject.appendChild(inputPolizaId);
        // FIX: refreshGridCert espera el campo '_id', no 'polizaId'
        const inputId = document.createElement('input');
        inputId.type = 'hidden';
        inputId.name = '_id';
        inputId.value = polizaId;
        formObject.appendChild(inputId);



        button.addEventListener('click', (event) => {
            event.preventDefault();

            let facadeName;
            let title;
            let message;

            funcion = 'facturarPoliza';
            title = 'Confirmar Facturación de Póliza';
            const inputNumeroPoliza = document.getElementById('input-numeroPoliza');
            const numPoliza = inputNumeroPoliza ? inputNumeroPoliza.value : '';
            message = `¿Estás seguro de que quieres <b>FACTURAR</b> la póliza <b>${numPoliza}</b>?`;


            // Muestra el diálogo de confirmación
            // Se asume la existencia de una función de diálogo de confirmación (window.showConfirmDialog)
            window.showConfirmDialog(
                title,
                message,
                async () => {
                    // 1. Llamar al Façade correspondiente (deletePolizas o anulaPoliza)
                    // Se asume que ambas funciones de Façade aceptan un objeto con el ID
                    await window.callFormDbAPI(funcion, formObject, true);
                    // 2. Después de la acción, refrescar el listado
                    await window.callFormDbAPI('refreshGridCert', formObject, false, 'contenedor-de-certificados');
                }
            );
        });
    });





    // Lógica adicional para campos de pago (si aplica en el formulario principal)
    const indClientePagaSelect = document.getElementById('input-indClientePaga');
    const pagoCantidadInput = document.getElementById('input-pagoCantidad');
    const pagoFrecuenciaSelect = document.getElementById('input-pagoFrecuencia');

    const togglePagoFields = () => {
        const isClientPaying = indClientePagaSelect?.value === 'S';

        if (pagoCantidadInput) pagoCantidadInput.disabled = !isClientPaying;
        if (pagoFrecuenciaSelect) pagoFrecuenciaSelect.disabled = !isClientPaying;

        // Limpiar valores si el cliente no paga
        if (!isClientPaying) {
            if (pagoCantidadInput) pagoCantidadInput.value = '';
            if (pagoFrecuenciaSelect) pagoFrecuenciaSelect.value = '';
        }
    };

    if (indClientePagaSelect) {
        togglePagoFields();
        indClientePagaSelect.addEventListener('change', togglePagoFields);
    }

    // Lógica para Red de Proveedores
    const redProveedoresSelect = document.getElementById('input-redProveedores');
    const fechaInicioRedInput = document.getElementById('input-fechaInicioRed');

    const toggleRedProveedoresFields = () => {
        const hasRed = redProveedoresSelect?.value === 'true';
        if (fechaInicioRedInput) {
            fechaInicioRedInput.disabled = !hasRed;
            if (!hasRed) fechaInicioRedInput.value = '';
        }
    };

    if (redProveedoresSelect) {
        toggleRedProveedoresFields();
        redProveedoresSelect.addEventListener('change', toggleRedProveedoresFields);
    }

    // Lógica para Ocultar Campos según el Producto Seleccionado
    const selectProducto = document.getElementById('input-productoId');
    window.toggleCamposOcultos = () => {
        if (!selectProducto) return;
        // 1. Recopilar todos los posibles campos ocultos de TODAS las opciones para mostrarlos primero
        const todosLosCampos = new Set();
        Array.from(selectProducto.options).forEach(opt => {
            const camposStr = opt.getAttribute('data-campos-ocultos');
            if (camposStr) {
                camposStr.split(',').forEach(c => { if (c) todosLosCampos.add(c.trim()) });
            }
        });

        // 2. Mostrar todos los campos (resetear estado)
        todosLosCampos.forEach(idCampo => {
            const el = document.getElementById(idCampo);
            if (el) {
                el.style.display = '';
            }
        });

        // 3. Ocultar solo los campos del producto seleccionado
        const selectedOpt = selectProducto.options[selectProducto.selectedIndex];
        if (selectedOpt) {
            const ocultosStr = selectedOpt.getAttribute('data-campos-ocultos');
            if (ocultosStr) {
                ocultosStr.split(',').forEach(idCampo => {
                    const id = idCampo.trim();
                    if (id) {
                        const el = document.getElementById(id);
                        if (el) {
                            el.style.display = 'none';
                            console.log(`[toggleCamposOcultos] Ocultando elemento con ID: ${id}`);
                        }
                    }
                });
            }
        }
    };

    if (selectProducto) {
        selectProducto.addEventListener('change', window.toggleCamposOcultos);

        // --- INICIALIZACIÓN POR DEFECTO PARA FIANZAS ---
        selectProducto.addEventListener('change', (e) => {
            const selectedOpt = e.target.options[e.target.selectedIndex];
            if (selectedOpt) {
                const areaDesc = selectedOpt.getAttribute('data-area-desc');
                if (areaDesc && areaDesc.toUpperCase().includes('FIANZAS')) {
                    const cantInput = document.getElementById('input-pagoCantidad');
                    const metSelect = document.getElementById('input-pagoMetodo');
                    if (cantInput && metSelect) {
                        cantInput.value = 1;
                        const targetOpt = metSelect.querySelector('option[value="CO"]') || metSelect.querySelector('option[value="CONTADO"]');
                        if (targetOpt) metSelect.value = targetOpt.value;
                        window.showToast && window.showToast('Sugerencia: El producto es de Fianzas. Se ha inicializado a 1 pago al Contado.', 'info');
                    }
                }
            }
        });

        // Ejecutar de inmediato para que se aplique si ya hay uno seleccionado
        window.toggleCamposOcultos();
    }

    // Inicializar TomSelect para Propietario/Pagador del certificado
    if (typeof TomSelect !== 'undefined') {
        const elPropietario = document.getElementById('cert-propietario');
        if (elPropietario && !elPropietario.tomselect) {
            new TomSelect(elPropietario, {
                create: false,
                searchField: ['text'],
                maxOptions: 50
            });
        }
    }
};

async function ListarCertificados(pagina = 1, busqueda = '') {
    window.ListarCertificados = ListarCertificados;
    const tabCertificados = document.getElementById('li-tab-Certificados');
    if (!tabCertificados) return;

    // Extraer polizaId de un parámetro preexistente
    let polizaId = tabCertificados.getAttribute('data-poliza-id');
    // Si no está, buscarlo del input del form
    if (!polizaId) {
        const inputId = document.querySelector('form#form-add-poliza input[name="_id"]');
        if (inputId) polizaId = inputId.value;
    }

    const formObject = document.createElement('form');
    const inputRamoId = document.createElement('input');
    inputRamoId.type = 'hidden';
    inputRamoId.name = '_id';
    inputRamoId.value = polizaId;
    formObject.appendChild(inputRamoId);

    // Agregar parámetros de paginación
    const inputPagina = document.createElement('input');
    inputPagina.type = 'hidden';
    inputPagina.name = 'pagina_cert';
    inputPagina.value = pagina;
    formObject.appendChild(inputPagina);

    const inputBusqueda = document.createElement('input');
    inputBusqueda.type = 'hidden';
    inputBusqueda.name = 'busqueda_cert';
    inputBusqueda.value = busqueda;
    formObject.appendChild(inputBusqueda);

    // Indicador de carga visual
    const container = document.getElementById('contenedor-de-certificados');
    if (container) {
        container.innerHTML = `
            <div class="d-flex justify-content-center align-items-center py-5 flex-column">
                <div class="spinner-border text-primary" style="width: 3rem; height: 3rem;" role="status"></div>
                <div class="text-muted mt-3">Procesando y recuperando certificados, por favor espere...</div>
            </div>
        `;
    }

    await window.callFormDbAPI('refreshGridCert', formObject, false, 'contenedor-de-certificados');
    // luego agrega los listener a los certificados ya regrescados
    listenerCerficados();
}

function ListarCertificadosClick(e) {
    // En el click normal del tab, mantenemos los parámetros actuales si existen en la UI
    const inputBusqueda = document.getElementById('input-busqueda-cert');
    const busqueda = inputBusqueda ? inputBusqueda.value : '';
    ListarCertificados(1, busqueda);
}


// Este archivo adjunta los event listeners al Grid, Formulario y maneja la lógica de carga dinámica de Planes.

// ===============================================
// LÓGICA MAESTRO-DETALLE: CARGA DE PLANES
// ===============================================

/**
 * @description Llama a la API para obtener los Planes disponibles para un Ramo dado.
 * Esta función es llamada desde el 'onchange' del select de Ramos.
 * @param {string} ramoId - El ID del Ramo seleccionado.
 */
window.recargarPlanesPorRamo = function (ramoId) {
    const selectPlanes = document.getElementById('input-planId');
    if (!selectPlanes) return;

    // 1. Deshabilitar y limpiar el select de Planes
    selectPlanes.innerHTML = '<option value="">-- Cargando Planes... --</option>';
    selectPlanes.disabled = true;

    if (!ramoId) {
        selectPlanes.innerHTML = '<option value="">-- Seleccione Ramo primero --</option>';
        selectPlanes.disabled = false;
        return;
    }

    // 2. Preparar llamada
    const facadeMethod = 'ListarPlanesPorRamo';
    // Creamos un objeto form virtual para pasar el ramoId
    const formObject = document.createElement('form');
    const inputRamoId = document.createElement('input');
    inputRamoId.type = 'hidden';
    inputRamoId.name = 'ramoId';
    inputRamoId.value = ramoId;
    formObject.appendChild(inputRamoId);

    // 3. Llamada API al backend (Façade: ListarPlanesPorRamo)
    callFormDbAPI(facadeMethod, formObject, false, '')
        .then(response => {
            // 4. Procesar la respuesta
            const planes = response.data || [];
            let optionsHtml = '<option value="">-- Seleccione Plan --</option>';

            if (planes.length > 0) {
                planes.forEach(plan => {
                    optionsHtml += `<option value="${plan._id}">${plan.descripcion} (${plan.codigo})</option>`;
                });
            } else {
                optionsHtml = '<option value="">-- No hay Planes Activos para este Ramo --</option>';
            }

            selectPlanes.innerHTML = optionsHtml;
        })
        .catch(error => {
            console.error('Error al cargar Planes por Ramo:', error);
            selectPlanes.innerHTML = `<option value="">-- Error de Carga (${facadeMethod}) --</option>`;
        })
        .finally(() => {
            // 5. Habilitar el control
            selectPlanes.disabled = false;
        });
}


// ===============================================
// LÓGICA DE CÁLCULO DE PRIMAS
// ===============================================

/**
 * @description Calcula la Prima Total: Prima Neta + Recargos + Impuestos
 */
function calcularPrimaTotal() {
    const primaNeta = parseFloat(document.getElementById('input-primaNeta')?.value) || 0;
    const recargos = parseFloat(document.getElementById('input-recargos')?.value) || 0;
    const impuestos = parseFloat(document.getElementById('input-impuestos')?.value) || 0;
    const primaTotalInput = document.getElementById('input-primaTotal');

    if (primaTotalInput) {
        const total = primaNeta + recargos + impuestos;
        // Fijamos a 2 decimales para mostrar
        primaTotalInput.value = total.toFixed(2);
    }
}


// ===============================================
// LISTENERS PRINCIPALES DE OMNIA
// ===============================================

function attachOmniaListeners() {
    console.log("Iniciando attachOmniaListeners para Pólizas: Adjuntando listeners...");

    // EVENT DELEGATION PARA BOTONES NUEVO MOVIMIENTO
    if (!window._listenerNuevoMovimientoAttached) {
        document.addEventListener('click', async (event) => {
            const btnNuevoMovimiento = event.target.closest('.action-nuevo-movimiento');
            if (btnNuevoMovimiento) {
                event.preventDefault();
                const polizaId = btnNuevoMovimiento.getAttribute('data-poliza-id');
                const clienteId = btnNuevoMovimiento.getAttribute('data-cliente-id');
                const certificadoNumero = btnNuevoMovimiento.getAttribute('data-certificado-numero');
                const vigenciaHasta = btnNuevoMovimiento.getAttribute('data-certificado-hasta');
                const nivel = btnNuevoMovimiento.getAttribute('data-nivel') || 'CERTIFICADO';
                
                if (typeof MostrarDialogoNuevoMovimiento === 'function') {
                    await MostrarDialogoNuevoMovimiento(polizaId, clienteId, vigenciaHasta, certificadoNumero, nivel);
                }
            }
        });
        window._listenerNuevoMovimientoAttached = true;
    }

    // EVENT DELEGATION PARA BOTÓN REVERSAR OPERACIÓN PENDIENTE
    if (!window._listenerReversarOperacionAttached) {
        document.addEventListener('click', async (event) => {
            const btnReversar = event.target.closest('.action-reversar-operacion-draft');
            if (btnReversar) {
                event.preventDefault();
                event.stopPropagation();

                const polizaId = btnReversar.getAttribute('data-poliza-id');
                const draftIndex = btnReversar.getAttribute('data-draft-index') || '0';
                const certVirtualId = btnReversar.getAttribute('data-certificado-virtual-id') || '';
                const referencia = btnReversar.getAttribute('data-referencia-interna') || 'esta operación';

                const tituloModal = `¿Reversar Operación Pendiente?`;
                const mensajeModal = `
                    <div class="p-2">
                        <p class="mb-2 fs-3">¿Está seguro de que desea reversar la operación <b>${referencia}</b>?</p>
                        <div class="alert alert-warning border-warning text-yellow-900 bg-yellow-50 p-2 text-xs rounded mb-0">
                            <i class="ti ti-alert-triangle me-1"></i> Esta acción eliminará la operación borrador y dejará la póliza y sus certificados en el estado exacto original previo a este movimiento.
                        </div>
                    </div>
                `;

                window.showConfirmDialog(
                    tituloModal,
                    mensajeModal,
                    async () => {
                        const formObject = document.createElement('form');

                        const input_id = document.createElement('input');
                        input_id.type = 'hidden';
                        input_id.name = '_id';
                        input_id.value = polizaId;
                        formObject.appendChild(input_id);

                        const input_draftIndex = document.createElement('input');
                        input_draftIndex.type = 'hidden';
                        input_draftIndex.name = 'draftIndex';
                        input_draftIndex.value = draftIndex;
                        formObject.appendChild(input_draftIndex);

                        if (certVirtualId) {
                            const input_certV = document.createElement('input');
                            input_certV.type = 'hidden';
                            input_certV.name = 'certificadoVirtualId';
                            input_certV.value = certVirtualId;
                            formObject.appendChild(input_certV);
                        }

                        await window.executeWithProgressOverlay(polizaId, [
                            'Reversando operación pendiente...',
                            'Restableciendo estado original de la póliza...',
                            'Actualizando vista...'
                        ], async () => {
                            const response = await window.callFormDbAPI('reversarOperacion', formObject, false, 'contenedor-de-operaciones');
                            if (response && response.polizaHeader) {
                                const polHeader = response.polizaHeader;
                                if (polHeader.vigenciaHasta) {
                                    const inpH = document.getElementById('input-vigenciaHasta') || document.querySelector('input[name="vigencia.hasta"]');
                                    if (inpH) inpH.value = polHeader.vigenciaHasta;
                                }
                                if (polHeader.vigenciaDesde) {
                                    const inpD = document.getElementById('input-vigenciaDesde') || document.querySelector('input[name="vigencia.desde"]');
                                    if (inpD) inpD.value = polHeader.vigenciaDesde;
                                }
                                if (polHeader.estado) {
                                    const inpE = document.getElementById('input-estado') || document.querySelector('select[name="estado"]');
                                    if (inpE) inpE.value = polHeader.estado;
                                }
                            }
                            if (window.callFormDbAPI) {
                                window.callFormDbAPI('refreshGridCert', formObject, false, 'contenedor-de-certificados');
                            }
                            if (typeof attachOmniaListeners === 'function') {
                                attachOmniaListeners();
                            }
                        });
                    },
                    'md',
                    'Sí, Reversar Operación',
                    false
                );
            }
        });
        window._listenerReversarOperacionAttached = true;
    }

    // --- Selectores Globales ---
    const botCreate = document.querySelectorAll('.action-create');
    const form = document.getElementById('form-add-poliza');

    // --- Selectores Específicos del Grid ---
    const botEditar = document.querySelectorAll('.action-edit');
    const botClonar = document.querySelectorAll('.action-clone');
    const botSave = document.querySelectorAll('.action-save');
    const botGrid = document.querySelectorAll('.action-grid');

    const botDelete = document.querySelectorAll('.action-delete');
    const botPage = document.querySelectorAll('.action-page');


    const botSearch = document.getElementById('button-poliza-search');

    // --- Selectores Específicos del Formulario ---
    const inputPrimaNeta = document.getElementById('input-primaNeta');
    const inputRecargos = document.getElementById('input-recargos');
    const inputImpuestos = document.getElementById('input-impuestos');


    // ===============================================
    // 0. GRABA 
    // ===============================================
    botSave.forEach(button => {
        button.addEventListener('click', async (event) => {
            event.preventDefault();

            // Deshabilitar botón y mostrar spinner mientras procesa para prevenir múltiples clicks y dar feedback visual
            const origContent = button.innerHTML;
            button.disabled = true;
            button.innerHTML = '<span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span> Guardando...';

            const restoreBtn = () => {
                button.disabled = false;
                button.innerHTML = origContent;
            };

            // 1. Verificar si estamos editando un certificado (Opción A real del semáforo)
            const inputNumCert = form.querySelector('input[name="numcert"]');
            if (inputNumCert && inputNumCert.value && inputNumCert.value.trim() !== '') {
                console.log("[Auto-Save] Guardando el certificado actual en modo 'Solo Guardar' antes de actualizar la póliza...");
                
                // Forzamos la operación SOLO_GUARDAR para ensuciar la matemática y pasarlo a PENDIENTE
                let inputOperacion = document.getElementById('operacion');
                if (inputOperacion) {
                    inputOperacion.value = 'SOLO_GUARDAR';
                } else {
                    inputOperacion = document.createElement('input');
                    inputOperacion.type = 'hidden';
                    inputOperacion.id = 'operacion';
                    inputOperacion.name = 'operacion';
                    inputOperacion.value = 'SOLO_GUARDAR';
                    form.appendChild(inputOperacion);
                }

                try {
                    const resCert = await window.callFormDbAPI('updateCert', form, false);
                    if (resCert && resCert.status === 'error') {
                        if(window.showToast) window.showToast('Error al guardar los detalles del certificado. La actualización de la póliza ha sido abortada.', 'danger');
                        restoreBtn();
                        return; // Aborta la transacción completa
                    }
                } catch (err) {
                    console.error("[Auto-Save] Error crítico al guardar el certificado:", err);
                    if(window.showToast) window.showToast('Error crítico al guardar el certificado.', 'danger');
                    restoreBtn();
                    return;
                }
            }

            // Si estamos editando un plan y la grilla no está en el DOM, la restauramos antes de guardar
            const regresarBtn = document.getElementById('botRegresarPlanes');
            if (regresarBtn && typeof window.regresarAPlanesGrid === 'function') {
                console.log('Restaurando el grid de planes antes de guardar la póliza...');
                await window.regresarAPlanesGrid();
            }
            // Llama al Façade de inserción/actualización
            // Façade: InsertPolizas
            callFormDbAPI('InsertPolizas', form, true)
                .then(response => {
                    if (response && response.status === 'error') {
                        restoreBtn();
                        return; // Aborta la redirección para mantener al usuario en el formulario
                    }
                    if (response && response.data && response.data._id) {
                        setTimeout(() => {
                            callFormGenAPI('formAddPolizas', false, { _id: response.data._id });
                        }, 500);
                    } else {
                        setTimeout(() => {
                            callFormGenAPI('ListarPolizas');
                        }, 500);
                    }
                }).catch(error => {
                    console.error("Error al guardar póliza:", error);
                    restoreBtn();
                });
        });
    });

    botGrid.forEach(button => {
        button.addEventListener('click', (event) => {
            event.preventDefault();
            mostrarSpinnerListarPolizas();
            callFormGenAPI('ListarPolizas', false);
        });
    });

    // ===============================================
    // 1. GRID: RECARGA DE PÁGINA / BÚSQUEDA
    // ===============================================

    window.mostrarSpinnerListarPolizas = function() {
        const container = document.getElementById('main-content') || document.getElementById('module-content') || document.querySelector('.page-body');
        if (container) {
            container.innerHTML = `
                <div class="d-flex justify-content-center align-items-center flex-column" style="min-height: 50vh;">
                    <div class="spinner-border text-primary" style="width: 4rem; height: 4rem;" role="status"></div>
                    <div class="text-muted mt-3 fs-3">Cargando pólizas, por favor espere...</div>
                </div>
            `;
        }
    }

    // Lógica de paginación
    botPage.forEach(button => {
        button.addEventListener('click', (event) => {
            event.preventDefault();
            const searchInput = document.getElementById('input-poliza-search');
            const searchVal = searchInput ? searchInput.value.trim() : '';
            const page = button.getAttribute('data-page');

            mostrarSpinnerListarPolizas();
            callFormGenAPI('ListarPolizas', false, { page: page, search: searchVal });
        });
    });

    // Lógica de búsqueda (Clic y Enter key)
    const searchInputEl = document.getElementById('input-poliza-search');
    if (searchInputEl) {
        searchInputEl.addEventListener('keydown', (event) => {
            if (event.key === 'Enter') {
                event.preventDefault();
                window.ejecutarBusquedaPolizas();
            }
        });
    }

    if (botSearch) {
        botSearch.addEventListener('click', (event) => {
            event.preventDefault();
            window.ejecutarBusquedaPolizas();
        });
    }

    // ===============================================
    // 1.1 GRID / FORMULARIO: IR AL LISTADO (.action-grid)
    // ===============================================
    botGrid.forEach(button => {
        button.addEventListener('click', (event) => {
            event.preventDefault();
            callFormGenAPI('ListarPolizas');
        });
    });

    if (!window._listenerActionGridAttached) {
        document.addEventListener('click', (event) => {
            const btnGrid = event.target.closest('.action-grid');
            if (btnGrid) {
                event.preventDefault();
                callFormGenAPI('ListarPolizas');
            }
        });
        window._listenerActionGridAttached = true;
    }

    // ===============================================
    // 2. GRID: CREAR PÓLIZA
    // ===============================================
    botCreate.forEach(button => {
        button.addEventListener('click', (event) => {
            event.preventDefault();
            callFormGenAPI('formAddPolizas');
        });
    });


    // ===============================================
    // 3. GRID: EDITAR PÓLIZA
    // ===============================================
    botEditar.forEach(button => {
        const polizaId = button.getAttribute('data-poliza-id');
        button.addEventListener('click', (event) => {
            event.preventDefault();
            callFormGenAPI('formAddPolizas', false, { _id: polizaId });
        });
    });

    // ===============================================
    // 3.1 GRID: CLONAR PÓLIZA
    // ===============================================
    function MostrarDialogoClonarPoliza(polizaId, polizaNumero) {
        const title = 'Clonar Póliza';
        const messageHtml = `
            <div class="text-start">
                <p class="text-secondary mb-3">
                    Se creará una copia exacta de la estructura de la póliza (ejecutivos, planes y certificados) en estado <b>REGISTRO</b> con cálculo de movimientos en <b>PENDIENTE</b>. Los movimientos y facturas históricas no serán clonados.
                </p>
                <div class="mb-3">
                    <label class="form-label fw-bold">Número de Póliza a Clonar:</label>
                    <input type="text" class="form-control bg-light" value="${polizaNumero}" readonly disabled>
                </div>
                <div class="mb-3">
                    <label class="form-label fw-bold">Número Póliza Nuevo: <span class="text-danger">*</span></label>
                    <input type="text" id="input-clonar-numero-nuevo" class="form-control" placeholder="Ingrese el nuevo número de póliza..." autocomplete="off">
                </div>
            </div>
        `;

        window.showConfirmDialog(
            title,
            messageHtml,
            async () => {
                const inputNuevo = document.getElementById('input-clonar-numero-nuevo');
                const numeroNuevo = inputNuevo ? inputNuevo.value.trim() : '';

                if (!numeroNuevo) {
                    if (window.showToast) {
                        window.showToast('Debe ingresar el nuevo número de póliza.', 'warning');
                    }
                    return;
                }

                const formObject = document.createElement('form');
                const inputId = document.createElement('input');
                inputId.type = 'hidden';
                inputId.name = '_id';
                inputId.value = polizaId;
                formObject.appendChild(inputId);

                const inputNumNuevo = document.createElement('input');
                inputNumNuevo.type = 'hidden';
                inputNumNuevo.name = 'numeroNuevo';
                inputNumNuevo.value = numeroNuevo;
                formObject.appendChild(inputNumNuevo);

                try {
                    const response = await window.callFormDbAPI('clonarPoliza', formObject, true);
                    const isSuccess = response && (response.status === 'success' || response.data?.status === 'success');
                    
                    if (isSuccess) {
                        const resData = response.data || response;
                        const newPolizaId = resData.polizaId || resData._id;
                        const msg = resData.message || 'Póliza clonada exitosamente en estado REGISTRO.';

                        if (window.showToast) {
                            window.showToast(msg, 'success');
                        }

                        if (newPolizaId) {
                            console.log(`[Clonación Póliza] Redirigiendo automáticamente a la póliza clonada (${newPolizaId}) en modo edición...`);
                            callFormGenAPI('formAddPolizas', false, { _id: newPolizaId });
                        } else {
                            window.callFormGenAPI('ListarPolizas');
                        }
                    }
                } catch (err) {
                    console.error('Error al clonar póliza:', err);
                    if (window.showToast) {
                        window.showToast(err.message || 'Fallo al clonar la póliza.', 'danger');
                    }
                }
            },
            'md',
            'Clonar'
        );
    }

    botClonar.forEach(button => {
        const polizaId = button.getAttribute('data-poliza-id');
        const polizaNumero = button.getAttribute('data-poliza-numero');
        button.addEventListener('click', (event) => {
            event.preventDefault();
            MostrarDialogoClonarPoliza(polizaId, polizaNumero);
        });
    });

    botDelete.forEach(button => {
        // Se cambiaron las variables para que coincidan con los nuevos atributos de data
        const polizaId = button.getAttribute('data-poliza-id');
        const polizaNumero = button.getAttribute('data-poliza-numero');
        const polizaEstado = button.getAttribute('data-poliza-estado'); // Nuevo atributo clave

        button.addEventListener('click', (event) => {
            event.preventDefault();

            let facadeName;
            let title;
            let message;

            // LÓGICA CONDICIONAL: REGISTRO vs. OTROS
            if (polizaEstado === 'REGISTRO') {
                // Caso 1: REGISTRO (Eliminación permanente)
                title = 'Confirmar Eliminación Permanente';
                message = `¿Estás seguro de que quieres <b>ELIMINAR PERMANENTEMENTE</b> la póliza número <b>${polizaNumero}</b>? Esta acción es irreversible y solo se aplica a pólizas en estado de REGISTRO.`;
                
                window.showConfirmDialog(title, message, async () => {
                    await window.callFormGenAPI('deletePolizas', true, { _id: polizaId });
                    window.callFormGenAPI('ListarPolizas');
                });
            } else {
                // Caso 2: OTROS ESTADOS (Anulación/Cancelación DRAFT)
                title = 'Confirmar Anulación / Cancelación de Póliza';
                const hoyStr = new Date().toISOString().split('T')[0];
                const customMessage = `
                    <div class="mb-3">
                        <p class="mb-2">La póliza <b>${polizaNumero}</b> se encuentra en estado <b>${polizaEstado}</b>.</p>
                        <p class="mb-3 text-muted">Esta acción registrará la operación de cancelación en estado <b>DRAFT / PENDIENTE</b>. Deberá presionar el botón <b>ACTIVAR</b> para pre-visualizar el desglose y dar <b>GENERAR DEFINITIVO</b>.</p>
                        <label for="fechaCancelacionAnulaDlg" class="form-label required text-danger font-bold">
                            <i class="ti ti-calendar-event me-1"></i> Fecha de Cancelación / Anulación
                        </label>
                        <input type="date" id="fechaCancelacionAnulaDlg" class="form-control" value="${hoyStr}">
                    </div>
                `;

                window.showConfirmDialog(title, customMessage, async () => {
                    const inputFec = document.getElementById('fechaCancelacionAnulaDlg');
                    const fechaValue = inputFec ? inputFec.value : hoyStr;
                    const resAnula = await window.callFormGenAPI('anulaPoliza', true, { _id: polizaId, fechaCancelacion: fechaValue });
                    if (resAnula && resAnula.data && resAnula.data.textbody) {
                        if (window.showToast) window.showToast(resAnula.data.textbody, 'info');
                    }
                    window.callFormGenAPI('ListarPolizas');
                });
            }
        });
    });

    // ===============================================
    // 5. FORMULARIO: SUBMIT (GUARDAR/ACTUALIZAR)
    // ===============================================
    if (form) {
        form.addEventListener('submit', (event) => {
            event.preventDefault();
            // Prevenir submission nativo ya que botSave maneja el guardado via click
        });

        // ===============================================
        // 6. FORMULARIO: LISTENERS DE CÁLCULO DE PRIMAS Y RENOVACIÓN
        // ===============================================
        if (inputPrimaNeta) inputPrimaNeta.addEventListener('input', calcularPrimaTotal);
        if (inputRecargos) inputRecargos.addEventListener('input', calcularPrimaTotal);
        if (inputImpuestos) inputImpuestos.addEventListener('input', calcularPrimaTotal);

        // Lógica de cálculo automático de Renovación
        const inputVigenciaOriginal = document.getElementById('input-vigenciaOriginal');
        const inputRenovacion = document.getElementById('input-renovacion');

        const calcularRenovacion = () => {
            if (inputVigenciaOriginal && inputRenovacion) {
                const fechaOriginalStr = inputVigenciaOriginal.value;
                if (!fechaOriginalStr) {
                    inputRenovacion.value = 0;
                    return;
                }

                const fechaOriginal = new Date(fechaOriginalStr);
                const hoy = new Date();

                if (isNaN(fechaOriginal.getTime())) {
                    inputRenovacion.value = 0;
                    return;
                }

                // Diferencia en años (Póliza Tenencia)
                let years = hoy.getFullYear() - fechaOriginal.getFullYear();
                const m = hoy.getMonth() - fechaOriginal.getMonth();
                if (m < 0 || (m === 0 && hoy.getDate() < fechaOriginal.getDate())) {
                    years--;
                }

                inputRenovacion.value = years < 0 ? 0 : years;
            }
        };

    window.ejecutarBusquedaPolizas = function() {
        const searchInput = document.getElementById('input-poliza-search');
        const searchVal = searchInput ? searchInput.value.trim() : '';
        if (typeof window.mostrarSpinnerListarPolizas === 'function') {
            window.mostrarSpinnerListarPolizas();
        }
        callFormGenAPI('ListarPolizas', false, { page: 1, search: searchVal });
    };


        if (inputVigenciaOriginal) {
            inputVigenciaOriginal.addEventListener('change', calcularRenovacion);
            inputVigenciaOriginal.addEventListener('input', calcularRenovacion);
        }

    }
    const botRecalcularTodos = document.querySelectorAll('.action-recalcular-todos');
    botRecalcularTodos.forEach(button => {
        button.addEventListener('click', async (event) => {
            event.preventDefault();
            const polizaId = button.getAttribute('data-poliza-id');
            const formObject = document.createElement('form');
            const inputPolizaId = document.createElement('input');
            inputPolizaId.type = 'hidden';
            inputPolizaId.name = 'polizaId';
            inputPolizaId.value = polizaId;
            formObject.appendChild(inputPolizaId);

            const inputOperacion = document.createElement('input');
            inputOperacion.type = 'hidden';
            inputOperacion.name = 'operacion';
            inputOperacion.value = 'IA';
            formObject.appendChild(inputOperacion);

            const inputNumeroPoliza = document.getElementById('input-numeroPoliza');
            const numPoliza = inputNumeroPoliza ? inputNumeroPoliza.value : '';

            let title = 'Confirmar Recálculo';
            let message = `¿Desea recalcular todos los certificados de la póliza <b>${numPoliza}</b>?`;

            window.showConfirmDialog(
                title,
                message,
                async () => {

                    const result = await window.executeWithProgressOverlay(polizaId, [
                        'Preparando póliza para recálculo masivo...',
                        'Calculando certificados',
                        'Guardando cambios en la base de datos...'
                    ], async () => {
                        const formObject = document.createElement('form');
                        const input_id = document.createElement('input');
                        input_id.type = 'hidden';
                        input_id.name = '_id';
                        input_id.value = polizaId;
                        formObject.appendChild(input_id);
                        return await window.callFormDbAPI('recalcularTodos', formObject, false);
                    });

                    const { response, timeElapsed } = result;
                    let resultTitle = '';
                    let resultMsg = '';

                    if (response && response.status === 'success') {
                        resultTitle = `¡Proceso Completado en ${timeElapsed}s!`;
                        resultMsg = typeof response.data === 'string' ? response.data : 'El recálculo ha finalizado exitosamente.';
                    } else {
                        resultTitle = `Error en el Recálculo`;
                        resultMsg = response ? (response.message || 'Ocurrió un error al procesar la solicitud.') : 'Error desconocido.';
                        resultMsg += `<br><br><span class="badge bg-white text-danger border border-danger">Falló después de: ${timeElapsed}s</span>`;
                    }

                    // Refrescar el grid independientemente del resultado de forma inmediata
                    try {
                        await window.callFormDbAPI('refreshGridCert', document.getElementById('form-add-poliza') || formObject, false, 'contenedor-de-certificados');
                        OtrosControles();
                        listenerCerficados();
                    } catch (e) {
                        console.error('Error al intentar refrescar la grilla de certificados:', e);
                    }

                    // Mostrar el resultado como un modal de confirmación
                    window.showConfirmDialog(
                        resultTitle,
                        resultMsg,
                        () => {},
                        'sm',
                        '<i class="ti ti-check me-2"></i>Entendido',
                        true
                    );
                }
            );
        });
    });

    const botFacturacionMensual = document.querySelectorAll('.action-facturacion-mensual');
    botFacturacionMensual.forEach(button => {
        const polizaId = button.getAttribute('data-poliza-id');
        const formObject = document.createElement('form');
        const input_id = document.createElement('input');
        input_id.type = 'hidden';
        input_id.name = '_id';
        input_id.value = polizaId;
        formObject.appendChild(input_id);

        button.addEventListener('click', async (event) => {
            event.preventDefault();
            
            if (button.disabled) return;
            button.disabled = true;
            
            activateTab('tab-Operaciones');

            try {
                await window.executeWithProgressOverlay(polizaId, [
                    'Consolidando movimientos del mes...',
                    'Generando macro-operación contable...',
                    'Actualizando historial de la póliza...'
                ], async () => {
                    const res = await callFormDbAPI('procesarFacturacionIndividual', formObject, false, 'contenedor-de-operaciones');
                    if (res && res.status === 'error') {
                        const errorMsg = res.message || (res.data && typeof res.data === 'string' ? res.data : 'Error desconocido');
                        if (typeof window.showToast === 'function') {
                            window.showToast(errorMsg, 'error');
                        } else {
                            alert(errorMsg);
                        }
                    }
                });
            } catch (error) {
                console.error('Error al procesar la facturaciA3n mensual:', error);
                if (typeof window.showToast === 'function') {
                    window.showToast('Error al procesar la facturación: ' + error.message, 'error');
                } else {
                    alert('Error al procesar la facturación: ' + error.message);
                }
            } finally {
                button.disabled = false;
            }
        });
    });

    const botCalcular = document.querySelectorAll('.action-poliza-activar');

    botCalcular.forEach(button => {

        const polizaId = button.getAttribute('data-poliza-id');
        const formObject = document.createElement('form');
        const input_id = document.createElement('input');

        input_id.type = 'hidden';
        input_id.name = '_id';
        input_id.value = polizaId;
        formObject.appendChild(input_id);

        button.addEventListener('click', async (event) => {
            event.preventDefault();
            activateTab('tab-Operaciones');


            await window.executeWithProgressOverlay(polizaId, [
                'Analizando certificados...',
                'Proyectando esquema de cobro y primas',
                'Generando borrador final...'
            ], async () => {
                await callFormDbAPI('calcularPoliza', formObject, false, 'contenedor-de-operaciones');
            });
        });
    });



    // ===============================================
    // LÓGICA DE RECÁLCULO DINÁMICO EN TABLA DE RECIBOS
    // ===============================================
    document.addEventListener('input', function (e) {
        if (e.target && e.target.classList.contains('input-dinamico-recibo')) {
            const row = e.target.closest('.recibo-row-item');
            if (row) {
                const primaNeta = parseFloat(row.querySelector('.input-prima-neta')?.value) || 0;
                const gastos = parseFloat(row.querySelector('.input-gastos')?.value) || 0;
                const iva = parseFloat(row.querySelector('.input-iva')?.value) || 0;
                const recargo = parseFloat(row.querySelector('.input-recargo')?.value) || 0;
                const comision = parseFloat(row.querySelector('.input-comision')?.value) || 0;

                const total = primaNeta + gastos + iva + recargo;
                const celdaTotal = row.querySelector('.celda-total-recibo');

                const formatCurr = (val) => {
                    return 'Q ' + new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(val);
                };

                if (celdaTotal) {
                    celdaTotal.innerText = formatCurr(total);
                    celdaTotal.setAttribute('data-val', total);
                }

                // Recalcular Totales Footer
                const tabla = e.target.closest('.tabla-cronograma-recibos');
                if (tabla) {
                    let sumPrimaNeta = 0, sumGastos = 0, sumIva = 0, sumRecargo = 0, sumTotal = 0, sumComision = 0;
                    tabla.querySelectorAll('.recibo-row-item').forEach(r => {
                        sumPrimaNeta += parseFloat(r.querySelector('.input-prima-neta')?.value) || 0;
                        sumGastos += parseFloat(r.querySelector('.input-gastos')?.value) || 0;
                        sumIva += parseFloat(r.querySelector('.input-iva')?.value) || 0;
                        sumRecargo += parseFloat(r.querySelector('.input-recargo')?.value) || 0;
                        sumComision += parseFloat(r.querySelector('.input-comision')?.value) || 0;
                        sumTotal += parseFloat(r.querySelector('.celda-total-recibo')?.getAttribute('data-val')) || 0;
                    });

                    const formatCurr = (val) => {
                        return 'Q ' + new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(val);
                    };

                    const cellPN = tabla.querySelector('#tot-prima-neta');
                    if (cellPN) cellPN.innerText = formatCurr(sumPrimaNeta);

                    const cellG = tabla.querySelector('#tot-gastos');
                    if (cellG) cellG.innerText = formatCurr(sumGastos);

                    const cellI = tabla.querySelector('#tot-iva');
                    if (cellI) cellI.innerText = formatCurr(sumIva);

                    const cellR = tabla.querySelector('#tot-recargo');
                    if (cellR) cellR.innerText = formatCurr(sumRecargo);

                    const cellT = tabla.querySelector('#tot-total');
                    if (cellT) cellT.innerText = formatCurr(sumTotal);

                    const cellC = tabla.querySelector('#tot-comision');
                    if (cellC) cellC.innerText = formatCurr(sumComision);
                }
            }
        }
    });

    const botGrabarDefinitivo = document.querySelectorAll('.action-grabar-definitivo');
    botGrabarDefinitivo.forEach(button => {
        if (button.dataset.listenerAttached) return;
        button.dataset.listenerAttached = 'true';

        button.addEventListener('click', async (event) => {
            event.preventDefault();
            const polizaId = button.getAttribute('data-poliza-id');
            const formObject = document.createElement('form');

            const input_id = document.createElement('input');
            input_id.type = 'hidden';
            input_id.name = '_id';
            input_id.value = polizaId;
            formObject.appendChild(input_id);

            const draftIndex = button.getAttribute('data-draft-index') || 0;
            const input_draftIndex = document.createElement('input');
            input_draftIndex.type = 'hidden';
            input_draftIndex.name = 'draftIndex';
            input_draftIndex.value = draftIndex;
            formObject.appendChild(input_draftIndex);

            const draftContainer = button.closest('.draft-detail-section') || document.getElementById('draft-detail-' + draftIndex) || document;

            const excluidos = button.getAttribute('data-conceptos-excluidos') || "[]";
            const input_excluidos = document.createElement('input');
            input_excluidos.type = 'hidden';
            input_excluidos.name = 'conceptosExcluidosStr';
            input_excluidos.value = excluidos;
            formObject.appendChild(input_excluidos);

            const modificados = button.getAttribute('data-valores-modificados') || "{}";
            const input_modificados = document.createElement('input');
            input_modificados.type = 'hidden';
            input_modificados.name = 'valoresModificadosStr';
            input_modificados.value = modificados;
            formObject.appendChild(input_modificados);

            const pctModificados = button.getAttribute('data-porcentajes-modificados') || "{}";
            const input_pct = document.createElement('input');
            input_pct.type = 'hidden';
            input_pct.name = 'porcentajesModificadosStr';
            input_pct.value = pctModificados;
            formObject.appendChild(input_pct);

            const tablaCronograma = draftContainer.querySelector('.tabla-cronograma-recibos');
            if (tablaCronograma) {
                const globalTargets = {
                    'Prima Neta': parseFloat(tablaCronograma.getAttribute('data-prima-neta-global')) || 0,
                    'Gastos': parseFloat(tablaCronograma.getAttribute('data-gastos-global')) || 0,
                    'IVA': parseFloat(tablaCronograma.getAttribute('data-iva-global')) || 0,
                    'Recargos': parseFloat(tablaCronograma.getAttribute('data-recargo-global')) || 0,
                    'Comisión': parseFloat(tablaCronograma.getAttribute('data-comision-global')) || 0,
                    'Total Recibo': parseFloat(tablaCronograma.getAttribute('data-total-global')) || 0
                };

                let sumasActuales = {
                    'Prima Neta': 0, 'Gastos': 0, 'IVA': 0, 'Recargos': 0, 'Comisión': 0, 'Total Recibo': 0
                };

                const filas = tablaCronograma.querySelectorAll('.recibo-row-item');
                filas.forEach(row => {
                    sumasActuales['Prima Neta'] += parseFloat(row.querySelector('.input-prima-neta')?.value) || 0;
                    sumasActuales['Gastos'] += parseFloat(row.querySelector('.input-gastos')?.value) || 0;
                    sumasActuales['IVA'] += parseFloat(row.querySelector('.input-iva')?.value) || 0;
                    sumasActuales['Recargos'] += parseFloat(row.querySelector('.input-recargo')?.value) || 0;
                    sumasActuales['Comisión'] += parseFloat(row.querySelector('.input-comision')?.value) || 0;
                    sumasActuales['Total Recibo'] += parseFloat(row.querySelector('.celda-total-recibo')?.getAttribute('data-val')) || 0;
                });

                let errorMensaje = '';
                for (const [columna, target] of Object.entries(globalTargets)) {
                    const targetCents = Math.round(target * 100);
                    const sumCents = Math.round(sumasActuales[columna] * 100);

                    if (targetCents !== sumCents) {
                        errorMensaje = `Error de Cuadre en ${columna}: La suma en los recibos (${sumasActuales[columna].toFixed(2)}) no coincide con el Esquema de Cobro (${target.toFixed(2)}).`;
                        break;
                    }
                }

                if (errorMensaje !== '') {
                    if (typeof showToast === 'function') {
                        showToast(errorMensaje + ' Por favor revise los valores.', 'danger');
                    } else {
                        alert(errorMensaje + ' Por favor revise los valores.');
                    }
                    return; // Mantiene la pantalla abierta
                }
            }

            const reciboRows = draftContainer.querySelectorAll('.recibo-row-item');
            const facturacionData = [];
            reciboRows.forEach(row => {
                const numInput = row.querySelector('.input-factura-numero');
                const fecInput = row.querySelector('.input-factura-fecha');
                const numReciboInput = row.querySelector('.input-recibo-numero');
                const fecReciboInput = row.querySelector('.input-recibo-fecha');
                const venInput = row.querySelector('.input-vencimiento');
                const cuotaEl = row.querySelector('.cuota-numero-val');

                const primaInput = row.querySelector('.input-prima-neta');
                const gastosInput = row.querySelector('.input-gastos');
                const ivaInput = row.querySelector('.input-iva');
                const recargoInput = row.querySelector('.input-recargo');
                const comisionInput = row.querySelector('.input-comision');
                const totalVal = row.querySelector('.celda-total-recibo') ? parseFloat(row.querySelector('.celda-total-recibo').getAttribute('data-val')) : 0;

                if (cuotaEl) {
                    facturacionData.push({
                        cuota: cuotaEl.getAttribute('data-cuota'),
                        numero_factura: numInput ? numInput.value : '',
                        fecha_factura: fecInput ? fecInput.value : '',
                        numero_recibo: numReciboInput ? numReciboInput.value : '',
                        fecha_recibo: fecReciboInput ? fecReciboInput.value : '',
                        fecha_vencimiento: venInput ? venInput.value : '',
                        prima_neta: primaInput ? parseFloat(primaInput.value) || 0 : null,
                        gastos: gastosInput ? parseFloat(gastosInput.value) || 0 : null,
                        iva: ivaInput ? parseFloat(ivaInput.value) || 0 : null,
                        recargo_financiamiento: recargoInput ? parseFloat(recargoInput.value) || 0 : null,
                        comision: comisionInput ? parseFloat(comisionInput.value) || 0 : null,
                        total_recibo: totalVal
                    });
                }
            });
            if (facturacionData.length > 0) {
                const input_facturacion = document.createElement('input');
                input_facturacion.type = 'hidden';
                input_facturacion.name = 'facturacionAnticipadaDataStr';
                input_facturacion.value = JSON.stringify(facturacionData);
                formObject.appendChild(input_facturacion);
            }


            const result = await window.executeWithProgressOverlay(polizaId, [
                'Preparando póliza para activación...',
                'Generando esquema de cobro y primas',
                'Guardando operaciones y emitiendo póliza...'
            ], async () => {
                return await window.callFormDbAPI('activarPoliza', formObject, false, 'contenedor-de-operaciones');
            });

            const { response, timeElapsed } = result;
            const responseStr = response ? (typeof response.data === 'string' ? response.data : JSON.stringify(response)) : '';
            const isFinishedAll = responseStr.includes('¡Operaciones Completadas!') || responseStr.includes('No hay certificados');

            if (response && response.status === 'success') {
                const dataRes = response.data || {};
                const polHeader = dataRes.polizaHeader || {};
                
                if (polHeader.vigenciaHasta) {
                    const inpH = document.getElementById('input-vigenciaHasta') || document.querySelector('input[name="vigencia.hasta"]');
                    if (inpH) inpH.value = polHeader.vigenciaHasta;
                }
                if (polHeader.vigenciaDesde) {
                    const inpD = document.getElementById('input-vigenciaDesde') || document.querySelector('input[name="vigencia.desde"]');
                    if (inpD) inpD.value = polHeader.vigenciaDesde;
                }
                if (polHeader.estado) {
                    const inpE = document.getElementById('input-estado') || document.querySelector('select[name="estado"]');
                    if (inpE) inpE.value = polHeader.estado;
                }

                const formObjectRef = document.createElement('form');
                const input_idRef = document.createElement('input');
                input_idRef.type = 'hidden';
                input_idRef.name = '_id';
                input_idRef.value = polizaId;
                formObjectRef.appendChild(input_idRef);

                if (isFinishedAll) {
                    const resultTitle = `¡Activación Completada en ${timeElapsed}s!`;
                    const resultMsg = 'La póliza ha completado todos sus movimientos y fue activada exitosamente.';
                    window.showConfirmDialog(resultTitle, resultMsg, async () => {
                        if (window.callFormGenAPI) {
                            await window.callFormGenAPI('formAddPolizas', false, { _id: polizaId });
                        }
                        activateTab('tab-Operaciones');
                    }, 'sm', 'Aceptar', true);
                } else {
                    if (typeof bindBotoneraOperaciones === 'function') {
                        bindBotoneraOperaciones();
                    }
                    if (window.callFormDbAPI) {
                        window.callFormDbAPI('refreshGridCert', formObjectRef, false, 'contenedor-de-certificados');
                    }
                }
            } else {
                const resultTitle = `Error en la Activación`;
                let resultMsg = response ? (response.message || 'Ocurrió un error al procesar la solicitud.') : 'Error desconocido.';
                resultMsg += `<br><br><span class="badge bg-white text-danger border border-danger">Falló después de: ${timeElapsed}s</span>`;
                window.showConfirmDialog(resultTitle, resultMsg, () => { }, 'sm', 'Entendido', true);
            }
        });
    });


    const botActivarPoliza = document.querySelectorAll('.action-activar-poliza-confirmar');

    botActivarPoliza.forEach(button => {
        if (button.dataset.listenerAttached) return;
        button.dataset.listenerAttached = 'true';

        if (button.classList.contains('auto-open-modal')) { setTimeout(() => { button.click(); }, 300); }

        button.addEventListener('click', async (event) => {
            event.preventDefault();
            const polizaId = button.getAttribute('data-poliza-polizaId');
            const esquemaId = button.getAttribute('data-esquema-id');
            const draftIndex = button.getAttribute('data-draft-index') || 0;
            const tipoEvento = button.getAttribute('data-tipo-evento') || '';
            const refInterna = button.getAttribute('data-referencia-interna') || '';
            
            document.querySelectorAll('.draft-detail-section').forEach(el => { el.style.display = 'none'; });
            const currentDetailCard = document.getElementById('draft-detail-' + draftIndex);
            if (currentDetailCard) {
                currentDetailCard.style.display = 'block';
                currentDetailCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }

            const primaNeta = parseFloat(button.getAttribute('data-prima-neta')) || 0;
            const sumaAsegurada = parseFloat(button.getAttribute('data-suma-asegurada')) || 0;
            const aseguradoraId = button.getAttribute('data-aseguradora-id');
            const primaGastosEmision = button.getAttribute('data-prima-gastos-emision') || '0';
            const primaBomberos = button.getAttribute('data-prima-bomberos') || '0';
            const pagoConfigStr = button.getAttribute('data-pago-config') || '{}';
            const desgloseStr = button.getAttribute('data-desglose') || '[]';

            // Función auxiliar para setear valores safely en inputs de autonumeric
            const setInputValueSafe = (el, val) => {
                if (el) {
                    if (typeof AutoNumeric !== 'undefined' && AutoNumeric.getAutoNumericElement) {
                        const anElement = AutoNumeric.getAutoNumericElement(el);
                        if (anElement) {
                            anElement.set(val);
                            return;
                        }
                    }
                    el.value = Number(val).toFixed(2);
                }
            };

            let desglose = [];
            try { desglose = JSON.parse(desgloseStr); } catch (e) { }

            // Construir HTML del Modal con diseño Tabler
            let tableRows = '';
            let totalModal = 0;
            desglose.forEach(concepto => {
                if (concepto.incluido) {
                    totalModal += Number(concepto.valor);
                }
                const isPrima = concepto.codigo === 'PRIMA_NETA';
                const checked = concepto.incluido ? 'checked' : '';
                const displayValorOriginal = Number(concepto.valor_original).toFixed(2);
                const displayValorFinal = Number(concepto.valor).toFixed(2);
                const porcentajeAplicado = concepto.porcentaje !== null ? Number(concepto.porcentaje).toFixed(2) : '0.00';
                const isPorcentaje = concepto.tipo_calculo && concepto.tipo_calculo.includes('PORCENTAJE');
                const porcentajeInputHtml = isPorcentaje
                    ? `<div class="input-group input-group-sm flex-nowrap"><input type="text" class="form-control text-end editable-porcentaje input-mask-number" id="pct-${concepto.codigo}" data-codigo="${concepto.codigo}" data-original-value="${porcentajeAplicado}" value="${porcentajeAplicado}"><span class="input-group-text">%</span></div>`
                    : `-`;

                const checkboxHtml = isPrima
                    ? `<i class="ti ti-lock text-muted" title="Prima Neta no puede excluirse"></i>`
                    : `<input class="form-check-input exclusion-checkbox" type="checkbox" data-codigo="${concepto.codigo}" ${checked}>`;

                tableRows += `
                    <tr>
                        <td class="w-1 text-center align-middle">
                            ${checkboxHtml}
                        </td>
                        <td class="align-middle">${concepto.nombre}</td>
                        <td class="text-end align-middle" style="min-width: 160px;">${porcentajeInputHtml}</td>
                        <td class="text-end" style="min-width: 160px;">
                            <input type="text" class="form-control form-control-sm text-end font-mono editable-value flex-nowrap input-mask-number" 
                                   id="val-${concepto.codigo}" data-codigo="${concepto.codigo}" 
                                   data-original-value="${displayValorOriginal}" value="${displayValorFinal}">
                        </td>
                    </tr>
                `;
            });

            const modalHtml = `
                <div class="mb-3">Modifique o excluya los rubros. El <b>IVA</b> y la <b>Prima Total</b> se recalcularán automáticamente:</div>
                <div class="table-responsive">
                    <table class="table table-vcenter table-nowrap">
                        <thead>
                            <tr>
                                <th class="w-1 text-center">Inc.</th>
                                <th>Rubro</th>
                                <th class="text-end" style="min-width: 160px;">%</th>
                                <th class="text-end" style="min-width: 160px;">Monto Final</th>
                            </tr>
                        </thead>
                        <tbody id="modal-cobro-tbody">
                            ${tableRows}
                        </tbody>
                        <tfoot>
                            <tr>
                                <td colspan="3" class="text-end fw-bold">PRIMA TOTAL (A COBRAR):</td>
                                <td class="text-end fw-bold font-mono" id="val-total-modal">${totalModal.toFixed(2)}</td>
                            </tr>
                        </tfoot>
                    </table>
                </div>
            `;

            const refMovimiento = refInterna || tipoEvento;
            const tituloModal = `Confirmar Desglose de Cobro${refMovimiento ? ' — ' + refMovimiento : ''}`;

            window.showConfirmDialog(
                tituloModal,
                modalHtml,
                async () => {
                    // Acción de Confirmación Final
                    const formObject = document.createElement('form');

                    const input_id = document.createElement('input');
                    input_id.type = 'hidden';
                    input_id.name = '_id';
                    input_id.value = polizaId;
                    formObject.appendChild(input_id);

                    const input_draftIndex = document.createElement('input');
                    input_draftIndex.type = 'hidden';
                    input_draftIndex.name = 'draftIndex';
                    input_draftIndex.value = draftIndex;
                    formObject.appendChild(input_draftIndex);

                    // Recolectar la trazabilidad final (qué se excluyó)
                    const excluidos = Array.from(document.querySelectorAll('.exclusion-checkbox:not(:checked)')).map(cb => cb.getAttribute('data-codigo'));
                    const input_excluidos = document.createElement('input');
                    input_excluidos.type = 'hidden';
                    input_excluidos.name = 'conceptosExcluidosStr';
                    input_excluidos.value = JSON.stringify(excluidos);
                    formObject.appendChild(input_excluidos);

                    // Recolectar valores finales modificados
                    const modificadosObj = {};
                    document.querySelectorAll('.editable-value').forEach(input => {
                        if (input.getAttribute('data-modified') === 'true') {
                            modificadosObj[input.getAttribute('data-codigo')] = parseFloat(input.value) || 0;
                        }
                    });
                    const input_modificados = document.createElement('input');
                    input_modificados.type = 'hidden';
                    input_modificados.name = 'valoresModificadosStr';
                    input_modificados.value = JSON.stringify(modificadosObj);
                    formObject.appendChild(input_modificados);

                    // Recolectar porcentajes finales modificados
                    const pctModificadosObj = {};
                    document.querySelectorAll('.editable-porcentaje').forEach(input => {
                        if (input.getAttribute('data-modified') === 'true') {
                            pctModificadosObj[input.getAttribute('data-codigo')] = parseFloat(input.value) || 0;
                        }
                    });
                    const input_pct_modificados = document.createElement('input');
                    input_pct_modificados.type = 'hidden';
                    input_pct_modificados.name = 'porcentajesModificadosStr';
                    input_pct_modificados.value = JSON.stringify(pctModificadosObj);
                    formObject.appendChild(input_pct_modificados);


                    await window.executeWithProgressOverlay(polizaId, [
                        'Analizando certificados...',
                        'Proyectando esquema de cobro y primas',
                        'Generando borrador final...'
                    ], async () => {
                        const apiRes = await window.callFormDbAPI('refreshGridOperaciones', formObject, false, 'contenedor-de-operaciones');
                        if (apiRes && apiRes.status === 'error') {
                            if (typeof showToast === 'function') showToast(`Error en recálculo: ${apiRes.message || 'Error desconocido'}`, 'error');
                        }
                    });

                    setTimeout(() => {
                        document.querySelectorAll('.draft-detail-section').forEach(el => { el.style.display = 'none'; });
                        const targetId = 'draft-detail-' + draftIndex;
                        let targetDetail = document.getElementById(targetId) || document.querySelector('.draft-detail-section');
                        
                        if (targetDetail) {
                            targetDetail.style.display = 'block';
                            targetDetail.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        }

                        if (typeof attachOmniaListeners === 'function') {
                            attachOmniaListeners();
                        }
                    }, 200);

                    activateTab('tab-Operaciones');
                },
                'lg'
            );

            // Lógica síncrona después de renderizar el modal para recálculo
            {
                const recalcular = async () => {
                    document.getElementById('modal-cobro-tbody').style.opacity = '0.5';

                    const currentExcluidos = Array.from(document.querySelectorAll('.exclusion-checkbox:not(:checked)')).map(c => c.getAttribute('data-codigo'));
                    const valoresModificadosObj = {};
                    const porcentajesModificadosObj = {};
                    const allInputs = document.querySelectorAll('.editable-value');
                    const allPctInputs = document.querySelectorAll('.editable-porcentaje');

                    // Validar PRIMA_NETA no cero
                    const primaInput = document.getElementById('val-PRIMA_NETA');
                    if (primaInput && (parseFloat(primaInput.value) === 0 || isNaN(parseFloat(primaInput.value)))) {
                        primaInput.value = primaInput.getAttribute('data-original-value');
                    }

                    allInputs.forEach(input => {
                        if (input.getAttribute('data-modified') === 'true') {
                            const cod = input.getAttribute('data-codigo');
                            valoresModificadosObj[cod] = parseFloat(input.value) || 0;
                        }
                    });

                    allPctInputs.forEach(input => {
                        if (input.getAttribute('data-modified') === 'true') {
                            const cod = input.getAttribute('data-codigo');
                            porcentajesModificadosObj[cod] = parseFloat(input.value) || 0;
                        }
                    });

                    const formObj = document.createElement('form');
                    const addField = (name, val) => {
                        const i = document.createElement('input');
                        i.type = 'hidden'; i.name = name; i.value = val;
                        formObj.appendChild(i);
                    };
                    addField('esquemaId', esquemaId);
                    addField('primaNeta', primaNeta);
                    addField('sumaAsegurada', sumaAsegurada);
                    addField('aseguradoraId', aseguradoraId);
                    addField('primaGastosEmision', primaGastosEmision);
                    addField('primaSujetaBomberos', primaBomberos);
                    addField('pagoConfigStr', pagoConfigStr);
                    addField('conceptosExcluidosStr', JSON.stringify(currentExcluidos));
                    addField('valoresModificadosStr', JSON.stringify(valoresModificadosObj));
                    addField('porcentajesModificadosStr', JSON.stringify(porcentajesModificadosObj));

                    try {
                        const response = await window.callFormDbAPI('recalcularModalCobro', formObj, false);
                        if (response && response.status && response.data && response.data.breakdown) {
                            const bd = response.data.breakdown;
                            // Actualizar valores en el modal
                            bd.desglose_conceptos.forEach(c => {
                                const inputMonto = document.getElementById('val-' + c.codigo);
                                if (inputMonto && inputMonto.getAttribute('data-modified') !== 'true') {
                                    setInputValueSafe(inputMonto, c.valor);
                                }
                                const inputPct = document.getElementById('pct-' + c.codigo);
                                if (inputPct && inputPct.getAttribute('data-modified') !== 'true' && c.porcentaje !== null) {
                                    setInputValueSafe(inputPct, c.porcentaje);
                                }
                            });

                            const tdTotalModal = document.getElementById('val-total-modal');
                            if (tdTotalModal) tdTotalModal.innerText = Number(bd.total).toFixed(2);

                            const elGranTotal = document.getElementById('gran-total-display-' + draftIndex) || document.getElementById('gran-total-display');
                            if (elGranTotal && window.Utilidades) elGranTotal.innerText = window.Utilidades.formatCurrency(bd.total);
                        }
                    } catch (e) {
                        console.error('Error al recalcular', e);
                    }

                    document.getElementById('modal-cobro-tbody').style.opacity = '1';
                };

                const checkboxes = document.querySelectorAll('.exclusion-checkbox');
                checkboxes.forEach(cb => {
                    cb.addEventListener('change', async (e) => {
                        const cod = e.target.getAttribute('data-codigo');
                        const inputAsociado = document.getElementById('val-' + cod);
                        if (inputAsociado) {
                            if (!e.target.checked) {
                                // Se excluyó
                                inputAsociado.setAttribute('data-last-val', inputAsociado.value);
                                setInputValueSafe(inputAsociado, 0);
                                inputAsociado.disabled = true;
                                inputAsociado.removeAttribute('data-modified');
                            } else {
                                // Se incluyó
                                const valToRestore = inputAsociado.getAttribute('data-last-val') || inputAsociado.getAttribute('data-original-value') || '0.00';
                                setInputValueSafe(inputAsociado, valToRestore);
                                inputAsociado.disabled = false;
                                inputAsociado.removeAttribute('data-modified');
                            }
                        }
                        await recalcular();
                    });
                });

                let recalcularTimeout;
                const debouncedRecalcular = () => {
                    clearTimeout(recalcularTimeout);
                    recalcularTimeout = setTimeout(async () => {
                        await recalcular();
                    }, 600);
                };

                const numInputs = document.querySelectorAll('.editable-value');
                numInputs.forEach(input => {
                    input.addEventListener('input', () => {
                        input.setAttribute('data-modified', 'true');
                        const inputPct = document.getElementById('pct-' + input.getAttribute('data-codigo'));
                        if (inputPct) inputPct.removeAttribute('data-modified');
                        debouncedRecalcular();
                    });
                });

                const pctInputs = document.querySelectorAll('.editable-porcentaje');
                pctInputs.forEach(input => {
                    input.addEventListener('input', () => {
                        input.setAttribute('data-modified', 'true');
                        const inputMonto = document.getElementById('val-' + input.getAttribute('data-codigo'));
                        if (inputMonto) inputMonto.removeAttribute('data-modified');
                        debouncedRecalcular();
                    });
                });

                // Inyectar botón de restablecer valores
                const btnConfirm = document.getElementById('btn-confirm-action');
                const isDesgloseModal = document.getElementById('modal-cobro-tbody') !== null;

                if (btnConfirm && isDesgloseModal && !document.getElementById('btn-reset-valores-modal')) {
                    const btnReset = document.createElement('button');
                    btnReset.id = 'btn-reset-valores-modal';
                    btnReset.className = 'btn btn-outline-secondary me-2';
                    btnReset.innerText = 'Restablecer Valores';
                    btnReset.addEventListener('click', async (e) => {
                        e.preventDefault();
                        const inputs = document.querySelectorAll('.editable-value');
                        inputs.forEach(input => {
                            setInputValueSafe(input, input.getAttribute('data-original-value'));
                            input.removeAttribute('data-modified');
                            input.disabled = false;
                        });
                        const pctInputsReset = document.querySelectorAll('.editable-porcentaje');
                        pctInputsReset.forEach(input => {
                            setInputValueSafe(input, input.getAttribute('data-original-value'));
                            input.removeAttribute('data-modified');
                            input.disabled = false;
                        });
                        const checkboxes = document.querySelectorAll('.exclusion-checkbox');
                        checkboxes.forEach(cb => {
                            cb.checked = true;
                        });
                        await recalcular();
                    });
                    btnConfirm.parentNode.insertBefore(btnReset, btnConfirm);

                    const cleanResetBtn = () => {
                        const rb = document.getElementById('btn-reset-valores-modal');
                        if (rb) rb.remove();
                    };

                    const modalEl = btnConfirm.closest('.modal');
                    if (modalEl) {
                        // Limpieza robusta al cerrar el modal (por clic afuera, tecla Esc o botones)
                        modalEl.addEventListener('hidden.bs.modal', cleanResetBtn, { once: true });
                    }
                    btnConfirm.addEventListener('click', cleanResetBtn, { once: true });
                }
            }
        });
    });

    const botRenPol = document.querySelectorAll('.action-poliza-renovar');
    // 1. Corrige el forEach añadiendo el paréntesis de cierre
    botRenPol.forEach(button => {
        if (button.dataset.listenerAttached) return;
        button.dataset.listenerAttached = 'true';

        button.addEventListener('click', async (event) => {
            event.preventDefault();

            // 2. Obtiene los datos del botón que fue clickeado
            const polizaId = button.getAttribute('data-poliza-id');
            const polizaNumero = button.getAttribute('data-poliza-numero');
            const polizaEstado = button.getAttribute('data-poliza-estado');
            const permiteRenovar = button.getAttribute('data-poliza-permiterenovar');
            const planesBloqueados = button.getAttribute('data-poliza-planesbloqueados');

            // 3. Pasa los datos a la función
            await MostrarDialogoRenovacion(polizaId, polizaNumero, polizaEstado, permiteRenovar, planesBloqueados);
        });
    }); // <--- ¡Paréntesis de cierre añadido!

    async function MostrarDialogoRenovacion(polizaId, polizaNumero, polizaEstado, permiteRenovar, planesBloqueados) {

        let facadeName;
        let title;
        let message;
        let refresh = true

        // 🛑 NUEVO: Bloqueo de Renovación por Regla de Negocio
        if (permiteRenovar === 'false') {
            window.showConfirmDialog(
                'Renovación Bloqueada',
                `La póliza no puede ser renovada porque contiene los siguientes planes restringidos por política de negocio:<br><br><span class="text-danger fw-bold">${planesBloqueados}</span>`,
                () => {},
                'sm',
                'Entendido',
                true
            );
            return;
        }

        // LÓGICA CONDICIONAL: REGISTRO vs. OTROS
        if (polizaEstado === 'ACTIVA') {
            // Caso 1: REGISTRO (Eliminación permanente)
            facadeName = 'renovacion';
            title = 'Confirmar Renovación Permanente';
            message = `¿Estás seguro de que quieres <b>RENOVAR PERMANENTEMENTE</b> la póliza número <b>${polizaNumero}</b>? Esta acción es irreversible y solo se aplica a pólizas en estado de ACTIVAS.`;
        } else {
            // Caso 2: OTROS ESTADOS (Anulación/Cancelación)
            facadeName = 'ListarPolizas';
            title = 'Alerta Renovación de Póliza';
            message = `La póliza <b>${polizaNumero}</b> se encuentra en estado <b>${polizaEstado}</b>. no se puede renovar!`;
            refresh = false;
        }

        // Muestra el diálogo de confirmación
        // Se asume la existencia de una función de diálogo de confirmación (window.showConfirmDialog)
        window.showConfirmDialog(
            title,
            message,
            async () => {
                // 1. Llamar al Façade correspondiente (deletePolizas o anulaPoliza)
                // Se asume que ambas funciones de Façade aceptan un objeto con el ID
                const search = polizaNumero;
                if (refresh) {
                    await window.callFormGenAPI(facadeName, true, { _id: polizaId });
                    // 2. Después de la acción, refrescar el listado
                    await callFormGenAPI('ListarPolizas', false, { page: 1, search: search });
                } else {
                    await callFormGenAPI('ListarPolizas', false, { page: 1, search: search });
                }
            }
        );
    }

    // editar certificado (Legado - Solo Guardar)
    const botSaveCertLegado = document.querySelectorAll('.action-certificado-save-legado');
    botSaveCertLegado.forEach(button => {
        if (button.dataset.listenerAttached) return;
        button.dataset.listenerAttached = 'true';
        button.addEventListener('click', async (event) => {
            event.preventDefault();
            const operacion = document.getElementById('operacion');
            if (operacion) operacion.value = 'legado';

            const formObject = document.getElementById('form-add-poliza');

            // Guardar el certificado sin calcular primas
            await window.callFormDbAPI('updateCert', formObject, true);
        });
    });

    function initPaymentPlansAutocomplete() {
        const mapaJsonInput = document.getElementById('mapa-planes-pago-json');
        let mapaPlanes = {};
        if (mapaJsonInput) {
            try {
                mapaPlanes = JSON.parse(decodeURIComponent(mapaJsonInput.value));
            } catch (e) {
                console.error("Error parseando mapa de planes:", e);
            }
        }

        // SELECT DE ASEGURADORA PRINCIPAL
        const polizaAseguradoraSelect = document.getElementById('input-aseguradoraId');

        // PÓLIZA: Elementos
        const polizaMetodoSelect = document.getElementById('input-pagoMetodo');
        const polizaCantidadInput = document.getElementById('input-pagoCantidad');
        const polizaRecargoInput = document.getElementById('input-pagoRecargo');

        // CERTIFICADOS: Elementos
        const certMetodoSelect = document.getElementById('pago-metodo');
        const certCantidadInput = document.getElementById('pago-cantidad');
        const certRecargoInput = document.getElementById('pago-recargo');

        const updateRecargo = (metodoSelect, cantidadInput, recargoInput) => {
            if (!polizaAseguradoraSelect || !metodoSelect || !cantidadInput || !recargoInput) return;
            const aseguradoraId = polizaAseguradoraSelect.value;
            const planesPago = mapaPlanes[aseguradoraId] || [];

            let metodo = metodoSelect.value;
            let cantidad = parseInt(cantidadInput.value, 10) || 1;

            console.log(`[Omnia Debug] ====== UPDATE RECARGO ======`);
            console.log(`[Omnia Debug] Aseguradora ID: ${aseguradoraId}`);
            console.log(`[Omnia Debug] Planes Disponibles:`, planesPago);
            console.log(`[Omnia Debug] Cantidad en UI: ${cantidad}`);

            // Función auxiliar para normalizar métodos de pago y evitar problemas de mayúsculas/espacios/guiones
            const normalizeMetodo = (m) => typeof m === 'string' ? m.toUpperCase().trim().replace(/_/g, ' ') : '';
            const metodoNormalizado = normalizeMetodo(metodo);

            console.log(`[Omnia Debug] Metodo UI: '${metodo}' -> Normalizado: '${metodoNormalizado}'`);

            // --- REGLAS DE NEGOCIO (COERCIÓN VISUAL) ---
            const isContado = metodoNormalizado.includes('CONTADO') || metodoNormalizado === 'CO';
            const isFraccionado = metodoNormalizado.includes('FRACCIONA') || metodoNormalizado === 'FD';
            const isVisacuotas = metodoNormalizado.includes('VISACUOTAS') || metodoNormalizado === 'VC';

            if (cantidad > 1 && isContado) {
                window.showToast && window.showToast('Al ser más de 1 pago, no puede ser de CONTADO. Se ha cambiado a FRACCIONADO DIRECTO.', 'warning');
                const targetOpt = metodoSelect.querySelector('option[value="FD"]') || metodoSelect.querySelector('option[value="FRACCIONADO_DIRECTO"]');
                if (targetOpt) {
                    metodoSelect.value = targetOpt.value;
                }
                metodo = metodoSelect.value;
            } else if (cantidad === 1 && isFraccionado) {
                window.showToast && window.showToast('Para un solo pago, el método debe ser de CONTADO. Se ha cambiado automáticamente.', 'warning');
                const targetOpt = metodoSelect.querySelector('option[value="CO"]') || metodoSelect.querySelector('option[value="CONTADO"]');
                if (targetOpt) {
                    metodoSelect.value = targetOpt.value;
                }
                metodo = metodoSelect.value;
            }

            // --- RECALCULAR TRAS POSIBLE COERCIÓN ---
            const metodoNormalizadoFinal = normalizeMetodo(metodo);
            const isContadoFinal = metodoNormalizadoFinal.includes('CONTADO') || metodoNormalizadoFinal === 'CO';
            const isFraccionadoFinal = metodoNormalizadoFinal.includes('FRACCIONA') || metodoNormalizadoFinal === 'FD';
            const isVisacuotasFinal = metodoNormalizadoFinal.includes('VISACUOTAS') || metodoNormalizadoFinal === 'VC';

            console.log(`[Omnia Debug] Metodo TRAS Coerción: '${metodo}' -> NormalizadoFinal: '${metodoNormalizadoFinal}'`);
            // -------------------------------------------

            if (isVisacuotasFinal) {
                recargoInput.value = 0;
                recargoInput.dispatchEvent(new Event('input', { bubbles: true }));
            } else {
                const plan = planesPago.find(p => {
                    const normP = normalizeMetodo(p.metodo);
                    const matchMetodo = (normP === metodoNormalizadoFinal) ||
                        (normP.includes('CONTADO') && isContadoFinal) ||
                        (normP.includes('FRACCIONA') && isFraccionadoFinal) ||
                        (normP.includes('VISACUOTAS') && isVisacuotasFinal);

                    const matches = matchMetodo && parseInt(p.cantidad_pagos, 10) === cantidad;
                    console.log(`[Omnia Debug] Evaluando Plan DB [${p.metodo} / Pagos: ${p.cantidad_pagos} / %: ${p.porcentaje_recargo}]: MatchMetodo=${matchMetodo}, MatchFinal=${matches}`);
                    return matches;
                });

                console.log(`[Omnia Debug] Plan Encontrado Final:`, plan);
                if (plan && plan.porcentaje_recargo !== undefined) {
                    recargoInput.value = plan.porcentaje_recargo;
                    // Disparar input event para que otros listeners (como cálculo) se enteren
                    recargoInput.dispatchEvent(new Event('input', { bubbles: true }));
                } else if (metodo === 'N/A' || isContadoFinal) {
                    // Por si acaso no hay plan para contado, asegurar que sea 0
                    recargoInput.value = 0;
                    recargoInput.dispatchEvent(new Event('input', { bubbles: true }));
                }
            }
        };

        const updatePoliza = () => updateRecargo(polizaMetodoSelect, polizaCantidadInput, polizaRecargoInput);
        const updateCertificado = () => {
            const m = document.getElementById('pago-metodo');
            const c = document.getElementById('pago-cantidad');
            const r = document.getElementById('pago-recargo');
            updateRecargo(m, c, r);
        };

        // Lógica para Cliente Paga Directo
        const polizaIndClienteSelect = document.getElementById('input-indClientePaga');
        const polizaFrecuenciaSelect = document.getElementById('input-pagoFrecuencia');
        const polizaTipoFacturacionSelect = document.getElementById('input-tipoFacturacion');

        if (polizaIndClienteSelect) {
            polizaIndClienteSelect.addEventListener('change', () => {
                if (polizaIndClienteSelect.value === 'N') {
                    if (polizaCantidadInput) polizaCantidadInput.value = '';
                    if (polizaFrecuenciaSelect) polizaFrecuenciaSelect.value = ''; // N/A
                    if (polizaTipoFacturacionSelect) {
                        // Buscar la opción "RESPONSABLE DE PAGO"
                        const opciones = Array.from(polizaTipoFacturacionSelect.options);
                        const respPago = opciones.find(opt => opt.text.toUpperCase().includes('RESPONSABLE') || opt.value === 'RP' || opt.value === '001');
                        if (respPago) polizaTipoFacturacionSelect.value = respPago.value;
                    }
                    if (polizaMetodoSelect) {
                        polizaMetodoSelect.value = 'N/A';
                    }
                    if (polizaRecargoInput) polizaRecargoInput.value = 0;
                }
            });
        }

        // Listeners de Póliza
        if (polizaAseguradoraSelect) {
            polizaAseguradoraSelect.addEventListener('change', () => {
                updatePoliza();
                updateCertificado();
            });
        }
        if (polizaMetodoSelect) polizaMetodoSelect.addEventListener('change', updatePoliza);
        if (polizaCantidadInput) polizaCantidadInput.addEventListener('input', updatePoliza);

        // Listener para Extracción Automática de Tipo de Cliente y Facturación Anticipada
        const polizaClienteSelect = document.getElementById('input-idcliente');
        if (polizaClienteSelect) {
            polizaClienteSelect.addEventListener('change', function () {
                const selectedOption = this.options[this.selectedIndex];
                if (!selectedOption || !selectedOption.value) return;

                const tipoInput = document.getElementById('input-tipoCliente');
                if (tipoInput) tipoInput.value = selectedOption.getAttribute('data-tipopersona') || 'N/A';

                const facInput = document.getElementById('input-facturacionAnticipada');
                if (facInput) facInput.checked = selectedOption.getAttribute('data-facturacion') === 'true';

                const medioPago = selectedOption.getAttribute('data-mediopago');
                const infoSelect = document.getElementById('input-pagoInformacion');
                if (infoSelect) {
                    if (medioPago) {
                        if (!Array.from(infoSelect.options).some(opt => opt.value === medioPago)) {
                            infoSelect.add(new Option(medioPago, medioPago));
                        }
                        infoSelect.value = medioPago;
                    } else {
                        infoSelect.value = '';
                    }
                }
            });
        }

        // Delegación de eventos para la lógica dinámica en Certificados
        document.body.addEventListener('change', (e) => {
            if (e.target && e.target.id === 'cert-indClientePaga') {
                if (e.target.value === 'N') {
                    const cCantidad = document.getElementById('pago-cantidad');
                    const cFrecuencia = document.getElementById('pago-frecuencia');
                    const cTipoFac = document.getElementById('cert-tipoFacturacion');
                    const cMetodo = document.getElementById('pago-metodo');
                    const cRecargo = document.getElementById('pago-recargo');

                    if (cCantidad) cCantidad.value = '';
                    if (cFrecuencia) cFrecuencia.value = '';
                    if (cTipoFac) {
                        const opt = Array.from(cTipoFac.options).find(o => o.text.toUpperCase().includes('RESPONSABLE'));
                        if (opt) cTipoFac.value = opt.value;
                    }
                    if (cMetodo) cMetodo.value = 'N/A';
                    if (cRecargo) cRecargo.value = 0;
                }
            }
            // Coerción en certificados inyectados dinámicamente
            if (e.target && (e.target.id === 'pago-metodo' || e.target.id === 'pago-cantidad')) {
                updateCertificado();
            }

            // Inciso 17 y 13: Inyectar NIT, Correo Automáticamente y cargar Medios de Pago
            if (e.target && e.target.id === 'cert-propietario') {
                const selectedOption = e.target.options[e.target.selectedIndex];
                if (selectedOption) {
                    const nit = selectedOption.getAttribute('data-nit') || '';
                    const correo = selectedOption.getAttribute('data-correo') || '';
                    const nitInput = document.getElementById('cert-nit');
                    const emailInput = document.getElementById('cert-email');

                    if (nitInput) nitInput.value = nit;
                    if (emailInput) emailInput.value = correo;

                    // Poblar Medios de Pago (Inciso 13)
                    const infoPagoSelect = document.getElementById('cert-informacion-pago');
                    if (infoPagoSelect) {
                        let mediosPago = [];
                        const mediosAttr = selectedOption.getAttribute('data-medios');
                        if (mediosAttr) {
                            try {
                                // Decodificar el HTML entities en caso venga algo raro extra o simplemente parsear
                                const unescaped = mediosAttr.replace(/&quot;/g, '"');
                                mediosPago = JSON.parse(unescaped);
                            } catch (err) {
                                console.error('Error parseando medios de pago:', err);
                            }
                        }

                        // Limpiar selección previa
                        infoPagoSelect.value = '';

                        let hasPrincipal = false;
                        if (Array.isArray(mediosPago) && mediosPago.length > 0) {
                            let selectedVal = '';

                            // Buscar el principal
                            const principalOption = mediosPago.find(mp => mp.principal);
                            if (principalOption && principalOption.medioPago) {
                                selectedVal = principalOption.medioPago;
                            } else if (mediosPago[0] && mediosPago[0].medioPago) {
                                // Si no hay principal, usar el primero
                                selectedVal = mediosPago[0].medioPago;
                            }

                            if (selectedVal) {
                                const targetVal = selectedVal.toUpperCase();
                                let optionFound = false;
                                for (let opt of infoPagoSelect.options) {
                                    if (opt.value && opt.value.toUpperCase() === targetVal) {
                                        opt.selected = true;
                                        optionFound = true;
                                        break;
                                    }
                                }
                                if (!optionFound) {
                                    infoPagoSelect.value = selectedVal; // fallback
                                }
                            }
                        }
                    }
                }
            }

            // Inciso 14: Recálculo automático de Vigencia Hasta al cambiar "Desde" o "Tipo"
            if (e.target && ['input-vigenciaDesde', 'input-tipoVigencia', 'cert-vigencia-desde', 'cert-tipoVigencia', 'input-aseguradoraId'].includes(e.target.id)) {
                // Determinar si es contexto Poliza o Certificado
                const isPoliza = e.target.id.startsWith('input-') || e.target.id === 'input-aseguradoraId';
                const prefix = isPoliza ? 'input-' : 'cert-';

                const vigDesdeInput = document.getElementById(prefix + 'vigenciaDesde') || document.getElementById('cert-vigencia-desde');
                const tipoVigInput = document.getElementById(prefix + 'tipoVigencia') || document.getElementById('cert-tipoVigencia');
                const vigHastaInput = document.getElementById(prefix + 'vigenciaHasta') || document.getElementById('cert-vigencia-hasta');
                const aseguradoraSelect = document.getElementById('input-aseguradoraId'); // Siempre está en Póliza

                if (vigDesdeInput && vigDesdeInput.value && vigHastaInput) {
                    const tipoVigVal = tipoVigInput ? tipoVigInput.value : '';
                    let diasAno = 365;

                    if (aseguradoraSelect && aseguradoraSelect.value) {
                        const diasJsonInput = document.getElementById('mapa-dias-aseguradoras-json');
                        if (diasJsonInput && diasJsonInput.value) {
                            try {
                                const mapaDias = JSON.parse(decodeURIComponent(diasJsonInput.value));
                                diasAno = mapaDias[aseguradoraSelect.value] || 365;
                            } catch (err) { }
                        }
                    }

                    let areaDesc = '';
                    const productoSelect = document.getElementById('input-productoId');
                    if (productoSelect && productoSelect.selectedIndex > -1) {
                        areaDesc = productoSelect.options[productoSelect.selectedIndex].getAttribute('data-area-desc') || '';
                    }

                    const newVigHasta = calcularVigenciaHastaActuarial(vigDesdeInput.value, tipoVigVal, diasAno, areaDesc);
                    if (newVigHasta !== null && newVigHasta !== undefined) {
                        vigHastaInput.value = newVigHasta;
                    }
                }
            }
        });

        // Listeners iniciales si existen
        if (certMetodoSelect) certMetodoSelect.addEventListener('change', updateCertificado);
        if (certCantidadInput) certCantidadInput.addEventListener('input', updateCertificado);
    }
    initPaymentPlansAutocomplete();

    OtrosControles();
    listenerPlanes();

    // Función para inmovilizar edición si la póliza no está en estado válido
    window.aplicarRestriccionesDeEstado = function () {
        const estadoInput = document.getElementById('input-estado');
        if (estadoInput) {
            const estadoActual = estadoInput.value;
            if (estadoActual !== 'REGISTRO' && estadoActual !== 'MODIFICADO') {
                const tabContent = document.querySelector('.tab-content');
                if (tabContent) {
                    const blockElements = () => {
                        // Bloquear inputs, selects y textareas
                        tabContent.querySelectorAll('input, select, textarea').forEach(el => {
                            // EXCEPCIONES: Campos que siempre deben estar habilitados (JARVIS)
                            if (
                                el.id === 'input-redProveedores' ||
                                el.id === 'input-fechaInicioRed' ||
                                el.id === 'input-pagoInformacion' ||
                                el.classList.contains('input-ejecutivo-usuario') ||
                                el.classList.contains('input-ejecutivo-rol') ||
                                el.classList.contains('input-plan-id') ||
                                el.closest('#modalDeclaracionesCertificado') ||
                                el.closest('#modalRegistrarDeclaracion') ||
                                el.closest('#contenedor-declaraciones-poliza')
                            ) {
                                return;
                            }
                            el.disabled = true;
                        });
                        // Bloquear botones (guardar, eliminar, agregar), omitiendo los de navegación o solo vista
                        tabContent.querySelectorAll('button').forEach(btn => {
                            if (
                                btn.classList.contains('nav-link') ||
                                btn.classList.contains('action-edit-plan') ||
                                btn.classList.contains('action-edit-certificado') ||
                                btn.classList.contains('action-conf-cob-edit') ||
                                btn.classList.contains('action-grid') ||
                                btn.classList.contains('action-page') ||
                                btn.classList.contains('action-add-certificado') ||
                                btn.classList.contains('action-nuevo-movimiento') ||
                                btn.classList.contains('action-activar-poliza-confirmar') ||
                                btn.classList.contains('action-reversar-operacion-draft') ||
                                btn.classList.contains('action-grabar-definitivo') ||
                                btn.classList.contains('action-activar-poliza') ||
                                btn.classList.contains('action-imprimir-endoso') ||
                                btn.closest('#drafts-details-container') ||
                                btn.closest('.draft-detail-section') ||
                                btn.closest('#modalDeclaracionesCertificado') ||
                                btn.closest('#modalRegistrarDeclaracion') ||
                                btn.closest('#contenedor-declaraciones-poliza') ||
                                btn.id === 'botRegresarCertificados' ||
                                btn.id === 'botRegresarPlanes' ||
                                (btn.hasAttribute('onclick') && btn.getAttribute('onclick').includes('showOperationDetail')) ||
                                // EXCEPCIONES NUEVAS (JARVIS)
                                btn.classList.contains('action-add-ejecutivo') ||
                                btn.classList.contains('action-delete-ejecutivo') ||
                                btn.classList.contains('action-add-plan') ||
                                btn.classList.contains('action-delete-plan') ||
                                btn.classList.contains('action-registrar-declaracion') ||
                                (btn.hasAttribute('onclick') && btn.getAttribute('onclick').includes('abrirModalRegistrarDeclaracion')) ||
                                (btn.hasAttribute('onclick') && btn.getAttribute('onclick').includes('generarInformeReajuste')) ||
                                (btn.hasAttribute('onclick') && btn.getAttribute('onclick').includes('editarDeclaracion')) ||
                                (btn.hasAttribute('onclick') && btn.getAttribute('onclick').includes('eliminarDeclaracionItem')) ||
                                btn.classList.contains('action-abrir-modal-declaraciones') ||
                                (btn.id && btn.id.startsWith('btn-declaraciones-bien')) ||
                                (btn.hasAttribute('onclick') && btn.getAttribute('onclick').includes('abrirModalDeclaracionesCertificado'))
                            ) {
                                // Asegurar explícitamente que los botones declarativos no queden disabled
                                if (btn.classList.contains('action-abrir-modal-declaraciones') || (btn.id && btn.id.startsWith('btn-declaraciones-bien'))) {
                                    btn.disabled = false;
                                }
                                return; // Permitir usar estos botones para poder ver la información y operar declaraciones
                            }

                            btn.disabled = true;

                            // Si es un botón de eliminar, hacerlo visualmente inactivo
                            if (btn.className.includes('delete')) {
                                btn.classList.add('disabled');
                            }
                        });
                    };

                    blockElements();

                    // Escuchar cargas dinámicas dentro de las pestañas
                    if (!window.polizaRestriccionesObserver) {
                        window.polizaRestriccionesObserver = new MutationObserver(() => {
                            blockElements();
                        });
                        window.polizaRestriccionesObserver.observe(tabContent, { childList: true, subtree: true });
                    }
                }
            } else {
                // Si el estado ES modificable, debemos asegurarnos de desbloquear la interfaz
                // y apagar el MutationObserver en caso de que estuviera encendido previamente.
                if (window.polizaRestriccionesObserver) {
                    window.polizaRestriccionesObserver.disconnect();
                    window.polizaRestriccionesObserver = null;
                }
                const tabContent = document.querySelector('.tab-content');
                if (tabContent) {
                    // Desbloquear inputs, selects y textareas
                    tabContent.querySelectorAll('input, select, textarea').forEach(el => {
                        el.disabled = false;
                    });
                    // Desbloquear botones y remover clase visual de deshabilitado
                    tabContent.querySelectorAll('button').forEach(btn => {
                        btn.disabled = false;
                        if (btn.className.includes('delete')) {
                            btn.classList.remove('disabled');
                        }
                    });
                }
            }
        }
    };

    window.aplicarRestriccionesDeEstado();

    // Vincular pestaña de certificados para refresco
    const tabCertificadosClick = document.getElementById('li-tab-Certificados');
    if (tabCertificadosClick) {
        tabCertificadosClick.removeEventListener('click', ListarCertificadosClick);
        tabCertificadosClick.addEventListener('click', ListarCertificadosClick);
    }

    // Cargar script y vincular pestaña de Declaraciones Mensuales & Prima en Depósito (Incendio y Bienes)
    if (typeof window.cargarDeclaracionesPoliza !== 'function') {
        const scriptDec = document.createElement('script');
        scriptDec.src = '../src/js/forms/declaracionesIncendio.js?v=' + Date.now();
        document.head.appendChild(scriptDec);
    }

    const tabDeclaracionesClick = document.getElementById('li-tab-Declaraciones');
    if (tabDeclaracionesClick) {
        tabDeclaracionesClick.addEventListener('click', () => {
            const pid = tabDeclaracionesClick.getAttribute('data-poliza-id');
            if (window.cargarDeclaracionesPoliza && pid) {
                window.cargarDeclaracionesPoliza(pid);
            }
        });
    }

    // Para cuando se presiona el botón Regresar en la edición de certificados
    const botRegresarCertificados = document.getElementById('botRegresarCertificados');
    if (botRegresarCertificados) {
        botRegresarCertificados.removeEventListener('click', ListarCertificadosClick);
        botRegresarCertificados.addEventListener('click', ListarCertificadosClick);
    }

    // Inicializar listeners del grid de certificados cargado inicialmente
    if (typeof listenerCerficados === 'function') {
        listenerCerficados();
    }

    // Inicializar TomSelect para los selects principales y dinámicos
    if (typeof TomSelect !== 'undefined') {
        ['input-productoId', 'input-aseguradoraId', 'input-idcliente'].forEach(id => {
            const el = document.getElementById(id);
            if (el && !el.tomselect) {
                new TomSelect(el, {
                    create: false,
                    sortField: { field: 'text', direction: 'asc' },
                    placeholder: 'Seleccione...',
                    dropdownParent: 'body'
                });
            }
        });

        // Inicializar TomSelect para ejecutivos ya cargados en la tabla
        document.querySelectorAll('.input-ejecutivo-usuario').forEach(el => {
            if (!el.tomselect) {
                new TomSelect(el, {
                    create: false,
                    sortField: { field: 'text', direction: 'asc' },
                    placeholder: 'Seleccione...',
                    dropdownParent: 'body'
                });
            }
        });
    }

    console.log("Listeners de Pólizas adjuntados.");
}

// Aseguramos que la función se ejecute al cargar el contenido
window.attachOmniaListeners = attachOmniaListeners;
window.addEventListener('load', attachOmniaListeners);

// Hacemos la función global para el onchange del select de Ramos
// (ya está hecho arriba, pero la repetición es por claridad)
window.recargarPlanesPorRamo = window.recargarPlanesPorRamo;

/**
 * Muestra los detalles de una operación en un modal (Grid Pólizas y Grid Certificados).
 */
window.showOperationDetail = async function (operacionId) {
    if (!operacionId) return;

    if (window.event && window.event.target && window.event.target.closest('.action-reversar-operacion-draft')) {
        return; // Permitir que el manejador delegado procese el boton
    }

    try {
        // Objeto emulado como formulario para la llamada API genérica
        const fakeForm = document.createElement('form');
        const input = document.createElement('input');
        input.name = '_id';
        input.value = operacionId;
        fakeForm.appendChild(input);

        // Llamamos al backend para que nos devuelva el HTML formateado del detalle
        const response = await window.callFormDbAPI('getOperacionDetalle', fakeForm, false);

        if (response && response.data && response.data.textbody) {
            // Mostramos el modal de confirmación como modal informativo ('lg-xl' de tamaño intermedio)
            window.showConfirmDialog(
                'Detalle de la Operación',
                response.data.textbody,
                null, // No confirm action needed, just close
                'lg-xl',
                '<i class="ti ti-arrow-back-up me-2"></i>Regresar',
                true // hideCancelBtn
            );
        } else {
            window.showToast('No se pudo cargar el detalle de la operación.', 'error');
        }
    } catch (error) {
        console.error('Error al solicitar el detalle de la operación:', error);
        window.showToast('Error de comunicación con el servidor.', 'error');
    }
};

// Funciones globales para la modal de Coberturas del Bien (Certificado de Póliza)
window.abrirModalCoberturasBien = function(bienId, bienNombre, bienCodigo, bienIndex) {
    const modalEl = document.getElementById('modalCoberturasBien');
    if (!modalEl) {
        console.error("Modal #modalCoberturasBien no encontrado en el DOM.");
        return;
    }
    
    const titleEl = document.getElementById('modalBienNombreTitle');
    if (titleEl) {
        const displayNombre = (bienNombre && bienNombre !== 'null' && bienNombre !== 'undefined') ? bienNombre : (bienCodigo || bienId || '');
        titleEl.textContent = displayNombre;
    }
    const saveBtn = document.getElementById('btn-save-modal-coberturas-bien');
    if (saveBtn) {
        saveBtn.dataset.bienId = bienId || '';
        saveBtn.dataset.bienIndex = bienIndex !== undefined ? bienIndex : '';
    }
    
    // Parsear catálogos e información del DOM
    let coberturasDisponibles = [];
    let ramosDisponibles = [];
    let planConfiguracionesRamos = {};
    let bienConfigExistente = {};
    
    try {
        const rawCob = document.getElementById('input-coberturasDisponiblesJSON')?.value;
        coberturasDisponibles = rawCob ? JSON.parse(rawCob) : [];
    } catch(e) { console.error("Error parseando input-coberturasDisponiblesJSON", e); }
    
    try {
        const rawRam = document.getElementById('input-ramosDisponiblesJSON')?.value;
        ramosDisponibles = rawRam ? JSON.parse(rawRam) : [];
    } catch(e) { console.error("Error parseando input-ramosDisponiblesJSON", e); }

    try {
        const rawConfRamos = document.getElementById('input-planConfiguracionesRamosJSON')?.value;
        planConfiguracionesRamos = rawConfRamos ? JSON.parse(rawConfRamos) : {};
    } catch(e) { console.error("Error parseando input-planConfiguracionesRamosJSON", e); }

    // Leer la configuración guardada de este bien específico
    if (bienIndex !== undefined && bienIndex !== '') {
        const inputConfig = document.getElementById(`bienes_coberturasConfig_${bienIndex}`);
        if (inputConfig && inputConfig.value) {
            try { bienConfigExistente = JSON.parse(inputConfig.value); } catch(e) {}
        }
    }
    if (Object.keys(bienConfigExistente).length === 0 && bienId) {
        try {
            const rawPlanBienesConfig = document.getElementById('input-planBienesConfigJSON')?.value;
            const planBienesConfig = rawPlanBienesConfig ? JSON.parse(rawPlanBienesConfig) : {};
            if (planBienesConfig && planBienesConfig[bienId]) {
                bienConfigExistente = planBienesConfig[bienId];
            }
        } catch(e) {}
    }
    
    let planRamoIds = [];
    try {
        const rawPlanRamos = document.getElementById('input-planRamosJSON')?.value;
        planRamoIds = rawPlanRamos ? JSON.parse(rawPlanRamos) : [];
    } catch(e) { console.error("Error parseando input-planRamosJSON", e); }

    // Obtener ramos seleccionados en el plan/póliza
    const selectedRamosCheckboxes = document.querySelectorAll('input[name="ramos"]:checked, input[name*="[ramos]"]:checked');
    let selectedRamoIds = Array.from(selectedRamosCheckboxes).map(cb => cb.value);
    if (selectedRamoIds.length === 0) {
        if (planRamoIds.length > 0) {
            selectedRamoIds = [...planRamoIds];
        }
        if (planConfiguracionesRamos && typeof planConfiguracionesRamos === 'object') {
            Object.keys(planConfiguracionesRamos).forEach(k => {
                if (!selectedRamoIds.includes(k)) selectedRamoIds.push(k);
            });
        }
    }
    
    const setCobIds = new Set();

    // 1. Prioridad: Coberturas configuradas en las configuraciones del Plan Maestro
    if (planConfiguracionesRamos && typeof planConfiguracionesRamos === 'object') {
        Object.keys(planConfiguracionesRamos).forEach(ramoId => {
            if (selectedRamoIds.length === 0 || selectedRamoIds.includes(ramoId)) {
                const ramoConfig = planConfiguracionesRamos[ramoId];
                if (ramoConfig && ramoConfig.coberturas && typeof ramoConfig.coberturas === 'object') {
                    Object.keys(ramoConfig.coberturas).forEach(cobId => {
                        const conf = ramoConfig.coberturas[cobId];
                        if (!conf || conf.activo !== false) {
                            setCobIds.add(cobId);
                        }
                    });
                }
            }
        });
    }

    // 2. Si no hay coberturas en configuracionesRamos, usar las coberturas de los ramos asignados al plan
    if (setCobIds.size === 0 && selectedRamoIds.length > 0) {
        (ramosDisponibles || []).forEach(r => {
            const rIdStr = r._id ? r._id.toString() : '';
            if (selectedRamoIds.includes(rIdStr)) {
                if (r.coberturas && Array.isArray(r.coberturas)) {
                    r.coberturas.forEach(cId => {
                        const idStr = typeof cId === 'object' && cId._id ? cId._id.toString() : (cId ? cId.toString() : '');
                        if (idStr) setCobIds.add(idStr);
                    });
                }
            }
        });
    }

    // Filtrar la lista global de coberturas usando ÚNICAMENTE las pertenecientes al plan asociado
    let coberturasParaBien = [];
    if (setCobIds.size > 0) {
        coberturasParaBien = (coberturasDisponibles || []).filter(c => setCobIds.has(c._id ? c._id.toString() : ''));
    }
    
    const tbody = document.getElementById('tbody-modal-coberturas-bien');
    if (!tbody) return;
    
    if (coberturasParaBien.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="text-center text-muted p-3"><i class="ti ti-info-circle me-1"></i>No hay coberturas configuradas para los ramos de este plan.</td></tr>';
    } else {
        tbody.innerHTML = coberturasParaBien.map(cob => {
            const cobIdStr = cob._id ? cob._id.toString() : '';
            const confCob = bienConfigExistente[cobIdStr] || (cob.codigo ? bienConfigExistente[cob.codigo] : {}) || {};
            const pctSuma = confCob.pctSumaBien !== undefined ? confCob.pctSumaBien : 100;
            const pctPrima = confCob.pctPrimaBien !== undefined ? confCob.pctPrimaBien : 0;
            const rawAcum = confCob.acumulaSumaAsegurada;
            const acumula = rawAcum !== undefined
                ? (rawAcum === true || String(rawAcum).toLowerCase() === 'true' || String(rawAcum).toUpperCase() === 'S' || String(rawAcum).toLowerCase() === 'on' || rawAcum === 1)
                : true;
            
            const rawIncluye = confCob.incluyeCobertura !== undefined ? confCob.incluyeCobertura : (confCob.incluirCobertura !== undefined ? confCob.incluirCobertura : confCob.INCLUYECOBERTURA);
            const incluye = rawIncluye !== undefined
                ? (rawIncluye === true || String(rawIncluye).toLowerCase() === 'true' || String(rawIncluye).toUpperCase() === 'S' || String(rawIncluye).toLowerCase() === 'on' || rawIncluye === 1)
                : true;
            
            return `
                <tr data-cob-id="${cobIdStr}" data-cob-codigo="${cob.codigo || ''}">
                    <td class="text-start"><span class="badge bg-blue-lt font-monospace fw-bold">${cob.codigo || ''}</span></td>
                    <td class="fw-semibold text-dark text-start">${cob.descripcion || ''}</td>
                    <td>
                        <div class="input-group input-group-sm">
                            <input type="number" step="0.01" min="0" max="100" class="form-control form-control-sm text-center input-pct-suma" value="${pctSuma}">
                            <span class="input-group-text">%</span>
                        </div>
                    </td>
                    <td>
                        <div class="input-group input-group-sm">
                            <input type="number" step="0.01" min="0" max="100" class="form-control form-control-sm text-center input-pct-prima" value="${pctPrima}">
                            <span class="input-group-text">%</span>
                        </div>
                    </td>
                    <td>
                        <div class="form-check form-switch d-flex justify-content-center">
                            <input class="form-check-input input-switch-acumula" type="checkbox" ${acumula ? 'checked' : ''}>
                        </div>
                    </td>
                    <td>
                        <div class="form-check form-switch d-flex justify-content-center">
                            <input class="form-check-input input-switch-incluir" type="checkbox" ${incluye ? 'checked' : ''}>
                        </div>
                    </td>
                </tr>
            `;
        }).join('');
    }

    // Renderizar TAB 2: ANEXOS (coberturas donde tipo === 'ANEXO')
    const tbodyAnexos = document.getElementById('tbody-modal-anexos-bien');
    if (tbodyAnexos) {
        const anexosDisponibles = (coberturasDisponibles || []).filter(c => c && String(c.tipo || '').toUpperCase() === 'ANEXO');
        if (anexosDisponibles.length === 0) {
            tbodyAnexos.innerHTML = '<tr><td colspan="3" class="text-center text-muted p-3"><i class="ti ti-info-circle me-1"></i>No hay anexos configurados (coberturas tipo ANEXO).</td></tr>';
        } else {
            tbodyAnexos.innerHTML = anexosDisponibles.map(anx => {
                const anxIdStr = anx._id ? anx._id.toString() : '';
                const confAnx = bienConfigExistente[anxIdStr] || (anx.codigo ? bienConfigExistente[anx.codigo] : {}) || {};
                const rawIncluyeAnx = confAnx.incluyeAnexo !== undefined ? confAnx.incluyeAnexo : (confAnx.incluirAnexo !== undefined ? confAnx.incluirAnexo : false);
                const incluyeAnx = rawIncluyeAnx === true || String(rawIncluyeAnx).toLowerCase() === 'true' || String(rawIncluyeAnx).toUpperCase() === 'S' || String(rawIncluyeAnx).toLowerCase() === 'on' || rawIncluyeAnx === 1;

                return `
                    <tr data-anexo-id="${anxIdStr}" data-anexo-codigo="${anx.codigo || ''}">
                        <td class="text-start"><span class="badge bg-blue-lt font-monospace fw-bold">${anx.codigo || ''}</span></td>
                        <td class="fw-semibold text-dark text-start">${anx.descripcion || ''}</td>
                        <td>
                            <div class="form-check form-switch d-flex justify-content-center">
                                <input class="form-check-input input-switch-incluir-anexo" type="checkbox" ${incluyeAnx ? 'checked' : ''}>
                            </div>
                        </td>
                    </tr>
                `;
            }).join('');
        }
    }

    // Renderizar TAB 3: CLÁUSULAS (coberturas donde tipo === 'CLAUSULA')
    const tbodyClausulas = document.getElementById('tbody-modal-clausulas-bien');
    if (tbodyClausulas) {
        const clausulasDisponibles = (coberturasDisponibles || []).filter(c => c && String(c.tipo || '').toUpperCase() === 'CLAUSULA');
        if (clausulasDisponibles.length === 0) {
            tbodyClausulas.innerHTML = '<tr><td colspan="3" class="text-center text-muted p-3"><i class="ti ti-info-circle me-1"></i>No hay cláusulas configuradas (coberturas tipo CLAUSULA).</td></tr>';
        } else {
            tbodyClausulas.innerHTML = clausulasDisponibles.map(cls => {
                const clsIdStr = cls._id ? cls._id.toString() : '';
                const confCls = bienConfigExistente[clsIdStr] || (cls.codigo ? bienConfigExistente[cls.codigo] : {}) || {};
                const rawIncluyeCls = confCls.incluyeClausula !== undefined ? confCls.incluyeClausula : (confCls.incluirClausula !== undefined ? confCls.incluirClausula : false);
                const incluyeCls = rawIncluyeCls === true || String(rawIncluyeCls).toLowerCase() === 'true' || String(rawIncluyeCls).toUpperCase() === 'S' || String(rawIncluyeCls).toLowerCase() === 'on' || rawIncluyeCls === 1;

                return `
                    <tr data-clausula-id="${clsIdStr}" data-clausula-codigo="${cls.codigo || ''}">
                        <td class="text-start"><span class="badge bg-blue-lt font-monospace fw-bold">${cls.codigo || ''}</span></td>
                        <td class="fw-semibold text-dark text-start">${cls.descripcion || ''}</td>
                        <td>
                            <div class="form-check form-switch d-flex justify-content-center">
                                <input class="form-check-input input-switch-incluir-clausula" type="checkbox" ${incluyeCls ? 'checked' : ''}>
                            </div>
                        </td>
                    </tr>
                `;
            }).join('');
        }
    }
    
    // Activar primera pestaña por defecto
    const firstTabBtn = document.getElementById('tab-modal-coberturas-tab');
    if (firstTabBtn && window.bootstrap && window.bootstrap.Tab) {
        const tabBs = new bootstrap.Tab(firstTabBtn);
        tabBs.show();
    }

    if (window.bootstrap && window.bootstrap.Modal) {
        const modalBs = bootstrap.Modal.getInstance(modalEl) || new bootstrap.Modal(modalEl);
        modalBs.show();
    } else if (window.$) {
        $(modalEl).modal('show');
    }
};

window.guardarModalCoberturasBien = function() {
    const btn = document.getElementById('btn-save-modal-coberturas-bien');
    if (!btn) return;
    const bienIndex = btn.dataset.bienIndex;
    
    const rows = document.querySelectorAll('#tbody-modal-coberturas-bien tr[data-cob-id]');
    const bienConfigObj = {};
    rows.forEach(r => {
        const cobId = r.dataset.cobId;
        const cobCodigo = r.dataset.cobCodigo;
        const pctSumaInput = r.querySelector('.input-pct-suma');
        const pctPrimaInput = r.querySelector('.input-pct-prima');
        const acumulaSwitch = r.querySelector('.input-switch-acumula');
        const incluirSwitch = r.querySelector('.input-switch-incluir');
        
        const rawPctSuma = pctSumaInput ? parseFloat(pctSumaInput.value) : 100;
        const rawPctPrima = pctPrimaInput ? parseFloat(pctPrimaInput.value) : 0;

        const configItem = {
            pctSumaBien: !isNaN(rawPctSuma) ? rawPctSuma : 100,
            pctPrimaBien: !isNaN(rawPctPrima) ? rawPctPrima : 0,
            acumulaSumaAsegurada: acumulaSwitch ? acumulaSwitch.checked : true,
            incluyeCobertura: incluirSwitch ? incluirSwitch.checked : true,
            incluirCobertura: incluirSwitch ? incluirSwitch.checked : true
        };

        if (cobId) bienConfigObj[cobId] = configItem;
        if (cobCodigo) bienConfigObj[cobCodigo] = configItem;
    });

    // Guardar switches de la TAB 2: ANEXOS
    const rowsAnexos = document.querySelectorAll('#tbody-modal-anexos-bien tr[data-anexo-id]');
    rowsAnexos.forEach(r => {
        const anxId = r.dataset.anexoId;
        const anxCodigo = r.dataset.anexoCodigo;
        const incluirSwitch = r.querySelector('.input-switch-incluir-anexo');
        
        const configAnexo = {
            incluyeAnexo: incluirSwitch ? incluirSwitch.checked : false,
            incluirAnexo: incluirSwitch ? incluirSwitch.checked : false
        };

        if (anxId) bienConfigObj[anxId] = { ...(bienConfigObj[anxId] || {}), ...configAnexo };
        if (anxCodigo) bienConfigObj[anxCodigo] = { ...(bienConfigObj[anxCodigo] || {}), ...configAnexo };
    });

    // Guardar switches de la TAB 3: CLÁUSULAS
    const rowsClausulas = document.querySelectorAll('#tbody-modal-clausulas-bien tr[data-clausula-id]');
    rowsClausulas.forEach(r => {
        const clsId = r.dataset.clausulaId;
        const clsCodigo = r.dataset.clausulaCodigo;
        const incluirSwitch = r.querySelector('.input-switch-incluir-clausula');
        
        const configClausula = {
            incluyeClausula: incluirSwitch ? incluirSwitch.checked : false,
            incluirClausula: incluirSwitch ? incluirSwitch.checked : false
        };

        if (clsId) bienConfigObj[clsId] = { ...(bienConfigObj[clsId] || {}), ...configClausula };
        if (clsCodigo) bienConfigObj[clsCodigo] = { ...(bienConfigObj[clsCodigo] || {}), ...configClausula };
    });
    
    if (bienIndex !== undefined && bienIndex !== '') {
        const hiddenInput = document.getElementById(`bienes_coberturasConfig_${bienIndex}`);
        if (hiddenInput) {
            hiddenInput.value = JSON.stringify(bienConfigObj);
        }
    }
    
    const modalEl = document.getElementById('modalCoberturasBien');
    if (window.bootstrap && window.bootstrap.Modal) {
        const modalInstance = bootstrap.Modal.getInstance(modalEl);
        if (modalInstance) modalInstance.hide();
    } else if (window.$) {
        $(modalEl).modal('hide');
    }
};

// Funciones globales para la modal de Deducible del Bien (Certificado de Póliza)
window.abrirModalDeducibleBien = function(bienId, bienNombre, bienCodigo, bienIndex) {
    const modalEl = document.getElementById('modalDeducibleBien');
    if (!modalEl) {
        console.error("Modal #modalDeducibleBien no encontrado en el DOM.");
        return;
    }
    
    const displayNombre = (bienNombre && bienNombre !== 'null' && bienNombre !== 'undefined') ? bienNombre : '';
    const displayCodigo = (bienCodigo && bienCodigo !== 'null' && bienCodigo !== 'undefined') ? bienCodigo : '';
    const fullTitle = `${displayCodigo} - ${displayNombre}`.trim().replace(/^-\s*|\s*-\s*$/g, '');

    const titleEl = document.getElementById('modalBienDeducibleTitle');
    if (titleEl) {
        titleEl.textContent = fullTitle || 'Bien';
    }

    const headerDescEl = document.getElementById('modalBienDeducibleHeaderDesc');
    if (headerDescEl) {
        headerDescEl.textContent = fullTitle || 'Bien';
    }

    const saveBtn = document.getElementById('btn-save-modal-deducible-bien');
    if (saveBtn) {
        saveBtn.dataset.bienId = bienId || '';
        saveBtn.dataset.bienIndex = bienIndex !== undefined ? bienIndex : '';
    }

    // Leer el valor actual del deducible guardado en el textarea hidden del bien
    const textareaModal = document.getElementById('textarea-modal-deducible-bien');
    if (textareaModal) {
        let currentVal = '';
        if (bienIndex !== undefined && bienIndex !== '') {
            const inputDeducible = document.getElementById('bienes_deducible_' + bienIndex);
            if (inputDeducible) {
                currentVal = inputDeducible.value || '';
            }
        }
        textareaModal.value = currentVal;
    }

    if (window.bootstrap && window.bootstrap.Modal) {
        const modalBs = bootstrap.Modal.getInstance(modalEl) || new bootstrap.Modal(modalEl);
        modalBs.show();
    } else if (window.$) {
        $(modalEl).modal('show');
    }
};

window.guardarModalDeducibleBien = function() {
    const btn = document.getElementById('btn-save-modal-deducible-bien');
    if (!btn) return;
    const bienIndex = btn.dataset.bienIndex;
    if (bienIndex === undefined || bienIndex === '') return;

    const textareaModal = document.getElementById('textarea-modal-deducible-bien');
    const valorDeducible = textareaModal ? textareaModal.value : '';

    const hiddenInput = document.getElementById('bienes_deducible_' + bienIndex);
    if (hiddenInput) {
        hiddenInput.value = valorDeducible;
    }

    // Actualizar visualmente el botón en la grilla de bienes
    const btnGrid = document.getElementById('btn-deducible-bien-' + bienIndex);
    if (btnGrid) {
        const hasText = valorDeducible && valorDeducible.trim() !== '';
        if (hasText) {
            btnGrid.className = 'btn btn-sm btn-outline-success action-open-bien-deducible-modal';
            btnGrid.innerHTML = '<i class="ti ti-file-description me-1"></i>Deducible <span class="badge bg-success ms-1 p-1 rounded-circle" style="vertical-align: middle;"></span>';
            btnGrid.title = 'Deducible: ' + valorDeducible.slice(0, 80).replace(/"/g, '&quot;');
        } else {
            btnGrid.className = 'btn btn-sm btn-outline-secondary action-open-bien-deducible-modal';
            btnGrid.innerHTML = '<i class="ti ti-file-description me-1"></i>Deducible';
            btnGrid.title = 'Configurar Deducible';
        }
    }

    const modalEl = document.getElementById('modalDeducibleBien');
    if (window.bootstrap && window.bootstrap.Modal) {
        const modalInstance = bootstrap.Modal.getInstance(modalEl);
        if (modalInstance) modalInstance.hide();
    } else if (window.$) {
        $(modalEl).modal('hide');
    }
};

document.addEventListener('click', (e) => {
    const cobBtn = e.target.closest('.action-open-bien-cob-modal');
    if (cobBtn) {
        e.preventDefault();
        e.stopPropagation();
        const bienId = cobBtn.getAttribute('data-bien-id');
        const bienNombre = cobBtn.getAttribute('data-bien-nombre');
        const bienCodigo = cobBtn.getAttribute('data-bien-codigo');
        const bienIndex = cobBtn.getAttribute('data-bien-index');
        if (typeof window.abrirModalCoberturasBien === 'function') {
            window.abrirModalCoberturasBien(bienId, bienNombre, bienCodigo, bienIndex);
        }
    }

    const deducibleBtn = e.target.closest('.action-open-bien-deducible-modal');
    if (deducibleBtn) {
        e.preventDefault();
        e.stopPropagation();
        const bienId = deducibleBtn.getAttribute('data-bien-id');
        const bienNombre = deducibleBtn.getAttribute('data-bien-nombre');
        const bienCodigo = deducibleBtn.getAttribute('data-bien-codigo');
        const bienIndex = deducibleBtn.getAttribute('data-bien-index');
        if (typeof window.abrirModalDeducibleBien === 'function') {
            window.abrirModalDeducibleBien(bienId, bienNombre, bienCodigo, bienIndex);
        }
    }
});

window.polizas_index = function() {
    if (typeof listenerEditCertificado === 'function') listenerEditCertificado();
};
window.certificados_index = function() {
    if (typeof listenerEditCertificado === 'function') listenerEditCertificado();
};

// ==========================================

// ==========================================
// LÓGICA DE COBERTURAS Y RIESGOS PARA PÓLIZAS (PESTAÑA COMISIONES)
// ==========================================

window.toggleCalculaComisionPestana = function(cb) {
    const l = document.getElementById('label-calculaComision');
    const p = document.getElementById('input-comisionPactadaPorcentaje');
    const m = document.getElementById('input-comisionPactadaMonto');
    const h = document.getElementById('hidden-noCalculaComision');
    const badge = document.getElementById('badge-ruta-comision');
    const colapso = document.getElementById('colapso-ruta3-coberturas');
    const gridInputs = document.querySelectorAll('.input-cob-riesgo-pct');
    const gridBtns = document.querySelectorAll('#tab-Comisiones .btn-outline-primary');

    if (l) l.textContent = cb.checked ? 'Sí' : 'No';
    if (h) h.value = cb.checked ? 'false' : 'true';
    if (badge) badge.textContent = cb.checked ? 'Ruta 1 (Automática Estándar)' : 'Ruta 2 / Ruta 3 (Excepciones)';

    if (cb.checked) {
        // RUTA 1: Cerrar colapso y bloquear campos
        if (colapso) {
            colapso.style.display = 'none';
        }
        if (p) { p.value = 0; p.readOnly = true; p.style.backgroundColor = '#e9ecef'; p.style.cursor = 'not-allowed'; }
        if (m) { m.value = 0; m.readOnly = true; m.style.backgroundColor = '#e9ecef'; m.style.cursor = 'not-allowed'; }
        gridInputs.forEach(inp => { inp.readOnly = true; inp.style.backgroundColor = '#e9ecef'; inp.style.cursor = 'not-allowed'; });
        gridBtns.forEach(btn => { btn.disabled = true; });
    } else {
        // RUTA 2 / 3: Expandir colapso y habilitar campos
        if (colapso) {
            colapso.style.display = 'block';
        }
        if (p) { p.readOnly = false; p.style.backgroundColor = ''; p.style.cursor = ''; p.focus(); }
        if (m) { m.readOnly = false; m.style.backgroundColor = ''; m.style.cursor = ''; }
        gridInputs.forEach(inp => { inp.readOnly = false; inp.style.backgroundColor = ''; inp.style.cursor = ''; });
        gridBtns.forEach(btn => { btn.disabled = false; });
    }
};

window.filtrarCoberturasTablaComis = function(termino) {
    const term = termino.toLowerCase().trim();
    document.querySelectorAll('.fila-cob-plan-comis').forEach(tr => {
        const text = tr.innerText.toLowerCase();
        tr.style.display = text.includes(term) ? '' : 'none';
    });
};

window.abrirModalAsignarRiesgoACobertura = function(cobId, cobCodigo, cobDescEnc, riesgoActual) {
    const desc = decodeURIComponent(cobDescEnc || '');
    const modalTit = document.getElementById('modalCobDescTitulo');
    if (modalTit) modalTit.innerHTML = `<span class="badge bg-secondary-lt me-1">[${cobCodigo}]</span> ${desc}`;

    const hiddenId = document.getElementById('modalCobIdHidden');
    if (hiddenId) hiddenId.value = cobId;

    const hiddenCod = document.getElementById('modalCobCodigoHidden');
    if (hiddenCod) hiddenCod.value = cobCodigo;

    const hiddenDesc = document.getElementById('modalCobDescEncHidden');
    if (hiddenDesc) hiddenDesc.value = cobDescEnc;

    const hiddenRiesgoAct = document.getElementById('modalRiesgoActualHidden');
    if (hiddenRiesgoAct) hiddenRiesgoAct.value = riesgoActual || '';

    // Mostrar el contenedor de riesgo actual si existe
    const containerRiesgoAct = document.getElementById('modalRiesgoActualContainer');
    const badgeRiesgoAct = document.getElementById('modalRiesgoActualBadge');
    if (containerRiesgoAct && badgeRiesgoAct) {
        if (riesgoActual && riesgoActual.trim() !== '') {
            badgeRiesgoAct.textContent = riesgoActual.toUpperCase();
            containerRiesgoAct.style.display = 'block';
        } else {
            containerRiesgoAct.style.display = 'none';
        }
    }

    // Filtrar catálogo de riesgos para excluir el riesgo actual
    const sel = document.getElementById('selectRiesgoParaCobPlan');
    if (sel) {
        sel.innerHTML = '<option value="">-- Seleccione un Riesgo --</option>';
        try {
            const rawCat = document.getElementById('catalogo-riesgos-json')?.value || '[]';
            const todosRiesgos = JSON.parse(decodeURIComponent(rawCat));
            const riesgoActNorm = (riesgoActual || '').trim().toUpperCase();

            todosRiesgos.forEach(r => {
                if (r && r.trim().toUpperCase() !== riesgoActNorm) {
                    const opt = document.createElement('option');
                    opt.value = r;
                    opt.textContent = r;
                    sel.appendChild(opt);
                }
            });
        } catch(e) {
            console.error('Error parseando catalogo-riesgos-json:', e);
        }
        sel.value = '';
    }

    const infoPct = document.getElementById('modalPctSugeridoInfo');
    if (infoPct) infoPct.innerHTML = '';

    const modalEl = document.getElementById('modalAsociarRiesgoCoberturaPlan');
    if (modalEl) {
        const modal = bootstrap.Modal.getOrCreateInstance(modalEl);
        modal.show();
    }
};

window.actualizarPreviewPctMatrizRiesgo = function(selectedRisk) {
    const infoPct = document.getElementById('modalPctSugeridoInfo');
    if (!infoPct) return;
    if (!selectedRisk) {
        infoPct.innerHTML = '';
        return;
    }
    try {
        const rawMap = document.getElementById('mapa-acuerdos-riesgos-aseguradora-json')?.value || '{}';
        const mapAcuerdos = JSON.parse(decodeURIComponent(rawMap));
        const pct = mapAcuerdos[selectedRisk.toUpperCase()];
        if (pct !== undefined && pct !== null) {
            infoPct.innerHTML = `<i class="ti ti-info-circle me-1"></i>Porcentaje en matriz para esta aseguradora: <span class="badge bg-green-lt fs-6">${pct}%</span> (se precargará en la póliza)`;
        } else {
            infoPct.innerHTML = `<i class="ti ti-alert-circle me-1 text-warning"></i>Sin porcentaje en la matriz para este riesgo (se precargará en blanco o 0.00)`;
        }
    } catch(e) {
        console.error('Error leyendo matriz:', e);
    }
};

window.confirmarAsociacionRiesgoACobertura = function() {
    const cobId = document.getElementById('modalCobIdHidden') ? document.getElementById('modalCobIdHidden').value : '';
    const cobCodigo = document.getElementById('modalCobCodigoHidden') ? document.getElementById('modalCobCodigoHidden').value : '';
    const cobDescEnc = document.getElementById('modalCobDescEncHidden') ? document.getElementById('modalCobDescEncHidden').value : '';
    const sel = document.getElementById('selectRiesgoParaCobPlan');
    const nuevoRiesgo = sel ? sel.value.trim().toUpperCase() : '';

    if (!nuevoRiesgo) {
        if (typeof showToast === 'function') showToast('Seleccione un riesgo de la lista', 'warning');
        else alert('Seleccione un riesgo de la lista');
        return;
    }

    // 1. Obtener porcentaje por defecto de la matriz para el nuevo riesgo
    let pctMatriz = null;
    try {
        const rawMap = document.getElementById('mapa-acuerdos-riesgos-aseguradora-json')?.value || '{}';
        const mapAcuerdos = JSON.parse(decodeURIComponent(rawMap));
        if (mapAcuerdos[nuevoRiesgo] !== undefined && mapAcuerdos[nuevoRiesgo] !== null) {
            pctMatriz = mapAcuerdos[nuevoRiesgo];
        }
    } catch(e) {
        console.error('Error obteniendo porcentaje de matriz:', e);
    }

    // 2. Actualizar el DOM en tiempo real (sin necesidad de recargar la página completa)
    // a) Actualizar input hidden de riesgo
    const hiddenRiesgoInput = document.getElementById(`input-cobRiesgo-${cobCodigo}`);
    if (hiddenRiesgoInput) hiddenRiesgoInput.value = nuevoRiesgo;

    // b) Actualizar celda de riesgo (badge y botón "Cambiar")
    const celdaRiesgo = document.getElementById(`celda-riesgo-${cobCodigo}`);
    if (celdaRiesgo) {
        celdaRiesgo.innerHTML = `
            <span class="badge bg-success-lt fs-6" id="badge-riesgo-${cobCodigo}"><i class="ti ti-shield-check me-1"></i>${nuevoRiesgo}</span>
            <button type="button" class="btn btn-sm btn-outline-secondary py-0 px-2" title="Cambiar riesgo asignado a esta cobertura" onclick="abrirModalAsignarRiesgoACobertura('${cobId}', '${cobCodigo}', '${cobDescEnc}', '${nuevoRiesgo}')">
                <i class="ti ti-edit me-1"></i>Cambiar
            </button>
        `;
    }

    // c) Actualizar input de porcentaje
    const inputPct = document.getElementById(`input-cobComisPct-${cobCodigo}`);
    if (inputPct) {
        inputPct.dataset.riesgo = nuevoRiesgo;
        if (pctMatriz !== null) {
            inputPct.value = pctMatriz;
            inputPct.placeholder = pctMatriz;
        } else {
            inputPct.value = '';
            inputPct.placeholder = '0.00';
        }
    }

    // 3. Vincular también en maestro de coberturas en segundo plano
    if (cobId) {
        window.callFormGenAPI('VincularCoberturaRiesgo', false, { coberturaId: cobId, riesgo: nuevoRiesgo, noSpinner: true })
            .catch(err => console.warn('Advertencia actualizando maestro de coberturas:', err));
    }

    // 4. Cerrar el modal
    const modalEl = document.getElementById('modalAsociarRiesgoCoberturaPlan');
    if (modalEl) {
        const modal = bootstrap.Modal.getInstance(modalEl);
        if (modal) modal.hide();
    }

    if (typeof showToast === 'function') {
        showToast(`Riesgo '${nuevoRiesgo}' asignado a la cobertura ${cobCodigo}. Guarde los cambios con 'Actualizar Póliza'.`, 'success');
    }
};

// =========================================================================
// Helpers para la pestaña de Anexos / Cláusulas de la Póliza
// =========================================================================
window.filtrarCheckboxes = function(query, selectorClase) {
    query = (query || '').toLowerCase().trim();
    document.querySelectorAll(selectorClase).forEach(item => {
        const text = item.textContent.toLowerCase();
        item.style.display = text.includes(query) ? '' : 'none';
    });
};

window.toggleAllCheckboxes = function(selector, checkState, badgeTarget) {
    let container = document.querySelector(selector);
    let cbs = [];
    if (container) {
        if (container.tagName === 'INPUT' && container.type === 'checkbox') {
            cbs = [container];
        } else {
            cbs = Array.from(container.querySelectorAll('input[type="checkbox"]'));
        }
    } else {
        cbs = Array.from(document.querySelectorAll(selector));
    }

    cbs.forEach(cb => {
        cb.checked = checkState;
    });

    if (badgeTarget) {
        window.actualizarContadorCheckboxes(selector, badgeTarget);
    }
};

window.actualizarContadorCheckboxes = function(selector, badgeTarget) {
    let container = document.querySelector(selector);
    let cbs = [];
    if (container) {
        if (container.tagName === 'INPUT' && container.type === 'checkbox') {
            cbs = [container];
        } else {
            cbs = Array.from(container.querySelectorAll('input[type="checkbox"]'));
        }
    } else {
        cbs = Array.from(document.querySelectorAll(selector));
    }

    let count = 0;
    cbs.forEach(cb => { if (cb.checked) count++; });

    let badge = null;
    if (typeof badgeTarget === 'string') {
        const cleanId = badgeTarget.replace(/^#/, '');
        badge = document.getElementById(cleanId) || document.querySelector(badgeTarget);
    } else if (badgeTarget && badgeTarget.nodeType) {
        badge = badgeTarget;
    }

    if (badge) {
        const isClausula = (badge.id || '').toLowerCase().includes('clausula') || (typeof badgeTarget === 'string' && badgeTarget.toLowerCase().includes('clausula'));
        badge.textContent = `${count} / ${cbs.length} ${isClausula ? 'Seleccionadas' : 'Seleccionados'}`;
    }
};

document.addEventListener('change', function(e) {
    if (e.target && e.target.matches('.check-anexo-item')) {
        window.actualizarContadorCheckboxes('#lista-anexos-container', 'contador-anexos-poliza');
        window.actualizarContadorCheckboxes('.check-anexo-item', 'badge-count-anexos');
    } else if (e.target && e.target.matches('.check-clausula-item')) {
        window.actualizarContadorCheckboxes('#lista-clausulas-container', 'contador-clausulas-poliza');
        window.actualizarContadorCheckboxes('.check-clausula-item', 'badge-count-clausulas');
    }
});

window.currentEditButtonTrigger = null;

window.abrirModalEditarItem = function(btn) {
    window.currentEditButtonTrigger = btn;
    var tipo = btn.getAttribute('data-tipo');
    var id = btn.getAttribute('data-id');
    var nombre = decodeURIComponent(btn.getAttribute('data-nombre') || '');
    var descripcion = decodeURIComponent(btn.getAttribute('data-descripcion') || '');

    var elTipo = document.getElementById('modal-item-tipo');
    var elId = document.getElementById('modal-item-id');
    var elNombre = document.getElementById('modal-item-nombre-input');
    var elDesc = document.getElementById('modal-item-descripcion-input');

    if (elTipo) elTipo.value = tipo;
    if (elId) elId.value = id;
    if (elNombre) elNombre.value = nombre;
    if (elDesc) elDesc.value = descripcion;

    var esClausula = tipo === 'clausula';
    var elTitulo = document.getElementById('modal-item-titulo');
    var elIcono = document.getElementById('modal-item-icono');
    var elLblNom = document.getElementById('modal-item-label-nombre');
    var elLblDesc = document.getElementById('modal-item-label-desc');

    if (elTitulo) elTitulo.textContent = esClausula ? 'Editar Descripción de la Cláusula' : 'Editar Descripción del Anexo';
    if (elIcono) elIcono.className = esClausula ? 'ti ti-file-text fs-2' : 'ti ti-paperclip fs-2';
    if (elLblNom) elLblNom.textContent = esClausula ? 'Nombre de la Cláusula' : 'Nombre del Anexo';
    if (elLblDesc) elLblDesc.textContent = esClausula ? 'Descripción de la Cláusula' : 'Descripción del Anexo';

    var alerta = document.getElementById('modal-item-alerta');
    if (alerta) {
        alerta.className = 'alert d-none mb-0 py-2';
        alerta.textContent = '';
    }

    var btnGuardar = document.getElementById('btn-guardar-item-poliza');
    if (btnGuardar) {
        btnGuardar.disabled = false;
        btnGuardar.innerHTML = '<i class="ti ti-device-floppy me-1"></i>Guardar Cambios';
    }

    var modalEl = document.getElementById('modalEditarDescripcionItemPoliza');
    if (modalEl && typeof bootstrap !== 'undefined' && bootstrap.Modal) {
        var modalInstance = bootstrap.Modal.getOrCreateInstance(modalEl);
        modalInstance.show();
    }
};

window.guardarEdicionItemPoliza = async function() {
    var tipo = document.getElementById('modal-item-tipo').value;
    var id = document.getElementById('modal-item-id').value;
    var nombre = document.getElementById('modal-item-nombre-input').value;
    var descripcion = document.getElementById('modal-item-descripcion-input').value;
    var btnGuardar = document.getElementById('btn-guardar-item-poliza');
    var alerta = document.getElementById('modal-item-alerta');

    if (!id) return;

    if (btnGuardar) {
        btnGuardar.disabled = true;
        btnGuardar.innerHTML = '<span class="spinner-border spinner-border-sm me-1" role="status"></span>Guardando...';
    }

    try {
        var metodoApi = tipo === 'clausula' ? 'InsertClausula' : 'InsertAnexo';
        var payload = {
            _id: id,
            nombre: nombre,
            descripcion: descripcion,
            activo: true
        };

        var res;
        if (typeof window.callAPI === 'function') {
            res = await window.callAPI(metodoApi, payload);
        } else {
            var response = await fetch('/api', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ token: localStorage.getItem('consultores_token') || '', metodo: metodoApi, datos: payload })
            });
            res = await response.json();
            if (res.status === 'error') throw new Error(res.message || 'Error al guardar');
        }

        // Actualizar la fila en el DOM
        if (window.currentEditButtonTrigger) {
            window.currentEditButtonTrigger.setAttribute('data-descripcion', encodeURIComponent(descripcion));
            var row = window.currentEditButtonTrigger.closest('.item-anexo-row, .item-clausula-row');
            if (row) {
                var descSpan = row.querySelector('.anexo-desc-display, .clausula-desc-display');
                if (descSpan) {
                    descSpan.textContent = descripcion;
                }
            }
        }

        if (alerta) {
            alerta.className = 'alert alert-success mb-0 py-2';
            alerta.textContent = (tipo === 'clausula' ? 'Cláusula' : 'Anexo') + ' actualizada con éxito.';
            alerta.classList.remove('d-none');
        }

        setTimeout(function() {
            var modalEl = document.getElementById('modalEditarDescripcionItemPoliza');
            if (modalEl && typeof bootstrap !== 'undefined' && bootstrap.Modal) {
                var modalInstance = bootstrap.Modal.getInstance(modalEl);
                if (modalInstance) modalInstance.hide();
            }
        }, 500);

    } catch (err) {
        console.error('Error guardando descripción:', err);
        if (btnGuardar) {
            btnGuardar.disabled = false;
            btnGuardar.innerHTML = '<i class="ti ti-device-floppy me-1"></i>Guardar Cambios';
        }
        if (alerta) {
            alerta.className = 'alert alert-danger mb-0 py-2';
            alerta.textContent = 'Error al guardar: ' + (err.message || err);
            alerta.classList.remove('d-none');
        }
    }
};



window.attachOmniaListeners = attachOmniaListeners;
if (typeof attachOmniaListeners === 'function') {
    attachOmniaListeners();
}
