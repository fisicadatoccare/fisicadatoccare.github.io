/* Simulazioni del capitolo «I principi della dinamica».
   Ogni blocco { } è una simulazione indipendente, legata a un <div class="fig"> di dinamica.html.
   Convenzioni comuni:
   - le grandezze fisiche sono in unità SI (m, s, kg, N); la conversione in pixel avviene solo nel disegno;
   - sullo schermo y cresce verso il basso, nel mondo fisico verso l'alto: per questo compaiono segni meno;
   - st contiene lo stato della simulazione, step() lo fa avanzare di dt secondi, draw() lo disegna;
   - oggetti (casse, carrelli, veicoli...) e persone si disegnano con Disegni (js/disegni.js) e Persone (js/persone.js);
   - ro/report() aggiornano la riga di lettura numerica sotto la figura (al massimo ~10 volte al secondo). */
{
const $ = id => document.getElementById(id);
const { C, arrow, vlabel, text, grid, rrect, ball, alpha, num } = Lab;
const UIF = '600 13px "Atkinson Hyperlegible Next", system-ui, sans-serif';

// Gruppo di pulsanti esclusivi (uno solo premuto): aggiorna aria-pressed e chiama on(pulsante)
function seg(btns, on) {
  btns.forEach(b => b.addEventListener('click', () => {
    btns.forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
    on(b);
  }));
}

/* ---------- 1. Disco su ghiaccio (in cima alla pagina) ----------
   Mostra primo e secondo principio insieme. Pista senza attrito: senza forza la velocità resta costante.
   Tenendo premuto, il puntatore tira il disco con una forza proporzionale alla distanza (come una molla):
   a = K · (puntatore − disco). Qui si lavora in pixel; solo la lettura converte in m/s (PX px = 1 m).
   Gli urti con i bordi sono elastici: si inverte la componente di velocità perpendicolare al bordo. */
{
  const fig = $('fig-disco');
  const R = 17, K = 3.2, PX = 100; // R raggio del disco (px), K costante della "molla" (1/s²), PX = pixel per metro
  const st = { x: 0, y: 0, vx: 0, vy: 0, trail: [], acc: 0, pull: null, init: false, touched: false, scia: true };
  const roEl = $('ro-disco');
  let roT = 1;
  Lab.create(fig, {
    resize(S) {
      if (!st.init) { st.x = S.W * 0.2; st.y = S.H * 0.62; const sp = Math.min(S.W, 700) * 0.2; st.vx = sp; st.vy = -sp * 0.4; st.init = true; }
      st.x = Math.min(Math.max(st.x, R), S.W - R); st.y = Math.min(Math.max(st.y, R), S.H - R);
    },
    down(S, p) { st.pull = p; st.touched = true; },
    move(S, p) { st.pull = p; },
    up() { st.pull = null; },
    step(S, dt) {
      let ax = 0, ay = 0;
      if (st.pull) { ax = (st.pull.x - st.x) * K; ay = (st.pull.y - st.y) * K; }
      // Eulero semi-implicito: prima la velocità (v += a·dt), poi la posizione (x += v·dt)
      st.vx += ax * dt; st.vy += ay * dt;
      const sp = Math.hypot(st.vx, st.vy), max = 1500; // velocità massima, per non perdere il disco
      if (sp > max) { st.vx *= max / sp; st.vy *= max / sp; }
      st.x += st.vx * dt; st.y += st.vy * dt;
      if (st.x < R) { st.x = R; st.vx = Math.abs(st.vx); }
      if (st.x > S.W - R) { st.x = S.W - R; st.vx = -Math.abs(st.vx); }
      if (st.y < R) { st.y = R; st.vy = Math.abs(st.vy); }
      if (st.y > S.H - R) { st.y = S.H - R; st.vy = -Math.abs(st.vy); }
      // scia: un punto ogni 0,1 s, gli ultimi 40
      st.acc += dt;
      if (st.acc >= 0.1) { st.acc = 0; st.trail.push([st.x, st.y]); if (st.trail.length > 40) st.trail.shift(); }
      roT += dt;
      if (roT > 0.15) {
        roT = 0;
        const v = Math.hypot(st.vx, st.vy) / PX;
        roEl.textContent = 'Velocità: ' + num(v, 2) + ' m/s' + (st.pull ? ' · stai applicando una forza: la velocità cambia' : (v > 0.005 ? ' · nessuna forza: la velocità resta costante' : ' · fermo'));
      }
    },
    draw(S, c) {
      const { W, H } = S;
      grid(c, W, H, 40, C.grid, W / 2, H / 2);
      // segni della pista
      c.save();
      c.lineWidth = 4; c.strokeStyle = alpha(C.F, 0.22);
      c.beginPath(); c.moveTo(W / 2, 0); c.lineTo(W / 2, H); c.stroke();
      c.lineWidth = 3; c.strokeStyle = alpha(C.v, 0.25);
      c.beginPath(); c.arc(W / 2, H / 2, Math.min(W, H) * 0.2, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.moveTo(W * 0.18, 0); c.lineTo(W * 0.18, H); c.moveTo(W * 0.82, 0); c.lineTo(W * 0.82, H); c.stroke();
      c.restore();
      if (st.scia) {
        const n = st.trail.length;
        st.trail.forEach((p, i) => { c.fillStyle = alpha(C.v, 0.1 + 0.45 * i / n); c.beginPath(); c.arc(p[0], p[1], 3, 0, Math.PI * 2); c.fill(); });
      }
      // ombra e disco
      c.fillStyle = 'rgba(0,0,0,.18)';
      c.beginPath(); c.ellipse(st.x + 3, st.y + 5, R, R * 0.9, 0, 0, Math.PI * 2); c.fill();
      ball(c, st.x, st.y, R, C.obj, C.objhi);
      if (st.pull) arrow(c, st.x, st.y, st.pull.x, st.pull.y, C.F, { width: 4, label: ['F'] });
      arrow(c, st.x, st.y, st.x + st.vx * 0.45, st.y + st.vy * 0.45, C.v, { width: 4, label: ['v'] });
      if (!st.touched) text(c, 'Premi sulla pista e trascina per spingere il disco', W / 2, 26, { align: 'center', font: '600 15px "Atkinson Hyperlegible Next", system-ui, sans-serif', color: C.muted });
    }
  });
  $('b-disco-stop').addEventListener('click', () => { st.vx = 0; st.vy = 0; st.trail = []; });
  $('c-disco-scia').addEventListener('change', e => { st.scia = e.target.checked; });
}

/* ---------- 2. Somma di forze ----------
   Tre forze applicate alla stessa scatola; la risultante R è la somma vettoriale R = F1 + F2 + F3.
   Le forze sono in newton, con y verso l'alto; sc = pixel per newton (un quadretto = 1 N).
   Le punte si trascinano e si agganciano a mezzo newton. Figura statica: si ridisegna solo quando cambia. */
{
  const fig = $('fig-somma');
  const start = () => [{ x: 4, y: 2 }, { x: -1, y: 4 }, { x: -1, y: -3 }];
  let F = start(), sc = 30, cx = 0, cy = 0, sel = -1, chain = false, S;
  // tip: posizione sullo schermo della punta della forza f; hit: indice della punta sotto il puntatore (o -1)
  const tip = f => ({ x: cx + f.x * sc, y: cy - f.y * sc });
  const hit = p => { let best = -1, bd = 24; F.forEach((f, i) => { const t = tip(f), d = Math.hypot(t.x - p.x, t.y - p.y); if (d < bd) { bd = d; best = i; } }); return best; };
  const ro = $('ro-somma');
  function report() {
    const R = F.reduce((s, f) => ({ x: s.x + f.x, y: s.y + f.y }), { x: 0, y: 0 });
    const m = Math.hypot(R.x, R.y);
    ro.innerHTML = F.map((f, i) => '<b>|<i>F</i><sub>' + (i + 1) + '</sub>| = ' + num(Math.hypot(f.x, f.y), 1) + ' N</b>').join(' · ') +
      ' · <b class="cF">risultante = ' + num(m, 1) + ' N</b>' + (m < 0.05 ? ' · le forze si bilanciano' : '');
  }
  S = Lab.create(fig, {
    resize(S) { sc = Math.max(20, Math.min(36, Math.min(S.W, S.H) / 11)); cx = S.W / 2; cy = S.H / 2; },
    hover(S, p) { return hit(p) >= 0; },
    down(S, p) { sel = hit(p); return sel >= 0 ? true : false; },
    move(S, p) {
      const lim = { x: (S.W / 2 - 14) / sc, y: (S.H / 2 - 14) / sc };
      const x = Math.max(-lim.x, Math.min(lim.x, (p.x - cx) / sc)), y = Math.max(-lim.y, Math.min(lim.y, (cy - p.y) / sc));
      F[sel] = { x: Math.round(x * 2) / 2, y: Math.round(y * 2) / 2 };
      report();
    },
    up() { sel = -1; },
    draw(S, c) {
      grid(c, S.W, S.H, sc, C.grid, cx, cy);
      const R = F.reduce((s, f) => ({ x: s.x + f.x, y: s.y + f.y }), { x: 0, y: 0 });
      // scatola
      c.fillStyle = 'rgba(0,0,0,.15)'; rrect(c, cx - 19, cy - 15, 42, 38, 5); c.fill();
      c.fillStyle = C.obj; rrect(c, cx - 21, cy - 19, 42, 38, 5); c.fill();
      c.fillStyle = alpha(C.objhi, 0.5); c.fillRect(cx - 17, cy - 16, 34, 4);
      if (chain) {
        let px = cx, py = cy;
        F.forEach((f, i) => { const nx = px + f.x * sc, ny = py - f.y * sc; arrow(c, px, py, nx, ny, alpha(C.F, 0.5), { width: 2.5, dash: [6, 5] }); px = nx; py = ny; });
      }
      F.forEach((f, i) => {
        const t = tip(f);
        arrow(c, cx, cy, t.x, t.y, alpha(C.F, 0.6), { width: 3, label: ['F', String(i + 1)], ldist: 24 });
        c.strokeStyle = C.F; c.lineWidth = 2; c.fillStyle = C.paper;
        c.beginPath(); c.arc(t.x, t.y, sel === i ? 9 : 7, 0, Math.PI * 2); c.fill(); c.stroke();
      });
      if (Math.hypot(R.x, R.y) > 0.05) arrow(c, cx, cy, cx + R.x * sc, cy - R.y * sc, C.F, { width: 6, label: ['R'], ldist: 20 });
      else text(c, 'risultante nulla', cx, cy + 40, { align: 'center', color: C.F, font: UIF });
    }
  });
  report();
  $('c-puntacoda').addEventListener('change', e => { chain = e.target.checked; S.render(); });
  $('b-bilancia').addEventListener('click', () => { F[2] = { x: -(F[0].x + F[1].x), y: -(F[0].y + F[1].y) }; report(); S.render(); });
  $('b-somma-reset').addEventListener('click', () => { F = start(); report(); S.render(); });
}

/* ---------- 3. Blocco che rallenta per l'attrito ----------
   Blocco lanciato a v0 su un piano orizzontale. Attrito dinamico: F = μ·m·g, quindi decelerazione a = μ·g
   (non dipende dalla massa). Con μ = 0 il blocco prosegue a velocità costante: è il principio d'inerzia.
   La telecamera segue il blocco; le sagome ("ghosts") sono posizioni ogni 0,25 s, come in una foto stroboscopica. */
{
  const g = 9.8, v0 = 4, L = 0.7; // g (m/s²), velocità di lancio (m/s), lunghezza del blocco (m)
  let st = { x: 0, v: v0, t: 0, ghosts: [0], gT: 0, done: false };
  const surf = m => m === 0 ? 'nessun attrito' : m < 0.05 ? 'ghiaccio' : m < 0.15 ? 'molto liscia' : m < 0.3 ? 'liscia' : 'ruvida';
  const mu = Lab.range('r-mu', v => num(v, 2) + ' (' + surf(v) + ')');
  const ro = $('ro-attrito');
  let roT = 1;
  const launch = () => { st = { x: 0, v: v0, t: 0, ghosts: [0], gT: 0, done: false }; };
  Lab.create($('fig-attrito'), {
    step(S, dt) {
      if (!st.done) {
        const dec = mu() * g;
        st.t += dt;
        // se in questo passo il blocco si fermerebbe, si usa lo spazio di frenata esatto v²/(2a) per non oltrepassare lo zero
        if (dec > 0 && st.v - dec * dt <= 0) { st.x += st.v * st.v / (2 * dec); st.v = 0; st.done = true; }
        else { st.v -= dec * dt; st.x += st.v * dt; }
        st.gT += dt;
        if (st.gT >= 0.25) { st.gT -= 0.25; st.ghosts.push(st.x); if (st.ghosts.length > 400) st.ghosts.shift(); }
        if (st.x > 5000) st.done = true;
      }
      roT += dt;
      if (roT > 0.1) {
        roT = 0;
        let s = 'Tempo ' + num(st.t, 1) + ' s · spazio ' + num(st.x, 2) + ' m · velocità ' + num(st.v, 2) + ' m/s';
        if (st.done && st.v === 0) s += ' · si è fermato dopo ' + num(st.x, 2) + ' m';
        else if (mu() === 0 && st.t > 1.5) s += ' · senza attrito non si fermerà più';
        ro.textContent = s;
      }
    },
    draw(S, c) {
      const { W, H } = S;
      // ppm = pixel per metro (circa 9 m visibili), vw = metri visibili, cam = ascissa (m) del bordo sinistro
      const ppm = Math.max(36, Math.min(110, W / 9)), vw = W / ppm;
      const cam = Math.max(0, st.x - vw * 0.5) - 0.4;
      const X = x => (x - cam) * ppm, gy = H * 0.68;
      // pavimento
      c.fillStyle = alpha(C.obj, 0.1); c.fillRect(0, gy, W, H - gy);
      c.strokeStyle = C.obj; c.lineWidth = 2; c.beginPath(); c.moveTo(0, gy); c.lineTo(W, gy); c.stroke();
      const every = ppm < 55 ? 2 : 1;
      for (let m = Math.ceil(cam / every) * every; m < cam + vw + 1; m += every) {
        const x = X(m);
        c.strokeStyle = C.muted; c.lineWidth = 1; c.beginPath(); c.moveTo(x, gy); c.lineTo(x, gy + 10); c.stroke();
        text(c, m + ' m', x, gy + 24, { align: 'center', color: C.muted, halo: C.paper, font: UIF });
      }
      const bh = Math.max(28, 0.5 * ppm), bw = L * ppm;
      for (const gx of st.ghosts) { c.strokeStyle = alpha(C.obj, 0.3); c.lineWidth = 1.5; rrect(c, X(gx), gy - bh, bw, bh, 4); c.stroke(); }
      const bx = X(st.x);
      Disegni.cassa(c, bx + bw / 2, gy, bw, bh);                    // il blocco è una cassa di legno
      if (st.v > 0) {
        arrow(c, bx + bw / 2, gy - bh - 16, bx + bw / 2 + st.v * 28, gy - bh - 16, C.v, { width: 4, label: ['v'] });
        const f = mu() * g;
        if (f > 0) arrow(c, bx + bw / 2, gy - 6, bx + bw / 2 - f * 14, gy - 6, C.F, { width: 4, label: ['F', 'att'], ldist: 22 });
      }
    }
  });
  $('b-lancia').addEventListener('click', launch);
  // Parole cliccabili nel testo sotto la figura (button.prova con data-mu): portano lo slider al valore indicato,
  // avvisano Lab.range con un evento 'input' (così si aggiorna l'etichetta) e lanciano la cassa.
  // Se la figura non è del tutto visibile, la pagina scorre quanto basta per mostrarla.
  document.querySelectorAll('button.prova[data-mu]').forEach(b => b.addEventListener('click', () => {
    const r = $('r-mu');
    r.value = b.dataset.mu;
    r.dispatchEvent(new Event('input'));
    launch();
    const fig = $('fig-attrito'), box = fig.getBoundingClientRect();
    if (box.top < 0 || box.bottom > innerHeight) {
      const calma = matchMedia('(prefers-reduced-motion: reduce)').matches;
      fig.scrollIntoView({ block: 'nearest', behavior: calma ? 'auto' : 'smooth' });
    }
  }));
}

/* ---------- 4. I due piani inclinati di Galileo ----------
   Sfera senza attrito su due piani: il primo inclinato di 30° e alto h0 = 1 m, il secondo di inclinazione regolabile.
   Si usa un'unica coordinata s lungo il percorso: s < 0 sul primo piano, s > 0 sul secondo, s = 0 nel punto più basso.
   Accelerazione lungo il percorso: a = g·sin(t1) in discesa, a = −g·sin(th) in salita.
   Per l'energia la sfera risale sempre a h0; con th = 0 non risale mai e prosegue all'infinito.
   (Modello semplificato: punto materiale che scivola, si trascura la rotazione della sfera.) */
{
  const g = 9.8, h0 = 1, t1 = Math.PI / 6, L1 = h0 / Math.sin(t1);
  let st = { s: -L1, v: 0, maxY: 0, out: 0 };
  let view = null, th = Math.PI / 6;
  const reset = () => { st = { s: -L1, v: 0, maxY: 0, out: 0 }; };
  const deg = Lab.range('r-th', v => v + '°', () => { reset(); });
  const ro = $('ro-galileo');
  // pos(s): posizione (x, y in m), normale (nx, ny) e tangente (tx, ty) del piano nel punto s
  const pos = s => s < 0 ? { x: s * Math.cos(t1), y: -s * Math.sin(t1), nx: Math.sin(t1), ny: Math.cos(t1), tx: Math.cos(t1), ty: -Math.sin(t1) }
                         : { x: s * Math.cos(th), y: s * Math.sin(th), nx: -Math.sin(th), ny: Math.cos(th), tx: Math.cos(th), ty: Math.sin(th) };
  // target: intervallo di ascisse (m) da inquadrare, così da vedere fin dove risale la sfera (max 15 m)
  const target = W => {
    const xmin = -L1 * Math.cos(t1) - 0.3;
    const xmax = th > 0.001 ? Math.min(h0 / Math.tan(th), 15) + 0.5 : 8;
    return { xmin, xmax };
  };
  function report() {
    const d = deg();
    ro.textContent = d === 0
      ? 'Piano orizzontale: la sfera non può più risalire a 1 m, quindi non si ferma mai e prosegue a velocità costante.'
      : 'Per tornare a 1 m di altezza la sfera percorre ' + num(h0 / Math.sin(th), 2) + ' m sul secondo piano. Altezza massima raggiunta: ' + num(st.maxY, 2) + ' m.';
  }
  let roT = 1;
  Lab.create($('fig-galileo'), {
    step(S, dt) {
      th = deg() * Math.PI / 180;
      // 20 sottopassi per fotogramma: l'integrazione resta precisa e la sfera torna alla quota giusta
      const n = 20, h = dt / n;
      for (let i = 0; i < n; i++) {
        const a = st.s < 0 ? g * Math.sin(t1) : -g * Math.sin(th);
        st.v += a * h; st.s += st.v * h;
        if (st.s < -L1) { st.s = -L1; st.v = 0; }
      }
      if (st.s > 0) st.maxY = Math.max(st.maxY, st.s * Math.sin(th));
      const tg = target(S.W);
      if (!view) view = tg;
      // l'inquadratura si adatta gradualmente quando cambia l'inclinazione
      const k = Math.min(1, dt * 5);
      view.xmin += (tg.xmin - view.xmin) * k; view.xmax += (tg.xmax - view.xmax) * k;
      if (deg() === 0 && st.s > view.xmax + 0.5) { st.out += dt; if (st.out > 0.8) reset(); }
      roT += dt; if (roT > 0.2) { roT = 0; report(); }
    },
    draw(S, c) {
      const { W, H } = S;
      const v = view || target(W);
      const span = v.xmax - v.xmin;
      const ppm = Math.min((W - 32) / span, (H - 70) / (1.3 * h0));
      const ox = (W - span * ppm) / 2 - v.xmin * ppm, oy = H - 36;
      const P = (x, y) => [ox + x * ppm, oy - y * ppm];
      // terreno
      c.fillStyle = alpha(C.obj, 0.1); c.fillRect(0, oy, W, H - oy);
      c.strokeStyle = C.obj; c.lineWidth = 2; c.beginPath(); c.moveTo(0, oy); c.lineTo(W, oy); c.stroke();
      // altezza di partenza
      const [, hy] = P(0, h0);
      c.save(); c.setLineDash([6, 6]); c.strokeStyle = C.muted; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, hy); c.lineTo(W, hy); c.stroke(); c.restore();
      // scritta a sinistra, sopra il primo piano: lì la linea non incrocia mai i piani inclinati
      text(c, 'altezza di partenza: 1 m', 10, hy - 12, { align: 'left', color: C.muted, font: UIF });
      // piani
      const wedge = pts => { c.beginPath(); pts.forEach((p, i) => { const q = P(p[0], p[1]); i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); }); c.closePath(); c.fillStyle = alpha(C.obj, 0.22); c.fill(); };
      const x1 = -L1 * Math.cos(t1);
      wedge([[x1, 0], [x1, h0], [0, 0]]);
      if (th > 0.001) { const xr = Math.min(1.3 * h0 / Math.tan(th), (W - ox) / ppm + 1); wedge([[0, 0], [xr, xr * Math.tan(th)], [xr, 0]]); c.strokeStyle = C.obj; c.lineWidth = 3; c.beginPath(); c.moveTo(...P(0, 0)); c.lineTo(...P(xr, xr * Math.tan(th))); c.stroke(); }
      c.strokeStyle = C.obj; c.lineWidth = 3; c.beginPath(); c.moveTo(...P(x1, h0)); c.lineTo(...P(0, 0)); c.stroke();
      // altezza massima raggiunta
      if (th > 0.001 && st.maxY > 0.02) {
        const xm = st.maxY / Math.tan(th), [mx, my] = P(xm, st.maxY);
        c.fillStyle = C.v; c.beginPath(); c.arc(mx, my, 4, 0, Math.PI * 2); c.fill();
      }
      // sfera
      const p = pos(st.s), r = 11;
      const [bx, by] = P(p.x, p.y);
      const cxp = bx + p.nx * r, cyp = by - p.ny * r;
      c.fillStyle = 'rgba(0,0,0,.15)'; c.beginPath(); c.ellipse(cxp + 2, cyp + 3, r, r * 0.9, 0, 0, Math.PI * 2); c.fill();
      Disegni.palla(c, cxp, cyp, r, st.s * 1.2);                    // la palla gira mentre avanza (solo per l'occhio)
      if (Math.abs(st.v) > 0.05) arrow(c, cxp, cyp, cxp + p.tx * st.v * 22, cyp - p.ty * st.v * 22, C.v, { width: 3.5, label: ['v'] });
    }
  });
  $('b-galileo').addEventListener('click', reset);
}

