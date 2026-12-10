// ============================================================
// routes/admin.js — panel de administración: cursos y materiales.
// Todas las rutas requieren sesión + rol admin.
// ============================================================

import { Router } from 'express';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import db from '../db.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth, requireAdmin);

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const uploadsDir = path.join(__dirname, '..', 'uploads', 'materials');
fs.mkdirSync(uploadsDir, { recursive: true });

const ALLOWED_MIME = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif'
]);

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  filename: (req, file, cb) => {
    const uniqueSuffix = crypto.randomBytes(8).toString('hex');
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, Date.now() + '-' + uniqueSuffix + ext);
  }
});

const upload = multer({
  storage: storage,
  limits: { fileSize: 15 * 1024 * 1024 }, // 15 MB
  fileFilter: (req, file, cb) => {
    if (ALLOWED_MIME.has(file.mimetype) === false) {
      cb(new Error('Formato no permitido. Usa PDF, PNG, JPG, WEBP o GIF.'));
      return;
    }
    cb(null, true);
  }
});

/* ------------------------------------------------------------
   CURSOS
------------------------------------------------------------ */

function slugify(text) {
  return text
    .toString()
    .toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

router.get('/courses', (req, res) => {
  const rows = db.prepare('SELECT * FROM courses ORDER BY id DESC').all();
  res.json({ courses: rows.map((row) => ({ ...row, syllabus: JSON.parse(row.syllabus) })) });
});

router.post('/courses', (req, res) => {
  const { title, category, level, summary, description, durationHours, syllabus, accent } = req.body;

  if (!title || !category || !level || !summary || !description || !durationHours || !Array.isArray(syllabus)) {
    res.status(400).json({ error: 'Faltan campos obligatorios del curso.' });
    return;
  }

  let slug = slugify(title);
  const exists = db.prepare('SELECT id FROM courses WHERE slug = ?').get(slug);
  if (exists !== undefined) {
    slug = slug + '-' + crypto.randomBytes(2).toString('hex');
  }

  const result = db.prepare(`
    INSERT INTO courses (slug, title, category, level, summary, description, duration_hours, syllabus, accent)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(slug, title, category, level, summary, description, durationHours, JSON.stringify(syllabus), accent || 'teal');

  const course = db.prepare('SELECT * FROM courses WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json({ course: { ...course, syllabus: JSON.parse(course.syllabus) } });
});

router.put('/courses/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM courses WHERE id = ?').get(req.params.id);
  if (existing === undefined) {
    res.status(404).json({ error: 'Curso no encontrado.' });
    return;
  }

  const { title, category, level, summary, description, durationHours, syllabus, accent } = req.body;

  db.prepare(`
    UPDATE courses SET
      title = ?, category = ?, level = ?, summary = ?, description = ?,
      duration_hours = ?, syllabus = ?, accent = ?
    WHERE id = ?
  `).run(
    title ?? existing.title,
    category ?? existing.category,
    level ?? existing.level,
    summary ?? existing.summary,
    description ?? existing.description,
    durationHours ?? existing.duration_hours,
    Array.isArray(syllabus) ? JSON.stringify(syllabus) : existing.syllabus,
    accent ?? existing.accent,
    req.params.id
  );

  const course = db.prepare('SELECT * FROM courses WHERE id = ?').get(req.params.id);
  res.json({ course: { ...course, syllabus: JSON.parse(course.syllabus) } });
});

router.delete('/courses/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM courses WHERE id = ?').get(req.params.id);
  if (existing === undefined) {
    res.status(404).json({ error: 'Curso no encontrado.' });
    return;
  }

  const materials = db.prepare('SELECT file_path FROM materials WHERE course_id = ? AND type = ?').all(req.params.id, 'file');
  db.prepare('DELETE FROM courses WHERE id = ?').run(req.params.id);

  for (const material of materials) {
    const absolutePath = path.join(__dirname, '..', material.file_path.replace(/^\/uploads/, 'uploads'));
    fs.unlink(absolutePath, () => {});
  }

  res.json({ message: 'Curso eliminado.' });
});

/* ------------------------------------------------------------
   MATERIALES
------------------------------------------------------------ */

router.get('/materials/:courseId', (req, res) => {
  const rows = db.prepare('SELECT * FROM materials WHERE course_id = ? ORDER BY position, id').all(req.params.courseId);
  res.json({ materials: rows });
});

router.post('/materials', upload.single('file'), (req, res) => {
  const { courseId, type, title, body, url } = req.body;

  if (!courseId || !type || !title) {
    res.status(400).json({ error: 'Faltan campos obligatorios del material.' });
    return;
  }

  if (['text', 'file', 'link'].includes(type) === false) {
    res.status(400).json({ error: 'Tipo de material inválido.' });
    return;
  }

  if (type === 'file' && req.file === undefined) {
    res.status(400).json({ error: 'Debes adjuntar un archivo para este tipo de material.' });
    return;
  }

  if (type === 'link' && (!url || url.trim().length === 0)) {
    res.status(400).json({ error: 'Debes indicar un enlace para este tipo de material.' });
    return;
  }

  const filePath = req.file !== undefined ? '/uploads/materials/' + req.file.filename : null;
  const fileName = req.file !== undefined ? req.file.originalname : null;

  const maxPosition = db.prepare('SELECT MAX(position) AS maxPos FROM materials WHERE course_id = ?').get(courseId).maxPos;

  const result = db.prepare(`
    INSERT INTO materials (course_id, type, title, body, file_path, file_name, url, position)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(courseId, type, title, body || null, filePath, fileName, url || null, (maxPosition ?? -1) + 1);

  const material = db.prepare('SELECT * FROM materials WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json({ material: material });
});

router.delete('/materials/:id', (req, res) => {
  const material = db.prepare('SELECT * FROM materials WHERE id = ?').get(req.params.id);
  if (material === undefined) {
    res.status(404).json({ error: 'Material no encontrado.' });
    return;
  }

  db.prepare('DELETE FROM materials WHERE id = ?').run(req.params.id);

  if (material.type === 'file' && material.file_path !== null) {
    const absolutePath = path.join(__dirname, '..', material.file_path.replace(/^\/uploads/, 'uploads'));
    fs.unlink(absolutePath, () => {});
  }

  res.json({ message: 'Material eliminado.' });
});

export default router;
