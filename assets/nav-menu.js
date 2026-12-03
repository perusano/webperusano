/**
 * Perú Sano SRL (www.perusanoapp.com)
 * Controlador DRY del botón hamburguesa para navegación móvil (< 640px).
 * - CSP estricta (cero inline JS), accesible (aria-expanded / Escape / click fuera).
 */
(() => {
  'use strict';

  function initMobileMenus() {
    document.querySelectorAll('[data-mobile-menu-btn]').forEach((btn) => {
      const targetId = btn.getAttribute('aria-controls');
      const panel = targetId ? document.getElementById(targetId) : null;
      if (!panel) return;

      const iconOpen = btn.querySelector('[data-icon-open]');
      const iconClose = btn.querySelector('[data-icon-close]');

      const setOpen = (open) => {
        btn.setAttribute('aria-expanded', String(open));
        panel.classList.toggle('hidden', !open);
        if (iconOpen) iconOpen.classList.toggle('hidden', open);
        if (iconClose) iconClose.classList.toggle('hidden', !open);
      };

      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const isOpen = btn.getAttribute('aria-expanded') === 'true';
        setOpen(!isOpen);
      });

      panel.querySelectorAll('a').forEach((link) => {
        link.addEventListener('click', () => setOpen(false));
      });

      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && btn.getAttribute('aria-expanded') === 'true') {
          setOpen(false);
          btn.focus();
        }
      });

      document.addEventListener('click', (e) => {
        if (
          btn.getAttribute('aria-expanded') === 'true' &&
          !panel.contains(e.target) &&
          !btn.contains(e.target)
        ) {
          setOpen(false);
        }
      });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initMobileMenus);
  } else {
    initMobileMenus();
  }
})();
