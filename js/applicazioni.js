/* Simulazioni del capitolo «Applicazioni dei principi della dinamica».
   Ogni blocco { } è una simulazione indipendente, legata a un <div class="fig"> di applicazioni.html.
   Convenzioni comuni (le stesse del capitolo 1):
   - le grandezze fisiche sono in unità SI (m, s, kg, N); la conversione in pixel avviene solo nel disegno;
   - sullo schermo y cresce verso il basso, nel mondo fisico verso l'alto: per questo compaiono segni meno;
   - st contiene lo stato della simulazione, step() lo fa avanzare di dt secondi, draw() lo disegna;
   - oggetti (casse, carrelli, veicoli...) e persone si disegnano con Disegni (js/disegni.js) e Persone (js/persone.js);
   - le frecce delle forze hanno una scala k (pixel per newton) scelta in ogni figura;
   - la riga di lettura numerica sotto la figura (.ro) si aggiorna al massimo ~10 volte al secondo.
   g = 9,8 m/s² in tutto il capitolo. */
{
const $ = id => document.getElementById(id);
const { C, arrow, text, alpha, num } = Lab;
const UIF = '600 13px "Atkinson Hyperlegible Next", system-ui, sans-serif';
const g = 9.8;
const DEG = Math.PI / 180;

// Gruppo di pulsanti esclusivi (uno solo premuto): aggiorna aria-pressed e chiama on(pulsante)
function seg(btns, on) {
  btns.forEach(b => b.addEventListener('click', () => {
    btns.forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
    on(b);
  }));
}

// Imposta da programma il valore di un cursore e avvisa i suoi ascoltatori (aggiorna anche l'<output>)
function setRange(id, v) {
  const el = $(id);
  el.value = v;
  el.dispatchEvent(new Event('input'));
}

// Cassa di legno di larghezza w e altezza h, centrata in (cx, cy) e ruotata di ang radianti (antiorario sullo schermo);
// a = opacità (1 = piena). Con metallo = true è invece un blocco di metallo (le masse appese).
function box(c, cx, cy, w, h, ang = 0, a = 1, metallo = false) {
  c.save();
  c.translate(cx, cy); c.rotate(-ang); c.globalAlpha *= a;
  if (metallo) Disegni.blocco(c, 0, h / 2, w, h); else Disegni.cassa(c, 0, h / 2, w, h);
  c.restore();
}

// Pavimento orizzontale all'altezza y; se ppm è dato disegna tacche ogni metro che scorrono con lo spostamento x (m)
function floor(c, W, H, y, ppm, x = 0) {
  c.fillStyle = alpha(C.obj, 0.1); c.fillRect(0, y, W, H - y);
  c.strokeStyle = C.obj; c.lineWidth = 2;
  c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke();
  if (!ppm) return;
  c.strokeStyle = alpha(C.muted, 0.6); c.lineWidth = 1.5;
  const step = ppm, off = ((x * ppm) % step + step) % step;
  c.beginPath();
  for (let px = -off; px < W + step; px += step) { c.moveTo(px, y + 2); c.lineTo(px - 10, y + 12); }
  c.stroke();
}

// Carrello: cassone verniciato di larghezza w e altezza h con il fondo all'altezza y, centrato in cx;
// sotto, due ruote di raggio r ≤ 9 px che toccano terra a y + 2r e girano di rot radianti
function cart(c, cx, y, w, h, rot = 0) {
  const r = Math.min(9, h * 0.3);
  for (const dx of [-w * 0.3, w * 0.3]) Disegni.ruota(c, cx + dx, y + r, r, rot);
  c.fillStyle = Disegni.colori().vernice; c.beginPath(); Disegni.rr(c, cx - w / 2, y - h, w, h, 6); c.fill();
  c.fillStyle = 'rgba(0,0,0,.12)'; c.fillRect(cx - w / 2 + 6, y - h + 6, w - 12, 2);    // bordo del cassone
}

// Fune tesa lungo una spezzata di punti [[x, y], ...], nel colore delle funi
function corda(c, punti) {
  c.strokeStyle = Disegni.colori().fune; c.lineWidth = 2.5; c.lineJoin = 'round'; c.lineCap = 'round';
  c.beginPath(); punti.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke();
}

// Etichetta descrittiva in grigio, con l'alone del colore di fondo
const lab = (c, s, x, y, align = 'left', col = C.muted) => text(c, s, x, y, { align, color: col, font: UIF });

/* ---------- S1. Oggetti su un'asse che si inclina (in cima alla pagina) ----------
   Un'asse lunga L = 1 m, incernierata a sinistra, viene sollevata dal lato destro con il cursore (0–45°).
   Modello: punto materiale con attrito radente.
   - Fermo: resta fermo finché tan α ≤ μs (l'attrito statico riesce a bilanciare m g sin α).
   - In moto (verso il basso): a = g (sin α − μd cos α). Se a < 0 rallenta e, quando la velocità arriva a zero,
     torna a valere la condizione statica.
   s = distanza (m) percorsa lungo l'asse a partire dalla posizione iniziale, vicino all'estremità alta.
   I coefficienti sono indicativi: moneta su legno, gomma da cancellare su legno, ghiaccio su legno. */
{
  const L = 1, S0 = 0.08;
  const OGG = [
    { nome: 'la moneta', ms: 0.40, md: 0.30, w: 44, h: 9 },
    { nome: 'la gomma', ms: 0.75, md: 0.60, w: 54, h: 22 },
    { nome: 'il cubetto di ghiaccio', ms: 0.10, md: 0.05, w: 32, h: 32 }
  ];
  let ogg = OGG[0];
  /* oggetto(c, cx, cy, o, al): disegna l'oggetto o centrato in (cx, cy), ruotato come l'asse.
     Moneta di taglio (dorata, con il bordo zigrinato), gomma da cancellare (metà chiara e metà colorata),
     cubetto di ghiaccio (azzurro chiaro con un riflesso). */
  function oggetto(c, cx, cy, o, al) {
    const KD = Disegni.colori(), w = o.w, h = o.h;
    c.save(); c.translate(cx, cy); c.rotate(-al);
    const f = (col, x, y, ww, hh, r) => { c.fillStyle = col; c.beginPath(); Disegni.rr(c, x, y, ww, hh, r); c.fill(); };
    if (o === OGG[0]) {
      f(KD.vernice, -w / 2, -h / 2, w, h, h / 2);
      c.strokeStyle = 'rgba(0,0,0,.22)'; c.lineWidth = 1; c.beginPath();
      for (let x = -w / 2 + 5; x < w / 2 - 3; x += 4) { c.moveTo(x, -h / 2 + 2); c.lineTo(x, h / 2 - 2); }
      c.stroke();
    } else if (o === OGG[1]) {
      f(KD.chiaro, -w / 2, -h / 2, w, h, 5);
      c.save(); c.beginPath(); Disegni.rr(c, -w / 2, -h / 2, w, h, 5); c.clip();
      c.fillStyle = KD.stoffa; c.fillRect(-w / 2, -h / 2, w * 0.45, h); c.restore();
    } else {
      f(KD.vetro, -w / 2, -h / 2, w, h, 5);
      f('rgba(255,255,255,.55)', -w / 2 + 5, -h / 2 + 5, w * 0.35, 4, 2);
      c.strokeStyle = 'rgba(0,0,0,.15)'; c.lineWidth = 1.5; c.beginPath(); Disegni.rr(c, -w / 2, -h / 2, w, h, 5); c.stroke();
    }
    c.restore();
  }
  const st = { s: S0, v: 0, moving: false, fondo: false, partenza: null };
  const ro = $('ro-asse');
  const ang = Lab.range('r-asse', v => num(v, 1) + '°');
  const reset = () => { st.s = S0; st.v = 0; st.moving = false; st.fondo = false; st.partenza = null; report(); };
  function report() {
    const a = ang(), nome = ogg.nome.charAt(0).toUpperCase() + ogg.nome.slice(1);
    let s;
    if (st.fondo) s = nome + ' è arrivata in fondo all\'asse.';
    else if (st.moving) s = nome + ' scivola a ' + num(st.v, 2) + ' m/s.';
    else s = nome + ' è ferma.';
    if (st.partenza !== null) s += ' È partita quando l\'asse era inclinata di ' + num(st.partenza, 1) + '°.';
    // concordanza: «la gomma è arrivata/ferma» va bene, «il cubetto» vuole il maschile
    if (ogg === OGG[2]) s = s.replace(/arrivata/g, 'arrivato').replace(/ferma/g, 'fermo').replace(/partita/g, 'partito');
    ro.textContent = 'Inclinazione ' + num(a, 1) + '° · ' + s;
  }
  let roT = 0;
  Lab.create($('fig-asse'), {
    step(S, dt) {
      const al = ang() * DEG;
      if (!st.fondo) {
        if (!st.moving && Math.tan(al) > ogg.ms) { st.moving = true; if (st.partenza === null) st.partenza = ang(); }
        if (st.moving) {
          const a = g * (Math.sin(al) - ogg.md * Math.cos(al));
          st.v += a * dt;
          if (st.v <= 0) { st.v = 0; st.moving = false; }
          st.s += st.v * dt;
          // fine corsa: l'oggetto si appoggia al fermo in fondo all'asse
          // il fermo è a 6 px dalla cerniera: l'oggetto si ferma quando il suo bordo lo tocca (st.ppm dal disegno)
          const sFine = L - (ogg.w / 2 + 6) / (st.ppm || 700);
          if (st.s >= sFine) { st.s = sFine; st.v = 0; st.moving = false; st.fondo = true; }
        }
      }
      roT += dt;
      if (roT > 0.1) { roT = 0; report(); }
    },
    draw(S, c) {
      const { W, H } = S;
      const al = ang() * DEG;
      // ppm: pixel per metro, scelto perché l'asse ci stia anche a 45°
      const ppm = Math.min(W * 0.72, (H - 60) / 0.75) / L;
      st.ppm = ppm;
      const x0 = (W - L * ppm) / 2, y0 = H - 34; // cerniera in basso a sinistra
      const ux = Math.cos(al), uy = -Math.sin(al); // direzione dell'asse verso l'alto, sullo schermo
      const x1 = x0 + ux * L * ppm, y1 = y0 + uy * L * ppm;
      floor(c, W, H, y0 + 8, 0);
      // sostegno verticale (asta di metallo) che solleva l'estremità destra
      const KD = Disegni.colori();
      c.strokeStyle = KD.metallo; c.lineWidth = 6; c.lineCap = 'round';
      c.beginPath(); c.moveTo(x1, y0 + 8); c.lineTo(x1, y1 + 6); c.stroke();
      // asse di legno spessa 10 px, ruotata attorno alla cerniera, con il fermo in fondo
      Disegni.asse(c, x0, y0, x1, y1, 10);
      c.save(); c.translate(x0, y0); c.rotate(-al);
      c.fillStyle = KD.legno; c.fillRect(0, -16, 6, 16); c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(0, -16, 6, 16);
      c.restore();
      // angolo α alla cerniera
      if (al > 0.02) {
        c.strokeStyle = C.muted; c.lineWidth = 1.5;
        c.beginPath(); c.arc(x0, y0, 46, -al, 0); c.stroke();
        lab(c, 'α', x0 + 56 * Math.cos(al / 2), y0 - 56 * Math.sin(al / 2) + 2, 'left', C.ink);
      }
      // oggetto: appoggiato sopra l'asse, a distanza d dalla cerniera
      const d = (L - st.s) * ppm;
      const nx = -uy, ny = ux; // perpendicolare all'asse (verso l'alto è −n)
      const cx = x0 + ux * d - nx * (ogg.h / 2), cy = y0 + uy * d - ny * (ogg.h / 2);
      oggetto(c, cx, cy, ogg, al);
      // velocità, lungo l'asse verso il basso, disegnata sopra l'oggetto
      if (st.v > 0.01) {
        const bx = cx - nx * (ogg.h / 2 + 16), by = cy - ny * (ogg.h / 2 + 16), Lv = Math.min(st.v * 40, 160);
        arrow(c, bx, by, bx - ux * Lv, by - uy * Lv, C.v, { width: 4, label: ['v'] });
      }
    }
  });
  report();
  seg([...document.querySelectorAll('[data-ogg]')], b => { ogg = OGG[+b.dataset.ogg]; reset(); });
  $('b-asse').addEventListener('click', reset);
}

/* ---------- S2. Costruisci il diagramma di corpo libero ----------
   Cassa di massa 10 kg trascinata verso destra su un pavimento ruvido da una fune che tira con T = 40 N a 30°.
   Le quattro forze vere (intensità in N, usate solo per la lunghezza delle frecce):
   peso P = m g = 98; tensione T = 40; normale N = P − T sin 30° = 78; attrito dinamico Fa = μd N con μd = 0,3 → 23,4.
   Le altre tre voci della lista sono errori tipici e non vengono disegnate: il pulsante diventa rosso
   e la riga di lettura spiega perché. Le forze scelte compaiono sulla scena (a sinistra) e nel diagramma (a destra). */
{
  const m = 10, T = 40, th = 30 * DEG, P = m * g, N = P - T * Math.sin(th), Fa = 0.3 * N;
  const GIUSTE = { P: 1, N: 1, T: 1, A: 1 };
  const SPIEGA = {
    P: 'Giusto: il peso è la forza con cui la Terra attira la cassa.',
    N: 'Giusto: il pavimento sostiene la cassa spingendola verso l\'alto, perpendicolarmente alla superficie.',
    T: 'Giusto: la fune tesa tira la cassa lungo la propria direzione.',
    A: 'Giusto: il pavimento ruvido si oppone allo scivolamento con una forza d\'attrito, rivolta all\'indietro.',
    moto: 'No: chi la eserciterebbe? Nessun corpo spinge la cassa «perché si muove». Per il primo principio il moto non ha bisogno di una forza che lo mantenga.',
    fune: 'No: questa forza agisce sulla fune, non sulla cassa. È la reazione della tensione, e va nel diagramma della fune.',
    pav: 'No: questa forza agisce sul pavimento. È la reazione della forza normale, e non va nel diagramma della cassa.'
  };
  const sel = new Set();
  const ro = $('ro-dcl');
  const btns = [...document.querySelectorAll('#scelte-dcl button')];
  const sim = Lab.create($('fig-dcl'), {
    draw(S, c) {
      const { W, H } = S;
      // k: pixel per newton, così che il peso (98 N) occupi circa un terzo dell'altezza
      const k = Math.min(H * 0.34, W * 0.2) / P;
      // --- scena, nella metà sinistra ---
      const fy = H * 0.62, bw = Math.min(110, W * 0.16), bh = bw * 0.75;
      const cx = W * 0.22, cy = fy - bh / 2;
      floor(c, W / 2 - 10, H, fy, 0);
      box(c, cx, cy, bw, bh);
      // fune verso la mano, in alto a destra
      // la fune parte dal lato destro della cassa, dove è applicata la tensione, e ha la sua stessa direzione (30°)
      const hx = cx + bw / 2 + Math.cos(th) * W * 0.17, hy = cy - Math.sin(th) * W * 0.17;
      corda(c, [[cx + bw / 2, cy], [hx, hy]]);
      // la mano stringe la fune: dita verso la cassa, polso e manica oltre l'estremità della fune
      const ux = Math.cos(th), uy = -Math.sin(th), hp = 360, u = hp / 430;   // (ux, uy) = direzione della fune verso la mano
      c.save(); c.beginPath(); c.rect(0, 0, W / 2 - 10, H); c.clip();                 // la manica resta nella metà della scena
      c.translate(hx, hy); c.rotate(Math.atan2(uy, ux));
      c.fillStyle = Disegni.colori().stoffa; c.fillRect(8 * u, -10 * u, Math.hypot(W, H), 20 * u); c.restore();
      Persone.disegnaMano(c, hx + ux * 10 * u, hy + uy * 10 * u, Math.atan2(-uy, -ux), hp);
      lab(c, 'mano', hx, hy - 20, 'center');
      // velocità della cassa, sopra di essa
      arrow(c, cx - 30, cy - bh / 2 - 20, cx + 30, cy - bh / 2 - 20, C.v, { width: 4, label: ['v'] });
      // --- divisorio e diagramma, nella metà destra ---
      c.strokeStyle = C.line; c.lineWidth = 1; c.setLineDash([4, 5]);
      c.beginPath(); c.moveTo(W / 2, 14); c.lineTo(W / 2, H - 14); c.stroke(); c.setLineDash([]);
      lab(c, 'scena', 14, 18); lab(c, 'diagramma di corpo libero', W / 2 + 14, 18);
      const dx = W * 0.72, dy = H * 0.5;
      c.strokeStyle = alpha(C.muted, 0.5); c.lineWidth = 1; c.setLineDash([3, 5]);
      c.beginPath(); c.moveTo(W / 2 + 20, dy); c.lineTo(W - 14, dy); c.moveTo(dx, 30); c.lineTo(dx, H - 14); c.stroke(); c.setLineDash([]);
      c.fillStyle = C.obj; c.beginPath(); c.arc(dx, dy, 6, 0, Math.PI * 2); c.fill();
      // disegna una forza nella scena (con punto d'applicazione proprio) e nel diagramma (dal punto)
      const both = (key, sx, sy, fx, fy2, label) => {
        if (!sel.has(key)) return;
        arrow(c, sx, sy, sx + fx * k, sy - fy2 * k, C.F, { width: 3.5, label });
        arrow(c, dx, dy, dx + fx * k, dy - fy2 * k, C.F, { width: 3.5, label });
      };
      both('P', cx, cy, 0, -P, ['P']);
      both('N', cx - 14, fy, 0, N, ['N']);
      both('T', cx + bw / 2, cy, T * Math.cos(th), T * Math.sin(th), ['T']);
      both('A', cx, fy - 4, -Fa, 0, ['F', 'att']);
    }
  });
  function update(msg) {
    const giuste = [...sel].filter(f => GIUSTE[f]).length;
    const errate = btns.filter(b => b.classList.contains('no')).length;
    let s = msg || 'Scegli dalla lista le forze che agiscono sulla cassa.';
    if (giuste === 4 && !errate) s = 'Diagramma completo: quattro forze, ognuna con il suo autore (la Terra, il pavimento due volte, la fune).';
    else if (!msg) s += ' Forze giuste trovate: ' + giuste + ' su 4.';
    ro.textContent = s;
    sim.render();
  }
  btns.forEach(b => b.addEventListener('click', () => {
    const f = b.dataset.f, on = b.getAttribute('aria-pressed') !== 'true';
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    b.classList.remove('ok', 'no');
    if (on) {
      b.classList.add(GIUSTE[f] ? 'ok' : 'no');
      if (GIUSTE[f]) sel.add(f);
      update(SPIEGA[f]);
    } else { sel.delete(f); update(); }
  }));
  $('b-dcl').addEventListener('click', () => {
    sel.clear();
    btns.forEach(b => { b.setAttribute('aria-pressed', 'false'); b.classList.remove('ok', 'no'); });
    update();
  });
  update();
}

/* ---------- S3. Cassa tirata da una fune obliqua: componenti e forza normale ----------
   Cassa di 10 kg (P = 98 N) su un pavimento liscio. La fune tira con forza F inclinata di α sull'orizzontale.
   Componenti: Fx = F cos α, Fy = F sin α. Equilibrio verticale: N = P − F sin α (se diventa negativa la cassa
   si stacca e N = 0). In orizzontale la cassa accelera con a = Fx / m (non animato: interessa la verticale).
   Si può trascinare la punta della freccia: distanza e direzione dal centro della cassa danno F e α. */
{
  const m = 10, P = m * g;
  const ro = $('ro-fune');
  let sim, geo = null; // geo: centro della cassa (cx, cy) e scala k, salvati dal disegno per il trascinamento
  // le funzioni di aggiornamento agiscono solo dopo la creazione della figura (sim), non durante Lab.range
  const F = Lab.range('r-fF', v => v + ' N', () => { if (sim) { report(); sim.render(); } });
  const A = Lab.range('r-fA', v => v + '°', () => { if (sim) { report(); sim.render(); } });
  function report() {
    const f = F(), a = A() * DEG, fx = f * Math.cos(a), fy = f * Math.sin(a), N = P - fy;
    ro.textContent = 'Fx = ' + num(fx, 1) + ' N · Fy = ' + num(fy, 1) + ' N · ' +
      (N > 0 ? 'normale N = 98 − ' + num(fy, 1) + ' = ' + num(N, 1) + ' N' : 'la cassa si stacca dal pavimento: N = 0') +
      ' · in orizzontale a = Fx / m = ' + num(fx / m, 2) + ' m/s²';
  }
  // trascinamento: il vettore dal centro della cassa al puntatore diventa la forza della fune
  const drag = (S, p) => {
    const dx = p.x - geo.cx, dy = geo.cy - p.y;
    setRange('r-fF', Math.round(Math.min(120, Math.hypot(dx, dy) / geo.k)));
    setRange('r-fA', Math.round(Math.max(0, Math.min(90, Math.atan2(dy, dx) / DEG))));
  };
  sim = Lab.create($('fig-fune'), {
    down(S, p) { if (!geo) return false; drag(S, p); },
    move: drag,
    draw(S, c) {
      const { W, H } = S;
      const f = F(), a = A() * DEG, fx = f * Math.cos(a), fy = f * Math.sin(a), N = Math.max(0, P - fy);
      const lift = fy > P;
      // k: pixel per newton; serve spazio per 120 N verso l'alto e per 98 N verso il basso
      const cy0 = H * 0.5;
      const k = Math.min((cy0 - 16) / 120, (H - cy0 - 12) / P, (W * 0.55) / 120);
      const bw = Math.min(90, W * 0.2), bh = bw * 0.7;
      const fyl = cy0 + bh / 2; // pavimento
      const cx = W * 0.3, cy = cy0 - (lift ? 18 : 0); // se si stacca, la cassa si alza un poco
      geo = { cx, cy, k };
      floor(c, W, H, fyl, 0);
      box(c, cx, cy, bw, bh, 0, 0.45); // cassa semitrasparente: le frecce dal centro restano visibili
      // fune: dal centro della cassa oltre la punta della freccia
      const ux = Math.cos(a), uy = -Math.sin(a), Lr = Math.max(f * k, 40) + 40;
      corda(c, [[cx + ux * bw * 0.3, cy + uy * bw * 0.3], [cx + ux * Lr, cy + uy * Lr]]);
      // peso e normale, spostati a sinistra del centro per non sovrapporsi alle componenti
      const px = cx - bw * 0.25;
      arrow(c, px, cy, px, cy + P * k, C.F, { width: 3.5, label: ['P'] });
      if (N > 0.5) arrow(c, px, fyl, px, fyl - N * k, C.F, { width: 3.5, label: ['N'] });
      // componenti tratteggiate e linee del rettangolo
      if (f > 0) {
        c.strokeStyle = alpha(C.F, 0.45); c.lineWidth = 1.2; c.setLineDash([4, 4]);
        c.beginPath(); c.moveTo(cx + fx * k, cy); c.lineTo(cx + fx * k, cy - fy * k); c.lineTo(cx, cy - fy * k); c.stroke(); c.setLineDash([]);
        if (fx * k > 8) arrow(c, cx, cy, cx + fx * k, cy, alpha(C.F, 0.7), { width: 2.5, dash: [6, 5], label: ['F', 'x'], ldist: 18 });
        if (fy * k > 8) arrow(c, cx, cy, cx, cy - fy * k, alpha(C.F, 0.7), { width: 2.5, dash: [6, 5], label: ['F', 'y'], ldist: 16 });
        arrow(c, cx, cy, cx + fx * k, cy - fy * k, C.F, { width: 4.5, label: ['F'], ldist: 18 });
        // maniglia trascinabile sulla punta
        c.strokeStyle = C.F; c.lineWidth = 2; c.beginPath(); c.arc(cx + fx * k, cy - fy * k, 11, 0, Math.PI * 2); c.stroke();
      }
      // angolo α della fune
      if (a > 0.03 && f > 0) {
        c.strokeStyle = C.muted; c.lineWidth = 1.5; c.beginPath(); c.arc(cx, cy, 34, -a, 0); c.stroke();
        lab(c, 'α', cx + 44 * Math.cos(a / 2), cy - 44 * Math.sin(a / 2), 'left', C.ink);
      }
      if (lift) lab(c, 'la cassa si stacca dal pavimento', cx, fyl + 22, 'center', C.ink);
    }
  });
  report();
}

/* ---------- S4. Spingi la cassa: attrito statico e dinamico ----------
   Cassa di 10 kg su legno: μs = 0,50, μd = 0,35, normale N = m g = 98 N.
   Attrito statico massimo Fs,max = μs N = 49 N; attrito dinamico Fd = μd N = 34,3 N.
   - Ferma: se la spinta F ≤ Fs,max l'attrito vale F (bilancia la spinta) e la cassa resta ferma; altrimenti parte.
   - In moto: attrito Fd all'indietro, a = (F − Fd) / m. Se la velocità torna a zero, la cassa si ferma
     e torna a valere la regola statica.
   Grafico in basso: un punto (spinta, attrito) ogni 0,05 s, quando qualcosa cambia.
   «Aumenta piano piano» fa crescere la spinta di 6 N al secondo, fino a 70 N. */
{
  const m = 10, N = m * g, FS = 0.5 * N, FD = 0.35 * N;
  // st.f è la spinta usata nei calcoli: il cursore la imposta, l'aumento automatico la fa crescere con continuità
  // (il cursore ha passo 0,5 N e da solo non potrebbe seguire incrementi piccoli)
  const st = { x: 0, v: 0, moving: false, att: 0, auto: false, pts: [], tPt: 0, f: 0 };
  const ro = $('ro-spinta'), out = document.querySelector('output[for="r-sp"]');
  let sim;
  Lab.range('r-sp', v => num(v, 1) + ' N', v => { st.f = v; });
  $('r-sp').addEventListener('input', e => { if (e.isTrusted) st.auto = false; }); // muovere il cursore a mano ferma l'aumento automatico
  const F = () => st.f;
  function report() {
    const f = F();
    ro.textContent = 'Spinta ' + num(f, 1) + ' N · ' + (st.moving
      ? 'attrito dinamico ' + num(FD, 1) + ' N · la cassa scivola a ' + num(st.v, 2) + ' m/s, accelerazione ' + num((f - FD) / m, 2) + ' m/s²'
      : 'attrito statico ' + num(st.att, 1) + ' N · la cassa è ferma');
  }
  let roT = 0;
  sim = Lab.create($('fig-spinta'), {
    step(S, dt) {
      if (st.auto) {
        st.f = Math.min(70, st.f + 6 * dt);
        $('r-sp').value = st.f; out.textContent = num(st.f, 1) + ' N';
        if (st.f >= 70) st.auto = false;
      }
      const f = F();
      if (!st.moving && f > FS) st.moving = true;
      if (st.moving) {
        st.v += (f - FD) / m * dt;
        if (st.v <= 0) { st.v = 0; st.moving = false; }
        st.x += st.v * dt;
      }
      st.att = st.moving ? FD : Math.min(f, FS);
      // registra un punto del grafico se la spinta è cambiata dall'ultimo punto
      st.tPt += dt;
      const last = st.pts[st.pts.length - 1];
      if (st.tPt > 0.05 && (!last || Math.abs(last.f - f) > 0.05 || Math.abs(last.a - st.att) > 0.05)) {
        st.tPt = 0; st.pts.push({ f, a: st.att });
        if (st.pts.length > 1500) st.pts.shift();
      }
      roT += dt;
      if (roT > 0.1) { roT = 0; report(); }
    },
    draw(S, c) {
      const { W, H } = S;
      const f = F();
      // --- scena, nella parte alta ---
      const sh = H * 0.42, fy = sh - 22, ppm = Math.max(60, Math.min(110, W / 9));
      const cam = Math.max(0, st.x - 2);
      const bw = Math.min(90, W * 0.18), bh = bw * 0.75;
      const cx = W * 0.4 + (st.x - cam) * ppm, cy = fy - bh / 2;
      floor(c, W, sh, fy, ppm, cam);
      // una persona spinge la cassa con le mani sul suo lato sinistro; cammina solo se la cassa si muove
      const hp = Math.min(1.7 * ppm, fy - 22), o = { posa: 'spinge', ph: st.x * 4.5, testa: 'short-beard', busto: 'giacca', maglia: 'stoffa', pelle: '#915b3c' };
      if (f > 0) { const mn = Persone.mano(hp, o); Persone.disegna(c, cx - bw / 2 - mn.x, fy, hp, o); }
      box(c, cx, cy, bw, bh);
      const k = Math.min(1.6, W * 0.3 / 80); // pixel per newton
      // la spinta F parte dal lato sinistro della cassa, dove sono le mani, e la attraversa
      if (f > 0) arrow(c, cx - bw / 2 + 4, cy + bh * 0.15, cx - bw / 2 + 4 + f * k, cy + bh * 0.15, C.F, { width: 4, label: ['F'] });
      if (st.att > 0.2) arrow(c, cx + 10, fy - 5, cx + 10 - st.att * k, fy - 5, C.F, { width: 4, label: ['F', 'att'], ldist: 22 });
      if (st.v > 0.01) arrow(c, cx - 20, cy - bh / 2 - 18, cx - 20 + Math.min(st.v * 40, 150), cy - bh / 2 - 18, C.v, { width: 4, label: ['v'] });
      // --- grafico attrito-spinta, nella parte bassa ---
      const gx0 = 56, gx1 = W - 20, gy0 = H - 34, gy1 = sh + 26;
      const X = v => gx0 + v / 80 * (gx1 - gx0), Y = v => gy0 - v / 60 * (gy0 - gy1);
      c.strokeStyle = C.line; c.lineWidth = 1;
      c.beginPath();
      for (let v = 0; v <= 80; v += 10) { c.moveTo(X(v) + .5, gy0); c.lineTo(X(v) + .5, gy1); }
      for (let v = 0; v <= 60; v += 10) { c.moveTo(gx0, Y(v) + .5); c.lineTo(gx1, Y(v) + .5); }
      c.stroke();
      c.strokeStyle = C.muted; c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(gx0, gy1); c.lineTo(gx0, gy0); c.lineTo(gx1, gy0); c.stroke();
      for (let v = 0; v <= 80; v += 20) lab(c, String(v), X(v), gy0 + 14, 'center');
      for (let v = 0; v <= 60; v += 20) lab(c, String(v), gx0 - 8, Y(v), 'right');
      lab(c, 'spinta (N)', gx1, gy0 - 12, 'right');
      lab(c, 'attrito (N)', gx0 + 8, gy1 + 2);
      // linee di riferimento: attrito = spinta (diagonale), statico massimo, dinamico
      c.setLineDash([5, 5]); c.lineWidth = 1.5;
      c.strokeStyle = alpha(C.muted, 0.5); c.beginPath(); c.moveTo(X(0), Y(0)); c.lineTo(X(60), Y(60)); c.stroke();
      c.strokeStyle = alpha(C.F, 0.6);
      c.beginPath(); c.moveTo(gx0, Y(FS)); c.lineTo(gx1, Y(FS)); c.moveTo(gx0, Y(FD)); c.lineTo(gx1, Y(FD)); c.stroke();
      c.setLineDash([]);
      lab(c, 'statico massimo, 49 N', gx1, Y(FS) - 10, 'right');
      lab(c, 'dinamico, 34 N', gx1, Y(FD) + 12, 'right');
      c.fillStyle = alpha(C.F, 0.55);
      for (const p of st.pts) { c.beginPath(); c.arc(X(p.f), Y(p.a), 2.2, 0, Math.PI * 2); c.fill(); }
      c.fillStyle = C.F; c.beginPath(); c.arc(X(f), Y(st.att), 6, 0, Math.PI * 2); c.fill();
    }
  });
  report();
  $('b-sp-auto').addEventListener('click', () => { if (F() >= 70) setRange('r-sp', 0); st.auto = true; sim.play(); });
  $('b-sp-reset').addEventListener('click', () => {
    st.x = 0; st.v = 0; st.moving = false; st.auto = false; st.pts = [];
    setRange('r-sp', 0); st.att = 0; report(); sim.render();
  });
}

/* ---------- S5. Scomposizione del peso sul piano inclinato ----------
   Blocco di 2 kg (P = 19,6 N) fermo su un piano inclinato di α (5°–70°), lungo l (fisso sullo schermo) e alto h.
   Componenti del peso: P∥ = P sin α lungo il piano verso il basso; P⊥ = P cos α perpendicolare al piano, verso il piano.
   Il triangolo delle forze (P, P⊥ e la parallela) ha gli stessi angoli del triangolo del piano: l'angolo tra P e P⊥ è α.
   Si può trascinare il vertice alto del piano: l'angolo del puntatore visto dal vertice in basso dà α. */
{
  const P = 2 * g;
  const ro = $('ro-scomponi');
  let sim, geo = null;
  const A = Lab.range('r-sc', v => v + '°', () => { if (sim) { report(); sim.render(); } });
  const tri = $('c-sc-tri');
  tri.addEventListener('change', () => sim.render());
  function report() {
    const a = A() * DEG;
    ro.textContent = 'α = ' + A() + '° · P∥ = P sin α = ' + num(P * Math.sin(a), 1) + ' N · P⊥ = P cos α = ' + num(P * Math.cos(a), 1) +
      ' N · h / l = sin α = ' + num(Math.sin(a), 2);
  }
  const drag = (S, p) => setRange('r-sc', Math.round(Math.max(5, Math.min(70, Math.atan2(geo.ay - p.y, p.x - geo.ax) / DEG))));
  sim = Lab.create($('fig-scomponi'), {
    down(S, p) { if (!geo) return false; drag(S, p); },
    move: drag,
    draw(S, c) {
      const { W, H } = S;
      const a = A() * DEG, sa = Math.sin(a), ca = Math.cos(a);
      // lunghezza del piano in pixel: deve starci in larghezza (α piccolo) e in altezza (α grande)
      const lp = Math.min(W * 0.66, (H - 40) / Math.sin(70 * DEG));
      const ax = W * 0.08, ay = H - 26; // vertice in basso a sinistra, dove c'è l'angolo α
      const bx = ax + lp * ca, cyT = ay - lp * sa; // B: angolo retto in basso a destra; vertice alto sopra B
      geo = { ax, ay };
      const show = tri.checked;
      // triangolo del piano
      c.fillStyle = show ? alpha(C.obj, 0.14) : alpha(C.obj, 0.08);
      c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, ay); c.lineTo(bx, cyT); c.closePath(); c.fill();
      c.strokeStyle = C.obj; c.lineWidth = 2; c.stroke();
      c.strokeStyle = C.obj; c.lineWidth = 1.5; c.strokeRect(bx - 12, ay - 12, 12, 12); // angolo retto
      lab(c, 'h', bx + 12, (ay + cyT) / 2, 'left', C.ink);
      lab(c, 'l', ax + lp * ca * 0.3 - sa * 16, ay - lp * sa * 0.3 - ca * 16, 'center', C.ink);
      c.strokeStyle = C.muted; c.lineWidth = 1.5; c.beginPath(); c.arc(ax, ay, 40, -a, 0); c.stroke();
      lab(c, 'α', ax + 50 * Math.cos(a / 2), ay - 50 * Math.sin(a / 2), 'left', C.ink);
      // maniglia sul vertice alto
      c.strokeStyle = C.v; c.lineWidth = 2; c.beginPath(); c.arc(bx, cyT, 10, 0, Math.PI * 2); c.stroke();
      // blocco a metà del piano; u = direzione del piano verso l'alto, n = normale uscente
      const ux = ca, uy = -sa, nx = -sa, ny = -ca, bs = 44;
      const mx = ax + ux * lp * 0.62, my = ay + uy * lp * 0.62;
      const cx = mx + nx * bs / 2, cy = my + ny * bs / 2;
      box(c, cx, cy, bs, bs, a);
      // forze: k pixel per newton
      const k = Math.min(H * 0.27, W * 0.24) / P;
      const pPar = P * sa, pPer = P * ca;
      const tx = cx, ty = cy + P * k; // punta del peso
      const parX = cx - ux * pPar * k, parY = cy - uy * pPar * k; // punta di P∥ (verso il basso lungo il piano)
      const perX = cx - nx * pPer * k, perY = cy - ny * pPer * k; // punta di P⊥ (verso il piano)
      if (show) {
        c.fillStyle = alpha(C.F, 0.1);
        c.beginPath(); c.moveTo(cx, cy); c.lineTo(perX, perY); c.lineTo(tx, ty); c.closePath(); c.fill();
        // angolo α tra P e P⊥, al centro del blocco
        const a0 = Math.PI / 2, a1 = Math.atan2(perY - cy, perX - cx);
        c.strokeStyle = C.F; c.lineWidth = 1.5; c.beginPath(); c.arc(cx, cy, 30, Math.min(a0, a1), Math.max(a0, a1)); c.stroke();
        const am = (a0 + a1) / 2;
        lab(c, 'α', cx + 40 * Math.cos(am), cy + 40 * Math.sin(am), 'center', C.F);
      }
      c.strokeStyle = alpha(C.F, 0.45); c.lineWidth = 1.2; c.setLineDash([4, 4]);
      c.beginPath(); c.moveTo(parX, parY); c.lineTo(tx, ty); c.lineTo(perX, perY); c.stroke(); c.setLineDash([]);
      arrow(c, cx, cy, parX, parY, alpha(C.F, 0.75), { width: 3, dash: [7, 5], label: ['P', '∥'], ldist: 18 });
      arrow(c, cx, cy, perX, perY, alpha(C.F, 0.75), { width: 3, dash: [7, 5], label: ['P', '⊥'], ldist: 18 });
      arrow(c, cx, cy, tx, ty, C.F, { width: 4.5, label: ['P'], ldist: 16 });
    }
  });
  report();
}

