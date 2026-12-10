

// Archivo: frontend/src/js/forms/cargaMasiva.js

function cargaMasiva_index() {
    const btnUpload = document.getElementById('btn-upload-cm');
    const polizaIdInput = document.getElementById('cm-poliza-id');
    const planDefaultInput = document.getElementById('cm-plan-default');
    const fileInput = document.getElementById('cm-file');
    const tipoCargaSelect = document.getElementById('cm-tipo-carga');
    const plansConfigInput = document.getElementById('cm-plans-config');
    const esAreaPersonasInput = document.getElementById('cm-es-area-personas');

    function updateTipoCargaOptions() {
        if (!tipoCargaSelect) return;
        const selectedPlanId = planDefaultInput ? planDefaultInput.value : '';
        let showDep = false;
        let showBen = false;

        const plansConfig = plansConfigInput ? JSON.parse(decodeURIComponent(plansConfigInput.value || '{}')) : {};
        const esAreaPersonas = esAreaPersonasInput ? esAreaPersonasInput.value === 'true' : false;

        if (selectedPlanId && plansConfig[selectedPlanId]) {
            const config = plansConfig[selectedPlanId];
            showDep = config.indDependientes === 'S';
            showBen = config.indBeneficiarios === 'S';
        } else {
            showDep = esAreaPersonas;
            showBen = esAreaPersonas;
        }

        let optionsHtml = '<option value="TITULARES">TITULARES</option>';
        if (showDep) {
            optionsHtml += '<option value="DEPENDIENTES">DEPENDIENTES</option>';
        }
        if (showBen) {
            optionsHtml += '<option value="BENEFICIARIOS">BENEFICIARIOS</option>';
        }
        tipoCargaSelect.innerHTML = optionsHtml;
    }

    if (planDefaultInput) {
        planDefaultInput.addEventListener('change', updateTipoCargaOptions);
    }
    updateTipoCargaOptions();
    
    const btnVolver = document.querySelector('.action-volver-poliza');
    const btnConsolidar = document.querySelector('.action-cm-consolidar');
    const btnCleanAll = document.querySelector('.action-cm-clean-all');
    
    const gridSection = document.getElementById('cm-grid-section');
    const tableBody = document.getElementById('cm-table-body');
    const badgePendientes = document.getElementById('cm-badge-pendientes');
    const badgeRevisados = document.getElementById('cm-badge-revisados');

    const API_URL = '/api/polizas/cargaMasivaUpload';
    const TOKEN_KEY = 'consultores_token';

    if (btnUpload) {
        btnUpload.addEventListener('click', async () => {
            const files = fileInput.files;
            if (!files || files.length === 0) {
                if (typeof showToast === 'function') showToast("Seleccione al menos un archivo.", 'error');
                else alert("Seleccione al menos un archivo.");
                return;
            }

            const token = localStorage.getItem(TOKEN_KEY);
            btnUpload.disabled = true;

            let exitos = 0;
            let errores = 0;

            for (let i = 0; i < files.length; i++) {
                const file = files[i];
                btnUpload.innerHTML = `<span class="spinner-border spinner-border-sm me-2" role="status"></span>Procesando archivo ${i + 1} de ${files.length}...`;

                const formData = new FormData();
                formData.append('file', file);
                formData.append('id_poliza', polizaIdInput.value);
                formData.append('plan_default', planDefaultInput.value || '');
                const mainAfiSelect = document.getElementById('cm-afiliada');
                formData.append('afiliada_default', mainAfiSelect ? mainAfiSelect.value : '');
                formData.append('tipo_carga', tipoCargaSelect ? tipoCargaSelect.value : 'TITULARES');
                
                try {
                    const response = await fetch(API_URL, {
                        method: 'POST',
                        headers: {
                            'Authorization': `Bearer ${token}`
                        },
                        body: formData
                    });
                    
                    const result = await response.json();
                    
                    if (result.success) {
                        exitos++;
                    } else {
                        errores++;
                        console.error(`Error en archivo ${file.name}:`, result.message);
                    }
                } catch (error) {
                    errores++;
                    console.error(`Error de red con archivo ${file.name}:`, error);
                }
            }

            // Resumen Final
            fileInput.value = ''; // limpiar input
            btnUpload.disabled = false;
            btnUpload.innerHTML = '<i class="ti ti-upload me-2"></i>Subir y Procesar Archivo';

            if (errores > 0) {
                if (typeof showToast === 'function') showToast(`Se procesaron ${exitos} archivos con éxito. Hubo ${errores} errores.`, 'warning', 6000);
            } else {
                if (typeof showToast === 'function') showToast(`¡Todos los ${exitos} archivos procesados con éxito!`, 'success');
            }
            
            await loadGrid();
        });
    }

    // ==========================================
    // FILTRO DE GRILLA (ETIQUETAS CLICKEABLES)
    // ==========================================
    let currentFilter = 'TODOS';
    
    function applyGridFilter() {
        const rows = document.querySelectorAll('#cm-table-body tr');
        rows.forEach(row => {
            if (currentFilter === 'TODOS') {
                row.style.display = '';
            } else {
                const estadoSpan = row.querySelector('td:first-child span');
                if (estadoSpan && estadoSpan.innerText.trim().toUpperCase() === currentFilter) {
                    row.style.display = '';
                } else {
                    row.style.display = 'none';
                }
            }
        });
    }

    const filterBadges = [
        { id: 'cm-badge-todos', status: 'TODOS' },
        { id: 'cm-badge-pendientes', status: 'PENDIENTE' },
        { id: 'cm-badge-revisados', status: 'REVISADO' },
        { id: 'cm-badge-errores', status: 'ERROR' }
    ];

    filterBadges.forEach(b => {
        const el = document.getElementById(b.id);
        if (el) {
            el.addEventListener('click', () => {
                currentFilter = b.status;
                // Actualizar UI de los badges
                filterBadges.forEach(badgeObj => {
                    const bEl = document.getElementById(badgeObj.id);
                    if (bEl) {
                        if (badgeObj.status === currentFilter) {
                            bEl.style.opacity = '1';
                            bEl.classList.add('active-filter');
                        } else {
                            bEl.style.opacity = '0.6';
                            bEl.classList.remove('active-filter');
                        }
                    }
                });
                
                const tbody = document.getElementById('cm-table-body');
                if (tbody) {
                    const rows = tbody.querySelectorAll('tr');
                    rows.forEach(r => r.style.display = 'none'); // ocultar filas actuales
                    
                    const loader = document.createElement('tr');
                    loader.id = 'cm-filter-loader';
                    loader.innerHTML = `<td colspan="8" class="text-center py-4 text-muted"><span class="spinner-border spinner-border-sm me-2" role="status"></span> Cargando registros de Staging...</td>`;
                    tbody.appendChild(loader);

                    setTimeout(() => {
                        const ldr = document.getElementById('cm-filter-loader');
                        if (ldr) ldr.remove();
                        applyGridFilter();
                    }, 200); // 200ms para asegurar renderizado visual
                } else {
                    applyGridFilter();
                }
            });
        }
    });

    async function loadGrid() {
        const id_poliza = polizaIdInput.value;
        const formObj = document.createElement('form');
        
        const inPol = document.createElement('input');
        inPol.name = 'id_poliza';
        inPol.value = id_poliza;
        formObj.appendChild(inPol);

        // Mostrar indicador de carga en la grilla
        gridSection.style.display = 'block';
        tableBody.innerHTML = `<tr><td colspan="8" class="text-center py-4 text-muted"><span class="spinner-border spinner-border-sm me-2" role="status"></span> Cargando registros de Staging...</td></tr>`;

        try {
            const response = await window.callFormDbAPI('getCargaMasiva', formObj, false);
            const data = response && response.data ? response.data : [];
            
            if (Array.isArray(data) && data.length > 0) {
                gridSection.style.display = 'block';
                renderTable(data);
            } else {
                gridSection.style.display = 'none';
            }
        } catch (error) {
            console.error("Error al cargar la grilla:", error);
        }
        applyGridFilter();
    }

    function renderTable(data) {
        // Helper para obtener el nombre del plan
        const getPlanName = (planIdRaw) => {
            let planId = (planIdRaw && typeof planIdRaw === 'object' && planIdRaw.$oid) ? planIdRaw.$oid : (planIdRaw || '');
            planId = String(planId).trim();
            if (!planId || planId === 'undefined') return 'N/A';
            const select = document.getElementById('cm-edit-plan') || document.getElementById('cm-plan');
            if (!select) return planId;
            const option = Array.from(select.options).find(opt => opt.value === planId);
            return option ? option.text : planId;
        };

        // Helper para obtener el nombre de la afiliada
        const getAfiliadaName = (afiIdRaw) => {
            let afiId = (afiIdRaw && typeof afiIdRaw === 'object' && afiIdRaw.$oid) ? afiIdRaw.$oid : (afiIdRaw || '');
            afiId = String(afiId).trim();
            if (!afiId || afiId === 'undefined') return 'N/A';
            const select = document.getElementById('cm-edit-afiliada') || document.getElementById('cm-afiliada');
            if (!select) return afiId;
            const option = Array.from(select.options).find(opt => opt.value === afiId);
            return option ? option.text : afiId;
        };

        // Actualizar encabezados de la tabla dinámicamente según el tipo de carga
        const thead = gridSection ? gridSection.querySelector('thead') : null;
        const isDepMode = data.some(r => r.tipo_carga === 'DEPENDIENTES') || (tipoCargaSelect && tipoCargaSelect.value === 'DEPENDIENTES');
        const isBenMode = data.some(r => r.tipo_carga === 'BENEFICIARIOS') || (tipoCargaSelect && tipoCargaSelect.value === 'BENEFICIARIOS');
        
        if (thead) {
            if (isDepMode) {
                thead.innerHTML = `
                    <tr>
                        <th>Estado</th>
                        <th>No. Certificado Titular</th>
                        <th>Parentesco</th>
                        <th>Género</th>
                        <th>Nombre Dependiente</th>
                        <th>Fecha Nacimiento</th>
                        <th class="text-end">Acciones</th>
                    </tr>
                `;
            } else if (isBenMode) {
                thead.innerHTML = `
                    <tr>
                        <th>Estado</th>
                        <th>No. Certificado Titular</th>
                        <th>Tipo</th>
                        <th>Parentesco</th>
                        <th>Nombre Beneficiario</th>
                        <th>Porcentaje (%)</th>
                        <th class="text-end">Acciones</th>
                    </tr>
                `;
            } else {
                thead.innerHTML = `
                    <tr>
                        <th>Estado</th>
                        <th>Afiliada</th>
                        <th>Plan</th>
                        <th>Nombre Completo</th>
                        <th>No. Identificación</th>
                        <th class="text-end">Acciones</th>
                    </tr>
                `;
            }
        }

        const formatDateDMY = (val) => {
            if (!val) return '';
            const str = String(val).trim().substring(0, 10);
            const match = str.match(/^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})/);
            if (match) {
                return `${String(match[3]).padStart(2, '0')}/${String(match[2]).padStart(2, '0')}/${match[1]}`;
            }
            const matchAlt = str.match(/^(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})/);
            if (matchAlt) {
                return `${String(matchAlt[1]).padStart(2, '0')}/${String(matchAlt[2]).padStart(2, '0')}/${matchAlt[3]}`;
            }
            return str;
        };

        tableBody.innerHTML = '';
        let pendientes = 0;
        let revisados = 0;
        let errores = 0;

        data.forEach(row => {
            if (row.estado === 'PENDIENTE') pendientes++;
            if (row.estado === 'REVISADO') revisados++;
            if (row.estado === 'ERROR') errores++;

            let badgeClass = row.estado === 'PENDIENTE' ? 'bg-orange-lt' : (row.estado === 'ERROR' ? 'bg-red-lt' : 'bg-green-lt');
            const isDep = row.tipo_carga === 'DEPENDIENTES';
            const isBen = row.tipo_carga === 'BENEFICIARIOS';
            const certText = (isDep || isBen) ? (row.numero_aseguradora || 'N/A') : getAfiliadaName(row.afiliada);
            const fullNombre = `${row.nombres?.primer || ''} ${row.nombres?.segundo || ''} ${row.apellidos?.primer || ''} ${row.apellidos?.segundo || ''}`.replace(/\s+/g, ' ').trim();

            const tr = document.createElement('tr');
            if (isDep) {
                tr.innerHTML = `
                    <td class="align-top">
                        <span class="badge ${badgeClass}">${row.estado}</span>
                    </td>
                    <td>${certText}</td>
                    <td>${row.parentesco || ''}</td>
                    <td>${row.sexo || ''}</td>
                    <td>${fullNombre}</td>
                    <td>${formatDateDMY(row.fecha_nacimiento)}</td>
                    <td class="text-end text-nowrap">
                        <button class="btn btn-sm btn-icon btn-outline-primary action-cm-edit" data-id="${row.id}" data-row='${JSON.stringify(row).replace(/'/g, "&apos;")}'>
                            <i class="ti ti-pencil"></i>
                        </button>
                        <button class="btn btn-sm btn-icon btn-outline-danger action-cm-delete" data-id="${row.id}">
                            <i class="ti ti-trash"></i>
                        </button>
                    </td>
                `;
            } else if (isBen) {
                tr.innerHTML = `
                    <td class="align-top">
                        <span class="badge ${badgeClass}">${row.estado}</span>
                    </td>
                    <td>${certText}</td>
                    <td>${row.tipo || 'PRIMARIO'}</td>
                    <td>${row.parentesco || ''}</td>
                    <td>${fullNombre}</td>
                    <td>${row.porcentaje || 0}%</td>
                    <td class="text-end text-nowrap">
                        <button class="btn btn-sm btn-icon btn-outline-primary action-cm-edit" data-id="${row.id}" data-row='${JSON.stringify(row).replace(/'/g, "&apos;")}'>
                            <i class="ti ti-pencil"></i>
                        </button>
                        <button class="btn btn-sm btn-icon btn-outline-danger action-cm-delete" data-id="${row.id}">
                            <i class="ti ti-trash"></i>
                        </button>
                    </td>
                `;
            } else {
                tr.innerHTML = `
                    <td class="align-top">
                        <span class="badge ${badgeClass}">${row.estado}</span>
                    </td>
                    <td>${getAfiliadaName(row.afiliada)}</td>
                    <td>${getPlanName(row.plan)}</td>
                    <td>${fullNombre}</td>
                    <td>${row.identificacion || ''}</td>
                    <td class="text-end text-nowrap">
                        <button class="btn btn-sm btn-icon btn-outline-primary action-cm-edit" data-id="${row.id}" data-row='${JSON.stringify(row).replace(/'/g, "&apos;")}'>
                            <i class="ti ti-pencil"></i>
                        </button>
                        <button class="btn btn-sm btn-icon btn-outline-danger action-cm-delete" data-id="${row.id}">
                            <i class="ti ti-trash"></i>
                        </button>
                    </td>
                `;
            }
            tableBody.appendChild(tr);
        });

        badgePendientes.textContent = `${pendientes} Pendientes`;
        badgeRevisados.textContent = `${revisados} Revisados`;
        
        const badgeErrores = document.getElementById('cm-badge-errores');
        if (badgeErrores) badgeErrores.textContent = `${errores} Errores`;

        attachGridListeners();
    }

    function attachGridListeners() {
        document.querySelectorAll('.action-cm-delete').forEach(btn => {
            btn.addEventListener('click', async (e) => {
                const id = e.currentTarget.getAttribute('data-id');
                window.showConfirmDialog(
                    'Eliminar Registro',
                    '¿Seguro que desea eliminar este registro del staging?',
                    async () => {
                        const formObj = document.createElement('form');
                        const inId = document.createElement('input');
                        inId.name = '_id';
                        inId.value = id;
                        formObj.appendChild(inId);
                        
                        const res = await window.callFormDbAPI('deleteCargaMasiva', formObj, true);
                        if (res && (res.status === 'success' || res.success)) {
                            await loadGrid();
                        }
                    }
                );
            });
        });

        document.querySelectorAll('.action-cm-edit').forEach(btn => {
            btn.addEventListener('click', async (e) => {
                const target = e.currentTarget;
                const rowData = JSON.parse(target.getAttribute('data-row'));
                
                const alertDiv = document.getElementById('cm-edit-alert');
                if (alertDiv) {
                    if (rowData.estado === 'ERROR' && rowData.errores && rowData.errores.length > 0) {
                        alertDiv.innerHTML = `<strong>Errores detectados:</strong><ul class="mb-0 mt-1" style="font-size: 0.85rem;"><li>${rowData.errores.join('</li><li>')}</li></ul>`;
                        alertDiv.style.display = 'block';
                    } else {
                        alertDiv.style.display = 'none';
                    }
                }
                // Helper para extraer ID seguro
                const extractId = (val) => {
                    let extracted = (val && typeof val === 'object' && val.$oid) ? val.$oid : (val || '');
                    return String(extracted).trim();
                };

                const formatDate = (dateString) => {
                    if (!dateString) return '';
                    const d = new Date(dateString);
                    if (isNaN(d.getTime())) return String(dateString).substring(0, 10);
                    return d.toISOString().split('T')[0];
                };

                const titularContainer = document.getElementById('cm-edit-titular-fields');
                const dependentContainer = document.getElementById('cm-edit-dependent-fields');
                const beneficiarioContainer = document.getElementById('cm-edit-beneficiario-fields');

                if (rowData.tipo_carga === 'DEPENDIENTES') {
                    if (titularContainer) titularContainer.style.display = 'none';
                    if (beneficiarioContainer) beneficiarioContainer.style.display = 'none';
                    if (dependentContainer) dependentContainer.style.display = 'flex';

                    document.getElementById('cm-edit-id').value = rowData._id ? extractId(rowData._id) : '';
                    document.getElementById('cm-edit-dep-cert-num').value = rowData.numero_aseguradora || '';
                    document.getElementById('cm-edit-dep-nombres').value = `${rowData.nombres?.primer || ''} ${rowData.nombres?.segundo || ''}`.trim();
                    document.getElementById('cm-edit-dep-apellidos').value = `${rowData.apellidos?.primer || ''} ${rowData.apellidos?.segundo || ''}`.trim();

                    const depParentescoSelect = document.getElementById('cm-edit-dep-parentesco');
                    if (depParentescoSelect) {
                        const normalizeText = (str) => {
                            if (!str) return '';
                            return String(str).normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toUpperCase();
                        };

                        const targetNorm = normalizeText(rowData.parentesco);
                        let matched = false;

                        for (const opt of depParentescoSelect.options) {
                            const optValNorm = normalizeText(opt.value);
                            const optTxtNorm = normalizeText(opt.text);
                            const optCodNorm = normalizeText(opt.getAttribute('data-codigo'));

                            if (targetNorm && (
                                optValNorm === targetNorm || 
                                optTxtNorm === targetNorm || 
                                optCodNorm === targetNorm ||
                                (targetNorm === 'C' && (optValNorm.includes('CONY') || optTxtNorm.includes('CONY'))) ||
                                (targetNorm === 'H' && (optValNorm.includes('HIJ') || optTxtNorm.includes('HIJ'))) ||
                                (targetNorm === 'P' && (optValNorm.includes('PADR') || optTxtNorm.includes('PADR'))) ||
                                (targetNorm === 'M' && (optValNorm.includes('MADR') || optTxtNorm.includes('MADR')))
                            )) {
                                opt.selected = true;
                                matched = true;
                                break;
                            }
                        }

                        if (!matched && targetNorm) {
                            const newOpt = document.createElement('option');
                            newOpt.value = rowData.parentesco || targetNorm;
                            newOpt.textContent = rowData.parentesco || targetNorm;
                            newOpt.selected = true;
                            depParentescoSelect.appendChild(newOpt);
                        }
                    }

                    document.getElementById('cm-edit-dep-sexo').value = rowData.sexo || 'FEMENINO';
                    document.getElementById('cm-edit-dep-fecha-nacimiento').value = formatDate(rowData.fecha_nacimiento);
                    document.getElementById('cm-edit-dep-inicio-vigencia').value = formatDate(rowData.f_ingreso_seguro);
                    document.getElementById('cm-edit-dep-carne').value = rowData.carne || '';
                    document.getElementById('cm-edit-dep-salud').checked = (rowData.declaracion_salud === true);
                    document.getElementById('cm-edit-dep-observaciones').value = rowData.observaciones || '';
                    document.getElementById('cm-edit-dep-exclusiones').value = rowData.exclusiones || '';

                    const modalEl = document.getElementById('modal-cm-edit');
                    const modalObj = bootstrap.Modal.getOrCreateInstance(modalEl);
                    modalObj.show();
                    return;
                } else if (rowData.tipo_carga === 'BENEFICIARIOS') {
                    if (titularContainer) titularContainer.style.display = 'none';
                    if (dependentContainer) dependentContainer.style.display = 'none';
                    if (beneficiarioContainer) beneficiarioContainer.style.display = 'flex';

                    document.getElementById('cm-edit-id').value = rowData._id ? extractId(rowData._id) : '';
                    document.getElementById('cm-edit-ben-cert-num').value = rowData.numero_aseguradora || '';
                    document.getElementById('cm-edit-ben-nombres').value = `${rowData.nombres?.primer || ''} ${rowData.nombres?.segundo || ''}`.trim();
                    document.getElementById('cm-edit-ben-apellidos').value = `${rowData.apellidos?.primer || ''} ${rowData.apellidos?.segundo || ''}`.trim();
                    document.getElementById('cm-edit-ben-tipo').value = rowData.tipo || rowData.tipo_beneficiario || 'PRIMARIO';
                    
                    const benParentescoSelect = document.getElementById('cm-edit-ben-parentesco');
                    if (benParentescoSelect) {
                        const normalizeText = (str) => {
                            if (!str) return '';
                            return String(str).normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toUpperCase();
                        };
                        const targetNorm = normalizeText(rowData.parentesco);
                        let matched = false;

                        for (const opt of benParentescoSelect.options) {
                            const optValNorm = normalizeText(opt.value);
                            const optTxtNorm = normalizeText(opt.text);
                            const optCodNorm = normalizeText(opt.getAttribute('data-codigo'));

                            if (targetNorm && (optValNorm === targetNorm || optTxtNorm === targetNorm || optCodNorm === targetNorm)) {
                                opt.selected = true;
                                matched = true;
                                break;
                            }
                        }

                        if (!matched && targetNorm) {
                            const newOpt = document.createElement('option');
                            newOpt.value = rowData.parentesco || targetNorm;
                            newOpt.textContent = rowData.parentesco || targetNorm;
                            newOpt.selected = true;
                            benParentescoSelect.appendChild(newOpt);
                        }
                    }

                    const benPctInput = document.getElementById('cm-edit-ben-porcentaje');
                    if (benPctInput) benPctInput.value = (rowData.porcentaje !== undefined && rowData.porcentaje !== null) ? rowData.porcentaje : 0;

                    const modalEl = document.getElementById('modal-cm-edit');
                    const modalObj = bootstrap.Modal.getOrCreateInstance(modalEl);
                    modalObj.show();
                    return;
                }

                if (titularContainer) titularContainer.style.display = 'flex';
                if (dependentContainer) dependentContainer.style.display = 'none';
                if (beneficiarioContainer) beneficiarioContainer.style.display = 'none';

                document.getElementById('cm-edit-id').value = rowData._id ? extractId(rowData._id) : '';
                document.getElementById('cm-edit-nombre1').value = rowData.nombres?.primer || '';
                document.getElementById('cm-edit-nombre2').value = rowData.nombres?.segundo || '';
                document.getElementById('cm-edit-apellido1').value = rowData.apellidos?.primer || '';
                document.getElementById('cm-edit-apellido2').value = rowData.apellidos?.segundo || '';
                document.getElementById('cm-edit-identificacion').value = rowData.identificacion || '';
                
                document.getElementById('cm-edit-plan').value = extractId(rowData.plan);
                
                document.getElementById('cm-edit-pais').value = rowData.pais || 'GUATEMALA';
                document.getElementById('cm-edit-direccion').value = rowData.direccion || 'SIN DIRECCION ASIGNADA';
                document.getElementById('cm-edit-exclusiones').value = rowData.exclusiones || '';
                document.getElementById('cm-edit-observaciones').value = rowData.observaciones || '';
                document.getElementById('cm-edit-numero_aseguradora').value = rowData.numero_aseguradora || '';
                
                document.getElementById('cm-edit-nit').value = rowData.nit || '';
                document.getElementById('cm-edit-email').value = rowData.email || '';
                document.getElementById('cm-edit-telefono').value = rowData.telefono || '';
                
                const mainAfiSelect = document.getElementById('cm-afiliada');
                document.getElementById('cm-edit-afiliada').value = extractId(rowData.afiliada) || (mainAfiSelect ? mainAfiSelect.value : '');
                
                document.getElementById('cm-edit-f-ingreso-compania').value = formatDate(rowData.f_ingreso_compania);
                document.getElementById('cm-edit-f-ingreso-seguro').value = formatDate(rowData.f_ingreso_seguro);
                
                // Recuperar la configuración de los planes maestros desde el campo oculto
                const plansConfigInput = document.getElementById('cm-plans-config');
                const plansConfig = plansConfigInput ? JSON.parse(decodeURIComponent(plansConfigInput.value || '{}')) : {};
                const selectedPlanVal = document.getElementById('cm-edit-plan').value || extractId(rowData.plan) || (document.getElementById('cm-plan-default') ? document.getElementById('cm-plan-default').value : '');
                const masterPlanConfig = plansConfig[selectedPlanVal] || plansConfig[extractId(rowData.plan)] || {};
                const masterPlanDP = masterPlanConfig.datosParticulares || [];

                // 1. Identificar y cargar catálogos dinámicamente si hay campos tipo LIST / LISTBOX / SELECT que tengan códigos
                const listCodes = [];
                if (rowData.datosParticulares) {
                    rowData.datosParticulares.forEach(dp => {
                        let conf = dp.conf || {};
                        if (!conf.lista && !dp.lista && masterPlanDP.length > 0) {
                            const masterField = masterPlanDP.find(mp => mp.etiqueta && mp.etiqueta.trim().toLowerCase() === (dp.etiqueta || '').trim().toLowerCase());
                            if (masterField) conf = { ...masterField, ...conf };
                        }
                        const rawLista = conf.lista || dp.lista;
                        if (rawLista && typeof rawLista === 'string') {
                            const trimmed = rawLista.trim();
                            const isJson = trimmed.startsWith('[') || trimmed.startsWith('{');
                            if (!isJson) {
                                listCodes.push(trimmed.toUpperCase());
                            }
                        }
                    });
                }

                const catalogs = {};
                if (listCodes.length > 0) {
                    await Promise.all(listCodes.map(async (code) => {
                        try {
                            const formObj = document.createElement('form');
                            const input = document.createElement('input');
                            input.name = 'codigo';
                            input.value = code;
                            formObj.appendChild(input);
                            const response = await window.callFormDbAPI('GetListaValores', formObj, false);
                            if (response && response.data && response.data.valores) {
                                catalogs[code] = response.data.valores.filter(v => v.activo === true);
                            }
                        } catch (err) {
                            console.error(`Error cargando catálogo ${code}:`, err);
                        }
                    }));
                }

                const dpContainer = document.getElementById('cm-edit-datos-particulares-container');
                dpContainer.innerHTML = '';
                if (rowData.datosParticulares && rowData.datosParticulares.length > 0) {
                    rowData.datosParticulares.forEach((dp, index) => {
                        const col = document.createElement('div');
                        col.className = (rowData.tipo_carga === 'DEPENDIENTES') ? 'col-md-6 mb-3' : 'col-md-4 mb-3';
                        let inputHtml = '';

                        let conf = dp.conf || {};
                        if ((!conf.lista && !dp.lista) || (!conf.input && !dp.input)) {
                            if (masterPlanDP.length > 0) {
                                const masterField = masterPlanDP.find(mp => mp.etiqueta && mp.etiqueta.trim().toLowerCase() === (dp.etiqueta || '').trim().toLowerCase());
                                if (masterField) conf = { ...masterField, ...conf };
                            }
                        }
                        const inputType = String(conf.input || dp.input || '').toUpperCase();
                        const rawLista = conf.lista || dp.lista;
                        const isListType = inputType === 'LIST' || inputType === 'LISTBOX' || inputType === 'SELECT' || inputType === 'RADIOBUTTON' || !!rawLista;

                        if (isListType) {
                            try {
                                let validOptions = [];

                                if (rawLista) {
                                    if (typeof rawLista === 'string') {
                                        const trimmed = rawLista.trim();
                                        if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
                                            try {
                                                const parsed = JSON.parse(trimmed);
                                                const items = Array.isArray(parsed) ? parsed : [parsed];
                                                items.forEach(obj => {
                                                    if (!obj) return;
                                                    if (Array.isArray(obj.lista)) {
                                                        obj.lista.forEach(sub => {
                                                            if (sub && sub.valor !== undefined) {
                                                                validOptions.push({ etiqueta: String(sub.etiqueta || sub.valor), valor: String(sub.valor) });
                                                            }
                                                        });
                                                    } else if (obj.valor !== undefined) {
                                                        validOptions.push({ etiqueta: String(obj.etiqueta || obj.valor), valor: String(obj.valor) });
                                                    }
                                                });
                                            } catch (e) {
                                                console.error("Error parseando lista JSON:", e);
                                            }
                                        } else {
                                            const code = trimmed.toUpperCase();
                                            const catValues = catalogs[code] || [];
                                            catValues.forEach(v => {
                                                validOptions.push({
                                                    etiqueta: String(v.descripcion || v.codigo),
                                                    valor: String(v.codigo !== undefined ? v.codigo : v.descripcion)
                                                });
                                            });
                                        }
                                    } else if (Array.isArray(rawLista)) {
                                        rawLista.forEach(obj => {
                                            if (obj.lista) {
                                                obj.lista.forEach(sub => validOptions.push({ etiqueta: sub.etiqueta, valor: String(sub.valor) }));
                                            } else if (obj.valor !== undefined) {
                                                validOptions.push({ etiqueta: obj.etiqueta || obj.valor, valor: String(obj.valor) });
                                            }
                                        });
                                    }
                                }

                                if (validOptions.length > 0) {
                                    let optionsHtml = '<option value="">-- Seleccione --</option>';
                                    let isValueValid = false;
                                    const valorLowerCase = String(dp.valor || '').toLowerCase().trim();

                                    validOptions.forEach(opt => {
                                        const optValLowerCase = String(opt.valor).toLowerCase().trim();
                                        const optLabelLowerCase = String(opt.etiqueta).toLowerCase().trim();
                                        const isSelected = ((optValLowerCase === valorLowerCase || optLabelLowerCase === valorLowerCase) && valorLowerCase !== '');
                                        if (isSelected) isValueValid = true;
                                        optionsHtml += `<option value="${opt.valor}" ${isSelected ? 'selected' : ''}>${opt.etiqueta}</option>`;
                                    });

                                    // Si el valor extraído del documento no coincide exactamente con las opciones del plan, pero no está vacío, lo mostramos como opción preseleccionada
                                    if (dp.valor && String(dp.valor).trim() !== '' && !isValueValid) {
                                        optionsHtml = `<option value="${dp.valor}" selected class="text-danger">⚠️ ${dp.valor}</option>` + optionsHtml;
                                    }

                                    inputHtml = `<select class="form-select cm-edit-dp-input ${(!isValueValid && dp.valor && String(dp.valor).trim() !== '') ? 'is-invalid border-danger text-danger' : ''}" data-etiqueta="${dp.etiqueta}" data-conf='${JSON.stringify(conf).replace(/'/g, "&apos;")}'>
                                                    ${optionsHtml}
                                                 </select>`;
                                } else {
                                    inputHtml = `<input type="text" class="form-control cm-edit-dp-input" data-etiqueta="${dp.etiqueta}" data-conf='${JSON.stringify(conf).replace(/'/g, "&apos;")}' value="${dp.valor || ''}">`;
                                }
                            } catch (e) {
                                console.error("Error rendering list field:", e);
                                inputHtml = `<input type="text" class="form-control cm-edit-dp-input" data-etiqueta="${dp.etiqueta}" data-conf='${JSON.stringify(conf).replace(/'/g, "&apos;")}' value="${dp.valor || ''}">`;
                            }
                        } else {
                            inputHtml = `<input type="text" class="form-control cm-edit-dp-input" data-etiqueta="${dp.etiqueta}" data-conf='${JSON.stringify(dp.conf || {}).replace(/'/g, "&apos;")}' value="${dp.valor || ''}">`;
                        }

                        col.innerHTML = `
                            <label class="form-label text-uppercase" style="font-size: 0.75rem;">${dp.etiqueta}</label>
                            ${inputHtml}
                        `;
                        dpContainer.appendChild(col);
                    });
                } else {
                    dpContainer.innerHTML = '<div class="col-12"><span class="text-muted small">El plan seleccionado no tiene plantilla de datos particulares configurada.</span></div>';
                }

                const modalEl = document.getElementById('modal-cm-edit');
                const modalObj = bootstrap.Modal.getOrCreateInstance(modalEl);
                modalObj.show();
            });
        });
    }

    function splitNamesString(val) {
        const parts = String(val || '').trim().split(/\s+/).filter(Boolean);
        return {
            primer: parts[0] || '',
            segundo: parts.slice(1).join(' ') || ''
        };
    }

    function splitSurnamesString(val) {
        const parts = String(val || '').trim().split(/\s+/).filter(Boolean);
        return {
            primer: parts[0] || '',
            segundo: parts.slice(1).join(' ') || '',
            tercer: ''
        };
    }

    const handleSaveEdit = async (e) => {
        if (e) e.preventDefault();
        try {
            const formObj = document.createElement('form');
            
            const inId = document.createElement('input');
            inId.name = '_id';
            inId.value = document.getElementById('cm-edit-id')?.value || '';
            formObj.appendChild(inId);

            const dependentContainer = document.getElementById('cm-edit-dependent-fields');
            const beneficiarioContainer = document.getElementById('cm-edit-beneficiario-fields');
            const isDepEdit = dependentContainer && dependentContainer.style.display !== 'none';
            const isBenEdit = beneficiarioContainer && beneficiarioContainer.style.display !== 'none';

            let rowDataObj = {};
            if (isDepEdit) {
                const nombresParts = splitNamesString(document.getElementById('cm-edit-dep-nombres')?.value);
                const apellidosParts = splitSurnamesString(document.getElementById('cm-edit-dep-apellidos')?.value);

                rowDataObj = {
                    tipo_carga: 'DEPENDIENTES',
                    numero_aseguradora: document.getElementById('cm-edit-dep-cert-num')?.value || '',
                    nombres: nombresParts,
                    apellidos: apellidosParts,
                    parentesco: document.getElementById('cm-edit-dep-parentesco')?.value || '',
                    sexo: document.getElementById('cm-edit-dep-sexo')?.value || '',
                    fecha_nacimiento: document.getElementById('cm-edit-dep-fecha-nacimiento')?.value || '',
                    f_ingreso_seguro: document.getElementById('cm-edit-dep-inicio-vigencia')?.value || '',
                    carne: document.getElementById('cm-edit-dep-carne')?.value || '',
                    declaracion_salud: document.getElementById('cm-edit-dep-salud')?.checked === true,
                    observaciones: document.getElementById('cm-edit-dep-observaciones')?.value || '',
                    exclusiones: document.getElementById('cm-edit-dep-exclusiones')?.value || ''
                };
            } else if (isBenEdit) {
                const nombresParts = splitNamesString(document.getElementById('cm-edit-ben-nombres')?.value);
                const apellidosParts = splitSurnamesString(document.getElementById('cm-edit-ben-apellidos')?.value);

                rowDataObj = {
                    tipo_carga: 'BENEFICIARIOS',
                    numero_aseguradora: document.getElementById('cm-edit-ben-cert-num')?.value || '',
                    nombres: nombresParts,
                    apellidos: apellidosParts,
                    tipo: document.getElementById('cm-edit-ben-tipo')?.value || 'PRIMARIO',
                    tipo_beneficiario: document.getElementById('cm-edit-ben-tipo')?.value || 'PRIMARIO',
                    parentesco: document.getElementById('cm-edit-ben-parentesco')?.value || '',
                    porcentaje: Number(document.getElementById('cm-edit-ben-porcentaje')?.value) || 0
                };
            } else {
                // Leer los datos particulares del contenedor dinámico
                const dpInputs = document.querySelectorAll('.cm-edit-dp-input');
                const dpArray = [];
                dpInputs.forEach(input => {
                    let confObj = {};
                    try {
                        confObj = JSON.parse(input.getAttribute('data-conf') || '{}');
                    } catch(e) {}
                    
                    dpArray.push({
                        etiqueta: input.getAttribute('data-etiqueta'),
                        valor: input.value,
                        conf: confObj
                    });
                });

                rowDataObj = {
                    nombres: {
                        primer: document.getElementById('cm-edit-nombre1')?.value || '',
                        segundo: document.getElementById('cm-edit-nombre2')?.value || ''
                    },
                    apellidos: {
                        primer: document.getElementById('cm-edit-apellido1')?.value || '',
                        segundo: document.getElementById('cm-edit-apellido2')?.value || '',
                        tercer: ''
                    },
                    no_identificacion: document.getElementById('cm-edit-identificacion')?.value || '',
                    plan: document.getElementById('cm-edit-plan')?.value || '',
                    pais: document.getElementById('cm-edit-pais')?.value || '',
                    direccion: document.getElementById('cm-edit-direccion')?.value || '',
                    exclusiones: document.getElementById('cm-edit-exclusiones')?.value || '',
                    observaciones: document.getElementById('cm-edit-observaciones')?.value || '',
                    numero_aseguradora: document.getElementById('cm-edit-numero_aseguradora')?.value || '',
                    nit: document.getElementById('cm-edit-nit')?.value || '',
                    email: document.getElementById('cm-edit-email')?.value || '',
                    telefono: document.getElementById('cm-edit-telefono')?.value || '',
                    afiliada: document.getElementById('cm-edit-afiliada')?.value || '',
                    f_ingreso_compania: document.getElementById('cm-edit-f-ingreso-compania')?.value || '',
                    f_ingreso_seguro: document.getElementById('cm-edit-f-ingreso-seguro')?.value || '',
                    datosParticulares: dpArray
                };
            }

            const rowDataStr = JSON.stringify(rowDataObj);

            const inRow = document.createElement('input');
            inRow.name = 'rowData';
            inRow.value = rowDataStr;
            formObj.appendChild(inRow);

            const res = await window.callFormDbAPI('updateCargaMasiva', formObj, true);
            if (res && (res.status === 'success' || res.success || (res.data && (res.data.success || res.data.status === 'success')))) {
                const modalEl = document.getElementById('modal-cm-edit');
                if (modalEl) {
                    const modalObj = bootstrap.Modal.getOrCreateInstance(modalEl);
                    modalObj.hide();
                }
                await loadGrid();
            }
        } catch (err) {
            console.error("Error al ejecutar guardar cambios de Carga Masiva:", err);
        }
    };

    const btnSaveEdit = document.getElementById('btn-save-cm-edit');
    if (btnSaveEdit) {
        btnSaveEdit.addEventListener('click', handleSaveEdit);
    }
    document.addEventListener('click', (e) => {
        if (e.target && (e.target.id === 'btn-save-cm-edit' || e.target.closest('#btn-save-cm-edit'))) {
            handleSaveEdit(e);
        }
    });

    if (btnConsolidar) {
        btnConsolidar.addEventListener('click', async () => {
            const badgeErrores = document.getElementById('cm-badge-errores');
            let cantidadErrores = 0;
            if (badgeErrores) {
                cantidadErrores = parseInt(badgeErrores.innerText.replace(/\D/g, '')) || 0;
            }

            let mensajeConfirmacion = '¿Está seguro que desea crear los certificados para los registros validados y ejecutar el recálculo?';
            
            if (cantidadErrores > 0) {
                mensajeConfirmacion = `<strong>Atención: Se han detectado ${cantidadErrores} registro(s) con ERROR.</strong><br><br>Si continúas, a estos registros con error NO se les creará certificado y serán ignorados. ¿Deseas continuar de todas formas?`;
            }

            window.showConfirmDialog(
                'Crear Certificados',
                mensajeConfirmacion,
                async () => {
                    btnConsolidar.disabled = true;
                    btnConsolidar.innerHTML = '<span class="spinner-border spinner-border-sm me-2" role="status"></span>Creando certificados...';
                    
                    const formObj = document.createElement('form');
                    const inPol = document.createElement('input');
                    inPol.name = 'id_poliza';
                    inPol.value = polizaIdInput.value;
                    formObj.appendChild(inPol);

                    const selectAfi = document.getElementById('cm-afiliada');
                    if (selectAfi && selectAfi.value) {
                        const inAfi = document.createElement('input');
                        inAfi.name = 'afiliada';
                        inAfi.value = selectAfi.value;
                        formObj.appendChild(inAfi);
                    }

                    try {
                        const result = await window.executeWithProgressOverlay(polizaIdInput.value, [
                            'Insertando registros base...',
                            'Calculando primas y coberturas',
                            'Finalizando y limpiando staging...'
                        ], async () => {
                            return await window.callFormDbAPI('procesarCargaMasiva', formObj, true);
                        });

                        const { response, timeElapsed } = result;

                        if (response && response.data && response.data.success) {
                            const resultMsg = response.data.message || 'Se crearon los certificados exitosamente.';
                            
                            if (typeof showToast === 'function') {
                                showToast(resultMsg, (response.data.erroresRestantes > 0) ? 'warning' : 'success');
                            }

                            // Regresar automáticamente a la póliza y abrir la pestaña de Certificados
                            await window.callFormGenAPI('formAddPolizas', false, { _id: polizaIdInput.value });
                            
                            const cambiarACertificados = () => {
                                const tabLink = document.getElementById('li-tab-Certificados') || document.querySelector('a[href="#tab-Certificados"]');
                                if (tabLink) {
                                    if (window.bootstrap && bootstrap.Tab) {
                                        bootstrap.Tab.getOrCreateInstance(tabLink).show();
                                    }
                                    tabLink.click();
                                    if (typeof window.ListarCertificados === 'function') {
                                        window.ListarCertificados(1, '');
                                    }
                                    return true;
                                }
                                return false;
                            };

                            if (!cambiarACertificados()) {
                                let intentos = 0;
                                const timerCert = setInterval(() => {
                                    intentos++;
                                    if (cambiarACertificados() || intentos >= 20) {
                                        clearInterval(timerCert);
                                    }
                                }, 100);
                            }
                        } else {
                            const resultTitle = `Error en el Proceso`;
                            let resultMsg = response ? (response.message || 'Ocurrió un error al procesar la solicitud.') : 'Error desconocido.';
                            resultMsg += `<br><br><span class="badge bg-white text-danger border border-danger">Falló después de: ${timeElapsed}s</span>`;
                            window.showConfirmDialog(resultTitle, resultMsg, () => {}, 'sm', 'Entendido', true);
                        }
                    } catch(e) {
                        console.error("Error al consolidar", e);
                    } finally {
                        btnConsolidar.disabled = false;
                        btnConsolidar.innerHTML = '<i class="ti ti-check me-2"></i>Crear Certificados';
                    }
                }
            );
        });
    }

    if (btnCleanAll) {
        btnCleanAll.addEventListener('click', async () => {
            window.showConfirmDialog(
                'Limpiar Staging de Carga Masiva',
                '¿Seguro que desea eliminar TODOS los registros en estado de validación (staging) para esta póliza? Esta acción no se puede deshacer.',
                async () => {
                    btnCleanAll.disabled = true;
                    btnCleanAll.innerHTML = '<span class="spinner-border spinner-border-sm me-2" role="status"></span>Limpiando...';
                    
                    const formObj = document.createElement('form');
                    const inPol = document.createElement('input');
                    inPol.name = 'id_poliza';
                    inPol.value = polizaIdInput.value;
                    formObj.appendChild(inPol);

                    try {
                        const res = await window.callFormDbAPI('deleteCargaMasiva', formObj, true);
                        if (res && (res.status === 'success' || res.success)) {
                            await loadGrid(); // recargar la grilla vacía
                        }
                    } catch(e) {
                        console.error("Error al limpiar todo", e);
                    } finally {
                        btnCleanAll.disabled = false;
                        btnCleanAll.innerHTML = '<i class="ti ti-trash me-2"></i>Limpiar Todo';
                    }
                }
            );
        });
    }

    if (btnVolver) {
        btnVolver.addEventListener('click', async () => {
            const polizaId = btnVolver.getAttribute('data-poliza-id');
            await window.callFormGenAPI('formAddPolizas', false, { _id: polizaId });
        });
    }

    // Inicializar grid al abrir
    if (polizaIdInput.value) {
        loadGrid();
    }
}

// Para compatibilidad con el sistema genérico de carga lógica de la app
if (typeof module !== 'undefined' && module.exports) {
    module.exports = { cargaMasiva_index };
} else {
    window.cargaMasiva_index = cargaMasiva_index;
}
