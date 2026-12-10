// ============================================================
// components/AdminTabs.jsx — navegación interna del panel admin
// (Cursos / Usuarios / Actividad). Solo se muestra dentro de /admin.
// ============================================================

import { NavLink } from 'react-router-dom';

export default function AdminTabs() {
  function tabClass({ isActive }) {
    return 'admin-tabs__link' + (isActive ? ' is-active' : '');
  }

  return (
    <nav className="admin-tabs" aria-label="Secciones del panel admin">
      {/* "end" evita que Cursos quede activo en /admin/usuarios y /admin/actividad */}
      <NavLink to="/admin" end className={tabClass}>Cursos</NavLink>
      <NavLink to="/admin/usuarios" className={tabClass}>Usuarios</NavLink>
      <NavLink to="/admin/actividad" className={tabClass}>Actividad</NavLink>
    </nav>
  );
}
