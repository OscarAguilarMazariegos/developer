
/**
 * Archivo de Lógica para el Módulo de Usuarios
 * frontend/src/js/forms/usuarios.js
 * REFACTORIZADO: Se moderniza la estructura para ser consistente con `menus.js` y `roles.js`.
 * Se implementa la lógica de borrado y refresco en dos pasos para garantizar estabilidad.
 */
function usuarios_index() {
    console.log('[usuarios_index] Módulo de usuarios inicializado. Adjuntando listeners...');

    // 1. Paginación
    document.querySelectorAll('.page-nav-user').forEach(button => {
        button.addEventListener('click', (event) => {
            event.preventDefault();
            const page = button.getAttribute('data-page');
            const searchValue = document.getElementById('input-usuario-search')?.value || '';
            window.callFormGenAPI('ListarUsuarios', false, { page: page, search: searchValue });
        });
    });

    // 2. Editar / Eliminar
    document.querySelectorAll('.action-edit-user').forEach(button => {
        button.addEventListener('click', (event) => {
            event.preventDefault();
            const userId = button.getAttribute('data-user-id');
            window.callFormGenAPI('formAddUser', false, { _id: userId });
        });
    });

    document.querySelectorAll('.action-delete-user').forEach(button => {
        button.addEventListener('click', (event) => {
            event.preventDefault();
            const userId = button.getAttribute('data-user-id');
            const nombre = button.getAttribute('data-user-nombre');
            window.showConfirmDialog(
                '¿Confirmar Eliminación?',
                `¿Estás seguro de que quieres eliminar al Usuario <b>${nombre}</b>?`,
                async () => {
                    // Paso 1: Crear formulario virtual para el borrado silencioso.
                    const virtualForm = document.createElement('form');
                    const idInput = document.createElement('input');
                    idInput.type = 'hidden';
                    idInput.name = '_id';
                    idInput.value = userId;
                    virtualForm.appendChild(idInput);

                    // Paso 2: Ejecutar el borrado con la función de BD, sin auto-refresco.
                    await window.callFormDbAPI('deleteUser', virtualForm, false);

                    // Paso 3: Refrescar la lista explícitamente.
                    window.callFormGenAPI('ListarUsuarios');
                }
            );
        });
    });

    // 3. Botones Generales (Crear, Buscar, Guardar)
    const addAction = (selector, facade, formId, needsForm = false) => {
        const element = document.querySelector(selector);
        if (element) {
            const newElement = element.cloneNode(true);
            element.parentNode.replaceChild(newElement, element);

            newElement.addEventListener('click', (event) => {
                event.preventDefault();
                if (needsForm) {
                    const form = document.getElementById(formId);
                    if (form) window.callFormDbAPI(facade, form, true);
                } else {
                    const query = document.getElementById('input-usuario-search')?.value || '';
                    const data = selector.includes('find') ? { search: query } : {};
                    window.callFormGenAPI(facade, false, data);
                }
            });
        }
    };

    addAction('.action-create-user', 'formAddUser', null, false);
    addAction('.action-find-user', 'ListarUsuarios', null, false);
    addAction('.action-grid-user', 'ListarUsuarios', null, false);
    addAction('.action-save-user', 'InsertUser', 'form-add-user', true);

    // 4. Descargar Excel de Usuarios
    const defaultColsSectionsUsuarios = [
        {
            id: 'sec_identificacion_usuario',
            title: 'Identificación y Contacto',
            icon: 'ti ti-id',
            colorClass: 'text-primary',
            cols: [
                { key: 'activo', label: 'Estado (Activo/Inactivo)', checked: true },
                { key: 'nombre', label: 'Nombre Completo', checked: true },
                { key: 'email', label: 'Correo Electrónico', checked: true }
            ]
        },
        {
            id: 'sec_permisos_usuario',
            title: 'Organización y Permisos',
            icon: 'ti ti-shield-lock',
            colorClass: 'text-primary',
            cols: [
                { key: 'areas', label: 'Áreas Asignadas', checked: true },
                { key: 'area_defecto', label: 'Área por Defecto', checked: true },
                { key: 'roles', label: 'Roles Asignados', checked: true },
                { key: 'unidad_comercial', label: 'Unidad Comercial', checked: true },
                { key: 'procesa_diferencias_comisiones', label: 'Procesa Dif. Comisiones', checked: true }
            ]
        },
        {
            id: 'sec_auditoria_usuario',
            title: 'Auditoría',
            icon: 'ti ti-calendar',
            colorClass: 'text-primary',
            cols: [
                { key: 'createdAt', label: 'Fecha de Creación', checked: true }
            ]
        }
    ];

    document.querySelectorAll('.action-descargar-excel-usuarios').forEach(button => {
        button.addEventListener('click', async (event) => {
            event.preventDefault();
            if (typeof window.abrirSelectorColumnasExcel === 'function') {
                const searchQuery = document.getElementById('input-usuario-search')?.value || '';
                await window.abrirSelectorColumnasExcel({
                    polizaId: 'global',
                    reportName: 'usuarios_excel',
                    reportType: 'reporteUsuariosExcel',
                    modalTitle: 'Seleccionar Columnas del Reporte de Usuarios',
                    defaultFileName: 'Reporte_Usuarios.xlsx',
                    defaultSections: defaultColsSectionsUsuarios,
                    getPayloadExtra: () => ({ search: searchQuery })
                });
            }
        });
    });
}

// Exponer la función al scope global para ser llamada por el motor de la aplicación.
window.usuarios_index = usuarios_index;
