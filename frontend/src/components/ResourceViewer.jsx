import { useState } from 'react';

function getEmbedTarget(rawUrl, savedAspectRatio) {
  try {
    const input = String(rawUrl || '').trim();
    if (!input) return null;

    // Canva entrega un fragmento HTML; extraemos el src del iframe y su proporción.
    const iframeMatch = input.match(/<iframe\b[^>]*\bsrc\s*=\s*["']([^"']+)["'][^>]*>/i);
    const ratioMatch = input.match(/padding-top\s*:\s*([\d.]+)%/i);
    const source = iframeMatch ? iframeMatch[1].replace(/&amp;/g, '&') : input;
    const url = new URL(/^https?:\/\//i.test(source) ? source : 'https://' + source);
    const hostname = url.hostname.toLowerCase();
    const host = hostname.startsWith('www.') ? hostname.slice(4) : hostname;
    if (['youtube.com', 'm.youtube.com', 'youtube-nocookie.com'].includes(host)) {
      const id = ['/shorts/', '/embed/', '/live/'].some((prefix) => url.pathname.startsWith(prefix))
        ? url.pathname.split('/')[2]
        : url.searchParams.get('v');
      return id && /^[A-Za-z0-9_-]{6,}$/.test(id)
        ? { type: 'youtube', url: 'https://www.youtube-nocookie.com/embed/' + id }
        : null;
    }
    if (host === 'youtu.be') {
      const id = url.pathname.split('/').filter(Boolean)[0];
      return id && /^[A-Za-z0-9_-]{6,}$/.test(id)
        ? { type: 'youtube', url: 'https://www.youtube-nocookie.com/embed/' + id }
        : null;
    }
    if (host === 'canva.link') {
      return { type: 'canva-short', url: url.toString() };
    }
    if (host === 'canva.com' || host.endsWith('.canva.com')) {
      const pathParts = url.pathname.split('/').filter(Boolean);
      const designIndex = pathParts.indexOf('design');
      const designId = designIndex >= 0 ? pathParts[designIndex + 1] : null;
      const hasViewPath = pathParts[pathParts.length - 1] === 'view';
      if (designId && /^[A-Za-z0-9_-]+$/.test(designId) && hasViewPath) {
        // Conserva el identificador completo del diseño y cualquier segmento de la URL oficial.
        url.searchParams.set('embed', '');
        const aspectRatio = ratioMatch ? 100 / Number(ratioMatch[1]) : Number(savedAspectRatio) || null;
        return {
          type: 'canva',
          url: url.toString(),
          aspectRatio: aspectRatio && Number.isFinite(aspectRatio) ? aspectRatio : null
        };
      }
      return null;
    }
    return null;
  } catch {
    return null;
  }
}

export default function ResourceViewer({ resource, initiallyOpen = false }) {
  const [isOpen, setIsOpen] = useState(initiallyOpen);
  const target = getEmbedTarget(resource.external_url || '', resource.metadata?.embedAspectRatio);
  if (!target) {
    return <a className="academic-resource-link" href={resource.external_url} target="_blank" rel="noopener noreferrer">{resource.title}</a>;
  }

  const isCanvaShort = target.type === 'canva-short';
  const label = target.type.startsWith('canva') ? 'presentación' : 'video';
  return (
    <div className="academic-resource-viewer">
      <div className="academic-resource-viewer__actions">
        <button
          type="button"
          className="academic-resource-link academic-resource-link--button"
          onClick={() => setIsOpen((open) => !open)}
          aria-expanded={isOpen}
        >
          {isOpen ? 'Ocultar ' + label : 'Ver ' + label + ' · ' + resource.title}
        </button>
        <a className="academic-resource-link" href={resource.external_url} target="_blank" rel="noopener noreferrer">
          Abrir en {target.type.startsWith('canva') ? 'Canva' : 'YouTube'}
        </a>
      </div>
      {isOpen && isCanvaShort && (
        <div className="academic-resource-viewer__notice">
          Este enlace corto de Canva no permite insertar la presentación directamente. Ábrela en Canva y copia el enlace público del diseño para mostrarla aquí.
          <a href={resource.external_url} target="_blank" rel="noopener noreferrer">Abrir presentación en Canva</a>
        </div>
      )}
      {isOpen && !isCanvaShort && (
        <div className="academic-resource-viewer__frame" style={target.aspectRatio ? { aspectRatio: String(target.aspectRatio) } : undefined}>
          <iframe
            src={target.url}
            title={resource.title}
            loading="lazy"
            allow={target.type === 'youtube' ? 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share' : 'fullscreen'}
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
        </div>
      )}
    </div>
  );
}
