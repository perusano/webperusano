/**
 * Perú Sano SRL (www.perusanoapp.com)
 * Normalización de URLs limpias (SEO canónico sin exponer /index.html):
 *  - En producción (http/https): elimina /index.html de la barra de direcciones si alguien entra por un enlace antiguo.
 *  - En apertura local (file://): resuelve enlaces de directorio (./software/, ../) hacia index.html sin romper pruebas locales.
 */
(() => {
  'use strict';

  const isFile = window.location.protocol === 'file:';

  // 1. En web, ocultar /index.html inmediatamente en la barra de direcciones para evitar duplicidad SEO
  if (!isFile && /\/index\.html$/i.test(window.location.pathname)) {
    const cleanPath = window.location.pathname.replace(/\/index\.html$/i, '/') || '/';
    try {
      window.history.replaceState(null, '', cleanPath + window.location.search + window.location.hash);
    } catch (_e) {}
  }

  function normalizeLinks() {
    if (!isFile) {
      document.querySelectorAll('a[data-web-path]').forEach((a) => {
        const target = a.getAttribute('data-web-path');
        if (target && target.startsWith('/')) {
          a.setAttribute('href', target);
        }
      });
      return;
    }

    // Solo en file:// (apertura local desde disco): añade index.html a enlaces de carpeta
    document.querySelectorAll('a[href]').forEach((a) => {
      const href = a.getAttribute('href') || '';
      if (!href || /^(https?:|mailto:|tel:|#)/i.test(href)) return;
      const hashIdx = href.indexOf('#');
      const base = hashIdx >= 0 ? href.slice(0, hashIdx) : href;
      const hash = hashIdx >= 0 ? href.slice(hashIdx) : '';
      if (base.endsWith('/')) {
        a.setAttribute('href', base + 'index.html' + hash);
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', normalizeLinks);
  } else {
    normalizeLinks();
  }
})();
