// ============================================================
// server.js — punto de entrada de la API de SkillCode Panama
// ============================================================

import 'dotenv/config';

import express from 'express';
import cors from 'cors';

import authRoutes from './routes/auth.js';
import courseRoutes from './routes/courses.js';
import enrollmentRoutes from './routes/enrollments.js';
import adminRoutes from './routes/admin.js';
import assessmentRoutes from './routes/assessments.js';
import academicRoutes from './routes/academic.js';
import studentRoutes from './routes/student.js';
import coordinatorRoutes from './routes/coordinator.js';
import seoRoutes from './routes/seo.js';
import { checkStorage } from './storage.js';

// Asegura que las migraciones académicas estén aplicadas antes de servir rutas.
// Esto también cubre Render Production, cuyo start command es `node server.js`.
await import('./migrate.js');

const app = express();
const PORT = process.env.PORT || 4000;
const allowedOrigins = new Set([
  'https://skillcodepanama.vercel.app',
  'https://skillcode-panama-admin.vercel.app',
  'http://localhost:5173',
  ...(process.env.CORS_ORIGINS || '').split(',').map((origin) => origin.trim()).filter(Boolean)
]);

app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  if (process.env.NODE_ENV === 'production') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
});

app.use(cors({
  origin(origin, callback) {
    const isVercelPreview = typeof origin === 'string' &&
      origin.startsWith('https://skillcode-panama-admin-') && origin.endsWith('-yeshuah.vercel.app');
    if (!origin || allowedOrigins.has(origin) || isVercelPreview) {
      callback(null, true);
      return;
    }
    callback(new Error('Origen no permitido por CORS.'));
  }
}));
app.use(express.json({ limit: '1mb' }));

app.use('/api/seo', seoRoutes);

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'skillcode-backend' });
});

app.use('/api/auth', authRoutes);
app.use('/api/courses', courseRoutes);
app.use('/api/enrollments', enrollmentRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/academic', academicRoutes);
app.use('/api/assessments', assessmentRoutes);
app.use('/api/student', studentRoutes);
app.use('/api/coordinator', coordinatorRoutes);

app.use((req, res) => {
  res.status(404).json({ error: 'Ruta no encontrada.' });
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Error interno del servidor.' });
});

app.listen(PORT, () => {
  console.log('SkillCode API escuchando en http://localhost:' + PORT);

  checkStorage()
    .then((status) => {
      console.log('Storage: ' + (status.ok ? 'OK' : 'PROBLEMA') + ' — ' + status.message);
    })
    .catch((err) => {
      console.log('Storage: no se pudo verificar — ' + err.message);
    });
});
