/* Simulations of the chapter "L'accelerazione" (acceleration and uniformly accelerated motion).
   Each { } block is an independent simulation, bound to a <div class="fig"> in accelerazione.html.
   Shared conventions (the same as in the previous chapters):
   - physical quantities are in SI units (m, s, m/s, m/s²); speeds chosen with a slider in km/h are converted at once;
   - on screen y grows downwards, in the physical world upwards: hence the minus signs;
   - step() advances the simulation by dt seconds, draw() draws it; positions are computed with the exact formulas, not summed step by step,
     wherever the acceleration is constant;
   - objects and people come from Drawings (js/drawings.js) and People (js/people.js), graphs from Graphs (js/graphs.js);
   - blue is for velocities and purple for accelerations, both for the arrows and for the lines of the graphs. */
{
const $ = id => document.getElementById(id);
const { C, arrow, text, alpha } = Lab;
const num = Graphs.num;                                              // Italian decimal comma and real minus sign
const UIF = '600 13px "Atkinson Hyperlegible Next", system-ui, sans-serif';
const KMH = 1 / 3.6;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

/* ---------- Shared tools ---------- */

// Group of exclusive buttons (only one pressed): updates aria-pressed and calls on(button)
function seg(btns, on) {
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
// moves a slider from the code, exactly as if the user had done it
function setSlider(id, v) { $(id).value = v; $(id).dispatchEvent(new Event('input')); }

// Readout line below a figure: writes to the page only when the text changes
function readout(id) {
  const el = $(id);
  return s => { if (el.textContent !== s) el.textContent = s; };
}

// Descriptive label, with a halo in the background colour
const lab = (c, s, x, y, align = 'left', col = C.muted) => text(c, s, x, y, { align, color: col, font: UIF });

// Horizontal arrow for a velocity or an acceleration, with its label; below 3 px it is not drawn
function vector(c, x, y, len, name, col) {
  if (Math.abs(len) > 3) arrow(c, x, y, x + len, y, col, { width: 4, label: [name], ldist: 14 });
}

// Numbered marks along a road: x(m) converts metres to pixels, one mark every "step" metres from m0 to m1
function metres(c, x, y, m0, m1, step) {
  c.strokeStyle = alpha(C.ink, 0.6); c.lineWidth = 1.5; c.beginPath();
  for (let m = Math.ceil(m0 / step) * step; m <= m1; m += step) { c.moveTo(x(m), y); c.lineTo(x(m), y + 6); }
  c.stroke();
  for (let m = Math.ceil(m0 / step) * step; m <= m1; m += step) text(c, num(m, 0) + ' m', x(m), y + 16, { align: 'center', color: C.ink, font: UIF });
}

/* ---------- 1. Stop on the line ----------
   The car is already moving at 54 km/h; the visitor only controls the acceleration, by holding down a pedal:
   +2.5 m/s² (accelerator), −5 m/s² (brake), 0 with no pedal (friction and air are left out).
   The run ends when the car stops, or when it is 60 m past the line. The camera follows the car. */
{
  const V0 = 15, LINE = 120, GAS = 2.5, BRAKE = -5, VMAX = 35;       // m/s, m, m/s², m/s², m/s
  const ro = readout('ro-stop');
  let s, v, a, state, best = null;                                   // state: 'ready', 'run', 'stopped', 'lost'
  const pedal = { gas: false, brake: false };
  const fresh = () => { s = 0; v = V0; a = 0; state = 'ready'; };
  fresh();
  function report() {
    const d = LINE - s, rec = best === null ? '' : ' · prova migliore: ' + num(best, 1) + ' m';
    ro(state === 'ready' ? 'L\'auto viaggia già a 54 km/h; la linea è a ' + LINE + ' m.' + rec
      : state === 'run' ? 'Distanza dalla linea ' + num(d, 0) + ' m · velocità ' + num(v / KMH, 0) + ' km/h'
      : state === 'lost' ? 'Linea superata senza fermarsi: riprova.' + rec
      : Math.abs(d) < 0.5 ? 'Perfetto: fermo a meno di mezzo metro dalla linea!' + rec
      : 'Fermo ' + num(Math.abs(d), 1) + ' m ' + (d > 0 ? 'prima della' : 'oltre la') + ' linea.' + rec);
  }
  const sim = Lab.create($('fig-stop'), {
    step(S, dt) {
      if (state !== 'run') return;
      a = pedal.brake ? BRAKE : pedal.gas && v < VMAX ? GAS : 0;
      const h = a < 0 ? Math.min(dt, -v / a) : dt;                   // the brakes stop the car, they do not push it back
      s += v * h + a * h * h / 2; v += a * h;
      if (v < 1e-6) { v = 0; a = 0; state = 'stopped'; const e = Math.abs(LINE - s); best = best === null ? e : Math.min(best, e); }
      else if (s > LINE + 60) { state = 'lost'; a = 0; }
      report();
    },
    draw(S, c) {
      const { W, H } = S, y = H - 52, ppm = Math.max(8, W / 60), cam = s - W * 0.36 / ppm, X = m => (m - cam) * ppm;
      Drawings.landscape(c, W, H, y, cam, ppm, { ground: 'road' });
      Scenery.outdoors(c, W, y, [['tree', 0.24, 0.2], ['house', 0.66, 0.16], ['cypress', 0.76, 0.2]], cam * ppm);
      metres(c, X, y, Math.max(0, cam), cam + W / ppm + 5, 10);
      // stop line, with a sign that can be seen from far away
      const xl = X(LINE), K = Drawings.colours();
      c.fillStyle = K.light; c.fillRect(xl, y, 6, H - y);
      c.fillStyle = K.metal; c.fillRect(xl + 1, y - 84, 4, 84);
      c.fillStyle = K.paint; c.beginPath(); Drawings.rr(c, xl - 27, y - 108, 60, 26, 5); c.fill();
      c.fillStyle = '#2b3043'; c.font = '700 14px "Atkinson Hyperlegible Next", system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('LINEA', xl + 3, y - 95);
      const L = Math.max(62, 4.4 * ppm), x = X(s);
      Drawings.car(c, x, y, L, 'fabric', s * 2.5);
      vector(c, x + 6, y - L * 0.18, v * 4.2, 'v', C.v);
      vector(c, x - L * 0.5, y - L * 0.52, a * 14, 'a', C.a);
      // strip with the whole road, seen from far away
      const x0 = 16, w = W - 32, P = m => x0 + clamp(m / (LINE + 60), 0, 1) * w;
      c.fillStyle = alpha(C.paper, 0.75); c.beginPath(); Drawings.rr(c, 6, 8, W - 12, 30, 8); c.fill();
      c.strokeStyle = C.obj; c.lineWidth = 3; c.beginPath(); c.moveTo(x0, 23); c.lineTo(x0 + w, 23); c.stroke();
      c.fillStyle = K.paint; c.fillRect(P(LINE) - 2, 13, 4, 20);
      c.fillStyle = K.fabric; c.beginPath(); c.arc(P(s), 23, 7, 0, Math.PI * 2); c.fill();
      Drawings.speedometer(c, 60, 94, 44, v / KMH, 120, 40);
    }
  });
  // pedals: they act while held down, with mouse, touch or keyboard (space bar or Enter)
  for (const [id, name] of [['b-gas', 'gas'], ['b-brake', 'brake']]) {
    const b = $(id), hold = on => { pedal[name] = on; b.setAttribute('aria-pressed', on ? 'true' : 'false'); };
    b.addEventListener('pointerdown', e => { hold(true); try { b.setPointerCapture(e.pointerId); } catch (err) {} });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) b.addEventListener(ev, () => hold(false));
    b.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); hold(true); } });
    b.addEventListener('keyup', () => hold(false));
    b.addEventListener('contextmenu', e => e.preventDefault());      // long press on a touch screen
  }
  $('b-stop').addEventListener('click', () => { fresh(); state = 'run'; report(); $('b-stop').textContent = 'Riprova'; });
  report();
}

