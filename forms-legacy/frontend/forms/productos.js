/**
 * ARCHIVO: productos.js
 *
 * Contiene la lógica de Event Listeners y manipulación de DOM
 * para la vista de listado y formulario del módulo de Productos.
 *
 * Utiliza las funciones globales:
 * - callFormGenAPI(method, data): Para llamar a las Facades del backend.
 * - showMessage(message, type): Para mostrar notificaciones.
 * - showConfirmDialog(title, text, callback): Para diálogos de confirmación.
 */

// Define el método principal del módulo para listar

/**
 * Registra todos los Event Listeners necesarios para la vista de Productos.
 */
function productos_index() {
    console.log('[productos_index] Módulo de productos inicializado. Adjuntando listeners...');
    // 1. Manejar la búsqueda en el grid (Listener directo al botón y enter en el input)
    const searchBtn = document.getElementById('btn-search-grid');
    if (searchBtn) {
        // El botón ya tiene onclick en grid.js, pero podemos reforzarlo aquí si fuera necesario.
        // O simplemente dejar que grid.js lo maneje.
    }

    // 2. Manejar la paginación (Listener directo a cada botón)
    document.querySelectorAll('.action-page').forEach(button => {
        button.addEventListener('click', (e) => {
            e.preventDefault();
            const page = button.getAttribute('data-page');
            const searchInput = document.getElementById('input-search');
            const searchTerm = searchInput ? searchInput.value : '';

            console.log(`Cambiando a página ${page} con búsqueda: ${searchTerm}`);
            callFormGenAPI('ListarProductos', false, { page: page, search: searchTerm });
        });
    });


    const botDelete = document.querySelectorAll('.action-delete');    
    botDelete.forEach(button => {
        const _id = button.getAttribute('data-producto-id');
        const nombre = button.getAttribute('data-producto-nombre');        
        button.addEventListener('click', (event) => {
            event.preventDefault(); 
            
            // Se asume la existencia de una función de diálogo de confirmación (ej: sweetalert, etc.)
            window.showConfirmDialog(
                '¿Confirmar Eliminación?', 
                `¿Estás seguro de que quieres eliminar el producto con  <b>${nombre} </b>? Esta acción es irreversible (borrado físico).`,
                async () => {
                    // 1. Llamar al Façade de eliminación (deleteRol)
                    callFormGenAPI('deleteProductos', false, { _id: _id });
                    // 2. Después de la eliminación exitosa, forzar el refresco de la grilla.
                    // Esto asume que callFormDbAPI puede manejar la actualización si no está en la misma vista.
                    // Si estás en la grilla, puedes forzar el re-listado.
                    // (Llama a ListarRoles sin parámetros para recargar la página 1)
                    callFormGenAPI('ListarProductos');
                }
            );
        });
    });

    const botEdit = document.querySelectorAll('.action-edit');    
    botEdit.forEach(button => {
        const _id = button.getAttribute('data-producto-id');
        button.addEventListener('click', (event) => {
            event.preventDefault(); 
            // Llama al Façade que genera el formulario con datos del área
            callFormGenAPI('formAddProductos', false, { _id: _id });
        });
    });

    // 6. Manejo del formulario de Creación/Edición
    const botSave = document.querySelectorAll('.action-save');    
    const form  = document.getElementById('form-productos');
    botSave.forEach(button => {
        button.addEventListener('click', (event) => {
            event.preventDefault(); 
            // Llama al Façade de inserción/actualización
            // Façade: InsertOpcion
            callFormDbAPI('InsertProductos', form, true );
        });
    });  

    // 7. Event Listener para volver al listado (desde el formulario)
    const botGrid = document.querySelectorAll('.action-grid');    
    botGrid.forEach(button => {
        button.addEventListener('click', (event) => {
            event.preventDefault(); 
            // Llama al Façade de inserción/actualización
            // Façade: InsertOpcion
            callFormGenAPI('ListarProductos');
        });
    });  
}


// --- INICIALIZACIÓN ---

// Es vital esperar a que el DOM esté completamente cargado para adjuntar listeners
// El framework llamará a esta función después de inyectar el HTML si el archivo JS es referenciado.
// Se ejecuta inmediatamente si el script se carga después del DOM.

// Si la vista actual es el grid o el formulario de productos, esta función se ejecutará.
window.productos_index = productos_index;

// Exportar la función principal si fuera necesario, aunque en este contexto de un solo archivo
// cargado por el framework, simplemente se llama `registerEventListeners()`.
// module.exports = { registerEventListeners }; // Se omite en este contexto de frontend