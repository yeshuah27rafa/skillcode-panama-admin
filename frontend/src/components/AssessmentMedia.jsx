import { useEffect, useRef, useState } from 'react';
import ResourceViewer from './ResourceViewer';

export function parseLink(raw = '') {
  let value = raw.trim();
  if (!value) return {};
  const frame = value.match(/<iframe\b[^>]*\bsrc\s*=\s*["']([^"']+)["'][^>]*>/i);
  if (frame) value = frame[1].replace(/&amp;/g, '&');
  const ratio = 100 / Number(raw.match(/padding-top\s*:\s*([\d.]+)%/i)?.[1]);
  try {
    if (!/^https?:\/\//i.test(value) && /^(?:www\.)?[\w-]+(?:\.[\w-]+)+(:\d+)?(\/|$)/i.test(value))
      value = 'https://' + value;
    const u = new URL(value);
    if (!['http:', 'https:'].includes(u.protocol) || u.username || u.password || u.href.length > 2048)
      throw Error();
    if (u.protocol === 'http:' && /(^|\.)canva\.com$/.test(u.hostname)) u.protocol = 'https:';
    return { link: u.href, ...(ratio >= 0.2 && ratio <= 5 ? { ratio } : {}) };
  } catch {
    return { error: 'Usa un enlace web válido o el código de inserción de Canva.' };
  }
}

function Drawing({ lines, events }) {
  return (
    <svg
      className={'answer-sketch' + (events ? ' is-editable' : '')}
      role="img"
      aria-label={events ? 'Lienzo para dibujar' : 'Dibujo entregado'}
      viewBox="0 0 640 360"
      {...events}
    >
      <g fill="none" stroke="#12544e" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
        {lines.map((line, i) =>
          line.length === 1 ? (
            <circle key={i} cx={line[0][0]} cy={line[0][1]} r="1" />
          ) : (
            <polyline key={i} points={line.map((p) => p.join(',')).join(' ')} />
          ),
        )}
      </g>
    </svg>
  );
}

function Sketchpad({ lines, onChange, remove }) {
  const active = useRef(null);
  const total = lines.reduce((n, line) => n + line.length, 0);
  function point(e) {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(
      e.currentTarget.getScreenCTM().inverse(),
    );
    return [Math.min(640, Math.max(0, Math.round(p.x))), Math.min(360, Math.max(0, Math.round(p.y)))];
  }
  function stop(e) {
    if (active.current === e.pointerId) active.current = null;
  }
  const events = {
    onPointerDown(e) {
      if (e.button !== 0 || active.current !== null || lines.length >= 180 || total >= 3500) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      active.current = e.pointerId;
      onChange([...lines, [point(e)]]);
    },
    onPointerMove(e) {
      if (active.current !== e.pointerId || total >= 3500 || !lines.length) return;
      const p = point(e),
        current = lines.at(-1),
        last = current.at(-1);
      if (Math.hypot(p[0] - last[0], p[1] - last[1]) < 2) return;
      onChange([...lines.slice(0, -1), [...current, p]]);
    },
    onPointerCancel: stop,
    onPointerUp: stop,
    onLostPointerCapture: stop,
  };
  return (
    <div>
      <p>Dibuja con el dedo, el lápiz o el ratón.</p>
      <Drawing lines={lines} events={events} />
      {(total >= 3500 || lines.length >= 180) && (
        <p role="status">Lienzo lleno. Deshaz un trazo para seguir.</p>
      )}
      <button type="button" disabled={!lines.length} onClick={() => onChange(lines.slice(0, -1))}>
        Deshacer trazo
      </button>
      <button type="button" onClick={remove}>
        Quitar dibujo
      </button>
    </div>
  );
}

export function Materials({ value, preview = false }) {
  const { file, link, ratio, drawing } = value;
  return (
    <>
      {link && (
        <ResourceViewer
          key={link}
          initiallyOpen={preview}
          resource={{
            external_url: link,
            title: new URL(link).hostname,
            metadata: { embedAspectRatio: ratio },
          }}
        />
      )}
      {file && (
        <div className="question-asset">
          {file.type === 'pdf' ? (
            <iframe src={file.url} title="PDF de la pregunta" loading="lazy" />
          ) : (
            <img src={file.url} alt="Imagen de la pregunta" loading="lazy" />
          )}
          <a href={file.url} target="_blank" rel="noopener noreferrer">
            {file.type === 'pdf' ? 'Abrir PDF' : 'Ampliar imagen'}
          </a>
        </div>
      )}
      {drawing?.length > 0 && <Drawing lines={drawing} />}
    </>
  );
}

export function ResponseView({ answer }) {
  if (typeof answer === 'string') return <p>{answer}</p>;
  return (
    <div>
      {answer.text && <p>{answer.text}</p>}
      <Materials value={answer} />
    </div>
  );
}

export function LinkField({ raw, change, index }) {
  const target = parseLink(raw);
  return (
    <div className="question-link">
      <label>
        Enlace opcional
        <input
          type="text"
          value={raw}
          maxLength={8192}
          placeholder="Canva, YouTube u otro enlace web"
          aria-label={'Enlace ' + (index + 1)}
          onChange={(e) => change(e.target.value)}
        />
      </label>
      {raw && (
        <button type="button" onClick={() => change('')}>
          Quitar enlace
        </button>
      )}
      {target.error ? <p role="alert">{target.error}</p> : <Materials value={target} preview />}
    </div>
  );
}

export function FileField({ file, change, index }) {
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    if (!file) {
      setUrl('');
      return;
    }
    const src = URL.createObjectURL(file);
    setUrl(src);
    return () => URL.revokeObjectURL(src);
  }, [file]);
  return (
    <div className="question-file">
      <label>
        Imagen o PDF opcional
        <input
          type="file"
          aria-label={'Archivo ' + (index + 1)}
          accept="application/pdf,image/png,image/jpeg,image/gif,image/webp"
          onChange={(e) => {
            const f = e.target.files[0];
            e.target.value = '';
            if (!f) return;
            if (
              !['application/pdf', 'image/png', 'image/jpeg', 'image/gif', 'image/webp'].includes(
                f.type,
              ) ||
              f.size > 15 * 1024 * 1024 ||
              !f.size
            ) {
              setError('Elige un PDF, PNG, JPG, WebP o GIF de hasta 15 MB.');
              return;
            }
            setError('');
            change(f);
          }}
        />
      </label>
      {error && <p role="alert">{error}</p>}
      {file && (
        <>
          <p>{file.name}</p>
          <button
            type="button"
            onClick={() => {
              change(null);
              setError('');
            }}
          >
            Quitar archivo
          </button>
          {url && (
            <Materials
              value={{ file: { url, type: file.type === 'application/pdf' ? 'pdf' : 'image' } }}
            />
          )}
        </>
      )}
    </div>
  );
}

