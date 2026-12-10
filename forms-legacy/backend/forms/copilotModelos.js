const iaService = require('../../services/iaService');
const APIError = require('../../utils/APIError.js');

/**
 * Façade para el Copiloto de Inteligencia Artificial (Jarvis) en el Diseñador de Catálogos
 * @param {object} db - Conexión a base de datos
 * @param {object} datos - { prompt, currentModel: '...' }
 * @param {object} userContext - Contexto del usuario en sesión
 * @returns {object} { textbody: string }
 */
async function copilotModelos(db, datos = {}, userContext) {
    const userPrompt = String(datos.prompt || datos.query || '').trim();
    if (!userPrompt) {
        throw new APIError('Debe ingresar una consulta o instrucción para la IA.', 400);
    }

    let currentModel = null;
    if (datos.currentModel) {
        try {
            currentModel = typeof datos.currentModel === 'string' ? JSON.parse(datos.currentModel) : datos.currentModel;
        } catch (e) {}
    }

    const hasExisting = currentModel && currentModel.coleccion && Array.isArray(currentModel.fields) && currentModel.fields.length > 0;

    let modelContextBlock = '';
    if (hasExisting) {
        modelContextBlock = `
[CONTEXTO: MODELO ACTUALMENTE CARGADO EN PANTALLA]:
Nombre Colección: "${currentModel.coleccion}"
Singular: "${currentModel.singular}"
Plural: "${currentModel.plural}"
Icono: "${currentModel.icono || 'ti ti-list'}"
Layout: "${currentModel.layoutAgrupacion || 'cards'}"
Campos Actuales (${currentModel.fields.length}):
${JSON.stringify(currentModel.fields, null, 2)}

INSTRUCCIÓN DE EDICIÓN:
El consultor está editando este modelo existente. Mantén los campos existentes que sigan siendo válidos y aplica las modificaciones, adiciones o eliminaciones solicitadas.
`;
    }

    const systemPrompt = `Eres Jarvis, el Asistente y Arquitecto de Datos de Omnia para la industria de corretaje de seguros.
El consultor está dialogando contigo sobre el diseño, análisis, auditoría o modificación de un catálogo/formulario de negocio.

DIRECTRICES:
1. Responde de forma muy conversacional, profesional y amable en español con viñetas o texto claro.
2. Si el consultor te hace preguntas exploratorias (ej: "¿Cómo está estructurado?", "¿Qué campos tiene?", "¿Qué le falta para cumplir con normativas de seguros?", etc.), respóndele detalladamente analizando los campos actuales del modelo en pantalla.
3. Si el consultor te pide agregar, modificar, eliminar campos, crear fórmulas o estructurar un catálogo (o si tu recomendación incluye una propuesta lista para aplicar), incluye al final de tu respuesta el bloque JSON con el esquema completo propuesto:

\`\`\`json
{
  "coleccion": "slug_sin_espacios_ni_caracteres_especiales",
  "singular": "Nombre Singular",
  "plural": "Nombre Plural",
  "icono": "ti ti-icon-name",
  "layoutAgrupacion": "cards|tabs",
  "fields": [
    {
      "name": "codigo_campo",
      "label": "Etiqueta UI",
      "component": "text|number|currency|switch|checkbox|select|textarea|date|phone|email|button|catalog_container|section_header",
      "required": true,
      "gridCols": 6,
      "order": 1,
      "formula": "(opcional) formula matematica o de texto",
      "showIf": "(opcional) condicion JS para mostrar",
      "rollup": {
        "collection": "coleccion_hija",
        "foreignKey": "campoPadreId",
        "operation": "SUM|COUNT|AVG|MIN|MAX",
        "targetField": "campo_a_sumar"
      }
    }
  ]
}
\`\`\`
${modelContextBlock}

CONSULTA DEL CONSULTOR:
${userPrompt}
`;

    try {
        let aiResponse = await iaService.callGeminiApi(systemPrompt, 0.7);
        if (typeof aiResponse === 'object' && aiResponse.text) {
            aiResponse = aiResponse.text;
        } else if (typeof aiResponse === 'object' && aiResponse.response) {
            aiResponse = aiResponse.response;
        }

        return {
            textbody: typeof aiResponse === 'string' ? aiResponse : JSON.stringify(aiResponse)
        };
    } catch (error) {
        console.error('❌ Error en copilotModelos:', error);
        throw new APIError(`Fallo al comunicarse con Jarvis Copilot: ${error.message}`, 500);
    }
}

module.exports = { copilotModelos };
