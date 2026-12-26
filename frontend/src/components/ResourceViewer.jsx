import { useState } from 'react';

function getEmbedTarget(rawUrl) {
  try {
    const url = new URL(rawUrl);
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
    if (host === 'canva.com' || host.endsWith('.canva.com')) {
      const pathParts = url.pathname.split('/').filter(Boolean);
      const designIndex = pathParts.indexOf('design');
      const designId = designIndex >= 0 ? pathParts[designIndex + 1] : null;
      return designId && /^[A-Za-z0-9_-]+$/.test(designId)
        ? { type: 'canva', url: 'https://www.canva.com/design/' + designId + '/view?embed' }
        : null;
    }
    return null;
  } catch {
    return null;
  }
}

export default function ResourceViewer({ resource }) {
  const [isOpen, setIsOpen] = useState(false);
  const target = getEmbedTarget(resource.external_url || '');
  if (!target) {
    return <a className="academic-resource-link" href={resource.external_url} target="_blank" rel="noopener noreferrer">{resource.title}</a>;
  }

  const label = target.type === 'canva' ? 'presentación' : 'video';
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
          Abrir en {target.type === 'canva' ? 'Canva' : 'YouTube'}
        </a>
      </div>
      {isOpen && (
        <div className="academic-resource-viewer__frame">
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
