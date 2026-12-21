// ============================================================
// routes/admin.js — panel de administración: cursos, materiales,
// usuarios y registro de actividad. Todas las rutas requieren
// sesión + rol admin.
// Los archivos (PDF/imagen) se suben a Supabase Storage, nunca
// al disco del servidor.
// ============================================================

import { Router } from 'express';
import multer from 'multer';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import pool from '../db.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { uploadMaterialFile, deleteMaterialFile, isStorageConfigured, checkStorage } from '../storage.js';
import { logActivity, ACTIVITY_SECTIONS } from '../activity.js';

const router = Router();
router.use(requireAuth, requireAdmin);

const ALLOWED_MIME = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif'
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 }, // 15 MB
  fileFilter: (req, file, cb) => {
    if (ALLOWED_MIME.has(file.mimetype) === false) {
      cb(new Error('Formato no permitido. Usa PDF, PNG, JPG, WEBP o GIF.'));
      return;
    }
    cb(null, true);
  }
});

// Envuelve a multer para devolver errores claros (formato no permitido,
// archivo demasiado grande) en lugar de un 500 genérico
function handleUpload(req, res, next) {
  upload.single('file')(req, res, (err) => {
    if (err) {
      const message = err.code === 'LIMIT_FILE_SIZE' ? 'El archivo supera el máximo de 15 MB.' : err.message;
      res.status(400).json({ error: message });
      return;
    }
    next();
  });
}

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

router.get('/courses', async (req, res) => {
  const result = await pool.query('SELECT * FROM courses ORDER BY id DESC');
  res.json({ courses: result.rows });
});

router.post('/courses', async (req, res) => {
  const { title, category, level, summary, description, durationHours, syllabus, accent, coordinatorId } = req.body;

  if (!title || !category || !level || !summary || !description || !Array.isArray(syllabus)) {
    res.status(400).json({ error: 'Faltan campos obligatorios del curso.' });
    return;
  }
  const normalizedDuration = durationHours === undefined || durationHours === null || durationHours === ''
    ? null
    : Number(durationHours);
  if (normalizedDuration !== null && (!Number.isFinite(normalizedDuration) || normalizedDuration <= 0)) {
    res.status(400).json({ error: 'La duración debe ser un número mayor que cero o quedar vacía.' });
    return;
  }

  const assignedCoordinatorId = coordinatorId ? Number(coordinatorId) : null;
  if (assignedCoordinatorId !== null) {
    const coordinator = await pool.query("SELECT id FROM users WHERE id = $1 AND role = 'coordinator'", [assignedCoordinatorId]);
    if (!Number.isInteger(assignedCoordinatorId) || coordinator.rowCount === 0) {
      res.status(400).json({ error: 'El coordinador seleccionado no es válido.' });
      return;
    }
  }

  let slug = slugify(title);
  const exists = await pool.query('SELECT id FROM courses WHERE slug = $1', [slug]);
  if (exists.rows.length > 0) {
    slug = slug + '-' + crypto.randomBytes(2).toString('hex');
  }

  const inserted = await pool.query(
    `INSERT INTO courses (slug, title, category, level, summary, description, duration_hours, syllabus, accent, coordinator_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
     RETURNING *`,
    [slug, title, category, level, summary, description, normalizedDuration, JSON.stringify(syllabus), accent || 'teal', assignedCoordinatorId]
  );

  await logActivity(req.user, 'cursos', 'Curso creado', '"' + title + '" (' + category + ', ' + level + ')');

  res.status(201).json({ course: inserted.rows[0] });
});

