// Applies the saved light, dark or system appearance before first paint (kept out of the
// HTML for the CSP). The choice is stored in localStorage; "system" follows the device.
(function () {
  'use strict';

  var KEY = 'lovenest-admin-theme';
  var MODES = ['light', 'dark', 'system'];
  var mq = window.matchMedia('(prefers-color-scheme: dark)');
  var memoryMode = null;

  function getMode() {
    if (memoryMode) return memoryMode;
    try {
      var saved = window.localStorage.getItem(KEY);
      return MODES.indexOf(saved) === -1 ? 'system' : saved;
    } catch (e) {
      return 'system';
    }
  }

  function resolve(mode) {
    return mode === 'system' ? (mq.matches ? 'dark' : 'light') : mode;
  }

  function apply() {
    var mode = getMode();
    var theme = resolve(mode);
    var root = document.documentElement;
    root.setAttribute('data-bs-theme', theme);
    root.setAttribute('data-theme-mode', mode);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#0D1015' : '#FFFFFF');
  }

  apply();
  if (mq.addEventListener) mq.addEventListener('change', apply);
  else if (mq.addListener) mq.addListener(apply);

  window.LoveNestTheme = {
    modes: MODES,
    getMode: getMode,
    getTheme: function () { return resolve(getMode()); },
    setMode: function (mode) {
      if (MODES.indexOf(mode) === -1) mode = 'system';
      memoryMode = mode;
      try { window.localStorage.setItem(KEY, mode); } catch (e) { /* storage blocked: keep for this visit */ }
      apply();
      window.dispatchEvent(new CustomEvent('lovenest:themechange', { detail: { mode: mode, theme: resolve(mode) } }));
    },
  };
})();
