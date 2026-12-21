import { Link } from 'react-router-dom';

export default function Privacy() {
  return (
    <section className="page-section">
      <div className="container privacy-page">
        <span className="eyebrow">Transparencia</span>
        <h1 className="section-title">Aviso de privacidad</h1>
        <p className="section-desc">Última actualización: 21 de diciembre de 2026.</p>

        <h2>1. Responsable y contacto</h2>
        <p>SkillCode Panamá es un proyecto administrado por Yeshuah Navarro, en Ciudad de Panamá, Panamá. Para consultas sobre el tratamiento de tus datos personales, puedes escribir a <a href="mailto:skillcodepanama@gmail.com">skillcodepanama@gmail.com</a>.</p>

        <h2>2. Información que se utiliza</h2>
        <p>Al crear una cuenta se solicita tu nombre, correo electrónico y contraseña. La contraseña se almacena mediante un hash, no como texto legible. Si decides indicarlo, también se guarda tu objetivo de aprendizaje. Al utilizar la plataforma se registran datos necesarios para prestar el servicio, como cursos en los que te inscribes, lecciones completadas, progreso, favoritos, cursos guardados, notas privadas y actividad de la cuenta.</p>

        <h2>3. Finalidades del tratamiento</h2>
        <p>Los datos se utilizan para crear y administrar tu cuenta, autenticarte, mostrar cursos y recursos, guardar tu biblioteca y notas, calcular tu progreso, facilitar el seguimiento académico, proteger la plataforma y atender solicitudes de soporte. La información no se utiliza para finalidades incompatibles con las indicadas en este aviso sin informarte y obtener la autorización que corresponda.</p>
        <p>El tratamiento necesario para crear y mantener tu cuenta se realiza para prestarte las funciones que solicitas y sobre la base de tu autorización y de la relación de servicio. Los datos no obligatorios, como tu objetivo de aprendizaje, solo se solicitan si decides proporcionarlos.</p>

        <h2>4. Proveedores y almacenamiento</h2>
        <p>La aplicación utiliza proveedores tecnológicos para funcionar: Vercel para el alojamiento del sitio, Render para el servidor de la API y Supabase para la base de datos y el almacenamiento de archivos. Estos proveedores pueden procesar o alojar información desde infraestructura ubicada fuera de Panamá, según la configuración y los servicios contratados. Solo se utilizan los datos necesarios para prestar y proteger la plataforma.</p>
        <p>Las contraseñas se protegen mediante hashes. La sesión se mantiene mediante un token guardado en el almacenamiento local del navegador; evita iniciar sesión en dispositivos compartidos y cierra tu sesión al terminar.</p>

        <h2>5. Conservación y seguridad</h2>
        <p>Los datos de la cuenta se conservan mientras la cuenta permanezca activa y durante el tiempo adicional que resulte necesario para prestar el servicio, mantener la seguridad, atender solicitudes o cumplir obligaciones legales. Si solicitas cerrar tu cuenta, los datos se eliminarán o dejarán de utilizarse cuando corresponda, salvo aquellos que deban conservarse por una obligación legal o para formular, ejercer o defender reclamaciones. Las copias de respaldo pueden permanecer durante su ciclo técnico normal de renovación.</p>
        <p>Se aplican medidas técnicas y organizativas razonables para proteger la información. Aun así, ningún servicio conectado a Internet puede garantizar seguridad absoluta. Si detectas un problema relacionado con tu cuenta o tus datos, comunícalo al correo indicado.</p>

        <h2>6. Tus derechos</h2>
        <p>De acuerdo con la normativa panameña de protección de datos personales, puedes solicitar acceso a tus datos, su rectificación, cancelación, oponerte a determinados tratamientos y solicitar la portabilidad de la información cuando corresponda. También puedes retirar una autorización sin afectar la licitud del tratamiento realizado previamente.</p>
        <p>Para ejercer estos derechos, escribe desde el correo asociado a tu cuenta a <a href="mailto:skillcodepanama@gmail.com">skillcodepanama@gmail.com</a>, indica qué solicitud deseas realizar y aporta la información razonable para verificar que eres el titular o su representante autorizado. La solicitud y su atención serán gratuitas, conforme a la normativa aplicable. Si consideras que tu solicitud no fue atendida, puedes acudir a la Autoridad Nacional de Transparencia y Acceso a la Información (ANTAI).</p>

        <h2>7. Medición de uso y preferencias</h2>
        <p>Google Analytics solo se activa si está habilitado y aceptas expresamente la medición desde el aviso de preferencias. Puedes seleccionar «Solo esenciales» y seguir utilizando los cursos y las funciones de la plataforma. Puedes cambiar tu decisión desde «Preferencias de analítica» en el pie de página. Esta preferencia es independiente de la autorización necesaria para crear tu cuenta.</p>

        <h2>8. Contenidos y notas</h2>
        <p>Las notas que guardas en tu biblioteca están asociadas a tu cuenta y no se muestran públicamente. No incluyas contraseñas, información financiera ni datos sensibles en ellas. Los materiales de estudio y los archivos que compartas se utilizarán para las funciones educativas de la plataforma.</p>

        <h2>9. Usuarios menores de edad</h2>
        <p>Si eres menor de edad, solicita a tu madre, padre o representante legal que revise este aviso y te acompañe en la creación y uso de tu cuenta. No proporciones información personal de terceros ni datos sensibles en los campos de la plataforma.</p>

        <h2>10. Cambios a este aviso</h2>
        <p>Este aviso podrá actualizarse cuando cambien las funciones, los proveedores o las prácticas de tratamiento de información. La fecha de actualización y la versión aplicable se indicarán al inicio de esta página. Si un cambio requiere una nueva autorización, se solicitará antes de aplicar el tratamiento correspondiente.</p>

        <p className="privacy-page__back"><Link to="/">Volver a SkillCode Panamá</Link></p>
      </div>
    </section>
  );
}
