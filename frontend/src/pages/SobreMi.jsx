// ============================================================
// pages/SobreMi.jsx
// ============================================================

export default function SobreMi() {
  return (
    <section className="page-section about-page">
      <div className="container about-layout">
        <aside className="about-visual" aria-label="SkillCode como cuaderno de aprendizaje">
          <div className="about-visual__top">
            <span className="about-visual__label">SKILLCODE / NOTAS DE APRENDIZAJE</span>
            <span className="about-visual__mark">01</span>
          </div>
          <div className="about-notebook">
            <span className="about-notebook__eyebrow">Una idea que sigue creciendo</span>
            <strong>Aprender.<br />Practicar.<br /><em>Dominar.</em></strong>
            <div className="about-notebook__rule"></div>
            <div className="about-notebook__topics">
              <span>01 / Programación</span>
              <span>02 / Matemáticas</span>
              <span>03 / Trabajo en equipo</span>
            </div>
          </div>
          <p className="about-visual__caption">De apuntes sueltos a un espacio para aprender haciendo.</p>
        </aside>

        <div className="about-copy">
          <span className="eyebrow">Sobre mí</span>
          <h1 className="section-title">Por qué existe SkillCode Panamá</h1>

          <p className="about-copy__text">
            Soy Yeshuah Navarro, Técnico Auxiliar en Desarrollo Web por la USMA y estudiante de
            Ingeniería de Software en la UTP. SkillCode nació como mi propio cuaderno de aprendizaje: un lugar para ordenar lo
            que voy entendiendo de programación, matemáticas y del trabajo en equipo, en lugar de
            dejarlo disperso entre apuntes sueltos.
          </p>

          <p className="about-copy__text">
            Después de mi práctica profesional, entendí que lo que más me faltaba al entrar al mundo
            laboral no era solo técnica: era estructura, seguimiento y alguien que ajustara el camino
            a mis necesidades reales. SkillCode busca ser eso mismo, primero para mí y luego para
            quien lo necesite.
          </p>

          <p className="about-copy__text about-copy__text--last">
            Hoy es un recurso que manejo yo mismo: cada curso, cada seguimiento y cada mensaje pasa
            por mí. La idea es que crezca sin perder eso —el trato personal— incluso cuando llegue el
            momento de sumar mentorías, nuevas herramientas y, más adelante, un equipo.
          </p>

          <div className="mentoring-note">
            <strong>Hacia dónde va esto:</strong> tutorías y mentorías personalizadas, ajustadas a las
            metas de cada estudiante — no solo al temario de un curso.
          </div>
        </div>
      </div>
    </section>
  );
}
