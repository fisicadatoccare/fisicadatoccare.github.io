/* Simulazioni del capitolo «La statica dei fluidi».
   Ogni blocco { } è una simulazione indipendente, legata a un <div class="fig"> di fluidostatica.html.
   Convenzioni comuni (le stesse degli altri capitoli):
   - le grandezze fisiche sono in unità SI (m, kg, N, Pa); la conversione in pixel avviene solo nel disegno,
     con una scala ppm (pixel per metro) scelta in ogni figura;
   - sullo schermo y cresce verso il basso; le profondità h si misurano dalla superficie libera verso il basso;
   - st contiene lo stato della simulazione, step() lo fa avanzare di dt secondi, draw() lo disegna;
   - recipienti e liquidi si disegnano con Disegni.vasca e Disegni.liquido (js/disegni.js), le persone con Persone;
   - le frecce delle forze sono rosse e hanno una scala k (pixel per newton, o per pascal) scelta in ogni figura;
   - dove non è detto altrimenti, le pressioni disegnate sono quelle idrostatiche ρ g h, cioè in più rispetto
     alla pressione dell'aria p0, che agisce allo stesso modo da tutte le parti e nei bilanci si cancella.
   g = 9,8 m/s², ρ dell'acqua = 1000 kg/m³, p0 = 101 300 Pa in tutto il capitolo. */
{
const $ = id => document.getElementById(id);
const { C, arrow, text, alpha, num } = Lab;
const UIF = '600 13px "Atkinson Hyperlegible Next", system-ui, sans-serif';
const BIG = '600 20px "Atkinson Hyperlegible Next", system-ui, sans-serif';
const g = 9.8, RHO_W = 1000, P0 = 101300;

// Gruppo di pulsanti esclusivi (uno solo premuto): aggiorna aria-pressed e chiama on(pulsante)
function seg(btns, on) {
  btns.forEach(b => b.addEventListener('click', () => {
    btns.forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
    on(b);
  }));
}

// Etichetta descrittiva in grigio (o nel colore col), con l'alone del colore di fondo
const lab = (c, s, x, y, align = 'left', col = C.muted) => text(c, s, x, y, { align, color: col, font: UIF });

// Pressione in kPa con 2 decimali sotto i 10 kPa e 1 decimale sopra
const kPa = p => num(p / 1000, Math.abs(p) < 10000 ? 2 : 1) + ' kPa';

// Righello verticale delle profondità sul bordo x, dalla superficie ys in giù fino a hmax metri:
// tacche ogni passo metri, etichette ogni ogni passi; side = −1 scrive a sinistra, +1 a destra
function righello(c, x, ys, ppm, hmax, passo, ogni, fmt, side = -1) {
  c.strokeStyle = C.muted; c.lineWidth = 1.5;
  c.beginPath(); c.moveTo(x, ys); c.lineTo(x, ys + hmax * ppm); c.stroke();
  const n = Math.round(hmax / passo);
  for (let i = 0; i <= n; i++) {
    const y = ys + i * passo * ppm, l = i % ogni === 0 ? 10 : 5;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + side * l, y); c.stroke();
    if (i % ogni === 0) lab(c, fmt(i * passo), x + side * 14, y, side < 0 ? 'right' : 'left');
  }
}

// Forza dell'acqua su una superficie, come freccia che arriva sul punto (x, y) dalla direzione (nx, ny)
// (versore che punta fuori dal corpo, verso l'acqua): la freccia parte a distanza L e punta verso il corpo
function spinta(c, x, y, nx, ny, L, col = C.F, w = 2.5) {
  if (L < 1.5) return;
  arrow(c, x + nx * L, y + ny * L, x, y, col, { width: w });
}

/* ---------- S1. Il paradosso idrostatico (in cima alla pagina) ----------
   Tre recipienti a simmetria circolare, alti 30 cm, con il fondo di raggio 5 cm. Il profilo r(y) dà il raggio
   all'altezza y sopra il fondo (m): cilindro; imbuto che si allarga (r = 5 cm + 0,25 y); bottiglia larga
   in basso, che dai 10 ai 16 cm si stringe fino al collo di 1,5 cm. Il volume d'acqua fino all'altezza h è
   l'integrale di π r² dy, calcolato a passi di 0,5 mm. La pressione idrostatica sul fondo è ρ g h per tutti e tre,
   e la forza sul fondo è ρ g h · π (5 cm)². */
{
  const R0 = 0.05, HV = 0.30;
  const FORME = [
    { nome: 'cilindro', r: () => R0 },
    { nome: 'imbuto', r: y => R0 + 0.25 * y },
    { nome: 'bottiglia', r: y => y < 0.10 ? R0 : y < 0.16 ? R0 + (0.015 - R0) * (y - 0.10) / 0.06 : 0.015 }
  ];
  const volume = (f, h) => { let v = 0; for (let y = 0; y < h; y += 0.0005) v += Math.PI * f.r(y + 0.00025) ** 2 * 0.0005; return v; };
  let mostra = false;
  const ro = $('ro-paradosso');
  const liv = Lab.range('r-par', v => num(v, 1) + ' cm');
  function report() {
    const h = liv() / 100, p = RHO_W * g * h, F = p * Math.PI * R0 * R0;
    const m = FORME.map(f => num(RHO_W * volume(f, h), 2) + ' kg');
    let s = 'Acqua: ' + m[0] + ' nel cilindro, ' + m[1] + ' nell\'imbuto, ' + m[2] + ' nella bottiglia.';
    if (mostra) s += ' Pressione sul fondo: ' + kPa(p) + ' in tutti e tre, e quindi forza sul fondo di ' + num(F, 1) + ' N in tutti e tre.';
    ro.textContent = s;
  }
  const sim = Lab.create($('fig-paradosso'), {
    draw(S, c) {
      const { W, H } = S, KD = Disegni.colori();
      const yb = H - 58;                                                     // quota del fondo dei recipienti
      const gr = W < 600 ? 15 : 24;                                           // raggio dei manometri (più piccoli sui telefoni)
      const ppm = Math.min((yb - 22) / HV, (W / 3 - 2 * gr - 24) / (2 * 0.125)); // l'imbuto (25 cm in cima) e il manometro stanno nel loro terzo
      const h = liv() / 100, p = RHO_W * g * h;
      FORME.forEach((f, i) => {
        const cx = W * (2 * i + 1) / 6 - gr - 4;
        // contorno del recipiente: lato sinistro dall'alto in basso, poi lato destro dal basso in alto
        const pts = [];
        for (let i = 60; i >= 0; i--) pts.push([cx - f.r(i * HV / 60) * ppm, yb - i * HV / 60 * ppm]);
        for (let i = 0; i <= 60; i++) pts.push([cx + f.r(i * HV / 60) * ppm, yb - i * HV / 60 * ppm]);
        const traccia = () => pts.forEach(([x, y], k) => k ? c.lineTo(x, y) : c.moveTo(x, y));
        c.save(); c.globalAlpha = 0.3; c.fillStyle = KD.vetro; c.beginPath(); traccia(); c.fill(); c.restore();
        if (h > 0) Disegni.liquido(c, traccia, yb - h * ppm);
        c.strokeStyle = KD.metallo; c.lineWidth = 5; c.lineJoin = 'round';
        c.beginPath(); traccia(); c.stroke();
        // manometro a destra del fondo, collegato da un tubicino
        const gx = cx + R0 * ppm + gr + 14, gy = yb + 2;
        c.strokeStyle = KD.metallo; c.lineWidth = 5; c.beginPath(); c.moveTo(cx + R0 * ppm, yb - 3); c.lineTo(gx - 20, yb - 3); c.stroke();
        Disegni.manometro(c, gx, gy, gr, mostra ? p / 3000 : 0, mostra ? num(p / 1000, 2) : '?');
        lab(c, f.nome, cx, yb + 20, 'center', C.ink);
        lab(c, num(RHO_W * volume(f, h), 2) + (W < 600 ? ' kg' : ' kg d\'acqua'), cx, yb + 38, 'center');
      });
      // linea tratteggiata all'altezza dell'acqua, comune ai tre recipienti
      if (h > 0) {
        c.strokeStyle = alpha(C.muted, 0.7); c.lineWidth = 1; c.setLineDash([5, 5]);
        c.beginPath(); c.moveTo(10, yb - h * ppm); c.lineTo(W - 10, yb - h * ppm); c.stroke(); c.setLineDash([]);
      }
      if (mostra) lab(c, 'pressione in kPa', W - 12, 14, 'right');
    }
  });
  $('r-par').addEventListener('input', () => { report(); sim.render(); });
  $('b-par').addEventListener('click', e => {
    mostra = !mostra;
    e.target.textContent = mostra ? 'Nascondi i manometri' : 'Mostra i manometri';
    report(); sim.render();
  });
  report();
}

