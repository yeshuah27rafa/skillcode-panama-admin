// ============================================================
// academic.js — estructura académica: módulos, unidades,
// contenidos y recursos. La consulta pública nunca exige aprobar
// evaluaciones ni completar contenidos previos.
// ============================================================

import { Router } from 'express';
import multer from 'multer';
import pool from '../db.js';
import { requireAuth, requireCoordinator } from '../middleware/auth.js';
import { uploadMaterialFile, deleteMaterialFile, isStorageConfigured } from '../storage.js';
import { logActivity } from '../activity.js';

const router = Router();
const admin = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = new Set(['application/pdf', 'image/png', 'image/jpeg', 'image/webp', 'image/gif']);
    if (!allowed.has(file.mimetype)) return cb(new Error('Formato no permitido. Usa PDF, PNG, JPG, WEBP o GIF.'));
    cb(null, true);
  }
});

function handleUpload(req, res, next) {
  upload.single('file')(req, res, (error) => {
    if (error) {
      const message = error.code === 'LIMIT_FILE_SIZE' ? 'El archivo supera el máximo de 15 MB.' : error.message;
      return res.status(400).json({ error: message });
    }
    next();
  });
}

function requiredText(value, label) {
  if (typeof value !== 'string' || value.trim().length === 0) {
    return label + ' es obligatorio.';
  }
  return null;
}

function isHttpUrl(value) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function positionValue(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : fallback;
}

async function deleteStoredObjects(paths) {
  await Promise.all(paths.filter(Boolean).map((path) => deleteMaterialFile(path).catch(() => {})));
}

async function inTransaction(work) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

// Los administradores pueden gestionar cualquier curso. Un coordinador
// solo puede gestionar el curso que un administrador le haya asignado.
const courseScopeQueries = {
  course: 'SELECT id, coordinator_id FROM courses WHERE id = $1',
  module: 'SELECT c.id, c.coordinator_id FROM course_modules m JOIN courses c ON c.id = m.course_id WHERE m.id = $1',
  unit: 'SELECT c.id, c.coordinator_id FROM course_units u JOIN course_modules m ON m.id = u.module_id JOIN courses c ON c.id = m.course_id WHERE u.id = $1',
  content: 'SELECT c.id, c.coordinator_id FROM course_contents cc JOIN course_units u ON u.id = cc.unit_id JOIN course_modules m ON m.id = u.module_id JOIN courses c ON c.id = m.course_id WHERE cc.id = $1',
  resource: 'SELECT c.id, c.coordinator_id FROM content_resources r JOIN course_contents cc ON cc.id = r.content_id JOIN course_units u ON u.id = cc.unit_id JOIN course_modules m ON m.id = u.module_id JOIN courses c ON c.id = m.course_id WHERE r.id = $1'
};

function requireCourseScope(paramName, scopeType) {
  return async (req, res, next) => {
    try {
      const result = await pool.query(courseScopeQueries[scopeType], [req.params[paramName]]);
      if (result.rowCount === 0) return res.status(404).json({ error: 'Elemento académico no encontrado.' });
      const course = result.rows[0];
      if (req.user.role !== 'admin' && String(course.coordinator_id) !== String(req.user.id)) {
        return res.status(403).json({ error: 'Solo puedes gestionar los cursos que tienes asignados.' });
      }
      next();
    } catch (error) {
      next(error);
    }
  };
}

async function ensureLegacyModules(courseId) {
  const course = await pool.query(
    'SELECT syllabus, academic_structure_initialized FROM courses WHERE id = $1',
    [courseId]
  );
  if (course.rowCount === 0 || course.rows[0].academic_structure_initialized) return;

  await pool.query(
    `INSERT INTO course_modules (course_id, title, position, legacy_syllabus_index)
     SELECT $1, trim(item.title), (item.ordinality - 1)::integer, item.ordinality::integer
     FROM jsonb_array_elements_text(
       CASE WHEN jsonb_typeof($2::jsonb) = 'array' THEN $2::jsonb ELSE '[]'::jsonb END
     ) WITH ORDINALITY AS item(title, ordinality)
     WHERE length(trim(item.title)) > 0
     ON CONFLICT (course_id, legacy_syllabus_index) DO NOTHING`,
    [courseId, JSON.stringify(course.rows[0].syllabus || [])]
  );
  await pool.query('UPDATE courses SET academic_structure_initialized = TRUE WHERE id = $1', [courseId]);
}

