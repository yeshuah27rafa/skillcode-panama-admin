// ============================================================
// routes/courses.js — catálogo público de cursos
// ============================================================

import { Router } from 'express';
import db from '../db.js';

const router = Router();

function parseCourse(row) {
  return { ...row, syllabus: JSON.parse(row.syllabus) };
}

router.get('/', (req, res) => {
  const { category } = req.query;

  let rows;
  if (category !== undefined && category !== 'Todas') {
    rows = db.prepare('SELECT * FROM courses WHERE category = ? ORDER BY id').all(category);
  } else {
    rows = db.prepare('SELECT * FROM courses ORDER BY id').all();
  }

  res.json({ courses: rows.map(parseCourse) });
});

router.get('/categories', (req, res) => {
  const rows = db.prepare('SELECT DISTINCT category FROM courses ORDER BY category').all();
  res.json({ categories: rows.map((row) => row.category) });
});

router.get('/:slug', (req, res) => {
  const row = db.prepare('SELECT * FROM courses WHERE slug = ?').get(req.params.slug);

  if (row === undefined) {
    res.status(404).json({ error: 'Curso no encontrado.' });
    return;
  }

  res.json({ course: parseCourse(row) });
});

router.get('/:slug/materials', (req, res) => {
  const course = db.prepare('SELECT id FROM courses WHERE slug = ?').get(req.params.slug);

  if (course === undefined) {
    res.status(404).json({ error: 'Curso no encontrado.' });
    return;
  }

  const materials = db.prepare('SELECT * FROM materials WHERE course_id = ? ORDER BY position, id').all(course.id);
  res.json({ materials: materials });
});

export default router;
