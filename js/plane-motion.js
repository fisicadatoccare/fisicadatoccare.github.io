/* Simulations of the chapter "I moti nel piano" (motion in a plane).
   Each { } block is an independent simulation, bound to a <div class="fig"> in moti-nel-piano.html.
   Shared conventions (the same as in the other chapters):
   - physical quantities are in SI units (m, s); conversion to pixels happens only when drawing;
   - on screen y grows downwards, in the physical world upwards: hence the minus signs;
     the scenes seen from above (dog, race track, record) keep the screen direction, since "up" has no meaning there;
   - st holds the state of the simulation, step() advances it by dt seconds, draw() draws it;
   - objects and people are drawn with Drawings (js/drawings.js) and People (js/people.js);
   - velocities are blue and accelerations purple; positions and displacements use the neutral colour of the text;
   - the chapter is pure kinematics: no forces are drawn or mentioned.
   g = 9.8 m/s² throughout the chapter; air is neglected. */
{
const $ = id => document.getElementById(id);
const { C, arrow, text, alpha } = Lab;
const num = (x, d) => Lab.num(x, d).replace('-', '−');              // with a real minus sign
const UIF = '600 13px "Atkinson Hyperlegible Next", system-ui, sans-serif';
const SMALL = '500 12px "Atkinson Hyperlegible Next", system-ui, sans-serif';
const g = 9.8, TAU = Math.PI * 2, DEG = Math.PI / 180;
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
// set a slider from the code, as if the reader had moved it
function setSlider(id, v) { const el = $(id); el.value = v; el.dispatchEvent(new Event('input')); }

// Readout line below a figure: writes to the page only when the text changes
function readout(id) {
  const el = $(id);
  return s => { if (el.textContent !== s) el.textContent = s; };
}

// Descriptive label in grey, with a halo in the background colour
const lab = (c, s, x, y, align = 'left', col = C.muted, font = UIF) => text(c, s, x, y, { align, color: col, font });

// Dashed line, for projections and references
function dashed(c, x1, y1, x2, y2, col = C.muted, w = 1.5) {
  c.save(); c.strokeStyle = col; c.lineWidth = w; c.setLineDash([6, 5]);
  c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); c.restore();
}
// Curve through the points [[x, y], …] (pixels)
function curve(c, pts, col, w = 2, dash = []) {
  c.save(); c.strokeStyle = col; c.lineWidth = w; c.lineJoin = 'round'; c.lineCap = 'round'; c.setLineDash(dash);
  c.beginPath(); for (const [x, y] of pts) c.lineTo(x, y); c.stroke(); c.restore();
}
function dot(c, x, y, r, col) { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
// White handle: the sign, across the whole site, that a point can be dragged
function handle(c, x, y) {
  c.fillStyle = C.paper; c.strokeStyle = C.ink; c.lineWidth = 2.5;
  c.beginPath(); c.arc(x, y, 8, 0, TAU); c.fill(); c.stroke();
}
const near = (p, x, y, d = 28) => Math.hypot(p.x - x, p.y - y) < d;

/* Cartesian axes with ticks in the rectangle (x, y, w, h). o = {xmin, xmax, ymin, ymax, sx, sy, xl, yl, dx}: ranges, steps of the
   ticks, labels, decimals on x. The horizontal axis is at y = 0 if it is in range. Returns {X, Y}, from values to pixels. */
function axes(c, x, y, w, h, o) {
  const X = v => x + (v - o.xmin) / (o.xmax - o.xmin) * w, Y = v => y + h - (v - o.ymin) / (o.ymax - o.ymin) * h;
  const ticks = (a, b, s) => { const out = []; for (let v = Math.ceil(a / s - 1e-9) * s; v <= b + 1e-9; v += s) out.push(v); return out; };
  c.strokeStyle = C.grid; c.lineWidth = 1; c.beginPath();
  for (const v of ticks(o.xmin, o.xmax, o.sx)) { c.moveTo(X(v), y); c.lineTo(X(v), y + h); }
  for (const v of ticks(o.ymin, o.ymax, o.sy)) { c.moveTo(x, Y(v)); c.lineTo(x + w, Y(v)); }
  c.stroke();
  const y0 = clamp(0, o.ymin, o.ymax);
  c.strokeStyle = C.obj; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x, Y(y0)); c.lineTo(x + w, Y(y0)); c.moveTo(x, y); c.lineTo(x, y + h); c.stroke();
  for (const v of ticks(o.xmin, o.xmax, o.sx)) lab(c, num(v, o.dx || 0), X(v), y + h + 11, 'center', C.muted, SMALL);
  for (const v of ticks(o.ymin, o.ymax, o.sy)) lab(c, num(v, 0), x - 6, Y(v), 'right', C.muted, SMALL);
  lab(c, o.yl, x - 4, y - 13, 'left', C.ink);
  lab(c, o.xl, x + w, y + h + 27, 'right', C.ink);
  return { X, Y };
}

/* ---------- Basketball shot, shared by simulations 1 and 9 ----------
   A player 1.8 m tall shoots from the free-throw line. All positions are in metres from the player's feet.
   The rim (45 cm across, 3.05 m high) is D = 4.2 m from the point where the ball (24 cm across) leaves the hands.
   Flight: free fall. The ball bounces off the backboard, the two sides of the rim and the ground, losing part of its speed;
   a shot counts when the centre of the ball crosses the level of the rim going down, between the two sides. */
const court = (() => {
  const hp = 1.8, r = 0.12, D = 4.2, rimY = 3.05, half = 0.225;
  // two poses: knees bent with the ball at the forehead, and arms stretched at the moment of release
  const stand = People.joints({ pose: 'standing' });
  const low = { ...stand, hip: stand.hip - 0.035, lean: 0.03, hands: [{ x: 0.17, y: 0.84 }, { x: 0.15, y: 0.84 }], palm: 0 };
  const high = { ...stand, lean: 0.05, hands: [{ x: 0.17, y: 1.1 }, { x: 0.15, y: 1.1 }], palm: 0 };
  const down = { ...stand, palm: 0 };
  const look = { head: 'short-1', torso: 'tshirt', shirt: 'paint', skin: '#a66a4a', shoe: 'tennis' };
  const PUSH = 0.28;                                                 // duration of the push (s): release at t = 0
  const poseAt = t => {
    const s = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
    return t <= 0 ? People.mixJoints(low, high, s(1 + t / PUSH)) : People.mixJoints(high, down, s((t - 0.35) / 0.6));
  };
  const ballAt = pose => { const p = People.hand(hp, { pose, ...look }); return { x: p.x + 0.05, y: -p.y + 0.11 }; };   // ball resting on the hands
  const R = ballAt(high), rimX = R.x + D, board = rimX + half + 0.15;
  const dy = rimY - R.y;                                             // height of the rim above the release point
  // speed that takes the centre of the ball exactly to the centre of the rim, for a launch angle a (null if there is none)
  const needed = a => { const q = D * Math.tan(a) - dy; return q > 0 ? Math.sqrt(g * D * D / (2 * Math.cos(a) ** 2 * q)) : null; };
  // when the ball is aimed at the centre, its path reaches the rim with slope tan β = tan α − 2 dy/D, and seen along the path
  // the rim looks sin β times narrower: below this angle the ball cannot get through without touching the front of the rim
  const cleanAngle = Math.atan(Math.tan(Math.asin(r / half)) + 2 * dy / D);

  function shoot(v, a) {
    return { t: -PUSH, x: R.x, y: R.y, vx: v * Math.cos(a), vy: v * Math.sin(a), path: [[R.x, R.y]], hit: false, scored: false, landed: false, over: false };
  }
  // bounce off the point (px, py): only if the ball is close enough and is approaching
  function bounce(b, px, py, e) {
    const dx = b.x - px, dyy = b.y - py, d = Math.hypot(dx, dyy);
    if (d >= r || d === 0) return;
    const nx = dx / d, ny = dyy / d, vn = b.vx * nx + b.vy * ny;
    if (vn < 0) { b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny; b.hit = true; }
  }
  function advance(b, dt) {
    if (b.t < 0) { b.t = Math.min(0, b.t + dt); return; }
    const N = Math.max(1, Math.ceil(dt / 0.001)), h = dt / N;
    for (let i = 0; i < N && !b.over; i++) {
      const y0 = b.y;
      b.x += b.vx * h; b.y += b.vy * h - g * h * h / 2; b.vy -= g * h; b.t += h;
      if (y0 >= rimY && b.y < rimY && Math.abs(b.x - rimX) < half) { b.scored = true; b.vx *= 0.25; b.vy *= 0.5; }   // the net slows it down
      if (!b.scored) { bounce(b, rimX - half, rimY, 0.5); bounce(b, rimX + half, rimY, 0.5); }
      bounce(b, clamp(b.x, board, board + 0.07), clamp(b.y, rimY - 0.15, rimY + 0.9), 0.65);
      if (b.y < r && b.vy < 0) { b.y = r; b.vy *= -0.6; b.vx *= 0.8; b.landed = true; if (b.vy < 1) b.over = true; }
      if (b.x > 12 || b.x < -6) b.over = true;
    }
    if (!b.landed) b.path.push([b.x, b.y]);
  }
  // scale of the scene: 6.8 m wide and 5.9 m high must fit in W × H
  function scale(W, H) {
    const G = 24, ppm = Math.min(W / 6.8, (H - G) / 5.9), x0 = (W - 6.8 * ppm) / 2 + 0.75 * ppm;
    return { ppm, gy: H - G, x0, X: x => x0 + x * ppm, Y: y => H - G - y * ppm };
  }
  // the scene without vectors; b = ball in flight or null
  function draw(c, W, H, G, b) {
    const { ppm, X, Y } = G;
    Drawings.landscape(c, W, H, G.gy, -G.x0 / ppm, ppm, { ground: 'road' });
    Scenery.outdoors(c, W, G.gy, [['tree', 0.4, 0.19], ['house', 0.55, 0.15], ['bush', 0.63, 0.06]]);
    Drawings.hoop(c, X(rimX), Y(rimY), G.gy, ppm);
    const pose = poseAt(b ? b.t : -PUSH);
    People.draw(c, X(0), G.gy, hp * ppm, { pose, ...look });
    const p = b && b.t >= 0 ? b : ballAt(pose);
    Drawings.ball(c, X(p.x), Y(p.y), r * ppm, b ? -b.t * 5 : 0, 'hot');
  }
  return { R, D, dy, rimX, rimY, needed, cleanAngle, shoot, advance, scale, draw };
})();