async function resourcePathsFor(where, values) {
  const result = await pool.query(
    `SELECT r.storage_object_path
     FROM content_resources r
     JOIN course_contents c ON c.id = r.content_id
     JOIN course_units u ON u.id = c.unit_id
     JOIN course_modules m ON m.id = u.module_id
     WHERE ${where}`,
    values
  );
  return result.rows.map((row) => row.storage_object_path);
}

// Estructura pública. No requiere sesión ni inscripción: todos los
// contenidos publicados son consultables libremente.
router.get('/courses/:slug/structure', async (req, res) => {
  const courseResult = await pool.query('SELECT id FROM courses WHERE slug = $1', [req.params.slug]);
  if (courseResult.rowCount === 0) return res.status(404).json({ error: 'Curso no encontrado.' });

  const courseId = courseResult.rows[0].id;
  await ensureLegacyModules(courseId);
  const moduleResult = await pool.query(
    'SELECT id, title, description, position FROM course_modules WHERE course_id = $1 ORDER BY position, id',
    [courseId]
  );
  const moduleIds = moduleResult.rows.map((row) => row.id);
  if (moduleIds.length === 0) return res.json({ modules: [] });

  const unitResult = await pool.query(
    'SELECT id, module_id, title, description, position FROM course_units WHERE module_id = ANY($1::bigint[]) ORDER BY position, id',
    [moduleIds]
  );
  const unitIds = unitResult.rows.map((row) => row.id);
  const contentsResult = unitIds.length === 0 ? { rows: [] } : await pool.query(
    `SELECT id, unit_id, title, summary, content_type, blocks, estimated_minutes, position
     FROM course_contents
     WHERE unit_id = ANY($1::bigint[]) AND is_published = TRUE
     ORDER BY position, id`,
    [unitIds]
  );
  const contentIds = contentsResult.rows.map((row) => row.id);
  const resourcesResult = contentIds.length === 0 ? { rows: [] } : await pool.query(
    `SELECT id, content_id, resource_type, title, description, external_url,
            file_name, mime_type, size_bytes, position, metadata
     FROM content_resources
     WHERE content_id = ANY($1::bigint[])
     ORDER BY position, id`,
    [contentIds]
  );

  const resourcesByContent = new Map();
  for (const resource of resourcesResult.rows) {
    const list = resourcesByContent.get(resource.content_id) || [];
    list.push(resource);
    resourcesByContent.set(resource.content_id, list);
  }

  const contentsByUnit = new Map();
  for (const content of contentsResult.rows) {
    content.resources = resourcesByContent.get(content.id) || [];
    const list = contentsByUnit.get(content.unit_id) || [];
    list.push(content);
    contentsByUnit.set(content.unit_id, list);
  }

  const unitsByModule = new Map();
  for (const unit of unitResult.rows) {
    unit.contents = contentsByUnit.get(unit.id) || [];
    const list = unitsByModule.get(unit.module_id) || [];
    list.push(unit);
    unitsByModule.set(unit.module_id, list);
  }

  const modules = moduleResult.rows.map((module) => ({
    ...module,
    units: unitsByModule.get(module.id) || []
  }));
  res.json({ modules });
});

// La gestión académica está disponible para administradores y coordinadores.
// El alcance se valida en cada ruta: el coordinador solo accede a sus cursos.
admin.use(requireAuth, requireCoordinator);

// MÓDULOS
admin.get('/courses/:courseId/modules', requireCourseScope('courseId', 'course'), async (req, res) => {
  await ensureLegacyModules(req.params.courseId);
  const result = await pool.query(
    'SELECT * FROM course_modules WHERE course_id = $1 ORDER BY position, id',
    [req.params.courseId]
  );
  res.json({ modules: result.rows });
});

admin.post('/courses/:courseId/modules', requireCourseScope('courseId', 'course'), async (req, res) => {
  const error = requiredText(req.body.title, 'El título');
  if (error) return res.status(400).json({ error });
  const course = await pool.query('SELECT id, title FROM courses WHERE id = $1', [req.params.courseId]);
  if (course.rowCount === 0) return res.status(404).json({ error: 'Curso no encontrado.' });

  const inserted = await pool.query(
    `INSERT INTO course_modules (course_id, title, description, position)
     VALUES ($1, $2, $3, $4) RETURNING *`,
    [req.params.courseId, req.body.title.trim(), String(req.body.description || ''), positionValue(req.body.position)]
  );
  await logActivity(req.user, 'cursos', 'Módulo creado', inserted.rows[0].title + ' en ' + course.rows[0].title);
  res.status(201).json({ module: inserted.rows[0] });
});

