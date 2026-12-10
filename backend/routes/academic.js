// ============================================================
// routes/academic.js — estructura académica y recursos.
// Curso → módulos → unidades → contenidos → recursos.
// ============================================================
import { Router } from 'express';
import multer from 'multer';
import pool from '../db.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { uploadMaterialFile, deleteMaterialFile, isStorageConfigured } from '../storage.js';
import { logActivity } from '../activity.js';

const router = Router();
const admin = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp', 'image/gif'];
    if (!allowed.includes(file.mimetype)) return cb(new Error('Formato no permitido. Usa PDF, PNG, JPG, WEBP o GIF.'));
    cb(null, true);
  }
});
function handleUpload(req, res, next) {
  upload.single('file')(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'El archivo supera el máximo de 15 MB.' : err.message });
    next();
  });
}
function json(value, fallback) {
  if (value === null || value === undefined) return fallback;
  if (typeof value === 'string') { try { return JSON.parse(value); } catch { return fallback; } }
  return value;
}
async function exists(table, id) {
  const allowed = { courses: 'courses', modules: 'course_modules', units: 'course_units', contents: 'course_contents', resources: 'content_resources' };
  const name = allowed[table];
  if (!name) return false;
  const result = await pool.query('SELECT id FROM ' + name + ' WHERE id = $1', [id]);
  return result.rows.length > 0;
}
function cleanBlocks(blocks) {
  if (!Array.isArray(blocks)) return [];
  return blocks.filter((block) => block && ['text', 'heading', 'code'].includes(block.type) && typeof block.content === 'string')
    .map((block) => ({ type: block.type, content: block.content }));
}
async function getStructure(courseId) {
  const modulesResult = await pool.query('SELECT * FROM course_modules WHERE course_id = $1 ORDER BY position, id', [courseId]);
  const modules = [];
  for (const module of modulesResult.rows) {
    const unitsResult = await pool.query('SELECT * FROM course_units WHERE module_id = $1 ORDER BY position, id', [module.id]);
    const units = [];
    for (const unit of unitsResult.rows) {
      const contentsResult = await pool.query('SELECT * FROM course_contents WHERE unit_id = $1 ORDER BY position, id', [unit.id]);
      const contents = [];
      for (const content of contentsResult.rows) {
        const resourcesResult = await pool.query('SELECT id, content_id, resource_type, title, external_url, file_path, file_name, created_at FROM content_resources WHERE content_id = $1 ORDER BY id', [content.id]);
        contents.push({ ...content, blocks: json(content.blocks, []), resources: resourcesResult.rows });
      }
      units.push({ ...unit, contents });
    }
    modules.push({ ...module, units });
  }
  return modules;
}

// Lectura pública de la estructura para la página de cada curso.
router.get('/courses/:slug/structure', async (req, res) => {
  const course = await pool.query('SELECT id FROM courses WHERE slug = $1', [req.params.slug]);
  if (!course.rows.length) return res.status(404).json({ error: 'Curso no encontrado.' });
  res.json({ modules: await getStructure(course.rows[0].id) });
});

// Todas las operaciones administrativas requieren autenticación y rol admin.
admin.use(requireAuth, requireAdmin);

admin.get('/courses/:courseId/modules', async (req, res) => {
  if (!await exists('courses', req.params.courseId)) return res.status(404).json({ error: 'Curso no encontrado.' });
  const result = await pool.query('SELECT * FROM course_modules WHERE course_id = $1 ORDER BY position, id', [req.params.courseId]);
  res.json({ modules: result.rows });
});
admin.post('/courses/:courseId/modules', async (req, res) => {
  const { title, description = '', position = 0 } = req.body;
  if (!await exists('courses', req.params.courseId)) return res.status(404).json({ error: 'Curso no encontrado.' });
  if (typeof title !== 'string' || !title.trim()) return res.status(400).json({ error: 'El nombre del módulo es obligatorio.' });
  const result = await pool.query('INSERT INTO course_modules (course_id, title, description, position) VALUES ($1,$2,$3,$4) RETURNING *', [req.params.courseId, title.trim(), description, Math.max(0, Number(position) || 0)]);
  await logActivity(req.user, 'academica', 'Módulo creado', result.rows[0].title);
  res.status(201).json({ module: result.rows[0] });
});
admin.put('/modules/:id', async (req, res) => {
  const old = await pool.query('SELECT * FROM course_modules WHERE id = $1', [req.params.id]);
  if (!old.rows.length) return res.status(404).json({ error: 'Módulo no encontrado.' });
  const { title, description, position } = req.body;
  const result = await pool.query('UPDATE course_modules SET title=$1, description=$2, position=$3, updated_at=now() WHERE id=$4 RETURNING *', [title === undefined ? old.rows[0].title : String(title).trim(), description ?? old.rows[0].description, position === undefined ? old.rows[0].position : Math.max(0, Number(position) || 0), req.params.id]);
  res.json({ module: result.rows[0] });
});
admin.delete('/modules/:id', async (req, res) => {
  const old = await pool.query('SELECT title FROM course_modules WHERE id=$1', [req.params.id]);
  if (!old.rows.length) return res.status(404).json({ error: 'Módulo no encontrado.' });
  const files = await pool.query("SELECT file_object_path FROM content_resources WHERE content_id IN (SELECT id FROM course_contents WHERE unit_id IN (SELECT id FROM course_units WHERE module_id=$1)) AND file_object_path IS NOT NULL", [req.params.id]);
  await pool.query('DELETE FROM course_modules WHERE id=$1', [req.params.id]);
  for (const file of files.rows) deleteMaterialFile(file.file_object_path).catch(() => {});
  await logActivity(req.user, 'academica', 'Módulo eliminado', old.rows[0].title);
  res.json({ message: 'Módulo eliminado.' });
});