/* ---------- 5. Il treno che accelera: sistemi inerziali e non ----------
   Il vagone accelera con A = 1 m/s² per Tacc secondi; la pallina sul pavimento non subisce forze orizzontali,
   quindi rispetto a terra resta ferma finché non tocca la parete posteriore (poi viene trascinata col vagone).
   La stessa scena si disegna da due osservatori: velocità e accelerazioni mostrate sono quelle RELATIVE
   all'osservatore (v − v_osservatore, a − a_osservatore). Dal treno la pallina accelera senza forza: sistema non inerziale. */
{
  const A = 1, Lc = 6, rb = 0.3, Tacc = 5, Tend = 9; // accelerazione (m/s²), lunghezza vagone (m), raggio pallina (m), durata accelerazione e simulazione (s)
  const sp = 0.15;                                     // spessore delle pareti del vagone (m): la pallina si ferma contro la faccia interna
  let st = { t: 0, run: false, xc: 0, vc: 0, xb: 3, vb: 0, stuck: false };
  let view = 0; // 0 = osservatore sulla banchina, 1 = osservatore sul treno
  const ro = $('ro-treno');
  const reset = () => { st = { t: 0, run: true, xc: 0, vc: 0, xb: 3, vb: 0, stuck: false }; };
  function report() {
    let s;
    if (!st.run && st.t === 0) s = view === 0 ? 'Premi «Parti». Guardi dalla banchina: un sistema di riferimento inerziale.' : 'Premi «Parti». Guardi dal treno: un sistema che accelera.';
    else if (st.stuck) s = 'La pallina ha toccato la parete posteriore: adesso la parete la spinge in avanti, e si muove insieme al treno.';
    else if (view === 0) s = 'Dalla banchina: sulla pallina non agisce nessuna forza orizzontale, e infatti resta ferma. Il primo principio funziona.';
    else s = 'Dal treno: la pallina accelera all\'indietro, ma nessuna forza la spinge. Il primo principio qui non funziona.';
    ro.textContent = s;
  }
  report();
  const S = Lab.create($('fig-treno'), {
    step(S, dt) {
      if (st.run) {
        st.t += dt;
        const a = st.t < Tacc ? A : 0;
        st.vc += a * dt; st.xc += st.vc * dt;
        // contatto con la faccia interna della parete posteriore (in st.xc + sp): da qui la pallina si muove insieme al vagone
        if (!st.stuck && st.xb - rb <= st.xc + sp) st.stuck = true;
        if (st.stuck) { st.xb = st.xc + sp + rb; st.vb = st.vc; }
        if (st.t > Tend) st.run = false;
        report();
      }
    },
    draw(S, c) {
      const { W, H } = S;
      const ppm = Math.max(14, W / 20), vw = W / ppm;
      const accC = st.run && st.t < Tacc ? A : 0;
      // dalla banchina la telecamera è ferma; dal treno è centrata sul vagone e si muove con lui
      const cam = view === 0 ? -1 : st.xc - (vw - Lc) / 2;
      const vcam = view === 0 ? 0 : st.vc, acam = view === 0 ? 0 : accC;
      const X = x => (x - cam) * ppm, gy = H - 44;
      // banchina e pali
      c.fillStyle = alpha(C.obj, 0.1); c.fillRect(0, gy, W, H - gy);
      c.strokeStyle = C.obj; c.lineWidth = 2; c.beginPath(); c.moveTo(0, gy); c.lineTo(W, gy); c.stroke();
      for (let m = Math.ceil(cam / 2) * 2; m < cam + vw + 2; m += 2) {
        const x = X(m);
        c.strokeStyle = alpha(C.muted, 0.6); c.lineWidth = 2; c.beginPath(); c.moveTo(x, gy); c.lineTo(x, gy - Math.min(3.4 * ppm, H * 0.5)); c.stroke();
        if (m % 4 === 0) text(c, m + ' m', x, gy + 20, { align: 'center', color: C.muted, font: UIF });
      }
      // vagone
      // vagone: una carrozza con grandi finestrini, da cui si vede la pallina sul pavimento (fy = quota del pavimento)
      const ch = Math.min(2.6 * ppm, H * 0.42), x0 = X(st.xc), x1 = X(st.xc + Lc);
      const wr = Math.min(0.06 * (x1 - x0), 0.14 * ch);               // raggio delle ruote, come in Disegni.carrozza
      const fy = Disegni.carrozza(c, x0, x1, gy, ch, st.xc * ppm / wr, sp * ppm);
      // pallina: rotola sul pavimento, quindi ruota di (spostamento rispetto al vagone) / raggio
      const br = Math.max(7, rb * ppm), bxp = X(st.xb), byp = fy - br;
      Disegni.palla(c, bxp, byp, br, (st.xb - st.xc) / rb);
      // frecce (velocità e accelerazione relative all'osservatore)
      const vC = st.vc - vcam, vB = st.vb - vcam, aC = accC - acam, aB = (st.stuck ? accC : 0) - acam;
      const ay = gy - Math.min(0.12 * (x1 - x0), 0.28 * ch) - ch - 16;
      const cm = (x0 + x1) / 2;
      if (Math.abs(vC) > 0.02) arrow(c, cm, ay, cm + vC * 14, ay, C.v, { width: 3.5, label: ['v'] });
      if (Math.abs(aC) > 0) arrow(c, cm, ay - 24, cm + aC * 40, ay - 24, C.a, { width: 3.5, label: ['a'] });
      if (Math.abs(vB) > 0.02) arrow(c, bxp, byp - br - 10, bxp + vB * 14, byp - br - 10, C.v, { width: 3, label: ['v'] });
      if (st.run && Math.abs(aB) > 0) arrow(c, bxp, byp - br - 34, bxp + aB * 40, byp - br - 34, C.a, { width: 3, label: ['a'], lside: 0 });
      if (view === 0 && !st.stuck && st.t > 0) text(c, 'ferma', bxp, byp - br - 14, { align: 'center', color: C.muted, font: UIF });
    }
  });
  seg([$('b-oss-terra'), $('b-oss-treno')], b => { view = b.id === 'b-oss-treno' ? 1 : 0; report(); S.render(); });
  $('b-treno').addEventListener('click', () => { reset(); $('b-treno').textContent = 'Riparti'; });
}