/* ---------- S6. Laboratorio del piano inclinato con attrito ----------
   Blocco di 1 kg su un piano lungo LP = 3 m, inclinato di α. s = posizione del bordo basso del blocco lungo il piano,
   misurata dal fondo; v = velocità lungo il piano, positiva in salita.
   Forze lungo il piano: componente del peso −m g sin α (verso il basso); normale N = m g cos α.
   - In salita (v > 0): attrito −μd N, quindi a = −g (sin α + μd cos α).
   - In discesa (v < 0): attrito +μd N, quindi a = −g (sin α − μd cos α).
   - Fermo: resta fermo se m g sin α ≤ μs N, cioè tan α ≤ μs (l'attrito statico vale m g sin α); altrimenti parte in discesa.
   Quando in un passo la velocità cambierebbe segno, il blocco si ferma e decide di nuovo la regola statica.
   Ai due estremi ci sono dei fermi che trattengono il blocco.
   I cursori sono legati: μd non può superare μs (se lo supera, l'altro cursore lo segue). */
{
  const m = 1, LP = 3, BL = 0.3, V0 = 4;
  const st = { s: LP - BL, v: 0 };
  const ro = $('ro-piano');
  let sim;
  const A = Lab.range('r-pa', v => num(v, 1) + '°', () => { if (sim) sim.play(); });
  const MS = Lab.range('r-pms', v => num(v, 2), v => { if (sim && v < MD()) setRange('r-pmd', v); });
  const MD = Lab.range('r-pmd', v => num(v, 2), v => { if (sim && v > MS()) setRange('r-pms', v); });
  const comp = $('c-pi-comp');
  comp.addEventListener('change', () => sim.render());
  // forze lungo il piano (positive verso l'alto) e accelerazione, nello stato attuale
  function forze() {
    const al = A() * DEG, N = m * g * Math.cos(al), par = m * g * Math.sin(al); // par: intensità di P∥
    let att, a;
    if (st.v > 1e-6) { att = -MD() * N; a = (att - par) / m; }
    else if (st.v < -1e-6) { att = MD() * N; a = (att - par) / m; }
    else if (par <= MS() * N + 1e-9) { att = par; a = 0; }        // fermo: l'attrito statico bilancia P∥
    else if (st.s <= 0) { att = MS() * N; a = 0; }                // in fondo: il fermo trattiene il blocco
    else { att = MD() * N; a = (att - par) / m; }                 // parte in discesa
    return { N, par, att, a, fermo: Math.abs(st.v) < 1e-6 && a === 0 };
  }
  function report() {
    const f = forze(), t = Math.tan(A() * DEG);
    let s;
    if (st.v > 1e-6) s = 'Sale a ' + num(st.v, 2) + ' m/s · attrito dinamico ' + num(-f.att, 2) + ' N verso il basso · accelerazione ' + num(-f.a, 2) + ' m/s² verso il basso';
    else if (st.v < -1e-6) s = 'Scende a ' + num(-st.v, 2) + ' m/s · attrito dinamico ' + num(f.att, 2) + ' N verso l\'alto · accelerazione ' + num(Math.abs(f.a), 2) + ' m/s² ' + (f.a < 0 ? 'verso il basso' : 'verso l\'alto: sta frenando');
    else if (f.a !== 0) s = 'Sta partendo';
    else if (st.s <= 0 && f.par > MS() * f.N) s = 'È in fondo, trattenuto dal fermo';
    else s = 'Fermo: l\'attrito statico (' + num(f.att, 2) + ' N) bilancia P∥; al massimo potrebbe valere μs N = ' + num(MS() * f.N, 2) + ' N';
    ro.textContent = s + ' · tan α = ' + num(t, 2);
  }
  let roT = 0;
  sim = Lab.create($('fig-piano'), {
    step(S, dt) {
      const f = forze();
      let v = st.v + f.a * dt;
      if ((st.v > 0 && v < 0) || (st.v < 0 && v > 0)) v = 0; // inversione: il blocco si ferma
      st.v = v; st.s += v * dt;
      if (st.s <= 0) { st.s = 0; if (st.v < 0) st.v = 0; }
      if (st.s >= LP - BL) { st.s = LP - BL; if (st.v > 0) st.v = 0; }
      roT += dt;
      if (roT > 0.1) { roT = 0; report(); }
    },
    draw(S, c) {
      const { W, H } = S;
      const al = A() * DEG, sa = Math.sin(al), ca = Math.cos(al);
      const lp = Math.min(W * 0.8, (H - 90) / Math.sin(45 * DEG)), ppm = lp / LP;
      const ax = W * 0.1, ay = H - 28;
      const ux = ca, uy = -sa, nx = -sa, ny = -ca; // u: lungo il piano verso l'alto; n: normale uscente
      // piano (triangolo) e fermi alle due estremità
      c.fillStyle = alpha(C.obj, 0.12);
      c.beginPath(); c.moveTo(ax, ay); c.lineTo(ax + lp * ca, ay); c.lineTo(ax + lp * ca, ay - lp * sa); c.closePath(); c.fill();
      c.strokeStyle = C.obj; c.lineWidth = 2.5; c.beginPath(); c.moveTo(ax, ay); c.lineTo(ax + ux * lp, ay + uy * lp); c.stroke();
      c.lineWidth = 1.5; c.beginPath(); c.moveTo(ax - 20, ay); c.lineTo(W - 10, ay); c.stroke();
      c.lineWidth = 5; c.lineCap = 'round';
      for (const d of [0, lp]) { c.beginPath(); c.moveTo(ax + ux * d, ay + uy * d); c.lineTo(ax + ux * d + nx * 14, ay + uy * d + ny * 14); c.stroke(); }
      if (al > 0.02) {
        c.strokeStyle = C.muted; c.lineWidth = 1.5; c.beginPath(); c.arc(ax, ay, 44, -al, 0); c.stroke();
        lab(c, 'α', ax + 54 * Math.cos(al / 2), ay - 54 * Math.sin(al / 2), 'left', C.ink);
      }
      // blocco
      const bw = BL * ppm, bh = bw * 0.7, d = (st.s + BL / 2) * ppm;
      const px = ax + ux * d, py = ay + uy * d;          // punto di contatto, al centro della base
      const cx = px + nx * bh / 2, cy = py + ny * bh / 2;  // centro del blocco
      box(c, cx, cy, bw, bh, al);
      // forze, con k pixel per newton
      const f = forze(), k = Math.min(H * 0.21, 95) / (m * g);
      if (comp.checked && al > 0.02) {
        arrow(c, cx, cy, cx - ux * f.par * k, cy - uy * f.par * k, alpha(C.F, 0.6), { width: 2.5, dash: [6, 5], label: ['P', '∥'], ldist: 16 });
        arrow(c, cx, cy, cx - nx * f.N * k, cy - ny * f.N * k, alpha(C.F, 0.6), { width: 2.5, dash: [6, 5], label: ['P', '⊥'], ldist: 16 });
      }
      arrow(c, cx, cy, cx, cy + m * g * k, C.F, { width: 4, label: ['P'] });
      arrow(c, px, py, px + nx * f.N * k, py + ny * f.N * k, C.F, { width: 4, label: ['N'] });
      if (Math.abs(f.att) > 0.05) {
        const qx = px + nx * 4, qy = py + ny * 4;
        arrow(c, qx, qy, qx + ux * f.att * k, qy + uy * f.att * k, C.F, { width: 4, label: ['F', 'att'], ldist: 22 });
      }
      // velocità e accelerazione, sopra il blocco, lungo il piano
      const o1 = bh / 2 + 22, o2 = bh / 2 + 50;
      if (Math.abs(st.v) > 0.02) {
        const sx = cx + nx * o1, sy = cy + ny * o1, Lv = Math.max(-160, Math.min(160, st.v * 32));
        arrow(c, sx, sy, sx + ux * Lv, sy + uy * Lv, C.v, { width: 4, label: ['v'] });
      }
      if (Math.abs(f.a) > 0.02) {
        const sx = cx + nx * o2, sy = cy + ny * o2, La = Math.max(-150, Math.min(150, f.a * 12));
        arrow(c, sx, sy, sx + ux * La, sy + uy * La, C.a, { width: 4, label: ['a'] });
      }
    }
  });
  report();
  $('b-pi-giu').addEventListener('click', () => { st.s = LP - BL; st.v = 0; report(); sim.play(); });
  $('b-pi-su').addEventListener('click', () => { st.s = 0; st.v = V0; report(); sim.play(); });
}

