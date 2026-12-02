(() => {
  'use strict';
  const target = window.location.protocol === 'file:' ? './software/index.html' : '/software/';
  window.location.replace(target);
})();