/* ---------- S2. Una persona sulla neve fresca ----------
   Il peso P = m g si distribuisce sull'area d'appoggio A (due piedi): p = P / A.
   Aree indicative: scarpe 0,05 m², ciaspole 0,40 m², sci 0,32 m²; lunghezza d'appoggio vista di lato
   (per il disegno): 0,28 m, 0,60 m, 1,70 m.
   Modello della neve, molto semplificato: affonda di d = p / K, con K = 45 kPa/m, fino a un massimo di 40 cm.
   La profondità disegnata insegue quella di equilibrio con un ritardo di circa 0,3 s.
   Le frecce sotto i piedi sono la forza su strisce uguali della superficie d'appoggio: la loro lunghezza
   è proporzionale alla pressione (2,5 px per kPa), il loro numero alla lunghezza d'appoggio. */
{
  const AP = [
    { nome: 'le scarpe', A: 0.05, L: 0.28 },
    { nome: 'le ciaspole', A: 0.40, L: 0.60 },
    { nome: 'gli sci', A: 0.32, L: 1.70 }
  ];
  const K = 45000, DMAX = 0.40;
  let ap = AP[0], d = 0, roT = 0;
  const ro = $('ro-neve');
  const massa = Lab.range('r-neve', v => num(v, 0) + ' kg');
  const target = () => Math.min(DMAX, massa() * g / ap.A / K);
  function report() {
    const P = massa() * g, p = P / ap.A;
    ro.textContent = 'Con ' + ap.nome + ': peso ' + num(P, 0) + ' N · area d\'appoggio ' + num(ap.A, 2).replace(/0$/, '') + ' m² · pressione ' + kPa(p) + ' · affonda di circa ' + num(d * 100, 0) + ' cm';
  }
  const sim = Lab.create($('fig-neve'), {
    step(S, dt) {
      d += (target() - d) * Math.min(1, dt * 4);
      roT += dt; if (roT > 0.1) { roT = 0; report(); }
    },
    draw(S, c) {
      const { W, H } = S, KD = Disegni.colori();
      const ppm = Math.min((H - 30) / 2.6, W / 4.2), ys = H - 0.75 * ppm;   // ys = superficie della neve
      const xp = W * 0.42, yf = ys + d * ppm;                                 // xp = piedi della persona
      const hp = 1.72 * ppm;
      const o = { posa: 'piedi', testa: 'curly', busto: 'felpa', maglia: 'stoffa', pantaloni: 'stoffa2', pelle: '#c58c68', scarpa: 'tennis' };
      // cielo invisibile: solo la neve; dietro, la neve più lontana appena più scura
      c.fillStyle = alpha(C.obj, 0.06); c.fillRect(0, ys - 14, W, 14);
      Persone.disegna(c, xp, yf - (ap === AP[0] ? 0 : 5), hp, o);
      // ciaspole o sci sotto le scarpe, centrati sotto la pianta del piede
      const xc = xp + 0.04 * ppm, Lp = ap.L * ppm;
      if (ap === AP[1]) {
        c.fillStyle = KD.gomma; c.beginPath(); Disegni.rr(c, xc - Lp / 2, yf - 5, Lp, 5, 2.5); c.fill();
        c.fillStyle = KD.vernice; c.fillRect(xc - Lp / 2 + 6, yf - 5, Lp - 12, 2);
      } else if (ap === AP[2]) {
        c.fillStyle = KD.vernice; c.beginPath(); Disegni.rr(c, xc - Lp / 2, yf - 5, Lp, 5, 2.5); c.fill();
        c.beginPath(); c.moveTo(xc + Lp / 2 - 4, yf - 5); c.quadraticCurveTo(xc + Lp / 2 + 10, yf - 6, xc + Lp / 2 + 14, yf - 16);
        c.lineTo(xc + Lp / 2 + 10, yf - 17); c.quadraticCurveTo(xc + Lp / 2 + 6, yf - 9, xc + Lp / 2 - 4, yf - 1); c.fill();  // punta rialzata
      }
      // la neve davanti, un po' trasparente: si intravede la parte affondata
      c.save(); c.globalAlpha = 0.88; c.fillStyle = KD.chiaro;
      const neve = () => { c.beginPath(); c.moveTo(0, ys);
      if (d > 0.005) {                                                        // la buca lasciata dall'appoggio
        c.lineTo(xc - Lp / 2 - 8, ys); c.quadraticCurveTo(xc - Lp / 2, ys, xc - Lp / 2, yf);
        c.lineTo(xc + Lp / 2, yf); c.quadraticCurveTo(xc + Lp / 2, ys, xc + Lp / 2 + 8, ys);
      }
      c.lineTo(W, ys); c.lineTo(W, H); c.lineTo(0, H); c.closePath(); };
      neve(); c.fill();
      c.globalAlpha = 0.3; c.fillStyle = KD.vetro; neve(); c.fill();                // un velo azzurrino, perché la neve si distingua dal foglio
      c.globalAlpha = 1; c.strokeStyle = alpha(C.obj, 0.35); c.lineWidth = 1.5; neve(); c.stroke(); c.restore();
      lab(c, 'neve fresca', 12, ys + 18);
      // forze sulle strisce della superficie d'appoggio, ogni 14 px circa
      const p = massa() * g / ap.A, L = p / 1000 * 2.5, n = Math.max(2, Math.round(Lp / 14));
      for (let i = 0; i < n; i++) {
        const x = xc - Lp / 2 + (i + 0.5) * Lp / n;
        arrow(c, x, yf, x, yf + L, C.F, { width: 2, head: Math.min(9, 3 + L * 0.4) });
      }
      // peso totale, dal baricentro (circa a metà altezza)
      const P = massa() * g, kP = 0.12;
      arrow(c, xp - 0.13 * ppm, yf - hp * 0.55, xp - 0.13 * ppm, yf - hp * 0.55 + P * kP, C.F, { width: 4, label: ['P'], ldist: 14 });
      lab(c, 'stessa forza totale,', W - 12, 22, 'right', C.ink);
      lab(c, 'area ' + num(ap.A, 2).replace(/0$/, '') + ' m²', W - 12, 40, 'right');
      lab(c, 'pressione ' + kPa(p), W - 12, 58, 'right', C.F);
    }
  });
  $('r-neve').addEventListener('input', () => sim.play());
  seg([...document.querySelectorAll('[data-ap]')], b => { ap = AP[+b.dataset.ap]; report(); sim.play(); });
  report();
}

/* ---------- S3. La sonda nella vasca ----------
   Vasca d'acqua profonda 60 cm. La sonda è una scatoletta con una membrana di area A = 10 cm² = 0,001 m²;
   la sua posizione si trascina, l'orientamento della membrana si sceglie con il cursore (0° = membrana verso destra,
   90° = verso l'alto, angoli in senso antiorario).
   Pressione idrostatica alla profondità h: p = ρ g h; forza sulla membrana F = p A, perpendicolare a essa e diretta
   verso la sonda. Scala delle frecce: 12 px per kPa. Il manometro ha fondo scala 6 kPa. */
{
  const DEPTH = 0.60, AREA = 0.001;
  const st = { x: 0.5, h: 0.30 };                    // x = posizione orizzontale come frazione della vasca; h = profondità (m)
  const ro = $('ro-sonda');
  let tutte = false;
  const ang = Lab.range('r-sonda', v => num(v, 0) + '°');
  function report() {
    const p = RHO_W * g * st.h;
    ro.textContent = 'Profondità ' + num(st.h * 100, 0) + ' cm · pressione idrostatica ρgh = ' + kPa(p) + ' · forza sulla membrana ' + num(p * AREA, 2) + ' N';
  }
  let G = null;                                      // geometria dell'ultimo disegno (per il trascinamento)
  const sim = Lab.create($('fig-sonda'), {
    draw(S, c) {
      const { W, H } = S, KD = Disegni.colori();
      const yb = H - 24, ppm = (yb - 40) / 0.7, ys = yb - DEPTH * ppm;      // ys = superficie dell'acqua
      const x0 = Math.max(66, W * 0.08), x1 = Math.min(W * 0.66, x0 + 1.4 * ppm);
      G = { x0, x1, ys, yb, ppm };
      Disegni.vasca(c, x0, yb - 0.7 * ppm, x1, yb, ys);
      righello(c, x0 - 10, ys, ppm, DEPTH, 0.05, 2, v => num(v * 100, 0) + ' cm');
      const px = x0 + 22 + st.x * (x1 - x0 - 44), py = ys + st.h * ppm;
      const p = RHO_W * g * st.h, L = p / 1000 * 12;
      // manometro e tubo che lo collega alla sonda, passando sopra il bordo della vasca
      const gx = Math.min(W - 52, x1 + (W - x1) / 2), gy = Math.max(70, ys - 10), gr = Math.min(46, (W - x1) / 2 - 8);
      c.strokeStyle = KD.gomma; c.lineWidth = 4; c.lineCap = 'round';
      const a = ang() * Math.PI / 180, nx = Math.cos(a), ny = -Math.sin(a);  // normale della membrana (verso l'esterno)
      const tx = px - nx * 14, ty = py - ny * 14;                            // attacco del tubo, sul retro della sonda
      c.beginPath(); c.moveTo(tx, ty); c.bezierCurveTo(tx - nx * 30, ty - ny * 30, px, ys - 70, (px + gx) / 2, ys - 60);
      c.quadraticCurveTo(gx, ys - 60, gx, gy + gr); c.stroke();
      Disegni.manometro(c, gx, gy, gr, p / 6000, num(p / 1000, 2) + ' kPa');
      // forze in tutte le direzioni, attorno alla sonda (sbiadite)
      if (tutte) for (let i = 0; i < 12; i++) {
        const t = i * Math.PI / 6, ux = Math.cos(t), uy = Math.sin(t);
        spinta(c, px + ux * 24, py + uy * 24, ux, uy, L, alpha(C.F, 0.4), 2);
      }
      // sonda: corpo grigio e membrana colorata sul lato verso cui punta la normale
      c.save(); c.translate(px, py); c.rotate(-a);
      c.fillStyle = KD.metallo; c.beginPath(); Disegni.rr(c, -14, -15, 22, 30, 4); c.fill();
      c.fillStyle = KD.vernice; c.beginPath(); Disegni.rr(c, 6, -15, 6, 30, 3); c.fill();
      c.restore();
      // velo d'acqua sopra la sonda: si vede che è immersa
      Disegni.liquido(c, () => c.rect(x0, ys, x1 - x0, yb - ys), ys, 'acqua', 0.25);
      spinta(c, px + nx * 13, py + ny * 13, nx, ny, L, C.F, 3.5);
      if (L > 12) Lab.vlabel(c, 'F', px + nx * (L + 26), py + ny * (L + 26), C.F);
      lab(c, 'trascina la sonda', x0 + 8, ys - 14);
    },
    down(S, q) {
      if (!G) return false;
      const px = G.x0 + 22 + st.x * (G.x1 - G.x0 - 44), py = G.ys + st.h * G.ppm;
      if (Math.hypot(q.x - px, q.y - py) > 36) return false;
      this.move(S, q);
    },
    move(S, q) {
      st.x = Math.max(0, Math.min(1, (q.x - G.x0 - 22) / (G.x1 - G.x0 - 44)));
      st.h = Math.max(0.02, Math.min(DEPTH - 0.03, (q.y - G.ys) / G.ppm));
      report();
    },
    hover(S, q) { return G && Math.hypot(q.x - (G.x0 + 22 + st.x * (G.x1 - G.x0 - 44)), q.y - (G.ys + st.h * G.ppm)) < 36; }
  });
  $('r-sonda').addEventListener('input', () => sim.render());
  $('c-sonda').addEventListener('change', e => { tutte = e.target.checked; sim.render(); });
  report();
}

