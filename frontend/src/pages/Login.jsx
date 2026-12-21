// ============================================================
// pages/Login.jsx
// ============================================================

import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import PasswordInput from '../components/PasswordInput.jsx';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  function handleChange(event) {
    setForm({ ...form, [event.target.name]: event.target.value });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setIsSubmitting(true);

    try {
      await login(form.email, form.password);
      const redirectTo = location.state?.from || '/dashboard';
      navigate(redirectTo);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="auth-wrap">
      <div className="auth-card">
        <h1 className="auth-card__title">Bienvenido de vuelta</h1>
        <p className="auth-card__desc">Ingresa para continuar donde lo dejaste.</p>

        {error !== '' && <p className="form-error">{error}</p>}

        <form onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="email">Correo</label>
            <input id="email" name="email" type="email" required value={form.email} onChange={handleChange} placeholder="tucorreo@ejemplo.com" />
          </div>
          <div className="field">
            <label htmlFor="password">Contraseña</label>
            <PasswordInput id="password" name="password" required autoComplete="current-password" value={form.password} onChange={handleChange} placeholder="••••••••" />
          </div>

          <button type="submit" className="btn btn-primary btn-block" disabled={isSubmitting}>
            {isSubmitting ? 'Ingresando...' : 'Ingresar'}
          </button>
        </form>

        <div className="auth-card__footer">
          ¿Aún no tienes cuenta? <Link to="/registro">Crea una aquí</Link>
        </div>

        <div className="auth-card__footer">
          ¿Olvidaste tu contraseña? <a href="mailto:skillcodepanama@gmail.com?subject=Solicitud%20de%20recuperaci%C3%B3n%20de%20acceso%20a%20SkillCode&body=Hola%2C%20equipo%20de%20SkillCode%3A%0D%0A%0D%0AMe%20gustar%C3%ADa%20solicitar%20asistencia%20para%20recuperar%20el%20acceso%20a%20mi%20cuenta%20de%20la%20plataforma.%0D%0A%0D%0AMi%20nombre%20es%3A%20%5BEscribe%20aqu%C3%AD%20tu%20nombre%5D.%0D%0AMi%20correo%20registrado%20es%3A%20%5BEscribe%20aqu%C3%AD%20tu%20correo%5D.%0D%0A%0D%0AQuedo%20atento%2Fa%20a%20sus%20indicaciones.%0D%0A%0D%0ASaludos.">Escribe a administración</a>
        </div>
      </div>
    </div>
  );
}
