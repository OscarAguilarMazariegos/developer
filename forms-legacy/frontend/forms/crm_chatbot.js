/**
 * Omnia CorredurIA - Chatbot de Inteligencia CRM
 * Archivo: crm_chatbot.js
 * --------------
 * Lógica de UI para el chatbot de CRM. Maneja notas de texto, voz y subida de archivos
 * de forma síncrona para una experiencia de usuario interactiva.
 */

// Funciones para el Indicador de Carga (se mantienen, son útiles para cualquier operación)
function showProcessingIndicator() {
    const indicator = document.getElementById('chat-processing-indicator');
    const sendButton = document.getElementById('chat-btn-send');
    if (indicator) indicator.style.display = 'flex';
    if (sendButton) sendButton.disabled = true;
}

function hideProcessingIndicator() {
    const indicator = document.getElementById('chat-processing-indicator');
    const sendButton = document.getElementById('chat-btn-send');
    if (indicator) indicator.style.display = 'none';
    if (sendButton) sendButton.disabled = false;
}

function crm_chatbot_index() {
    const chatInput = document.getElementById('chat-input-text');
    const chatContainer = document.getElementById('omnia-chat-body');
    const btnSend = document.getElementById('chat-btn-send');
    const btnMic = document.getElementById('chat-btn-mic');
    const btnAttach = document.getElementById('chat-btn-attach');
    const fileInput = document.getElementById('chat-input-file');
    let selectedFile = null;

    const enviar_saludo_inicial = () => {
        if (!chatContainer || chatContainer.querySelector('.chat-item-omnia')) return;
        const saludoHtml = `
            <div class="chat-item chat-item-omnia mb-3">
                <div class="chat-bubble shadow-sm border-start border-primary border-3">
                    <div class="chat-bubble-body">
                        <div class="d-flex align-items-center mb-1">
                            <span class="avatar avatar-xs bg-primary-lt text-primary me-2"><i class="ti ti-robot"></i></span>
                            <span class="fw-bold text-primary">CRM IA</span>
                        </div>
                        <p class="mb-0 text-dark">
                            ¡Hola! Soy tu <strong>asistente inteligente de CRM</strong>. Estoy listo para registrar tus notas. ¿Qué tienes para mí?
                        </p>
                    </div>
                </div>
            </div>`;
        chatContainer.innerHTML = saludoHtml;
    };

    enviar_saludo_inicial();

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    let recognition = null;
    let isRecording = false;

    if (SpeechRecognition) {
        recognition = new SpeechRecognition();
        recognition.lang = 'es-ES';
        recognition.interimResults = false;
        recognition.continuous = false;

        recognition.onresult = (event) => {
            const transcript = event.results[0][0].transcript;
            if (chatInput) chatInput.value = transcript;
            processNote(transcript);
        };

        recognition.onend = () => {
            isRecording = false;
            if (btnMic) {
                btnMic.classList.remove('btn-danger', 'animate-pulse');
                btnMic.classList.add('btn-outline-primary');
            }
        };
    }

    const processNote = async (text) => {
        showProcessingIndicator();
        try {
            if (selectedFile) {
                // --- INICIO: LÓGICA DE SUBIDA SÍNCRONA (RESTAURADA) ---
                const formData = new FormData();
                formData.append('nota_texto', text);
                formData.append('file', selectedFile, selectedFile.name);
                formData.append('token', window.omnia_token);

                const userContextEl = document.getElementById('userContextData');
                if (userContextEl && userContextEl.value) {
                    formData.append('userContext', userContextEl.value);
                }

                const response = await fetch('/api/crm/uploadNota', {
                    method: 'POST',
                    body: formData
                });

                if (!response.ok) {
                    const errorData = await response.json().catch(() => ({ message: 'Error desconocido en el servidor' }));
                    throw new Error(errorData.message);
                }

                const result = await response.json();

                // El backend ahora devuelve un resultado completo, igual que las notas de texto.
                if (result.status === "success") {
                    render_success_ui(result.data);
                } else if (result.status === "needs_confirmation") {
                    render_confirmation_ui(result);
                } else {
                    throw new Error(result.message || "Ocurrió un error inesperado.");
                }
                // --- FIN: LÓGICA DE SUBIDA SÍNCRONA (RESTAURADA) ---

            } else {
                // --- LÓGICA DE NOTA DE TEXTO (SE MANTIENE IGUAL) ---
                const virtualForm = document.createElement('form');
                const inputs = {
                    'nota_texto': text,
                    'cliente_id': window.current_cliente_id || '',
                    'session_token': window.omnia_token,
                    'timestamp': Date.now()
                };

                Object.keys(inputs).forEach(key => {
                    const input = document.createElement('input');
                    input.type = 'hidden';
                    input.name = key;
                    input.value = inputs[key];
                    virtualForm.appendChild(input);
                });

                const response = await callFormDbAPI('crm_ingesta_nota', virtualForm);
                
                if (response.status === "success") {
                    render_success_ui(response.data);
                    if (text.toLowerCase().includes('cotizar') || text.toLowerCase().includes('póliza')) {
                        abrir_cotizador_auto_omnia(response);
                    }
                } else if (response.status === "needs_confirmation") {
                    render_confirmation_ui(response);
                }
            }
        } catch (error) {
            console.error("Error en el flujo del Chatbot:", error);
            const errorHtml = `
                <div class="chat-item chat-item-omnia mb-3">
                    <div class="chat-bubble shadow-sm border-start border-danger border-3">
                        <div class="chat-bubble-body">
                            <div class="fw-bold text-danger mb-1">Error</div>
                            <p class="mb-0 text-dark">Lo siento, ha ocurrido un error al procesar tu nota: ${error.message}</p>
                        </div>
                    </div>
                </div>`;
            if(chatContainer) {
                chatContainer.insertAdjacentHTML('beforeend', errorHtml);
                chatContainer.scrollTop = chatContainer.scrollHeight;
            }
        } finally {
            // Limpieza general (siempre se ejecuta)
            hideProcessingIndicator();
            if (chatInput) {
                chatInput.value = '';
                chatInput.placeholder = 'Habla o escribe con Omnia...';
            }
            if (fileInput) {
                fileInput.value = '';
            }
            selectedFile = null;
        }
    };

    // Listeners de eventos (sin cambios)
    if (btnSend) {
        btnSend.addEventListener('click', () => {
            const text = chatInput ? chatInput.value.trim() : '';
            if (text || selectedFile) {
                processNote(text);
            }
        });
    }

    if (btnMic) {
        btnMic.addEventListener('click', () => {
            if (!recognition) return alert("Navegador no compatible con voz.");
            if (isRecording) {
                recognition.stop();
            } else {
                isRecording = true;
                btnMic.classList.remove('btn-outline-primary');
                btnMic.classList.add('btn-danger', 'animate-pulse');
                recognition.start();
            }
        });
    }

    if (btnAttach) {
        btnAttach.addEventListener('click', () => fileInput.click());
    }

    if (fileInput) {
        fileInput.addEventListener('change', () => {
            if (fileInput.files.length > 0) {
                selectedFile = fileInput.files[0];
                if(chatInput) chatInput.placeholder = `Adjunto: ${selectedFile.name}`;
            }
        });
    }
}