/* ---------- S7. Due blocchi a contatto spinti da una forza ----------
   Pavimento liscio. Una mano spinge con forza F il blocco di dietro; quello di dietro spinge quello davanti.
   Sistema intero: a = F / (mA + mB). Blocco davanti isolato: forza di contatto Fc = m_davanti · a.
   Blocco dietro isolato: F − Fc = m_dietro · a (verifica). Le due forze di contatto sono una coppia del terzo principio.
   Il pavimento scorre sotto i blocchi per mostrare il moto; ogni 4 s la corsa ricomincia da ferma. */
{
  const st = { x: 0, v: 0, t: 0, swap: false };
  const ro = $('ro-contatto');
  let sim;
  const F = Lab.range('r-ctF', v => num(v, 1) + ' N', () => { if (sim) { report(); sim.render(); } });
  const MA = Lab.range('r-ctA', v => num(v, 1) + ' kg', () => { if (sim) { report(); sim.render(); } });
  const MB = Lab.range('r-ctB', v => num(v, 1) + ' kg', () => { if (sim) { report(); sim.render(); } });
  // dietro = il blocco spinto dalla mano (a sinistra), davanti = quello a destra
  function vals() {
    const A = { n: 'A', m: MA() }, B = { n: 'B', m: MB() };
    const dietro = st.swap ? B : A, davanti = st.swap ? A : B;
    const a = F() / (A.m + B.m);
    return { dietro, davanti, a, fc: davanti.m * a };
  }
  function report() {
    const q = vals();
    ro.textContent = 'a = F / (mA + mB) = ' + num(q.a, 2) + ' m/s² · forza di contatto = m' + q.davanti.n + ' · a = ' + num(q.fc, 2) +
      ' N (davanti c\'è il blocco ' + q.davanti.n + ') · sul blocco ' + q.dietro.n + ': F − contatto = ' + num(F() - q.fc, 2) + ' N = m' + q.dietro.n + ' · a';
  }
  sim = Lab.create($('fig-contatto'), {
    step(S, dt) {
      const q = vals();
      st.t += dt; st.v += q.a * dt; st.x += st.v * dt;
      if (st.t > 4) { st.t = 0; st.v = 0; st.x = 0; }
    },
    draw(S, c) {
      const { W, H } = S;
      const q = vals(), sc = Math.min(1.15, W / 600);
      const k = Math.min(W * 0.2, 150) / 30; // pixel per newton (30 N = spinta massima)
      const size = mm => (48 + 11 * mm) * sc;
      const fy = H * 0.5;
      floor(c, W, fy + 30, fy, 80, st.x);
      const wR = size(q.dietro.m), wF = size(q.davanti.m), hR = wR * 0.7, hF = wF * 0.7;
      const x0 = W * 0.55 - (wR + wF) / 2; // bordo sinistro del blocco di dietro
      const xi = x0 + wR;                   // superficie di contatto
      box(c, x0 + wR / 2, fy - hR / 2, wR, hR); box(c, xi + wF / 2, fy - hF / 2, wF, hF);
      lab(c, q.dietro.n + ' · ' + num(q.dietro.m, 1) + ' kg', x0 + wR / 2, fy - hR - 12, 'center', C.ink);
      lab(c, q.davanti.n + ' · ' + num(q.davanti.m, 1) + ' kg', xi + wF / 2, fy - hF - 12, 'center', C.ink);
      // spinta della mano, sul lato sinistro del blocco di dietro
      const yF = fy - hR / 2;
      if (F() > 0.1) {
        arrow(c, x0 - F() * k - 3, yF, x0 - 3, yF, C.F, { width: 4 });
        Lab.vlabel(c, 'F', x0 - F() * k / 2 - 3, yF - 20, C.F);
      }
      // coppia di forze di contatto, una sopra l'altra per non sovrapporsi
      const hm = Math.min(hR, hF);
      if (q.fc > 0.1) {
        arrow(c, xi, fy - hm * 0.68, xi + q.fc * k, fy - hm * 0.68, C.F, { width: 3.5 });
        arrow(c, xi, fy - hm * 0.3, xi - q.fc * k, fy - hm * 0.3, C.F, { width: 3.5 });
      }
      // accelerazione comune, sopra i blocchi
      const top = fy - Math.max(hR, hF) - 34;
      if (q.a > 0.01) arrow(c, W * 0.55 - 30, top, W * 0.55 - 30 + Math.min(q.a * 14, 200), top, C.a, { width: 4, label: ['a'] });
      // diagrammi di corpo libero, nella parte bassa
      const dy = fy + 30 + (H - fy - 30) * 0.5;
      c.strokeStyle = C.line; c.lineWidth = 1; c.beginPath(); c.moveTo(16, fy + 30.5); c.lineTo(W - 16, fy + 30.5); c.stroke();
      // dcl: punto del blocco, nome e somma delle forze su due righe, frecce orizzontali
      const dcl = (x, nome, somma, forze) => {
        c.fillStyle = C.obj; c.beginPath(); c.arc(x, dy, 6, 0, Math.PI * 2); c.fill();
        lab(c, nome, x, dy + 34, 'center'); lab(c, somma, x, dy + 52, 'center');
        for (const [val, l] of forze) if (Math.abs(val) > 0.1) arrow(c, x, dy, x + val * k * 0.8, dy, C.F, { width: 3.5, label: l, lside: -14, ldist: 8 });
      };
      dcl(W * 0.27, 'blocco ' + q.dietro.n + ' (dietro)', num(F(), 1) + ' N − ' + num(q.fc, 1) + ' N', [[F(), ['F']], [-q.fc, ['F', 'contatto']]]);
      dcl(W * 0.73, 'blocco ' + q.davanti.n + ' (davanti)', num(q.fc, 1) + ' N', [[q.fc, ['F', 'contatto']]]);
    }
  });
  report();
  $('b-ct-scambia').addEventListener('click', () => { st.swap = !st.swap; report(); sim.render(); });
}

