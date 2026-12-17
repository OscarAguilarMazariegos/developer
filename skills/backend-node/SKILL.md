---
id: backend-node
name: Backend Node.js & BFF Atlas
tech: backend_node
description: Mantenimiento de endpoints BFF (/api), whitelist de métodos, adaptadores Oracle/Mongo y lógica multi-país en Node.js.
---
REGLAS PARA BACKEND NODE.JS & BFF (`target: "node"`):
1. La arquitectura usa una fachada BFF única (`POST /api`) despachada por `metodo` / `alias` contra una whitelist en memoria (`WhitelistService`).
2. La lógica de negocio está organizada por país en `src/business/paises/<scope>/<modulo>/` (con fallback a `global/`) y el acceso a datos en `src/persistence/`.
3. Nunca uses sintaxis PL/SQL (`:=`) dentro de archivos `.js` de Node.js; todo debe ser JavaScript válido.
4. Al modificar archivos en `target: "node"`, el Studio reinicia automáticamente el BFF local administrado si está encendido.
5. Verifica siempre los parches con `verify_patches` para asegurar sintaxis JS válida.
