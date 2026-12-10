/**
 * frontend/src/js/forms/crossSelling.js
 * Lógica del Módulo de Oportunidades de Cross-Selling & Seguimiento Comercial con IA - Omnia 2026
 */

/**
 * Helper seguro para llamadas a la API de Cross-Selling.
 * No sobrescribe main-content y devuelve directamente el objeto retornado por el backend.
 */
async function callCrossSellingAPI(metodo, datos = {}) {
    if (typeof window.callSecureAPI === 'function') {
        return await window.callSecureAPI(metodo, datos);
    }
    const token = localStorage.getItem('consultores_token') || sessionStorage.getItem('consultores_token');
    const response = await fetch('/api', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, metodo, datos })
    });
    const json = await response.json();
    if (!response.ok) throw new Error(json.message || `Error HTTP ${response.status}`);
    return json.data !== undefined ? json.data : json;
}

function crossSelling_index() {
    console.log('[crossSelling_index] Módulo de Cross-Selling & Seguimiento inicializado.');

    const searchInput = document.getElementById('filtro-cross-search');
    if (searchInput) {
        searchInput.addEventListener('keypress', function (e) {
            if (e.key === 'Enter') {
                e.preventDefault();
                window.aplicarFiltrosCrossSelling();
            }
        });
    }

    ['filtro-cross-tipo', 'filtro-cross-prioridad', 'filtro-cross-estado', 'filtro-cross-seguimiento'].forEach(id => {
        const el = document.getElementById(id);
        if (el) {
            el.addEventListener('change', () => window.aplicarFiltrosCrossSelling());
        }
    });
}

// 1. FILTRADO
window.aplicarFiltrosCrossSelling = function () {
    const search = document.getElementById('filtro-cross-search')?.value || '';
    const tipoPersona = document.getElementById('filtro-cross-tipo')?.value || '';
    const prioridad = document.getElementById('filtro-cross-prioridad')?.value || '';
    const estadoGestion = document.getElementById('filtro-cross-estado')?.value || '';
    const filtroSeguimiento = document.getElementById('filtro-cross-seguimiento')?.value || '';

    if (typeof window.callFormGenAPI === 'function') {
        window.callFormGenAPI('ListarCrossSelling', false, { search, tipoPersona, prioridad, estadoGestion, filtroSeguimiento });
    } else {
        console.error('callFormGenAPI no está disponible globalmente.');
    }
};

window.limpiarFiltrosCrossSelling = function () {
    ['filtro-cross-search', 'filtro-cross-tipo', 'filtro-cross-prioridad', 'filtro-cross-estado', 'filtro-cross-seguimiento'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = '';
    });

    if (typeof window.callFormGenAPI === 'function') {
        window.callFormGenAPI('ListarCrossSelling', false, {});
    }
};

const DICCIONARIO_SEGUROS_FRONT = {
    'BBB': {
        paraQueSirve: 'Protege a la institución ante pérdidas financieras provocadas por actos fraudulentos o deshonestos de colaboradores, falsificación y delitos electrónicos o de computación.',
        coberturasTipicas: ['Fidelidad Bancaria', 'Crimen Electrónico y de Computación', 'Falsificación de Documentos', 'Pérdida en Tránsito']
    },
    'BANKERS': {
        paraQueSirve: 'Protege a la institución ante pérdidas financieras provocadas por actos fraudulentos o deshonestos de colaboradores, falsificación y delitos electrónicos o de computación.',
        coberturasTipicas: ['Fidelidad Bancaria', 'Crimen Electrónico y de Computación', 'Falsificación de Documentos', 'Pérdida en Tránsito']
    },
    'CYBER': {
        paraQueSirve: 'Ampara a la organización ante ciberataques, extorsión digital (ransomware), fuga o secuestro de datos, costos forenses y responsabilidad legal por filtración de información sensible.',
        coberturasTipicas: ['Respuesta a Incidentes Cibernéticos', 'Restitución de Datos', 'Extorsión Cibernética (Ransomware)', 'Responsabilidad por Privacidad y Datos']
    },
    'DINERO Y VALORES': {
        paraQueSirve: 'Respalda las pérdidas de dinero en efectivo, cheques y documentos valorados ocasionadas por robo, asalto o destrucción dentro de las instalaciones y durante su traslado.',
        coberturasTipicas: ['Dinero en Caja Fuerte y Mostrador', 'Dinero en Tránsito / Remesas', 'Destrucción Accidental']
    },
    'VIDA': {
        paraQueSirve: 'Otorga respaldo económico vital a las familias y beneficiarios de los colaboradores ante fallecimiento o incapacidad permanente.',
        coberturasTipicas: ['Muerte Natural', 'Muerte y Desmembramiento Accidental', 'Incapacidad Total y Permanente', 'Anticipo Funerario']
    },
    'GASTOS MEDICOS': {
        paraQueSirve: 'Cubre la atención de emergencias médicas, cirugías, hospitalizaciones y consultas para proteger la salud y economía de los colaboradores.',
        coberturasTipicas: ['Hospitalización y Cirugía', 'Cuarto y Alimento', 'Máximo Vitalicio', 'Medicamentos y Consultas']
    },
    'MEDICO': {
        paraQueSirve: 'Cubre la atención de emergencias médicas, cirugías, hospitalizaciones y consultas para proteger la salud y economía de los colaboradores.',
        coberturasTipicas: ['Hospitalización y Cirugía', 'Cuarto y Alimento', 'Máximo Vitalicio', 'Medicamentos y Consultas']
    },
    'RESPONSABILIDAD CIVIL': {
        paraQueSirve: 'Protege el patrimonio de la empresa frente a reclamaciones de terceros por daños materiales o corporales derivados de sus operaciones cotidianas.',
        coberturasTipicas: ['RC Operaciones y Predios', 'RC Productos', 'Gastos de Defensa Jurídica']
    },
    'INCENDIO': {
        paraQueSirve: 'Cubre edificaciones, inventarios y maquinaria contra daños materiales directos causados por fuego, rayo, terremoto, inundación y fenómenos naturales.',
        coberturasTipicas: ['Incendio y Rayo', 'Terremoto y Fenómenos Naturales', 'Inundación', 'Remoción de Escombros']
    },
    'TODO RIESGO': {
        paraQueSirve: 'Protege las instalaciones físicas y activos contra cualquier evento accidental súbito e imprevisto que cause daño material a la propiedad.',
        coberturasTipicas: ['Daños Materiales Súbitos', 'Pérdida Consecuencial / Lucro Cesante', 'Remoción de Escombros']
    },
    'TRANSPORTE': {
        paraQueSirve: 'Ampara mercancías, materias primas y productos terminados durante su traslado nacional o internacional vía terrestre, marítima o aérea.',
        coberturasTipicas: ['Accidente del Medio de Transporte', 'Robo Total / Asalto', 'Avería Particular']
    },
    'FLOTILLA': {
        paraQueSirve: 'Garantiza la operatividad continua del parque vehicular empresarial ante accidentes, daños a terceros y robo.',
        coberturasTipicas: ['Daños Propios / Colisión', 'Robo Total', 'Responsabilidad Civil por Daños a Terceros', 'Asistencia Vial']
    },
    'AUTO': {
        paraQueSirve: 'Garantiza la protección y operatividad vehicular ante accidentes, daños a terceros y robo.',
        coberturasTipicas: ['Daños Propios / Colisión', 'Robo Total', 'Responsabilidad Civil por Daños a Terceros', 'Asistencia Vial']
    },
    'DIRECTORES': {
        paraQueSirve: 'Blindaje patrimonial personal para directores y gerentes ante demandas de accionistas, reguladores o terceros por decisiones de gestión.',
        coberturasTipicas: ['Responsabilidad de Administradores (D&O)', 'Gastos de Representación Legal', 'Fianzas Civiles']
    },
    'D&O': {
        paraQueSirve: 'Blindaje patrimonial personal para directores y gerentes ante demandas de accionistas, reguladores o terceros por decisiones de gestión.',
        coberturasTipicas: ['Responsabilidad de Administradores (D&O)', 'Gastos de Representación Legal', 'Fianzas Civiles']
    },
    'FIDELIDAD': {
        paraQueSirve: 'Indemniza a la empresa por la sustracción o desvío de fondos y bienes cometidos fraudulentamente por empleados de confianza.',
        coberturasTipicas: ['Apropiación Indebida', 'Fraude Interno', 'Falsificación']
    }
};

