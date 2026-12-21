// ============================================================
// pages/Courses.jsx — catálogo completo con filtros
// ============================================================

import { useEffect, useState } from 'react';
import { api } from '../api.js';
import CourseCard from '../components/CourseCard.jsx';

export default function Courses() {
  const [courses, setCourses] = useState([]);
  const [categories, setCategories] = useState([]);
  const [activeCategory, setActiveCategory] = useState('Todas');
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [reloadCount, setReloadCount] = useState(0);
  const [displayLimit, setDisplayLimit] = useState(3);
  useEffect(() => {
    api.getCategories().then((data) => setCategories(data.categories)).catch(() => {});
  }, []);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    setLoadError('');
    api.getCourses(activeCategory)
      .then((data) => { if (!cancelled) { setCourses(data.courses); setDisplayLimit(3); } })
      .catch(() => { if (!cancelled) setLoadError('No pudimos conectar con el catálogo. Revisa tu conexión e inténtalo nuevamente.'); })
      .finally(() => { if (!cancelled) setIsLoading(false); });
    return () => { cancelled = true; };
  }, [activeCategory, reloadCount]);

  const visibleCourses = courses.filter((course) =>
    (course.title || '').toLowerCase().includes(search.toLowerCase()) ||
    (course.summary || '').toLowerCase().includes(search.toLowerCase())
  );
  const displayedCourses = visibleCourses.slice(0, displayLimit);

  return (
    <section className="page-section">
      <div className="container">
        <div className="section-head">
          <span className="eyebrow">Catálogo</span>
          <h2 className="section-title">Todos los cursos</h2>
          <p className="section-desc">Elige un área y empieza a tu ritmo. Puedes inscribirte en más de un curso a la vez.</p>
        </div>

        <div className="catalog__toolbar">
          <div className="catalog__filters">
            <button
              type="button"
              className={'filter-chip' + (activeCategory === 'Todas' ? ' is-active' : '')}
              onClick={() => setActiveCategory('Todas')}
            >
              Todas
            </button>
            {categories.map((category) => (
              <button
                key={category}
                type="button"
                className={'filter-chip' + (activeCategory === category ? ' is-active' : '')}
                onClick={() => setActiveCategory(category)}
              >
                {category}
              </button>
            ))}
          </div>

          <div className="catalog__scroll-hint" role="group" aria-label="Desliza para ver más categorías">
            <span>desliza para ver más</span><span className="catalog__scroll-hint-arrow" aria-hidden="true">››</span>
          </div>

          <input
            type="search"
            className="catalog__search"
            placeholder="Buscar un curso..."
            value={search}
            onChange={(event) => { setSearch(event.target.value); setDisplayLimit(3); }}
          />
        </div>


        {isLoading ? (
          <p className="loading-dots" role="status">Cargando catálogo...</p>
        ) : loadError ? (
          <div className="empty-state">
            <div className="empty-state__title">No se pudo cargar el catálogo</div>
            <p>{loadError}</p>
            <button type="button" className="btn btn-outline" onClick={() => setReloadCount((count) => count + 1)}>Reintentar</button>
          </div>
        ) : visibleCourses.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state__title">Sin resultados</div>
            <p>No encontramos cursos que coincidan con tu búsqueda.</p>
          </div>
        ) : (
          <div className="course-grid">
            {displayedCourses.map((course) => <CourseCard key={course.id} course={course} />)}
          </div>
        )}
        {!isLoading && !loadError && visibleCourses.length > 3 && (
          <div className="catalog__load-more">
            <div className="catalog__load-more-actions">
              {displayLimit < visibleCourses.length && (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setDisplayLimit((limit) => Math.min(limit + 3, visibleCourses.length))}
                >
                  Ver más cursos
                </button>
              )}
              {displayLimit > 3 && (
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setDisplayLimit((limit) => Math.max(3, limit - 3))}
                >
                  Ver menos cursos
                </button>
              )}
            </div>
            <span>{Math.min(displayLimit, visibleCourses.length)} de {visibleCourses.length} cursos</span>
          </div>
        )}
      </div>
    </section>
  );
}