router.put('/courses/:id', async (req, res) => {
  const existingResult = await pool.query('SELECT * FROM courses WHERE id = $1', [req.params.id]);
  const existing = existingResult.rows[0];

  if (existing === undefined) {
    res.status(404).json({ error: 'Curso no encontrado.' });
    return;
  }

  const { title, category, level, summary, description, durationHours, syllabus, accent, coordinatorId } = req.body;
  const normalizedDuration = durationHours === undefined
    ? existing.duration_hours
    : durationHours === null || durationHours === ''
      ? null
      : Number(durationHours);
  if (normalizedDuration !== null && (!Number.isFinite(normalizedDuration) || normalizedDuration <= 0)) {
    res.status(400).json({ error: 'La duración debe ser un número mayor que cero o quedar vacía.' });
    return;
  }
  let assignedCoordinatorId = existing.coordinator_id ?? null;
  if (coordinatorId !== undefined) {
    assignedCoordinatorId = coordinatorId ? Number(coordinatorId) : null;
    if (assignedCoordinatorId !== null) {
      const coordinator = await pool.query("SELECT id FROM users WHERE id = $1 AND role = 'coordinator'", [assignedCoordinatorId]);
      if (!Number.isInteger(assignedCoordinatorId) || coordinator.rowCount === 0) {
        res.status(400).json({ error: 'El coordinador seleccionado no es válido.' });
        return;
      }
    }
  }

  const updated = await pool.query(
    `UPDATE courses SET
       title = $1, category = $2, level = $3, summary = $4, description = $5,
       duration_hours = $6, syllabus = $7, accent = $8, coordinator_id = $9
     WHERE id = $10
     RETURNING *`,
    [
      title ?? existing.title,
      category ?? existing.category,
      level ?? existing.level,
      summary ?? existing.summary,
      description ?? existing.description,
      normalizedDuration,
      Array.isArray(syllabus) ? JSON.stringify(syllabus) : JSON.stringify(existing.syllabus),
      accent ?? existing.accent,
      assignedCoordinatorId,
      req.params.id
    ]
  );

  await logActivity(req.user, 'cursos', 'Curso editado', '"' + updated.rows[0].title + '"');

  res.json({ course: updated.rows[0] });
});

router.delete('/courses/:id', async (req, res) => {
  const client = await pool.connect();
  let materialPaths = [];
  let academicPaths = [];
  let courseTitle = '';

  try {
    await client.query('BEGIN');
    const existing = await client.query(
      'SELECT id, title FROM courses WHERE id = $1 FOR UPDATE',
      [req.params.id]
    );
    if (existing.rowCount === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Curso no encontrado.' });
    }
    courseTitle = existing.rows[0].title;

    const moduleRows = await client.query('SELECT id FROM course_modules WHERE course_id = $1', [req.params.id]);
    const moduleIds = moduleRows.rows.map((row) => row.id);
    const unitRows = moduleIds.length
      ? await client.query('SELECT id FROM course_units WHERE module_id = ANY($1::bigint[])', [moduleIds])
      : { rows: [] };
    const unitIds = unitRows.rows.map((row) => row.id);
    const contentRows = unitIds.length
      ? await client.query('SELECT id FROM course_contents WHERE unit_id = ANY($1::bigint[])', [unitIds])
      : { rows: [] };
    const contentIds = contentRows.rows.map((row) => row.id);

    const materialRows = await client.query(
      "SELECT file_object_path FROM materials WHERE course_id = $1 AND type = 'file'",
      [req.params.id]
    );
    materialPaths = materialRows.rows.map((row) => row.file_object_path).filter(Boolean);

    if (contentIds.length) {
      const resourceRows = await client.query(
        'SELECT storage_object_path FROM content_resources WHERE content_id = ANY($1::bigint[])',
        [contentIds]
      );
      academicPaths = resourceRows.rows.map((row) => row.storage_object_path).filter(Boolean);
      await client.query('DELETE FROM content_resources WHERE content_id = ANY($1::bigint[])', [contentIds]);
      await client.query('DELETE FROM course_contents WHERE id = ANY($1::bigint[])', [contentIds]);
    }
    if (unitIds.length) {
      await client.query('DELETE FROM course_units WHERE id = ANY($1::bigint[])', [unitIds]);
    }
    if (moduleIds.length) {
      await client.query('DELETE FROM course_modules WHERE id = ANY($1::bigint[])', [moduleIds]);
    }

    // Explicit cleanup also supports databases whose legacy foreign keys
    // were created before ON DELETE CASCADE was introduced.
    await client.query('DELETE FROM materials WHERE course_id = $1', [req.params.id]);
    await client.query('DELETE FROM student_course_library WHERE course_id = $1', [req.params.id]);
    await client.query('DELETE FROM enrollments WHERE course_id = $1', [req.params.id]);
    await client.query('DELETE FROM courses WHERE id = $1', [req.params.id]);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('No se pudo eliminar el curso:', error);
    return res.status(500).json({ error: 'No se pudo eliminar el curso. Comprueba sus relaciones académicas e inténtalo nuevamente.' });
  } finally {
    client.release();
  }

  for (const path of [...materialPaths, ...academicPaths]) {
    deleteMaterialFile(path).catch(() => {});
  }
  await logActivity(req.user, 'cursos', 'Curso eliminado', '"' + courseTitle + '" y sus materiales').catch((error) => {
    console.error('No se pudo registrar la eliminación del curso:', error);
  });
  return res.json({ message: 'Curso eliminado correctamente.' });
});

