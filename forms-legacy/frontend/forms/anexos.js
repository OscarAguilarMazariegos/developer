function attachAnexoListeners() {
    console.log("Iniciando attachAnexoListeners para Anexos: Adjuntando listeners...");
    
    // --- Selectores de Elementos ---
    const botEditar = document.querySelectorAll('.action-edit');
    const botDelete = document.querySelectorAll('.action-delete');
    const botCreate = document.querySelectorAll('.action-create');
    const botGrid = document.querySelectorAll('.action-grid'); 
    
    const botSave = document.querySelectorAll('.action-save'); 
    const formAddAnexo = document.getElementById('form-add-anexo');
    
    // =========================================================================
    // LISTENER: EDITAR (Abrir Formulario de Edición)
    // =========================================================================
    botEditar.forEach(button => {
        const anexoId = button.getAttribute('data-anexo-id');
        button.addEventListener('click', (event) => {
            event.preventDefault(); 
            // Llama al Façade que genera el formulario (formAddAnexo) con el ID para precargar datos
            callFormGenAPI('formAddAnexo', true, { _id: anexoId });
        });
    });

    // =========================================================================
    // LISTENER: ELIMINAR (deleteAnexo)
    // =========================================================================
    botDelete.forEach(button => {
        const anexoId = button.getAttribute('data-anexo-id');
        const nombre = button.getAttribute('data-anexo-nombre') || 'este anexo';

        button.addEventListener('click', (event) => {
            event.preventDefault(); 
            
            window.showConfirmDialog(
                '¿Confirmar Eliminación?', 
                `¿Estás seguro de que quieres eliminar el anexo <b>${nombre}</b>? Esta acción es irreversible.`,
                async () => {
                    // 1. Llamar al Façade de eliminación (deleteAnexo)
                    await window.callFormGenAPI('deleteAnexo', true, { _id: anexoId }); 
                    
                    // 2. Forzar el refresco de la grilla.
                    callFormGenAPI('ListarAnexos');
                }
            );
        });
    });

    // =========================================================================
    // LISTENER: CREAR NUEVO ANEXO (Botón de la Grilla)
    // =========================================================================
    botCreate.forEach(button => {
        button.addEventListener('click', (event) => {
            event.preventDefault(); 
            // Llama al Façade para formulario vacío (modo creación)
            callFormGenAPI('formAddAnexo', false);
        });
    });

    // =========================================================================
    // LISTENER: IR AL LISTADO (Botón del Formulario)
    // =========================================================================
    botGrid.forEach(button => {
        button.addEventListener('click', (event) => {
            event.preventDefault(); 
            // Regresar al listado de anexos
            callFormGenAPI('ListarAnexos');
        });
    });
    
    // =========================================================================
    // LISTENER: GUARDAR/ACTUALIZAR (InsertAnexo)
    // =========================================================================
    botSave.forEach(button => {
        button.addEventListener('click', (event) => {
            event.preventDefault(); 
            
            if (formAddAnexo) {
                // Validación básica de frontend antes de enviar
                if (!formAddAnexo.checkValidity()) {
                    formAddAnexo.reportValidity();
                    return; 
                }

                // Llama al Façade de inserción/actualización ('InsertAnexo') 
                callFormDbAPI('InsertAnexo', formAddAnexo, true);
            }
        });
    });
}

attachAnexoListeners();
