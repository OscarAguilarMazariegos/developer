// Lógica Frontend para Tabla de Comisiones Matricial
function comisiones_acuerdos_index() {
    console.log('[Comisiones] Módulo matricial inicializado. Adjuntando listeners...');

    // Inicializar TomSelect en los Modales
    setTimeout(() => {
        if (typeof window.TomSelect !== 'undefined') {
            const configBasica = { create: false, sortField: { field: "text", direction: "asc" } };
            
            if (document.getElementById('nueva_aseguradora_input') && !document.getElementById('nueva_aseguradora_input').tomselect) {
                new window.TomSelect('#nueva_aseguradora_input', configBasica);
            }
            if (document.getElementById('eliminar_riesgo_input') && !document.getElementById('eliminar_riesgo_input').tomselect) {
                new window.TomSelect('#eliminar_riesgo_input', configBasica);
            }
            if (document.getElementById('eliminar_aseguradora_input') && !document.getElementById('eliminar_aseguradora_input').tomselect) {
                new window.TomSelect('#eliminar_aseguradora_input', configBasica);
            }
            
            // Riesgo con creación de tags (texto libre)
            if (document.getElementById('nuevo_riesgo_input') && !document.getElementById('nuevo_riesgo_input').tomselect) {
                new window.TomSelect('#nuevo_riesgo_input', {
                    create: true,
                    createOnBlur: true,
                    persist: false,
                    createFilter: function(input) { return input.length >= 2; },
                    render: {
                        option_create: function(data, escape) {
                            return '<div class="create">Crear riesgo <strong>' + escape(data.input.toUpperCase()) + '</strong>&hellip;</div>';
                        }
                    },
                    onOptionAdd: function(value, data) {
                        data.value = value.toUpperCase();
                        data.text = value.toUpperCase();
                    }
                });
            }
        }
    }, 500);

    // Buscador dinámico
    const buscador = document.getElementById('buscadorMatriz');
    if (buscador) {
        const nuevoBuscador = buscador.cloneNode(true);
        buscador.parentNode.replaceChild(nuevoBuscador, buscador);
        
        nuevoBuscador.addEventListener('keyup', function() {
            const term = this.value.toLowerCase();
            const rows = document.querySelectorAll('.matriz-row');
            
            rows.forEach(row => {
                const texts = Array.from(row.querySelectorAll('.searchable-text')).map(td => td.textContent.toLowerCase());
                const match = texts.some(text => text.includes(term));
                row.style.display = match ? '' : 'none';
            });
        });
    }

    // Navegación estilo Excel con Flechas
    const container = document.getElementById('matriz-comisiones');
    if (container) {
        container.addEventListener('keydown', function(e) {
            if (!e.target.classList.contains('input-comision')) return;

            const currentRow = parseInt(e.target.getAttribute('data-row'));
            const currentCol = parseInt(e.target.getAttribute('data-col'));
            
            let targetRow = currentRow;
            let targetCol = currentCol;

            switch(e.key) {
                case 'ArrowUp':
                    targetRow -= 1;
                    e.preventDefault();
                    break;
                case 'ArrowDown':
                    targetRow += 1;
                    e.preventDefault();
                    break;
                case 'ArrowLeft':
                    targetCol -= 1;
                    break;
                case 'ArrowRight':
                    targetCol += 1;
                    break;
                default:
                    return; // Otra tecla, ignoramos
            }

            const targetInput = document.querySelector(`.input-comision[data-row="${targetRow}"][data-col="${targetCol}"]`);
            if (targetInput) {
                targetInput.focus();
                targetInput.select();
            }
        });
    }
}

