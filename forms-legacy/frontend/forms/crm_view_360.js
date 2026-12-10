/**
 * Omnia CorredurIA - Vista 360 Inteligente
 * Archivo: crm_view_360.js
 */
/**
 * frontend/src/js/forms/crm_view_360.js
 */
async function crm_view_360_index() {
    // 1. Creamos el formulario de consulta
    const queryForm = document.createElement('form');
    
    const cliente_id = document.getElementById('crm_cliente_id').value;

    const inputId = document.createElement('input');
    inputId.name = 'cliente_id';
    inputId.value = cliente_id;
    queryForm.appendChild(inputId);

    try {
        // 2. callFormDbAPI procesará el queryForm como si fuera un formulario físico
        const response = await callFormDbAPI('crm_get_full_ontology', queryForm);

        if (response.status === "success") {
            render_radar_insights(response.data.insights);
            render_grafo_relaciones(response.data.vinculos, response.data.insights, response.data.hitos, response.data.oportunidad);
            render_timeline_hitos(response.data.hitos);
        }
    } catch (error) {
        console.error("Error cargando Ontología 360:", error);
    }
}
// --- SUB-FUNCIONES DE RENDERIZADO ---

/**
 * Renderiza el Radar de Insights para la Vista 360 de Omnia.
 * Mapea categorías generales a ejes específicos para dar dinamismo a la gráfica.
 */
function render_radar_insights(insights) {
    const canvas = document.getElementById('radar-insights-canvas');
    if (!canvas) return;

    // 1. Definimos los ejes estratégicos del radar
    const labels = ['Vida', 'Autos', 'Salud', 'Otros', 'Hogar', 'Daños','Fianzas', 'Negocios'];
    
    // 2. Procesamos los datos para encontrar la intensidad de cada eje
    const dataValues = labels.map(label => {
        const target = label.toLowerCase();
        
        // Buscamos en los insights un match por categoría o por palabras clave en el contexto
        const coincidencia = insights.find(i => {
            const categoria = (i.categoria || "").toLowerCase();
            const contexto = (i.contexto || "").toLowerCase();
            
            // FIX: Se protege contra data inconsistente donde frase_origen puede ser un objeto.
            let fraseCruda = i.frase_origen || "";
            if (typeof fraseCruda === 'object') {
                fraseCruda = fraseCruda.detalle || ""; // Extrae el texto del objeto
            }
            const frase = String(fraseCruda).toLowerCase();
        
            // Match si la categoría coincide O si el texto de la frase o el contexto contienen el label
            return categoria === target || frase.includes(target) || contexto.includes(target);
        });

        // Si hay coincidencia, usamos su intensidad (o 4 por defecto). 
        // Si no hay nada, ponemos 1 para mantener la estructura del radar.
        return coincidencia ? (coincidencia.intensidad || 4) : 1;
    });

    // 3. Gestión del objeto Chart para evitar errores de duplicidad al recargar
    if (window.myRadarChart instanceof Chart) {
        window.myRadarChart.destroy();
    }

    // 4. Configuración y renderizado con Chart.js
    const ctx = canvas.getContext('2d');
    window.myRadarChart = new Chart(ctx, {
        type: 'radar',
        data: {
            labels: labels,
            datasets: [{
                label: 'Perfil de Necesidades',
                data: dataValues,
                fill: true,
                backgroundColor:  'rgba(149, 128, 255, 0.2)',  //'rgba(32, 107, 196, 0.2)', // Azul suave de Omnia
                borderColor: 'violet', //'#206bc4', // Azul principal
                pointBackgroundColor: '#206bc4',
                pointBorderColor: '#fff',
                pointHoverBackgroundColor: '#fff',
                pointHoverBorderColor: '#206bc4',
                borderWidth: 2
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                r: {
                    angleLines: { display: true, color: '#e6e8e9' },
                    grid: { color: '#e6e8e9' },
                    suggestedMin: 0,
                    suggestedMax: 5,
                    ticks: {
                        stepSize: 1,
                        display: false // Ocultamos los números para una vista más limpia
                    },
                    pointLabels: {
                        font: { size: 11, weight: '600' },
                        color: '#626976'
                    }
                }
            },
            plugins: {
                legend: { display: false }, // La leyenda suele estorbar en el radar
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            return ` Intensidad: ${context.raw}`;
                        }
                    }
                }
            }
        }
    });
}
/**
 * Renderiza visualmente las conexiones del cliente (Ontología)
 */
/**
 * Renderiza la Ontología de forma segura
 */
/**
 * Renderiza la Ontología de Oscar Mario Aguilar Mazariegos
 * Maneja tanto strings simples como objetos complejos de la IA.
 */
