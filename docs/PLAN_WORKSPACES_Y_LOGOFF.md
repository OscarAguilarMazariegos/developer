# Plan: Workspaces por Usuario (Opción A: Git) + Logoff

> Documentado el 2026-12-13 para retomar después de la presentación.

## 1. Estado actual verificado
- **Mac (Local):** `/Users/macbookpro/Proyectos/fmbconverter` es un repositorio Git en rama `main` (`origin: https://github.com/OscarAguilarMazariegos/fmbconverter.git`), con ~883 cambios locales pendientes sin commitear.
- **Ubuntu (`72.60.126.71`):** `/var/www/developer` está actualizado y corriendo en PM2 (`port 4180`). `/var/www/fmbconverter` tiene `git 2.48.1` instalado en el servidor, pero **no** está inicializado como repositorio Git todavía.
- **Login actual:** Valida contra `atlas_governance.atlas_users` (`scrypt`) y `fmbconverter/backend/db/users.json` (`pbkdf2`). Ya existe un botón básico de salida junto al usuario en el encabezado, pendiente de hacerlo más explícito como **Cerrar sesión (Logoff)**.

---

## 2. Arquitectura objetivo (Workspaces aislados por usuario)

1. **Workspace privado al iniciar sesión (`POST /api/auth/login` / `GET /api/auth/me`):**
   - Cada usuario autenticado recibe su propio workspace aislado (por ejemplo `workspaces/<username>/` o `/var/www/developer-workspaces/<username>/`).
   - **Si el directorio origen es repo Git:** crear rama/worktree `dev/<username>` mediante `git worktree`.
   - **Si el directorio origen no es repo Git (como `/var/www/fmbconverter` en Ubuntu, o si no se inicializa Git allá):** usar copia aislada de trabajo de `frontend/src/forms`, `frontend/public/forms`, `backend/src` y `.NET` como *fallback* automático (o inicializar Git en `/var/www/fmbconverter` antes).

2. **Edición y Vista Previa sin tocar producción:**
   - Jarvis Copilot (`verify_patches` y `apply-patches`) edita **únicamente** dentro del workspace del usuario conectado.
   - `precompile_view.js` compila hacia una ruta privada del usuario (`/ws/<username>/forms/...`), nunca hacia el `public/forms/` compartido de Atlas Runtime.

3. **Publicación explícita (`POST /api/forms/publish-version`):**
   - Solo usuarios con rol autorizado (ej. `ADMIN_RUNTIME`) o tras confirmar pueden promover los cambios de su workspace hacia los fuentes compartidos y `public/forms/`, generando la versión `vX.Y`.
   - Verificar bloqueos/conflictos por módulo (ej. avisar si otro usuario está editando el mismo módulo).

4. **Aislamiento de datos por usuario en MongoDB `developer`:**
   - `studio_profiles` y `studio_settings` filtrados por `username`.
   - Respaldos (`_copilot_backups/<username>/`) e historial de Jarvis separados por usuario.

5. **Logoff explícito en el Estudio:**
   - Botón claro **Cerrar sesión** en el header de `src/App.jsx` que limpie `omnia_dev_token`, estado local del workspace activo y regrese a `LandingLogin`.

---

## 3. Archivos a implementar al retomar
- `server/workspaceService.mjs` *(nuevo)*: creación/resolución de workspace por `username` (`git worktree` + fallback), bloqueo por módulo y promoción a producción al publicar.
- `server/index.mjs`: asociar `req.user` en rutas protegidas, servir `/ws/<username>/forms/*`, dirigir `apply-patches` y `republishFromSrcHtml` al workspace del usuario.
- `server/configService.mjs`: aislar `studio_profiles` por `username`.
- `server/copilotService.mjs` y `server/oraculoService.mjs`: leer fuentes del workspace del usuario activo.
- `src/App.jsx`: mostrar badge de workspace/rama activa, aviso de bloqueo si otro usuario edita el módulo y botón explícito **Cerrar sesión**.
