// ============================================================
// storage.js — subida y borrado de archivos en Supabase Storage.
// Los materiales tipo "file" (PDF/imagen) viven aquí, nunca en
// el disco del servidor (se pierden en cada redeploy/reinicio).
// ============================================================

import { createClient } from '@supabase/supabase-js';
import crypto from 'crypto';
import path from 'path';

/* ------------------------------------------------------------
   LIMPIEZA DE VARIABLES DE ENTORNO
   Los paneles de hosting (Railway, Render...) a veces conservan
   espacios, saltos de línea o comillas al pegar una variable.
   Una clave con un salto de línea oculto produce justo el error
   "JWS Protected Header is invalid", así que se limpia siempre.
------------------------------------------------------------ */
function cleanValue(value) {
  if (value === undefined) {
    return undefined;
  }
  const cleaned = value.replace(/\s+/g, '').replace(/^["']+|["']+$/g, '');
  return cleaned.length === 0 ? undefined : cleaned;
}

const SUPABASE_URL = cleanValue(process.env.SUPABASE_URL)?.replace(/\/+$/, '');
const SUPABASE_SERVICE_ROLE_KEY = cleanValue(process.env.SUPABASE_SECRET_KEY) || cleanValue(process.env.SUPABASE_SERVICE_ROLE_KEY);
const BUCKET = cleanValue(process.env.SUPABASE_BUCKET) || 'materials';

let client = null;
if (SUPABASE_URL !== undefined && SUPABASE_SERVICE_ROLE_KEY !== undefined) {
  client = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
}

export function isStorageConfigured() {
  return client !== null;
}

/* ------------------------------------------------------------
   MENSAJES DE ERROR LEGIBLES
   Se traduce el error técnico de Supabase a algo accionable.
------------------------------------------------------------ */
function explainStorageError(message) {
  const text = String(message || '');

  if (text.includes('JWS') || text.includes('Invalid JWT') || text.includes('signature')) {
    return 'Supabase rechazó la clave del servidor (' + text + '). Revisa SUPABASE_SECRET_KEY (recomendado) o SUPABASE_SERVICE_ROLE_KEY en el hosting: usa la Secret API Key sb_secret_... o la legacy service_role del MISMO proyecto que SUPABASE_URL.';
  }

  if (text.includes('Bucket not found')) {
    return 'No existe el bucket "' + BUCKET + '" en Supabase Storage. Créalo (público) o ajusta SUPABASE_BUCKET.';
  }

  if (text.includes('row-level security') || text.includes('Unauthorized')) {
    return 'Supabase negó el acceso al bucket (' + text + '). Verifica que se esté usando la clave service_role y no la anon.';
  }

  return text;
}

// Prueba rápida de conexión: sirve para el diagnóstico al arrancar y el panel admin
export async function checkStorage() {
  if (client === null) {
    return { configured: false, ok: false, message: 'Faltan SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY.' };
  }

  const { error } = await client.storage.from(BUCKET).list('materials', { limit: 1 });

  if (error) {
    return { configured: true, ok: false, message: explainStorageError(error.message) };
  }

  return { configured: true, ok: true, message: 'Almacenamiento conectado (bucket "' + BUCKET + '").' };
}

/* ------------------------------------------------------------
   SUBIR / BORRAR ARCHIVOS
------------------------------------------------------------ */
export async function uploadMaterialFile(file) {
  if (client === null) {
    throw new Error('El almacenamiento de archivos no está configurado (faltan SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY).');
  }

  const ext = path.extname(file.originalname).toLowerCase();
  const uniqueName = Date.now() + '-' + crypto.randomBytes(8).toString('hex') + ext;
  const objectPath = 'materials/' + uniqueName;

  const { error } = await client.storage
    .from(BUCKET)
    .upload(objectPath, file.buffer, { contentType: file.mimetype, upsert: false });

  if (error) {
    throw new Error('No se pudo subir el archivo: ' + explainStorageError(error.message));
  }

  const { data } = client.storage.from(BUCKET).getPublicUrl(objectPath);

  return { publicUrl: data.publicUrl, objectPath: objectPath };
}

export async function deleteMaterialFile(objectPath) {
  if (client === null || objectPath === null || objectPath === undefined) {
    return;
  }
  await client.storage.from(BUCKET).remove([objectPath]);
}
