CREATE TABLE assessments (
  id serial PRIMARY KEY,
  course_id integer NOT NULL REFERENCES courses ON DELETE CASCADE,
  module_id bigint REFERENCES course_modules ON DELETE CASCADE,
  unit_id bigint REFERENCES course_units ON DELETE CASCADE,
  title text NOT NULL,
  questions jsonb NOT NULL,
  answer_key jsonb,
  minimum integer NOT NULL CHECK (minimum BETWEEN 1 AND 100),
  archived boolean NOT NULL DEFAULT false,
  CHECK (module_id IS NULL OR unit_id IS NULL)
);
CREATE UNIQUE INDEX active_assessment ON assessments
  (course_id, coalesce(module_id,0), coalesce(unit_id,0)) WHERE NOT archived;

CREATE TABLE assessment_attempts (
  id serial PRIMARY KEY,
  assessment_id integer NOT NULL REFERENCES assessments ON DELETE CASCADE,
  user_id integer NOT NULL REFERENCES users ON DELETE CASCADE,
  answers jsonb NOT NULL,
  score integer CHECK (score BETWEEN 0 AND 100),
  feedback text,
  reviewer integer REFERENCES users ON DELETE SET NULL,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz
);
CREATE UNIQUE INDEX one_pending_attempt ON assessment_attempts(assessment_id,user_id) WHERE score IS NULL;
CREATE INDEX assessment_history ON assessment_attempts(user_id,assessment_id,id DESC);
ALTER TABLE assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE assessment_attempts ENABLE ROW LEVEL SECURITY;
