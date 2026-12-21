CREATE TABLE IF NOT EXISTS student_content_progress (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  content_id BIGINT NOT NULL REFERENCES course_contents(id) ON DELETE CASCADE,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, content_id)
);

CREATE INDEX IF NOT EXISTS student_content_progress_course_user_idx
  ON student_content_progress (course_id, user_id);
