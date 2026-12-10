/**
 * @file frontend/src/js/forms/reportesDesigner.js
 * @description Controlador frontend para el Catálogo y Diseñador de Papelería y Documentos con IA.
 */

(function () {
    'use strict';

    let debounceTimer = null;
    let plantillasGlobales = [];

    const DEFAULT_STARTER_TEMPLATE = `
<div class="hoja-documento shadow-sm bg-white p-5 mx-auto my-2" style="max-width: 800px; min-height: 1050px; font-family: 'Inter', system-ui, sans-serif; color: #1e293b; line-height: 1.6; border: 1px solid #e2e8f0; border-radius: 8px; position: relative;">
    <!-- Franja Superior de Identidad -->
    <div style="height: 6px; background: {{_color_primario}}; border-radius: 4px 4px 0 0; margin: -3rem -3rem 2.5rem -3rem;"></div>
    
    <!-- Encabezado Membretado Oficial -->
    <div class="d-flex justify-content-between align-items-start border-bottom pb-4 mb-4">
        <div>
            <img src="{{_logo_url}}" alt="Logo" style="height: 48px; object-fit: contain;">
            <div class="small text-muted mt-1 fw-bold">{{_empresa_nombre}}</div>
        </div>
        <div class="text-end small text-muted">
            <div><strong>Ciudad de Guatemala</strong>, {{_hoy}}</div>
            <div>Ref. Gestión: <strong>DOC-{{_fecha_corta}}</strong></div>
        </div>
    </div>

    <!-- Título y Asunto -->
    <div class="mb-4">
        <h2 class="h3 fw-bold mb-1" style="color: {{_color_primario}};">CARTA DE BIENVENIDA Y CONSTANCIA</h2>
        <div class="text-muted small">Atención al Asegurado</div>
    </div>

    <!-- Datos del Destinatario -->
    <div class="bg-light p-3 rounded mb-4 border">
        <div class="row g-2 small">
            <div class="col-sm-6"><strong>Asegurado(a):</strong> {{nombre}}</div>
            <div class="col-sm-6"><strong>NIT / Identificación:</strong> {{nit}}</div>
            <div class="col-sm-6"><strong>Teléfono:</strong> {{telefonos[0].numero}}</div>
            <div class="col-sm-6"><strong>Correo Electrónico:</strong> {{contacto.email}}</div>
        </div>
    </div>

    <!-- Cuerpo de la Carta -->
    <div class="mb-4">
        <p>Estimado(a) <strong>{{nombre}}</strong>,</p>
        <p>Es un placer darle la más cordial bienvenida a <strong>{{_empresa_nombre}}</strong>. Nos complace confirmar que su expediente y cuenta han quedado formalmente registrados en nuestro sistema integral de corretaje.</p>
        <p>A través de nuestra plataforma y asistente virtual <strong>{{_agente_nombre}}</strong>, usted tiene a su disposición atención continua para consultas sobre coberturas, seguimiento de trámites, gestión de pagos y reporte de siniestros.</p>
        <p>Ante cualquier requerimiento o asistencia personalizada, su asesor asignado y equipo de servicio al cliente estarán a su entera disposición.</p>
    </div>

    <!-- Despedida y Firma Formal -->
    <div class="mt-5 pt-4">
        <p class="mb-5">Atentamente,</p>
        <div style="border-top: 1px solid #94a3b8; width: 250px;" class="pt-2 text-center small text-muted">
            <strong>{{_usuario_emite}}</strong><br>
            {{_empresa_nombre}}<br>
            Servicio al Cliente
        </div>
    </div>

    <!-- Pie Legal Pequeño -->
    <div style="position: absolute; bottom: 25px; left: 3rem; right: 3rem;" class="text-center text-muted small border-top pt-2" style="font-size: 0.72rem;">
        Documento oficial generado por el sistema {{_empresa_nombre}} &bull; Emisión: {{_hoy}} &bull; Confidencial
    </div>
</div>
`;

    // ── 1. GESTIÓN DEL CATÁLOGO / GRID DE FORMATOS ───────────────────────────
    async function cargarGridFormatos() {
        const container = document.getElementById('grid-formatos-container');
        const lblConteo = document.getElementById('lbl-conteo-formatos');
        if (!container) return;

        container.innerHTML = `
            <div class="col-12 text-center p-5">
                <div class="spinner-border text-primary mb-2"></div>
                <p class="text-muted">Cargando catálogo de formatos...</p>
            </div>
        `;

        try {
            const res = await window.callSecureAPI('SYS_DOCUMENTOS_LISTAR', {});
            plantillasGlobales = res.plantillas || [];
            renderGridCards(plantillasGlobales);
        } catch (e) {
            console.error('[DocumentBuilder] Error cargando catálogo:', e);
            container.innerHTML = `<div class="col-12"><div class="alert alert-danger">Error al cargar formatos: ${e.message}</div></div>`;
        }
    }

    function renderGridCards(lista) {
        const container = document.getElementById('grid-formatos-container');
        const lblConteo = document.getElementById('lbl-conteo-formatos');
        if (!container) return;

        if (lblConteo) {
            lblConteo.textContent = `Mostrando ${lista.length} formato(s)`;
        }

        if (lista.length === 0) {
            container.innerHTML = `
                <div class="col-12 text-center p-5 border rounded-3 bg-white">
                    <i class="ti ti-file-search text-muted mb-2" style="font-size: 3rem;"></i>
                    <h4 class="text-muted">No se encontraron formatos</h4>
                    <p class="text-muted small">Crea tu primera plantilla de documento membretado asistido por IA.</p>
                    <button type="button" class="btn btn-primary btn-sm mt-2" onclick="abrirEditorNuevoFormato()">
                        <i class="ti ti-plus me-1"></i> Crear Nuevo Formato
                    </button>
                </div>
            `;
            return;
        }

        const categoryColors = {
            'atencion_cliente': 'bg-blue-lt',
            'cobranza': 'bg-red-lt',
            'ventas': 'bg-green-lt',
            'legal': 'bg-purple-lt',
            'reclamos': 'bg-yellow-lt',
            'general': 'bg-secondary-lt'
        };

        const cardsHtml = lista.map(tpl => {
            const catBadge = categoryColors[tpl.categoria] || 'bg-secondary-lt';
            const catName = (tpl.categoria || 'general').replace(/_/g, ' ').toUpperCase();
            const fuenteName = (tpl.fuente_datos || 'clientes').toUpperCase();
            const fechaActualizado = tpl.updatedAt ? new Date(tpl.updatedAt).toLocaleDateString('es-ES') : '';

            return `
                <div class="col-md-6 col-lg-4">
                    <div class="card h-100 shadow-sm border-0 formato-card position-relative">
                        <div class="card-status-top bg-primary"></div>
                        <div class="card-body p-4 d-flex flex-column">
                            <div class="d-flex justify-content-between align-items-start mb-2">
                                <span class="badge ${catBadge} small">${catName}</span>
                                <span class="badge bg-dark-lt small text-monospace"><i class="ti ti-database me-1"></i>${fuenteName}</span>
                            </div>
                            
                            <h3 class="card-title fw-bold text-primary mb-1">${tpl.nombre || tpl.codigo}</h3>
                            <div class="text-muted small mb-2 text-monospace"><code>${tpl.codigo}</code></div>
                            
                            <p class="text-muted small flex-fill mb-3">
                                ${tpl.descripcion || 'Sin descripción adicional disponible.'}
                            </p>

                            <div class="d-flex justify-content-between align-items-center border-top pt-3 mt-auto">
                                <span class="text-muted small"><i class="ti ti-calendar me-1"></i>${fechaActualizado}</span>
                                <div class="btn-group">
                                    <button type="button" class="btn btn-sm btn-outline-primary" onclick="editarFormato('${tpl.codigo}')" title="Editar Formato">
                                        <i class="ti ti-edit me-1"></i> Editar
                                    </button>
                                    <button type="button" class="btn btn-sm btn-outline-dark" onclick="window.emitirDocumentoModal('${tpl.codigo}', '')" title="Vista Previa">
                                        <i class="ti ti-eye"></i>
                                    </button>
                                    <button type="button" class="btn btn-sm btn-outline-danger" onclick="eliminarFormato('${tpl.codigo}')" title="Eliminar Formato">
                                        <i class="ti ti-trash"></i>
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            `;
        }).join('');

        container.innerHTML = cardsHtml;
    }

    function filtrarGridFormatos() {
        const texto = document.getElementById('filtro-buscar-formato')?.value?.toLowerCase().trim() || '';
        const fuente = document.getElementById('filtro-fuente-formato')?.value?.toLowerCase().trim() || '';

        const filtrados = plantillasGlobales.filter(item => {
            const coincideTexto = !texto ||
                (item.nombre && item.nombre.toLowerCase().includes(texto)) ||
                (item.codigo && item.codigo.toLowerCase().includes(texto)) ||
                (item.descripcion && item.descripcion.toLowerCase().includes(texto));

            const coincideFuente = !fuente || (item.fuente_datos && item.fuente_datos.toLowerCase() === fuente);

            return coincideTexto && coincideFuente;
        });

        renderGridCards(filtrados);
    }

    // ── 2. NAVEGACIÓN ENTRE VISTAS (CATÁLOGO <-> EDITOR) ─────────────────────
    function abrirEditorNuevoFormato() {
        document.getElementById('view-catalogo-documentos').style.display = 'none';
        document.getElementById('view-editor-documento').style.display = 'block';
        
        document.getElementById('editor-title-header').textContent = 'Crear Nuevo Formato con IA';
        document.getElementById('doc-codigo').value = '';
        document.getElementById('doc-codigo').readOnly = false;
        document.getElementById('doc-nombre').value = '';
        document.getElementById('doc-descripcion').value = '';
        document.getElementById('doc-prompt-ia').value = '';
        document.getElementById('doc-template-html').value = DEFAULT_STARTER_TEMPLATE.trim();

        cargarCamposFuente();
        actualizarVistaPrevia();
    }

    function editarFormato(codigo) {
        const tpl = plantillasGlobales.find(p => p.codigo === codigo);
        if (!tpl) return;

        document.getElementById('view-catalogo-documentos').style.display = 'none';
        document.getElementById('view-editor-documento').style.display = 'block';

        document.getElementById('editor-title-header').textContent = `Editar Formato: ${tpl.nombre || tpl.codigo}`;
        document.getElementById('doc-codigo').value = tpl.codigo;
        document.getElementById('doc-codigo').readOnly = true;
        document.getElementById('doc-nombre').value = tpl.nombre || '';
        document.getElementById('doc-descripcion').value = tpl.descripcion || '';
        document.getElementById('doc-fuente-datos').value = tpl.fuente_datos || 'clientes';
        document.getElementById('doc-categoria').value = tpl.categoria || 'general';
        document.getElementById('doc-prompt-ia').value = '';
        document.getElementById('doc-template-html').value = (tpl.template_html || DEFAULT_STARTER_TEMPLATE).trim();

        cargarCamposFuente();
        actualizarVistaPrevia();
    }

    function volverAlCatalogo() {
        document.getElementById('view-editor-documento').style.display = 'none';
        document.getElementById('view-catalogo-documentos').style.display = 'block';
        cargarGridFormatos();
    }

    async function eliminarFormato(codigo) {
        if (!confirm(`¿Estás seguro de que deseas eliminar el formato '${codigo}'?`)) return;

        try {
            const res = await window.callSecureAPI('SYS_DOCUMENTOS_ELIMINAR', { codigo });
            if (typeof window.showToast === 'function') {
                window.showToast(res.message || 'Formato eliminado.', 'success');
            }
            cargarGridFormatos();
        } catch (e) {
            console.error('[DocumentBuilder] Error eliminando formato:', e);
            alert('Error al eliminar: ' + e.message);
        }
    }

    // ── 3. FUNCIONALIDADES DEL DISEÑADOR / EDITOR ───────────────────────────
    async function cargarCamposFuente() {
        const coleccion = document.getElementById('doc-fuente-datos')?.value || 'clientes';
        const container = document.getElementById('container-tags-variables');
        const lblTotal = document.getElementById('lbl-total-variables');
        if (!container) return;

        container.innerHTML = '<div class="spinner-border spinner-border-sm text-primary"></div>';

        try {
            const res = await window.callSecureAPI('SYS_DOCUMENTOS_OBTENER_CAMPOS', { coleccion });
            const campos = res.campos || [];
            
            if (lblTotal) lblTotal.textContent = `${campos.length} campos disponibles`;

            const systemTags = ['_hoy', '_fecha_corta', '_hora', '_usuario_emite', '_empresa_nombre', '_color_primario', '_logo_url'];
            
            let chipsHtml = systemTags.map(tag => 
                `<span class="badge bg-purple-lt tag-chip p-1 px-2" onclick="insertarTag('{{${tag}}}')" title="Variable Global"><i class="ti ti-bolt me-1"></i>{{${tag}}}</span>`
            ).join('');

            chipsHtml += campos.map(c => 
                `<span class="badge bg-blue-lt tag-chip p-1 px-2" onclick="insertarTag('{{${c.path}}}')" title="Tipo: ${c.tipo} | Ejemplo: ${c.ejemplo}">{{${c.path}}}</span>`
            ).join('');

            container.innerHTML = chipsHtml;

        } catch (e) {
            console.error('[DocumentBuilder] Error cargando campos:', e);
            container.innerHTML = '<span class="text-danger small">No se pudieron cargar los campos.</span>';
        }
    }

    window.insertarTag = function (tag) {
        const textarea = document.getElementById('doc-template-html');
        if (!textarea) return;

        const start = textarea.selectionStart;
        const end = textarea.selectionEnd;
        const text = textarea.value;

        textarea.value = text.substring(0, start) + tag + text.substring(end);
        textarea.focus();
        textarea.selectionStart = textarea.selectionEnd = start + tag.length;

        actualizarVistaPrevia();
    };

    async function generarDocumentoConIA() {
        const promptInput = document.getElementById('doc-prompt-ia');
        const promptText = promptInput?.value?.trim();
        const fuente = document.getElementById('doc-fuente-datos')?.value || 'clientes';
        const tipoDoc = document.getElementById('doc-categoria')?.value || 'atencion_cliente';
        const btn = document.getElementById('btn-doc-generar-ia');

        if (!promptText) {
            alert('Por favor escribe qué tipo de documento deseas que la IA diseñe.');
            promptInput?.focus();
            return;
        }

        if (btn) {
            btn.disabled = true;
            btn.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span> Diseñando con IA...';
        }

        try {
            const res = await window.callSecureAPI('SYS_DOCUMENTOS_GENERAR_IA', {
                promptUsuario: promptText,
                fuente_datos: fuente,
                tipo_documento: tipoDoc
            });

            if (res && res.html) {
                const editor = document.getElementById('doc-template-html');
                if (editor) {
                    editor.value = res.html;
                }
                
                const inputNombre = document.getElementById('doc-nombre');
                const inputCodigo = document.getElementById('doc-codigo');
                if (inputNombre && !inputNombre.value) {
                    inputNombre.value = promptText.substring(0, 35);
                }
                if (inputCodigo && !inputCodigo.value) {
                    inputCodigo.value = promptText.substring(0, 20).toUpperCase().replace(/[^A-Z0-9]/g, '_');
                }

                actualizarVistaPrevia();
                if (typeof window.showToast === 'function') {
                    window.showToast('Diseño generado exitosamente con IA.', 'success');
                }
            } else {
                throw new Error("No se recibió respuesta de la IA.");
            }

        } catch (e) {
            console.error('[DocumentBuilder] Error IA:', e);
            alert('Error al generar diseño con IA: ' + e.message);
        } finally {
            if (btn) {
                btn.disabled = false;
                btn.innerHTML = '<i class="ti ti-wand me-1"></i> Generar Diseño con IA';
            }
        }
    }

    async function actualizarVistaPrevia() {
        const previewContainer = document.getElementById('preview-hoja-container');
        const editor = document.getElementById('doc-template-html');
        const coleccion = document.getElementById('doc-fuente-datos')?.value || 'clientes';

        if (!previewContainer || !editor) return;

        const htmlContent = editor.value || '<div class="p-4 text-center text-muted">Plantilla vacía</div>';

        try {
            const res = await window.callSecureAPI('SYS_DOCUMENTOS_RENDERIZAR', {
                template_html: htmlContent,
                coleccion: coleccion
            });

            if (res && res.html) {
                previewContainer.innerHTML = res.html;
            }
        } catch (e) {
            console.error('[DocumentBuilder] Error en preview:', e);
            previewContainer.innerHTML = htmlContent;
        }
    }

    function actualizarVistaPreviaDelayed() {
        if (debounceTimer) clearTimeout(debounceTimer);
        debounceTimer = setTimeout(actualizarVistaPrevia, 400);
    }

    async function guardarPlantillaDocumento() {
        const codigo = document.getElementById('doc-codigo')?.value?.trim();
        const nombre = document.getElementById('doc-nombre')?.value?.trim();
        const descripcion = document.getElementById('doc-descripcion')?.value?.trim();
        const fuente_datos = document.getElementById('doc-fuente-datos')?.value;
        const categoria = document.getElementById('doc-categoria')?.value;
        const template_html = document.getElementById('doc-template-html')?.value;
        const btn = document.getElementById('btn-doc-guardar');

        if (!codigo || !nombre || !template_html) {
            alert('Por favor completa el código, el nombre y el contenido HTML del documento.');
            return;
        }

        if (btn) {
            btn.disabled = true;
            btn.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span> Guardando...';
        }

        try {
            const res = await window.callSecureAPI('SYS_DOCUMENTOS_GUARDAR', {
                codigo,
                nombre,
                descripcion,
                fuente_datos,
                categoria,
                template_html
            });

            if (typeof window.showToast === 'function') {
                window.showToast(res.message || 'Formato guardado con éxito.', 'success');
            } else {
                alert(res.message || 'Formato guardado con éxito.');
            }

            // Regresar al catálogo tras guardar
            setTimeout(() => {
                volverAlCatalogo();
            }, 800);

        } catch (e) {
            console.error('[DocumentBuilder] Error guardando:', e);
            alert('Error al guardar: ' + e.message);
        } finally {
            if (btn) {
                btn.disabled = false;
                btn.innerHTML = '<i class="ti ti-device-floppy me-1"></i> Guardar Formato';
            }
        }
    }

    function limpiarEditorDocumento() {
        if (confirm('¿Deseas restablecer el editor a la plantilla base?')) {
            document.getElementById('doc-template-html').value = DEFAULT_STARTER_TEMPLATE.trim();
            actualizarVistaPrevia();
        }
    }

    function imprimirVistaPrevia() {
        window.print();
    }

    // ── 4. INICIALIZACIÓN ───────────────────────────────────────────────────
    function initializeDocumentBuilder() {
        cargarGridFormatos();
    }

    // Exposición Global
    window.cargarGridFormatos = cargarGridFormatos;
    window.filtrarGridFormatos = filtrarGridFormatos;
    window.abrirEditorNuevoFormato = abrirEditorNuevoFormato;
    window.editarFormato = editarFormato;
    window.eliminarFormato = eliminarFormato;
    window.volverAlCatalogo = volverAlCatalogo;

    window.cargarCamposFuente = cargarCamposFuente;
    window.generarDocumentoConIA = generarDocumentoConIA;
    window.actualizarVistaPrevia = actualizarVistaPrevia;
    window.actualizarVistaPreviaDelayed = actualizarVistaPreviaDelayed;
    window.guardarPlantillaDocumento = guardarPlantillaDocumento;
    window.limpiarEditorDocumento = limpiarEditorDocumento;
    window.imprimirVistaPrevia = imprimirVistaPrevia;

    window.reportesDesigner_index = initializeDocumentBuilder;

    // Iniciar con la vista de catálogo
    initializeDocumentBuilder();

})();
