/**
 * Perú Sano SRL (www.perusanoapp.com)
 * Controlador desacoplado de las 2 tarjetas-buscador en portada raíz (/).
 * - Cero inline scripts (CSP estricta), cero innerHTML (DOM seguro), bilingüe ES/EN.
 */
(() => {
  'use strict';

  const isWeb = window.location.protocol === 'http:' || window.location.protocol === 'https:';
  const isEn = () => document.documentElement.lang === 'en';

  const ROUTES = {
    software: isWeb ? '/software/' : './software/index.html',
    empresas: isWeb ? '/empresas/' : './empresas/index.html'
  };

  const OPTIONS = {
    'sw-service': [
      { hash: '#activar', es: 'Todo Incluido ($50 USD)', en: 'All-Inclusive ($50 USD)' },
      { hash: '#activar', es: 'Multi-sede / Campañas', en: 'Multi-Branch / Campaigns' },
      { hash: '', es: 'App Android Offline', en: 'Offline Android App' }
    ],
    'sw-country': [
      { es: 'Perú', en: 'Peru' },
      { es: 'Brasil', en: 'Brazil' },
      { es: 'Colombia', en: 'Colombia' },
      { es: 'EE. UU.', en: 'USA' },
      { es: 'Chile', en: 'Chile' },
      { es: 'Argentina', en: 'Argentina' }
    ],
    'emp-service': [
      { hash: '#solicitud', es: 'Desinfección Vehicular', en: 'Vehicle Disinfection' },
      { hash: '#solicitud', es: 'Saneamiento de Locales', en: 'Facility Sanitation' },
      { hash: '#solicitud', es: 'Reservorios de Agua', en: 'Water Tanks Cleaning' },
      { hash: '#solicitud', es: 'Fumigación Cuarentenaria', en: 'Quarantine Fumigation' }
    ],
    'emp-scope': [
      { es: '24/7', en: '24/7' },
      { es: 'Nacional', en: 'Nationwide' }
    ]
  };

  function populateSelect(id, preserve) {
    const sel = document.getElementById(id);
    const list = OPTIONS[id];
    if (!sel || !list) return;
    const prev = preserve ? sel.selectedIndex : 0;
    const en = isEn();
    const frag = document.createDocumentFragment();
    list.forEach((item, idx) => {
      const opt = document.createElement('option');
      opt.value = String(idx);
      opt.textContent = en ? item.en : item.es;
      frag.appendChild(opt);
    });
    sel.replaceChildren(frag);
    if (prev >= 0 && prev < list.length) sel.selectedIndex = prev;
  }

  function syncAll(preserve) {
    Object.keys(OPTIONS).forEach((id) => populateSelect(id, preserve));
  }

  function bindCardForm(formId, routeKey, serviceSelectId) {
    const form = document.getElementById(formId);
    const srvSel = document.getElementById(serviceSelectId);
    if (!form || !srvSel) return;
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const list = OPTIONS[serviceSelectId] || [];
      const chosen = list[srvSel.selectedIndex] || list[0];
      const langQuery = isEn() ? '?lang=en' : '';
      const hash = chosen && chosen.hash ? chosen.hash : '';
      window.location.href = ROUTES[routeKey] + langQuery + hash;
    });
  }

  function init() {
    syncAll(false);
    bindCardForm('finder-software-form', 'software', 'sw-service');
    bindCardForm('finder-empresas-form', 'empresas', 'emp-service');
    window.addEventListener('perusano:langchange', () => syncAll(true));
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
