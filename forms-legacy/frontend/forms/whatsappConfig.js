/**
 * Lógica del Frontend para la configuración de WhatsApp Multi-Tenant
 */

(function () {
    let waPollingInterval = null;

    function initWhatsAppConfig() {
        console.log("Inicializando configuración de WhatsApp...");
        
        const btnConnect = document.getElementById('btn-wa-connect');
        const btnDisconnect = document.getElementById('btn-wa-disconnect');
        const btnCancel = document.getElementById('btn-wa-cancel-qr');
        
        if (btnConnect) {
            btnConnect.addEventListener('click', () => {
                showPanel('wa-loading');
                callApiAction('connect');
            });
        }

        if (btnDisconnect) {
            btnDisconnect.addEventListener('click', () => {
                if (confirm("¿Estás seguro de que quieres desvincular el dispositivo? El bot dejará de funcionar para este número.")) {
                    showPanel('wa-loading');
                    callApiAction('disconnect');
                }
            });
        }

        if (btnCancel) {
            btnCancel.addEventListener('click', () => {
                stopPolling();
                showPanel('wa-disconnected');
            });
        }

        // Estado inicial
        checkStatus();
    }

    function showPanel(panelId) {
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

    async function callApiAction(action) {
        try {
            const data = await window.callSecureAPI('SAC_WHATSAPP_CONFIG', { action: action });
            
            if (data && data.customData) {
                handleStatusResponse(data.customData);
            } else {
                showPanel('wa-disconnected');
            }
        } catch (e) {
            console.error(e);
            showPanel('wa-disconnected');
        }
    }

    function checkStatus() {
        callApiAction('status');
    }

    function startPolling() {
        if (waPollingInterval) clearInterval(waPollingInterval);
        waPollingInterval = setInterval(() => {
            checkStatus();
        }, 3000); // Poll cada 3 segundos
    }

    function stopPolling() {
        if (waPollingInterval) {
            clearInterval(waPollingInterval);
            waPollingInterval = null;
        }
    }

    function handleStatusResponse(data) {
        if (!data) return;

        if (data.status === 'CONNECTED') {
            stopPolling();
            showPanel('wa-connected');
        } else if (data.status === 'QR_READY' && data.qr) {
            showPanel('wa-qr-ready');
            renderQR(data.qr);
            startPolling(); // Seguir preguntando hasta que se conecte
        } else if (data.status === 'CONNECTING') {
            showPanel('wa-loading');
            startPolling(); // Seguir preguntando hasta que haya QR o se conecte
        } else {
            stopPolling();
            showPanel('wa-disconnected');
        }
    }

    function renderQR(qrString) {
        const container = document.getElementById('qrcode-canvas-container');
        if (!container) return;
        
        container.innerHTML = ''; // Limpiar anterior
        
        const canvas = document.createElement('canvas');
        container.appendChild(canvas);

        if (typeof QRCode !== 'undefined') {
            QRCode.toCanvas(canvas, qrString, { width: 250, margin: 2 }, function (error) {
                if (error) console.error(error);
            });
        } else {
            const script = document.createElement('script');
            script.src = 'https://cdn.jsdelivr.net/npm/qrcode@1.5.1/build/qrcode.min.js';
            script.onload = () => {
                QRCode.toCanvas(canvas, qrString, { width: 250, margin: 2 }, function (error) {
                    if (error) console.error(error);
                });
            };
            document.head.appendChild(script);
        }
    }

    // Inicializar cuando se cargue el DOM o el archivo
    setTimeout(initWhatsAppConfig, 200);
})();
