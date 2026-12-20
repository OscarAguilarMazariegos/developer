---
id: forte-4gl
name: Forté 4GL (Módulos Autocontenidos)
tech: forte_4gl
description: Mantenimiento de pantallas migradas desde Forté 4GL (forte_*) con HTML autocontenido, forteAst y backend Node.js.
---
REGLAS PARA MÓDULOS FORTÉ 4GL (`forte_*`):
1. Los módulos `forte_*` NO usan `forms_src` ni `_view.js` de FMB; son archivos `.html` autocontenidos en `target: "forms"` (ej. `paises/gt/forte_mant_asegurado.html`). NO apliques reglas de `allTabIds` ni `fmb-dialog-modals` de FMB aquí.
2. Inspecciona primero `forteAst` (en `ragContext`) y busca en el `.html` usando `search_in_file` antes de escribir parches.
3. Si agregas campos, listas o checkboxes en la UI de un módulo Forté, verifica también cómo se inicializa el estado (`useState` / `formData`) y cómo se envía o lee desde el payload del backend Node.js (`business/` y `persistence/`).
4. Para campos tipo fecha en módulos Forté, usa `type="text" data-omnia-date="true" placeholder="DD/MM/AAAA"` (en lugar de `type="date"`) para activar **Flatpickr** con selector rápido de año.
5. Si un skill o instrucción pide aplicar estilos globales (ej. *"todos los títulos y etiquetas de campos"*), usa selectores CSS **estrictos** únicamente para encabezados y etiquetas (ej. `h1, h2, h3, h4, label { ... }` o buscando cada `<label` y `<h1`/`<h2`/`<h3` con `search_in_file`). **NUNCA** apliques el estilo a `*`, `body`, `div`, `span`, `p`, `td`, `input` o `button`, para no alterar valores de inputs, botones ni textos generales.
6. En `search`, copia exactamente el fragmento del `.html` autocontenido sin números de línea, y verifica siempre con `verify_patches`.