/* ---------- 6. Il carrello: F = m a ----------
   Carrello senza attrito tirato da una forza costante F per T = 4 s: accelerazione a = F/m, velocità v = a·t.
   In alto il binario (la telecamera segue il carrello), in basso il grafico v-t con scala fissa 0–20 m/s,
   così le pendenze di corse diverse si confrontano a colpo d'occhio. Le ultime 5 corse restano in grigio. */
{
  const T = 4, VMAX = 20;
  let st = { x: 0, v: 0, t: 0, run: false, ghosts: [] };
  let runs = [], cur = null, S = null; // runs: corse concluse {F, m, pts: [[t, v], ...]}; cur: corsa in svolgimento
  const ro = $('ro-carrello');
  function report() {
    if (!getF || !getM) return;
    const F = getF(), m = getM();
    ro.innerHTML = '<b class="ca">a = F / m = ' + num(F, 1) + ' N / ' + num(m, 1) + ' kg = ' + num(F / m, 2) + ' m/s²</b>' + (st.t > 0 ? ' · velocità ' + num(st.v, 2) + ' m/s dopo ' + num(st.t, 1) + ' s' : '');
    if (S) S.render();
  }
  // i cursori chiamano report() già durante la creazione: report esce finché non esistono entrambi
  let getF = null, getM = null;
  getF = Lab.range('r-F', v => num(v, 1) + ' N', report);
  getM = Lab.range('r-m', v => num(v, 1) + ' kg', report);
  // una corsa di esempio già nel grafico, per confronto: F = 1 N, m = 1 kg
  runs.push({ F: 1, m: 1, pts: [[0, 0], [T, T]] });
  const go = () => {
    st = { x: 0, v: 0, t: 0, run: true, ghosts: [0], gT: 0 };
    cur = { F: getF(), m: getM(), pts: [[0, 0]] };
  };
  S = Lab.create($('fig-carrello'), {
    step(S, dt) {
      if (!st.run) return;
      const a = getF() / getM(), h = Math.min(dt, T - st.t);
      // h non supera il tempo che manca alla fine, così la corsa termina esattamente a T
      st.v += a * h; st.x += st.v * h - a * h * h / 2; st.t += h; // x += v·h − a·h²/2 con la v già aggiornata = moto uniformemente accelerato esatto
      st.gT += h; if (st.gT >= 0.5 - 1e-9) { st.gT -= 0.5; st.ghosts.push(st.x); }
      cur.pts.push([st.t, st.v]);
      if (st.t >= T - 1e-9) { st.run = false; runs.push(cur); if (runs.length > 5) runs.shift(); cur = null; }
      report();
    },
    draw(S, c) {
      const { W, H } = S;
      const F = getF(), m = getM(), a = F / m;
      // binario (parte alta)
      const th = Math.round(H * 0.4), gy = th - 30;
      const ppm = Math.max(40, Math.min(90, W / 11)), vw = W / ppm;
      const cam = Math.max(0, st.x - vw * 0.4) - 0.3;
      const X = x => (x - cam) * ppm;
      c.strokeStyle = C.obj; c.lineWidth = 2; c.beginPath(); c.moveTo(0, gy); c.lineTo(W, gy); c.stroke();
      const every = ppm < 60 ? 2 : 1;
      for (let k = Math.ceil(cam / every) * every; k < cam + vw + 1; k += every) {
        const x = X(k);
        c.strokeStyle = C.muted; c.lineWidth = 1; c.beginPath(); c.moveTo(x, gy); c.lineTo(x, gy + 8); c.stroke();
        if (k % (every * 2) === 0) text(c, k + ' m', x, gy + 20, { align: 'center', color: C.muted, font: UIF });
      }
      // carrello da laboratorio: la cassa è più alta quando la massa è maggiore (chh in px)
      const cw = 1.2 * ppm, chh = 18 + m * 5, wr = Math.min(0.1 * cw, 12), by = gy - 1.3 * wr - chh;  // by = cima del cassone
      for (const gx of st.ghosts) { c.strokeStyle = alpha(C.obj, 0.3); c.lineWidth = 1.5; rrect(c, X(gx), by, cw, chh, 4); c.stroke(); }
      const bx = X(st.x);
      Disegni.carrello(c, bx + cw / 2, gy, cw, chh, st.x * ppm / wr);
      text(c, num(m, 1) + ' kg', bx + cw / 2, by + chh / 2, { align: 'center', color: C.ink, halo: alpha(C.paper, 0.6), font: '700 13px "Atkinson Hyperlegible Next", system-ui, sans-serif' });
      if (F > 0) {
        arrow(c, bx + cw, by + chh / 2, bx + cw + F * 18, by + chh / 2, C.F, { width: 4, label: ['F'] });
        arrow(c, bx + cw / 2, by - 14, bx + cw / 2 + a * 14, by - 14, C.a, { width: 4, label: ['a'] });
      }
      // grafico v-t (parte bassa)
      // margini del grafico (px); gx e gyy convertono tempo (s) e velocità (m/s) in coordinate dello schermo
      const L = 52, Rm = 18, top = th + 22, bot = H - 34;
      const gx = t => L + t / T * (W - L - Rm), gyy = v => bot - Math.min(v, VMAX) / VMAX * (bot - top);
      c.strokeStyle = C.grid; c.lineWidth = 1;
      for (let v = 0; v <= VMAX; v += 5) { c.beginPath(); c.moveTo(L, gyy(v)); c.lineTo(W - Rm, gyy(v)); c.stroke(); text(c, String(v), L - 8, gyy(v), { align: 'right', color: C.muted, font: UIF }); }
      for (let t = 0; t <= T; t++) text(c, t + ' s', gx(t), bot + 16, { align: 'center', color: C.muted, font: UIF });
      c.strokeStyle = C.muted; c.lineWidth = 1.5; c.beginPath(); c.moveTo(L, top - 6); c.lineTo(L, bot); c.lineTo(W - Rm, bot); c.stroke();
      text(c, 'velocità (m/s)', L + 6, top - 10, { color: C.muted, font: UIF });
      const line = (pts, col, w) => { c.strokeStyle = col; c.lineWidth = w; c.lineJoin = 'round'; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(gx(p[0]), gyy(p[1])) : c.moveTo(gx(p[0]), gyy(p[1]))); c.stroke(); };
      runs.forEach(r => {
        line(r.pts, alpha(C.muted, 0.7), 2);
        const e = r.pts[r.pts.length - 1];
        const lx = gx(e[0]) - 4, ly = Math.max(top + 8, gyy(e[1]) - 10);
        text(c, num(r.F, 1) + ' N, ' + num(r.m, 1) + ' kg', lx, ly, { align: 'right', color: C.muted, font: UIF });
      });
      if (cur) line(cur.pts, C.v, 3.5);
    }
  });
  report();
  $('b-carrello').addEventListener('click', go);
  $('b-carrello-pulisci').addEventListener('click', () => { runs = []; S.render(); });
}