// Lógica para recopilar y enviar el JSON matricial al BulkWrite
window.guardarMatrizComisiones = function() {
    const inputs = document.querySelectorAll('.input-comision');
    const matrizPayload = [];

    inputs.forEach(input => {
        const val = input.value;
        const originalVal = input.getAttribute('data-original-value');
        
        // Solo mandamos si HUBO UN CAMBIO
        if (val !== originalVal) {
            matrizPayload.push({
                aseguradora_id: input.getAttribute('data-aseg'),
                riesgo: input.getAttribute('data-riesgo'),
                porcentaje: val === '' ? null : parseFloat(val) // null indica que debe borrarse logicamente
            });
        }
    });

    if (matrizPayload.length === 0) {
        window.showToast('Info', 'No hay cambios nuevos para guardar.', 'info');
        return;
    }

    window.callFormGenAPI('InsertComisionesAcuerdos', false, { matriz: matrizPayload, noSpinner: true })
        .then(res => {
            const msj = (res && res.mensaje) ? res.mensaje : 'Matriz guardada correctamente';
            if (typeof showToast === 'function') showToast(msj, 'success');
            else window.showToast && window.showToast(msj, 'success');
            
            setTimeout(() => window.callFormGenAPI('ListarComisionesAcuerdos'), 1000);
        })
        .catch(err => {
            const errMsj = err.message || 'Error al guardar';
            if (typeof showToast === 'function') showToast(errMsj, 'error');
            else window.showToast && window.showToast(errMsj, 'error');
        });
};

// Función para marcar visualmente una celda modificada (el guardado real se hará con el botón maestro)
window.autoGuardarCelda = function(input) {
    const val = input.value;
    const originalVal = input.getAttribute('data-original-value');
    
    // Si el valor vuelve a ser el original, quitamos la alerta visual
    if (val === originalVal) {
        input.style.backgroundColor = '';
        return;
    }
    
    // Marcar visualmente que hay un cambio pendiente de guardar (color amarillo claro)
    input.style.backgroundColor = '#fff3cd';
};

// Lógica para las 4 Acciones Maestras de la Matriz
window.accionMatriz = function(accion) {
    let payload = { noSpinner: true };
    let endpoint = '';
    let modalId = '';

    if (accion === 'agregarRiesgo') {
        const riesgo = document.getElementById('nuevo_riesgo_input').value;
        if (!riesgo) {
            if (typeof showToast === 'function') showToast('Debe ingresar el nombre del riesgo', 'error');
            return;
        }
        payload.riesgo = riesgo;
        endpoint = 'agregarRiesgo';
        modalId = '#modalAgregarRiesgo';
    } 
    else if (accion === 'agregarAseguradora') {
        const aseg = document.getElementById('nueva_aseguradora_input').value;
        if (!aseg) {
            if (typeof showToast === 'function') showToast('Debe seleccionar una aseguradora', 'error');
            return;
        }
        payload.aseguradora_id = aseg;
        endpoint = 'agregarAseguradora';
        modalId = '#modalAgregarAseguradora';
    }
    else if (accion === 'eliminarRiesgo') {
        const riesgo = document.getElementById('eliminar_riesgo_input').value;
        if (!riesgo) {
            if (typeof showToast === 'function') showToast('Debe seleccionar un riesgo', 'error');
            return;
        }
        payload.riesgo = riesgo;
        endpoint = 'eliminarRiesgo';
        modalId = '#modalEliminarRiesgo';
    }
    else if (accion === 'eliminarAseguradora') {
        const aseg = document.getElementById('eliminar_aseguradora_input').value;
        if (!aseg) {
            if (typeof showToast === 'function') showToast('Debe seleccionar una aseguradora', 'error');
            return;
        }
        payload.aseguradora_id = aseg;
        endpoint = 'eliminarAseguradora';
        modalId = '#modalEliminarAseguradora';
    }

    if (!endpoint) return;

    // Bloquear UI o mostrar spinner opcional
    window.callFormGenAPI(endpoint, false, payload)
        .then(res => {
            const modalEl = document.querySelector(modalId);
            if (modalEl) {
                const modalInst = bootstrap.Modal.getInstance(modalEl);
                if (modalInst) modalInst.hide();
                // Limpiar el backdrop manual si falla la animacion
                const backdrops = document.querySelectorAll('.modal-backdrop');
                backdrops.forEach(b => b.remove());
                document.body.classList.remove('modal-open');
                document.body.style.overflow = '';
                document.body.style.paddingRight = '';
            }
            
            const msj = (res && res.mensaje) ? res.mensaje : 'Acción completada con éxito';
            if (typeof showToast === 'function') showToast(msj, 'success');
            else window.showToast && window.showToast(msj, 'success');
            
            setTimeout(() => window.callFormGenAPI('ListarComisionesAcuerdos'), 1000);
        })
        .catch(err => {
            const errMsj = err.message || 'Ocurrió un error al procesar la solicitud';
            if (typeof showToast === 'function') showToast(errMsj, 'error');
            else window.showToast && window.showToast(errMsj, 'error');
        });
};

