// Archivo: frontend/src/logic/coberturas.js

// Este archivo adjunta los event listeners a los botones del Grid y el Formulario
// generados por los Façades del backend.

function attachOmniaListeners() {
    console.log("Iniciando attachOmniaListeners para Coberturas: Adjuntando listeners...");
    
    // --- Selectores Globales ---
    const botCreate = document.querySelectorAll('.action-create');    
    const botSave = document.querySelectorAll('.action-save');    
    const botGrid = document.querySelectorAll('.action-grid');       
    const botFind = document.querySelectorAll('.action-find');       
    const query = document.getElementById('input-cobertura-search');     
    const form  = document.getElementById('form-add-cobertura'); // ID del formulario
    
    // --- Selectores Específicos del Grid ---
    const botEditar = document.querySelectorAll('.action-edit');
    const botDelete = document.querySelectorAll('.action-delete');

    // ===============================================
    // 0. GRID: PAGINACIÓN
    // ===============================================
    document.querySelectorAll('.action-page').forEach(button => {
        button.addEventListener('click', (e) => {
            e.preventDefault();
            const page = button.getAttribute('data-page');
            const searchInput = document.getElementById('input-cobertura-search');
            const searchTerm = searchInput ? searchInput.value : '';
            callFormGenAPI('ListarCoberturas', false, { page: page, search: searchTerm });
        });
    });

    // ===============================================
    // 1. GRID: EDITAR COBERTURA
    // ===============================================
    botEditar.forEach(button => {
        const coberturaId = button.getAttribute('data-cobertura-id');
        button.addEventListener('click', (event) => {
            event.preventDefault(); 
            // Llama al Façade que genera el formulario con datos del área
            callFormGenAPI('formAddCobertura', false, { _id: coberturaId });
        });
    });

    // ===============================================
    // 2. GRID: ELIMINAR COBERTURA
    // ===============================================
    botDelete.forEach(button => {
        const areaId = button.getAttribute('data-cobertura-id');
        const nombre = button.getAttribute('data-cobertura-codigo');        
        button.addEventListener('click', (event) => {
            event.preventDefault(); 
            
            // Asumiendo la función global para el diálogo de confirmación
            window.showConfirmDialog(
                '¿Confirmar Eliminación?', 
                `¿Estás seguro de que quieres eliminar el Área <b> ${nombre}</b>? Esta acción es irreversible.`,
                async () => {
                    // 1. Llamar al Façade de eliminación
                    const response = await window.callFormGenAPI('deleteCobertura', true, { _id: areaId }); 
                    
                    // Recargar la grilla llamando al Façade Listarareas
                    callFormGenAPI('ListarCoberturas');
                }
            );
        });
    });
    


    // ===============================================
    // 4. GRID: BOTÓN CREAR
    // ===============================================
    botCreate.forEach(button => {
        button.addEventListener('click', (event) => {
            event.preventDefault(); 
            // Llama al Façade que genera el formulario vacío
            callFormGenAPI('formAddCobertura');
        });
    });


   botSave.forEach(button => {
        button.addEventListener('click', (event) => {
            event.preventDefault(); 
            // Llama al Façade de listado con el término de búsqueda
            callFormDbAPI('InsertCobertura',form, true);
        });
    });   


    // ===============================================
    // 5. GRID: BOTÓN BUSCAR
    // ===============================================
    botFind.forEach(button => {
        button.addEventListener('click', (event) => {
            event.preventDefault(); 
            // Llama al Façade de listado con el término de búsqueda
            callFormGenAPI('ListarCoberturas', false, {search: query.value})
        });
    });       

    // Agrega el listener al formulario de búsqueda si existe
    const formSearch = document.getElementById('form-search-cobertura');
    if (formSearch) {
        formSearch.addEventListener('submit', (event) => {
            event.preventDefault();
            callFormGenAPI('ListarCoberturas', false, {search: query.value});
        });
    }

    // ===============================================
    // 6. FORMULARIO: REGRESAR AL LISTADO (Botón Secundario)
    // ===============================================
    botGrid.forEach(button => {
        button.addEventListener('click', (event) => {
            event.preventDefault(); 
            // Regresar al listado llamando al Façade de ListarCoberturas
            callFormGenAPI('ListarCoberturas');
        });
    });       
    
    // ===============================================
    // 7. GRID: DESCARGAR EXCEL DE COBERTURAS
    // ===============================================
    const defaultColsSectionsCoberturas = [
        {
            id: 'sec_datos_generales_cobertura',
            title: 'Datos Generales',
            icon: 'ti ti-list-check',
            colorClass: 'text-primary',
            cols: [
                { key: 'activo', label: 'Estado (Activa/Inactiva)', checked: true },
                { key: 'tipo', label: 'Tipo (Cobertura/Asistencia/Deducible)', checked: true },
                { key: 'codigo', label: 'Código Cobertura', checked: true },
                { key: 'descripcion', label: 'Descripción', checked: true },
                { key: 'descripcionCorta', label: 'Descripción Corta', checked: true },
                { key: 'area', label: 'Área de Negocio', checked: true }
            ]
        },
        {
            id: 'sec_calculo_cobertura',
            title: 'Parámetros Técnicos y Cálculo',
            icon: 'ti ti-calculator',
            colorClass: 'text-primary',
            cols: [
                { key: 'primaTipoCalculo', label: 'Cálculo de Prima', checked: true },
                { key: 'sumaTipoCalculo', label: 'Cálculo Suma Asegurada', checked: true },
                { key: 'tasaTipoCalculo', label: 'Cálculo de Tasa', checked: true },
                { key: 'indProrrata', label: 'Aplica Prorrata', checked: true },
                { key: 'gastosEmision', label: 'Cobra Gastos Emisión', checked: true },
                { key: 'ordenImpresion', label: 'Orden de Impresión', checked: true },
                { key: 'riesgoComision', label: 'Riesgo Comisión', checked: true }
            ]
        },
        {
            id: 'sec_auditoria_cobertura',
            title: 'Auditoría',
            icon: 'ti ti-calendar',
            colorClass: 'text-primary',
            cols: [
                { key: 'createdAt', label: 'Fecha de Creación', checked: true }
            ]
        }
    ];

    document.querySelectorAll('.action-descargar-excel-coberturas').forEach(button => {
        button.addEventListener('click', async (event) => {
            event.preventDefault();
            if (typeof window.abrirSelectorColumnasExcel === 'function') {
                const searchQuery = document.getElementById('input-cobertura-search')?.value || '';
                await window.abrirSelectorColumnasExcel({
                    polizaId: 'global',
                    reportName: 'coberturas_excel',
                    reportType: 'reporteCoberturasExcel',
                    modalTitle: 'Seleccionar Columnas del Reporte de Coberturas',
                    defaultFileName: 'Reporte_Coberturas.xlsx',
                    defaultSections: defaultColsSectionsCoberturas,
                    getPayloadExtra: () => ({ search: searchQuery })
                });
            }
        });
    });
}

window.coberturas_index = attachOmniaListeners;

// Asegura que la función se ejecute después de cargar el HTML
window.addEventListener('load', attachOmniaListeners);

// Lógica para la lista dinámica de Aseguradoras (Bomberos)
window.agregarAseguradoraBombero = function() {
    const select = document.getElementById('select-aseguradora-bombero');
    if (!select) return;
    
    const id = select.value;
    const nombre = select.options[select.selectedIndex].text;
    
    if(!id) return;
    
    // Verificar si ya existe
    const tbody = document.querySelector('#tabla-bomberos-aseguradoras tbody');
    if(tbody.querySelector('input[value="' + id + '"]')) {
        alert('Esta aseguradora ya fue agregada a la lista de cobro de bomberos.');
        return;
    }

    const tr = document.createElement('tr');
    tr.innerHTML = `
        <td>${nombre}<input type="hidden" name="aseguradorasAplicanBomberos[]" value="${id}"></td>
        <td class="text-center"><button type="button" class="btn btn-sm btn-danger" onclick="this.closest('tr').remove()"><i class="ti ti-trash"></i></button></td>
    `;
    tbody.appendChild(tr);
    select.value = ''; // Limpiar selector
};