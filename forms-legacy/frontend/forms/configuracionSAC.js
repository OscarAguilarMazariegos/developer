/**
 * configuracionSAC.js  (frontend/src/js/forms/)
 * Lógica del panel de Configuración del Agente SAC.
 * Cargado dinámicamente vía logicFile por apiService.js
 */

(function () {
    'use strict';

    // ── Helper de llamada segura a la API si no existe globalmente ─────────────
    if (typeof window.callSecureAPI !== 'function') {
        window.callSecureAPI = async function (metodo, datos = {}, options = {}) {
            const token = localStorage.getItem('consultores_token');
            const response = await fetch('/api', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ token, metodo, datos })
            });
            const res = await response.json();
            if (!response.ok) throw new Error(res.message || `Error HTTP ${response.status}`);
            if (options.target) {
                const el = document.getElementById(options.target);
                if (el) {
                    if (res.data && res.data.textbody !== undefined) el.innerHTML = res.data.textbody;
                    else if (typeof res.data === 'string') el.innerHTML = res.data;
                }
            }
            return res.data !== undefined ? res.data : res;
        };
    }

    // ── Vista previa en vivo del saludo ──────────────────────────────────────
    function updatePreview() {
        const nombre     = document.getElementById('cfg-nombre-agente')?.value || 'Omnia';
        const saludo     = document.getElementById('cfg-saludo')?.value || '';
        const preview    = saludo
            .replace(/{nombre_agente}/g, '<b>' + nombre + '</b>')
            .replace(/{nombre}/g, '<b>Carlos Pérez</b>');
        const el = document.getElementById('preview-text');
        if (el) el.innerHTML = preview || '&nbsp;';
    }

    // ── Selección interactiva de Skin Card ───────────────────────────────────
    function seleccionarSkinCard(skinId) {
        const sel = document.getElementById('cfg-skin-predeterminado');
        if (sel && sel.value !== skinId) {
            sel.value = skinId;
        }

        // Desactivar todas las tarjetas
        document.querySelectorAll('.skin-option-card').forEach(card => {
            card.classList.remove('border-primary', 'shadow-sm', 'bg-primary-lt');
            card.classList.add('border');
            const icon = card.querySelector('i');
            if (icon) {
                icon.classList.remove('text-primary');
                icon.classList.add('text-muted');
            }
        });

        // Restaurar badges a su texto secundario
        document.querySelectorAll('[id^="skin-badge-"]').forEach(badge => {
            badge.className = 'badge bg-secondary-lt small';
            if (badge.dataset?.origBadge) {
                badge.textContent = badge.dataset.origBadge;
            }
        });

        // Activar tarjeta seleccionada
        const activeCard = document.getElementById('skin-card-' + skinId);
        if (activeCard) {
            activeCard.classList.add('border-primary', 'shadow-sm', 'bg-primary-lt');
            activeCard.classList.remove('border');
            const icon = activeCard.querySelector('i');
            if (icon) {
                icon.classList.add('text-primary');
                icon.classList.remove('text-muted');
            }
        }

        const activeBadge = document.getElementById('skin-badge-' + skinId);
        if (activeBadge) {
            if (!activeBadge.dataset?.origBadge) {
                activeBadge.dataset.origBadge = activeBadge.textContent.trim();
            }
            activeBadge.className = 'badge bg-primary text-white small';
            activeBadge.textContent = 'OFICIAL';
        }
    }

    // ── Guardar configuración ────────────────────────────────────────────────
    async function saveConfigSAC() {
        const btn = document.getElementById('btn-save-sac');
        if (!btn) return;
        btn.disabled = true;
        btn.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span> Guardando...';

        const payload = {
            accion:               'SYS_CONFIG_SAC_SAVE',
            skin_predeterminado:  document.getElementById('cfg-skin-predeterminado')?.value || 'default',
            nombre_agente:        document.getElementById('cfg-nombre-agente')?.value?.trim()  || '',
            saludo_personalizado: document.getElementById('cfg-saludo')?.value?.trim()         || '',
            puntos_saludo:        document.getElementById('cfg-puntos-saludo')?.value          || '',
            api_rag_url:          document.getElementById('cfg-api-rag')?.value?.trim()        || '',
            web_rag_url:          document.getElementById('cfg-web-rag')?.value?.trim()        || '',
            tono:                 document.getElementById('cfg-tono')?.value                   || 'profesional',
            idioma:               document.getElementById('cfg-idioma')?.value                 || 'es',
            ante_fuera_alcance:   document.getElementById('cfg-alcance')?.value               || 'escalar',
            industria:            document.getElementById('cfg-industria')?.value              || 'seguros',
            especialidad:         document.getElementById('cfg-especialidad')?.value?.trim()   || '',
            condiciones_proveedores: document.getElementById('cfg-condiciones-proveedores')?.value?.trim() || '',
            color_primario:       document.getElementById('cfg-color')?.value                 || '#0f766e',
            logo_url:             document.getElementById('cfg-logo')?.value?.trim()          || '',
            plantilla_ws:         document.getElementById('cfg-plantilla-ws')?.value?.trim()  || '',
            tickets_activos:      document.getElementById('cfg-tickets')?.checked  ?? true,
            archivos_activos:     document.getElementById('cfg-archivos')?.checked ?? true,
            ia_modelo:            document.getElementById('cfg-modelo')?.value || 'gemini-1.5-flash',
            ia_api_key:           document.getElementById('cfg-api-key')?.value?.trim() || '',
            max_interacciones_conversacion: parseInt(document.getElementById('cfg-interacciones')?.value) || 10,
            presupuesto_mensual:  parseFloat(document.getElementById('cfg-presupuesto')?.value) || 10.00,
            sandbox_activo:       document.getElementById('cfg-sandbox-activo')?.checked ?? false,
            sandbox_email:        document.getElementById('cfg-sandbox-email')?.value?.trim() || '',
            sandbox_telefono:     document.getElementById('cfg-sandbox-telefono')?.value?.trim() || '',

            // 1. NeoLink (NeoNet - Cobro Directo)
            neolink_activo:       document.getElementById('cfg-neolink-activo')?.checked ?? true,
            neolink_modo_demo:    document.getElementById('cfg-neolink-modo-demo')?.checked ?? true,
            neolink_mostrar_en_chatbot: document.getElementById('cfg-neolink-mostrar-en-chatbot')?.checked ?? true,
            neolink_merchant_id:  document.getElementById('cfg-neolink-merchant-id')?.value?.trim() || '',
            neolink_api_key:      document.getElementById('cfg-neolink-api-key')?.value?.trim() || '',

            // 2. VisaLink (VisaNet - Visacuotas)
            visalink_activo:      document.getElementById('cfg-visalink-activo')?.checked ?? true,
            visalink_modo_demo:   document.getElementById('cfg-visalink-modo-demo')?.checked ?? true,
            visalink_mostrar_en_chatbot: document.getElementById('cfg-visalink-mostrar-en-chatbot')?.checked ?? true,
            visalink_merchant_id: document.getElementById('cfg-visalink-merchant-id')?.value?.trim() || '',
            visalink_api_key:     document.getElementById('cfg-visalink-api-key')?.value?.trim() || '',
            visalink_visacuotas:  document.getElementById('cfg-visalink-visacuotas')?.checked ?? true,

            // 3. Pay Bi (Banco Industrial - Bi Cuotas)
            paybi_activo:         document.getElementById('cfg-paybi-activo')?.checked ?? true,
            paybi_modo_demo:      document.getElementById('cfg-paybi-modo-demo')?.checked ?? true,
            paybi_mostrar_en_chatbot: document.getElementById('cfg-paybi-mostrar-en-chatbot')?.checked ?? true,
            paybi_merchant_id:    document.getElementById('cfg-paybi-merchant-id')?.value?.trim() || '',
            paybi_api_key:        document.getElementById('cfg-paybi-api-key')?.value?.trim() || '',
            paybi_bicuotas:       document.getElementById('cfg-paybi-bicuotas')?.checked ?? true,
        };

        try {
            const result = await window.callSecureAPI('SYS_CONFIG_SAC_SAVE', payload);
            if (result && result.ok) {
                // Actualizar token en sesión si fue regenerado
                if (result.token) {
                    localStorage.setItem('consultores_token', result.token);
                }

                const msg = result.mensaje || '✅ Configuración y tema corporativo guardados exitosamente.';
                if (typeof window.showToast === 'function') {
                    window.showToast(msg, 'success');
                } else {
                    alert(msg);
                }

                // Si el skin corporativo es diferente al skin en pantalla, redirigir automáticamente
                if (result.skin_predeterminado) {
                    const skinToFileMap = {
                        'default': 'index.html',
                        'skin2': 'index2.html',
                        'skin3': 'index3.html',
                        'futurista': 'index4.html',
                        'bento': 'index5.html',
                        'linear': 'index6.html',
                        'macos': 'index7.html',
                        'bloomberg': 'index8.html',
                        'sap': 'index9.html',
                        'linux': 'index10.html',
                        'android': 'index11.html',
                        'facebook': 'index12.html',
                        'informix': 'index13.html',
                        'sybase': 'index14.html'
                    };
                    const targetFile = skinToFileMap[result.skin_predeterminado] || 'index.html';
                    const currentPath = window.location.pathname;
                    const isSameSkin = currentPath.endsWith(targetFile) || (targetFile === 'index.html' && (currentPath.endsWith('/') || currentPath.endsWith('/index.html')));

                    if (!isSameSkin) {
                        setTimeout(() => {
                            window.location.href = targetFile;
                        }, 1200);
                    }
                }
            } else {
                throw new Error(result?.mensaje || 'Error al guardar.');
            }
        } catch (e) {
            if (typeof window.showToast === 'function') {
                window.showToast('Error al guardar: ' + e.message, 'error');
            } else {
                alert('Error: ' + e.message);
            }
        } finally {
            btn.disabled = false;
            btn.innerHTML = '<i class="ti ti-device-floppy me-1"></i> Guardar Cambios';
        }
    }

    // ── Restablecer a defaults ───────────────────────────────────────────────
    async function resetConfigSAC() {
        if (!confirm('¿Estás seguro de restablecer la configuración a los valores predeterminados corporativos?')) return;

        const btn = document.getElementById('btn-reset-sac');
        if (btn) {
            btn.disabled = true;
            btn.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span> Restableciendo...';
        }

        try {
            const result = await window.callSecureAPI('SYS_CONFIG_SAC_RESET', { accion: 'SYS_CONFIG_SAC_RESET' });
            if (result && result.ok) {
                // Recargar la vista entera para reflejar los defaults
                await window.callSecureAPI('SYS_CONFIG_SAC', {}, { target: 'main-content' });
                if (typeof window.showToast === 'function') {
                    window.showToast('Configuración restablecida a valores predeterminados.', 'info');
                }
            } else {
                throw new Error(result?.mensaje || 'Error al restablecer.');
            }
        } catch (e) {
            if (typeof window.showToast === 'function') {
                window.showToast('Error al restablecer: ' + e.message, 'error');
            }
            if (btn) {
                btn.disabled = false;
                btn.innerHTML = '<i class="ti ti-refresh me-1"></i> Restablecer';
            }
        }
    }

    // ── Aplicar Skin Corporativo Inmediato ──────────────────────────────────
    async function aplicarSkinCorporativo() {
        const btnCorp = document.getElementById('btn-aplicar-skin-corporativo');
        const btnInline = document.getElementById('btn-aplicar-skin-inline');

        [btnCorp, btnInline].forEach(b => {
            if (b) {
                b.disabled = true;
                b.dataset.origHtml = b.innerHTML;
                b.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span> Aplicando...';
            }
        });

        try {
            await saveConfigSAC();
        } finally {
            [btnCorp, btnInline].forEach(b => {
                if (b) {
                    b.disabled = false;
                    if (b.dataset.origHtml) b.innerHTML = b.dataset.origHtml;
                }
            });
        }
    }

    // ── Registrar funciones globales y listeners ─────────────────────────────
    window.updatePreview           = updatePreview;
    window.seleccionarSkinCard     = seleccionarSkinCard;
    window.aplicarSkinCorporativo  = aplicarSkinCorporativo;
    window.saveConfigSAC           = saveConfigSAC;
    window.resetConfigSAC          = resetConfigSAC;

    // Actualizar preview al tipear en los campos de identidad
    ['cfg-nombre-agente', 'cfg-saludo'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.addEventListener('input', updatePreview);
    });

    // Actualizar etiqueta del color en vivo
    const colorPicker = document.getElementById('cfg-color');
    const colorLabel  = document.getElementById('cfg-color-label');
    if (colorPicker && colorLabel) {
        colorPicker.addEventListener('input', () => {
            colorLabel.textContent = colorPicker.value;
        });
    }

    window.saveConfigSAC = saveConfigSAC;
    window.resetConfigSAC = resetConfigSAC;

    // Llamada requerida por apiService._injectLogic() y callFormApi.js
    window.attachOmniaListeners = function () {
        ['cfg-nombre-agente', 'cfg-saludo'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.addEventListener('input', updatePreview);
        });
        const cp = document.getElementById('cfg-color');
        const cl = document.getElementById('cfg-color-label');
        if (cp && cl) cp.addEventListener('input', () => { cl.textContent = cp.value; });

        // Listeners dedicados para Aplicar a Todo el Corporativo
        const btnCorp = document.getElementById('btn-aplicar-skin-corporativo');
        if (btnCorp) btnCorp.onclick = aplicarSkinCorporativo;
        const btnInline = document.getElementById('btn-aplicar-skin-inline');
        if (btnInline) btnInline.onclick = aplicarSkinCorporativo;
        
        // Inicializar listeners de WhatsApp
        if (document.getElementById('whatsapp-config-container') || document.getElementById('wa-connection-container')) {
            initWhatsAppConfig();
        }

        // Inicializar listeners de Email OAuth2 (Google Workspace / Gmail)
        if (document.getElementById('email-oauth-container')) {
            initEmailOAuthConfig();
        }
    };

    window.configuracionSAC_index = function () {
        if (typeof window.attachOmniaListeners === 'function') {
            window.attachOmniaListeners();
        }
    };

    // ── Lógica de Configuración de WhatsApp Multi-Tenant ─────────────────────
    let waPollingInterval = null;

    function initWhatsAppConfig() {
        stopWaPolling(); // Limpiar cualquier polling previo

        const btnConnect = document.getElementById('btn-wa-connect');
        const btnDisconnect = document.getElementById('btn-wa-disconnect');
        const btnCancelQR = document.getElementById('btn-wa-cancel-qr');
        
        if (btnConnect) {
            btnConnect.onclick = () => {
                showWaPanel('wa-loading');
                callWaApiAction('connect');
            };
        }

        if (btnDisconnect) {
            btnDisconnect.onclick = () => {
                if (confirm('¿Estás seguro que deseas desvincular el dispositivo actual? Se cerrará la sesión de WhatsApp.')) {
                    showWaPanel('wa-loading');
                    callWaApiAction('disconnect');
                }
            };
        }

        if (btnCancelQR) {
            btnCancelQR.onclick = () => {
                showWaPanel('wa-loading');
                callWaApiAction('disconnect');
            };
        }

        // Estado inicial
        checkWaStatus();
    }

    function showWaPanel(panelId) {
        const panels = ['wa-loading', 'wa-disconnected', 'wa-qr-ready', 'wa-connected'];
        panels.forEach(p => {
            const el = document.getElementById(p);
            if (el) {
                if (p === panelId) {
                    el.classList.remove('d-none');
                } else {
                    el.classList.add('d-none');
                }
            }
        });
    }

    let waConnectingMode = false;

    async function callWaApiAction(action) {
        try {
            const empresaId = document.getElementById('sac-empresa-id')?.value || 
                              document.querySelector('input[name="empresa_id"]')?.value || 
                              '';
            const data = await window.callSecureAPI('SAC_WHATSAPP_CONFIG', { action: action, empresa_id: empresaId });
            
            if (action === 'connect') {
                waConnectingMode = true;
                showWaPanel('wa-loading');
                startWaPolling();
                setTimeout(() => checkWaStatus(), 1200);
                return;
            }

            if (action === 'disconnect') {
                waConnectingMode = false;
                stopWaPolling();
                showWaPanel('wa-disconnected');
                setTimeout(() => checkWaStatus(), 1000);
                return;
            }

            const responseData = (data && data.customData) ? data.customData : (data && data.status ? data : null);

            if (responseData) {
                handleWaStatusResponse(responseData);
            } else {
                showWaPanel('wa-disconnected');
            }
        } catch (e) {
            console.error('[WhatsApp SAC] Error en acción:', action, e);
            if (!waConnectingMode) {
                showWaPanel('wa-disconnected');
            }
        }
    }

    function checkWaStatus() {
        callWaApiAction('status');
    }

    function startWaPolling() {
        if (waPollingInterval) clearInterval(waPollingInterval);
        waPollingInterval = setInterval(() => {
            checkWaStatus();
        }, 2500);
    }

    function stopWaPolling() {
        if (waPollingInterval) {
            clearInterval(waPollingInterval);
            waPollingInterval = null;
        }
    }

    function handleWaStatusResponse(data) {
        if (!data) return;

        if (data.status === 'CONNECTED') {
            waConnectingMode = false;
            stopWaPolling();
            showWaPanel('wa-connected');
        } else if (data.status === 'QR_READY' && data.qr) {
            waConnectingMode = false;
            showWaPanel('wa-qr-ready');
            renderWaQR(data.qr);
            if (!waPollingInterval) startWaPolling();
        } else if (data.status === 'CONNECTING' || data.status === 'INITIALIZING' || waConnectingMode) {
            showWaPanel('wa-loading');
            if (!waPollingInterval) startWaPolling();
        } else {
            stopWaPolling();
            showWaPanel('wa-disconnected');
        }
    }

    function renderWaQR(qrString) {
        const container = document.getElementById('qrcode-canvas-container');
        if (!container || !qrString) return;
        
        container.innerHTML = '';
        
        const canvas = document.createElement('canvas');
        canvas.style.maxWidth = '100%';
        canvas.style.borderRadius = '8px';
        container.appendChild(canvas);

        let rendered = false;

        function drawCanvas() {
            if (typeof QRCode !== 'undefined' && typeof QRCode.toCanvas === 'function') {
                QRCode.toCanvas(canvas, qrString, { width: 240, margin: 2 }, function (error) {
                    if (error) {
                        console.error('[WhatsApp SAC] Error renderizando QR en canvas:', error);
                        renderFallback();
                    } else {
                        rendered = true;
                    }
                });
            } else {
                renderFallback();
            }
        }

        function renderFallback() {
            if (rendered) return;
            const img = document.createElement('img');
            img.src = `https://api.qrserver.com/v1/create-qr-code/?data=${encodeURIComponent(qrString)}&size=240x240&margin=4`;
            img.alt = 'Código QR de WhatsApp';
            img.style.width = '240px';
            img.style.height = '240px';
            img.style.borderRadius = '8px';
            container.innerHTML = '';
            container.appendChild(img);
        }

        if (typeof QRCode !== 'undefined' && typeof QRCode.toCanvas === 'function') {
            drawCanvas();
        } else {
            const script = document.createElement('script');
            script.src = 'https://cdn.jsdelivr.net/npm/qrcode@1.5.1/build/qrcode.min.js';
            script.onload = () => drawCanvas();
            script.onerror = () => renderFallback();
            document.head.appendChild(script);
            setTimeout(() => { if (!rendered) renderFallback(); }, 2000);
        }
    }

    // ── Email OAuth2 Multi-Tenant ──────────────────────────────────────────
    function showEmailPanel(panelId) {
        const panels = ['email-loading', 'email-disconnected', 'email-connected'];
        panels.forEach(p => {
            const el = document.getElementById(p);
            if (el) {
                el.classList.toggle('d-none', p !== panelId);
            }
        });
    }

    async function checkEmailOAuthStatus() {
        const empresaId = parseInt(window.userContext?.empresa_id || window.userContext?.companyId || window.userContext?.empresa || 100);
        try {
            const res = await fetch(`/api/oauth/email/status?empresa_id=${empresaId}`);
            const data = await res.json();
            if (data && data.conectado) {
                const accEl = document.getElementById('email-connected-account');
                if (accEl) accEl.textContent = data.email || 'Conectado';
                showEmailPanel('email-connected');
            } else {
                showEmailPanel('email-disconnected');
            }
        } catch (e) {
            console.error('[EmailOAuth] Error consultando status:', e);
            showEmailPanel('email-disconnected');
        }
    }

    function initEmailOAuthConfig() {
        const empresaId = parseInt(window.userContext?.empresa_id || window.userContext?.companyId || window.userContext?.empresa || 100);
        const btnConnect = document.getElementById('btn-email-connect-google');
        const btnDisconnect = document.getElementById('btn-email-disconnect');
        const btnSync = document.getElementById('btn-email-test-sync');

        // Consultar estado inicial
        checkEmailOAuthStatus();

        if (btnConnect) {
            btnConnect.onclick = () => {
                const connectUrl = `/api/oauth/email/google/connect?empresa_id=${empresaId}`;
                const popup = window.open(
                    connectUrl,
                    'GoogleOAuthEmail',
                    'width=600,height=700,status=no,toolbar=no,menubar=no,location=no'
                );

                const messageListener = (event) => {
                    if (event.data && event.data.type === 'EMAIL_OAUTH_SUCCESS') {
                        window.removeEventListener('message', messageListener);
                        if (typeof window.showToast === 'function') {
                            window.showToast(`✅ Cuenta ${event.data.email} conectada exitosamente.`, 'success');
                        }
                        checkEmailOAuthStatus();
                    }
                };
                window.addEventListener('message', messageListener);
            };
        }

        if (btnDisconnect) {
            btnDisconnect.onclick = async () => {
                if (!confirm('¿Estás seguro de desvincular esta cuenta de correo? El agente dejará de procesar correos de esta bandeja.')) return;
                btnDisconnect.disabled = true;
                btnDisconnect.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span> Desvinculando...';
                try {
                    const res = await fetch('/api/oauth/email/disconnect', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ empresa_id: empresaId })
                    });
                    const result = await res.json();
                    if (result && result.success) {
                        if (typeof window.showToast === 'function') {
                            window.showToast('Cuenta de correo desvinculada.', 'info');
                        }
                        checkEmailOAuthStatus();
                    }
                } catch (e) {
                    console.error('[EmailOAuth] Error al desvincular:', e);
                } finally {
                    btnDisconnect.disabled = false;
                    btnDisconnect.innerHTML = '<i class="ti ti-plug-x me-1"></i> Desvincular Correo';
                }
            };
        }

        if (btnSync) {
            btnSync.onclick = async () => {
                btnSync.disabled = true;
                btnSync.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span> Sincronizando...';
                try {
                    const res = await fetch('/api/oauth/email/sync', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ empresa_id: empresaId })
                    });
                    const result = await res.json();
                    if (result && result.success) {
                        if (typeof window.showToast === 'function') {
                            window.showToast('Sincronización completada exitosamente.', 'success');
                        } else {
                            alert('Sincronización completada exitosamente.');
                        }
                    } else {
                        throw new Error(result?.error || 'Fallo al sincronizar.');
                    }
                } catch (e) {
                    alert('Error en sincronización: ' + e.message);
                } finally {
                    btnSync.disabled = false;
                    btnSync.innerHTML = '<i class="ti ti-refresh me-1"></i> Probar Sincronización';
                }
            };
        }

        checkEmailOAuthStatus();
    }

    // Inicializar de inmediato y con fallback por si el DOM terminó de renderizar
    function triggerInitializers() {
        if (document.getElementById('whatsapp-config-container') || document.getElementById('wa-connection-container')) {
            initWhatsAppConfig();
        }
        if (document.getElementById('email-oauth-container')) {
            initEmailOAuthConfig();
        }
    }

    triggerInitializers();
    setTimeout(triggerInitializers, 300);

})();
