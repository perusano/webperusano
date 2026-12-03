/**
 * Perú Sano SRL (www.perusanoapp.com)
 * Controlador desacoplado del Hero con Buscador inteligente en portada raíz (/).
 * - Cero inline scripts (CSP estricta), cero innerHTML (DOM seguro), bilingüe ES/EN.
 */
(() => {
  'use strict';

  const isWeb = window.location.protocol === 'http:' || window.location.protocol === 'https:';
  const isEn = () => document.documentElement.lang === 'en';

  const CATALOG = {
    software: {
      route: isWeb ? '/software/' : './software/index.html',
      services: [
        { hash: '#activar', es: 'Plan Todo Incluido (Desde $50 USD)', en: 'All-Inclusive Plan (From $50 USD)' },
        { hash: '#activar', es: 'Multi-sede / Campañas Masivas', en: 'Multi-Branch / Mass Campaigns' },
        { hash: '', es: 'App Android Offline + Marca Blanca', en: 'Offline Android App + White Label' }
      ],
      scopes: [
        { es: 'Perú', en: 'Peru' },
        { es: 'Brasil', en: 'Brazil' },
        { es: 'Colombia', en: 'Colombia' },
        { es: 'EE. UU.', en: 'USA' },
        { es: 'Chile', en: 'Chile' },
        { es: 'Argentina', en: 'Argentina' }
      ]
    },
    empresas: {
      route: isWeb ? '/empresas/' : './empresas/index.html',
      services: [
        { hash: '#solicitud', es: 'Desinfección Vehicular SENASA 24/7', en: '24/7 SENASA Vehicle Disinfection' },
        { hash: '#solicitud', es: 'Saneamiento Ambiental (Locales)', en: 'Environmental Sanitation (Facilities)' },
        { hash: '#solicitud', es: 'Limpieza de Reservorios de Agua', en: 'Water Tank Cleaning & Disinfection' },
        { hash: '#solicitud', es: 'Fumigación Cuarentenaria', en: 'Quarantine Fumigation' }
      ],
      scopes: [
        { es: 'Despacho 24/7 · Nacional', en: '24/7 Dispatch · Nationwide' },
        { es: 'Servicios Programados · Perú', en: 'Scheduled Service · Peru' }
      ]
    },
    mpv: {
      route: isWeb ? '/mesa-de-partes/' : './mesa-de-partes/index.html',
      blank: true,
      services: [
        { hash: '', es: 'Presentar Expediente / Solicitud', en: 'Submit Filing / Request' },
        { hash: '', es: 'Contratos / Gerencia General', en: 'Contracts / General Management' },
        { hash: '', es: 'Facturas / Administración', en: 'Invoices / Administration' }
      ],
      scopes: [
        { es: 'Atención Digital 24/7', en: '24/7 Digital Reception' }
      ]
    }
  };

  function fillSelect(selectEl, items, prevIdx) {
    if (!selectEl) return;
    const en = isEn();
    const frag = document.createDocumentFragment();
    items.forEach((item, idx) => {
      const opt = document.createElement('option');
      opt.value = String(idx);
      opt.textContent = en ? item.en : item.es;
      frag.appendChild(opt);
    });
    selectEl.replaceChildren(frag);
    if (typeof prevIdx === 'number' && prevIdx >= 0 && prevIdx < items.length) {
      selectEl.selectedIndex = prevIdx;
    }
  }

  function init() {
    const form = document.getElementById('hero-finder-form');
    const divSel = document.getElementById('hero-finder-division');
    const srvSel = document.getElementById('hero-finder-service');
    const scpSel = document.getElementById('hero-finder-scope');
    if (!form || !divSel || !srvSel || !scpSel) return;

    const syncOptions = (preserveSelection) => {
      const key = CATALOG[divSel.value] ? divSel.value : 'software';
      const cfg = CATALOG[key];
      const prevSrv = preserveSelection ? srvSel.selectedIndex : 0;
      const prevScp = preserveSelection ? scpSel.selectedIndex : 0;
      fillSelect(srvSel, cfg.services, prevSrv);
      fillSelect(scpSel, cfg.scopes, prevScp);
    };

    divSel.addEventListener('change', () => syncOptions(false));
    window.addEventListener('perusano:langchange', () => syncOptions(true));
    syncOptions(false);

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const key = CATALOG[divSel.value] ? divSel.value : 'software';
      const cfg = CATALOG[key];
      const srv = cfg.services[srvSel.selectedIndex] || cfg.services[0];
      const langQuery = isEn() ? '?lang=en' : '';
      const targetUrl = cfg.route + langQuery + (srv && srv.hash ? srv.hash : '');

      if (cfg.blank) {
        window.open(targetUrl, '_blank', 'noopener,noreferrer');
      } else {
        window.location.href = targetUrl;
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
