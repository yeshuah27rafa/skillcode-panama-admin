# Pruebas de carga de SkillCode

Pruebas iniciales de rendimiento con [Grafana k6](https://grafana.com/docs/k6/latest/).

## Alcance y seguridad

- Destino predeterminado: backend **staging** de Render.
- Solo ejecuta solicitudes HTTP GET a salud, categorías, catálogo y estructura académica pública.
- No registra usuarios, no inicia sesión, no modifica datos y no sube archivos.
- No apunta a producción salvo que alguien cambie explícitamente `BASE_URL`. No hacerlo para esta primera fase.
- Ejecutar las pruebas desde una conexión estable y detenerlas si staging presenta errores persistentes.

## Requisitos

Instalar k6 siguiendo la documentación oficial: https://grafana.com/docs/k6/latest/set-up/install-k6/

Verificar la instalación:

```bash
k6 version
```

## Primera ejecución: smoke test

El valor predeterminado es deliberadamente pequeño: 1 usuario virtual durante 30 segundos.

Desde la raíz del repositorio:

```bash
k6 run load-tests/smoke.js
```

No hace falta proporcionar credenciales. La prueba usa endpoints públicos de solo lectura y descubre el slug de un curso desde la respuesta del catálogo.

## Incrementos controlados

Solo después de revisar el smoke test:

```bash
# 5 usuarios durante 2 minutos
k6 run --vus 5 --duration 2m load-tests/smoke.js

# 10 usuarios durante 3 minutos
k6 run --vus 10 --duration 3m load-tests/smoke.js
```

No avanzar a 25, 50 o 100 usuarios hasta revisar latencia, errores y métricas de Render/Supabase. Estas cifras son niveles de evaluación, no una meta obligatoria.

## Configuración

Se pueden cambiar estas variables:

| Variable | Predeterminado | Uso |
|---|---|---|
| `BASE_URL` | Backend staging Render | URL base de la API |
| `VUS` | `1` | Usuarios virtuales |
| `DURATION` | `30s` | Duración |
| `PAUSE_SECONDS` | `1` | Pausa entre iteraciones por usuario |

Ejemplo en macOS/Linux:

```bash
BASE_URL=https://skillcode-panama-admin-staging.onrender.com VUS=5 DURATION=2m k6 run load-tests/smoke.js
```

Ejemplo en PowerShell:

```powershell
$env:BASE_URL = "https://skillcode-panama-admin-staging.onrender.com"
$env:VUS = "5"
$env:DURATION = "2m"
k6 run load-tests/smoke.js
```

## Umbrales iniciales

El script marca la ejecución como fallida si:
- La tasa de solicitudes HTTP fallidas alcanza el 1%.
- El percentil 95 del tiempo de respuesta alcanza o supera 2 segundos.

Son objetivos iniciales, no una garantía de capacidad. El arranque en frío de Render puede elevar la latencia de la primera solicitud; conviene ejecutar primero el smoke test y distinguir ese arranque del rendimiento sostenido.

## Qué registrar después de cada ejecución

- Usuarios virtuales y duración.
- Solicitudes por segundo.
- Tiempo medio, p90 y p95.
- Tasa de errores y códigos HTTP.
- CPU/memoria y eventos del servicio staging en Render, si están disponibles.
- Estado y consumo de la base de datos staging.

No compartir tokens, contraseñas ni datos de estudiantes en resultados o capturas.
