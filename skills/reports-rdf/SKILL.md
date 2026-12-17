---
id: reports-rdf
name: Reportes RDF (Atlas Reports)
tech: reports_rdf
description: Mantenimiento de reportes Oracle Reports convertidos (rpt_*), Data Model SQL/PL-SQL, tablas de salida y ejecución BFF.
---
REGLAS PARA REPORTES RDF (`rpt_*` / `RPT_*`):
1. Los reportes RDF NO son formularios FMB con `allTabIds`; se componen de parámetros de entrada (`P_*`), secciones/tablas de datos, Data Model (`SQL` / `PL/SQL`) y un método BFF de ejecución (ej. `OP_RPT_<MODULO>_EJECUTAR`).
2. Para agregar o modificar columnas en un reporte:
   - Verifica la consulta SQL / fuente de datos en el backend Node.js (`business/` o `persistence/`) o en el `rdf_tree.json` / `.html` del reporte en `target: "forms"`.
   - Actualiza tanto la proyección/campo en los datos como la columna/tabla en la vista `.html` del reporte.
3. Si el usuario reporta errores de ejecución (`OP_RPT_* no existe o no está autorizado`, `Token no proporcionado`, falta de datos), revisa la `whitelist` y el módulo `business/` en `target: "node"`.
4. Verifica siempre tus parches con `verify_patches` antes de entregar el plan.
