// ============================================================
// components/NotebookCard.jsx — elemento firma del Hero.
// Alterna entre un apunte de matemática y uno de código,
// como una página real de cuaderno de clase.
// ============================================================

import { useState } from 'react';

const PAGES = [
  {
    label: '// apuntes — matemática aplicada',
    tag: 'razones_de_cambio.md',
    lines: [
      [{ t: 'cm', v: '# Si el área de un círculo crece,' }],
      [{ t: 'cm', v: '# ¿qué tan rápido crece el radio?' }],
      [],
      [{ t: 'kw', v: 'A' }, { t: 'txt', v: ' = ' }, { t: 'fn', v: 'π' }, { t: 'txt', v: ' · r' }, { t: 'num', v: '²' }],
      [{ t: 'kw', v: 'dA/dt' }, { t: 'txt', v: ' = 2' }, { t: 'fn', v: 'π' }, { t: 'txt', v: 'r · (' }, { t: 'kw', v: 'dr/dt' }, { t: 'txt', v: ')' }],
      [],
      [{ t: 'cm', v: '# despeja dr/dt y sustituye' }],
      [{ t: 'kw', v: 'dr/dt' }, { t: 'txt', v: ' = dA/dt / (2' }, { t: 'fn', v: 'π' }, { t: 'txt', v: 'r)' }]
    ]
  },
  {
    label: '// apuntes — lógica de programación',
    tag: 'promedio.js',
    lines: [
      [{ t: 'kw', v: 'function' }, { t: 'fn', v: ' promedio' }, { t: 'txt', v: '(notas) {' }],
      [{ t: 'kw', v: '  let' }, { t: 'txt', v: ' suma = ' }, { t: 'num', v: '0' }, { t: 'txt', v: ';' }],
      [],
      [{ t: 'kw', v: '  for' }, { t: 'txt', v: ' (const n of notas) {' }],
      [{ t: 'txt', v: '    suma = suma + n;' }],
      [{ t: 'txt', v: '  }' }],
      [],
      [{ t: 'kw', v: '  return' }, { t: 'txt', v: ' suma / notas.length;' }],
      [{ t: 'txt', v: '}' }]
    ]
  },
  {
    label: '// apuntes — QA / testing',
    tag: 'caso_prueba.md',
    lines: [
      [{ t: 'cm', v: '# Caso de prueba: login inválido' }],
      [],
      [{ t: 'kw', v: 'Dado' }, { t: 'txt', v: ' un usuario sin registrar' }],
      [{ t: 'kw', v: 'Cuando' }, { t: 'txt', v: ' intenta iniciar sesión' }],
      [{ t: 'kw', v: 'Entonces' }, { t: 'txt', v: ' el sistema responde' }],
      [{ t: 'str', v: '"Credenciales inválidas"' }],
      [],
      [{ t: 'cm', v: '# resultado esperado: HTTP 401' }]
    ]
  }
];

export default function NotebookCard() {
  const [pageIndex, setPageIndex] = useState(0);
  const [scrolling, setScrolling] = useState(true);

  const [practice, setPractice] = useState(false);
  const [answer, setAnswer] = useState(null);
  const exercises = [
    ['Matemáticas', 'Si duplicas el radio, ¿qué pasa con el área del círculo?', ['Se duplica', 'Se triplica', 'Se cuadruplica'], 2, 'El radio está al cuadrado. Al sustituir r por 2r, el área pasa de πr² a 4πr².', 'A = πr²'],
    ['Programación', '¿Qué devuelve la función promedio para estas tres notas?', ['80', '85', '90'], 1, 'Suma las tres notas y divide 255 entre 3. El resultado es 85.', 'promedio([70, 85, 100])'],
    ['Pruebas de software', '¿Qué debería pasar si la contraseña es incorrecta?', ['Rechazar el acceso', 'Crear otra cuenta', 'Abrir el perfil'], 0, 'El servidor rechaza el acceso y muestra un mensaje general de credenciales inválidas.', 'HTTP 401']
  ];
  const [subject,question,options,correct,explanation,formula] = exercises[pageIndex];
  function turn(index) { setPageIndex(index); setAnswer(null); }

  const page = PAGES[pageIndex];

  return (
    <div className="notebook">
      <div className="folio-tabs">
        <button aria-pressed={!practice} onClick={()=>{setPractice(false);setScrolling(true);}}>Consulta el apunte</button>
        <button aria-pressed={practice} onClick={()=>{setPractice(true);setAnswer(null);setScrolling(false);}}>Practica</button>
        <span>0{pageIndex+1} / 03</span>
      </div>
      {practice ? <div className="folio" key={pageIndex}>
        <div className="folio-topic">{subject} · Práctica libre</div>
        <div className="folio-sketch">
          {pageIndex===0 && <svg viewBox="0 0 180 86" width="156" aria-hidden="true">
            <g stroke="currentColor" strokeWidth="1.6" fill="#0e6e5a12">
              <circle cx="24" cy="45" r="18"/><circle cx="130" cy="45" r="36"/>
              <path d="M24 45h18M130 45h36M54 45q14-8 28 0l-6-7m6 7-9 2" fill="none"/>
              <path d="M130 9v72M94 45h36" strokeDasharray="3 4"/>
            </g><g fill="currentColor" fontStyle="italic"><text x="28" y="40">r</text><text x="138" y="39">2r</text></g>
          </svg>}
          <span>{formula}</span>
        </div>
        <h2>{question}</h2>
        <div className="folio-options">{options.map((option,i)=>
          <button key={i} aria-pressed={answer===i} onClick={()=>setAnswer(i)}>{option}</button>)}</div>
        <p role="status">{answer===null?'Elige una respuesta. Practica sin cuenta ni calificación.':
          answer===correct?'¡Correcto! '+explanation:'Inténtalo otra vez. Puedes consultar el apunte de arriba.'}</p>
      </div> : <>
      <div className="notebook__bar">
        <span className="notebook__bar-title">cuaderno_de_clase</span>
        <div className="notebook__bar-dots"><span></span><span></span><span></span></div>
      </div>

      <div className={"notebook__body" + (scrolling ? " is-scrolling" : "")} onAnimationIteration={() => setPageIndex(index => (index + 1) % PAGES.length)}>
        <span className="notebook__label">{page.label}</span>
        <div className="notebook__snippet">
          {page.lines.map((line, lineIndex) => (
            <div key={lineIndex}>
              {line.length === 0 ? (
                '\u00A0'
              ) : (
                line.map((token, tokenIndex) => (
                  <span key={tokenIndex} className={token.t === 'txt' ? '' : 'tok-' + token.t}>{token.v}</span>
                ))
              )}
            </div>
          ))}
        </div>
      </div>

      </>}
      <div className="notebook__footer">
        <button className="folio-next" onClick={()=>{setScrolling(false);turn((pageIndex+1)%PAGES.length);}}>Siguiente página →</button>
        <div className="notebook__switch">
          {PAGES.map((_, index) => (
            <button
              key={index}
              type="button"
              aria-label={'Ver apunte ' + (index + 1)}
              className={index === pageIndex ? 'is-active' : ''}
              onClick={() => turn(index)}
            ></button>
          ))}
        </div>
      </div>
    </div>
  );
}
