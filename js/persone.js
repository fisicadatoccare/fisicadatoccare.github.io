/* Persone: le figure umane delle simulazioni, viste di lato e animabili.
   Ogni persona è composta da parti: una TESTA presa dalla raccolta Humaaans di Pablo Stanley
   (https://www.humaaans.com, licenza CC BY 4.0: vedi i crediti in fondo alle pagine), un BUSTO senza braccia
   scelto fra cinque capi, braccia e gambe disegnate nel codice (ognuna un solo contorno che si piega
   morbido a gomito e ginocchio), mani a manopola e due tipi di scarpe. Niente contorni: forme piene, stile piatto.

   Persone.disegna(c, x, y, h, o): piedi in (x, y), altezza h (px); o = opzioni, tutte facoltative:
   - testa: una di Persone.TESTE ('short-1', 'short-2', 'short-beard', 'top', 'no-hair', 'chongo',
            'curly', 'wavy', 'airy', 'long', 'pony');
   - busto: 'maglia' | 'felpa' | 'giacca' | 'camice' | 'dolcevita';
   - scarpa: 'punta' (della raccolta) | 'tennis';
   - pelle: colore '#rrggbb'; maglia, pantaloni, scarpe, capelli: un «ruolo» dei colori dei disegni
     ('stoffa', 'stoffa2', 'vernice', 'legno', 'metallo', 'muro', 'gomma', 'capelli': vedi js/disegni.js) o un colore '#rrggbb';
   - posa: 'piedi' (ferma), 'cammina', 'spinge' (busto inclinato, braccia contro un oggetto),
           'braccia' (braccia alzate), 'tende' (braccia tese in avanti, dritta), 'lancia' (gomito avanti e mano in alto, per lanciare);
   - ph: fase del passo (radianti) per 'cammina' e 'spinge'; dir: +1 guarda a destra, −1 a sinistra;
   - pattini: true aggiunge le lame da pattinaggio sotto le scarpe.
   Persone.sbiadita(c, x, y, h, o, a): la stessa persona, trasparente con opacità a (per le sagome lasciate indietro).
   Persone.mano(h, o): posizione della mano più avanti rispetto ai piedi, per appoggiarla a un oggetto.
   Persone.disegnaMano(c, x, y, ang, h, pelle): una mano da sola (polso in (x, y), dita verso ang), grande come in una persona alta h.

   Unità: u = h/430 pixel per unità; 430 unità sono l'altezza di una figura intera della raccolta, quindi le
   misure scritte qui sotto (larghezze degli arti, forme dei busti e delle scarpe) sono in quelle unità. */
