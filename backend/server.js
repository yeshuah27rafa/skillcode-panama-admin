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

app.use(cors());
app.use(express.json());

app.use('/api/seo', seoRoutes);

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'skillcode-backend' });
});

app.use('/api/auth', authRoutes);
app.use('/api/courses', courseRoutes);
app.use('/api/enrollments', enrollmentRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/academic', academicRoutes);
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