/* ---------- 7. Caduta libera nel vuoto e nell'aria ----------
   Due sfere della stessa dimensione (A di 1 kg, B di massa regolabile) cadono da h = 20 m.
   Nel vuoto: a = P/m = g per entrambe, arrivano insieme.
   Con l'aria: resistenza D = cd·v² verso l'alto, uguale per sfere uguali; quindi a = g − D/m,
   e la sfera più leggera rallenta di più. Frecce: P e D in scala fs (px per N), accelerazione 6 px per m/s². */
{
  const g = 9.8, h = 20, cd = 0.06; // g (m/s²), altezza (m), coefficiente di resistenza (kg/m)
  let air = false, st;
  const ro = $('ro-caduta');
  let S = null;
  // fresh: stato iniziale con le due sfere ferme in alto; tl = istante di arrivo a terra (null se ancora in volo)
  const fresh = m2 => ({ run: false, t: 0, b: [{ n: 'A', m: 1, y: h, v: 0, tl: null }, { n: 'B', m: m2, y: h, v: 0, tl: null }] });
  st = fresh(5);
  const getM2 = Lab.range('r-m2', v => num(v, 1) + ' kg', v => { if (!st.run) { st = fresh(v); report(); if (S) S.render(); } });
  function report() {
    const parts = st.b.map(b => b.n + ' (' + num(b.m, 1) + ' kg): ' + (b.tl !== null ? 'a terra dopo ' + num(b.tl, 2) + ' s' : st.run ? 'in caduta' : 'pronta'));
    ro.textContent = parts.join(' · ') + (air ? ' · con aria' : ' · nel vuoto');
  }
  report();
  S = Lab.create($('fig-caduta'), {
    step(S, dt) {
      if (!st.run) return;
      const n = 10, hh = dt / n;
      for (let i = 0; i < n; i++) {
        st.t += hh;
        for (const b of st.b) {
          if (b.tl !== null) continue;
          const a = g - (air ? cd * b.v * b.v / b.m : 0);
          b.v += a * hh; b.y -= b.v * hh;
          // b.y è leggermente negativo: si torna indietro di b.y / b.v secondi per l'istante esatto d'arrivo
          if (b.y <= 0) { b.tl = st.t + b.y / b.v; b.y = 0; }
        }
      }
      if (st.b.every(b => b.tl !== null)) st.run = false;
      report();
    },
    draw(S, c) {
      const { W, H } = S;
      const top = 34, bot = H - 30, ppm = (bot - top) / h;
      c.fillStyle = alpha(C.obj, 0.1); c.fillRect(0, bot, W, H - bot);
      c.strokeStyle = C.obj; c.lineWidth = 2; c.beginPath(); c.moveTo(0, bot); c.lineTo(W, bot); c.stroke();
      for (let y = 0; y <= h; y += 5) {
        const yy = bot - y * ppm;
        c.strokeStyle = C.grid; c.lineWidth = 1; c.beginPath(); c.moveTo(44, yy); c.lineTo(W, yy); c.stroke();
        text(c, y + ' m', 36, yy, { align: 'right', color: C.muted, font: UIF });
      }
      const fs = Math.min(1.3, (H * 0.28) / 98);
      const moving = st.run || st.t > 0;
      st.b.forEach((b, i) => {
        const x = 44 + (W - 44) * (i ? 0.66 : 0.3), y = bot - b.y * ppm - 14;
        Disegni.palla(c, x, y, 14, 0, i ? 'metallo' : 'vernice');     // A: palla leggera, B: palla di metallo
        text(c, b.n + ' · ' + num(b.m, 1) + ' kg', x + 22, y - 2, { color: C.ink, font: UIF });
        const P = b.m * g;
        arrow(c, x, y, x, y + Math.max(6, P * fs), C.F, { width: 3.5, label: ['P'], lside: -14 });
        const D = air ? cd * b.v * b.v : 0;
        if (D > 0.3) arrow(c, x, y - 14, x, y - 14 - D * fs, alpha(C.F, 0.7), { width: 3.5 });
        if (moving && b.tl === null) {
          const a = g - D / b.m;
          arrow(c, x - 36, y - 10, x - 36, y - 10 + a * 6, C.a, { width: 3, label: ['a'], lside: 14 });
        }
      });
    }
  });
  $('c-aria').addEventListener('change', e => { air = e.target.checked; st = fresh(getM2()); report(); S.render(); });
  $('b-caduta').addEventListener('click', () => { st = fresh(getM2()); st.run = true; report(); });
}

