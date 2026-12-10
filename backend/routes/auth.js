// ============================================================
// routes/auth.js — registro, login y perfil del usuario actual
// ============================================================

import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import db from '../db.js';
import { requireAuth, JWT_SECRET } from '../middleware/auth.js';

const router = Router();

function signToken(user) {
  return jwt.sign({ id: user.id, name: user.name, email: user.email, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
}

function publicUser(user) {
  return { id: user.id, name: user.name, email: user.email, goal: user.goal, role: user.role };
}

router.post('/register', (req, res) => {
  const { name, email, password, goal } = req.body;

  if (name === undefined || email === undefined || password === undefined) {
    res.status(400).json({ error: 'Nombre, correo y contraseña son obligatorios.' });
    return;
  }

  if (String(password).length < 6) {
    res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres.' });
    return;
  }

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email.toLowerCase().trim());
  if (existing !== undefined) {
    res.status(409).json({ error: 'Ya existe una cuenta con ese correo.' });
    return;
  }

  const passwordHash = bcrypt.hashSync(password, 10);
  const normalizedEmail = email.toLowerCase().trim();
  const adminEmail = process.env.ADMIN_EMAIL;
  const role = (adminEmail !== undefined && normalizedEmail === adminEmail.toLowerCase().trim()) ? 'admin' : 'student';

  const result = db.prepare(`
    INSERT INTO users (name, email, password_hash, goal, role)
    VALUES (?, ?, ?, ?, ?)
  `).run(name.trim(), normalizedEmail, passwordHash, goal || null, role);

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(result.lastInsertRowid);
  const token = signToken(user);

  res.status(201).json({ token: token, user: publicUser(user) });
});

router.post('/login', (req, res) => {
  const { email, password } = req.body;

  if (email === undefined || password === undefined) {
    res.status(400).json({ error: 'Correo y contraseña son obligatorios.' });
    return;
  }

  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email.toLowerCase().trim());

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
  res.json({ token: token, user: publicUser(user) });
});

router.get('/me', requireAuth, (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);

  if (user === undefined) {
    res.status(404).json({ error: 'Usuario no encontrado.' });
    return;
  }

  res.json({ user: publicUser(user) });
});

export default router;
