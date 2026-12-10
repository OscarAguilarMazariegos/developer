window.cubos_index = function() {
    const formElement = document.getElementById('form-cubos-config');
    const outputElement = document.getElementById('output-pivot');
    const selectQueryCubo = document.getElementById('select-query-cubo');
    const selectVistaCubo = document.getElementById('select-vista-cubo');
    const btnGrabarView = document.getElementById('btn-grabar-view');
    const btnBorrarView = document.getElementById('btn-borrar-view');
    const btnCompartirView = document.getElementById('btn-compartir-view');

    const btnExportExcel = document.getElementById('btn-export-excel');

    let pivotConfig = {};
    let misVistas = [];
    let vistasCompartidas = [];

    if (!formElement || !outputElement) return;

    function createFormWithData(data) {
        const form = document.createElement('form');
        for (const key in data) {
            if (Object.prototype.hasOwnProperty.call(data, key)) {
                const input = document.createElement('input');
                input.name = key;
                input.value = typeof data[key] === 'object' ? JSON.stringify(data[key]) : data[key];
                form.appendChild(input);
            }
        }
        return form;
    }

    const actualizarBotonesVista = () => {
        const vistaId = selectVistaCubo.value;
        const esMiVista = misVistas.some(v => v._id === vistaId);
        btnBorrarView.disabled = !esMiVista;
        btnCompartirView.disabled = !esMiVista;
    };

    const cargarVistas = async () => {
        const cuboId = selectQueryCubo.value;
        selectVistaCubo.innerHTML = '<option value="">-- Cargar una vista --</option>';
        actualizarBotonesVista();
        if (!cuboId) return;

        try {
            const form = createFormWithData({ cuboId });
            const response = await callFormDbAPI('cargarVistasCubo', form, false);
            misVistas = response.data.misVistas || [];
            vistasCompartidas = response.data.vistasCompartidas || [];

            let optionsHtml = '';
            if (misVistas.length > 0) {
                optionsHtml += '<optgroup label="Mis Vistas">';
                optionsHtml += misVistas.map(v => `<option value="${v._id}">${v.nombre}</option>`).join('');
                optionsHtml += '</optgroup>';
            }
            if (vistasCompartidas.length > 0) {
                optionsHtml += '<optgroup label="Compartidas Conmigo">';
                optionsHtml += vistasCompartidas.map(v => `<option value="${v._id}">${v.nombre} (de ${v.usuario_nombre})</option>`).join('');
                optionsHtml += '</optgroup>';
            }
            selectVistaCubo.innerHTML += optionsHtml;
        } catch (error) {
            showToast(`Error al cargar vistas: ${error.message}`, 'error');
        }
    };

    const renderizarPivot = (data, configAdicional = {}) => {
        const jQ = window.jQuery;
        if (!data || data.length === 0) {
            outputElement.innerHTML = `<div class="empty"><div class="empty-icon"><i class="ti ti-database-off"></i></div><p class="empty-title">No hay datos para mostrar</p></div>`;
            if (btnExportExcel) btnExportExcel.disabled = true;
            return;
        }

        const allRenderers = jQ.extend(jQ.pivotUtilities.renderers, jQ.pivotUtilities.plotly_renderers, jQ.pivotUtilities.export_renderers);
        
        const options = {
            onRefresh: (config) => {
                const configToSave = {};
                const propertiesToSave = ['cols', 'rows', 'vals', 'aggregatorName', 'rendererName', 'rowOrder', 'colOrder'];
                propertiesToSave.forEach(prop => {
                    if (config[prop] !== undefined) configToSave[prop] = config[prop];
                });
                pivotConfig = configToSave;
                
                // Habilitamos el botón de exportar si hay una tabla visible
                if (btnExportExcel) {
                    const hasTable = outputElement.querySelector('.pvtTable');
                    btnExportExcel.disabled = !hasTable;
                }
            }
        };

        const finalConfig = jQ.extend(true, { renderers: allRenderers }, options, configAdicional);
        jQ(outputElement).empty().pivotUI(data, finalConfig, true);
    };

    formElement.addEventListener('submit', async (e) => {
        e.preventDefault();
        outputElement.innerHTML = `<div class="p-5 text-center"><div class="spinner-border"></div><p>Cargando datos...</p></div>`;
        if (btnExportExcel) btnExportExcel.disabled = true;
        try {
            const response = await callFormDbAPI('getDataCubos', formElement, false);
            const data = response.data.data;
            const vistaId = selectVistaCubo.value;
            let vistaConfig = {};
            if (vistaId) {
                const vistaSeleccionada = [...misVistas, ...vistasCompartidas].find(v => v._id === vistaId);
                if (vistaSeleccionada) vistaConfig = vistaSeleccionada.configuracion || {};
            }
            renderizarPivot(data, vistaConfig);
        } catch (error) {
            outputElement.innerHTML = `<div class="alert alert-danger">Error: ${error.message}</div>`;
        }
    });

    selectQueryCubo.addEventListener('change', cargarVistas);
    selectVistaCubo.addEventListener('change', (e) => {
        actualizarBotonesVista();
        if (e.target.value) {
            formElement.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
        }
    });

    btnGrabarView.addEventListener('click', async () => {
        if (!selectQueryCubo.value) return showToast('Selecciona un cubo primero.', 'warning');
        const nombreVista = await showPrompt('Guardar Vista', 'Introduce un nombre para esta vista:');
        if (!nombreVista) return;
        try {
            const form = createFormWithData({ 
                nombreVista, 
                cuboId: selectQueryCubo.value, 
                configuracionVista: pivotConfig
            });
            await callFormDbAPI('grabarVistaCubo', form, false);
            showToast(`Vista guardada.`, 'success');
            await cargarVistas();
        } catch (error) {
            showToast(`Error al guardar: ${error.message}`, 'error');
        }
    });

    btnBorrarView.addEventListener('click', async () => {
        const vistaId = selectVistaCubo.value;
        if (!vistaId) return showToast('Selecciona una vista para borrar.', 'warning');
        const confirm = await showConfirm('Borrar Vista', '¿Eliminar esta vista? Esta acción no se puede deshacer.');
        if (!confirm) return;
        try {
            const form = createFormWithData({ vistaId });
            await callFormDbAPI('borrarVistaCubo', form, false);
            showToast('Vista eliminada.', 'success');
            pivotConfig = {};
            await cargarVistas();
            formElement.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
        } catch (error) {
            showToast(`Error al borrar: ${error.message}`, 'error');
        }
    });

    btnCompartirView.addEventListener('click', async () => {
        const vistaId = selectVistaCubo.value;
        if (!vistaId) return showToast('Selecciona una de tus vistas para compartir.', 'warning');

        try {
            const formUsuarios = createFormWithData({});
            const formVistas = createFormWithData({ cuboId: selectQueryCubo.value });

            const [usuariosResponse, vistasResponse] = await Promise.all([
                callFormDbAPI('listarUsuariosParaCompartir', formUsuarios, false),
                callFormDbAPI('cargarVistasCubo', formVistas, false)
            ]);

            const vistaActual = (vistasResponse.data.misVistas || []).find(v => v._id === vistaId);
            const usuariosYaSeleccionados = vistaActual ? vistaActual.compartido_con : [];
            const usuariosDisponibles = usuariosResponse.data.usuarios || [];

            const { selectedUsers } = await showUserSelectionDialog('Compartir Vista', usuariosDisponibles, usuariosYaSeleccionados);

            const formCompartir = createFormWithData({ 
                vistaId, 
                compartirCon: selectedUsers
            });
            await callFormDbAPI('compartirVistaCubo', formCompartir, false);
            showToast('La vista ha sido compartida.', 'success');
            await cargarVistas();

        } catch (error) {
            if (error.message !== 'Dialog cancelled') {
                showToast(`Error al compartir: ${error.message}`, 'error');
            }
        }
    });

    if (btnExportExcel) {
        btnExportExcel.addEventListener('click', () => {
            const table = outputElement.querySelector('.pvtTable');
            if (!table) return showToast('No hay una tabla de datos para exportar.', 'warning');
            
            const cuboNombre = selectQueryCubo.options[selectQueryCubo.selectedIndex]?.text || 'Cubo';
            const fileName = `Reporte_${cuboNombre.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.xlsx`;

            TableToExcel.convert(table, {
                name: fileName,
                sheet: { name: "Datos Pivot" }
            });
        });
    }

    cargarVistas();
    actualizarBotonesVista();
};

