-- Permite crear contenidos sin título; la posición jerárquica identifica el elemento.
ALTER TABLE course_contents
  DROP CONSTRAINT IF EXISTS course_contents_title_nonempty;
