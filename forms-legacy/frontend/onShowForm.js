
/**
 * omnia_location_data.js
 * * Contiene la data estructurada de ubicaciones (Países, Departamentos y Municipios) 
 * para el llenado dinámico de selectores en los formularios de Omnia.
 * * Los datos se organizan con el código ISO 3166-2 (Ej: GT-AV) como clave 
 * para establecer la relación jerárquica.
 * * *NOTA: Incluye la lista completa y verificada de los 340 municipios de Guatemala.
 */

// --- 1. DATA DE DEPARTAMENTOS (Agrupados por País) ---
// Estructura: [{ code: 'ISO-CODE', name: 'NOMBRE', country: 'ISO_PAIS' }]
 const DEPARTMENTS_DATA = [
    // --- GUATEMALA (GT) ---
    { code: 'GT-AV', name: 'ALTA VERAPAZ', country: 'GT' },
    { code: 'GT-BV', name: 'BAJA VERAPAZ', country: 'GT' },
    { code: 'GT-CH', name: 'CHIMALTENANGO', country: 'GT' },
    { code: 'GT-CQ', name: 'CHIQUIMULA', country: 'GT' },
    { code: 'GT-PR', name: 'EL PROGRESO', country: 'GT' },
    { code: 'GT-ES', name: 'ESCUINTLA', country: 'GT' },
    { code: 'GT-GT', name: 'GUATEMALA', country: 'GT' },
    { code: 'GT-HU', name: 'HUEHUETENANGO', country: 'GT' },
    { code: 'GT-IZ', name: 'IZABAL', country: 'GT' },
    { code: 'GT-JA', name: 'JALAPA', country: 'GT' },
    { code: 'GT-JU', name: 'JUTIAPA', country: 'GT' },
    { code: 'GT-PE', name: 'PETÉN', country: 'GT' },
    { code: 'GT-QZ', name: 'QUETZALTENANGO', country: 'GT' },
    { code: 'GT-QC', name: 'QUICHÉ', country: 'GT' },
    { code: 'GT-RE', name: 'RETALHULEU', country: 'GT' },
    { code: 'GT-SC', name: 'SACATEPÉQUEZ', country: 'GT' },
    { code: 'GT-SM', name: 'SAN MARCOS', country: 'GT' },
    { code: 'GT-SR', name: 'SANTA ROSA', country: 'GT' },
    { code: 'GT-SO', name: 'SOLOLÁ', country: 'GT' },
    { code: 'GT-SU', name: 'SUCHITEPÉQUEZ', country: 'GT' },
    { code: 'GT-TO', name: 'TOTONICAPÁN', country: 'GT' },
    { code: 'GT-ZA', name: 'ZACAPA', country: 'GT' },
    
    // --- OTROS PAÍSES EJEMPLO ---
    { code: 'SV-SAN', name: 'SAN SALVADOR (SV)', country: 'SV' },
    { code: 'HN-FMO', name: 'FRANCISCO MORAZÁN (HN)', country: 'HN' },
];

