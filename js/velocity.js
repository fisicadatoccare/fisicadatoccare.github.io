/* Simulations of the chapter "La velocità e il moto rettilineo uniforme" (velocity and uniform motion along a line).
   Each { } block is an independent simulation, bound to a <div class="fig"> in velocita.html.
   Shared conventions:
   - positions s in m and times t in s (km, km/h and h only where the page says so); conversion to pixels happens only when drawing;
   - s is the coordinate along the street: the ruler under the feet shows it;
   - st holds the state of the simulation, step() advances it by dt seconds, draw() draws it;
   - position-time lines are teal (first person) or yellow (second one); blue is reserved for velocities;
   - the graphs come from Graphs (js/graphs.js), the objects from Drawings, the people from People. */
{
const $ = id => document.getElementById(id);
const { C, arrow, text, alpha } = Lab;
const { num } = Graphs;
const UIF = '600 13px "Atkinson Hyperlegible Next", system-ui, sans-serif';
const SMALL = '500 12px "Atkinson Hyperlegible Next", system-ui, sans-serif';
const BIG = '700 17px "Atkinson Hyperlegible Next", system-ui, sans-serif';
const TAU = 2 * Math.PI;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const mix = (a, b, u) => a + (b - a) * u;
const smooth = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
const KD = () => Drawings.colours();

// The two walkers: the first one has the colour of the first line of the graphs, the second one of the second
const ANNA = { head: 'pony', torso: 'hoodie', shirt: 'fabric', skin: '#d4a181', shoe: 'tennis' };
const BRUNO = { head: 'short-1', torso: 'tshirt', shirt: 'paint', skin: '#a66a4a', shoe: 'tennis' };

/* ---------- Shared tools ---------- */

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
// Moves a slider from the code (dragging in the figure, buttons), as if the reader had moved it
function setSlider(id, v) { const el = $(id); el.value = v; el.dispatchEvent(new Event('input')); }
// Readout line below a figure: writes to the page only when the text changes
function readout(id) { const el = $(id); return s => { if (el.textContent !== s) el.textContent = s; }; }

// Descriptive label in grey, with a halo in the background colour
const lab = (c, s, x, y, align = 'left', col = C.muted, font = UIF) => text(c, s, x, y, { align, color: col, font });

/* Ruler of the street: axis at height y from position a to position b, with a tick and a number every "step".
   X = position → pixel; the arrowhead points towards growing positions, value(p) = number written at p */
function ruler(c, X, y, a, b, step, name = 's (m)', value = p => p) {
  const way = Math.sign((X(1) - X(0)) * (value(1) - value(0)));        // +1: positions grow to the right
  const xl = Math.min(X(a), X(b)) - 12, xr = Math.max(X(a), X(b)) + 12, tip = way > 0 ? xr + 7 : xl - 7;
  c.strokeStyle = c.fillStyle = C.ink; c.lineWidth = 1.5; c.beginPath();
  c.moveTo(xl, y); c.lineTo(xr, y);
  for (const p of Graphs.ticks(a, b, step)) { c.moveTo(X(p), y - 4); c.lineTo(X(p), y + 4); }
  c.stroke();
  c.beginPath(); c.moveTo(tip, y); c.lineTo(tip - 8 * way, y - 4); c.lineTo(tip - 8 * way, y + 4); c.closePath(); c.fill();
  for (const p of Graphs.ticks(a, b, step)) lab(c, num(value(p), step % 1 ? 1 : 0), X(p), y + 15, 'center', C.ink, SMALL);
  lab(c, name, way > 0 ? xr + 6 : xl - 6, y - 13, way > 0 ? 'right' : 'left', C.ink);
}

/* Person walking along the street, feet at (x, y) and h px tall. v = velocity (only its sign and whether it is zero matter),
   path = length walked so far (px): the legs follow it, half a turn every 0.41 h, so the feet do not slide */
function walker(c, x, y, h, look, v, path) {
  const still = Math.abs(v) < 0.05;
  People.draw(c, x, y, h, { ...look, pose: still ? 'standing' : 'walking', ph: path / h * Math.PI / 0.41, dir: v < 0 ? -1 : 1 });
}

// Cyclist seen from the side on a bicycle L px long, facing right; rot = rotation of the wheels
function cyclist(c, x, y, L, rot, look) {
  const h = 0.97 * L, ped = rot * 0.45, f = L / h;                     // the pedals turn more slowly than the wheels
  const foot = k => ({ x: (0.1 + 0.085 * Math.cos(ped) * k) * f, y: (0.17 - 0.085 * Math.sin(ped) * k) * f + 0.042, tilt: 0 });
  const hand = { x: 0.37 * f, y: 0.62 * f };
  Drawings.bicycle(c, x, y, L, rot, ped);
  People.draw(c, x - 0.15 * L, y, h, { ...look, pose: { lean: 0.42, hip: 0.575 * f, feet: [foot(1), foot(-1)], hands: [hand, hand], palm: 0 } });
}

// Small flag planted at (x, y), h px tall
function flag(c, x, y, h, col) {
  c.strokeStyle = C.ink; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - h); c.stroke();
  c.fillStyle = col; c.beginPath(); c.moveTo(x, y - h); c.lineTo(x + h * 0.42, y - h * 0.84); c.lineTo(x, y - h * 0.68); c.closePath(); c.fill();
}

// Position at time t along a broken line [[t, s], ...]
function along(P, t) {
  if (t <= P[0][0]) return P[0][1];
  for (let i = 1; i < P.length; i++) if (t <= P[i][0]) return mix(P[i - 1][1], P[i][1], (t - P[i - 1][0]) / (P[i][0] - P[i - 1][0]));
  return P[P.length - 1][1];
}
// The part of a broken line up to time t
const upTo = (P, t) => [...P.filter(p => p[0] < t), [t, along(P, t)]];

/* Street 10 m long on top of the figure, shared by simulations 1 and 7: landscape, ruler and scale.
   Returns {X, ppm, y}: position → pixel, pixels per metre, height of the ground */
const STREET = 178;                                                   // height of the strip (px)
function street(c, W) {
  const y = 128, x0 = 40, ppm = (W - 72) / 10, X = s => x0 + s * ppm;
  Drawings.landscape(c, W, STREET, y, -x0 / ppm, ppm);
  Scenery.outdoors(c, W, y, [['tree', 0.17, 0.42], ['house', 0.7, 0.36], ['bush', 0.79, 0.14]]);
  ruler(c, X, y + 23, 0, 10, W < 480 ? 2 : 1);
  return { X, ppm, y };
}

