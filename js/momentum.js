/* Simulations of the chapter "Impulso, quantità di moto e urti" (impulse, momentum and collisions).
   Each { } block is an independent simulation, bound to a <div class="fig"> in quantita-di-moto.html.
   Shared conventions (the same as in the previous chapters):
   - physical quantities are in SI units (m, s, kg, N, J, kg·m/s); conversion to pixels happens only when drawing;
   - on screen y grows downwards, in the physical world upwards: hence the minus signs;
   - st holds the state of the simulation, step() advances it by dt seconds, draw() draws it;
   - objects and people are drawn with Drawings (js/drawings.js) and People (js/people.js);
   - vectors: red = force, blue = velocity, petrol green (C.p) = momentum and impulse.
   g = 9.8 m/s² throughout the chapter. */
{
const $ = id => document.getElementById(id);
const { C, arrow, text, alpha, vlabel } = Lab;
const num = (x, d) => Lab.num(x, d).replace('-', '−');              // with a real minus sign: many quantities here are negative
const UIF = '600 13px "Atkinson Hyperlegible Next", system-ui, sans-serif';
const SMALL = '500 12px "Atkinson Hyperlegible Next", system-ui, sans-serif';
const BIG = '600 15px "Atkinson Hyperlegible Next", system-ui, sans-serif';
const g = 9.8;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

/* ---------- Shared tools ---------- */

// Colours of the energies, read when drawing because they follow the theme
const tint = {
  get A() { return Drawings.colours().paint; },       // kinetic energy of the first body
  get B() { return Drawings.colours().fabric2; },     // kinetic energy of the second body
  get Q() { return Drawings.colours().hot; }          // energy turned into other forms
};

// Group of exclusive buttons (only one pressed): updates aria-pressed and calls on(button)
function seg(sel, on) {
  const btns = [...document.querySelectorAll(sel)];
  btns.forEach(b => b.addEventListener('click', () => {
    btns.forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
    on(b);
  }));
}

// Slider that calls on() at every change, but not while it is being linked (the simulation may not exist yet)
function slider(id, fmt, on) {
  let linked = false;
  const get = Lab.range(id, fmt, () => { if (linked) on(); });
  linked = true;
  return get;
}
// Moves a slider from the code, as if the reader had dragged it
function setSlider(id, v) { const el = $(id); el.value = v; el.dispatchEvent(new Event('input')); }

// Readout line below a figure: writes to the page only when the text changes
function readout(id) {
  const el = $(id);
  return s => { if (el.textContent !== s) el.textContent = s; };
}

// Descriptive label in grey, with a halo in the background colour
const lab = (c, s, x, y, align = 'left', col = C.muted, font = UIF) => text(c, s, x, y, { align, color: col, font });

// Dashed line, for levels and references
function dashed(c, x1, y1, x2, y2, col = C.muted, w = 1.5) {
  c.save(); c.strokeStyle = col; c.lineWidth = w; c.setLineDash([6, 5]);
  c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); c.restore();
}

// Round tick step (1, 2 or 5 times a power of ten) that divides max into about n parts
function niceStep(max, n = 4) {
  const raw = max / n, p = 10 ** Math.floor(Math.log10(raw)), f = raw / p;
  return p * (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10);
}

/* Cartesian axes in the rectangle (x, y, w, h), with ticks. o = {xmin, xmax, ymin, ymax, xl, yl}: ranges and axis labels.
   Returns the functions that convert values to pixels: {X, Y}. The axes cross at (0, 0). */
function axes(c, x, y, w, h, o) {
  const xmin = o.xmin || 0, ymin = o.ymin || 0;
  const X = v => x + (v - xmin) / (o.xmax - xmin) * w, Y = v => y + h - (v - ymin) / (o.ymax - ymin) * h;
  const sx = niceStep(o.xmax - xmin, w < 220 ? 3 : 6), sy = niceStep(o.ymax - ymin, 4);
  const dec = s => s < 0.1 ? 2 : s < 1 ? 1 : 0;                      // decimals needed by the ticks
  const xs = [], ys = [];
  for (let v = Math.ceil(xmin / sx - 1e-9) * sx; v <= o.xmax + 1e-9; v += sx) xs.push(v);
  for (let v = Math.ceil(ymin / sy - 1e-9) * sy; v <= o.ymax + 1e-9; v += sy) ys.push(v);
  c.strokeStyle = C.grid; c.lineWidth = 1; c.beginPath();
  for (const v of xs) { c.moveTo(X(v), y); c.lineTo(X(v), y + h); }
  for (const v of ys) { c.moveTo(x, Y(v)); c.lineTo(x + w, Y(v)); }
  c.stroke();
  c.strokeStyle = C.obj; c.lineWidth = 1.5; c.beginPath();
  c.moveTo(x, Y(0)); c.lineTo(x + w, Y(0)); c.moveTo(X(0), y); c.lineTo(X(0), y + h); c.stroke();
  for (const v of xs) lab(c, num(v, dec(sx)), X(v), y + h + 11, 'center', C.muted, SMALL);
  for (const v of ys) lab(c, num(v, dec(sy)), x - 6, Y(v), 'right', C.muted, SMALL);
  lab(c, o.yl, x - 4, y - 13, 'left', C.ink);
  lab(c, o.xl, x + w, y + h + 27, 'right', C.ink);
  return { X, Y };
}

/* Momenta along a line: one row per body, with an arrow that starts from a common zero (right = positive) and its value.
   rows = [{name, val, total}] (total = true: thicker arrow, separated by a line); max = momentum as long as half of the space.
   Rows are ROW px tall, starting at height y. unit is written after each value ('' = none). */
const ROW = 26;
function momentumRows(c, x, y, w, max, rows, unit = 'kg·m/s', dec = 1) {
  const x1 = x + 58, x2 = x + w - (unit ? 108 : 58), x0 = (x1 + x2) / 2, k = (x2 - x1) / 2 / max;
  c.strokeStyle = C.obj; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x0, y); c.lineTo(x0, y + ROW * rows.length); c.stroke();
  rows.forEach((r, i) => {
    const yy = y + (i + 0.5) * ROW;
    if (r.total) { c.strokeStyle = C.line; c.lineWidth = 1; c.beginPath(); c.moveTo(x, y + i * ROW); c.lineTo(x + w, y + i * ROW); c.stroke(); }
    lab(c, r.name, x, yy, 'left', C.ink);
    if (Math.abs(r.val * k) >= 2) arrow(c, x0, yy, x0 + r.val * k, yy, C.p, { width: r.total ? 6 : 4, head: r.total ? 17 : 13 });
    else { c.fillStyle = C.p; c.beginPath(); c.arc(x0, yy, r.total ? 5 : 4, 0, Math.PI * 2); c.fill(); }
    lab(c, num(r.val, dec) + (unit ? ' ' + unit : ''), x + w, yy, 'right', C.ink);
  });
  return { x0, k };
}

/* Horizontal bar split into parts, as long as their total: used for the kinetic energies.
   parts = [{name, val, col}]; full = value corresponding to the whole width. The legend is written above the bar. */
function splitBar(c, x, y, w, h, parts, full) {
  let px = x;
  c.fillStyle = alpha(C.obj, 0.1); c.fillRect(x, y, w, h);
  parts.forEach((p, i) => {
    const d = full > 0 ? Math.max(0, p.val) / full * w : 0, lx = x + i * w / parts.length;
    c.fillStyle = p.col; c.fillRect(px, y, d, h); px += d;
    c.fillRect(lx, y - 20, 12, 12);
    lab(c, p.name + ' ' + num(p.val, 1) + ' J', lx + 17, y - 14, 'left', C.ink, w < 420 ? SMALL : UIF);
  });
  c.strokeStyle = C.obj; c.lineWidth = 1.5; c.strokeRect(x, y, w, h);
}

// Plain floor at height y, for the scenes that are mostly a graph
function floor(c, x1, x2, y) {
  c.fillStyle = alpha(C.obj, 0.1); c.fillRect(x1, y, x2 - x1, 10);
  c.strokeStyle = C.obj; c.lineWidth = 2;
  c.beginPath(); c.moveTo(x1, y); c.lineTo(x2, y); c.stroke();
}

/* Pulse of a contact force: F(t) = Fp sin²(π t / T) between 0 and T, zero outside. It rises and falls smoothly;
   its area (the impulse) is Fp T / 2, so the average force is exactly half of the peak. */
const pulse = (t, Fp, T) => t <= 0 || t >= T ? 0 : Fp * Math.sin(Math.PI * t / T) ** 2;
// area of the pulse from 0 to t, and area of that area (they give the velocity and the displacement of the body)
const pulseArea = (t, Fp, T) => { t = clamp(t, 0, T); return Fp * (t / 2 - T * Math.sin(2 * Math.PI * t / T) / (4 * Math.PI)); };
const pulseArea2 = (t, Fp, T) => {
  const u = clamp(t, 0, T), A = Fp * (u * u / 4 + T * T * (Math.cos(2 * Math.PI * u / T) - 1) / (8 * Math.PI ** 2));
  return A + Math.max(0, t - T) * Fp * T / 2;
};
// draws a pulse on the axes G up to the time t: filled area (col, opacity a) and red curve
function drawPulse(c, G, Fp, T, t, col, a, line = C.F) {
  const n = 60, end = Math.min(t, T);
  c.beginPath(); c.moveTo(G.X(0), G.Y(0));
  for (let i = 0; i <= n; i++) c.lineTo(G.X(end * i / n * 1000), G.Y(pulse(end * i / n, Fp, T)));
  c.lineTo(G.X(end * 1000), G.Y(0)); c.closePath(); c.fillStyle = alpha(col, a); c.fill();
  c.beginPath();
  for (let i = 0; i <= n; i++) c.lineTo(G.X(end * i / n * 1000), G.Y(pulse(end * i / n, Fp, T)));
  c.strokeStyle = line; c.lineWidth = 3; c.lineJoin = 'round'; c.stroke();
}