admin.put('/modules/:id', requireCourseScope('id', 'module'), async (req, res) => {
  const current = await pool.query('SELECT * FROM course_modules WHERE id = $1', [req.params.id]);
  if (current.rowCount === 0) return res.status(404).json({ error: 'Módulo no encontrado.' });
  const title = req.body.title === undefined ? current.rows[0].title : String(req.body.title).trim();
  if (!title) return res.status(400).json({ error: 'El título es obligatorio.' });
  const updated = await pool.query(
    `UPDATE course_modules SET title = $1, description = $2, position = $3, updated_at = now()
     WHERE id = $4 RETURNING *`,
    [title, req.body.description === undefined ? current.rows[0].description : String(req.body.description), positionValue(req.body.position, current.rows[0].position), req.params.id]
  );
  res.json({ module: updated.rows[0] });
});

admin.delete('/modules/:id', requireCourseScope('id', 'module'), async (req, res) => {
  try {
    const paths = await inTransaction(async (client) => {
      const unitRows = await client.query('SELECT id FROM course_units WHERE module_id = $1', [req.params.id]);
      const unitIds = unitRows.rows.map((row) => row.id);
      const contentRows = unitIds.length
        ? await client.query('SELECT id FROM course_contents WHERE unit_id = ANY($1::bigint[])', [unitIds])
        : { rows: [] };
      const contentIds = contentRows.rows.map((row) => row.id);
      let storedPaths = [];

      if (contentIds.length) {
        const resources = await client.query(
          'SELECT storage_object_path FROM content_resources WHERE content_id = ANY($1::bigint[])',
          [contentIds]
        );
        storedPaths = resources.rows.map((row) => row.storage_object_path).filter(Boolean);
        await client.query('DELETE FROM content_resources WHERE content_id = ANY($1::bigint[])', [contentIds]);
        await client.query('DELETE FROM course_contents WHERE id = ANY($1::bigint[])', [contentIds]);
      }
      if (unitIds.length) await client.query('DELETE FROM course_units WHERE id = ANY($1::bigint[])', [unitIds]);
      const deleted = await client.query('DELETE FROM course_modules WHERE id = $1 RETURNING id', [req.params.id]);
      if (deleted.rowCount === 0) {
        const error = new Error('Módulo no encontrado.');
        error.status = 404;
        throw error;
      }
      return storedPaths;
    });
    await deleteStoredObjects(paths);
    return res.json({ message: 'Módulo eliminado.' });
  } catch (error) {
    if (error.status === 404) return res.status(404).json({ error: error.message });
    console.error('No se pudo eliminar el módulo:', error);
    return res.status(500).json({ error: 'No se pudo eliminar el módulo y sus contenidos.' });
  }
});

// UNIDADES
admin.get('/modules/:moduleId/units', requireCourseScope('moduleId', 'module'), async (req, res) => {
  const result = await pool.query('SELECT * FROM course_units WHERE module_id = $1 ORDER BY position, id', [req.params.moduleId]);
  res.json({ units: result.rows });
});

admin.post('/modules/:moduleId/units', requireCourseScope('moduleId', 'module'), async (req, res) => {
  const error = requiredText(req.body.title, 'El título');
  if (error) return res.status(400).json({ error });
  const parent = await pool.query('SELECT id FROM course_modules WHERE id = $1', [req.params.moduleId]);
  if (parent.rowCount === 0) return res.status(404).json({ error: 'Módulo no encontrado.' });
  const inserted = await pool.query(
    `INSERT INTO course_units (module_id, title, description, position)
     VALUES ($1, $2, $3, $4) RETURNING *`,
    [req.params.moduleId, req.body.title.trim(), String(req.body.description || ''), positionValue(req.body.position)]
  );
  res.status(201).json({ unit: inserted.rows[0] });
});

admin.put('/units/:id', requireCourseScope('id', 'unit'), async (req, res) => {
  const current = await pool.query('SELECT * FROM course_units WHERE id = $1', [req.params.id]);
  if (current.rowCount === 0) return res.status(404).json({ error: 'Unidad no encontrada.' });
  const title = req.body.title === undefined ? current.rows[0].title : String(req.body.title).trim();
  if (!title) return res.status(400).json({ error: 'El título es obligatorio.' });
  const updated = await pool.query(
    `UPDATE course_units SET title = $1, description = $2, position = $3, updated_at = now()
     WHERE id = $4 RETURNING *`,
    [title, req.body.description === undefined ? current.rows[0].description : String(req.body.description), positionValue(req.body.position, current.rows[0].position), req.params.id]
  );
  res.json({ unit: updated.rows[0] });
});