/* ---------- 1. Walk it yourself (at the top of the page) ----------
   Drag the person along a 10 m street for 10 s: the position-time graph draws itself. A line to copy can be shown;
   the score is the mean distance between the two lines. The person follows the pointer at no more than VM m/s. */
{
  const T = 10, VM = 5;
  const MODELS = [                                                    // lines to copy, as [t, s] vertices
    [[0, 1], [4, 7], [7, 7], [10, 3]],
    [[0, 9], [3, 6], [5, 6], [10, 1]],
    [[0, 2], [3, 2], [5, 8], [7, 3], [10, 3]]
  ];
  const st = { s: 2, goal: 2, v: 0, path: 0, t: 0, on: false, line: [], model: -1 };
  const say = readout('ro-walk');
  const reset = () => { st.t = 0; st.on = false; st.line = []; st.goal = st.s; };
  const S = Lab.create($('fig-walk'), {
    down(S, p) {
      if (p.y > STREET) return false;
      if (st.t >= T) reset();
      st.on = true; this.move(S, p);
    },
    move(S, p) { st.goal = clamp((p.x - 40) / ((S.W - 72) / 10), 0, 10); },
    up() { st.goal = st.s; },
    hover: (S, p) => p.y < STREET,
    step(S, dt) {
      if (!dt) return;
      const ds = clamp((st.goal - st.s) * Math.min(1, dt * 14), -VM * dt, VM * dt);
      st.v = Math.abs(ds) < 0.002 ? 0 : ds / dt; st.s += ds; st.path += Math.abs(ds);
      if (st.on && st.t < T) {                                        // the clock starts at the first drag and stops after T
        if (!st.line.length) st.line.push([0, st.s]);
        st.t = Math.min(T, st.t + dt); st.line.push([st.t, st.s]);
      }
    },
    draw({ W, H }, c) {
      const { X, ppm, y } = street(c, W);
      walker(c, X(st.s), y, 1.7 * ppm, ANNA, st.v, st.path * ppm);
      const G = Graphs.axes(c, 46, STREET + 34, W - 72, H - STREET - 78, { xmax: T, ymax: 10, ys: 2 });
      const M = MODELS[st.model];
      if (M) G.line(M, alpha(C.muted, 0.55), { w: 9 });
      if (st.line.length) { G.line(st.line, KD().fabric, { w: 3.5 }); G.dot(st.t, st.s, KD().fabric, 6); }
      if (M && st.t >= T) {
        const off = st.line.reduce((a, p) => a + Math.abs(p[1] - along(M, p[0])), 0) / st.line.length;
        say('Distanza media dalla linea grigia: ' + num(off, 1) + ' m. ' + (off < 0.4 ? 'Ottimo, quasi ricalcata!' : off < 1 ? 'Ci sei quasi: riprova.' : 'Riprova: dove eri troppo avanti, e dove troppo indietro?'));
      } else say(st.t >= T ? 'Tempo scaduto. Trascina di nuovo la persona per ricominciare.'
        : st.on ? 't = ' + num(st.t, 1) + ' s · s = ' + num(st.s, 1) + ' m' : 'Il cronometro parte quando trascini la persona.');
    }
  });
  $('b-walk-model').addEventListener('click', () => { st.model = (st.model + 1) % MODELS.length; reset(); S.render(); });
  $('b-walk-reset').addEventListener('click', () => { st.model = -1; reset(); S.render(); });
}

/* ---------- 2. From cyclist to point ----------
   A park 160 m × 90 m seen from above; the bicycle (1.8 m) rides at 6 m/s along one of three paths and leaves its trace.
   The slider widens the view from 9 m to the whole park: when the bicycle gets too small to be recognised, a point replaces it. */
{
  const PW = 160, PH = 90, BIKE = 1.8, V = 6;
  const curve = (f, n = 240) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
  const PATHS = {                                                     // points [x, y] in metres
    line: curve(u => [mix(12, 148, u), mix(66, 24, u)]),
    bend: curve(u => [mix(10, 150, u), 45 + 24 * Math.sin(u * 7.5)]),
    loop: curve(u => { const a = u * TAU, r = 1 + 0.16 * Math.sin(3 * a); return [80 + 52 * r * Math.cos(a), 45 + 28 * r * Math.sin(a)]; })
  };
  const LENGTHS = {};                                                 // length from the start to each point
  for (const k in PATHS) { let d = 0; LENGTHS[k] = PATHS[k].map((p, i, P) => d += i ? Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) : 0); }
  // trees: scattered with fixed steps (always in the same places) and kept away from every path
  const TREES = [];
  for (let i = 1; i < 130; i++) {
    const x = (i * 0.7549 % 1) * (PW + 40) - 20, y = (i * 0.5698 % 1) * (PH + 60) - 30, r = 2 + (i * 7 % 5) * 0.4;
    if (!Object.values(PATHS).some(P => P.some(p => Math.hypot(p[0] - x, p[1] - y) < r + 3.5))) TREES.push([x, y, r]);
  }
  const st = { path: 'bend', d: 0, on: true };
  const say = readout('ro-park');
  const zoom = slider('r-park', v => num(width(v), 0) + ' m', () => S.render());
  function width(u) { return 9 * (PW / 9) ** (u / 100); }              // metres across the figure: equal steps multiply it equally
  const S = Lab.create($('fig-park'), {
    step(S, dt) {
      if (!st.on) return;
      const L = LENGTHS[st.path], end = L[L.length - 1];
      st.d += V * dt;
      if (st.d >= end) { st.d = end; st.on = false; }
    },
    draw({ W, H }, c) {
      const K = KD(), P = PATHS[st.path], L = LENGTHS[st.path];
      let i = L.findIndex(l => l >= st.d); if (i < 1) i = 1;
      const u = (st.d - L[i - 1]) / (L[i] - L[i - 1]), x = mix(P[i - 1][0], P[i][0], u), y = mix(P[i - 1][1], P[i][1], u);
      const ang = Math.atan2(P[i][1] - P[i - 1][1], P[i][0] - P[i - 1][0]);
      // camera: as near as possible to the centre of the park, but with the bicycle in the middle part of the view
      const ppm = W / width(zoom()), a = 0.32 * smooth(zoom() / 60), mx = a * W / ppm, my = a * H / ppm;
      const cx = clamp(PW / 2, x - mx, x + mx), cy = clamp(PH / 2, y - my, y + my);
      c.fillStyle = K.meadow; c.fillRect(0, 0, W, H);
      c.save(); c.translate(W / 2, H / 2); c.scale(ppm, ppm); c.translate(-cx, -cy);
      const trace = pts => { c.beginPath(); pts.forEach(p => c.lineTo(p[0], p[1])); c.stroke(); };
      c.lineCap = c.lineJoin = 'round';
      c.strokeStyle = K.soil; c.lineWidth = 3.4; trace(P);
      c.strokeStyle = C.ink; c.lineWidth = 2.5 / ppm; trace([...P.slice(0, i), [x, y]]);
      for (const [tx, ty, r] of TREES) {
        c.fillStyle = K.hill; c.beginPath(); c.arc(tx, ty, r, 0, TAU); c.fill();
        c.fillStyle = 'rgba(0,0,0,.1)'; c.beginPath(); c.arc(tx, ty, r, 0, TAU); c.fill();
        c.fillStyle = K.hill; c.beginPath(); c.arc(tx - r * 0.18, ty - r * 0.18, r * 0.7, 0, TAU); c.fill();
      }
      c.restore();
      const sx = W / 2 + (x - cx) * ppm, sy = H / 2 + (y - cy) * ppm, size = BIKE * ppm;
      if (size > 13) Drawings.bicycleTop(c, sx, sy, size, ang);
      else { c.fillStyle = C.paper; c.beginPath(); c.arc(sx, sy, 7, 0, TAU); c.fill(); c.fillStyle = C.ink; c.beginPath(); c.arc(sx, sy, 5, 0, TAU); c.fill(); }
      const bar = Graphs.niceStep(width(zoom()), 5), px = bar * ppm;      // scale bar
      c.strokeStyle = C.ink; c.lineWidth = 3; c.beginPath(); c.moveTo(16, H - 18); c.lineTo(16 + px, H - 18); c.stroke();
      lab(c, num(bar, 0) + ' m', 16 + px / 2, H - 32, 'center', C.ink);
      say('La bici è lunga 1,8 m: il ' + num(BIKE / width(zoom()) * 100, size > 40 ? 0 : 1) + ' % della larghezza inquadrata. Strada percorsa: ' + num(st.d, 0) + ' m.');
    }
  });
  const go = () => { st.d = 0; st.on = true; S.render(); };
  seg('[data-path]', b => { st.path = b.dataset.path; go(); });
  $('b-park').addEventListener('click', go);
}