/* ---------- 1. Standing on the ice (at the top of the page) ----------
   A person of 60 kg stands still in the middle of a frozen lake, without friction, tied to a basket with 5 balls of mass m.
   Each ball is thrown horizontally with velocity u relative to the person. With Mt = total mass before the throw,
   momentum conservation gives V' = V − m u / Mt for the person and V' + u for the ball.
   The ball falls with acceleration g and then slides on the ice; whatever reaches the shore stops there.
   st.act = time since the throw began (s), or null: elbows bend for WIND s, then the arms stretch and let go at GO s. */
{
  const M = 60, N = 5, WIND = 0.25, GO = 0.42, NEXT = 1;
  const ro = readout('ro-ice');
  let dir = -1, half = 5, st;                                        // dir = side of the throw; half = half width of the view (m)
  const edge = () => half - 1.3;                                     // abscissa of the shore
  const m = slider('r-icem', v => v + ' kg', () => restart()), u = slider('r-iceu', v => v + ' m/s', () => report());
  const reset = () => { st = { x: 0, V: 0, left: N, act: null, balls: [], face: dir, landed: false }; };
  function restart() { reset(); report(); sim.render(); }
  function report() {
    ro(st.landed ? 'Riva raggiunta con ' + (N - st.left) + (N - st.left === 1 ? ' lancio!' : ' lanci!')
      : 'Velocità della persona ' + num(Math.abs(st.V), 2) + ' m/s' + (Math.abs(st.V) < 0.005 ? '' : st.V > 0 ? ' verso destra' : ' verso sinistra') + ' · palle rimaste: ' + st.left);
  }
  const radius = () => 0.08 * Math.cbrt(m());                        // radius of a ball (m)
  // joints of the person: both hands on the ball, close to the chest or stretched forward
  function pose() {
    const J = People.joints({ pose: 'standing' }), at = (x, y, lean) => ({ ...J, hands: [{ x, y }, { x, y }], palm: 0, lean });
    const hold = at(0.17, 0.62, 0), bent = at(0.09, 0.7, -0.06), out = at(0.32, 0.74, 0.1), rest = { ...J };
    const t = st.act;
    if (t === null) return st.left ? hold : rest;
    if (t < WIND) return People.mixJoints(hold, bent, ease(t / WIND));
    if (t < GO) return People.mixJoints(bent, out, ((t - WIND) / (GO - WIND)) ** 2);
    return People.mixJoints(out, st.left ? hold : rest, ease((t - GO) / (NEXT - GO)));
  }
  const H = 1.7;
  // centre of the ball in the hands, relative to the feet (m)
  const inHands = P => ({ x: st.face * (P.hands[0].x * H + 0.05 + radius()), y: P.hands[0].y * H + 0.02 });
  reset();
  const sim = Lab.create($('fig-ice'), {
    resize(S) { half = S.W < 480 ? 4 : 5; },
    step(S, dt) {
      if (st.act !== null) {
        const before = st.act;
        st.act += dt;
        if (before < GO && st.act >= GO) {                           // the ball leaves the hands
          const p = inHands(pose()), v = st.face * u(), Mt = M + st.left * m();
          st.V -= m() * v / Mt; st.left--;
          st.balls.push({ x: st.x + p.x, y: p.y, vx: st.V + v, vy: 0, r: radius(), rot: 0 });
          report();
        }
        if (st.act >= NEXT) st.act = null;
      }
      if (!st.landed) {
        st.x += st.V * dt;
        if (Math.abs(st.x) > edge() + 0.35) { st.landed = true; st.V = 0; if (st.act < GO) st.act = null; report(); }   // a throw not yet released is called off
      }
      for (const b of st.balls) {
        if (Math.abs(b.x) > edge() + 0.5 && b.y <= b.r) b.vx = 0;    // stopped by the grass
        b.x += b.vx * dt; b.vy -= g * dt; b.y = Math.max(b.r, b.y + b.vy * dt);
        if (b.y === b.r) b.vy = 0;
      }
    },
    draw(S, c) {
      const { W, H: Hc } = S, ppm = Math.min(W / (2 * half), (Hc - 90) / 2.5), gy = Hc - 34, X = x => W / 2 + x * ppm, K = Drawings.colours();
      Drawings.landscape(c, W, Hc, gy, 0, ppm, { ground: 'ice' });
      Scenery.outdoors(c, W, gy, [['fir', 0.05, 0.28, { snow: true }], ['fir', 0.88, 0.22, { snow: true }], ['fir', 0.95, 0.3, { snow: true }]]);
      for (const s of [-1, 1]) {                                     // the two shores
        const x = s < 0 ? 0 : X(edge()), w = s < 0 ? X(-edge()) : W - x;
        c.fillStyle = K.soil; c.fillRect(x, gy, w, Hc - gy);
        c.fillStyle = K.meadow; c.fillRect(x, gy - 2, w, 11);
        lab(c, 'riva', s < 0 ? w / 2 : x + w / 2, gy + 22, 'center', C.ink);
      }
      for (const b of st.balls) Drawings.ball(c, X(b.x), gy - b.y * ppm, b.r * ppm, 0.6, 'hot');
      // basket with the remaining balls (it slides together with the person), then the person
      const xb = X(st.x - 0.72), wb = 0.62 * ppm, hb = 0.34 * ppm, waiting = st.left - (st.act !== null && st.act >= GO && st.act < 0.8 ? 0 : 1);
      Drawings.rope(c, [[xb + wb / 2, gy - hb * 0.8], [X(st.x), gy - 0.85 * ppm]], 2);
      for (let i = 0; i < waiting; i++) Drawings.ball(c, xb + (i - (waiting - 1) / 2) * 0.13 * ppm, gy - hb - 0.02 * ppm * (i % 2), Math.min(radius(), 0.12) * ppm, 0.6, 'hot');
      c.fillStyle = K.rope; c.beginPath(); c.moveTo(xb - wb / 2, gy - hb); c.lineTo(xb + wb / 2, gy - hb); c.lineTo(xb + wb * 0.4, gy); c.lineTo(xb - wb * 0.4, gy); c.closePath(); c.fill();
      const P = pose();
      People.draw(c, X(st.x), gy, H * ppm, { pose: P, dir: st.face, head: 'curly', torso: 'turtleneck', shirt: 'paint', skin: '#a66a4a', shoe: 'tennis' });
      if (st.left && (st.act === null || st.act < GO || st.act > 0.8)) { const p = inHands(P); Drawings.ball(c, X(st.x + p.x), gy - p.y * ppm, radius() * ppm, 0.6, 'hot'); }
      // velocities: of the person above the head, of each moving ball above the ball
      const kv = Math.min(ppm, 60);
      if (Math.abs(st.V) > 0.02) {
        const x = X(st.x), y = gy - (H + 0.25) * ppm, L = Math.sign(st.V) * Math.max(16, Math.abs(st.V) * kv * 1.2);
        arrow(c, x, y, x + L, y, C.v, { width: 4, label: ['v'] });
      }
      if (!st.balls.length && st.act === null) lab(c, 'Scegli da che parte lanciare', W / 2, 24, 'center', C.ink, BIG);
      if (st.landed) lab(c, 'Sei a riva!', W / 2, 24, 'center', C.ink, BIG);
    }
  });
  seg('[data-throw]', b => { dir = +b.dataset.throw; if (st.act === null) st.face = dir; sim.render(); });
  $('b-ice').addEventListener('click', () => {
    if (st.act !== null || !st.left || st.landed) return;
    st.face = dir; st.act = 0;
  });
  $('b-ice-reset').addEventListener('click', restart);
  report();
}

/* ---------- 2. Adding momenta ----------
   Two pucks seen from above. The reader drags the tips of the velocities (at most 4 m/s, in steps of 0.1 m/s) and changes the masses.
   In the other panel p1 = m1 v1 and p2 = m2 v2 are added tip to tail; the arrow from the first tail to the last tip is the total.
   The scale of the second panel shrinks only when the arrows would not fit. Velocity components: x to the right, y upwards. */
{
  const VM = 4, v = [{ x: 3, y: 1 }, { x: -1.5, y: 2 }];
  const ro = readout('ro-sum');
  let grabbed = -1, geo = null;
  const M = [slider('r-sm1', x => x + ' kg', () => { report(); sim.render(); }), slider('r-sm2', x => x + ' kg', () => { report(); sim.render(); })];
  const mom = i => ({ x: M[i]() * v[i].x, y: M[i]() * v[i].y });
  function report() {
    const a = mom(0), b = mom(1), p = Math.hypot(a.x + b.x, a.y + b.y), K = [0, 1].reduce((s, i) => s + M[i]() * (v[i].x ** 2 + v[i].y ** 2) / 2, 0);
    ro('p₁ = ' + num(Math.hypot(a.x, a.y), 1) + ' · p₂ = ' + num(Math.hypot(b.x, b.y), 1) + ' · p totale = ' + num(p, 1) + ' kg·m/s · energia cinetica totale = ' + num(K, 1) + ' J' +
      (p < 0.05 && K > 0.1 ? '. I dischi si muovono, ma la quantità di moto totale è nulla!' : ''));
  }
  // the two panels: side by side, or one above the other on narrow screens
  function layout(S) {
    const { W, H } = S, narrow = W < 460, w = narrow ? W : W / 2, h = narrow ? H / 2 : H, k = Math.min(w / 11, h / 11);
    return { narrow, w, h, k, at: [{ x: w * 0.36, y: h * 0.68 }, { x: w * 0.66, y: h * 0.42 }], px: narrow ? 0 : w, py: narrow ? h : 0 };
  }
  const tip = i => ({ x: geo.at[i].x + v[i].x * geo.k, y: geo.at[i].y - v[i].y * geo.k });
  const sim = Lab.create($('fig-sum'), {
    resize(S) { geo = layout(S); },
    hover: (S, p) => [0, 1].some(i => Math.hypot(p.x - tip(i).x, p.y - tip(i).y) < 22),
    down(S, p) {
      grabbed = -1; let best = 34;
      [0, 1].forEach(i => { const d = Math.hypot(p.x - tip(i).x, p.y - tip(i).y); if (d < best) { best = d; grabbed = i; } });
      return grabbed >= 0;
    },
    move(S, p) {
      let x = (p.x - geo.at[grabbed].x) / geo.k, y = (geo.at[grabbed].y - p.y) / geo.k;
      const s = Math.min(1, VM / (Math.hypot(x, y) || 1));
      v[grabbed] = { x: Math.round(x * s * 10) / 10, y: Math.round(y * s * 10) / 10 };
      report();
    },
    draw(S, c) {
      const G = geo = layout(S), K = Drawings.colours();
      c.fillStyle = alpha(K.ice, 0.75); c.fillRect(0, 0, G.w, G.h);
      Lab.grid(c, G.w, G.h, G.k, alpha(C.obj, 0.08), G.at[0].x, G.at[0].y);
      c.save(); c.translate(G.px, G.py); c.beginPath(); c.rect(0, 0, G.w, G.h); c.clip(); Lab.grid(c, G.w, G.h, 20, C.grid); c.restore();
      c.strokeStyle = C.line; c.lineWidth = 1.5; c.beginPath();
      if (G.narrow) { c.moveTo(0, G.h); c.lineTo(G.w, G.h); } else { c.moveTo(G.w, 0); c.lineTo(G.w, G.h); }
      c.stroke();
      lab(c, 'velocità', 12, 18, 'left', C.ink); lab(c, 'quantità di moto', G.px + 12, G.py + 18, 'left', C.ink);
      [0, 1].forEach(i => {
        const q = G.at[i], t = tip(i), r = 11 + 4 * M[i]() ** 0.7;
        Drawings.puck(c, q.x, q.y, r, i ? 'fabric2' : 'paint');
        arrow(c, q.x, q.y, t.x, t.y, C.v, { width: 4 });
        lab(c, String(i + 1), q.x, q.y + r + 12, 'center', C.ink);
        c.strokeStyle = C.v; c.lineWidth = 2; c.fillStyle = alpha(C.v, 0.15); c.beginPath(); c.arc(t.x, t.y, 11, 0, Math.PI * 2); c.fill(); c.stroke();   // handle
      });
      // tip-to-tail sum, centred in its panel
      const a = mom(0), b = mom(1), P = [{ x: 0, y: 0 }, a, { x: a.x + b.x, y: a.y + b.y }];
      const x0 = Math.min(...P.map(p => p.x)), x1 = Math.max(...P.map(p => p.x)), y0 = Math.min(...P.map(p => p.y)), y1 = Math.max(...P.map(p => p.y));
      const k = Math.min(13, (G.w - 70) / (x1 - x0 || 1), (G.h - 90) / (y1 - y0 || 1));
      const X = p => G.px + G.w / 2 + (p.x - (x0 + x1) / 2) * k, Y = p => G.py + G.h / 2 + 8 - (p.y - (y0 + y1) / 2) * k;
      const side = (p, q, name, sub, d) => {                         // label beside the middle of the arrow p → q
        const dx = X(q) - X(p), dy = Y(q) - Y(p), L = Math.hypot(dx, dy); if (L < 14) return;
        vlabel(c, name, (X(p) + X(q)) / 2 - dy / L * d, (Y(p) + Y(q)) / 2 + dx / L * d, C.p, sub);
      };
      const turn = a.x * b.y - a.y * b.x >= 0 ? 1 : -1;                // which side of the triangle is the outside
      arrow(c, X(P[0]), Y(P[0]), X(P[1]), Y(P[1]), alpha(C.p, 0.6), { width: 4 });
      arrow(c, X(P[1]), Y(P[1]), X(P[2]), Y(P[2]), alpha(C.p, 0.6), { width: 4 });
      arrow(c, X(P[0]), Y(P[0]), X(P[2]), Y(P[2]), C.p, { width: 6.5 });
      side(P[0], P[1], 'p', '1', 20 * turn); side(P[1], P[2], 'p', '2', 20 * turn); side(P[0], P[2], 'p', 'tot', -24 * turn);
      if (Math.hypot(P[2].x, P[2].y) < 0.05) { c.fillStyle = C.p; c.beginPath(); c.arc(X(P[0]), Y(P[0]), 6, 0, Math.PI * 2); c.fill(); lab(c, 'totale nullo', X(P[0]) + 12, Y(P[0]) + 16, 'left', C.ink); }
    }
  });
  report();
}