window.currentCeldaInput = null;

window.abrirOpcionesCelda = function(input) {
    window.currentCeldaInput = input;
    const riesgo = input.getAttribute('data-riesgo');
    document.getElementById('opcionesCeldaRiesgoTitulo').innerText = 'Riesgo: ' + riesgo;
    
    const modalEl = document.getElementById('modalOpcionesCelda');
    if (modalEl) {
        const modal = bootstrap.Modal.getOrCreateInstance(modalEl);
        modal.show();
    }
};

window.abrirHistoricoDesdeOpciones = function() {
    // Cerrar modal actual
    const modalOpcionesEl = document.getElementById('modalOpcionesCelda');
    if (modalOpcionesEl) {
        const modalOpciones = bootstrap.Modal.getInstance(modalOpcionesEl);
        if (modalOpciones) modalOpciones.hide();
    }
    
    // Llamar a la logica de historico original pero con el input actual
    if (window.currentCeldaInput) {
        window.mostrarHistorico(window.currentCeldaInput);
    }
};

// Mostrar historial de modificaciones en el modal
window.mostrarHistorico = function(input) {
    const asegNombre = input.getAttribute('data-aseg-nombre');
    const riesgo = input.getAttribute('data-riesgo');
    const historicoStr = input.getAttribute('data-historico');
    
    document.getElementById('historico_subtitulo').innerHTML = `Aseguradora: <span class="text-primary">${asegNombre}</span><br>Riesgo: <span class="text-primary">${riesgo}</span>`;
    
    let historico = [];
    try {
        if (historicoStr) {
            historico = JSON.parse(decodeURIComponent(historicoStr));
        }
    } catch (e) {
        console.error('Error parseando historial:', e);
    }
    
    const container = document.getElementById('historico_contenido');
    
    if (!historico || historico.length === 0) {
        container.innerHTML = `<div class="alert alert-secondary text-center">No hay modificaciones registradas para esta celda.</div>`;
    } else {
        // Ordenar del más reciente al más antiguo
        historico.sort((a, b) => new Date(b.fecha) - new Date(a.fecha));
        
        let html = '';
        historico.forEach(h => {
            const valAnt = h.valor_anterior !== null ? h.valor_anterior + '%' : 'N/A';
            const valNue = h.valor_nuevo !== null ? h.valor_nuevo + '%' : 'N/A';
            const fechaStr = new Date(h.fecha).toLocaleString();
            
            html += `
                <div class="card mb-2 border-info shadow-sm">
                    <div class="card-body p-2" style="font-size: 0.85rem;">
                        <div class="d-flex justify-content-between mb-1">
                            <strong><i class="ti ti-calendar"></i> ${fechaStr}</strong>
                            <span class="badge bg-light text-dark border"><i class="ti ti-user"></i> ${h.usuario || 'SISTEMA'}</span>
                        </div>
                        <div class="d-flex justify-content-between align-items-center">
                            <span class="text-danger fw-bold"><i class="ti ti-arrow-down-right"></i> Anterior: ${valAnt}</span>
                            <i class="ti ti-arrow-right text-muted"></i>
                            <span class="text-success fw-bold"><i class="ti ti-arrow-up-right"></i> Nuevo: ${valNue}</span>
                        </div>
                    </div>
                </div>
            `;
        });
        container.innerHTML = html;
    }
    
    const modalEl = document.getElementById('modalHistorico');
    if (modalEl) {
        const modal = bootstrap.Modal.getOrCreateInstance(modalEl);
        modal.show();
    }
};

// ==========================================
// LÓGICA DEL MINI-CRUD DE COBERTURAS
// ==========================================

window.abrirConfigurarCoberturas = function() {
    const modalOpcionesEl = document.getElementById('modalOpcionesCelda');
    if (modalOpcionesEl) {
        const modalOpciones = bootstrap.Modal.getInstance(modalOpcionesEl);
        if (modalOpciones) modalOpciones.hide();
    }
    
    const riesgo = window.currentCeldaInput.getAttribute('data-riesgo');
    document.getElementById('tituloCoberturasRiesgo').innerText = riesgo;
    
    // Cargar data via AJAX
    cargarCoberturasDelRiesgo(riesgo);
    
    const modalEl = document.getElementById('modalCoberturasRiesgo');
    if (modalEl) {
        const modal = bootstrap.Modal.getOrCreateInstance(modalEl);
        modal.show();
    }
};

