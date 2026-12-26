-- Unifica el orden visual de bloques de texto y recursos dentro de cada contenido.
-- Conserva el orden previo: los bloques existentes primero y los recursos después.
UPDATE content_resources AS resource
SET position = resource.position + CASE
  WHEN jsonb_typeof(content.blocks) = 'array' THEN jsonb_array_length(content.blocks)
  ELSE 0
END
FROM course_contents AS content
WHERE resource.content_id = content.id;

-- Asigna posición explícita a cada bloque de texto para poder mezclarlo con recursos.
UPDATE course_contents AS content
SET blocks = (
  SELECT COALESCE(
    jsonb_agg(
      CASE WHEN jsonb_typeof(block.value) = 'object'
        THEN block.value || jsonb_build_object('position', block.ordinality - 1)
        ELSE block.value
      END ORDER BY block.ordinality
    ),
    '[]'::jsonb
  )
  FROM jsonb_array_elements(
    CASE WHEN jsonb_typeof(content.blocks) = 'array' THEN content.blocks ELSE '[]'::jsonb END
  ) WITH ORDINALITY AS block(value, ordinality)
)
WHERE jsonb_typeof(content.blocks) = 'array';
