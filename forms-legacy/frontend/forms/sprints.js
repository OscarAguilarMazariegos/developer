async function sprints_index() {    
    console.log("Inicializando eventos de Sprints...");

    // --- 1. BOTÓN DE AGREGAR (Suele ser uno solo arriba del grid) ---
    const btAddSprint = document.querySelector('.action-add-sprint');
    if (btAddSprint && !btAddSprint.dataset.listenerActive) {
        btAddSprint.addEventListener('click', (event) => {
            event.preventDefault();
            callFormGenAPI('nuevoSprint', false, {});
        });
        btAddSprint.dataset.listenerActive = "true";
    }


    // --- 2. BOTONES DE EDITAR (Hay muchos, uno por fila) ---
    const btEditSprints = document.querySelectorAll('.action-edit-sprint');
    btEditSprints.forEach(boton => {
        if (!boton.dataset.listenerActive) {
            boton.addEventListener('click', (event) => {
                event.preventDefault();
                
                // Extraemos el ID del botón específico que recibió el click
                const _id = boton.dataset.sprintId;
                if (_id) {
                    console.log("Editando sprint ID:", _id);
                    // Pasamos el ID para que el formulario cargue los datos existentes
                    callFormGenAPI('nuevoSprint', false, { _id: _id });
                } else {
                    console.warn("Botón de edición sin data-id:", boton);
                }
            });
            boton.dataset.listenerActive = "true";
        }
    });


    // --- 2. BOTONES DE ELIMINAR (Hay muchos, uno por fila) ---
    const btEliminar = document.querySelectorAll('.action-delete-sprint');
    btEliminar.forEach(boton => {
        if (!boton.dataset.listenerActive) {
            boton.addEventListener('click', (event) => {
                event.preventDefault();
                window.showConfirmDialog(
                    '¿Confirmar Eliminación?',
                    `¿Estás seguro de que quieres eliminar el sprint <b>${boton.dataset.sprintNombre}</b>? Esta acción es irreversible.`,
                    async () => {
                            // Extraemos el ID del botón específico que recibió el click
                            const _id = boton.dataset.sprintId;
                            if (_id) {
                                console.log("Eliminando sprint ID:", _id);
                                // Pasamos el ID para que el formulario cargue los datos existentes
                                callFormGenAPI('eliminarSprint', true, { _id: _id });
                                callFormGenAPI('listarSprints', false, { });
                            } else {
                                console.warn("Botón de eliminar sin data-id:", boton);
                            }
                    }
                );
            });
            boton.dataset.listenerActive = "true";
        }
    });    

    // --- 3. LISTENER DEL FORMULARIO (Cuando el form ya está abierto) ---
    const form = document.getElementById('form-nuevo-sprint');
    if (form && !form.dataset.listenerAttached) {
        form.addEventListener('submit', (event) => {
            event.preventDefault();
            console.log("Guardando datos del sprint...");
            // Usamos callFormDbAPI para enviar los datos al backend
            callFormDbAPI('grabarSprint', form, true);
            callFormGenAPI('listarSprints', false, { });

        });
        form.dataset.listenerAttached = 'true';
    }
}

// Ejecución inicial
sprints_index();