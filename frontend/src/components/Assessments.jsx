import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import '../styles/assessments.css';

function destinations(modules) {
  return [
    ['course:0', 'Curso completo'],
    ...modules.flatMap((m, i) => [
      ['module:' + m.id, 'Módulo ' + (i + 1) + ' · ' + m.title],
      ...m.units.map((u, j) => ['unit:' + u.id, 'Unidad ' + (i + 1) + '.' + (j + 1) + ' · ' + u.title]),
    ]),
  ];
}

export default function Assessments({ courseId, modules, user, manage = false, completedIds = [] }) {
  const [tests, setTests] = useState([]);
  const [records, setRecords] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const call = (path = '', body) => api.assessment(courseId, path, body);
  const targets = destinations(modules);
  useEffect(() => {
    let active = true;
    Promise.all([call(), user ? call(manage ? '/manage/queue' : '/mine') : []])
      .then(([list, history]) => {
        if (active) {
          setTests(list);
          setRecords(history);
        }
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [courseId, user?.id, manage]);

  async function save(path, body, apply, message) {
    if (busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const result = await call(path, body);
      apply(result);
      setNotice(message);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  if (!manage && !tests.length && !error) return null;
  return (
    <section className="mastery">
      <h2>{manage ? 'Pruebas y revisión' : 'Comprueba lo aprendido'}</h2>
      <p>
        {manage
          ? 'Publica una prueba por curso, módulo o unidad. Puedes retirarla y publicar otra.'
          : 'Estas pruebas son opcionales. Tu avance y el acceso al material se mantienen con cualquier resultado.'}
      </p>
      {manage && (
        <Editor {...{ targets, save, busy }} onPublish={(a) => setTests((list) => [...list, a])} />
      )}
      {manage && <h3>Por revisar · {records.length}</h3>}
      {manage &&
        records.map((r) => (
          <Review
            key={r.id}
            {...{ r, save, busy }}
            done={() => setRecords((list) => list.filter((t) => t.id !== r.id))}
          />
        ))}
      {tests.map((a) => {
        const target = a.unit_id
          ? 'unit:' + a.unit_id
          : a.module_id
            ? 'module:' + a.module_id
            : 'course:0';
        const contents = modules
          .filter((m) => !a.module_id || String(m.id) === String(a.module_id))
          .flatMap((m) => m.units)
          .filter((u) => !a.unit_id || String(u.id) === String(a.unit_id))
          .flatMap((u) => u.contents);
        const completed =
          contents.length > 0 && contents.every((c) => completedIds.includes(Number(c.id)));
        const attempts = records.filter((r) => r.assessment_id === a.id);
        return (
          <details key={a.id}>
            <summary>
              <span>{targets.find(([k]) => k === target)?.[1] || 'Prueba académica'}</span>
              {a.title}
              {!manage && <Status attempts={attempts} minimum={a.minimum} completed={completed} />}
            </summary>
            <p>
              {a.manual
                ? 'Respuesta abierta · Revisión docente'
                : 'Selección única · Corrección inmediata'}{' '}
              · Mínimo {a.minimum}/100
            </p>
            {manage ? (
              <>
                {a.questions.map((q, i) => (
                  <p key={i}>
                    {i + 1}. {q.text}
                  </p>
                ))}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    if (
                      window.confirm(
                        '¿Retirar esta prueba? Se conservarán los intentos y las revisiones pendientes.',
                      )
                    )
                      save(
                        '/manage/' + a.id + '/archive',
                        {},
                        () => setTests((list) => list.filter((t) => t.id !== a.id)),
                        'Prueba retirada.',
                      );
                  }}
                >
                  Retirar prueba
                </button>
              </>
            ) : (
              <Attempt
                {...{ a, user, attempts, busy, save }}
                add={(r) => setRecords((list) => [r, ...list])}
              />
            )}
          </details>
        );
      })}
      {error && <p role="alert">Pruebas · {error}</p>}
      <div role="status">{notice}</div>
    </section>
  );
}

function Status({ attempts, minimum, completed }) {
  const best = Math.max(-1, ...attempts.map((t) => t.score ?? -1));
  return (
    <strong>
      {best >= minimum
        ? '✓ Dominio demostrado · ' + best + '/100'
        : attempts[0]?.score === null
          ? 'En revisión'
          : best >= 0
            ? 'Sigue practicando · ' + best + '/100'
            : completed
              ? 'Lectura completada · Prueba pendiente'
              : 'Sin intentar'}
    </strong>
  );
}

function Attempt({ a, user, attempts, busy, save, add }) {
  const [retry, setRetry] = useState(false);
  const latest = attempts[0];
  if (!user) return <Link to="/ingresar">Inicia sesión para responder y guardar tu resultado</Link>;
  if (latest && !retry)
    return (
      <>
        {attempts.map((t, i) => (
          <p key={t.id}>
            Intento {attempts.length - i} · {t.score === null ? 'En revisión' : t.score + '/100'}{' '}
            {t.feedback && '— ' + t.feedback}
          </p>
        ))}
        {latest.score !== null && <button onClick={() => setRetry(true)}>Volver a practicar</button>}
      </>
    );
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        const answers = a.questions.map((q, i) =>
          a.manual ? data.get('q' + i) : Number(data.get('q' + i)),
        );
        save(
          '/' + a.id + '/submit',
          { answers },
          (r) => {
            add(r);
            setRetry(false);
          },
          a.manual ? 'Entrega enviada para revisión.' : 'Resultado guardado.',
        );
      }}
    >
      {a.questions.map((q, i) => (
        <fieldset key={i}>
          <legend>
            {i + 1}. {q.text}
          </legend>
          {a.manual ? (
            <textarea name={'q' + i} required maxLength={3000} aria-label={'Respuesta ' + (i + 1)} />
          ) : (
            q.options.map((o, j) => (
              <label key={j}>
                <input required type="radio" name={'q' + i} value={j} /> {o}
              </label>
            ))
          )}
        </fieldset>
      ))}
      <button disabled={busy}>{a.manual ? 'Enviar para revisión' : 'Calificar mi prueba'}</button>
      {retry && (
        <button type="button" onClick={() => setRetry(false)}>
          Cancelar
        </button>
      )}
    </form>
  );
}