window.estadoPaginacionCoberturas = {
    datosOriginales: [],
    datos: [],
    paginaActual: 1,
    porPagina: 8
};

window.filtrarCoberturasVinculadas = function(termino) {
    const term = termino.toLowerCase().trim();
    if (term === '') {
        window.estadoPaginacionCoberturas.datos = [...window.estadoPaginacionCoberturas.datosOriginales];
    } else {
        window.estadoPaginacionCoberturas.datos = window.estadoPaginacionCoberturas.datosOriginales.filter(c => {
            return (c.codigo && c.codigo.toLowerCase().includes(term)) || 
                   (c.descripcion && c.descripcion.toLowerCase().includes(term));
        });
    }
    window.estadoPaginacionCoberturas.paginaActual = 1;
    window.renderizarTablaCoberturas();
};

window.getLatestElement = function(id) {
    const els = document.querySelectorAll('#' + id);
    return els.length > 0 ? els[els.length - 1] : null;
};

window.renderizarTablaCoberturas = function() {
    const estado = window.estadoPaginacionCoberturas;
    const tbody = window.getLatestElement('tbodyCoberturasVinculadas');
    if (!tbody) return; // Si el modal ya no existe en el DOM (el usuario cambió de vista), abortar renderizado.
    
    const footer = window.getLatestElement('footerCoberturasVinculadas');
    const textoPag = window.getLatestElement('paginacionTextoVinculadas');
    const controlesPag = window.getLatestElement('paginacionControlesVinculadas');
    
    let html = '';
    const total = estado.datos.length;
    
    if (total === 0) {
        html = '<tr><td colspan="4" class="text-center text-muted py-4">No hay coberturas vinculadas a este riesgo.</td></tr>';
        if(footer) footer.setAttribute('style', 'display: none !important;');
    } else {
        if(footer) footer.setAttribute('style', 'display: flex !important;');
        
        const totalPaginas = Math.ceil(total / estado.porPagina);
        if (estado.paginaActual > totalPaginas) estado.paginaActual = totalPaginas;
        if (estado.paginaActual < 1) estado.paginaActual = 1;
        
        const startIdx = (estado.paginaActual - 1) * estado.porPagina;
        const endIdx = Math.min(startIdx + estado.porPagina, total);
        
        const currentData = estado.datos.slice(startIdx, endIdx);
        
        currentData.forEach(c => {
            html += `<tr>
                <td class="text-start ps-3 fw-bold">${c.codigo}</td>
                <td class="text-start">${c.descripcion}</td>
                <td>
                    <button class="btn btn-sm btn-outline-danger" onclick="desvincularCobertura('${c._id}')" title="Desvincular Riesgo">
                        <i class="ti ti-trash"></i>
                    </button>
                </td>
            </tr>`;
        });
        
        if (textoPag) {
            textoPag.innerHTML = `Mostrando <strong>${startIdx + 1}</strong> a <strong>${endIdx}</strong> de <strong>${total}</strong> registros`;
        }
        
        if (controlesPag) {
            let controles = '<ul class="pagination m-0 ms-auto">';
            
            controles += `<li class="page-item ${estado.paginaActual === 1 ? 'disabled' : ''}">
                <a class="page-link" href="#" onclick="cambiarPaginaCoberturas(${estado.paginaActual - 1}); return false;" tabindex="-1">
                    <i class="ti ti-chevron-left"></i>
                </a>
            </li>`;
            
            let startPage = Math.max(1, estado.paginaActual - 1);
            let endPage = Math.min(totalPaginas, estado.paginaActual + 1);

            if (estado.paginaActual === 1 && totalPaginas >= 3) endPage = 3;
            if (estado.paginaActual === totalPaginas && totalPaginas >= 3) startPage = totalPaginas - 2;

            for (let i = startPage; i <= endPage; i++) {
                controles += `<li class="page-item ${i === estado.paginaActual ? 'active' : ''}">
                    <a class="page-link" href="#" onclick="cambiarPaginaCoberturas(${i}); return false;">${i}</a>
                </li>`;
            }
            
            controles += `<li class="page-item ${estado.paginaActual === totalPaginas ? 'disabled' : ''}">
                <a class="page-link" href="#" onclick="cambiarPaginaCoberturas(${estado.paginaActual + 1}); return false;">
                    <i class="ti ti-chevron-right"></i>
                </a>
            </li></ul>`;
            
            controlesPag.innerHTML = controles;
        }
    }
    
    tbody.innerHTML = html;
};

