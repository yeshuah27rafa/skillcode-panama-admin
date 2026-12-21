import { Link } from 'react-router-dom';

export default function Privacy() {
  return (
    <section className="page-section">
      <div className="container privacy-page">
        <span className="eyebrow">Transparencia</span>
        <h1 className="section-title">Aviso de privacidad</h1>
        <p className="section-desc">Última actualización: 21 de diciembre de 2026.</p>

        <h2>1. Información que se utiliza</h2>
        <p>Cuando creas una cuenta, SkillCode procesa tu nombre, correo electrónico y, si decides indicarlo, tus objetivos de aprendizaje. Al utilizar la plataforma también se registran datos necesarios para prestar el servicio, como cursos en los que te inscribes, progreso, favoritos, cursos guardados, notas privadas y actividad relacionada con tu cuenta.</p>

        <h2>2. Para qué se utiliza</h2>
        <p>Esta información permite crear y mantener tu cuenta, mostrar tu biblioteca y tu progreso, ofrecer los contenidos, dar seguimiento académico, proteger la plataforma y atender solicitudes de soporte.</p>

        <h2>3. Almacenamiento y proveedores</h2>
        <p>La aplicación utiliza servicios de alojamiento y almacenamiento de terceros para funcionar, incluyendo Vercel, Render y Supabase. Las contraseñas se almacenan mediante hashes, no como texto legible. La sesión actual utiliza un token guardado en el almacenamiento local del navegador; evita iniciar sesión en dispositivos compartidos y cierra tu sesión al terminar.</p>

        <h2>4. Medición de uso</h2>
        <p>Si Google Analytics está habilitado en la plataforma, solo se activa después de que el visitante acepte la medición desde el aviso de preferencias. Puedes rechazarla sin afectar el acceso a cursos ni las funciones de la plataforma. La preferencia se guarda en el navegador que utilizas.</p>

        <h2>5. Contenidos y notas</h2>
        <p>Las notas que guardas en tu biblioteca están asociadas a tu cuenta y no se muestran públicamente. No incluyas contraseñas, información financiera ni datos sensibles en ellas.</p>

        <h2>6. Consultas y solicitudes</h2>
        <p>Para consultas sobre tus datos o solicitudes relacionadas con tu cuenta, escribe a <a href="mailto:skillcodepanama@gmail.com">skillcodepanama@gmail.com</a> desde el correo asociado a tu cuenta. Se podrá solicitar información razonable para verificar que eres el titular.</p>

        <h2>7. Cambios a este aviso</h2>
        <p>Este aviso podrá actualizarse cuando cambien las funciones, los proveedores o las prácticas de tratamiento de información. La fecha de actualización se indicará al inicio de esta página.</p>

        <p className="privacy-page__back"><Link to="/">Volver a SkillCode Panamá</Link></p>
      </div>
    </section>
  );
}