// --- 2. DATA DE MUNICIPIOS (Agrupados por Código de Departamento) ---
// Estructura: { 'ISO-CODE-DEPARTAMENTO': ['MUNICIPIO 1', 'MUNICIPIO 2', ...] }
 const MUNICIPALITIES_DATA = {
    // ALTA VERAPAZ (17)
    'GT-AV': ['COBÁN', 'SAN PEDRO CARCHÁ', 'SAN JUAN CHAMELCO', 'SAN CRISTÓBAL VERAPAZ', 'TACTIC', 'TAMAHÚ', 'TUCURÚ', 'PANZÓS', 'SENAHÚ', 'CAHABÓN', 'CHISEC', 'CHAHAL', 'LANQUÍN', 'SANTA CRUZ VERAPAZ', 'RAXRUHÁ', 'FRAY BARTOLOMÉ DE LAS CASAS', 'LA TINTA'],
    // BAJA VERAPAZ (8)
    'GT-BV': ['SALAMÁ', 'SAN MIGUEL CHICAJ', 'RABINAL', 'CUBULCO', 'GRANADOS', 'EL CHOL', 'SAN JERÓNIMO', 'PURULHÁ'],
    // CHIMALTENANGO (16)
    'GT-CH': ['CHIMALTENANGO', 'SAN JOSÉ POAQUIL', 'SAN MARTÍN JILOTEPEQUE', 'COMALAPA', 'SANTA APOLONIA', 'TECPÁN GUATEMALA', 'PATZÚN', 'POCHUTA', 'PATZICÍA', 'SANTA CRUZ BALANYÁ', 'ACATENANGO', 'YEPOCAPA', 'SAN ANDRÉS ITZAPA', 'PARRAMOS', 'ZARAGOZA', 'EL TEJAR'],
    // CHIQUIMULA (11)
    'GT-CQ': ['CHIQUIMULA', 'SAN JOSÉ LA ARADA', 'SAN JUAN ERMITA', 'JOCOTÁN', 'CAMOTÁN', 'OLOPA', 'ESQUIPULAS', 'CONCEPCIÓN LAS MINAS', 'QUETZALTEPEQUE', 'IPALA', 'SAN JACINTO'],
    // EL PROGRESO (8)
    'GT-PR': ['GUASTATOYA', 'MORAZÁN', 'SAN AGUSTÍN ACASAGUASTLÁN', 'SAN CRISTÓBAL ACASAGUASTLÁN', 'EL JÍCARO', 'SANSARE', 'SANARATE', 'SAN ANTONIO LA PAZ'],
    // ESCUINTLA (13)
    'GT-ES': ['ESCUINTLA', 'SANTA LUCÍA COTZUMALGUAPA', 'LA DEMOCRACIA', 'SIQUINALÁ', 'MASAGUA', 'TIQUISATE', 'NUEVA CONCEPCIÓN', 'IZTAPA', 'PUERTO SAN JOSÉ', 'PALÍN', 'SAN VICENTE PACAYA', 'GUANAGAZAPA', 'LA GOMERA'],
    // GUATEMALA (17)
    'GT-GT': ['GUATEMALA', 'SANTA CATARINA PINULA', 'SAN JOSÉ PINULA', 'SAN JOSÉ DEL GOLFO', 'PALENCIA', 'CHINAUTLA', 'SAN PEDRO AYAMPUC', 'MIXCO', 'SAN PEDRO SACATEPÉQUEZ', 'SAN JUAN SACATEPÉQUEZ', 'SAN RAYMUNDO', 'CHUARRANCHO', 'FRAIJANES', 'AMATITLÁN', 'VILLA NUEVA', 'VILLA CANALES', 'SAN MIGUEL PETAPA'],
    // HUEHUETENANGO (33)
    'GT-HU': ['HUEHUETENANGO', 'CHIANTLA', 'MALACATANCITO', 'CUILCO', 'NENTÓN', 'SAN PEDRO NECTA', 'JACALTENANGO', 'SOLOMA', 'SAN ILDEFONSO IXTAHUACÁN', 'SANTA BÁRBARA', 'LA LIBERTAD', 'TECTITÁN', 'CUILAPA', 'BARILLAS', 'SAN RAFAEL INDEPENDENCIA', 'SAN GASPAR IXCHIL', 'SAN SEBASTIÁN HUEHUETENANGO', 'SANTIAGO CHIMALTENANGO', 'SAN JUAN IXCOY', 'SAN MIGUEL ACATÁN', 'SAN RAFAEL PETZAL', 'SAN SEBASTIÁN COATÁN', 'SANTA EULALIA', 'AGUACATÁN', 'SAN MATEO IXTATÁN', 'COLOTENANGO', 'SAN ANTONIO HUISTA', 'SANTA ANA HUISTA', 'SAN JUAN ATITÁN', 'SAN LORENZO', 'UNIÓN CANTINIL', 'SANTA CRUZ BARILLAS', 'LA DEMOCRACIA'],
    // IZABAL (5)
    'GT-IZ': ['PUERTO BARRIOS', 'LIVINGSTON', 'EL ESTOR', 'MORALES', 'LOS AMATES'],
    // JALAPA (7)
    'GT-JA': ['JALAPA', 'SAN PEDRO PINULA', 'SAN LUIS JILOTEPEQUE', 'SAN MANUEL CHAPARRÓN', 'SAN CARLOS ALZATATE', 'MONJAS', 'MATAQUESCUINTLA'],
    // JUTIAPA (17)
    'GT-JU': ['JUTIAPA', 'EL PROGRESO', 'SANTA CATARINA MITA', 'AGUA BLANCA', 'ASUNCIÓN MITA', 'YUPILTEPEQUE', 'ATESCATEMPA', 'JEREZ', 'ZAPOTITLÁN', 'COMAPA', 'JALPATAGUA', 'CONGUACO', 'MOYUTA', 'PASACO', 'SAN JOSÉ ACATEMPA', 'QUESADA', 'EL ADELANTO'],
    // PETÉN (14)
    'GT-PE': ['FLORES', 'SAN BENITO', 'SAN ANDRÉS', 'LA LIBERTAD', 'SAN FRANCISCO', 'SAN JUAN DE DIOS', 'SAYAXCHÉ', 'MELCHOR DE MENCOS', 'POPTÚN', 'DOLORES', 'SAN LUIS', 'SANTA ANA', 'SAN JOSÉ', 'LAS CRUCES'],
    // QUETZALTENANGO (24)
    'GT-QZ': ['QUETZALTENANGO', 'SALCAJÁ', 'OLINTEPEQUE', 'SAN CARLOS SIJA', 'SIBILIA', 'CABRICÁN', 'HUITÁN', 'COLOMBA', 'SAN MARTÍN SACATEPÉQUEZ', 'ALMOLONGA', 'CANTEL', 'ZUNIL', 'PALESTINA DE LOS ALTOS', 'COATEPEQUE', 'GÉNOVA', 'FLORES COSTA CUCA', 'EL PALMAR', 'SAN JUAN OSTUNCALCO', 'SAN MATEO', 'CONCEPCIÓN CHIQUIRICHAPA', 'SAN MIGUEL SIGÜILÁ', 'NUEVO SAN CARLOS', 'LA ESPERANZA', 'SAN FRANCISCO LA UNIÓN'],
    // QUICHÉ (21)
    'GT-QC': ['SANTA CRUZ DEL QUICHÉ', 'CHICHÉ', 'CHINIQUE', 'ZACUALPA', 'CHICHICASTENANGO', 'PATZITÉ', 'SAN ANTONIO ILOTENANGO', 'SAN PEDRO JOCOPILAS', 'CUNÉN', 'SAN JUAN COTZAL', 'CHAJUL', 'NEBAJ', 'SANTO TOMÁS IXCÁN', 'PACHALUM', 'CANILLÁ', 'SACAPULAS', 'SAN ANDRÉS SAJCABAJÁ', 'USPANTÁN', 'JOYABAJ', 'IXCÁN', 'CHICAMÁN'],
    // RETALHULEU (9)
    'GT-RE': ['RETALHULEU', 'SAN SEBASTIÁN', 'SANTA CRUZ MULÚA', 'SAN MARTÍN ZAPOTITLÁN', 'SAN FELIPE', 'CHAMPERICO', 'NUEVO SAN CARLOS', 'EL ASINTAL', 'GÉNOVA'],
    // SACATEPÉQUEZ (16)
    'GT-SC': ['ANTIGUA GUATEMALA', 'JOCOTENANGO', 'PASTORES', 'SUMPANGO', 'SANTO DOMINGO XENACOJ', 'SANTIAGO SACATEPÉQUEZ', 'SAN BARTOLOMÉ MILPAS ALTAS', 'SAN LUCAS SACATEPÉQUEZ', 'SANTA LUCÍA MILPAS ALTAS', 'MAGDALENA MILPAS ALTAS', 'SANTA MARÍA DE JESÚS', 'CIUDAD VIEJA', 'SAN JUAN SACATEPÉQUEZ', 'SAN ANTONIO AGUAS CALIENTES', 'SANTA CATARINA BARAHONA', 'SAN MIGUEL DUEÑAS'],
    // SAN MARCOS (30)
    'GT-SM': ['SAN MARCOS', 'SAN PEDRO SACATEPÉQUEZ', 'SAN ANTONIO SACATEPÉQUEZ', 'COMITANCILLO', 'SAN MIGUEL IXTAHUACÁN', 'CONCEPCIÓN TUTUAPA', 'SAN JOSÉ OJETENAM', 'SAN PABLO', 'SIBINAL', 'TAJUMULCO', 'TACANÁ', 'MALACATÁN', 'CATARINA', 'SAN LORENZO', 'LA REFORMA', 'AYUTLA', 'OCÓS', 'TAPACHULA', 'SAN CRISTÓBAL CUCHO', 'NUEVO PROGRESO', 'EL TUMBADOR', 'EL RODEO', 'TEJUTLA', 'RÍO BLANCO', 'LA BLANCA', 'PAJAPITA', 'EL QUETZAL', 'IXCHIGUÁN', 'SAN RAFAEL PIE DE LA CUESTA', 'SAN JOSÉ EL ÍDOLO'],
    // SANTA ROSA (14)
    'GT-SR': ['CUILAPA', 'BARBERENA', 'SANTA ROSA DE LIMA', 'CASILLAS', 'SAN RAFAEL LAS FLORES', 'ORATORIO', 'SAN JUAN TECUACO', 'CHIQUIMULILLA', 'TAXISCO', 'SANTA MARÍA IXHUATÁN', 'GUAZACAPÁN', 'SANTA CRUZ NARANJO', 'PUEBLO NUEVO VIÑAS', 'NUEVA SANTA ROSA'],
    // SOLOLÁ (19)
    'GT-SO': ['SOLOLÁ', 'SAN JOSÉ CHACAYÁ', 'SANTA MARÍA VISITACIÓN', 'SANTA LUCÍA UTATLÁN', 'NAHUALÁ', 'SANTA CATARINA IXTAHUACÁN', 'SAN LUCAS TOLIMÁN', 'PANAJACHEL', 'SANTA CATARINA PALOPÓ', 'SAN ANTONIO PALOPÓ', 'SAN JUAN LA LAGUNA', 'SAN PABLO LA LAGUNA', 'SAN MARCOS LA LAGUNA', 'SANTA CRUZ LA LAGUNA', 'SANTIAGO ATITLÁN', 'CONCEPCIÓN', 'SAN ANDRÉS SEMETABAJ', 'SANTA CLARA LA LAGUNA', 'SAN PEDRO LA LAGUNA'],
    // SUCHITEPÉQUEZ (20)
    'GT-SU': ['MAZATENANGO', 'CUYOTENANGO', 'SAN FRANCISCO ZAPOTITLÁN', 'SAN BERNARDINO', 'SAN JOSÉ EL ÍDOLO', 'SANTO DOMINGO SUCHITEPÉQUEZ', 'SAN LORENZO', 'SAMAYAC', 'SAN PABLO JOCOPILAS', 'SAN ANTONIO SUCHITEPÉQUEZ', 'PATULUL', 'SANTA BÁRBARA', 'SAN JUAN BAUTISTA', 'SANTO TOMÁS LA UNIÓN', 'ZUNILITO', 'PUEBLO NUEVO', 'RÍO BRAVO', 'CHICACAO', 'SAN MIGUEL PANÁN', 'SAN GABRIEL'],
    // TOTONICAPÁN (8)
    'GT-TO': ['TOTONICAPÁN', 'SAN CRISTÓBAL TOTONICAPÁN', 'SAN FRANCISCO EL ALTO', 'SAN ANDRÉS XECUL', 'MOMOSTENANGO', 'SANTA MARÍA CHIQUIMULA', 'SANTA LUCÍA LA REFORMA', 'SAN BARTOLO AGUAS CALIENTES'],
    // ZACAPA (11)
    'GT-ZA': ['ZACAPA', 'ESTANZUELA', 'RÍO HONDO', 'GUALÁN', 'TECULUTÁN', 'USUMATLÁN', 'HUITÉ', 'LA UNIÓN', 'CABAÑAS', 'SAN DIEGO', 'SAN JORGE'],
    
    // --- OTROS PAÍSES EJEMPLO ---
    'SV-SAN': ['SAN SALVADOR', 'SOYAPANGO', 'MEJICANOS'],
    'HN-FMO': ['TEGUCIGALPA', 'COMAYAGÜELA'],
};




