-- Compatibilidad con tablas académicas creadas por versiones anteriores de db.js.
-- No elimina registros: amplía columnas y conserva referencias a archivos.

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

ALTER TABLE course_contents
  ADD COLUMN IF NOT EXISTS estimated_minutes INTEGER
    CHECK (estimated_minutes IS NULL OR estimated_minutes >= 0),
  ADD COLUMN IF NOT EXISTS is_published BOOLEAN NOT NULL DEFAULT TRUE;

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

CREATE INDEX IF NOT EXISTS course_modules_course_position_idx
  ON course_modules (course_id, position, id);
CREATE INDEX IF NOT EXISTS course_contents_unit_position_idx
  ON course_contents (unit_id, position, id);
CREATE INDEX IF NOT EXISTS content_resources_content_position_idx
  ON content_resources (content_id, position, id);