function resolverExplicacionYCoberturasFrontend(r) {
    if (r.paraQueSirve && Array.isArray(r.coberturas) && r.coberturas.length > 0) {
        return { paraQueSirve: r.paraQueSirve, coberturas: r.coberturas };
    }
    const txt = ((r.nombreProducto || '') + ' ' + (r.area || '')).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
    for (const [clave, data] of Object.entries(DICCIONARIO_SEGUROS_FRONT)) {
        if (txt.includes(clave.toUpperCase())) {
            return {
                paraQueSirve: r.paraQueSirve || data.paraQueSirve,
                coberturas: (Array.isArray(r.coberturas) && r.coberturas.length > 0) ? r.coberturas : data.coberturasTipicas
            };
        }
    }
    return {
        paraQueSirve: r.paraQueSirve || r.beneficioCliente || 'Respaldo integral para la continuidad operativa de la empresa.',
        coberturas: (Array.isArray(r.coberturas) && r.coberturas.length > 0) ? r.coberturas : ['Protección Patrimonial', 'Asistencia Técnica']
    };
}

/**
 * Construye el mensaje introductorio y personalizado del asesor,
 * invitando al cliente a revisar las tarjetas visuales de las soluciones recomendadas.
 */
function construirMensajePropuesta(item, seleccionVal = 'TODAS') {
    const recoms = item.recomendaciones || [];
    if (!recoms.length) return '';

    if (seleccionVal === 'TODAS') {
        const nombresProds = recoms.map(r => r.nombreProducto).join(', ');
        return `Estimado(a) ${item.nombreCliente}:\n\nComo parte de nuestra auditoría técnica de pólizas activas en Omnia Correduría de Seguros, hemos estructurado la siguiente propuesta de blindaje integral para su empresa.\n\nA continuación le compartimos el detalle de las ${recoms.length} soluciones estratégicas prioritarias recomendadas (${nombresProds}), detallando las coberturas de cada plan y los beneficios para su protección patrimonial.\n\nPonemos a su disposición estudios comparativos de las principales aseguradoras del país con condiciones y tarifas preferenciales. Quedo a su disposición para coordinar una breve llamada de revisión técnica.`;
    } else {
        const rec = recoms.find(r => 
            (r.productoId && r.productoId.toString() === seleccionVal) || 
            (r._id && r._id.toString() === seleccionVal)
        ) || recoms[0];

        const nom = rec.nombreProducto;
        return `Estimado(a) ${item.nombreCliente}:\n\nComo parte de nuestra auditoría técnica en Omnia Correduría de Seguros, ponemos a su consideración la propuesta de cobertura especializada para ${nom}.\n\nA continuación encontrará el detalle técnico del plan, sus coberturas principales y las ventajas patrimoniales que aporta a su tranquilidad y continuidad operativa.\n\nPonemos a su disposición estudios comparativos con las mejores condiciones del mercado. Quedo a su disposición para coordinar una breve llamada o reunión técnica.`;
    }
}

