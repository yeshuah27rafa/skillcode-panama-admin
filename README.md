# SkillCode Panamá

Plataforma-academia para aprender programación, matemáticas y habilidades técnicas,
blandas y profesionales. Proyecto full-stack con registro/login real, catálogo de
cursos e inscripciones persistentes.

```
skillcode-panama/
├── backend/     -> API REST (Node.js + Express + SQLite)
└── frontend/    -> Interfaz (React + Vite)
```

## Requisitos

- Node.js 18 o superior
- npm

## 1. Backend

```
cd backend
npm install
cp .env.example .env
npm run seed   # carga el catálogo inicial de cursos
npm run dev    # http://localhost:4000
```

La base de datos es un archivo SQLite (`backend/data/skillcode.db`) que se crea
automáticamente en el primer arranque — no requiere un motor de base de datos externo.

### Endpoints principales

| Método | Ruta | Descripción | Auth |
|---|---|---|---|
| POST | `/api/auth/register` | Crear cuenta | No |
| POST | `/api/auth/login` | Iniciar sesión | No |
| GET  | `/api/auth/me` | Perfil del usuario actual | Sí |
| GET  | `/api/courses` | Catálogo (filtro `?category=`) | No |
| GET  | `/api/courses/:slug` | Detalle de un curso | No |
| GET  | `/api/enrollments/me` | Mis cursos inscritos | Sí |
| POST | `/api/enrollments` | Inscribirse a un curso (`courseId`) | Sí |
| PATCH | `/api/enrollments/:id/progress` | Actualizar progreso | Sí |

## 2. Frontend

En otra terminal:

```
cd frontend
npm install
cp .env.example .env   # ya apunta a http://localhost:4000/api
npm run dev             # http://localhost:5173
```

## Flujo funcional ya implementado

- Registro e inicio de sesión con contraseña encriptada (bcrypt) y sesión por JWT.
- Catálogo de cursos con filtro por categoría y búsqueda.
- Detalle de curso con temario e inscripción real (persistida en base de datos).
- Panel "Mis cursos" (protegido) con progreso por curso.
- Sección "Sobre mí" y "Cómo funciona" con la visión del proyecto.

## Qué falta para producción

1. **Hosting**: hoy corre en local. Para publicarlo, el backend puede desplegarse en
   Render/Railway/Fly.io (con un volumen persistente para el archivo `.db`, o
   migrando a Postgres) y el frontend en Vercel/Netlify, apuntando `VITE_API_URL`
   al backend público.
2. **Recuperación de contraseña** y verificación de correo — no implementadas aún.
3. **Contenido real de las lecciones**: hoy cada curso tiene temario (syllabus) pero
   no lecciones en video/texto dentro de cada módulo — es el siguiente paso natural
   una vez que el catálogo y las cuentas estén validados.
4. **Tutorías y mentorías personalizadas**: mencionadas en el producto como visión a
   futuro; el dashboard ya tiene el espacio reservado para introducirlas.

## Diseño

Paleta cálida y educativa (papel `#F6F1E2`, jade `#0E6E5A`, ámbar `#E8A23A`),
tipografía Fraunces + Manrope + JetBrains Mono. El elemento distintivo es la
tarjeta "cuaderno vivo" del Hero, que alterna apuntes reales de matemática, código
y QA — la fusión exacta de lo que enseña la plataforma.