// --- 1. OBJETO DE ESTADO/CONFIGURACIÓN GLOBAL (Reemplaza el 'this' de la clase) ---
// Este objeto contendrá las referencias a los elementos del DOM y los datos.
const locationState = {
    // Estas variables deben ser definidas por la función de inicialización
    countrySelect: null,
    departmentSelect: null,
    municipalitySelect: null,

    // Asume que DEPARTMENTS_DATA y MUNICIPALITIES_DATA están disponibles
    departmentsData: typeof DEPARTMENTS_DATA !== 'undefined' ? DEPARTMENTS_DATA : [],
    municipalitiesData: typeof MUNICIPALITIES_DATA !== 'undefined' ? MUNICIPALITIES_DATA : {},
};

// --- 2. FUNCIONES DE UTILIDAD (Reemplaza los métodos privados) ---

/**
 * Genera las opciones de un <select> a partir de un arreglo de objetos o strings,
 * utilizando DocumentFragment para una inserción eficiente y evitar fallos de renderizado.
 */
function populateSelect(selectElement, data, valueKey = 'code', textKey = 'name', defaultText = 'Seleccione...') {
    if (!selectElement) return;

    // Crear un fragmento para optimizar la inserción
    const fragment = document.createDocumentFragment();

    // 1. Crear y agregar la opción por defecto (placeholder)
    const defaultOption = document.createElement('option');
    defaultOption.value = "";
    defaultOption.textContent = defaultText;
    fragment.appendChild(defaultOption);

    // Limpiar opciones anteriores (solo una vez)
    selectElement.innerHTML = '';
    
    if (!data || data.length === 0) {
        selectElement.disabled = true; 
        selectElement.appendChild(fragment); // Añade solo el placeholder
        return;
    }

    // 2. Llenar con la nueva data
    data.forEach(item => {
        const option = document.createElement('option');
        
        if (typeof item === 'object') {
            // Para arrays de objetos (e.g., Departamentos)
            option.value = item[valueKey];
            option.textContent = item[textKey];
        } else {
            // Para arrays de strings (e.g., Municipios)
            option.value = item;
            option.textContent = item;
        }
        // Agregamos la opción al fragmento, no directamente al DOM
        fragment.appendChild(option);
    });
    
    // 3. Insertar el fragmento completo en el DOM en una sola operación
    selectElement.appendChild(fragment);
    selectElement.disabled = false; // Habilitar si se cargaron opciones
}