/* ---------- 2. Who has the best sprint? ----------
   Two cars start from rest; for each one the visitor chooses the final speed and the time taken to reach it: a = Δv/Δt, constant.
   Once the final speed is reached the car keeps it. The run ends when both have reached their speed.
   The road is scaled so that the whole run fits in it; the cars are not in scale. */
{
  const ro = readout('ro-sprint');
  let t = 0, running = false;
  const restart = () => { t = 0; running = false; report(); sim.render(); };
  const V = ['r-vA', 'r-vB'].map(id => slider(id, v => v + ' km/h', () => restart()));
  const D = ['r-dA', 'r-dB'].map(id => slider(id, v => num(v, 1) + ' s', () => restart()));
  const acc = i => V[i]() * KMH / D[i]();
  const end = () => Math.max(D[0](), D[1]());
  const place = (i, t) => { const q = Math.min(t, D[i]()); return acc(i) * q * q / 2 + V[i]() * KMH * (t - q); };
  const speed = (i, t) => acc(i) * Math.min(t, D[i]());
  function report() {
    ro([0, 1].map(i => 'AB'[i] + ': ' + num(V[i]() * KMH, 1) + ' m/s in ' + num(D[i](), 1) + ' s, a = ' + num(acc(i), 1) + ' m/s²').join(' · '));
  }
  const sim = Lab.create($('fig-sprint'), {
    step(S, dt) { if (running) { t += dt; if (t >= end()) { t = end(); running = false; } } },
    draw(S, c) {
      const { W, H } = S, hl = H / 2, L = clamp(W * 0.13, 48, 80), x0 = 118 + L, far = Math.max(place(0, end()), place(1, end()));
      const k = (W - x0 - 24) / far, step = Graphs.niceStep(far, (W - x0) / 70);
      [0, 1].forEach(i => {
        const y = hl - 38;
        c.save(); c.translate(0, i * hl); c.beginPath(); c.rect(0, 0, W, hl); c.clip();
        Drawings.landscape(c, W, hl, y, i * 7, 80, { ground: 'road' });
        Scenery.outdoors(c, W, y, [['tree', 0.62, 0.32], ['house', 0.82, 0.26]]);
        metres(c, m => x0 + m * k, y, 0, far, step);
        const x = x0 + place(i, t) * k, v = speed(i, t);
        Drawings.car(c, x, y, L, i ? 'paint' : 'fabric', place(i, t) * 2);
        // when the car is far to the right the arrows start above it and still fit: at most 90 px
        const room = Math.min(90, W * 0.2), xa = Math.min(x - L * 0.5, W - room - 24);
        vector(c, xa, y - L * 0.45, v / 70 * room, 'v', C.v);
        if (t < D[i]()) vector(c, xa, y - L * 0.45 - 26, acc(i) / 14 * room, 'a', C.a);
        Drawings.speedometer(c, 54, 58, 46, v / KMH, 240, 80);
        lab(c, 'AB'[i], 54, y - 24, 'center', C.ink);
        c.restore();
      });
      c.fillStyle = C.line; c.fillRect(0, hl - 1, W, 2);
      lab(c, 't = ' + num(t, 1) + ' s', W - 14, 18, 'right', C.ink);
    }
  });
  $('b-sprint').addEventListener('click', () => { t = 0; running = true; });
  $('b-sprint-reset').addEventListener('click', restart);
  report();
}

/* ---------- 3. Two arrows ----------
   A cart on a straight rail from −10 to +10 m, starting at 0 with velocity v0 and constant acceleration a:
   s = v0 t + ½ a t², v = v0 + a t. Both arrows can be dragged (or set with the sliders) before the start.
   A mark is left every 0.5 s; the run ends at the end of the rail or after 10 s. */
{
  const S1 = 10, VM = 6, AM = 3, TM = 10, BEAT = 0.5;
  const ro = readout('ro-signs');
  let t = 0, running = false, grabbed = null, geo = null;
  const restart = () => { t = 0; running = false; report(); sim.render(); };
  const V0 = slider('r-sv', v => num(v, 1) + ' m/s', () => restart());
  const A = slider('r-sa', v => num(v, 1) + ' m/s²', () => restart());
  const pos = t => V0() * t + A() * t * t / 2, vel = t => V0() + A() * t;
  function report() {
    const v = vel(t), a = A(), still = Math.abs(v) < 0.05;
    ro('v = ' + num(v, 1) + ' m/s · a = ' + num(a, 1) + ' m/s² · ' + (a === 0 ? 'accelerazione nulla: la velocità non cambia'
      : still ? 'il carrello è fermo per un istante, ma l\'accelerazione non è nulla'
      : v * a > 0 ? 'segni uguali: il carrello va sempre più veloce' : 'segni opposti: il carrello rallenta'));
  }
  // tips of the two arrows (px)
  const tips = () => ({ v: [geo.x + vel(t) * geo.kv, geo.yv], a: [geo.x + A() * geo.ka, geo.ya] });
  const near = p => { if (!geo || t > 0) return null; const q = tips(); return ['v', 'a'].find(n => Math.hypot(p.x - q[n][0], p.y - q[n][1]) < 24) || null; };
  const sim = Lab.create($('fig-signs'), {
    step(S, dt) {
      if (!running) return;
      t = Math.min(TM, t + dt);
      if (t >= TM || Math.abs(pos(t)) >= S1) running = false;
      report();
    },
    hover: (S, p) => !!near(p),
    down(S, p) { grabbed = near(p); if (!grabbed) return false; },
    move(S, p) {
      if (grabbed === 'v') setSlider('r-sv', clamp((p.x - geo.x) / geo.kv, -VM, VM));
      else setSlider('r-sa', clamp((p.x - geo.x) / geo.ka, -AM, AM));
    },
    draw(S, c) {
      const { W, H } = S, y = H - 62, k = (W - 60) / (2 * S1), X = s => W / 2 + s * k, s = clamp(pos(t), -S1, S1), cw = clamp(W * 0.1, 46, 74);
      Drawings.landscape(c, W, H, y, -W / 2 / k, k, { ground: 'rails' });
      Scenery.outdoors(c, W, y, [['fir', 0.06, 0.27], ['fir', 0.12, 0.2], ['fir', 0.94, 0.25]]);
      for (let m = -S1; m <= S1; m += 5) lab(c, num(m, 0) + ' m', X(m), y + 44, 'center', C.ink);
      for (let i = 0; i * BEAT <= t + 1e-9; i++) {                    // marks at equal time intervals
        const q = pos(i * BEAT); if (Math.abs(q) > S1) break;
        c.fillStyle = C.ink; c.beginPath(); c.arc(X(q), y + 22, 4, 0, Math.PI * 2); c.fill();
      }
      Drawings.cart(c, X(s), y, cw, 26, s * k / Math.min(0.1 * cw, 12));
      geo = { x: X(s), yv: y - 64, ya: y - 104, kv: W * 0.32 / VM, ka: W * 0.26 / AM };
      const q = tips();
      c.fillStyle = C.ink;
      vector(c, geo.x, geo.yv, q.v[0] - geo.x, 'v', C.v); vector(c, geo.x, geo.ya, q.a[0] - geo.x, 'a', C.a);
      for (const [n, col] of [['v', C.v], ['a', C.a]]) {
        c.fillStyle = col; c.beginPath(); c.arc(geo.x, n === 'v' ? geo.yv : geo.ya, 4, 0, Math.PI * 2); c.fill();
        if (t === 0) { c.beginPath(); c.arc(q[n][0], q[n][1], 9, 0, Math.PI * 2); c.fill(); c.fillStyle = C.paper; c.beginPath(); c.arc(q[n][0], q[n][1], 5.5, 0, Math.PI * 2); c.fill(); }
      }
      arrow(c, 16, 22, 66, 22, C.ink, { width: 2.5 }); lab(c, 'verso positivo', 76, 22, 'left', C.ink);
      lab(c, 't = ' + num(t, 1) + ' s', W - 14, 22, 'right', C.ink);
    }
  });
  $('b-signs').addEventListener('click', () => { t = 0; running = true; });
  $('b-signs-reset').addEventListener('click', restart);
  report();
}