/* ---------- 3. Same push, same time ----------
   Two carts start from rest and are pushed by the same force F for the same time T, without friction: a = F/m.
   At the end p = F T for both, while K = p²/(2m) is larger for the lighter one. Then they coast at constant speed.
   It is the twin of the simulation of the chapter on energy in which the length of the push was the same. */
{
  const ro = readout('ro-same');
  let t = 0, running = false;
  const restart = () => { t = 0; running = false; report(); sim.render(); };
  const M = [slider('r-tA', v => v + ' kg', () => restart()), slider('r-tB', v => v + ' kg', () => restart())];
  const F = slider('r-tF', v => v + ' N', () => restart()), T = slider('r-tT', v => num(v, 1) + ' s', () => restart());
  function cart(i) {
    const a = F() / M[i](), tp = Math.min(t, T());
    return { s: a * tp * tp / 2 + a * tp * (t - tp), v: a * tp, pushed: t < T() };
  }
  function report() {
    if (t === 0) return ro('Impulso della spinta su ogni carrello: ' + F() + ' N · ' + num(T(), 1) + ' s = ' + num(F() * T(), 1) + ' N·s.');
    ro([0, 1].map(i => { const q = cart(i), m = M[i](); return 'Carrello ' + 'AB'[i] + ': p = ' + num(m * q.v, 1) + ' kg·m/s, K = ' + num(m * q.v * q.v / 2, 1) + ' J'; }).join(' · ') +
      (t >= T() ? '. Stessa quantità di moto' + (M[0]() === M[1]() ? '.' : ', energie cinetiche diverse.') : ''));
  }
  const sim = Lab.create($('fig-same'), {
    step(S, dt) {
      if (!running) return;
      t += dt;
      if (t > T() + 2.5) running = false;
      report();
    },
    draw(S, c) {
      const { W, H } = S, top = 34, laneH = (H - top) / 2, x0 = Math.min(86, W * 0.24), w = Math.min(62, W * 0.17);
      // metres shown: enough for the lighter cart to be still in view when the push ends
      const len = Math.max(4, 1.5 * F() * T() ** 2 / 2 / Math.min(M[0](), M[1]())), k = (W - x0 - 60) / len;
      // clock of the push
      const wt = W - 28;
      c.fillStyle = alpha(C.obj, 0.1); c.fillRect(14, 12, wt, 14);
      c.fillStyle = alpha(C.F, 0.45); c.fillRect(14, 12, wt * Math.min(1, t / T()), 14);
      lab(c, t < T() ? 'durata della spinta: ' + num(Math.min(t, T()), 1) + ' s su ' + num(T(), 1) + ' s' : 'spinta finita', W / 2, 19, 'center', C.ink);
      [0, 1].forEach(i => {
        const q = cart(i), yf = top + laneH * (i + 1) - 66, m = M[i](), front = x0 + q.s * k;
        floor(c, 0, W, yf);
        const yt = Drawings.cart(c, front - w / 2, yf, w, 18, q.s * k / 6), hm = 5 + m * 3.6;
        Drawings.block(c, front - w / 2, yt, w * 0.6, hm);
        lab(c, 'AB'[i], front - w / 2, yt - hm - 10, 'center', C.ink);
        if (q.pushed) arrow(c, front - w - 6 - F() * 3.5, yf - 20, front - w - 6, yf - 20, C.F, { width: 4 });
        if (q.v > 0.05) arrow(c, front + 6, yf - 20, front + 6 + Math.min(q.v * 14, 100), yf - 20, C.v, { width: 4 });
        // bars: momentum (full width = 12 N · 1.5 s = 18 kg·m/s) and kinetic energy (full width = the largest K of the two at the end, at least 20 J)
        const p = m * q.v, K = p * q.v / 2, Kmax = Math.max(20, (F() * T()) ** 2 / 2 / Math.min(M[0](), M[1]()));
        [['p', p / 18, C.p, num(p, 1) + ' kg·m/s'], ['K', K / Kmax, tint.A, num(K, 1) + ' J']].forEach(([s, f, col, val], j) => {
          const y = yf + 17 + j * 20;
          c.fillStyle = alpha(C.obj, 0.1); c.fillRect(30, y, W - 44, 14);
          c.fillStyle = col; c.fillRect(30, y, (W - 44) * Math.min(1, f), 14);
          lab(c, s, 14, y + 7, 'left', C.ink); lab(c, val, W - 20, y + 7, 'right', C.ink);
        });
      });
    }
  });
  $('b-same').addEventListener('click', () => { t = 0; running = true; });
  $('b-same-reset').addEventListener('click', restart);
  report();
}

/* ---------- 4. The kick in slow motion ----------
   A foot hits a football (0.43 kg, radius 11 cm) at rest. The force is a pulse Fp sin²(π t/T) whose peak is dragged on the graph:
   impulse I = area = Fp T/2, average force Fp/2, final speed I/m. I is kept below IM so that the speed stays realistic.
   With "same impulse" on, dragging changes the duration and the peak follows, so that the area does not change.
   Times are in milliseconds on the graph; on screen one second lasts SLOW seconds of the real kick.
   The squashing of the ball is drawn proportional to the force; ball and foot move as the pulse says (pulseArea2 / m). */
{
  const m = 0.43, R = 0.11, IM = 13, SLOW = 0.006, AFTER = 0.009;
  const ro = readout('ro-kick');
  let Fp = 1800, T = 0.010, t = null, running = false, ax = null;     // t = null: before the first kick
  const same = $('c-kick');
  function report() {
    const I = Fp * T / 2;
    ro('Durata ' + num(T * 1000, 1) + ' ms · forza media ' + num(Fp / 2, 0) + ' N · impulso (area) ' + num(I, 1) + ' N·s · velocità del pallone ' + num(I / m, 1) + ' m/s = ' + num(I / m * 3.6, 0) + ' km/h');
  }
  const sim = Lab.create($('fig-kick'), {
    step(S, dt) {
      if (!running) return;
      t += dt * SLOW;
      if (t >= T + AFTER) { t = T + AFTER; running = false; }
    },
    hover: (S, p) => !!ax && Math.hypot(p.x - ax.X(T * 500), p.y - ax.Y(Fp)) < 24,
    down: (S, p) => !!ax && Math.hypot(p.x - ax.X(T * 500), p.y - ax.Y(Fp)) < 40,
    move(S, p) {
      const I = Fp * T / 2;
      T = clamp((p.x - ax.X(0)) / (ax.X(1) - ax.X(0)) * 2, 5, 20) / 1000;            // the peak is at half of the duration
      if (same.checked) { T = Math.max(T, 2 * I / 3000); Fp = 2 * I / T; }
      else Fp = clamp((ax.Y(0) - p.y) / (ax.Y(0) - ax.Y(1)), 300, Math.min(3000, 2 * IM / T));
      t = null; running = false; report();
    },
    draw(S, c) {
      const { W, H } = S, hs = 170, gy = hs - 22, ppm = Math.min(360, W * 0.62), h = 1.7 * ppm, r = R * ppm;
      // scene: close-up of the foot and the ball
      c.save(); c.beginPath(); c.rect(0, 0, W, hs); c.clip();
      Drawings.landscape(c, W, hs, gy, 0, ppm, { ground: 'lawn', clouds: false });
      Scenery.outdoors(c, W, gy, [['tree', 0.74, 0.34], ['tree', 0.87, 0.42]]);
      const tt = t === null ? -0.004 : t, F = pulse(tt, Fp, T), s = pulseArea2(tt, Fp, T) / m;
      const squash = F / 3000 * 0.07, xc = W * 0.4;                    // squash = shortening of the ball (m); xc = toe at the first contact
      // foot: it comes at 10 m/s, stays on the ball during the contact, then slows down
      const end = pulseArea2(T, Fp, T) / m, foot = tt < 0 ? 10 * tt : tt <= T ? s + squash : end + 5 * (tt - T);
      const X0 = 0.1, toe = 53 / 430, J = People.joints({ pose: 'standing' });
      const pose = { ...J, hip: 0.48, lean: 0.12, feet: [{ x: Math.min(0.3, X0 + foot / 1.7), y: R / 1.7 + 0.022, tilt: 0 }, { x: -0.06, y: 18 / 430, tilt: 0 }] };
      People.draw(c, xc - (X0 + toe) * h, gy, h, { pose, head: 'top', torso: 'tshirt', shirt: 'paint', trousers: 'fabric2', skin: '#d4a181', shoe: 'tennis', shoes: 'hot' });
      const w = 1 - squash / (2 * R);                                  // squashed along x, slightly taller
      c.save(); c.translate(xc + (s + squash / 2) * ppm + r, gy - r); c.scale(w, 1 + (1 - w) * 0.35);
      Drawings.ball(c, 0, 0, r, 0.3 + Math.max(0, tt - T) * 40, 'light'); c.restore();
      const bx = xc + (s + squash) * ppm;
      if (F > 0) arrow(c, bx, gy - r, bx + F * 0.045, gy - r, C.F, { width: 5 });
      const v = pulseArea(tt, Fp, T) / m;
      if (v > 0.5) arrow(c, xc + s * ppm + r, gy - 2 * r - 20, xc + s * ppm + r + v * 3, gy - 2 * r - 20, C.v, { width: 4, label: ['v'] });
      c.restore();
      // graph: whole pulse faint, the part already elapsed filled; dashed rectangle with the same area
      const G = ax = axes(c, 52, hs + 34, W - 74, H - hs - 78, { xmax: 20, ymax: 3200, xl: 'tempo (ms)', yl: 'forza (N)' });
      drawPulse(c, G, Fp, T, T, C.p, 0.14, alpha(C.F, t === null ? 1 : 0.4));
      if (t !== null) drawPulse(c, G, Fp, T, tt, C.p, 0.45);
      c.save(); c.setLineDash([6, 5]); c.strokeStyle = C.ink; c.lineWidth = 1.5; c.strokeRect(G.X(0), G.Y(Fp / 2), G.X(T * 1000) - G.X(0), G.Y(0) - G.Y(Fp / 2)); c.restore();
      const xm = G.X(T * 1000) + 8, fits = xm + 76 < W;                 // beside the rectangle, or above it if there is no room
      lab(c, 'forza media', fits ? xm : W - 8, G.Y(Fp / 2) - (fits ? 0 : 12), fits ? 'left' : 'right', C.ink);
      c.fillStyle = C.paper; c.strokeStyle = C.F; c.lineWidth = 3; c.beginPath(); c.arc(G.X(T * 500), G.Y(Fp), 9, 0, Math.PI * 2); c.fill(); c.stroke();
    }
  });
  $('b-kick').addEventListener('click', () => { t = -0.003; running = true; });
  report();
}

