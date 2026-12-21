// ============================================================
// pages/admin/AdminCourses.jsx — listado y acciones de cursos
// ============================================================

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api.js';
import AdminTabs from '../../components/AdminTabs.jsx';

export default function AdminCourses() {
  const [courses, setCourses] = useState(null);
  const [error, setError] = useState('');
  const [deletingId, setDeletingId] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);

  function loadCourses() {
    api.adminGetCourses().then((data) => setCourses(data.courses)).catch((err) => setError(err.message));
  }

  useEffect(() => { loadCourses(); }, []);

  async function handleDelete(course) {
    setPendingDelete(course);
    setError('');
    try {
      await api.adminDeleteCourse(course.id);
      setCourses((current) => current.filter((item) => item.id !== course.id));
    } catch (err) {
      setError(err.message);
    } finally {
      setDeletingId(null);
    }
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    const course = pendingDelete;
    setDeletingId(course.id);
    setError('');
    try {
      await api.adminDeleteCourse(course.id);
      setCourses((current) => current.filter((item) => item.id !== course.id));
      setPendingDelete(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <section className="page-section">
      <div className="container">
        <AdminTabs />
        <div className="dash-header">
          <div>
            <span className="eyebrow">Panel admin</span>
            <h1 className="section-title" style={{ marginBottom: '0.2rem' }}>Cursos</h1>
            <p className="dash-greeting">Crea, edita y gestiona el material de cada curso.</p>
          </div>
          <Link to="/admin/cursos/nuevo" className="btn btn-primary">+ Nuevo curso</Link>
        </div>

        {error !== '' && <p className="form-error">{error}</p>}
        {pendingDelete && (
          <div className="academic-confirm-modal" role="presentation" onMouseDown={(event) => {
            if (event.target === event.currentTarget && deletingId === null) setPendingDelete(null);
          }}>
            <div className="academic-confirm-modal__dialog" role="alertdialog" aria-modal="true" aria-labelledby="course-delete-title">
              <h2 id="course-delete-title">Confirmar eliminación</h2>
              <p>¿Deseas eliminar «{pendingDelete.title}»? También se eliminarán sus contenidos y materiales. Esta acción no se puede deshacer.</p>
              <div className="academic-confirm-modal__actions">
                <button type="button" className="btn btn-outline" onClick={() => setPendingDelete(null)} disabled={deletingId !== null}>Cancelar</button>
                <button type="button" className="btn btn-primary btn-danger" onClick={confirmDelete} disabled={deletingId !== null}>{deletingId !== null ? 'Eliminando...' : 'Aceptar'}</button>
              </div>
            </div>
          </div>
        )}

        {courses === null ? (
          <p className="loading-dots">cargando cursos...</p>
        ) : (
          <div className="admin-table">
            {courses.map((course) => (
              <div className="admin-row" key={course.id}>
                <div className="admin-row__main">
                  <span className="tag tag--brand">{course.category}</span>
                  <h3 className="admin-row__title">{course.title}</h3>
                  <span className="admin-row__meta">{course.level} · {course.duration_hours} h · /{course.slug}</span>
                </div>
                <div className="admin-row__actions">
                  <Link to={'/admin/cursos/' + course.id + '/estructura'} className="btn btn-primary btn-sm-like">Estructura</Link>
                  <Link to={'/admin/cursos/' + course.id + '/materiales'} className="btn btn-outline btn-sm-like">Materiales</Link>
                  <Link to={'/admin/cursos/' + course.id + '/editar'} className="btn btn-outline btn-sm-like">Editar</Link>
                  <button type="button" className="btn btn-outline btn-sm-like btn-danger" onClick={() => handleDelete(course)} disabled={deletingId !== null}>
                    {deletingId === course.id ? 'Eliminando...' : 'Eliminar curso'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