/* ---------- 4. Draw the trip ----------
   The velocity-time graph is a broken line through 6 points, 4 s apart, dragged between −10 and 20 m/s (whole values):
   the car moves with that velocity. In each piece the acceleration is constant, equal to the slope: the graph below is a step function.
   The position is the area under the pieces, computed exactly (trapezoids). */
{
  const DT = 4, N = 6, T = DT * (N - 1), VMIN = -10, VMAX = 20;
  const ro = readout('ro-trip'), P = [0, 12, 12, 18, 6, 0];           // velocity at the 6 points (m/s)
  let t = 0, running = false, grabbed = -1, G = null;
  const slope = i => (P[i + 1] - P[i]) / DT;
  const piece = t => Math.min(N - 2, Math.floor(t / DT + 1e-9));
  const vel = t => { const i = piece(t); return P[i] + slope(i) * (t - i * DT); };
  function pos(t) {
    let s = 0; const n = piece(t);
    for (let i = 0; i < n; i++) s += (P[i] + P[i + 1]) / 2 * DT;
    return s + (P[n] + vel(t)) / 2 * (t - n * DT);
  }
  function report() {
    ro('t = ' + num(t, 1) + ' s · velocità ' + num(vel(t), 1) + ' m/s · accelerazione ' + num(slope(piece(t)), 1) + ' m/s²');
  }
  const near = p => G ? P.findIndex((v, i) => Math.hypot(p.x - G.X(i * DT), p.y - G.Y(v)) < 26) : -1;
  const sim = Lab.create($('fig-trip'), {
    step(S, dt) { if (!running) return; t += dt; if (t >= T) { t = T; running = false; } report(); },
    hover: (S, p) => near(p) >= 0,
    down(S, p) { grabbed = near(p); if (grabbed < 0) return false; t = 0; running = false; report(); },
    move(S, p) { P[grabbed] = Math.round(clamp(G.s(p.y), VMIN, VMAX)); report(); },
    draw(S, c) {
      const { W, H } = S, hr = 140, y = hr - 34, ppm = 12, s = pos(t), cam = s - W * 0.4 / ppm, L = 70;
      c.save(); c.beginPath(); c.rect(0, 0, W, hr); c.clip();
      Drawings.landscape(c, W, hr, y, cam, ppm, { ground: 'road' });
      Scenery.outdoors(c, W, y, [['tree', 0.16, 0.36], ['house', 0.78, 0.3]], cam * ppm);
      metres(c, m => (m - cam) * ppm, y, cam - 5, cam + W / ppm + 5, 10);
      const x = W * 0.4, v = vel(t), a = slope(piece(t));
      Drawings.car(c, x + L / 2, y, L, 'fabric', s * 2);
      vector(c, x, y - 40, v * 6, 'v', C.v);
      if (t < T) vector(c, x, y - 66, a * 20, 'a', C.a);
      c.restore();
      const gx = 50, w = W - gx - 26, y1 = hr + 34, h2 = 90, h1 = H - y1 - h2 - 104, y2 = y1 + h1 + 62;
      G = Graphs.axes(c, gx, y1, w, h1, { xmax: T, ymin: VMIN, ymax: VMAX, yl: 'v (m/s)', xs: DT, ys: 5 });
      G.line(P.map((v, i) => [i * DT, v]), C.v);
      const A = Graphs.axes(c, gx, y2, w, h2, { xmax: T, ymin: -8, ymax: 8, yl: 'a (m/s²)', xs: DT, ys: 4 });
      for (let i = 0; i < N - 1; i++) {                               // steps: faint in full, solid up to the present instant
        const t1 = i * DT, t2 = t1 + DT, a = slope(i);
        A.line([[t1, a], [t2, a]], alpha(C.a, 0.35), { dash: [5, 6] });
        if (t > t1) { A.area([[t1, a], [Math.min(t, t2), a]], C.a, 0.15); A.line([[t1, a], [Math.min(t, t2), a]], C.a, { w: 4 }); }
      }
      if (t > 0) { c.strokeStyle = alpha(C.ink, 0.6); c.lineWidth = 1.5; c.beginPath(); c.moveTo(G.X(t), y1); c.lineTo(G.X(t), y1 + h1); c.moveTo(G.X(t), y2); c.lineTo(G.X(t), y2 + h2); c.stroke(); G.dot(t, v, C.ink, 5); }
      P.forEach((v, i) => G.handle(i * DT, v, C.v));
    }
  });
  $('b-trip').addEventListener('click', () => { t = 0; running = true; });
  $('b-trip-reset').addEventListener('click', () => { [0, 12, 12, 18, 6, 0].forEach((v, i) => { P[i] = v; }); t = 0; running = false; report(); sim.render(); });
  report();
}

/* ---------- 5. A smaller and smaller interval ----------
   A velocity that changes in an irregular way, v(t) = 10 − 7 cos(0.6 t) + 0.4 t, whose slope is v'(t) = 4.2 sin(0.6 t) + 0.4.
   The line through the points at t and t + Δt gives the average acceleration; as Δt shrinks it becomes the tangent at t.
   Δt goes from 4 s to 0.01 s on a logarithmic slider. The strip below magnifies the interval: there the curve becomes straight. */
{
  const T = 12, f = t => 10 - 7 * Math.cos(0.6 * t) + 0.4 * t, slope = t => 4.2 * Math.sin(0.6 * t) + 0.4;
  const ro = readout('ro-tangent');
  let G = null;
  const refresh = () => { report(); sim.render(); };
  const T0 = slider('r-tt', v => num(v, 1) + ' s', () => refresh());
  const size = p => 4 * (0.01 / 4) ** (p / 100);                      // slider position (0–100) → Δt
  const dec = d => d < 0.1 ? 3 : 2;
  const P = slider('r-td', p => num(size(p), dec(size(p))) + ' s', () => refresh());
  const mean = () => (f(T0() + size(P())) - f(T0())) / size(P());
  function report() {
    const d = size(P()), dv = mean() * d;
    ro('Accelerazione media = Δv / Δt = ' + num(dv, dec(d)) + ' m/s / ' + num(d, dec(d)) + ' s = ' + num(mean(), 2) + ' m/s² · accelerazione istantanea ' + num(slope(T0()), 2) + ' m/s²');
  }
  const sim = Lab.create($('fig-tangent'), {
    hover: (S, p) => !!G && Math.hypot(p.x - G.X(T0()), p.y - G.Y(f(T0()))) < 24,
    down(S, p) { if (Math.hypot(p.x - G.X(T0()), p.y - G.Y(f(T0()))) > 34) return false; },
    move(S, p) { setSlider('r-tt', clamp(G.t(p.x), 0.5, 8)); },
    draw(S, c) {
      const { W, H } = S, t0 = T0(), d = size(P()), t1 = t0 + d, v0 = f(t0), m = mean(), zoom = 130;
      G = Graphs.axes(c, 46, 34, W - 72, H - zoom - 104, { xmax: T, ymax: 24, yl: 'v (m/s)', xs: 2, ys: 4 });
      const straight = (k, col, o) => G.line([[0, v0 - k * t0], [T, v0 + k * (T - t0)]], col, o);
      straight(slope(t0), alpha(C.a, 0.7), { w: 2, dash: [7, 6] });   // tangent
      G.fn(f, 0, T, C.v);
      straight(m, C.ink, { w: 2 });                                   // line through the two points
      G.steps(t0, v0, t1, f(t1), ['Δt', 'Δv']);
      G.dot(t1, f(t1), C.ink, 5); G.handle(t0, v0, C.ink);
      // magnified interval: the window is 1.5 Δt wide and as high as the curve and the line need
      const y = H - zoom - 8, w = W - 28, a = t0 - d / 4, b = t1 + d / 4;
      let lo = Infinity, hi = -Infinity;
      for (let i = 0; i <= 40; i++) { const t = a + (b - a) * i / 40; for (const v of [f(t), v0 + m * (t - t0)]) { lo = Math.min(lo, v); hi = Math.max(hi, v); } }
      const gap = Math.max((hi - lo) * 0.15, 1e-4), X = t => 14 + (t - a) / (b - a) * w, Y = v => y + zoom - (v - lo + gap) / (hi - lo + 2 * gap) * zoom;
      c.fillStyle = alpha(C.obj, 0.08); c.fillRect(14, y, w, zoom);
      const trace = (g, col, lw) => { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); for (let i = 0; i <= 80; i++) { const t = a + (b - a) * i / 80; c.lineTo(X(t), Y(g(t))); } c.stroke(); };
      trace(f, C.v, 4); trace(t => v0 + m * (t - t0), C.ink, 2);
      c.fillStyle = C.ink; for (const t of [t0, t1]) { c.beginPath(); c.arc(X(t), Y(f(t)), 5, 0, Math.PI * 2); c.fill(); }
      c.strokeStyle = C.line; c.lineWidth = 1.5; c.strokeRect(14, y, w, zoom);
      lab(c, 'ingrandimento dell\'intervallo Δt', 22, m > 0 ? y + 14 : y + zoom - 14, 'left', C.ink);
    }
  });
  report();
}