admin.delete('/units/:id', requireCourseScope('id', 'unit'), async (req, res) => {
  try {
    const paths = await inTransaction(async (client) => {
      const contentRows = await client.query('SELECT id FROM course_contents WHERE unit_id = $1', [req.params.id]);
      const contentIds = contentRows.rows.map((row) => row.id);
      let storedPaths = [];
      if (contentIds.length) {
        const resources = await client.query(
          'SELECT storage_object_path FROM content_resources WHERE content_id = ANY($1::bigint[])',
          [contentIds]
        );
        storedPaths = resources.rows.map((row) => row.storage_object_path).filter(Boolean);
        await client.query('DELETE FROM content_resources WHERE content_id = ANY($1::bigint[])', [contentIds]);
        await client.query('DELETE FROM course_contents WHERE id = ANY($1::bigint[])', [contentIds]);
      }
      const deleted = await client.query('DELETE FROM course_units WHERE id = $1 RETURNING id', [req.params.id]);
      if (deleted.rowCount === 0) {
        const error = new Error('Unidad no encontrada.');
        error.status = 404;
        throw error;
      }
      return storedPaths;
    });
    await deleteStoredObjects(paths);
    return res.json({ message: 'Unidad eliminada.' });
  } catch (error) {
    if (error.status === 404) return res.status(404).json({ error: error.message });
    console.error('No se pudo eliminar la unidad:', error);
    return res.status(500).json({ error: 'No se pudo eliminar la unidad y sus contenidos.' });
  }
});

// CONTENIDOS
admin.get('/units/:unitId/contents', requireCourseScope('unitId', 'unit'), async (req, res) => {
  const result = await pool.query('SELECT * FROM course_contents WHERE unit_id = $1 ORDER BY position, id', [req.params.unitId]);
  res.json({ contents: result.rows });
});

admin.post('/units/:unitId/contents', requireCourseScope('unitId', 'unit'), async (req, res) => {
  const types = ['lesson', 'reading', 'exercise', 'video', 'activity'];
  const contentType = req.body.contentType || 'lesson';
  if (!types.includes(contentType)) return res.status(400).json({ error: 'Tipo de contenido inválido.' });
  const parent = await pool.query('SELECT id FROM course_units WHERE id = $1', [req.params.unitId]);
  if (parent.rowCount === 0) return res.status(404).json({ error: 'Unidad no encontrada.' });
  const blocks = Array.isArray(req.body.blocks) ? JSON.stringify(req.body.blocks) : '[]';
  const minutes = req.body.estimatedMinutes === undefined || req.body.estimatedMinutes === '' ? null : Number(req.body.estimatedMinutes);
  if (minutes !== null && (!Number.isInteger(minutes) || minutes < 0)) {
    return res.status(400).json({ error: 'La duración estimada debe ser un entero positivo.' });
  }
  const inserted = await pool.query(
    `INSERT INTO course_contents (unit_id, title, summary, content_type, blocks, estimated_minutes, position, is_published)
     VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7, $8) RETURNING *`,
    [req.params.unitId, String(req.body.title || '').trim(), String(req.body.summary || ''), contentType, blocks, minutes, positionValue(req.body.position), req.body.isPublished !== false]
  );
  res.status(201).json({ content: inserted.rows[0] });
});

admin.put('/contents/:id', requireCourseScope('id', 'content'), async (req, res) => {
  const current = await pool.query('SELECT * FROM course_contents WHERE id = $1', [req.params.id]);
  if (current.rowCount === 0) return res.status(404).json({ error: 'Contenido no encontrado.' });
  const title = req.body.title === undefined ? current.rows[0].title : String(req.body.title).trim();
  const type = req.body.contentType || current.rows[0].content_type;
  if (!['lesson', 'reading', 'exercise', 'video', 'activity'].includes(type)) {
    return res.status(400).json({ error: 'Tipo de contenido inválido.' });
  }
  const blocks = Array.isArray(req.body.blocks) ? JSON.stringify(req.body.blocks) : JSON.stringify(current.rows[0].blocks);
  const updated = await pool.query(
    `UPDATE course_contents SET title = $1, summary = $2, content_type = $3,
       blocks = $4::jsonb, estimated_minutes = $5, position = $6,
       is_published = $7, updated_at = now()
     WHERE id = $8 RETURNING *`,
    [
      title,
      req.body.summary === undefined ? current.rows[0].summary : String(req.body.summary),
      type,
      blocks,
      req.body.estimatedMinutes === undefined ? current.rows[0].estimated_minutes : (req.body.estimatedMinutes === '' ? null : Number(req.body.estimatedMinutes)),
      positionValue(req.body.position, current.rows[0].position),
      req.body.isPublished === undefined ? current.rows[0].is_published : req.body.isPublished === true,
      req.params.id
    ]
  );
  res.json({ content: updated.rows[0] });
});

