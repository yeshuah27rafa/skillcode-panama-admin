// ============================================================
// components/Navbar.jsx
// ============================================================

import { useEffect, useRef, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [isOpen, setIsOpen] = useState(false);
  const navRef = useRef(null);
  const toggleRef = useRef(null);
  const pointerStartRef = useRef(null);

  useEffect(() => {
    setIsOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!isOpen) return undefined;

    function handlePointerDown(event) {
      if (navRef.current?.contains(event.target) || toggleRef.current?.contains(event.target)) {
        pointerStartRef.current = null;
        return;
      }

      pointerStartRef.current = {
        x: event.clientX,
        y: event.clientY,
        pointerId: event.pointerId,
      };
    }

    function handlePointerUp(event) {
      const start = pointerStartRef.current;
      pointerStartRef.current = null;
      if (!start || start.pointerId !== event.pointerId) return;

      const distance = Math.hypot(event.clientX - start.x, event.clientY - start.y);
      const endedInside = navRef.current?.contains(event.target) || toggleRef.current?.contains(event.target);

      // Un gesto de scroll no cierra el menú; un toque exterior sí.
      if (distance < 10 && !endedInside) setIsOpen(false);
    }

    function clearPointerStart() {
      pointerStartRef.current = null;
    }

    document.addEventListener('pointerdown', handlePointerDown, true);
    document.addEventListener('pointerup', handlePointerUp, true);
    document.addEventListener('pointercancel', clearPointerStart, true);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown, true);
      document.removeEventListener('pointerup', handlePointerUp, true);
      document.removeEventListener('pointercancel', clearPointerStart, true);
    };
  }, [isOpen]);

  function handleHomeClick(event) {
    event.preventDefault();
    setIsOpen(false);
    navigate('/', { state: { homeRefresh: Date.now() } });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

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
        <NavLink to="/" onClick={handleHomeClick} className="navbar__logo" aria-label="SkillCode Panamá - Inicio" title="Ir al inicio">
          <svg className="navbar__home-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1V10Z" />
          </svg>
          <span className="navbar__logo-name">SkillCode<span>Panamá</span></span>
        </NavLink>

        <nav
          ref={navRef}
          id="primary-navigation"
          className={'navbar__links' + (isOpen ? ' is-open' : '')}
          aria-label="Navegación principal"
        >
          <NavLink to="/cursos" className={linkClass}>Cursos</NavLink>
          <NavLink to="/como-funciona" className={linkClass}>Cómo funciona</NavLink>
          <NavLink to="/sobre-mi" className={linkClass}>Sobre mí</NavLink>

          {user !== null && <NavLink to="/dashboard" className={linkClass}>Mis cursos</NavLink>}

          <NavLink to="/biblioteca" className={'navbar__library-link ' + linkClass({ isActive: location.pathname === '/biblioteca' })} aria-label="Mi biblioteca">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4.75A2.75 2.75 0 0 1 8.75 2H20v17H8.75A2.75 2.75 0 0 0 6 21.75v-17Z"/><path d="M6 5H4v17h14"/></svg>
            <span>Mi biblioteca</span>
          </NavLink>

          {user !== null && ['admin', 'coordinator'].includes(user.role) && (
            <NavLink to="/coordinacion" className={linkClass}>Coordinación</NavLink>
          )}

          {user !== null && user.role === 'admin' && (
            <NavLink to="/admin" className={linkClass}>Panel admin</NavLink>
          )}

          <div className="navbar__auth">
            {user === null ? (
              <>
                <NavLink to="/ingresar" className="btn btn-outline">Ingresar</NavLink>
                <NavLink to="/registro" className="btn btn-soft-yellow">Crear cuenta</NavLink>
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

        <button
          ref={toggleRef}
          type="button"
          className={'navbar__toggle' + (isOpen ? ' is-open' : '')}
          aria-label={isOpen ? 'Cerrar menú' : 'Abrir menú'}
          aria-controls="primary-navigation"
          aria-expanded={isOpen}
          onClick={() => setIsOpen((open) => !open)}
        >
          <span></span><span></span><span></span>
        </button>
      </div>
    </header>
  );
}
