// ============================================================
// routes/enrollments.js — inscripción de un usuario a un curso
// y consulta de su propio progreso ("Mis cursos")
// ============================================================

import { Router } from 'express';
import db from '../db.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);

router.get('/me', (req, res) => {
  const rows = db.prepare(`
    SELECT enrollments.id AS enrollment_id, enrollments.progress, enrollments.status,
           enrollments.enrolled_at, courses.*
    FROM enrollments
    JOIN courses ON courses.id = enrollments.course_id
    WHERE enrollments.user_id = ?
    ORDER BY enrollments.enrolled_at DESC
  `).all(req.user.id);

  const enrollments = rows.map((row) => ({
    enrollmentId: row.enrollment_id,
    progress: row.progress,
    status: row.status,
    enrolledAt: row.enrolled_at,
    course: {
      id: row.id,
      slug: row.slug,
      title: row.title,
      category: row.category,
      level: row.level,
      summary: row.summary,
      durationHours: row.duration_hours,
      accent: row.accent,
      syllabus: JSON.parse(row.syllabus)
    }
  }));

  res.json({ enrollments: enrollments });
});

router.post('/', (req, res) => {
  const { courseId } = req.body;

  if (courseId === undefined) {
    res.status(400).json({ error: 'Falta el identificador del curso.' });
    return;
  }

  const course = db.prepare('SELECT * FROM courses WHERE id = ?').get(courseId);
  if (course === undefined) {
    res.status(404).json({ error: 'Curso no encontrado.' });
    return;
  }

  const already = db.prepare('SELECT id FROM enrollments WHERE user_id = ? AND course_id = ?').get(req.user.id, courseId);
  if (already !== undefined) {
    res.status(409).json({ error: 'Ya estás inscrito en este curso.' });
    return;
  }

  const result = db.prepare(`
    INSERT INTO enrollments (user_id, course_id) VALUES (?, ?)
  `).run(req.user.id, courseId);

  res.status(201).json({ enrollmentId: result.lastInsertRowid, message: 'Inscripción realizada con éxito.' });
});

router.patch('/:id/progress', (req, res) => {
  const { progress } = req.body;

  if (progress === undefined || progress < 0 || progress > 100) {
    res.status(400).json({ error: 'El progreso debe ser un número entre 0 y 100.' });
    return;
  }

  const enrollment = db.prepare('SELECT * FROM enrollments WHERE id = ? AND user_id = ?').get(req.params.id, req.user.id);
  if (enrollment === undefined) {
    res.status(404).json({ error: 'Inscripción no encontrada.' });
    return;
  }

  const status = progress >= 100 ? 'completado' : 'activo';
  db.prepare('UPDATE enrollments SET progress = ?, status = ? WHERE id = ?').run(progress, status, req.params.id);

  res.json({ message: 'Progreso actualizado.' });
});

export default router;