/* ---------- 3. Position, displacement, distance travelled ----------
   A 14 m street; p = place on the street (m from the left end), always the same whatever the axis.
   Position on the axis: s = ±(p − origin). Each time the person turns back a new stretch is added to "legs". */
{
  const LEN = 14;
  const st = { p: 4, start: 4, o: 0, flip: false, legs: [[4, 4]], dist: 0, v: 0, idle: 0, grab: null };
  const say = readout('ro-disp');
  const origin = slider('r-disp', v => num(v, 0) + ' m dal lampione', () => { st.o = origin(); S.render(); });
  const s = p => (p - st.o) * (st.flip ? -1 : 1);
  const scale = W => ({ x0: 34, ppm: (W - 68) / LEN });
  const sgn = (x, d) => (x > 0 ? '+' : '') + num(x, d);
  const S = Lab.create($('fig-disp'), {
    down(S, q) {
      const { x0, ppm } = scale(S.W);
      if (q.y < 150) st.grab = 'person';
      else if (q.y < 200 && Math.abs(q.x - x0 - st.o * ppm) < 24) st.grab = 'origin';
      else return false;
      this.move(S, q);
    },
    move(S, q) {
      const { x0, ppm } = scale(S.W), p = clamp((q.x - x0) / ppm, 0, LEN);
      if (st.grab === 'origin') { setSlider('r-disp', Math.round(p)); return; }
      const d = p - st.p, leg = st.legs[st.legs.length - 1];
      if (Math.abs(d) < 0.02) return;
      if ((leg[1] - leg[0]) * d < 0) st.legs.push([st.p, p]); else leg[1] = p;   // turned back: new stretch
      st.p = p; st.dist += Math.abs(d); st.v = d; st.idle = 0;
    },
    hover: (S, q) => { const { x0, ppm } = scale(S.W); return q.y < 150 || q.y < 200 && Math.abs(q.x - x0 - st.o * ppm) < 24; },
    step(S, dt) { st.idle += dt; if (st.idle > 0.15) st.v = st.v < 0 ? -1e-3 : 0; },   // standing still, facing the same way
    draw({ W, H }, c) {
      const { x0, ppm } = scale(W), X = p => x0 + p * ppm, y = 142, K = KD(), strip = 200, h = Math.max(62, 1.7 * ppm);
      Drawings.landscape(c, W, strip, y, -x0 / ppm, ppm);
      Scenery.outdoors(c, W, y, [['tree', 0.52, 0.4], ['cottage', 0.84, 0.36]]);
      c.strokeStyle = K.rubber; c.lineWidth = 4; c.beginPath(); c.moveTo(X(0), y); c.lineTo(X(0), y - 100); c.stroke();   // lamp post
      c.fillStyle = K.paint; c.beginPath(); c.arc(X(0), y - 104, 8, 0, TAU); c.fill();
      ruler(c, X, y + 25, 0, LEN, W < 480 ? 2 : 1, 's (m)', s);
      c.fillStyle = K.hot; c.beginPath(); c.moveTo(X(st.o), y + 20); c.lineTo(X(st.o) - 8, y + 6); c.lineTo(X(st.o) + 8, y + 6); c.closePath(); c.fill();
      People.faded(c, X(st.start), y, h, { ...ANNA, pose: 'standing' }, 0.4);
      walker(c, X(st.p), y, h, ANNA, Math.abs(st.v) > 0.005 ? Math.sign(st.v) : 0, st.dist * ppm);
      // below the street: the displacement as one arrow, the distance travelled as a thread folded at each turn
      c.save(); c.strokeStyle = alpha(C.muted, 0.6); c.setLineDash([4, 5]); c.lineWidth = 1.2; c.beginPath();
      for (const p of [st.start, st.p]) { c.moveTo(X(p), strip); c.lineTo(X(p), H - 12); }
      c.stroke(); c.restore();
      lab(c, 'spostamento', W / 2, strip + 16, 'center');
      const ds = s(st.p) - s(st.start);
      if (Math.abs(X(st.p) - X(st.start)) > 3) arrow(c, X(st.start), strip + 37, X(st.p), strip + 37, C.ink, { width: 4 });
      else { c.fillStyle = C.ink; c.beginPath(); c.arc(X(st.p), strip + 37, 4, 0, TAU); c.fill(); }
      const y1 = strip + 82, gap = Math.min(11, (H - 14 - y1) / Math.max(1, st.legs.length - 1));
      lab(c, 'strada percorsa', W / 2, strip + 64, 'center');
      c.strokeStyle = K.fabric; c.lineWidth = 3.5; c.lineJoin = c.lineCap = 'round'; c.beginPath();
      st.legs.forEach((l, i) => { c.lineTo(X(l[0]), y1 + i * gap); c.lineTo(X(l[1]), y1 + i * gap); });
      c.stroke();
      say('s₁ = ' + num(s(st.start), 1) + ' m · s₂ = ' + num(s(st.p), 1) + ' m · Δs = s₂ − s₁ = ' + sgn(ds, 1) + ' m · strada percorsa: ' + num(st.dist, 1) + ' m');
    }
  });
  $('b-disp').addEventListener('click', () => { st.start = st.p; st.legs = [[st.p, st.p]]; st.dist = 0; S.render(); });
  $('c-disp').addEventListener('change', e => { st.flip = e.target.checked; S.render(); });
}

