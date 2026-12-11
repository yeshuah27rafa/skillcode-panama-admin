# Flujo de desarrollo de Skillcode Panamá

## Ramas

- `main`: versión estable conectada a producción.
- `develop`: integración de nuevas funcionalidades y pruebas.
- Las funcionalidades se desarrollan en `develop`; no se editan directamente en `main`.
- Las pruebas de interfaz se publican como Preview Deployments de Vercel.
- El backend Render de producción permanece conectado a `main`. No cambiar su rama a `develop`.

## Integración

1. Desarrollar y revisar los cambios en `develop`.
2. Ejecutar CI: compilación del frontend, comprobación de sintaxis del backend y validación de migraciones PostgreSQL.
3. Probar los flujos completos en un entorno de staging aislado.
4. Corregir observaciones y repetir las pruebas.
5. Cuando el usuario valide la fase, preparar Pull Request de `develop` a `main`.
6. Integrar y desplegar producción únicamente después de esa validación.

## Base de datos y migraciones

Skillcode utiliza PostgreSQL en Supabase. Los archivos se guardan en Supabase Storage; la base de datos conserva metadatos y referencias.

- Las migraciones están en `backend/migrations/`.
- Ejecutar `npm run migrate` desde `backend/`.
- El ejecutor registra las migraciones aplicadas en `schema_migrations` y no repite las ya registradas.
- Validar siempre las migraciones en una base de datos de staging antes de producción.
- No ejecutar migraciones contra producción durante el desarrollo.
- La migración académica inicial conserva `courses.syllabus` y `materials`; convierte los elementos existentes del temario en registros de módulos para facilitar la transición.

## Primera fase: estructura académica

Modelo:

`Course → Module → Unit → Content → Resource`

- La consulta pública de la estructura no requiere inscripción ni evaluación aprobada.
- Los contenidos publicados se consultan libremente.
- Los recursos de archivo permanecen en Supabase Storage.
- La gestión inicial de estructura está restringida al administrador.
- El rol coordinador se implementará después con autorización backend por módulo.
