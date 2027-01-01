import {
  receiveQuestions,
  validResponse,
  validLink,
  attachFiles,
  cleanUploads,
} from '../assessmentMedia.js';
import { Router } from 'express';
import pool from '../db.js';
import { requireAuth, requireCoordinator } from '../middleware/auth.js';

const router = Router();
const validText = (s, max) => typeof s === 'string' && s.trim() && s.length <= max;
const validId = (s) => /^[1-9]\d{0,14}$/.test(String(s));
const grade = (n) => Number.isInteger(n) && n >= 0 && n <= 100;
const invalid = (res) =>
  res.status(400).json({ error: 'Revisa las preguntas, las respuestas y la puntuación.' });
const missing = (res) => res.status(404).json({ error: 'La prueba o entrega ya no está disponible.' });

router.param('course', (req, res, next, id) => (validId(id) ? next() : missing(res)));
router.param('id', (req, res, next, id) => (validId(id) ? next() : missing(res)));

router.get('/:course', async (req, res) => {
  const { rows } = await pool.query(
    `SELECT id,title,module_id,unit_id,minimum,questions,
    answer_key IS NULL AS manual FROM assessments WHERE course_id=$1 AND NOT archived ORDER BY id`,
    [req.params.course],
  );
  res.json(rows);
});

router.use(requireAuth);
router.get('/:course/mine', async (req, res) => {
  res.set('Cache-Control', 'private, no-store');
  const { rows } = await pool.query(
    `SELECT t.assessment_id,t.score,t.feedback,t.submitted_at,
    t.id, a.minimum FROM assessment_attempts t JOIN assessments a ON a.id=t.assessment_id
    WHERE a.course_id=$1 AND t.user_id=$2 ORDER BY t.id DESC`,
    [req.params.course, req.user.id],
  );
  res.json(rows);
});

router.get('/:course/mine/:id', async (req, res) => {
  res.set('Cache-Control', 'private, no-store');
  const { rows } = await pool.query(
    `SELECT t.answers FROM assessment_attempts t
    JOIN assessments a ON a.id=t.assessment_id
    WHERE a.course_id=$1 AND t.id=$2 AND t.user_id=$3`,
    [req.params.course, req.params.id, req.user.id],
  );
  if (!rows.length) return missing(res);
  res.json(rows[0]);
});

router.post('/:course/:id/submit', async (req, res) => {
  const { course, id } = req.params;
  const {
    rows: [a],
  } = await pool.query(
    `SELECT * FROM assessments
    WHERE id=$1 AND course_id=$2 AND NOT archived`,
    [id, course],
  );
  if (!a) return missing(res);
  if (!req.is('application/json') || Object.keys(req.body || {}).some((k) => k !== 'answers'))
    return invalid(res);
  const answers = req.body?.answers;
  if (
    !Array.isArray(answers) ||
    answers.length !== a.questions.length ||
    !answers.every((v, i) =>
      a.answer_key
        ? Number.isInteger(v) && v >= 0 && v < a.questions[i].options.length
        : validResponse(v),
    )
  )
    return invalid(res);
  const score = a.answer_key
    ? Math.floor((100 * answers.filter((v, i) => v === a.answer_key[i]).length) / answers.length)
    : null;
  const result = await pool.query(
    `INSERT INTO assessment_attempts(assessment_id,user_id,answers,score)
    SELECT id,$2::integer,$3::jsonb,$4::integer FROM assessments WHERE id=$1 AND NOT archived
    ON CONFLICT DO NOTHING RETURNING id,assessment_id,score,submitted_at`,
    [id, req.user.id, JSON.stringify(answers), score],
  );
  if (!result.rowCount)
    return res
      .status(409)
      .json({ error: 'Ya hay una entrega pendiente o la prueba fue retirada. Actualiza la página.' });
  res.status(201).json(result.rows[0]);
});

router.use('/:course/manage', requireCoordinator, async (req, res, next) => {
  res.set('Cache-Control', 'private, no-store');
  const scope = await pool.query('SELECT id FROM courses WHERE id=$1 AND ($2 OR coordinator_id=$3)', [
    req.params.course,
    req.user.role === 'admin',
    req.user.id,
  ]);
  if (!scope.rowCount) return res.status(403).json({ error: 'No tienes asignado este curso.' });
  next();
});

router.get('/:course/manage/queue', async (req, res) => {
  const { rows } = await pool.query(
    `SELECT t.id,t.answers,t.submitted_at,u.name,a.title,a.questions,a.minimum,
    t.user_id=$2 AS own FROM assessment_attempts t JOIN users u ON u.id=t.user_id
    JOIN assessments a ON a.id=t.assessment_id WHERE a.course_id=$1 AND t.score IS NULL ORDER BY t.id`,
    [req.params.course, req.user.id],
  );
  res.json(rows);
});