/* ---------- 4. One second of road ----------
   Distance covered in t seconds at constant speed: d = v t. The view of the road widens with d;
   the bars below have a fixed scale instead, so the speeds can be compared. */
{
  const CAR = 4.2;                                                    // length of a car (m)
  const REF = [[5, 'a piedi'], [20, 'in bici'], [50, 'in città'], [90, 'fuori città'], [130, 'in autostrada']];
  const st = { t: 0, on: false };
  const say = readout('ro-second');
  const redraw = () => { st.t = 0; st.on = false; S.render(); };
  const v = slider('r-sv', x => num(x, 0) + ' km/h', redraw), T = slider('r-st', x => num(x, 1) + ' s', redraw);
  const S = Lab.create($('fig-second'), {
    step(S, dt) { if (st.on) { st.t += dt; if (st.t >= T()) { st.t = T(); st.on = false; } } },
    draw({ W, H }, c) {
      const d = v() / 3.6 * T(), y = 150, strip = 200, K = KD();
      const ppm = W / (Math.max(4, d) * 1.15 + CAR + 1.5), cam = -(CAR + 0.7), X = s => (s - cam) * ppm;
      Drawings.landscape(c, W, strip, y, cam, ppm, { ground: 'road' });
      Scenery.outdoors(c, W, y, [['tree', 0.36, 0.36], ['house', 0.55, 0.3], ['cypress', 0.93, 0.36]]);
      c.fillStyle = K.paint; c.fillRect(X(0), y, d * ppm, 9);
      const end = X(0) + d * ppm, L = CAR * ppm, at = v() / 3.6 * st.t;
      ruler(c, X, y + 27, 0, Math.max(4, d), Graphs.niceStep(Math.max(4, d), W < 480 ? 4 : 7));
      c.save(); c.globalAlpha = 0.3; Drawings.car(c, X(0), y, L, 'fabric'); c.restore();   // where the car was at t = 0
      Drawings.car(c, X(at), y, L, 'fabric', at / 0.36);
      c.strokeStyle = C.ink; c.lineWidth = 1.5; c.setLineDash([5, 4]); c.beginPath();
      c.moveTo(X(0), y); c.lineTo(X(0), 28); c.moveTo(end, y); c.lineTo(end, 28); c.stroke(); c.setLineDash([]);
      lab(c, num(d, 1) + ' m in ' + num(T(), 1) + ' s', (X(0) + end) / 2, 22, 'center', C.ink, BIG);
      // bars with a fixed scale: 130 km/h for 3 s = 108 m
      const rows = [[v(), 'la tua scelta'], ...REF], x0 = W < 480 ? 150 : 190, k = (W - x0 - 66) / (130 / 3.6 * 3), dy = (H - strip - 20) / rows.length;
      rows.forEach(([q, name], i) => {
        const yy = strip + 16 + (i + 0.5) * dy, len = q / 3.6 * T();
        lab(c, name + ', ' + num(q, 0) + ' km/h', x0 - 10, yy, 'right', i ? C.muted : C.ink, W < 480 ? SMALL : UIF);
        c.fillStyle = i ? alpha(C.obj, 0.35) : K.paint; c.fillRect(x0, yy - dy * 0.3, Math.max(2, len * k), dy * 0.6);
        lab(c, num(len, len < 10 ? 1 : 0) + ' m', x0 + len * k + 7, yy, 'left', C.ink, SMALL);
      });
      say(num(v(), 0) + ' km/h = ' + num(v(), 0) + ' : 3,6 m/s = ' + num(v() / 3.6, 1) + ' m/s. In ' + num(T(), 1) + ' s la strada percorsa è ' + num(d, 1) + ' m' + (d > 2 * CAR ? ', come ' + num(d / CAR, 0) + ' auto in fila.' : '.'));
    }
  });
  $('b-second').addEventListener('click', () => { st.t = 0; st.on = true; });
}

/* ---------- 5. The misleading average ----------
   Up and down the same 3 km slope at speeds v1 and v2. Whole trip: v = 2 L / (L/v1 + L/v2), closer to the lower speed
   because more time is spent at it. For comparison, the same total time split in half gives (v1 + v2)/2.
   The animation lasts RUN seconds and is uniform in time, so the climb takes its true share of it. */
{
  const L = 3, RUN = 7;
  const st = { u: 0, on: false, done: false };
  const say = readout('ro-mean');
  const reset = () => { st.u = 0; st.on = st.done = false; S.render(); };
  const kmh = x => num(x, 0) + ' km/h';
  const v1 = slider('r-m1', kmh, reset), v2 = slider('r-m2', kmh, reset), guess = slider('r-mg', kmh, reset);
  const S = Lab.create($('fig-mean'), {
    step(S, dt) { if (st.on) { st.u += dt / RUN; if (st.u >= 1) { st.u = 1; st.on = false; st.done = true; } } },
    draw({ W, H }, c) {
      const K = KD(), hs = 232, t1 = L / v1(), t2 = L / v2(), tt = t1 + t2, t = st.u * tt, mean = 2 * L / tt;
      // the slope: straight road from (xa, ya) up to (xb, yb)
      const xa = 50, ya = 196, xb = W - 52, yb = 104, slope = Math.atan2(yb - ya, xb - xa);
      Drawings.landscape(c, W, hs, ya, 0, 60, { ground: 'lawn' });
      c.fillStyle = K.meadow; c.beginPath(); c.moveTo(xa, ya); c.lineTo(xb, yb); c.lineTo(W, yb); c.lineTo(W, hs); c.lineTo(0, hs); c.lineTo(0, ya); c.fill();
      c.strokeStyle = K.asphalt; c.lineWidth = 7; c.lineJoin = 'round'; c.beginPath(); c.moveTo(0, ya + 3); c.lineTo(xa, ya + 3); c.lineTo(xb, yb + 3); c.lineTo(W, yb + 3); c.stroke();
      const up = t < t1 || st.u === 0, f = up ? t / t1 : 1 - (t - t1) / t2, Lb = Math.min(76, W * 0.17);
      c.save(); c.translate(mix(xa, xb, f), mix(ya, yb, f)); c.rotate(slope);
      if (!up) c.scale(-1, 1);
      const run = (up ? f : 2 - f) * (xb - xa);
      cyclist(c, 0, 0, Lb, run / (0.19 * Lb), ANNA);
      if (st.on) arrow(c, Lb * 0.55, -Lb * 0.5, Lb * 0.55 + (up ? v1() : v2()) * 1.7, -Lb * 0.5, C.v, { width: 4 });
      c.restore();
      lab(c, 'lunga ' + L + ' km', mix(xa, xb, 0.62), mix(ya, yb, 0.62) + 26, 'center', C.ink);
      lab(c, 'tempo trascorso: ' + num(t * 60, 0) + ' min', 14, 20, 'left', C.ink);
      // time bars: how long each speed lasts. Above, this trip; below, the same total time split in half
      const x0 = 16, w = W - 32, bar = (y, title, parts, shown) => {
        lab(c, title, x0, y - 13, 'left', C.ink);
        let x = x0;
        parts.forEach(([d, col, q]) => {
          const full = d / tt * w, now = clamp(shown - (x - x0) / w * tt, 0, d) / tt * w;
          c.fillStyle = alpha(C.obj, 0.12); c.fillRect(x, y, full - 1, 30);
          c.fillStyle = col; c.fillRect(x, y, Math.max(0, now - 1), 30);
          if (now > 74) text(c, num(d * 60, 0) + ' min a ' + num(q, 0) + (now > 110 ? ' km/h' : ''), x + full / 2, y + 15, { align: 'center', font: now > 110 ? UIF : SMALL });
          x += full;
        });
      };
      bar(hs + 32, 'Stessa strada in salita e in discesa', [[t1, K.fabric, v1()], [t2, K.paint, v2()]], t);
      bar(hs + 96, 'Per confronto: stesso tempo alle due velocità', [[tt / 2, K.fabric, v1()], [tt / 2, K.paint, v2()]], st.done ? tt : 0);
      // scale of the average speeds: the prediction and, at the end, the results
      const lo = 0, hi = 50, X = q => 30 + (q - lo) / (hi - lo) * (W - 60), y = H - 36;
      ruler(c, X, y, lo, hi, 10, 'velocità media (km/h)');
      const mark = (q, s, col, dy) => { c.fillStyle = col; c.beginPath(); c.moveTo(X(q), y - 3); c.lineTo(X(q) - 6, y - 15); c.lineTo(X(q) + 6, y - 15); c.closePath(); c.fill(); lab(c, s, clamp(X(q), 60, W - 60), y - 24 - dy, 'center', C.ink, SMALL); };
      mark(guess(), 'previsione', C.muted, 0);
      if (st.done) { mark(mean, 'media vera: ' + num(mean, 1), K.hot, 16); }
      say(st.done ? 'Velocità media = ' + 2 * L + ' km / ' + num(tt * 60, 0) + ' min = ' + num(mean, 1) + ' km/h (la tua previsione: ' + kmh(guess()) + '). Con tempi uguali sarebbe ' + num((v1() + v2()) / 2, 1) + ' km/h.'
        : 'Quale sarà la velocità media dell’intero percorso? Scegli la previsione, poi parti.');
    }
  });
  $('b-mean').addEventListener('click', () => { reset(); st.on = true; });
}