function Review({ r, save, busy, done }) {
  return (
    <details>
      <summary>
        {r.title} · {r.name} · {new Date(r.submitted_at).toLocaleDateString('es-PA')}
      </summary>
      {r.questions.map((q, i) => (
        <div key={i}>
          <b>{q.text}</b>
          <p>{r.answers[i]}</p>
        </div>
      ))}
      {r.own ? (
        <p>Otro docente debe revisar tu entrega.</p>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            save(
              '/manage/' + r.id + '/review',
              { score: Number(f.get('score')), feedback: f.get('feedback') },
              done,
              'Calificación guardada.',
            );
          }}
        >
          <label>
            Nota sobre 100 · Mínimo {r.minimum}
            <input type="number" name="score" required min="0" max="100" />
          </label>
          <label>
            Comentario para el estudiante
            <textarea name="feedback" maxLength={1500} />
          </label>
          <button disabled={busy}>Guardar calificación</button>
        </form>
      )}
    </details>
  );
}

function Editor({ targets, save, busy, onPublish }) {
  const [manual, setManual] = useState(false);
  const [count, setCount] = useState(1);
  return (
    <details>
      <summary>+ Crear prueba</summary>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget,
            f = new FormData(form);
          const [scope, target] = f.get('target').split(':');
          const questions = Array.from({ length: count }, (_, i) => ({
            text: f.get('q' + i),
            ...(!manual && { options: f.getAll('o' + i), correct: Number(f.get('c' + i)) }),
          }));
          const data = {
            scope,
            target,
            title: f.get('title'),
            minimum: Number(f.get('minimum')),
            manual,
            questions,
          };
          save(
            '/manage/create',
            data,
            (result) => {
              onPublish({
                ...result,
                ...data,
                module_id: scope === 'module' ? target : null,
                unit_id: scope === 'unit' ? target : null,
              });
              form.reset();
              setCount(1);
              setManual(false);
              form.closest('details').open = false;
            },
            'Prueba publicada.',
          );
        }}
      >
        <label>
          Evaluar
          <select name="target">
            {targets.map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label>
          Título
          <input name="title" required maxLength={140} placeholder="Ej. Interpretar una gráfica" />
        </label>
        <label>
          Corrección
          <select
            value={manual ? 'manual' : 'auto'}
            onChange={(e) => setManual(e.target.value === 'manual')}
          >
            <option value="auto">Automática · selección única</option>
            <option value="manual">Docente · respuesta abierta</option>
          </select>
        </label>
        <label>
          Nota mínima sobre 100
          <input type="number" name="minimum" required min="1" max="100" defaultValue="70" />
        </label>
        {!manual && <p>Marca la opción correcta de cada pregunta. Todas valen lo mismo.</p>}
        {Array.from({ length: count }, (_, i) => (
          <fieldset key={i}>
            <legend>Pregunta {i + 1}</legend>
            <textarea
              name={'q' + i}
              required
              maxLength={600}
              aria-label={'Enunciado ' + (i + 1)}
              placeholder="Escribe el enunciado"
            />
            {!manual &&
              [0, 1, 2].map((j) => (
                <div className="answer-row" key={j}>
                  <input
                    type="radio"
                    name={'c' + i}
                    value={j}
                    required
                    aria-label={'Correcta ' + (j + 1)}
                  />
                  <input
                    name={'o' + i}
                    required
                    maxLength={200}
                    aria-label={'Opción ' + (j + 1)}
                    placeholder={'Opción ' + (j + 1)}
                  />
                </div>
              ))}
          </fieldset>
        ))}
        {count < 15 && (
          <button type="button" onClick={() => setCount(count + 1)}>
            + Pregunta
          </button>
        )}
        {count > 1 && (
          <button type="button" onClick={() => setCount(count - 1)}>
            Quitar última
          </button>
        )}
        <button disabled={busy}>Publicar prueba</button>
      </form>
    </details>
  );
}
