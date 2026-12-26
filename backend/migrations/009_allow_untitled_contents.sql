-- Permite títulos vacíos en contenidos; la posición jerárquica identifica el elemento.
ALTER TABLE course_contents
  DROP CONSTRAINT IF EXISTS course_contents_title_nonempty;

ALTER TABLE course_contents
  ALTER COLUMN title DROP NOT NULL;
