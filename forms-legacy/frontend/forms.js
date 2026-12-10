/**
 * omnia_form_utils.js
 *
 * Función que maneja el cambio de visibilidad de campos basado en la selección
 * de Tipo de Contribuyente (Individual/Jurídica) usando campos de nombre/apellido consolidados,
 * y establece la dependencia de los selectores de Ubicación Fiscal.
 */

function OmniaToggleClientFields() {
    
    const selectTipoPersona = document.getElementById('select-tipo-persona');
    
    // Si el elemento clave no existe, salimos.
    if (!selectTipoPersona) {
        // console.log("OmniaToggleClientFields: Selector no encontrado.");
        return; 
    }
    
    // Lista de campos que SÓLO deben mostrarse para Persona INDIVIDUAL
    const individualOnlyFields = [
        'field-cui', 'field-dpi-version', 'field-dpi-serie', 'field-vencimiento-dpi', 
        'field-sexo', 'field-estado-civil', 'field-profesion', 'field-cultura',
        'field-nombre-primer',
            'field-nombre-segundo',
            'field-apellido-primer',
            'field-apellido-segundo'        
    ];

    // Campos consolidados de nombre/apellido (siempre visibles, pero con etiquetas cambiantes)
    const fieldNombres = document.getElementById('field-nombres');
    const fieldApellidos = document.getElementById('field-apellidos');

    const labelFecha = document.getElementById('label-fecha-nac');
    const labelNombres = document.getElementById('label-nombres');
    const labelApellidos = document.getElementById('label-apellidos');
    
    
    function toggleFields() {
        const selectedType = selectTipoPersona.value;

        // 1. Ocultar y remover clases específicas de INDIVIDUAL para todos los campos
        individualOnlyFields.forEach(id => {
            const element = document.getElementById(id);
            if (element) {
                element.classList.add('d-none');
                element.classList.remove('col-md-4', 'col-md-6');
            }
        });

        // Asegurar que los campos consolidados de nombre/apellido estén visibles por defecto para la manipulación de etiquetas
        if (fieldNombres) fieldNombres.classList.remove('d-none');
        if (fieldApellidos) fieldApellidos.classList.remove('d-none');
        
        // 2. Aplicar lógica de etiquetas y visibilidad según el tipo
        if (selectedType === 'INDIVIDUAL') {
            
            // MOSTRAR campos exclusivos de Individual
            individualOnlyFields.forEach(id => {
                const element = document.getElementById(id);
                if (element) {
                    element.classList.remove('d-none');
                    // Restaurar clases de columna (usando 4 o 6 para el layout)
                    if (['field-dpi-version', 'field-sexo', 'field-estado-civil', 'field-profesion', 'field-cultura'].includes(id)) {
                        element.classList.add('col-md-4');
                    } else {
                        element.classList.add('col-md-6');
                    }
                }
            });
            
            // Restaurar etiquetas para Individual
            if (labelFecha) labelFecha.innerHTML = '<b>Fecha de Nacimiento</b>';
            if (labelNombres) labelNombres.innerHTML = '<b>Primer y Segundo Nombre</b>';
            if (labelApellidos) labelApellidos.innerHTML = '<b>Primer y Segundo Apellido</b>';
            
        } else if (selectedType === 'JURIDICA') {
            
            // Re-nombrar etiquetas para Jurídica
            if (labelFecha) labelFecha.innerHTML = '<b>Fecha de Constitución</b>';
            if (labelNombres) labelNombres.innerHTML = '<b>Razón Social / Nombre Comercial</b>';
            if (labelApellidos) labelApellidos.innerHTML = '<b>Representante Legal (CUI/NIT)</b>';

        } 
    }

    // 1. Asignar el evento change al select de Tipo de Persona
    selectTipoPersona.addEventListener('change', toggleFields);
    
    // 2. Ejecutar la función de Tipo de Persona para establecer el estado inicial
    toggleFields();

    // 3. Configurar la dependencia de selectores de Ubicación
    setupLocationDependency();
}

