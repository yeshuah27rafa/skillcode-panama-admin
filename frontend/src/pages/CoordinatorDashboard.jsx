import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';

export default function CoordinatorDashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [courseSearch, setCourseSearch] = useState('');
  const [showAllCourses, setShowAllCourses] = useState(false);
  const [showAllEnrollments, setShowAllEnrollments] = useState(false);

  useEffect(() => {
    api.getCoordinatorOverview()
      .then(setData)
      .catch((err) => setError(err.message));
  }, []);

  const visible = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    if (!q) return data.enrollments;
    return data.enrollments.filter((item) =>
      [item.student_name, item.student_email, item.course_title].some((value) => String(value).toLowerCase().includes(q))
    );
  }, [data, search]);

  const filteredCourses = (data?.courses || []).filter((course) =>
    course.title.toLowerCase().includes(courseSearch.trim().toLowerCase())
  );
  const displayedCourses = showAllCourses ? filteredCourses : filteredCourses.slice(0, 4);
  const displayedEnrollments = search.trim() || showAllEnrollments ? visible : visible.slice(0, 2);

  return (
    <section className="page-section">
      <div className="container">
        <div className="dash-header">
          <div>
            <span className="eyebrow">SkillCode Panamá · Coordinación</span>
            <h1 className="section-title" style={{ marginBottom: '0.2rem' }}>Seguimiento académico</h1>
            <p className="dash-greeting">Una vista general del avance de los estudiantes y los cursos activos.</p>
          </div>
          <Link to="/dashboard" className="btn btn-outline">Mi espacio</Link>
        </div>

        {error && <p className="form-error">{error}</p>}
        {!data ? <p className="loading-dots">cargando seguimiento académico...</p> : (
          <>
            <div className="dash-grid" style={{ marginBottom: 'var(--sp-4)' }}>
              <article className="enrollment-card"><span className="eyebrow">Estudiantes activos</span><h2 className="section-title">{data.stats.students}</h2><p className="dash-greeting">Con al menos una inscripción.</p></article>
              <article className="enrollment-card"><span className="eyebrow">Inscripciones</span><h2 className="section-title">{data.stats.enrollments}</h2><p className="dash-greeting">En todos los cursos.</p></article>
              <article className="enrollment-card"><span className="eyebrow">Cursos completados</span><h2 className="section-title">{data.stats.completed}</h2><p className="dash-greeting">Inscripciones finalizadas.</p></article>
            </div>

            <div className="section-head" style={{ textAlign: 'left', marginBottom: 'var(--sp-3)' }}>
              <span className="eyebrow">Rendimiento por curso</span>
              <h2 className="section-title">Resumen académico</h2>
            </div>
            <div className="admin-toolbar">
              <input
                className="admin-toolbar__search"
                type="search"
                placeholder="Buscar curso por nombre..."
                value={courseSearch}
                onChange={(event) => { setCourseSearch(event.target.value); setShowAllCourses(false); }}
                aria-label="Buscar cursos del resumen académico"
              />
            </div>
            <div className="dash-grid" style={{ marginBottom: 'var(--sp-5)' }}>
              {displayedCourses.map((course) => (
                <article className="enrollment-card" key={course.id}>
                  <h3 className="enrollment-card__title">{course.title}</h3>
                  <p className="enrollment-card__meta">{course.enrollments} estudiantes inscritos</p>
                  <div className="progress-label"><span>Progreso promedio</span><strong>{course.average_progress}%</strong></div>
                  <div className="progress-track"><div className="progress-fill" style={{ width: course.average_progress + '%' }} /></div>
                  <div style={{ marginTop: '1rem' }}>
                    <div className="admin-row__actions">
                      <Link to={'/coordinacion/cursos/' + course.id + '/estudiantes'} className="btn btn-primary">Ver estudiantes</Link>
                      <Link to={'/coordinacion/cursos/' + course.id + '/estructura'} className="btn btn-outline">Gestionar contenido</Link>
                    </div>
                  </div>
                </article>
              ))}
            </div>
            {displayedCourses.length === 0 && (
              <div className="empty-state"><div className="empty-state__title">Sin cursos</div><p>No hay cursos que coincidan con la búsqueda.</p></div>
            )}
            {filteredCourses.length > 4 && (
              <div className="load-more">
                <button type="button" className="btn btn-outline" onClick={() => setShowAllCourses((value) => !value)}>
                  {showAllCourses ? 'Mostrar menos cursos' : 'Ver más cursos (' + (filteredCourses.length - 4) + ')'}
                </button>
              </div>
            )}

            <div className="section-head" style={{ textAlign: 'left', marginBottom: 'var(--sp-3)' }}>
              <span className="eyebrow">Actividad de estudiantes</span>
              <h2 className="section-title">Inscripciones recientes</h2>
            </div>
            <div className="admin-toolbar"><input className="admin-toolbar__search" type="search" placeholder="Buscar estudiante o curso..." value={search} onChange={(event) => setSearch(event.target.value)} /></div>
            <div className="admin-table">
              {displayedEnrollments.map((item) => (
                <article className="admin-row" key={item.enrollment_id}>
                  <div className="admin-row__main">
                    <h3 className="admin-row__title">{item.student_name}</h3>
                    <span className="admin-row__meta">{item.student_email} · {item.course_title}</span>
                    <div className="progress-label"><span>Progreso del curso</span><strong>{item.progress}%</strong></div>
                    <div className="progress-track"><div className="progress-fill" style={{ width: item.progress + '%' }} /></div>
                  </div>
                  <span className="tag">{item.status === 'completado' ? 'Completado' : 'En curso'}</span>
                </article>
              ))}
              {displayedEnrollments.length === 0 && <div className="empty-state"><div className="empty-state__title">Sin resultados</div><p>No hay inscripciones que coincidan con la búsqueda.</p></div>}
            </div>
            {!search.trim() && visible.length > 2 && (
              <div className="load-more">
                <button type="button" className="btn btn-outline" onClick={() => setShowAllEnrollments((value) => !value)}>
                  {showAllEnrollments ? 'Mostrar menos inscripciones' : 'Ver más inscripciones (' + (visible.length - 2) + ')'}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
