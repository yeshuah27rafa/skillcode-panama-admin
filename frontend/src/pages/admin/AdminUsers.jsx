// ============================================================
// pages/admin/AdminUsers.jsx — cuentas registradas: buscar,
// editar datos y rol, cambiar contraseña y eliminar.
// ============================================================

import { useEffect, useState } from 'react';
import { api } from '../../api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import AdminTabs from '../../components/AdminTabs.jsx';
import PasswordInput from '../../components/PasswordInput.jsx';

const ROLE_LABELS = { student: 'Estudiante', coordinator: 'Coordinador', admin: 'Administrador' };

function formatDate(value) {
  return new Date(value).toLocaleDateString('es-PA', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function AdminUsers() {
  const { user: currentUser } = useAuth();

  const [users, setUsers] = useState(null);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Panel abierto bajo una fila: { id, mode } con mode = 'edit' | 'password'
  const [openPanel, setOpenPanel] = useState(null);
  const [editForm, setEditForm] = useState({ name: '', email: '', goal: '', role: 'student' });
  const [newPassword, setNewPassword] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  /* ---- Carga (con una pequeña espera al escribir en el buscador) ---- */
  useEffect(() => {
    let isCancelled = false;

    const timer = setTimeout(() => {
      api.adminGetUsers(search.trim())
        .then((data) => { if (isCancelled === false) setUsers(data.users); })
        .catch((err) => { if (isCancelled === false) setError(err.message); });
    }, 250);

    return () => {
      isCancelled = true;
      clearTimeout(timer);
    };
  }, [search]);

  const filteredUsers = (users || []).filter((user) => roleFilter === 'all' || user.role === roleFilter);

  function reloadUsers() {
    api.adminGetUsers(search.trim()).then((data) => setUsers(data.users)).catch((err) => setError(err.message));
  }

  function showMessage(message) {
    setError('');
    setSuccess(message);
  }

  function showError(message) {
    setSuccess('');
    setError(message);
  }

  /* ---- Paneles de edición / contraseña ---- */
  function openEdit(user) {
    setEditForm({ name: user.name, email: user.email, goal: user.goal || '', role: user.role });
    setOpenPanel({ id: user.id, mode: 'edit' });
    setError('');
    setSuccess('');
  }

  function openPassword(user) {
    setNewPassword('');
    setOpenPanel({ id: user.id, mode: 'password' });
    setError('');
    setSuccess('');
  }

  function closePanel() {
    setOpenPanel(null);
  }

  function handleEditChange(event) {
    setEditForm({ ...editForm, [event.target.name]: event.target.value });
  }

  /* ---- Acciones ---- */
  async function handleSaveEdit(event) {
    event.preventDefault();
    setIsSaving(true);

    try {
      await api.adminUpdateUser(openPanel.id, editForm);
      showMessage('Usuario actualizado.');
      closePanel();
      reloadUsers();
    } catch (err) {
      showError(err.message);
    } finally {
      setIsSaving(false);
    }
  }

  async function handleSavePassword(event) {
    event.preventDefault();
    setIsSaving(true);

    try {
      await api.adminChangeUserPassword(openPanel.id, newPassword);
      showMessage('Contraseña actualizada.');
      closePanel();
    } catch (err) {
      showError(err.message);
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDelete(user) {
    const confirmed = window.confirm('¿Eliminar la cuenta de "' + user.name + '" (' + user.email + ')? Se borran también sus inscripciones.');
    if (confirmed === false) return;

    try {
      await api.adminDeleteUser(user.id);
      showMessage('Usuario eliminado.');
      closePanel();
      reloadUsers();
    } catch (err) {
      showError(err.message);
    }
  }

  return (
    <section className="page-section">
      <div className="container">
        <AdminTabs />

        <div className="dash-header">
          <div>
            <span className="eyebrow">Panel admin</span>
            <h1 className="section-title" style={{ marginBottom: '0.2rem' }}>Usuarios</h1>
            <p className="dash-greeting">
              Cuentas registradas{users !== null ? ' (' + filteredUsers.length + ')' : ''}. Filtra por tipo de cuenta y gestiona sus datos.
            </p>
          </div>
        </div>

        <div className="admin-toolbar admin-users-toolbar">
          <input
            type="search"
            className="admin-toolbar__search"
            placeholder="Buscar por nombre o correo..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <select className="admin-users-toolbar__role" aria-label="Filtrar usuarios por rol" value={roleFilter} onChange={(event) => setRoleFilter(event.target.value)}>
            <option value="all">Todos los roles</option>
            <option value="student">Solo estudiantes</option>
            <option value="coordinator">Solo coordinadores</option>
            <option value="admin">Solo administradores</option>
          </select>
        </div>

        {error !== '' && <p className="form-error">{error}</p>}
        {success !== '' && <p className="form-success">{success}</p>}

        {users === null ? (
          <p className="loading-dots">cargando usuarios...</p>
        ) : filteredUsers.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state__title">Sin resultados</div>
            <p>No hay cuentas que coincidan con los filtros seleccionados.</p>
          </div>
        ) : (
          <div className="admin-table">
            {filteredUsers.map((user) => {
              const isSelf = currentUser !== null && currentUser.id === user.id;
              const isPanelOpen = openPanel !== null && openPanel.id === user.id;

              return (
                <div className="admin-row admin-row--stack" key={user.id}>
                  <div className="admin-row__line">
                    <div className="admin-row__main">
                      <div className="admin-row__tags">
                        <span className={user.role === 'admin' ? 'tag tag--amber' : user.role === 'coordinator' ? 'tag tag--brand' : 'tag'}>{ROLE_LABELS[user.role]}</span>
                        {isSelf && <span className="tag">tú</span>}
                      </div>
                      <h3 className="admin-row__title">{user.name}</h3>
                      <span className="admin-row__meta">{user.email}</span>
                      <span className="admin-row__meta">
                        Registro: {formatDate(user.created_at)}
                        {user.goal ? ' · Objetivo: ' + user.goal : ''}
                      </span>
                      {user.role === 'student' && (
                        <span className="admin-row__meta">
                          Cursos inscritos: {user.enrolled_courses?.length ? user.enrolled_courses.join(' · ') : 'Ninguno'}
                        </span>
                      </span>
                    </div>
                    <div className="admin-row__actions">
                      <button type="button" className="btn btn-outline btn-sm-like" onClick={() => openEdit(user)}>Editar</button>
                      <button type="button" className="btn btn-outline btn-sm-like" onClick={() => openPassword(user)}>Contraseña</button>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm-like btn-danger"
                        onClick={() => handleDelete(user)}
                        disabled={isSelf}
                        title={isSelf ? 'No puedes eliminar tu propia cuenta' : 'Eliminar cuenta'}
                      >
                        Eliminar
                      </button>
                    </div>
                  </div>

                  {isPanelOpen && openPanel.mode === 'edit' && (
                    <form className="admin-row__panel" onSubmit={handleSaveEdit}>
                      <div className="admin-form__row">
                        <div className="field">
                          <label htmlFor={'u-name-' + user.id}>Nombre</label>
                          <input id={'u-name-' + user.id} name="name" required value={editForm.name} onChange={handleEditChange} />
                        </div>
                        <div className="field">
                          <label htmlFor={'u-email-' + user.id}>Correo</label>
                          <input id={'u-email-' + user.id} name="email" type="email" required value={editForm.email} onChange={handleEditChange} />
                        </div>
                      </div>
                      <div className="admin-form__row">
                        <div className="field">
                          <label htmlFor={'u-goal-' + user.id}>Objetivo (opcional)</label>
                          <input id={'u-goal-' + user.id} name="goal" value={editForm.goal} onChange={handleEditChange} />
                        </div>
                        <div className="field">
                          <label htmlFor={'u-role-' + user.id}>Rol</label>
                          <select id={'u-role-' + user.id} name="role" value={editForm.role} onChange={handleEditChange} disabled={isSelf}>
                            <option value="student">Estudiante</option>
                            <option value="coordinator">Coordinador académico</option>
                            <option value="admin">Administrador</option>
                          </select>
                          {editForm.role === 'coordinator' && (
                            <small>Puede consultar las inscripciones y el progreso de los estudiantes únicamente en los cursos que tenga asignados. No administra usuarios ni la configuración general.</small>
                          )}
                        </div>
                      </div>
                      <div className="admin-row__actions">
                        <button type="submit" className="btn btn-primary btn-sm-like" disabled={isSaving}>{isSaving ? 'Guardando...' : 'Guardar cambios'}</button>
                        <button type="button" className="btn btn-outline btn-sm-like" onClick={closePanel}>Cancelar</button>
                      </div>
                    </form>
                  )}

                  {isPanelOpen && openPanel.mode === 'password' && (
                    <form className="admin-row__panel" onSubmit={handleSavePassword}>
                      <div className="field">
                        <label htmlFor={'u-pass-' + user.id}>Nueva contraseña para {user.name}</label>
                        <PasswordInput
                          id={'u-pass-' + user.id}
                          name="newPassword"
                          required
                          minLength={6}
                          autoComplete="new-password"
                          value={newPassword}
                          onChange={(event) => setNewPassword(event.target.value)}
                          placeholder="Mínimo 6 caracteres"
                        />
                      </div>
                      <div className="admin-row__actions">
                        <button type="submit" className="btn btn-primary btn-sm-like" disabled={isSaving}>{isSaving ? 'Guardando...' : 'Cambiar contraseña'}</button>
                        <button type="button" className="btn btn-outline btn-sm-like" onClick={closePanel}>Cancelar</button>
                      </div>
                    </form>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
