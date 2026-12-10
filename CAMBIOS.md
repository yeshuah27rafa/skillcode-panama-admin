# Cambios — panel admin ampliado

## Correcciones

- **Subida de PDF/imagen (`JWS Protected Header is invalid`)**: el error lo devuelve Supabase Storage cuando rechaza la clave del servidor. La clave del `.env` local tiene formato válido y pertenece al mismo proyecto que la URL, así que el fallo apunta a lo configurado en el hosting o a la clave en Supabase. El backend ahora limpia espacios, saltos de línea y comillas de las variables de Supabase (causa habitual al pegar la clave en el hosting) y explica el error en lenguaje claro.
- Formato no permitido o archivo mayor a 15 MB: antes daba un error genérico, ahora muestra el motivo.
- **Botones del navbar**: "Ingresar" y "Crear cuenta" quedaban bajos por un padding heredado. Se centraron con el resto de la barra. "Crear cuenta" pasó a amarillo claro con texto oscuro (el gris sobre verde se debía a una regla del navbar que pisaba el color). "Ingresar" mantiene su estilo; solo se corrigió su texto al pasar el cursor.
- **Ver contraseña**: ícono de ojo en el campo de contraseña de inicio de sesión. También se aplicó en registro y en el cambio de contraseña del admin.

## Agregado

- **Panel admin con pestañas** Cursos / Usuarios / Actividad. La pantalla de cursos y materiales no cambió; solo se añadió la barra de pestañas.
- **Usuarios**: lista de cuentas con búsqueda por nombre o correo, cantidad de cursos inscritos y fecha de registro. Permite editar nombre, correo, objetivo y rol, cambiar contraseña y eliminar la cuenta.
- **Protecciones**: no se puede eliminar la propia cuenta ni quitarse el rol admin a uno mismo. La cuenta de `ADMIN_EMAIL` no se puede borrar ni degradar. Siempre queda al menos un admin. Correos duplicados se rechazan.
- **Actividad**: registro de cambios filtrable por sección (cursos, materiales, usuarios, sesiones, inscripciones), con contadores y paginación. Las contraseñas nunca se guardan en el registro.
- **Diagnóstico de almacenamiento**: al arrancar, el backend deja en los logs si Supabase Storage conecta, y existe una ruta admin de estado.
- Una cuenta eliminada pierde el acceso de inmediato (antes su sesión seguía válida hasta 7 días).

## Validar

1. En el hosting del backend, revisar `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` y `SUPABASE_BUCKET`: la clave debe ser la `service_role` (o `sb_secret`) del mismo proyecto que la URL, sin espacios. Redeploy y buscar en los logs la línea `Storage: OK`. Si dice `PROBLEMA`, el mensaje indica la causa.
2. Subir un PDF y una imagen en un material y abrir el enlace resultante. Esta parte no se pudo probar contra Supabase real desde mi entorno.
3. Iniciar sesión como usuario normal: no debe aparecer "Panel admin". Con la cuenta admin: pestañas Cursos, Usuarios y Actividad visibles.
4. Probar con una cuenta de prueba: editar, cambiar contraseña, iniciar sesión con la nueva y eliminarla.
5. Confirmar que el historial de Actividad refleja esas acciones.

## Notas

- La tabla del registro se crea sola al arrancar; no hace falta migración. El historial empieza vacío desde el deploy.
- Los inicios de sesión también se registran (sección Sesiones), por lo que esa tabla crecerá con el uso.
- Cambiar la contraseña de un usuario no cierra sus sesiones ya abiertas (duran 7 días).
- Seguridad: el zip original incluía el `.env` con claves reales. Conviene rotar la `service_role` y la contraseña de la base en Supabase, y confirmar que `.env` no esté en el repositorio. Este zip no incluye `.env` ni `node_modules`.
