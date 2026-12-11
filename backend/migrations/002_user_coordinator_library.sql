-- SkillCode Panamá — extensiones de usuarios, coordinadores y biblioteca personal.
-- No copia ni genera registros de usuarios/cursos; solo modifica el esquema.

ALTER TABLE users ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'student';
ALTER TABLE courses
  ADD COLUMN IF NOT EXISTS coordinator_id INTEGER REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE materials ADD COLUMN IF NOT EXISTS file_object_path TEXT;

CREATE TABLE IF NOT EXISTS student_course_library (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  is_favorite BOOLEAN NOT NULL DEFAULT false,
  is_saved BOOLEAN NOT NULL DEFAULT false,
  note TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(user_id, course_id)
);

CREATE INDEX IF NOT EXISTS student_course_library_user_idx
  ON student_course_library (user_id, updated_at DESC);