/* ---------- 5. The falling egg ----------
   A 60 g egg falls from height h: speed at the contact v = √(2 g h), so the impulse needed to stop it is m v whatever the surface.
   Each surface yields by a distance d (indicative values). With a pulse Fp sin²(π t/T) the braking distance is v T/2:
   hence T = 2d/v and Fp = 2 m v/T = 2 m g h/d. The weight, much smaller than the contact force, is left out.
   The shell breaks if the peak exceeds FB = 40 N. The curves of the surfaces already tried stay on the graph until h changes.
   Phases: 'idle', 'fall' (real time), 'contact' (slowed down: one second on screen lasts SLOW seconds), 'done'. */
{
  const m = 0.06, FB = 40, SLOW = 0.008;
  const SURF = {
    floor: { name: 'pavimento', d: 0.004, col: 'metal' }, rug: { name: 'tappeto', d: 0.010, col: 'hot' }, foam: { name: 'gommapiuma', d: 0.040, col: 'fabric' }
  };
  const ro = readout('ro-egg');
  let on = 'floor', ph = 'idle', t = 0, tried = {};
  const h = slider('r-egg', v => num(v, 1) + ' m', () => { tried = {}; reset(); });
  const speed = () => Math.sqrt(2 * g * h());
  const hit = s => { const T = 2 * SURF[s].d / speed(); return { T, Fp: 2 * m * speed() / T }; };
  function reset() { ph = 'idle'; t = 0; report(); sim.render(); }
  function report() {
    const { T, Fp } = hit(on), name = SURF[on].name[0].toUpperCase() + SURF[on].name.slice(1);
    ro(ph === 'done' ? name + ': impulso ' + num(m * speed(), 2) + ' N·s in ' + num(T * 1000, 1) + ' ms · forza massima ' + num(Fp, 0) + ' N · ' + (Fp > FB ? 'l\'uovo si rompe.' : 'l\'uovo è intero.')
      : 'Velocità all\'arrivo ' + num(speed(), 1) + ' m/s · quantità di moto da annullare ' + num(m * speed(), 2) + ' kg·m/s');
  }
  const sim = Lab.create($('fig-egg'), {
    step(S, dt) {
      if (ph === 'fall') { t += dt; if (g * t * t / 2 >= h()) { ph = 'contact'; t = 0; } }
      else if (ph === 'contact') { t += dt * SLOW; if (t >= hit(on).T) { ph = 'done'; tried[on] = true; report(); } }
    },
    draw(S, c) {
      const { W, H } = S, K = Drawings.colours(), narrow = W < 480, ws = narrow ? W : W * 0.36, hs = narrow ? H * 0.46 : H;
      const { T, Fp } = hit(on), soft = { floor: 0, rug: 10, foam: 44 }[on];                    // soft = thickness of the layer on the floor (px)
      const yf = hs - 26, ys = yf - soft, k = (hs - 26 - 44 - 62) / 1.2, E = 34, cx = ws / 2;     // k = px per metre, E = height of the egg (px)
      c.save(); c.beginPath(); c.rect(0, 0, ws, hs); c.clip();
      Drawings.room(c, ws, hs, yf, 0, 80);
      Scenery.indoors(c, ws, yf, [['picture', 0.66, 0.24, { up: 0.76 }]]);
      // height of the lowest point of the egg above the surface (px), negative when it sinks in
      const v = speed(), sunk = ph === 'contact' ? (v * t - pulseArea2(t, Fp, T) / m) / SURF[on].d : ph === 'done' ? 1 : 0;   // 0–1
      const dent = sunk * { floor: 0, rug: 5, foam: 20 }[on];
      const up = ph === 'idle' ? h() * k : ph === 'fall' ? Math.max(0, (h() - g * t * t / 2) * k) : -dent;
      if (soft) {                                                    // carpet or foam, with the hollow made by the egg
        c.fillStyle = K[SURF[on].col]; c.beginPath(); c.moveTo(cx - ws * 0.4, yf); c.lineTo(cx - ws * 0.4, ys); c.lineTo(cx - 34, ys);
        c.bezierCurveTo(cx - 16, ys, cx - 16, ys + dent, cx, ys + dent); c.bezierCurveTo(cx + 16, ys + dent, cx + 16, ys, cx + 34, ys);
        c.lineTo(cx + ws * 0.4, ys); c.lineTo(cx + ws * 0.4, yf); c.closePath(); c.fill();
      }
      const broken = Fp > FB && (ph === 'done' || (ph === 'contact' && pulse(t, Fp, T) > FB) || (ph === 'contact' && t > T / 2));
      Drawings.egg(c, cx, ys - up, E, broken);
      if (ph === 'idle') {                                           // hand holding the egg, and height
        People.drawHand(c, cx + 34, ys - up - E * 0.62, Math.PI, 330, '#d4a181');
        c.fillStyle = K.fabric; c.fillRect(cx + 33, ys - up - E * 0.62 - 10, ws, 20);
      }
      dashed(c, 26, ys, 26, ys - h() * k); lab(c, num(h(), 1) + ' m', 32, ys - h() * k / 2, 'left', C.ink);
      if (ph === 'contact') { const F = pulse(t, Fp, T); arrow(c, cx, ys + dent, cx, ys + dent - Math.min(120, 14 + F * 0.4), C.F, { width: 4 }); lab(c, 'al rallentatore', cx, 16, 'center', C.ink); }
      c.restore();
      // graph: curves already obtained, the current one while it grows, breaking threshold
      const gx = (narrow ? 0 : ws) + 48, gy = (narrow ? hs : 0) + 36, wide = W - gx - 16;
      const G = axes(c, gx, gy, wide, H - gy - 42, { xmax: hit('foam').T * 1100, ymax: hit('floor').Fp * 1.12, xl: 'tempo (ms)', yl: 'forza sull\'uovo (N)' });
      for (const s of Object.keys(SURF)) {
        const q = hit(s), until = s === on && ph === 'contact' ? t : tried[s] ? q.T : 0;
        if (until) drawPulse(c, G, q.Fp, q.T, until, K[SURF[s].col], 0.45);
      }
      dashed(c, gx, G.Y(FB), gx + wide, G.Y(FB), C.ink);
      lab(c, 'sopra questa linea il guscio si rompe', gx + wide, G.Y(FB) - 11, 'right', C.ink, narrow || wide < 330 ? SMALL : UIF);
      Object.keys(SURF).forEach((s, i) => { c.globalAlpha = tried[s] ? 1 : 0.35; c.fillStyle = K[SURF[s].col]; c.fillRect(gx + wide - 98, gy + 6 + i * 19, 12, 12); c.globalAlpha = 1; lab(c, SURF[s].name, gx + wide - 81, gy + 12 + i * 19, 'left', tried[s] ? C.ink : C.muted); });
    }
  });
  seg('[data-surf]', b => { on = b.dataset.surf; reset(); });
  $('b-egg').addEventListener('click', () => { ph = 'fall'; t = 0; report(); });
  report();
}

/* ---------- 6. The two skaters again ----------
   The same push as in the chapter on the principles of dynamics (Fp = 120 N for Tp = 0.5 s, movement from People.pushOff),
   but the skaters may already be gliding together at velocity V0. The camera moves at V0, so the landscape scrolls.
   pA = mA vA and pB = mB vB change by ∓Fp Tp = ∓60 kg·m/s; their sum stays (mA + mB) V0.
   xA, xB = abscissas of the hips relative to the camera (m); cam = position of the camera. Phases as in that chapter. */
{
  const Fp = 120, Tp = 0.5, WIND = 0.5, HOLD = 0.1, RISE = 0.9;
  const heightOf = m => 1.7 * Math.cbrt(m / 70);
  const ro = readout('ro-pair');
  const fresh = () => {
    const mA = M[0](), mB = M[1](), hA = heightOf(mA), hB = heightOf(mB), P = People.pushOff(hA, hB, Fp * Tp * Tp / 2 * (1 / mA + 1 / mB));
    return { ph: 'idle', t: 0, mA, mB, hA, hB, P, xA: -P.s0 * hA, xB: P.s0 * hB, vA: 0, vB: 0, cam: st ? st.cam : 0 };
  };
  let st = null;
  const restart = () => { st = fresh(); report(); sim.render(); };
  const M = [slider('r-kA', v => v + ' kg', () => restart()), slider('r-kB', v => v + ' kg', () => restart())];
  const V0 = slider('r-kV', v => num(v, 1) + ' m/s', () => restart());
  const momenta = () => [st.mA * (V0() + st.vA), st.mB * (V0() + st.vB)];
  function report() {
    const [a, b] = momenta();
    ro('v di A = ' + num(V0() + st.vA, 2) + ' m/s · v di B = ' + num(V0() + st.vB, 2) + ' m/s · quantità di moto totale = ' + num(a + b, 0) + ' kg·m/s' + (st.ph === 'glide' ? ', come prima della spinta' : ''));
  }
  function pose(h) {
    const P = st.P;
    if (st.ph === 'idle') return P.upright;
    if (st.ph === 'windUp') return People.mixJoints(P.upright, P.pushing(h, 0), ease(st.t / WIND));
    if (st.ph === 'push') return P.pushing(h, (st.t / Tp) ** 2);
    return People.mixJoints(P.pushing(h, 1), P.upright, ease(st.t / RISE));
  }
  st = fresh();
  const sim = Lab.create($('fig-pair'), {
    step(S, dt) {
      st.cam += V0() * dt;
      if (st.ph === 'idle') return;
      st.t += dt;
      if (st.ph === 'windUp' && st.t >= WIND + HOLD) { st.ph = 'push'; st.t -= WIND + HOLD; dt = st.t; }
      if (st.ph === 'windUp') return;
      // constant acceleration for h seconds, then constant velocity for what is left of dt: exact at any frame rate
      const h = st.ph === 'push' ? Math.min(dt, Tp - (st.t - dt)) : 0, aA = -Fp / st.mA, aB = Fp / st.mB;
      st.xA += st.vA * dt + aA * h * (dt - h / 2); st.vA += aA * h;
      st.xB += st.vB * dt + aB * h * (dt - h / 2); st.vB += aB * h;
      if (st.ph === 'push' && st.t >= Tp) { st.ph = 'glide'; st.t -= Tp; }
      report();
    },
    draw(S, c) {
      const { W, H } = S, hs = H - 3 * ROW - 24, gy = hs - 26, ppm = Math.min(W / (W < 480 ? 6 : 9), (hs - 80) / 2), X = x => W / 2 + x * ppm;
      c.save(); c.beginPath(); c.rect(0, 0, W, hs); c.clip();
      Drawings.landscape(c, W, hs, gy, st.cam, ppm, { ground: 'ice' });
      Scenery.outdoors(c, W, gy, [['fir', 0.08, 0.28, { snow: true }], ['fir', 0.85, 0.22, { snow: true }], ['fir', 0.92, 0.3, { snow: true }]], st.cam * ppm);
      c.strokeStyle = alpha(C.obj, 0.3); c.lineWidth = 2; c.beginPath();                          // scratches on the ice, 1 m apart: they show the motion
      for (let m = Math.floor(st.cam - W / 2 / ppm); m < st.cam + W / 2 / ppm + 1; m++) { const x = X(m - st.cam); c.moveTo(x, gy + 12); c.lineTo(x + 0.3 * ppm, gy + 12); }
      c.stroke();
      const one = (x, h, dir, v, name, o) => {
        People.draw(c, X(x), gy, h * ppm, { pose: pose(h), dir, skates: true, shoe: 'tennis', ...o });
        const y = gy - Math.max(st.hA, st.hB) * ppm - 14;
        if (st.ph === 'push') arrow(c, X(x), y, X(x) - dir * 46, y, C.F, { width: 4 });
        else if (Math.abs(v) > 0.03) arrow(c, X(x), y, X(x) + v * 40, y, C.v, { width: 4, label: ['v', name] });
      };
      one(st.xA, st.hA, 1, V0() + st.vA, 'A', { head: 'pony', torso: 'hoodie', shirt: 'paint', skin: '#d4a181' });
      one(st.xB, st.hB, -1, V0() + st.vB, 'B', { head: 'short-beard', torso: 'tshirt', shirt: 'fabric', skin: '#915b3c' });
      c.restore();
      const [a, b] = momenta(), max = Math.max(90, (st.mA + st.mB) * V0(), Math.abs(st.mA * V0()) + 60, st.mB * V0() + 60);
      momentumRows(c, 14, hs + 14, W - 28, max, [{ name: 'A', val: a }, { name: 'B', val: b }, { name: 'totale', val: a + b, total: true }], 'kg·m/s', 0);
    }
  });
  $('b-pair').addEventListener('click', () => { st = fresh(); st.ph = 'windUp'; report(); });
  $('b-pair-reset').addEventListener('click', restart);
  report();
}