/* ---------- 1. The free throw (at the top of the page) ----------
   The reader drags the tip of the initial velocity and shoots; the paths of the previous shots stay in grey. */
{
  const { R } = court, VMAX = 10, SV = 0.17;                         // SV = metres of arrow per m/s
  const ro = readout('ro-shot');
  const st = { v: 6.2, a: 40 * DEG, ball: null, old: [], tried: 0, made: 0 };
  let G = null;
  const tip = () => ({ x: G.X(R.x + st.v * SV * Math.cos(st.a)), y: G.Y(R.y + st.v * SV * Math.sin(st.a)) });
  function report() {
    const b = st.ball;
    ro('Velocità ' + num(st.v, 1) + ' m/s · angolo ' + num(st.a / DEG, 0) + '°' +
      (b && b.scored ? ' · Canestro!' : b && b.landed ? ' · Niente da fare, riprova.' : '') +
      (st.tried ? ' · Canestri: ' + st.made + ' su ' + st.tried : ''));
  }
  const sim = Lab.create($('fig-shot'), {
    resize(S) { G = court.scale(S.W, S.H); },
    step(S, dt) {
      const b = st.ball;
      if (!b || b.over) return;
      const before = b.landed;
      court.advance(b, dt);
      if (b.landed && !before) { st.tried++; if (b.scored) st.made++; }
      report();
    },
    hover: (S, p) => { const q = tip(); return near(p, q.x, q.y); },
    down(S, p) { const q = tip(); return near(p, q.x, q.y, 34); },
    move(S, p) {
      const dx = (p.x - G.X(R.x)) / G.ppm / SV, dy = (G.Y(R.y) - p.y) / G.ppm / SV;
      st.v = clamp(Math.hypot(dx, dy), 2, VMAX); st.a = clamp(Math.atan2(dy, dx), 0, 88 * DEG);
      if (st.ball && st.ball.landed) keep();
      report();
    },
    draw(S, c) {
      court.draw(c, S.W, S.H, G, st.ball);
      const line = p => p.map(([x, y]) => [G.X(x), G.Y(y)]);
      for (const p of st.old) curve(c, line(p), alpha(C.muted, 0.45), 2);
      if (st.ball) curve(c, line(st.ball.path), alpha(C.v, 0.6), 2.5, [1, 6]);
      const q = tip();
      arrow(c, G.X(R.x), G.Y(R.y), q.x, q.y, C.v, { width: 4 });
      Lab.vlabel(c, 'v', q.x + 20, q.y - 8, C.v, '0');
      handle(c, q.x, q.y);
    }
  });
  // file the last shot among the grey ones (at most 12)
  function keep() { if (st.ball) { st.old.push(st.ball.path); if (st.old.length > 12) st.old.shift(); st.ball = null; } }
  $('b-shot').addEventListener('click', () => {
    if (st.ball && !st.ball.landed) return;                          // one ball at a time
    keep(); st.ball = court.shoot(st.v, st.a); report(); sim.render();
  });
  $('b-shot-clear').addEventListener('click', () => { Object.assign(st, { ball: null, old: [], tried: 0, made: 0 }); report(); sim.render(); });
  report();
}

