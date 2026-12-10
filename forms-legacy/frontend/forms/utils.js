// Archivo de inicialización o utilidades para la base de datos y Façades.

// =========================================================================
// 1. WHITELIST (Permisos de ejecución de Façades)
// Se deben listar aquí para que el Framework Omnia permita su ejecución.
// =========================================================================

db.whitelist.insertMany([
  
  // --- MÉTODOS DE COBERTURAS (NUEVOS) ---
  {
    "metodo": "ListarCoberturas",
    "estado": "activo",
    "sourceFile": "Listar.js",
    "carpeta": "coberturas"
  },
  {
    "metodo": "formAddCobertura",
    "estado": "activo",
    "sourceFile": "formulario.js",
    "carpeta": "coberturas"
  },
  {
    "metodo": "InsertCobertura",
    "estado": "activo",
    "sourceFile": "Insert.js",
    "carpeta": "coberturas"
  },
  {
    "metodo": "deleteCobertura",
    "estado": "activo",
    "sourceFile": "delete.js",
    "carpeta": "coberturas"
  }
])


// =========================================================================
// 2. OPCIONES DE MENÚ (Botones de acceso en la interfaz)
// Se listan aquí para que aparezcan como opciones navegables.
// =========================================================================


// Opción de Menú para Coberturas (NUEVO)
db.opciones.insertOne({
  "titulo": "Coberturas",
  "icono": "shield-check", // Un ícono representativo de protección/cobertura
  "descripcion": "Catálogo de coberturas de pólizas",
  "metodo": "ListarCoberturas",
  "sourceFile": "Listar.js",
  "carpeta": "coberturas"
})

/**
 * Obtiene las descripciones de los valores activos de una lista específica.
 * @param {string} codigoLista - El código de la lista a consultar (ej: "tipo_identificacion").
 * @returns {Promise<string[]>} - Un array con las descripciones de los valores activos.
 */
async function getDescripcionesLista(codigoLista) {
  try {
    // Busca la lista por su código
    const lista = await db.listas.where({ codigo: codigoLista }).first();

    if (lista && lista.valores) {
      // Filtra los valores para obtener solo los activos
      // y mapea para obtener solo la descripción
      const descripciones = lista.valores
        .filter(valor => valor.activo === true)
        .map(valor => valor.descripcion);
      return descripciones;
    } else {
      console.warn(`Advertencia: No se encontró la lista con el código '${codigoLista}' o no tiene valores.`);
      return []; // Retorna un array vacío si no se encuentra la lista
    }
  } catch (error) {
    console.error(`Error al obtener la lista '${codigoLista}':`, error);
    return []; // Retorna un array vacío en caso de error
  }
}