admin.delete('/contents/:id', requireCourseScope('id', 'content'), async (req, res) => {
  try {
    const paths = await inTransaction(async (client) => {
      const resources = await client.query(
        'SELECT storage_object_path FROM content_resources WHERE content_id = $1',
        [req.params.id]
      );
      await client.query('DELETE FROM content_resources WHERE content_id = $1', [req.params.id]);
      const deleted = await client.query('DELETE FROM course_contents WHERE id = $1 RETURNING id', [req.params.id]);
      if (deleted.rowCount === 0) {
        const error = new Error('Contenido no encontrado.');
        error.status = 404;
        throw error;
      }
      return resources.rows.map((row) => row.storage_object_path).filter(Boolean);
    });
    await deleteStoredObjects(paths);
    return res.json({ message: 'Contenido eliminado.' });
  } catch (error) {
    if (error.status === 404) return res.status(404).json({ error: error.message });
    console.error('No se pudo eliminar el contenido:', error);
    return res.status(500).json({ error: 'No se pudo eliminar el contenido y sus recursos.' });
  }
});

// RECURSOS
admin.get('/contents/:contentId/resources', requireCourseScope('contentId', 'content'), async (req, res) => {
  const result = await pool.query('SELECT * FROM content_resources WHERE content_id = $1 ORDER BY position, id', [req.params.contentId]);
  res.json({ resources: result.rows });
});

admin.post('/contents/:contentId/resources', requireCourseScope('contentId', 'content'), handleUpload, async (req, res) => {
  const titleError = requiredText(req.body.title, 'El título');
  if (titleError) return res.status(400).json({ error: titleError });
  const parent = await pool.query('SELECT id FROM course_contents WHERE id = $1', [req.params.contentId]);
  if (parent.rowCount === 0) return res.status(404).json({ error: 'Contenido no encontrado.' });

  const resourceType = req.body.resourceType || (req.file?.mimetype === 'application/pdf' ? 'pdf' : req.file ? 'image' : 'link');
  const allowedTypes = ['pdf', 'image', 'video', 'link', 'document', 'code', 'canva', 'other'];
  if (!allowedTypes.includes(resourceType)) return res.status(400).json({ error: 'Tipo de recurso inválido.' });
  if (req.file && !isStorageConfigured()) return res.status(503).json({ error: 'El almacenamiento de archivos no está configurado.' });
  if (!req.file && !String(req.body.externalUrl || '').trim()) {
    return res.status(400).json({ error: 'Debes adjuntar un archivo o indicar una URL.' });
  }
  if (!req.file && !isHttpUrl(String(req.body.externalUrl || '').trim())) {
    return res.status(400).json({ error: 'La URL del recurso debe comenzar con http:// o https://.' });
  }
  if (req.file) {
    const detectedType = req.file.mimetype === 'application/pdf' ? 'pdf' : 'image';
    if (resourceType !== detectedType) {
      return res.status(400).json({ error: 'El tipo de recurso no coincide con el archivo adjunto.' });
    }
  }

  let externalUrl = String(req.body.externalUrl || '').trim() || null;
  let objectPath = null;
  let fileName = null;
  let mimeType = null;
  let sizeBytes = null;
  if (req.file) {
    try {
      const uploaded = await uploadMaterialFile(req.file);
      externalUrl = uploaded.publicUrl;
      objectPath = uploaded.objectPath;
      fileName = req.file.originalname;
      mimeType = req.file.mimetype;
      sizeBytes = req.file.size;
    } catch (error) {
      return res.status(502).json({ error: error.message });
    }
  }

  let resourceMetadata = {};
  if (typeof req.body.metadata === 'string') {
    try {
      const parsedMetadata = JSON.parse(req.body.metadata);
      if (parsedMetadata && typeof parsedMetadata === 'object' && !Array.isArray(parsedMetadata)) {
        resourceMetadata = parsedMetadata;
      }
    } catch {
      return res.status(400).json({ error: 'Los metadatos del recurso no tienen un formato válido.' });
    }
  } else if (req.body.metadata && typeof req.body.metadata === 'object' && !Array.isArray(req.body.metadata)) {
    resourceMetadata = req.body.metadata;
  }

  const max = await pool.query('SELECT COALESCE(MAX(position), -1) AS max FROM content_resources WHERE content_id = $1', [req.params.contentId]);
  const inserted = await pool.query(
    `INSERT INTO content_resources
      (content_id, resource_type, title, description, external_url, storage_object_path, file_name, mime_type, size_bytes, position, metadata)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11::jsonb) RETURNING *`,
    [
      req.params.contentId, resourceType, req.body.title.trim(), String(req.body.description || ''),
      externalUrl, objectPath, fileName, mimeType, sizeBytes,
      positionValue(req.body.position, Number(max.rows[0].max) + 1),
      JSON.stringify(resourceMetadata)
    ]
  );
  res.status(201).json({ resource: inserted.rows[0] });
});

