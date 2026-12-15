/* Light theme (light background) and dark theme (dark background), shared by all pages.
   Load it in the <head>, so the page appears with the right theme straight away.
   The theme is applied ONLY through the attribute data-tema="light" | "dark" on <html>; the CSS (css/stile.css)
   reads that and nothing else, so no external factor (browser, app, viewer) can interfere.
   Which theme to pick, in order of priority:
     1. the choice made with the #b-tema button, remembered by the browser (localStorage, if available);
     2. the theme of the viewer hosting the page, if it exposes one through the data-theme attribute;
     3. the operating system setting (prefers-color-scheme).
   The simulations (Lab in lab.js) watch data-tema and recolour their figures by themselves. */
(() => {
  const KEY = 'fdt-tema';
  const root = document.documentElement;
  const sistema = matchMedia('(prefers-color-scheme: dark)');

  // 1. choice saved on a previous visit (localStorage may be missing or blocked)
  let scelto = null;
  try { scelto = localStorage.getItem(KEY); } catch (e) {}
  if (scelto !== 'light' && scelto !== 'dark') scelto = null;

  // theme to use when the user has not chosen: 2. viewer, 3. operating system
  const esterno = () => root.dataset.theme === 'dark' || root.dataset.theme === 'light'
    ? root.dataset.theme
    : (sistema.matches ? 'dark' : 'light');

  let btn = null;
  // set data-tema and update the button
  function applica() {
    root.dataset.tema = scelto || esterno();
    if (!btn) return;
    // the button shows only the icon of the theme it switches to: the moon in the light theme, the sun in the dark theme;
    // aria-label (screen readers) and title (mouse-over tooltip) say it in words
    const dark = root.dataset.tema === 'dark';
    btn.toggleAttribute('data-dark', dark);
    const testo = dark ? 'Passa al tema chiaro' : 'Passa al tema scuro';
    btn.setAttribute('aria-label', testo);
    btn.title = testo;
  }
  applica();

  // until the user chooses, follow theme changes of the system and of the viewer
  if (sistema.addEventListener) sistema.addEventListener('change', applica);
  new MutationObserver(applica).observe(root, { attributes: true, attributeFilter: ['data-theme'] });

  document.addEventListener('DOMContentLoaded', () => {
    btn = document.getElementById('b-tema');
    if (!btn) return;
    applica();
    btn.addEventListener('click', () => {
      scelto = root.dataset.tema === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem(KEY, scelto); } catch (e) {}
      applica();
    });
  });
})();