/* ---------- 2. The dog's walk: distance covered and displacement ----------
   Park seen from above, 36 m wide. The reader draws a path, the dog runs along it at 3 m/s.
   Distance covered = length of the path so far; displacement = vector from the start to the dog; average velocity = displacement / time. */
{
  const WIDE = 36, SPEED = 3;
  const ro = readout('ro-walk');
  // path already drawn when the page opens: a wide bend
  const path = { p: [], len: [0] };
  function setPath(p) {
    path.p = p; path.len = [0];
    for (let i = 1; i < p.length; i++) path.len.push(path.len[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  }
  setPath(Array.from({ length: 41 }, (_, i) => { const u = i / 40; return [6 + 23 * u, 10.5 - 6 * Math.sin(u * Math.PI * 1.35) + 1.2 * Math.sin(u * 9)]; }));
  const total = () => path.len[path.len.length - 1];
  let s = 0, running = true, drawing = false, k = 1;                 // s = distance covered (m), k = pixels per metre
  function at(d) {                                                   // point and direction at the distance d along the path
    const { p, len } = path;
    if (p.length < 2) return { x: p[0][0], y: p[0][1], ang: 0 };
    let i = len.findIndex(v => v > d); if (i < 1) i = p.length - 1;
    const u = clamp((d - len[i - 1]) / (len[i] - len[i - 1] || 1), 0, 1), A = p[i - 1], B = p[i];
    return { x: A[0] + u * (B[0] - A[0]), y: A[1] + u * (B[1] - A[1]), ang: Math.atan2(B[1] - A[1], B[0] - A[0]) };
  }
  function report() {
    if (drawing) { ro('Disegna il percorso, poi alza il dito o il mouse.'); return; }
    const q = at(s), d = Math.hypot(q.x - path.p[0][0], q.y - path.p[0][1]), t = s / SPEED;
    ro('Tempo ' + num(t, 1) + ' s · strada percorsa ' + num(s, 1) + ' m · spostamento ' + num(d, 1) + ' m' +
      (t > 0 ? ' · velocità vettoriale media ' + num(d / t, 1) + ' m/s' : '') +
      (!running && s > 0 && d < 0.05 ? ' · Il cane è tornato al punto di partenza: lo spostamento è zero.' : ''));
  }
  const sim = Lab.create($('fig-walk'), {
    resize(S) { k = S.W / WIDE; },
    step(S, dt) {
      if (!running) return;
      s = Math.min(total(), s + SPEED * dt);
      if (s >= total()) running = false;
      report();
    },
    down(S, p) { drawing = true; running = false; s = 0; setPath([[p.x / k, p.y / k]]); report(); },
    move(S, p) {
      const x = clamp(p.x, 6, S.W - 6) / k, y = clamp(p.y, 6, S.H - 6) / k, [lx, ly] = path.p[path.p.length - 1];
      if (Math.hypot(x - lx, y - ly) > 0.4) setPath([...path.p, [x, y]]);
    },
    up() {
      drawing = false;
      const [a] = path.p, b = path.p[path.p.length - 1];
      if (total() < 1) { setPath([a, [a[0] + 1, a[1]]]); }           // just a tap: a step of one metre
      else if (total() > 6 && Math.hypot(a[0] - b[0], a[1] - b[1]) < 1.6) setPath([...path.p, [a[0], a[1]]]);   // almost closed: close it exactly
      s = 0; running = true; report();
    },
    draw(S, c) {
      const { W, H } = S, KD = Drawings.colours(), tall = H / k;
      c.fillStyle = KD.hill; c.fillRect(0, 0, W, H);
      // gravel path and pond
      c.strokeStyle = KD.soil; c.lineWidth = 2.2 * k; c.beginPath(); c.moveTo(-10, 0.86 * H); c.bezierCurveTo(0.3 * W, 0.5 * H, 0.55 * W, 1.05 * H, W + 10, 0.55 * H); c.stroke();
      c.fillStyle = KD.water; c.beginPath(); c.ellipse(0.8 * W, 0.2 * H, 3.6 * k, 2.1 * k, 0.15, 0, TAU); c.fill();
      for (const [fx, y, r] of [[0.06, 2.5, 1.7], [0.17, 1.4, 1.2], [0.5, tall - 1.6, 1.6], [0.95, tall - 2, 1.9], [0.62, 1.2, 1.1], [0.04, tall - 1.5, 1.4]]) Drawings.treeTop(c, fx * W, y * k, r * k);
      // whole path (dashed) and stretch already covered
      const px = path.p.map(([x, y]) => [x * k, y * k]);
      curve(c, px, alpha(C.ink, 0.45), 2, [3, 6]);
      const q = at(s), i = path.len.findIndex(v => v > s), done = px.slice(0, i < 0 ? px.length : i);
      curve(c, [...done, [q.x * k, q.y * k]], KD.paint, 4);
      dot(c, px[0][0], px[0][1], 6, C.ink); lab(c, 'partenza', px[0][0], px[0][1] + 17, 'center', C.ink);
      Drawings.dogTop(c, q.x * k, q.y * k, Math.max(30, 1.9 * k), q.ang, s * 5);
      if (!drawing) arrow(c, px[0][0], px[0][1], q.x * k, q.y * k, C.ink, { width: 3.5 });
      if (!drawing && Math.hypot(q.x * k - px[0][0], q.y * k - px[0][1]) > 60) Lab.vlabel(c, 'Δs', (px[0][0] + q.x * k) / 2, (px[0][1] + q.y * k) / 2 - 16, C.ink);
      // scale bar
      const sx = W - 14 - 5 * k, sy = H - 14;
      c.strokeStyle = C.ink; c.lineWidth = 2; c.beginPath(); c.moveTo(sx, sy - 4); c.lineTo(sx, sy); c.lineTo(sx + 5 * k, sy); c.lineTo(sx + 5 * k, sy - 4); c.stroke();
      lab(c, '5 m', sx + 2.5 * k, sy - 12, 'center', C.ink);
    }
  });
  $('b-walk').addEventListener('click', () => { s = 0; running = true; report(); sim.render(); });
  report();
}

/* ---------- 3. From the chord to the tangent ----------
   A point moves along a fixed curve r(t), 0 ≤ t ≤ 12 s. P is its position at t, Q at t + Δt.
   Average velocity = (Q − P)/Δt; the instantaneous one is the derivative of r, computed exactly. */
{
  const ro = readout('ro-tangent');
  const pos = t => [0.4 + 0.86 * t + 0.6 * Math.sin(0.7 * t), 2.9 + 2.1 * Math.sin(0.62 * t + 0.2)];
  const vel = t => [0.86 + 0.42 * Math.cos(0.7 * t), 1.302 * Math.cos(0.62 * t + 0.2)];
  const END = 12;
  let shown = false;
  const redraw = () => { report(); sim.render(); };
  const T = slider('r-tan-t', v => num(v, 1) + ' s', redraw), DT = slider('r-tan-dt', v => num(v, 2) + ' s', redraw);
  function values() {
    const t = T(), d = DT(), P = pos(t), Q = pos(t + d), m = [(Q[0] - P[0]) / d, (Q[1] - P[1]) / d], v = vel(t);
    const ang = Math.abs(Math.atan2(m[0] * v[1] - m[1] * v[0], m[0] * v[0] + m[1] * v[1])) / DEG;
    return { t, P, Q, m, v, ang };
  }
  function report() {
    const { m, ang } = values();
    ro('Velocità media ' + num(Math.hypot(...m), 2) + ' m/s · angolo tra la velocità media e la tangente: ' + num(ang, 1) + '°');
  }
  const sim = Lab.create($('fig-tangent'), {
    draw(S, c) {
      const { W, H } = S, k = Math.min(W / 11.6, H / 6.2), ox = (W - 11 * k) / 2, oy = H / 2 + 2.9 * k;
      const X = x => ox + x * k, Y = y => oy - y * k, { P, Q, m, v } = values(), KV = 0.85 * k;   // KV = px per m/s
      Lab.grid(c, W, H, k, C.grid, ox, oy);
      curve(c, Array.from({ length: 151 }, (_, i) => { const p = pos(i / 150 * END); return [X(p[0]), Y(p[1])]; }), C.muted, 3);
      const px = X(P[0]), py = Y(P[1]), qx = X(Q[0]), qy = Y(Q[1]), L = Math.hypot(...v), far = 3.2 * k;
      dashed(c, px - v[0] / L * far, py + v[1] / L * far, px + v[0] / L * far, py - v[1] / L * far);
      if (shown) arrow(c, px, py, px + v[0] * KV, py - v[1] * KV, alpha(C.v, 0.4), { width: 8 });
      arrow(c, px, py, qx, qy, C.ink, { width: 2.5 });
      if (Math.hypot(qx - px, qy - py) > 70) Lab.vlabel(c, 'Δs', qx + 14, qy + 14, C.ink);
      arrow(c, px, py, px + m[0] * KV, py - m[1] * KV, C.v, { width: 4 });
      Lab.vlabel(c, 'v', px + m[0] * KV * 0.6 + 14, py - m[1] * KV * 0.6 - 20, C.v, 'm');
      dot(c, qx, qy, 6, C.obj); if (Math.hypot(qx - px, qy - py) > 22) lab(c, 'Q', qx, qy - 16, 'center', C.ink);
      dot(c, px, py, 7, C.ink); lab(c, 'P', px - 4, py + 18, 'center', C.ink);
      lab(c, 'tangente in P', 12, H - 14); dashed(c, 104, H - 14, 134, H - 14);
    }
  });
  $('c-tan').addEventListener('change', e => { shown = e.target.checked; sim.render(); });
  report();
}

/* ---------- 4. A lap of the track ----------
   Racing car seen from above on a closed track made of straights and arcs of circle (metres, y downwards like the screen).
   Acceleration = tangential part (at, chosen by the reader) + centripetal part v²/R, towards the centre of the bend.
   The car keeps between VMIN and VMAX: when it gets there, its speed goes back to being constant.
   In the box the velocities at t and t + 0.5 s are drawn from the same point: the arrow between their tips is Δv. */
{
  // corners of the track [x, y, radius of the bend], joined by straights
  const CORNERS = [[18, 14, 22], [182, 14, 30], [182, 92, 16], [118, 62, 40], [18, 96, 26]], TW = 200, TH = 110;
  const VMIN = 6, VMAX = 16, AT = 4, GAP = 0.5;
  // segments of the track: {len, x, y, dir (initial direction), k (curvature with sign, 1/m; 0 on the straights)}
  const track = (() => {
    const n = CORNERS.length, arcs = CORNERS.map(([x, y, r], i) => {
      const a = CORNERS[(i + n - 1) % n], b = CORNERS[(i + 1) % n];
      const d1 = Math.atan2(y - a[1], x - a[0]), d2 = Math.atan2(b[1] - y, b[0] - x);
      let turn = d2 - d1; turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      const cut = r * Math.tan(Math.abs(turn) / 2);                  // the bend starts this far before the corner
      return { len: r * Math.abs(turn), x: x - cut * Math.cos(d1), y: y - cut * Math.sin(d1), dir: d1, k: Math.sign(turn) / r, ex: x + cut * Math.cos(d2), ey: y + cut * Math.sin(d2), d2 };
    });
    return arcs.flatMap((a, i) => { const b = arcs[(i + 1) % n]; return [a, { len: Math.hypot(b.x - a.ex, b.y - a.ey), x: a.ex, y: a.ey, dir: a.d2, k: 0 }]; });
  })();
  const LAP = track.reduce((s, q) => s + q.len, 0);
  function at(s) {                                                   // position, direction and curvature at the distance s from the start
    s = ((s % LAP) + LAP) % LAP;
    let i = 0; while (s > track[i].len && i < track.length - 1) s -= track[i++].len;
    const q = track[i], d = q.dir + q.k * s;
    return q.k ? { x: q.x + (Math.sin(d) - Math.sin(q.dir)) / q.k, y: q.y - (Math.cos(d) - Math.cos(q.dir)) / q.k, dir: d, k: q.k }
               : { x: q.x + s * Math.cos(d), y: q.y + s * Math.sin(d), dir: d, k: 0 };
  }
  const ro = readout('ro-lap'), btns = [...document.querySelectorAll('[data-lap]')];
  const st = { s: track[0].len + 40, v: 12, at: 0, paused: false };
  const mode = b => { st.at = +b.dataset.lap * AT; };
  seg(btns, b => { mode(b); report(); sim.render(); });
  const steady = () => btns.forEach(b => b.setAttribute('aria-pressed', b.dataset.lap === '0' ? 'true' : 'false'));
  let roT = 0;
  function report() {
    const p = at(st.s), ac = st.v * st.v * Math.abs(p.k), a = Math.hypot(ac, st.at);
    ro('Tachimetro ' + num(st.v, 1) + ' m/s · accelerazione ' + num(a, 1) + ' m/s²' +
      (a < 0.05 ? ': rettilineo a velocità costante' : ' (tangenziale ' + num(st.at, 1) + ', centripeta ' + num(ac, 1) + ')'));
  }
  const sim = Lab.create($('fig-lap'), {
    step(S, dt) {
      if (st.paused) return;
      st.v += st.at * dt;
      if (st.at && (st.v >= VMAX || st.v <= VMIN)) { st.v = clamp(st.v, VMIN, VMAX); st.at = 0; steady(); }
      st.s += st.v * dt;
      if ((roT += dt) > 0.15) { roT = 0; report(); }
    },
    draw(S, c) {
      const { W, H } = S, BOX = 158, k = Math.min(W / TW, (H - BOX) / TH), ox = (W - TW * k) / 2, oy = (H - BOX - TH * k) / 2, KD = Drawings.colours();
      const X = x => ox + x * k, Y = y => oy + y * k;
      c.fillStyle = KD.hill; c.fillRect(0, 0, W, H - BOX);
      const pts = []; for (let d = 0; d <= LAP; d += 2) { const p = at(d); pts.push([X(p.x), Y(p.y)]); }
      pts.push(pts[0]);
      curve(c, pts, KD.light, 15 * k + 4); curve(c, pts, KD.asphalt, 15 * k); curve(c, pts, alpha(C.bg, 0.8), 1.5, [8, 8]);
      const p = at(st.s), x = X(p.x), y = Y(p.y), ux = Math.cos(p.dir), uy = Math.sin(p.dir), ac = st.v * st.v * p.k;
      // normal towards the right of the car (screen frame): (−uy, ux); ac has the sign of the bend
      const ax = st.at * ux - ac * uy, ay = st.at * uy + ac * ux, KV = Math.max(3, 1.25 * k), KA = Math.max(5.5, 2.3 * k);
      Drawings.carTop(c, x, y, Math.max(26, 12 * k), p.dir, Math.atan(p.k * 14));
      arrow(c, x, y, x + st.v * ux * KV, y + st.v * uy * KV, C.v, { width: 4, label: ['v'] });
      if (st.at && ac) {                                             // the two parts, when they are both present
        arrow(c, x, y, x + st.at * ux * KA, y + st.at * uy * KA, alpha(C.a, 0.6), { width: 2.5, dash: [4, 3] });
        arrow(c, x, y, x - ac * uy * KA, y + ac * ux * KA, alpha(C.a, 0.6), { width: 2.5, dash: [4, 3] });
      }
      arrow(c, x, y, x + ax * KA, y + ay * KA, C.a, { width: 4, label: ['a'] });
      // box: the two velocities with a common tail
      const y0 = H - BOX, cx = Math.min(W * 0.3, 120), cy = y0 + 86, kb = 62 / VMAX;
      c.fillStyle = C.paper; c.fillRect(0, y0, W, BOX); c.strokeStyle = C.line; c.lineWidth = 1; c.beginPath(); c.moveTo(0, y0 + .5); c.lineTo(W, y0 + .5); c.stroke();
      const v2 = clamp(st.v + st.at * GAP, VMIN, VMAX), q = at(st.s + (st.v + v2) / 2 * GAP);
      const t1 = [cx + st.v * kb * ux, cy + st.v * kb * uy], t2 = [cx + v2 * kb * Math.cos(q.dir), cy + v2 * kb * Math.sin(q.dir)];
      arrow(c, cx, cy, ...t1, alpha(C.v, 0.45), { width: 3.5 }); arrow(c, cx, cy, ...t2, C.v, { width: 3.5 });
      const dv = Math.hypot(t2[0] - t1[0], t2[1] - t1[1]);
      if (dv > 1.5) arrow(c, ...t1, ...t2, C.ink, { width: 2.5, head: 9 });
      dot(c, cx, cy, 3.5, C.ink);
      const lx = Math.max(W * 0.48, 205), row = (i, col, s) => { c.strokeStyle = col; c.lineWidth = 3.5; c.beginPath(); c.moveTo(lx, y0 + 42 + i * 25); c.lineTo(lx + 20, y0 + 42 + i * 25); c.stroke(); lab(c, s, lx + 28, y0 + 42 + i * 25, 'left', C.ink); };
      lab(c, W < 480 ? 'Stessa coda' : 'Le due velocità con la coda in comune', W < 480 ? lx : 14, y0 + 16, 'left', C.ink);
      row(0, alpha(C.v, 0.45), 'velocità ora'); row(1, C.v, 'dopo 0,5 s'); row(2, C.ink, 'variazione Δv');
      if (W >= 480) lab(c, dv > 1.5 ? 'Δv non è zero: c\'è accelerazione' : 'Δv = 0: nessuna accelerazione', lx, y0 + 124);
    }
  });
  $('b-lap').addEventListener('click', e => { st.paused = !st.paused; e.target.textContent = st.paused ? 'Riprendi' : 'Pausa'; report(); });
  report();
}

/* ---------- 5. The crane: two motions at once ----------
   The trolley moves along the jib at constant velocity vx while the hook lifts a crate, either at constant velocity vy or
   starting from rest with constant acceleration ay. The two motions do not affect each other: x = vx t, y = vy t (or ay t²/2).
   The crate stops at the end of the jib or at the top. Marks every second on the path and on its two projections. */
{
  const XMAX = 11, YMAX = 9;                                         // travel available (m)
  const ro = readout('ro-crane');
  const st = { t: 0, running: false, acc: false };
  const reset = () => { st.t = 0; st.running = false; report(); sim.render(); };
  const VX = slider('r-crane-x', v => num(v, 1) + ' m/s', () => reset()), VY = slider('r-crane-y', v => num(v, 1) + ' m/s', () => reset()), AY = slider('r-crane-a', v => num(v, 2) + ' m/s²', () => reset());
  const at = t => ({ x: VX() * t, y: st.acc ? AY() * t * t / 2 : VY() * t, vx: VX(), vy: st.acc ? AY() * t : VY() });
  const tEnd = () => Math.min(VX() ? XMAX / VX() : Infinity, st.acc ? (AY() ? Math.sqrt(2 * YMAX / AY()) : Infinity) : (VY() ? YMAX / VY() : Infinity));
  function report() {
    const p = at(st.t);
    ro(tEnd() === Infinity ? 'Scegli almeno una velocità diversa da zero.'
      : 'Tempo ' + num(st.t, 1) + ' s · spostamento: ' + num(p.x, 1) + ' m in orizzontale e ' + num(p.y, 1) + ' m in verticale · velocità ' + num(Math.hypot(p.vx, p.vy), 2) + ' m/s');
  }
  const sim = Lab.create($('fig-crane'), {
    step(S, dt) {
      if (!st.running) return;
      st.t += dt;
      if (st.t >= tEnd()) { st.t = tEnd(); st.running = false; }
      report();
    },
    draw(S, c) {
      const { W, H } = S, GR = 40, k = Math.min(W / 16.6, (H - GR) / 14), gy = H - GR, x0 = (W - 16.6 * k) / 2;
      Drawings.landscape(c, W, H, gy, 0, 30, { ground: 'stone' });
      Scenery.outdoors(c, W, gy, [['flats', 0.06, 0.26], ['flats', 0.94, 0.3]]);
      const s = 1.3 * k, X = x => x0 + (4.3 + x) * k, Y = y => gy - s / 2 - y * k;   // centre of the crate
      const p = at(st.t), px = X(p.x), py = Y(p.y), ax = X(-1.1), ay = gy + 18;      // ax, ay = where the projections are drawn
      Drawings.crane(c, x0 + 1.9 * k, gy, gy - 11.6 * k, x0 + 16.3 * k, px, py - s, Math.max(6, 0.45 * k));
      // path and projections
      const pts = []; for (let i = 0; i <= 60; i++) { const q = at(st.t * i / 60); pts.push([X(q.x), Y(q.y)]); }
      c.strokeStyle = C.obj; c.lineWidth = 2; c.beginPath(); c.moveTo(X(0), ay); c.lineTo(X(XMAX), ay); c.moveTo(ax, Y(0)); c.lineTo(ax, Y(YMAX)); c.stroke();
      if (st.t > 0) {
        dashed(c, px, py, px, ay); dashed(c, px, py, ax, py);
        curve(c, pts, C.ink, 2.5);
        for (let i = 0; i <= st.t + 1e-6; i++) { const q = at(i); dot(c, X(q.x), Y(q.y), 4, C.ink); dot(c, X(q.x), ay, 4, C.ink); dot(c, ax, Y(q.y), 4, C.ink); }
      }
      dot(c, px, ay, 6, Drawings.colours().hot); dot(c, ax, py, 6, Drawings.colours().hot);
      c.strokeStyle = Drawings.colours().rope; c.lineWidth = 2; c.beginPath(); c.moveTo(px - s / 2, py - s / 2); c.lineTo(px, py - s); c.lineTo(px + s / 2, py - s / 2); c.stroke();
      Drawings.crate(c, px, py + s / 2, s, s);
      // velocity and its components, while the crate moves or before it starts
      const KV = 1.5 * k;
      const vx = p.vx * KV, vy = p.vy * KV;
      if (vx > 3 && vy > 3) {
        arrow(c, px, py, px + vx, py, alpha(C.v, 0.65), { width: 2.5, dash: [5, 4] });
        arrow(c, px, py, px, py - vy, alpha(C.v, 0.65), { width: 2.5, dash: [5, 4] });
        Lab.vlabel(c, 'v', px + vx + 16, py + 6, C.v, 'x'); Lab.vlabel(c, 'v', px - 14, py - vy, C.v, 'y');
      }
      arrow(c, px, py, px + vx, py - vy, C.v, { width: 4, label: ['v'] });
    }
  });
  const pickRow = () => { $('l-crane-y').style.display = st.acc ? 'none' : ''; $('l-crane-a').style.display = st.acc ? '' : 'none'; };
  seg([...document.querySelectorAll('[data-hook]')], b => { st.acc = b.dataset.hook === 'acc'; pickRow(); reset(); });
  $('b-crane').addEventListener('click', () => { st.t = 0; st.running = tEnd() < Infinity; report(); sim.render(); });
  pickRow(); report();
}

/* ---------- 6. Two balls, one race ----------
   At the same instant ball A is dropped and ball B is launched horizontally at v0 from the same height h.
   A: x = 0; B: x = v0 t; both: y = h − g t²/2. The clip runs at one quarter of the real speed; marks every 0.1 s. */
{
  const SLOW = 0.25, STEP = 0.1, XB = 0.5;                           // XB = distance between the two starting points (m)
  const ro = readout('ro-race');
  const st = { t: 0, running: false, vec: true };
  const reset = () => { st.t = 0; st.running = false; report(); sim.render(); };
  const HH = slider('r-race-h', v => num(v, 1) + ' m', () => reset()), V0 = slider('r-race-v', v => num(v, 1) + ' m/s', () => reset());
  const tEnd = () => Math.sqrt(2 * HH() / g);
  function report() {
    const y = Math.max(0, HH() - g * st.t * st.t / 2);
    ro(st.t >= tEnd() ? 'Toccano terra insieme, dopo ' + num(tEnd(), 2) + ' s. Intanto B si è spostata di ' + num(V0() * tEnd(), 2) + ' m in orizzontale.'
      : 'Tempo ' + num(st.t, 2) + ' s · altezza di A ' + num(y, 2) + ' m · altezza di B ' + num(y, 2) + ' m');
  }
  const sim = Lab.create($('fig-race'), {
    step(S, dt) {
      if (!st.running) return;
      st.t += dt * SLOW;
      if (st.t >= tEnd()) { st.t = tEnd(); st.running = false; }
      report();
    },
    draw(S, c) {
      const { W, H } = S, GR = 26, r = Math.max(6, Math.min(11, W / 60)), k = Math.min(W / 7.1, (H - GR - 46) / 4), gy = H - GR, x0 = (W - 7.1 * k) / 2 + 0.75 * k;
      Drawings.room(c, W, H, gy, 0, 80, W > 560 ? [[W * 0.66, 40, 120, 90]] : []);
      Scenery.indoors(c, W, gy, [['plant', 0.94, 0.2]]);
      const h = HH(), X = x => x0 + x * k, Y = y => gy - r - y * k, y = t => h - g * t * t / 2, B = t => XB + V0() * t;
      // stand with the release device
      const KD = Drawings.colours(), top = Y(h) - r - 4;
      c.fillStyle = KD.metal; c.fillRect(X(-0.5), top - 5, 7, gy - top + 5); c.fillRect(X(-0.5), top - 7, (XB + 0.65) * k, 8);
      c.fillStyle = KD.fabric2; for (const x of [0, XB]) c.fillRect(X(x) - 8, top - 10, 16, 12);
      // marks every 0.1 s, joined at the same height; for B also the equal horizontal steps on the floor
      for (let i = 0; i * STEP <= st.t + 1e-9; i++) {
        const t = i * STEP;
        c.strokeStyle = alpha(C.ink, 0.35); c.lineWidth = 1.2; c.beginPath(); c.moveTo(X(0), Y(y(t))); c.lineTo(X(B(t)), Y(y(t))); c.stroke();
        dashed(c, X(B(t)), Y(y(t)), X(B(t)), gy + 6, alpha(C.ink, 0.3), 1);
        for (const [x, role] of [[0, KD.hot], [B(t), KD.fabric]]) { c.save(); c.globalAlpha = 0.45; dot(c, X(x), Y(y(t)), r, role); c.restore(); }
        dot(c, X(B(t)), gy + 6, 3, C.ink);
      }
      const yy = Y(y(st.t)), xb = X(B(st.t));
      Drawings.ball(c, X(0), yy, r, 0, 'hot'); Drawings.ball(c, xb, yy, r, 0, 'fabric');
      lab(c, 'A', X(0) - r - 10, yy, 'center', C.ink); lab(c, 'B', xb, yy - r - 11, 'center', C.ink);
      if (st.vec) {
        const KV = 0.13 * k, vy = g * st.t * KV, vx = V0() * KV;
        arrow(c, X(0), yy, X(0), yy + vy, C.v, { width: 3.5 });
        if (vy > 4 && vx > 4) {
          arrow(c, xb, yy, xb + vx, yy, alpha(C.v, 0.6), { width: 2.5, dash: [5, 4] }); arrow(c, xb, yy, xb, yy + vy, alpha(C.v, 0.6), { width: 2.5, dash: [5, 4] });
        }
        arrow(c, xb, yy, xb + vx, yy + vy, C.v, { width: 3.5 });
      }
    }
  });
  $('b-race').addEventListener('click', () => { st.t = 0; st.running = true; report(); sim.render(); });
  $('c-race').addEventListener('change', e => { st.vec = e.target.checked; sim.render(); });
  report();
}

/* ---------- 7. The oblique launch and its two shadows ----------
   Launch from the ground with velocity (vx, vy0), chosen by dragging the arrow: x = vx t, y = vy0 t − g t²/2.
   One shadow runs on the ground at constant velocity, the other goes up and down the wall on the left like a ball thrown vertically.
   Marks every 0.25 s; the clip runs at half the real speed. */
{
  const VMAX = 15, SLOW = 0.5, STEP = 0.25, SV = 0.36;               // SV = metres of arrow per m/s
  const ro = readout('ro-shadows');
  const st = { vx: 7, vy: 11, t: 0, running: false, paused: false };
  let G = null;
  const tEnd = () => 2 * st.vy / g;
  const idle = () => !st.running;
  const btn = $('b-shadows-pause');
  const setPause = p => { st.paused = p; btn.textContent = p ? 'Riprendi' : 'Pausa'; };
  function report() {
    const t = st.t, vy = st.vy - g * t;
    ro(st.t === 0 ? 'Velocità iniziale ' + num(Math.hypot(st.vx, st.vy), 1) + ' m/s, angolo ' + num(Math.atan2(st.vy, st.vx) / DEG, 0) + '° · componenti: ' + num(st.vx, 1) + ' e ' + num(st.vy, 1) + ' m/s'
      : 'Tempo ' + num(t, 2) + ' s · x = ' + num(st.vx * t, 1) + ' m, y = ' + num(Math.max(0, st.vy * t - g * t * t / 2), 1) + ' m · componenti della velocità: ' + num(st.vx, 1) + ' e ' + num(vy, 1) + ' m/s');
  }
  const tip = () => ({ x: G.X(st.vx * SV), y: G.Y(st.vy * SV) });
  const sim = Lab.create($('fig-shadows'), {
    resize(S) {
      const GR = 30, k = Math.min(S.W / 26.6, (S.H - GR - 14) / 12.2), x0 = (S.W - 26.6 * k) / 2 + 2 * k;
      G = { k, gy: S.H - GR, x0, X: x => x0 + x * k, Y: y => S.H - GR - y * k };
    },
    step(S, dt) {
      if (!st.running || st.paused) return;
      st.t += dt * SLOW;
      if (st.t >= tEnd()) { st.t = tEnd(); st.running = false; }
      report();
    },
    hover: (S, p) => { const q = tip(); return idle() && near(p, q.x, q.y); },
    down(S, p) { if (!idle()) return false; const u = { ...st }; st.t = 0; const q = tip(); if (near(p, q.x, q.y, 34)) { report(); return; } st.t = u.t; return false; },
    move(S, p) {
      let vx = Math.max(0, (p.x - G.X(0)) / G.k / SV), vy = Math.max(1, (G.Y(0) - p.y) / G.k / SV);
      const v = Math.hypot(vx, vy), f = Math.min(1, VMAX / v);
      st.vx = vx * f; st.vy = vy * f; report();
    },
    draw(S, c) {
      const { W, H } = S, { k, X, Y, gy } = G, KD = Drawings.colours(), r = Math.max(5, 0.32 * k);
      Drawings.landscape(c, W, H, gy, -G.x0 / 30, 30, { ground: 'lawn' });
      Scenery.outdoors(c, W, gy, [['tree', 0.68, 0.17], ['cottage', 0.82, 0.14]]);
      const wx = X(-1.3), ww = 0.55 * k;                             // the wall
      c.fillStyle = KD.wall; c.fillRect(wx - ww, Y(11.9), ww, 11.9 * k);
      const y = t => st.vy * t - g * t * t / 2, t = st.t, px = X(st.vx * t), py = Y(Math.max(0, y(t)));
      // marks on the path, on the ground and on the wall
      const pts = []; for (let i = 0; i <= 50; i++) { const u = t * i / 50; pts.push([X(st.vx * u), Y(y(u))]); }
      if (t > 0) curve(c, pts, alpha(C.v, 0.55), 2.5);
      for (let i = 0; t > 0 && i * STEP <= t + 1e-9; i++) {
        const u = i * STEP;
        dot(c, X(st.vx * u), Y(y(u)), 3, C.ink); dot(c, X(st.vx * u), gy + 5, 3, C.ink); dot(c, wx - ww / 2, Y(y(u)), 3, C.ink);
      }
      dashed(c, px, py, px, gy); dashed(c, px, py, wx, py);
      c.fillStyle = 'rgba(0,0,0,.45)';
      c.beginPath(); c.ellipse(px, gy + 5, r * 1.3, r * 0.5, 0, 0, TAU); c.fill();
      c.beginPath(); c.ellipse(wx - ww / 2, py, r * 0.5, r * 1.3, 0, 0, TAU); c.fill();
      Drawings.ball(c, px, py, r, t * 3, 'hot');
      if (t === 0) {
        const q = tip();
        dashed(c, q.x, q.y, q.x, gy, C.v); dashed(c, q.x, q.y, X(0), q.y, C.v);
        arrow(c, X(0), Y(0), q.x, q.y, C.v, { width: 4 }); Lab.vlabel(c, 'v', q.x + 20, q.y - 8, C.v, '0'); handle(c, q.x, q.y);
      } else {
        const KV = SV * k * 0.75, vy = st.vy - g * t;
        arrow(c, px, py, px, py + 3.4 * k, C.a, { width: 3.5 }); Lab.vlabel(c, 'g', px + 14, py + 3 * k, C.a);
        arrow(c, px, py, px + st.vx * KV, py, alpha(C.v, 0.7), { width: 3, dash: [5, 4] });
        arrow(c, px, py, px, py - vy * KV, alpha(C.v, 0.7), { width: 3, dash: [5, 4] });
        arrow(c, px, py, px + st.vx * KV, py - vy * KV, C.v, { width: 4 });
      }
      if (W > 480) { lab(c, 'altezza massima ' + num(st.vy ** 2 / (2 * g), 1) + ' m', X(24), Y(11.6), 'right', C.ink); lab(c, 'tempo di volo ' + num(tEnd(), 2) + ' s', X(24), Y(11.6) + 19, 'right', C.ink); }
    }
  });
  $('b-shadows').addEventListener('click', () => { st.t = 0; st.running = true; setPause(false); report(); sim.render(); });
  btn.addEventListener('click', () => { if (st.running) setPause(!st.paused); });
  report();
}

/* ---------- 8. How far? Range and angle ----------
   Balls launched at speed v and angle α from height h above flat ground.
   Range = v cos α · tF, with flight time tF = (v sin α + √(v² sin²α + 2 g h))/g; the angle of the longest range has tan α = v/√(v² + 2 g h).
   Above the scene, below the graph range-angle, where each launch leaves a point: filled for the current speed and height, hollow for the others. */
{
  const XMAX = 25;
  const ro = readout('ro-range');
  const st = { balls: [], points: [], t: 0, last: '' };
  const redraw = () => { st.balls = []; st.last = ''; report(); sim.render(); };
  const A = slider('r-range-a', v => v + '°', () => redraw()), V = slider('r-range-v', v => num(v, 0) + ' m/s', () => redraw()), HP = slider('r-range-h', v => num(v, 1) + ' m', () => redraw());
  const flight = (v, a, h) => { const s = v * Math.sin(a); return (s + Math.sqrt(s * s + 2 * g * h)) / g; };
  const range = (v, a, h) => v * Math.cos(a) * flight(v, a, h);
  const best = () => Math.atan(V() / Math.sqrt(V() ** 2 + 2 * g * HP())) / DEG;
  function report() { ro(st.last || 'Scegli angolo, velocità e altezza, poi lancia.'); }
  function launch(angles) {
    const v = V(), h = HP();
    st.t = 0; st.balls = angles.map(d => ({ d, v, h, T: flight(v, d * DEG, h), R: range(v, d * DEG, h), done: false }));
    st.last = ''; report(); sim.render();
  }
  const sim = Lab.create($('fig-range'), {
    step(S, dt) {
      if (!st.balls.some(b => !b.done)) return;
      st.t += dt;
      for (const b of st.balls) if (!b.done && st.t >= b.T) {
        b.done = true;
        if (!st.points.some(p => p.d === b.d && p.v === b.v && p.h === b.h)) st.points.push({ d: b.d, v: b.v, h: b.h, R: b.R });
      }
      if (st.balls.every(b => b.done)) {
        const b = st.balls[0];
        if (st.balls.length > 1) st.last = 'Con questa velocità e questa altezza l\'angolo migliore è circa ' + num(best(), 0) + '°: gittata ' + num(range(b.v, best() * DEG, b.h), 1) + ' m.';
        else {
          const twin = b.h === 0 && b.d !== 45 && st.points.find(p => p.d === 90 - b.d && p.v === b.v && p.h === 0);
          st.last = 'Angolo ' + b.d + '° · gittata ' + num(b.R, 1) + ' m · tempo di volo ' + num(b.T, 2) + ' s' + (twin ? ' · la stessa gittata del lancio a ' + twin.d + '°' : '');
        }
        report();
      }
    },
    draw(S, c) {
      const { W, H } = S, HG = 196, Hs = H - HG, GR = 18, k = Math.min(W / 27.5, (Hs - GR - 6) / 14.4), gy = Hs - GR, x0 = (W - 27.5 * k) / 2 + 1.6 * k, KD = Drawings.colours();
      const X = x => x0 + x * k, h = HP(), L = Math.max(16, 1.3 * k);
      c.save(); c.beginPath(); c.rect(0, 0, W, Hs); c.clip();
      Drawings.landscape(c, W, Hs, gy, 0, 30, { ground: 'lawn' });
      Scenery.outdoors(c, W, gy, [['windmill', 0.72, 0.2], ['cypress', 0.81, 0.15]]);
      const Y = y => gy - y * k;
      // marks every 5 m on the ground
      for (let m = 0; m <= XMAX; m += 5) { c.fillStyle = C.ink; c.fillRect(X(m) - 1, gy, 2, 6); if (m) lab(c, m + (m === XMAX ? ' m' : ''), X(m) + (m === XMAX ? 8 : 0), gy + 11, m === XMAX ? 'right' : 'center', C.ink, SMALL); }
      if (h > 0) { c.fillStyle = KD.wall; c.fillRect(X(-1.1), Y(h), 2.2 * k, h * k); }
      // balls: path up to now
      for (const b of st.balls) {
        const t = Math.min(st.t, b.T), a = b.d * DEG, f = u => [X(b.v * Math.cos(a) * u), Y(b.h + b.v * Math.sin(a) * u - g * u * u / 2)];
        curve(c, Array.from({ length: 41 }, (_, i) => f(t * i / 40)), alpha(C.v, st.balls.length > 1 ? 0.35 : 0.7), 2);
        const [px, py] = f(t); Drawings.ball(c, px, py, Math.max(3.5, 0.24 * k), 0, 'hot');
      }
      Drawings.launcher(c, X(0), Y(h), L, A() * DEG, Y(h) + Math.min(0.5 * k, 10));
      c.restore();
      // graph
      c.fillStyle = C.paper; c.fillRect(0, Hs, W, HG);
      const Q = axes(c, 38, Hs + 32, W - 58, HG - 74, { xmin: 0, xmax: 90, ymin: 0, ymax: 25, sx: 15, sy: 5, xl: 'angolo (°)', yl: 'gittata (m)' });
      for (const p of st.points) {
        const now = p.v === V() && p.h === h;
        if (now) dot(c, Q.X(p.d), Q.Y(p.R), 5, C.v);
        else { c.strokeStyle = alpha(C.muted, 0.7); c.lineWidth = 1.5; c.beginPath(); c.arc(Q.X(p.d), Q.Y(p.R), 4, 0, TAU); c.stroke(); }
      }
    }
  });
  $('b-range').addEventListener('click', () => launch([A()]));
  $('b-range-all').addEventListener('click', () => launch(Array.from({ length: 17 }, (_, i) => 5 + 5 * i)));
  $('b-range-clear').addEventListener('click', () => { st.points = []; redraw(); });
  report();
}

/* ---------- 9. The free throw again, with the numbers ----------
   Same shot as in simulation 1. For each angle α there is one speed that sends the ball to the centre of the rim:
   v² = g D²/(2 cos²α (D tan α − Δy)), only if tan α > Δy/D. The graph shows this curve; the shaded angles are too flat:
   even when aimed at the centre, the ball touches the front of the rim (see cleanAngle in court). */
{
  const { R, D, dy } = court, HG = 200, SV = 0.17;
  const ro = readout('ro-again');
  const st = { ball: null };
  let G = null;
  const redraw = () => { st.ball = null; report(); sim.render(); };
  const A = slider('r-again-a', v => v + '°', () => redraw()), V = slider('r-again-v', v => num(v, 2) + ' m/s', () => redraw());
  // smallest speed that reaches the rim, and its angle
  const vMin = Math.sqrt(g * (dy + Math.hypot(D, dy))), aMin = 45 + Math.atan(dy / D) / DEG / 2, flat = Math.atan(dy / D) / DEG;
  function report() {
    const n = court.needed(A() * DEG), b = st.ball;
    if (b && b.landed) { ro(b.scored ? (b.hit ? 'Canestro, dopo un rimbalzo!' : 'Canestro pulito!') : b.hit ? 'La palla ha toccato il ferro o il tabellone ed è uscita.' : 'Tiro sbagliato: confronta la tua velocità con quella richiesta.'); return; }
    ro(n === null || n > 15 ? 'A ' + A() + '° il tiro è troppo teso: ' + (n === null ? 'nessuna velocità porta la palla al centro del canestro.' : 'servirebbero ' + num(n, 0) + ' m/s.')
      : 'A ' + A() + '° servono ' + num(n, 2) + ' m/s per arrivare al centro del canestro. La velocità minima è ' + num(vMin, 2) + ' m/s, a circa ' + num(aMin, 0) + '°.');
  }
  const sim = Lab.create($('fig-again'), {
    resize(S) { G = court.scale(S.W, S.H - HG); },
    step(S, dt) { const b = st.ball; if (b && !b.over) { court.advance(b, dt * 0.7); report(); } },
    draw(S, c) {
      const { W, H } = S, Hs = H - HG, b = st.ball, a = A() * DEG, v = V();
      c.save(); c.beginPath(); c.rect(0, 0, W, Hs); c.clip();
      court.draw(c, W, Hs, G, b);
      // expected path, down to the ground
      const pts = []; for (let t = 0; t < 4; t += 0.03) { const x = v * Math.cos(a) * t, y = R.y + v * Math.sin(a) * t - g * t * t / 2; if (y < 0 || R.x + x > court.rimX + 0.35) break; pts.push([G.X(R.x + x), G.Y(y)]); }
      curve(c, pts, alpha(C.v, 0.7), 2, [6, 5]);
      const flying = b && b.t >= 0 && !b.landed, p = flying ? b : { ...R, vx: v * Math.cos(a), vy: v * Math.sin(a) };
      const px = G.X(p.x), py = G.Y(p.y), K = SV * G.ppm;
      arrow(c, px, py, px + p.vx * K, py, alpha(C.v, 0.65), { width: 2.5, dash: [5, 4] });
      arrow(c, px, py, px, py - p.vy * K, alpha(C.v, 0.65), { width: 2.5, dash: [5, 4] });
      arrow(c, px, py, px + p.vx * K, py - p.vy * K, C.v, { width: 4 });
      c.restore();
      // graph: needed speed against angle
      c.fillStyle = C.paper; c.fillRect(0, Hs, W, HG);
      const gx = 38, gt = Hs + 32, gw = W - 58, gh = HG - 76;
      const Q = axes(c, gx, gt, gw, gh, { xmin: 0, xmax: 90, ymin: 6, ymax: 14, sx: 15, sy: 2, xl: 'angolo (°)', yl: 'velocità per fare centro (m/s)' });
      c.fillStyle = alpha(C.muted, 0.16); c.fillRect(gx, gt, Q.X(court.cleanAngle / DEG) - gx, gh);
      lab(c, W < 480 ? 'troppo tesi' : 'tiri troppo tesi', (gx + Q.X(court.cleanAngle / DEG)) / 2, gt + gh - 12, 'center');
      const cv = []; for (let d = flat + 0.2; d < 89.8; d += 0.4) { const n = court.needed(d * DEG); if (n && n <= 14) cv.push([Q.X(d), Q.Y(n)]); }
      curve(c, cv, C.ink, 2.5);
      dot(c, Q.X(A()), Q.Y(v), 6, C.v); lab(c, 'il tuo tiro', Q.X(A()), Q.Y(v) + (v > 12.5 ? 17 : -17), 'center', C.v);
    }
  });
  $('b-again-set').addEventListener('click', () => { const n = court.needed(A() * DEG); if (n && n <= 14) { setSlider('r-again-v', n.toFixed(2)); } });
  $('b-again').addEventListener('click', () => { if (st.ball && !st.ball.landed) return; st.ball = court.shoot(V(), A() * DEG); report(); sim.render(); });
  report();
}

/* ---------- 10. A rolled-up radius: the radian ----------
   Angle in radians = arc / radius. The arc is coloured in pieces as long as the radius, alternately in two colours;
   below, the same arc is laid out straight, on a ruler graduated in radii.
   The button bends a segment as long as the radius from straight (curvature 0) to the circumference (curvature 1/r). */
{
  const ro = readout('ro-radian');
  const st = { a: 2.2, bend: 1, grab: false };                       // a = angle (rad), bend = 0…1 while the radius is being wrapped
  const RR = slider('r-radian', v => num(v, 0) + ' cm', () => { report(); sim.render(); });
  const geo = S => { const k = Math.min(S.W / 28, (S.H - 84) / 22); return { k, cx: S.W / 2, cy: 11 * k + 2, r: RR() * k }; };
  function report() {
    const s = st.a * RR();
    ro('Angolo ' + num(st.a / DEG, 0) + '° · arco ' + num(s, 1) + ' cm · raggio ' + num(RR(), 0) + ' cm · arco : raggio = ' + num(st.a, 2) + ' rad');
  }
  const sim = Lab.create($('fig-radian'), {
    step(S, dt) { if (st.bend < 1) { st.bend = Math.min(1, st.bend + dt / 1.6); if (st.bend === 1) report(); } },
    hover: (S, p) => { const G = geo(S); return near(p, G.cx + G.r * Math.cos(st.a), G.cy - G.r * Math.sin(st.a)); },
    down(S, p) { const G = geo(S); return st.bend === 1 && near(p, G.cx + G.r * Math.cos(st.a), G.cy - G.r * Math.sin(st.a), 36); },
    move(S, p) {                                                     // the angle follows the pointer without jumping across zero
      const G = geo(S), b = Math.atan2(G.cy - p.y, p.x - G.cx);
      let d = b - st.a; d = Math.atan2(Math.sin(d), Math.cos(d));
      st.a = clamp(st.a + d, 0.02, TAU);
      if (TAU - st.a < 0.03) st.a = TAU;
      report();
    },
    draw(S, c) {
      const { W, H } = S, { cx, cy, r, k } = geo(S), KD = Drawings.colours(), tints = [KD.paint, KD.fabric], a = st.bend < 1 ? 0 : st.a;
      Lab.grid(c, W, H, k * 2, C.grid, cx, cy);
      c.fillStyle = alpha(C.obj, 0.08); c.beginPath(); c.moveTo(cx, cy); c.arc(cx, cy, r, 0, -a, true); c.closePath(); c.fill();
      c.strokeStyle = C.muted; c.lineWidth = 2; c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.stroke();
      const spoke = (t, col, w) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + r * Math.cos(t), cy - r * Math.sin(t)); c.stroke(); };
      spoke(0, KD.paint, 5);                                         // the radius, in the colour of the first piece of arc
      if (st.bend < 1) {                                             // segment of length r, bent with curvature q/r, starting upwards from (r, 0)
        const e = st.bend, q = e * e * (3 - 2 * e), pts = [];
        for (let i = 0; i <= 40; i++) { const s = r * i / 40, w = q / r; pts.push(w < 1e-6 ? [cx + r, cy - s] : [cx + r - (1 - Math.cos(w * s)) / w, cy - Math.sin(w * s) / w]); }
        curve(c, pts, KD.paint, 7);
      } else {
        c.lineWidth = 7;
        for (let i = 0; i < a; i++) { c.strokeStyle = tints[i % 2]; c.beginPath(); c.arc(cx, cy, r, -i, -Math.min(a, i + 1), true); c.stroke(); if (i) spoke(i, alpha(C.muted, 0.5), 1); }
        spoke(a, C.ink, 2.5);
        c.strokeStyle = C.ink; c.lineWidth = 1.5; c.beginPath(); c.arc(cx, cy, Math.min(26, r * 0.4), 0, -a, true); c.stroke();
        lab(c, 'r', cx + r / 2, cy + 14, 'center', C.ink);
        handle(c, cx + r * Math.cos(a), cy - r * Math.sin(a));
      }
      // the arc laid out straight, on a ruler graduated in radii (scaled so that the largest circle fits)
      const f = Math.min(1, (W - 40) / (TAU * 10 * k)), x0 = 20, yb = H - 34, rr = r * f;
      for (let i = 0; i < a; i++) { c.fillStyle = tints[i % 2]; c.fillRect(x0 + i * rr, yb - 5, (Math.min(a, i + 1) - i) * rr, 10); }
      c.strokeStyle = C.obj; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x0, yb + 6); c.lineTo(x0 + TAU * rr, yb + 6);
      for (let i = 0; i <= 6; i++) { c.moveTo(x0 + i * rr, yb + 2); c.lineTo(x0 + i * rr, yb + 10); }
      c.moveTo(x0 + TAU * rr, yb - 6); c.lineTo(x0 + TAU * rr, yb + 10); c.stroke();
      if (rr > 15) for (let i = 0; i <= 6; i++) lab(c, String(i), x0 + i * rr - (i === 6 ? 3 : 0), yb + 20, 'center', C.muted, SMALL);
      lab(c, '2π', x0 + TAU * rr + 4, yb - 16, 'center', C.ink);
      lab(c, 'arco disteso, misurato in raggi', x0, yb - 18);
    }
  });
  $('b-radian').addEventListener('click', () => { st.a = 1; st.bend = 0; sim.render(); });
  report();
}