/**
 * Configura la lógica de dependencia para los selectores de País, Departamento y Municipio.
 * Muestra/oculta opciones basadas en los atributos data-country y data-department.
 */
function setupLocationDependency() {
    const selectPais = document.getElementById('select-pais');
    const selectDepartamento = document.getElementById('select-departamento');
    const selectMunicipio = document.getElementById('select-municipio');

    if (!selectPais || !selectDepartamento || !selectMunicipio) {
        // No podemos configurar las dependencias si faltan selectores
        return;
    }

    /**
     * Filtra los elementos de un selector hijo basándose en el valor de un selector padre.
     * @param {HTMLElement} parentSelect El selector padre (e.g., País).
     * @param {HTMLElement} childSelect El selector hijo (e.g., Departamento).
     * @param {string} dataAttribute El atributo data a comparar (e.g., 'data-country').
     */
    function filterChildOptions(parentSelect, childSelect, dataAttribute) {
        const parentValue = parentSelect.value;
        let foundValidSelection = false;
        
        // Iterar sobre las opciones del selector hijo (saltando la primera de placeholder)
        for (let i = 1; i < childSelect.options.length; i++) {
            const option = childSelect.options[i];
            // Verificar si la opción coincide con el valor del padre
            const meetsCondition = parentValue && (option.getAttribute(dataAttribute) === parentValue);
            
            // Mostrar u ocultar la opción
            option.style.display = meetsCondition ? '' : 'none';
            option.disabled = !meetsCondition; 

            // Verificar si la opción actualmente seleccionada sigue siendo válida
            if (meetsCondition && childSelect.value === option.value) {
                foundValidSelection = true;
            }
        }

        // Si no hay valor padre seleccionado o la selección actual es inválida, resetear el hijo
        if (!parentValue || !foundValidSelection) {
            childSelect.value = ""; // Resetear
        }

        // Habilitar/Deshabilitar el selector hijo
        childSelect.disabled = !parentValue;
    }

    // 1. Evento para País -> Departamento
    selectPais.addEventListener('change', () => {
        // Al cambiar el país, reseteamos municipio también
        selectMunicipio.value = "";
        selectMunicipio.disabled = true;

        filterChildOptions(selectPais, selectDepartamento, 'data-country');
        // Ejecutamos el filtro para municipio (el cual desactivará y reseteará si el departamento cambió)
        filterChildOptions(selectDepartamento, selectMunicipio, 'data-department');
    });

    // 2. Evento para Departamento -> Municipio
    selectDepartamento.addEventListener('change', () => {
        filterChildOptions(selectDepartamento, selectMunicipio, 'data-department');
    });

    // Ejecutar al inicio para establecer el estado inicial (para precarga)
    filterChildOptions(selectPais, selectDepartamento, 'data-country');
    filterChildOptions(selectDepartamento, selectMunicipio, 'data-department');
}


/**
 * Mecanismo de reintento (GLOBAL) para garantizar que la función se ejecute
 * incluso si el formulario se carga después del 'load' principal de la página (carga asíncrona/AJAX).
 */
window.attemptToggleLoad = function attemptToggleLoad() {
    const selectTipoPersona = document.getElementById('select-tipo-persona');
    if (selectTipoPersona) {
        OmniaToggleClientFields();
    } else {
        // Reintentar en 100ms. 
        setTimeout(window.attemptToggleLoad, 100);
    }
}

// Iniciar el mecanismo de carga después de que la ventana haya cargado
window.addEventListener('load', window.attemptToggleLoad); 

// Si el script se carga después de que el 'load' ya se disparó (para scripts modulares), 
// lo intentamos de nuevo después de 50ms (esto se complementa con la llamada en form_generator.js).
setTimeout(window.attemptToggleLoad, 50);