/* ---------- S4. Il sollevatore idraulico (torchio) ----------
   Due cilindri collegati, pieni d'olio: area grande A2 = 0,05 m², area piccola A1 = A2 / r, con r scelto dal cursore.
   L'auto ha massa 1000 kg: per reggerla serve sotto il pistone grande la pressione p = m g / A2 (196 kPa),
   e quindi sul pistone piccolo la forza F1 = p A1 = m g / r.
   Il pistone piccolo si trascina (corsa massima 0,20 m). Una valvola lascia passare l'olio solo verso il cilindro grande:
   quando il pistone piccolo scende di Δs, l'auto sale di Δs / r (stesso volume d'olio: A1 Δs = A2 Δz);
   quando risale, l'olio arriva dal serbatoio e l'auto resta ferma. Lasciato, il pistone piccolo risale a 0,6 m/s.
   Il pulsante «Riabbassa l'auto» apre la valvola di scarico. Disegno: stessa scala ppm per i due cilindri,
   ma l'auto non è in scala (sarebbe troppo grande). */
{
  const A2 = 0.05, M = 1000, CORSA = 0.20, ZMAX = 0.30;
  const st = { s: 0, z: 0, presa: false, auto: 0 };   // s = discesa del pistone piccolo, z = salita dell'auto (m)
  const ro = $('ro-torchio');
  const rap = Lab.range('r-torchio', v => num(v, 0));
  function report() {
    const r = rap(), p = M * g / A2, F1 = M * g / r;
    ro.textContent = 'Pressione nell\'olio ' + kPa(p) + ' · forza sul pistone piccolo ' + num(F1, 0) + ' N, sul grande ' + num(M * g, 0) + ' N · auto sollevata di ' + num(st.z * 1000, 1) + ' mm';
  }
  // sposta il pistone piccolo alla discesa s: se scende, l'olio spinto alza l'auto
  function muovi(s) {
    s = Math.max(0, Math.min(CORSA, s));
    if (s > st.s) st.z = Math.min(ZMAX, st.z + (s - st.s) / rap());
    st.s = s;
  }
  let G = null, roT = 0;
  const sim = Lab.create($('fig-torchio'), {
    step(S, dt) {
      if (st.auto > 0) {                               // pompate automatiche: 0,4 s in giù, 0,3 s in su
        st.auto -= dt;
        const t = (10 * 0.7 - st.auto) % 0.7;
        muovi(t < 0.4 ? CORSA * t / 0.4 : CORSA * (1 - (t - 0.4) / 0.3));
        if (st.auto <= 0) st.auto = 0;
      } else if (!st.presa && st.s > 0) st.s = Math.max(0, st.s - 0.6 * dt);
      roT += dt; if (roT > 0.1) { roT = 0; report(); }
    },
    draw(S, c) {
      const { W, H } = S, KD = Disegni.colori(), r = rap();
      const yf = H - 22, yp = yf - 26;                                     // pavimento e tubo di collegamento
      const ppm = (yp - 150) / 0.9;                                        // cilindri alti 0,5 m, sopra 0,4 m di spazio per l'auto
      const wB = Math.min(W * 0.3, 190), wS = Math.max(8, wB / Math.sqrt(r)); // larghezze proporzionali alla radice delle aree
      const xS = Math.max(W * 0.2, 96), xB = W * 0.6, ytop = yp - 0.5 * ppm;
      // pavimento
      c.strokeStyle = C.obj; c.lineWidth = 2; c.beginPath(); c.moveTo(0, yf); c.lineTo(W, yf); c.stroke();
      // serbatoio a sinistra del cilindro piccolo
      const xr = xS - wS / 2 - 70;
      Disegni.vasca(c, xr, yp - 60, xr + 44, yp, yp - 40, 'olio', 4);
      // interni: tubo in basso, cilindro piccolo, cilindro grande
      const interno = () => { c.rect(xr + 44, yp - 12, xB - xr - 44, 12); c.rect(xS - wS / 2, ytop, wS, yp - ytop); c.rect(xB - wB / 2, ytop, wB, yp - ytop); };
      c.save(); c.globalAlpha = 0.3; c.fillStyle = KD.vetro; c.beginPath(); interno(); c.fill(); c.restore();
      const yS = ytop + 0.1 * ppm + st.s * ppm;                            // faccia inferiore del pistone piccolo
      const yB = yp - 0.15 * ppm - st.z * ppm;                              // faccia inferiore del pistone grande
      Disegni.liquido(c, () => c.rect(xr + 44, yp - 12, xB - xr - 44, 12), yp - 12, 'olio');
      Disegni.liquido(c, () => c.rect(xS - wS / 2, ytop, wS, yp - ytop), yS, 'olio');
      Disegni.liquido(c, () => c.rect(xB - wB / 2, ytop, wB, yp - ytop), yB, 'olio');
      // basamento e pareti
      c.fillStyle = KD.muro; c.fillRect(xr - 6, yp + 5, xB + wB / 2 - xr + 12, yf - yp - 5);
      c.fillStyle = KD.metallo;
      for (const [x, w] of [[xS, wS], [xB, wB]]) { c.fillRect(x - w / 2 - 5, ytop, 5, yp - ytop + 5); c.fillRect(x + w / 2, ytop, 5, yp - ytop + 5); }
      c.fillRect(xr + 44, yp, xB + wB / 2 - xr - 44, 5); c.fillRect(xr + 44, yp - 17, xS - wS / 2 - xr - 49, 5); c.fillRect(xS + wS / 2, yp - 17, xB - wB / 2 - xS - wS / 2, 5);
      c.fillStyle = alpha(C.obj, 0.5); c.fillRect(xr + 44 + 8, yp - 12, 4, 12);   // valvola
      // pistone piccolo, asta e maniglia
      c.fillStyle = KD.gomma; c.fillRect(xS - wS / 2, yS - 12, wS, 12);
      c.fillStyle = KD.metallo; c.fillRect(xS - 3, yS - 0.32 * ppm, 6, 0.32 * ppm - 12);
      const yh = yS - 0.32 * ppm;                                          // maniglia
      c.fillStyle = KD.gomma; c.beginPath(); Disegni.rr(c, xS - 26, yh - 10, 52, 12, 5); c.fill();
      // pistone grande, asta e piattaforma
      c.fillStyle = KD.gomma; c.fillRect(xB - wB / 2, yB - 18, wB, 18);
      const ypl = yB - 0.4 * ppm;                                          // piattaforma
      c.fillStyle = KD.metallo; c.fillRect(xB - 10, ypl, 20, yB - 18 - ypl); c.fillRect(xB - wB / 2 - 20, ypl - 8, wB + 40, 8);
      auto(c, xB, ypl - 8, Math.min(W * 0.36, 230));
      // la mano spinge la maniglia dall'alto, con la manica
      const u = 300 / 430;
      c.fillStyle = KD.stoffa; c.fillRect(xS - 10 * u * 1.6, 0, 20 * u * 1.6, Math.max(0, yh - 10 - 22));
      Persone.disegnaMano(c, xS, yh - 10 - 22, Math.PI / 2, 300, '#a66a4a');
      // forze: F1 sulla maniglia (verso il basso) e F2 sul pistone grande (verso l'alto), stessa scala
      const k = 150 / (M * g), F1 = M * g / r;
      arrow(c, xS + 34, yh - 4, xS + 34, yh - 4 + F1 * k, C.F, { width: 3.5 });
      arrow(c, xB + wB / 2 + 22, yB, xB + wB / 2 + 22, yB - M * g * k, C.F, { width: 4 });
      Lab.vlabel(c, 'F', xS + 48, yh - 4, C.F, '1'); if (W >= 600) lab(c, '= ' + num(F1, 0) + ' N', xS + 60, yh - 2, 'left', C.F);
      if (W - xB - wB / 2 > 130) { Lab.vlabel(c, 'F', xB + wB / 2 + 38, yB - M * g * k / 2, C.F, '2'); lab(c, '= ' + num(M * g, 0) + ' N', xB + wB / 2 + 50, yB - M * g * k / 2 + 2, 'left', C.F); }
      else Lab.vlabel(c, 'F', xB + wB / 2 + 38, yB - M * g * k / 2, C.F, '2');      // schermo stretto: solo il nome
      lab(c, 'serbatoio', xr + 22, yp - 74, 'center');
      lab(c, 'olio', xB, yp - 0.07 * ppm, 'center', C.ink);
      G = { xS, yh, ppm };
    },
    // trascinamento della maniglia: la discesa segue lo spostamento verticale del puntatore da dove l'ha presa
    down(S, q) {
      if (!G || Math.abs(q.x - G.xS) > 50 || Math.abs(q.y - G.yh) > 50 || st.auto > 0) return false;
      st.presa = true; st.y0 = q.y; st.s0 = st.s;
    },
    move(S, q) { muovi(st.s0 + (q.y - st.y0) / G.ppm); if (st.s === 0) { st.y0 = q.y; st.s0 = 0; } report(); },
    up() { st.presa = false; sim.play(); },
    hover(S, q) { return G && Math.abs(q.x - G.xS) < 50 && Math.abs(q.y - G.yh) < 50; }
  });
  // Automobile vista di lato, ruote appoggiate in (x, y), lunga L (non in scala)
  function auto(c, x, y, L) {
    const KD = Disegni.colori(), h = 0.36 * L, r = 0.11 * L;
    c.fillStyle = KD.stoffa;
    c.beginPath(); Disegni.rr(c, x - L / 2, y - r - 0.5 * h, L, 0.5 * h, 0.1 * h); c.fill();               // carrozzeria
    c.beginPath(); c.moveTo(x - 0.3 * L, y - r - 0.5 * h + 1); c.lineTo(x - 0.2 * L, y - r - h); c.lineTo(x + 0.15 * L, y - r - h);
    c.lineTo(x + 0.3 * L, y - r - 0.5 * h + 1); c.closePath(); c.fill();                                       // abitacolo
    c.save(); c.globalAlpha = 0.8; c.fillStyle = KD.vetro;
    c.beginPath(); c.moveTo(x - 0.25 * L, y - r - 0.52 * h); c.lineTo(x - 0.18 * L, y - r - 0.92 * h); c.lineTo(x - 0.03 * L, y - r - 0.92 * h); c.lineTo(x - 0.03 * L, y - r - 0.52 * h); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(x + 0.01 * L, y - r - 0.52 * h); c.lineTo(x + 0.01 * L, y - r - 0.92 * h); c.lineTo(x + 0.13 * L, y - r - 0.92 * h); c.lineTo(x + 0.25 * L, y - r - 0.52 * h); c.closePath(); c.fill();
    c.restore();
    c.fillStyle = KD.chiaro; c.beginPath(); c.arc(x + L / 2 - 6, y - r - 0.32 * h, 4, 0, 7); c.fill();       // faro
    Disegni.ruota(c, x - 0.3 * L, y - r, r); Disegni.ruota(c, x + 0.3 * L, y - r, r);
  }
  $('r-torchio').addEventListener('input', () => { st.z = 0; st.s = 0; st.auto = 0; report(); sim.render(); });
  $('b-torchio').addEventListener('click', () => { st.z = 0; st.s = 0; st.auto = 0; report(); sim.render(); });
  $('b-pompa').addEventListener('click', () => { if (!st.presa) { st.auto = 10 * 0.7; st.s = 0; sim.play(); } });
  report();
}