/* ---------- 6. From the motion to the graph ----------
   A walk of 8 s, with a silhouette left every second. The slider then turns the picture into the graph:
   first half, the street turns upright around its origin; second half, each silhouette slides right to its own time. */
{
  const T = 8, WALK = [[0, 0], [1, 2], [2, 4], [3, 6], [4, 7], [5, 7], [6, 7], [7, 5], [8, 3]];
  const st = { t: 0, on: false, path: 0 };
  const say = readout('ro-build');
  const turn = slider('r-build', v => num(v, 0) + ' %', () => { if (turn() > 0) { st.t = T; st.on = false; } S.render(); });
  const S = Lab.create($('fig-build'), {
    step(S, dt) {
      if (!st.on) return;
      const old = along(WALK, st.t);
      st.t = Math.min(T, st.t + dt); st.path += Math.abs(along(WALK, st.t) - old);
      if (st.t >= T) st.on = false;
    },
    draw({ W, H }, c) {
      const x0 = 46, y0 = H - 52, long = Math.min(W - 80, H - 100), k = long / 8;        // street 8 m long, k px per metre
      const a = smooth(turn() / 50) * Math.PI / 2, b = smooth((turn() - 50) / 50);      // rotation of the street, slide along the times
      const kt = (W - 80) / T, sky = 1 - a / (Math.PI / 2);
      if (sky > 0) { c.save(); c.globalAlpha = sky; Drawings.landscape(c, W, H, y0, -x0 / k, k); Scenery.outdoors(c, W, y0, [['tree', 0.8, 0.2], ['house', 0.91, 0.15, { wide: true }]]); c.restore(); }
      if (b > 0) {                                                    // grid and time axis appear while the silhouettes slide
        c.save(); c.globalAlpha = clamp(b * 5 - 1, 0, 1); Graphs.axes(c, x0, y0 - long, W - 80, long, { xmax: T, ymax: 8, xs: 1, ys: 1 }); c.restore();
      }
      const P = s => [x0 + s * k * Math.cos(a), y0 - s * k * Math.sin(a)];
      if (b < 0.2) {                                                  // the street with its ruler
        c.save(); c.globalAlpha = 1 - 5 * b; c.strokeStyle = c.fillStyle = C.ink; c.lineWidth = 2;
        const [ex, ey] = P(8.35); c.beginPath(); c.moveTo(x0, y0); c.lineTo(ex, ey); c.stroke();
        for (let s = 0; s <= 8; s++) { const [x, y] = P(s); c.beginPath(); c.arc(x, y, 2.5, 0, TAU); c.fill(); lab(c, String(s), x - 17 * Math.sin(a), y + 17 * Math.cos(a), 'center', C.ink, SMALL); }
        const [nx, ny] = P(8.4); lab(c, 's (m)', nx - 4 * Math.sin(a), ny - 12, a > 0.7 ? 'left' : 'right', C.ink);
        c.restore();
      }
      const h = mix(1.7 * k, Math.min(40, 1.1 * k), smooth(turn() / 50)), spot = i => { const [x, y] = P(WALK[i][1]); return [x + i * kt * b, y]; };
      const seen = Math.floor(st.t + 1e-6);
      if (b > 0.98) { c.strokeStyle = KD().fabric; c.lineWidth = 3; c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i <= T; i++) c.lineTo(...spot(i)); c.stroke(); }
      for (let i = 0; i <= seen; i++) {
        const [x, y] = spot(i);
        People.faded(c, x, y, h, { ...ANNA, pose: WALK[Math.min(i + 1, T)][1] === WALK[i][1] ? 'standing' : 'walking', ph: 0.9, dir: i >= 6 ? -1 : 1 }, 0.55);
        c.fillStyle = KD().fabric; c.beginPath(); c.arc(x, y, 5, 0, TAU); c.fill();
      }
      // times next to the silhouettes: at 7 m three of them overlap until they slide to their own time
      if (a < 0.12) {
        const at = {};
        for (let i = 0; i <= seen; i++) (at[WALK[i][1]] = at[WALK[i][1]] || []).push(i);
        for (const s in at) { const [x, y] = P(+s); lab(c, at[s].join(', ') + ' s', x, y - h - 14, 'center', C.ink, SMALL); }
      }
      if (st.t < T) {
        const s = along(WALK, st.t), v = st.on ? along(WALK, st.t + 0.01) - s : 0;
        walker(c, P(s)[0], y0, h, ANNA, v * 100, st.path * k);
      }
      const row = i => 't = ' + i + ' s, s = ' + WALK[i][1] + ' m';
      say(st.t < T ? row(seen) : turn() === 0 ? 'Otto secondi, nove posizioni. Ora muovi il cursore per costruire il grafico.'
        : turn() < 55 ? 'La strada diventa l’asse verticale: le posizioni non cambiano.' : turn() < 100 ? 'Ogni sagoma scorre fino al proprio istante.' : 'Ogni punto dice dove si trovava la persona in quell’istante: per esempio ' + row(3) + '.');
    }
  });
  $('b-build').addEventListener('click', () => { setSlider('r-build', 0); st.t = 0; st.path = 0; st.on = true; });
}

