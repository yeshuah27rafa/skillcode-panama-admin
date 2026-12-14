// ============================================================
// components/Navbar.jsx
// ============================================================

import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);

  function handleLogout() {
    logout();
    setIsOpen(false);
    navigate('/');
  }

  function linkClass({ isActive }) {
    return isActive ? 'is-active' : '';
  }

  return (
    <header className="navbar">
      <div className="container navbar__inner">
        <NavLink to="/" className="navbar__logo" aria-label="SkillCode Panamá - Inicio" title="Ir al inicio">
          <svg className="navbar__home-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1V10Z" />
          </svg>
          <span className="navbar__logo-name">SkillCode<span>Panamá</span></span>
        </NavLink>

        <nav className={'navbar__links' + (isOpen ? ' is-open' : '')}>
          <NavLink to="/cursos" className={linkClass} onClick={() => setIsOpen(false)}>Cursos</NavLink>
          <NavLink to="/como-funciona" className={linkClass} onClick={() => setIsOpen(false)}>Cómo funciona</NavLink>
          <NavLink to="/sobre-mi" className={linkClass} onClick={() => setIsOpen(false)}>Sobre mí</NavLink>

          {user !== null && (
            <NavLink to="/dashboard" className={linkClass} onClick={() => setIsOpen(false)}>Mis cursos</NavLink>
          )}

          {user !== null && ['admin', 'coordinator'].includes(user.role) && (
            <NavLink to="/coordinacion" className={linkClass} onClick={() => setIsOpen(false)}>Coordinación</NavLink>
          )}

          {user !== null && user.role === 'admin' && (
            <NavLink to="/admin" className={linkClass} onClick={() => setIsOpen(false)}>Panel admin</NavLink>
          )}

          <div className="navbar__auth">
            {user === null ? (
              <>
                <NavLink to="/ingresar" className="btn btn-outline" onClick={() => setIsOpen(false)}>Ingresar</NavLink>
                <NavLink to="/registro" className="btn btn-soft-yellow" onClick={() => setIsOpen(false)}>Crear cuenta</NavLink>
              </>
            ) : (
              <>
                <div className="navbar__user">
                  <span className="navbar__avatar">{user.name.charAt(0).toUpperCase()}</span>
                  {user.name.split(' ')[0]}
                </div>
                <button type="button" className="btn btn-outline" onClick={handleLogout}>Salir</button>
              </>
            )}
          </div>
        </nav>

        <button type="button" className="navbar__toggle" aria-label="Abrir menú" onClick={() => setIsOpen(!isOpen)}>
          <span></span><span></span><span></span>
        </button>
      </div>
    </header>
  );
}