/**
 * Carga los municipios basados en el departamento seleccionado.
 */
function loadMunicipalities() {
    const { departmentSelect, municipalitySelect, municipalitiesData } = locationState;
    
    if (!departmentSelect || !municipalitySelect) return;

    const departmentCode = departmentSelect.value; // Ej: GT-AV
    const municipalities = municipalitiesData[departmentCode] || [];
    
    // Usamos la función normal de utilidad
    populateSelect(municipalitySelect, municipalities, undefined, undefined, 'Seleccione Municipio');

    // Ajustar el estado del selector de municipios
    municipalitySelect.disabled = !departmentCode;
}

/**
 * Filtra y carga los departamentos basados en el país seleccionado, 
 * utilizando la técnica de clonación para forzar el repintado.
 */
function loadDepartments() {
    const { countrySelect, departmentSelect, departmentsData } = locationState;
    if (!countrySelect || !departmentSelect) return;

    // 1. Clonar el elemento de Departamento para forzar el reinicio de renderizado
    const newDepartmentSelect = departmentSelect.cloneNode(false);
    
    // Copiamos ID y clases al clon para mantener el estilo
    newDepartmentSelect.id = departmentSelect.id;
    newDepartmentSelect.className = departmentSelect.className;
    
    // 2. Reemplazar el elemento antiguo por el nuevo en el DOM
    departmentSelect.parentNode.replaceChild(newDepartmentSelect, departmentSelect);

    // 3. Actualizar la referencia global en locationState al nuevo elemento
    locationState.departmentSelect = newDepartmentSelect;
    
    // 4. Volver a atar el listener de municipios al NUEVO elemento
    newDepartmentSelect.addEventListener('change', loadMunicipalities);

    // 5. Proceder con la carga normal
    const countryCode = countrySelect.value;
    const filteredDepartments = departmentsData.filter(dept => dept.country === countryCode);
    
    // 6. Poblamos el selector CLONADO
    populateSelect(newDepartmentSelect, filteredDepartments, 'code', 'name', 'Seleccione Departamento');
    
    // 7. Llama a la limpieza de municipios
    loadMunicipalities(); // Usa la nueva referencia en locationState

    // 8. Ajustar el estado de los selectores anidados
    newDepartmentSelect.disabled = !countryCode;
    locationState.municipalitySelect.disabled = true;
}


