---
id: forms-fmb
name: Forms FMB (Atlas React/JSX)
tech: forms_fmb
description: Mantenimiento de formularios Oracle Forms convertidos a React/JSX en forms_src y _logic.js.
---
REGLAS PARA FORMULARIOS FMB (Atlas React/JSX):
1. Si `editableSourceTarget` es `"forms_src"`, SIEMPRE edita el archivo legible sin minificar en `forms_src` (ej. `target: "forms_src", file: "paises/gt/consorci.html"` usando JSX limpio). NUNCA edites el compilado `_view.js` si existe el fuente en `forms_src`.
2. Si agregas o modificas una pestaña (tab) en `<modulo>.html` de `forms_src`, debes mantener sincronizados los 3 puntos en JSX:
   - El arreglo `allTabIds` (y `FMB_BLOCK_TAB_MAP` si corresponde a un bloque).
   - El botón `<button data-tab="...">` dentro de la barra de pestañas antes de `"Ir a Pestaña"`.
   - El panel de contenido `<div id="accordion-section-..." ...>` antes de `id="fmb-dialog-modals"`.
3. Respeta los 3 temas de Atlas (`legacy`, `macos`, `dark`/`accordion`) en las clases CSS/Tailwind del JSX.
4. Para campos tipo fecha, usa SIEMPRE `type="text" data-omnia-date="true" placeholder="DD/MM/AAAA"` (en lugar de `type="date"`) para activar el selector **Flatpickr** con búsqueda rápida de año y mes.
5. La lógica de negocio, llamadas al BFF y disparadores (triggers) viven en `<modulo>_logic.js` o en `node` (`business/paises/<scope>/<modulo>/`).
6. Al aplicar cambios en `forms_src`, el Studio compila y publica automáticamente `_view.js` hacia `/forms/`.
