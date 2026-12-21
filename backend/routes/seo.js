import { Router } from 'express';
import pool from '../db.js';

const router = Router();
const SITE_URL = (process.env.PUBLIC_SITE_URL || 'https://skillcodepanama.vercel.app').replace(/\/+$/, '');

function escapeXml(value) {
  return String(value).replace(/[<>&'"]/g, (character) => ({
    '<': '&lt;',
    '>': '&gt;',
    '&': '&amp;',
    "'": '&apos;',
    '"': '&quot;'
  })[character]);
}

router.get('/sitemap.xml', async (req, res, next) => {
  try {
    const { rows } = await pool.query('SELECT slug, created_at FROM courses ORDER BY id');
    const staticPaths = ['/', '/cursos', '/como-funciona', '/sobre-mi'];
    const urls = staticPaths.map((path) => `  <url><loc>${escapeXml(SITE_URL + path)}</loc></url>`);

    for (const course of rows) {
      const lastmod = course.created_at ? new Date(course.created_at).toISOString() : null;
      urls.push(
        '  <url><loc>' + escapeXml(SITE_URL + '/cursos/' + encodeURIComponent(course.slug)) + '</loc>' +
        (lastmod ? '<lastmod>' + lastmod.slice(0, 10) + '</lastmod>' : '') +
        '</url>'
      );
    }

    res
      .status(200)
      .type('application/xml')
      .set('Cache-Control', 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400')
      .send('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls.join('\n') + '\n</urlset>');
  } catch (error) {
    next(error);
  }
});

export default router;
