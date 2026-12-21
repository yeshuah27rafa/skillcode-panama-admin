// ============================================================
// routes/enrollments.js — inscripción y seguimiento real de cursos
// ============================================================

import { Router } from 'express';
import pool from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { logActivity } from '../activity.js';

const router = Router();

router.use(requireAuth);

// El progreso general se calcula por módulos con contenido publicado.
// Un módulo vacío no bloquea ni reduce el avance del estudiante.
async function getCourseProgress(userId, courseId) {
  const result = await pool.query(
    `SELECT
       COUNT(*) FILTER (WHERE module_total > 0)::int AS total_modules,
       COUNT(*) FILTER (WHERE module_total > 0 AND module_completed = module_total)::int AS completed_modules,
       COALESCE(SUM(module_total), 0)::int AS total_contents,
       COALESCE(SUM(module_completed), 0)::int AS completed_contents
     FROM (
       SELECT m.id,
              COUNT(DISTINCT cc.id) FILTER (WHERE cc.is_published = TRUE)::int AS module_total,
              COUNT(DISTINCT progress.content_id)::int AS module_completed
       FROM course_modules m
       LEFT JOIN course_units u ON u.module_id = m.id
       LEFT JOIN course_contents cc ON cc.unit_id = u.id AND cc.is_published = TRUE
       LEFT JOIN student_content_progress progress
         ON progress.content_id = cc.id
        AND progress.user_id = $1
        AND progress.course_id = $2
       WHERE m.course_id = $2
       GROUP BY m.id
     ) module_stats`,
    [userId, courseId]
  );
  const row = result.rows[0];
  const totalModules = Number(row.total_modules || 0);
  const completedModules = Number(row.completed_modules || 0);
  return {
    total: totalModules,
    completed: completedModules,
    progress: totalModules > 0 ? Math.round((completedModules / totalModules) * 100) : 0,
    totalModules,
    completedModules,
    totalContents: Number(row.total_contents || 0),
    completedContents: Number(row.completed_contents || 0)
  };
}

router.get('/me', async (req, res) => {
  const result = await pool.query(
    `SELECT enrollments.id AS enrollment_id, enrollments.status, enrollments.enrolled_at,
            enrollments.user_id, courses.*
     FROM enrollments
     JOIN courses ON courses.id = enrollments.course_id
     WHERE enrollments.user_id = $1
     ORDER BY enrollments.enrolled_at DESC`,
    [req.user.id]
  );

  const enrollments = await Promise.all(result.rows.map(async (row) => {
    const progress = await getCourseProgress(req.user.id, row.id);
    return {
      enrollmentId: row.enrollment_id,
      progress: progress.progress,
      totalContents: progress.totalContents,
      completedContents: progress.completedContents,
      totalModules: progress.totalModules,
      completedModules: progress.completedModules,
      status: progress.totalModules > 0 && progress.progress === 100 ? 'completado' : 'activo',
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
        syllabus: row.syllabus
      }
    };
  }));

  res.json({ enrollments });
});

router.get('/course/:courseId/progress', async (req, res) => {
  const courseId = Number(req.params.courseId);
  if (!Number.isInteger(courseId) || courseId <= 0) {
    return res.status(400).json({ error: 'Curso inválido.' });
  }

  const enrollment = await pool.query(
    'SELECT id FROM enrollments WHERE user_id = $1 AND course_id = $2',
    [req.user.id, courseId]
  );
  if (enrollment.rowCount === 0) {
    return res.status(404).json({ error: 'No estás inscrito en este curso.' });
  }

  const progress = await getCourseProgress(req.user.id, courseId);
  const completed = await pool.query(
    `SELECT p.content_id
     FROM student_content_progress p
     JOIN course_contents cc ON cc.id = p.content_id
     WHERE p.user_id = $1 AND p.course_id = $2 AND cc.is_published = TRUE
     ORDER BY p.completed_at`,
    [req.user.id, courseId]
  );
  const completedModules = await pool.query(
    `SELECT m.id
     FROM course_modules m
     WHERE m.course_id = $2
       AND EXISTS (
         SELECT 1 FROM course_units u
         JOIN course_contents cc ON cc.unit_id = u.id AND cc.is_published = TRUE
         WHERE u.module_id = m.id
       )
       AND NOT EXISTS (
         SELECT 1 FROM course_units u
         JOIN course_contents cc ON cc.unit_id = u.id AND cc.is_published = TRUE
         WHERE u.module_id = m.id
           AND NOT EXISTS (
             SELECT 1 FROM student_content_progress p
             WHERE p.user_id = $1 AND p.course_id = $2 AND p.content_id = cc.id
           )
       )
     ORDER BY m.id`,
    [req.user.id, courseId]
  );

  res.json({
    enrollmentId: enrollment.rows[0].id,
    totalContents: progress.totalContents,
    completedContents: progress.completedContents,
    totalModules: progress.totalModules,
    completedModules: progress.completedModules,
    progress: progress.progress,
    completedContentIds: completed.rows.map((row) => Number(row.content_id)),
    completedModuleIds: completedModules.rows.map((row) => Number(row.id))
  });
});

