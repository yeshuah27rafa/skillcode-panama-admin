// ============================================================
// pages/admin/AdminActivity.jsx — registro general de cambios
// del sistema, filtrable por sección.
// ============================================================

import { useEffect, useState } from 'react';
import { api } from '../../api.js';
import AdminTabs from '../../components/AdminTabs.jsx';

const SECTION_LABELS = {
  todas: 'Todas',
  cursos: 'Cursos',
  materiales: 'Materiales',
  usuarios: 'Usuarios',
  sesiones: 'Sesiones',
  inscripciones: 'Inscripciones'
};

const SECTION_ORDER = ['todas', 'cursos', 'materiales', 'usuarios', 'sesiones', 'inscripciones'];

function formatDateTime(value) {
  return new Date(value).toLocaleString('es-PA', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export default function AdminActivity() {
  const [section, setSection] = useState('todas');
  const [entries, setEntries] = useState(null);
  const [counts, setCounts] = useState({});
  const [error, setError] = useState('');
  const [isLoadingMore, setIsLoadingMore] = useState(false);

  /* ---- Carga inicial y al cambiar de sección ---- */
  useEffect(() => {
    let isCancelled = false;
    setEntries(null);
    setError('');

    api.adminGetActivity(section, 0)
      .then((data) => {
        if (isCancelled) return;
        setEntries(data.entries);
        setCounts(data.counts);
      })
      .catch((err) => { if (isCancelled === false) setError(err.message); });

    return () => { isCancelled = true; };
  }, [section]);

  /* ---- Paginación: agrega las siguientes 30 entradas ---- */
  async function handleLoadMore() {
    setIsLoadingMore(true);

    try {
      const data = await api.adminGetActivity(section, entries.length);
      setEntries([...entries, ...data.entries]);
      setCounts(data.counts);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoadingMore(false);
    }
  }

  const totalInSection = counts[section] || 0;
  const hasMore = entries !== null && entries.length < totalInSection;

  return (
    <section className="page-section">
      <div className="container">
        <AdminTabs />

        <div className="dash-header">
          <div>
            <span className="eyebrow">Panel admin</span>
            <h1 className="section-title" style={{ marginBottom: '0.2rem' }}>Actividad</h1>
            <p className="dash-greeting">Registro de cambios del sistema, del más reciente al más antiguo.</p>
          </div>
        </div>

        <div className="filter-chips">
          {SECTION_ORDER.map((key) => (
            <button
              type="button"
              key={key}
              className={'filter-chip' + (section === key ? ' is-active' : '')}
              onClick={() => setSection(key)}
            >
              {SECTION_LABELS[key]} <span className="filter-chip__count">{counts[key] || 0}</span>
            </button>
          ))}
        </div>

        {error !== '' && <p className="form-error">{error}</p>}

        {entries === null ? (
          <p className="loading-dots">cargando actividad...</p>
        ) : entries.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state__title">Sin actividad</div>
            <p>Todavía no hay movimientos en esta sección.</p>
          </div>
        ) : (
          <>
            <div className="admin-table">
              {entries.map((entry) => (
                <div className="admin-row" key={entry.id}>
                  <div className="admin-row__main">
                    <div className="admin-row__tags">
                      <span className="tag tag--brand">{SECTION_LABELS[entry.section] || entry.section}</span>
                      <span className="admin-row__meta">{formatDateTime(entry.created_at)}</span>
                    </div>
                    <h3 className="admin-row__title">{entry.action}</h3>
                    {entry.detail && <span className="admin-row__meta">{entry.detail}</span>}
                    <span className="admin-row__meta">
                      Por: {entry.actor_name ? entry.actor_name + ' (' + entry.actor_email + ')' : 'sistema'}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {hasMore && (
              <div className="load-more">
                <button type="button" className="btn btn-outline" onClick={handleLoadMore} disabled={isLoadingMore}>
                  {isLoadingMore ? 'Cargando...' : 'Cargar más'}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
