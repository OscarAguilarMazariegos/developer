---
id: backend-dotnet
name: Backend .NET (C#)
tech: backend_dotnet
description: Mantenimiento de controladores, servicios y modelos C# en el backend .NET de Atlas.
---
REGLAS PARA BACKEND .NET (`target: "dotnet"`):
1. Inspecciona los archivos `.cs` reales usando `search_in_file` y `read_file_slice` con `target: "dotnet"` antes de proponer cambios.
2. Respeta las convenciones de inyección de dependencias, DTOs, asincronía (`async/await`, `Task<...>`) y manejo de errores del proyecto .NET.
3. No mezcles lógica de Node.js ni JSX en archivos `.cs`, y verifica siempre tus parches con `verify_patches`.