/* ---------- S8. Trenino di tre carrelli legati da funi ----------
   Binario liscio, funi ideali. La forza F tira il carrello 1 (in testa, a destra); la fune 1 lega i carrelli 1 e 2,
   la fune 2 lega i carrelli 2 e 3. Masse m1 = m2 = m, m3 = m oppure 3m (carrello carico).
   Sistema intero: a = F / (m1 + m2 + m3). Ogni fune accelera tutto quello che ha dietro:
   T1 = (m2 + m3) a, T2 = m3 a. Il pavimento scorre; ogni 4 s la corsa ricomincia da ferma. */
{
  const st = { x: 0, v: 0, t: 0 };
  const ro = $('ro-treno');
  let sim;
  const F = Lab.range('r-trF', v => num(v, 1) + ' N', () => { if (sim) { report(); sim.render(); } });
  const M = Lab.range('r-trm', v => num(v, 1) + ' kg', () => { if (sim) { report(); sim.render(); } });
  const carico = $('c-tr-div');
  carico.addEventListener('change', () => { report(); sim.render(); });
  function vals() {
    const m1 = M(), m2 = M(), m3 = carico.checked ? 3 * M() : M();
    const a = F() / (m1 + m2 + m3);
    return { m1, m2, m3, a, T1: (m2 + m3) * a, T2: m3 * a };
  }
  function report() {
    const q = vals();
    ro.textContent = 'a = ' + num(q.a, 2) + ' m/s² · fune 1 (tra i carrelli 1 e 2): T1 = (m2 + m3) a = ' + num(q.T1, 2) +
      ' N · fune 2 (tra i carrelli 2 e 3): T2 = m3 a = ' + num(q.T2, 2) + ' N';
  }
  sim = Lab.create($('fig-treno'), {
    step(S, dt) {
      const q = vals();
      st.t += dt; st.v += q.a * dt; st.x += st.v * dt;
      if (st.t > 4) { st.t = 0; st.v = 0; st.x = 0; }
    },
    draw(S, c) {
      const { W, H } = S;
      const q = vals();
      const fy = H * 0.66, cw = Math.min(W * 0.17, 130), gap = Math.min(W * 0.14, 120), ch = cw * 0.5;
      const k = (gap / 2 - 5) / 30; // pixel per newton: con 30 N le due frecce di una fune si toccano a metà
      floor(c, W, H, fy + 18, 80, st.x);
      // da sinistra: carrello 3, carrello 2, carrello 1, poi lo spazio per la forza F
      const x0 = (W - (3 * cw + 3 * gap)) / 2;
      const left = i => x0 + (3 - i) * (cw + gap); // bordo sinistro del carrello i (1, 2, 3)
      const ry = fy - ch * 0.5;                    // altezza delle funi
      corda(c, [[left(3) + cw, ry], [left(2), ry]]); corda(c, [[left(2) + cw, ry], [left(1), ry]]);
      for (const i of [1, 2, 3]) {
        cart(c, left(i) + cw / 2, fy, cw, ch, st.x * 80 / 9);       // ruote di 9 px; 80 px per metro come il pavimento
        lab(c, 'carrello ' + i, left(i) + cw / 2, fy + 44, 'center');
      }
      if (carico.checked) { box(c, left(3) + cw * 0.3, fy - ch - 16, cw * 0.32, 32, 0, 1, true); box(c, left(3) + cw * 0.68, fy - ch - 16, cw * 0.32, 32, 0, 1, true); }
      // tensioni: in ogni fune, una freccia in avanti sul carrello dietro e una all'indietro su quello davanti
      const tens = (iDietro, T, nome) => {
        const xa = left(iDietro) + cw, xb = xa + gap;
        if (T > 0.05) {
          arrow(c, xa, ry - 9, xa + T * k, ry - 9, C.F, { width: 3.5 });
          arrow(c, xb, ry - 9, xb - T * k, ry - 9, C.F, { width: 3.5 });
        }
        lab(c, nome + ' = ' + num(T, 1) + ' N', xa + gap / 2, ry - 34, 'center', C.F);
      };
      tens(3, q.T2, 'T2'); tens(2, q.T1, 'T1');
      // forza sul carrello di testa
      const xf = left(1) + cw;
      c.strokeStyle = C.muted; c.lineWidth = 2.5; c.beginPath(); c.moveTo(xf, ry); c.lineTo(xf + gap * 0.9, ry); c.stroke();
      if (F() > 0.05) arrow(c, xf, ry - 9, xf + F() * k, ry - 9, C.F, { width: 3.5 });
      lab(c, 'F = ' + num(F(), 1) + ' N', xf + gap / 2, ry - 34, 'center', C.F);
      // accelerazione comune
      if (q.a > 0.01) arrow(c, W / 2 - 40, 26, W / 2 - 40 + Math.min(q.a * 20, 200), 26, C.a, { width: 4, label: ['a'] });
    }
  });
  report();
}

