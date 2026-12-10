function attachClausulaListeners() {
    console.log("Iniciando attachClausulaListeners para Cláusulas: Adjuntando listeners...");
    
    // --- Selectores de Elementos ---
    const botEditar = document.querySelectorAll('.action-edit');
    const botDelete = document.querySelectorAll('.action-delete');
    const botCreate = document.querySelectorAll('.action-create');
    const botGrid = document.querySelectorAll('.action-grid'); 
    
    const botSave = document.querySelectorAll('.action-save'); 
    const formAddClausula = document.getElementById('form-add-clausula');
    
    // =========================================================================
    // LISTENER: EDITAR (Abrir Formulario de Edición)
    // =========================================================================
    botEditar.forEach(button => {
        const clausulaId = button.getAttribute('data-clausula-id');
        button.addEventListener('click', (event) => {
            event.preventDefault(); 
            // Llama al Façade que genera el formulario (formAddClausula) con el ID para precargar datos
            callFormGenAPI('formAddClausula', true, { _id: clausulaId });
        });
    });

    // =========================================================================
    // LISTENER: ELIMINAR (deleteClausula)
    // =========================================================================
    botDelete.forEach(button => {
        const clausulaId = button.getAttribute('data-clausula-id');
        const nombre = button.getAttribute('data-clausula-nombre') || 'esta cláusula';

        button.addEventListener('click', (event) => {
            event.preventDefault(); 
            
            window.showConfirmDialog(
                '¿Confirmar Eliminación?', 
                `¿Estás seguro de que quieres eliminar la cláusula <b>${nombre}</b>? Esta acción es irreversible.`,
                async () => {
                    // 1. Llamar al Façade de eliminación (deleteClausula)
                    await window.callFormGenAPI('deleteClausula', true, { _id: clausulaId }); 
                    
                    // 2. Forzar el refresco de la grilla.
                    callFormGenAPI('ListarClausulas');
                }
            );
        });
    });

    // =========================================================================
    // LISTENER: CREAR NUEVA CLÁUSULA (Botón de la Grilla)
    // =========================================================================
    botCreate.forEach(button => {
        button.addEventListener('click', (event) => {
            event.preventDefault(); 
            // Llama al Façade para formulario vacío (modo creación)
            callFormGenAPI('formAddClausula', false);
        });
    });

    // =========================================================================
    // LISTENER: IR AL LISTADO (Botón del Formulario)
    // =========================================================================
    botGrid.forEach(button => {
        button.addEventListener('click', (event) => {
            event.preventDefault(); 
            // Regresar al listado de cláusulas
            callFormGenAPI('ListarClausulas');
        });
    });
    
    // =========================================================================
    // LISTENER: GUARDAR/ACTUALIZAR (InsertClausula)
    // =========================================================================
    botSave.forEach(button => {
        button.addEventListener('click', (event) => {
            event.preventDefault(); 
            
            if (formAddClausula) {
                // Validación básica de frontend antes de enviar
                if (!formAddClausula.checkValidity()) {
                    formAddClausula.reportValidity();
                    return; 
                }

                // Llama al Façade de inserción/actualización ('InsertClausula') 
                callFormDbAPI('InsertClausula', formAddClausula, true);
            }
        });
    });
}

attachClausulaListeners();