/* ---------- 6. The displacement is an area ----------
   Car A starts from rest with constant acceleration a for T = 6 s. Car B imitates it in n jumps: in each interval of length T/n
   it keeps the velocity that A had at the beginning of the interval, so it covers the area of a rectangle.
   Sum of the rectangles = ½ a T² (1 − 1/n): it gets closer to the area of the triangle, ½ a T², as n grows. */
{
  const T = 6, AMAX = 3, VMAX = AMAX * T, SMAX = AMAX * T * T / 2;
  const ro = readout('ro-sum');
  let t = 0, running = false;
  const restart = () => { t = 0; running = false; report(); sim.render(); };
  const A = slider('r-qa', v => num(v, 1) + ' m/s²', () => restart());
  const N = slider('r-qn', v => String(v), () => restart());
  const step = () => T / N(), jump = t => Math.min(N() - 1, Math.floor(t / step() + 1e-9));   // index of the interval
  const sA = t => A() * t * t / 2;
  const sB = t => { const h = step(), k = jump(t); return A() * h * h * k * (k - 1) / 2 + A() * k * h * (t - k * h); };
  function report() {
    ro('Area del triangolo ' + num(sA(T), 1) + ' m · somma dei rettangoli ' + num(sB(T), 1) + ' m · differenza ' + num(sA(T) - sB(T), 1) + ' m');
  }
  const sim = Lab.create($('fig-sum'), {
    step(S, dt) { if (running) { t += dt; if (t >= T) { t = T; running = false; } } },
    draw(S, c) {
      const { W, H } = S, L = clamp(W * 0.1, 44, 66), x0 = L + 14, k = (W - x0 - 30) / SMAX, hl = 74, K = Drawings.colours();
      [[sA(t), 'fabric', 'A'], [sB(t), 'paint', 'B']].forEach(([s, role, name], i) => {
        c.save(); c.translate(0, i * hl); c.beginPath(); c.rect(0, 0, W, hl); c.clip();
        Drawings.landscape(c, W, hl, hl - 26, i * 5, 80, { ground: 'road', clouds: false });
        metres(c, m => x0 + m * k, hl - 26, 0, SMAX, W < 480 ? 20 : 10);
        Drawings.car(c, x0 + s * k, hl - 26, L, role, s * 2);
        lab(c, name, x0 + s * k - L * 0.55, hl - 26 - L * 0.17, 'center', C.ink);
        const v = i ? A() * jump(t) * step() : A() * t;
        if (t > 0 && t < T) vector(c, x0 + s * k + 5, hl - 40, v * 3.4, 'v', C.v);
        c.restore();
      });
      const y = 2 * hl + 34, G = Graphs.axes(c, 46, y, W - 72, H - y - 42, { xmax: T, ymax: VMAX, yl: 'v (m/s)', xs: 1 });
      const n = N(), h = step();
      G.area([[0, 0], [T, A() * T]], C.v, 0.1);
      for (let i = 1; i < n; i++) {                                   // the first rectangle has height zero
        const x = G.X(i * h), w = G.X((i + 1) * h) - x, top = G.Y(A() * i * h), base = G.Y(0);
        const done = clamp((t - i * h) / h, 0, 1) * w;                // part already covered
        c.fillStyle = alpha(K.paint, 0.25); c.fillRect(x, top, w, base - top);
        c.fillStyle = alpha(K.paint, 0.75); c.fillRect(x, top, done, base - top);
        c.strokeStyle = K.paint; c.lineWidth = n > 25 ? 0.75 : 1.5; c.strokeRect(x, top, w, base - top);
      }
      G.line([[0, 0], [T, A() * T]], C.v);
      if (t > 0) { G.guides(t, A() * t); G.dot(t, A() * t, C.v, 6); }
    }
  });
  $('b-sum').addEventListener('click', () => { t = 0; running = true; });
  report();
}

