// ============================================================
// db.js — conexión a Postgres (Supabase) y definición de esquema.
// ============================================================

import pg from 'pg';

const { Pool } = pg;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL && process.env.DATABASE_URL.includes('localhost')
    ? false
    : { rejectUnauthorized: false }
});

await pool.query(`
  CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    goal TEXT,
    role TEXT NOT NULL DEFAULT 'student',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  );

  CREATE TABLE IF NOT EXISTS courses (
    id SERIAL PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    category TEXT NOT NULL,
    level TEXT NOT NULL,
    summary TEXT NOT NULL,
    description TEXT NOT NULL,
    duration_hours INTEGER NOT NULL,
    syllabus JSONB NOT NULL,
    accent TEXT NOT NULL DEFAULT 'teal',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  );

  CREATE TABLE IF NOT EXISTS enrollments (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    progress INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'activo',
    enrolled_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(user_id, course_id)
  );

  CREATE TABLE IF NOT EXISTS materials (
    id SERIAL PRIMARY KEY,
    course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    type TEXT NOT NULL,
    title TEXT NOT NULL,
    body TEXT,
    file_path TEXT,
    file_name TEXT,
    file_object_path TEXT,
    url TEXT,
    position INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  );

  CREATE TABLE IF NOT EXISTS activity_log (
    id SERIAL PRIMARY KEY,
    section TEXT NOT NULL,
    action TEXT NOT NULL,
    detail TEXT,
    actor_id INTEGER,
    actor_name TEXT,
    actor_email TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  );

  CREATE INDEX IF NOT EXISTS activity_log_section_idx ON activity_log (section, created_at DESC);

  ALTER TABLE users ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'student';
  ALTER TABLE materials ADD COLUMN IF NOT EXISTS file_object_path TEXT;

  CREATE TABLE IF NOT EXISTS course_modules (
    id SERIAL PRIMARY KEY,
    course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    position INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
  );
  CREATE INDEX IF NOT EXISTS course_modules_course_idx ON course_modules(course_id, position, id);

  CREATE TABLE IF NOT EXISTS course_units (
    id SERIAL PRIMARY KEY,
    module_id INTEGER NOT NULL REFERENCES course_modules(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    position INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
  );
  CREATE INDEX IF NOT EXISTS course_units_module_idx ON course_units(module_id, position, id);

  CREATE TABLE IF NOT EXISTS course_contents (
    id SERIAL PRIMARY KEY,
    unit_id INTEGER NOT NULL REFERENCES course_units(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    summary TEXT NOT NULL DEFAULT '',
    content_type TEXT NOT NULL DEFAULT 'lesson',
    blocks JSONB NOT NULL DEFAULT '[]'::jsonb,
    position INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
  );
  CREATE INDEX IF NOT EXISTS course_contents_unit_idx ON course_contents(unit_id, position, id);

  CREATE TABLE IF NOT EXISTS content_resources (
    id SERIAL PRIMARY KEY,
    content_id INTEGER NOT NULL REFERENCES course_contents(id) ON DELETE CASCADE,
    resource_type TEXT NOT NULL CHECK (resource_type IN ('link','pdf','image')),
    title TEXT NOT NULL,
    external_url TEXT,
    file_path TEXT,
    file_name TEXT,
    file_object_path TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  );
  CREATE INDEX IF NOT EXISTS content_resources_content_idx ON content_resources(content_id, id);

  // Conserva el temario anterior convirtiendo cada elemento en un módulo
  // solo para cursos que todavía no tienen estructura académica.
  INSERT INTO course_modules (course_id, title, position)
  SELECT c.id, topic.value, (topic.ordinality - 1)::integer
  FROM courses c
  CROSS JOIN LATERAL jsonb_array_elements_text(
    CASE WHEN jsonb_typeof(c.syllabus) = 'array' THEN c.syllabus ELSE '[]'::jsonb END
  ) WITH ORDINALITY AS topic(value, ordinality)
  WHERE NOT EXISTS (SELECT 1 FROM course_modules m WHERE m.course_id = c.id);

`);

const adminEmail = process.env.ADMIN_EMAIL;
if (adminEmail !== undefined) {
  await pool.query(
    "UPDATE users SET role = 'admin' WHERE email = $1 AND role != 'admin'",
    [adminEmail.toLowerCase().trim()]
  );
}

const { rows } = await pool.query('SELECT COUNT(*)::int AS total FROM courses');
if (rows[0].total === 0) {
  const { insertCourses } = await import('./seedData.js');
  const inserted = await insertCourses(pool);
  console.log('Auto-seed: ' + inserted + ' cursos cargados al arrancar.');
}

export default pool;
