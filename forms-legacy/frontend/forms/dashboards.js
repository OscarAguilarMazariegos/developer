// frontend/src/js/forms/dashboards.js (Después)

function createWidgetUpdater(widgetConfig) {
  const { widgetId, queryFile, queryMethod, timeRefresh } = widgetConfig;
  const widgetElement = document.getElementById(widgetId);

  if (!widgetElement) {
      console.error(`No se encontró el elemento para el widget ${widgetId}.`);
      return;
  }

  const updateWidget = async () => {
    //   console.log(`Actualizando widget: ${widgetId}`);
      try {
          // Usamos callFormGenAPI para obtener los datos del widget desde el backend.
          const method = 'getWidgetData'; `${queryFile}/${queryMethod}`;
          const datos  = {widgetId: widgetId};

          const formObject    = document.createElement('form');
          const input_widgetId = document.createElement('input');

          input_widgetId.type = 'hidden';
          input_widgetId.name = 'widgetId';
          input_widgetId.value = widgetId;
          formObject.appendChild(input_widgetId);
          
          // La respuesta debería contener el HTML para renderizar el widget.
          await window.callFormDbAPI(method, formObject, false, widgetId);
      } catch (error) {
          widgetElement.innerHTML = 'Error al cargar el widget.';
          console.error(`Error al actualizar el widget ${widgetId}:`, error);
      }
  };

  // Primera actualización inmediata.
  updateWidget();

  // Se configura la actualización periódica si se especificó un tiempo de refresco.
  if (timeRefresh > 0) {
      setInterval(updateWidget, timeRefresh * 1000); // timeRefresh está en segundos
  }
}

// Se asigna la función directamente a window para hacerla global.
window.dashboards_index = function() {
  console.log("Función dashboards_index ejecutada.");

  const configElement = document.getElementById('dashboard-config');
  if (!configElement) {
      console.error('El script de configuración del dashboard no se encontró.');
      return;
  }
  
  try {
    const widgetsConfig = JSON.parse(configElement.textContent);
    console.log('Configuración de widgets cargada:', widgetsConfig);

    if (Array.isArray(widgetsConfig) && widgetsConfig.length > 0) {
        // Se itera sobre la configuración y se crea un actualizador para cada widget.
        widgetsConfig.forEach(config => {
            createWidgetUpdater(config);
        });
    } else {
        console.log('No hay widgets para mostrar.');
    }
  } catch(e) {
      console.error("Error al parsear la configuración de widgets:", e);
      document.getElementById('dashboard-grid').innerHTML = "<p>Error al cargar la configuración de los widgets.</p>";
  }
};
