// ============================================================
// pages/Courses.jsx — catálogo completo con filtros
// ============================================================

import { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import CourseCard from '../components/CourseCard.jsx';

export default function Courses() {
  const [courses, setCourses] = useState([]);
  const [categories, setCategories] = useState([]);
  const [activeCategory, setActiveCategory] = useState('Todas');
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [displayLimit, setDisplayLimit] = useState(3);
  const filtersRef = useRef(null);
  const dragRef = useRef(null);

  function handleHintPointerDown(event) {
    if (!filtersRef.current) return;
    event.preventDefault();
    dragRef.current = { x: event.clientX, scrollLeft: filtersRef.current.scrollLeft, pointerId: event.pointerId };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function handleHintPointerMove(event) {
    if (!dragRef.current || !filtersRef.current) return;
    filtersRef.current.scrollLeft = dragRef.current.scrollLeft - (event.clientX - dragRef.current.x);
  }

  function handleHintPointerEnd(event) {
    if (dragRef.current?.pointerId === event.pointerId) dragRef.current = null;
  }

  useEffect(() => {
    api.getCategories().then((data) => setCategories(data.categories)).catch(() => {});
  }, []);

  useEffect(() => {
    setIsLoading(true);
    api.getCourses(activeCategory)
      .then((data) => { setCourses(data.courses); setDisplayLimit(3); })
      .catch(() => {})
      .finally(() => setIsLoading(false));
  }, [activeCategory]);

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
          <div className="catalog__filters" ref={filtersRef}>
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

          <div className="catalog__scroll-hint" role="group" aria-label="Desliza para ver más categorías" onPointerDown={handleHintPointerDown} onPointerMove={handleHintPointerMove} onPointerUp={handleHintPointerEnd} onPointerCancel={handleHintPointerEnd}>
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
          <p className="loading-dots">cargando catálogo...</p>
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
        {!isLoading && visibleCourses.length > 3 && (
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
