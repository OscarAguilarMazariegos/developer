# Plan de Integración: Generador Multi-BD y Multi-Tecnología (Base `corredurIA`)

**Fecha:** 2026-12-16  
**Objetivo:** Llevar la capacidad de diseño Low-Code y scaffolding de `corredurIA/backend/src/methods/forms/` hacia **OMNIA Developer Studio**, adaptándola a un entorno **Multi-Base de Datos (MongoDB `acsel` + Oracle)** y **Multi-Tecnología (Forms FMB, Forté 4GL, Reportes RDF, Node.js, .NET)**.

---

## 1. Estado actual listo al cierre de hoy
- **Producción HTTPS:** `https://developer.omniagt.com` (SSL Certbot + Nginx + PM2 `developer` en `:4180`, BFF en `:4150` en Ubuntu).
- **IA & Oráculo RAG:** Modelo predeterminado `gemini-3.8-flash`, selector curado de modelos, 8 Perfiles de Especialidad (Programador Senior, Arquitecto de Datos, Experto Backend, Experto Frontend, Ingeniero QA, Soporte SRE, Analista Funcional, Auditor Seguridad), Skills Playbook por tecnología (`SKL_001`–`SKL_010` + `skills/*/SKILL.md`) con filtros y botón **Reaplicar**.
- **Multimodal y Voz:** Adjuntos de imágenes/PDF/código (`Paperclip` + `Ctrl/Cmd+V`), `Voice-to-Text` con autoenvío tras 2 segundos de silencio y `Text-to-Voice` (`es-GT`, limpio de tags HTML).
- **Seguridad al editar:** Snapshots automáticos multi-target (`snapshots_index.json`), **Deshacer** en 1 clic, **Bitácora**, validación sintáctica con `esbuild`, diff unificado línea por línea y captura de errores runtime en el `iframe` con **Diagnosticar con Jarvis**.
- **Control Git por usuario:** `server/gitService.mjs` + `GitPanelModal.jsx` con atribución al usuario conectado, rama `studio/<username>`, auto-commit al aplicar parches, semáforo en cabecera y alertas en vivo de commits pendientes en GitHub (`fetch` cada 45–60s).

---

## 2. Lo analizado en `corredurIA/backend/src/methods/forms/`
- **Esquemas declarativos (`dbModelsService.js`, `modelGenerator.js`, `ListarModelos.js`, `guardarModelo.js`):** Definición JSON (`coleccion`, `singular`, `plural`, `icono`, `layoutAgrupacion`, `fields` con `showIf` y `rollup`) compilada dinámicamente a Mongoose.
- **Runtime dinámico (`formulario.js`, `grid.js`, `service.js`, `Listar.js`, `Insert.js`, `delete.js`, `utils.js`):** Renderizado automático de formularios/tablas y CRUD genérico con `recalculateMasterRollups`.
- **Scaffolding físico (`scaffoldingService.js`):** Genera 8 archivos reales (`modelo.js`, `service.js`, `grid.js`, `formulario.js`, `Listar.js`, `Insert.js`, `delete.js`, `frontend/<coleccion>.js`).
- **Despliegue (`desplegarCatalogo.js`, `publicarMenu.js`, `vincularToolProceso.js`):** Modalidades `scaffolding`, `menu_dinamico` y `tool_proceso`.
- **Copiloto (`copilotModelos.js`, `editorModelo.js`):** Diseño asistido por IA sobre esquemas JSON.

---

## 3. Brecha clave vs. `corredurIA` y Arquitectura para Mañana

`corredurIA` asume **MongoDB + Mongoose + una única UI**. En **Atlas / OMNIA Developer Studio**, un nuevo programa debe resolver dos dimensiones:

### Fase A — Introspector Unificado de Metadata Multi-BD
Antes de diseñar o generar código, el Studio debe consultar la metadata real del motor elegido y convertirla a un **Esquema Canónico**:
```json
{
  "engine": "oracle | mongo",
  "sourceName": "CONSORCIO | POLIZA",
  "columns": [
    { "name": "CODCLI", "type": "string | number | date | boolean", "length": 20, "required": true, "pk": false, "fkRef": "CLIENTE.CODCLI" }
  ]
}
```
- **MongoDB (`acsel`):** Inferencia de campos, tipos e índices sobre colecciones existentes (o creación de nueva colección).
- **Oracle (si hay conexión Oracle configurada):** Consulta al diccionario de datos (`ALL_TAB_COLUMNS`, `ALL_CONSTRAINTS`, `ALL_CONS_COLUMNS`) para extraer tipos (`VARCHAR2`, `NUMBER`, `DATE`), longitudes, `NULLABLE`, PKs y FKs.

### Fase B — Selector de Stack Destino en "Nuevo Programa"
Al crear un nuevo programa en el Studio, definir la matriz:
- **Motor de Datos:** `MongoDB (acsel)` | `Oracle` | `Híbrido`
- **Tecnología UI:** `Forms FMB (forms_src JSX + _logic.js)` | `Forté 4GL (.html autocontenido)` | `Reporte RDF`
- **Backend:** `Node.js (business/ + persistence/)` | `.NET (C#)` | `Ambos`
- **Scope / País:** `global` | `paises/gt` | `paises/sv` | etc.

### Fase C — Generador Multi-Capa (`scaffoldingService` adaptado a Atlas)
1. **Capa UI:**
   - Si `Forms FMB`: genera `<modulo>.html` en `forms_src/<scope>/` (compatible con los 6 temas Atlas) + `<modulo>_logic.js` + precompilación a `/forms/`.
   - Si `Forté 4GL`: genera `forte_<modulo>.html` autocontenido.
   - Si `Reporte RDF`: genera `rpt_<modulo>.html` + Data Model SQL/PL-SQL.
2. **Capa Backend:**
   - `Node.js`: genera `business/paises/<scope>/<modulo>/` + `persistence/` adaptado al motor (`Mongo` u `Oracle`) + registro de métodos en `whitelist` BFF.
   - `.NET`: genera Controlador / Servicio / DTO en `DOTNET_BACKEND_DIR` (si aplica).
3. **Gobernanza y Git:**
   - Alta en `atlas_governance.atlas_modules`, publicación inicial `v1.0` en `/forms/versions/` y commit automático en la rama Git del usuario conectado.