admin.put('/resources/:id', requireCourseScope('id', 'resource'), handleUpload, async (req, res) => {
  const currentResult = await pool.query('SELECT * FROM content_resources WHERE id = $1', [req.params.id]);
  if (currentResult.rowCount === 0) return res.status(404).json({ error: 'Recurso no encontrado.' });
  const current = currentResult.rows[0];
  const title = req.body.title === undefined ? current.title : String(req.body.title).trim();
  if (!title) return res.status(400).json({ error: 'El título es obligatorio.' });

  let externalUrl = current.external_url;
  let objectPath = current.storage_object_path;
  let fileName = current.file_name;
  let mimeType = current.mime_type;
  let sizeBytes = current.size_bytes;
  let uploadedPath = null;

  if (req.file) {
    const detectedType = req.file.mimetype === 'application/pdf' ? 'pdf' : 'image';
    if (detectedType !== current.resource_type) {
      return res.status(400).json({ error: 'El archivo debe conservar el tipo actual del recurso.' });
    }
    if (!isStorageConfigured()) return res.status(503).json({ error: 'El almacenamiento de archivos no está configurado.' });
    try {
      const uploaded = await uploadMaterialFile(req.file);
      externalUrl = uploaded.publicUrl;
      objectPath = uploaded.objectPath;
      uploadedPath = uploaded.objectPath;
      fileName = req.file.originalname;
      mimeType = req.file.mimetype;
      sizeBytes = req.file.size;
    } catch (error) {
      return res.status(502).json({ error: error.message });
    }
  } else if (['link', 'canva', 'video'].includes(current.resource_type) && req.body.externalUrl !== undefined) {
    externalUrl = String(req.body.externalUrl || '').trim();
    if (!isHttpUrl(externalUrl)) return res.status(400).json({ error: 'La URL debe comenzar con http:// o https://.' });
  }

  try {
    const updated = await pool.query(
      `UPDATE content_resources
       SET title = $1, external_url = $2, storage_object_path = $3,
           file_name = $4, mime_type = $5, size_bytes = $6,
           description = $7, position = $8, updated_at = now()
       WHERE id = $9 RETURNING *`,
      [title, externalUrl, objectPath, fileName, mimeType, sizeBytes,
        req.body.description === undefined ? current.description : String(req.body.description),
        positionValue(req.body.position, current.position), req.params.id]
    );
    if (uploadedPath && current.storage_object_path) {
      await deleteMaterialFile(current.storage_object_path).catch(() => {});
    }
    return res.json({ resource: updated.rows[0] });
  } catch (error) {
    if (uploadedPath) await deleteMaterialFile(uploadedPath).catch(() => {});
    throw error;
  }
});

admin.delete('/resources/:id', requireCourseScope('id', 'resource'), async (req, res) => {
  const result = await pool.query('DELETE FROM content_resources WHERE id = $1 RETURNING *', [req.params.id]);
  if (result.rowCount === 0) return res.status(404).json({ error: 'Recurso no encontrado.' });
  await deleteMaterialFile(result.rows[0].storage_object_path).catch(() => {});
  res.json({ message: 'Recurso eliminado.' });
});

router.use('/admin', admin);
export default router;
