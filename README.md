# OMNIA Developer Studio (`developer`)

Estudio Low-Code + IA para diseñar, editar, versionar y publicar formularios compatibles con **Atlas Runtime** (`atlas.omniagt.com`).

## Arquitectura (3 Pilares + Antigravity)
1. **Diseñador Declarativo (`forms` de `corredurIA`):** Esquemas `.schema.json` con campos, subdocumentos *dot-notation*, maestro-detalle, fórmulas, rollups y `showIf`.
2. **RAG de Persistencia (`oraculo` de `fmbconverter`):** Inspección en vivo de colecciones MongoDB (`acsel`), muestras reales, métodos del backend y formularios publicados en `/forms/`.
3. **Publicador Atlas (`/forms/` + Gobernanza):** Compilación hacia la tríada `.html` / `_view.js` / `_logic.js` + `/forms/versions/<modulo>/vX.Y.html` y sincronización con `atlas_modules`.
4. **Integración Antigravity (`server/mcpServer.mjs`):** Servidor MCP para operar `oraculo` y el publicador directamente desde Antigravity.

## Ejecución local
- `npm install`
- `npm run build`
- `npm start` (puerto `4180`)