/* ------------------------------------------------------------
   MATERIALES
------------------------------------------------------------ */

router.get('/materials/:courseId', async (req, res) => {
  const result = await pool.query(
    'SELECT * FROM materials WHERE course_id = $1 ORDER BY position, id',
    [req.params.courseId]
  );
  res.json({ materials: result.rows });
});

router.post('/materials', handleUpload, async (req, res) => {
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

  if (type === 'file' && isStorageConfigured() === false) {
    res.status(503).json({ error: 'El almacenamiento de archivos no está configurado en el servidor todavía.' });
    return;
  }

  if (type === 'link' && (!url || url.trim().length === 0)) {
    res.status(400).json({ error: 'Debes indicar un enlace para este tipo de material.' });
    return;
  }

  let filePath = null;
  let fileName = null;
  let fileObjectPath = null;

  if (type === 'file') {
    try {
      const uploadResult = await uploadMaterialFile(req.file);
      filePath = uploadResult.publicUrl;
      fileObjectPath = uploadResult.objectPath;
      fileName = req.file.originalname;
    } catch (err) {
      res.status(502).json({ error: err.message });
      return;
    }
  }

  const maxPositionResult = await pool.query(
    'SELECT MAX(position) AS "maxPos" FROM materials WHERE course_id = $1',
    [courseId]
  );
  const nextPosition = (maxPositionResult.rows[0].maxPos ?? -1) + 1;

  const inserted = await pool.query(
    `INSERT INTO materials (course_id, type, title, body, file_path, file_name, file_object_path, url, position)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     RETURNING *`,
    [courseId, type, title, body || null, filePath, fileName, fileObjectPath, url || null, nextPosition]
  );

  const courseRow = await pool.query('SELECT title FROM courses WHERE id = $1', [courseId]);
  const courseTitle = courseRow.rows.length > 0 ? courseRow.rows[0].title : 'curso #' + courseId;
  await logActivity(req.user, 'materiales', 'Material agregado', '"' + title + '" (' + type + ') en "' + courseTitle + '"');

  res.status(201).json({ material: inserted.rows[0] });
});

router.delete('/materials/:id', async (req, res) => {
  const result = await pool.query('SELECT * FROM materials WHERE id = $1', [req.params.id]);
  const material = result.rows[0];

  if (material === undefined) {
    res.status(404).json({ error: 'Material no encontrado.' });
    return;
  }

  await pool.query('DELETE FROM materials WHERE id = $1', [req.params.id]);

  if (material.type === 'file' && material.file_object_path !== null) {
    deleteMaterialFile(material.file_object_path).catch(() => {});
  }

  const courseRow = await pool.query('SELECT title FROM courses WHERE id = $1', [material.course_id]);
  const courseTitle = courseRow.rows.length > 0 ? courseRow.rows[0].title : 'curso #' + material.course_id;
  await logActivity(req.user, 'materiales', 'Material eliminado', '"' + material.title + '" (' + material.type + ') de "' + courseTitle + '"');

  res.json({ message: 'Material eliminado.' });
});

// Estado del almacenamiento de archivos (para diagnosticar fallos de subida)
router.get('/storage-status', async (req, res) => {
  const status = await checkStorage();
  res.json(status);
});

