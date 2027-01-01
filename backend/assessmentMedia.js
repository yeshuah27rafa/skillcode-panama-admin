import multer from 'multer';
import { uploadMaterialFile, deleteMaterialFile } from './storage.js';

const max = 15 * 1024 * 1024;
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: max, files: 15, fields: 1, fieldSize: 128 * 1024, parts: 17 },
}).fields(Array.from({ length: 15 }, (_, i) => ({ name: 'file' + i, maxCount: 1 })));

export function receiveQuestions(req, res, next) {
  if (!req.is('multipart/form-data')) return next();
  if (req.user.role !== 'admin')
    return res.status(403).json({ error: 'Solo administración puede subir archivos.' });
  const length = Number(req.headers['content-length']);
  if (!Number.isFinite(length) || length > max + 160 * 1024)
    return res.status(413).json({ error: 'Adjunta hasta 15 MB en total.' });
  upload(req, res, (error) => {
    if (!error) {
      try {
        const data = JSON.parse(req.body.payload);
        if (
          Array.isArray(data?.questions) &&
          Object.keys(req.files).every((k) => Number(k.slice(4)) < data.questions.length) &&
          Object.values(req.files).reduce((sum, [f]) => sum + f.size, 0) <= max
        ) {
          req.body = data;
          return next();
        }
      } catch {}
    }
    return res
      .status(400)
      .json({ error: 'Revisa los archivos. Se admite uno por pregunta y 15 MB en total.' });
  });
}

function detect(file) {
  const b = file.buffer;
  const starts = (hex) => b.subarray(0, hex.length / 2).equals(Buffer.from(hex, 'hex'));
  if (starts('255044462d') && file.mimetype === 'application/pdf') return 'pdf';
  if (starts('89504e470d0a1a0a') && file.mimetype === 'image/png') return 'png';
  if (starts('ffd8ff') && file.mimetype === 'image/jpeg') return 'jpg';
  if ((starts('474946383961') || starts('474946383761')) && file.mimetype === 'image/gif') return 'gif';
  if (starts('52494646') && b.toString('ascii', 8, 12) === 'WEBP' && file.mimetype === 'image/webp')
    return 'webp';
  return null;
}

export function validLink(url) {
  if (typeof url !== 'string' || url.length > 2048 || !/^https?:\/\//i.test(url)) return false;
  try {
    const u = new URL(url);
    return !u.username && !u.password && Boolean(u.hostname);
  } catch {
    return false;
  }
}

export function validResponse(v) {
  if (typeof v === 'string') return v.trim().length > 0 && v.length <= 3000;
  if (
    !v ||
    typeof v !== 'object' ||
    Object.keys(v).some((k) => !['text', 'link', 'drawing', 'ratio'].includes(k))
  )
    return false;
  const { text = '', link = '', drawing = [] } = v;
  if (
    (v.ratio !== undefined && (!link || !Number.isFinite(v.ratio) || v.ratio < 0.2 || v.ratio > 5)) ||
    typeof text !== 'string' ||
    text.length > 3000 ||
    typeof link !== 'string' ||
    (link && !validLink(link)) ||
    !Array.isArray(drawing) ||
    drawing.length > 180 ||
    (!text.trim() && !link && !drawing.length)
  )
    return false;
  let points = 0;
  return drawing.every(
    (stroke) =>
      Array.isArray(stroke) &&
      stroke.length > 0 &&
      (points += stroke.length) <= 3500 &&
      stroke.every(
        (p) =>
          Array.isArray(p) &&
          p.length === 2 &&
          p.every((n, i) => Number.isInteger(n) && n >= 0 && n <= (i ? 360 : 640)),
      ),
  );
}

export async function attachFiles(files, prompts, paths) {
  const entries = Object.entries(files || {});
  if (entries.some(([, [f]]) => !detect(f))) return false;
  for (const [field, [file]] of entries) {
    const ext = detect(file);
    const saved = await uploadMaterialFile({ ...file, originalname: 'pregunta.' + ext });
    paths.push(saved.objectPath);
    prompts[Number(field.slice(4))].file = {
      type: ext === 'pdf' ? 'pdf' : 'image',
      url: saved.publicUrl,
    };
  }
  return true;
}

export async function cleanUploads(paths) {
  await Promise.allSettled(paths.map((p) => deleteMaterialFile(p)));
}
