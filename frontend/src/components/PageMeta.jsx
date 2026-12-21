import { useEffect } from 'react';

const SITE_URL = 'https://skillcodepanama.vercel.app';

export default function PageMeta({ title, description, noIndex = false }) {
  useEffect(() => {
    if (title) document.title = title;

    function setMeta(selector, attribute, value) {
      let element = document.head.querySelector(selector);
      if (!element) {
        element = document.createElement('meta');
        const [key, keyValue] = selector.match(/\[(name|property)="([^"]+)"\]/).slice(1);
        element.setAttribute(key, keyValue);
        document.head.appendChild(element);
      }
      element.setAttribute('content', value);
    }

    if (description) {
      setMeta('meta[name="description"]', 'content', description);
      setMeta('meta[property="og:description"]', 'content', description);
    }
    if (title) {
      setMeta('meta[property="og:title"]', 'content', title);
    }

    const canonicalUrl = SITE_URL + window.location.pathname;
    let canonical = document.head.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = canonicalUrl;
    setMeta('meta[property="og:url"]', 'content', canonicalUrl);

    let robots = document.head.querySelector('meta[name="robots"]');
    if (noIndex) {
      if (!robots) {
        robots = document.createElement('meta');
        robots.name = 'robots';
        document.head.appendChild(robots);
      }
      robots.content = 'noindex, nofollow';
    } else if (robots) {
      robots.remove();
    }
  }, [title, description, noIndex]);

  return null;
}