export function OpenAnswers({ a, save, busy, add, cancel }) {
  const [draft, setDraft] = useState(() =>
    a.questions.map(() => ({ text: '', raw: '', drawing: [], open: false })),
  );
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState('');
  const top = useRef(null);
  function change(i, patch) {
    setDraft((old) => old.map((d, j) => (i === j ? { ...d, ...patch } : d)));
    setError('');
  }
  function review(next) {
    setChecking(next);
    top.current?.scrollIntoView({ block: 'start' });
  }
  const answers = draft.map((d) => ({ text: d.text.trim(), ...parseLink(d.raw), drawing: d.drawing }));
  return (
    <form
      ref={top}
      className="open-answers"
      onSubmit={(e) => {
        e.preventDefault();
        const bad = answers.findIndex((v) => v.error || (!v.text && !v.link && !v.drawing.length));
        if (bad !== -1) {
          setError(
            'Pregunta ' +
              (bad + 1) +
              '. ' +
              (answers[bad].error || 'Escribe, pega un enlace o dibuja tu respuesta.'),
          );
          return;
        }
        if (!checking) {
          review(true);
          return;
        }
        save('/' + a.id + '/submit', { answers }, add, 'Entrega enviada para revisión.');
      }}
    >
      <h3>{checking ? 'Revisa tu entrega' : 'Responde con texto, un enlace o un dibujo'}</h3>
      {!checking && (
        <p>Puedes combinar los tres. Si compartes un enlace, comprueba que tu docente pueda abrirlo.</p>
      )}
      {a.questions.map((q, i) => {
        const d = draft[i];
        return (
          <fieldset key={i} disabled={busy}>
            <legend>
              {i + 1}. {q.text}
            </legend>
            <Materials value={q} />
            {checking ? (
              <>
                <ResponseView answer={answers[i]} />
                <button type="button" onClick={() => review(false)}>
                  Editar respuesta
                </button>
                {d.raw && (
                  <button
                    type="button"
                    onClick={() => {
                      change(i, { raw: '' });
                      review(false);
                    }}
                  >
                    Quitar enlace
                  </button>
                )}
                {d.drawing.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      change(i, { drawing: [], open: false });
                      review(false);
                    }}
                  >
                    Quitar dibujo
                  </button>
                )}
              </>
            ) : (
              <>
                <textarea
                  value={d.text}
                  maxLength={3000}
                  aria-label={'Respuesta ' + (i + 1)}
                  placeholder="Escribe aquí tu respuesta"
                  onChange={(e) => change(i, { text: e.target.value })}
                />
                <LinkField raw={d.raw} index={i} change={(raw) => change(i, { raw })} />
                {d.open ? (
                  <Sketchpad
                    lines={d.drawing}
                    onChange={(drawing) => change(i, { drawing })}
                    remove={() => change(i, { drawing: [], open: false })}
                  />
                ) : (
                  <button type="button" onClick={() => change(i, { open: true })}>
                    Añadir dibujo
                  </button>
                )}
              </>
            )}
          </fieldset>
        );
      })}
      {error && <p role="alert">{error}</p>}
      {checking && (
        <p>
          Tras confirmar, tu docente recibirá estas respuestas y podrás ver su nota cuando las revise.
        </p>
      )}
      <button type="submit" disabled={busy}>
        {checking ? 'Confirmar y enviar' : 'Revisar antes de enviar'}
      </button>
      {cancel && (
        <button type="button" disabled={busy} onClick={cancel}>
          Cancelar intento
        </button>
      )}
    </form>
  );
}
