async function proyectos_index() {    
    console.log("Inicializando eventos de Proyectos...");

    // --- 1. BOTÓN DE AGREGAR (Suele ser uno solo arriba del grid) ---
    const btAddProyect = document.querySelector('.action-add-proyecto');
    if (btAddProyect && !btAddProyect.dataset.listenerActive) {
        btAddProyect.addEventListener('click', (event) => {
            event.preventDefault();
            callFormGenAPI('nuevoProyecto', false, {});
        });
        btAddProyect.dataset.listenerActive = "true";
    }


    // --- 2. BOTONES DE EDITAR (Hay muchos, uno por fila) ---
    const btEditProyects = document.querySelectorAll('.action-edit-proyecto');
    btEditProyects.forEach(boton => {
        if (!boton.dataset.listenerActive) {
            boton.addEventListener('click', (event) => {
                event.preventDefault();
                
                // Extraemos el ID del botón específico que recibió el click
                const _id = boton.dataset.proyectoId;
                if (_id) {
                    console.log("Editando proyecto ID:", _id);
                    // Pasamos el ID para que el formulario cargue los datos existentes
                    callFormGenAPI('nuevoProyecto', false, { _id: _id });
                } else {
                    console.warn("Botón de edición sin data-id:", boton);
                }
            });
            boton.dataset.listenerActive = "true";
        }
    });


    // --- 2. BOTONES DE EDITAR (Hay muchos, uno por fila) ---
    const btEliminar = document.querySelectorAll('.action-delete-proyecto');
    btEliminar.forEach(boton => {
        if (!boton.dataset.listenerActive) {
            boton.addEventListener('click', (event) => {
                event.preventDefault();
                window.showConfirmDialog(
                    '¿Confirmar Eliminación?',
                    `¿Estás seguro de que quieres eliminar el proyecto <b>${boton.dataset.proyectoNombre}</b>? Esta acción es irreversible.`,
                    async () => {
                            // Extraemos el ID del botón específico que recibió el click
                            const _id = boton.dataset.proyectoId;
                            if (_id) {
                                console.log("Editando proyecto ID:", _id);
                                // Pasamos el ID para que el formulario cargue los datos existentes
                                callFormGenAPI('eliminarProyecto', true, { _id: _id });
                                callFormGenAPI('listarProyecto', false, { });
                            } else {
                                console.warn("Botón de edición sin data-id:", boton);
                            }
                    }
                );
            });
            boton.dataset.listenerActive = "true";
        }
    });    

    // --- 3. LISTENER DEL FORMULARIO (Cuando el form ya está abierto) ---
    const form = document.getElementById('form-nuevo-proyecto');
    if (form && !form.dataset.listenerAttached) {
        form.addEventListener('submit', (event) => {
            event.preventDefault();
            console.log("Guardando datos del proyecto...");
            // Usamos callFormDbAPI para enviar los datos al backend
            callFormDbAPI('grabarProyecto', form, true);
            callFormGenAPI('listarProyecto', false, { });

        });
        form.dataset.listenerAttached = 'true';
    }
}

// Ejecución inicial
proyectos_index();