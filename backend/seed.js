// ============================================================
// seed.js — carga manual del catálogo (uso local / desarrollo).
// Ejecutar con: npm run seed
// Es seguro correrlo varias veces: usa INSERT OR IGNORE por slug.
// En producción sin acceso a shell (ej. Render free), esto mismo
// corre automáticamente al arrancar el servidor — ver db.js.
// ============================================================

import db from './db.js';
import { insertCourses } from './seedData.js';

const inserted = insertCourses(db);
console.log('Seed completado: ' + inserted + ' cursos verificados en la base de datos.');
