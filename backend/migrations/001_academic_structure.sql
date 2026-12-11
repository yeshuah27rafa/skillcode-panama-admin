-- Skillcode Panamá — estructura académica v1
-- Ejecutar mediante: npm run migrate
-- No modifica ni elimina courses.syllabus ni materials; ambos se conservan para compatibilidad.

CREATE TABLE IF NOT EXISTS course_modules (
  id BIGSERIAL PRIMARY KEY,
  course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  position INTEGER NOT NULL DEFAULT 0,
  legacy_syllabus_index INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT course_modules_title_nonempty CHECK (length(trim(title)) > 0),
  CONSTRAINT course_modules_legacy_index_unique UNIQUE (course_id, legacy_syllabus_index)
);

ALTER TABLE course_modules
  ADD COLUMN IF NOT EXISTS legacy_syllabus_index INTEGER;

DO $migration$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'course_modules_legacy_index_unique'
      AND conrelid = 'course_modules'::regclass
  ) THEN
    ALTER TABLE course_modules
      ADD CONSTRAINT course_modules_legacy_index_unique
      UNIQUE (course_id, legacy_syllabus_index);
  END IF;
END $migration$;

CREATE INDEX IF NOT EXISTS course_modules_course_position_idx
  ON course_modules (course_id, position, id);

ALTER TABLE courses
  ADD COLUMN IF NOT EXISTS academic_structure_initialized BOOLEAN NOT NULL DEFAULT FALSE;

-- Convierte cada elemento del temario existente en un módulo inicial,
-- conservando intactos courses.syllabus y los materiales antiguos.
INSERT INTO course_modules (course_id, title, position, legacy_syllabus_index)
SELECT c.id, trim(item.title), (item.ordinality - 1)::integer, item.ordinality::integer
FROM courses c
CROSS JOIN LATERAL jsonb_array_elements_text(
  CASE WHEN jsonb_typeof(c.syllabus) = 'array' THEN c.syllabus ELSE '[]'::jsonb END
) WITH ORDINALITY AS item(title, ordinality)
WHERE length(trim(item.title)) > 0
  -- Si la versión anterior ya convirtió el temario en módulos, no los dupliques.
  AND NOT EXISTS (
    SELECT 1 FROM course_modules existing WHERE existing.course_id = c.id
  )
ON CONFLICT (course_id, legacy_syllabus_index) DO NOTHING;

UPDATE courses SET academic_structure_initialized = TRUE;

CREATE TABLE IF NOT EXISTS course_units (
  id BIGSERIAL PRIMARY KEY,
  module_id BIGINT NOT NULL REFERENCES course_modules(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  position INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT course_units_title_nonempty CHECK (length(trim(title)) > 0)
);

CREATE INDEX IF NOT EXISTS course_units_module_position_idx
  ON course_units (module_id, position, id);

CREATE TABLE IF NOT EXISTS course_contents (
  id BIGSERIAL PRIMARY KEY,
  unit_id BIGINT NOT NULL REFERENCES course_units(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  content_type TEXT NOT NULL DEFAULT 'lesson'
    CHECK (content_type IN ('lesson', 'reading', 'exercise', 'video', 'activity')),
  blocks JSONB NOT NULL DEFAULT '[]'::jsonb
    CHECK (jsonb_typeof(blocks) = 'array'),
  estimated_minutes INTEGER CHECK (estimated_minutes IS NULL OR estimated_minutes >= 0),
  position INTEGER NOT NULL DEFAULT 0,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT course_contents_title_nonempty CHECK (length(trim(title)) > 0)
);

ALTER TABLE course_contents
  ADD COLUMN IF NOT EXISTS estimated_minutes INTEGER
    CHECK (estimated_minutes IS NULL OR estimated_minutes >= 0),
  ADD COLUMN IF NOT EXISTS is_published BOOLEAN NOT NULL DEFAULT TRUE;

CREATE INDEX IF NOT EXISTS course_contents_unit_position_idx
  ON course_contents (unit_id, position, id);

CREATE TABLE IF NOT EXISTS content_resources (
  id BIGSERIAL PRIMARY KEY,
  content_id BIGINT NOT NULL REFERENCES course_contents(id) ON DELETE CASCADE,
  resource_type TEXT NOT NULL
    CHECK (resource_type IN ('pdf', 'image', 'video', 'link', 'document', 'code', 'canva', 'other')),
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  external_url TEXT,
  storage_object_path TEXT,
  file_name TEXT,
  mime_type TEXT,
  size_bytes BIGINT CHECK (size_bytes IS NULL OR size_bytes >= 0),
  position INTEGER NOT NULL DEFAULT 0,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb
    CHECK (jsonb_typeof(metadata) = 'object'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT content_resources_title_nonempty CHECK (length(trim(title)) > 0),
  CONSTRAINT content_resources_location_required CHECK (
    external_url IS NOT NULL OR storage_object_path IS NOT NULL
  )
);

-- Completa tablas de versiones anteriores sin perder sus referencias de archivos.
ALTER TABLE content_resources
  ADD COLUMN IF NOT EXISTS description TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS storage_object_path TEXT,
  ADD COLUMN IF NOT EXISTS mime_type TEXT,
  ADD COLUMN IF NOT EXISTS size_bytes BIGINT CHECK (size_bytes IS NULL OR size_bytes >= 0),
  ADD COLUMN IF NOT EXISTS position INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS metadata JSONB NOT NULL DEFAULT '{}'::jsonb
    CHECK (jsonb_typeof(metadata) = 'object'),
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

DO $migration$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = current_schema()
      AND table_name = 'content_resources'
      AND column_name = 'file_object_path'
  ) THEN
    EXECUTE 'UPDATE content_resources SET storage_object_path = file_object_path WHERE storage_object_path IS NULL AND file_object_path IS NOT NULL';
  END IF;
END $migration$;

ALTER TABLE content_resources DROP CONSTRAINT IF EXISTS content_resources_resource_type_check;
ALTER TABLE content_resources ADD CONSTRAINT content_resources_resource_type_check
  CHECK (resource_type IN ('pdf', 'image', 'video', 'link', 'document', 'code', 'canva', 'other'));

CREATE INDEX IF NOT EXISTS content_resources_content_position_idx
  ON content_resources (content_id, position, id);