/* ---------- S5. La colonna d'acqua in equilibrio ----------
   Vasca profonda 1 m. La colonna immaginaria ha base quadrata di area A = 0,010 m² e va dalla profondità h1
   (base superiore) alla profondità h2 (base inferiore); le due basi si trascinano.
   Forze verticali sulla colonna (senza la parte p0·A, uguale sopra e sotto):
   F1 = ρ g h1 A verso il basso, peso P = ρ g (h2 − h1) A verso il basso, F2 = ρ g h2 A verso l'alto.
   Il diagramma a destra le mette in fila: F1 e P una dopo l'altra, F2 accanto, lunga come la loro somma.
   Scala: 2 px per newton (al massimo 98 N, per h2 = 1 m). Le forze sulle pareti laterali sono orizzontali
   e crescono con la profondità: sono disegnate a strisce, con la scala delle pressioni (8 px per kPa). */
{
  const D = 1.0, A = 0.010, LATO = 0.1;
  const st = { h1: 0.25, h2: 0.70, presa: 0 };
  const ro = $('ro-colonna');
  let laterali = true, G = null;
  function report() {
    const F1 = RHO_W * g * st.h1 * A, F2 = RHO_W * g * st.h2 * A, P = F2 - F1;
    ro.textContent = 'Basi a ' + num(st.h1 * 100, 0) + ' cm e ' + num(st.h2 * 100, 0) + ' cm di profondità · F1 = ' + num(F1, 1) + ' N, P = ' + num(P, 1) + ' N, F2 = ' + num(F2, 1) + ' N = F1 + P';
  }
  const sim = Lab.create($('fig-colonna'), {
    draw(S, c) {
      const { W, H } = S;
      const yb = H - 24, ppm = (yb - 50) / 1.08, ys = yb - D * ppm;
      const x0 = Math.max(70, W * 0.07), x1 = Math.min(W * 0.5, x0 + 1.0 * ppm), xc = (x0 + x1) / 2, wc = LATO * ppm * 1.4;
      G = { ys, ppm, xc, wc };
      Disegni.vasca(c, x0, ys - 0.08 * ppm, x1, yb, ys);
      righello(c, x0 - 10, ys, ppm, D, 0.05, 2, v => num(v * 100, 0) + ' cm');
      const y1 = ys + st.h1 * ppm, y2 = ys + st.h2 * ppm;
      // la colonna: riquadro tratteggiato, un po' più scuro dell'acqua intorno
      c.fillStyle = alpha(C.v, 0.12); c.fillRect(xc - wc / 2, y1, wc, y2 - y1);
      c.strokeStyle = C.ink; c.lineWidth = 1.5; c.setLineDash([6, 4]); c.strokeRect(xc - wc / 2, y1, wc, y2 - y1); c.setLineDash([]);
      // maniglie delle due basi
      for (const y of [y1, y2]) { c.fillStyle = C.ink; c.beginPath(); Disegni.rr(c, xc - 16, y - 4, 32, 8, 4); c.fill(); }
      // forze sulle pareti laterali, a strisce, verso la colonna
      if (laterali) {
        const n = Math.max(2, Math.round((y2 - y1) / 18));
        for (let i = 0; i < n; i++) {
          const y = y1 + (i + 0.5) * (y2 - y1) / n, L = RHO_W * g * (y - ys) / ppm / 1000 * 8;
          spinta(c, xc - wc / 2, y, -1, 0, L, alpha(C.F, 0.55), 2);
          spinta(c, xc + wc / 2, y, 1, 0, L, alpha(C.F, 0.55), 2);
        }
      }
      // forze verticali sulla colonna, nel disegno
      const k = 2, F1 = RHO_W * g * st.h1 * A, F2 = RHO_W * g * st.h2 * A, P = F2 - F1;
      if (F1 * k > 3) spinta(c, xc, y1, 0, -1, Math.min(F1 * k, y1 - ys + 30), C.F, 3);
      arrow(c, xc + 8, (y1 + y2) / 2, xc + 8, (y1 + y2) / 2 + Math.min(P * k, (y2 - y1) / 2 - 2), C.F, { width: 3 });
      lab(c, 'colonna', xc, y1 - 12, 'center', C.ink);
      // --- diagramma delle forze, a destra: F1 e P in fila, F2 accanto ---
      const dx = x1 + (W - x1) * 0.42, top = 60;
      lab(c, 'forze verticali sulla colonna', dx + 20, 22, 'center', C.ink);
      if (F1 * k > 2) arrow(c, dx, top, dx, top + F1 * k, C.F, { width: 4 });
      arrow(c, dx, top + F1 * k, dx, top + (F1 + P) * k, alpha(C.F, 0.75), { width: 4, dash: [7, 5] });
      arrow(c, dx + 44, top + F2 * k, dx + 44, top, C.F, { width: 4 });
      Lab.vlabel(c, 'F', dx - 22, top + F1 * k / 2, C.F, '1');
      Lab.vlabel(c, 'P', dx - 20, top + (F1 + P / 2) * k, C.F);
      Lab.vlabel(c, 'F', dx + 70, top + F2 * k / 2, C.F, '2');
      c.strokeStyle = alpha(C.muted, 0.6); c.lineWidth = 1; c.setLineDash([3, 4]);
      for (const y of [top, top + F2 * k]) { c.beginPath(); c.moveTo(dx - 12, y); c.lineTo(dx + 56, y); c.stroke(); }
      c.setLineDash([]);
      lab(c, 'F1 + P = F2', dx + 22, top + F2 * k + 22, 'center', C.ink);
    },
    down(S, q) {
      if (!G || Math.abs(q.x - G.xc) > G.wc / 2 + 24) return false;
      const y1 = G.ys + st.h1 * G.ppm, y2 = G.ys + st.h2 * G.ppm;
      if (Math.abs(q.y - y1) < 20) st.presa = 1; else if (Math.abs(q.y - y2) < 20) st.presa = 2; else return false;
    },
    move(S, q) {
      const h = (q.y - G.ys) / G.ppm;
      if (st.presa === 1) st.h1 = Math.max(0, Math.min(st.h2 - 0.05, h));
      else st.h2 = Math.max(st.h1 + 0.05, Math.min(D - 0.01, h));
      report();
    },
    hover(S, q) {
      if (!G || Math.abs(q.x - G.xc) > G.wc / 2 + 24) return false;
      return Math.abs(q.y - G.ys - st.h1 * G.ppm) < 20 || Math.abs(q.y - G.ys - st.h2 * G.ppm) < 20;
    }
  });
  $('c-col-lat').addEventListener('change', e => { laterali = e.target.checked; sim.render(); });
  report();
}

/* ---------- S6. La sonda nel lago e il grafico p(h) ----------
   A sinistra un lago profondo 50 m, con una barca e una sonda appesa a un cavo; a destra il grafico della pressione
   totale p = p0 + ρ g h in funzione della profondità, con l'asse delle profondità in comune con la scena
   (le righe orizzontali sono ogni 10 m). Asse delle pressioni da 0 a 700 kPa.
   Densità: acqua dolce 1000, acqua di mare 1030, olio 920, mercurio 13 600 kg/m³. */
{
  const LIQ = [
    { nome: 'acqua dolce', rho: 1000, col: 'acqua' },
    { nome: 'acqua di mare', rho: 1030, col: 'acqua' },
    { nome: 'olio', rho: 920, col: 'olio' },
    { nome: 'mercurio', rho: 13600, col: 'metallo' }
  ];
  const HMAX = 50, PMAX = 700000;
  let liq = LIQ[0];
  const ro = $('ro-lago');
  const prof = Lab.range('r-lago', v => num(v, 1) + ' m');
  function report() {
    const h = prof(), ph = liq.rho * g * h, p = P0 + ph;
    ro.textContent = 'In ' + liq.nome + ' a ' + num(h, 1) + ' m: pressione idrostatica ρgh = ' + kPa(ph) + ' · pressione totale ' + kPa(p) + ', cioè ' + num(p / 101325, 2) + ' atm';
  }
  const sim = Lab.create($('fig-lago'), {
    draw(S, c) {
      const { W, H } = S, KD = Disegni.colori();
      const ys = 64, yb = H - 26, ppm = (yb - ys) / HMAX;                  // ppm: pixel per metro di profondità
      const xl = 52, xr = Math.max(xl + 90, W * 0.42);                   // il lago va da xl a xr
      const h = prof();
      // lago: fondale inclinato ai lati, liquido fino alla superficie
      const fondo = () => { c.moveTo(xl, ys); c.lineTo(xl + 30, yb); c.lineTo(xr - 30, yb); c.lineTo(xr, ys); c.closePath(); };
      Disegni.liquido(c, fondo, ys, liq.col, 0.8);
      if (liq === LIQ[1]) Disegni.liquido(c, fondo, ys, 'rgb(20,90,90)', 0.12);     // il mare un po' più verde
      c.fillStyle = KD.muro; c.beginPath(); c.moveTo(xl - 20, ys); c.lineTo(xl, ys); c.lineTo(xl + 30, yb); c.lineTo(xr - 30, yb); c.lineTo(xr, ys); c.lineTo(xr + 14, ys); c.lineTo(xr + 14, yb + 14); c.lineTo(xl - 20, yb + 14); c.closePath(); c.fill();
      // righe ogni 10 m, lungo tutta la figura (anche nel grafico)
      c.strokeStyle = alpha(C.muted, 0.35); c.lineWidth = 1;
      for (let d = 0; d <= HMAX; d += 10) { const y = ys + d * ppm; c.beginPath(); c.moveTo(xl, y); c.lineTo(W - 16, y); c.stroke(); }
      for (let d = 0; d <= HMAX; d += 10) lab(c, d + ' m', xl - 8, ys + d * ppm, 'right');
      // barca, cavo e sonda
      const xs = (xl + xr) / 2, yp = ys + h * ppm;
      c.fillStyle = KD.vernice; c.beginPath(); c.moveTo(xs - 46, ys - 16); c.lineTo(xs + 46, ys - 16); c.lineTo(xs + 34, ys + 4); c.lineTo(xs - 34, ys + 4); c.closePath(); c.fill();
      c.fillStyle = KD.metallo; c.fillRect(xs - 3, ys - 40, 6, 24); c.fillRect(xs - 3, ys - 40, 22, 5);
      c.strokeStyle = KD.gomma; c.lineWidth = 1.5; c.beginPath(); c.moveTo(xs + 17, ys - 36); c.lineTo(xs + 17, yp - 9); c.stroke();
      c.fillStyle = KD.vernice; c.beginPath(); Disegni.rr(c, xs + 9, yp - 9, 16, 20, 5); c.fill();
      c.fillStyle = KD.metallo; c.fillRect(xs + 9, yp + 5, 16, 6);
      // --- grafico ---
      const gx0 = xr + 46, gx1 = W - 24, kp = (gx1 - gx0) / PMAX;         // kp: pixel per pascal
      c.strokeStyle = C.ink; c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(gx0, ys); c.lineTo(gx0, yb + 4); c.moveTo(gx0, ys); c.lineTo(gx1, ys); c.stroke();
      for (let pk = 0; pk <= 700; pk += 100) {
        const x = gx0 + pk * 1000 * kp;
        c.beginPath(); c.moveTo(x, ys - 4); c.lineTo(x, ys + 4); c.stroke();
        if (pk % (gx1 - gx0 > 250 ? 200 : 600) === 0) lab(c, String(pk), x, ys - 14, 'center');
      }
      lab(c, 'p (kPa)', gx1, ys - 32, 'right', C.ink);
      // p0 in superficie
      c.strokeStyle = alpha(C.muted, 0.6); c.setLineDash([4, 4]);
      c.beginPath(); c.moveTo(gx0 + P0 * kp, ys); c.lineTo(gx0 + P0 * kp, yb); c.stroke(); c.setLineDash([]);
      lab(c, 'p0', gx0 + P0 * kp + 4, yb - 10);
      // rette p = p0 + ρ g h: quella del liquido scelto in evidenza, le altre sbiadite
      c.save(); c.beginPath(); c.rect(gx0, ys - 2, gx1 - gx0 + 2, yb - ys + 4); c.clip();
      for (const L of LIQ) {
        const sel = L === liq, hEnd = Math.min(HMAX, (PMAX - P0) / (L.rho * g));
        c.strokeStyle = sel ? C.ink : alpha(C.muted, 0.45); c.lineWidth = sel ? 3 : 1.5;
        c.beginPath(); c.moveTo(gx0 + P0 * kp, ys); c.lineTo(gx0 + (P0 + L.rho * g * hEnd) * kp, ys + hEnd * ppm); c.stroke();
      }
      c.restore();
      for (const L of LIQ) {
        const hEnd = Math.min(HMAX, (PMAX - P0) / (L.rho * g)), x = gx0 + (P0 + L.rho * g * hEnd) * kp, y = ys + hEnd * ppm;
        if (L.rho > 5000) lab(c, L.nome, x - 4, y + 12, 'right', L === liq ? C.ink : C.muted);
        else if (L === liq || L.rho === 920) lab(c, L.nome, x - 6, y - 12 + (L.rho === 920 ? 22 : 0), 'right', L === liq ? C.ink : C.muted);
      }
      // punto della sonda sul grafico, collegato da una linea tratteggiata
      const p = P0 + liq.rho * g * h, xp = gx0 + Math.min(p, PMAX) * kp;
      c.strokeStyle = alpha(C.ink, 0.5); c.lineWidth = 1; c.setLineDash([3, 4]);
      c.beginPath(); c.moveTo(xs + 28, yp); c.lineTo(xp, yp); c.stroke(); c.setLineDash([]);
      if (p <= PMAX) { c.fillStyle = C.F; c.beginPath(); c.arc(xp, yp, 6, 0, 7); c.fill(); lab(c, kPa(p), xp + 10, yp - 12, xp > gx1 - 80 ? 'right' : 'left', C.ink); }
      else lab(c, 'fuori scala: ' + kPa(p), gx1, yp - 12, 'right', C.F);
    }
  });
  $('r-lago').addEventListener('input', () => { report(); sim.render(); });
  seg([...document.querySelectorAll('[data-liq]')], b => { liq = LIQ[+b.dataset.liq]; report(); sim.render(); });
  report();
}

