/* Simulazioni del capitolo «Sistemi di riferimento e relatività galileiana».
   Ogni blocco { } è una simulazione indipendente, legata a un <div class="fig"> di riferimento.html.
   Convenzioni comuni (le stesse del capitolo 1):
   - le grandezze fisiche sono in unità SI (m, s, m/s); la conversione in pixel avviene solo nel disegno;
   - sullo schermo y cresce verso il basso, nel mondo fisico verso l'alto: per questo compaiono segni meno;
   - ppm = pixel per metro; una "telecamera" (cam) è l'ascissa in metri del bordo sinistro della figura:
     un osservatore fermo ha la telecamera ferma, un osservatore in moto se la porta dietro;
   - i vettori velocità sono blu (C.v), le forze rosse (C.F), le accelerazioni viola (C.a);
     le forze apparenti sono rosse tratteggiate. */
{
const $ = id => document.getElementById(id);
const { C, arrow, text, grid, rrect, ball, alpha, num } = Lab;
const UIF = '600 13px "Atkinson Hyperlegible Next", system-ui, sans-serif';
const BIG = '600 15px "Atkinson Hyperlegible Next", system-ui, sans-serif';
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// Gruppo di pulsanti esclusivi (uno solo premuto): aggiorna aria-pressed e chiama on(pulsante)
function seg(btns, on) {
  btns.forEach(b => b.addEventListener('click', () => {
    btns.forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
    on(b);
  }));
}

// Omino stilizzato visto di lato, con i piedi in (x, y) e altezza h in pixel.
// dir = +1 guarda a destra, −1 a sinistra; ph = fase del passo (radianti), 0 = gambe unite.
function persona(c, x, y, h, col, dir = 1, ph = 0) {
  const hr = h * 0.11, hip = y - h * 0.47, sh = y - h * 0.78, sw = Math.sin(ph) * h * 0.16;
  c.save();
  c.strokeStyle = col; c.fillStyle = col; c.lineCap = 'round'; c.lineJoin = 'round';
  c.lineWidth = Math.max(2.5, h * 0.09);
  c.beginPath();
  c.moveTo(x + sw, y); c.lineTo(x, hip); c.lineTo(x - sw, y);         // gambe
  c.moveTo(x, hip); c.lineTo(x, sh);                                  // busto
  c.moveTo(x, sh + h * 0.04); c.lineTo(x - sw * 0.8 + dir * h * 0.04, hip + h * 0.04); // braccio
  c.stroke();
  c.beginPath(); c.arc(x + dir * h * 0.02, y - h + hr, hr, 0, Math.PI * 2); c.fill();
  c.restore();
}

// Parentesi orizzontale con etichetta, da x1 a x2 alla quota y (pixel); up = etichetta sopra o sotto
function bracket(c, x1, x2, y, label, col, up = true) {
  if (Math.abs(x2 - x1) < 2) return;
  c.save();
  c.strokeStyle = col; c.lineWidth = 1.5;
  const d = up ? 5 : -5;
  c.beginPath(); c.moveTo(x1, y + d); c.lineTo(x1, y); c.lineTo(x2, y); c.lineTo(x2, y + d); c.stroke();
  c.restore();
  text(c, label, (x1 + x2) / 2, y + (up ? -10 : 12), { align: 'center', color: col, font: 'italic 600 15px "Atkinson Hyperlegible Next", system-ui, sans-serif' });
}

/* ---------- 1. Lancio verticale dal vagone (in cima alla pagina) ----------
   Una ragazza su un vagone scoperto che viaggia a velocità costante V lancia una palla verso l'alto con u = 6 m/s.
   Modello: caduta libera senza aria, y(t) = h0 + u t − g t²/2; in orizzontale la palla conserva la velocità
   del vagone (principio d'inerzia), quindi resta sempre sopra la mano della ragazza.
   La figura ha due riquadri: sopra il sistema di terra (telecamera ferma), sotto il sistema del vagone
   (telecamera che si muove con il vagone: è il terreno a scorrere all'indietro).
   Il vagone ricompare da sinistra quando esce a destra; i lanci partono solo se la palla ricade dentro la figura. */
{
  const g = 9.8, u = 6, Lw = 6, deck = 1.0, hand = 1.3, hx = 0.4; // m/s², m/s, lunghezza vagone, altezza pianale, mano sopra il pianale, mano davanti al centro (m)
  const Tf = 2 * u / g;                                             // tempo di volo (s)
  const st = { xw: 4, xu: 0, fly: false, t: 0, pause: 0.5, trail: [], scia: true, vw: 20 };
  let V = 3;
  Lab.range('r-lancio-V', v => num(v, 1) + ' m/s', v => { V = v; });
  $('c-lancio-scia').addEventListener('change', e => { st.scia = e.target.checked; });
  // altezza della palla sopra il pianale e sua velocità verticale al tempo t del volo
  const yb = t => hand + u * t - g * t * t / 2, vyb = t => u - g * t;
  Lab.create($('fig-lancio'), {
    resize(S) {
      st.ppm = Math.max(14, Math.min(S.W / 16, (S.H / 2 - 34) / (deck + hand + u * u / (2 * g) + 0.9)));
      st.vw = S.W / st.ppm; // metri visibili
    },
    step(S, dt) {
      st.xw += V * dt; st.xu += V * dt;
      if (V === 0 && (st.xw < Lw / 2 || st.xw > st.vw - Lw / 2)) st.xw = st.vw / 2; // fermo: deve stare in vista
      if (!st.fly && st.xw - Lw / 2 > st.vw) st.xw = -Lw / 2;                       // ricompare da sinistra
      if (st.fly) {
        st.t += dt;
        if (st.t >= Tf) { st.fly = false; st.pause = 0; }
        else st.trail.push([st.xw + hx, st.t]);
      } else {
        st.pause += dt;
        // si lancia solo se il volo intero (spostamento V·Tf) resta dentro la figura
        if (st.pause > 0.7 && st.xw > Lw / 2 && st.xw + hx + V * Tf < st.vw - 0.5) { st.fly = true; st.t = 0; st.trail = []; }
      }
    },
    draw(S, c) {
      const { W, H } = S, ppm = st.ppm, half = H / 2;
      // pan = 0: riquadro di terra; pan = 1: riquadro del vagone
      for (let pan = 0; pan < 2; pan++) {
        const top = pan * half, gy = top + half - 22;           // linea del terreno
        const cam = pan === 0 ? 0 : st.xw - st.vw / 2;           // ascissa del bordo sinistro (m)
        const X = x => (x - cam) * ppm, Y = h => gy - h * ppm;   // h = altezza sopra il terreno (m)
        c.save();
        c.beginPath(); c.rect(0, top, W, half); c.clip();
        // pali lungo la ferrovia, ogni 3 m: fermi nel riquadro di terra, scorrono in quello del vagone
        const off = pan === 0 ? 0 : st.xu - st.xw;               // nel riquadro del vagone si usa la posizione non "riavvolta"
        const p0 = Math.floor((cam + off) / 3) * 3;
        for (let m = p0; m < cam + off + st.vw + 3; m += 3) {
          const x = X(m - off);
          c.strokeStyle = alpha(C.muted, 0.45); c.lineWidth = 2;
          c.beginPath(); c.moveTo(x, gy); c.lineTo(x, Y(3.2)); c.stroke();
        }
        c.fillStyle = alpha(C.obj, 0.1); c.fillRect(0, gy, W, top + half - gy);
        c.strokeStyle = C.obj; c.lineWidth = 2; c.beginPath(); c.moveTo(0, gy); c.lineTo(W, gy); c.stroke();
        // vagone: pianale e ruote
        const x0 = X(st.xw - Lw / 2), x1 = X(st.xw + Lw / 2), wr = Math.max(4, 0.32 * ppm);
        c.fillStyle = C.obj;
        rrect(c, x0, Y(deck), x1 - x0, 0.28 * ppm, 3); c.fill();
        for (const f of [0.2, 0.8]) { c.beginPath(); c.arc(x0 + (x1 - x0) * f, gy - wr, wr, 0, Math.PI * 2); c.fill(); }
        // ragazza al centro del vagone
        persona(c, X(st.xw), Y(deck), 1.6 * ppm, C.obj, 1);
        // braccio teso verso la mano (dove la palla parte e ritorna)
        c.strokeStyle = C.obj; c.lineWidth = Math.max(2.5, 0.14 * ppm); c.lineCap = 'round';
        c.beginPath(); c.moveTo(X(st.xw), Y(deck + 1.6 * 0.76)); c.lineTo(X(st.xw + hx), Y(deck + hand)); c.stroke();
        // traiettoria: punti della palla, ciascuno disegnato dove l'ha vista l'osservatore di quel riquadro
        if (st.scia) {
          for (let i = 0; i < st.trail.length; i += 2) {
            const [xa, t] = st.trail[i];
            const x = pan === 0 ? xa : st.xw + hx;               // dal vagone la palla ha sempre la stessa ascissa
            c.fillStyle = alpha(C.v, 0.45); c.beginPath(); c.arc(X(x), Y(deck + yb(t)), 2.5, 0, Math.PI * 2); c.fill();
          }
        }
        // palla: in volo, oppure in mano
        const t = st.fly ? st.t : 0, bx = X(st.xw + hx), by = Y(deck + yb(t)), br = Math.max(5, 0.17 * ppm);
        ball(c, bx, by, br, C.F, C.objhi);
        // velocità della palla misurata da questo osservatore: (V, vy) da terra, (0, vy) dal vagone
        const k = ppm * 0.28;
        if (st.fly) arrow(c, bx, by, bx + (pan === 0 ? V : 0) * k, by - vyb(t) * k, C.v, { width: 3, label: ['v'], ldist: 14 });
        // velocità del vagone (da terra) o del terreno (dal vagone)
        if (V > 0) {
          if (pan === 0) arrow(c, x1 + 8, Y(deck) + 4, x1 + 8 + V * k, Y(deck) + 4, C.v, { width: 3, label: ['V'] });
          else text(c, '← il terreno scorre all\'indietro a ' + num(V, 1) + ' m/s', 12, gy + 12, { color: C.muted, font: UIF });
        }
        text(c, pan === 0 ? 'Visto da terra' : 'Visto dal vagone', 12, top + 18, { font: BIG });
        c.restore();
      }
      c.strokeStyle = C.line; c.lineWidth = 1; c.beginPath(); c.moveTo(0, Math.round(half) + 0.5); c.lineTo(W, Math.round(half) + 0.5); c.stroke();
    }
  });
}

/* ---------- 2. Coordinate di due punti in un sistema di assi spostabile ----------
   Una pianta vista dall'alto, con griglia di 1 m. L'origine O e i punti P, Q si trascinano (agganciati al mezzo metro);
   il cursore ruota gli assi di un angolo θ. Le coordinate di un punto si ottengono proiettando il vettore OP
   sugli assi: x = dx·cosθ + dy·senθ, y = −dx·senθ + dy·cosθ. La distanza PQ = √(Δx² + Δy²) non dipende dagli assi.
   Figura statica: si ridisegna solo quando cambia qualcosa. */
{
  const start = () => ({ O: { x: -4, y: -3 }, P: { x: 2, y: 1.5 }, Q: { x: -1.5, y: 3 } });
  let pts = start(), th = 0, sc = 36, sel = null, S;
  const ro = $('ro-origine');
  const scr = p => ({ x: S.W / 2 + p.x * sc, y: S.H / 2 - p.y * sc });          // metri → pixel
  const coord = p => {                                                          // coordinate di p negli assi ruotati
    const dx = p.x - pts.O.x, dy = p.y - pts.O.y, cs = Math.cos(th), sn = Math.sin(th);
    return { x: dx * cs + dy * sn, y: -dx * sn + dy * cs };
  };
  const hit = p => {
    let best = null, bd = 24;
    for (const k of ['P', 'Q', 'O']) { const s = scr(pts[k]), d = Math.hypot(s.x - p.x, s.y - p.y); if (d < bd) { bd = d; best = k; } }
    return best;
  };
  function report() {
    const a = coord(pts.P), b = coord(pts.Q), d = Math.hypot(pts.P.x - pts.Q.x, pts.P.y - pts.Q.y);
    ro.innerHTML = '<b>P = (' + num(a.x, 1) + ' m; ' + num(a.y, 1) + ' m)</b> · <b>Q = (' + num(b.x, 1) + ' m; ' + num(b.y, 1) + ' m)</b> · distanza PQ = <b>' + num(d, 2) + ' m</b>';
  }
  S = Lab.create($('fig-origine'), {
    resize(S) { sc = clamp(Math.min(S.W, S.H) / 10, 24, 44); },
    hover(S, p) { return !!hit(p); },
    down(S, p) { sel = hit(p); return sel ? true : false; },
    move(S, p) {
      const lx = (S.W / 2 - 12) / sc, ly = (S.H / 2 - 12) / sc;
      pts[sel] = { x: Math.round(clamp((p.x - S.W / 2) / sc, -lx, lx) * 2) / 2, y: Math.round(clamp((S.H / 2 - p.y) / sc, -ly, ly) * 2) / 2 };
      report();
    },
    up() { sel = null; },
    draw(S, c) {
      const { W, H } = S;
      grid(c, W, H, sc, C.grid, W / 2, H / 2);
      // versori degli assi sullo schermo (y verso il basso): x fisico (cosθ, senθ) → (cosθ, −senθ); y fisico (−senθ, cosθ) → (−senθ, −cosθ)
      const o = scr(pts.O), ex = { x: Math.cos(th), y: -Math.sin(th) }, ey = { x: -Math.sin(th), y: -Math.cos(th) };
      const far = Math.hypot(W, H);
      // assi lunghi, sottili, e tacche ogni metro con numeri ogni 2 m
      c.strokeStyle = alpha(C.ink, 0.35); c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(o.x - ex.x * far, o.y - ex.y * far); c.lineTo(o.x + ex.x * far, o.y + ex.y * far);
      c.moveTo(o.x - ey.x * far, o.y - ey.y * far); c.lineTo(o.x + ey.x * far, o.y + ey.y * far);
      c.stroke();
      const n = Math.ceil(far / sc);
      for (let k = -n; k <= n; k++) {
        if (!k) continue;
        for (const [e, f] of [[ex, ey], [ey, ex]]) {
          const tx = o.x + e.x * k * sc, ty = o.y + e.y * k * sc;
          if (tx < -10 || tx > W + 10 || ty < -10 || ty > H + 10) continue;
          c.strokeStyle = alpha(C.ink, 0.5); c.beginPath(); c.moveTo(tx - f.x * 4, ty - f.y * 4); c.lineTo(tx + f.x * 4, ty + f.y * 4); c.stroke();
          if (k % 2 === 0) text(c, String(k), tx - f.x * 13, ty - f.y * 13, { align: 'center', color: C.muted, font: '600 11px "Atkinson Hyperlegible Next", system-ui, sans-serif' });
        }
      }
      // proiezioni di P sugli assi
      const a = coord(pts.P), p = scr(pts.P);
      const fx = { x: o.x + ex.x * a.x * sc, y: o.y + ex.y * a.x * sc }, fy = { x: o.x + ey.x * a.y * sc, y: o.y + ey.y * a.y * sc };
      c.save(); c.setLineDash([5, 4]); c.strokeStyle = C.muted; c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(fx.x, fx.y); c.moveTo(p.x, p.y); c.lineTo(fy.x, fy.y); c.stroke();
      // segmento PQ
      const q = scr(pts.Q);
      c.strokeStyle = alpha(C.ink, 0.6); c.setLineDash([2, 4]); c.lineWidth = 2;
      c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(q.x, q.y); c.stroke();
      c.restore();
      text(c, 'x = ' + num(a.x, 1), fx.x + ey.x * -14, fx.y + ey.y * -14, { align: 'center', color: C.muted, font: UIF });
      text(c, 'y = ' + num(a.y, 1), fy.x + ex.x * -22, fy.y + ex.y * -22, { align: 'center', color: C.muted, font: UIF });
      // frecce degli assi a partire dall'origine
      const L = 2.2 * sc;
      arrow(c, o.x, o.y, o.x + ex.x * L, o.y + ex.y * L, C.ink, { width: 2.5 });
      arrow(c, o.x, o.y, o.x + ey.x * L, o.y + ey.y * L, C.ink, { width: 2.5 });
      text(c, 'x', o.x + ex.x * (L + 14), o.y + ex.y * (L + 14), { align: 'center', font: 'italic 600 16px "Atkinson Hyperlegible Next", system-ui, sans-serif' });
      text(c, 'y', o.x + ey.x * (L + 14), o.y + ey.y * (L + 14), { align: 'center', font: 'italic 600 16px "Atkinson Hyperlegible Next", system-ui, sans-serif' });
      // origine e punti (cerchi trascinabili)
      c.fillStyle = C.paper; c.strokeStyle = C.ink; c.lineWidth = 2.5;
      c.beginPath(); c.arc(o.x, o.y, sel === 'O' ? 9 : 7, 0, Math.PI * 2); c.fill(); c.stroke();
      text(c, 'O', o.x - 14, o.y + 14, { align: 'center', font: BIG });
      for (const k of ['P', 'Q']) {
        const s = scr(pts[k]);
        ball(c, s.x, s.y, sel === k ? 10 : 8, C.obj, C.objhi);
        text(c, k, s.x + 14, s.y - 12, { font: BIG });
      }
    }
  });
  report();
  Lab.range('r-rot', v => v + '°', v => { th = v * Math.PI / 180; report(); if (S) S.render(); });
  $('b-origine-reset').addEventListener('click', () => { pts = start(); report(); S.render(); });
}

/* ---------- 3. Tapis roulant: composizione delle velocità ----------
   Il tappeto (lungo 16 m) scorre a V rispetto al pavimento; il viaggiatore cammina a v′ rispetto al tappeto.
   Rispetto al pavimento la sua velocità è v = v′ + V (moto rettilineo uniforme).
   Due osservatori: dal pavimento la telecamera è ferma; dal tappeto la telecamera trasla a velocità V,
   quindi un punto del pavimento in x appare in x − V t. Le sagome sono posizioni a intervalli di 1 s. */
{
  const xa = 2, xb = 18;                                   // inizio e fine del tappeto (m, sistema del pavimento)
  let V = 0.8, vp = 1.2, view = 0;
  let st = null;
  const ro = $('ro-tappeto');
  function reset() {
    const v = vp + V;
    const x0 = v >= 0 ? xa + 0.6 : xb - 0.6;               // parte dal capo da cui si allontana
    st = { t: 0, x: x0, x0, ghosts: [[x0, 0]], gT: 0 };
  }
  function report() {
    const v = vp + V;
    let s = '<b>v = v′ + V = ' + num(vp, 1) + ' + ' + num(V, 1) + ' = ' + num(v, 1) + ' m/s</b> rispetto al pavimento';
    if (Math.abs(v) < 0.05) s += ' · il viaggiatore è fermo rispetto al pavimento, pur camminando!';
    else if (v < 0) s += ' · va all\'indietro rispetto al pavimento';
    if (view === 1) s += ' · Dal tappeto si vede solo il passo del viaggiatore, v′ = ' + num(vp, 1) + ' m/s: è il pavimento a scorrere a ' + num(-V, 1) + ' m/s.';
    ro.innerHTML = s;
  }
  Lab.range('r-tap-V', x => num(x, 1) + ' m/s', x => { V = x; reset(); report(); });
  Lab.range('r-tap-v', x => num(x, 1) + ' m/s', x => { vp = x; reset(); report(); });
  const S = Lab.create($('fig-tappeto'), {
    step(S, dt) {
      st.t += dt; st.x += (vp + V) * dt;
      st.gT += dt;
      if (st.gT >= 1) { st.gT -= 1; st.ghosts.push([st.x, st.t]); }
      if (st.x > xb + 0.4 || st.x < xa - 0.4 || st.t > 14) reset();
    },
    draw(S, c) {
      const { W, H } = S;
      const ppm = Math.max(16, W / 20), vw = W / ppm;
      // telecamera: dal pavimento ferma sul tappeto; dal tappeto parte dallo stesso punto e trasla con V
      const camG = (xa + xb) / 2 - vw / 2;
      const cam0 = view === 0 ? camG : st.x0 - (vp >= 0 ? 0.3 : 0.7) * vw;
      const sh = view === 0 ? 0 : V * st.t;                  // spostamento della telecamera (m)
      const X = x => (x - cam0 - sh) * ppm;                   // x nel sistema del pavimento → pixel
      const fy = H - 46, by = fy - 10;                         // pavimento e superficie del tappeto (px)
      // pavimento con tacche ogni metro
      c.fillStyle = alpha(C.obj, 0.1); c.fillRect(0, fy, W, H - fy);
      c.strokeStyle = C.obj; c.lineWidth = 2; c.beginPath(); c.moveTo(0, fy); c.lineTo(W, fy); c.stroke();
      for (let m = Math.floor(cam0 + sh); m < cam0 + sh + vw + 1; m++) {
        const x = X(m);
        c.strokeStyle = C.muted; c.lineWidth = 1; c.beginPath(); c.moveTo(x, fy); c.lineTo(x, fy + 7); c.stroke();
        if (m % (ppm < 30 ? 4 : 2) === 0) text(c, m + ' m', x, fy + 20, { align: 'center', color: C.muted, font: UIF });
      }
      // tappeto: corpo e strisce che scorrono con lui (posizione delle strisce = k·0,5 m + V t)
      const ta = X(xa), tb = X(xb);
      c.fillStyle = alpha(C.v, 0.1); rrect(c, ta, by, tb - ta, fy - by, 5); c.fill();
      c.strokeStyle = C.obj; c.lineWidth = 2; rrect(c, ta, by, tb - ta, fy - by, 5); c.stroke();
      const sp = 0.5, ph = ((V * st.t) % sp + sp) % sp;
      c.strokeStyle = alpha(C.obj, 0.45); c.lineWidth = 2;
      c.beginPath();
      for (let m = xa + ph; m < xb; m += sp) { const x = X(m); c.moveTo(x, by + 2); c.lineTo(x - 4, fy - 2); }
      c.stroke();
      // sagome a intervalli di 1 s: in ciascun sistema vanno lasciate dove quell'osservatore ha visto il viaggiatore
      const h = Math.min(1.7 * ppm, H * 0.5);
      for (const [gx, gt] of st.ghosts) {
        const x = view === 0 ? X(gx) : X(gx - V * gt + V * st.t);
        persona(c, x, by, h, alpha(C.obj, 0.2), vp >= 0 ? 1 : -1);
      }
      // viaggiatore: la fase del passo dipende dalla strada fatta rispetto al tappeto
      const xr = st.x - st.x0 - V * st.t, px = X(st.x);
      persona(c, px, by, h, C.obj, vp >= 0 ? 1 : -1, Math.abs(vp) > 0.01 ? xr * 4.5 : 0);
      // frecce delle velocità (k = pixel per m/s)
      const k = clamp(ppm * 0.95, 26, 60), ay = by - h - 18;
      if (view === 0) {
        if (Math.abs(vp) > 0.01) arrow(c, px, ay, px + vp * k, ay, alpha(C.v, 0.55), { width: 3, label: ['v′'] });
        if (V > 0.01) arrow(c, px + vp * k, ay - 22, px + (vp + V) * k, ay - 22, alpha(C.v, 0.55), { width: 3, dash: [5, 4], label: ['V'] });
        if (Math.abs(vp + V) > 0.01) arrow(c, px, ay - 46, px + (vp + V) * k, ay - 46, C.v, { width: 4.5, label: ['v'] });
        if (V > 0.01) arrow(c, ta + 12, fy + 30, ta + 12 + V * k, fy + 30, C.v, { width: 3, label: ['V'] });
      } else {
        if (Math.abs(vp) > 0.01) arrow(c, px, ay, px + vp * k, ay, C.v, { width: 4.5, label: ['v′'] });
        if (V > 0.01) text(c, '← il pavimento scorre all\'indietro', 12, 20, { color: C.muted, font: UIF });
      }
    }
  });
  report();
  seg([$('b-tap-terra'), $('b-tap-tappeto')], b => { view = b.id === 'b-tap-tappeto' ? 1 : 0; report(); S.render(); });
}

/* ---------- 4. Trasformazioni di Galileo: due righelli ----------
   S è fermo (righello in basso); S′ trasla con velocità V lungo x, e a t = 0 le origini coincidono.
   L'oggetto P parte da x = 2 m con velocità v (misurata in S): x(t) = 2 + v t.
   In S′ la sua posizione è x′ = x − V t e la sua velocità v′ = v − V. Il tempo è lo stesso per i due (t′ = t).
   L'animazione si ferma dopo 8 s o quando P o O′ escono dalla figura. */
{
  const x0 = 2, Tmax = 8;
  let V = 1, v = 2, st = { t: 0, run: true };
  const ro = $('ro-trasf'), bp = $('b-trasf-pausa');
  function report() {
    const x = x0 + v * st.t, xp = x - V * st.t;
    ro.innerHTML = '<i>t</i> = <i>t</i>′ = ' + num(st.t, 1) + ' s · <b><i>x</i> = ' + num(x, 1) + ' m</b> · <i>V t</i> = ' + num(V * st.t, 1) + ' m · <b><i>x</i>′ = <i>x</i> − <i>V t</i> = ' + num(xp, 1) + ' m</b> · <i>v</i>′ = <i>v</i> − <i>V</i> = ' + num(v - V, 1) + ' m/s';
  }
  const restart = () => { st = { t: 0, run: true }; bp.textContent = 'Pausa'; report(); };
  Lab.range('r-tr-V', x => num(x, 1) + ' m/s', x => { V = x; restart(); });
  Lab.range('r-tr-v', x => num(x, 1) + ' m/s', x => { v = x; restart(); });
  let vwm = 20; // metri visibili, aggiornati nel disegno
  const S = Lab.create($('fig-trasf'), {
    step(S, dt) {
      if (!st.run) return;
      st.t += dt;
      const x = x0 + v * st.t;
      if (st.t >= Tmax || x > vwm - 1.6 || x < -0.6 || V * st.t > vwm - 1.6) st.run = false;
      report();
    },
    draw(S, c) {
      const { W, H } = S;
      const ppm = Math.max(16, (W - 30) / 21); vwm = (W - 30) / ppm;
      const X = x => 30 + x * ppm;                             // l'origine di S sta a 30 px dal bordo
      const yS = H - 52, yP = H * 0.5, yS2 = H * 0.24;         // righello di S, binario di P, righello di S′
      const x = x0 + v * st.t, xO2 = V * st.t, xp = x - xO2;
      // righello: asse con tacche ogni metro, numeri ogni 2 m; origin = posizione dello zero (m in S)
      function ruler(y, origin, name) {
        c.strokeStyle = C.ink; c.lineWidth = 2;
        c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke();
        for (let k = Math.floor(-origin - 2); X(origin + k) < W + 10; k++) {
          const px = X(origin + k);
          if (px < -10) continue;
          c.lineWidth = k % 2 ? 1 : 1.6; c.beginPath(); c.moveTo(px, y); c.lineTo(px, y + (k % 2 ? 5 : 9)); c.stroke();
          if (k % 2 === 0) text(c, String(k), px, y + 20, { align: 'center', color: k ? C.muted : C.ink, font: UIF });
        }
        // origine e nome del sistema
        c.fillStyle = C.ink; c.beginPath(); c.arc(X(origin), y, 4.5, 0, Math.PI * 2); c.fill();
        text(c, name, X(origin) + 8, y - 12, { font: BIG });
      }
      // carrello che porta il righello di S′
      const cw = Math.max(40, 1.6 * ppm);
      c.fillStyle = alpha(C.obj, 0.18); rrect(c, X(xO2) - cw / 2, yS2 - 26, cw, 22, 5); c.fill();
      ruler(yS2, xO2, 'O′ (S′)');
      ruler(yS, 0, 'O (S)');
      // P e le sue proiezioni sui due righelli
      const px = X(x);
      c.save(); c.setLineDash([4, 4]); c.strokeStyle = C.muted; c.lineWidth = 1.2;
      c.beginPath(); c.moveTo(px, yS2); c.lineTo(px, yS); c.stroke(); c.restore();
      ball(c, px, yP, 10, C.obj, C.objhi);
      text(c, 'P', px + 14, yP - 14, { font: BIG });
      if (Math.abs(v) > 0.01) arrow(c, px, yP + 22, px + v * ppm * 0.6, yP + 22, C.v, { width: 3, label: ['v'] });
      if (V > 0.01) arrow(c, X(xO2), yS2 - 36, X(xO2) + V * ppm * 0.6, yS2 - 36, C.v, { width: 3, label: ['V'] });
      // parentesi: x su S, V t tra le origini (sotto S), x′ su S′
      bracket(c, X(0), px, yS - 30, 'x', C.ink, true);
      bracket(c, X(0), X(xO2), yS + 32, 'V t', C.muted, false);
      bracket(c, X(xO2), px, yS2 + 32, 'x′', C.ink, false);
      if (!st.run && st.t > 0) text(c, 't = ' + num(st.t, 1) + ' s', W - 12, 18, { align: 'right', color: C.muted, font: UIF });
    }
  });
  report();
  $('b-trasf').addEventListener('click', restart);
  bp.addEventListener('click', () => {
    if (st.run) { st.run = false; bp.textContent = 'Continua'; }
    else if (st.t < Tmax) { st.run = true; bp.textContent = 'Pausa'; S.play(); }
  });
}

/* ---------- 5. La cabina della nave: indovina come si muove ----------
   Gioco ispirato all'esperimento mentale di Galileo. Lo stato nascosto è: nave ferma, in moto uniforme,
   oppure in accelerazione A = 1,5 m/s² verso prua (destra). Tutto è calcolato NEL SISTEMA DELLA NAVE:
   se la nave accelera, ogni oggetto sente in più un'accelerazione apparente −A (verso poppa).
   - lampada: pendolo smorzato, L θ'' = −g senθ − A cosθ (θ > 0 verso prua); a regime tanθ = −A/g;
   - gocce: cadono da ferme, y = h − g t²/2, x = x_rubinetto − A t²/2;
   - pallina sul pavimento liscio: accelerazione −A, rimbalzi sulle pareti con coefficiente 0,5.
   Con A = 0 le formule non contengono la velocità della nave: ferma e moto uniforme danno la STESSA scena.
   Solo l'oblò, aperto dopo la risposta, mostra il mare che scorre. */
{
  const g = 9.8, Wc = 6, Hc = 2.6, Lp = 0.8, xf = 3.6, yf = 2.15, yT = 0.75, gw = 0.07; // cabina (m), lampada, rubinetto, tavolo, mezza larghezza bicchiere
  const names = ['ferma', 'in moto a velocità costante', 'in accelerazione'];
  let st;
  const ro = $('ro-nave');
  function nuova() {
    const r = Math.random();
    const mode = r < 0.3 ? 0 : r < 0.65 ? 1 : 2;
    st = {
      mode, A: mode === 2 ? 1.5 : 0, v: mode === 0 ? 0 : mode === 1 ? 3 + Math.round(Math.random() * 6) : 2,
      s: 0, th: 0.12, om: 0, drops: [], dT: 0, puddle: 0, bx: 1.4, bv: 0, open: false, t: 0
    };
    ro.textContent = 'Osserva la cabina, poi scegli una risposta.';
  }
  nuova();
  const S = Lab.create($('fig-nave'), {
    step(S, dt) {
      st.t += dt;
      st.v += st.A * dt; st.s += st.v * dt;                     // moto della nave rispetto al mare (serve solo all'oblò)
      // lampada (Eulero semi-implicito, con smorzamento 1,5/s)
      const al = -(g * Math.sin(st.th) + st.A * Math.cos(st.th)) / Lp - 1.5 * st.om;
      st.om += al * dt; st.th += st.om * dt;
      // gocce: una ogni 0,5 s
      st.dT += dt;
      if (st.dT > 0.5) { st.dT = 0; st.drops.push(0); }
      st.drops = st.drops.map(t => t + dt).filter(t => {
        const y = yf - g * t * t / 2, x = xf - st.A * t * t / 2;
        if (y > yT) return true;
        if (Math.abs(x - xf) > gw) st.puddle = Math.min(0.45, st.puddle + 0.02); // goccia fuori dal bicchiere
        return false;
      });
      // pallina sul pavimento
      st.bv += -st.A * dt; st.bx += st.bv * dt;
      const r = 0.15;
      if (st.bx < r) { st.bx = r; st.bv = Math.abs(st.bv) * 0.5; }
      if (st.bx > Wc - r) { st.bx = Wc - r; st.bv = -Math.abs(st.bv) * 0.5; }
    },
    draw(S, c) {
      const { W, H } = S;
      const ppm = Math.min((W - 24) / Wc, (H - 26) / Hc), ox = (W - Wc * ppm) / 2, fy = H - 12;
      const X = x => ox + x * ppm, Y = y => fy - y * ppm;
      // pareti, soffitto e pavimento in legno
      c.fillStyle = alpha(C.obj, 0.06); c.fillRect(X(0), Y(Hc), Wc * ppm, Hc * ppm);
      c.strokeStyle = alpha(C.obj, 0.12); c.lineWidth = 1;
      for (let y = 0.3; y < Hc; y += 0.3) { c.beginPath(); c.moveTo(X(0), Y(y)); c.lineTo(X(Wc), Y(y)); c.stroke(); }
      c.strokeStyle = C.obj; c.lineWidth = 3; c.strokeRect(X(0), Y(Hc), Wc * ppm, Hc * ppm);
      text(c, '← poppa', X(0) + 8, Y(Hc) + 16, { color: C.muted, font: UIF });
      text(c, 'prua →', X(Wc) - 8, Y(Hc) + 16, { align: 'right', color: C.muted, font: UIF });
      // oblò sulla parete di fondo: chiuso da un coperchio finché non si risponde
      const pr = 0.36 * ppm, pxo = X(1.0), pyo = Y(1.65);
      c.save();
      c.beginPath(); c.arc(pxo, pyo, pr, 0, Math.PI * 2); c.clip();
      if (st.open) {
        c.fillStyle = alpha(C.v, 0.12); c.fillRect(pxo - pr, pyo - pr, 2 * pr, 2 * pr);
        c.fillStyle = alpha(C.v, 0.35); c.fillRect(pxo - pr, pyo + pr * 0.1, 2 * pr, pr);
        // creste delle onde ogni 1,5 m, che scorrono verso poppa alla velocità della nave (scala ridotta: è lontano)
        const k = ppm * 0.5, sp = 1.5 * k, ph = ((-st.s * k) % sp + sp) % sp;
        c.strokeStyle = C.v; c.lineWidth = 2;
        for (let row = 0; row < 3; row++) {
          const y = pyo + pr * (0.3 + row * 0.25);
          for (let x = pxo - pr - sp + ph + row * sp / 3; x < pxo + pr + sp; x += sp) { c.beginPath(); c.arc(x, y + 4, 6, Math.PI * 1.15, Math.PI * 1.85); c.stroke(); }
        }
      } else {
        c.fillStyle = alpha(C.obj, 0.55); c.fillRect(pxo - pr, pyo - pr, 2 * pr, 2 * pr);
        c.strokeStyle = alpha(C.objhi, 0.6); c.lineWidth = 2;
        c.beginPath(); c.moveTo(pxo - pr, pyo); c.lineTo(pxo + pr, pyo); c.moveTo(pxo, pyo - pr); c.lineTo(pxo, pyo + pr); c.stroke();
      }
      c.restore();
      c.strokeStyle = C.obj; c.lineWidth = 4; c.beginPath(); c.arc(pxo, pyo, pr, 0, Math.PI * 2); c.stroke();
      // lampada appesa al soffitto
      const hx = X(2.2), hy = Y(Hc), lx = hx + Math.sin(st.th) * Lp * ppm, ly = hy + Math.cos(st.th) * Lp * ppm;
      c.strokeStyle = C.obj; c.lineWidth = 2; c.beginPath(); c.moveTo(hx, hy); c.lineTo(lx, ly); c.stroke();
      c.save(); c.translate(lx, ly); c.rotate(-st.th);
      c.fillStyle = C.obj; c.beginPath(); c.moveTo(-0.16 * ppm, 0.14 * ppm); c.lineTo(0.16 * ppm, 0.14 * ppm); c.lineTo(0.06 * ppm, 0); c.lineTo(-0.06 * ppm, 0); c.closePath(); c.fill();
      c.restore();
      // verticale di riferimento, tratteggiata
      c.save(); c.setLineDash([3, 4]); c.strokeStyle = alpha(C.muted, 0.6); c.lineWidth = 1;
      c.beginPath(); c.moveTo(hx, hy); c.lineTo(hx, hy + (Lp + 0.2) * ppm); c.stroke(); c.restore();
      // tavolo, pozza d'acqua, bicchiere e rubinetto
      c.fillStyle = C.obj; c.fillRect(X(xf - 0.7), Y(yT), 1.4 * ppm, 0.06 * ppm);
      c.fillRect(X(xf - 0.62), Y(yT), 0.06 * ppm, yT * ppm); c.fillRect(X(xf + 0.56), Y(yT), 0.06 * ppm, yT * ppm);
      if (st.puddle > 0) { c.fillStyle = alpha(C.v, 0.35); c.beginPath(); c.ellipse(X(xf - 0.22), Y(yT) - 2, st.puddle * ppm * 0.5, 3, 0, 0, Math.PI * 2); c.fill(); }
      c.strokeStyle = C.obj; c.lineWidth = 2; c.fillStyle = alpha(C.v, 0.25);
      c.beginPath(); c.moveTo(X(xf - gw), Y(yT + 0.22)); c.lineTo(X(xf - gw * 0.8), Y(yT)); c.lineTo(X(xf + gw * 0.8), Y(yT)); c.lineTo(X(xf + gw), Y(yT + 0.22)); c.stroke();
      c.fillRect(X(xf - gw * 0.85), Y(yT + 0.1), gw * 1.7 * ppm, 0.1 * ppm);
      c.fillStyle = C.obj; c.fillRect(X(xf) - 3, Y(Hc), 6, (Hc - yf) * ppm); c.fillRect(X(xf) - 7, Y(yf) - 4, 14, 5);
      for (const t of st.drops) {
        const y = yf - g * t * t / 2, x = xf - st.A * t * t / 2;
        c.fillStyle = C.v; c.beginPath(); c.ellipse(X(x), Y(y), 2.5, 4, 0, 0, Math.PI * 2); c.fill();
      }
      // pallina sul pavimento
      const br = 0.15 * ppm;
      ball(c, X(st.bx), fy - br, br, C.F, C.objhi);
    }
  });
  document.querySelectorAll('#fig-nave ~ .ctl button[data-g]').forEach(b => b.addEventListener('click', () => {
    const gss = +b.dataset.g, m = st.mode;
    const kmh = Math.round(st.v * 3.6);
    let s;
    if (m === 2) s = gss === 2 ? 'Esatto: la nave accelera. La lampada inclinata verso poppa, le gocce che mancano il bicchiere e la pallina che rotola indietro la tradiscono.'
      : 'No: la nave sta accelerando. Guarda la lampada, inclinata verso poppa, e le gocce che cadono dietro al bicchiere.';
    else if (gss === 2) s = 'No: se la nave accelerasse la lampada si inclinerebbe e le gocce mancherebbero il bicchiere. Dall\'oblò: la nave è ' + (m === 0 ? 'ferma.' : 'in moto uniforme a ' + kmh + ' km/h.');
    else s = 'Dall\'oblò: la nave è ' + (m === 0 ? 'ferma' : 'in moto uniforme a ' + kmh + ' km/h') + '. ' + (gss === m ? 'Hai indovinato, ma per fortuna' : 'Non potevi saperlo') + ': dentro la cabina la quiete e il moto rettilineo uniforme sono indistinguibili.';
    ro.textContent = s;
    st.open = true; S.render();
  }));
  $('b-nave').addEventListener('click', () => { nuova(); S.render(); });
}

/* ---------- 6. L'autobus che frena: forze apparenti ----------
   L'autobus (lungo 10 m) viaggia a v0 = 6 m/s; da t = 0,8 s frena con decelerazione A costante fino a fermarsi.
   La valigia, su rotelle senza attrito, non subisce forze orizzontali: rispetto a terra prosegue a v0 finché
   non tocca la parete anteriore; da lì si muove insieme all'autobus.
   La maniglia è un pendolo smorzato nel sistema dell'autobus: L θ'' = −g senθ − a_bus cosθ (θ > 0 in avanti),
   dove a_bus è l'accelerazione dell'autobus (negativa in frenata); a regime tanθ = A/g, in avanti.
   Dall'autobus, sulla valigia compare la forza apparente F_app = −m a_bus (tratteggiata), diretta in avanti. */
{
  const v0 = 6, Lb = 10, Hb = 3, tb = 0.8, Ls = 0.7, rs0 = 2.5, sw = 0.55, wall = Lb - 0.3; // valigia: larghezza sw, parte a rs0 dal retro
  let A = 3, view = 0, st;
  const ro = $('ro-bus');
  const reset = run => { st = { t: 0, run, xb: 1, vb: v0, xs: 1 + rs0, vs: v0, stuck: false, th: 0, om: 0, ab: 0 }; };
  reset(false);
  function report() {
    let s;
    if (!st.run && st.t === 0) s = 'Premi «Frena». ' + (view === 0 ? 'Guardi da terra: un sistema di riferimento inerziale.' : 'Guardi dall\'autobus, che sta per frenare.');
    else if (st.stuck) s = 'La valigia ha urtato la parete anteriore: da qui in poi la parete la spinge, e si muove con l\'autobus.';
    else if (st.t < tb) s = 'L\'autobus viaggia a velocità costante: la valigia è ferma rispetto all\'autobus.';
    else if (view === 0) s = 'Da terra: sulla valigia non agisce nessuna forza orizzontale, e infatti continua a ' + num(v0, 0) + ' m/s. È l\'autobus a rallentare.';
    else s = 'Dall\'autobus: la valigia accelera in avanti a ' + num(A, 1) + ' m/s² senza che nessuno la spinga. Per usare F = m a serve la forza apparente.';
    ro.textContent = s;
  }
  Lab.range('r-bus-A', x => num(x, 1) + ' m/s²', x => { A = x; reset(false); report(); });
  const S = Lab.create($('fig-bus'), {
    step(S, dt) {
      if (!st.run) return;
      st.t += dt;
      st.ab = st.t > tb && st.vb > 0 ? -A : 0;
      st.vb = Math.max(0, st.vb + st.ab * dt); st.xb += st.vb * dt;
      if (!st.stuck) { st.xs += st.vs * dt; if (st.xs + sw >= st.xb + wall) st.stuck = true; }
      if (st.stuck) { st.xs = st.xb + wall - sw; st.vs = st.vb; }
      const al = -(9.8 * Math.sin(st.th) + st.ab * Math.cos(st.th)) / Ls - 1.2 * st.om;
      st.om += al * dt; st.th += st.om * dt;
      if (st.vb === 0 && st.stuck && Math.abs(st.om) < 0.01 && Math.abs(st.th) < 0.01) st.run = false;
      report();
    },
    draw(S, c) {
      const { W, H } = S;
      // da terra: telecamera ferma che inquadra tutta la frenata (circa 31 m); dall'autobus: più vicina e solidale con lui
      const ppm = view === 0 ? Math.max(9, W / 31) : Math.min(W / 13, (H - 60) / (Hb + 1.2));
      const cam = view === 0 ? 0 : st.xb - (W / ppm - Lb) / 2;
      const X = x => (x - cam) * ppm, gy = H - 34, Y = y => gy - y * ppm;
      // strada con la linea tratteggiata e i numeri ogni 5 m
      c.fillStyle = alpha(C.obj, 0.1); c.fillRect(0, gy, W, H - gy);
      c.strokeStyle = C.obj; c.lineWidth = 2; c.beginPath(); c.moveTo(0, gy); c.lineTo(W, gy); c.stroke();
      for (let m = Math.floor(cam); m < cam + W / ppm + 1; m++) {
        if (m % 2 === 0) { c.fillStyle = alpha(C.muted, 0.6); c.fillRect(X(m), gy + 12, ppm * 0.9, 3); }
        if (m % 5 === 0) text(c, m + ' m', X(m), gy + 26, { align: 'center', color: C.muted, font: UIF });
      }
      // autobus
      const x0 = X(st.xb), x1 = X(st.xb + Lb), top = Y(Hb), flo = Y(0.55), wr = Math.max(5, 0.42 * ppm);
      c.fillStyle = alpha(C.v, 0.07); rrect(c, x0, top, x1 - x0, flo - top, 10); c.fill();
      c.strokeStyle = C.obj; c.lineWidth = 2.5; rrect(c, x0, top, x1 - x0, flo - top, 10); c.stroke();
      c.fillStyle = C.obj; c.fillRect(x0, flo - 4, x1 - x0, 4);
      c.fillStyle = alpha(C.v, 0.15);
      for (let k = 0; k < 4; k++) rrect(c, x0 + (x1 - x0) * (0.06 + k * 0.23), Y(2.6), (x1 - x0) * 0.17, ppm * 0.9, 4), c.fill();
      for (const f of [0.18, 0.82]) { c.fillStyle = C.obj; c.beginPath(); c.arc(x0 + (x1 - x0) * f, gy - wr, wr, 0, Math.PI * 2); c.fill(); }
      // maniglia appesa al soffitto
      const hx = X(st.xb + 5.5), hy = top + 2, mx = hx + Math.sin(st.th) * Ls * ppm, my = hy + Math.cos(st.th) * Ls * ppm;
      c.strokeStyle = C.obj; c.lineWidth = 2; c.beginPath(); c.moveTo(hx, hy); c.lineTo(mx, my); c.stroke();
      c.lineWidth = 3; c.beginPath(); c.arc(mx, my + 0.1 * ppm, 0.1 * ppm, 0, Math.PI * 2); c.stroke();
      // valigia
      const sx = X(st.xs), sh = 0.65 * ppm;
      c.fillStyle = C.obj; rrect(c, sx, flo - 4 - sh, sw * ppm, sh, 4); c.fill();
      c.strokeStyle = C.obj; c.lineWidth = 2; c.beginPath(); c.moveTo(sx + sw * ppm * 0.3, flo - 4 - sh); c.lineTo(sx + sw * ppm * 0.3, flo - 4 - sh - 0.25 * ppm); c.lineTo(sx + sw * ppm * 0.7, flo - 4 - sh - 0.25 * ppm); c.stroke();
      // frecce: velocità e accelerazioni misurate dall'osservatore scelto (k px per m/s, ka px per m/s²)
      const k = clamp(ppm * 0.55, 6, 22), ka = clamp(ppm * 0.6, 7, 24);
      const vB = view === 0 ? st.vb : 0, vS = st.vs - (view === 0 ? 0 : st.vb);
      const scx = sx + sw * ppm / 2, scy = flo - 4 - sh - 0.25 * ppm - 14;
      if (Math.abs(vS) > 0.02) arrow(c, scx, scy, scx + vS * k, scy, C.v, { width: 3, label: ['v'] });
      const mid = (x0 + x1) / 2;
      if (view === 0) {
        if (vB > 0.02) arrow(c, mid, top - 16, mid + vB * k, top - 16, C.v, { width: 3.5, label: ['v'] });
        if (st.ab) arrow(c, mid, top - 40, mid + st.ab * ka, top - 40, C.a, { width: 3.5, label: ['a'] });
      } else {
        if (st.ab && !st.stuck) {
          const fy = flo - 4 - sh / 2;
          arrow(c, sx + sw * ppm + 4, fy, sx + sw * ppm + 4 - st.ab * ka * 1.4, fy, C.F, { width: 3.5, dash: [6, 4], label: ['F', 'app'] });
        }
        if (st.vb > 0.02) text(c, '← la strada scorre all\'indietro a ' + num(st.vb, 1) + ' m/s', 12, 18, { color: C.muted, font: UIF });
      }
    }
  });
  report();
  seg([$('b-bus-terra'), $('b-bus-bus')], b => { view = b.id === 'b-bus-bus' ? 1 : 0; report(); S.render(); });
  $('b-bus').addEventListener('click', () => { reset(true); report(); $('b-bus').textContent = 'Frena di nuovo'; S.play(); });
}

/* ---------- 7. La bilancia in ascensore: il peso apparente ----------
   Una persona di massa m = 60 kg sta su una bilancia nel pavimento di un ascensore. L'ascensore segue un
   "programma" di tratti ad accelerazione costante A (positiva verso l'alto): [durata (s), A (m/s²)].
   - Viaggio in salita: fermo, partenza (+2), velocità costante, frenata (−2), fermo.
   - Cavo spezzato: caduta libera (A = −g) per 1 s, poi freni di emergenza (A = +1,5 g) fino all'arresto.
   Forze sulla persona: peso P = m g (giù) e spinta della bilancia N (su). Da terra (sistema inerziale)
   N − m g = m A, quindi N = m (g + A); la bilancia divide N per g e segna m* = m (g + A) / g.
   Dall'ascensore la persona è ferma: N + F_app − m g = 0, con la forza apparente F_app = −m A.
   A sinistra la scena (vano con i piani ogni 3 m), a destra (o sotto, su schermi stretti) il display
   della bilancia e il diagramma delle forze; fs = pixel per newton. */
{
  const g = 9.8, m = 60, Hc = 2.6, Wcab = 2.2, top = 15;          // g, massa (kg), altezza e larghezza cabina (m), quota del piano più alto (m)
  const VIAGGIO = [[0.8, 0], [1.5, 2], [3, 0], [1.5, -2], [1.2, 0]];
  const CAVO = [[0.8, 0], [1, -g], [0, 1.5 * g], [1.2, 0]];       // durata 0 = "fino all'arresto"
  const nomi = { viaggio: ['fermo', 'parte verso l\'alto', 'sale a velocità costante', 'frena salendo', 'fermo'],
                 cavo: ['fermo', 'cavo spezzato: caduta libera!', 'freni di emergenza', 'fermo'] };
  let view = 0, st;
  const ro = $('ro-ascensore');
  const reset = (kind, run) => {
    st = { kind, prog: kind === 'viaggio' ? VIAGGIO : CAVO, i: 0, ti: 0, run,
           z: kind === 'viaggio' ? 0 : top - 3, v: 0, A: 0 };      // z = quota del pavimento della cabina (m)
  };
  reset('viaggio', false);
  const lettura = () => m * (g + st.A) / g;                        // massa letta sulla bilancia (kg)
  function report() {
    const fase = st.run ? nomi[st.kind][st.i] : 'fermo';
    let s = 'Ascensore: ' + fase + ' · la bilancia segna <b>' + num(lettura(), 1) + ' kg</b>';
    if (Math.abs(st.A) < 0.01) s += ', cioè la massa vera';
    else if (st.A <= -g + 0.01) s += ': la persona non preme più sulla bilancia, è in assenza di peso';
    else s += st.A > 0 ? ': più della massa vera, perché l\'accelerazione è verso l\'alto' : ': meno della massa vera, perché l\'accelerazione è verso il basso';
    ro.innerHTML = s;
  }
  report();
  const S = Lab.create($('fig-ascensore'), {
    step(S, dt) {
      if (!st.run) return;
      const [dur, A] = st.prog[st.i];
      st.A = A;
      st.v += A * dt; st.z += st.v * dt;
      st.ti += dt;
      // tratto "fino all'arresto": finisce quando la velocità torna a zero
      const fine = dur === 0 ? st.v >= 0 : st.ti >= dur;
      if (fine) {
        if (dur === 0) st.v = 0;
        st.i++; st.ti = 0;
        if (st.i >= st.prog.length) { st.run = false; st.i = st.prog.length - 1; st.A = 0; st.v = 0; }
        else st.A = st.prog[st.i][1];
      }
      report();
    },
    draw(S, c) {
      const { W, H } = S;
      const wide = W > 560;
      // riquadri: scena (sx, sy, sw, sh) e pannello della bilancia (px, py, pw, ph)
      const sw = wide ? W * 0.56 : W, sh = wide ? H : H * 0.56;
      const px = wide ? sw : 0, py = wide ? 0 : sh, pw = W - px, ph = H - py;
      // ---- scena ----
      c.save(); c.beginPath(); c.rect(0, 0, sw, sh); c.clip();
      const ppm = view === 0 ? (sh - 30) / (top + Hc + 1) : (sh - 40) / (Hc + 2.2);
      const camZ = view === 0 ? -0.5 : st.z - 1.1;                  // quota (m) del bordo inferiore della scena
      const Y = z => sh - 14 - (z - camZ) * ppm, cx = sw / 2;
      // vano: pareti e solette dei piani ogni 3 m
      const half = (Wcab / 2 + 0.25) * ppm;
      c.fillStyle = alpha(C.obj, 0.06); c.fillRect(cx - half, 0, 2 * half, sh);
      c.strokeStyle = alpha(C.obj, 0.5); c.lineWidth = 2;
      c.beginPath(); c.moveTo(cx - half, 0); c.lineTo(cx - half, sh); c.moveTo(cx + half, 0); c.lineTo(cx + half, sh); c.stroke();
      for (let f = 0; f * 3 <= top; f++) {
        const y = Y(f * 3);
        if (y < -10 || y > sh + 10) continue;
        c.strokeStyle = alpha(C.obj, 0.5); c.lineWidth = 3;
        c.beginPath(); c.moveTo(0, y); c.lineTo(cx - half, y); c.moveTo(cx + half, y); c.lineTo(sw, y); c.stroke();
        text(c, f === 0 ? 'piano terra' : 'piano ' + f, 10, y - 10, { color: C.muted, font: UIF });
      }
      // cabina, cavo (assente dopo la rottura), persona sulla bilancia
      const yf = Y(st.z), yt = Y(st.z + Hc), cw = Wcab * ppm;
      const rotto = st.kind === 'cavo' && (st.i > 0 || !st.run && st.z < top - 3.01);
      if (!rotto) { c.strokeStyle = C.obj; c.lineWidth = 2; c.beginPath(); c.moveTo(cx, 0); c.lineTo(cx, yt); c.stroke(); }
      else { c.strokeStyle = C.obj; c.lineWidth = 2; c.beginPath(); c.moveTo(cx, yt); c.lineTo(cx + 3, yt - 0.5 * ppm); c.stroke(); }
      c.fillStyle = alpha(C.v, 0.1); rrect(c, cx - cw / 2, yt, cw, yf - yt, 6); c.fill();
      c.strokeStyle = C.obj; c.lineWidth = 2.5; rrect(c, cx - cw / 2, yt, cw, yf - yt, 6); c.stroke();
      const bh = Math.max(3, 0.1 * ppm);
      c.fillStyle = C.obj; c.fillRect(cx - 0.35 * ppm, yf - bh - 2, 0.7 * ppm, bh);
      persona(c, cx, yf - bh - 2, 1.7 * ppm, C.obj, 1);
      // velocità e accelerazione della cabina misurate da terra
      const k = clamp(ppm * 0.9, 8, 26), ka = clamp(ppm * 0.9, 6, 18);
      const ax = cx + cw / 2 + 18, ay = (yt + yf) / 2;
      if (view === 0) {
        if (Math.abs(st.v) > 0.02) arrow(c, ax, ay, ax, ay - st.v * k, C.v, { width: 3, label: ['v'], lside: 14 });
        if (Math.abs(st.A) > 0.01) arrow(c, ax + 34, ay, ax + 34, ay - st.A * ka, C.a, { width: 3, label: ['a'], lside: 14 });
      } else if (Math.abs(st.v) > 0.02) {
        text(c, st.v > 0 ? 'il vano scorre verso il basso' : 'il vano scorre verso l\'alto', 10, 38, { align: 'left', color: C.muted, font: UIF });
      }
      text(c, view === 0 ? 'Visto da terra' : 'Visto dall\'ascensore', 10, 16, { font: BIG });
      c.restore();
      // ---- pannello: display della bilancia e diagramma delle forze sulla persona ----
      c.fillStyle = alpha(C.obj, 0.05); c.fillRect(px, py, pw, ph);
      c.strokeStyle = C.line; c.lineWidth = 1;
      c.beginPath(); if (wide) { c.moveTo(px + 0.5, 0); c.lineTo(px + 0.5, H); } else { c.moveTo(0, py + 0.5); c.lineTo(W, py + 0.5); } c.stroke();
      const dw = Math.min(170, pw * (wide ? 0.7 : 0.42)), dh = 54;
      const dx = wide ? px + (pw - dw) / 2 : px + 14, dy = wide ? py + 34 : py + (ph - dh) / 2 + 8;
      text(c, 'La bilancia segna', dx + dw / 2, dy - 14, { align: 'center', color: C.muted, font: UIF });
      c.fillStyle = C.ink; rrect(c, dx, dy, dw, dh, 10); c.fill();
      c.fillStyle = C.bg; c.font = '700 28px "Atkinson Hyperlegible Next", system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(num(lettura(), 1) + ' kg', dx + dw / 2, dy + dh / 2 + 1);
      // diagramma di corpo libero: la persona è un punto, le forze sono frecce rosse
      const N = m * (g + st.A), P = m * g, Fapp = -m * st.A;
      const fcx = wide ? px + pw / 2 : px + dw + 28 + (pw - dw - 28) / 2;
      const fcy = wide ? py + dh + 34 + (ph - dh - 34) / 2 : py + ph / 2;
      const room = wide ? (ph - dh - 70) / 2 : ph / 2 - 16;
      const fs = room / (2.5 * P);                                  // la forza più grande (frenata d'emergenza) è 2,5 m g
      const off = view === 1 && Math.abs(Fapp) > 1 ? 16 : 0;       // sposta di lato N e P quando c'è anche la forza apparente
      if (N > 1) arrow(c, fcx - off, fcy, fcx - off, fcy - N * fs, C.F, { width: 3.5, label: ['N'], lside: -14 });
      arrow(c, fcx - off, fcy, fcx - off, fcy + P * fs, C.F, { width: 3.5, label: ['P'], lside: -14 });
      if (view === 1 && Math.abs(Fapp) > 1) arrow(c, fcx + off, fcy, fcx + off, fcy - Fapp * fs, C.F, { width: 3.5, dash: [6, 4], label: ['F', 'app'], lside: 16 });
      if (view === 0 && Math.abs(st.A) > 0.01) arrow(c, fcx + 30, fcy, fcx + 30, fcy - st.A * fs * m, C.a, { width: 3, label: ['a'], lside: 14 });
      c.fillStyle = C.ink; c.beginPath(); c.arc(fcx, fcy, 5, 0, Math.PI * 2); c.fill();
      const nota = view === 0 ? (Math.abs(st.A) > 0.01 ? 'N − P = m a' : 'N = P') : 'ferma: N + F app = P';
      text(c, nota, fcx, wide ? H - 14 : py + ph - 12, { align: 'center', color: C.muted, font: UIF });
    }
  });
  seg([$('b-asc-terra'), $('b-asc-asc')], b => { view = b.id === 'b-asc-asc' ? 1 : 0; S.render(); });
  $('b-asc-viaggio').addEventListener('click', () => { reset('viaggio', true); report(); S.play(); });
  $('b-asc-cavo').addEventListener('click', () => { reset('cavo', true); report(); S.play(); });
}

/* ---------- 8. La giostra: un sistema che ruota non è inerziale ----------
   Piattaforma di raggio R = 4 m che ruota in senso antiorario con velocità angolare ω (dal cursore in giri/min:
   ω = giri · 2π / 60 rad/s). La palla parte dal centro a u = 2 m/s verso l'amico seduto sul bordo e scivola
   senza attrito: nel sistema di terra il suo moto è rettilineo uniforme.
   Nel sistema della giostra ogni punto va ruotato dell'angolo −φ(t), con φ = ω t: così la giostra sta ferma,
   la traiettoria della palla curva e il terreno sullo sfondo gira. La velocità della palla vista dalla giostra
   è v′ = v − ω × r, cioè v′ = v − ω (−y, x). */
{
  const R = 4, u = 2;
  let w = 6 * 2 * Math.PI / 60, view = 0, phi = 0, b = null, wait = 0.5, trail = [];
  const ro = $('ro-giostra');
  function report() {
    let s;
    if (w === 0) s = 'La giostra è ferma: i due punti di vista coincidono e la palla arriva all\'amico.';
    else if (view === 0) s = 'Da terra: la palla va dritta a velocità costante, come vuole il principio d\'inerzia. È l\'amico a spostarsi, girando con la giostra.';
    else s = 'Dalla giostra: la palla curva e manca l\'amico, eppure nessuna forza orizzontale agisce su di essa. Il sistema della giostra non è inerziale.';
    ro.textContent = s;
  }
  const lancia = () => { b = { t: 0, dir: phi }; trail = []; };   // la palla parte verso l'amico, che è all'angolo φ
  Lab.range('r-giostra', x => x + ' giri/min', x => { w = x * 2 * Math.PI / 60; report(); });
  const S = Lab.create($('fig-giostra'), {
    step(S, dt) {
      phi += w * dt;
      if (b) {
        b.t += dt;
        const r = u * b.t;
        trail.push([r * Math.cos(b.dir), r * Math.sin(b.dir), phi]);   // posizione nel sistema di terra e angolo della giostra
        if (r > R * 1.35) { b = null; wait = 0; }
      } else if ((wait += dt) > 1) lancia();
    },
    draw(S, c) {
      const { W, H } = S;
      const ppm = Math.min(W, H) / (2 * R * 1.42), cx = W / 2, cy = H / 2;
      const rot = view === 0 ? 0 : -phi;                    // rotazione con cui si disegna il mondo
      // (x, y) in metri nel sistema di terra → pixel, ruotando di a radianti
      const P = (x, y, a) => { const cs = Math.cos(a), sn = Math.sin(a); return [cx + (x * cs - y * sn) * ppm, cy - (x * sn + y * cs) * ppm]; };
      // terreno: griglia che gira se si guarda dalla giostra
      c.save(); c.translate(cx, cy); c.rotate(-rot); c.translate(-cx, -cy);
      const big = Math.hypot(W, H);
      c.strokeStyle = C.grid; c.lineWidth = 1; c.beginPath();
      for (let d = -big; d <= big; d += ppm) { c.moveTo(cx + d, cy - big); c.lineTo(cx + d, cy + big); c.moveTo(cx - big, cy + d); c.lineTo(cx + big, cy + d); }
      c.stroke(); c.restore();
      // piattaforma con i raggi, ruotata dell'angolo della giostra visto dall'osservatore
      const ang = phi + rot;
      c.fillStyle = alpha(C.obj, 0.08); c.beginPath(); c.arc(cx, cy, R * ppm, 0, Math.PI * 2); c.fill();
      c.strokeStyle = C.obj; c.lineWidth = 3; c.stroke();
      c.strokeStyle = alpha(C.obj, 0.3); c.lineWidth = 1.5; c.beginPath();
      for (let k = 0; k < 8; k++) { const [x, y] = P(R * Math.cos(k * Math.PI / 4), R * Math.sin(k * Math.PI / 4), ang); c.moveTo(cx, cy); c.lineTo(x, y); }
      c.stroke();
      // amico sul bordo (all'angolo 0 della giostra)
      const [fx, fy] = P(R, 0, ang);
      c.fillStyle = C.objhi; c.strokeStyle = C.obj; c.lineWidth = 3; c.beginPath(); c.arc(fx, fy, 11, 0, Math.PI * 2); c.fill(); c.stroke();
      text(c, 'amico', fx + (fx > cx ? 16 : -16), fy - 14, { align: fx > cx ? 'left' : 'right', font: UIF });
      // traiettoria: ogni punto ruotato con l'angolo della giostra del suo istante (dalla giostra) o lasciato com'è (da terra)
      for (let i = 0; i < trail.length; i += 3) {
        const [x, y, p] = trail[i];
        const [sx, sy] = P(x, y, view === 0 ? 0 : -p);
        c.fillStyle = alpha(C.v, 0.5); c.beginPath(); c.arc(sx, sy, 2.5, 0, Math.PI * 2); c.fill();
      }
      // palla e sua velocità misurata dall'osservatore
      if (b) {
        const r = u * b.t, x = r * Math.cos(b.dir), y = r * Math.sin(b.dir);
        let vx = u * Math.cos(b.dir), vy = u * Math.sin(b.dir);
        if (view === 1) { vx += w * y; vy -= w * x; }        // v′ = v − ω × r
        const [bx, by] = P(x, y, rot), [ex, ey] = P(x + vx * 0.7, y + vy * 0.7, rot);
        ball(c, bx, by, 8, C.F, C.objhi);
        arrow(c, bx, by, ex, ey, C.v, { width: 3, label: ['v'] });
      }
      // freccia curva che indica il verso di rotazione della giostra (solo da terra)
      if (view === 0 && w > 0) {
        c.strokeStyle = C.muted; c.lineWidth = 2; c.beginPath(); c.arc(cx, cy, R * ppm + 14, -0.9, -0.35); c.stroke();
        const a = -0.9, px = cx + (R * ppm + 14) * Math.cos(a), py = cy + (R * ppm + 14) * Math.sin(a);
        c.fillStyle = C.muted; c.beginPath(); c.moveTo(px - 6, py + 2); c.lineTo(px + 4, py - 6); c.lineTo(px + 5, py + 6); c.closePath(); c.fill();
      }
      text(c, view === 0 ? 'Visto da terra' : 'Visto dalla giostra', 12, 18, { font: BIG });
    }
  });
  report();
  seg([$('b-gio-terra'), $('b-gio-giostra')], x => { view = x.id === 'b-gio-giostra' ? 1 : 0; report(); S.render(); });
  $('b-giostra').addEventListener('click', lancia);
}

/* ---------- 9. I limiti: composizione delle velocità vicino a c ----------
   Confronto tra la somma galileiana v′ + V e la legge di composizione della relatività ristretta,
   v = (v′ + V) / (1 + v′V/c²). Tutte le velocità sono in unità di c (c = 1).
   Grafico a barre: la scala orizzontale va da 0 a 2c; la linea verticale segna c. Figura statica. */
{
  let V = 0.5, vp = 0.5, S;
  const ro = $('ro-luce');
  const rel = () => (vp + V) / (1 + vp * V);
  function report() {
    const gal = vp + V, r = rel();
    ro.innerHTML = 'Somma di Galileo: <b>' + num(gal, 2) + ' c</b> · valore misurato: <b>' + num(r, 3) + ' c</b>' +
      (gal > 1 ? ' · la somma galileiana supera la velocità della luce' : gal > 0 ? ' · differenza: ' + num(100 * (gal - r) / gal, 1) + '%' : '');
  }
  S = Lab.create($('fig-luce'), {
    draw(S, c) {
      const { W, H } = S;
      const L = 16, Rm = 24, sc = (W - L - Rm) / 2;            // pixel per unità di c
      const rows = [['Astronave, V', V, 0.55], ['Sonda rispetto all\'astronave, v′', vp, 0.55], ['Somma di Galileo, v′ + V', vp + V, 0.55], ['Valore misurato', rel(), 1]];
      const top = 22, rh = (H - top - 14) / rows.length, bh = Math.min(18, rh * 0.32);
      // zona oltre c, con la linea di c
      const xc = L + sc;
      c.fillStyle = alpha(C.F, 0.06); c.fillRect(xc, 0, W - xc, H);
      c.strokeStyle = C.ink; c.lineWidth = 2; c.beginPath(); c.moveTo(xc, 14); c.lineTo(xc, H - 6); c.stroke();
      text(c, 'c', xc + 6, 12, { font: 'italic 600 16px "Atkinson Hyperlegible Next", system-ui, sans-serif' });
      text(c, 'più veloce della luce', W - 8, 12, { align: 'right', color: C.muted, font: UIF });
      rows.forEach(([name, val, a], i) => {
        const y = top + i * rh;
        text(c, name, L, y + rh * 0.3, { font: UIF, color: C.ink });
        const by = y + rh * 0.5, w = val * sc;
        c.fillStyle = alpha(C.v, a); rrect(c, L, by, Math.max(w, 2), bh, 4); c.fill();
        if (i === 2 && val > 1) { c.save(); c.setLineDash([5, 4]); c.strokeStyle = C.F; c.lineWidth = 2; rrect(c, xc, by, w - sc, bh, 4); c.stroke(); c.restore(); }
        text(c, num(val, i === 3 ? 3 : 2) + ' c', L + w + 8, by + bh / 2, { font: UIF, color: C.ink });
      });
    }
  });
  report();
  Lab.range('r-luce-V', x => num(x, 2) + ' c', x => { V = x; report(); if (S) S.render(); });
  Lab.range('r-luce-v', x => num(x, 2) + ' c' + (x === 1 ? ' (luce)' : ''), x => { vp = x; report(); if (S) S.render(); });
}

/* ---------- 10. Quiz ----------
   Ogni domanda (.q con .opts) ha pulsanti; quello giusto ha l'attributo data-ok. Il clic colora la scelta
   e mostra la spiegazione scritta nell'attributo data-fb del pulsante. Gli esercizi svolti usano invece <details>. */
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