async function showPrompt(title, message, defaultValue = '') {
    return new Promise((resolve) => {
        const dialog = document.createElement('dialog');
        dialog.className = 'card';
        dialog.innerHTML = `
            <form method="dialog" class="card-body d-flex flex-column gap-3">
                <h5 class="card-title">${title}</h5>
                <p>${message}</p>
                <input type="text" class="form-control" name="promptInput" value="${defaultValue}">
                <div class="d-flex justify-content-end gap-2">
                    <button class="btn" value="cancel">Cancelar</button>
                    <button class="btn btn-primary" value="default">Aceptar</button>
                </div>
            </form>
        `;
        document.body.appendChild(dialog);
        dialog.showModal();

        dialog.addEventListener('close', () => {
            const returnValue = dialog.returnValue === 'default' ? dialog.querySelector('input').value : null;
            dialog.remove();
            resolve(returnValue);
        });
    });
}

async function showConfirm(title, message) {
    return new Promise((resolve) => {
        const dialog = document.createElement('dialog');
        dialog.className = 'card';
        dialog.innerHTML = `
            <form method="dialog" class="card-body d-flex flex-column gap-3">
                <h5 class="card-title">${title}</h5>
                <p>${message}</p>
                <div class="d-flex justify-content-end gap-2">
                    <button class="btn" value="cancel">Cancelar</button>
                    <button class="btn btn-danger" value="confirm">Confirmar</button>
                </div>
            </form>
        `;
        document.body.appendChild(dialog);
        dialog.showModal();

        dialog.addEventListener('close', () => {
            const confirmed = dialog.returnValue === 'confirm';
            dialog.remove();
            resolve(confirmed);
        });
    });
}

