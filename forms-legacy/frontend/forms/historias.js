/**
 * Gestiona la lógica del frontend para el módulo de Historias de Usuario.
 * - Rellena dinámicamente el dropdown de Sprints.
 * - Maneja el envío del formulario de creación/edición.
 * - Configura los listeners para los botones de la lista (Agregar, Editar, Eliminar).
 */
async function historias_index() {
    console.log("Inicializando eventos de Historias de Usuario...");

    // --- LÓGICA PARA DROPDOWNS DEPENDIENTES (PROYECTO -> SPRINT) ---
    const sprintsDataElement = document.getElementById('sprints-data');
    if (sprintsDataElement) {
        // 1. Obtener los datos de los sprints desde el script-tag JSON.
        const sprints = JSON.parse(sprintsDataElement.textContent);

        const proyectoSelect = document.getElementById('historia-proyecto-select');
        const sprintSelect = document.getElementById('historia-sprint-select');

        if (proyectoSelect && sprintSelect) {
            // 2. Crear el listener que reacciona a los cambios en el proyecto.
            proyectoSelect.addEventListener('change', function() {
                const selectedProyectoId = this.value;
                
                // Limpiar opciones y deshabilitar mientras se actualiza.
                sprintSelect.innerHTML = '<option value="">Cargando sprints...</option>';
                sprintSelect.disabled = true;

                // 3. Filtrar los sprints que pertenecen al proyecto seleccionado.
                const sprintsDelProyecto = sprints.filter(sprint => sprint.proyecto === selectedProyectoId);

                if (sprintsDelProyecto.length > 0) {
                    // Si se encuentran sprints, se puebla el dropdown.
                    sprintSelect.innerHTML = '<option value="" disabled selected>Selecciona un sprint</option>';
                    sprintsDelProyecto.forEach(sprint => {
                        const option = document.createElement('option');
                        option.value = sprint._id;
                        option.textContent = sprint.nombre;
                        sprintSelect.appendChild(option);
                    });
                    // Habilitar el dropdown.
                    sprintSelect.disabled = false;
                } else {
                    // Si no, se muestra un mensaje y se mantiene deshabilitado.
                    sprintSelect.innerHTML = '<option value="">No hay sprints planificados para este proyecto</option>';
                }
            });

            // Si ya hay un proyecto seleccionado al cargar (modo edición), disparar el evento manualmente.
            if (proyectoSelect.value) {
                proyectoSelect.dispatchEvent(new Event('change'));
            }
        }
    }

    // --- LISTENER PARA EL FORMULARIO DE CREAR/EDITAR HISTORIA ---
    const form = document.getElementById('form-nueva-historia');
    if (form && !form.dataset.listenerAttached) {
        form.addEventListener('submit', (event) => {
            event.preventDefault();
            callFormDbAPI('grabarHistoria', form, true);
            // callFormGenAPI('listarHistorias', false, {}); 
        });
        form.dataset.listenerAttached = 'true';
    }

    // --- LÓGICA PARA BOTONES DE LA VISTA DE LISTA (GRID) ---
    // --- Botón de Agregar Nueva Historia ---
    const btAddHistoria = document.querySelector('.action-add-historia');
    if (btAddHistoria && !btAddHistoria.dataset.listenerActive) {
        btAddHistoria.addEventListener('click', (event) => {
            event.preventDefault();
            callFormGenAPI('nuevaHistoria', false, {});
        });
        btAddHistoria.dataset.listenerActive = "true";
    }

    // --- Botones de Editar Historia ---
    const btEditHistorias = document.querySelectorAll('.action-edit-historia');
    btEditHistorias.forEach(boton => {
        if (!boton.dataset.listenerActive) {
            boton.addEventListener('click', (event) => {
                event.preventDefault();
                const _id = boton.dataset.historiaId;
                if (_id) {
                    callFormGenAPI('nuevaHistoria', false, { _id: _id });
                }
            });
            boton.dataset.listenerActive = "true";
        }
    });

    // --- Botones de Eliminar Historia ---
    const btEliminar = document.querySelectorAll('.action-delete-historia');
    btEliminar.forEach(boton => {
        if (!boton.dataset.listenerActive) {
            boton.addEventListener('click', (event) => {
                event.preventDefault();
                window.showConfirmDialog(
                    '¿Confirmar Eliminación?',
                    `¿Estás seguro de que quieres eliminar la historia de usuario?`,
                    async () => {
                        const _id = boton.dataset.historiaId;
                        if (_id) {
                            await callFormGenAPI('eliminarHistoria', true, { _id: _id });
                            await callFormGenAPI('listarHistorias', false, {});
                        }
                    }
                );
            });
            boton.dataset.listenerActive = "true";
        }
    });
}

historias_index();