/* ------------------------------------------------------------
   USUARIOS
   Listar, editar datos/rol, cambiar contraseña y eliminar cuentas.
   Nunca se devuelve password_hash.
------------------------------------------------------------ */

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// La cuenta de ADMIN_EMAIL es la principal: no se puede quitar ni borrar
function isMainAdmin(email) {
  const mainEmail = process.env.ADMIN_EMAIL;
  if (mainEmail === undefined) {
    return false;
  }
  return email.toLowerCase().trim() === mainEmail.toLowerCase().trim();
}

async function countAdmins() {
  const result = await pool.query("SELECT COUNT(*)::int AS total FROM users WHERE role = 'admin'");
  return result.rows[0].total;
}

router.get('/users', async (req, res) => {
  const search = String(req.query.search || '').trim();
  const params = [];
  let whereClause = '';

  if (search.length > 0) {
    params.push('%' + search + '%');
    whereClause = 'WHERE u.name ILIKE $1 OR u.email ILIKE $1';
  }

  const result = await pool.query(
    `SELECT u.id, u.name, u.email, u.goal, u.role, u.created_at,
            COUNT(e.id)::int AS enrollments_count,
            COALESCE(
              ARRAY_AGG(DISTINCT c.title ORDER BY c.title) FILTER (WHERE c.id IS NOT NULL),
              ARRAY[]::text[]
            ) AS enrolled_courses
     FROM users u
     LEFT JOIN enrollments e ON e.user_id = u.id
     LEFT JOIN courses c ON c.id = e.course_id
     ${whereClause}
     GROUP BY u.id
     ORDER BY u.created_at DESC, u.id DESC`,
    params
  );

  res.json({ users: result.rows });
});

router.put('/users/:id', async (req, res) => {
  const targetResult = await pool.query('SELECT * FROM users WHERE id = $1', [req.params.id]);
  const target = targetResult.rows[0];

  if (target === undefined) {
    res.status(404).json({ error: 'Usuario no encontrado.' });
    return;
  }

  const name = req.body.name !== undefined ? String(req.body.name).trim() : target.name;
  const email = req.body.email !== undefined ? String(req.body.email).toLowerCase().trim() : target.email;
  const goal = req.body.goal !== undefined ? String(req.body.goal).trim() : (target.goal || '');
  const role = req.body.role !== undefined ? req.body.role : target.role;

  if (name.length === 0) {
    res.status(400).json({ error: 'El nombre no puede estar vacío.' });
    return;
  }

  if (EMAIL_PATTERN.test(email) === false) {
    res.status(400).json({ error: 'El correo no tiene un formato válido.' });
    return;
  }

  if (['student', 'coordinator', 'admin'].includes(role) === false) {
    res.status(400).json({ error: 'Rol inválido.' });
    return;
  }

  if (isMainAdmin(target.email) && email !== target.email) {
    res.status(400).json({ error: 'Para cambiar el correo de la cuenta principal, primero actualiza ADMIN_EMAIL en el entorno del backend.' });
    return;
  }

  if (email !== target.email) {
    const taken = await pool.query('SELECT id FROM users WHERE email = $1 AND id != $2', [email, target.id]);
    if (taken.rows.length > 0) {
      res.status(409).json({ error: 'Ya existe otra cuenta con ese correo.' });
      return;
    }
  }

  if (role !== target.role && target.role === 'admin') {
    if (target.id === req.user.id) {
      res.status(400).json({ error: 'No puedes quitarte a ti mismo el rol de administrador.' });
      return;
    }
    if (isMainAdmin(target.email)) {
      res.status(400).json({ error: 'La cuenta principal (ADMIN_EMAIL) siempre es administradora.' });
      return;
    }
    if (await countAdmins() <= 1) {
      res.status(400).json({ error: 'Debe quedar al menos un administrador.' });
      return;
    }
  }

  // Se arma la lista de cambios para dejarla en el registro de actividad
  const changes = [];
  if (name !== target.name) changes.push('nombre: ' + target.name + ' → ' + name);
  if (email !== target.email) changes.push('correo: ' + target.email + ' → ' + email);
  if (goal !== (target.goal || '')) changes.push('objetivo actualizado');
  if (role !== target.role) changes.push('rol: ' + target.role + ' → ' + role);

  const updated = await pool.query(
    `UPDATE users SET name = $1, email = $2, goal = $3, role = $4
     WHERE id = $5
     RETURNING id, name, email, goal, role, created_at`,
    [name, email, goal.length > 0 ? goal : null, role, target.id]
  );

  if (changes.length > 0) {
    await logActivity(req.user, 'usuarios', 'Usuario editado', target.email + ' — ' + changes.join('; '));
  }

  res.json({ user: updated.rows[0] });
});