// 2. MODAL INTEGRADO CON TABS: WHATSAPP, EMAIL Y SEGUIMIENTO
window.abrirModalDetalle = function (clienteIdOrRaw) {
    try {
        let item = null;

        // 1. Si se pasa el clienteId (ObjectId de 24 caracteres hex)
        if (typeof clienteIdOrRaw === 'string' && clienteIdOrRaw.length < 50 && !clienteIdOrRaw.startsWith('{') && !clienteIdOrRaw.startsWith('%')) {
            const dataEl = document.getElementById('cross-selling-items-json');
            if (dataEl) {
                try {
                    const items = JSON.parse(dataEl.textContent || '[]');
                    item = items.find(i => 
                        (i.clienteId && i.clienteId.toString() === clienteIdOrRaw) || 
                        (i._id && i._id.toString() === clienteIdOrRaw)
                    );
                } catch (pe) {
                    console.error('Error parseando cross-selling-items-json:', pe);
                }
            }
        }

        // 2. Fallback si se pasa el payload codificado en URI
        if (!item && typeof clienteIdOrRaw === 'string') {
            try {
                item = JSON.parse(decodeURIComponent(clienteIdOrRaw));
            } catch (de) {
                console.error('Error decodificando clienteIdOrRaw:', de);
            }
        }

        if (!item) {
            alert('No se encontró el registro del cliente seleccionado.');
            return;
        }

        // Enriquecer recomendaciones con coberturas del catálogo y explicación funcional
        if (item.recomendaciones && Array.isArray(item.recomendaciones)) {
            item.recomendaciones = item.recomendaciones.map(r => {
                const info = resolverExplicacionYCoberturasFrontend(r);
                return {
                    ...r,
                    paraQueSirve: r.paraQueSirve || info.paraQueSirve,
                    coberturas: (Array.isArray(r.coberturas) && r.coberturas.length > 0) ? r.coberturas : info.coberturas
                };
            });
        }

        const modalBody = document.getElementById('modal-speech-body');
        if (!modalBody) return;

        // --- TAB 1: CARDS DE RECOMENDACIONES Y WHATSAPP ---
        let cardsHtml = '';
        let optionsProductosSelect = '';
        const totalRecoms = (item.recomendaciones || []).length;
        const esMultiRecom = totalRecoms > 1;

        if (esMultiRecom) {
            optionsProductosSelect += `<option value="TODAS" selected>⭐ Propuesta Integral (Ofertar los ${totalRecoms} seguros de una sola vez)</option>`;
        }

        (item.recomendaciones || []).forEach((r, idx) => {
            const idText = 'wa-text-' + idx + '-' + Math.random().toString(36).substring(7);
            const prioBadge = r.prioridad === 'ALTA' 
                ? '<span class="badge bg-danger text-white fs-6 px-2 py-1">ALTA PRIORIDAD</span>' 
                : '<span class="badge bg-warning text-dark fs-6 px-2 py-1">' + (r.prioridad || 'MEDIA') + ' PRIORIDAD</span>';

            const isSelected = (!esMultiRecom && idx === 0) ? 'selected' : '';
            optionsProductosSelect += `<option value="${r.productoId || r._id || idx}" data-nombre="${r.nombreProducto}" ${isSelected}>Solo: ${r.nombreProducto} (${r.area || 'Seguro'})</option>`;

            cardsHtml += `
                <div class="card border mb-3 shadow-sm rounded-3">
                    <div class="card-header bg-light py-2 d-flex justify-content-between align-items-center">
                        <h4 class="card-title text-dark mb-0">
                            <span class="badge bg-indigo-lt me-2">${r.area || 'Seguro'}</span>
                            <b>${r.nombreProducto}</b>
                        </h4>
                        ${prioBadge}
                    </div>
                    <div class="card-body">
                        <div class="mb-2 p-2 rounded bg-blue-lt border border-blue">
                            <strong class="text-primary"><i class="ti ti-bulb me-1"></i> ¿Para qué sirve este seguro?:</strong>
                            <p class="text-dark small mt-1 mb-0">${r.paraQueSirve || r.beneficioCliente || 'Protección y respaldo ante contingencias operativas.'}</p>
                        </div>
                        ${(Array.isArray(r.coberturas) && r.coberturas.length > 0) ? `
                        <div class="mb-3">
                            <strong class="text-dark small d-block mb-1"><i class="ti ti-list-check me-1 text-indigo"></i> Coberturas Asociadas en Catálogo (${r.nombrePlan || 'Plan'}):</strong>
                            <div class="d-flex flex-wrap gap-1">
                                ${r.coberturas.map(c => `<span class="badge bg-white border text-dark">${c}</span>`).join('')}
                            </div>
                        </div>` : ''}
                        <div class="mb-2">
                            <strong class="text-danger"><i class="ti ti-shield-alert me-1"></i> Brecha de Cobertura Detectada:</strong>
                            <p class="text-secondary mt-1 mb-0">${r.brechaDetectada || 'Sin detalle de riesgo.'}</p>
                        </div>
                        <div class="mb-3">
                            <strong class="text-success"><i class="ti ti-star me-1"></i> Beneficio Tangible para el Cliente:</strong>
                            <p class="text-secondary mt-1 mb-0">${r.beneficioCliente || 'Sin detalle de beneficio.'}</p>
                        </div>

                        <!-- Pitch Comercial Asesor -->
                        <div class="p-3 rounded-2 mb-3 bg-light border border-info border-start-3">
                            <strong class="text-indigo d-block mb-1">
                                <i class="ti ti-headset me-1"></i> Argumentario Comercial Sugerido para el Asesor:
                            </strong>
                            <div class="text-dark fst-italic">"${r.pitchComercial || 'No especificado.'}"</div>
                        </div>

                        <!-- Mensaje de WhatsApp Directo -->
                        <div class="p-3 rounded-2 border border-success bg-green-lt">
                            <div class="d-flex justify-content-between align-items-center mb-2">
                                <strong class="text-success fs-5">
                                    <i class="ti ti-brand-whatsapp me-1"></i> Mensaje de WhatsApp Personalizado:
                                </strong>
                                <button type="button" class="btn btn-sm btn-success shadow-sm" onclick="window.copiarAlPortapapeles('${idText}')">
                                    <i class="ti ti-copy me-1"></i> Copiar Mensaje
                                </button>
                            </div>
                            <div id="${idText}" class="p-2 bg-white rounded border text-dark font-monospace small" style="white-space: pre-wrap;">${r.icebreakerWhatsApp || ''}</div>
                        </div>
                    </div>
                </div>
            `;
        });

        // --- TAB 3: TIMELINE DE BITÁCORA ---
        const interacciones = (item.historialInteracciones || []).slice().reverse();
        let timelineHtml = '';

        if (interacciones.length === 0) {
            timelineHtml = `
                <div class="text-center py-4 text-muted">
                    <i class="ti ti-clock-pause fs-1 d-block mb-2"></i>
                    Aún no se han registrado contactos o correos con este cliente.
                </div>
            `;
        } else {
            timelineHtml = '<ul class="list list-timeline list-timeline-simple my-2">';
            interacciones.forEach(it => {
                let badgeColor = 'bg-primary';
                let iconClass = 'ti-mail';
                if (it.tipo === 'LLAMADA_TELEFONICA') { badgeColor = 'bg-warning'; iconClass = 'ti-phone'; }
                else if (it.tipo === 'WHATSAPP') { badgeColor = 'bg-success'; iconClass = 'ti-brand-whatsapp'; }
                else if (it.tipo === 'REUNION') { badgeColor = 'bg-purple'; iconClass = 'ti-calendar-event'; }
                else if (it.tipo === 'NOTA_INTERNA') { badgeColor = 'bg-secondary'; iconClass = 'ti-notes'; }

                const fechaStr = new Date(it.fecha).toLocaleString('es-GT');
                timelineHtml += `
                    <li>
                        <div class="list-timeline-icon ${badgeColor}">
                            <i class="ti ${iconClass} text-white"></i>
                        </div>
                        <div class="list-timeline-content">
                            <div class="list-timeline-time text-muted text-xs">${fechaStr}</div>
                            <p class="list-timeline-title fw-bold text-dark mb-0">
                                ${it.tipo.replace('_', ' ')}: <span class="badge bg-light text-dark">${it.resultado || 'REGISTRADO'}</span>
                                ${it.nombreProducto ? `<span class="text-primary ms-1">(${it.nombreProducto})</span>` : ''}
                            </p>
                            <p class="text-secondary small mt-1 mb-1">${it.comentario || it.asunto || 'Sin observaciones adicionales.'}</p>
                            ${it.destinatarioEmail ? `<small class="text-muted font-monospace">✉️ Destino: ${it.destinatarioEmail}</small>` : ''}
                            ${it.fechaProximaAccion ? `<div class="badge bg-azure-lt text-azure mt-1"><i class="ti ti-bell me-1"></i>Seguimiento: ${new Date(it.fechaProximaAccion).toLocaleDateString('es-GT')} - ${it.recordatorioProximaAccion || ''}</div>` : ''}
                        </div>
                    </li>
                `;
            });
            timelineHtml += '</ul>';
        }

        // Email por defecto y sugerido
        const emailDefecto = item.emailContacto || '';
        const asesorTelDefecto = item.telefonoContacto || '+502 2200-0000';
        const nombresTodosProds = (item.recomendaciones || []).map(r => r.nombreProducto).join(', ');
        const primerProdNombre = item.recomendaciones?.[0]?.nombreProducto || 'Seguro';

        let asuntoSugerido = '';
        let mensajeAsesorInicial = '';

        if (esMultiRecom) {
            asuntoSugerido = `Propuesta Integral: Coberturas Estratégicas para ${item.nombreCliente} - Omnia Seguros`;
            mensajeAsesorInicial = construirMensajePropuesta(item, 'TODAS');
        } else {
            asuntoSugerido = `Propuesta Estratégica: ${primerProdNombre} para ${item.nombreCliente} - Omnia Seguros`;
            mensajeAsesorInicial = construirMensajePropuesta(item, item.recomendaciones?.[0]?.productoId || 'TODAS');
        }

        // Renderizado con Nav-Tabs de Tabler
        modalBody.innerHTML = `
            <!-- ENCABEZADO CLIENTE -->
            <div class="bg-indigo-lt p-4 border-bottom">
                <div class="row align-items-center">
                    <div class="col">
                        <div class="d-flex align-items-center gap-2 mb-1">
                            <h2 class="text-dark fw-bold mb-0">${item.nombreCliente}</h2>
                            <span class="badge bg-indigo text-white">${item.tipoPersona}</span>
                            <span class="badge bg-success text-white">${item.scoreOportunidadGlobal}% Oportunidad</span>
                        </div>
                        <p class="text-secondary mb-0">${item.resumenDiagnostico || 'Diagnóstico de Cross-Selling Omnia.'}</p>
                    </div>
                </div>
            </div>

            <!-- NAVEGACIÓN POR PESTAÑAS -->
            <div class="card-header bg-white border-bottom">
                <ul class="nav nav-tabs card-header-tabs" data-bs-toggle="tabs" role="tablist">
                    <li class="nav-item" role="presentation">
                        <a href="#tab-speech" class="nav-link active" data-bs-toggle="tab" aria-selected="true" role="tab">
                            <i class="ti ti-brand-whatsapp text-success me-1"></i> 1. WhatsApp & Speech
                        </a>
                    </li>
                    <li class="nav-item" role="presentation">
                        <a href="#tab-email" class="nav-link" data-bs-toggle="tab" aria-selected="false" role="tab">
                            <i class="ti ti-mail text-primary me-1"></i> 2. Enviar Propuesta por Correo
                        </a>
                    </li>
                    <li class="nav-item" role="presentation">
                        <a href="#tab-seguimiento" class="nav-link" data-bs-toggle="tab" aria-selected="false" role="tab">
                            <i class="ti ti-history text-warning me-1"></i> 3. Bitácora & Seguimiento (${interacciones.length})
                        </a>
                    </li>
                </ul>
            </div>

            <div class="tab-content p-4">
                <!-- TAB 1: WHATSAPP Y SPEECH -->
                <div class="tab-pane active show" id="tab-speech" role="tabpanel">
                    ${cardsHtml || '<div class="alert alert-info">No hay sugerencias detalladas para este cliente.</div>'}
                </div>

                <!-- TAB 2: ENVÍO DE CORREO Y VISTA PREVIA EN VIVO -->
                <div class="tab-pane" id="tab-email" role="tabpanel">
                    <div class="row g-4">
                        <!-- COLUMNA IZQUIERDA: CONFIGURACIÓN Y MENSAJE DEL ASESOR -->
                        <div class="col-lg-5 border-end pe-lg-3">
                            <div class="d-flex align-items-center gap-2 mb-3">
                                <span class="avatar bg-blue-lt text-blue"><i class="ti ti-mail-fast fs-2"></i></span>
                                <div>
                                    <h4 class="text-dark fw-bold mb-0">Parámetros de la Propuesta</h4>
                                    <small class="text-muted">Personalice destinatario, coberturas y mensaje.</small>
                                </div>
                            </div>

                            <form id="form-cross-email-${item.clienteId}" onsubmit="event.preventDefault(); window.enviarEmailPropuesta('${item.clienteId}');">
                                <div class="row g-3">
                                    <div class="col-12">
                                        <label class="form-label required fw-bold">
                                            <i class="ti ti-shield-check text-primary me-1"></i> Cobertura(s) a Ofertar
                                        </label>
                                        <select id="email-producto-select-${item.clienteId}" class="form-select" onchange="window.cambiarProductoPropuesta('${item.clienteId}')" required>
                                            ${optionsProductosSelect}
                                        </select>
                                        <div class="text-muted text-xs mt-1">Oferte todos los seguros a la vez o elija uno específico.</div>
                                    </div>
                                    <div class="col-12">
                                        <label class="form-label required fw-bold">
                                            <i class="ti ti-at text-info me-1"></i> Correo Electrónico Destino
                                        </label>
                                        <div class="input-icon">
                                            <span class="input-icon-addon"><i class="ti ti-at"></i></span>
                                            <input type="email" id="email-destino-${item.clienteId}" class="form-control" placeholder="ejemplo@empresa.com" value="${emailDefecto}" oninput="window.actualizarPreviewEmail('${item.clienteId}')" required>
                                        </div>
                                    </div>
                                    <div class="col-12">
                                        <label class="form-label required fw-bold">
                                            <i class="ti ti-brand-whatsapp text-success me-1"></i> Teléfono WhatsApp de Contacto del Asesor
                                        </label>
                                        <div class="input-icon">
                                            <span class="input-icon-addon"><i class="ti ti-phone"></i></span>
                                            <input type="text" id="email-asesor-tel-${item.clienteId}" class="form-control" placeholder="+502 2200-0000" value="${asesorTelDefecto}" oninput="window.actualizarPreviewEmail('${item.clienteId}')" required>
                                        </div>
                                        <div class="text-muted text-xs mt-1">Número al que escribirá el cliente al pulsar el botón en el correo.</div>
                                    </div>
                                    <div class="col-12">
                                        <label class="form-label required fw-bold">
                                            <i class="ti ti-heading text-secondary me-1"></i> Asunto del Correo
                                        </label>
                                        <input type="text" id="email-asunto-${item.clienteId}" class="form-control" value="${asuntoSugerido}" oninput="window.actualizarPreviewEmail('${item.clienteId}')" required>
                                    </div>
                                    <div class="col-12">
                                        <div class="d-flex justify-content-between align-items-center mb-1">
                                            <label class="form-label fw-bold mb-0">
                                                <i class="ti ti-edit me-1 text-primary"></i> Mensaje Personalizado del Asesor
                                            </label>
                                            <span class="badge bg-blue-lt">Se actualiza en tiempo real</span>
                                        </div>
                                        <textarea id="email-mensaje-${item.clienteId}" class="form-control font-sans" rows="4" placeholder="Redacte o ajuste el mensaje personalizado que acompañará las propuestas..." oninput="window.actualizarPreviewEmail('${item.clienteId}')">${mensajeAsesorInicial}</textarea>
                                        <div class="text-muted text-xs mt-1">Este texto aparecerá destacado arriba de las tarjetas de los productos.</div>
                                    </div>
                                    <div class="col-md-6">
                                        <label class="form-label fw-bold">
                                            <i class="ti ti-calendar-time text-warning me-1"></i> Seguimiento
                                        </label>
                                        <div class="input-group">
                                            <span class="input-group-text">En</span>
                                            <input type="number" id="email-dias-seguimiento-${item.clienteId}" class="form-control" value="3" min="1" max="30">
                                            <span class="input-group-text">días</span>
                                        </div>
                                    </div>
                                    <div class="col-md-6">
                                        <label class="form-label fw-bold">
                                            <i class="ti ti-shield me-1 text-azure"></i> Modo Envío
                                        </label>
                                        <div class="form-check form-switch mt-2">
                                            <input class="form-check-input ms-0 me-2" type="checkbox" id="email-simular-${item.clienteId}" checked>
                                            <label class="form-check-label fw-bold small text-azure" for="email-simular-${item.clienteId}">
                                                Simulación (Seguro)
                                            </label>
                                        </div>
                                    </div>
                                    <div class="col-12 text-end mt-3">
                                        <button type="submit" class="btn btn-primary w-100 shadow-sm" id="btn-submit-email-${item.clienteId}">
                                            <i class="ti ti-send me-2"></i> Procesar Envío de Propuesta
                                        </button>
                                    </div>
                                </div>
                            </form>
                        </div>

                        <!-- COLUMNA DERECHA: VISTA PREVIA EN VIVO (LIVE PREVIEW) -->
                        <div class="col-lg-7 ps-lg-3">
                            <div class="d-flex justify-content-between align-items-center mb-2">
                                <h4 class="text-dark fw-bold mb-0">
                                    <i class="ti ti-eye me-1 text-primary"></i> Vista Previa en Vivo del Correo
                                </h4>
                                <span class="badge bg-green-lt text-success fw-bold d-inline-flex align-items-center gap-1">
                                    <i class="ti ti-broadcast fs-3"></i> Tiempo Real
                                </span>
                            </div>
                            <p class="text-muted text-xs mb-2">
                                Este es exactamente el correo corporativo y las tarjetas profesionales que recibirá el cliente:
                            </p>

                            <div id="email-live-preview-${item.clienteId}" style="max-height: 520px; overflow-y: auto; border: 1px solid #cbd5e1; border-radius: 8px; background: #f8fafc; padding: 12px; box-shadow: inset 0 2px 4px rgba(0,0,0,0.03);">
                                <div class="text-center py-5 text-muted">
                                    <span class="spinner-border spinner-border-sm me-2"></span> Generando vista previa...
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- TAB 3: BITÁCORA Y NUEVA INTERACCIÓN -->
                <div class="tab-pane" id="tab-seguimiento" role="tabpanel">
                    <div class="row g-4">
                        <!-- Formulario de Nueva Interacción -->
                        <div class="col-md-5 border-end pe-md-4">
                            <h4 class="text-dark fw-bold mb-3"><i class="ti ti-phone-plus me-1 text-primary"></i> Registrar Nueva Interacción</h4>
                            <form id="form-cross-seguimiento-${item.clienteId}" onsubmit="event.preventDefault(); window.guardarNotaSeguimiento('${item.clienteId}');">
                                <div class="mb-3">
                                    <label class="form-label required">Canal de Contacto</label>
                                    <select id="seg-canal-${item.clienteId}" class="form-select" required>
                                        <option value="LLAMADA_TELEFONICA">📞 Llamada Telefónica</option>
                                        <option value="WHATSAPP">💬 Mensaje de WhatsApp</option>
                                        <option value="REUNION">🤝 Reunión Presencial / Virtual</option>
                                        <option value="NOTA_INTERNA">📝 Nota Interna de Gestión</option>
                                    </select>
                                </div>
                                <div class="mb-3">
                                    <label class="form-label required">Resultado de la Conversación</label>
                                    <select id="seg-resultado-${item.clienteId}" class="form-select" required>
                                        <option value="INTERESADO">🟢 Cliente Interesado (En Evaluación)</option>
                                        <option value="SOLICITO_COTIZACION">🎯 Solicitó Cotización Formal</option>
                                        <option value="REAGENDADO">🟡 Reagendado para después</option>
                                        <option value="SIN_RESPUESTA">⚪ No contestó / Dejar mensaje</option>
                                        <option value="NO_INTERESADO">🔴 No está interesado por ahora</option>
                                    </select>
                                </div>
                                <div class="mb-3">
                                    <label class="form-label required">Detalle de lo Conversado / Observaciones</label>
                                    <textarea id="seg-comentario-${item.clienteId}" class="form-control" rows="3" placeholder="Ej: Se habló con el Gerente Financiero; le interesa revisar deducibles para el próximo trimestre..." required></textarea>
                                </div>
                                <div class="mb-3">
                                    <label class="form-label">Fecha de Próxima Acción (Follow-Up)</label>
                                    <input type="date" id="seg-fecha-proxima-${item.clienteId}" class="form-control">
                                </div>
                                <div class="mb-3">
                                    <label class="form-label">Recordatorio de Próxima Acción</label>
                                    <input type="text" id="seg-nota-proxima-${item.clienteId}" class="form-control" placeholder="Ej: Enviar comparativo de 3 aseguradoras">
                                </div>
                                <button type="submit" class="btn btn-success w-100 shadow-sm" id="btn-submit-seg-${item.clienteId}">
                                    <i class="ti ti-device-floppy me-1"></i> Guardar en Bitácora
                                </button>
                            </form>
                        </div>

                        <!-- Línea de Tiempo Histórica -->
                        <div class="col-md-7 ps-md-4">
                            <h4 class="text-dark fw-bold mb-3"><i class="ti ti-history me-1 text-indigo"></i> Historial Cronológico de Contactos</h4>
                            <div style="max-height: 480px; overflow-y: auto; padding-right: 8px;">
                                ${timelineHtml}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;

        const modalEl = document.getElementById('modal-speech-crossselling');
        if (modalEl && typeof bootstrap !== 'undefined' && bootstrap.Modal) {
            const modal = bootstrap.Modal.getInstance(modalEl) || new bootstrap.Modal(modalEl);
            modal.show();
        } else if (modalEl) {
            modalEl.classList.add('show');
            modalEl.style.display = 'block';
        }

        // Renderizar vista previa inicial del correo
        setTimeout(() => {
            if (typeof window.actualizarPreviewEmail === 'function') {
                window.actualizarPreviewEmail(item.clienteId);
            }
        }, 100);

    } catch (e) {
        console.error('Error al desplegar modal:', e);
        alert('Error al cargar la información: ' + e.message);
    }
};

// 3. ENVÍO DE CORREO ELECTRÓNICO (PROPUESTA COMERCIAL)
window.enviarEmailPropuesta = async function (clienteId) {
    const emailDestino = document.getElementById(`email-destino-${clienteId}`)?.value?.trim();
    const productoSelect = document.getElementById(`email-producto-select-${clienteId}`);
    const recomendacionId = productoSelect?.value || 'TODAS';
    const asesorTelefono = document.getElementById(`email-asesor-tel-${clienteId}`)?.value?.trim() || '';
    const asunto = document.getElementById(`email-asunto-${clienteId}`)?.value?.trim() || '';
    const customMessage = document.getElementById(`email-mensaje-${clienteId}`)?.value?.trim() || '';
    const diasSeguimiento = document.getElementById(`email-dias-seguimiento-${clienteId}`)?.value || 3;
    const btnSubmit = document.getElementById(`btn-submit-email-${clienteId}`);

    if (!emailDestino) {
        alert('Por favor ingrese un correo electrónico válido.');
        return;
    }

    const esSimular = document.getElementById(`email-simular-${clienteId}`) 
        ? document.getElementById(`email-simular-${clienteId}`).checked 
        : true;

    const textoConfirmacion = esSimular
        ? `¿Ejecutar SIMULACIÓN de propuesta para ${emailDestino}? (No se transmitirá correo real)`
        : `⚠️ ATENCIÓN: Se enviará un correo REAL a ${emailDestino}. ¿Desea continuar?`;

    if (!confirm(textoConfirmacion)) {
        return;
    }

    try {
        if (btnSubmit) {
            btnSubmit.disabled = true;
            btnSubmit.innerHTML = esSimular 
                ? '<span class="spinner-border spinner-border-sm me-2"></span>Simulando envío...' 
                : '<span class="spinner-border spinner-border-sm me-2"></span>Enviando correo vía Google / SMTP...';
        }

        console.log('[CrossSelling] Procesando propuesta para clienteId:', clienteId, 'a:', emailDestino, '| Simular:', esSimular, '| Prod:', recomendacionId);
        
        const res = await callCrossSellingAPI('EnviarEmailCrossSelling', {
            clienteId: clienteId,
            destinatarioEmail: emailDestino,
            recomendacionId: recomendacionId,
            asunto: asunto,
            customMessage: customMessage,
            asesorTelefono: asesorTelefono,
            diasProximaAccion: parseInt(diasSeguimiento, 10),
            simular: esSimular
        });

        const isSuccess = (res && (res.status === 'success' || res.respuesta?.status === 'success'));
        const responseMsg = res?.message || res?.respuesta?.message;

        if (isSuccess) {
            alert('✅ ' + (responseMsg || 'Propuesta procesada con éxito. Se programó el recordatorio de seguimiento.'));
            
            // Cerrar modal
            const modalEl = document.getElementById('modal-speech-crossselling');
            if (modalEl && typeof bootstrap !== 'undefined') {
                const modal = bootstrap.Modal.getInstance(modalEl);
                if (modal) modal.hide();
            }

            // Refrescar tabla
            window.aplicarFiltrosCrossSelling();
        } else {
            alert('❌ ' + (responseMsg || 'Fallo al despachar el correo. Revise la configuración de email.'));
        }

    } catch (err) {
        console.error('Error al enviar correo:', err);
        alert('Error al enviar correo: ' + (err.message || err));
    } finally {
        if (btnSubmit) {
            btnSubmit.disabled = false;
            btnSubmit.innerHTML = '<i class="ti ti-send me-2"></i> Procesar Envío de Propuesta';
        }
    }
};

// 3.1 ACTUALIZAR ASUNTO Y ARGUMENTARIO SEGÚN PRODUCTO SELECCIONADO
window.cambiarProductoPropuesta = function (clienteId) {
    const dataEl = document.getElementById('cross-selling-items-json');
    if (!dataEl) return;
    let item = null;
    try {
        const items = JSON.parse(dataEl.textContent || '[]');
        item = items.find(i => (i.clienteId && i.clienteId.toString() === clienteId) || (i._id && i._id.toString() === clienteId));
    } catch(e) {
        console.error('Error buscando item para actualizar propuesta:', e);
    }
    if (!item) return;

    const select = document.getElementById(`email-producto-select-${clienteId}`);
    const inputAsunto = document.getElementById(`email-asunto-${clienteId}`);
    const inputMensaje = document.getElementById(`email-mensaje-${clienteId}`);
    if (!select || !inputAsunto || !inputMensaje) return;

    const val = select.value;
    const recoms = item.recomendaciones || [];

    if (val === 'TODAS') {
        inputAsunto.value = `Propuesta Integral: Coberturas Estratégicas para ${item.nombreCliente} - Omnia Seguros`;
        inputMensaje.value = construirMensajePropuesta(item, 'TODAS');
    } else {
        const rec = recoms.find(r => 
            (r.productoId && r.productoId.toString() === val) || 
            (r._id && r._id.toString() === val)
        );
        const prodNom = rec ? rec.nombreProducto : 'Cobertura Especializada';
        inputAsunto.value = `Propuesta Estratégica: ${prodNom} para ${item.nombreCliente} - Omnia Seguros`;
        inputMensaje.value = construirMensajePropuesta(item, val);
    }

    // Refrescar inmediatamente la vista previa en vivo
    if (typeof window.actualizarPreviewEmail === 'function') {
        window.actualizarPreviewEmail(clienteId);
    }
};

// 3.2 RENDERIZAR VISTA PREVIA EN VIVO DEL CORREO (REAL-TIME PREVIEW)
window.actualizarPreviewEmail = function (clienteId) {
    const previewEl = document.getElementById(`email-live-preview-${clienteId}`);
    if (!previewEl) return;

    const dataEl = document.getElementById('cross-selling-items-json');
    if (!dataEl) return;
    let item = null;
    try {
        const items = JSON.parse(dataEl.textContent || '[]');
        item = items.find(i => (i.clienteId && i.clienteId.toString() === clienteId) || (i._id && i._id.toString() === clienteId));
    } catch (e) { }
    if (!item) return;

    const select = document.getElementById(`email-producto-select-${clienteId}`);
    const inputMensaje = document.getElementById(`email-mensaje-${clienteId}`);
    const inputAsesorTel = document.getElementById(`email-asesor-tel-${clienteId}`);
    const inputDestino = document.getElementById(`email-destino-${clienteId}`);
    const inputAsunto = document.getElementById(`email-asunto-${clienteId}`);

    const val = select ? select.value : 'TODAS';
    const customMessage = inputMensaje ? inputMensaje.value : '';
    const asesorTel = inputAsesorTel ? inputAsesorTel.value.trim() : '+502 2200-0000';
    const emailDestino = inputDestino ? inputDestino.value.trim() : (item.emailContacto || 'cliente@empresa.com');
    const asunto = inputAsunto ? inputAsunto.value.trim() : 'Propuesta de Cobertura Estratégica';

    // Filtrar recomendaciones a renderizar en las tarjetas del preview
    let prodsAVisualizar = item.recomendaciones || [];
    if (val !== 'TODAS') {
        const encontrada = (item.recomendaciones || []).find(r => 
            (r.productoId && r.productoId.toString() === val) || 
            (r._id && r._id.toString() === val)
        );
        if (encontrada) prodsAVisualizar = [encontrada];
    }

    // Generar las tarjetas ejecutivas para la vista previa
    let cardsPreviewHtml = '';
    prodsAVisualizar.forEach((r, idx) => {
        const info = resolverExplicacionYCoberturasFrontend(r);
        const paraQue = r.paraQueSirve || info.paraQueSirve;
        const coberturas = (Array.isArray(r.coberturas) && r.coberturas.length > 0) ? r.coberturas : info.coberturas;

        const prioBadge = r.prioridad === 'ALTA' 
            ? '<span style="font-size: 10px; font-weight: 700; color: #b91c1c; background-color: #fee2e2; border: 1px solid #fecaca; padding: 2px 8px; border-radius: 10px;">ALTA PRIORIDAD</span>' 
            : `<span style="font-size: 10px; font-weight: 700; color: #b45309; background-color: #fef3c7; border: 1px solid #fde68a; padding: 2px 8px; border-radius: 10px;">PRIORIDAD ${r.prioridad || 'MEDIA'}</span>`;

        let cobsHtml = '';
        if (Array.isArray(coberturas) && coberturas.length > 0) {
            const pills = coberturas.slice(0, 8).map(c => 
                `<span style="display: inline-block; background-color: #ffffff; border: 1px solid #cbd5e1; border-radius: 5px; padding: 3px 8px; font-size: 11px; font-weight: 600; color: #1e293b; margin: 2px 4px 2px 0;">✓ ${c}</span>`
            ).join('');

            cobsHtml = `
                <div style="margin-bottom: 10px;">
                    <div style="font-size: 10.5px; font-weight: 700; color: #1e40af; text-transform: uppercase; margin-bottom: 4px;">
                        📋 Coberturas Principales (${r.nombrePlan || 'Plan Sugerido'}):
                    </div>
                    <div>${pills}</div>
                </div>
            `;
        }

        cardsPreviewHtml += `
            <div style="background-color: #ffffff; border: 1px solid #e2e8f0; border-top: 3px solid #2563eb; border-radius: 8px; padding: 14px 16px; margin-bottom: 14px; box-shadow: 0 1px 4px rgba(0,0,0,0.04);">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
                    <span style="font-size: 10px; font-weight: 700; color: #1e40af; background: #dbeafe; padding: 2px 8px; border-radius: 10px; text-transform: uppercase;">${(r.area || 'Seguro').toUpperCase()}</span>
                    ${prioBadge}
                </div>
                <h4 style="margin: 2px 0 10px 0; font-size: 15px; font-weight: 800; color: #1e3a8a;">
                    ${idx + 1}. ${r.nombreProducto}
                </h4>

                <div style="background-color: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 6px; padding: 8px 12px; margin-bottom: 10px;">
                    <div style="color: #15803d; font-size: 10px; font-weight: 800; text-transform: uppercase; margin-bottom: 2px;">
                        💡 ¿Por qué es estratégico para su organización?:
                    </div>
                    <div style="font-size: 12px; color: #14532d; line-height: 1.4; font-weight: 500;">
                        ${paraQue}
                    </div>
                </div>

                ${cobsHtml}

                <div style="background-color: #fff1f2; border-left: 3px solid #e11d48; padding: 6px 10px; border-radius: 0 4px 4px 0; margin-bottom: 8px; font-size: 12px; color: #881337;">
                    <strong>🛡️ Diagnóstico de Riesgo:</strong> ${r.brechaDetectada || 'Oportunidad de blindaje identificada.'}
                </div>

                <div style="background-color: #eff6ff; border-left: 3px solid #2563eb; padding: 6px 10px; border-radius: 0 4px 4px 0; font-size: 12px; color: #1e3a8a;">
                    <strong>⭐ Beneficio Directo:</strong> ${r.beneficioCliente || 'Blindaje y solidez patrimonial.'}
                </div>
            </div>
        `;
    });

    previewEl.innerHTML = `
        <div style="background: #ffffff; border-radius: 8px; overflow: hidden; border: 1px solid #cbd5e1; box-shadow: 0 2px 8px rgba(0,0,0,0.06); font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; font-size: 13px; color: #1e293b;">
            <!-- Header Simulado de Correo -->
            <div style="background: #f8fafc; border-bottom: 1px solid #e2e8f0; padding: 8px 12px; font-size: 11.5px; line-height: 1.6;">
                <div><span style="color: #64748b;">De:</span> <b>Omnia Correduría de Seguros</b> &lt;notificaciones@omniagt.com&gt;</div>
                <div><span style="color: #64748b;">Para:</span> <b style="color: #2563eb;">${emailDestino}</b></div>
                <div><span style="color: #64748b;">Asunto:</span> <b style="color: #0f172a;">${asunto}</b></div>
            </div>

            <!-- Membrete Omnia -->
            <div style="background: linear-gradient(135deg, #1e3a8a 0%, #3b82f6 100%); padding: 16px 20px; text-align: center; color: #ffffff;">
                <h3 style="margin: 0; font-size: 15px; font-weight: 800; letter-spacing: 0.5px;">OMNIA CORREDURÍA DE SEGUROS</h3>
                <p style="margin: 2px 0 0 0; font-size: 10.5px; color: #dbeafe; text-transform: uppercase;">Gestión Integral de Riesgos y Coberturas</p>
            </div>

            <!-- Cuerpo del Correo -->
            <div style="padding: 16px 18px;">
                <div style="font-weight: 700; color: #0f172a; margin-bottom: 8px; font-size: 13.5px;">Estimado(a) ${item.nombreCliente},</div>
                
                <!-- Mensaje Personalizado del Asesor (en vivo) -->
                ${customMessage ? `
                <div style="background-color: #f8fafc; border-left: 3px solid #3b82f6; border-radius: 6px; padding: 10px 14px; margin-bottom: 14px; font-size: 12.5px; color: #334155; line-height: 1.5;">
                    <div style="color: #1e3a8a; font-weight: 700; font-size: 10.5px; text-transform: uppercase; margin-bottom: 4px;">
                        💬 Mensaje de su Asesor Omnia:
                    </div>
                    <div style="white-space: pre-line;">${customMessage}</div>
                </div>` : ''}

                <div style="font-weight: 600; color: #334155; font-size: 12.5px; margin-bottom: 12px;">
                    ${prodsAVisualizar.length > 1 
                        ? `A continuación le presentamos el desglose técnico de las ${prodsAVisualizar.length} soluciones prioritarias recomendadas:` 
                        : `A continuación le presentamos el desglose técnico de la solución recomendada:`
                    }
                </div>

                <!-- Tarjetas de Productos -->
                ${cardsPreviewHtml}

                <!-- Botón CTA (WhatsApp Directo) -->
                <div style="text-align: center; margin: 16px 0 10px 0;">
                    <span style="display: inline-block; background-color: #16a34a; color: #ffffff; padding: 10px 20px; border-radius: 6px; font-size: 13px; font-weight: 700; box-shadow: 0 2px 5px rgba(22, 163, 74, 0.25);">
                        💬 Consultar por WhatsApp con su Asesor (${asesorTel})
                    </span>
                </div>

                <!-- Firma Asesor -->
                <div style="border-top: 1px solid #e2e8f0; padding-top: 12px; margin-top: 14px; font-size: 11.5px; color: #64748b; line-height: 1.4;">
                    <b style="color: #0f172a;">Equipo de Asesoría Omnia</b><br>
                    Omnia Correduría de Seguros • ✉️ notificaciones@omniagt.com • 📱 WhatsApp: <b>${asesorTel}</b>
                </div>
            </div>
        </div>
    `;
};

// 4. GUARDAR INTERACCIÓN / SEGUIMIENTO EN BITÁCORA
window.guardarNotaSeguimiento = async function (clienteId) {
    const canal = document.getElementById(`seg-canal-${clienteId}`)?.value || 'LLAMADA_TELEFONICA';
    const resultado = document.getElementById(`seg-resultado-${clienteId}`)?.value || 'INTERESADO';
    const comentario = document.getElementById(`seg-comentario-${clienteId}`)?.value?.trim();
    const fechaProxima = document.getElementById(`seg-fecha-proxima-${clienteId}`)?.value || null;
    const notaProxima = document.getElementById(`seg-nota-proxima-${clienteId}`)?.value?.trim() || '';
    const btnSubmit = document.getElementById(`btn-submit-seg-${clienteId}`);

    if (!comentario) {
        alert('Por favor ingrese las observaciones o detalle de lo conversado.');
        return;
    }

    try {
        if (btnSubmit) {
            btnSubmit.disabled = true;
            btnSubmit.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Guardando...';
        }

        const res = await callCrossSellingAPI('RegistrarSeguimientoCrossSelling', {
            clienteId: clienteId,
            tipoInteraccion: canal,
            resultado: resultado,
            comentario: comentario,
            fechaProximaAccion: fechaProxima,
            recordatorioProximaAccion: notaProxima
        });

        const isSuccess = (res && (res.status === 'success' || res.respuesta?.status === 'success'));
        const responseMsg = res?.message || res?.respuesta?.message;

        if (isSuccess) {
            alert('✅ ' + (responseMsg || 'Interacción y recordatorio guardados exitosamente en la bitácora.'));
            
            // Cerrar modal
            const modalEl = document.getElementById('modal-speech-crossselling');
            if (modalEl && typeof bootstrap !== 'undefined') {
                const modal = bootstrap.Modal.getInstance(modalEl);
                if (modal) modal.hide();
            }

            // Refrescar tabla
            window.aplicarFiltrosCrossSelling();
        } else {
            alert('❌ ' + (responseMsg || 'Error al guardar seguimiento.'));
        }

    } catch (err) {
        console.error('Error al registrar seguimiento:', err);
        alert('Error al registrar seguimiento: ' + (err.message || err));
    } finally {
        if (btnSubmit) {
            btnSubmit.disabled = false;
            btnSubmit.innerHTML = '<i class="ti ti-device-floppy me-1"></i> Guardar en Bitácora';
        }
    }
};

// 5. COPIAR AL PORTAPAPELES
window.copiarAlPortapapeles = function (elementId) {
    const el = document.getElementById(elementId);
    if (!el) return;
    const texto = el.innerText.trim();
    if (!texto) {
        alert('No hay texto para copiar.');
        return;
    }

    navigator.clipboard.writeText(texto).then(() => {
        alert('✅ Mensaje de WhatsApp copiado al portapapeles. Listo para pegar.');
    }).catch(err => {
        const textarea = document.createElement('textarea');
        textarea.value = texto;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
        alert('✅ Mensaje de WhatsApp copiado al portapapeles.');
    });
};

// 6. REANALIZAR UN CLIENTE
window.reanalizarCliente = async function (clienteId) {
    if (!confirm('¿Desea re-analizar este cliente con Gemini IA ahora?')) return;
    try {
        console.log('[CrossSelling] Re-analizando cliente:', clienteId);
        const res = await callCrossSellingAPI('AnalizarCrossSellingCliente', { clienteId });
        const msg = res?.message || res?.respuesta?.message;
        alert('✅ ' + (msg || 'Análisis actualizado correctamente con la IA.'));
        window.aplicarFiltrosCrossSelling();
    } catch (e) {
        alert('Error al re-analizar: ' + (e.message || e));
    }
};

// 7. ESCANEAR CARTERA EN LOTE
window.ejecutarAnalisisLote = async function (limite) {
    if (!confirm('Se analizarán ' + limite + ' clientes con Gemini IA. Esto puede tomar varios segundos. ¿Desea continuar?')) return;
    try {
        alert('⏳ Iniciando escaneo inteligente de cartera con Gemini 2.5 Flash... Por favor espere.');
        const res = await callCrossSellingAPI('AnalizarCrossSellingLote', { limite });
        const msg = res?.message || res?.respuesta?.message;
        alert('✅ ' + (msg || 'Procesamiento en lote completado.'));
        window.aplicarFiltrosCrossSelling();
    } catch (e) {
        alert('Error en análisis por lote: ' + (e.message || e));
    }
};

// 8. ACTUALIZAR ESTADO DE GESTIÓN COMERCIAL
window.actualizarEstadoGestion = async function (clienteId, nuevoEstado) {
    try {
        console.log('[CrossSelling] Actualizando estado a:', nuevoEstado, 'para cliente:', clienteId);
        await callCrossSellingAPI('ActualizarGestionCrossSelling', {
            clienteId: clienteId,
            estadoGestion: nuevoEstado
        });
    } catch (e) {
        console.error('Error al actualizar estado:', e);
        alert('Error al actualizar estado: ' + (e.message || e));
    }
};

// 9. EXPORTAR REPORTE A EXCEL
window.exportarExcelCrossSelling = async function () {
    try {
        const tipoPersona = document.getElementById('filtro-cross-tipo')?.value || '';
        const estadoGestion = document.getElementById('filtro-cross-estado')?.value || '';

        console.log('[CrossSelling] Solicitando generación de Excel...');
        const res = await callCrossSellingAPI('ReporteCrossSellingExcel', { tipoPersona, estadoGestion });
        const data = res?.data || res;
        
        if (data && data.base64) {
            const binaryStr = atob(data.base64);
            const bytes = new Uint8Array(binaryStr.length);
            for (let i = 0; i < binaryStr.length; i++) {
                bytes[i] = binaryStr.charCodeAt(i);
            }
            const blob = new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
            const link = document.createElement('a');
            link.href = URL.createObjectURL(blob);
            link.download = data.fileName || 'Reporte_Cross_Selling_IA.xlsx';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(link.href);
            console.log('[CrossSelling] Descarga de Excel completada.');
        } else {
            alert(data?.message || 'No se pudo generar el archivo Excel.');
        }
    } catch (e) {
        console.error('Error al exportar Excel:', e);
        alert('Error al exportar Excel: ' + (e.message || e));
    }
};

if (document.readyState === 'complete' || document.readyState === 'interactive') {
    crossSelling_index();
}
