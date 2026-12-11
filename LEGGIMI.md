# Fisica da toccare

Sito statico (HTML, CSS, JavaScript), senza backend né dipendenze da installare.

- `index.html`: indice dei capitoli
- `dinamica.html`: capitolo 1, i principi della dinamica
- `css/stile.css`: stile comune a tutte le pagine (colori: forza rosso, velocità blu, accelerazione viola)
- `js/lab.js`: piccola libreria comune per le simulazioni (tela ridimensionabile, animazione solo quando visibile, trascinamento, frecce vettoriali)
- `js/dinamica.js`: le simulazioni del capitolo 1

Per aggiungere un capitolo: copiare `dinamica.html` come modello, creare `js/<capitolo>.js` con le sue simulazioni
(ogni simulazione è un blocco che chiama `Lab.create`), e aggiungere una scheda in `index.html`.
Per provarlo in locale basta aprire `index.html` nel browser, oppure `python3 -m http.server` nella cartella.

## Regola del progetto: semplicità tecnica

Per scelta di Chris, tutto il sito resta così semplice anche nei capitoli futuri:
- solo HTML, CSS e JavaScript scritti a mano;
- nessun framework, nessuno strumento di build, nessuna dipendenza da installare (niente npm, bundler o librerie esterne);
- nessun backend: le pagine funzionano aprendo i file nel browser;
- le simulazioni usano la libreria comune `js/lab.js` e il foglio di stile comune `css/stile.css`.

## Regola del progetto: codice leggibile e commentato

- Nomi chiari e codice ordinato: una simulazione per blocco, stato, funzioni di supporto e disegno ben separati.
- Ogni file si apre con un commento che dice che cosa contiene.
- Ogni simulazione ha un commento iniziale che spiega che cosa mostra, il modello fisico usato e le unità di misura.
- Si commentano in modo conciso ma esaustivo le formule fisiche, le scale (pixel per metro, pixel per newton), le costanti e ogni passaggio non ovvio; non si commenta ciò che il codice dice già da sé.
- I commenti sono in italiano.

## Licenze

- Codice (HTML, CSS, JavaScript): licenza MIT, file `LICENSE`.
- Testi, figure ed esercizi: CC BY-SA 4.0, file `LICENZA-CONTENUTI.md`.
Ogni pagina riporta le due licenze nel piè di pagina (`<small class="lic">`).

## Pubblicazione

Il sito è pubblicato con GitHub Pages dal ramo `main` del repository
`fisicadatoccare/fisicadatoccare.github.io`, all'indirizzo https://fisicadatoccare.github.io.
I file di questa cartella vanno copiati nella radice del repository; il file vuoto `.nojekyll`
dice a GitHub Pages di servire i file così come sono, senza elaborarli.

## Tema giorno e notte

`js/tema.js` va caricato nel `<head>` di ogni pagina. All'inizio il sito segue il sistema operativo
(o il visualizzatore che lo ospita, tramite `data-theme`). Il pulsante `#b-tema` nella barra in alto, con la sola icona
della luna o del sole, scrive la scelta in un attributo proprio, `data-tema`, che ha la precedenza e viene ricordato.
Ogni colore in `css/stile.css` è definito una volta con `light-dark(giorno, notte)`; le simulazioni leggono i colori
da lì tramite `Lab.C` e si ridisegnano da sole al cambio di tema. Una nuova pagina deve solo includere `js/tema.js` e il pulsante.
