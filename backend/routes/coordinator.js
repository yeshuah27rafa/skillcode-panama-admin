import { Router } from 'express';
import pool from '../db.js';
import { requireAuth, requireCoordinator } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth, requireCoordinator);

const progressJoin = `LEFT JOIN LATERAL (
  SELECT
    COUNT(*) FILTER (WHERE module_total > 0)::int AS total_modules,
    COUNT(*) FILTER (WHERE module_total > 0 AND module_completed = module_total)::int AS completed_modules
  FROM (
    SELECT m.id,
           COUNT(DISTINCT cc.id) FILTER (WHERE cc.is_published = TRUE)::int AS module_total,
           COUNT(DISTINCT p.content_id)::int AS module_completed
    FROM course_modules m
    LEFT JOIN course_units u ON u.module_id = m.id
    LEFT JOIN course_contents cc ON cc.unit_id = u.id AND cc.is_published = TRUE
    LEFT JOIN student_content_progress p
      ON p.content_id = cc.id
     AND p.user_id = e.user_id
     AND p.course_id = e.course_id
    WHERE m.course_id = e.course_id
    GROUP BY m.id
  ) module_stats
) progress_stats ON TRUE`;

const progressValue = `CASE
  WHEN progress_stats.total_modules > 0
  THEN ROUND(progress_stats.completed_modules * 100.0 / progress_stats.total_modules)::int
  ELSE 0
END`;

const statusValue = `CASE
  WHEN progress_stats.total_modules > 0
   AND progress_stats.completed_modules = progress_stats.total_modules
  THEN 'completado'
  ELSE 'activo'
END`;

// Cursos que el usuario puede gestionar. El admin ve todos; el coordinador,
// únicamente los que le fueron asignados desde el panel administrativo.
router.get('/courses', async (req, res) => {
  const scopeId = req.user.role === 'admin' ? null : req.user.id;
  const result = await pool.query(
    `SELECT id, title, slug, category, level, summary, description, duration_hours,
            syllabus, accent, coordinator_id
     FROM courses
     WHERE ($1::int IS NULL OR coordinator_id = $1)
     ORDER BY title`,
    [scopeId]
  );
  res.json({ courses: result.rows });
});

router.get('/courses/:courseId/students', async (req, res) => {
  const courseId = Number(req.params.courseId);
  if (!Number.isInteger(courseId) || courseId <= 0) {
    res.status(400).json({ error: 'Curso inválido.' });
    return;
  }

  const scopeId = req.user.role === 'admin' ? null : req.user.id;
  const courseResult = await pool.query(
    'SELECT id, title FROM courses WHERE id = $1 AND ($2::int IS NULL OR coordinator_id = $2)',
    [courseId, scopeId]
  );
  if (courseResult.rows.length === 0) {
    res.status(404).json({ error: 'Curso no encontrado o fuera de tu alcance.' });
    return;
  }

  const search = String(req.query.q || '').trim().slice(0, 120);
  const parsedLimit = Number.parseInt(req.query.limit, 10);
  const parsedOffset = Number.parseInt(req.query.offset, 10);
  const limit = Number.isInteger(parsedLimit) ? Math.min(Math.max(parsedLimit, 1), 50) : 25;
  const offset = Number.isInteger(parsedOffset) ? Math.max(parsedOffset, 0) : 0;

  const [countResult, studentsResult] = await Promise.all([
    pool.query(
      `SELECT COUNT(*)::int AS total
       FROM enrollments e
       JOIN users u ON u.id = e.user_id
       WHERE e.course_id = $1
         AND ($2 = '' OR u.name ILIKE '%' || $2 || '%' OR u.email ILIKE '%' || $2 || '%')`,
      [courseId, search]
    ),
    pool.query(
      `SELECT e.id AS enrollment_id,
              ${progressValue} AS progress,
              ${statusValue} AS status,
              e.enrolled_at,
              u.id AS student_id, u.name AS student_name, u.email AS student_email
       FROM enrollments e
       JOIN users u ON u.id = e.user_id
       ${progressJoin}
       WHERE e.course_id = $1
         AND ($2 = '' OR u.name ILIKE '%' || $2 || '%' OR u.email ILIKE '%' || $2 || '%')
       ORDER BY u.name ASC, e.enrolled_at DESC
       LIMIT $3 OFFSET $4`,
      [courseId, search, limit, offset]
    )
  ]);

  const total = countResult.rows[0].total;
  res.json({
    course: courseResult.rows[0],
    students: studentsResult.rows,
    pagination: { total, limit, offset, hasMore: offset + studentsResult.rows.length < total }
  });
});

router.get('/overview', async (req, res) => {
  const scopeId = req.user.role === 'admin' ? null : req.user.id;
  const [stats, enrollments, courses] = await Promise.all([
    pool.query(`SELECT
      COUNT(DISTINCT e.user_id)::int AS students,
      COUNT(e.id)::int AS enrollments,
      COUNT(*) FILTER (WHERE ${statusValue} = 'completado')::int AS completed
      FROM enrollments e
      ${progressJoin}
      WHERE ($1::int IS NULL OR e.course_id IN (SELECT id FROM courses WHERE coordinator_id = $1))`,
      [scopeId]),
    pool.query(`SELECT e.id AS enrollment_id,
      ${progressValue} AS progress,
      ${statusValue} AS status,
      e.enrolled_at,
      u.id AS student_id, u.name AS student_name, u.email AS student_email,
      c.id AS course_id, c.title AS course_title, c.slug AS course_slug
      FROM enrollments e
      JOIN users u ON u.id = e.user_id
      JOIN courses c ON c.id = e.course_id
      ${progressJoin}
      WHERE ($1::int IS NULL OR c.coordinator_id = $1)
      ORDER BY e.enrolled_at DESC LIMIT 100`,
      [scopeId]),
    pool.query(`SELECT c.id, c.title, COUNT(e.id)::int AS enrollments,
      COALESCE(ROUND(AVG(CASE WHEN e.id IS NOT NULL THEN ${progressValue} END)), 0)::int AS average_progress
      FROM courses c LEFT JOIN enrollments e ON e.course_id = c.id
      ${progressJoin}
      WHERE ($1::int IS NULL OR c.coordinator_id = $1)
      GROUP BY c.id ORDER BY c.title`,
      [scopeId])
  ]);

  res.json({
    stats: stats.rows[0],
    enrollments: enrollments.rows,
    courses: courses.rows
  });
});

export default router;