/* ---------- 7. Inside or outside the system? ----------
   Two carts on a track (A: mass and initial velocity to choose; B: 2 kg, at rest) carry magnets that repel each other:
   F = Q/d², with d = distance between the fronts plus 3 cm (Q chosen so that they turn back about 20 cm apart). Optional friction μ m g.
   The graph shows the momentum of the chosen system against time: it is flat only if no external force acts on the system along the track.
   Integration: semi-implicit Euler with 40 substeps per frame. */
{
  const mB = 2, Q = 0.1, MU = 0.02, L = 4.6, TM = 4, LEN = 0.5;       // L = track (m), TM = longest clip (s), LEN = length of a cart (m)
  const ro = readout('ro-sys');
  let who = 'both', st;
  const m = slider('r-ym', v => num(v, 1) + ' kg', () => restart()), v0 = slider('r-yv', v => num(v, 1) + ' m/s', () => restart());
  const rough = $('c-sys');
  const reset = () => { st = { t: 0, xA: 0.6, xB: 2.3, vA: v0(), vB: 0, F: 0, running: false, log: [] }; record(); };
  const record = () => st.log.push({ t: st.t, a: m() * st.vA, b: mB * st.vB });
  function restart() { reset(); report(); sim.render(); }
  const value = q => who === 'A' ? q.a : who === 'B' ? q.b : q.a + q.b;
  function report() {
    const now = value(st.log[st.log.length - 1]), was = value(st.log[0]), name = { A: 'solo A', B: 'solo B', both: 'A e B' }[who];
    ro('Sistema: ' + name + ' · quantità di moto all\'inizio ' + num(was, 2) + ', ora ' + num(now, 2) + ' kg·m/s' +
      (st.t > 0.5 && !st.running ? (Math.abs(now - was) < 0.02 ? '. Si è conservata.' : '. È cambiata: sul sistema hanno agito forze esterne.') : ''));
  }
  reset();
  const sim = Lab.create($('fig-sys'), {
    step(S, dt) {
      if (!st.running) return;
      const N = 40, h = dt / N, mu = rough.checked ? MU : 0;
      for (let i = 0; i < N; i++) {
        st.F = Q / (st.xB - st.xA - LEN + 0.03) ** 2;
        // friction opposes the motion; a cart at rest moves only if the magnetic force exceeds it
        const move = (v, F, M) => {
          const f = mu * M * g;
          if (Math.abs(v) < 1e-3 && Math.abs(F) <= f) return 0;
          const w = v + F / M * h, s = Math.sign(Math.abs(v) < 1e-3 ? F : v), u = w - s * f / M * h;
          return u * s < 0 && Math.abs(F) <= f ? 0 : u;
        };
        st.vA = move(st.vA, -st.F, m()); st.vB = move(st.vB, st.F, mB);
        st.xA += st.vA * h; st.xB += st.vB * h;
      }
      st.t += dt; record();
      if (st.t >= TM || st.xB > L - 0.3 || st.xA < 0.3) st.running = false;
      report();
    },
    draw(S, c) {
      const { W, H } = S, yf = 138, k = (W - 20) / L, X = x => 10 + x * k, w = LEN * k, hb = Math.max(16, w * 0.3);
      floor(c, 0, W, yf);
      if (rough.checked) { c.strokeStyle = alpha(C.obj, 0.6); c.lineWidth = 1.5; c.beginPath(); for (let x = 4; x < W; x += 9) { c.moveTo(x, yf + 8); c.lineTo(x + 6, yf + 2); } c.stroke(); }
      const top = Drawings.cart(c, X(st.xA), yf, w, hb, st.xA * 12); Drawings.cart(c, X(st.xB), yf, w, hb, st.xB * 12);
      // magnets on the facing ends (same poles towards each other), masses as plates
      const K = Drawings.colours();
      for (const [x, s] of [[st.xA, 1], [st.xB, -1]]) {
        c.fillStyle = K.metal; c.fillRect(X(x) + s * w * 0.18 - w * 0.11, top - 10, w * 0.22, 10);
        c.fillStyle = K.hot; c.fillRect(s > 0 ? X(x) + w * 0.29 : X(x) - w * 0.5, top - 10, w * 0.21, 10);
      }
      lab(c, 'A', X(st.xA) - w * 0.25, top - 12, 'center', C.ink); lab(c, 'B', X(st.xB) + w * 0.25, top - 12, 'center', C.ink);
      // boundary of the system
      const box = who === 'both' ? [st.xA, st.xB] : who === 'A' ? [st.xA, st.xA] : [st.xB, st.xB];
      c.save(); c.setLineDash([7, 5]); c.strokeStyle = C.p; c.lineWidth = 2.5; Lab.rrect(c, X(box[0]) - w / 2 - 7, top - 26, X(box[1]) - X(box[0]) + w + 14, yf - top + 30, 10);
      c.fillStyle = alpha(C.p, 0.08); c.fill(); c.stroke(); c.restore();
      // forces along the track: external ones solid, internal ones faint (they cancel in pairs)
      const force = (x, F, s, ext, y) => { if (F > 0.03) arrow(c, x, y, x + s * Math.min(70, 8 + F * 22), y, ext ? C.F : alpha(C.F, 0.35), { width: 4 }); };
      if (who !== 'B') force(X(st.xA) + w * 0.3, st.F, -1, who === 'A', top - 38);
      if (who !== 'A') force(X(st.xB) - w * 0.3, st.F, 1, who === 'B', top - 38);
      if (rough.checked) {
        if (who !== 'B' && Math.abs(st.vA) > 0.01) force(X(st.xA), MU * m() * g * 1.5, -Math.sign(st.vA), true, yf + 16);
        if (who !== 'A' && Math.abs(st.vB) > 0.01) force(X(st.xB), MU * mB * g * 1.5, -Math.sign(st.vB), true, yf + 16);
      }
      lab(c, who === 'both' ? 'forze tra A e B: interne' : 'forza dell\'altro carrello: esterna', W / 2, 18, 'center', C.ink);
      // graph: the chosen system bold, the two carts faint
      const P = m() * v0(), G = axes(c, 48, yf + 62, W - 66, H - yf - 62 - 42, { xmax: TM, ymin: -P * 0.6, ymax: P * 1.45, xl: 'tempo (s)', yl: 'quantità di moto (kg·m/s)' });
      const curve = (f, col, wd) => { c.strokeStyle = col; c.lineWidth = wd; c.lineJoin = 'round'; c.beginPath(); st.log.forEach(q => c.lineTo(G.X(q.t), G.Y(f(q)))); c.stroke(); };
      curve(q => q.a, alpha(C.p, 0.4), 2); curve(q => q.b, alpha(C.p, 0.4), 2); curve(value, C.p, 4.5);
      const e = st.log[st.log.length - 1];
      if (st.t > 0.3) {
        const x = Math.min(G.X(e.t) + 6, W - 12);
        if (who !== 'A') lab(c, 'A', x, G.Y(e.a), 'left'); if (who !== 'B') lab(c, 'B', x, G.Y(e.b), 'left');
      }
      c.fillStyle = C.p; c.beginPath(); c.arc(G.X(e.t), G.Y(value(e)), 6, 0, Math.PI * 2); c.fill();
    }
  });
  seg('[data-sys]', b => { who = b.dataset.sys; report(); sim.render(); });
  rough.addEventListener('change', restart);
  $('b-sys').addEventListener('click', () => { reset(); st.running = true; report(); });
  report();
}

/* ---------- 8. From one throw to the rocket ----------
   A rocket of 10 t in empty space, at rest, ejects its fuel (fraction f of the mass) in N equal bursts, at U = 3 km/s relative to the rocket.
   Each burst dm changes the velocity by U dm/M, with M = mass before the burst (as in simulation 1): the last bursts push a lighter rocket.
   For many bursts the final velocity approaches U ln(1/(1 − f)). Units: t, km/s and millions of kg·m/s (= t·km/s).
   The camera follows the rocket; each burst becomes a cloud that keeps its own velocity. The bursts are spread over FIRE seconds. */
{
  const M0 = 10, U = 3, FIRE = 3, COAST = 1.2;
  const ro = readout('ro-rocket');
  let N = 1, st, done = {};
  const f = slider('r-fuel', v => v + '%', () => { done = {}; restart(); });
  const reset = () => { st = { t: 0, n: 0, V: 0, cam: 0, puffs: [], running: false }; };
  function restart() { reset(); report(); sim.render(); }
  const final = n => { let V = 0, M = M0; for (let i = 0; i < n; i++) { const dm = f() / 100 * M0 / n; V += U * dm / M; M -= dm; } return V; };
  const limit = () => U * Math.log(1 / (1 - f() / 100));
  function report() {
    ro('Emissioni ' + st.n + ' su ' + N + ' · velocità del razzo ' + num(st.V, 2) + ' km/s' + (done[N] && !st.running && st.t ? ' · valore limite con tantissime emissioni: ' + num(limit(), 2) + ' km/s' : ''));
  }
  reset();
  const sim = Lab.create($('fig-rocket'), {
    step(S, dt) {
      if (!st.running) return;
      st.t += dt;
      const dm = f() / 100 * M0 / N;
      while (st.n < N && st.t >= 0.3 + st.n * FIRE / N) {
        st.V += U * dm / (M0 - st.n * dm); st.n++;
        st.puffs.push({ x: 0, v: st.V - U, m: dm });
      }
      st.cam += st.V * dt;
      for (const p of st.puffs) p.x += (p.v - st.V) * dt;              // position relative to the rocket (km/s · s of screen time)
      if (st.t > 0.3 + FIRE + COAST) { st.running = false; done[N] = final(N); }
      report();
    },
    draw(S, c) {
      const { W, H } = S, hs = 130, y = hs / 2 + 6, K = Drawings.colours(), xr = W * 0.72, L = Math.min(110, W * 0.26);
      // space: dark in both themes, with stars that shift slowly
      c.fillStyle = '#0a1330'; c.fillRect(0, 0, W, hs);
      c.fillStyle = '#f3efd9';
      for (let i = 1; i < W / 9; i++) { const sx = ((((i * 0.7549) % 1) * W - st.cam * 14 * (0.5 + i % 3 / 2)) % W + W) % W; c.globalAlpha = 0.35 + 0.2 * (i % 4); c.beginPath(); c.arc(sx, (i * 0.5698) % 1 * hs, 0.7 + 0.3 * (i % 3), 0, Math.PI * 2); c.fill(); }
      c.globalAlpha = 1;
      st.puffs.forEach(p => {                                        // clouds of gas, larger if more massive; they spread and fade
        const age = -p.x / U, r = (5 + 9 * Math.sqrt(p.m)) * (0.6 + 0.5 * Math.min(1, age * 2));
        c.fillStyle = alpha(K.flame, 0.85 / (1 + 0.5 * age)); c.beginPath(); c.arc(xr - L * 0.55 + p.x * 44, y, r, 0, Math.PI * 2); c.fill();
      });
      Drawings.rocket(c, xr, y, L, 1 - st.n / N, st.running && st.n < N && st.n > 0);
      if (st.V > 0.02) arrow(c, xr, 18, xr + Math.min(W - xr - 24, st.V * 24), 18, '#62a0ff', { width: 4 });
      // momenta: rocket (with the fuel still on board), gas, total
      const dm = f() / 100 * M0 / N, pr = (M0 - st.n * dm) * st.V, max = 12;   // the largest value, 10 · 3/e = 11, is reached with 63% of fuel
      lab(c, 'quantità di moto (milioni di kg·m/s)', 14, hs + 18, 'left', C.ink);
      momentumRows(c, 14, hs + 30, W - 28, max, [{ name: 'razzo', val: pr }, { name: 'gas', val: -pr }, { name: 'totale', val: 0, total: true }], '');
      // final velocity against the number of bursts
      const y0 = hs + 30 + 3 * ROW + 40, h = H - y0 - 40, ymax = limit() * 1.25, Y = v => y0 + h * (1 - v / ymax), opts = [1, 2, 5, 50], x0 = 46, w = W - 62;
      c.strokeStyle = C.obj; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x0, y0 + h); c.lineTo(x0 + w, y0 + h); c.stroke();
      lab(c, 'velocità finale (km/s)', 14, y0 - 14, 'left', C.ink);
      dashed(c, x0, Y(limit()), x0 + w, Y(limit())); lab(c, num(limit(), 1), x0 - 6, Y(limit()), 'right', C.muted, SMALL); lab(c, 'limite', x0 + 6, Y(limit()) - 10, 'left');
      opts.forEach((n, i) => {
        const cx = x0 + (i + 0.5) * w / 4, bw = Math.min(54, w / 7);
        if (done[n]) { c.fillStyle = C.v; c.fillRect(cx - bw / 2, Y(done[n]), bw, y0 + h - Y(done[n])); lab(c, num(done[n], 2), cx, (Y(done[n]) + y0 + h) / 2, 'center', C.ink); }
        lab(c, n === 1 ? '1 emissione' : W < 420 ? String(n) : n + ' emissioni', cx, y0 + h + 14, 'center', n === N ? C.ink : C.muted, W < 420 ? SMALL : UIF);
      });
    }
  });
  seg('[data-burst]', b => { N = +b.dataset.burst; restart(); });
  $('b-rocket').addEventListener('click', () => { reset(); st.running = true; report(); });
  report();
}