/* ---------- 7. Galileo's ball ----------
   A solid ball rolls without slipping down a ramp 8 m long: a = 5/7 g sin θ (rolling makes it smaller than g sin θ).
   It leaves a mark at every beat, 1 s apart: from rest, the stretches covered in successive beats are d, 3d, 5d, 7d..., with d = ½ a (1 s)².
   The angle in the drawing is the real one. */
{
  const LEN = 8, BEAT = 1, g = 9.8;
  const ro = readout('ro-ramp');
  let t = 0, running = false;
  const restart = () => { t = 0; running = false; report(); sim.render(); };
  const ANG = slider('r-ang', v => num(v, 1) + '°', () => restart());
  const acc = () => 5 / 7 * g * Math.sin(ANG() * Math.PI / 180), pos = t => acc() * t * t / 2, end = () => Math.sqrt(2 * LEN / acc());
  function report() {
    const n = Math.floor(t / BEAT + 1e-9), list = [];
    for (let i = 1; i <= n; i++) list.push(num((pos(i * BEAT) - pos((i - 1) * BEAT)) * 100, 0));
    ro(n ? 'Tratti tra un battito e l\'altro: ' + list.join(', ') + ' cm' : 'La biglia parte da ferma; un battito al secondo.');
  }
  const sim = Lab.create($('fig-ramp'), {
    step(S, dt) { if (!running) return; t += dt; if (t >= end()) { t = end(); running = false; } report(); },
    draw(S, c) {
      const { W, H } = S, th = ANG() * Math.PI / 180, k = (W - 56) / LEN, yf = H - 24, K = Drawings.colours(), r = clamp(W * 0.018, 7, 12);
      Drawings.room(c, W, H, yf, 0, k);
      Scenery.indoors(c, W, yf, [['picture', 0.4, 0.2, { up: 0.7 }]]);
      const x0 = 24, y1 = yf - 46, y0 = y1 - LEN * Math.sin(th) * k;   // top left and bottom right ends of the ramp surface
      c.fillStyle = K.wood; for (const q of [0.06, 0.5, 0.94]) { const yq = y0 + (y1 - y0) * q; c.fillRect(x0 + (W - 56) * q - 4, yq, 8, yf - yq); }
      c.save(); c.translate(x0, y0); c.rotate(th);                    // from here on x runs along the ramp
      c.fillStyle = K.rope; c.beginPath(); Drawings.rr(c, -8, 0, LEN * k + 16, 14, 3); c.fill();
      const n = Math.floor(t / BEAT + 1e-9);
      for (let i = 1; i <= n; i++) {                                  // coloured stretches, with their length in units of the first one
        const a = pos((i - 1) * BEAT) * k, b = pos(i * BEAT) * k;
        c.fillStyle = i % 2 ? K.fabric : K.paint; c.fillRect(a, 1, b - a, 12);
        if (b - a > 13) lab(c, String(2 * i - 1), (a + b) / 2, 29, 'center', C.ink);
      }
      for (let i = 0; i <= n; i++) {                                  // marks: a small flag at the position of each beat
        const x = pos(i * BEAT) * k; c.strokeStyle = C.ink; c.lineWidth = 2; c.beginPath(); c.moveTo(x, 13); c.lineTo(x, -30); c.stroke();
        if (!i || pos(i * BEAT) * k - pos((i - 1) * BEAT) * k > 26) lab(c, num(i * BEAT, 0) + ' s', x, -41, 'center', C.ink);
      }
      Drawings.ball(c, pos(t) * k, -r, r, pos(t) * k / r, 'metal');
      c.restore();
      // the beat: a disc that lights up at every second
      const lit = running ? Math.max(0, 1 - (t % BEAT) / 0.25) : 0;
      c.fillStyle = alpha(K.hot, 0.25 + 0.75 * lit); c.beginPath(); c.arc(W - 30, 30, 10 + 5 * lit, 0, Math.PI * 2); c.fill();
      lab(c, 'battito', W - 52, 30, 'right', C.ink);
    }
  });
  $('b-ramp').addEventListener('click', () => { t = 0; running = true; });
  $('b-ramp-reset').addEventListener('click', restart);
  report();
}

/* ---------- 8. Three graphs, one motion ----------
   s = s0 + v0 t + ½ a t², v = v0 + a t, a constant, for 6 s. The three graphs share the time axis; the instant is dragged on any of them
   (or runs by itself). The range of the position axis is the smallest of 20, 40, 80 m that contains the whole motion.
   Coloured areas under the velocity: v0·t (rectangle) and ½ a t² (triangle), the two parts of the displacement. */
{
  const T = 6, ro = readout('ro-three');
  let t = 2, running = false, G = null;
  const refresh = () => { report(); sim.render(); };
  const S0 = slider('r-hs', v => num(v, 0) + ' m', () => refresh());
  const V0 = slider('r-hv', v => num(v, 1) + ' m/s', () => refresh());
  const A = slider('r-ha', v => num(v, 1) + ' m/s²', () => refresh());
  const pos = t => S0() + V0() * t + A() * t * t / 2, vel = t => V0() + A() * t;
  function report() { ro('t = ' + num(t, 1) + ' s · s = ' + num(pos(t), 1) + ' m · v = ' + num(vel(t), 1) + ' m/s · a = ' + num(A(), 1) + ' m/s²'); }
  const set = p => { t = clamp(G.t(p.x), 0, T); running = false; report(); };
  const sim = Lab.create($('fig-three'), {
    step(S, dt) { if (!running) return; t += dt; if (t >= T) { t = T; running = false; } report(); },
    hover: (S, p) => p.y > 110,
    down(S, p) { if (p.y < 110) return false; set(p); },
    move(S, p) { set(p); },
    draw(S, c) {
      const { W, H } = S, K = Drawings.colours(), hr = 104, y = hr - 28;
      const turn = A() ? clamp(-V0() / A(), 0, T) : 0, far = Math.max(Math.abs(pos(0)), Math.abs(pos(T)), Math.abs(pos(turn)));
      const R = far <= 20 ? 20 : far <= 40 ? 40 : 80, k = (W - 50) / (2 * R), X = s => W / 2 + s * k;
      c.save(); c.beginPath(); c.rect(0, 0, W, hr); c.clip();
      Drawings.landscape(c, W, hr, y, -W / 2 / 60, 60, { ground: 'road' });
      metres(c, X, y, -R, R, R / 2);
      const x = X(pos(t));
      Drawings.cart(c, x, y, 46, 15, x / 5);
      vector(c, x, y - 34, vel(t) * 6, 'v', C.v);
      c.restore();
      const gx = 50, w = W - gx - 26, free = H - hr - 3 * 66, h = [free * 0.42, free * 0.37, free * 0.21];
      let yy = hr + 30;
      const G1 = G = Graphs.axes(c, gx, yy, w, h[0], { xmax: T, ymin: -R, ymax: R, yl: 's (m)', xs: 1, ys: R / 2 }); yy += h[0] + 66;
      const G2 = Graphs.axes(c, gx, yy, w, h[1], { xmax: T, ymin: -15, ymax: 15, yl: 'v (m/s)', xs: 1, ys: 5 }); yy += h[1] + 66;
      const G3 = Graphs.axes(c, gx, yy, w, h[2], { xmax: T, ymin: -2, ymax: 2, yl: 'a (m/s²)', xs: 1, ys: 1 });
      // areas under the velocity up to t: rectangle v0·t, then the triangle between v0 and v
      G2.area([[0, V0()], [t, V0()]], K.fabric, 0.35);
      c.fillStyle = alpha(K.paint, 0.45); c.beginPath(); c.moveTo(G2.X(0), G2.Y(V0())); c.lineTo(G2.X(t), G2.Y(V0())); c.lineTo(G2.X(t), G2.Y(vel(t))); c.closePath(); c.fill();
      G3.area([[0, A()], [t, A()]], C.a, 0.15);
      G1.fn(pos, 0, T, C.ink); G2.line([[0, V0()], [T, vel(T)]], C.v); G3.line([[0, A()], [T, A()]], C.a);
      const d = 1.4; G1.line([[t - d, pos(t) - vel(t) * d], [t + d, pos(t) + vel(t) * d]], C.v, { w: 3, dash: [8, 6] });   // tangent: its slope is v
      c.strokeStyle = alpha(C.ink, 0.6); c.lineWidth = 1.5; c.beginPath(); c.moveTo(G.X(t), hr + 30); c.lineTo(G.X(t), yy + h[2]); c.stroke();
      G1.handle(t, pos(t), C.ink); G2.handle(t, vel(t), C.v); G3.handle(t, A(), C.a);
    }
  });
  $('b-three').addEventListener('click', () => { t = 0; running = true; });
  report();
}