// Funciones de renderizado (sin cambios)
function abrir_cotizador_auto_omnia(res) {
    const alertHtml = `
        <div class="chat-item chat-item-omnia mb-3">
            <div class="chat-bubble bg-blue-lt border border-blue">
                <div class="chat-bubble-body">
                    <i class="ti ti-car me-1"></i> <strong>Sugerencia:</strong> He detectado una solicitud de cotización.
                    <button class="btn btn-sm btn-primary ms-2" onclick="alert('Abriendo Cotizador...')">Cotizar Ahora</button>
                </div>
            </div>
        </div>`;
    document.getElementById('omnia-chat-body').insertAdjacentHTML('beforeend', alertHtml);
}

function render_success_ui(res) {
    const chatContainer = document.getElementById('omnia-chat-body');
    if (!res || !chatContainer) return;
    const d = res.detalles || {};
    
    let badgesHtml = '';
    if (d.vinculos > 0)    badgesHtml += `<span class="badge bg-purple-lt m-1"><i class="ti ti-users me-1"></i> ${d.vinculos} Vínculo(s)</span>`;
    if (d.oportunidades > 0) badgesHtml += `<span class="badge bg-green-lt m-1"><i class="ti ti-trending-up me-1"></i> ${d.oportunidades} Oportunidad</span>`;
    if (d.hitos > 0)       badgesHtml += `<span class="badge bg-orange-lt m-1"><i class="ti ti-calendar-event me-1"></i> ${d.hitos} Hito(s)</span>`;
    if (d.insights > 0)    badgesHtml += `<span class="badge bg-info-lt m-1"><i class="ti ti-bulb me-1"></i> ${d.insights} Insight(s)</span>`;

    const messageHtml = `
        <div class="chat-item chat-item-omnia mb-3">
            <div class="chat-bubble shadow-sm border-start border-success border-3">
                <div class="chat-bubble-body">
                    <div class="fw-bold text-success mb-1">CRM IA: Información Procesada</div>
                    <p class="mb-2 text-dark">"${res.resumen}"</p>
                    <div class="d-flex flex-wrap">${badgesHtml}</div>
                </div>
            </div>
        </div>`;

    chatContainer.insertAdjacentHTML('beforeend', messageHtml);
    chatContainer.scrollTop = chatContainer.scrollHeight;
}

