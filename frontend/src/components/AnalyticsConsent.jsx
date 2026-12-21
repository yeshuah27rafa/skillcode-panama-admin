import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';

const MEASUREMENT_ID = import.meta.env.VITE_GA_MEASUREMENT_ID;

function readConsent() {
  try {
    return localStorage.getItem('skillcode_analytics_consent') || 'unset';
  } catch {
    return 'unset';
  }
}

export default function AnalyticsConsent() {
  const location = useLocation();
  const [consent, setConsent] = useState(readConsent);

  useEffect(() => {
    const reopen = () => setConsent('unset');
    window.addEventListener('skillcode:open-consent', reopen);
    return () => window.removeEventListener('skillcode:open-consent', reopen);
  }, []);

  useEffect(() => {
    if (!MEASUREMENT_ID || consent !== 'accepted' || navigator.doNotTrack === '1') return;

    if (!window.gtag) {
      window.dataLayer = window.dataLayer || [];
      window.gtag = function gtag() { window.dataLayer.push(arguments); };
      window.gtag('js', new Date());
      window.gtag('config', MEASUREMENT_ID, { send_page_view: false });
    }

    if (!document.getElementById('skillcode-ga4')) {
      const script = document.createElement('script');
      script.id = 'skillcode-ga4';
      script.async = true;
      script.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(MEASUREMENT_ID);
      document.head.appendChild(script);
    }

    window.gtag('event', 'page_view', {
      page_path: location.pathname + location.search,
      page_title: document.title,
      page_location: window.location.href
    });
  }, [consent, location.pathname, location.search]);

  function choose(value) {
    if (MEASUREMENT_ID) {
      window['ga-disable-' + MEASUREMENT_ID] = value !== 'accepted';
    }
    try {
      localStorage.setItem('skillcode_analytics_consent', value);
    } catch {
      // Si el navegador bloquea el almacenamiento, la preferencia solo dura esta sesión.
    }
    setConsent(value);
  }

  if (!MEASUREMENT_ID || consent !== 'unset') return null;

  return (
    <aside className="analytics-consent" aria-label="Preferencias de analítica">
      <div className="analytics-consent__copy">
        <strong>Tu privacidad importa</strong>
        <p>Si aceptas, Google Analytics utilizará cookies para ayudarnos a entender el uso del sitio y mejorarlo. Puedes rechazar la medición sin perder ninguna función.</p>
        <a href="/privacidad">Consultar aviso de privacidad</a>
      </div>
      <div className="analytics-consent__actions">
        <button type="button" className="btn btn-outline" onClick={() => choose('rejected')}>Solo esenciales</button>
        <button type="button" className="btn btn-primary" onClick={() => choose('accepted')}>Aceptar analítica</button>
      </div>
    </aside>
  );
}