window.Persone = (() => {
  /* ---- Le 11 teste: percorsi SVG della raccolta (solo posizione e colore originali, metadati tolti).
     Ogni testa è un elenco di parti [ruolo, percorso]: 'P' = pelle, 'C' = capelli, nell'ordine in cui si disegnano.
     Tutte hanno la base del collo nel punto (66, 104) del riquadro originale 136 × 104. */
  const DATI = {
    'short-1': [
      ['P', 'M62.26,65.49 C57.65,60.08 54.53,53.45 55.05,46.02 C56.55,24.63 86.34,29.34 92.14,40.13 C97.93,50.93 97.24,78.33 89.76,80.26 C86.77,81.03 80.41,79.14 73.93,75.24 L78,104 L54,104 L62.26,65.49 Z'],
      ['C', 'M81.55,41.70 C78.30,43.52 75.98,46.93 73.19,51.41 C72.51,51.14 71.77,51 71,51 C67.68,51 65,53.68 65,57 C65,58.68 65.69,60.20 66.80,61.29 C65.41,63.25 63.86,65.29 62.08,67.41 C55.42,63.41 50.47,51.78 56.83,40.55 C62.29,18.05 93.26,32.02 99.22,28.22 C100.52,36.39 96.32,42.97 81.55,41.70 Z']
    ],
    'short-2': [
      ['P', 'M62.26,65.49 C57.65,60.08 54.53,53.45 55.05,46.02 C56.55,24.63 86.34,29.34 92.14,40.13 C97.93,50.93 97.24,78.33 89.76,80.26 C86.77,81.03 80.41,79.14 73.93,75.24 L78,104 L54,104 L62.26,65.49 Z'],
      ['C', 'M60.41,70.30 C57.40,56.90 48.82,47.77 50.13,41.78 C51.00,37.78 53.33,35.30 57.12,34.33 C59.07,26.41 65.38,23.04 76.05,24.23 C92.05,26.00 101.81,32.64 97.60,47.26 C93.72,47.26 89.04,45.86 82.57,48.26 C80.52,49.02 79.05,51.39 78.16,55.35 L75.24,55.35 C72.40,50.65 69.60,48.92 66.85,50.17 C64.09,51.41 63.46,54.44 64.96,59.25 L63.52,70.30 L60.41,70.30 Z']
    ],
    'short-beard': [
      ['P', 'M62.26,65.49 C57.65,60.08 54.53,53.45 55.05,46.02 C56.55,24.63 86.34,29.34 92.14,40.13 C97.93,50.93 97.24,78.33 89.76,80.26 C86.77,81.03 80.41,79.14 73.93,75.24 L78,104 L54,104 L62.26,65.49 Z'],
      ['C', 'M75.13,48.38 C76.05,61.18 78.48,67.58 82.42,67.58 C88.33,67.58 93.35,63.83 95.94,63.83 C97.84,63.83 97.41,66.19 96.16,67.95 C95.13,69.40 90.09,70.79 90.09,73.04 C90.09,75.28 94.07,73.54 94.07,74.87 C94.07,77.08 94.77,81.22 90.95,81.22 C87.08,81.22 75.99,79.81 74.09,74.07 C72.86,70.36 72.07,62.69 71.71,51.04 C71.48,51.01 71.24,51 71,51 C67.68,51 65,53.68 65,57 C65,58.68 65.69,60.20 66.80,61.29 C65.41,63.25 63.86,65.29 62.08,67.41 C55.38,63.39 50.41,51.62 56.96,40.32 C58.77,34.79 62.86,31.83 67.70,30.46 C71.62,28.82 75.69,28.63 79.13,29.62 C85.86,30.19 91.87,32.25 93.58,33.47 C93.58,39.84 92.34,41.73 81.79,41.57 C79.20,42.94 77.21,45.29 75.13,48.38 Z']
    ],
    'top': [
      ['P', 'M62.26,65.49 C57.65,60.08 54.53,53.45 55.05,46.02 C56.55,24.63 86.34,29.34 92.14,40.13 C97.93,50.93 97.24,78.33 89.76,80.26 C86.77,81.03 80.41,79.14 73.93,75.24 L78,104 L54,104 L62.26,65.49 Z'],
      ['C', 'M66.99,30.78 C79.05,26.60 94.70,31.49 92.60,41.28 C91.26,47.56 83.98,50.70 76.81,54.06 C75.76,52.23 73.75,51 71.44,51 C68.04,51 65.29,53.68 65.29,57 C65.29,58.19 65.64,59.30 66.26,60.24 C63.85,62.33 62.15,64.85 61.74,68.13 C57.85,68.13 51.58,56.72 53.65,45.90 C53.11,45.96 52.55,46 52,46 C43.71,46 37,39.28 37,31 C37,22.71 43.71,16 52,16 C60.21,16 66.88,22.60 66.99,30.78 Z']
    ],
    'no-hair': [
      ['P', 'M62.26,65.49 C57.65,60.08 54.53,53.45 55.05,46.02 C56.55,24.63 86.34,29.34 92.14,40.13 C97.93,50.93 97.24,78.33 89.76,80.26 C86.77,81.03 80.41,79.14 73.93,75.24 L78,104 L54,104 L62.26,65.49 Z']
    ],
    'chongo': [
      ['P', 'M62.26,65.49 C57.65,60.08 54.53,53.45 55.05,46.02 C56.55,24.63 86.34,29.34 92.14,40.13 C97.93,50.93 97.24,78.33 89.76,80.26 C86.77,81.03 80.41,79.14 73.93,75.24 L78,104 L54,104 L62.26,65.49 Z'],
      ['C', 'M82.66,28.36 C79.38,27.36 74.62,27.03 72.62,27.26 C73.76,24.53 74.21,21.48 73.84,18.52 C73.48,15.65 72.19,13.20 71.01,10.63 C70.46,9.45 69.84,8.27 68.91,7.37 C67.97,6.44 66.77,5.83 65.52,5.54 C64.24,5.25 62.90,5.27 61.62,5.54 C61.05,5.66 60.54,5.92 59.98,6.06 C59.41,6.21 59.14,5.86 58.72,5.50 C57.72,4.63 56.26,4.21 55.00,4.05 C53.59,3.88 52.12,4.10 50.77,4.56 C49.45,5.01 48.19,5.75 47.24,6.82 C46.82,7.30 46.43,7.84 46.18,8.44 C46.08,8.69 46.06,8.83 45.82,8.92 C45.59,9.01 45.33,9.01 45.09,9.09 C42.83,9.86 40.89,11.61 39.83,13.85 C39.22,15.17 38.93,17.47 39.01,20.06 C39.09,22.65 41.42,29.40 43.61,31.87 C45.56,34.06 48.43,35.52 51.19,36.15 C49.36,38.25 48.13,40.87 47.23,43.54 C46.25,46.44 45.64,49.45 45.42,52.52 C45.20,55.44 45.18,58.52 45.87,61.37 C46.51,64.04 47.87,66.23 50.16,67.62 C51.20,68.25 52.33,68.73 53.46,69.17 C54.57,69.60 55.69,70.02 56.86,70.26 C59.07,70.72 61.62,70.64 63.32,68.88 C63.93,68.24 64.61,67.45 65.06,66.67 C65.22,66.39 65.31,66.21 65.12,65.94 C64.88,65.61 64.51,65.36 64.20,65.11 C62.49,63.65 61.43,61.71 61.16,59.40 C60.89,57.06 61.52,54.03 63.79,53.01 C66.60,51.75 69.70,53.20 72.20,54.55 C73.26,50.80 75.44,47.43 78.86,45.71 C82.64,43.81 86.98,43.58 90.87,41.95 C91.88,41.53 92.91,41.04 93.66,40.18 C93.97,39.81 94.33,39.34 94.46,38.87 C94.62,38.24 94.22,37.71 93.90,37.22 C92.24,34.62 85.94,29.36 82.66,28.36 Z']
    ],
    'curly': [
      ['P', 'M62.26,65.49 C57.65,60.08 54.53,53.45 55.05,46.02 C56.55,24.63 86.34,29.34 92.14,40.13 C97.93,50.93 97.24,78.33 89.76,80.26 C86.77,81.03 80.41,79.14 73.93,75.24 L78,104 L54,104 L62.26,65.49 Z'],
      ['C', 'M102.77,25.16 C102.27,23.41 100.94,21.91 99.14,21.47 C98.70,21.36 98.25,21.32 97.80,21.34 C97.64,21.34 97.59,21.39 97.52,21.28 C97.46,21.19 97.46,20.99 97.44,20.89 C97.36,20.58 97.27,20.28 97.16,19.99 C96.79,18.99 96.15,18.10 95.39,17.35 C93.96,15.95 92.03,14.99 90.03,14.81 C88.93,14.72 87.84,14.90 86.80,15.25 C86.27,15.44 85.74,15.67 85.24,15.92 C85.08,16.00 84.59,16.38 84.44,16.35 C84.27,16.32 83.93,15.90 83.79,15.80 C82.09,14.49 79.99,13.98 77.87,14.00 C75.47,14.01 73.17,14.13 71.18,15.59 C70.75,15.90 70.35,16.24 69.97,16.59 C69.77,16.78 69.57,16.98 69.39,17.18 C69.27,17.30 69.16,17.42 69.06,17.55 C68.88,17.77 68.91,17.84 68.66,17.69 C67.70,17.11 66.59,16.83 65.47,16.97 C64.80,17.05 64.15,17.25 63.54,17.52 C63.33,17.61 62.84,17.96 62.62,17.97 C62.40,17.97 61.92,17.64 61.69,17.55 C60.46,17.10 59.14,16.99 57.84,17.20 C56.51,17.41 55.19,17.95 54.06,18.68 C53.52,19.04 53.05,19.43 52.66,19.96 C52.50,20.18 52.35,20.42 52.16,20.63 C52.05,20.76 51.84,20.88 51.78,21.04 C51.82,20.95 50.32,20.37 50.18,20.33 C49.43,20.14 48.66,20.18 47.93,20.42 C46.54,20.88 45.35,21.90 44.37,22.94 C43.87,23.48 43.43,24.08 43.06,24.71 C42.88,25.01 42.72,25.33 42.57,25.64 C42.49,25.80 42.45,25.99 42.35,26.13 C42.23,26.31 42.14,26.31 41.92,26.39 C40.79,26.79 39.76,27.46 38.97,28.37 C38.18,29.29 37.66,30.42 37.44,31.61 C37.43,31.68 37.42,31.97 37.38,32.01 C37.32,32.06 37.10,32.03 37.01,32.04 C36.71,32.08 36.42,32.13 36.12,32.20 C35.59,32.33 35.06,32.52 34.56,32.76 C32.63,33.72 31.25,35.51 30.57,37.53 C29.86,39.65 29.87,42.08 30.72,44.16 C30.86,44.49 31.02,44.82 31.21,45.13 C31.33,45.31 31.37,45.32 31.29,45.51 C31.21,45.73 31.05,45.95 30.95,46.17 C30.62,46.87 30.39,47.62 30.24,48.38 C30.01,49.63 29.89,50.95 30.12,52.21 C30.23,52.79 30.42,53.37 30.71,53.89 C30.86,54.15 31.04,54.41 31.23,54.64 C31.33,54.76 31.44,54.88 31.56,54.99 C31.62,55.05 31.70,55.11 31.76,55.18 C31.89,55.35 31.92,55.21 31.85,55.46 C31.76,55.82 31.54,56.16 31.40,56.51 C31.26,56.86 31.14,57.22 31.02,57.59 C30.79,58.32 30.60,59.07 30.47,59.83 C30.24,61.30 30.28,62.86 30.97,64.20 C31.27,64.77 31.69,65.28 32.21,65.67 C32.46,65.86 32.73,66.03 33.02,66.16 C33.17,66.23 33.35,66.26 33.42,66.41 C33.49,66.56 33.39,66.86 33.36,67.03 C33.15,68.52 33.04,70.08 33.48,71.54 C33.89,72.89 34.79,74.07 35.95,74.86 C38.21,76.38 41.26,76.29 43.63,75.07 C44.25,74.76 44.83,74.36 45.35,73.90 C46.66,75.67 49.37,75.61 51.29,75.11 C53.69,74.48 55.61,72.81 56.72,70.63 C58.23,72.47 61.41,71.87 62.46,69.87 C62.71,69.38 62.87,68.84 62.94,68.30 C62.98,68.01 62.96,67.72 62.99,67.44 C63.02,67.07 63.27,66.72 63.40,66.37 C63.68,65.69 63.84,64.98 63.85,64.24 C63.86,63.86 63.81,63.48 63.77,63.10 C63.74,62.76 63.83,62.44 63.89,62.10 C63.27,62.20 62.52,62.04 61.95,61.86 C61.38,61.68 60.85,61.22 60.44,60.80 C59.51,59.83 58.95,58.55 58.56,57.27 C57.70,54.48 58.05,51.12 60.86,49.59 C62.17,48.88 66.10,48.88 67.66,49.23 C69.30,49.60 71.16,53.22 71.25,53.56 C71.31,53.77 71.28,54.03 71.47,54.17 C71.90,54.48 72.60,53.95 72.91,53.68 C73.45,53.23 73.84,52.62 74.17,52.00 C74.90,50.66 75.49,49.23 75.90,47.76 C76.22,46.63 76.43,45.46 76.84,44.36 C77.26,43.27 77.92,42.29 78.93,41.67 C80.04,40.99 81.31,40.63 82.53,40.21 C83.74,39.79 84.92,39.27 85.86,38.38 C86.06,38.18 86.26,37.98 86.43,37.74 C86.56,37.56 86.69,37.21 86.89,37.10 C87.20,36.92 87.65,37.39 87.92,37.56 C89.24,38.39 90.34,39.56 91.23,40.84 C92.11,42.11 92.84,43.33 93.43,44.75 C93.86,45.81 94.14,47.15 94.90,48.02 C95.25,48.40 97.80,48.63 98.62,48.30 C99.45,47.96 100.38,47.09 100.65,46.54 C100.94,45.98 101.00,45.37 100.88,44.75 C100.81,44.39 100.67,44.06 100.59,43.70 C100.52,43.40 100.46,43.12 100.31,42.85 C100.04,42.33 99.57,41.96 99.01,41.81 C99.59,41.26 100.08,40.62 100.42,39.89 C100.77,39.14 101.07,38.22 101.15,37.39 C101.22,36.72 101.11,36.02 100.75,35.45 C100.36,34.84 99.68,34.44 99.08,34.07 C99.99,33.36 100.76,32.50 101.40,31.55 C102.63,29.70 103.40,27.36 102.77,25.16 Z']
    ],
    'wavy': [
      ['P', 'M62.26,65.49 C57.65,60.08 54.53,53.45 55.05,46.02 C56.55,24.63 86.34,29.34 92.14,40.13 C97.93,50.93 97.24,78.33 89.76,80.26 C86.77,81.03 80.41,79.14 73.93,75.24 L78,104 L54,104 L62.26,65.49 Z'],
      ['C', 'M94.40,44.98 C94.17,43.58 93.59,42.02 93.12,40.70 C92.51,38.99 91.60,37.45 90.59,36.00 C88.70,33.27 86.42,30.80 83.91,28.76 C79.33,25.02 73.49,22.86 67.75,23.56 C64.85,23.91 62.04,25.02 59.65,26.86 C57.48,28.52 55.40,30.97 52.60,31.14 C49.55,31.33 46.76,28.64 44.32,26.98 C41.56,25.11 38.63,23.74 35.41,23.21 C30.01,22.33 24.94,24.15 21.22,28.58 C17.27,33.29 14.39,40.20 16.99,46.44 C17.47,47.60 18.09,48.58 18.99,49.39 C19.80,50.13 21.05,50.92 21.38,52.11 C21.74,53.37 20.68,55.00 20.28,56.14 C19.69,57.77 19.21,59.49 19.38,61.26 C19.66,64.17 21.49,66.96 23.43,68.87 C25.40,70.82 27.82,71.94 30.40,72.45 C32.13,72.80 33.90,72.99 35.65,72.86 C36.52,72.79 37.29,72.55 38.14,72.36 C38.96,72.17 39.42,72.39 40.11,72.84 C43.35,74.93 46.83,75.74 50.57,75.43 C53.72,75.17 57.35,74.40 59.93,72.24 C62.78,69.84 62.73,66.53 62.05,63.00 C62.77,63.35 64.74,63.57 63.56,62.16 C63.09,61.61 62.21,61.38 61.61,61.05 C60.92,60.67 60.21,60.18 59.67,59.55 C57.48,57.04 59.69,51.93 62.44,51.08 C66.52,49.83 67.43,55.60 70.34,57.09 C72.02,57.95 73.77,56.78 75.02,55.58 C76.70,53.98 77.85,51.85 78.84,49.69 C79.65,47.91 80.41,46.10 81.24,44.33 C81.63,43.50 82.97,41.16 82.30,40.22 C85.22,39.64 88.48,40.85 90.99,42.45 C92.03,43.11 92.83,43.83 93.38,44.99 C93.50,45.24 93.76,45.98 94.08,46.01 C94.69,46.07 94.46,45.33 94.40,44.98']
    ],
    'airy': [
      ['P', 'M62.26,65.49 C57.65,60.08 54.53,53.45 55.05,46.02 C56.55,24.63 86.34,29.34 92.14,40.13 C97.93,50.93 97.24,78.33 89.76,80.26 C86.77,81.03 80.41,79.14 73.93,75.24 L78,104 L54,104 L62.26,65.49 Z'],
      ['C', 'M78.46,27.68 C75.30,27.16 66.78,26.80 65.21,26.81 C64.20,26.81 63.12,27.03 62.52,26.11 C62.04,25.36 62.21,24.08 62.07,23.21 C61.90,22.19 61.66,21.18 61.42,20.18 C60.73,17.33 59.69,14.62 58.23,12.07 C55.49,7.30 51.48,3.56 46.41,1.38 C40.82,-1.02 34.49,-1.57 28.48,-1.08 C22.04,-0.56 16.21,1.56 10.13,3.56 C4.34,5.46 -1.72,6.21 -7.77,5.28 C-13.88,4.35 -18.49,1.04 -23.64,-2.09 C-28.91,-5.31 -34.93,-7.41 -41.16,-6.93 C-46.98,-6.47 -52.34,-4.07 -57.14,-0.87 C-61.64,2.13 -65.36,5.74 -67.45,10.82 C-69.71,16.29 -69.71,22.29 -66.00,27.12 C-60.62,34.12 -50.65,35.93 -42.34,35.75 C-37.54,35.65 -32.83,34.77 -28.29,33.18 C-22.25,31.05 -17.02,27.45 -11.37,24.52 C-8.71,23.15 -5.97,22.02 -3.09,21.21 C-0.30,20.42 2.43,20.06 4.96,21.75 C7.63,23.53 10.03,25.28 13.09,26.40 C16.02,27.47 19.13,28.07 22.25,28.05 C28.33,28.00 34.33,26.10 40.23,24.84 C45.05,23.80 50.20,22.77 55.11,23.76 C57.16,24.18 60.15,25.04 60.89,27.17 C48.44,29.42 43.55,44.83 47.06,56.13 C48.95,62.24 60.34,69.37 64.77,66.16 C67.58,64.13 65.88,61.46 64.77,59.70 C62.66,56.32 61.94,51.99 65.85,49.64 C69.22,47.62 72.76,52.43 72.83,52.42 C73.75,52.35 81.76,47.82 87.27,41.22 C92.71,41.54 93.53,37.96 92.23,35.02 C90.94,32.09 82.83,28.40 78.46,27.68 Z']
    ],
    'long': [
      ['C', 'M95.76,45.29 C99.20,57.99 103.70,86.54 99.11,91.02 L70.11,91.02 C70.11,90.97 70.11,90.91 70.10,90.86 C59.35,89.67 51,80.56 51,69.5 L51,48.5 C51,36.62 60.62,27 72.5,27 L74.5,27 C85.28,27 94.21,34.93 95.76,45.29 Z'],
      ['P', 'M62.26,65.49 C57.65,60.08 54.53,53.45 55.05,46.02 C56.55,24.63 86.34,29.34 92.14,40.13 C97.93,50.93 97.24,78.33 89.76,80.26 C86.77,81.03 80.41,79.14 73.93,75.24 L78,104 L54,104 L62.26,65.49 Z'],
      ['C', 'M68.74,61.87 C69.85,73.75 69.41,87.31 66.11,90.53 L37.11,90.53 C35.50,62.46 51.11,73.33 51.11,46.90 C52.09,45.95 53.01,45.01 53.92,44.19 L53.88,43.42 C58.91,33.14 65.28,28 73.00,28 C84.58,28 88.23,33.38 91.34,37.96 C89.02,45.94 79.99,47.13 71.96,52.10 C71.01,51.34 69.81,50.88 68.5,50.88 C65.46,50.88 63,53.34 63,56.38 C63,59.41 65.46,61.88 68.5,61.88 C68.58,61.88 68.66,61.87 68.74,61.87 Z']
    ],
    'pony': [
      ['P', 'M62.26,65.49 C57.65,60.08 54.53,53.45 55.05,46.02 C56.55,24.63 86.34,29.34 92.14,40.13 C97.93,50.93 97.24,78.33 89.76,80.26 C86.77,81.03 80.41,79.14 73.93,75.24 L78,104 L54,104 L62.26,65.49 Z'],
      ['C', 'M70.56,63.98 C67.59,69.69 63.47,74 59.36,74 C51.55,74 46,63.55 46,52.32 C46,51.93 46.00,51.54 46.02,51.15 C37.76,56.82 31.39,68 20.46,68 C5.58,68 -0.31,38 20.46,38 C34.59,38 41.54,40.06 47.53,43.10 C48.71,39.77 50.51,36.97 52.72,35.01 C53.25,34.42 54.06,33.85 55.11,33.32 C55.75,32.97 56.41,32.68 57.09,32.47 C60.71,31.14 65.94,30.20 71.79,30.00 C72.88,29.96 73.95,29.95 75.00,29.96 C75.01,24.46 79.48,20 85,20 C90.52,20 95,24.47 95,30 C95,35.34 90.81,39.70 85.54,39.98 C82.52,40.91 78.65,41.59 74.35,41.88 C74.77,43.45 75,45.23 75,47.25 C75,49.02 74.80,50.91 74.44,52.83 C73.51,51.72 72.26,51 71,51 C67.46,51 65,53.91 65,57 C65,60.92 67.26,63.75 70.56,63.98 Z']
    ]

  };
  const TESTE = Object.keys(DATI);
  // i percorsi diventano Path2D una volta sola, alla prima richiesta
  const PERCORSI = {};
  const percorsi = n => PERCORSI[n] || (PERCORSI[n] = DATI[n].map(([r, d]) => [r, new Path2D(d)]));

  // colore 'rgb(r, g, b)' o '#rrggbb' → '#rrggbb', scurito (f < 1) o schiarito (f > 1)
  function hex(col, f = 1) {
    let m;
    if (col[0] === '#') m = [1, 3, 5].map(i => parseInt(col.slice(i, i + 2), 16));
    else m = String(col).match(/[\d.]+/g).slice(0, 3).map(Number);
    return '#' + m.map(v => { v = f <= 1 ? v * f : v + (255 - v) * (f - 1); return Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0'); }).join('');
  }
  // un ruolo dei colori dei disegni ('stoffa', 'vernice'...) o un colore già scritto
  const col = (K, v) => v[0] === '#' ? v : hex(K[v]);

  // testa nel sistema del file originale (base del collo in (66, 104)): riempie le parti con pelle e capelli
  function testa(c, n, pelle, capelli) {
    for (const [r, p] of percorsi(TESTE.includes(n) ? n : 'short-1')) { c.fillStyle = r === 'P' ? pelle : capelli; c.fill(p, 'evenodd'); }
  }

  /* ---- Articolazioni ----
     Nel sistema della persona: origine tra i piedi, x in avanti, y verso il basso; h = altezza (px).
     Restituisce anca (0, ay), per ogni gamba ginocchio e caviglia (gin, cav, sh = inclinazione dello stinco),
     per ogni braccio spalla, gomito e polso (sp, gom, man), l'inclinazione del busto e il raggio del piede rp.
     Indice 0 = arto vicino a chi guarda, 1 = arto lontano. */
  function geometria(h, o) {
    const posa = o.posa || 'piedi', p = o.ph || 0;
    const passo = posa === 'cammina' || posa === 'spinge';
    const inclina = posa === 'spinge' ? 0.32 : 0;                    // busto in avanti (rad)
    const L1 = 0.245 * h, L2 = 0.235 * h, rp = 0.024 * h;            // coscia, stinco, raggio del piede
    // gamba: angolo della coscia dalla verticale (positivo = avanti) e piega del ginocchio
    const gamba = q => {
      if (!passo) return { th: 0.05 * q, k: 0 };                      // in piedi: q = ±1, gambe appena divaricate
      const th = 0.38 * Math.sin(q) - (posa === 'spinge' ? 0.22 : 0);
      const k = 0.75 * Math.max(0, Math.cos(q));                     // il ginocchio si piega mentre la gamba avanza
      return { th, k };
    };
    const G = [passo ? p : 1, passo ? p + Math.PI : -1].map(q => {
      const { th, k } = gamba(q);
      const gin = { x: L1 * Math.sin(th), y: L1 * Math.cos(th) };
      const cav = { x: gin.x + L2 * Math.sin(th - k), y: gin.y + L2 * Math.cos(th - k) };
      return { gin, cav, sh: th - k };
    });
    // l'anca si alza o si abbassa così che il piede più basso tocchi terra
    const ay = -(Math.max(G[0].cav.y, G[1].cav.y) + rp);
    // braccia: angolo dalla verticale verso il basso (positivo = avanti) e piega del gomito
    const braccio = (i, q) => {
      if (posa === 'spinge') return { a: 1.0 - inclina, e: 0.15 };   // tese in avanti e un po' in basso, contro l'oggetto
      if (posa === 'braccia') return { a: i ? 2.5 : 2.75, e: 0.2 };
      if (posa === 'tende') return { a: i ? 1.35 : 1.45, e: 0.05 };  // quasi orizzontali, verso chi sta davanti
      if (posa === 'lancia') return i ? { a: 0.06, e: 0.12 } : { a: 1.45, e: 1.35 }; // gomito avanti, avambraccio verso l'alto
      if (passo) return { a: -0.45 * Math.sin(q), e: 0.35 };
      return { a: 0.06, e: 0.12 };
    };
    /* Le braccia sono lunghe come nelle figure della raccolta: con il braccio disteso la mano arriva a metà coscia. */
    const ls = 0.177 * h, la = 0.165 * h;
    const B = [0, 1].map(i => {
      const { a, e } = braccio(i, passo ? p + i * Math.PI : 0);
      const sp = { x: 0, y: -0.295 * h };
      const gom = { x: sp.x + ls * Math.sin(a), y: sp.y + ls * Math.cos(a) };
      const man = { x: gom.x + la * Math.sin(a + e), y: gom.y + la * Math.cos(a + e) };
      return { sp, gom, man };
    });
    return { ay, G, B, inclina, rp };
  }
  // testa più grande del 35 % rispetto alle unità del corpo, come nelle figure intere della raccolta
  const TS = 1.35;

  /* Arto piegato in un solo contorno morbido (gamba: anca-ginocchio-caviglia; braccio: spalla-gomito-polso).
     P0, P1, P2 = attacco, articolazione, estremità; w0, w1, w2 = larghezze in quei punti.
     Su ciascun lato i bordi dei due segmenti si incontrerebbero in un angolo Q: invece dell'angolo si traccia
     una curva tangente ai due bordi che parte r prima di Q e finisce r dopo, così l'articolazione è tonda
     sia fuori (ginocchio, gomito) sia nell'incavo. Attacco tondo, estremità tagliata dritta. */
  function artoPiegato(c, P0, P1, P2, w0, w1, w2, r, colore) {
    const dir = (A, B) => { const l = Math.hypot(B.x - A.x, B.y - A.y) || 1; return { x: (B.x - A.x) / l, y: (B.y - A.y) / l, l }; };
    const a = dir(P0, P1), b = dir(P1, P2);
    const lato = s => {                                               // s = +1 o −1: i due lati dell'arto
      const E0 = { x: P0.x - a.y * s * w0 / 2, y: P0.y + a.x * s * w0 / 2 };   // bordo del primo segmento: E0 → E1
      const E1 = { x: P1.x - a.y * s * w1 / 2, y: P1.y + a.x * s * w1 / 2 };
      const F1 = { x: P1.x - b.y * s * w1 / 2, y: P1.y + b.x * s * w1 / 2 };   // bordo del secondo: F1 → F2
      const F2 = { x: P2.x - b.y * s * w2 / 2, y: P2.y + b.x * s * w2 / 2 };
      const e = dir(E0, E1), f = dir(F1, F2), cr = e.x * f.y - e.y * f.x;
      // Q = incontro delle due rette dei bordi (se sono quasi parallele, il punto di mezzo)
      let Q = { x: (E1.x + F1.x) / 2, y: (E1.y + F1.y) / 2 };
      if (Math.abs(cr) > 1e-3) {
        const t = ((F1.x - E0.x) * f.y - (F1.y - E0.y) * f.x) / cr;
        Q = { x: E0.x + e.x * t, y: E0.y + e.y * t };
      }
      const d = Math.min(r, e.l * 0.45, f.l * 0.45);                  // la curva non supera metà dei segmenti
      return { E0, F2, Q, A: { x: Q.x - e.x * d, y: Q.y - e.y * d }, B: { x: Q.x + f.x * d, y: Q.y + f.y * d } };
    };
    const L1 = lato(1), L2 = lato(-1);
    c.fillStyle = colore; c.beginPath();
    c.moveTo(L1.E0.x, L1.E0.y); c.lineTo(L1.A.x, L1.A.y); c.quadraticCurveTo(L1.Q.x, L1.Q.y, L1.B.x, L1.B.y);
    c.lineTo(L1.F2.x, L1.F2.y); c.lineTo(L2.F2.x, L2.F2.y);
    c.lineTo(L2.B.x, L2.B.y); c.quadraticCurveTo(L2.Q.x, L2.Q.y, L2.A.x, L2.A.y);
    c.lineTo(L2.E0.x, L2.E0.y); c.closePath(); c.fill();
    c.beginPath(); c.arc(P0.x, P0.y, w0 / 2, 0, Math.PI * 2); c.fill(); // attacco tondo (anca, spalla)
  }
  /* Mano a manopola: palmo e dita in un'unica forma a goccia allungata, con il pollice staccato.
     Nel sistema della mano il polso è nell'origine e la mano punta lungo +x; il pollice sta dal lato −y,
     che con il braccio lungo il fianco guarda in avanti. */
  function mano(c, x, y, ang, u, colore) {
    c.save(); c.translate(x, y); c.rotate(ang); c.scale(u, u); c.fillStyle = colore;
    c.beginPath();
    c.moveTo(-2, -8); c.bezierCurveTo(14, -10.5, 33, -7, 34, 1);     // dorso, che si stringe verso la punta delle dita
    c.bezierCurveTo(34, 8, 14, 10.5, -2, 8); c.closePath();          // palmo
    c.ellipse(9, -9.5, 7.5, 4, -0.55, 0, Math.PI * 2);                // pollice
    c.fill(); c.restore();
  }

  /* ---- Busti (senza braccia, che sono disegnate a parte) ----
     Sistema del busto: origine nell'anca, x in avanti, unità della figura (u = pixel per unità);
     ys = quota delle spalle (negativa). Curve morbide: schiena arrotondata, spalla che scende sul petto, orlo appena curvo.
     fase = 'dietro' (disegnata prima della testa: il cappuccio) o 'davanti' (dopo la testa: copre il collo).
     m = colore del capo, chiaro = bianco sporco per camicie e camici.
     - 'maglia': maglione semplice;
     - 'felpa': felpa con cappuccio sulla schiena, tasca a marsupio, cordini e polsino in vita;
     - 'giacca': giacca aperta, lunga fino ai fianchi, con la camicia che si vede davanti e il bavero;
     - 'camice': camice da laboratorio lungo fino a metà coscia, chiaro, con la maglia (colore m) che si vede davanti;
     - 'dolcevita': maglione con il collo alto e il bordo in vita. */
  const BUSTI = ['maglia', 'felpa', 'giacca', 'camice', 'dolcevita'];
  // sagoma del busto, dalle spalle all'orlo alla quota yb; "allarga" = unità in più per lato all'orlo
  function sagoma(c, u, ys, yb = 14, allarga = 0) {
    const B = -34 - allarga, F = 42 + allarga;                       // estremi dell'orlo: dietro e davanti
    const P = (x, y) => [x * u, y * u];
    c.beginPath();
    c.moveTo(...P(B, yb));
    c.bezierCurveTo(...P(B - 6, yb - 50), ...P(-39, ys + 30), ...P(-27, ys - 4));   // schiena, che si arrotonda verso la spalla
    c.quadraticCurveTo(...P(-18, ys - 16), ...P(0, ys - 15));                         // sommità, dietro il collo
    c.bezierCurveTo(...P(20, ys - 14), ...P(31, ys - 2), ...P(31, ys + 16));         // spalla davanti
    c.bezierCurveTo(...P(31, ys + 60), ...P(F - 4, yb - 40), ...P(F, yb));           // petto e pancia
    c.quadraticCurveTo(...P((B + F) / 2, yb + 7), ...P(B, yb));                        // orlo, appena curvo
    c.closePath();
  }
  // forma libera: f riceve P(x, y) → pixel e traccia il percorso; poi lo si riempie con il colore dato
  function forma(c, u, colore, f) {
    const P = (x, y) => [x * u, y * u];
    c.fillStyle = colore; c.beginPath(); f(P); c.closePath(); c.fill();
  }
  function busto(c, u, ys, tipo, fase, m, chiaro) {
    const sc = f => hex(m, f);
    if (fase === 'dietro') {
      if (tipo === 'felpa') forma(c, u, sc(0.8), P => {               // cappuccio abbassato, sulla schiena
        c.moveTo(...P(-4, ys - 12));
        c.bezierCurveTo(...P(-30, ys - 24), ...P(-48, ys - 6), ...P(-42, ys + 18));
        c.bezierCurveTo(...P(-38, ys + 32), ...P(-22, ys + 28), ...P(-18, ys + 10));
      });
      return;
    }
    if (tipo === 'camice') {
      c.fillStyle = chiaro; sagoma(c, u, ys, 95, 6); c.fill();
      forma(c, u, m, P => {                                           // maglia sotto il camice
        c.moveTo(...P(12, ys - 14)); c.quadraticCurveTo(...P(28, ys - 12), ...P(30, ys + 14));
        c.quadraticCurveTo(...P(32, ys + 34), ...P(30, ys + 50)); c.quadraticCurveTo(...P(20, ys + 20), ...P(12, ys + 4));
      });
      forma(c, u, hex(chiaro, 0.88), P => {                           // bavero
        c.moveTo(...P(4, ys - 14)); c.quadraticCurveTo(...P(16, ys - 8), ...P(19, ys + 12));
        c.quadraticCurveTo(...P(24, ys + 34), ...P(28, ys + 56)); c.quadraticCurveTo(...P(14, ys + 32), ...P(6, ys + 4));
      });
      forma(c, u, hex(chiaro, 0.9), P => {                            // tasca
        c.moveTo(...P(14, 30)); c.quadraticCurveTo(...P(30, 27), ...P(46, 32)); c.lineTo(...P(46, 36)); c.quadraticCurveTo(...P(30, 31), ...P(14, 34));
      });
      return;
    }
    if (tipo === 'giacca') {
      c.fillStyle = m; sagoma(c, u, ys, 28, 2); c.fill();
      forma(c, u, chiaro, P => {                                      // camicia, tra i due lembi della giacca
        c.moveTo(...P(12, ys - 14)); c.quadraticCurveTo(...P(30, ys - 12), ...P(31, ys + 20));
        c.quadraticCurveTo(...P(36, -20), ...P(44, 28)); c.lineTo(...P(34, 28)); c.quadraticCurveTo(...P(24, -30), ...P(14, ys + 10));
      });
      forma(c, u, sc(0.78), P => {                                    // bavero
        c.moveTo(...P(4, ys - 14)); c.quadraticCurveTo(...P(17, ys - 8), ...P(20, ys + 10));
        c.quadraticCurveTo(...P(24, ys + 32), ...P(27, ys + 54)); c.quadraticCurveTo(...P(15, ys + 30), ...P(7, ys + 4));
      });
      return;
    }
    c.fillStyle = m; sagoma(c, u, ys); c.fill();
    if (tipo === 'felpa') {
      c.save(); sagoma(c, u, ys); c.clip();
      c.fillStyle = sc(0.85); c.fillRect(-60 * u, 5 * u, 120 * u, 20 * u);         // polsino in vita (segue la curva dell'orlo)
      forma(c, u, sc(0.85), P => {                                    // tasca a marsupio
        c.moveTo(...P(6, -2)); c.lineTo(...P(6, -24)); c.quadraticCurveTo(...P(12, -38), ...P(30, -36));
        c.quadraticCurveTo(...P(44, -30), ...P(48, -2));
      });
      c.restore();
      c.strokeStyle = chiaro; c.lineWidth = 2.5 * u; c.lineCap = 'round';           // cordini del cappuccio
      c.beginPath();
      c.moveTo(16 * u, (ys - 10) * u); c.quadraticCurveTo(19 * u, (ys + 6) * u, 17 * u, (ys + 22) * u);
      c.moveTo(22 * u, (ys - 10) * u); c.quadraticCurveTo(26 * u, (ys + 4) * u, 25 * u, (ys + 18) * u);
      c.stroke();
    } else if (tipo === 'dolcevita') {
      forma(c, u, sc(0.88), P => {                                    // collo alto, morbido
        c.moveTo(...P(-12, ys - 8)); c.quadraticCurveTo(...P(-14, ys - 28), ...P(4, ys - 30));
        c.quadraticCurveTo(...P(22, ys - 31), ...P(24, ys - 10)); c.quadraticCurveTo(...P(6, ys - 4), ...P(-12, ys - 8));
      });
      c.save(); sagoma(c, u, ys); c.clip(); c.fillStyle = sc(0.88); c.fillRect(-60 * u, 7 * u, 120 * u, 20 * u); c.restore(); // bordo in vita
    }
  }

  /* ---- Scarpe, in unità della figura: tallone a sinistra, punta a destra, suola a y = 40, caviglia in (11, 22) ---- */
  // scarpa a punta, con la sagoma della raccolta
  const SCARPA = new Path2D('M0,40 L1,19 L22,19 C31.96,26 44.96,31.67 61,36 L61,40 L23,40 L10,38 L10,40 L0,40 Z');
  // scarpa da tennis: un'unica sagoma senza tacco, con la tomaia alta sulla caviglia e la punta tonda e rialzata
  const TENNIS = new Path2D('M0,40 L0,18 Q0,13 6,13 L23,13 C30,17 38,20 47,22 Q61,24 64,31 Q66,40 58,40 Z');
  // lama da pattinaggio sotto la scarpa (alta 10 unità): supporti e lama con la punta arrotondata
  const LAMA = new Path2D('M6,40 L12,40 L12,46 L46,46 L46,40 L52,40 L52,46 L60,46 Q66,46 66,50 L0,50 L0,46 L6,46 Z');

  function disegna(c, x, y, h, o = {}) {
    const K = Disegni.colori(), g = geometria(h, o);
    const u = h / 430;                                                // pixel per unità
    const pelle = o.pelle || '#b28b67';
    const maglia = col(K, o.maglia || 'stoffa'), pant = col(K, o.pantaloni || 'stoffa2');
    const chiaro = hex(K.chiaro);                                     // bianco sporco per camicie e camici (più scuro nel tema dark)
    const manica = (o.busto === 'camice') ? chiaro : maglia;        // le maniche hanno il colore del capo esterno
    const scarpe = col(K, o.scarpe || 'gomma'), capelli = col(K, o.capelli || 'capelli');
    const scuro = v => hex(v, 0.82);                                 // arti dietro al corpo, un po' più scuri
    c.save();
    // la suola sta 18 unità sotto la caviglia (28 con i pattini): si alza la figura perché poggi a terra
    c.translate(x, y - ((o.pattini ? 28 : 18) * u - g.rp)); c.scale(o.dir || 1, 1);
    const ay = g.ay;
    // una gamba: scarpa (ruotata con lo stinco), poi coscia e stinco in un solo contorno
    const gamba = (L, lontano) => {
      const p = lontano ? scuro(pant) : pant, cx = L.cav.x, cy = ay + L.cav.y;
      c.save(); c.translate(cx, cy); c.rotate(-L.sh); c.scale(u, u); c.translate(-11, -22);
      if (o.pattini) { c.fillStyle = lontano ? scuro(hex(K.metallo)) : hex(K.metallo); c.fill(LAMA); }
      c.fillStyle = lontano ? scuro(scarpe) : scarpe;
      c.fill(o.scarpa === 'tennis' ? TENNIS : SCARPA);
      c.restore();
      // l'orlo dei pantaloni è dritto e allungato di 4 unità per coprire l'attacco della scarpa
      const ls = Math.hypot(cx - L.gin.x, cy - ay - L.gin.y) || 1, ex = (cx - L.gin.x) / ls * 4 * u, ey = (cy - ay - L.gin.y) / ls * 4 * u;
      artoPiegato(c, { x: 0, y: ay }, { x: L.gin.x, y: ay + L.gin.y }, { x: cx + ex, y: cy + ey }, 50 * u, 34 * u, 26 * u, 40 * u, p);
    };
    // un braccio: mano, poi manica (che copre il polso)
    const braccio = (A, lontano) => {
      const m = lontano ? scuro(manica) : manica;
      const dx = A.man.x - A.gom.x, dy = A.man.y - A.gom.y, L = Math.hypot(dx, dy) || 1;
      // spingendo (o tendendo le braccia) il palmo si appoggia all'oggetto: la mano si alza invece di proseguire l'avambraccio
      const am = o.posa === 'spinge' ? -1.35 - g.inclina : o.posa === 'tende' ? -1.25 : Math.atan2(dy, dx);
      mano(c, A.man.x - dx / L * 2 * u, A.man.y - dy / L * 2 * u, am, u, lontano ? scuro(pelle) : pelle);
      artoPiegato(c, A.sp, A.gom, A.man, 28 * u, 22 * u, 20 * u, 28 * u, m);
    };
    // busto, testa e braccia ruotano con l'inclinazione attorno all'anca
    const su = f => { c.save(); c.translate(0, ay); c.rotate(g.inclina); f(); c.restore(); };
    // ordine: braccio e gamba dietro, gamba davanti, cappuccio, testa, bacino, busto, braccio davanti
    su(() => braccio(g.B[1], true));
    gamba(g.G[1], true);
    gamba(g.G[0], false);
    su(() => {
      const ys = -0.295 * h / u, tipo = o.busto || 'maglia';          // ys = quota delle spalle (unità)
      busto(c, u, ys, tipo, 'dietro', maglia, chiaro);
      // la testa ha la base del collo in (66, 104) nel suo file: la si porta sopra le spalle; il busto poi copre il collo
      c.save(); c.translate(2 * u, (ys + 10) * u); c.scale(u * TS, u * TS); c.translate(-66, -104);
      testa(c, o.testa, pelle, capelli); c.restore();
      c.fillStyle = pant;                                            // bacino: unisce le due cosce
      c.beginPath(); c.roundRect(-27 * u, -10 * u, 54 * u, 30 * u, 12 * u); c.fill();
      busto(c, u, ys, tipo, 'davanti', maglia, chiaro);
    });
    su(() => braccio(g.B[0], false));
    c.restore();
  }
  /* Posizione della mano più avanti rispetto ai piedi (px; x nel verso in cui guarda la persona).
     Spingendo o tendendo le braccia è il palmo (20 unità davanti al polso), altrimenti il centro della mano,
     15 unità oltre il polso nella direzione dell'avambraccio. */
  function puntoMano(h, o = {}) {
    const g = geometria(h, o), A = g.B[0], ci = Math.cos(g.inclina), si = Math.sin(g.inclina), u = h / 430;
    let mx = A.man.x, my = A.man.y;
    if (o.posa === 'spinge' || o.posa === 'tende') mx += 20 * u;
    else { const dx = A.man.x - A.gom.x, dy = A.man.y - A.gom.y, L = Math.hypot(dx, dy) || 1; mx += dx / L * 15 * u; my += dy / L * 15 * u; }
    // la parte alta è ruotata di "inclina" attorno all'anca (0, ay); la figura è alzata perché le scarpe poggino a terra
    return { x: -my * si + mx * ci, y: g.ay + mx * si + my * ci - ((o.pattini ? 28 : 18) * u - g.rp) };
  }
  /* Persona sbiadita (sagome che restano indietro): opacità a (0–1). Con l'opacità applicata a ogni forma si vedrebbero
     le parti sovrapposte; per questo la figura si disegna piena su una tela nascosta, che poi si copia trasparente. */
  let tela = null;
  function sbiadita(c, x, y, h, o, a) {
    const T = c.getTransform(), k = Math.hypot(T.a, T.b);            // pixel del dispositivo per pixel della figura
    const w = Math.ceil(1.2 * h * k), hh = Math.ceil(1.25 * h * k), base = Math.ceil(0.08 * h * k);
    if (!tela) tela = document.createElement('canvas');
    if (tela.width < w || tela.height < hh) { tela.width = Math.max(w, tela.width); tela.height = Math.max(hh, tela.height); }
    const t = tela.getContext('2d');
    t.setTransform(1, 0, 0, 1, 0, 0); t.clearRect(0, 0, tela.width, tela.height);
    t.setTransform(k, 0, 0, k, w / 2, hh - base);
    disegna(t, 0, 0, h, o);
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = a;
    c.drawImage(tela, 0, 0, w, hh, T.a * x + T.c * y + T.e - w / 2, T.b * x + T.d * y + T.f - (hh - base), w, hh);
    c.restore();
  }
  // mano da sola: polso in (x, y), dita nella direzione ang (radianti), alta h/430 pixel per unità come in una persona alta h
  const disegnaMano = (c, x, y, ang, h, pelle = '#b28b67') => mano(c, x, y, ang, h / 430, pelle);
  return { disegna, sbiadita, mano: puntoMano, disegnaMano, TESTE, BUSTI };
})();