router.post('/', async (req, res) => {
  const { courseId } = req.body;

  if (courseId === undefined) {
    res.status(400).json({ error: 'Falta el identificador del curso.' });
    return;
  }

  const course = await pool.query('SELECT id, title FROM courses WHERE id = $1', [courseId]);
  if (course.rows.length === 0) {
    res.status(404).json({ error: 'Curso no encontrado.' });
    return;
  }

  const already = await pool.query(
    'SELECT id FROM enrollments WHERE user_id = $1 AND course_id = $2',
    [req.user.id, courseId]
  );
  if (already.rows.length > 0) {
    res.status(409).json({ error: 'Ya estás inscrito en este curso.' });
    return;
  }

  const inserted = await pool.query(
    'INSERT INTO enrollments (user_id, course_id) VALUES ($1, $2) RETURNING id',
    [req.user.id, courseId]
  );

  await logActivity(req.user, 'inscripciones', 'Inscripción a curso', req.user.email + ' se inscribió en "' + course.rows[0].title + '"');

  res.status(201).json({ enrollmentId: inserted.rows[0].id, message: 'Inscripción realizada con éxito.' });
});

router.patch('/:id/contents/:contentId', async (req, res) => {
  const enrollmentId = Number(req.params.id);
  const contentId = Number(req.params.contentId);
  const { completed } = req.body;

  if (!Number.isInteger(enrollmentId) || enrollmentId <= 0 ||
      !Number.isSafeInteger(contentId) || contentId <= 0 ||
      typeof completed !== 'boolean') {
    return res.status(400).json({ error: 'Solicitud de progreso inválida.' });
  }

  const enrollment = await pool.query(
    'SELECT id, course_id FROM enrollments WHERE id = $1 AND user_id = $2',
    [enrollmentId, req.user.id]
  );
  if (enrollment.rowCount === 0) {
    return res.status(404).json({ error: 'Inscripción no encontrada.' });
  }

  const courseId = enrollment.rows[0].course_id;
  const content = await pool.query(
    `SELECT cc.id
     FROM course_contents cc
     JOIN course_units u ON u.id = cc.unit_id
     JOIN course_modules m ON m.id = u.module_id
     WHERE cc.id = $1 AND m.course_id = $2 AND cc.is_published = TRUE`,
    [contentId, courseId]
  );
  if (content.rowCount === 0) {
    return res.status(404).json({ error: 'Lección no encontrada en este curso.' });
  }

  if (completed) {
    await pool.query(
      `INSERT INTO student_content_progress (user_id, course_id, content_id)
       VALUES ($1, $2, $3)
       ON CONFLICT (user_id, content_id)
       DO UPDATE SET completed_at = now()`,
      [req.user.id, courseId, contentId]
    );
  } else {
    await pool.query(
      'DELETE FROM student_content_progress WHERE user_id = $1 AND course_id = $2 AND content_id = $3',
      [req.user.id, courseId, contentId]
    );
  }

  const progress = await getCourseProgress(req.user.id, courseId);
  await pool.query(
    'UPDATE enrollments SET progress = $1, status = $2 WHERE id = $3',
    [progress.progress, progress.totalModules > 0 && progress.progress === 100 ? 'completado' : 'activo', enrollmentId]
  );

  const completedRows = await pool.query(
    `SELECT p.content_id
     FROM student_content_progress p
     JOIN course_contents cc ON cc.id = p.content_id AND cc.is_published = TRUE
     WHERE p.user_id = $1 AND p.course_id = $2`,
    [req.user.id, courseId]
  );
  const completedModuleRows = await pool.query(
    `SELECT m.id
     FROM course_modules m
     WHERE m.course_id = $2
       AND EXISTS (
         SELECT 1 FROM course_units u
         JOIN course_contents cc ON cc.unit_id = u.id AND cc.is_published = TRUE
         WHERE u.module_id = m.id
       )
       AND NOT EXISTS (
         SELECT 1 FROM course_units u
         JOIN course_contents cc ON cc.unit_id = u.id AND cc.is_published = TRUE
         WHERE u.module_id = m.id
           AND NOT EXISTS (
             SELECT 1 FROM student_content_progress p
             WHERE p.user_id = $1 AND p.course_id = $2 AND p.content_id = cc.id
           )
       )
     ORDER BY m.id`,
    [req.user.id, courseId]
  );

  res.json({
    progress: progress.progress,
    total: progress.totalModules,
    completed: progress.completedModules,
    totalModules: progress.totalModules,
    completedModules: progress.completedModules,
    totalContents: progress.totalContents,
    completedContents: progress.completedContents,
    completedContentIds: completedRows.rows.map((row) => Number(row.content_id)),
    completedModuleIds: completedModuleRows.rows.map((row) => Number(row.id))
  });
});

// Compatibilidad con clientes anteriores. El progreso ya no se acepta desde el cliente:
// se deriva exclusivamente de las lecciones publicadas que el estudiante completó.
router.patch('/:id/progress', async (req, res) => {
  const enrollmentId = Number(req.params.id);
  if (!Number.isInteger(enrollmentId) || enrollmentId <= 0) {
    return res.status(400).json({ error: 'Inscripción inválida.' });
  }

  const enrollment = await pool.query(
    'SELECT id, course_id FROM enrollments WHERE id = $1 AND user_id = $2',
    [enrollmentId, req.user.id]
  );
  if (enrollment.rowCount === 0) {
    return res.status(404).json({ error: 'Inscripción no encontrada.' });
  }

  const progress = await getCourseProgress(req.user.id, enrollment.rows[0].course_id);
  const status = progress.totalModules > 0 && progress.progress === 100 ? 'completado' : 'activo';
  await pool.query(
    'UPDATE enrollments SET progress = $1, status = $2 WHERE id = $3',
    [progress.progress, status, enrollmentId]
  );

  res.json({
    progress: progress.progress,
    message: 'El progreso se calcula a partir de las lecciones completadas.'
  });
});

export default router;
