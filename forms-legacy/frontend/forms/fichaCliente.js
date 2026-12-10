function fichaCliente_index() {
    // Esta función se ejecuta cuando se carga la ficha del cliente.
    console.log("[fichaCliente.js] Lógica de impresión cargada.");

    // Adjuntar el manejador de eventos al botón de imprimir si aún no lo tiene.
    const printButton = document.getElementById('print-ficha-btn');
    if (printButton && !printButton.dataset.listenerAttached) {
        printButton.addEventListener('click', handleFichaPrint);
        printButton.dataset.listenerAttached = 'true';
    }
}

function handleFichaPrint() {
    console.log("Manejador de impresión iniciado.");
    const modal = document.getElementById('omnia-dynamic-dialog');
    const modalBody = modal ? modal.querySelector('.modal-body') : null;
    const modalDialog = modal ? modal.querySelector('.modal-dialog') : null;

    if (!modal || !modalBody || !modalDialog) {
        console.error("Error: No se encontraron los elementos del modal para imprimir.");
        // Si algo falla, intentar la impresión estándar.
        window.print();
        return;
    }

    // Buscamos la etiqueta oculta con la configuración IVE usando dom query
    const configIve = modalBody.querySelector('#config-ive');
    const targetDocName = configIve ? configIve.getAttribute('data-pdf-name') : null;

    // Guardar estilos y título originales para restaurarlos después
    const originalModalBodyStyle = modalBody.style.cssText;
    const originalModalDialogStyle = modalDialog.style.cssText;
    const originalTitle = document.title;

    if (targetDocName) {
        document.title = targetDocName;
    }

    // Aplicar estilos para la impresión: anular el scroll y la altura fija
    modalBody.style.height = 'auto';
    modalBody.style.overflowY = 'visible';
    modalDialog.style.maxWidth = '100%'; // Permitir que se expanda si es necesario

    // Añadir una clase al cuerpo para que los estilos @media print puedan ser más específicos
    document.body.classList.add('print-active');

    // Llamar a la función de impresión del navegador
    window.print();

    // Limpieza después de que el diálogo de impresión se cierra (usando el evento onafterprint)
    window.onafterprint = () => {
        console.log("Restaurando estilos originales después de imprimir.");
        document.body.classList.remove('print-active');
        document.title = originalTitle;
        modalBody.style.cssText = originalModalBodyStyle;
        modalDialog.style.cssText = originalModalDialogStyle;
        window.onafterprint = null; // Limpiar el manejador
    };

    // Como fallback por si onafterprint no funciona en todos los navegadores
    setTimeout(() => {
        if (document.body.classList.contains('print-active') || document.title !== originalTitle) {
             console.log("Restaurando estilos originales (fallback de setTimeout).");
             document.body.classList.remove('print-active');
             document.title = originalTitle;
             modalBody.style.cssText = originalModalBodyStyle;
             modalDialog.style.cssText = originalModalDialogStyle;
        }
    }, 1000);
}

// La función `incluirLogica` llamará a `fichaCliente_index` cuando se cargue este script.