router.post('/:course/manage/create', receiveQuestions, async (req, res) => {
  const { title, minimum, questions, manual, scope, target } = req.body || {};
  if (
    !validText(title, 140) ||
    !grade(minimum) ||
    !minimum ||
    typeof manual !== 'boolean' ||
    !['course', 'module', 'unit'].includes(scope) ||
    (scope !== 'course' && !validId(target)) ||
    !Array.isArray(questions) ||
    !questions.length ||
    questions.length > 15
  )
    return invalid(res);
  const prompts = [],
    key = [];
  for (const q of questions) {
    if (typeof q?.text !== 'string' || q.text.length > 600) return invalid(res);
    const hasMaterial = !!q.link || !!req.files?.['file' + prompts.length];
    if (!q.text.trim() && !hasMaterial) return invalid(res);
    const prompt = { text: q.text.trim() || 'Consulta el material y responde.' };
    if (q.file !== undefined || q.drawing !== undefined) return invalid(res);
    if (q.link !== undefined) {
      if (!validLink(q.link)) return res.status(400).json({ error: 'Revisa el enlace de la pregunta.' });
      prompt.link = q.link;
      if (Number.isFinite(q.ratio) && q.ratio >= 0.2 && q.ratio <= 5) prompt.ratio = q.ratio;
    }
    if (!manual) {
      if (
        !Array.isArray(q.options) ||
        q.options.length < 2 ||
        q.options.length > 5 ||
        !q.options.every((v) => validText(v, 200)) ||
        !Number.isInteger(q.correct) ||
        q.correct < 0 ||
        q.correct >= q.options.length
      )
        return invalid(res);
      prompt.options = q.options.map((v) => v.trim());
      if (new Set(prompt.options.map((v) => v.toLowerCase())).size !== prompt.options.length)
        return res.status(400).json({ error: 'Cada opción debe ser distinta.' });
      key.push(q.correct);
    }
    prompts.push(prompt);
  }
  const paths = [];
  let result;
  try {
    if (!(await attachFiles(req.files, prompts, paths)))
      return res.status(400).json({ error: 'Usa una imagen PNG, JPG, GIF o WebP, o un PDF válido.' });
    result = await pool.query(
      `INSERT INTO assessments(course_id,module_id,unit_id,title,questions,answer_key,minimum)
    SELECT $1::integer,$2::bigint,$3::bigint,$4::text,$5::jsonb,$6::jsonb,$7::integer
    WHERE ($2 IS NULL OR EXISTS (SELECT 1 FROM course_modules WHERE id=$2 AND course_id=$1))
    AND ($3 IS NULL OR EXISTS (SELECT 1 FROM course_units u JOIN course_modules m ON m.id=u.module_id
      WHERE u.id=$3 AND m.course_id=$1))
    ON CONFLICT DO NOTHING RETURNING id`,
      [
        req.params.course,
        scope === 'module' ? target : null,
        scope === 'unit' ? target : null,
        title.trim(),
        JSON.stringify(prompts),
        manual ? null : JSON.stringify(key),
        minimum,
      ],
    );
  } catch (error) {
    await cleanUploads(paths);
    if (req.files)
      return res.status(502).json({
        error:
          'No se pudo guardar la prueba con sus archivos. Revisa el almacenamiento y vuelve a intentarlo.',
      });
    throw error;
  }
  if (!result.rowCount) await cleanUploads(paths);
  if (!result.rowCount)
    return res.status(409).json({
      error: 'Revisa el destino. Solo puede haber una prueba activa por curso, módulo o unidad.',
    });
  res.status(201).json({ ...result.rows[0], questions: prompts });
});

router.post('/:course/manage/:id/archive', async (req, res) => {
  const r = await pool.query(
    'UPDATE assessments SET archived=true WHERE course_id=$1 AND id=$2 RETURNING id',
    [req.params.course, req.params.id],
  );
  if (!r.rowCount) return missing(res);
  res.json(r.rows[0]);
});

router.post('/:course/manage/:id/review', async (req, res) => {
  const { score, feedback } = req.body || {};
  if (!grade(score) || typeof feedback !== 'string' || feedback.length > 1500) return invalid(res);
  const r = await pool.query(
    `UPDATE assessment_attempts t SET score=$3,feedback=$4,reviewer=$5,reviewed_at=now()
    FROM assessments a WHERE a.course_id=$1 AND t.assessment_id=a.id AND t.id=$2
    AND t.user_id<>$5 AND t.score IS NULL RETURNING t.id`,
    [req.params.course, req.params.id, score, feedback.trim(), req.user.id],
  );
  if (!r.rowCount) return missing(res);
  res.json(r.rows[0]);
});
export default router;