/* ---------- 7. Draw the journey ----------
   Six draggable vertices make a broken position-time line; the person performs the motion. In each stretch the velocity
   is constant, v = Δs/Δt. The challenges are checked on the list of the stretches. */
{
  const T = 12, FAST = 10;                                            // FAST: a sprinter's speed (m/s)
  const st = { P: [[0, 1], [3, 7], [6, 7], [8, 3], [10, 4], [12, 4]], t: null, on: false, path: 0, grab: -1, sel: 0, task: -1 };
  const say = readout('ro-trip');
  const legs = () => st.P.slice(1).map((q, i) => { const p = st.P[i], dt = q[0] - p[0], ds = q[1] - p[1]; return { p, q, dt, ds, v: ds / dt }; });
  // runs of consecutive stretches with the same direction (−1, 0, +1): {dir, dt, ds}
  const runs = () => legs().reduce((R, l) => {
    const dir = Math.sign(l.ds), last = R[R.length - 1];
    if (last && last.dir === dir) { last.dt += l.dt; last.ds += l.ds; } else R.push({ dir, dt: l.dt, ds: l.ds });
    return R;
  }, []);
  const TASKS = [
    ['Allontanati dall’origine, fermati almeno 3 s, poi torna alla posizione di partenza più in fretta che all’andata.', () => {
      const [a, b, c, ...more] = runs().slice(runs()[0].dir ? 0 : 1);  // an initial pause does not matter
      return !!c && a.dir > 0 && !b.dir && b.dt >= 3 && c.dir < 0 && Math.abs(a.ds + c.ds) < 0.01 && Math.abs(c.ds / c.dt) > a.ds / a.dt && more.every(r => !r.dir);
    }],
    ['Parti da 8 m e raggiungi l’origine senza mai fermarti e senza mai tornare indietro.', () => st.P[0][1] === 8 && st.P[5][1] === 0 && legs().every(l => l.ds < 0)],
    ['Cammina sempre nello stesso verso, un tratto dopo l’altro sempre più svelto.', () => legs().every((l, i, A) => l.ds && Math.sign(l.ds) === Math.sign(A[0].ds) && (!i || Math.abs(l.v) > Math.abs(A[i - 1].v)))]
  ];
  const plot = (S, c) => Graphs.axes(c, 46, STREET + 34, S.W - 72, S.H - STREET - 78, { xmax: T, ymax: 10, xs: S.W < 480 ? 2 : 1, ys: 2 });
  let G;                                                               // the graph of the last drawing, used to convert the pointer
  const near = p => st.P.findIndex(q => Math.hypot(G.X(q[0]) - p.x, G.Y(q[1]) - p.y) < 24);
  const S = Lab.create($('fig-trip'), {
    down(S, p) { st.grab = near(p); if (st.grab < 0) return false; st.on = false; st.t = null; st.sel = Math.max(0, st.grab - 1); },
    move(S, p) {                                                       // half-unit steps; the order of the times is kept, at least 0.5 s apart
      const i = st.grab, half = x => Math.round(x * 2) / 2;
      const t = i === 0 ? 0 : i === 5 ? T : clamp(half(G.t(p.x)), st.P[i - 1][0] + 0.5, st.P[i + 1][0] - 0.5);
      st.P[i] = [t, clamp(half(G.s(p.y)), 0, 10)];
    },
    hover: (S, p) => near(p) >= 0,
    step(S, dt) {
      if (!st.on) return;
      const old = along(st.P, st.t);
      st.t = Math.min(T, st.t + dt); st.path += Math.abs(along(st.P, st.t) - old);
      if (st.t >= T) st.on = false;
    },
    draw(S, c) {
      const { X, ppm, y } = street(c, S.W), t = st.t === null ? 0 : st.t, A = legs(), K = KD();
      const i = st.t === null ? st.sel : Math.max(0, A.findIndex(l => t <= l.q[0] + 1e-9)), now = A[i], s = along(st.P, t);
      const v = st.on ? now.v : 0;
      walker(c, X(s), y, 1.7 * ppm, ANNA, v, st.path * ppm);
      if (Math.abs(v) > 0.05) arrow(c, X(s), y - 1.7 * ppm - 14, X(s) + v * 22, y - 1.7 * ppm - 14, C.v, { width: 4.5 });
      G = plot(S, c);
      G.line([now.p, now.q], alpha(K.fabric, 0.3), { w: 13 });
      G.line(st.P, K.fabric, { w: 3.5 });
      A.forEach(l => { if (G.X(l.q[0]) - G.X(l.p[0]) > 30) lab(c, num(l.v, 1), G.X((l.p[0] + l.q[0]) / 2), G.Y((l.p[1] + l.q[1]) / 2) - 15, 'center', C.v, SMALL); });
      st.P.forEach(p => G.handle(p[0], p[1], K.fabric));
      if (st.t !== null) { G.guides(t, s); G.dot(t, s, C.ink, 6); }
      const ok = st.task >= 0 && TASKS[st.task][1]();
      $('p-trip').textContent = st.task < 0 ? '' : 'Sfida: ' + TASKS[st.task][0] + (ok ? ' Riuscita!' : '');
      say('Tratto da ' + num(now.p[0], 1) + ' s a ' + num(now.q[0], 1) + ' s: Δs = ' + num(now.ds, 1) + ' m, Δt = ' + num(now.dt, 1) + ' s, v = Δs/Δt = ' + num(now.v, 2) + ' m/s' +
        (Math.abs(now.v) > FAST ? '. Più svelto di un velocista!' : now.v === 0 ? ': la persona è ferma.' : now.v < 0 ? ': verso l’origine.' : '.'));
    }
  });
  $('b-trip').addEventListener('click', () => { st.t = 0; st.path = 0; st.on = true; });
  $('b-trip-task').addEventListener('click', () => { st.task = (st.task + 1) % TASKS.length; S.render(); });
}

/* ---------- 8. The average-speed check ----------
   6 km of motorway between two gantries, in three stretches of 2 km. The speed changes gradually (over 0.3 km) between stretches;
   if asked, the driver slows to 110 km/h near the gantries. Time from x = 0: integral of dx / v, summed on small steps.
   The gantries know only the two times, so only the average: 6 km / time. */
{
  const L = 6, N = 600, LIMIT = 130, RUN = 9;                         // km, steps, km/h, duration of the animation (s)
  const st = { u: 0, on: false, brake: false, time: [] };
  const say = readout('ro-tutor');
  const kmh = x => num(x, 0) + ' km/h';
  const v = [1, 2, 3].map(i => slider('r-t' + i, kmh, () => reset()));
  const speed = x => {
    let q = mix(v[0](), v[1](), smooth((x - 1.85) / 0.3)); q = mix(q, v[2](), smooth((x - 3.85) / 0.3));
    if (st.brake) q = mix(Math.min(q, 110), q, smooth((Math.min(x, L - x) - 0.1) / 0.3));
    return q;
  };
  function reset() {
    st.u = 0; st.on = false; st.time = [0];
    for (let i = 1; i <= N; i++) st.time.push(st.time[i - 1] + L / N / speed((i - 0.5) * L / N));   // hours
    S.render();
  }
  const S = Lab.create($('fig-tutor'), {
    step(S, dt) { if (st.on) { st.u += dt / RUN; if (st.u >= 1) { st.u = 1; st.on = false; } } },
    draw({ W, H }, c) {
      const y = 140, strip = 192, K = KD(), Lc = Math.min(74, W * 0.14), xa = Lc + 14, xb = W - 26, X = x => mix(xa, xb, x / L);
      const total = st.time[N] || 1, t = st.u * total;
      let i = st.time.findIndex(q => q >= t); if (i < 1) i = 1;
      const x = st.u === 0 ? 0 : (i - 1 + (t - st.time[i - 1]) / (st.time[i] - st.time[i - 1])) * L / N;
      Drawings.landscape(c, W, strip, y, 0, 30, { ground: 'road' });
      Scenery.outdoors(c, W, y, [['windTurbine', 0.42, 0.5], ['windTurbine', 0.5, 0.4], ['tree', 0.72, 0.3]]);
      [0, 1, 2].forEach(j => {
        c.fillStyle = [K.fabric, K.paint, K.fabric][j]; c.fillRect(X(2 * j), y + 14, X(2 * j + 2) - X(2 * j), 5);
        lab(c, 'tratto ' + (j + 1), X(2 * j + 1), y + 34, 'center', C.ink, SMALL);
      });
      Drawings.gantry(c, xa + 5, y, 92); Drawings.gantry(c, xb + 5, y, 92);
      Drawings.car(c, X(x), y + 3, Lc, 'fabric', X(x) / (0.085 * Lc));
      // dials: speed now and average since the first gantry
      const r = Math.min(78, W * 0.2), yd = strip + 20 + r, now = speed(x), mean = t > 0 ? x / t : now;
      [[W * 0.27, now, 'tachimetro'], [W * 0.73, mean, 'media dal 1° portale']].forEach(([xd, q, name]) => {
        Drawings.speedometer(c, xd, yd, r, q, 200, 40, LIMIT);
        lab(c, num(q, 0) + ' km/h', xd, yd + r + 16, 'center', C.ink, BIG); lab(c, name, xd, yd + r + 36, 'center');
      });
      const top = Math.max(v[0](), v[1](), v[2]());
      say(st.u < 1 ? 'Limite: 130 km/h. Tra i due portali ci sono 6 km.'
        : 'Tempo tra i portali: ' + num(total * 3600, 0) + ' s. Velocità media: ' + num(L / total, 1) + ' km/h, ' + (L / total > LIMIT ? 'oltre il limite: il sistema se ne accorge.'
          : top > LIMIT ? 'sotto il limite: il sistema non vede che a tratti andavi a ' + kmh(top) + '.' : 'sotto il limite.'));
    }
  });
  $('c-tutor').addEventListener('change', e => { st.brake = e.target.checked; reset(); });
  $('b-tutor').addEventListener('click', () => { reset(); st.on = true; });
  reset();
}