/* ---------- 8. Pattinatori: azione e reazione ----------
   Due pattinatori fermi sul ghiaccio senza attrito. Durante la spinta (Tp = 0,5 s) ciascuno riceve una forza
   di Fp = 120 N in verso opposto (terzo principio): aA = −Fp/mA, aB = +Fp/mB.
   Alla fine vA = Fp·Tp/mA e vB = Fp·Tp/mB, quindi mA·vA = mB·vB (= 60 kg·m/s): anticipa la quantità di moto.
   Fasi (st.ph): 0 = fermi, 1 = spinta, 2 = scivolano a velocità costante fino al bordo. */
{
  const Fp = 120, Tp = 0.5;
  let st = { ph: 0, t: 0, xA: -0.5, xB: 0.5, vA: 0, vB: 0, mA: 50, mB: 80 };
  let S = null;
  const ro = $('ro-pattini');
  function report() {
    if (st.ph < 2) ro.innerHTML = 'Durante la spinta: <b class="cF">' + Fp + ' N</b> su ciascun pattinatore, in versi opposti.';
    else ro.innerHTML = '<b class="cv">v<sub>A</sub> = ' + num(Math.abs(st.vA), 2) + ' m/s</b> · <b class="cv">v<sub>B</sub> = ' + num(st.vB, 2) + ' m/s</b> · m<sub>A</sub>·v<sub>A</sub> = ' + num(st.mA * Math.abs(st.vA), 0) + ' kg·m/s · m<sub>B</sub>·v<sub>B</sub> = ' + num(st.mB * st.vB, 0) + ' kg·m/s';
  }
  // le masse si possono cambiare solo prima della spinta
  const getA = Lab.range('r-mA', v => v + ' kg', v => { if (st.ph === 0) { st.mA = v; if (S) S.render(); } });
  const getB = Lab.range('r-mB', v => v + ' kg', v => { if (st.ph === 0) { st.mB = v; if (S) S.render(); } });
  report();
  S = Lab.create($('fig-pattini'), {
    step(S, dt) {
      const half = 7.6;
      if (st.ph === 1) {
        const h = Math.min(dt, Tp - st.t);
        st.vA -= Fp / st.mA * h; st.vB += Fp / st.mB * h; st.t += h;
        if (st.t >= Tp - 1e-9) { st.ph = 2; }
        report();
      }
      if (st.ph >= 1) {
        st.xA = Math.max(-half, st.xA + st.vA * dt); st.xB = Math.min(half, st.xB + st.vB * dt);
      }
    },
    draw(S, c) {
      const { W, H } = S;
      // ppm = pixel per metro (16 m visibili), gy = linea del ghiaccio
      const ppm = Math.min(W / 16, (H - 70) / 2.6), gy = H - 40;
      const X = x => W / 2 + x * ppm;
      c.fillStyle = alpha(C.v, 0.1); c.fillRect(0, gy, W, H - gy);
      c.strokeStyle = alpha(C.v, 0.5); c.lineWidth = 2; c.beginPath(); c.moveTo(0, gy); c.lineTo(W, gy); c.stroke();
      const touching = st.ph <= 1;
      /* fig: un pattinatore in x (m), rivolto verso l'altro (dir); la statura cresce un po' con la massa (radice cubica).
         Mentre si spingono tendono le braccia: ognuno è spostato indietro della lunghezza del proprio braccio
         (fino al palmo, circa 8 unità davanti al polso) meno 0,5 m, così i palmi si toccano a metà quando i centri
         sono a ±0,5 m, cioè all'inizio della spinta. */
      const fig = (x, m, name, dir, o) => {
        const hh = 1.7 * ppm * Math.cbrt(m / 70), posa = touching ? 'tende' : 'piedi';
        const reach = Persone.mano(hh, { posa: 'tende' }).x - 12 * hh / 430;
        const cx = X(x) - dir * Math.max(0, reach - 0.5 * ppm);
        Persone.disegna(c, cx, gy, hh, Object.assign({ posa, dir, pattini: true }, o));
        // etichette verso l'esterno (A a sinistra, B a destra), così non si sovrappongono quando i due sono vicini
        text(c, name + ' · ' + m + ' kg', cx + dir * 10, gy + 18, { align: dir > 0 ? 'right' : 'left', color: C.muted, font: UIF });
        return { cx, sh: gy - hh * 0.8, hh };
      };
      const a = fig(st.xA, st.mA, 'A', 1, { testa: 'pony', busto: 'felpa', maglia: 'vernice', pelle: '#d4a181', scarpa: 'tennis' });
      const b = fig(st.xB, st.mB, 'B', -1, { testa: 'short-beard', busto: 'maglia', maglia: 'stoffa', pelle: '#915b3c', scarpa: 'tennis' });
      if (st.ph === 1) {
        const L = Fp * Math.min(0.6, ppm / 60);
        arrow(c, a.cx, a.sh - a.hh * 0.42, a.cx - L, a.sh - a.hh * 0.42, C.F, { width: 4, label: ['F', 'BA'], ldist: 20 });
        arrow(c, b.cx, b.sh - b.hh * 0.42, b.cx + L, b.sh - b.hh * 0.42, C.F, { width: 4, label: ['F', 'AB'], ldist: 20 });
      }
      if (st.ph === 0) text(c, 'Premi «Spingi»', W / 2, 24, { align: 'center', color: C.muted, font: '600 15px "Atkinson Hyperlegible Next", system-ui, sans-serif' });
      if (st.ph >= 1) {
        const k = 40, y = gy - a.hh - 30;
        if (Math.abs(st.vA) > 0.01) arrow(c, a.cx, y, a.cx + st.vA * k, y, C.v, { width: 3.5, label: ['v', 'A'], ldist: 18 });
        if (Math.abs(st.vB) > 0.01) arrow(c, b.cx, y, b.cx + st.vB * k, y, C.v, { width: 3.5, label: ['v', 'B'], ldist: 18 });
      }
    }
  });
  $('b-pattini').addEventListener('click', () => {
    st = { ph: 1, t: 0, xA: -0.5, xB: 0.5, vA: 0, vB: 0, mA: getA(), mB: getB() };
    $('b-pattini').textContent = 'Spingi di nuovo';
    report();
  });
}

