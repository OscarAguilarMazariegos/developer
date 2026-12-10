
/**
 * Archivo de Lógica para el Módulo de Auditoría (Frontend).
 * Proporciona una visualización de diferencias (diff) a nivel de texto para los cambios.
 */
function auditoria_index() {
    // Guard to prevent multiple initializations and inject styles
    if (document.body.dataset.auditoriaIndexLoaded) {
        return;
    }
    document.body.dataset.auditoriaIndexLoaded = 'true';

    // Inject CSS for highlighting changed text values
    const style = document.createElement('style');
    style.textContent = `
        .diff-changed {
            color: #dc3545; /* Bootstrap's danger color */
            font-weight: 600;
            background-color: #fff3f3;
            padding: 1px 3px;
            border-radius: 3px;
        }
    `;
    document.head.appendChild(style);

    // --- Helper Functions ---
    function escapeHtml(str) {
        if (typeof str !== 'string') return str;
        return str
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#039;");
    }

    /**
     * Recursively generates an HTML string representing the 'after' object,
     * with highlighting for values that differ from the 'before' object.
     */
    function highlightDiffs(before, after, indent = 0) {
        const indentStr = '  '.repeat(indent);

        if (typeof after !== 'object' || after === null) {
            const afterVal = JSON.stringify(after);
            if (afterVal !== JSON.stringify(before)) {
                return `<span class="diff-changed">${escapeHtml(afterVal)}</span>`;
            }
            return escapeHtml(afterVal);
        }

        if (Array.isArray(after)) {
            if (!Array.isArray(before)) { // Whole array is new
                return `<span class="diff-changed">${escapeHtml(JSON.stringify(after, null, 2))}</span>`;
            }

            const hasId = after.length > 0 && after[0] && typeof after[0] === 'object' && after[0]._id;
            const beforeMap = new Map();
            if (hasId && Array.isArray(before)) {
                before.forEach(item => item && item._id && beforeMap.set(item._id, item));
            }

            const items = after.map((item, index) => {
                let beforeItem;
                if (hasId && item && item._id) {
                    beforeItem = beforeMap.get(item._id);
                } else {
                    beforeItem = before[index];
                }
                return indentStr + '  ' + highlightDiffs(beforeItem, item, indent + 1);
            });
            return `[\n${items.join(',\n')}\n${indentStr}]`;
        }

        const keys = Object.keys(after);
        if (typeof before !== 'object' || before === null) before = {};

        const items = keys.map(key => {
            const keyHtml = `"${escapeHtml(key)}"`;
            const valHtml = highlightDiffs(before[key], after[key], indent + 1);
            return `${indentStr}  ${keyHtml}: ${valHtml}`;
        });
        return `{\n${items.join(',\n')}\n${indentStr}}`;
    }

    // --- API Functions ---

    async function fetchMasterRecords() {
        const searchForm = document.getElementById('audit-search-form');
        if (searchForm) await callFormDbAPI('getAuditMethods', searchForm, false, 'audit-master-list');
    }

    async function fetchDetailRecords(auditId) {
        const detailsIdInput = document.getElementById('audit-details-id-input');
        if (!detailsIdInput) return;
        detailsIdInput.value = auditId;
        try {
            const result = await callFormDbAPI('getAuditDetails', document.getElementById('audit-details-form'), false);
            if (result && result.status === 'success' && result.data && result.data.success) {
                renderDetailPanels(result.data.data, auditId);
            } else {
                throw new Error((result.data && result.data.message) || result.message || 'Error en la respuesta del API');
            }
        } catch (error) {
            console.error('Error al obtener detalles:', error);
            renderErrorPanels(`Error al cargar detalles: ${error.message}`);
        }
    }

    // --- Render and UI Functions ---

    function renderDetailPanels(details, auditId) {
        const [detailsTitle, beforePanel, afterPanel, noDetailsMessage, beforeContent, afterContent] = 
            ['details-title', 'before-panel', 'after-panel', 'no-details-message', 'before-content', 'after-content'].map(id => document.getElementById(id));
        
        if (!detailsTitle) return;

        detailsTitle.textContent = `Detalles del Registro: ${auditId}`;
        detailsTitle.classList.remove('d-none');
        noDetailsMessage.classList.add('d-none');

        const firstDetail = details[0];
        if (!firstDetail || !firstDetail.cambios || Object.keys(firstDetail.cambios).length === 0) {
            beforePanel.classList.add('d-none');
            afterPanel.classList.add('d-none');
            noDetailsMessage.textContent = 'No se registraron cambios específicos en esta operación.';
            noDetailsMessage.classList.remove('d-none');
            return;
        }

        beforePanel.classList.remove('d-none');
        afterPanel.classList.remove('d-none');

        const cambios = firstDetail.cambios;
        const beforeChanges = {};
        const afterChanges = {};

        for (const key in cambios) {
            if (Object.hasOwnProperty.call(cambios, key)) {
                beforeChanges[key] = cambios[key].antes;
                afterChanges[key] = cambios[key].despues;
            }
        }

        beforeContent.textContent = JSON.stringify(beforeChanges, null, 2);
        afterContent.innerHTML = highlightDiffs(beforeChanges, afterChanges);
    }

    function renderErrorPanels(message) {
        ['before-panel', 'after-panel'].forEach(id => document.getElementById(id)?.classList.add('d-none'));
        const noDetailsMessage = document.getElementById('no-details-message');
        if (noDetailsMessage) {
            noDetailsMessage.classList.remove('d-none');
            noDetailsMessage.textContent = message;
        }
    }

    // --- Event Delegation ---

    document.body.addEventListener('click', function(e) {
        const searchButton = e.target.closest('#audit-search-form button[type="submit"]');
        if (searchButton) {
            e.preventDefault();
            fetchMasterRecords();
            return;
        }

        const listItem = e.target.closest('#audit-master-list .list-group-item');
        if (listItem && listItem.dataset.auditId) {
            document.querySelectorAll('#audit-master-list .list-group-item').forEach(el => el.classList.remove('active'));
            listItem.classList.add('active');
            fetchDetailRecords(listItem.dataset.auditId);
            return;
        }
    });

    document.body.addEventListener('keypress', function(e) {
        const searchInput = e.target.closest('#audit-search-form input[name="search"]');
        if (searchInput && e.key === 'Enter') {
            e.preventDefault();
            fetchMasterRecords();
        }
    });

    // --- Initial Data Load ---
    setTimeout(fetchMasterRecords, 50);
}