/* ---------- S7. Vasi comunicanti e tubo a U ----------
   Vasi comunicanti: quattro vasi alti 0,40 m, larghi w(y) all'altezza y sopra il tubo di collegamento (vista di lato;
   il volume per unità di spessore è l'integrale di w dy). Il tubo in basso è sempre pieno.
   Il flusso dal tubo verso il vaso i è Q_i = k (h̄ − h_i), dove h̄ è la media dei livelli: è proporzionale alla
   differenza di pressione ρ g (h̄ − h_i) fra il nodo del tubo (dove arrivano quattro rami uguali) e il fondo del vaso;
   la somma dei Q_i è zero, quindi il liquido si conserva. k = 0,08 m/s; i livelli si ricavano dai volumi.
   «Versa acqua» aggiunge 0,012 m² di liquido nel primo vaso in 1,2 s.
   Tubo a U: rami larghi 4 cm, acqua inizialmente a 25 cm. Si versano h_olio cm di olio nel ramo destro:
   la superficie di separazione scende di s e l'acqua a sinistra sale di s, con ρ_acqua · 2s = ρ_olio · h_olio. */
{
  const HV = 0.40, K = 0.08, RHO_O = 920;
  const VASI = [
    { w: () => 0.08, off: () => 0 },                                // cilindro
    { w: y => 0.05 + 0.45 * y, off: () => 0 },                       // imbuto
    { w: () => 0.025, off: () => 0 },                                // tubo stretto
    { w: () => 0.045, off: y => 0.5 * y }                            // tubo inclinato (spostato verso destra salendo)
  ];
  // tabella volume → livello di ogni vaso (passi di 1 mm)
  for (const v of VASI) { v.tab = [0]; for (let i = 1; i <= 400; i++) v.tab.push(v.tab[i - 1] + v.w((i - 0.5) / 1000) / 1000); }
  const livello = (v, V) => { let i = 0; while (i < 400 && v.tab[i + 1] < V) i++; return i < 400 ? (i + (V - v.tab[i]) / (v.tab[i + 1] - v.tab[i])) / 1000 : HV; };
  const st = { modo: 0, V: [], versa: 0, olio: 0 };
  const reset = () => { st.V = VASI.map(v => v.tab[100]); st.versa = 0; };         // tutti pieni fino a 10 cm
  reset();
  const ro = $('ro-vasi');
  const olio = Lab.range('r-olio', v => num(v, 1) + ' cm');
  let roT = 0;
  function report() {
    if (st.modo === 0) {
      const h = VASI.map((v, i) => num(livello(v, st.V[i]) * 100, 1));
      ro.textContent = 'Livelli sopra il tubo: ' + h.join(' cm, ') + ' cm';
    } else {
      const ho = olio() / 100, s = RHO_O * ho / (2 * RHO_W);
      ro.textContent = 'Olio alto ' + num(ho * 100, 1) + ' cm, acqua dall\'altra parte alta ' + num(2 * s * 100, 1) + ' cm sopra la separazione · verifica: 1000 · ' + num(2 * s * 100, 1) + ' = 920 · ' + num(ho * 100, 1);
    }
  }
  const sim = Lab.create($('fig-vasi'), {
    step(S, dt) {
      if (st.modo !== 0) return;
      for (let n = 0; n < 4; n++) {                                  // quattro passi piccoli per fotogramma, per stabilità
        const t = dt / 4, h = VASI.map((v, i) => livello(v, st.V[i])), hm = h.reduce((a, b) => a + b) / 4;
        VASI.forEach((v, i) => { st.V[i] += K * (hm - h[i]) * t; });
        if (st.versa > 0) { const q = Math.min(st.versa, 0.01 * t); st.V[0] += q; st.versa -= q; }
      }
      // non oltre l'orlo: il vaso più alto si ferma a 39 cm
      if (VASI.some((v, i) => livello(v, st.V[i]) > HV - 0.01)) st.versa = 0;
      roT += dt; if (roT > 0.1) { roT = 0; report(); }
    },
    draw(S, c) {
      const { W, H } = S, KD = Disegni.colori();
      const yb = H - 50, ppm = Math.min((yb - 40) / 0.45, W / 1.3);
      if (st.modo === 0) {
        const yt = yb - 0.03 * ppm;                                  // quota sopra il tubo di collegamento
        const xs = VASI.map((v, i) => W * (0.14 + 0.22 * i));
        // contorni dei vasi e del tubo, come un'unica forma
        const forma = () => {
          c.rect(xs[0] - 0.04 * ppm, yt, xs[3] - xs[0] + 0.08 * ppm, 0.03 * ppm);
          VASI.forEach((v, i) => {
            c.moveTo(xs[i] - v.w(0) / 2 * ppm, yt + 1);
            for (let k = 0; k <= 40; k++) { const y = k / 100; c.lineTo(xs[i] + (v.off(y) - v.w(y) / 2) * ppm, yt - y * ppm); }
            for (let k = 40; k >= 0; k--) { const y = k / 100; c.lineTo(xs[i] + (v.off(y) + v.w(y) / 2) * ppm, yt - y * ppm); }
            c.closePath();
          });
        };
        c.save(); c.globalAlpha = 0.3; c.fillStyle = KD.vetro; c.beginPath(); forma(); c.fill(); c.restore();
        Disegni.liquido(c, () => c.rect(xs[0] - 0.04 * ppm, yt, xs[3] - xs[0] + 0.08 * ppm, 0.03 * ppm), yt - 1, 'acqua');
        VASI.forEach((v, i) => {
          const h = livello(v, st.V[i]);
          Disegni.liquido(c, () => {
            c.moveTo(xs[i] - v.w(0) / 2 * ppm, yt + 2);
            for (let k = 0; k <= 40; k++) { const y = k / 100; c.lineTo(xs[i] + (v.off(y) - v.w(y) / 2) * ppm, yt - y * ppm); }
            for (let k = 40; k >= 0; k--) { const y = k / 100; c.lineTo(xs[i] + (v.off(y) + v.w(y) / 2) * ppm, yt - y * ppm); }
            c.lineTo(xs[i] + v.w(0) / 2 * ppm, yt + 2); c.closePath();
          }, yt - h * ppm);
        });
        c.strokeStyle = KD.metallo; c.lineWidth = 4; c.lineJoin = 'round'; c.beginPath(); forma(); c.stroke();
        // ricopre i tratti di contorno fra vasi e tubo, dove il liquido passa
        Disegni.liquido(c, () => VASI.forEach((v, i) => c.rect(xs[i] - v.w(0) / 2 * ppm + 2, yt - 3, v.w(0) * ppm - 4, 6)), yt - 3, 'acqua', 1);
        // getto d'acqua mentre si versa
        if (st.versa > 0) {
          c.fillStyle = KD.acqua; c.fillRect(xs[0] - 3, 10, 6, yt - livello(VASI[0], st.V[0]) * ppm - 10);
        }
        // linea tratteggiata al livello del primo vaso
        const y0 = yt - livello(VASI[0], st.V[0]) * ppm;
        c.strokeStyle = alpha(C.muted, 0.7); c.lineWidth = 1; c.setLineDash([5, 5]);
        c.beginPath(); c.moveTo(10, y0); c.lineTo(W - 10, y0); c.stroke(); c.setLineDash([]);
      } else {
        // tubo a U: rami larghi wt, fondo a semicerchio; quote in metri sopra il fondo interno
        const wt = 0.04 * ppm, xa = W * 0.4, xbr = W * 0.4 + 0.22 * ppm, R = (xbr - xa) / 2, ycu = yb - R - wt / 2; // ycu = centro della curva
        const L0 = 0.25, ho = olio() / 100, s = RHO_O * ho / (2 * RHO_W);
        const yL = yb - (L0 + s) * ppm, yI = yb - (L0 - s) * ppm, yO = yI - ho * ppm, yTop = yb - 0.48 * ppm;
        const tubo = () => {
          c.moveTo(xa - wt / 2, yTop); c.lineTo(xa - wt / 2, ycu); c.arc(xa + R, ycu, R + wt / 2, Math.PI, 0, true);
          c.lineTo(xbr + wt / 2, yTop); c.lineTo(xbr - wt / 2, yTop); c.lineTo(xbr - wt / 2, ycu); c.arc(xa + R, ycu, R - wt / 2, 0, Math.PI, false);
          c.lineTo(xa + wt / 2, yTop); c.closePath();
        };
        c.save(); c.globalAlpha = 0.3; c.fillStyle = KD.vetro; c.beginPath(); tubo(); c.fill(); c.restore();
        // acqua: ramo sinistro fino a yL, curva, ramo destro fino a yI; olio nel ramo destro da yI a yO
        // (i liquidi si ritagliano dentro il tubo: metà sinistra e metà destra hanno livelli diversi)
        c.save(); c.beginPath(); tubo(); c.clip();
        Disegni.liquido(c, () => c.rect(xa - wt, yTop, R + wt + 1, yb - yTop + 10), yL);
        Disegni.liquido(c, () => c.rect(xa + R, yTop, R + wt, yb - yTop + 10), yI);
        if (ho > 0) Disegni.liquido(c, () => c.rect(xbr - wt, yO, 2 * wt, yI - yO), yO, 'olio');
        c.restore();
        // pareti del tubo
        c.strokeStyle = KD.metallo; c.lineWidth = 4; c.lineJoin = 'round';
        c.beginPath(); c.moveTo(xa - wt / 2, yTop); c.lineTo(xa - wt / 2, ycu); c.arc(xa + R, ycu, R + wt / 2, Math.PI, 0, true); c.lineTo(xbr + wt / 2, yTop); c.stroke();
        c.beginPath(); c.moveTo(xa + wt / 2, yTop); c.lineTo(xa + wt / 2, ycu); c.arc(xa + R, ycu, R - wt / 2, Math.PI, 0, true); c.lineTo(xbr - wt / 2, yTop); c.stroke();
        // la linea di separazione e le due altezze
        c.strokeStyle = C.ink; c.lineWidth = 1.2; c.setLineDash([6, 4]);
        c.beginPath(); c.moveTo(xa - 70, yI); c.lineTo(xbr + 70, yI); c.stroke(); c.setLineDash([]);
        const quota = (x, ya, yb2, testo, side) => {
          if (Math.abs(yb2 - ya) < 2) return;
          c.strokeStyle = C.ink; c.lineWidth = 1.2; c.beginPath();
          c.moveTo(x, ya); c.lineTo(x, yb2); c.moveTo(x - 5, ya); c.lineTo(x + 5, ya); c.moveTo(x - 5, yb2); c.lineTo(x + 5, yb2); c.stroke();
          lab(c, testo, x + side * 10, (ya + yb2) / 2, side < 0 ? 'right' : 'left', C.ink);
        };
        quota(xa - wt / 2 - 22, yL, yI, 'h acqua = ' + num(2 * s * 100, 1) + ' cm', -1);
        quota(xbr + wt / 2 + 22, yO, yI, 'h olio = ' + num(ho * 100, 1) + ' cm', 1);
        lab(c, 'acqua', xa + R, yb + 22, 'center');
        if (ho > 0) lab(c, 'olio', xbr + wt / 2 + 32, yO - 14, 'left', C.ink);
      }
    }
  });
  function modo(m) {
    st.modo = m;
    // si mostrano solo i comandi dell'esperimento scelto (style.display, perché .rng ha già un suo display)
    $('b-vasi').style.display = $('b-vasi-reset').style.display = m === 0 ? '' : 'none';
    $('l-olio').style.display = m === 1 ? '' : 'none';
    report(); sim.render(); sim.play();
  }
  seg([...document.querySelectorAll('[data-vasi]')], b => modo(+b.dataset.vasi));
  modo(0);
  $('b-vasi').addEventListener('click', () => { st.versa += 0.012; sim.play(); });
  $('b-vasi-reset').addEventListener('click', () => { reset(); report(); sim.render(); });
  $('r-olio').addEventListener('input', () => { report(); sim.render(); });
  report();
}