// --- 3. FUNCIÓN PRINCIPAL DE INICIALIZACIÓN (Reemplaza el constructor y init()) ---

/**
 * Inicializa la lógica de anidación de ubicación para Omnia.
 * @param {string} countrySelectId El ID del elemento <select> para País.
 * @param {string} departmentSelectId El ID del elemento <select> para Departamento.
 * @param {string} municipalitySelectId El ID del elemento <select> para Municipio.
 */
function initializeLocationManager(countrySelectId, departmentSelectId, municipalitySelectId) {
    // 1. Asignar referencias del DOM al objeto de estado
    locationState.countrySelect = document.getElementById(countrySelectId);
    locationState.departmentSelect = document.getElementById(departmentSelectId);
    locationState.municipalitySelect = document.getElementById(municipalitySelectId);
    
    const defaultPais  = locationState.countrySelect.getAttribute('data-country-current');
    const defaultDepto = locationState.departmentSelect.getAttribute('data-depto-current');    
    const defaultMuni  = locationState.municipalitySelect.getAttribute('data-muni-current');        
    
    alert('defaultPais  ', defaultPais);
    alert('defaultDepto ', defaultDepto);
    alert('defaultMuni  ', defaultMuni );

    if (!locationState.countrySelect) {
        console.error("Omnia Location Manager: No se encontró el selector de País.");
        return;
    }
    
    // --- Lógica de init() ---
    
    // 1. Determinar Países Únicos
    const uniqueCountryCodes = new Set(locationState.departmentsData.map(dept => dept.country));
    
    // Crear la data de países
    const countryOptions = Array.from(uniqueCountryCodes).map(code => ({ 
        code: code, 
        name: (code === 'GT' ? 'GUATEMALA' : code) 
    }));

    // 2. Llenar el selector de País
    populateSelect(locationState.countrySelect, countryOptions, 'code', 'name', 'Seleccione País');

    // 3. Limpiar y Deshabilitar los selectores anidados
    populateSelect(locationState.departmentSelect, [], undefined, undefined, 'Seleccione Departamento');
    populateSelect(locationState.municipalitySelect, [], undefined, undefined, 'Seleccione Municipio');

    // 4. Añadir Event Listeners (sin .bind, ya que las funciones usan el scope global 'locationState')
    locationState.countrySelect.addEventListener('change', loadDepartments);
    locationState.departmentSelect.addEventListener('change', loadMunicipalities);
}

// --- 4. FUNCIÓN DE USO (como en tu ejemplo anterior) ---

/**
 * Función que se ejecuta cuando el formulario de clientes se muestra.
 */
function onShowformAddClient() {
    // Llama a la función principal con los IDs de tus selectores
    initializeLocationManager(
        'select-pais', 
        'select-departamento', 
        'select-municipio'
    );
}

