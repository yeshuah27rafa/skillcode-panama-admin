// ============================================================
// pages/Register.jsx
// ============================================================

import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import PasswordInput from '../components/PasswordInput.jsx';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({ name: '', email: '', password: '', goal: '' });
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [privacyConsent, setPrivacyConsent] = useState(false);

  function handleChange(event) {
    setForm({ ...form, [event.target.name]: event.target.value });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');

    if (!privacyConsent) {
      setError('Debes leer y aceptar el aviso de privacidad para crear tu cuenta.');
      return;
    }

    if (form.password !== confirmPassword) {
      setError('Las contraseñas no coinciden. Verifica ambas antes de crear tu cuenta.');
      return;
    }

    setIsSubmitting(true);

    try {
      await register({ ...form, privacyConsent: true });
      navigate('/dashboard');
    } catch (err) {
      setError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="auth-wrap">
      <div className="auth-card">
        <h1 className="auth-card__title">Crea tu cuenta</h1>
        <p className="auth-card__desc">Un solo paso para empezar a aprender.</p>

        {error !== '' && <p className="form-error">{error}</p>}

        <form onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="name">Nombre completo</label>
            <input id="name" name="name" type="text" required value={form.name} onChange={handleChange} placeholder="Tu nombre" />
          </div>
          <div className="field">
            <label htmlFor="email">Correo</label>
            <input id="email" name="email" type="email" required value={form.email} onChange={handleChange} placeholder="tucorreo@ejemplo.com" />
          </div>
          <div className="field">
            <label htmlFor="password">Contraseña</label>
            <PasswordInput id="password" name="password" required minLength={6} autoComplete="new-password" value={form.password} onChange={handleChange} placeholder="Mínimo 6 caracteres" />
          </div>
          <div className="field">
            <label htmlFor="confirmPassword">Confirmar contraseña</label>
            <PasswordInput id="confirmPassword" name="confirmPassword" required minLength={6} autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Repite tu contraseña" />
          </div>
          <div className="field">
            <label htmlFor="goal">¿Qué quieres aprender? (opcional)</label>
            <input id="goal" name="goal" type="text" value={form.goal} onChange={handleChange} placeholder="Ej. programación desde cero" />
          </div>

          <div className="field">
            <label htmlFor="privacyConsent" style={{ display: 'flex', alignItems: 'flex-start', gap: '0.65rem', fontWeight: 400, lineHeight: 1.5 }}>
              <input
                id="privacyConsent"
                type="checkbox"
                required
                checked={privacyConsent}
                onChange={(event) => setPrivacyConsent(event.target.checked)}
                style={{ width: 'auto', flex: '0 0 auto', marginTop: '0.2rem' }}
              />
              <span>
                He leído el <Link to="/privacidad">Aviso de privacidad</Link> y autorizo el tratamiento de mis datos para crear y administrar mi cuenta y prestar los servicios de SkillCode Panamá.
              </span>
            </label>
          </div>

          <button type="submit" className="btn btn-register btn-block" disabled={isSubmitting}>
            {isSubmitting ? 'Creando cuenta...' : 'Crear cuenta'}
          </button>
        </form>

        <div className="auth-card__footer">
          ¿Ya tienes cuenta? <Link to="/ingresar">Ingresa aquí</Link>
        </div>

        <div className="auth-card__footer">
          ¿Olvidaste tu contraseña? <a href="mailto:skillcodepanama@gmail.com?subject=Solicitud%20de%20recuperaci%C3%B3n%20de%20acceso%20a%20SkillCode&body=Hola%2C%20equipo%20de%20SkillCode%3A%0D%0A%0D%0AMe%20gustar%C3%ADa%20solicitar%20asistencia%20para%20recuperar%20el%20acceso%20a%20mi%20cuenta%20de%20la%20plataforma.%0D%0A%0D%0AMi%20nombre%20es%3A%20%5BEscribe%20aqu%C3%AD%20tu%20nombre%5D.%0D%0AMi%20correo%20registrado%20es%3A%20%5BEscribe%20aqu%C3%AD%20tu%20correo%5D.%0D%0A%0D%0AQuedo%20atento%2Fa%20a%20sus%20indicaciones.%0D%0A%0D%0ASaludos.">Escribe a administración</a>
        </div>
      </div>
    </div>
  );
}