/* ---------- 9. The collision lab ----------
   Two carts on a line, without friction. e = ratio between the speeds of separation and approach (1 elastic, 0 perfectly inelastic):
   with vG = velocity of the centre of mass, vA' = vG − e mB (vA − vB)/(mA + mB), vB' = vG + e mA (vA − vB)/(mA + mB).
   Momentum is the same before and after for any e; the kinetic energy that disappears is (1 − e²) times that of the relative motion.
   The carts touch at x = 0 at time TC; positions are exact functions of time. If vA ≤ vB they never meet. */
{
  const TC = 1.3, TE = 3;
  const ro = readout('ro-lab');
  let t = 0, running = false;
  const restart = () => { t = 0; running = false; report(); sim.render(); };
  const M = [slider('r-lmA', v => v + ' kg', () => restart()), slider('r-lmB', v => v + ' kg', () => restart())];
  const V = [slider('r-lvA', v => num(v, 1) + ' m/s', () => restart()), slider('r-lvB', v => num(v, 1) + ' m/s', () => restart())];
  const e = slider('r-le', v => v === 1 ? '1 · elastico' : v === 0 ? '0 · compl. anelastico' : num(v, 1) + ' · anelastico', () => restart());
  const meet = () => V[0]() > V[1]();
  function after() {
    const [a, b] = [M[0](), M[1]()], u = V[0]() - V[1](), vG = (a * V[0]() + b * V[1]()) / (a + b);
    return [vG - e() * b * u / (a + b), vG + e() * a * u / (a + b)];
  }
  const now = () => t > TC && meet() ? after() : [V[0](), V[1]()];
  const kin = v => M[0]() * v[0] ** 2 / 2 + M[1]() * v[1] ** 2 / 2, mom = v => M[0]() * v[0] + M[1]() * v[1];
  function report() {
    if (!meet()) return ro('Così i carrelli non si incontrano: A deve andare verso destra più in fretta di B.');
    const v0 = [V[0](), V[1]()], v1 = after();
    ro(t <= TC ? 'Prima dell\'urto: quantità di moto totale ' + num(mom(v0), 1) + ' kg·m/s, energia cinetica totale ' + num(kin(v0), 1) + ' J.'
      : 'Dopo l\'urto: v di A = ' + num(v1[0], 2) + ' m/s, v di B = ' + num(v1[1], 2) + ' m/s · quantità di moto totale ' + num(mom(v1), 1) + ' kg·m/s (uguale) · energia cinetica totale ' + num(kin(v1), 1) + ' J' + (e() === 1 ? ' (uguale)' : ' (prima ' + num(kin(v0), 1) + ' J)'));
  }
  const sim = Lab.create($('fig-lab'), {
    step(S, dt) {
      if (!running) return;
      t += dt;
      if (t >= TE || (meet() && t > TC && Math.max(...after().map(Math.abs)) * (t - TC) > 2.5)) running = false;   // before a cart leaves the figure
      report();
    },
    draw(S, c) {
      const { W, H } = S, yf = 128, k = W / 9.5, kv = Math.min(11, W / 50), w = Math.min(70, W * 0.17), v = now();
      floor(c, 0, W, yf);
      // when the carts do not meet, they start side by side around the centre and just move
      const base = meet() ? [0, 0] : [-1.2, 1.2], xs = [0, 1].map(i => W / 2 + (base[i] + (t <= TC || !meet() ? V[i]() * (t - (meet() ? TC : 0)) : v[i] * (t - TC))) * k + (i ? 1 : -1) * (w / 2 + 4));
      xs.forEach((x, i) => {
        const m = M[i](), top = Drawings.cart(c, x, yf, w, 18, (x - W / 2) / 6), hm = 6 + m * 6;
        Drawings.block(c, x, top, w * 0.6, hm, i ? 'fabric2' : 'metal');
        lab(c, 'AB'[i], x, top - hm - 10, 'center', C.ink);
        if (Math.abs(v[i]) > 0.03) arrow(c, x - v[i] * kv, 22, x + v[i] * kv, 22, C.v, { width: 4 });   // centred on the cart, so it stays in the figure
      });
      // momenta, with a dashed line at the initial total
      const ps = [M[0]() * v[0], M[1]() * v[1]], v1 = after(), all = [M[0]() * V[0](), M[1]() * V[1](), M[0]() * v1[0], M[1]() * v1[1], mom(v)];
      const R = momentumRows(c, 14, yf + 34, W - 28, Math.max(3, ...all.map(Math.abs)) * 1.05, [{ name: 'A', val: ps[0] }, { name: 'B', val: ps[1] }, { name: 'totale', val: ps[0] + ps[1], total: true }]);
      dashed(c, R.x0 + mom(v) * R.k, yf + 34, R.x0 + mom(v) * R.k, yf + 34 + 3 * ROW, C.p);
      // kinetic energies: full width = initial total
      const K0 = kin([V[0](), V[1]()]), K = [0, 1].map(i => M[i]() * v[i] ** 2 / 2);
      const long = W > 520;
      lab(c, 'energia cinetica', 14, yf + 34 + 3 * ROW + 24, 'left', C.ink);
      splitBar(c, 14, yf + 34 + 3 * ROW + 66, W - 28, 22, [{ name: 'di A', val: K[0], col: tint.A }, { name: 'di B', val: K[1], col: tint.B }, { name: long ? 'in altre forme' : 'altre forme', val: Math.max(0, K0 - K[0] - K[1]), col: tint.Q }], K0);
    }
  });
  $('b-lab').addEventListener('click', () => { t = 0; running = true; report(); });
  $('b-lab-reset').addEventListener('click', restart);
  report();
}

/* ---------- 10. Light against heavy ----------
   Head-on elastic collision of a puck A (mass r times that of B) at v = 2 m/s against a puck B at rest, seen from above:
   vA' = v (r − 1)/(r + 1), vB' = 2 v r/(r + 1). The slider moves on a logarithmic scale, r = 10^x with x from −1 to 1.
   Each trial leaves two points on the graph (velocities as multiples of v); the exact curves can be shown on request. */
{
  const v = 2, TC = 1, TE = 2.6;
  const ro = readout('ro-ratio');
  let t = 0, running = false;
  const trials = [], show = $('c-ratio');
  const fmt = r => r >= 0.995 ? num(r, r < 9.95 ? 1 : 0) + ' : 1' : '1 : ' + num(1 / r, 1 / r < 9.95 ? 1 : 0);
  const x = slider('r-ratio', q => fmt(10 ** q), () => { t = 0; running = false; report(); sim.render(); });
  const ratio = () => 10 ** x(), out = r => [(r - 1) / (r + 1), 2 * r / (r + 1)];
  function report() {
    const [a, b] = out(ratio());
    ro(t <= TC ? 'Massa di A : massa di B = ' + fmt(ratio()) + ' · A arriva a ' + num(v, 1) + ' m/s, B è fermo.'
      : 'Dopo l\'urto: A ' + (Math.abs(a) < 0.005 ? 'si ferma' : (a < 0 ? 'torna indietro a ' : 'prosegue a ') + num(Math.abs(a * v), 2) + ' m/s') + ' · B parte a ' + num(b * v, 2) + ' m/s');
  }
  const sim = Lab.create($('fig-ratio'), {
    step(S, dt) {
      if (!running) return;
      t += dt;
      if (t >= TE) { running = false; const q = x(); if (!trials.includes(q)) trials.push(q); }
      report();
    },
    draw(S, c) {
      const { W, H } = S, K = Drawings.colours(), hs = 118, y = hs / 2 + 8, k = W / 8, r = ratio(), o = out(r);
      c.fillStyle = alpha(K.ice, 0.75); c.fillRect(0, 0, W, hs);
      // B has a fixed mass at the centre of the range: radii as if the pucks were made of the same material
      const s = Math.min(1, W / 520), rA = 17 * s * Math.cbrt(r) + 3, rB = 17 * s + 3, touch = W * 0.45;
      const xA = touch - rA + (t <= TC ? v * (t - TC) : o[0] * v * (t - TC)) * k, xB = touch + rB + (t <= TC ? 0 : o[1] * v * (t - TC)) * k;
      Drawings.puck(c, xA, y, rA, 'paint'); Drawings.puck(c, xB, y, rB, 'fabric2');
      lab(c, 'A', xA, y, 'center', C.ink); lab(c, 'B', xB, y, 'center', C.ink);
      const vs = t <= TC ? [v, 0] : o.map(q => q * v);
      [xA, xB].forEach((q, i) => { if (Math.abs(vs[i]) > 0.03) arrow(c, q, 14, q + vs[i] * 22, 14, C.v, { width: 4 }); });
      // graph on a logarithmic axis
      const gx = 44, gy = hs + 38, w = W - 64, h = H - gy - 46, X = q => gx + (q + 1) / 2 * w, Y = q => gy + h * (1 - (q + 1.1) / 3.3);
      c.strokeStyle = C.grid; c.lineWidth = 1; c.beginPath();
      for (const q of [-1, 1, 2]) { c.moveTo(gx, Y(q)); c.lineTo(gx + w, Y(q)); }
      for (const q of [0.1, 0.2, 0.5, 1, 2, 5, 10]) { c.moveTo(X(Math.log10(q)), gy); c.lineTo(X(Math.log10(q)), gy + h); }
      c.stroke();
      c.strokeStyle = C.obj; c.lineWidth = 1.5; c.beginPath(); c.moveTo(gx, Y(0)); c.lineTo(gx + w, Y(0)); c.moveTo(gx, gy); c.lineTo(gx, gy + h); c.stroke();
      for (const [q, s2] of [[-1, '−v'], [0, '0'], [1, 'v'], [2, '2v']]) lab(c, s2, gx - 7, Y(q), 'right', C.ink);
      for (const [q, s2] of [[0.1, '1:10'], [0.2, '1:5'], [0.5, '1:2'], [1, '1:1'], [2, '2:1'], [5, '5:1'], [10, '10:1']]) lab(c, s2, X(Math.log10(q)), gy + h + 11, 'center', C.muted, SMALL);
      lab(c, 'velocità dopo l\'urto', gx - 30, gy - 14, 'left', C.ink); lab(c, 'massa di A : massa di B', gx + w, gy + h + 29, 'right', C.ink);
      const COL = [K.paint, K.fabric2];
      if (show.checked) [0, 1].forEach(i => { c.strokeStyle = COL[i]; c.lineWidth = 3; c.beginPath(); for (let j = 0; j <= 80; j++) { const q = -1 + j / 40; c.lineTo(X(q), Y(out(10 ** q)[i])); } c.stroke(); });
      dashed(c, X(x()), gy, X(x()), gy + h);
      for (const q of trials) out(10 ** q).forEach((val, i) => { c.fillStyle = COL[i]; c.strokeStyle = C.obj; c.lineWidth = 1.5; c.beginPath(); c.arc(X(q), Y(val), 6, 0, Math.PI * 2); c.fill(); c.stroke(); });
      ['A', 'B'].forEach((s2, i) => { const lx = gx + w - 74 + i * 40; c.fillStyle = COL[i]; c.beginPath(); c.arc(lx, gy - 14, 6, 0, Math.PI * 2); c.fill(); lab(c, s2, lx + 11, gy - 14, 'left', C.ink); });
    }
  });
  const go = () => { t = 0; running = true; report(); };
  document.querySelectorAll('[data-ratio]').forEach(b => b.addEventListener('click', () => { setSlider('r-ratio', b.dataset.ratio); go(); }));
  $('b-ratio').addEventListener('click', go);
  show.addEventListener('change', () => sim.render());
  report();
}

/* ---------- 11. Newton's cradle ----------
   Five equal steel balls hanging in a row. The n balls lifted on the left come down together, stop, and the last n on the right leave
   with the same velocity: the only outcome that conserves both momentum and kinetic energy with the other balls at rest.
   Motion: θ(t) = θ0 cos ω t; θ > 0 moves the n balls on the left, θ < 0 the n on the right. Without losses, slowed down on screen. */
{
  const TH = 0.62, OM = 2.6;                                          // largest amplitude (rad) and angular frequency on screen (rad/s)
  const ro = readout('ro-cradle');
  let n = 1, t = 0, running = false;
  const balls = k => k === 1 ? '1 sfera' : k + ' sfere';
  function report() {
    ro(!running ? 'Hai sollevato ' + balls(n) + '. Quante si alzeranno dall\'altra parte?'
      : t * OM < Math.PI / 2 ? 'Scende ' + (n === 1 ? '1 sfera…' : 'un gruppo di ' + n + ' sfere…')
      : (n === 1 ? 'Ne parte 1' : 'Ne partono ' + n) + ', con la stessa velocità: quantità di moto ed energia cinetica sono quelle di prima.');
  }
  const sim = Lab.create($('fig-cradle'), {
    step(S, dt) { if (running) { t += dt; report(); } },
    draw(S, c) {
      const { W, H } = S, K = Drawings.colours(), yf = H - 26, r = Math.min(24, W / 22), L = H - 26 - 34 - 22 - r, top = 34, x0 = W / 2 - 4 * r;
      Drawings.room(c, W, H, yf, 0, 80);
      Scenery.indoors(c, W, yf, [['plant', 0.95, 0.24, { wide: true }]]);
      // amplitude: TH, or less if the lifted balls would leave the figure; half = half width of the frame, beyond the farthest ball
      const th0 = Math.min(TH, Math.asin(Math.min(1, (W / 2 - 5 * r - 18) / L))), a = th0 * Math.cos(OM * t), half = 5 * r + L * Math.sin(th0) + 16;
      c.fillStyle = K.wood; c.fillRect(W / 2 - half, top - 10, 2 * half, 10); c.fillRect(W / 2 - half, top - 10, 9, yf - top + 10); c.fillRect(W / 2 + half - 9, top - 10, 9, yf - top + 10);
      for (let i = 0; i < 5; i++) {
        const th = a > 0 ? (i < n ? -a : 0) : (i >= 5 - n ? -a : 0), xp = x0 + 2 * r * i, x = xp + L * Math.sin(th), y = top + L * Math.cos(th);
        c.strokeStyle = K.rope; c.lineWidth = 2; c.beginPath(); c.moveTo(xp, top); c.lineTo(x, y); c.stroke();
        Lab.ball(c, x, y, r - 0.5, K.metal, K.light);
      }
      // velocity of the moving group, below it
      const w = th0 * OM * Math.sin(OM * t);
      if (running && Math.abs(w) > 0.25) {
        const i = a > 0 ? (n - 1) / 2 : 4 - (n - 1) / 2, x = x0 + 2 * r * i - L * Math.sin(a), y = top + L * Math.cos(a) + r + 13;
        arrow(c, x - w * 18, y, x + w * 18, y, C.v, { width: 4 });
      }
    }
  });
  const restart = () => { t = 0; running = false; report(); sim.render(); };
  seg('[data-lift]', b => { n = +b.dataset.lift; restart(); });
  $('b-cradle').addEventListener('click', () => { t = 0; running = true; report(); });
  $('b-cradle-reset').addEventListener('click', restart);
  report();
}