/* ---------- S8. L'esperimento di Torricelli ----------
   Pressione dell'aria all'altitudine q (m), con un modello a temperatura costante: p0(q) = 101 300 Pa · e^(−q / 8400 m).
   Il liquido nel tubo sale fino all'altezza verticale H = p0 / (ρ g) sopra la superficie della bacinella
   (sopra la colonna c'è il vuoto, pressione nulla). Se il tubo è inclinato di θ, il liquido lo riempie per la lunghezza
   H / cos θ; se questa supera la lunghezza del tubo, il tubo resta tutto pieno.
   Mercurio: ρ = 13 600 kg/m³, tubo di 1,0 m; acqua: ρ = 1000 kg/m³, tubo di 12 m. La scala del disegno si adatta al tubo. */
{
  const LIQ = [{ nome: 'mercurio', rho: 13600, L: 1.0, col: 'metallo' }, { nome: 'acqua', rho: 1000, L: 12, col: 'acqua' }];
  let liq = LIQ[0];
  const ro = $('ro-torricelli');
  const ang = Lab.range('r-tor-a', v => num(v, 0) + '°');
  const quota = Lab.range('r-tor-q', v => num(v, 0) + ' m');
  const p0 = () => P0 * Math.exp(-quota() / 8400);
  const altezza = h => liq.rho > 5000 ? num(h * 100, 1) + ' cm' : num(h, 2) + ' m';
  function report() {
    const p = p0(), Hc = p / (liq.rho * g), th = ang() * Math.PI / 180, l = Hc / Math.cos(th);
    let s = 'Pressione dell\'aria ' + kPa(p) + ' · colonna di ' + liq.nome + ' alta ' + altezza(Math.min(Hc, liq.L * Math.cos(th)));
    s += l > liq.L ? ' · il tubo è tutto pieno: non c\'è spazio per il vuoto' : ' · lunga ' + altezza(l) + ' lungo il tubo';
    ro.textContent = s;
  }
  const sim = Lab.create($('fig-torricelli'), {
    draw(S, c) {
      const { W, H } = S, KD = Disegni.colori();
      const ysup = H - 56, ppm = (ysup - 40) / (liq.L * 1.02), th = ang() * Math.PI / 180;
      const p = p0(), Hc = p / (liq.rho * g), l = Math.min(liq.L, Hc / Math.cos(th));
      const xb = W * 0.4, bw = Math.min(260, W * 0.4);
      // bacinella con il liquido
      const yfb = H - 20;
      c.fillStyle = KD.metallo;
      c.beginPath(); c.moveTo(xb - bw / 2, ysup - 14); c.lineTo(xb - bw / 2 + 14, yfb); c.lineTo(xb + bw / 2 - 14, yfb); c.lineTo(xb + bw / 2, ysup - 14); c.lineTo(xb + bw / 2 - 6, ysup - 14); c.lineTo(xb + bw / 2 - 19, yfb - 6); c.lineTo(xb - bw / 2 + 19, yfb - 6); c.lineTo(xb - bw / 2 + 6, ysup - 14); c.closePath(); c.fill();
      Disegni.liquido(c, () => { c.moveTo(xb - bw / 2 + 6, ysup - 14); c.lineTo(xb - bw / 2 + 19, yfb - 6); c.lineTo(xb + bw / 2 - 19, yfb - 6); c.lineTo(xb + bw / 2 - 6, ysup - 14); c.closePath(); }, ysup, liq.col, 0.9);
      // tubo: parte dalla bocca, 22 px sotto la superficie, inclinato di θ verso destra
      const tw = 18, mx = xb, my = ysup + 22, ux = Math.sin(th), uy = -Math.cos(th);
      const Lt = liq.L * ppm + 22 / Math.cos(th);                              // lunghezza del tubo in px, dalla bocca
      c.save(); c.translate(mx, my); c.rotate(th);
      c.save(); c.globalAlpha = 0.35; c.fillStyle = KD.vetro; c.fillRect(-tw / 2, -Lt, tw, Lt); c.restore();
      const lpx = 22 / Math.cos(th) + l * ppm;                                 // tratto pieno di liquido, dalla bocca
      c.fillStyle = Disegni.colori()[liq.col]; c.globalAlpha = 0.95; c.fillRect(-tw / 2, -lpx, tw, lpx); c.globalAlpha = 1;
      c.fillStyle = KD.metallo; c.fillRect(-tw / 2 - 3, -Lt, 3, Lt); c.fillRect(tw / 2, -Lt, 3, Lt);
      c.beginPath(); c.arc(0, -Lt, tw / 2 + 3, Math.PI, 0); c.fill();                   // estremità chiusa
      c.restore();
      if (lpx < Lt - 4) {                                                      // il vuoto in cima
        const vx = mx + ux * (lpx + Lt) / 2, vy = my + uy * (lpx + Lt) / 2;
        lab(c, 'vuoto', vx + 18, vy, 'left', C.ink);
      }
      // altezza verticale della colonna, con la linea tratteggiata
      const yc = ysup - Math.min(Hc, liq.L * Math.cos(th)) * ppm;
      c.strokeStyle = C.ink; c.lineWidth = 1.2; c.setLineDash([6, 4]);
      c.beginPath(); c.moveTo(xb - 90, yc); c.lineTo(Math.max(mx + ux * (lpx) + 30, xb + 40), yc); c.stroke(); c.setLineDash([]);
      const xq = xb - 70;
      c.beginPath(); c.moveTo(xq, ysup); c.lineTo(xq, yc); c.moveTo(xq - 5, ysup); c.lineTo(xq + 5, ysup); c.moveTo(xq - 5, yc); c.lineTo(xq + 5, yc); c.stroke();
      lab(c, altezza(Math.min(Hc, liq.L * Math.cos(th))), xq - 10, (ysup + yc) / 2, 'right', C.ink);
      // la spinta dell'aria sulla superficie della bacinella: frecce verso il basso, lunghe in proporzione a p0
      const La = p / P0 * 26;
      for (let i = 0; i < 6; i++) {
        const x = xb - bw / 2 + 20 + i * (bw - 40) / 5;
        if (Math.abs(x - xb) < 22) continue;
        arrow(c, x, ysup - La - 4, x, ysup - 2, C.F, { width: 2.5 });
      }
      lab(c, 'aria: ' + kPa(p), xb + bw / 2 + 10, ysup - 18, 'left', C.F);
      lab(c, 'altitudine ' + num(quota(), 0) + ' m', W - 14, 22, 'right', C.ink);
      // righello verticale accanto al tubo: tacche ogni 10 cm (mercurio) o ogni metro (acqua)
      const passo = liq.rho > 5000 ? 0.1 : 1, n = Math.round(liq.L / passo);
      const xr = Math.max(xb + bw / 2 + 40, W * 0.78);
      c.strokeStyle = C.muted; c.lineWidth = 1.5; c.beginPath(); c.moveTo(xr, ysup); c.lineTo(xr, ysup - liq.L * ppm); c.stroke();
      for (let i = 0; i <= n; i++) {
        const y = ysup - i * passo * ppm; c.beginPath(); c.moveTo(xr, y); c.lineTo(xr + (i % 5 ? 5 : 10), y); c.stroke();
        if (passo === 1 ? i % 2 === 0 : i % 5 === 0) lab(c, liq.rho > 5000 ? num(i * 10, 0) + ' cm' : i + ' m', xr + 14, y);
      }
    }
  });
  for (const id of ['r-tor-a', 'r-tor-q']) $(id).addEventListener('input', () => { report(); sim.render(); });
  seg([...document.querySelectorAll('[data-tor]')], b => { liq = LIQ[+b.dataset.tor]; report(); sim.render(); });
  report();
}

