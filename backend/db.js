// ============================================================
// db.js — conexión a SQLite y definición de esquema.
// Se usa better-sqlite3: síncrono, simple y suficiente para
// el volumen de datos de una academia en etapa inicial.
// ============================================================

import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(__dirname, 'data');
const dbPath = path.join(dataDir, 'skillcode.db');

fs.mkdirSync(dataDir, { recursive: true });

const db = new Database(dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    goal TEXT,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS courses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    category TEXT NOT NULL,
    level TEXT NOT NULL,
    summary TEXT NOT NULL,
    description TEXT NOT NULL,
    duration_hours INTEGER NOT NULL,
    syllabus TEXT NOT NULL,
    accent TEXT NOT NULL DEFAULT 'teal',
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS enrollments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    progress INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'activo',
    enrolled_at TEXT DEFAULT (datetime('now')),
    UNIQUE(user_id, course_id)
  );

  CREATE TABLE IF NOT EXISTS materials (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    type TEXT NOT NULL,           -- 'text' | 'file' | 'link'
    title TEXT NOT NULL,
    body TEXT,                    -- contenido de la lección (type = 'text')
    file_path TEXT,               -- ruta pública bajo /uploads (type = 'file')
    file_name TEXT,               -- nombre original del archivo (type = 'file')
    url TEXT,                     -- destino externo (type = 'link')
    position INTEGER NOT NULL DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now'))
  );
`);

// Migración segura: agrega la columna 'role' si la base ya existía
// de una versión anterior sin panel de administración.
const userColumns = db.prepare("PRAGMA table_info(users)").all();
const hasRoleColumn = userColumns.some((column) => column.name === 'role');
if (hasRoleColumn === false) {
  db.exec("ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'student'");
}

// Promueve a admin la cuenta cuyo correo coincide con ADMIN_EMAIL,
// por si el registro ocurrió antes de definir esa variable.
const adminEmail = process.env.ADMIN_EMAIL;
if (adminEmail !== undefined) {
  db.prepare("UPDATE users SET role = 'admin' WHERE email = ? AND role != 'admin'")
    .run(adminEmail.toLowerCase().trim());
}

// Auto-seed: en hosting sin shell ni disco persistente (ej. Render free),
// el archivo .db se recrea vacío en cada arranque. Esto asegura que el
// catálogo siempre esté disponible sin intervención manual.
const courseCount = db.prepare('SELECT COUNT(*) AS total FROM courses').get().total;
if (courseCount === 0) {
  const { insertCourses } = await import('./seedData.js');
  const inserted = insertCourses(db);
  console.log('Auto-seed: ' + inserted + ' cursos cargados al arrancar.');
}

export default db;
