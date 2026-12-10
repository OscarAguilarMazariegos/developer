function attachVariableListeners() {
    console.log("Iniciando attachVariableListeners para Variables: Adjuntando listeners...");
    
    // --- Selectores de Elementos ---
    const botEditar = document.querySelectorAll('.action-edit');
    const botDelete = document.querySelectorAll('.action-delete');
    const botCreate = document.querySelectorAll('.action-create');
    const botGrid = document.querySelectorAll('.action-grid'); 
    
    const botSave = document.querySelectorAll('.action-save'); 
    const formAddVariable = document.getElementById('form-add-variable');
    
    // =========================================================================
    // LISTENER: EDITAR (Abrir Formulario de Edición)
    // =========================================================================
    botEditar.forEach(button => {
        const variableId = button.getAttribute('data-variable-id');
        button.addEventListener('click', (event) => {
            event.preventDefault(); 
            // Llama al Façade que genera el formulario (formAddVariable) con el ID para precargar datos
            callFormGenAPI('formAddVariable', true, { _id: variableId });
        });
    });

    // =========================================================================
    // LISTENER: ELIMINAR (deleteVariable)
    // =========================================================================
    botDelete.forEach(button => {
        const variableId = button.getAttribute('data-variable-id');
        const key = button.getAttribute('data-variable-key');

        button.addEventListener('click', (event) => {
            event.preventDefault(); 
            
            window.showConfirmDialog(
                '¿Confirmar Eliminación?', 
                `¿Estás seguro de que quieres eliminar la variable con <b> ${key} </b>? Esta acción es irreversible.`,
                async () => {
                    // 1. Llamar al Façade de eliminación (deleteVariable)
                    await window.callFormGenAPI('deleteVariable', true, { _id: variableId }); 
                    
                    // 2. Forzar el refresco de la grilla.
                    callFormGenAPI('ListarVariables');
                }
            );
        });
    });

    // =========================================================================
    // LISTENER: CREAR NUEVA VARIABLE (Botón de la Grilla)
    // =========================================================================
    botCreate.forEach(button => {
        button.addEventListener('click', (event) => {
            event.preventDefault(); 
            // Llama al Façade para formulario vacío (modo creación)
            callFormGenAPI('formAddVariable', false);
        });
    });

    // =========================================================================
    // LISTENER: IR AL LISTADO (Botón del Formulario)
    // =========================================================================
    botGrid.forEach(button => {
        button.addEventListener('click', (event) => {
            event.preventDefault(); 
            // Regresar al listado de variables
            callFormGenAPI('ListarVariables');
        });
    });
    
    // =========================================================================
    // LISTENER: GUARDAR/ACTUALIZAR (InsertVariable)
    // =========================================================================
    botSave.forEach(button => {
        button.addEventListener('click', (event) => {
            event.preventDefault(); 
            
            if (formAddVariable) {
                // Validación básica de frontend antes de enviar
                if (!formAddVariable.checkValidity()) {
                    formAddVariable.reportValidity();
                    return; 
                }

                // Llama al Façade de inserción/actualización ('InsertVariable') 
                callFormDbAPI('InsertVariable', formAddVariable, true );
            }
        });
    });
}

attachVariableListeners();