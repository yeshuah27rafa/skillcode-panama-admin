// ============================================================
// middleware/auth.js — valida el token JWT enviado en el header
// Authorization: Bearer <token> y adjunta el usuario a req.user
// ============================================================

import jwt from 'jsonwebtoken';
import pool from '../db.js';

const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET) {
  throw new Error('JWT_SECRET es obligatorio. Configura un secreto fuerte en el entorno antes de iniciar la API.');
}

export async function requireAuth(req, res, next) {
  const header = req.headers.authorization;

  if (header === undefined || header.startsWith('Bearer ') === false) {
    res.status(401).json({ error: 'Token no proporcionado.' });
    return;
  }

  const token = header.slice(7);

  let payload;
  try {
    payload = jwt.verify(token, JWT_SECRET);
  } catch (err) {
    res.status(401).json({ error: 'Token inválido o expirado.' });
    return;
  }

  try {
    // Se confirma que la cuenta siga existiendo: si el admin la elimina,
    // el token deja de servir de inmediato (antes duraba hasta 7 días).
    const { rows } = await pool.query('SELECT id, name, email, role FROM users WHERE id = $1', [payload.id]);

    if (rows.length === 0) {
      res.status(401).json({ error: 'Tu cuenta ya no existe. Inicia sesión de nuevo.' });
      return;
    }

    req.user = { ...payload, name: rows[0].name, email: rows[0].email, role: rows[0].role };
    next();
  } catch (err) {
    next(err);
  }
}

export async function requireAdmin(req, res, next) {
  if (req.user === undefined) {
    res.status(403).json({ error: 'No tienes permisos para esta acción.' });
    return;
  }

  const { rows } = await pool.query('SELECT role FROM users WHERE id = $1', [req.user.id]);

  if (rows.length === 0 || rows[0].role !== 'admin') {
    res.status(403).json({ error: 'No tienes permisos para esta acción.' });
    return;
  }

  next();
}

export async function requireCoordinator(req, res, next) {
  if (req.user === undefined) {
    res.status(403).json({ error: 'No tienes permisos para esta acción.' });
    return;
  }

  const { rows } = await pool.query('SELECT role FROM users WHERE id = $1', [req.user.id]);
  if (rows.length === 0 || !['admin', 'coordinator'].includes(rows[0].role)) {
    res.status(403).json({ error: 'Esta sección es exclusiva para coordinación académica.' });
    return;
  }

  next();
}

export { JWT_SECRET };