/* ---------- 9. The lens on the graph ----------
   Bicycle that starts and stops: s(t) = D (3u² − 2u³) with u = t/T, so v(t) = 6 D u (1 − u) / T.
   Secant through t and t + Δt: its slope is the average velocity; as Δt shrinks it turns into the tangent.
   The lens magnifies the surroundings of P by the same factor along both axes, so slopes stay the same. */
{
  const T = 10, D = 50, f = t => D * (t / T) ** 2 * (3 - 2 * t / T), vel = t => 6 * D * t / T * (1 - t / T) / T;
  const st = { box: null };
  const say = readout('ro-lens');
  // the slider is in equal ratios: 0 → 4 s, 100 → 0.04 s
  const gap = u => 4 * 0.01 ** (u / 100), sec = x => num(x, x < 0.1 ? 3 : x < 1 ? 2 : 1) + ' s';
  const at = slider('r-lt', x => num(x, 1) + ' s', () => S.render()), du = slider('r-ld', u => sec(gap(u)), () => S.render());
  const S = Lab.create($('fig-lens'), {
    down(S, p) { if (!st.G || p.x > st.x1 || p.y > st.y1) return false; this.move(S, p); },
    move(S, p) { setSlider('r-lt', clamp(st.G.t(p.x), 1, 6)); },
    draw({ W, H }, c) {
      const wide = W > 560, K = KD(), R = wide ? Math.min(125, W * 0.18) : 88;
      const w = wide ? W - 2 * R - 98 : W - 72, h = wide ? H - 82 : H - 2 * R - 150;
      const G = st.G = Graphs.axes(c, 46, 34, w, h, { xmax: T, ymax: D, ys: 10 });
      st.x1 = 46 + w + 10; st.y1 = 34 + h + 10;
      const t = at(), d = gap(du()), s = f(t), s2 = f(t + d), mean = (s2 - s) / d, v = vel(t);
      G.fn(f, 0, T, K.fabric, { w: 3.5 });
      G.line([[0, s - v * t], [T, s + v * (T - t)]], C.v, { w: 2.5 });
      G.line([[0, s - mean * t], [T, s + mean * (T - t)]], C.ink, { w: 1.8, dash: [7, 5] });
      if (d > 0.5) G.steps(t, s, t + d, s2);
      G.dot(t + d, s2, C.ink, 5); G.handle(t, s, C.ink);
      // lens: centred at (cx, cy), zoom z chosen so that the second point falls near its edge
      const cx = wide ? W - R - 18 : W / 2 , cy = wide ? 34 + R : H - R - 44;
      const kx = G.X(1) - G.X(0), ky = G.Y(0) - G.Y(1), z = Math.max(1.4, 0.72 * R / Math.hypot(d * kx, (s2 - s) * ky));
      const X = q => cx + (q - t) * kx * z, Y = q => cy - (q - s) * ky * z, m = R / (kx * z);
      const rs = clamp(R / z, 4, 40);                                  // the magnified area, on the graph
      c.strokeStyle = C.muted; c.lineWidth = 1.5; c.beginPath(); c.arc(G.X(t), G.Y(s), Math.max(14, rs), 0, TAU); c.stroke();
      c.save(); c.beginPath(); c.arc(cx, cy, R, 0, TAU); c.fillStyle = C.paper; c.fill(); c.clip();
      const line = (g, col, lw, dash = []) => { c.strokeStyle = col; c.lineWidth = lw; c.setLineDash(dash); c.beginPath(); for (let i = -20; i <= 20; i++) { const q = t + m * i / 20; c.lineTo(X(q), Y(g(q))); } c.stroke(); };
      line(f, K.fabric, 7); line(q => s + v * (q - t), C.v, 2.5); line(q => s + mean * (q - t), C.ink, 1.8, [7, 5]);
      c.setLineDash([]);
      for (const [q, p] of [[t, s], [t + d, s2]]) { c.fillStyle = C.ink; c.beginPath(); c.arc(X(q), Y(p), 6, 0, TAU); c.fill(); }
      c.restore();
      c.strokeStyle = K.metal; c.lineWidth = 6; c.beginPath(); c.arc(cx, cy, R, 0, TAU); c.stroke();
      const ty = cy + R + 20;
      lab(c, 'ingrandimento × ' + num(z, z < 10 ? 1 : 0), cx, ty, 'center');
      if (wide) {
        lab(c, '╌  media in Δt: ' + num(mean, 2) + ' m/s', cx, ty + 34, 'center', C.ink); lab(c, '—  istantanea: ' + num(v, 2) + ' m/s', cx, ty + 56, 'center', C.v);
      }
      say('Tra t = ' + num(t, 1) + ' s e ' + sec(gap(du())) + ' dopo: Δs = ' + num(s2 - s, d < 1 ? 3 : 1) + ' m, velocità media Δs/Δt = ' + num(mean, 2) + ' m/s. Velocità istantanea: ' + num(v, 2) + ' m/s.');
    }
  });
}

