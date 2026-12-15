/* Light theme (light background) and dark theme (dark background), shared by all pages.
   Load it in the <head>, so the page appears with the right theme straight away.
   The theme is applied ONLY through the attribute data-site-theme="light" | "dark" on <html>; the CSS (css/style.css)
   reads that and nothing else, so no external factor (browser, app, viewer) can interfere.
   Which theme to pick, in order of priority:
     1. the choice made with the #b-theme button, remembered by the browser (localStorage, if available);
     2. the theme of the viewer hosting the page, if it exposes one through the data-theme attribute;
     3. the operating system setting (prefers-color-scheme).
   The simulations (Lab in lab.js) watch data-site-theme and recolour their figures by themselves. */
(() => {
  const KEY = 'fdt-theme', OLD_KEY = 'fdt-tema';
  const root = document.documentElement;
  const system = matchMedia('(prefers-color-scheme: dark)');

  // 1. choice saved on a previous visit (localStorage may be missing or blocked)
  // (OLD_KEY is the name used by earlier versions of the site: still read, so a saved choice is not lost)
  let chosen = null;
  try { chosen = localStorage.getItem(KEY) || localStorage.getItem(OLD_KEY); } catch (e) {}
  if (chosen !== 'light' && chosen !== 'dark') chosen = null;

  // theme to use when the user has not chosen: 2. viewer, 3. operating system
  const external = () => root.dataset.theme === 'dark' || root.dataset.theme === 'light'
    ? root.dataset.theme
    : (system.matches ? 'dark' : 'light');

  let btn = null;
  // set data-site-theme and update the button
  function apply() {
    root.dataset.siteTheme = chosen || external();
    if (!btn) return;
    // the button shows only the icon of the theme it switches to: the moon in the light theme, the sun in the dark theme;
    // aria-label (screen readers) and title (mouse-over tooltip) say it in words
    const dark = root.dataset.siteTheme === 'dark';
    btn.toggleAttribute('data-dark', dark);
    const caption = dark ? 'Passa al tema chiaro' : 'Passa al tema scuro';
    btn.setAttribute('aria-label', caption);
    btn.title = caption;
  }
  apply();

  // until the user chooses, follow theme changes of the system and of the viewer
  if (system.addEventListener) system.addEventListener('change', apply);
  new MutationObserver(apply).observe(root, { attributes: true, attributeFilter: ['data-theme'] });

  document.addEventListener('DOMContentLoaded', () => {
    btn = document.getElementById('b-theme');
    if (!btn) return;
    apply();
    btn.addEventListener('click', () => {
      chosen = root.dataset.siteTheme === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem(KEY, chosen); } catch (e) {}
      apply();
    });
  });
})();