/* ---------- 12. The arrow and the bale: ballistic pendulum ----------
   Phase 1, the impact: an arrow (mass m, velocity v) sticks into a small straw bale (mass M) hanging at rest on ropes of length L = 1.5 m.
   The contact lasts so little that the bale has no time to move: m v = (m + M) V.
   Phase 2, the swing: ½ (m + M) V² = (m + M) g h, so h = V²/(2g). θ'' = −(g/L) sin θ, integrated with small steps;
   the bale stays parallel to itself because it hangs on parallel ropes. The flight of the arrow is slowed down FL times.
   From the height one goes back to the speed: v = (m + M)/m · √(2 g h). st.max = largest angle reached so far. */
{
  const L = 1.5, FL = 30, X0 = -1.35;                                 // X0 = starting abscissa of the arrow tip (m, 0 = left side of the bale)
  const ro = readout('ro-bale');
  let st;
  const m = slider('r-bm', v => v + ' g', () => restart()), M = slider('r-bM', v => num(v, 1) + ' kg', () => restart()), v = slider('r-bv', q => q + ' m/s', () => restart());
  const reset = () => { st = { ph: 'idle', x: X0, th: 0, w: 0, max: 0 }; };
  function restart() { reset(); report(); sim.render(); }
  const V = () => m() / 1000 * v() / (m() / 1000 + M()), top = () => V() ** 2 / 2 / g;
  function report() {
    const mk = m() / 1000;
    ro(st.ph === 'idle' || st.ph === 'fly' ? 'Quantità di moto della freccia: ' + num(mk, 3) + ' kg · ' + v() + ' m/s = ' + num(mk * v(), 2) + ' kg·m/s'
      : 'Subito dopo l\'urto V = ' + num(V(), 2) + ' m/s' + (st.peaked ? ' · altezza raggiunta h = ' + num(top() * 100, 1) + ' cm, da cui v = ' + num((mk + M()) / mk * Math.sqrt(2 * g * top()), 0) + ' m/s' : '') +
        ' · energia cinetica: ' + num(mk * v() ** 2 / 2, 1) + ' J prima dell\'urto, ' + num((mk + M()) * V() ** 2 / 2, 1) + ' J dopo');
  }
  reset();
  const sim = Lab.create($('fig-bale'), {
    step(S, dt) {
      if (st.ph === 'fly') {
        st.x += v() / FL * dt;
        if (st.x >= 0) { st.x = 0; st.ph = 'swing'; st.w = V() / L; report(); }
      } else if (st.ph === 'swing') {
        for (let i = 0; i < 20; i++) { st.w -= g / L * Math.sin(st.th) * dt / 20; st.th += st.w * dt / 20; }
        if (!st.peaked && st.w <= 0) { st.peaked = true; st.max = Math.acos(1 - top() / L); report(); }
      }
    },
    draw(S, c) {
      const { W, H } = S, K = Drawings.colours(), y0 = 62, k = Math.min((H - y0 - 110) / (L + 0.3), W / 5.2), yf = H - 30, xh = W * 0.52;
      Drawings.landscape(c, W, H, yf, 0, 80, { ground: 'lawn' });
      Scenery.outdoors(c, W, yf, [['barn', 0.15, 0.18], ['tree', 0.95, 0.24]]);
      const w = 0.62 * k, hb = 0.42 * k, dx = L * Math.sin(st.th) * k, dy = L * Math.cos(st.th) * k, bx = xh + dx, by = y0 + dy;   // (bx, by) = top centre of the bale
      // wooden frame
      const xl = xh - 0.75 * k, xr = xh + 1.75 * k;
      c.fillStyle = K.wood; for (const x of [xl, xr]) c.fillRect(x - 4, y0 - 8, 8, yf - y0 + 8); c.fillRect(xl - 14, y0 - 8, xr - xl + 28, 9);
      // height reached
      const base = y0 + L * k + hb;
      dashed(c, xl, base, xr, base);
      if (st.peaked) { const yh = base - top() * k; dashed(c, xl, yh, xr, yh); lab(c, 'h = ' + num(top() * 100, 1) + ' cm', xr - 10, base + 14, 'right', C.ink); }
      for (const s of [-0.38, 0.38]) Drawings.rope(c, [[xh + s * w, y0], [bx + s * w, by]], 2);
      const depth = 0.3 * w, tip = st.ph === 'swing' ? bx - w / 2 + depth : xh - w / 2 + st.x * k;
      const shaft = () => Drawings.archeryArrow(c, tip, by + hb * 0.5, 0.75 * k);
      shaft();                                                       // the bale is drawn over the point of the arrow
      Drawings.bale(c, bx, by + hb, w, hb);
      if (st.ph === 'idle' || st.ph === 'fly') arrow(c, tip - 0.4 * k, by + hb * 0.5 - 18, tip - 0.4 * k + v() * 0.9, by + hb * 0.5 - 18, C.v, { width: 4, label: ['v'] });
      else if (Math.abs(st.w) > 0.05) { const q = st.w * L * 18; arrow(c, bx, by + hb + 14, bx + q * Math.cos(st.th), by + hb + 14 - q * Math.sin(st.th), C.v, { width: 4 }); }
      // which law holds in each phase
      const phase = st.ph === 'swing' ? 1 : 0, bw = Math.min(250, (W - 36) / 2);
      [['1. Urto', 'si conserva la quantità di moto'], ['2. Oscillazione', 'si conserva l\'energia meccanica']].forEach(([a, b], i) => {
        const x = W / 2 + (i ? 6 : -6 - bw), on = i === phase && st.ph !== 'idle';
        Lab.rrect(c, x, 8, bw, 38, 8); c.fillStyle = on ? C.ink : C.paper; c.fill(); c.strokeStyle = C.line; c.lineWidth = 1; c.stroke();
        const o = { align: 'center', color: on ? C.bg : C.muted, halo: on ? C.ink : C.paper };
        text(c, a, x + bw / 2, 19, { ...o, font: UIF }); text(c, W < 420 ? b.replace('si conserva ', '').replace('la quantità', 'quantità').replace('l\'', '') : b, x + bw / 2, 35, { ...o, font: SMALL });
      });
    }
  });
  $('b-bale').addEventListener('click', () => { reset(); st.ph = 'fly'; report(); });
  $('b-bale-reset').addEventListener('click', restart);
  report();
}