/* ---------- 10. The equation of motion ----------
   Cart on a frictionless rail: s = s0 + v t for T seconds. Position-time and velocity-time graphs are drawn together;
   the area of the rectangle v × t is the displacement s − s0 (negative below the axis). */
{
  const T = 5, SM = 10;
  const st = { t: 0, on: false };
  const say = readout('ro-law');
  const reset = () => { st.t = 0; st.on = false; S.render(); };
  const s0 = slider('r-l0', x => num(x, 1) + ' m', reset), v = slider('r-lv', x => num(x, 1) + ' m/s', reset);
  const S = Lab.create($('fig-law'), {
    step(S, dt) { if (st.on) { st.t += dt; if (st.t >= T) { st.t = T; st.on = false; } } },
    draw({ W, H }, c) {
      const y = 96, strip = 142, ppm = (W - 90) / (2 * SM), X = s => W / 2 + s * ppm, t = st.t, s = s0() + v() * t, K = KD();
      Drawings.room(c, W, strip, y, -W / 2 / ppm, ppm);
      c.fillStyle = K.metal; c.fillRect(0, y - 4, W, 4);               // rail
      ruler(c, X, y + 21, -SM, SM, W < 480 ? 5 : 2);
      flag(c, X(s0()), y - 4, 62, K.hot);
      const w = Math.min(64, 0.1 * W), top = Drawings.cart(c, X(s), y - 4, w, 16, s * ppm / 6);
      c.strokeStyle = C.ink; c.lineWidth = 2; c.beginPath(); c.moveTo(X(s), top); c.lineTo(X(s), top - 9); c.stroke();   // pointer: the point of the cart that marks s
      if (v()) arrow(c, X(s), top - 13, X(s) + v() * 50, top - 13, C.v, { width: 4.5 });
      // the two graphs: side by side, or one above the other on narrow screens
      const wide = W > 560, gw = wide ? W / 2 - 72 : W - 76, gh = wide ? H - strip - 80 : (H - strip - 150) / 2;
      const A = Graphs.axes(c, 50, strip + 34, gw, gh, { xmax: T, ymin: -SM, ymax: SM, xs: 1, ys: 5 });
      const B = Graphs.axes(c, wide ? W / 2 + 46 : 50, wide ? strip + 34 : strip + 112 + gh, gw, gh, { xmax: T, ymin: -1.5, ymax: 1.5, xs: 1, ys: 0.5, yl: 'v (m/s)' });
      A.line([[0, s0()], [T, s0() + v() * T]], alpha(K.fabric, 0.35), { w: 2.5 });
      A.line([[0, s0()], [t, s]], K.fabric, { w: 4 });
      if (t > 0.3) A.steps(0, s0(), t, s, ['t', 's − s₀']);
      A.dot(0, s0(), K.hot, 5); A.dot(t, s, K.fabric, 6);
      B.area([[0, v()], [t, v()]], C.v);
      B.line([[0, v()], [T, v()]], alpha(C.v, 0.35), { w: 2.5 }); B.line([[0, v()], [t, v()]], C.v, { w: 4 });
      if (t > 1.2 && Math.abs(B.Y(v()) - B.Y(0)) > 18) lab(c, num(v() * t, 1) + ' m', B.X(t / 2), (B.Y(v()) + B.Y(0)) / 2, 'center', C.ink);
      say('s = s₀ + v t = ' + num(s0(), 1) + ' m ' + (v() < 0 ? '− ' : '+ ') + num(Math.abs(v()), 1) + ' m/s · ' + num(t, 1) + ' s = ' + num(s, 1) + ' m');
    }
  });
  $('b-law').addEventListener('click', () => { st.t = 0; st.on = true; });
}

/* ---------- 11. Meetings and chases ----------
   Two people on a 20 m street: sA = vA t, sB = s0 + vB t. They meet when sA = sB, at t = s0 / (vA − vB), if vA > vB.
   The reader plants a flag where they expect the meeting; the two lines are revealed only during the run, twice as fast as real time. */
{
  const LEN = 20, T = 20, FAST = 2;
  const st = { t: 0, on: false, end: false, flag: 10 };
  const say = readout('ro-meet');
  const reset = () => { st.t = 0; st.on = st.end = false; S.render(); }, ms = x => num(x, 1) + ' m/s';
  const vA = slider('r-ma', ms, reset), s0 = slider('r-mb0', x => num(x, 0) + ' m', reset), vB = slider('r-mb', ms, reset);
  const tMeet = () => vA() - vB() > 1e-9 ? s0() / (vA() - vB()) : Infinity;
  // time when the run stops: meeting, end of the graph, or someone at the end of the street
  const stop = () => Math.min(tMeet(), T, LEN / vA(), vB() > 1e-9 ? (LEN - s0()) / vB() : vB() < -1e-9 ? -s0() / vB() : Infinity);
  const geo = W => { const x0 = 40, ppm = (W - 72) / LEN; return { X: s => x0 + s * ppm, ppm, x0 }; };
  const S = Lab.create($('fig-meet'), {
    down(S, p) { if (p.y > STREET) return false; if (st.t > 0) reset(); this.move(S, p); },
    move(S, p) { const { x0, ppm } = geo(S.W); st.flag = clamp(Math.round((p.x - x0) / ppm * 2) / 2, 0, LEN); },
    hover: (S, p) => p.y < STREET,
    step(S, dt) { if (st.on) { st.t += dt * FAST; if (st.t >= stop()) { st.t = stop(); st.on = false; st.end = true; } } },
    draw({ W, H }, c) {
      const { X, ppm, x0 } = geo(W), y = 128, K = KD(), t = st.t, a = vA() * t, b = s0() + vB() * t, h = 62;
      Drawings.landscape(c, W, STREET, y, -x0 / ppm, ppm);
      Scenery.outdoors(c, W, y, [['tree', 0.08, 0.42], ['house', 0.72, 0.36], ['tree', 0.82, 0.34]]);
      ruler(c, X, y + 23, 0, LEN, W < 480 ? 5 : 2);
      flag(c, X(st.flag), y, 92, K.hot);
      // near each other they are drawn slightly apart, so that neither hides the other
      const apart = 11 * Math.max(0, 1 - Math.abs(X(b) - X(a)) / 40), path = v => Math.abs(v) * t * ppm, moving = v => st.on ? v : v < 0 ? -1e-3 : 0;
      walker(c, X(b) + apart, y, h, BRUNO, moving(vB()), path(vB())); walker(c, X(a) - apart, y, h, ANNA, moving(vA()), path(vA()));
      if (!st.end) {
        arrow(c, X(a), y - h - 13, X(a) + vA() * 24, y - h - 13, C.v, { width: 4 });
        if (vB()) arrow(c, X(b), y - h - 13, X(b) + vB() * 24, y - h - 13, C.v, { width: 4 });
      }
      const G = Graphs.axes(c, 46, STREET + 34, W - 72, H - STREET - 78, { xmax: T, ymax: LEN, xs: W < 480 ? 5 : 2, ys: 5 });
      G.line([[0, st.flag], [T, st.flag]], K.hot, { w: 1.5, dash: [6, 5] });
      G.line([[0, s0()], [t, b]], K.paint, { w: 4 }); G.line([[0, 0], [t, a]], K.fabric, { w: 4 });
      G.dot(t, b, K.paint, 6); G.dot(t, a, K.fabric, 6);
      const met = st.end && tMeet() <= stop() + 1e-9;
      if (met) { G.guides(t, a, C.ink); G.handle(t, a, C.ink); }
      say(!st.end ? st.on ? 't = ' + num(t, 1) + ' s · A: ' + num(a, 1) + ' m · B: ' + num(b, 1) + ' m' : 'La tua bandierina è a ' + num(st.flag, 1) + ' m. Trascinala, poi fai partire le due persone.'
        : met ? 'Si incontrano a ' + num(a, 1) + ' m dopo ' + num(t, 1) + ' s. La tua bandierina era a ' + num(st.flag, 1) + ' m' + (Math.abs(a - st.flag) <= 0.5 ? ': ottima previsione!' : '.')
          : vA() <= vB() + 1e-9 ? 'A non è più veloce di B: ' + (Math.abs(vA() - vB()) < 1e-9 ? 'le rette sono parallele e non si incontrano mai.' : 'la distanza aumenta e non si incontrano mai.')
            : 'In questo tratto di strada non si incontrano: le rette si taglierebbero più avanti.');
    }
  });
  $('b-meet').addEventListener('click', () => { st.t = 0; st.end = false; st.on = true; });
}
}