/* ---------- S9. Le forze dell'acqua sulle facce di un cubo ----------
   Vasca con 1 m d'acqua; cubo di lato l = 0,20 m che si trascina (anche in parte fuori dall'acqua).
   Su ogni faccia la pressione idrostatica ρ g h dipende dalla profondità h del punto (zero sopra la superficie).
   Le frecce sono la forza su 5 strisce di ogni faccia (scala: 7 px per kPa). La risultante verticale è
   F = p_inf A − p_sup A = ρ g V_imm (spinta di Archimede); le forze laterali si cancellano.
   La risultante è disegnata dal centro del cubo con scala 1,4 px per newton. */
{
  const D = 1.0, l = 0.20, A = l * l;
  const st = { x: 0.5, h: 0.45 };                    // h = profondità del centro del cubo (m); può essere negativa
  let ris = true, G = null;
  const ro = $('ro-cubo');
  const pr = h => RHO_W * g * Math.max(0, h);        // pressione idrostatica alla profondità h
  function forze() {
    const h1 = st.h - l / 2, h2 = st.h + l / 2;
    const Fsup = pr(h1) * A, Finf = pr(h2) * A;
    return { Fsup, Finf, FA: Finf - Fsup, Vimm: A * Math.max(0, Math.min(l, h2)) };
  }
  function report() {
    const f = forze();
    ro.textContent = 'Faccia inferiore ' + num(f.Finf, 1) + ' N verso l\'alto · superiore ' + num(f.Fsup, 1) + ' N verso il basso · risultante ' + num(f.FA, 1) + ' N verso l\'alto · peso dell\'acqua spostata: ' + num(RHO_W * f.Vimm * g, 1) + ' N';
  }
  const sim = Lab.create($('fig-cubo'), {
    draw(S, c) {
      const { W, H } = S;
      const yb = H - 24, ppm = (yb - 50) / 1.25, ys = yb - D * ppm, yt = ys - 0.2 * ppm;
      const x0 = Math.max(70, W * 0.07), x1 = Math.min(W * 0.62, x0 + 1.4 * ppm);
      G = { x0, x1, ys, ppm };
      const interno = Disegni.vasca(c, x0, yt, x1, yb, ys);
      righello(c, x0 - 10, ys, ppm, D, 0.05, 2, v => num(v * 100, 0) + ' cm');
      const s = l * ppm, cx = x0 + s / 2 + 8 + st.x * (x1 - x0 - s - 16), cy = ys + st.h * ppm;
      Disegni.blocco(c, cx, cy + s / 2, s, s, 'vernice');
      Disegni.liquido(c, interno, ys, 'acqua', 0.3);                      // velo d'acqua sulla parte immersa
      const k = 7 / 1000, n = 5;
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n;
        // facce laterali: profondità della striscia
        const yy = cy - s / 2 + t * s, hh = (yy - ys) / ppm;
        spinta(c, cx - s / 2, yy, -1, 0, pr(hh) * k, C.F, 2);
        spinta(c, cx + s / 2, yy, 1, 0, pr(hh) * k, C.F, 2);
        // facce superiore e inferiore
        const xx = cx - s / 2 + t * s;
        spinta(c, xx, cy - s / 2, 0, -1, pr(st.h - l / 2) * k, C.F, 2);
        spinta(c, xx, cy + s / 2, 0, 1, pr(st.h + l / 2) * k, C.F, 2);
      }
      const f = forze();
      if (ris && f.FA > 0.3) {
        arrow(c, cx, cy, cx, cy - f.FA * 1.4, C.F, { width: 5 });
        Lab.vlabel(c, 'F', cx + 22, cy - f.FA * 0.7, C.F, 'A');
      }
      // bilancio a destra
      const bx = x1 + (W - x1) / 2;
      if (W - x1 > 150) {
        lab(c, 'faccia inferiore', bx, 40, 'center'); text(c, num(f.Finf, 1) + ' N ↑', bx, 62, { align: 'center', color: C.F, font: BIG });
        lab(c, 'faccia superiore', bx, 100, 'center'); text(c, num(f.Fsup, 1) + ' N ↓', bx, 122, { align: 'center', color: C.F, font: BIG });
        c.strokeStyle = C.line; c.lineWidth = 1.5; c.beginPath(); c.moveTo(bx - 60, 146); c.lineTo(bx + 60, 146); c.stroke();
        lab(c, 'differenza: la spinta', bx, 168, 'center', C.ink); text(c, num(f.FA, 1) + ' N ↑', bx, 192, { align: 'center', color: C.F, font: BIG });
        lab(c, 'facce laterali: si cancellano', bx, 232, 'center');
      }
      lab(c, 'trascina il cubo', x0 + 8, yt - 12);
    },
    down(S, q) {
      if (!G) return false;
      const s = l * G.ppm, cx = G.x0 + s / 2 + 8 + st.x * (G.x1 - G.x0 - s - 16), cy = G.ys + st.h * G.ppm;
      if (Math.abs(q.x - cx) > s / 2 + 10 || Math.abs(q.y - cy) > s / 2 + 10) return false;
      st.dx = q.x - cx; st.dy = q.y - cy;
    },
    move(S, q) {
      const s = l * G.ppm;
      st.x = Math.max(0, Math.min(1, (q.x - st.dx - G.x0 - s / 2 - 8) / (G.x1 - G.x0 - s - 16)));
      st.h = Math.max(-0.08, Math.min(D - l / 2 - 0.005, (q.y - st.dy - G.ys) / G.ppm));
      report();
    },
    hover(S, q) {
      if (!G) return false;
      const s = l * G.ppm, cx = G.x0 + s / 2 + 8 + st.x * (G.x1 - G.x0 - s - 16), cy = G.ys + st.h * G.ppm;
      return Math.abs(q.x - cx) < s / 2 + 10 && Math.abs(q.y - cy) < s / 2 + 10;
    }
  });
  $('c-cubo-ris').addEventListener('change', e => { ris = e.target.checked; sim.render(); });
  report();
}

/* ---------- S10. Il dinamometro e la spinta ----------
   Cilindro di volume V = 200 cm³ (diametro 5 cm, altezza 10,2 cm), di alluminio (2700 kg/m³) o di ottone (8500 kg/m³),
   appeso a un dinamometro. Il cursore dà la frazione f del cilindro sotto la superficie del liquido.
   Lettura del dinamometro (forza della molla): T = m g − ρ_liquido · f V · g. La molla si allunga di 4 px per newton,
   quindi il cilindro si alza un po' quando la lettura cala; il becher si sposta in modo che la superficie del liquido
   sia proprio alla quota giusta. Liquidi: acqua 1000, acqua salata 1200, alcol 790 kg/m³.
   Frecce sul cilindro (6 px per newton): peso, forza della molla, spinta. */
{
  const V = 0.0002, HC = 0.102, DC = 0.05;
  const CIL = [{ nome: 'alluminio', rho: 2700, col: 'metallo' }, { nome: 'ottone', rho: 8500, col: 'vernice' }];
  const LD = [{ nome: 'acqua', rho: 1000, a: 0.85 }, { nome: 'acqua salata', rho: 1200, a: 1 }, { nome: 'alcol', rho: 790, a: 0.45 }];
  let cil = CIL[0], ld = LD[0];
  const ro = $('ro-dinamometro');
  const imm = Lab.range('r-din', v => num(v, 0) + '%');
  const conti = () => { const P = cil.rho * V * g, FA = ld.rho * V * imm() / 100 * g; return { P, FA, T: P - FA }; };
  function report() {
    const f = conti();
    ro.textContent = 'Peso ' + num(f.P, 2) + ' N · spinta ' + num(f.FA, 2) + ' N · il dinamometro segna ' + num(f.T, 2) + ' N';
  }
  const sim = Lab.create($('fig-dinamometro'), {
    draw(S, c) {
      const { W, H } = S, KD = Disegni.colori(), f = conti();
      const ppm = Math.min(700, (H - 60) / 0.58), xc = W * 0.4;
      // supporto: base, asta verticale e braccio
      const yf = H - 14;
      c.fillStyle = KD.gomma; c.fillRect(xc - 150, yf - 8, 100, 8); c.fillRect(xc - 108, 10, 8, yf - 18); c.fillRect(xc - 108, 10, 120, 8);
      // dinamometro: corpo con la scala da 0 a 20 N
      const y0 = 30, hb = 0.2 * ppm, kd = 4;                                 // kd: px di allungamento per newton
      c.fillStyle = KD.chiaro; c.beginPath(); Disegni.rr(c, xc - 14, y0, 28, hb, 6); c.fill();
      c.strokeStyle = KD.metallo; c.lineWidth = 3; c.beginPath(); Disegni.rr(c, xc - 14, y0, 28, hb, 6); c.stroke();
      c.strokeStyle = C.muted; c.lineWidth = 1;
      for (let i = 0; i <= 20; i++) {
        const y = y0 + 14 + i * kd; c.beginPath(); c.moveTo(xc + 14, y); c.lineTo(xc + (i % 5 ? 8 : 4), y); c.stroke();
        if (i % 5 === 0) lab(c, i + ' N', xc + 20, y);
      }
      // molla dentro il corpo, dall'alto fino all'indice
      const yi = y0 + 14 + f.T * kd;
      c.strokeStyle = KD.metallo; c.lineWidth = 1.6; c.beginPath(); c.moveTo(xc, y0 + 4);
      for (let i = 1; i <= 12; i++) c.lineTo(xc + (i % 2 ? -6 : 6), y0 + 4 + (yi - y0 - 4) * i / 12);
      c.lineTo(xc, yi); c.stroke();
      c.fillStyle = C.F; c.fillRect(xc - 10, yi - 1.5, 20, 3);                              // indice
      // asta e gancio, poi il cilindro
      const yg = y0 + hb + 10 + f.T * kd;
      c.strokeStyle = KD.metallo; c.lineWidth = 3; c.beginPath(); c.moveTo(xc, yi); c.lineTo(xc, yg); c.stroke();
      const hc = HC * ppm, dc = DC * ppm, ytc = yg + 6;
      c.strokeStyle = KD.gomma; c.lineWidth = 1.5; c.beginPath(); c.moveTo(xc, yg); c.lineTo(xc, ytc); c.stroke();
      Disegni.blocco(c, xc, ytc + hc, dc, hc, cil.col);
      // becher su un sollevatore: la superficie del liquido è a f dell'altezza del cilindro dal suo fondo
      const ysl = ytc + hc - imm() / 100 * hc, prof = 0.13 * ppm, bw2 = 0.06 * ppm;
      const ybb = ysl + prof;                                                 // fondo del becher
      const interno = Disegni.vasca(c, xc - bw2, ysl - 0.04 * ppm, xc + bw2, ybb, ysl, ld.rho === 790 ? 'vetro' : 'acqua', 4);
      Disegni.blocco(c, xc, ytc + hc, dc, hc, cil.col);                      // il cilindro ridisegnato davanti al liquido
      Disegni.liquido(c, interno, ysl, ld.rho === 790 ? 'vetro' : 'acqua', 0.35 * ld.a);
      c.fillStyle = KD.metallo; c.fillRect(xc - bw2 - 10, ybb + 4, 2 * bw2 + 20, 6);                       // piano del sollevatore
      c.strokeStyle = KD.metallo; c.lineWidth = 3; c.beginPath();                                          // forbici
      c.moveTo(xc - bw2, ybb + 10); c.lineTo(xc + bw2, yf); c.moveTo(xc + bw2, ybb + 10); c.lineTo(xc - bw2, yf); c.stroke();
      c.fillStyle = KD.metallo; c.fillRect(xc - bw2 - 10, yf - 6, 2 * bw2 + 20, 6);
      lab(c, ld.nome, xc + bw2 + 12, ysl + 16);
      // forze sul cilindro, accanto a lui
      const k = 6, xa = xc + dc / 2 + 26, ym = ytc + hc / 2;
      arrow(c, xa, ytc, xa, ytc - f.T * k, C.F, { width: 3.5 });
      Lab.vlabel(c, 'T', xa + 16, ytc - f.T * k / 2, C.F);
      arrow(c, xa + 40, ym, xa + 40, ym + f.P * k, C.F, { width: 3.5 });
      Lab.vlabel(c, 'P', xa + 56, ym + f.P * k / 2, C.F);
      if (f.FA > 0.05) { arrow(c, xa + 80, ytc + hc, xa + 80, ytc + hc - f.FA * k, C.F, { width: 3.5 }); Lab.vlabel(c, 'F', xa + 98, ytc + hc - f.FA * k / 2, C.F, 'A'); }
      text(c, num(f.T, 2) + ' N', xc - 26, y0 + hb / 2, { align: 'right', color: C.ink, font: BIG });
    }
  });
  $('r-din').addEventListener('input', () => { report(); sim.render(); });
  seg([...document.querySelectorAll('[data-cil]')], b => { cil = CIL[+b.dataset.cil]; report(); sim.render(); });
  seg([...document.querySelectorAll('[data-ld]')], b => { ld = LD[+b.dataset.ld]; report(); sim.render(); });
  report();
}