/* ---------- 13. The billiard table ----------
   Seen from above: ball A (mass to choose, v = 2 m/s) hits ball B (0.2 kg, at rest). The slider gives the offset b of the line of motion
   from the centre of B, as a fraction of the sum of the radii 2R (0 = head-on, ±1 = just grazing). Smooth balls: the impulse is along the line n
   that joins the centres. Elastic: J = 2 mA mB/(mA + mB) · v·n. Perfectly inelastic: they go on together, as two points (rotation left out).
   A starts D metres from B: aiming direction α = asin(b 2R / D). x axis along the direction of A, so that py is zero before the collision.
   Balls are drawn larger than real ones. The clip stops when a ball reaches a cushion. */
{
  const R = 0.075, D = 0.8, V = 2, mB = 0.2, LX = 2.2, LY = 1.1, SLOW = 0.6;   // table LX × LY (m)
  const A0 = { x: 0.35, y: 0 }, B0 = { x: A0.x + D, y: 0 };            // centres at the start (y = 0: axis of the table)
  const ro = readout('ro-pool');
  let stuck = false, t = 0, running = false, geo = null;
  const restart = () => { t = 0; running = false; report(); sim.render(); };
  const b = slider('r-pb', v => v === 0 ? 'in pieno' : num(Math.abs(v), 0) + '% ' + (v > 0 ? 'sopra' : 'sotto'), () => restart());
  const mA = slider('r-pm', v => v + ' g', () => restart());
  // everything about this shot: aiming direction d (unit vector), time of contact tc, velocities after
  function shot() {
    const off = b() / 100 * 2 * R, al = Math.asin(off / D), d = { x: Math.cos(al), y: Math.sin(al) }, a = mA() / 1000;
    const tc = (D * Math.cos(al) - Math.sqrt(Math.max(0, 4 * R * R - off * off))) / V;
    const P = { x: A0.x + d.x * V * tc, y: d.y * V * tc }, n = { x: (B0.x - P.x) / (2 * R), y: (B0.y - P.y) / (2 * R) };
    const vn = V * (d.x * n.x + d.y * n.y), J = 2 * a * mB / (a + mB) * vn, s = a / (a + mB) * V;
    const vA = stuck ? { x: d.x * s, y: d.y * s } : { x: d.x * V - J / a * n.x, y: d.y * V - J / a * n.y }, vB = stuck ? vA : { x: J / mB * n.x, y: J / mB * n.y };
    // components along the direction of A (x) and perpendicular to it (y)
    const comp = (v, m) => ({ x: m * (v.x * d.x + v.y * d.y), y: m * (-v.x * d.y + v.y * d.x) });
    return { d, tc, P, vA, vB, p0: a * V, pA: comp(vA, a), pB: comp(vB, mB) };
  }
  const at = (s, tt) => tt <= s.tc ? [{ x: A0.x + s.d.x * V * tt, y: s.d.y * V * tt }, B0]
    : [{ x: s.P.x + s.vA.x * (tt - s.tc), y: s.P.y + s.vA.y * (tt - s.tc) }, { x: B0.x + s.vB.x * (tt - s.tc), y: B0.y + s.vB.y * (tt - s.tc) }];
  function report() {
    const s = shot();
    if (t <= s.tc) return ro('La palla A arriva a ' + num(V, 1) + ' m/s: quantità di moto ' + num(s.p0, 2) + ' kg·m/s.');
    const mod = v => Math.hypot(v.x, v.y), cos = (s.vA.x * s.vB.x + s.vA.y * s.vB.y) / (mod(s.vA) * mod(s.vB));
    ro(stuck ? 'Le due palle proseguono insieme a ' + num(mod(s.vA), 2) + ' m/s, nella direzione che aveva A.'
      : 'Dopo l\'urto: A a ' + num(mod(s.vA), 2) + ' m/s, B a ' + num(mod(s.vB), 2) + ' m/s' + (mod(s.vA) < 0.02 ? '. A si ferma e cede tutto a B.' : mod(s.vB) < 0.02 ? '' : ' · angolo tra le due direzioni: ' + num(Math.acos(clamp(cos, -1, 1)) * 180 / Math.PI, 0) + '°'));
  }
  const sim = Lab.create($('fig-pool'), {
    step(S, dt) {
      if (!running) return;
      t += dt * SLOW;
      const s = shot(), out = q => q.x > LX - R || q.x < R || Math.abs(q.y) > LY / 2 - R;
      if (at(s, t).some(out) || t > s.tc + 2.5) running = false;
      report();
    },
    // dragging on the table: the line from A to the pointer gives the offset, which moves the slider
    down: (S, p) => !!geo && p.y < geo.h,
    move(S, p) {
      const x = (p.x - geo.ox) / geo.k - A0.x, y = -(p.y - geo.oy) / geo.k;
      if (x > 0.05) setSlider('r-pb', Math.round(clamp(D * y / Math.hypot(x, y) / (2 * R), -1, 1) * 20) * 5);
    },
    draw(S, c) {
      const { W, H } = S, K = Drawings.colours(), rim = 14, k = (W - 2 * rim) / LX, h = LY * k + 2 * rim;
      geo = { k, ox: rim, oy: h / 2, h };
      const X = x => rim + x * k, Y = y => h / 2 - y * k, s = shot(), [a, q] = at(s, t);
      c.fillStyle = K.wood; c.fillRect(0, 0, W, h);
      c.fillStyle = K.meadow; Lab.rrect(c, rim, rim, W - 2 * rim, h - 2 * rim, 4); c.fill();
      c.fillStyle = K.rubber; for (const x of [rim + 3, W / 2, W - rim - 3]) for (const y of [rim + 3, h - rim - 3]) { c.beginPath(); c.arc(x, y, 9, 0, Math.PI * 2); c.fill(); }
      if (t === 0) {                                                 // cue, line of aim and position of A at the contact
        const back = 0.13, long = Math.min(0.9, 2);
        c.strokeStyle = K.rope; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(X(A0.x - s.d.x * back), Y(-s.d.y * back)); c.lineTo(X(A0.x - s.d.x * long), Y(-s.d.y * long)); c.stroke();
        dashed(c, X(A0.x), Y(0), X(s.P.x), Y(s.P.y), C.ink);
        c.save(); c.setLineDash([4, 4]); c.strokeStyle = C.ink; c.lineWidth = 1.5; c.beginPath(); c.arc(X(s.P.x), Y(s.P.y), R * k, 0, Math.PI * 2); c.stroke(); c.restore();
      } else {                                                       // paths of the two balls
        dashed(c, X(A0.x), Y(0), X(Math.min(t, s.tc) === t ? a.x : s.P.x), Y(Math.min(t, s.tc) === t ? a.y : s.P.y), alpha(C.ink, 0.5));
        if (t > s.tc) { dashed(c, X(s.P.x), Y(s.P.y), X(a.x), Y(a.y), alpha(C.ink, 0.5)); dashed(c, X(B0.x), Y(0), X(q.x), Y(q.y), alpha(C.ink, 0.5)); }
      }
      Drawings.ball(c, X(a.x), Y(a.y), R * k, 0.5, 'light'); Drawings.ball(c, X(q.x), Y(q.y), R * k, 0.5, 'hot');
      text(c, 'A', X(a.x), Y(a.y), { align: 'center', font: UIF }); text(c, 'B', X(q.x), Y(q.y), { align: 'center', font: UIF });
      // momenta on the table, from the centres of the balls
      const hit = t > s.tc, kp = 0.42 * k / 0.8;
      const onTable = (o, m, v) => { if (Math.hypot(v.x, v.y) > 0.03) arrow(c, X(o.x), Y(o.y), X(o.x) + m * v.x * kp * 2, Y(o.y) - m * v.y * kp * 2, C.p, { width: 4 }); };
      if (running || hit) { onTable(a, mA() / 1000, hit ? s.vA : { x: s.d.x * V, y: s.d.y * V }); if (hit) onTable(q, mB, s.vB); }
      // below, on the left: tip-to-tail sum with x along the initial direction; on the right: table of the components
      const y1 = h + 12, hd = H - y1, wd = W * (W < 480 ? 0.42 : 0.5);
      c.save(); c.beginPath(); c.rect(0, h + 26, wd, H); c.clip(); Lab.grid(c, wd, H, 20, C.grid, 0, y1); c.restore();
      lab(c, 'somma', 12, y1 + 6, 'left', C.ink);
      const kk = Math.min((wd - 44) / s.p0 / 1.25, (hd - 60) / s.p0), x0 = 20, yy = y1 + hd / 2 + 6, pt = p => [x0 + p.x * kk, yy - p.y * kk];
      if (hit) {
        const T = pt(s.pA), E = pt({ x: s.pA.x + s.pB.x, y: s.pA.y + s.pB.y });
        arrow(c, x0, yy, T[0], T[1], alpha(C.p, 0.6), { width: 4 }); arrow(c, T[0], T[1], E[0], E[1], alpha(C.p, 0.6), { width: 4 });
        dashed(c, T[0], T[1], T[0], yy, C.p);
        if (Math.hypot(T[0] - x0, T[1] - yy) > 24) lab(c, 'A', (x0 + T[0]) / 2, (yy + T[1]) / 2 + (T[1] < yy ? -14 : 14), 'center', C.ink);
        if (Math.hypot(E[0] - T[0], E[1] - T[1]) > 24) lab(c, 'B', (E[0] + T[0]) / 2 + 4, (E[1] + T[1]) / 2 + (T[1] < yy ? -14 : 14), 'center', C.ink);
      }
      arrow(c, x0, yy, x0 + s.p0 * kk, yy, C.p, { width: 6 });
      const col = [wd + 10, wd + 10 + (W - wd) * 0.52, W - 14], row = i => y1 + 32 + i * 25, zero = { x: 0, y: 0 };
      const line = (i, name, p, f) => { lab(c, name, col[0], row(i), 'left', C.ink, f); lab(c, num(p.x, 2), col[1], row(i), 'right', C.ink, f); lab(c, num(p.y, 2), col[2], row(i), 'right', C.ink, f); };
      lab(c, W < 480 ? 'kg·m/s' : 'componenti (kg·m/s)', col[0], y1 + 6, 'left', W < 480 ? C.muted : C.ink, W < 480 ? SMALL : UIF);
      lab(c, 'x', col[1], y1 + 6, 'right', C.muted); lab(c, 'y', col[2], y1 + 6, 'right', C.muted);
      line(0, 'A', hit ? s.pA : { x: s.p0, y: 0 }); line(1, 'B', hit ? s.pB : zero); line(2, 'totale', { x: s.p0, y: 0 });
      c.strokeStyle = C.line; c.lineWidth = 1; c.beginPath(); c.moveTo(col[0], row(1.5)); c.lineTo(col[2], row(1.5)); c.stroke();
    }
  });
  seg('[data-pool]', q => { stuck = q.dataset.pool === 'stuck'; restart(); });
  $('b-pool').addEventListener('click', () => { t = 0; running = true; report(); });
  $('b-pool-reset').addEventListener('click', restart);
  report();
}

/* ---------- 14. The thrown dumbbell ----------
   Two balls (masses m1, m2) joined by a light rod of length L are thrown spinning. The centre of mass G is at distance m2 L/(m1 + m2) from ball 1
   and follows the parabola of a point mass (launch velocity VX, VY); the rod turns around it at constant angular speed W0.
   When the rod is undone, each ball keeps the velocity it has and becomes a projectile: the centre of mass goes on along the same parabola,
   because gravity is still the only external force. The clip ends when the first ball touches the ground. Slowed down by half. */
{
  const L = 0.9, VX = 3.6, VY = 6.4, W0 = -5.5, SLOW = 0.5, G0 = { x: 0.9, y: 1.75 }, A0 = 1.2;   // G0, A0 = initial position of G and angle of the rod
  const ro = readout('ro-bell');
  let st;
  const M = [slider('r-d1', v => v + ' kg', () => restart()), slider('r-d2', v => v + ' kg', () => restart())];
  const rad = i => 0.075 * Math.cbrt(M[i]()) + 0.02;                   // radius of a ball (m)
  const G = t => ({ x: G0.x + VX * t, y: G0.y + VY * t - g * t * t / 2 });
  // balls while they are joined: position and velocity
  function joined(t) {
    const a = A0 + W0 * t, m = M[0]() + M[1](), c = G(t), d = [-M[1]() * L / m, M[0]() * L / m];
    return d.map(q => ({ x: c.x + q * Math.cos(a), y: c.y + q * Math.sin(a), vx: VX - q * W0 * Math.sin(a), vy: VY - g * t + q * W0 * Math.cos(a) }));
  }
  const reset = () => { st = { t: 0, cut: null, from: null, running: false, trail: [] }; };
  function restart() { reset(); report(); sim.render(); }
  const balls = t => st.cut === null || t <= st.cut ? joined(t) : st.from.map(q => { const s = t - st.cut; return { x: q.x + q.vx * s, y: q.y + q.vy * s - g * s * s / 2 }; });
  function report() {
    const d = M[1]() * L / (M[0]() + M[1]());
    ro(st.t === 0 ? 'Centro di massa a ' + num(d * 100, 0) + ' cm dalla palla 1 e a ' + num((L - d) * 100, 0) + ' cm dalla palla 2.'
      : st.cut !== null ? 'Palle staccate: ognuna segue la sua parabola, e il centro di massa prosegue sulla stessa di prima.'
      : 'Le palle ruotano attorno al centro di massa, che descrive una parabola.');
  }
  reset();
  const sim = Lab.create($('fig-bell'), {
    step(S, dt) {
      if (!st.running) return;
      st.t += dt * SLOW;
      const q = balls(st.t);
      st.trail.push(q.map(p => [p.x, p.y]));
      if (q.some((p, i) => p.y <= rad(i))) st.running = false;
    },
    draw(S, c) {
      const { W, H } = S, K = Drawings.colours(), gy = H - 26, k = Math.min(W / 7.4, (gy - 14) / 4.5), X = x => x * k + (W - 7.4 * k) / 2 + 0.2 * k, Y = y => gy - y * k;
      Drawings.landscape(c, W, H, gy, 0, 80, { ground: 'lawn' });
      Scenery.outdoors(c, W, gy, [['tree', 0.5, 0.2], ['house', 0.68, 0.15]]);
      People.draw(c, X(0.35), gy, 1.7 * k, { pose: st.t === 0 ? 'throwing' : 'reaching', head: 'chongo', torso: 'hoodie', shirt: 'fabric2', trousers: 'rubber', skin: '#8d5b3e', shoe: 'tennis' });
      // expected parabola of the centre of mass (dashed), then the trails of the balls and of G
      c.save(); c.setLineDash([5, 6]); c.strokeStyle = C.ink; c.globalAlpha = 0.45; c.lineWidth = 1.5; c.beginPath();
      for (let i = 0; i <= 60; i++) { const q = G(i / 60 * 1.53); c.lineTo(X(q.x), Y(q.y)); } c.stroke(); c.restore();
      const cols = [K.hot, K.fabric];
      [0, 1].forEach(i => { c.strokeStyle = cols[i]; c.lineWidth = 3; c.lineJoin = 'round'; c.beginPath(); st.trail.forEach(q => c.lineTo(X(q[i][0]), Y(q[i][1]))); c.stroke(); });
      const q = balls(st.t), o = G(st.t);
      c.strokeStyle = C.ink; c.lineWidth = 3; c.beginPath(); for (let i = 0; i <= 60 && st.t > 0; i++) { const p = G(st.t * i / 60); c.lineTo(X(p.x), Y(p.y)); } c.stroke();
      if (st.cut === null) { c.strokeStyle = K.metal; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.moveTo(X(q[0].x), Y(q[0].y)); c.lineTo(X(q[1].x), Y(q[1].y)); c.stroke(); }
      else dashed(c, X(q[0].x), Y(q[0].y), X(q[1].x), Y(q[1].y));      // the centre of mass is always on the line that joins the balls
      q.forEach((p, i) => { Drawings.ball(c, X(p.x), Y(p.y), Math.max(8, rad(i) * k), 0.4, i ? 'fabric' : 'hot'); text(c, String(i + 1), X(p.x), Y(p.y), { align: 'center', font: UIF }); });
      // centre of mass: disc with alternating quarters
      const r = 8; c.fillStyle = C.paper; c.beginPath(); c.arc(X(o.x), Y(o.y), r, 0, Math.PI * 2); c.fill(); c.strokeStyle = C.ink; c.lineWidth = 2; c.stroke();
      c.fillStyle = C.ink; for (const a of [0, Math.PI]) { c.beginPath(); c.moveTo(X(o.x), Y(o.y)); c.arc(X(o.x), Y(o.y), r, a, a + Math.PI / 2); c.closePath(); c.fill(); }
    }
  });
  $('b-bell').addEventListener('click', () => { reset(); st.running = true; st.t = 1e-6; report(); });
  $('b-bell-cut').addEventListener('click', () => { if (!st.running || st.cut !== null) return; st.cut = st.t; st.from = joined(st.t); report(); });
  $('b-bell-reset').addEventListener('click', restart);
  report();
}
}