/* ---------- 11. Two ladybirds on a record ----------
   Uniform circular motion: same period T = 60/rpm and same angular velocity ω = 2π/T for both, speed v = ω r.
   The trail behind each ladybird is the arc covered in the last quarter of a turn. */
{
  const ro = readout('ro-record');
  let rot = 0.6, paused = false;                                     // angle of the record (rad), clockwise like a real turntable
  const redraw = () => { report(); sim.render(); };
  const N = slider('r-record-n', v => num(v, 0), () => redraw()), RA = slider('r-record-a', v => num(v, 0) + ' cm', () => redraw()), RB = slider('r-record-b', v => num(v, 0) + ' cm', () => redraw());
  const omega = () => N() * TAU / 60;
  function report() {
    const w = omega();
    ro('Un giro in ' + num(60 / N(), 2) + ' s per tutte e due · ω = ' + num(w, 2) + ' rad/s · v di A = ' + num(w * RA(), 0) + ' cm/s · v di B = ' + num(w * RB(), 0) + ' cm/s');
  }
  const sim = Lab.create($('fig-record'), {
    step(S, dt) { if (!paused) rot = (rot + omega() * dt) % TAU; },
    draw(S, c) {
      const { W, H } = S, KD = Drawings.colours(), R = Math.min(W * 0.33, H * 0.4), k = R / 15, cx = W / 2, cy = H / 2;
      c.fillStyle = KD.wood; c.beginPath(); Drawings.rr(c, cx - R * 1.2, cy - R * 1.14, R * 2.4, R * 2.28, 14); c.fill();   // turntable
      Drawings.record(c, cx, cy, R, rot);
      const KV = 1.35 * k * 15 / 90;                                 // 90 cm/s (rim at 60 rpm) → about 1.35 radii
      for (const [r, role, name, da] of [[RA(), 'paint', 'A', 0], [RB(), 'hot', 'B', 0]]) {
        const a = rot + da, x = cx + r * k * Math.cos(a), y = cy + r * k * Math.sin(a), v = omega() * r;
        c.strokeStyle = KD[role]; c.lineWidth = 4; c.beginPath(); c.arc(cx, cy, r * k, a - Math.PI / 2, a); c.stroke();
        Drawings.ladybird(c, x, y, Math.max(17, 2 * k), a + Math.PI / 2, role);
        arrow(c, x, y, x - v * KV * Math.sin(a), y + v * KV * Math.cos(a), C.v, { width: 4 });
        lab(c, name, x + 17 * Math.cos(a), y + 17 * Math.sin(a), 'center', C.ink);
      }
    }
  });
  $('b-record').addEventListener('click', e => { paused = !paused; e.target.textContent = paused ? 'Riprendi' : 'Pausa'; });
  report();
}