/* ---------- S11. Galleggiare o affondare ----------
   Quattro cubi di lato l = 0,10 m (V = 1 dm³) lasciati cadere da 15 cm sopra la superficie in una vasca con 45 cm di liquido.
   Moto verticale di ciascun cubo; z = profondità della faccia inferiore sotto la superficie (positiva in basso):
   m a = m g − ρ_f g l² s − b v (s/l) − ½ ρ_f C l² v|v| (s/l), con s = parte immersa (tra 0 e l),
   b = 6 N·s/m e C = 1,2: la resistenza del liquido, di cui parla il capitolo successivo, smorza le oscillazioni.
   Alla massa si aggiunge un po' di «massa trascinata», 0,5 ρ_f l² s, perché un corpo che si muove in un liquido
   deve spostare anche il liquido intorno. Sul fondo il cubo si ferma. Integrazione a passi di 1 ms.
   Frecce: peso e spinta dal centro del cubo, 4 px per newton (al massimo 110 px; il peso del ferro, 77 N, è tagliato e tratteggiato). */
{
  const l = 0.10, D = 0.45, Z0 = -0.15;              // Z0: all'inizio la faccia inferiore è 15 cm sopra la superficie
  const CUBI = [
    { nome: 'sughero', rho: 240, col: 'fune' },
    { nome: 'legno', rho: 500, col: 'legno' },
    { nome: 'ghiaccio', rho: 917, col: 'vetro' },
    { nome: 'ferro', rho: 7870, col: 'metallo' }
  ];
  const LG = [{ nome: 'acqua dolce', rho: 1000, a: 0.85 }, { nome: 'acqua di mare', rho: 1030, a: 0.95 }, { nome: 'alcol', rho: 790, a: 0.5 }];
  let lg = LG[0], forze = true, roT = 0;
  const ro = $('ro-galleggia');
  const reset = () => CUBI.forEach(q => { q.z = Z0; q.v = 0; });
  reset();
  const s = q => Math.max(0, Math.min(l, q.z));                       // parte immersa del cubo q
  function report() {
    ro.textContent = CUBI.map(q => {
      const nome = q.nome.charAt(0).toUpperCase() + q.nome.slice(1);
      if (q.z >= D - 1e-4) return nome + ': a fondo';
      if (q.z < 0) return nome + ': in aria';
      return nome + ': ' + num(100 * s(q) / l, 0) + '% immerso';
    }).join(' · ');
  }
  const sim = Lab.create($('fig-galleggia'), {
    step(S, dt) {
      const n = Math.round(dt / 0.001);
      for (const q of CUBI) for (let i = 0; i < n; i++) {
        const m = q.rho * l ** 3, si = s(q), fr = si / l, rf = lg.rho;
        const F = m * g - rf * g * l * l * si - 6 * q.v * fr - 0.5 * rf * 1.2 * l * l * q.v * Math.abs(q.v) * fr;
        q.v += F / (m + 0.5 * rf * l * l * si) * 0.001;
        q.z += q.v * 0.001;
        if (q.z > D) { q.z = D; q.v = 0; }
      }
      roT += dt; if (roT > 0.1) { roT = 0; report(); }
    },
    draw(S, c) {
      const { W, H } = S, KD = Disegni.colori();
      const yb = H - 18, ppm = Math.min((yb - 40) / 0.72, W / 1.4), ys = yb - D * ppm, yt = ys - 0.1 * ppm;
      const x0 = 24, x1 = W - 24, s0 = l * ppm;
      Disegni.vasca(c, x0, yt, x1, yb, null);
      Disegni.liquido(c, () => c.rect(x0, yt, x1 - x0, yb - yt), ys, 'acqua', 0.85 * lg.a);
      CUBI.forEach((q, i) => {
        const cx = x0 + (x1 - x0) * (i + 0.5) / 4, ybase = ys + q.z * ppm;
        c.fillStyle = KD[q.col]; c.beginPath(); Disegni.rr(c, cx - s0 / 2, ybase - s0, s0, s0, 4); c.fill();
        if (q.col === 'vetro') { c.strokeStyle = alpha(C.obj, 0.35); c.lineWidth = 1.5; c.stroke(); c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(cx - s0 / 2 + 5, ybase - s0 + 5, s0 * 0.35, 4); }
        if (q.col === 'legno') { c.strokeStyle = 'rgba(0,0,0,.2)'; c.lineWidth = 1; c.beginPath(); for (const t of [0.3, 0.55, 0.8]) { c.moveTo(cx - s0 / 2 + 4, ybase - s0 * t); c.lineTo(cx + s0 / 2 - 4, ybase - s0 * t + 2); } c.stroke(); }
        if (q.col === 'fune') { c.fillStyle = 'rgba(0,0,0,.16)'; for (const [a, b] of [[0.3, 0.3], [0.7, 0.45], [0.45, 0.75], [0.2, 0.8], [0.75, 0.15]]) { c.beginPath(); c.arc(cx - s0 / 2 + a * s0, ybase - s0 + b * s0, 2, 0, 7); c.fill(); } }
        lab(c, q.nome, cx, Math.min(yt - 14, ybase - s0 - 12), 'center', C.ink);
        if (forze) {
          const m = q.rho * l ** 3, P = m * g, FA = lg.rho * g * l * l * s(q), k = 4, cy = ybase - s0 / 2;
          const Lp = Math.min(110, P * k, H - cy - 6);
          arrow(c, cx - 8, cy, cx - 8, cy + Lp, C.F, { width: 3.5, dash: P * k > Lp + 1 ? [10, 4] : null });
          if (FA * k > 3) arrow(c, cx + 8, cy, cx + 8, cy - FA * k, C.F, { width: 3.5 });
          Lab.vlabel(c, 'P', cx - 24, cy + Lp - 6, C.F);
          if (FA * k > 3) Lab.vlabel(c, 'F', cx + 26, cy - FA * k + 8, C.F, 'A');
        }
      });
      Disegni.liquido(c, () => c.rect(x0, yt, x1 - x0, yb - yt), ys, 'acqua', 0.25 * lg.a);    // velo sulle parti immerse
      lab(c, lg.nome + ' (' + lg.rho + ' kg/m³)', x0 + 10, yb - 14);
    }
  });
  seg([...document.querySelectorAll('[data-lg]')], b => { lg = LG[+b.dataset.lg]; reset(); report(); sim.play(); });
  $('b-galleggia').addEventListener('click', () => { reset(); report(); sim.play(); });
  $('c-gal-forze').addEventListener('change', e => { forze = e.target.checked; sim.render(); });
  report();
}

/* ---------- Quiz ----------
   Ogni domanda (.q) con pulsanti di risposta; quello giusto ha l'attributo data-ok. Il clic colora la scelta
   e mostra la spiegazione scritta nell'attributo data-fb del pulsante. Gli esercizi svolti (.q senza .opts) non sono toccati. */
for (const q of document.querySelectorAll('.q')) {
  const fb = q.querySelector('.fb');
  const opts = [...q.querySelectorAll('.opts button')];
  if (!fb || !opts.length) continue;
  opts.forEach(b => b.addEventListener('click', () => {
    opts.forEach(x => x.classList.remove('ok', 'no'));
    const ok = b.hasAttribute('data-ok');
    b.classList.add(ok ? 'ok' : 'no');
    fb.textContent = b.dataset.fb;
    fb.style.color = ok ? 'var(--ok)' : 'var(--no)';
  }));
}
}