router.put('/users/:id/password', async (req, res) => {
  const password = req.body.password;

  if (typeof password !== 'string' || password.length < 6) {
    res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres.' });
    return;
  }

  const targetResult = await pool.query('SELECT id, name, email FROM users WHERE id = $1', [req.params.id]);
  const target = targetResult.rows[0];

  if (target === undefined) {
    res.status(404).json({ error: 'Usuario no encontrado.' });
    return;
  }

  const passwordHash = bcrypt.hashSync(password, 10);
  await pool.query('UPDATE users SET password_hash = $1 WHERE id = $2', [passwordHash, target.id]);

  // La contraseña nunca se guarda en el registro, solo el hecho de que cambió
  await logActivity(req.user, 'usuarios', 'Contraseña cambiada', 'Cuenta ' + target.email);

  res.json({ message: 'Contraseña actualizada.' });
});

router.delete('/users/:id', async (req, res) => {
  const targetResult = await pool.query('SELECT id, name, email, role FROM users WHERE id = $1', [req.params.id]);
  const target = targetResult.rows[0];

  if (target === undefined) {
    res.status(404).json({ error: 'Usuario no encontrado.' });
    return;
  }

  if (target.id === req.user.id) {
    res.status(400).json({ error: 'No puedes eliminar tu propia cuenta desde el panel.' });
    return;
  }

  if (isMainAdmin(target.email)) {
    res.status(400).json({ error: 'La cuenta principal (ADMIN_EMAIL) no se puede eliminar.' });
    return;
  }

  if (target.role === 'admin' && await countAdmins() <= 1) {
    res.status(400).json({ error: 'Debe quedar al menos un administrador.' });
    return;
  }

  // Las inscripciones se borran solas (ON DELETE CASCADE)
  await pool.query('DELETE FROM users WHERE id = $1', [target.id]);

  await logActivity(req.user, 'usuarios', 'Usuario eliminado', target.name + ' (' + target.email + ')');

  res.json({ message: 'Usuario eliminado.' });
});

/* ------------------------------------------------------------
   REGISTRO DE ACTIVIDAD
   Filtrable por sección y paginado con limit/offset.
------------------------------------------------------------ */

router.get('/activity', async (req, res) => {
  const section = String(req.query.section || 'todas');
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 30, 1), 100);
  const offset = Math.max(parseInt(req.query.offset, 10) || 0, 0);

  const params = [];
  let whereClause = '';

  if (section !== 'todas') {
    if (ACTIVITY_SECTIONS.includes(section) === false) {
      res.status(400).json({ error: 'Sección inválida.' });
      return;
    }
    params.push(section);
    whereClause = 'WHERE section = $1';
  }

  const entries = await pool.query(
    `SELECT id, section, action, detail, actor_name, actor_email, created_at
     FROM activity_log
     ${whereClause}
     ORDER BY created_at DESC, id DESC
     LIMIT ${limit} OFFSET ${offset}`,
    params
  );

  // Conteo por sección: alimenta los contadores de los filtros
  const countsResult = await pool.query('SELECT section, COUNT(*)::int AS total FROM activity_log GROUP BY section');
  const counts = {};
  let grandTotal = 0;
  for (const row of countsResult.rows) {
    counts[row.section] = row.total;
    grandTotal = grandTotal + row.total;
  }
  counts.todas = grandTotal;

  res.json({ entries: entries.rows, counts: counts, sections: ACTIVITY_SECTIONS });
});

export default router;