admin.get('/modules/:moduleId/units', async (req, res) => {
  if (!await exists('modules', req.params.moduleId)) return res.status(404).json({ error: 'Módulo no encontrado.' });
  const result = await pool.query('SELECT * FROM course_units WHERE module_id=$1 ORDER BY position,id', [req.params.moduleId]);
  res.json({ units: result.rows });
});
admin.post('/modules/:moduleId/units', async (req, res) => {
  const { title, description = '', position = 0 } = req.body;
  if (!await exists('modules', req.params.moduleId)) return res.status(404).json({ error: 'Módulo no encontrado.' });
  if (typeof title !== 'string' || !title.trim()) return res.status(400).json({ error: 'El nombre de la unidad es obligatorio.' });
  const result = await pool.query('INSERT INTO course_units (module_id,title,description,position) VALUES ($1,$2,$3,$4) RETURNING *', [req.params.moduleId,title.trim(),description,Math.max(0,Number(position)||0)]);
  res.status(201).json({ unit: result.rows[0] });
});
admin.put('/units/:id', async (req, res) => {
  const old = await pool.query('SELECT * FROM course_units WHERE id=$1', [req.params.id]);
  if (!old.rows.length) return res.status(404).json({ error: 'Unidad no encontrada.' });
  const { title, description, position } = req.body;
  const result = await pool.query('UPDATE course_units SET title=$1,description=$2,position=$3,updated_at=now() WHERE id=$4 RETURNING *', [title === undefined ? old.rows[0].title : String(title).trim(),description ?? old.rows[0].description,position === undefined ? old.rows[0].position : Math.max(0,Number(position)||0),req.params.id]);
  res.json({ unit: result.rows[0] });
});
admin.delete('/units/:id', async (req, res) => {
  const old = await pool.query('SELECT title FROM course_units WHERE id=$1', [req.params.id]);
  if (!old.rows.length) return res.status(404).json({ error: 'Unidad no encontrada.' });
  const files = await pool.query('SELECT file_object_path FROM content_resources WHERE content_id IN (SELECT id FROM course_contents WHERE unit_id=$1) AND file_object_path IS NOT NULL', [req.params.id]);
  await pool.query('DELETE FROM course_units WHERE id=$1', [req.params.id]);
  for (const file of files.rows) deleteMaterialFile(file.file_object_path).catch(() => {});
  res.json({ message: 'Unidad eliminada.' });
});