/* ---------- 9. The bike and the tram ----------
   At t = 0 a bike at constant velocity v passes a tram that starts at that instant with constant acceleration a:
   s = v t and s = ½ a t² meet at t = 2v/a, s = 2v²/a, where the tram goes twice as fast as the bike.
   The visitor first places a flag where the meeting should happen. The tracked points are the two front ends; vehicles not in scale.
   Long runs are played faster, so that the meeting always comes within 8 s; the time shown is that of the motion. */
{
  const SM = 180, TM = 25, ro = readout('ro-tram');
  let t = 0, running = false, done = false, guess = 100, geo = null;
  const restart = () => { t = 0; running = false; done = false; report(); sim.render(); };
  const V = slider('r-bv', v => num(v, 1) + ' m/s', () => restart());
  const A = slider('r-ba', v => num(v, 1) + ' m/s²', () => restart());
  const meet = () => 2 * V() / A(), where = () => 2 * V() * V() / A();
  function report() {
    ro(done ? 'Incontro dopo ' + num(meet(), 1) + ' s, a ' + num(where(), 0) + ' m: la tua bandierina è a ' + num(guess, 0) + ' m. In quell\'istante la bici va a ' + num(V(), 1) + ' m/s e il tram a ' + num(2 * V(), 1) + ' m/s.'
      : t > 0 ? 't = ' + num(t, 1) + ' s · bici a ' + num(V() * t, 0) + ' m · tram a ' + num(A() * t * t / 2, 0) + ' m'
      : 'Trascina la bandierina dove pensi che il tram raggiungerà la bici.');
  }
  // rider on a bicycle L long centred at x: hip on the saddle, hands on the handlebar, feet on the pedals (fractions of L in Drawings.bicycle)
  function cyclist(c, x, y, L, rot, ped) {
    const h = 0.98 * L, f = L / h, hipX = -0.13;
    const foot = k => ({ x: (-0.05 + 0.085 * Math.cos(ped) * k - hipX) * f - 0.02, y: (0.17 - 0.085 * Math.sin(ped) * k + 0.05) * f, tilt: 0 });
    Drawings.bicycle(c, x, y, L, rot, ped);
    People.draw(c, x + hipX * L, y, h, { head: 'short-1', torso: 'tshirt', shirt: 'fabric', shoe: 'tennis',
      pose: { lean: 0.5, hip: 0.57 * f, feet: [foot(1), foot(-1)], hands: [{ x: 0.36 * f, y: 0.62 * f }, { x: 0.36 * f, y: 0.62 * f }], palm: 0 } });
  }
  const sim = Lab.create($('fig-tram'), {
    step(S, dt) {
      if (!running) return;
      const m = meet(); t += dt * Math.max(1, m / 8);
      if (t >= m) done = true;
      if (t >= m * 1.1) { t = m * 1.1; running = false; }
      report();
    },
    hover: (S, p) => !!geo && p.y < geo.y + 30 && Math.abs(p.x - geo.X(guess)) < 20,
    down(S, p) { if (p.y > geo.y + 36 || Math.abs(p.x - geo.X(guess)) > 30) return false; if (t > 0) restart(); },
    move(S, p) { guess = clamp((p.x - geo.x0) / geo.k, 10, SM); report(); },
    draw(S, c) {
      const { W, H } = S, hr = 170, y = hr - 34, LT = clamp(W * 0.17, 74, 120), LB = clamp(W * 0.08, 40, 56), x0 = LT + 8, k = (W - x0 - 26) / SM, X = s => x0 + s * k, K = Drawings.colours();
      geo = { x0, k, y, X };
      c.save(); c.beginPath(); c.rect(0, 0, W, hr); c.clip();
      Drawings.landscape(c, W, hr, y, 0, 60, { ground: 'road' });
      Scenery.outdoors(c, W, y, [['flats', 0.36, 0.46], ['tree', 0.44, 0.3], ['flats', 0.87, 0.4]]);
      c.fillStyle = K.metal; c.fillRect(0, y - 14, W, 3);               // tram rail, beyond the bike lane
      metres(c, X, y, 0, SM, W < 480 ? 60 : 30);
      const sb = V() * t, st = A() * t * t / 2;
      Drawings.tram(c, X(st), y - 14, LT, st * 2);
      cyclist(c, X(sb) - LB / 2, y + 2, LB, sb * 2.8, sb * 0.9);
      const xg = X(guess);                                             // the flag of the prediction
      c.fillStyle = C.ink; c.fillRect(xg - 1.5, y - 92, 3, 96);
      c.fillStyle = K.hot; c.beginPath(); c.moveTo(xg, y - 92); c.lineTo(xg + 26, y - 82); c.lineTo(xg, y - 72); c.closePath(); c.fill();
      c.fillStyle = C.ink; c.beginPath(); c.arc(xg, y + 3, 8, 0, Math.PI * 2); c.fill(); c.fillStyle = C.paper; c.beginPath(); c.arc(xg, y + 3, 4.5, 0, Math.PI * 2); c.fill();
      c.restore();
      const yg = hr + 34, G = Graphs.axes(c, 50, yg, W - 76, H - yg - 42, { xmax: TM, ymax: SM, yl: 's (m)', xs: 5, ys: 30 });
      G.line([[0, guess], [TM, guess]], K.hot, { w: 2, dash: [6, 5] });
      G.line([[0, 0], [t, sb]], K.fabric, { w: 4 }); G.fn(t => A() * t * t / 2, 0, t, K.paint, { w: 4 });
      if (t > 0) { G.dot(t, sb, K.fabric, 6); G.dot(t, st, K.paint, 6); }
      if (done) { G.guides(meet(), where(), C.ink); G.dot(meet(), where(), C.ink, 6); }
      [['bici', K.fabric], ['tram', K.paint]].forEach(([s, col], i) => { c.fillStyle = col; c.fillRect(W - 92, H - 92 + i * 20, 14, 6); lab(c, s, W - 70, H - 89 + i * 20, 'left', C.ink); });
    }
  });
  $('b-tram').addEventListener('click', () => { t = 0; done = false; running = true; });
  $('b-tram-reset').addEventListener('click', restart);
  report();
}

/* ---------- 10. Stopping distance ----------
   At t = 0 a pedestrian appears at a crossing D metres ahead. The car goes on at constant velocity v for the reaction time tr,
   then brakes with constant deceleration d: reaction distance v·tr (rectangle in the v-t graph) + braking distance v²/(2d) (triangle).
   The pedestrian stays on the far kerb: if the car does not stop in time it crosses the zebra in front of them. */
let setReaction;                                                      // lets simulation 12 pass on the measured reaction time
{
  const SM = 180, TM = 10, VM = 32, ro = readout('ro-halt');
  let t = 0, running = false;
  const restart = () => { t = 0; running = false; report(); sim.render(); };
  const V = slider('r-hk', v => v + ' km/h', () => restart());
  const R = slider('r-hr', v => num(v, 2) + ' s', () => restart());
  const D = slider('r-hd', v => num(v, 1) + ' m/s²', () => restart());
  const Z = slider('r-hz', v => v + ' m', () => restart());
  setReaction = v => setSlider('r-hr', v);
  const v0 = () => V() * KMH, end = () => R() + v0() / D();
  const vel = t => t < R() ? v0() : Math.max(0, v0() - D() * (t - R()));
  const pos = t => { const q = clamp(t - R(), 0, v0() / D()); return v0() * Math.min(t, R()) + v0() * q - D() * q * q / 2; };
  function report() {
    const a = v0() * R(), b = v0() * v0() / (2 * D()), left = Z() - a - b;
    ro('Reazione ' + num(a, 1) + ' m + frenata ' + num(b, 1) + ' m = arresto in ' + num(a + b, 1) + ' m' +
      (t >= end() ? left >= 0 ? ' · Ferma ' + num(left, 1) + ' m prima delle strisce.' : ' · Non ce la fa: servivano altri ' + num(-left, 1) + ' m.' : ''));
  }
  const sim = Lab.create($('fig-halt'), {
    step(S, dt) { if (!running) return; t += dt; if (t >= end()) { t = end(); running = false; } report(); },
    draw(S, c) {
      const { W, H } = S, hr = 160, y = hr - 48, L = clamp(W * 0.11, 48, 78), x0 = L + 10, k = (W - x0 - 26) / SM, X = s => x0 + s * k, K = Drawings.colours();
      const s = pos(t), v = vel(t), sr = Math.min(s, v0() * R());
      c.save(); c.beginPath(); c.rect(0, 0, W, hr); c.clip();
      Drawings.landscape(c, W, hr, y, 0, 60, { ground: 'road' });
      Scenery.outdoors(c, W, y, [['house', 0.55, 0.32], ['flats', 0.7, 0.5], ['tree', 0.8, 0.36]]);
      const xz = X(Z());
      if (t > 0 || !running) People.draw(c, xz + 9, y - 2, 62, { head: 'pony', torso: 'jacket', shirt: 'wood', pose: 'standing', dir: -1 });
      c.fillStyle = K.light; for (let i = 0; i < 4; i++) c.fillRect(xz + i * 6, y, 3, 12);                // zebra crossing
      Drawings.car(c, X(s), y + 4, L, 'fabric', s * 2);
      vector(c, X(s) + 6, y - L * 0.2, v * 2, 'v', C.v);
      if (t > R() && v > 0) vector(c, X(s) - L / 2, y - L * 0.5, -D() * 6, 'a', C.a);
      // the road covered: reaction and braking, with the colours of the two areas of the graph
      c.fillStyle = K.paint; c.fillRect(X(0), y + 15, (sr) * k, 8);
      c.fillStyle = K.hot; c.fillRect(X(sr), y + 15, (s - sr) * k, 8);
      for (let m = 0; m <= SM; m += W < 480 ? 60 : 30) lab(c, m + ' m', X(m), y + 36, 'center', C.ink);
      c.restore();
      const yg = hr + 34, G = Graphs.axes(c, 46, yg, W - 72, H - yg - 42, { xmax: TM, ymax: VM, yl: 'v (m/s)', xs: 1, ys: 8 });
      const tr = Math.min(t, R());
      G.area([[0, v0()], [R(), v0()]], K.paint, 0.2); G.area([[R(), v0()], [end(), 0]], K.hot, 0.2);
      G.area([[0, v0()], [tr, v0()]], K.paint, 0.6); if (t > R()) G.area([[R(), v0()], [t, v]], K.hot, 0.6);
      G.line([[0, v0()], [R(), v0()], [end(), 0]], C.v);
      if (t > 0) G.dot(t, v, C.v, 6);
      [['reazione', K.paint], ['frenata', K.hot]].forEach(([s, col], i) => { c.fillStyle = col; c.fillRect(W - 110, yg + 8 + i * 20, 14, 12); lab(c, s, W - 90, yg + 14 + i * 20, 'left', C.ink); });
    }
  });
  $('b-halt').addEventListener('click', () => { t = 0; running = true; });
  $('b-halt-reset').addEventListener('click', restart);
  report();
}