/* ---------- 9. Il libro sul tavolo: chi agisce su chi ----------
   Libro di 1 kg fermo sul tavolo. Forze sul libro: peso P (Terra → libro), normale N (tavolo → libro),
   eventuale spinta della mano H; equilibrio verticale: N = P + H (primo principio, non terzo!).
   Le tre viste mostrano le forze sul libro e le due coppie azione-reazione: P con P' (libro → Terra)
   e N con N' (libro → tavolo). Gli oggetti non coinvolti nella vista vengono attenuati. Figura statica. */
{
  const P = 9.8;
  let mode = 0, S = null; // mode: 0 forze sul libro, 1 coppia del peso, 2 coppia del contatto
  const ro = $('ro-libro');
  function report() {
    const Hm = getH ? getH() : 0, N = P + Hm;
    const t = [
      'Sul libro: peso ' + num(P, 1) + ' N verso il basso' + (Hm > 0 ? ', spinta della mano ' + num(Hm, 1) + ' N verso il basso' : '') + ', normale ' + num(N, 1) + ' N verso l\'alto. Risultante nulla: il libro resta fermo.',
      'Coppia del peso: la Terra attira il libro con ' + num(P, 1) + ' N, il libro attira la Terra con ' + num(P, 1) + ' N. Le due forze agiscono su corpi diversi.',
      'Coppia del contatto: il tavolo spinge il libro verso l\'alto con ' + num(N, 1) + ' N, il libro preme sul tavolo verso il basso con ' + num(N, 1) + ' N.'
    ];
    ro.textContent = t[mode];
    if (S) S.render();
  }
  let getH = null;
  getH = Lab.range('r-H', v => num(v, 1) + ' N', report);
  S = Lab.create($('fig-libro'), {
    draw(S, c) {
      const { W, H } = S;
      const Hm = getH(), N = P + Hm;
      // fs = pixel per newton, scelto perché la forza massima (P + 15 N) occupi al più il 40% dell'altezza
      const fs = Math.min(9, (H * 0.4) / (P + 15));
      const cx = W / 2;
      const earthTop = H - 64, ER = Math.max(W, 600) * 1.4;
      const tw = Math.min(360, W * 0.72), ty = Math.round(H * 0.5), tth = 14;
      const bw = Math.min(130, W * 0.32), bh = 34, by = ty - bh;
      const dim = on => { c.globalAlpha = on ? 1 : 0.3; };
      // Terra
      dim(mode !== 2);
      const eg = c.createLinearGradient(0, earthTop, 0, H);
      eg.addColorStop(0, alpha(C.v, 0.45)); eg.addColorStop(1, alpha(C.v, 0.2));
      c.fillStyle = eg; c.beginPath(); c.arc(cx, earthTop + ER, ER, 0, Math.PI * 2); c.fill();
      text(c, 'Terra', 16, H - 20, { color: C.ink, font: '700 14px "Atkinson Hyperlegible Next", system-ui, sans-serif', halo: 'rgba(0,0,0,0)' });
      // tavolo
      dim(mode !== 1);
      Disegni.tavolo(c, cx - tw / 2, cx + tw / 2, ty, earthTop + 6);
      text(c, 'tavolo', cx - tw / 2 + 34, ty + tth + 16, { color: C.muted, font: UIF });
      // libro
      dim(true);
      Disegni.libro(c, cx, ty, bw, bh);
      // mano: il palmo è appoggiato sul libro, a sinistra delle frecce; l'avambraccio (manica) arriva dall'alto a sinistra,
      // inclinato di 30° sull'orizzontale. Come nelle persone, prima la mano e poi la manica, che copre il polso.
      if (Hm > 0 && mode === 0) {
        const hp = 480, u = hp / 430, wx = Math.max(cx - bw / 2 + 4, cx - 72), wy = by - 9 * u;  // hp: statura (px); (wx, wy) = polso
        const fa = Math.PI + 0.52;                                    // direzione dal polso verso il gomito
        Persone.disegnaMano(c, wx + Math.cos(fa) * 2 * u, wy + Math.sin(fa) * 2 * u, 0.12, hp);
        c.save(); c.translate(wx, wy); c.rotate(fa);
        c.fillStyle = Disegni.colori().stoffa; c.fillRect(0, -10 * u, Math.hypot(W, H), 20 * u); c.restore();
        text(c, 'mano', wx - 10, wy + 14 * u, { align: 'right', color: C.muted, font: UIF });
      }
      c.globalAlpha = 1;
      const mid = by + bh / 2;
      const lab = (s, x, y, al) => text(c, s, x, y, { align: al || 'left', color: C.ink, font: UIF });
      if (mode === 0) {
        arrow(c, cx - 18, mid, cx - 18, mid + P * fs, C.F, { width: 4, label: ['P'], lside: 0, ldist: 14 });
        lab('Terra sul libro', cx - 34, mid + P * fs, 'right');
        arrow(c, cx + 18, by + bh, cx + 18, by + bh - N * fs, C.F, { width: 4, label: ['N'], ldist: 14 });
        lab('tavolo sul libro', cx + 34, by + bh - N * fs + 4);
        if (Hm > 0) { arrow(c, cx, by - Hm * fs - 4, cx, by - 2, C.F, { width: 4 }); lab('mano sul libro', cx - 34, by - Hm * fs / 2 - 4, 'right'); }
      } else if (mode === 1) {
        arrow(c, cx, mid, cx, mid + P * fs, C.F, { width: 4, label: ['P'], lside: 0, ldist: 14 });
        lab('Terra sul libro', cx + 16, mid + 12);
        const ey = earthTop + 34;
        arrow(c, cx, ey, cx, ey - P * fs, C.F, { width: 4, label: ['P', "'"], lside: 0, ldist: 14 });
        lab('libro sulla Terra', cx + 16, ey - 8);
      } else {
        arrow(c, cx, by + bh, cx, by + bh - N * fs, C.F, { width: 4, label: ['N'], ldist: 14 });
        lab('tavolo sul libro', cx + 16, by + bh - N * fs + 4);
        arrow(c, cx + 50, ty + 2, cx + 50, ty + 2 + N * fs, C.F, { width: 4, label: ['N', "'"], ldist: 14 });
        lab('libro sul tavolo', cx + 66, ty + 2 + N * fs - 6);
      }
    }
  });
  report();
  const btns = [...document.querySelectorAll('#fig-libro ~ .ctl .seg button')];
  seg(btns, b => { mode = +b.dataset.mode; report(); });
}

/* ---------- 10. Quiz ----------
   Ogni domanda (.q) ha pulsanti; quello giusto ha l'attributo data-ok. Il clic colora la scelta
   e mostra la spiegazione scritta nell'attributo data-fb del pulsante. */
for (const q of document.querySelectorAll('.q')) {
  const fb = q.querySelector('.fb');
  const opts = [...q.querySelectorAll('.opts button')];
  opts.forEach(b => b.addEventListener('click', () => {
    opts.forEach(x => x.classList.remove('ok', 'no'));
    const ok = b.hasAttribute('data-ok');
    b.classList.add(ok ? 'ok' : 'no');
    fb.textContent = b.dataset.fb;
    fb.style.color = ok ? 'var(--ok)' : 'var(--no)';
  }));
}
}