/* ---------- S9. Blocco sul tavolo e massa appesa a una carrucola ----------
   Blocco m1 sul tavolo, legato con una fune ideale che passa su una carrucola ideale e regge la massa appesa m2.
   Tavolo ruvido: μs = 0,40, μd = 0,30; tavolo liscio: μ = 0.
   - Fermo (dopo il rilascio): resta fermo se m2 g ≤ μs m1 g; allora attrito statico = tensione = m2 g.
   - In moto: a = (m2 g − μd m1 g) / (m1 + m2); tensione T = m2 (g − a), minore del peso appeso.
   d = spostamento (m) dal rilascio; la corsa finisce dopo D0 = 1 m, quando il blocco arriva vicino alla carrucola.
   «Lascia andare» riporta tutto alla posizione iniziale e rilascia. */
{
  const D0 = 1;
  const st = { d: 0, v: 0, rilasciato: false, moving: false, fine: false };
  let ruvido = true, sim;
  const ro = $('ro-tavolo');
  const M1 = Lab.range('r-tvA', v => num(v, 1) + ' kg', () => { if (sim) { report(); sim.play(); sim.render(); } });
  const M2 = Lab.range('r-tvB', v => num(v, 2) + ' kg', () => { if (sim) { report(); sim.play(); sim.render(); } });
  const mu = () => ruvido ? { s: 0.4, d: 0.3 } : { s: 0, d: 0 };
  function forze() {
    const m1 = M1(), m2 = M2(), P2 = m2 * g, u = mu();
    if (st.moving) {
      const a = (P2 - u.d * m1 * g) / (m1 + m2);
      return { a, T: m2 * (g - a), att: u.d * m1 * g, P2 };
    }
    return { a: 0, T: P2, att: P2, P2 }; // fermo: tensione e attrito statico bilanciano il peso appeso
  }
  function report() {
    const f = forze(), u = mu(), m1 = M1();
    let s;
    if (!st.rilasciato) s = 'Il sistema è tenuto fermo. Peso appeso ' + num(f.P2, 2) + ' N · attrito statico massimo ' + num(u.s * m1 * g, 2) + ' N. Premi «Lascia andare».';
    else if (st.fine) s = 'Corsa finita: il blocco è arrivato alla carrucola.';
    else if (st.moving) s = 'In moto: a = ' + num(f.a, 2) + ' m/s² · tensione ' + num(f.T, 2) + ' N, minore del peso appeso (' + num(f.P2, 2) + ' N) · attrito ' + num(f.att, 2) + ' N';
    else s = 'Fermo: l\'attrito statico (' + num(f.att, 2) + ' N) trattiene il blocco; il massimo è μs m1 g = ' + num(u.s * m1 * g, 2) + ' N. Tensione = peso appeso = ' + num(f.P2, 2) + ' N';
    ro.textContent = s;
  }
  let roT = 0;
  sim = Lab.create($('fig-tavolo'), {
    step(S, dt) {
      if (st.rilasciato && !st.fine) {
        if (!st.moving && M2() * g > mu().s * M1() * g) st.moving = true;
        if (st.moving) {
          st.v += forze().a * dt;
          if (st.v <= 0) { st.v = 0; st.moving = false; }
          st.d += st.v * dt;
          if (st.d >= D0) { st.d = D0; st.v = 0; st.moving = false; st.fine = true; }
        }
      }
      roT += dt;
      if (roT > 0.1) { roT = 0; report(); }
    },
    draw(S, c) {
      const { W, H } = S;
      const m1 = M1(), m2 = M2(), f = forze();
      const tY = H * 0.32, xe = W * 0.62, R = 13;
      const bw = (40 + 10 * m1) * Math.min(1, W / 600), bh = bw * 0.6;
      const s2 = 24 + 14 * Math.sqrt(m2);
      const ry = tY - bh / 2;                 // altezza del tratto orizzontale della fune
      const pcx = xe + 6, pcy = ry + R;       // centro della carrucola
      const ppm = Math.min(170, (xe - W * 0.04 - 20 - bw) / (D0 + 0.05), (H - 30 - pcy - 30 - s2) / (D0 + 0.05));
      // tavolo con gambe e pavimento
      Disegni.tavolo(c, W * 0.03, xe, tY, H - 30);
      c.strokeStyle = C.obj; c.lineWidth = 2; c.beginPath(); c.moveTo(0, H - 30); c.lineTo(W, H - 30); c.stroke();
      // carrucola, fissata al bordo del tavolo con una staffa di metallo; gira con la fune (angolo = strada / raggio)
      c.strokeStyle = Disegni.colori().metallo; c.lineWidth = 4; c.beginPath(); c.moveTo(xe - 4, tY + 4); c.lineTo(pcx, pcy); c.stroke();
      Disegni.carrucola(c, pcx, pcy, R, st.d * ppm / R);
      // posizioni: il bordo destro del blocco e la cima della massa appesa
      const bxR = pcx - 24 - (D0 - st.d) * ppm, bcx = bxR - bw / 2;
      const hx = pcx + R, hTop = pcy + 26 + st.d * ppm;
      c.strokeStyle = Disegni.colori().fune; c.lineWidth = 2.5;
      c.beginPath(); c.moveTo(bxR, ry); c.lineTo(pcx, ry); c.arc(pcx, pcy, R, -Math.PI / 2, 0); c.lineTo(hx, hTop); c.stroke();
      box(c, bcx, tY - bh / 2, bw, bh);
      box(c, hx, hTop + s2 / 2, s2, s2, 0, 1, true);                 // la massa appesa è un blocco di metallo
      lab(c, num(m1, 1) + ' kg', bcx, tY - bh - 12, 'center', C.ink);
      lab(c, num(m2, 2) + ' kg', hx + s2 / 2 + 8, hTop + s2 / 2, 'left', C.ink);
      // forze lungo la fune (k pixel per newton)
      const k = 4; // pixel per newton
      arrow(c, hx, hTop + s2, hx, hTop + s2 + f.P2 * k, C.F, { width: 3.5, label: ['P', '2'], lside: 14 });
      if (st.rilasciato) {
        arrow(c, bxR, ry - 8, bxR + f.T * k, ry - 8, C.F, { width: 3.5, label: ['T'], ldist: 12, lside: -12 });
        arrow(c, hx - 8, hTop, hx - 8, hTop - f.T * k, C.F, { width: 3.5, label: ['T'], lside: -14 });
        if (f.att > 0.05) arrow(c, bcx, tY - 4, bcx - f.att * k, tY - 4, C.F, { width: 3.5, label: ['F', 'att'], ldist: 22 });
      } else {
        lab(c, 'una mano trattiene il blocco', bcx - bw / 2, tY + 26, 'left');
      }
      if (st.v > 0.01) arrow(c, bcx - 30, tY - bh - 34, bcx - 30 + Math.min(st.v * 40, 140), tY - bh - 34, C.v, { width: 4, label: ['v'] });
    }
  });
  report();
  seg([...document.querySelectorAll('[data-tv]')], b => { ruvido = b.dataset.tv === '1'; report(); sim.play(); sim.render(); });
  $('b-tv').addEventListener('click', () => {
    Object.assign(st, { d: 0, v: 0, rilasciato: true, moving: false, fine: false });
    report(); sim.play();
  });
}