/* ---------- 12. Towards the centre: the centripetal acceleration ----------
   A point moves on a circle of radius r at constant speed v. Its velocities at t and t + Δt are redrawn with a common tail:
   |Δv| = 2 v sin(ωΔt/2), so |Δv|/Δt tends to v²/r when Δt shrinks, and Δv becomes perpendicular to v.
   Δt is given as a percentage of the period. The arrow on the circle is the average acceleration Δv/Δt. */
{
  const ro = readout('ro-centre');
  let a = 0.4, paused = false;
  const redraw = () => { report(); sim.render(); };
  const RR = slider('r-centre-r', v => num(v, 1) + ' m', () => redraw()), V = slider('r-centre-v', v => num(v, 1) + ' m/s', () => redraw()), P = slider('r-centre-dt', v => num(v, 0) + '% di un giro', () => redraw());
  function report() {
    const v = V(), r = RR(), th = P() / 100 * TAU, dt = th * r / v, dv = 2 * v * Math.sin(th / 2);
    ro('Δv/Δt = ' + num(dv / dt, 2) + ' m/s² · v²/r = ' + num(v * v / r, 2) + ' m/s² · angolo tra Δv e la prima velocità: ' + num(90 + th / DEG / 2, 0) + '°');
  }
  const sim = Lab.create($('fig-centre'), {
    step(S, dt) { if (!paused) a = (a + V() / RR() * dt) % TAU; },
    draw(S, c) {
      const { W, H } = S, k = Math.min(W * 0.48, H * 0.72) / 10, c1 = W * 0.3, c2 = W * 0.77, cy = H / 2 + 10, v = V(), r = RR(), th = P() / 100 * TAU;
      Lab.grid(c, W, H, 20, C.grid);
      c.strokeStyle = C.line; c.lineWidth = 1; c.beginPath(); c.moveTo(W * 0.56, 0); c.lineTo(W * 0.56, H); c.stroke();
      c.strokeStyle = C.muted; c.lineWidth = 2; c.beginPath(); c.arc(c1, cy, r * k, 0, TAU); c.stroke();
      // counterclockwise motion: position (cos, −sin), velocity (−sin, −cos) on screen
      const p = t => [c1 + r * k * Math.cos(t), cy - r * k * Math.sin(t)], u = t => [-Math.sin(t), -Math.cos(t)], KV = 1.4 * k;
      const [x1, y1] = p(a), [x2, y2] = p(a + th), u1 = u(a), u2 = u(a + th);
      c.strokeStyle = C.ink; c.lineWidth = 4; c.beginPath(); c.arc(c1, cy, r * k, -a, -(a + th), true); c.stroke();
      dashed(c, x1, y1, c1, cy); dot(c, c1, cy, 4, C.ink);
      arrow(c, x1, y1, x1 + u1[0] * v * KV * 0.7, y1 + u1[1] * v * KV * 0.7, C.v, { width: 3.5 });
      arrow(c, x2, y2, x2 + u2[0] * v * KV * 0.7, y2 + u2[1] * v * KV * 0.7, alpha(C.v, 0.45), { width: 3.5 });
      // average acceleration Δv/Δt, applied at the first point
      const dt = th * r / v, dvx = (u2[0] - u1[0]) * v, dvy = (u2[1] - u1[1]) * v, KA = k;
      const ax = dvx / dt * KA, ay = dvy / dt * KA;
      arrow(c, x1, y1, x1 + ax, y1 + ay, C.a, { width: 4 });
      dot(c, x2, y2, 6, alpha(C.obj, 0.6)); Drawings.ball(c, x1, y1, 8, 0, 'hot');
      // velocities with a common tail
      const K2 = Math.min(W * 0.19, H * 0.36) / 4, q1 = [c2 + u1[0] * v * K2, cy + u1[1] * v * K2], q2 = [c2 + u2[0] * v * K2, cy + u2[1] * v * K2];
      c.strokeStyle = alpha(C.muted, 0.5); c.lineWidth = 1.5; c.beginPath(); c.arc(c2, cy, v * K2, 0, TAU); c.stroke();
      arrow(c, c2, cy, ...q1, C.v, { width: 3.5 }); arrow(c, c2, cy, ...q2, alpha(C.v, 0.45), { width: 3.5 });
      arrow(c, ...q1, ...q2, C.ink, { width: 3, head: 10 });
      if (Math.hypot(q2[0] - q1[0], q2[1] - q1[1]) > 26) { const m = a + th / 2, um = u(m); Lab.vlabel(c, 'Δv', c2 + um[0] * (v * K2 + 18), cy + um[1] * (v * K2 + 18), C.ink); }
      dot(c, c2, cy, 3.5, C.ink);
      lab(c, W < 480 ? 'Il moto' : 'Il moto, con Δv/Δt in viola', 12, 18, 'left', C.ink); lab(c, W < 480 ? 'Le velocità' : 'Le velocità con la coda in comune', W * 0.56 + 10, 18, 'left', C.ink);
    }
  });
  $('b-centre').addEventListener('click', e => { paused = !paused; e.target.textContent = paused ? 'Riprendi' : 'Pausa'; });
  report();
}