window.cambiarPaginaCoberturas = function(nuevaPagina) {
    window.estadoPaginacionCoberturas.paginaActual = nuevaPagina;
    window.renderizarTablaCoberturas();
};

function cargarCoberturasDelRiesgo(riesgo) {
    window.callFormGenAPI('ListarCoberturasPorRiesgo', false, { riesgo: riesgo, noSpinner: true })
        .then(res => {
            // Guardar en estado global y renderizar
            window.estadoPaginacionCoberturas.datosOriginales = (res && res.vinculadas) ? res.vinculadas : [];
            window.estadoPaginacionCoberturas.datos = [...window.estadoPaginacionCoberturas.datosOriginales];
            window.estadoPaginacionCoberturas.paginaActual = 1;
            
            const buscador = window.getLatestElement('buscadorCoberturasVinculadas');
            if (buscador) buscador.value = '';
            
            window.renderizarTablaCoberturas();
            
            // Llenar TomSelect y reinicializar de forma segura
            let selectHtml = '<option value="">-- Buscar Cobertura (Escriba para filtrar) --</option>';
            if (res && res.disponibles) {
                res.disponibles.forEach(c => {
                    selectHtml += `<option value="${c._id}">${c.codigo} - ${c.descripcion}</option>`;
                });
            }
            
            const selectEl = window.getLatestElement('selectNuevaCobertura');
            if (selectEl) {
                if (selectEl.tomselect) {
                    selectEl.tomselect.destroy();
                }
                selectEl.innerHTML = selectHtml;
                
                if (typeof window.TomSelect !== 'undefined') {
                    new window.TomSelect(selectEl, {
                        create: false,
                        sortField: { field: "text", direction: "asc" }
                    });
                }
            }
        })
        .catch(err => {
            console.error('Error cargando coberturas', err);
            const errMsj = err.message || 'Error cargando coberturas';
            if (typeof showToast === 'function') showToast(errMsj, 'error');
            else window.showToast && window.showToast(errMsj, 'error');
        });
}

window.vincularCobertura = function() {
    const riesgo = window.currentCeldaInput.getAttribute('data-riesgo');
    let cobId = document.getElementById('selectNuevaCobertura').value;
    
    // Support TomSelect
    const selectEl = window.getLatestElement('selectNuevaCobertura');
    if (!cobId && selectEl && selectEl.tomselect) {
        cobId = selectEl.tomselect.getValue();
    }
    
    if (!cobId) {
        if (typeof showToast === 'function') showToast('Seleccione una cobertura para vincular', 'warning');
        return;
    }
    
    window.callFormGenAPI('VincularCoberturaRiesgo', false, { coberturaId: cobId, riesgo: riesgo, noSpinner: true })
        .then(res => {
            const msj = (res && res.mensaje) ? res.mensaje : 'Cobertura vinculada';
            if (typeof showToast === 'function') showToast(msj, 'success');
            
            // Recargar tabla
            cargarCoberturasDelRiesgo(riesgo);
        })
        .catch(err => {
            const errMsj = err.message || 'Error vinculando cobertura';
            if (typeof showToast === 'function') showToast(errMsj, 'error');
        });
};

window.desvincularCobertura = function(cobId) {
    if (!confirm('¿Está seguro de desvincular esta cobertura? El cambio se reflejará inmediatamente en el Maestro de Coberturas.')) return;
    
    const riesgo = window.currentCeldaInput.getAttribute('data-riesgo');
    
    window.callFormGenAPI('DesvincularCoberturaRiesgo', false, { coberturaId: cobId, noSpinner: true })
        .then(res => {
            const msj = (res && res.mensaje) ? res.mensaje : 'Cobertura desvinculada';
            if (typeof showToast === 'function') showToast(msj, 'success');
            
            // Recargar tabla
            cargarCoberturasDelRiesgo(riesgo);
        })
        .catch(err => {
            const errMsj = err.message || 'Error desvinculando cobertura';
            if (typeof showToast === 'function') showToast(errMsj, 'error');
        });
};

// Registro obligatorio en el scope global de Omnia
window.comisiones_acuerdos_index = comisiones_acuerdos_index;