admin.get('/units/:unitId/contents', async (req, res) => {
  if (!await exists('units', req.params.unitId)) return res.status(404).json({ error: 'Unidad no encontrada.' });
  const result = await pool.query('SELECT * FROM course_contents WHERE unit_id=$1 ORDER BY position,id', [req.params.unitId]);
  res.json({ contents: result.rows.map(row => ({ ...row, blocks: json(row.blocks, []) })) });
});
admin.post('/units/:unitId/contents', async (req, res) => {
  const { title, summary = '', contentType = 'lesson', blocks = [], position = 0 } = req.body;
  if (!await exists('units', req.params.unitId)) return res.status(404).json({ error: 'Unidad no encontrada.' });
  if (typeof title !== 'string' || !title.trim()) return res.status(400).json({ error: 'El título del contenido es obligatorio.' });
  const result = await pool.query('INSERT INTO course_contents (unit_id,title,summary,content_type,blocks,position) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *', [req.params.unitId,title.trim(),summary,['lesson','video','quiz'].includes(contentType)?contentType:'lesson',JSON.stringify(cleanBlocks(blocks)),Math.max(0,Number(position)||0)]);
  res.status(201).json({ content: { ...result.rows[0], blocks: json(result.rows[0].blocks, []) } });
});
admin.put('/contents/:id', async (req, res) => {
  const old = await pool.query('SELECT * FROM course_contents WHERE id=$1', [req.params.id]);
  if (!old.rows.length) return res.status(404).json({ error: 'Contenido no encontrado.' });
  const row = old.rows[0], { title, summary, contentType, blocks, position } = req.body;
  const result = await pool.query('UPDATE course_contents SET title=$1,summary=$2,content_type=$3,blocks=$4,position=$5,updated_at=now() WHERE id=$6 RETURNING *', [title === undefined ? row.title : String(title).trim(),summary ?? row.summary,contentType ?? row.content_type,JSON.stringify(blocks === undefined ? json(row.blocks,[]) : cleanBlocks(blocks)),position === undefined ? row.position : Math.max(0,Number(position)||0),req.params.id]);
  res.json({ content: { ...result.rows[0], blocks: json(result.rows[0].blocks, []) } });
});
admin.delete('/contents/:id', async (req, res) => {
  const old = await pool.query('SELECT title FROM course_contents WHERE id=$1', [req.params.id]);
  if (!old.rows.length) return res.status(404).json({ error: 'Contenido no encontrado.' });
  const files = await pool.query('SELECT file_object_path FROM content_resources WHERE content_id=$1 AND file_object_path IS NOT NULL', [req.params.id]);
  await pool.query('DELETE FROM course_contents WHERE id=$1', [req.params.id]);
  for (const file of files.rows) deleteMaterialFile(file.file_object_path).catch(() => {});
  res.json({ message: 'Contenido eliminado.' });
});

admin.get('/contents/:contentId/resources', async (req, res) => {
  if (!await exists('contents', req.params.contentId)) return res.status(404).json({ error: 'Contenido no encontrado.' });
  const result = await pool.query('SELECT id,content_id,resource_type,title,external_url,file_path,file_name,created_at FROM content_resources WHERE content_id=$1 ORDER BY id', [req.params.contentId]);
  res.json({ resources: result.rows });
});
admin.post('/contents/:contentId/resources', handleUpload, async (req, res) => {
  const { title, resourceType, externalUrl } = req.body;
  if (!await exists('contents', req.params.contentId)) return res.status(404).json({ error: 'Contenido no encontrado.' });
  if (!title || !['link','pdf','image'].includes(resourceType)) return res.status(400).json({ error: 'Indica el nombre y un tipo de recurso válido.' });
  let filePath = null, fileName = null, objectPath = null, link = null;
  if (resourceType === 'link') {
    try { const parsed = new URL(externalUrl); if (!['http:','https:'].includes(parsed.protocol)) throw new Error(); link = parsed.toString(); }
    catch { return res.status(400).json({ error: 'El enlace debe ser una URL http o https válida.' }); }
  } else {
    if (!req.file) return res.status(400).json({ error: 'Adjunta el archivo que deseas subir.' });
    if (!isStorageConfigured()) return res.status(503).json({ error: 'El almacenamiento de archivos no está configurado.' });
    const isPdf = req.file.mimetype === 'application/pdf';
    if ((resourceType === 'pdf') !== isPdf) return res.status(400).json({ error: 'El tipo de archivo no coincide con el recurso seleccionado.' });
    try { const saved = await uploadMaterialFile(req.file); filePath = saved.publicUrl; objectPath = saved.objectPath; fileName = req.file.originalname; }
    catch (err) { return res.status(502).json({ error: err.message }); }
  }
  try {
    const result = await pool.query('INSERT INTO content_resources (content_id,resource_type,title,external_url,file_path,file_name,file_object_path) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id,content_id,resource_type,title,external_url,file_path,file_name,created_at', [req.params.contentId,resourceType,String(title).trim(),link,filePath,fileName,objectPath]);
    res.status(201).json({ resource: result.rows[0] });
  } catch (err) {
    if (objectPath) deleteMaterialFile(objectPath).catch(() => {});
    throw err;
  }
});
admin.delete('/resources/:id', async (req, res) => {
  const old = await pool.query('SELECT * FROM content_resources WHERE id=$1', [req.params.id]);
  if (!old.rows.length) return res.status(404).json({ error: 'Recurso no encontrado.' });
  await pool.query('DELETE FROM content_resources WHERE id=$1', [req.params.id]);
  if (old.rows[0].file_object_path) deleteMaterialFile(old.rows[0].file_object_path).catch(() => {});
  res.json({ message: 'Recurso eliminado.' });
});

router.use('/admin', admin);
export default router;