/* ---------- 13. The swinging shadow: harmonic motion ----------
   Seen from above: a ball on a plate in uniform circular motion (radius r, period T), lit from the left; its shadow falls on a wall.
   The shadow is the projection of the ball: s = r cos ωt, v = −ω r sin ωt, a = −ω² s (positive upwards on the screen).
   On the right the graph s(t) of the last 8 seconds. The arrows are scaled to their own largest value. */
{
  const ro = readout('ro-shadow'), SPAN = 8;
  let t = 0, paused = false, vec = true;
  const restart = () => { t = 0; report(); sim.render(); };
  const RR = slider('r-shadow-r', v => num(v, 0) + ' cm', () => restart()), T = slider('r-shadow-t', v => num(v, 1) + ' s', () => restart());
  function report() {
    const w = TAU / T(), r = RR(), s = r * Math.cos(w * t);
    ro('s = ' + num(s, 1) + ' cm · v = ' + num(-w * r * Math.sin(w * t), 1) + ' cm/s · a = ' + num(-w * w * s, 1) + ' cm/s² · pulsazione ω = ' + num(w, 2) + ' rad/s');
  }
  let roT = 0;
  const sim = Lab.create($('fig-shadow'), {
    step(S, dt) { if (paused) return; t += dt; if ((roT += dt) > 0.1) { roT = 0; report(); } },
    draw(S, c) {
      const { W, H } = S, KD = Drawings.colours(), narrow = W < 480, k = Math.min(W * 0.15, H * 0.34) / 10, cy = H / 2, r = RR(), w = TAU / T(), th = w * t;
      const cx = (narrow ? 26 : 54) + 10 * k, wx = cx + 10 * k + (narrow ? 34 : 60), s = r * Math.cos(th);
      // beam of light, lamp, wall
      c.save(); c.globalAlpha = 0.16; c.fillStyle = KD.ray; c.fillRect(0, cy - 11.5 * k, wx, 23 * k); c.restore();
      c.fillStyle = KD.fabric2; c.fillRect(0, cy - 11.5 * k, narrow ? 5 : 9, 23 * k);
      c.fillStyle = KD.wall; c.fillRect(wx, cy - 12.5 * k, 9, 25 * k);
      // plate
      c.fillStyle = KD.light; c.beginPath(); c.arc(cx, cy, 11 * k, 0, TAU); c.fill(); c.strokeStyle = KD.metal; c.lineWidth = 2; c.stroke();
      c.strokeStyle = C.muted; c.lineWidth = 1.5; c.setLineDash([4, 4]); c.beginPath(); c.arc(cx, cy, r * k, 0, TAU); c.stroke(); c.setLineDash([]);
      // ball: the angle is measured from the top, clockwise
      const x = cx + r * k * Math.sin(th), y = cy - s * k, rb = Math.max(6, 1.1 * k), L = 7 * k;   // L = length of the longest arrow
      dashed(c, x, y, wx, y);
      if (vec) {
        arrow(c, x, y, x + L * Math.cos(th), y + L * Math.sin(th), alpha(C.v, 0.4), { width: 3 });
        arrow(c, x, y, x - L * Math.sin(th), y + L * Math.cos(th), alpha(C.a, 0.4), { width: 3 });
      }
      Drawings.ball(c, x, y, rb, 0, 'hot');
      c.fillStyle = 'rgba(0,0,0,.55)'; c.fillRect(wx, y - rb, 9, 2 * rb);     // shadow
      if (vec) { arrow(c, wx - 7, y, wx - 7, y + L * Math.sin(th), C.v, { width: 3.5 }); arrow(c, wx + 17, y, wx + 17, y + L * Math.cos(th), C.a, { width: 3.5 }); }
      // graph s(t): its height matches the wall, so the last point is level with the shadow
      const gx = wx + (narrow ? 50 : 62), gw = W - gx - 14, t0 = Math.max(0, t - SPAN), X = v => gx + (v - t0) / SPAN * gw;
      c.strokeStyle = C.grid; c.lineWidth = 1; c.beginPath();
      for (let v = Math.ceil(t0); v <= t0 + SPAN; v++) { c.moveTo(X(v), cy - 11 * k); c.lineTo(X(v), cy + 11 * k); }
      for (const v of [-10, -5, 5, 10]) { c.moveTo(gx, cy - v * k); c.lineTo(gx + gw, cy - v * k); }
      c.stroke();
      c.strokeStyle = C.obj; c.lineWidth = 1.5; c.beginPath(); c.moveTo(gx, cy); c.lineTo(gx + gw, cy); c.moveTo(gx, cy - 11 * k); c.lineTo(gx, cy + 11 * k); c.stroke();
      for (const v of [-10, 0, 10]) lab(c, num(v, 0), gx - 5, cy - v * k, 'right', C.muted, SMALL);
      for (let v = Math.ceil(t0 / 2) * 2; v <= t0 + SPAN; v += 2) lab(c, String(v), X(v), cy + 11 * k + 12, 'center', C.muted, SMALL);
      lab(c, 's (cm)', gx - 6, cy - 11 * k - 13, 'left', C.ink); lab(c, 't (s)', gx + gw, cy + 11 * k + 29, 'right', C.ink);
      const pts = []; for (let i = 0; i <= 200; i++) { const v = t0 + (t - t0) * i / 200; pts.push([X(v), cy - r * Math.cos(w * v) * k]); }
      curve(c, pts, C.ink, 2.5); dot(c, X(t), y, 5, KD.hot);
      if (!narrow) { lab(c, 'luce', 14, cy - 11.5 * k - 13); lab(c, 'parete', wx + 4, cy - 12.5 * k - 12, 'center'); }
    }
  });
  $('b-shadow').addEventListener('click', e => { paused = !paused; e.target.textContent = paused ? 'Riprendi' : 'Pausa'; });
  $('c-shadow').addEventListener('change', e => { vec = e.target.checked; sim.render(); });
  report();
}
}
