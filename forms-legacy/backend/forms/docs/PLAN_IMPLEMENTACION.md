# Plan de Implementación: Motor Dinámico de Catálogos y Formularios (`forms`)

## 1. Visión y Objetivo
El objetivo de este módulo es eliminar la necesidad de crear manualmente código de backend (controladores, servicios, façades, modelos) y frontend (vistas, tablas, formularios, listeners) para las entidades de tipo **catálogo, mantenimiento secundario y formularios compuestos** (ej. *Tipos de Documento, Parentescos, Aseguradoras, Tipos de Bienes, Bienes, Coberturas, etc.*).

A través de este motor:
1. **Fase 1 (Motor Dinámico):** Un solo archivo de definición en `forms/modelos/<coleccion>.js` habilita automáticamente el CRUD completo (Base de datos, API, Tabla Tabler responsiva, Buscador, Paginador, Formulario de creación/edición y Borrado con confirmación).
2. **Fase 2 (Editor Visual de Modelos):** Una interfaz de usuario para administradores/desarrolladores que permite diseñar nuevos modelos visualmente desde el navegador y guardarlos directamente en `forms/modelos/` sin tocar código fuente.
3. **Fase 3 (Multi-Destino & Widgets):** Apertura en `main`, `div` embebido o `dialog` modal (`sm`, `md`, `lg`, `xl`), botones de acción interactivos, tablas embebidas y separadores de sección.
4. **Fase 4 (Maestro-Detalle Relacional & Filtros):** Vinculación de catálogos padre-hijo mediante claves foráneas (`parentField`, `parentId`) y filtros fijos de consulta (`extraFilters`).
5. **Fase 5 (Subdocumentos & Objetos Anidados):** Soporte nativo para árboles de objetos en MongoDB (`identificacion.primerNombre`, `contacto.telefono`), renderizados automáticamente como **Cards/Divs agrupadores** en la interfaz.

---

## 2. Estructura de Directorios

```
backend/src/methods/forms/
├── docs/
│   └── PLAN_IMPLEMENTACION.md        <-- Documento de arquitectura actualizado
├── modelos/                          <-- Definiciones de esquemas para cada catálogo
│   ├── tipos_documento.js
│   ├── parentescos.js
│   ├── tipos_de_bienes.js            <-- Ejemplo Maestro
│   └── bienes.js                     <-- Ejemplo Detalle / Hijo
├── utils.js                          <-- Cargador, dot-notation, limpiador Mongoose y extractores
├── service.js                        <-- Consultas MongoDB (paginación, CRUD, saneamiento recursivo)
├── grid.js                           <-- Generador HTML de la tabla con scroll responsivo y contención
├── formulario.js                     <-- Generador HTML de formularios con group cards y widgets
├── modelGenerator.js                 <-- Compilador de esquemas a archivos JavaScript
├── ListarModelos.js                  <-- Façade para el listado del Diseñador
├── editorModelo.js                   <-- Façade para la vista del Diseñador Visual
├── guardarModelo.js                  <-- Façade para guardar y compilar esquemas
├── eliminarModelo.js                 <-- Façade para eliminar definiciones de catálogo
├── Listar.js                         <-- Façade para listar/buscar registros con filtros relacionales
├── Insert.js                         <-- Façade para guardar y actualizar registros
└── delete.js                         <-- Façade para eliminar registros

frontend/src/js/forms/
├── forms.js                          <-- forms_index(), abrirCatalogo(), abrirFormulario()
└── modelEditor.js                    <-- modelEditor_index(): Eventos del Diseñador Visual
```

---

## 3. Especificación de Objetos Anidados y Subdocumentos

En el modelo de datos puedes agrupar campos bajo nodos padres semánticos:

```javascript
const PersonaSchema = {
    codigo: {
        type: String,
        required: true,
        uppercase: true,
        ui: { label: 'Código', gridCols: 12, order: 1 }
    },
    // NODO PADRE ANIDADO (Renderizado como Card agrupador en UI):
    identificacion: {
        _ui: { label: 'Datos Personales del Cliente', icon: 'ti ti-id', order: 2 },
        primerNombre: { type: String, required: true, ui: { label: 'Primer Nombre', gridCols: 6 } },
        segundoNombre: { type: String, ui: { label: 'Segundo Nombre', gridCols: 6 } },
        primerApellido: { type: String, required: true, ui: { label: 'Primer Apellido', gridCols: 6 } },
        segundoApellido: { type: String, ui: { label: 'Segundo Apellido', gridCols: 6 } }
    },
    // SEGUNDO NODO PADRE ANIDADO:
    contacto: {
        _ui: { label: 'Información de Contacto', icon: 'ti ti-phone', order: 3 },
        telefono: { type: String, ui: { label: 'Teléfono Móvil', gridCols: 6 } },
        email: { type: String, ui: { label: 'Correo Electrónico', gridCols: 6 } }
    }
};
```

---

## 4. Funciones Globales Frontend Disponibles

### A. Abrir Catálogo en Diálogo, Div o Main:
```javascript
window.abrirCatalogo({
    coleccion: 'bienes',
    target: 'dialog',        // 'dialog' | 'div' | 'main'
    dialogSize: 'xl',        // 'sm' | 'md' | 'lg' | 'xl'
    parentField: 'tipoBienId',
    parentId: '6a8e109e...',
    extraFilters: { activo: true }
});
```

### B. Abrir Formulario Virtual / de Acción (Schema al Vuelo):
```javascript
window.abrirFormulario({
    title: 'Generar Reporte Rápido',
    dialogSize: 'md',
    fields: [
        { name: 'fechaInicio', label: 'Fecha Inicial', component: 'date', gridCols: 6, required: true },
        { name: 'fechaFin', label: 'Fecha Final', component: 'date', gridCols: 6, required: true },
        { name: 'ramo', label: 'Ramo', component: 'select', options: 'TODOS, AUTOS, VIDA, GMM', gridCols: 12 }
    ],
    onSubmit: async (formData) => {
        console.log('Parámetros:', formData);
    }
});
```

---

## 5. Estado de la Implementación
- [x] Motor Dinámico Base CRUD (`forms/`).
- [x] Menú `Consultor`, Opciones y Whitelist en MongoDB Atlas.
- [x] Editor Visual de Modelos (`forms/modelos`).
- [x] Diálogo de Configuración Avanzada en Diseñador (`dialogs.js`).
- [x] Contención responsiva y desplazamiento horizontal en modales.
- [x] Widgets: Botones interactivos, Sub-catálogos embebidos y Separadores de sección.
- [x] Motor Maestro-Detalle Relacional (`parentField`, `parentId`, `extraFilters`).
- [x] Subdocumentos / Nodos anidados con dot-notation y Cards agrupadoras.
- [x] Catálogos de ejemplo completos: `tipos_de_bienes` y `bienes`.
