import { Router } from 'express';
import pool from '../db.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

router.get('/library', async (req, res) => {
  const { rows } = await pool.query(
    `SELECT l.course_id, l.is_favorite, l.is_saved, l.note, l.updated_at,
            c.slug, c.title, c.category, c.level, c.summary, c.duration_hours, c.accent
     FROM student_course_library l
     JOIN courses c ON c.id = l.course_id
     WHERE l.user_id = $1 AND (l.is_favorite = true OR l.is_saved = true OR l.note <> '')
     ORDER BY l.updated_at DESC`,
    [req.user.id]
  );
  res.json({ items: rows });
});

router.put('/library/:courseId', async (req, res) => {
  const courseId = Number(req.params.courseId);
  if (!Number.isInteger(courseId) || courseId <= 0) {
    res.status(400).json({ error: 'Curso inválido.' });
    return;
  }

  const course = await pool.query('SELECT id FROM courses WHERE id = $1', [courseId]);
  if (course.rows.length === 0) {
    res.status(404).json({ error: 'Curso no encontrado.' });
    return;
  }

  const current = await pool.query(
    'SELECT is_favorite, is_saved, note FROM student_course_library WHERE user_id = $1 AND course_id = $2',
    [req.user.id, courseId]
  );
  const previous = current.rows[0] || { is_favorite: false, is_saved: false, note: '' };

  const isFavorite = typeof req.body.isFavorite === 'boolean' ? req.body.isFavorite : previous.is_favorite;
  const isSaved = typeof req.body.isSaved === 'boolean' ? req.body.isSaved : previous.is_saved;
  const note = typeof req.body.note === 'string' ? req.body.note.slice(0, 10000) : previous.note;

  const { rows } = await pool.query(
    `INSERT INTO student_course_library (user_id, course_id, is_favorite, is_saved, note, updated_at)
     VALUES ($1, $2, $3, $4, $5, now())
     ON CONFLICT (user_id, course_id)
     DO UPDATE SET is_favorite = EXCLUDED.is_favorite,
                   is_saved = EXCLUDED.is_saved,
                   note = EXCLUDED.note,
                   updated_at = now()
     RETURNING course_id, is_favorite, is_saved, note, updated_at`,
    [req.user.id, courseId, isFavorite, isSaved, note]
  );

  res.json({ item: rows[0] });
});

router.delete('/library/:courseId', async (req, res) => {
  await pool.query(
    'DELETE FROM student_course_library WHERE user_id = $1 AND course_id = $2',
    [req.user.id, req.params.courseId]
  );
  res.json({ message: 'Elemento eliminado de tu espacio personal.' });
});

export default router;