/* ---------- 11. The photographed fall ----------
   A ball falls from rest from height h, without air: y = h − ½ g t², v = g t, on the Earth, on the Moon or on Mars.
   A photograph every 0.25 s stays on the scene, and the v-t lines of the previous falls stay in the graph: the slope is g. */
{
  const WORLDS = { earth: { g: 9.8, name: 'Terra' }, moon: { g: 1.6, name: 'Luna' }, mars: { g: 3.7, name: 'Marte' } }, FLASH = 0.25;
  const ro = readout('ro-fall');
  let world = 'earth', t = 0, running = false, past = {};             // past: world → duration of its last fall
  const restart = () => { t = 0; running = false; report(); sim.render(); };
  const HT = slider('r-fh', v => v + ' m', () => { past = {}; restart(); });
  const g = () => WORLDS[world].g, end = () => Math.sqrt(2 * HT() / g());
  function report() {
    ro(WORLDS[world].name + ', g = ' + num(g(), 1) + ' m/s² · t = ' + num(t, 2) + ' s · velocità ' + num(g() * t, 1) + ' m/s' + (t >= end() ? ' · A terra!' : ''));
  }
  const sim = Lab.create($('fig-fall'), {
    step(S, dt) { if (!running) return; t += dt; if (t >= end()) { t = end(); running = false; past[world] = t; } report(); },
    draw(S, c) {
      const { W, H } = S, ws = Math.round(W * 0.42), y0 = H - 34, h = HT(), r = 9, k = (y0 - 40 - 2 * r) / h, Y = y => y0 - r - y * k, xb = ws * 0.62;
      c.save(); c.beginPath(); c.rect(0, 0, ws, H); c.clip();
      if (world === 'earth') {
        Drawings.landscape(c, ws, H, y0, 0, 60, { ground: 'lawn' });
        Scenery.outdoors(c, ws, y0, [['tree', 0.88, 0.34]]);
      } else Drawings.planet(c, ws, H, y0, world);
      const K = Drawings.colours(), xp = 46, step = Graphs.niceStep(h, 5);   // graduated pole
      c.fillStyle = K.light; c.fillRect(xp, Y(h), 9, h * k); c.fillStyle = K.hot;
      for (let m = 0; m < h; m += 2 * step) c.fillRect(xp, Y(Math.min(h, m + step)), 9, (Math.min(h, m + step) - m) * k);
      for (let m = 0; m <= h + 1e-9; m += step) lab(c, num(m, step % 1 ? 1 : 0) + ' m', xp - 5, Y(m), 'right', C.ink);
      c.globalAlpha = 0.45;
      for (let i = 0; i * FLASH < t; i++) Drawings.ball(c, xb, Y(h - g() * (i * FLASH) ** 2 / 2), r, 0);
      c.globalAlpha = 1;
      const y = Y(h - g() * t * t / 2);
      Drawings.ball(c, xb, y, r, 0);
      if (running) { const dir = (x, len, n, col) => { if (len > 4) arrow(c, x, y, x, y + len, col, { width: 4, label: [n] }); }; dir(xb + 20, g() * t * 3.5, 'v', C.v); dir(xb + 40, g() * 5, 'a', C.a); }
      c.restore();
      const G = Graphs.axes(c, ws + 40, 38, W - ws - 62, H - 82, { xmax: 5.2, ymax: 20, yl: 'v (m/s)', xs: 1, ys: 5 });
      for (const w in past) if (w !== world || t === 0 || running) {
        const e = past[w], v = WORLDS[w].g * e;
        G.line([[0, 0], [e, v]], alpha(C.v, 0.35)); lab(c, WORLDS[w].name, G.X(e), G.Y(v) - 13, G.X(e) > W - 50 ? 'right' : 'center', C.ink);
      }
      G.line([[0, 0], [t, g() * t]], C.v, { w: 4 });
      if (t > 0) { G.dot(t, g() * t, C.v, 6); if (!running) lab(c, WORLDS[world].name, G.X(t), G.Y(g() * t) - 14, G.X(t) > W - 50 ? 'right' : 'center', C.ink); }
    }
  });
  seg([...document.querySelectorAll('[data-world]')], b => { world = b.dataset.world; restart(); });
  $('b-fall').addEventListener('click', () => { t = 0; running = true; });
  report();
}