function render_grafo_relaciones(vinculos, insights, hitos, oportunidad) {
    const container = document.getElementById('grafo-relaciones-container');
    if (!container) return;

    let htmlScore = '';
    if (oportunidad && oportunidad.puntuacion_cierre) {
        htmlScore = `
        <div class="card bg-azure-lt mb-3">
            <div class="card-body">
                <div class="d-flex align-items-center">
                    <div class="subheader">SCORE DE CIERRE</div>
                    <div class="ms-auto lh-1">
                        <span class="badge bg-green">${oportunidad.puntuacion_cierre}%</span>
                    </div>
                </div>
                <div class="d-flex align-items-center mt-2">
                    <div class="font-weight-bold">${oportunidad.estrategia_cierre || 'No se ha generado una estrategia.'}</div>
                </div>
            </div>
        </div>`;
    }

    // Normalización: Aseguramos que siempre sean arrays para evitar el error de .length
    const _vinculos = vinculos || [];
    const _insights = insights || [];
    const _hitos = hitos || [];

    // Si todo está vacío, mostramos el estado inicial
    if (_vinculos.length === 0 && _insights.length === 0 && _hitos.length === 0) {
        container.innerHTML = htmlScore + `
            <div class="text-center p-4 border-dashed rounded">
                <div class="text-muted">No hay datos de ontología registrados para este prospecto.</div>
            </div>`;
        return;
    }

    // Renderizado de Vínculos (Badges azules)
    const htmlVinculos = _vinculos.map(v => {
        const texto = typeof v === 'object' ? (v.valor || (v.nombre_vinculo +  `<br> (${v.parentesco})`) || v.vinculo || "Vínculo") : v;
        return `<span class="badge bg-blue-lt m-1" style="font-size: 0.85rem;">${texto}</span>`;
    }).join('');

    // Renderizado de Insights (Lista con puntos púrpura)
    const htmlInsights = _insights.map(i => {
        const texto = typeof i === 'object' ? ( (i.frase_origen.insight || i.frase_origen.descripcion + '<br>' + i.frase_origen.categoria) || "Dato detectado") : i;
        return `
            <div class="d-flex align-items-start mb-2">
                <span class="badge badge-dot bg-purple me-2 mt-1"></span>
                <div class="text-muted small">${texto}</div>
            </div>`;
    }).join('');

    // Renderizado de Hitos (Lista con iconos de calendario naranja)
    const htmlHitos = _hitos.map(h => {
        let texto = "Hito"; // Valor por defecto
    
        // Comprobar si 'h.evento' es un objeto o un texto
        if (typeof h.evento === 'object' && h.evento !== null) {
            // Si es un objeto, usamos su propiedad 'valor' o 'tipo'
            // si tiene fecha en la que se debe cumplir el  hito agregarlo
            const fecha = h.evento.Fecha ? ('<br> <b>Fecha del hito:</b> ' + h.evento.Fecha )  : '';            
            texto = ( h.evento.descripcion + fecha);
            
        } else if (typeof h.evento === 'string') {
            // Si es un texto, lo usamos directamente
            texto = h.evento;
        }
    
        return `
            <div class="mb-2">
                <div class="text-orange font-weight-bold small">
                    <i class="ti ti-calendar-event me-1"></i> ${texto}
                </div>
            </div>`;
    }).join('');
    

    // Inyección del HTML final con la estructura de 3 columnas
    container.innerHTML = htmlScore + `
        <div class="row row-cards">
            <div class="col-md-4">
                <div class="card h-100 shadow-sm border-0">
                    <div class="card-body">
                        <div class="subheader mb-3 text-blue">Vínculos</div>
                        <div class="d-flex flex-wrap">
                            ${htmlVinculos || '<span class="text-muted small">Sin vínculos</span>'}
                        </div>
                    </div>
                </div>
            </div>

            <div class="col-md-4">
                <div class="card h-100 shadow-sm border-0">
                    <div class="card-body">
                        <div class="subheader mb-3 text-purple">Insights</div>
                        <div>
                            ${htmlInsights || '<div class="text-muted small">Sin insights</div>'}
                        </div>
                    </div>
                </div>
            </div>

            <div class="col-md-4">
                <div class="card h-100 shadow-sm border-0">
                    <div class="card-body">
                        <div class="subheader mb-3 text-orange">Hitos</div>
                        <div>
                            ${htmlHitos || '<div class="text-muted small">Sin hitos</div>'}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `;
}

/**
 * Renderiza la línea de tiempo de eventos e hitos del prospecto
 */
/**
 * Renderiza la línea de tiempo con fechas visibles
 */
function render_timeline_hitos(hitos) {
    const container = document.getElementById('timeline-container');
    if (!container) return;

    const _hitos = hitos || [];

    if (_hitos.length === 0) {
        container.innerHTML = '<div class="card card-body text-center text-muted">Sin hitos registrados.</div>';
        return;
    }

    const htmlHitos = _hitos.map(h => {
        let fechaFormat = "Reciente";
        if (h.fecha) {
            fechaFormat = h.fecha;
        } else if (h.fecha_creacion) {
            const dateObj = h.fecha_creacion.$date ? new Date(h.fecha_creacion.$date) : new Date(h.fecha_creacion);
            fechaFormat = dateObj.toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' });
        }

        let titulo = "Evento detectado"; // Valor por defecto

        // Comprobar si 'h.evento' es un objeto o un texto
        if (typeof h.evento === 'object' && h.evento !== null) {
            // Si es un objeto, usamos su propiedad 'valor' o 'tipo'
            const fecha = h.evento.Fecha ? ('<br> <b>Fecha del hito:</b> ' + h.evento.Fecha )  : '';            
            titulo = (h.evento.descripcion + fecha);
        } else if (typeof h.evento === 'string') {
            // Si es un texto, lo usamos directamente
            titulo = h.evento;
        }

        return `
            <li class="timeline-event">
                <div class="timeline-event-icon bg-orange-lt">
                    <i class="ti ti-calendar-event"></i>
                </div>
                <div class="card timeline-event-card">
                    <div class="card-body">
                        <div class="text-muted float-end fw-bold">${fechaFormat}</div>
                        <h4 class="mb-1">${titulo}</h4>
                        <p class="text-muted small mb-0">Análisis automático de Omnia</p>
                    </div>
                </div>
            </li>
        `;
    }).join('');

    container.innerHTML = `
        <div class="card border-0 shadow-sm">
            <div class="card-header bg-transparent">
                <h3 class="card-title text-orange"><i class="ti ti-history me-2"></i>Línea de Tiempo</h3>
            </div>
            <div class="card-body">
                <ul class="timeline">
                    ${htmlHitos}
                </ul>
            </div>
        </div>
    `;
}
