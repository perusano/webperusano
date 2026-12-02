(() => {
  'use strict';
  if (window.location.protocol !== 'file:') {
    document.querySelectorAll('[data-web-path]').forEach((a) => {
      const target = a.getAttribute('data-web-path');
      if (target && target.startsWith('/')) {
        a.setAttribute('href', target);
      }
    });
  }
})();
