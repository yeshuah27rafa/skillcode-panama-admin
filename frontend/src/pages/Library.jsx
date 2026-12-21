// ============================================================
// pages/Library.jsx — biblioteca personal del estudiante
// ============================================================

import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';

function Icon({ type, filled = false }) {
  if (type === 'heart') {
    return <svg viewBox="0 0 24 24" aria-hidden="true" className={filled ? 'library-action__icon is-filled' : 'library-action__icon'}><path d="M20.8 8.7c0 4.1-8.8 10.1-8.8 10.1S3.2 12.8 3.2 8.7A4.7 4.7 0 0 1 12 6.1a4.7 4.7 0 0 1 8.8 2.6Z"/></svg>;
  }
  return <svg viewBox="0 0 24 24" aria-hidden="true" className={filled ? 'library-action__icon is-filled' : 'library-action__icon'}><path d="M6 3.5h12v17l-6-3.8-6 3.8v-17Z"/></svg>;
}

export default function Library() {
  const { user, isLoading: isAuthLoading } = useAuth();
  const [items, setItems] = useState([]);
  const [notes, setNotes] = useState({});
  const [loading, setLoading] = useState(true);
  const [busyCourse, setBusyCourse] = useState(null);
  const [message, setMessage] = useState('');
  const carouselRefs = useRef({});
  const dragRef = useRef(null);

  function handleHintPointerDown(key, event) {
    const carousel = carouselRefs.current[key];
    if (!carousel) return;
    event.preventDefault();
    dragRef.current = { key, x: event.clientX, scrollLeft: carousel.scrollLeft, pointerId: event.pointerId };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function handleHintPointerMove(event) {
    if (!dragRef.current) return;
    const carousel = carouselRefs.current[dragRef.current.key];
    if (carousel) carousel.scrollLeft = dragRef.current.scrollLeft - (event.clientX - dragRef.current.x);
  }

  function handleHintPointerEnd(event) {
    if (dragRef.current?.pointerId === event.pointerId) dragRef.current = null;
  }

  useEffect(() => {
    if (isAuthLoading || !user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    api.getStudentLibrary()
      .then((data) => {
        setItems(data.items || []);
        setNotes(Object.fromEntries((data.items || []).map((item) => [item.course_id, item.note || ''])));
      })
      .catch((error) => setMessage(error.message || 'No pudimos cargar tu biblioteca.'))
      .finally(() => setLoading(false));
  }, [user, isAuthLoading]);

  const favorites = useMemo(() => items.filter((item) => item.is_favorite), [items]);
  const saved = useMemo(() => items.filter((item) => item.is_saved), [items]);
  const noteItems = useMemo(() => items.filter((item) => !item.is_favorite && !item.is_saved && item.note), [items]);

  async function updateItem(courseId, patch) {
    setBusyCourse(courseId);
    setMessage('');
    try {
      const data = await api.updateStudentLibrary(courseId, patch);
      setItems((current) => {
        const exists = current.some((item) => item.course_id === courseId);
        if (exists) {
          return current
            .map((item) => item.course_id === courseId ? { ...item, ...data.item } : item)
            .filter((item) => item.is_favorite || item.is_saved || item.note);
        }
        return [...current, data.item];
      });
    } catch (error) {
      setMessage(error.message || 'No pudimos actualizar este curso.');
    } finally {
      setBusyCourse(null);
    }
  }

  function renderCards(title, description, collection, type) {
    return (
      <section className="library-section" aria-label={title}>
        <div className="library-section__head">
          <div>
            <h2 className="library-section__title">{title}</h2>
            <p className="library-section__desc">{description}</p>
            {collection.length >= 2 && (
              <p data-count={collection.length} className="library-section__scroll-hint" role="group" aria-label="Desliza para ver más cursos" onPointerDown={(event) => handleHintPointerDown(type, event)} onPointerMove={handleHintPointerMove} onPointerUp={handleHintPointerEnd} onPointerCancel={handleHintPointerEnd}>
                desliza para ver más <span aria-hidden="true">››</span>
              </p>
            )}
          </div>
          <span className="tag">{collection.length} {collection.length === 1 ? 'curso' : 'cursos'}</span>
        </div>
        {collection.length === 0 ? (
          <div className="library-section__empty">Todavía no tienes cursos en esta sección.</div>
        ) : (
          <div className="library-carousel" ref={(element) => { carouselRefs.current[type] = element; }}>
            {collection.map((item) => (
              <article className="enrollment-card library-card library-page-card" key={item.course_id}>
                <div className="admin-row__tags">
                  <span className={'tag ' + (type === 'favorite' ? 'tag--amber' : 'tag--brand')}>{type === 'favorite' ? 'Favorito' : 'Guardado'}</span>
                </div>
                <h3 className="enrollment-card__title library-card__title" title={item.title}>{item.title}</h3>
                <p className="enrollment-card__meta library-card__meta">{item.category} · {item.level}</p>
                <label className="field library-card__notes">
                  <span>Mis notas privadas</span>
                  <textarea
                    rows="2"
                    maxLength="10000"
                    value={notes[item.course_id] ?? item.note ?? ''}
                    onChange={(event) => setNotes((current) => ({ ...current, [item.course_id]: event.target.value }))}
                    placeholder="Ideas, dudas o recordatorios sobre este curso..."
                  />
                </label>
                <div className="library-page-card__actions">
                  <button
                    type="button"
                    className={'library-action' + (item.is_favorite ? ' is-active' : '')}
                    aria-label={item.is_favorite ? 'Quitar de favoritos' : 'Añadir a favoritos'}
                    aria-pressed={Boolean(item.is_favorite)}
                    disabled={busyCourse === item.course_id}
                    onClick={() => updateItem(item.course_id, { isFavorite: !item.is_favorite })}
                  >
                    <Icon type="heart" filled={item.is_favorite} />
                    <span>{item.is_favorite ? 'En favoritos' : 'Favorito'}</span>
                  </button>
                  <button
                    type="button"
                    className={'library-action' + (item.is_saved ? ' is-active' : '')}
                    aria-label={item.is_saved ? 'Quitar de guardados' : 'Guardar curso'}
                    aria-pressed={Boolean(item.is_saved)}
                    disabled={busyCourse === item.course_id}
                    onClick={() => updateItem(item.course_id, { isSaved: !item.is_saved })}
                  >
                    <Icon type="bookmark" filled={item.is_saved} />
                    <span>{item.is_saved ? 'Guardado' : 'Guardar'}</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm-like"
                    disabled={busyCourse === item.course_id}
                    onClick={() => updateItem(item.course_id, { note: notes[item.course_id] ?? item.note ?? '' })}
                  >
                    Guardar notas
                  </button>
                  <Link to={'/cursos/' + item.slug} className="btn btn-outline btn-sm-like">Abrir curso</Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    );
  }

  return (
    <section className="page-section">
      <div className="container">
        <div className="library-page__header">
          <div>
            <span className="eyebrow">Tu espacio personal</span>
            <h1 className="section-title">Mi biblioteca</h1>
            <p className="section-desc">Consulta tus favoritos, cursos guardados y notas privadas.</p>
          </div>
          <Link to="/cursos" className="btn btn-outline">Explorar cursos</Link>
        </div>

        {!isAuthLoading && !user ? (
          <div className="library-visitor-card">
            <div className="library-visitor-card__icon" aria-hidden="true">
              <svg viewBox="0 0 24 24"><path d="M6 3.5h12v17l-6-3.8-6 3.8v-17Z" /></svg>
            </div>
            <div>
              <h2>Tu biblioteca personal</h2>
              <p>Inicia sesión para guardar cursos, marcar tus favoritos y mantener tus notas privadas en todos tus dispositivos.</p>
              <div className="library-visitor-card__actions">
                <Link to="/ingresar" state={{ from: '/biblioteca' }} className="btn btn-primary">Iniciar sesión</Link>
                <Link to="/registro" state={{ from: '/biblioteca' }} className="btn btn-outline">Crear cuenta</Link>
              </div>
            </div>
          </div>
        ) : null}
        {message && <p className="form-error">{message}</p>}
        {user && (loading ? (
          <p className="loading-dots">cargando tu biblioteca...</p>
        ) : items.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state__title">Tu biblioteca está lista</div>
            <p>Cuando marques un curso como favorito o lo guardes, aparecerá aquí.</p>
            <Link to="/cursos" className="btn btn-primary">Explorar catálogo</Link>
          </div>
        ) : (
          <>
            {renderCards('Favoritos', 'Los cursos que has marcado para volver a ellos.', favorites, 'favorite')}
            {renderCards('Guardados', 'Cursos que quieres conservar para consultar después.', saved, 'saved')}
            {noteItems.length > 0 && (
              <section className="library-section library-section--notes">
                <div className="library-section__head">
                  <div>
                    <h2 className="library-section__title">Solo con notas</h2>
                    <p className="library-section__desc">Cursos donde has guardado apuntes privados.</p>
                  </div>
                  <span className="tag">{noteItems.length} {noteItems.length === 1 ? 'curso' : 'cursos'}</span>
                </div>
                <div className="library-carousel">
                  {noteItems.map((item) => (
                    <article className="enrollment-card library-card library-page-card" key={item.course_id}>
                      <h3 className="enrollment-card__title library-card__title">{item.title}</h3>
                      <p className="enrollment-card__meta library-card__meta">{item.category} · {item.level}</p>
                      <label className="field library-card__notes">
                        <span>Mis notas privadas</span>
                        <textarea rows="3" maxLength="10000" value={notes[item.course_id] ?? item.note ?? ''} onChange={(event) => setNotes((current) => ({ ...current, [item.course_id]: event.target.value }))} />
                      </label>
                      <div className="library-page-card__actions">
                        <button type="button" className="btn btn-primary btn-sm-like" disabled={busyCourse === item.course_id} onClick={() => updateItem(item.course_id, { note: notes[item.course_id] ?? item.note ?? '' })}>Guardar notas</button>
                        <Link to={'/cursos/' + item.slug} className="btn btn-outline btn-sm-like">Abrir curso</Link>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            )}
          </>
        ))}
      </div>
    </section>
  );
}
