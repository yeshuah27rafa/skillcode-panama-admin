// ============================================================
// activity.js — registro general de cambios del sistema.
// Cada acción importante (cursos, materiales, usuarios, sesiones,
// inscripciones) deja una fila en activity_log para que el admin
// pueda revisarla, filtrada por sección.
// ============================================================

import pool from './db.js';

// Secciones válidas del registro (se usan también como filtro en el panel)
export const ACTIVITY_SECTIONS = ['cursos', 'materiales', 'usuarios', 'sesiones', 'inscripciones', 'academica'];

// actor: { id, name, email } o null. Guarda una copia del nombre/correo
// para que el registro siga siendo legible aunque la cuenta se elimine después.
export async function logActivity(actor, section, action, detail) {
  try {
    await pool.query(
      `INSERT INTO activity_log (section, action, detail, actor_id, actor_name, actor_email)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        section,
        action,
        detail || null,
        actor ? actor.id : null,
        actor ? actor.name : null,
        actor ? actor.email : null
      ]
    );
  } catch (err) {
    // El registro nunca debe romper la acción principal del usuario
    console.error('No se pudo registrar la actividad:', err.message);
  }
}