async function showUserSelectionDialog(title, users, preselected = []) {
    return new Promise((resolve, reject) => {
        const dialog = document.createElement('dialog');
        dialog.className = 'card';
        dialog.innerHTML = `
            <form method="dialog" class="card-body d-flex flex-column gap-3" style="width: 400px;">
                <h5 class="card-title">${title}</h5>
                <div class="user-list" style="max-height: 300px; overflow-y: auto; border: 1px solid #ddd; padding: 10px; border-radius: 4px;">
                    ${users.map(u => `
                        <label class="form-check">
                            <input type="checkbox" class="form-check-input" name="user" value="${u.user}" ${preselected.includes(u.user) ? 'checked' : ''}>
                            <span class="form-check-label">${u.name} (${u.user})</span>
                        </label>
                    `).join('')}
                </div>
                <div class="d-flex justify-content-end gap-2">
                    <button class="btn" value="cancel">Cancelar</button>
                    <button class="btn btn-primary" value="default">Compartir</button>
                </div>
            </form>
        `;
        document.body.appendChild(dialog);
        dialog.showModal();

        dialog.addEventListener('close', () => {
            if (dialog.returnValue !== 'default') {
                dialog.remove();
                reject(new Error('Dialog cancelled'));
                return;
            }
            const selectedUsers = Array.from(dialog.querySelectorAll('input[name="user"]:checked')).map(input => input.value);
            dialog.remove();
            resolve({ selectedUsers });
        });
    });
}