/* ---------- 12. Catch the ruler ----------
   A ruler 1 m long hangs with its zero level with a hand and falls after a random wait (1.5–4 s); the visitor catches it with a click.
   It has fallen d = ½ g t², so t = √(2d/g) is the reaction time. The time is read from the browser clock, not from the frames. */
{
  const g = 9.8, LEN = 1, ro = readout('ro-ruler'), btn = $('b-ruler'), use = $('b-ruler-use');
  let state = 'idle', wait = 0, t0 = 0, d = 0, last = 0;              // idle, wait, fall, caught, early, missed; t0, last = clock readings (ms)
  const times = [];
  const mean = () => times.reduce((a, b) => a + b, 0) / times.length;
  function report() {
    const m = times.length > 1 ? ' · media di ' + times.length + ' prove: ' + num(mean(), 2) + ' s' : '';
    ro(state === 'wait' ? 'Tieniti pronto…' : state === 'fall' ? 'Ora!'
      : state === 'early' ? 'Troppo presto: il righello non era ancora caduto.' + m
      : state === 'missed' ? 'Il righello è sfuggito: riprova.' + m
      : state === 'caught' ? 'Il righello è caduto di ' + num(d * 100, 0) + ' cm: tempo di reazione ' + num(Math.sqrt(2 * d / g), 2) + ' s' + m
      : 'Premi «Preparati», poi ferma il righello appena lo vedi cadere.');
    const busy = state === 'wait' || state === 'fall';
    btn.textContent = busy ? 'Afferra!' : state === 'idle' ? 'Preparati' : 'Riprova';
    use.hidden = !times.length;
  }
  const fallen = () => g * ((performance.now() - t0) / 1000) ** 2 / 2;
  function start() { state = 'wait'; wait = 1.5 + 2.5 * Math.random(); d = 0; report(); sim.render(); }
  function grab() {                                                   // returns true if the press was used to catch
    if (state !== 'wait' && state !== 'fall') return false;
    if (state === 'wait') state = 'early';
    else { d = fallen(); if (d >= LEN) state = 'missed'; else { state = 'caught'; times.push(Math.sqrt(2 * d / g)); } }
    last = performance.now(); report(); sim.render(); return true;
  }
  const sim = Lab.create($('fig-ruler'), {
    step(S, dt) {
      if (state === 'wait') { wait -= dt; if (wait <= 0) { state = 'fall'; t0 = performance.now(); report(); } }
      else if (state === 'fall') { d = fallen(); if (d > LEN + 0.4) { state = 'missed'; last = performance.now(); report(); } }
    },
    down() { return grab(); },
    draw(S, c) {
      const { W, H } = S, k = H - 104, yh = H - 58, x = W / 2, w = 46, K = Drawings.colours();   // k = pixels per metre, yh = height of the hand
      Drawings.room(c, W, H, H - 14);
      Scenery.indoors(c, W, H - 14, [['picture', 0.18, 0.2, { up: 0.56 }], ['bookcase', 0.89, 0.42]]);
      const y0 = yh + d * k;                                          // height of the zero of the ruler
      c.fillStyle = K.paint; c.beginPath(); Drawings.rr(c, x - w / 2, y0 - LEN * k - 8, w, LEN * k + 16, 3); c.fill();
      c.strokeStyle = '#2b3043'; c.lineWidth = 1.2; c.beginPath();
      for (let i = 0; i <= 100; i += 2) { const y = y0 - i / 100 * k; c.moveTo(x - w / 2, y); c.lineTo(x - w / 2 + (i % 10 ? 8 : 16), y); }
      c.stroke();
      c.fillStyle = '#2b3043'; c.font = UIF; c.textAlign = 'right'; c.textBaseline = 'middle';
      for (let i = 0; i <= 100; i += 10) c.fillText(String(i), x + w / 2 - 4, y0 - i / 100 * k);
      // the hand waits beside the ruler and closes on it when it catches
      People.drawHand(c, x + w / 2 + (state === 'caught' ? 34 : 58), yh + 10, Math.PI, 760);
      c.strokeStyle = C.ink; c.lineWidth = 2; c.setLineDash([6, 5]); c.beginPath(); c.moveTo(x - w / 2 - 60, yh); c.lineTo(x - w / 2, yh); c.stroke(); c.setLineDash([]);
      if (state === 'caught') lab(c, num(d * 100, 0) + ' cm', x - w / 2 - 66, yh, 'right', C.ink);
      times.slice(-5).forEach((q, i) => lab(c, 'prova ' + (Math.max(0, times.length - 5) + i + 1) + ': ' + num(q, 2) + ' s', 16, 24 + i * 20, 'left', C.ink));
    }
  });
  // with mouse or finger the catch happens on press, not on release; the click that follows the same press must not start a new trial
  btn.addEventListener('pointerdown', grab);
  btn.addEventListener('click', () => { if (!grab() && performance.now() - last > 500) start(); });
  use.addEventListener('click', () => { setReaction(clamp(mean(), 0.2, 2)); $('fig-halt').scrollIntoView({ behavior: 'smooth', block: 'center' }); });
  report();
}

/* ---------- 13. Up and down ----------
   Ball thrown straight up from the ground with velocity v0, no air: y = v0 t − ½ g t², v = v0 − g t, a = −g all the time.
   With the box ticked the motion stops at the highest point: there v = 0, but a is still −g. */
{
  const g = 9.8, YM = 20, TM = 4, ro = readout('ro-up');
  let t = 0, running = false;
  const restart = () => { t = 0; running = false; report(); sim.render(); };
  const V0 = slider('r-uv', v => num(v, 1) + ' m/s', () => restart());
  const top = () => V0() / g, end = () => 2 * top(), pos = t => V0() * t - g * t * t / 2, vel = t => V0() - g * t;
  const atTop = () => Math.abs(t - top()) < 1e-9;
  function report() {
    ro('t = ' + num(t, 2) + ' s · altezza ' + num(pos(t), 1) + ' m · velocità ' + num(vel(t), 1) + ' m/s · accelerazione −9,8 m/s²' + (atTop() ? ' · Punto più alto' : ''));
    $('b-up').textContent = !running && atTop() ? 'Continua' : 'Lancia';
  }
  const sim = Lab.create($('fig-up'), {
    step(S, dt) {
      if (!running) return;
      const old = t; t += dt;
      if ($('c-top').checked && old < top() - 1e-9 && t >= top()) { t = top(); running = false; }
      if (t >= end()) { t = end(); running = false; }
      report();
    },
    draw(S, c) {
      const { W, H } = S, ws = Math.round(W * 0.42), y0 = H - 30, r = 9, k = (y0 - 34 - 2 * r) / YM, Y = y => y0 - r - y * k, x = ws * 0.52;
      c.save(); c.beginPath(); c.rect(0, 0, ws, H); c.clip();
      Drawings.landscape(c, ws, H, y0, 0, 60, { ground: 'lawn' });
      Scenery.outdoors(c, ws, y0, [['tree', 0.86, 0.34]]);
      for (let m = 0; m <= YM; m += 5) { c.strokeStyle = alpha(C.muted, 0.35); c.lineWidth = 1; c.beginPath(); c.moveTo(44, Y(m)); c.lineTo(ws, Y(m)); c.stroke(); lab(c, m + ' m', 38, Y(m), 'right', C.ink); }
      const y = Y(pos(t));
      if (t > 0) { c.strokeStyle = alpha(C.ink, 0.5); c.lineWidth = 2; c.setLineDash([4, 6]); c.beginPath(); c.moveTo(x, Y(0)); c.lineTo(x, Y(pos(Math.min(t, top())))); c.stroke(); c.setLineDash([]); }
      Drawings.ball(c, x, y, r, t * 4);
      const dir = (x, len, n, col) => { if (Math.abs(len) > 3) arrow(c, x, y, x, y + len, col, { width: 4, label: [n] }); };
      if (t < end()) { dir(x + 22, -vel(t) * 3.4, 'v', C.v); dir(x - 22, g * 4.5, 'a', C.a); }
      c.restore();
      const gx = ws + 44, w = W - gx - 24, h = (H - 34 - 42 - 66) / 2;
      const G1 = Graphs.axes(c, gx, 34, w, h, { xmax: TM, ymax: YM, yl: 'altezza (m)', xs: 1, ys: 5 });
      const G2 = Graphs.axes(c, gx, 34 + h + 66, w, h, { xmax: TM, ymin: -20, ymax: 20, yl: 'v (m/s)', xs: 1, ys: 10 });
      G1.fn(pos, 0, end(), alpha(C.ink, 0.25)); G2.line([[0, V0()], [end(), -V0()]], alpha(C.v, 0.3));
      if (t > 0) { G1.fn(pos, 0, t, C.ink); G2.line([[0, V0()], [t, vel(t)]], C.v); }
      G1.dot(t, pos(t), C.ink, 6); G2.dot(t, vel(t), C.v, 6);
    }
  });
  $('b-up').addEventListener('click', () => { if (!atTop() || running) t = 0; running = true; report(); });
  $('b-up-reset').addEventListener('click', restart);
  report();
}
}