/* ---------- S10. Macchina di Atwood ----------
   Due masse m1 (sinistra) e m2 (destra) appese ai capi di una fune ideale su una carrucola ideale.
   Accelerazione: a = g (m2 − m1) / (m1 + m2) (positiva se scende la destra); tensione T = 2 g m1 m2 / (m1 + m2).
   Partendo da ferme: percorso d = ½ |a| t². Il cronometro si ferma quando la massa che scende ha percorso 1,00 m;
   lì il moto si arresta (come se una mano fermasse le masse).
   All'inizio la massa più pesante sta in alto, così ha un metro di corsa davanti a sé.
   Per imitare una misura vera, g viene ricalcolato dal tempo arrotondato al centesimo di secondo. */
{
  const DIST = 1;
  const st = { t: 0, run: false, fine: false };
  const ro = $('ro-atwood');
  let sim;
  const reset = () => { st.t = 0; st.run = false; st.fine = false; };
  const M1 = Lab.range('r-at1', v => num(v, 2) + ' kg', () => { if (sim) { reset(); report(); sim.render(); } });
  const M2 = Lab.range('r-at2', v => num(v, 2) + ' kg', () => { if (sim) { reset(); report(); sim.render(); } });
  function vals() {
    const m1 = M1(), m2 = M2();
    const a = g * (m2 - m1) / (m1 + m2), T = 2 * g * m1 * m2 / (m1 + m2);
    const d = Math.min(DIST, 0.5 * Math.abs(a) * st.t * st.t);
    return { m1, m2, a, T, d };
  }
  function report() {
    const q = vals();
    let s;
    if (Math.abs(q.m1 - q.m2) < 1e-9) s = 'Masse uguali: i due pesi si bilanciano e il sistema resta fermo. Rendi una massa un po\' più grande.';
    else if (!st.run) s = 'Pesi: m1 g = ' + num(q.m1 * g, 2) + ' N, m2 g = ' + num(q.m2 * g, 2) + ' N. Premi «Lascia andare» e cronometra la discesa di 1,00 m.';
    else if (!st.fine) s = 't = ' + num(st.t, 2) + ' s · percorso ' + num(q.d, 2) + ' m · tensione ' + num(q.T, 2) + ' N';
    else {
      const t = Math.round(st.t * 100) / 100, am = 2 * DIST / (t * t);
      const gm = am * (q.m1 + q.m2) / Math.abs(q.m2 - q.m1);
      s = 'Percorso 1,00 m in ' + num(t, 2) + ' s, quindi a = 2d / t² = ' + num(am, 3) + ' m/s² e g = a (m1 + m2) / |m2 − m1| = ' + num(gm, 2) +
        ' m/s². Tensione ' + num(q.T, 2) + ' N, compresa tra i due pesi.';
    }
    ro.textContent = s;
  }
  let roT = 0;
  sim = Lab.create($('fig-atwood'), {
    step(S, dt) {
      const q = vals();
      if (st.run && !st.fine && q.a !== 0) {
        st.t += dt;
        // arrivo al metro: si usa il tempo esatto t = √(2 d / |a|) per non oltrepassare il segno
        if (0.5 * Math.abs(q.a) * st.t * st.t >= DIST) { st.t = Math.sqrt(2 * DIST / Math.abs(q.a)); st.fine = true; report(); }
      }
      roT += dt;
      if (roT > 0.1 && st.run && !st.fine) { roT = 0; report(); }
    },
    draw(S, c) {
      const { W, H } = S;
      const q = vals();
      const R = Math.min(38, W * 0.08), pcx = W * 0.5, pcy = 22 + R;
      const sz = mm => 24 + 16 * Math.sqrt(mm);     // lato del blocco in pixel
      const s1 = sz(q.m1), s2 = sz(q.m2), smax = Math.max(s1, s2);
      const yTop = pcy + R + 34;                     // cima della massa che sta in alto
      const ppm = Math.min(300, (H - 30 - yTop - smax - 20) / DIST);
      // posizione della cima di ogni massa: la più pesante parte in alto e scende di d
      const dir = Math.sign(q.m2 - q.m1);            // +1 scende la destra, −1 la sinistra, 0 equilibrio
      let top1, top2;
      if (dir === 0) top1 = top2 = yTop + ppm * DIST / 2;
      else {
        const hi = yTop + q.d * ppm, lo = yTop + (DIST - q.d) * ppm;
        if (dir > 0) { top2 = hi; top1 = lo; } else { top1 = hi; top2 = lo; }
      }
      const xl = pcx - R, xr = pcx + R;
      // pavimento, sostegno e carrucola
      c.strokeStyle = C.obj; c.lineWidth = 2; c.beginPath(); c.moveTo(0, H - 30); c.lineTo(W, H - 30); c.stroke();
      // carrucola appesa al soffitto (y = 6), un po' più grande del raggio R della fune, così la fune corre nella gola;
      // gira con la fune: angolo = strada percorsa / raggio
      const rot = dir * q.d * ppm / R;
      Disegni.carrucola(c, pcx, pcy, R * 1.1, rot, 6);
      // fune
      c.strokeStyle = Disegni.colori().fune; c.lineWidth = 2.5;
      c.beginPath(); c.moveTo(xl, top1); c.lineTo(xl, pcy); c.arc(pcx, pcy, R, Math.PI, 0); c.lineTo(xr, top2); c.stroke();
      // righello accanto alla massa che scende, dalla sua base iniziale per 1 m (tacche ogni 10 cm)
      if (dir !== 0) {
        const sh = dir > 0 ? s2 : s1, side = dir > 0 ? 1 : -1;
        const rx = (dir > 0 ? xr : xl) + side * (sh / 2 + 64), y0 = yTop + sh; // oltre le frecce delle forze
        c.strokeStyle = C.muted; c.lineWidth = 1.5; c.beginPath(); c.moveTo(rx, y0); c.lineTo(rx, y0 + DIST * ppm); c.stroke();
        for (let i = 0; i <= 10; i++) {
          const y = y0 + i * DIST * ppm / 10, l = i % 5 === 0 ? 12 : 6;
          c.beginPath(); c.moveTo(rx, y); c.lineTo(rx + side * l, y); c.stroke();
        }
        c.strokeStyle = C.F; c.lineWidth = 3; c.beginPath(); c.moveTo(rx - 10, y0 + DIST * ppm); c.lineTo(rx + 10, y0 + DIST * ppm); c.stroke();
        lab(c, '0', rx + side * 18, y0, side > 0 ? 'left' : 'right');
        lab(c, '1,00 m', rx + side * 18, y0 + DIST * ppm, side > 0 ? 'left' : 'right', C.F);
      }
      // masse
      box(c, xl, top1 + s1 / 2, s1, s1, 0, 1, true); box(c, xr, top2 + s2 / 2, s2, s2, 0, 1, true);   // blocchi di metallo
      text(c, 'm1', xl, top1 + s1 / 2 + 3, { align: 'center', color: C.ink, halo: alpha(C.paper, 0.5), font: UIF });
      text(c, 'm2', xr, top2 + s2 / 2 + 3, { align: 'center', color: C.ink, halo: alpha(C.paper, 0.5), font: UIF });
      // forze: tensione verso l'alto dalla cima, peso verso il basso dalla base (k pixel per newton)
      const k = 4.5; // pixel per newton
      for (const [x, top, s, mm, sd] of [[xl, top1, s1, q.m1, -1], [xr, top2, s2, q.m2, 1]]) {
        const ox = x + sd * (s / 2 + 14);
        arrow(c, ox, top + s / 2, ox, top + s / 2 - q.T * k, C.F, { width: 3.5, label: ['T'], ldist: 12 });
        arrow(c, ox, top + s / 2, ox, top + s / 2 + mm * g * k, C.F, { width: 3.5, label: ['P'], ldist: 12 });
      }
      // cronometro
      text(c, 't = ' + num(st.t, 2) + ' s', 16, 26, { font: '600 22px "Atkinson Hyperlegible Next", system-ui, sans-serif', color: C.ink });
    }
  });
  report();
  $('b-at').addEventListener('click', () => { reset(); st.run = true; report(); sim.play(); });
  $('b-at-reset').addEventListener('click', () => { reset(); report(); sim.render(); });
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
