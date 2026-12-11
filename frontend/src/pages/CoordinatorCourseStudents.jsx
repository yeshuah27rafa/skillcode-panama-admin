import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api.js';

const PAGE_SIZE = 25;

export default function CoordinatorCourseStudents() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [activeSearch, setActiveSearch] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    api.getCoordinatorCourseStudents(id, {
      search: activeSearch,
      limit: PAGE_SIZE,
      offset: (page - 1) * PAGE_SIZE
    }).then((result) => {
      if (active) setData(result);
    }).catch((err) => {
      if (active) setError(err.message);
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [id, page, activeSearch]);

  function handleSearch(event) {
    event.preventDefault();
    setPage(1);
    setActiveSearch(search.trim());
  }

  const totalPages = data ? Math.max(1, Math.ceil(data.pagination.total / PAGE_SIZE)) : 1;

  return (
    <section className="page-section">
      <div className="container">
        <div className="dash-header">
          <div>
            <span className="eyebrow">SkillCode Panamá · Coordinación</span>
            <h1 className="section-title" style={{ marginBottom: '0.2rem' }}>
              {data?.course?.title || 'Estudiantes del curso'}
            </h1>
            <p className="dash-greeting">Consulta quién está inscrito y revisa su avance individual.</p>
          </div>
          <Link to="/coordinacion" className="btn btn-outline">Volver a coordinación</Link>
        </div>

        {error && <p className="form-error">{error}</p>}
        {loading && !data ? <p className="loading-dots">cargando estudiantes...</p> : null}
        {data && (
          <>
            <div className="dash-grid" style={{ marginBottom: 'var(--sp-4)' }}>
              <article className="enrollment-card">
                <span className="eyebrow">Estudiantes inscritos</span>
                <h2 className="section-title">{data.pagination.total}</h2>
                <p className="dash-greeting">En este curso.</p>
              </article>
              <article className="enrollment-card">
                <span className="eyebrow">Página</span>
                <h2 className="section-title">{page} / {totalPages}</h2>
                <p className="dash-greeting">Listado paginado para facilitar el seguimiento.</p>
              </article>
            </div>

            <form className="admin-toolbar" onSubmit={handleSearch}>
              <input
                className="admin-toolbar__search"
                type="search"
                placeholder="Buscar por nombre o correo..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
              <button className="btn btn-primary btn-sm-like" type="submit">Buscar</button>
              {activeSearch && <button className="btn btn-outline btn-sm-like" type="button" onClick={() => { setSearch(''); setActiveSearch(''); setPage(1); }}>Limpiar</button>}
            </form>

            {loading ? <p className="loading-dots">actualizando listado...</p> : (
              <div className="admin-table">
                {data.students.map((student) => (
                  <article className="admin-row" key={student.enrollment_id}>
                    <div className="admin-row__main" style={{ flex: '1 1 280px' }}>
                      <h3 className="admin-row__title">{student.student_name}</h3>
                      <span className="admin-row__meta">{student.student_email}</span>
                      <div className="progress-label">
                        <span>Avance individual</span>
                        <strong>{student.progress}%</strong>
                      </div>
                      <div className="progress-track">
                        <div className="progress-fill" style={{ width: student.progress + '%' }} />
                      </div>
                    </div>
                    <div className="admin-row__main">
                      <span className={'tag ' + (student.status === 'completado' ? 'tag--brand' : '')}>
                        {student.status === 'completado' ? 'Completado' : 'En curso'}
                      </span>
                      <span className="admin-row__meta">
                        Inscrito: {new Date(student.enrolled_at).toLocaleDateString('es-PA')}
                      </span>
                    </div>
                  </article>
                ))}
                {data.students.length === 0 && (
                  <div className="empty-state">
                    <div className="empty-state__title">Aún no hay estudiantes inscritos</div>
                    <p>{activeSearch ? 'No hay coincidencias para esta búsqueda.' : 'Cuando alguien se inscriba, aparecerá aquí su avance.'}</p>
                  </div>
                )}
              </div>
            )}

            {data.pagination.total > PAGE_SIZE && (
              <div className="admin-row__actions" style={{ justifyContent: 'center', marginTop: 'var(--sp-4)' }}>
                <button type="button" className="btn btn-outline" disabled={page <= 1 || loading} onClick={() => setPage((current) => current - 1)}>Anterior</button>
                <span className="tag">Página {page} de {totalPages}</span>
                <button type="button" className="btn btn-outline" disabled={page >= totalPages || loading} onClick={() => setPage((current) => current + 1)}>Siguiente</button>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
