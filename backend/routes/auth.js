// ============================================================
// routes/auth.js — registro, login y perfil del usuario actual
// ============================================================

import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import pool from '../db.js';
import { requireAuth, JWT_SECRET } from '../middleware/auth.js';
import { logActivity } from '../activity.js';

const router = Router();
const PRIVACY_NOTICE_VERSION = '2026-12-21';

// Límite básico de intentos fallidos por IP y endpoint.
// En el servicio actual de una sola instancia evita fuerza bruta casual;
// para varias instancias debe complementarse con un rate limiter compartido.
const authAttemptBuckets = new Map();
const AUTH_ATTEMPT_WINDOW_MS = 15 * 60 * 1000;
const AUTH_ATTEMPT_LIMIT = 10;
let authRequestCount = 0;

function rateLimitAuth(req, res, next) {
  const now = Date.now();
  const key = (req.ip || req.socket.remoteAddress || 'unknown') + ':' + req.path;
  const bucket = authAttemptBuckets.get(key);

  if (bucket && bucket.resetAt > now && bucket.count >= AUTH_ATTEMPT_LIMIT) {
    res.setHeader('Retry-After', String(Math.ceil((bucket.resetAt - now) / 1000)));
    return res.status(429).json({ error: 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.' });
  }

  res.once('finish', () => {
    if (![400, 401, 409].includes(res.statusCode)) {
      if (res.statusCode < 400) authAttemptBuckets.delete(key);
      return;
    }

    const finishedAt = Date.now();
    const current = authAttemptBuckets.get(key);
    const nextBucket = !current || current.resetAt <= finishedAt
      ? { count: 1, resetAt: finishedAt + AUTH_ATTEMPT_WINDOW_MS }
      : { count: current.count + 1, resetAt: current.resetAt };

    authAttemptBuckets.delete(key);
    authAttemptBuckets.set(key, nextBucket);
    authRequestCount += 1;

    if (authRequestCount % 100 === 0) {
      for (const [attemptKey, attempt] of authAttemptBuckets) {
        if (attempt.resetAt <= finishedAt) authAttemptBuckets.delete(attemptKey);
      }
    }
    while (authAttemptBuckets.size > 10000) {
      authAttemptBuckets.delete(authAttemptBuckets.keys().next().value);
    }
  });

  next();
}

function signToken(user) {
  return jwt.sign({ id: user.id, name: user.name, email: user.email, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
}

function publicUser(user) {
  return { id: user.id, name: user.name, email: user.email, goal: user.goal, role: user.role };
}

router.post('/register', rateLimitAuth, async (req, res) => {
  const { name, email, password, goal, privacyConsent } = req.body;

  if (name === undefined || email === undefined || password === undefined) {
    res.status(400).json({ error: 'Nombre, correo y contraseña son obligatorios.' });
    return;
  }

  if (String(password).length < 6) {
    res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres.' });
    return;
  }

  if (privacyConsent !== true) {
    res.status(400).json({ error: 'Debes aceptar el aviso de privacidad para crear tu cuenta.' });
    return;
  }

  const normalizedEmail = email.toLowerCase().trim();

  const existing = await pool.query('SELECT id FROM users WHERE email = $1', [normalizedEmail]);
  if (existing.rows.length > 0) {
    res.status(409).json({ error: 'Ya existe una cuenta con ese correo.' });
    return;
  }

  const passwordHash = bcrypt.hashSync(password, 10);
  const adminEmail = process.env.ADMIN_EMAIL;
  const role = (adminEmail !== undefined && normalizedEmail === adminEmail.toLowerCase().trim()) ? 'admin' : 'student';

  const inserted = await pool.query(
    `INSERT INTO users
       (name, email, password_hash, goal, role, privacy_notice_version, privacy_consent_at)
     VALUES ($1, $2, $3, $4, $5, $6, now())
     RETURNING *`,
    [name.trim(), normalizedEmail, passwordHash, goal || null, role, PRIVACY_NOTICE_VERSION]
  );

  const user = inserted.rows[0];
  const token = signToken(user);

  await logActivity(user, 'sesiones', 'Cuenta creada', user.name + ' (' + user.email + ') se registró como ' + user.role);

  res.status(201).json({ token: token, user: publicUser(user) });
});

router.post('/login', rateLimitAuth, async (req, res) => {
  const { email, password } = req.body;

  if (email === undefined || password === undefined) {
    res.status(400).json({ error: 'Correo y contraseña son obligatorios.' });
    return;
  }

  const result = await pool.query('SELECT * FROM users WHERE email = $1', [email.toLowerCase().trim()]);
  const user = result.rows[0];

  if (user === undefined) {
    res.status(401).json({ error: 'Credenciales inválidas.' });
    return;
  }

  const passwordMatches = bcrypt.compareSync(password, user.password_hash);
  if (passwordMatches === false) {
    res.status(401).json({ error: 'Credenciales inválidas.' });
    return;
  }

  const token = signToken(user);

  await logActivity(user, 'sesiones', 'Inicio de sesión', user.email + ' (' + user.role + ')');

  res.json({ token: token, user: publicUser(user) });
});

router.get('/me', requireAuth, async (req, res) => {
  const result = await pool.query('SELECT * FROM users WHERE id = $1', [req.user.id]);
  const user = result.rows[0];

  if (user === undefined) {
    res.status(404).json({ error: 'Usuario no encontrado.' });
    return;
  }

  res.json({ user: publicUser(user) });
});

export default router;
