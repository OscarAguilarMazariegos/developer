// Archivo: frontend/src/logic/RRHH/empleados.js
// Lógica de Interfaz Completa y Extendida - OMNIA 2026

/**
 * UTILIDAD: Serializa un formulario a un objeto JSON profundo (Deep Merge)
 * Convierte "identificacion.cui" en { identificacion: { cui: "..." } }
 */
window.serializeForm = function (formElement) {
    const formData = new FormData(formElement);
    const obj = {};

    for (let [key, value] of formData.entries()) {
        const keys = key.split('.');
        let current = obj;

        for (let i = 0; i < keys.length; i++) {
            const k = keys[i];
            if (i === keys.length - 1) {
                // Conversión de tipos básica
                if (value === '' || value === null) {
                    current[k] = null;
                } else if (!isNaN(value) && formElement.elements[key]?.type === 'number') {
                    current[k] = parseFloat(value);
                } else {
                    current[k] = value;
                }
            } else {
                current[k] = current[k] || {};
                current = current[k];
            }
        }
    }
    return obj;
};

/**
 * Validación de CUI (Guatemala)
 */
function validarCUI(cui) {
    if (!cui) return false;
    const cuiRegExp = /^[0-9]{13}$/;
    if (!cuiRegExp.test(cui)) return false;
    const depto = parseInt(cui.substring(9, 11), 10);
    const muni = parseInt(cui.substring(11, 13), 10);
    return (depto >= 1 && depto <= 22 && muni >= 1);
}

/**
 * Paginación y Búsqueda
 */
function fetchPage(page) {
    const searchTerm = document.getElementById('input-empleado-search')?.value || '';
    window.callFormGenAPI("ListarEmpleados", false, { search: searchTerm, page: page, carpeta: "RRHH" });
}

/**
 * RE-INDEXACIÓN DE ARRAYS
 */
function reindexTable(tbodyId) {
    const tbody = document.getElementById(tbodyId);
    if (!tbody) return;
    const rows = tbody.querySelectorAll('tr');
    rows.forEach((row, index) => {
        row.querySelectorAll('input, select, textarea').forEach(input => {
            const name = input.getAttribute('name');
            if (name) {
                const newName = name.replace(/\[\d+\]/, `[${index}]`);
                input.setAttribute('name', newName);
            }
        });
    });
}

// ========================================================================================
// DELEGACIÓN DE EVENTOS
// ========================================================================================
if (typeof empleadosListenersAdded === 'undefined') {
    var empleadosListenersAdded = true;

    document.addEventListener('click', function (e) {

        // --- EVENTO DE PAGINACIÓN ---
        const pageBtn = e.target.closest('.page-link');
        if (pageBtn) {
            e.preventDefault();
            const page = pageBtn.getAttribute('data-page');
            if (page) fetchPage(page);
        }

        // --- ACCIONES MAESTRAS ---
        if (e.target.closest('.action-empleado-find')) fetchPage(1);
        if (e.target.closest('.action-empleado-create')) window.callFormGenAPI("formAddEmpleado", false, { carpeta: "RRHH" });
        if (e.target.closest('.action-empleado-grid')) window.callFormGenAPI("ListarEmpleados", false, { carpeta: "RRHH" });

        const editBtn = e.target.closest('.action-edit-empleado');
        if (editBtn) {
            const id = editBtn.getAttribute('data-empleado-id');
            window.callFormGenAPI("formAddEmpleado", false, { _id: id, carpeta: "RRHH" });
        }

        // --- ELIMINACIÓN Y RE-INDEXACIÓN ---
        const removeBtn = e.target.closest('.action-remove-row');
        if (removeBtn) {
            const targetId = removeBtn.getAttribute('data-target');
            removeBtn.closest('tr').remove();
            reindexTable(targetId);
        }

        // --- PERSISTENCIA (SAVE) ---
        if (e.target.closest('.action-empleado-save')) {
            const form = document.getElementById('form-add-empleado');
            if (!form) return;

            // Usamos la función inyectada arriba
            const formData = window.serializeForm(form);

            // Validaciones (Ajustadas a la nueva estructura)
            if (!validarCUI(formData.identificacion?.cui)) {
                return window.toastr.error("El CUI debe ser válido (13 dígitos).");
            }
            if (!formData.identificacion?.nombres?.primer) {
                return window.toastr.error("El primer nombre es requerido.");
            }
            if (!formData.identificacion?.apellidos?.primer) {
                return window.toastr.error("El primer apellido es requerido.");
            }

            // Llamada al API
            window.callFormGenAPI("InsertEmpleado", true, { ...formData, carpeta: "RRHH" }, (res) => {
                window.toastr.success("Expediente guardado exitosamente.");
                window.callFormGenAPI("ListarEmpleados", false, { carpeta: "RRHH" });
            });
        }

        // --- EXPORTACIÓN MINTRAB CSV ---
        if (e.target.closest('.action-export-mintrab-csv')) {
            window.exportMintrabCSV();
        }

        // --- BUSCAR AL PRESIONAR ENTER EN EL INPUT ---
        document.addEventListener('keydown', function (e) {
            if (e.target.id === 'input-empleado-search' && e.key === 'Enter') {
                fetchPage(1);
            }
        });
    });
}

/**
 * Lógica de Exportación para Reporte MINTRAB
 * Parsea la tabla de pre-visualización y genera el archivo CSV
 */
window.exportMintrabCSV = function () {
    const table = document.getElementById('tabla-mintrab-datos');
    if (!table) return window.toastr.error("No se encontró la tabla de datos para exportar.");

    const rows = Array.from(table.querySelectorAll('tr'));

    const csvContent = rows.map(row => {
        const columns = Array.from(row.querySelectorAll('th, td'));
        return columns.map(column => {
            let content = column.innerText.trim().replace(/"/g, '""'); // Escapar comillas
            return '"' + content + '"';
        }).join(';');
    }).join('\n');

    const blob = new Blob(["\uFEFF" + csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);

    const now = new Date();
    const ts = now.getFullYear() + "" + (now.getMonth() + 1) + "" + now.getDate() + "_" + now.getHours() + "" + now.getMinutes();

    link.setAttribute('href', url);
    link.setAttribute('download', 'Reporte_MINTRAB_' + ts + '.csv');
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.toastr.success("Descarga de reporte iniciada.");
};

/**
 * Función de Inicialización
 */
function empleados(datos) {
    console.log("Módulo RRHH - Inicializado");

    // Inicializar Tabs de Bootstrap manualmente si es necesario
    const tabEls = document.querySelectorAll('#form-add-empleado .nav-link');
    tabEls.forEach(el => {
        el.addEventListener('click', function (e) {
            e.preventDefault();
            const tab = new bootstrap.Tab(el);
            tab.show();
        });
    });
}

window.empleados = empleados;
window.empleados_index = empleados;