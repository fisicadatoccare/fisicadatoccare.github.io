/* Disegni: gli oggetti delle simulazioni, in stile piatto (forme piene in pochi colori tenui, senza contorni).
   Ogni oggetto è una funzione che disegna sulla tela 2D, in pixel: Disegni.cassa(c, x, y, w, h), ecc.
   Ogni parte di un disegno ha un «ruolo» (legno, stoffa, metallo, vetro...) che diventa un colore:
   i colori sono le variabili CSS --d-* di css/stile.css, quindi seguono il tema giorno/notte come il resto del sito.
   Convenzioni: (x, y) è di solito il punto d'appoggio a terra, al centro dell'oggetto; y cresce verso il basso;
   le dimensioni (w, h, L, r) sono in pixel; rot è l'angolo di rotazione delle ruote (radianti).
   Per disegnare un oggetto inclinato (su un piano, su un'asse) basta ruotare la tela prima di chiamarlo. */
window.Disegni = (() => {
  // ---- colori: le variabili CSS --d-* lette tramite <span> nascosti, come fa Lab per i colori del sito ----
  const RUOLI = ['legno', 'stoffa', 'stoffa2', 'capelli', 'metallo', 'gomma', 'vernice', 'vetro', 'fondo', 'muro', 'fune', 'chiaro', 'acqua', 'olio'];
  const K = {};
  const sonda = document.createElement('div');
  sonda.setAttribute('aria-hidden', 'true');
  sonda.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none';
  document.body.appendChild(sonda);
  const span = {};
  for (const n of RUOLI) { const s = document.createElement('span'); s.style.color = 'var(--d-' + n + ')'; sonda.appendChild(s); span[n] = s; }
  // si rileggono solo quando cambia il tema (data-tema su <html>), non a ogni fotogramma
  let temaLetto;
  function colori() {
    const t = document.documentElement.dataset.tema;
    if (t !== temaLetto) { temaLetto = t; for (const n of RUOLI) K[n] = getComputedStyle(span[n]).color; }
    return K;
  }

  /* ---- la «penna»: tre modi di riempire o tracciare un percorso ----
     forma(ruolo, traccia, lontano): traccia() costruisce il percorso, che si riempie del colore del ruolo;
       lontano = true lo scurisce un po' (le parti dietro, per dare profondità).
     filo(ruolo, traccia, w): solo una linea larga w volte lo spessore base s (funi, cavi, molle).
     linea(traccia, w): dettaglio sottile e scuro sopra una forma (venature, raggi, cuciture).
     punto(x, y, r, ruolo): dischetto (perni, fari). */
  function penna(c, s) {
    const K = colori();
    return {
      forma(ruolo, traccia, lontano = false) {
        c.beginPath(); traccia(); c.fillStyle = K[ruolo]; c.fill();
        if (lontano) { c.fillStyle = 'rgba(0,0,0,.2)'; c.fill(); }
      },
      filo(ruolo, traccia, w = 1) {
        c.beginPath(); traccia(); c.strokeStyle = K[ruolo];
        c.lineWidth = s * w; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke();
      },
      linea(traccia, w = 0.6) {
        c.beginPath(); traccia(); c.strokeStyle = 'rgba(0,0,0,.24)';
        c.lineWidth = s * w; c.lineCap = 'round'; c.stroke();
      },
      punto(x, y, r, ruolo) { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = K[ruolo]; c.fill(); }
    };
  }
  // spessore base adatto alla grandezza del disegno: proporzionale, ma tra 1,5 e 3 px
  const spess = size => Math.max(1.5, Math.min(3, size * 0.013));

  // ---- tracciati di base (aggiungono al percorso corrente, senza beginPath) ----
  function rr(c, x, y, w, h, r) {                                    // rettangolo con gli angoli arrotondati
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  const cerchio = (c, x, y, r) => { c.moveTo(x + r, y); c.arc(x, y, r, 0, Math.PI * 2); };

  // ---- RUOTA: copertone, cerchione e tre raggi che girano con rot ----
  function ruota(c, x, y, r, rot = 0, P = penna(c, spess(4 * r))) {
    P.forma('gomma', () => cerchio(c, x, y, r));
    P.forma('metallo', () => cerchio(c, x, y, r * 0.56));
    P.linea(() => { for (let i = 0; i < 3; i++) { const a = rot + i * 2.0944; c.moveTo(x, y); c.lineTo(x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.5); } });
    P.punto(x, y, r * 0.13, 'gomma');
  }

  // ---- CASSA di legno: base centrata in (x, y), larga w e alta h; telaio, rinforzo diagonale e assi ----
  function cassa(c, x, y, w, h) {
    const P = penna(c, spess(Math.min(w, h) * 1.6)), x0 = x - w / 2, y0 = y - h, b = 0.13 * Math.min(w, h);
    P.forma('legno', () => rr(c, x0, y0, w, h, Math.min(w, h) * 0.04));
    P.linea(() => {
      c.rect(x0 + b, y0 + b, w - 2 * b, h - 2 * b);                  // telaio
      c.moveTo(x0 + b, y - b); c.lineTo(x0 + w - b, y0 + b);         // rinforzo diagonale
      if (h > w * 0.8) for (const f of [1 / 3, 2 / 3]) { c.moveTo(x0 + b, y0 + b + f * (h - 2 * b)); c.lineTo(x0 + w - b, y0 + b + f * (h - 2 * b)); }
    }, 0.55);
  }

  // ---- BLOCCO di metallo (massa da laboratorio): base centrata in (x, y), largo w e alto h; colore = ruolo ----
  function blocco(c, x, y, w, h, ruolo = 'metallo') {
    const P = penna(c, spess(Math.min(w, h) * 1.6));
    P.forma(ruolo, () => rr(c, x - w / 2, y - h, w, h, Math.min(w, h) * 0.12));
    P.linea(() => { c.moveTo(x - w / 2 + 0.15 * w, y - h + 0.2 * h); c.lineTo(x + w / 2 - 0.15 * w, y - h + 0.2 * h); }, 0.6);
  }

  // ---- CARRELLO da laboratorio: lungo w, ruote appoggiate a y, cassone alto hb sopra le ruote ----
  //      Le ruote (raggio r ≤ 12 px) sporgono per metà sotto il cassone. Restituisce la quota della cima del cassone.
  function carrello(c, x, y, w, hb, rot = 0) {
    const P = penna(c, spess(w)), r = Math.min(0.1 * w, 12), yb = y - 1.3 * r;     // yb = fondo del cassone
    P.forma('metallo', () => rr(c, x - w / 2 - 4, yb - hb * 0.6, 8, Math.min(hb * 0.4, 12), 2)); // paraurti
    P.forma('metallo', () => rr(c, x + w / 2 - 4, yb - hb * 0.6, 8, Math.min(hb * 0.4, 12), 2));
    P.forma('vernice', () => rr(c, x - w / 2, yb - hb, w, hb, Math.min(6, hb / 3)));
    P.linea(() => { c.moveTo(x - w / 2 + 6, yb - hb + 5); c.lineTo(x + w / 2 - 6, yb - hb + 5); }, 0.6);
    ruota(c, x - 0.3 * w, y - r, r, rot, P);
    ruota(c, x + 0.3 * w, y - r, r, rot, P);
    return yb - hb;
  }

  // ---- PESO da laboratorio con gancio: gancio in (x, y), largo w, alto h; tre dischi impilati ----
  function peso(c, x, y, w, h) {
    const P = penna(c, spess(w * 1.6)), yg = y + 0.16 * h;           // yg = inizio dei dischi
    P.filo('metallo', () => { c.moveTo(x, y); c.lineTo(x, yg); }, 1);
    P.forma('metallo', () => rr(c, x - w / 2, yg, w, h - 0.16 * h, w * 0.1));
    P.linea(() => {
      for (const f of [1 / 3, 2 / 3]) { c.moveTo(x - w / 2, yg + f * (h - 0.16 * h)); c.lineTo(x + w / 2, yg + f * (h - 0.16 * h)); }
      c.moveTo(x, yg); c.lineTo(x, yg + 0.22 * h);                  // fessura dove entra il gancio
    }, 0.6);
  }

  // ---- CARRUCOLA di centro (x, y) e raggio R; la gola e i raggi girano con rot.
  //      Se ys è un numero, la carrucola è appesa al soffitto a quota ys con una staffa; altrimenti ha solo il perno ----
  function carrucola(c, x, y, R, rot = 0, ys = null) {
    const P = penna(c, spess(4 * R));
    if (ys !== null) {
      P.forma('muro', () => c.rect(x - 2.2 * R, ys - 12, 4.4 * R, 12));
      P.linea(() => { for (let xx = x - 2.2 * R + 6; xx < x + 2.2 * R; xx += 10) { c.moveTo(xx, ys - 12); c.lineTo(xx + 8, ys); } }, 0.5);
      P.forma('metallo', () => c.rect(x - 0.22 * R, ys, 0.44 * R, y - ys));
    }
    P.forma('vernice', () => cerchio(c, x, y, R));
    P.linea(() => {
      cerchio(c, x, y, R * 0.84);                                     // gola dove corre la fune
      for (let i = 0; i < 4; i++) { const a = rot + i * Math.PI / 2; c.moveTo(x + Math.cos(a) * R * 0.2, y + Math.sin(a) * R * 0.2); c.lineTo(x + Math.cos(a) * R * 0.72, y + Math.sin(a) * R * 0.72); }
    }, 0.6);
    P.forma('metallo', () => cerchio(c, x, y, R * 0.18));
  }

  // ---- FUNE: spezzata che passa per i punti dati [[x, y], ...] ----
  function fune(c, punti, w = 2.5) {
    const P = penna(c, w);
    P.filo('fune', () => punti.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)), 1);
  }

  // ---- BILANCIA pesapersone: base centrata in (x, y), larga w; il display mostra testo (stringa) se c'è posto ----
  function bilancia(c, x, y, w, testo) {
    const P = penna(c, spess(w)), h = 0.16 * w;
    P.forma('metallo', () => rr(c, x - w / 2, y - h, w, h, h * 0.35));
    P.forma('gomma', () => rr(c, x - 0.18 * w, y - h * 0.78, 0.36 * w, h * 0.5, 2));
    if (testo && w > 50) {
      c.save(); c.fillStyle = '#9fe8c2';
      c.font = '700 ' + Math.round(h * 0.42) + 'px "Atkinson Hyperlegible Next", system-ui, sans-serif';
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(testo, x, y - h * 0.52); c.restore();
    }
    return y - h;                                                     // quota del piatto, dove poggiano i piedi
  }

  // ---- ASCENSORE: cabina larga w e alta h con il pavimento a y, appesa al cavo che sale fino a quota yc ----
  function ascensore(c, x, y, w, h, yc = null) {
    const sp = Math.max(4, 0.05 * w), P = penna(c, spess(w));
    if (yc !== null) P.filo('metallo', () => { c.moveTo(x, yc); c.lineTo(x, y - h); }, 1.4);
    P.forma('stoffa2', () => rr(c, x - w / 2, y - h, w, h, sp));
    P.forma('fondo', () => c.rect(x - w / 2 + sp, y - h + sp, w - 2 * sp, h - 2 * sp));
    P.forma('metallo', () => rr(c, x - 0.1 * w, y - h - sp * 0.6, 0.2 * w, sp * 1.4, 3)); // attacco del cavo
    P.linea(() => { c.moveTo(x - w / 2 + sp, y - h + 0.3 * h); c.lineTo(x + w / 2 - sp, y - h + 0.3 * h); }, 0.5); // corrimano
    return sp;                                                        // spessore delle pareti
  }

  // ---- AUTOBUS visto di lato, da x0 (retro) a x1 (muso): ruote a terra a y, tetto a yt, pavimento interno a yp.
  //      La fiancata ha una grande fascia di finestrini chiari, da cui si vede l'interno; rot = rotazione delle ruote ----
  function autobus(c, x0, x1, y, yt, yp, rot = 0) {
    const L = x1 - x0, h = y - yt, P = penna(c, spess(h)), r = Math.min(0.1 * h, 0.05 * L) * 1.4, sp = Math.max(4, 0.05 * h);
    P.forma('vernice', () => rr(c, x0, yt, L, yp - yt + r * 0.9, Math.min(12, 0.08 * h)));    // carrozzeria
    const yv = yt + sp * 1.6, hv = (yp - yt) * 0.62;                                          // fascia dei finestrini
    P.forma('fondo', () => c.rect(x0 + sp, yv, L - 2 * sp, yp - yv));                          // interno
    c.save(); c.globalAlpha = 0.45; P.forma('vetro', () => c.rect(x0 + sp, yv, L - 2 * sp, hv)); c.restore();
    for (let i = 1; i < 5; i++) P.forma('vernice', () => c.rect(x0 + i * L / 5 - sp / 3, yv, sp * 0.66, hv * 0.25)); // montanti (solo in alto)
    P.forma('gomma', () => rr(c, x0 - 0.01 * L, yp + r * 0.3, 0.03 * L, r * 0.5, 2));       // paraurti
    P.forma('gomma', () => rr(c, x1 - 0.02 * L, yp + r * 0.3, 0.03 * L, r * 0.5, 2));
    P.punto(x1 - 0.012 * L, yp + r * 0.05, Math.max(2, 0.012 * L), 'chiaro');                 // faro
    ruota(c, x0 + 0.18 * L, y - r, r, rot, P);
    ruota(c, x0 + 0.82 * L, y - r, r, rot, P);
  }

  // ---- PIANALE ferroviario (carro piatto) da x0 a x1: ruote sulla rotaia a y, piano di carico a yd ----
  function pianale(c, x0, x1, y, yd, rot = 0) {
    const L = x1 - x0, P = penna(c, spess(L * 0.3)), hd = Math.min(0.045 * L, (y - yd) * 0.3), r = Math.min(0.045 * L, (y - yd - hd) * 0.42);
    P.forma('metallo', () => c.rect(x0 - 0.04 * L, yd + hd * 0.3, 0.05 * L, hd * 0.5));        // respingenti
    P.forma('metallo', () => c.rect(x1 - 0.01 * L, yd + hd * 0.3, 0.05 * L, hd * 0.5));
    P.forma('gomma', () => c.rect(x0 + 0.06 * L, yd + hd, L - 0.12 * L, Math.max(2, y - r - yd - hd))); // telaio
    P.forma('legno', () => rr(c, x0, yd, L, hd, 2));                                          // piano di assi
    P.linea(() => { for (let i = 1; i < 12; i++) { c.moveTo(x0 + i * L / 12, yd + 2); c.lineTo(x0 + i * L / 12, yd + hd - 2); } }, 0.45);
    for (const f of [0.12, 0.24, 0.76, 0.88]) ruota(c, x0 + f * L, y - r, r, rot, P);
  }

  // ---- CARROZZA ferroviaria vista di lato da x0 a x1, ruote sulla rotaia a y, alta h:
  //      grandi finestrini chiari attraverso cui si vede l'interno; sp = spessore delle pareti (px).
  //      Restituisce la quota del pavimento interno ----
  function carrozza(c, x0, x1, y, h, rot = 0, sp = Math.max(5, 0.07 * h)) {
    const L = x1 - x0, P = penna(c, spess(h)), r = Math.min(0.06 * L, 0.14 * h), yb = y - 2 * r, top = yb - h;
    P.forma('gomma', () => c.rect(x0 + 0.08 * L, yb - 2, L - 0.16 * L, r + 2));                 // carrello delle ruote
    P.forma('stoffa', () => rr(c, x0, top, L, h, Math.min(14, 0.08 * h)));
    // un unico grande vetro, diviso dai montanti: la parte bassa della fiancata resta piena
    const yv = top + sp * 1.6, hv = h * 0.86 - sp * 1.6;
    P.forma('fondo', () => c.rect(x0 + sp, yv, L - 2 * sp, hv));
    c.save(); c.globalAlpha = 0.5; P.forma('vetro', () => c.rect(x0 + sp, yv, L - 2 * sp, hv)); c.restore();
    for (let i = 1; i < 4; i++) P.forma('stoffa', () => c.rect(x0 + i * L / 4 - sp / 3, yv, sp * 0.66, hv * 0.3)); // montanti (solo in alto)
    P.forma('stoffa', () => c.rect(x0, top + h * 0.86, L, h * 0.14));                          // fascia bassa
    ruota(c, x0 + 0.18 * L, y - r, r, rot, P);
    ruota(c, x1 - 0.18 * L, y - r, r, rot, P);
    return top + h * 0.86;                                            // pavimento interno (sopra la fascia bassa)
  }

  // ---- PALLA di raggio r con due cuciture che ruotano con rot ----
  function palla(c, x, y, r, rot = 0, ruolo = 'vernice') {
    const P = penna(c, spess(4 * r));
    P.forma(ruolo, () => cerchio(c, x, y, r));
    P.linea(() => {
      c.save(); c.translate(x, y); c.rotate(rot);
      c.moveTo(-r, 0); c.bezierCurveTo(-r * 0.3, -r * 0.5, r * 0.3, r * 0.5, r, 0);
      c.moveTo(0, -r); c.bezierCurveTo(-r * 0.5, -r * 0.3, -r * 0.5, r * 0.3, 0, r);
      c.restore();
    }, 0.7);
  }

  // ---- TAVOLO di legno: piano da x0 a x1 alla quota yp (bordo superiore), gambe fino al pavimento yf ----
  function tavolo(c, x0, x1, yp, yf) {
    const L = x1 - x0, P = penna(c, spess(L * 0.3)), sp = Math.max(6, Math.min(14, 0.04 * L)), gw = Math.max(6, Math.min(12, 0.03 * L));
    for (const gx of [x0 + 0.06 * L, x1 - 0.06 * L - gw]) P.forma('legno', () => c.rect(gx, yp + sp, gw, yf - yp - sp), true);
    P.forma('legno', () => rr(c, x0, yp, L, sp, 3));
    P.linea(() => { c.moveTo(x0 + 0.05 * L, yp + sp * 0.5); c.lineTo(x1 - 0.05 * L, yp + sp * 0.5); }, 0.4);
  }

  // ---- LIBRO chiuso visto di lato: base centrata in (x, y), largo w e alto h (copertina e pagine) ----
  function libro(c, x, y, w, h) {
    const P = penna(c, spess(w * 0.5)), x0 = x - w / 2, cop = Math.max(2, 0.14 * h);
    P.forma('stoffa', () => rr(c, x0, y - h, w, h, cop));                                     // copertina
    P.forma('chiaro', () => c.rect(x0 + cop * 1.4, y - h + cop, w - cop * 1.4, h - 2 * cop));  // pagine
    P.linea(() => { for (const f of [0.35, 0.65]) { c.moveTo(x0 + cop * 2, y - h + f * h); c.lineTo(x0 + w - 2, y - h + f * h); } }, 0.35);
  }

  // ---- VALIGIA appoggiata a terra: lato sinistro x0, base a y, larga w e alta h, con la maniglia sopra ----
  function valigia(c, x0, y, w, h) {
    const P = penna(c, spess(w)), mh = 0.3 * h;
    P.filo('gomma', () => { c.moveTo(x0 + 0.32 * w, y - h); c.lineTo(x0 + 0.32 * w, y - h - mh); c.lineTo(x0 + 0.68 * w, y - h - mh); c.lineTo(x0 + 0.68 * w, y - h); }, 1.2);
    P.forma('stoffa2', () => rr(c, x0, y - h, w, h, Math.min(w, h) * 0.12));
    P.forma('gomma', () => { c.rect(x0 + 0.22 * w, y - h, 0.07 * w, h); c.rect(x0 + 0.71 * w, y - h, 0.07 * w, h); }); // cinghie
  }

  // ---- ASSE di legno da (x1, y1) a (x2, y2), spessa sp: il bordo superiore passa per i due punti ----
  function asse(c, x1, y1, x2, y2, sp) {
    const L = Math.hypot(x2 - x1, y2 - y1), P = penna(c, spess(L * 0.2));
    c.save(); c.translate(x1, y1); c.rotate(Math.atan2(y2 - y1, x2 - x1));
    P.forma('legno', () => rr(c, 0, 0, L, sp, Math.min(3, sp / 2)));
    P.linea(() => { c.moveTo(L * 0.04, sp * 0.5); c.lineTo(L * 0.96, sp * 0.5); }, 0.4);
    c.restore();
  }

  /* ---- LIQUIDO dentro un recipiente qualsiasi: traccia() costruisce il contorno interno del recipiente,
     il liquido lo riempie dalla quota y (superficie libera, px) in giù. ruolo = colore del liquido
     ('acqua', 'olio', 'metallo' per il mercurio...) oppure un colore 'rgb(...)'/'#rrggbb'; a = opacità.
     Una riga più chiara segna la superficie libera ---- */
  function liquido(c, traccia, y, ruolo = 'acqua', a = 0.85) {
    const K = colori(), col = K[ruolo] || ruolo;
    c.save();
    c.beginPath(); traccia(); c.clip();
    c.globalAlpha *= a; c.fillStyle = col; c.fillRect(-1e4, y, 2e4, 2e4);
    c.globalAlpha = Math.min(1, c.globalAlpha * 1.2); c.fillStyle = 'rgba(255,255,255,.45)'; c.fillRect(-1e4, y, 2e4, 2);
    c.restore();
  }

  /* ---- VASCA di vetro aperta in alto, vista di lato: interno da x0 a x1 e dal bordo y0 al fondo y1 (px),
     pareti spesse sp all'esterno dell'interno. Se livello è un numero, contiene liquido fino a quella quota.
     Restituisce la funzione che traccia l'interno (utile per ridisegnare il liquido sopra gli oggetti immersi) ---- */
  function vasca(c, x0, y0, x1, y1, livello = null, ruolo = 'acqua', sp = 6) {
    const P = penna(c, spess(x1 - x0)), interno = () => c.rect(x0, y0 - 50, x1 - x0, y1 - y0 + 50);
    c.save(); c.globalAlpha *= 0.35; P.forma('vetro', () => c.rect(x0, y0, x1 - x0, y1 - y0)); c.restore();  // il vetro dietro
    if (livello !== null) liquido(c, interno, livello, ruolo);
    P.forma('metallo', () => { c.rect(x0 - sp, y0, sp, y1 - y0 + sp); c.rect(x1, y0, sp, y1 - y0 + sp); c.rect(x0 - sp, y1, x1 - x0 + 2 * sp, sp); });
    P.forma('chiaro', () => { c.rect(x0 - sp, y0 - 2, sp, 3); c.rect(x1, y0 - 2, sp, 3); });          // bordo superiore
    return interno;
  }

  /* ---- MANOMETRO a quadrante di centro (x, y) e raggio r: lancetta su un arco di 270°, frac (0–1) = fondo scala;
     testo (facoltativo) = valore scritto nella finestrella sotto il centro ---- */
  function manometro(c, x, y, r, frac, testo) {
    const P = penna(c, spess(4 * r)), a0 = 0.75 * Math.PI, a1 = 2.25 * Math.PI;
    const a = a0 + Math.max(0, Math.min(1, frac)) * (a1 - a0);
    P.forma('metallo', () => cerchio(c, x, y, r));
    P.forma('chiaro', () => cerchio(c, x, y, r * 0.84));
    P.linea(() => { for (let i = 0; i <= 10; i++) { const t = a0 + i * (a1 - a0) / 10, l = i % 5 ? 0.12 : 0.22;
      c.moveTo(x + Math.cos(t) * r * 0.8, y + Math.sin(t) * r * 0.8); c.lineTo(x + Math.cos(t) * r * (0.8 - l), y + Math.sin(t) * r * (0.8 - l)); } }, 0.6);
    if (testo && r > 22) {
      c.save(); c.fillStyle = '#2b3043'; c.font = '700 ' + Math.round(r * 0.28) + 'px "Atkinson Hyperlegible Next", system-ui, sans-serif';
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(testo, x, y + r * 0.45); c.restore();
    }
    c.save(); c.strokeStyle = '#d1263b'; c.lineWidth = Math.max(1.5, r * 0.07); c.lineCap = 'round';
    c.beginPath(); c.moveTo(x - Math.cos(a) * r * 0.15, y - Math.sin(a) * r * 0.15); c.lineTo(x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.7); c.stroke(); c.restore();
    P.punto(x, y, r * 0.1, 'gomma');
  }

  return { colori, penna, spess, rr, ruota, cassa, blocco, carrello, peso, carrucola, fune, bilancia, ascensore, autobus,
           pianale, carrozza, palla, tavolo, libro, valigia, asse, liquido, vasca, manometro };
})();
