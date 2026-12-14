// ============================================================
// pages/Dashboard.jsx — "Mis cursos", protegido por sesión
// ============================================================

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function Dashboard() {
  const { user } = useAuth();
  const [enrollments, setEnrollments] = useState(null);
  const [library, setLibrary] = useState([]);
  const [notes, setNotes] = useState({});
  const [libraryMessage, setLibraryMessage] = useState('');
  const [showAllEnrollments, setShowAllEnrollments] = useState(false);

  useEffect(() => {
    api.getMyEnrollments().then((data) => setEnrollments(data.enrollments)).catch(() => setEnrollments([]));
    api.getStudentLibrary().then((data) => {
      setLibrary(data.items);
      setNotes(Object.fromEntries(data.items.map((item) => [item.course_id, item.note || ''])));
    }).catch(() => setLibrary([]));
  }, []);

  const favoriteItems = library.filter((item) => item.is_favorite);
  const savedItems = library.filter((item) => item.is_saved);
  const noteOnlyItems = library.filter((item) => !item.is_favorite && !item.is_saved && item.note);
  const displayedEnrollments = showAllEnrollments ? (enrollments || []) : (enrollments || []).slice(0, 2);

  function renderLibraryRow(title, description, items, tagLabel, tagClass) {
    return (
      <section className={'library-section' + (title === 'Solo con notas' ? ' library-section--notes' : '')}>
        <div className="library-section__head">
          <div>
            <h3 className="library-section__title">{title}</h3>
            <p className="library-section__desc">{description}</p>
          </div>
          <span className="tag">{items.length} {items.length === 1 ? 'curso' : 'cursos'}</span>
        </div>
        {items.length === 0 ? (
          <div className="library-section__empty">Todavía no tienes cursos en esta sección.</div>
        ) : (
          <div className="library-carousel" aria-label={title}>
            {items.map((item) => (
              <article className="enrollment-card library-card" key={item.course_id}>
                <div className="admin-row__tags"><span className={'tag ' + tagClass}>{tagLabel}</span></div>
                <h3 className="enrollment-card__title library-card__title" title={item.title}>{item.title}</h3>
                <p className="enrollment-card__meta library-card__meta">{item.category} · {item.level}</p>
                <label className="field library-card__notes">
                  <span>Mis notas privadas</span>
                  <textarea rows="2" maxLength="10000" value={notes[item.course_id] ?? item.note ?? ''} onChange={(event) => setNotes((current) => ({ ...current, [item.course_id]: event.target.value }))} placeholder="Ideas, dudas o recordatorios sobre este curso..." />
                </label>
                <div className="admin-row__actions">
                  <button type="button" className="btn btn-primary btn-sm-like" onClick={async () => {
                    try {
                      const saved = await api.updateStudentLibrary(item.course_id, { note: notes[item.course_id] ?? '' });
                      setLibrary((current) => current.map((entry) => entry.course_id === item.course_id ? { ...entry, note: saved.item.note } : entry));
                      setLibraryMessage('Tus notas se guardaron correctamente.');
                    } catch (err) { setLibraryMessage(err.message); }
                  }}>Guardar notas</button>
                  <Link to={'/cursos/' + item.slug} className="btn btn-outline btn-sm-like">Abrir curso</Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    );
  }

  async function handleProgress(enrollmentId, nextProgress) {
    await api.updateProgress(enrollmentId, nextProgress).catch(() => {});
    setEnrollments((current) =>
      current.map((item) => item.enrollmentId === enrollmentId ? { ...item, progress: nextProgress } : item)
    );
  }

  return (
    <section className="page-section">
      <div className="container">
        <div className="dash-header">
          <div>
            <span className="eyebrow">Mi panel</span>
            <h1 className="section-title" style={{ marginBottom: '0.2rem' }}>Hola, {user.name.split(' ')[0]}</h1>
            <p className="dash-greeting">Este es el estado de tus cursos.</p>
          </div>
          <Link to="/cursos" className="btn btn-outline">Explorar más cursos</Link>
        </div>

        {enrollments === null ? (
          <p className="loading-dots">cargando tus cursos...</p>
        ) : enrollments.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state__title">Aún no te has inscrito a ningún curso</div>
            <p style={{ marginBottom: 'var(--sp-3)' }}>Elige uno del catálogo para empezar a avanzar.</p>
            <Link to="/cursos" className="btn btn-primary">Ver catálogo</Link>
          </div>
        ) : (
          <div className="dash-grid">
            {displayedEnrollments.map((item) => (
              <div className="enrollment-card dashboard-course-card" key={item.enrollmentId}>
                <span className="tag tag--brand">{item.course.category}</span>
                <h3 className="enrollment-card__title dashboard-course-card__title" title={item.course.title}>{item.course.title}</h3>
                <div className="enrollment-card__meta dashboard-course-card__meta">{item.course.durationHours} h · {item.course.level}</div>

                <div className="progress-label">
                  <span>Progreso</span>
                  <span>{item.progress}%</span>
                </div>
                <div className="progress-track">
                  <div className="progress-fill" style={{ width: item.progress + '%' }}></div>
                </div>

                <div className="dashboard-course-card__actions">
                  <button type="button" className="btn btn-outline btn-sm-like" onClick={() => handleProgress(item.enrollmentId, Math.min(item.progress + 25, 100))}>
                    + Avanzar módulo
                  </button>
                  <Link to={'/cursos/' + item.course.slug} className="btn btn-outline">Ver curso</Link>
                </div>
              </div>
            ))}
          </div>
        )}
        {enrollments !== null && enrollments.length > 2 && (
          <div className="load-more">
            <button type="button" className="btn btn-outline" onClick={() => setShowAllEnrollments((value) => !value)}>
              {showAllEnrollments ? 'Mostrar menos cursos' : 'Ver más cursos (' + (enrollments.length - 2) + ')'}
            </button>
          </div>
        )}

        <section style={{ marginTop: 'var(--sp-5)' }}>
          <div className="section-head" style={{ textAlign: 'left', marginBottom: 'var(--sp-3)' }}>
            <span className="eyebrow">Tu espacio personal</span>
            <h2 className="section-title">Favoritos, guardados y notas</h2>
            <p className="section-desc" style={{ marginLeft: 0 }}>Organiza los cursos que te interesan y conserva tus apuntes privados.</p>
          </div>
          {libraryMessage && <p className="form-success">{libraryMessage}</p>}
          {library.length === 0 ? (
            <div className="empty-state"><div className="empty-state__title">Tu espacio está listo</div><p>Marca cursos como favoritos o guárdalos para tenerlos siempre a mano.</p><Link to="/cursos" className="btn btn-outline">Explorar cursos</Link></div>
          ) : (
            <>
              {renderLibraryRow('Favoritos', 'Los cursos que has marcado para volver a ellos.', favoriteItems, '★ Favorito', 'tag--amber')}
              {renderLibraryRow('Guardados', 'Cursos que quieres conservar en tu lista.', savedItems, 'Guardado', 'tag--brand')}
              {noteOnlyItems.length > 0 && renderLibraryRow('Solo con notas', 'Cursos donde has guardado apuntes privados.', noteOnlyItems, 'Notas', '')}
            </>
          )}
        </section>

        <div className="mentoring-note">
          <strong>Tutorías y mentorías personalizadas:</strong> próximamente. Por ahora, cualquier duda
          sobre tu progreso puedes escribirla directamente a <a href="mailto:yeshuah27rafa@gmail.com">yeshuah27rafa@gmail.com</a>.
        </div>
      </div>
    </section>
  );
}
