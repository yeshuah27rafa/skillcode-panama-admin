import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { api } from '../api.js';

const SITE_URL = 'https://skillcodepanama.vercel.app';

const PAGE_META = {
  '/': ['SkillCode Panamá — Del aprendizaje a tu primer proyecto', 'Cursos prácticos de programación, matemáticas y habilidades tecnológicas para aprender a tu ritmo.'],
  '/cursos': ['Catálogo de cursos | SkillCode Panamá', 'Explora cursos de programación, matemáticas y habilidades tecnológicas en SkillCode Panamá.'],
  '/como-funciona': ['Cómo funciona | SkillCode Panamá', 'Conoce cómo elegir un curso, aprender a tu ritmo y recibir seguimiento en SkillCode Panamá.'],
  '/sobre-mi': ['Sobre mí | SkillCode Panamá', 'Conoce el origen y propósito de SkillCode Panamá.'],
  '/privacidad': ['Aviso de privacidad | SkillCode Panamá', 'Conoce qué información utiliza SkillCode Panamá y cómo se gestiona.'],
  '/ingresar': ['Iniciar sesión | SkillCode Panamá', 'Accede a tu cuenta de SkillCode Panamá.'],
  '/registro': ['Crear cuenta | SkillCode Panamá', 'Crea tu cuenta para guardar cursos y dar seguimiento a tu aprendizaje.']
};

function setMeta(selector, key, value) {
  let element = document.head.querySelector(selector);
  if (!element) {
    element = document.createElement('meta');
    element.setAttribute(key, selector.match(/\[(?:name|property)="([^"]+)"\]/)[1]);
    document.head.appendChild(element);
  }
  element.setAttribute('content', value);
}

export default function PageMeta() {
  const location = useLocation();

  useEffect(() => {
    let cancelled = false;
    const path = location.pathname;
    const isCourse = /^\/cursos\/[^/]+$/.test(path);
    const isPrivate = ['/dashboard', '/biblioteca', '/admin', '/coordinacion', '/ingresar', '/registro']
      .some((prefix) => path === prefix || path.startsWith(prefix + '/'));
    const fallback = PAGE_META[path] || [
      'SkillCode Panamá — Del aprendizaje a tu primer proyecto',
      'Cursos y recursos de aprendizaje en SkillCode Panamá.'
    ];

    function apply(title, description) {
      if (cancelled) return;
      document.title = title;
      setMeta('meta[name="description"]', 'name', description);
      setMeta('meta[property="og:title"]', 'property', title);
      setMeta('meta[property="og:description"]', 'property', description);
      const canonicalUrl = SITE_URL + path;
      setMeta('meta[property="og:url"]', 'property', canonicalUrl);
      let canonical = document.head.querySelector('link[rel="canonical"]');
      if (!canonical) {
        canonical = document.createElement('link');
        canonical.rel = 'canonical';
        document.head.appendChild(canonical);
      }
      canonical.href = canonicalUrl;

      let robots = document.head.querySelector('meta[name="robots"]');
      if (isPrivate || (!PAGE_META[path] && !isCourse)) {
        if (!robots) {
          robots = document.createElement('meta');
          robots.name = 'robots';
          document.head.appendChild(robots);
        }
        robots.content = 'noindex, nofollow';
      } else if (robots) {
        robots.remove();
      }
    }

    apply(fallback[0], fallback[1]);

    if (isCourse) {
      const slug = decodeURIComponent(path.slice('/cursos/'.length));
      api.getCourse(slug)
        .then(({ course }) => apply(
          course.title + ' | SkillCode Panamá',
          (course.summary || course.description || 'Consulta el contenido de este curso en SkillCode Panamá.').slice(0, 160)
        ))
        .catch(() => {
          if (cancelled) return;
          apply('Curso no encontrado | SkillCode Panamá', 'El curso que buscas no está disponible en SkillCode Panamá.');
          let robots = document.head.querySelector('meta[name="robots"]');
          if (!robots) {
            robots = document.createElement('meta');
            robots.name = 'robots';
            document.head.appendChild(robots);
          }
          robots.content = 'noindex, nofollow';
        });
    }

    return () => { cancelled = true; };
  }, [location.pathname]);

  return null;
}