function render_confirmation_ui(res) {
    const chatContainer = document.getElementById('omnia-chat-body');
    if (!chatContainer) return;

    const dataPendiente = JSON.stringify(res.temp_data).replace(/'/g, "&apos;");

    const confirmationHtml = `
        <div class="chat-item chat-item-omnia mb-3">
            <div class="chat-bubble shadow-sm border-start border-warning border-3">
                <div class="chat-bubble-body">
                    <div class="fw-bold text-warning mb-2"><i class="ti ti-help"></i> Confirmación de Identidad</div>
                    <p class="mb-3 text-dark">${res.message}</p>
                    <div class="d-grid gap-2">
                        <button class="btn btn-primary btn-sm w-100" onclick='crm_confirmar_cliente_nuevo(${dataPendiente})'>Crear como Nuevo Prospecto</button>
                        <button class="btn btn-outline-secondary btn-sm w-100" onclick="document.getElementById('chat-input-text').focus()">Corregir Nombre</button>
                    </div>
                </div>
            </div>
        </div>`;
    chatContainer.insertAdjacentHTML('beforeend', confirmationHtml);
    chatContainer.scrollTop = chatContainer.scrollHeight;
}

async function crm_confirmar_cliente_nuevo(tempData) {
    showProcessingIndicator();
    try {
        const virtualForm = document.createElement('form');
        const inputs = {
            'raw_data': JSON.stringify(tempData),
            'force_create': 'true',
            'session_token': window.omnia_token,
            'timestamp': Date.now()
        };

        Object.keys(inputs).forEach(key => {
            const input = document.createElement('input');
            input.type = 'hidden';
            input.name = key;
            input.value = inputs[key];
            virtualForm.appendChild(input);
        });

        const response = await callFormDbAPI('crm_ingesta_nota', virtualForm);
        if (response.status === "success") {
            const chatBody = document.getElementById('omnia-chat-body');
            const lastMessage = chatBody.lastElementChild;
            if (lastMessage && lastMessage.querySelector('.btn-primary')) {
                 lastMessage.style.display = 'none';
            }
            render_success_ui(response.data);
        }
    } catch (e) { 
        console.error("Error al confirmar nuevo cliente:", e);
    } finally {
        hideProcessingIndicator();
    }
}
