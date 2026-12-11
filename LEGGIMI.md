# Fisica da toccare

Spiegazioni di fisica per il liceo in cui ogni idea si può provare con le mani: il testo si alterna a piccole
simulazioni interattive (cursori, frecce da trascinare, esperimenti in movimento).

Il sito è online all'indirizzo https://fisicadatoccare.github.io.

## Capitoli

- **I principi della dinamica**: forze come vettori, inerzia, F = m a, peso e caduta libera, azione e reazione, con un quiz finale.

## Come aprirlo sul proprio computer

Il sito è fatto solo di file statici, senza nulla da installare: basta aprire `index.html` nel browser.
In alternativa, dalla cartella del sito: `python3 -m http.server`, poi visitare http://localhost:8000.

## Com'è organizzato

- `index.html`: indice dei capitoli
- `dinamica.html`: capitolo 1, i principi della dinamica
- `css/stile.css`: stile comune a tutte le pagine
- `js/tema.js`: versione giorno (sfondo chiaro) e notte (sfondo scuro), con il pulsante nella barra in alto
- `js/lab.js`: piccola libreria comune per le simulazioni (tela che si adatta allo schermo, animazione solo quando visibile, trascinamento, frecce dei vettori)
- `js/dinamica.js`: le simulazioni del capitolo 1

In tutto il sito i vettori hanno colori fissi: **rosso** per le forze, **blu** per le velocità, **viola** per le accelerazioni.

## Scelte tecniche

- Solo HTML, CSS e JavaScript scritti a mano: nessun framework, nessuno strumento di build, nessuna dipendenza da installare, nessun server.
- Il codice è commentato in italiano: ogni file si apre con un commento che ne descrive il contenuto, e ogni simulazione
  spiega che cosa mostra, il modello fisico usato e le unità di misura.
- Il tema giorno/notte si applica con l'attributo `data-tema` su `<html>`; ogni colore in `css/stile.css` ha un valore
  per il giorno e uno per la notte, e le simulazioni leggono i colori da lì (`Lab.C`), ridisegnandosi al cambio di tema.

## Aggiungere un capitolo

1. Copiare `dinamica.html` come modello, mantenendo nel `<head>` `css/stile.css` e `js/tema.js`.
2. Creare `js/<capitolo>.js` con le simulazioni: ognuna è un blocco `{ … }` che chiama `Lab.create`.
3. Aggiungere una scheda per il nuovo capitolo in `index.html`.

## Licenze

- Codice (HTML, CSS, JavaScript): licenza MIT, file `LICENSE`.
- Testi, figure ed esercizi: CC BY-SA 4.0, file `LICENZA-CONTENUTI.md`.
