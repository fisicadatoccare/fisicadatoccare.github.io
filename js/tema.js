/* Tema «light» (sfondo chiaro) e «dark» (sfondo scuro), comune a tutte le pagine.
   Va caricato nel <head>, così la pagina compare subito con il tema giusto.
   Il tema si applica SOLO con l'attributo data-tema="light" | "dark" su <html>; il CSS (css/stile.css)
   legge quello e nient'altro. Così nessun fattore esterno (browser, app, visualizzatore) può interferire.
   Quale tema scegliere, in ordine di priorità:
     1. la scelta fatta con il pulsante #b-tema, ricordata nel browser (localStorage, se disponibile);
     2. il tema del visualizzatore che ospita la pagina, se lo comunica con l'attributo data-theme;
     3. l'impostazione del sistema operativo (prefers-color-scheme).
   Le simulazioni (Lab in lab.js) osservano data-tema e ricolorano le figure da sole. */
(() => {
  const KEY = 'fdt-tema';
  const root = document.documentElement;
  const sistema = matchMedia('(prefers-color-scheme: dark)');

  // 1. scelta salvata in una visita precedente (localStorage può mancare o essere bloccato)
  let scelto = null;
  try { scelto = localStorage.getItem(KEY); } catch (e) {}
  if (scelto !== 'light' && scelto !== 'dark') scelto = null;

  // tema da usare quando l'utente non ha scelto: 2. visualizzatore, 3. sistema operativo
  const esterno = () => root.dataset.theme === 'dark' || root.dataset.theme === 'light'
    ? root.dataset.theme
    : (sistema.matches ? 'dark' : 'light');

  let btn = null;
  // imposta data-tema e aggiorna il pulsante
  function applica() {
    root.dataset.tema = scelto || esterno();
    if (!btn) return;
    // il pulsante mostra solo l'icona del tema verso cui si passa: nel tema light la luna, nel tema dark il sole;
    // aria-label (lettori di schermo) e title (suggerimento al passaggio del mouse) lo dicono a parole
    const dark = root.dataset.tema === 'dark';
    btn.toggleAttribute('data-dark', dark);
    const testo = dark ? 'Passa alla versione giorno, a sfondo chiaro' : 'Passa alla versione notte, a sfondo scuro';
    btn.setAttribute('aria-label', testo);
    btn.title = testo;
  }
  applica();

  // finché l'utente non sceglie, si seguono i cambi di tema del sistema e del visualizzatore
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
