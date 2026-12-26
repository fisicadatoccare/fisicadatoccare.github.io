/* Simulations of the chapter "Dinamica dei corpi in rotazione" (rotational dynamics).
   Each { } block is an independent simulation, bound to a <div class="fig"> in corpi-in-rotazione.html.
   Shared conventions (the same as in the previous chapters):
   - physical quantities are in SI units (m, s, kg, N·m, rad/s, kg·m², kg·m²/s); conversion to pixels happens only when drawing;
   - on screen y grows downwards, in the physical world upwards: hence the minus signs;
   - angles, angular velocities, moments and angular momenta are positive anticlockwise. Canvas angles grow clockwise,
     so an object turned by the angle th is drawn with rotation −th;
   - rotational quantities are curved arrows with the colour of the matching linear quantity: red = moment of a force,
     blue = angular velocity, purple = angular acceleration, petrol green = angular momentum;
   - st holds the state of the simulation, step() advances it by dt seconds, draw() draws it.
   g = 9.8 m/s² throughout the chapter. */
{
const $ = id => document.getElementById(id);
const { C, arrow, text, alpha } = Lab;
const num = (x, d) => Lab.num(x, d).replace('-', '−');              // with a real minus sign
const UIF = '600 13px "Atkinson Hyperlegible Next", system-ui, sans-serif';
const SMALL = '500 12px "Atkinson Hyperlegible Next", system-ui, sans-serif';
const BIG = '600 15px "Atkinson Hyperlegible Next", system-ui, sans-serif';
const g = 9.8, DEG = Math.PI / 180, TAU = 2 * Math.PI;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

/* ---------- Shared tools ---------- */

// Colours of the energies, read when drawing because they follow the theme
const tint = {
  get U() { return Drawings.colours().cold; },        // potential energy
  get T() { return Drawings.colours().paint; },       // kinetic energy of translation
  get R() { return Drawings.colours().fabric2; },     // kinetic energy of rotation
  get Q() { return Drawings.colours().hot; }          // thermal energy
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
function readout(id) { const el = $(id); return s => { if (el.textContent !== s) el.textContent = s; }; }

// Descriptive label, with a halo in the background colour
const lab = (c, s, x, y, align = 'left', col = C.muted, font = UIF) => text(c, s, x, y, { align, color: col, font });
function line(c, x1, y1, x2, y2, col, w = 2, dash = []) {
  c.save(); c.strokeStyle = col; c.lineWidth = w; c.setLineDash(dash);
  c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); c.restore();
}
const dot = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };

/* Curved arrow around (x, y) with radius r, in the sense of val (positive = anticlockwise). Its length is proportional to val:
   |val| = full gives an arc of 270°. from = canvas angle of the middle of the arc (default: top). */
function turn(c, x, y, r, val, full, col, w = 4, from = -Math.PI / 2) {
  const sweep = clamp(Math.abs(val) / full, 0, 1) * 1.5 * Math.PI, k = 5 + 1.6 * w;
  if (sweep * r < 3) return;
  const s = val > 0 ? -1 : 1, a0 = from - s * sweep / 2, a1 = from + s * sweep / 2;    // canvas angles grow clockwise
  c.save(); c.strokeStyle = c.fillStyle = col; c.lineWidth = w; c.lineCap = 'round';
  c.beginPath(); c.arc(x, y, r, a0, a1, s < 0); c.stroke();
  c.translate(x + r * Math.cos(a1), y + r * Math.sin(a1)); c.rotate(a1 + s * (Math.PI / 2 + 0.2));
  c.beginPath(); c.moveTo(k, 0); c.lineTo(-k * 0.3, -k * 0.62); c.lineTo(-k * 0.3, k * 0.62); c.closePath(); c.fill();
  c.restore();
}

// Horizontal bars, one row per quantity: rows = [{name, val, max, col, str}], 34 px apart from height y
function bars(c, x, y, w, rows) {
  rows.forEach((r, i) => {
    const yy = y + i * 34;
    lab(c, r.name, x, yy, 'left', C.ink); lab(c, r.str, x + w, yy, 'right', C.ink);
    c.fillStyle = alpha(C.obj, 0.12); c.fillRect(x, yy + 9, w, 9);
    c.fillStyle = r.col; c.fillRect(x, yy + 9, clamp(r.val / r.max, 0, 1) * w, 9);
  });
}

/* Signed rows, one per body: an arrow from a common zero (right = anticlockwise) and its value; the total is thicker.
   rows = [{name, val, total}], 26 px apart from height y; max = value as long as half of the space. */
function signedRows(c, x, y, w, max, rows, unit, dec) {
  const x1 = x + 62, x2 = x + w - 112, x0 = (x1 + x2) / 2, k = (x2 - x1) / 2 / max;
  line(c, x0, y, x0, y + 26 * rows.length, C.obj, 1.5);
  rows.forEach((r, i) => {
    const yy = y + (i + 0.5) * 26;
    if (r.total) line(c, x, y + i * 26, x + w, y + i * 26, C.line, 1);
    lab(c, r.name, x, yy, 'left', C.ink);
    if (Math.abs(r.val * k) >= 2) arrow(c, x0, yy, x0 + r.val * k, yy, C.p, { width: r.total ? 6 : 4, head: r.total ? 17 : 13 });
    else dot(c, x0, yy, r.total ? 5 : 4, C.p);
    lab(c, num(r.val, dec) + ' ' + unit, x + w, yy, 'right', C.ink);
  });
}

// Bar split into coloured parts [[value, colour], ...]; full = value corresponding to the whole width
function splitBar(c, x, y, w, h, parts, full) {
  let px = x;
  c.fillStyle = alpha(C.obj, 0.1); c.fillRect(x, y, w, h);
  for (const [v, col] of parts) { const d = clamp(v / full * w, 0, x + w - px); c.fillStyle = col; c.fillRect(px, y, d, h); px += d; }
  c.strokeStyle = C.obj; c.lineWidth = 1.5; c.strokeRect(x, y, w, h);
}
// Legend of coloured squares [[name, colour], ...] in n columns; returns its height
function legend(c, x, y, w, items, n) {
  items.forEach(([name, col], i) => {
    const lx = x + i % n * w / n, ly = y + Math.floor(i / n) * 19;
    c.fillStyle = col; c.fillRect(lx, ly - 6, 12, 12); lab(c, name, lx + 17, ly, 'left', C.ink, SMALL);
  });
  return Math.ceil(items.length / n) * 19;
}

// Thin spokes that join a ring of radius r to its axis, turned by rot
function spokes(c, x, y, r, rot) {
  const K = Drawings.colours();
  c.save(); c.translate(x, y); c.rotate(rot); line(c, -0.85 * r, 0, 0.85 * r, 0, K.metal, 1.5); line(c, 0, -0.85 * r, 0, 0.85 * r, K.metal, 1.5); c.restore();
  dot(c, x, y, 3, K.rubber);
}

// Two panels: side by side (the first takes the fraction f of the width) or, below 520 px, one above the other (fraction fn of the height)
function panels(S, f = 0.5, fn = 0.5) {
  const { W, H } = S, narrow = W < 520;
  return narrow ? { narrow, a: { x: 0, y: 0, w: W, h: H * fn }, b: { x: 0, y: H * fn, w: W, h: H * (1 - fn) } }
    : { narrow, a: { x: 0, y: 0, w: W * f, h: H }, b: { x: W * f, y: 0, w: W * (1 - f), h: H } };
}
// Background of the experiments seen from above: a floor in a flat colour
function ground(c, r, role = 'soil') { c.fillStyle = Drawings.colours()[role]; c.fillRect(r.x, r.y, r.w, r.h); }

/* Moment of inertia of a body of mass m and radius r (or, for the rod, length 2r): I = β m r² */
const BETA = { sphere: 0.4, disc: 0.5, ring: 1, rod: 1 / 3, rodEnd: 4 / 3 };

/* ---------- The race down a slope (simulations 1 and 8) ----------
   Bodies released together from rest on a slope LEN metres long. A body with I = β m r² that rolls without slipping has
   a = g sin θ / (1 + β), whatever its mass and radius; the static friction it needs is f = m g sin θ · β / (1 + β).
   If f exceeds μ m g cos θ the body slips: a = g (sin θ − μ cos θ), while the friction makes it spin with α r = μ g cos θ / β.
   A body with kind 'block' slides without friction: a = g sin θ.
   Every quantity is known at the time t, so nothing has to be integrated. All the energies are per unit of mass (J/kg).
   o = {fig, kinds, angle(), mu(), radius(i), tag(i), top: angle for which the slope must fit, below: px kept free under the scene,
        change(), extra(c, S, y)}: extra draws below the scene, from the height y. Returns the handle {go, reset, body, ranking, t}. */
const LEN = 2;
function race(o) {
  let t = 0, running = false;
  function body(i, time = t) {
    const th = o.angle() * DEG, sn = Math.sin(th), cs = Math.cos(th), kind = o.kinds[i], beta = BETA[kind] || 0, slips = beta > 0 && beta / (1 + beta) * sn > o.mu() * cs;
    const a = !beta ? g * sn : slips ? g * (sn - o.mu() * cs) : g * sn / (1 + beta), ar = !beta ? 0 : slips ? o.mu() * g * cs / beta : a;   // ar = α r
    const T = Math.sqrt(2 * LEN / a), tt = Math.min(time, T), s = a * tt * tt / 2;
    const Kt = (a * tt) ** 2 / 2, Kr = beta * (ar * tt) ** 2 / 2, U = g * sn * (LEN - s);
    return { s, a, T, slips, v: a * tt, rot: ar * tt * tt / 2 / o.radius(i), Kt, Kr, U, Q: slips ? Math.max(0, g * sn * s - Kt - Kr) : 0, E: g * sn * LEN, home: time >= T };
  }
  const last = () => Math.max(...o.kinds.map((k, i) => body(i).T));
  // position on arrival: bodies with the same time (within 1 ms) share it
  const ranking = () => { const T = o.kinds.map((k, i) => body(i).T); return T.map(x => 1 + T.filter(y => y < x - 1e-3).length); };
  const sim = Lab.create($(o.fig), {
    step(S, dt) { if (running) { t += dt; if (t >= last()) { t = last(); running = false; } o.change(); } },
    draw(S, c) {
      const { W } = S, H = S.H - o.below, n = o.kinds.length, K = Drawings.colours(), th = o.angle() * DEG, cs = Math.cos(th), sn = Math.sin(th);
      const ox = clamp(W * 0.025, 9, 20), oy = clamp(W * 0.05, 20, 34);     // offset between neighbouring lanes, which come towards the viewer
      const ppm = Math.min((W - 60 - (n - 1) * ox - 34) / LEN, (H - 86 - n * oy) / ((LEN + 0.13) * Math.sin(o.top * DEG)));
      const yf = H - 16, x0 = (W - LEN * cs * ppm + (n - 1) * ox) / 2 - 6, e = 0.13,
        y0 = yf - 4 - (n - 0.4) * oy - (LEN + e) * sn * ppm;                 // e = part of the slope beyond the two lines (m)
      const at = (i, s, up = 0) => [x0 - i * ox + s * cs * ppm + up * sn, y0 + i * oy + s * sn * ppm - up * cs];   // point of lane i, up px above the slope
      c.save(); c.beginPath(); c.rect(0, 0, W, H); c.clip();
      Drawings.room(c, W, H, yf, 0, 80);
      Scenery.indoors(c, W, yf, [['picture', 0.66, 0.19, { up: 0.7 }]]);
      // slope: upper surface, then the front face
      const A = at(-0.6, -e), B = at(-0.6, LEN + e), D = at(n - 0.4, LEN + e), F = at(n - 0.4, -e);
      const poly = (col, ...q) => { c.fillStyle = col; c.beginPath(); q.forEach(p => c.lineTo(...p)); c.closePath(); c.fill(); };
      poly(K.rope, F, D, [D[0], yf], [F[0], yf]);
      poly(K.wood, A, B, D, F);
      for (let i = 0; i < n - 1; i++) line(c, ...at(i + 0.5, -e), ...at(i + 0.5, LEN + e), 'rgba(0,0,0,.18)', 1.5);
      for (const s of [0, LEN]) line(c, ...at(-0.6, s), ...at(n - 0.4, s), K.light, 3);
      const place = ranking();
      o.kinds.forEach((kind, i) => {
        const b = body(i), r = o.radius(i) * ppm, [x, y] = at(i, b.s, kind === 'block' ? 0 : r);
        c.save(); c.globalAlpha = 0.18; c.fillStyle = '#000'; c.beginPath(); c.ellipse(...at(i, b.s), r * 0.7, Math.max(2, r * 0.13), th, 0, TAU); c.fill(); c.restore();
        if (kind === 'block') { c.save(); c.translate(x, y); c.rotate(th); Drawings.block(c, 0, 0, 1.9 * r, 1.3 * r); c.restore(); }
        else Drawings.roller(c, x, y, r, b.rot, kind);
        if (b.home && t > 0) { const [hx, hy] = at(i, LEN, 0.9 * r); lab(c, place[i] + '°', hx + r + 7, hy, 'left', C.ink, BIG); }
        else if (t === 0) { const [hx, hy] = at(i, 0, r); lab(c, o.tag(i), hx - r - 6, hy, 'right', C.ink, SMALL); }
      });
      lab(c, 't = ' + num(t, 2) + ' s', W - 14, 22, 'right', C.ink, BIG);
      c.restore();
      if (o.extra) o.extra(c, S, H);
    }
  });
  const R = {
    body, ranking, get t() { return t; }, get over() { return t > 0 && !running; },
    go() { t = 0; running = true; o.change(); sim.play(); },
    reset() { t = 0; running = false; o.change(); sim.render(); }
  };
  return R;
}

/* ---------- 1. The race (at the top of the page) ----------
   Ball, disc and ring. The reader picks a favourite, the slope, and mass and radius of each body: only the shape matters. */
{
  const ro = readout('ro-race'), names = ['la sfera', 'il disco', 'l\'anello'];
  const bodies = [{ m: 1, r: 10 }, { m: 1, r: 10 }, { m: 1, r: 10 }];   // kg, cm
  let R = null, guess = 0, edited = 0;
  const again = () => { if (R) R.reset(); };
  const TH = slider('r-race-a', v => v + '°', again);
  const m = slider('r-race-m', v => num(v, 1) + ' kg', () => { bodies[edited].m = m(); again(); });
  const r = slider('r-race-r', v => v + ' cm', () => { bodies[edited].r = r(); again(); });
  R = race({
    fig: 'fig-race', kinds: ['sphere', 'disc', 'ring'], angle: TH, mu: () => 1, radius: i => bodies[i].r / 100, tag: i => num(bodies[i].m, 1) + ' kg',
    top: 20, below: 0, change: () => report()
  });
  function report() {
    if (!R.over) return ro('La tua previsione: ' + (guess < 3 ? 'vince ' + names[guess] : 'arrivano tutti insieme') + '.');
    ro('Sfera ' + num(R.body(0).T, 2) + ' s, disco ' + num(R.body(1).T, 2) + ' s, anello ' + num(R.body(2).T, 2) + ' s. ' +
      (guess === 0 ? 'Previsione giusta: vince la sfera.' : 'Vince la sfera!') + ' Cambia masse e raggi: riesci a farla perdere?');
  }
  seg('[data-guess]', b => { guess = +b.dataset.guess; R.reset(); });
  seg('[data-edit]', b => {                                          // the two sliders pass to another body
    edited = +b.dataset.edit;
    const q = { ...bodies[edited] };
    setSlider('r-race-m', q.m); setSlider('r-race-r', q.r);
  });
  $('b-race').addEventListener('click', () => R.go());
  $('b-race-reset').addEventListener('click', () => R.reset());
  report();
}

/* ---------- 2. The merry-go-round that starts and stops ----------
   Seen from above, with two seats at rA and rB. The reader chooses the angular acceleration: +α, 0 or −α; ω stays between 0 and 2 rad/s.
   Each seat has velocity v = ω r and tangential acceleration a = α r (the centripetal one is left out).
   The graph ω(t) covers TM seconds; the area below it is the angle travelled, computed exactly for the constant α of each step. */
{
  const TM = 20, WM = 2, seats = [1.2, 2.6], ro = readout('ro-carousel');
  let mode = 1, paused = true, st;
  const A = slider('r-car', v => num(v, 2) + ' rad/s²', () => { report(); sim.render(); });
  const reset = () => { st = { t: 0, w: 0, th: 0, a: 0, pts: [[0, 0]] }; };
  function report() {
    ro('ω = ' + num(st.w, 2) + ' rad/s · α = ' + num(st.a, 2) + ' rad/s² · angolo = area = ' + num(st.th, 1) + ' rad (' + num(st.th / TAU, 2) + ' giri) · velocità di A ' + num(st.w * seats[0], 1) + ' m/s, di B ' + num(st.w * seats[1], 1) + ' m/s');
  }
  reset();
  const sim = Lab.create($('fig-carousel'), {
    step(S, dt) {
      if (paused || st.t >= TM) return;
      dt = Math.min(dt, TM - st.t);
      const w = clamp(st.w + mode * A() * dt, 0, WM);
      st.a = w === st.w ? 0 : mode * A();                             // zero at the two limits
      st.th += (st.w + w) / 2 * dt; st.w = w; st.t += dt;
      st.pts.push([st.t, w]);
      if (st.t >= TM - 1e-9) { st.a = 0; $('b-car').textContent = 'Ricomincia'; }
      report();
    },
    draw(S, c) {
      const { a, b, narrow } = panels(S, 0.48, 0.54), K = Drawings.colours(), k = Math.min(a.w / 7.4, a.h / 7.4), cx = a.w / 2, cy = a.h / 2;
      ground(c, a, 'meadow');
      Drawings.merryGoRound(c, cx, cy, 3 * k, -st.th);
      turn(c, cx, cy, 0.62 * k, st.w, WM, C.v, 4);
      seats.forEach((r, i) => {
        const f = -st.th + i * 0.9 - 0.6, x = cx + r * k * Math.cos(f), y = cy + r * k * Math.sin(f), ux = Math.sin(f), uy = -Math.cos(f);   // u = direction of motion
        c.fillStyle = K[i ? 'fabric' : 'paint']; c.save(); c.translate(x, y); c.rotate(f); c.beginPath(); Drawings.rr(c, -0.22 * k, -0.3 * k, 0.44 * k, 0.6 * k, 5); c.fill(); c.restore();
        const nx = Math.cos(f), ny = Math.sin(f), q = 7;              // the two arrows run side by side
        arrow(c, x + nx * q, y + ny * q, x + nx * q + ux * st.w * r * 0.4 * k, y + ny * q + uy * st.w * r * 0.4 * k, C.v, { width: 4 });
        arrow(c, x - nx * q, y - ny * q, x - nx * q + ux * st.a * r * 1.3 * k, y - ny * q + uy * st.a * r * 1.3 * k, C.a, { width: 4 });
        lab(c, i ? 'B' : 'A', x, y, 'center', C.ink);
      });
      const G = Graphs.axes(c, b.x + 48, b.y + 42, b.w - 72, b.h - (narrow ? 90 : 100), { xmax: TM, ymax: 2.2, yl: 'ω (rad/s)' });
      G.area(st.pts, C.v); G.line(st.pts, C.v); G.dot(st.t, st.w, C.v);
    }
  });
  seg('[data-car]', b => { mode = +b.dataset.car; });
  $('b-car').addEventListener('click', e => {
    if (st.t >= TM - 1e-9) { reset(); paused = true; }
    paused = !paused;
    e.target.textContent = paused ? 'Riprendi' : 'Pausa';
    report(); sim.render();
  });
  $('b-car-reset').addEventListener('click', () => { reset(); paused = true; $('b-car').textContent = 'Fai partire'; report(); sim.render(); });
  report();
}

/* ---------- 3. The rod with two masses ----------
   A very light rod turns in a vertical plane around its middle, with two equal masses m at the distance d from the axis: I = 2 m d².
   A small weight mw falls by DROP metres and unwinds a thread from a drum of radius RD:
   α = mw g RD / (I + mw RD²) and tension T = mw (g − α RD), so the moment on the rod is M = T RD.
   Each launch leaves a point on the graph: I = M / α against d. When the thread ends the rod goes on at constant ω. */
{
  const mw = 0.5, RD = 0.03, DROP = 0.8, ARM = 0.45, ro = readout('ro-rod');
  let d = 0.2, st, geo = null, runs = [];
  const m = slider('r-rod', v => num(v, 1) + ' kg', () => { runs = []; reset(); });
  const I = () => 2 * m() * d * d, al = () => mw * g * RD / (I() + mw * RD * RD), M = () => I() * al();
  const TD = () => Math.sqrt(2 * DROP / (al() * RD));                 // time of the fall
  const clear = () => { st = { t: 0, run: false }; };
  function reset() { clear(); report(); sim.render(); }
  const angle = () => { const t = Math.min(st.t, TD()); return al() * t * t / 2 + al() * t * (st.t - t); };
  function report() {
    const s = 'Distanza ' + num(d * 100, 0) + ' cm · ';
    if (!st.run) return ro(s + 'trascina le masse e premi «Lascia cadere il peso».');
    if (st.t < TD()) return ro(s + 't = ' + num(st.t, 2) + ' s · ω = ' + num(al() * st.t, 1) + ' rad/s');
    ro(s + 'il peso è sceso in ' + num(TD(), 2) + ' s · α = ' + num(al(), 2) + ' rad/s² · M = ' + num(M(), 3) + ' N·m · I = M/α = ' + num(I(), 3) + ' kg·m²');
  }
  clear();
  const sim = Lab.create($('fig-rod'), {
    step(S, dt) {
      if (!st.run) return;
      const before = st.t; st.t += dt;
      if (before < TD() && st.t >= TD()) { runs = runs.filter(q => q[0] !== d); runs.push([d, I()]); }
      if (before < TD()) report();
    },
    hover: (S, p) => geo && Math.abs(Math.hypot(p.x - geo.x, p.y - geo.y) - d * geo.k) < 24,
    down(S, p) { if (!geo || Math.hypot(p.x - geo.x, p.y - geo.y) > (ARM + 0.08) * geo.k) return false; reset(); },
    move(S, p) { d = clamp(Math.round(Math.hypot(p.x - geo.x, p.y - geo.y) / geo.k * 20) / 20, 0.1, 0.4); report(); },
    draw(S, c) {
      const { a, b, narrow } = panels(S, 0.52, 0.6), K = Drawings.colours(), k = Math.min(a.w / 1.15, (a.h - 34) / 1.5), x = a.w / 2, y = 0.53 * k + 6, yf = a.h - 20;
      geo = { x, y, k };
      c.save(); c.beginPath(); c.rect(a.x, a.y, a.w, a.h); c.clip();
      Drawings.room(c, a.w, a.h, yf);
      c.fillStyle = K.wall; c.fillRect(x - 5, y, 10, yf - y); c.fillRect(x - 36, yf - 7, 72, 7);    // stand
      const th = angle(), fall = Math.min(DROP, RD * th), s = 12 + 9 * Math.cbrt(m());
      c.save(); c.translate(x, y); c.rotate(th + 0.35);              // the thread hangs on the right: clockwise rotation
      c.fillStyle = K.metal; c.fillRect(-ARM * k, -3, 2 * ARM * k, 6);
      for (const q of [-1, 1]) { c.fillStyle = K.fabric; c.beginPath(); Drawings.rr(c, q * d * k - s / 2, -s * 0.7, s, s * 1.4, 4); c.fill(); }
      c.restore();
      dot(c, x, y, Math.max(7, RD * k), K.wood); dot(c, x, y, 3, K.rubber);
      const rd = Math.max(7, RD * k), yw = y + (0.1 + fall) * k;      // the drum is drawn at least 7 px wide
      if (st.t < TD()) line(c, x + rd, y, x + rd, yw, K.rope, 2);
      Drawings.weight(c, x + rd, yw, 20, 26);
      if (st.run && st.t < TD()) turn(c, x, y, 0.13 * k, -M(), 0.3, C.F, 4, 2.6);
      c.restore();
      const G = Graphs.axes(c, b.x + 54, b.y + 42, b.w - 78, b.h - (narrow ? 90 : 100), { xmax: 45, ymax: 0.35 * m() + 0.02, xl: 'd (cm)', yl: 'I (kg·m²)', xs: 10 });
      if (runs.length >= 3) G.fn(q => 2 * m() * (q / 100) ** 2, 0, 42, C.muted, { w: 2, dash: [6, 5] });
      for (const q of runs) G.dot(q[0] * 100, q[1], C.ink, 5);
      if (!runs.length) lab(c, 'ogni lancio lascia un punto', b.x + 54 + (b.w - 78) / 2, b.y + 42 + (b.h - 100) / 2, 'center');
    }
  });
  $('b-rod').addEventListener('click', () => { clear(); st.run = true; report(); sim.play(); });
  $('b-rod-reset').addEventListener('click', () => { runs = []; reset(); });
  report();
}

/* ---------- 4. Same mass, different shapes ----------
   Ring, disc, ball (radius 20 cm) and rod (40 cm long) of the same mass, on fixed axes. The same moment M acts on each for TP seconds:
   α = M / I, with I = β m r²; then ω stays constant. The rod can turn around its middle (β = 1/3) or around an end (β = 4/3). */
{
  const r = 0.2, TP = 2, ro = readout('ro-shapes'), list = [['ring', 'anello'], ['disc', 'disco'], ['sphere', 'sfera'], ['rod', 'sbarra']];
  let t = 0, running = false, end = false;
  const reset = () => { t = 0; running = false; report(); sim.render(); };
  const m = slider('r-sh-m', v => num(v, 1) + ' kg', () => reset()), M = slider('r-sh-M', v => num(v, 2) + ' N·m', () => reset());
  const I = i => BETA[i === 3 && end ? 'rodEnd' : list[i][0]] * m() * r * r;
  const w = i => M() / I(i) * Math.min(t, TP), th = i => { const q = Math.min(t, TP); return M() / I(i) * (q * q / 2 + q * (t - q)); };
  function report() {
    ro(t === 0 ? 'Quale si metterà a girare più in fretta?' : t < TP ? 'Il momento agisce su tutti: t = ' + num(t, 1) + ' s di ' + num(TP, 1) + ' s'
      : 'Dopo la spinta: ' + list.map((q, i) => q[1] + ' ' + num(w(i), 1)).join(', ') + ' rad/s. Più grande è I, più piccola è ω.');
  }
  const sim = Lab.create($('fig-shapes'), {
    step(S, dt) { if (running) { t += dt; report(); } },
    draw(S, c) {
      const { W, H } = S, K = Drawings.colours(), cols = W < 520 ? 2 : 4, cw = W / cols, ch = H / (4 / cols), R = Math.min(cw * 0.27, (ch - 92) * 0.36);
      Lab.grid(c, W, H, 20, C.grid);
      list.forEach(([kind, name], i) => {
        const x = (i % cols + 0.5) * cw, y = Math.floor(i / cols) * ch + 34 + (ch - 92) / 2, a = -th(i);
        lab(c, name, x, y - (ch - 92) / 2 - 14, 'center', C.ink, BIG);
        if (kind === 'rod') {                                        // around an end the rod is drawn at half the scale, to stay in its cell
          const L = end ? 1.3 * R : 2 * R;
          c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = K.fabric2; c.beginPath(); Drawings.rr(c, end ? -5 : -R, -6, L + (end ? 5 : 0), 12, 5); c.fill(); c.restore();
          dot(c, x, y, 3.5, K.light);
        } else Drawings.roller(c, x, y, R, a, kind);
        if (kind === 'ring') spokes(c, x, y, R, a);
        if (running && t < TP) turn(c, x, y, 1.22 * R + 4, 1, 3, C.F, 4);
        else if (t > 0) turn(c, x, y, 1.22 * R + 4, w(i), M() * TP / (0.3 * m() * r * r), C.v, 4);
        const by = y + (ch - 92) / 2 + 18, bw = cw * 0.76;
        lab(c, 'I = ' + num(I(i), 3) + ' kg·m²', x, by, 'center', C.ink, SMALL);
        c.fillStyle = alpha(C.obj, 0.12); c.fillRect(x - bw / 2, by + 11, bw, 8);
        c.fillStyle = K.fabric; c.fillRect(x - bw / 2, by + 11, bw * I(i) / (4 / 3 * m() * r * r), 8);
      });
    }
  });
  seg('[data-axis]', b => { end = b.dataset.axis === 'end'; reset(); });
  $('b-shapes').addEventListener('click', () => { t = 0; running = true; sim.play(); });
  $('b-shapes-reset').addEventListener('click', reset);
  report();
}

/* ---------- 5. The pulley with a mass ----------
   Atwood machine whose pulley is a uniform disc of mass mp: I = ½ mp R². The rope does not slip, so
   a = g (m2 − m1) / (m1 + m2 + mp/2), T1 = m1 (g + a), T2 = m2 (g − a), and (T2 − T1) R = I α. The radius cancels out.
   With mp = 0 the two tensions are equal, as in the chapter on the applications of dynamics. The motion ends after 1 m. */
{
  const ro = readout('ro-pulley');
  let t = 0, running = false;
  const reset = () => { t = 0; running = false; report(); sim.render(); };
  const m1 = slider('r-pu1', v => num(v, 1) + ' kg', () => reset()), m2 = slider('r-pu2', v => num(v, 1) + ' kg', () => reset()), mp = slider('r-pum', v => num(v, 1) + ' kg', () => reset());
  function q() {
    const a = g * (m2() - m1()) / (m1() + m2() + mp() / 2), T = a ? Math.sqrt(2 / Math.abs(a)) : Infinity, tt = Math.min(t, T);
    return { a, T, d: a * tt * tt / 2, T1: m1() * (g + a), T2: m2() * (g - a) };   // d > 0: the right one goes down
  }
  function report() {
    const Q = q(), a0 = g * (m2() - m1()) / (m1() + m2());
    if (Math.abs(Q.a) < 1e-9) return ro('Masse uguali: il sistema resta fermo e le tensioni sono uguali.');
    ro('T₁ = ' + num(Q.T1, 1) + ' N · T₂ = ' + num(Q.T2, 1) + ' N · a = ' + num(Math.abs(Q.a), 2) + ' m/s² (con la carrucola senza massa: ' + num(Math.abs(a0), 2) + ' m/s²)' +
      (t >= Q.T ? ' · 1 m in ' + num(Q.T, 2) + ' s' : ''));
  }
  const sim = Lab.create($('fig-pulley'), {
    step(S, dt) { if (running) { t += dt; if (t >= q().T) { t = q().T; running = false; } report(); } },
    draw(S, c) {
      const { W, H } = S, K = Drawings.colours(), Q = q(), R = clamp(W * 0.12, 42, 64), x = W / 2, y = 26 + R, yf = H - 24;
      const size = m => 24 + 16 * Math.sqrt(m), s = [size(m1()), size(m2())], top = y + R + 64, k = Math.max(20, yf - 58 - top - Math.max(...s)), dir = Math.sign(Q.a);
      const at = i => top + (dir ? (dir > 0) === (i === 1) ? Math.abs(Q.d) : 1 - Math.abs(Q.d) : 0.5) * k;   // top of each block
      Drawings.room(c, W, H, yf);
      Scenery.indoors(c, W, yf, [['picture', 0.15, 0.2, { up: 0.5 }], ['plant', 0.92, 0.2]]);
      Drawings.pulley(c, x, y, R * 1.06, Q.d * k / R, 8);
      // the mass of the pulley is shown by the darkness of its disc
      dot(c, x, y, R * 0.98, alpha(K.rubber.startsWith('rgb') ? K.rubber : 'rgb(40,40,70)', mp() / 4 * 0.45));
      c.strokeStyle = K.rope; c.lineWidth = 2.5; c.beginPath(); c.moveTo(x - R, at(0)); c.lineTo(x - R, y); c.arc(x, y, R, Math.PI, 0); c.lineTo(x + R, at(1)); c.stroke();
      const kf = 34 / (4 * g) * 1.7;                                 // pixels per newton
      [[-1, m1(), Q.T1, '1'], [1, m2(), Q.T2, '2']].forEach(([sd, m, T, sub], i) => {
        const xb = x + sd * R, yb = at(i), h = s[i], xa = xb + sd * (h / 2 + 15);
        Drawings.block(c, xb, yb + h, h, h);
        text(c, 'm' + (i ? '₂' : '₁'), xb, yb + h / 2, { align: 'center', halo: alpha(C.paper, 0.5) });
        arrow(c, xa, yb + h / 2, xa, yb + h / 2 - T * kf, C.F, { label: ['T', sub], ldist: 12 });
        arrow(c, xa, yb + h / 2, xa, yb + h / 2 + m * g * kf, C.F, { label: ['P', sub], ldist: 12 });
        arrow(c, x + sd * (R + 9), y, x + sd * (R + 9), y + T * kf, C.F, { width: 3 });       // the same tension pulls the pulley down
        lab(c, num(T, 1) + ' N', x + sd * (R + 20), y + 8, sd > 0 ? 'left' : 'right', C.F);
      });
      if (dir) turn(c, x, y, R * 0.5, -Q.a, 7, C.a, 4);
      lab(c, 't = ' + num(t, 2) + ' s', 14, 22, 'left', C.ink, BIG);
    }
  });
  $('b-pulley').addEventListener('click', () => { t = 0; running = true; report(); sim.play(); });
  $('b-pulley-reset').addEventListener('click', reset);
  report();
}

/* ---------- 6. The flywheel ----------
   A weight m hangs from a rope wound on the axle (radius RA) of a flywheel with I = M RF² (all the mass in the rim).
   φ = angle of the wheel, zero when the rope is completely unwound: then the rope winds up again on the other side, so the weight
   is always RA |φ| above its lowest point and pulls the wheel back towards φ = 0:
   φ″ = −sign(φ) m g RA / (I + m RA²). With friction, a constant moment MF opposes the rotation.
   Integrated with short steps of 0.5 ms. Energies: U = m g RA |φ|, ½ m v², ½ I ω²; the rest of the initial energy is thermal. */
{
  const RF = 0.2, RA = 0.04, H0 = 1, ro = readout('ro-fly');
  let st, running = false;
  const clear = () => { st = { ph: H0 / RA, w: 0, Q: 0, still: false }; running = false; };
  const reset = () => { clear(); report(); sim.render(); };
  const m = slider('r-fl-m', v => num(v, 1) + ' kg', () => reset()), M = slider('r-fl-M', v => num(v, 1) + ' kg', () => reset());
  const rub = () => $('c-fly').checked, I = () => M() * RF * RF, J = () => I() + m() * RA * RA;
  const en = () => ({ U: m() * g * RA * Math.abs(st.ph), T: m() * (RA * st.w) ** 2 / 2, R: I() * st.w ** 2 / 2, Q: st.Q });
  function report() {
    const E = en();
    ro(st.still ? 'L\'attrito ha trasformato tutta l\'energia iniziale in energia termica.'
      : 'ω = ' + num(Math.abs(st.w), 1) + ' rad/s · altezza del peso ' + num(RA * Math.abs(st.ph) * 100, 0) + ' cm · energia del volano ' + num(E.R, 1) + ' J su ' + num(m() * g * H0, 1) + ' J');
  }
  clear();
  const sim = Lab.create($('fig-fly'), {
    step(S, dt) {
      if (!running || st.still) return;
      const n = Math.ceil(dt / 0.0005), h = dt / (n || 1), MF = rub() ? 0.05 * m() * g * RA : 0;
      for (let i = 0; i < n; i++) {
        const w0 = st.w;
        st.w += (-Math.sign(st.ph) * m() * g * RA - Math.sign(st.w) * MF) / J() * h;
        const dph = (w0 + st.w) / 2 * h;
        st.ph += dph; st.Q += MF * Math.abs(dph);
      }
      const E = en();
      if (rub() && E.U + E.T + E.R < 0.02 * m() * g * H0) { st.ph = 0; st.w = 0; st.Q = m() * g * H0; st.still = true; }
      report();
    },
    draw(S, c) {
      const { a, b, narrow } = panels(S, 0.55, 0.68), K = Drawings.colours(), yf = a.h - 20, k = Math.min((yf - 24) / (H0 + 2 * RF + 0.32), a.w / 0.9), x = a.w * 0.5, y = 16 + RF * k, ra = RA * k;
      c.save(); c.beginPath(); c.rect(a.x, a.y, a.w, a.h); c.clip();
      Drawings.room(c, a.w, a.h, yf);
      c.fillStyle = K.wall; c.fillRect(x - 0.36 * k, y - 5, 8, yf - y + 5); c.fillRect(x - 0.36 * k, y - 5, 0.36 * k, 10);   // support behind the wheel
      const side = st.ph >= 0 ? 1 : -1, xw = x + side * ra, low = y + RF * k + 0.06 * k + H0 * k, yw = low - RA * Math.abs(st.ph) * k;
      // canvas angle: when φ > 0 and the weight falls the wheel turns clockwise, because the rope hangs on the right
      Drawings.flywheel(c, x, y, RF * k, -st.ph, ra, 0.1 + 0.05 * M());
      line(c, xw, y, xw, yw, K.rope, 2.5);
      const s = 22 + 8 * m();
      Drawings.weight(c, xw, yw, s, s * 1.2);
      line(c, x + 0.3 * k, low, x + 0.42 * k, low, C.muted, 2); lab(c, '0', x + 0.44 * k, low);
      line(c, x + 0.3 * k, low - H0 * k, x + 0.42 * k, low - H0 * k, C.muted, 2); lab(c, '1 m', x + 0.44 * k, low - H0 * k);
      turn(c, x, y, RF * k * 0.62, st.w, 30, C.v, 4);
      c.restore();
      // four columns; their total height is the initial energy
      const E = en(), full = m() * g * H0, x0 = b.x + 18, w = b.w - 36, y1 = b.y + b.h - (narrow ? 26 : 34), h = b.h - (narrow ? 58 : 84);
      const cols = [['peso: U', E.U, tint.U], ['peso: K', E.T, tint.T], ['volano: K', E.R, tint.R], ['termica', E.Q, tint.Q]];
      cols.forEach(([name, v, col], i) => {
        const cx = x0 + (i + 0.5) * w / 4, cw = w / 4 * 0.6;
        c.fillStyle = alpha(C.obj, 0.1); c.fillRect(cx - cw / 2, y1 - h, cw, h);
        const hh = clamp(v / full, 0, 1) * h; c.fillStyle = col; c.fillRect(cx - cw / 2, y1 - hh, cw, hh);
        lab(c, num(v, 1) + ' J', cx, y1 - h - 11, 'center', C.ink, SMALL); lab(c, name, cx, y1 + 13, 'center', C.ink, SMALL);
      });
    }
  });
  $('c-fly').addEventListener('change', reset);
  $('b-fly').addEventListener('click', () => { if (st.still) clear(); running = true; sim.play(); });
  $('b-fly-reset').addEventListener('click', reset);
  report();
}

/* ---------- 7. The rolling wheel ----------
   Wheel of radius RW that rolls to the right with speed v: ω = v / RW (clockwise). A point at distance r from the centre, at the canvas angle f,
   has velocity (v, 0) + ω r (−sin f, cos f), in canvas axes. The reader can see the translation alone, the rotation alone or both,
   and drag the point; its path is a cycloid when it is on the rim. The wheel starts again from the left when it leaves the view. */
{
  const RW = 0.35, SPAN = 4.2, ro = readout('ro-roll');
  let mode = 'both', paused = false, x = 0, rot = 0, P = { r: RW, f: Math.PI / 2 }, trail = [], geo = null;
  const V = slider('r-roll', v => num(v, 1) + ' m/s', () => { report(); sim.render(); });
  const vt = () => mode === 'rot' ? 0 : V(), w = () => mode === 'tra' ? 0 : V() / RW;
  const vel = (r, f) => ({ x: vt() - w() * r * Math.sin(f), y: w() * r * Math.cos(f) });
  const cx = () => mode === 'rot' ? SPAN / 2 : x;                     // position of the centre (m)
  function report() {
    const u = vel(P.r, P.f + rot);
    ro('Centro: ' + num(vt(), 1) + ' m/s · ω = ' + num(w(), 1) + ' rad/s · punto scelto sulla ruota: ' + num(Math.hypot(u.x, u.y), 2) + ' m/s');
  }
  const restart = () => { x = -RW; trail = []; };
  x = 0.6;
  const sim = Lab.create($('fig-roll'), {
    step(S, dt) {
      if (paused || S.drag) return;
      x += vt() * dt; rot = (rot + w() * dt) % TAU;
      if (x > SPAN + RW) restart();
      trail.push([cx() + P.r * Math.cos(P.f + rot), P.r * Math.sin(P.f + rot)]);
      if (trail.length > 1500) trail.shift();
      report();
    },
    hover: (S, p) => geo && Math.hypot(p.x - geo.x, p.y - geo.y) < geo.R + 10,
    down(S, p) { if (!geo || Math.hypot(p.x - geo.x, p.y - geo.y) > geo.R + 24) return false; this.move(S, p); },
    move(S, p) {
      const dx = p.x - geo.x, dy = p.y - geo.y;
      P = { r: Math.min(RW, Math.hypot(dx, dy) / geo.R * RW), f: Math.atan2(dy, dx) - rot };
      if (P.r > 0.9 * RW) P.r = RW;                                  // it snaps to the rim
      trail = []; report();
    },
    draw(S, c) {
      const { W, H } = S, K = Drawings.colours(), k = Math.min(W / SPAN * (W < 520 ? 1.5 : 1), (H - 90) / (2.4 * RW)), span = W / k, R = RW * k, yf = H - 30;
      // on narrow screens only part of the road fits: the view follows the wheel
      const cam = mode === 'rot' ? SPAN / 2 - span / 2 : clamp(x - span / 2, 0, Math.max(0, SPAN - span)), X = v => (v - cam) * k, gx = X(cx()), gy = yf - R;
      geo = { x: gx, y: gy, R };
      Drawings.landscape(c, W, H, yf, cam, k, { ground: 'road' });
      Scenery.outdoors(c, W, yf, [['tree', 0.45, 0.22], ['house', 0.8, 0.18]], cam * k);
      Drawings.roller(c, gx, gy, R, rot, 'ring'); spokes(c, gx, gy, R, rot);
      c.strokeStyle = K.hot; c.lineWidth = 3; c.lineJoin = 'round'; c.beginPath(); trail.forEach(q => c.lineTo(X(q[0]), gy + q[1] * k)); c.stroke();
      const kv = Math.min(R * 0.9, 70);                    // pixels per m/s
      const put = (r, f, col, wd) => { const u = vel(r, f), px = gx + r * k * Math.cos(f), py = gy + r * k * Math.sin(f); arrow(c, px, py, px + u.x * kv, py + u.y * kv, col, { width: wd }); if (Math.hypot(u.x, u.y) < 1e-6) dot(c, px, py, 5, C.v); };
      for (const [r, f] of [[RW, -Math.PI / 2], [0, 0], [RW, Math.PI / 2]]) put(r, f, alpha(C.v, 0.55), 3);   // top, centre, contact
      // chosen point: its velocity (thick) is the sum of the two dashed ones
      const f = P.f + rot, px = gx + P.r * k * Math.cos(f), py = gy + P.r * k * Math.sin(f), u = vel(P.r, f);
      if (mode === 'both') {
        arrow(c, px, py, px + vt() * kv, py, alpha(C.v, 0.7), { width: 2, dash: [5, 4] });
        arrow(c, px, py, px + (u.x - vt()) * kv, py + u.y * kv, alpha(C.v, 0.7), { width: 2, dash: [5, 4] });
      }
      arrow(c, px, py, px + u.x * kv, py + u.y * kv, C.v, { width: 5 });
      dot(c, px, py, 9, C.ink); dot(c, px, py, 6, K.hot);
    }
  });
  seg('[data-roll]', b => { mode = b.dataset.roll; trail = []; report(); sim.render(); });
  $('b-roll').addEventListener('click', e => { paused = !paused; e.target.textContent = paused ? 'Riprendi' : 'Pausa'; });
  report();
}

/* ---------- 8. The race again, with the energies ----------
   The same race, with the friction coefficient to choose and a block that slides without friction. One bar per body
   splits the initial energy into potential, kinetic (translation and rotation) and thermal. All the bodies have the same mass. */
{
  const ro = readout('ro-energy'), names = ['blocco', 'sfera', 'disco', 'anello'];
  let R = null;
  const again = () => { if (R) R.reset(); };
  const TH = slider('r-en-a', v => v + '°', again), MU = slider('r-en-mu', v => num(v, 2), again);
  R = race({
    fig: 'fig-energy', kinds: ['block', 'sphere', 'disc', 'ring'], angle: TH, mu: MU, radius: () => 0.09, tag: i => names[i],
    top: 30, below: 162, change: () => report(),
    extra(c, S, y) {
      const { W } = S, n = W < 520 ? 2 : 4;
      y += 18 + legend(c, 14, y + 18, W - 28, [['potenziale', tint.U], ['cinetica di traslazione', tint.T], ['cinetica di rotazione', tint.R], ['termica', tint.Q]], n);
      names.forEach((s, i) => {
        const b = R.body(i), yy = y + i * (n === 2 ? 25 : 29);
        lab(c, s, 14, yy + 9, 'left', C.ink);
        splitBar(c, 74, yy, W - 88, 17, [[b.U, tint.U], [b.Kt, tint.T], [b.Kr, tint.R], [b.Q, tint.Q]], b.E);
      });
    }
  });
  function report() {
    const slip = names.filter((s, i) => R.body(i).slips);
    if (R.over) ro('Velocità in fondo: ' + names.map((s, i) => s + ' ' + num(R.body(i).v, 2)).join(', ') + ' m/s.' + (slip.length ? ' Slittano: ' + slip.join(', ') + '.' : ' Nessuno slitta.'));
    else ro(slip.length ? 'Con così poco attrito slittano: ' + slip.join(', ') + '.' : 'L\'attrito basta a far rotolare tutti senza strisciare.');
  }
  $('b-energy').addEventListener('click', () => R.go());
  $('b-energy-reset').addEventListener('click', () => R.reset());
  report();
}

/* ---------- 9. The person who spins ----------
   A person on a frictionless turning platform holds a dumbbell of mass m in each hand, at the distance d from the axis.
   I = I0 + 2 (m + MA/4) d²: I0 = body and platform; the arms (MA kg each) are counted as thin rods, roughly.
   L is fixed by the initial push (ω0 with open arms), so ω = L / I and K = L² / (2 I) grows when the arms close:
   the difference is the work of the muscles. Seen from above and, in the small picture, from the side. */
{
  const I0 = 1.6, MA = 3, D1 = 0.85, D0 = 0.2, ro = readout('ro-spin');
  let d = D1, goal = D1, th = 0;
  const show = () => { report(); sim.render(); };
  const m = slider('r-sp-m', v => num(v, 1) + ' kg', () => show()), W0 = slider('r-sp-w', v => num(v, 1) + ' rad/s', () => show());
  const I = q => I0 + 2 * (m() + MA / 4) * q * q, L = () => W0() * I(D1), w = () => L() / I(d), K = q => L() ** 2 / (2 * I(q));
  function report() {
    ro('I = ' + num(I(d), 2) + ' kg·m² · ω = ' + num(w(), 2) + ' rad/s · L = I ω = ' + num(L(), 2) + ' kg·m²/s · lavoro dei muscoli dall\'inizio: ' + num(K(d) - K(D1), 1) + ' J');
  }
  const sim = Lab.create($('fig-spin'), {
    step(S, dt) {
      const before = d;
      d += clamp(goal - d, -0.8 * dt, 0.8 * dt); th = (th + w() * dt) % TAU;
      if (d !== before) report();
    },
    draw(S, c) {
      const { a, b, narrow } = panels(S, 0.62, 0.56), Kc = Drawings.colours();
      ground(c, a, 'parquet');
      // seen from above
      const aw = a.w * 0.62, k = Math.min(aw / 2.35, a.h / 2.35), x = aw / 2, y = a.h / 2 + 4, s = 0.46 * k, dir = -th;
      Drawings.merryGoRound(c, x, y, 0.45 * k, dir);
      const r = d * k, bell = (1.5 + 2.2 * Math.cbrt(m())) * k / 80;
      Drawings.personTop(c, x, y, s, dir, { hands: [[0, -d * k / s], [0, d * k / s]], skin: '#a66a4a' });
      for (const q of [-1, 1]) if (m() > 0) {                         // dumbbells, seen from above
        const hx = x - q * r * Math.sin(dir), hy = y + q * r * Math.cos(dir);
        for (const e of [-1, 1]) dot(c, hx + e * bell * Math.cos(dir), hy + e * bell * Math.sin(dir), bell, Kc.rubber);
      }
      turn(c, x, y, 1.03 * k, L(), 18, C.p, 5); turn(c, x, y, 0.6 * k, w(), 10, C.v, 4, Math.PI / 2);
      lab(c, 'L', x, y - 1.03 * k - 1, 'center', C.p, BIG); lab(c, 'ω', x, y + 0.6 * k + 15, 'center', C.v, BIG);
      lab(c, 'dall\'alto', 10, 16, 'left', C.ink, SMALL);
      // seen from the side: one arm forward and one back, as far as they are stretched
      const x2 = aw + (a.w - aw) / 2, h = Math.min(a.h * 0.62, (a.w - aw) * 1.05), yf = a.h * 0.86;
      c.fillStyle = C.paper; c.beginPath(); Drawings.rr(c, aw + 2, 26, a.w - aw - 10, a.h - 38, 10); c.fill();
      lab(c, 'di lato', x2, 16, 'center', C.ink, SMALL);
      const top = Drawings.swivel(c, x2, yf, 0.42 * h), open = (d - D0) / (D1 - D0), hx = 0.1 + 0.25 * open, hy = 0.66 + 0.14 * open;
      const J = { ...People.joints({ pose: 'standing' }), hands: [{ x: hx, y: hy }, { x: -hx, y: hy }], palm: 0, lean: 0 };
      People.draw(c, x2, top, h, { pose: J, head: 'short-1', torso: 'tshirt', shirt: 'paint', skin: '#a66a4a', shoe: 'tennis' });
      if (m() > 0) for (const q of [-1, 1]) { const e = bell * 0.8, px = x2 + q * (hx + 0.03) * h; dot(c, px, top - hy * h - e, e, Kc.rubber); dot(c, px, top - hy * h + e, e, Kc.rubber); }
      bars(c, b.x + 16, b.y + (narrow ? 20 : (b.h - 130) / 2), b.w - 32, [
        { name: 'I', val: I(d), max: 10, col: Kc.fabric, str: num(I(d), 2) + ' kg·m²' }, { name: 'ω', val: w(), max: 10, col: C.v, str: num(w(), 2) + ' rad/s' },
        { name: 'L', val: L(), max: 20, col: C.p, str: num(L(), 2) + ' kg·m²/s' }, { name: 'K', val: K(d), max: 96, col: tint.R, str: num(K(d), 1) + ' J' }]);
    }
  });
  $('b-sp-close').addEventListener('click', () => { goal = D0; });
  $('b-sp-open').addEventListener('click', () => { goal = D1; });
  report();
}

/* ---------- 10. A disc that falls onto another ----------
   Two discs of radius RD on the same frictionless axis, I = ½ m RD². The upper one falls (HF metres, slowed down for clarity) while both spin freely;
   on contact friction brings them to the same ω in TF seconds, changing both at a constant rate:
   ω = (I1 ω1 + I2 ω2) / (I1 + I2). L is conserved, part of K becomes thermal energy. */
{
  const RD = 0.2, FALL = 0.5, TF = 0.9, ro = readout('ro-drop');
  let t = 0, running = false, a1 = 0, a2 = 0;
  const reset = () => { t = 0; running = false; report(); sim.render(); };
  const m1 = slider('r-dr1', v => num(v, 1) + ' kg', () => reset()), m2 = slider('r-dr2', v => num(v, 1) + ' kg', () => reset());
  const w1 = slider('r-drw1', v => num(v, 0) + ' rad/s', () => reset()), w2 = slider('r-drw2', v => num(v, 0) + ' rad/s', () => reset());
  const I1 = () => m1() * RD * RD / 2, I2 = () => m2() * RD * RD / 2;
  function now() {
    const f = clamp((t - FALL) / TF, 0, 1), wf = (I1() * w1() + I2() * w2()) / (I1() + I2()), u = w1() + (wf - w1()) * f, v = w2() + (wf - w2()) * f;
    const K0 = (I1() * w1() ** 2 + I2() * w2() ** 2) / 2, K1 = I1() * u * u / 2, K2 = I2() * v * v / 2;
    return { u, v, wf, K0, K1, K2, Q: Math.max(0, K0 - K1 - K2) };
  }
  function report() {
    const q = now();
    ro(t < FALL + TF ? 'Disco sotto: ω₁ = ' + num(q.u, 1) + ' rad/s · disco sopra: ω₂ = ' + num(q.v, 1) + ' rad/s'
      : 'Girano insieme a ' + num(q.wf, 1) + ' rad/s. Energia cinetica: da ' + num(q.K0, 2) + ' J a ' + num(q.K1 + q.K2, 2) + ' J.');
  }
  const sim = Lab.create($('fig-drop'), {
    step(S, dt) { if (running) t += dt; const q = now(); a1 += q.u * dt; a2 += q.v * dt; if (running) report(); },
    draw(S, c) {
      const { W, H } = S, K = Drawings.colours(), hs = H - 164, yf = hs - 14, x = W / 2, R = Math.min(W * 0.27, 130), q = now();
      const th = m => 7 + 5 * m, y1 = yf - 32 - th(m1()), rest = y1 - th(m2()), y2 = rest - (1 - clamp(t / FALL, 0, 1) ** 2) * Math.max(20, rest - 0.28 * R - 30);
      Drawings.room(c, W, hs, yf);
      Scenery.indoors(c, W, yf, [['picture', 0.16, 0.22, { up: 0.52, wide: true }], ['bookcase', 0.89, 0.48, { wide: true }]]);
      c.fillStyle = K.rubber; c.fillRect(x - 5, 20, 10, yf - 20); c.fillRect(x - 40, yf - 8, 80, 8);   // axis and base
      Drawings.flatDisc(c, x, y1, R, th(m1()), -a1, 'paint');
      if (y2 < rest - 1) { c.fillStyle = K.rubber; c.fillRect(x - 5, y2, 10, y1 - y2); }
      Drawings.flatDisc(c, x, y2, R, th(m2()), -a2, 'fabric');
      c.fillStyle = K.rubber; c.fillRect(x - 5, 20, 10, y2 - 20);
      lab(c, 'disco 2', x + R + 12, y2 + 6, 'left', C.ink); lab(c, 'disco 1', x + R + 12, y1 + 8 + (y2 > rest - 12 ? 14 : 0), 'left', C.ink);
      const L1 = I1() * q.u, L2 = I2() * q.v;
      signedRows(c, 14, hs + 10, W - 28, 1.7, [{ name: 'L₁', val: L1 }, { name: 'L₂', val: L2 }, { name: 'totale', val: L1 + L2, total: true }], 'kg·m²/s', 2);
      const y = hs + 104;
      legend(c, 14, y, W - 28, [['K disco 1', K.paint], ['K disco 2', K.fabric], ['termica', tint.Q]], 3);
      if (q.K0 > 0) splitBar(c, 14, y + 16, W - 28, 18, [[q.K1, K.paint], [q.K2, K.fabric], [q.Q, tint.Q]], q.K0);
    }
  });
  $('b-drop').addEventListener('click', () => { t = 0; running = true; sim.play(); });
  $('b-drop-reset').addEventListener('click', reset);
  report();
}

/* ---------- 11. Jumping on the merry-go-round ----------
   Merry-go-round of radius RG, a uniform disc of mass MG, at rest on a frictionless pivot. A person of mass MP runs to the right along a line
   that passes b metres below the centre (b < 0: above) and grabs the edge where the line meets it. About the pivot L = MP v b before and after, so
   ω = MP v b / (½ MG RG² + MP r²). On board the person can walk to another distance r: L stays the same, ω changes.
   The momentum is not conserved, because the pivot pushes on the merry-go-round. */
{
  const RG = 2, MG = 100, MP = 60, X0 = -5, ro = readout('ro-jump');
  let st;
  const clear = () => { st = { x: X0, on: false, run: false, r: RG, f: 0, th: 0, ph: 0 }; };
  const reset = () => { clear(); report(); sim.render(); };
  const V = slider('r-ju-v', v => num(v, 1) + ' m/s', () => reset()), B = slider('r-ju-b', v => num(v, 1) + ' m', () => reset());
  const GO = slider('r-ju-r', v => num(v, 1) + ' m', () => sim.render());
  const IG = MG * RG * RG / 2, L = () => MP * V() * B(), w = () => st.on ? L() / (IG + MP * st.r ** 2) : 0;
  function report() {
    ro(!st.on ? 'L della persona rispetto al perno = m v b = ' + num(L(), 0) + ' kg·m²/s' + (Math.abs(B()) < 0.05 ? '. Corre dritta verso il centro: la giostra girerà?' : '')
      : 'ω = ' + num(w(), 2) + ' rad/s · persona a ' + num(st.r, 1) + ' m dal centro · L totale = ' + num(L(), 0) + ' kg·m²/s');
  }
  clear();
  const sim = Lab.create($('fig-jump'), {
    step(S, dt) {
      if (st.run && !st.on) {
        st.x += V() * dt; st.ph += V() * 3 * dt;
        const edge = -Math.sqrt(RG * RG - B() ** 2);
        if (st.x >= edge) { st.on = true; st.x = edge; st.f = Math.atan2(-B(), edge); setSlider('r-ju-r', RG); }
        report();
      }
      if (st.on) {
        const before = st.r;
        st.r += clamp(GO() - st.r, -0.7 * dt, 0.7 * dt);
        if (st.r !== before) { st.ph += 4 * dt; report(); }
        st.th += w() * dt;
      }
    },
    draw(S, c) {
      const { W, H } = S, hs = H - 108, k = Math.min(W / 8.2, hs / 4.7), cx = W / 2 + 1.45 * k, cy = hs / 2, s = 0.62 * k;
      ground(c, { x: 0, y: 0, w: W, h: hs }, 'meadow');
      Drawings.merryGoRound(c, cx, cy, RG * k, -st.th);
      const yl = cy + B() * k, look = { shirt: 'hot', skin: '#a66a4a' };
      if (!st.on) {
        const x = cx + st.x * k;
        line(c, x, yl, W, yl, C.ink, 1.5, [6, 5]);
        if (Math.abs(B()) > 0.05) { line(c, cx, cy, cx, yl, C.ink, 3); lab(c, 'b', cx + 9, (cy + yl) / 2, 'left', C.ink, BIG); }
        arrow(c, x, yl, x + V() * 0.32 * k + 0.3 * k, yl, C.v, { width: 4, label: ['v'] });
        Drawings.personTop(c, x, yl, s, 0, { ...look, ph: st.ph, hands: [[0.35 * Math.sin(st.ph), -0.55], [-0.35 * Math.sin(st.ph), 0.55]] });
      } else {
        const f = -(st.f + st.th), x = cx + st.r * k * Math.cos(f), y = cy + st.r * k * Math.sin(f), out = GO() > st.r + 0.01;
        Drawings.personTop(c, x, y, s, f + (out ? 0 : Math.PI), { ...look, ph: Math.abs(GO() - st.r) > 0.01 ? st.ph : 0, hands: [[0.3, -0.45], [0.3, 0.45]] });
        turn(c, cx, cy, 0.8 * k, w(), 3, C.v, 4);
      }
      dot(c, cx, cy, 4, C.ink);
      const Lg = IG * w(), Lp = L() - Lg;
      signedRows(c, 14, hs + 20, W - 28, 600, [{ name: 'persona', val: Lp }, { name: 'giostra', val: Lg }, { name: 'totale', val: L(), total: true }], 'kg·m²/s', 0);
    }
  });
  $('b-jump').addEventListener('click', () => { if (st.on || st.run) clear(); st.run = true; report(); sim.play(); });
  $('b-jump-reset').addEventListener('click', reset);
  report();
}

/* ---------- 12. The wheel turned upside down ----------
   A person at rest on a frictionless platform holds a spinning wheel: Lw = IW ωw along its axis, at first vertical (upwards).
   When the axis is tilted by the angle θ the vertical part of Lw becomes Lw cos θ. No external moment acts around the vertical axis,
   so person and platform take the difference: Lp = Lw (1 − cos θ), ωp = Lp / IP. (The horizontal part is not conserved: the floor supplies it.)
   Left: seen from above, where the tilted wheel is an ellipse of ratio cos θ; right: the angular momenta along the vertical axis. */
{
  const IW = 0.18, IP = 2.8, RWH = 0.3, ro = readout('ro-flip');
  let th = 0, goal = 0, spin = 0, turned = 0, auto = false;
  const WW = slider('r-fw', v => num(v, 0) + ' rad/s', () => { report(); sim.render(); });
  const TI = slider('r-ft', v => num(v, 0) + '°', () => { if (!auto) { th = goal = TI(); } report(); sim.render(); });
  const Lw = () => IW * WW(), cs = () => Math.cos(th * DEG), Lp = () => Lw() * (1 - cs()), wp = () => Lp() / IP;
  function report() {
    ro('Lungo la verticale: ruota ' + num(Lw() * cs(), 2) + ', persona ' + num(Lp(), 2) + ', totale ' + num(Lw(), 2) + ' kg·m²/s · la persona gira a ' + num(wp(), 2) + ' rad/s');
  }
  const sim = Lab.create($('fig-flip'), {
    step(S, dt) {
      if (th !== goal) { th += clamp(goal - th, -100 * dt, 100 * dt); auto = true; setSlider('r-ft', th); auto = false; report(); }
      spin = (spin + WW() * dt) % TAU; turned = (turned + wp() * dt) % TAU;
    },
    draw(S, c) {
      const { a, b, narrow } = panels(S, 0.52, 0.5), K = Drawings.colours(), k = Math.min(a.w, a.h) / 2.15, x = a.w / 2, y = a.h / 2, s = 0.46 * k, dir = -turned - Math.PI / 2;
      ground(c, a, 'parquet');
      Drawings.merryGoRound(c, x, y, 0.45 * k, dir);
      // the axle tilts sideways: the hands hold its two ends, one above the other when it is vertical
      const F = 0.6, sd = 0.16 * Math.sin(th * DEG), hand = q => [F * k / s, q * sd * k / s];
      const e = cs(), wheel = () => {
        c.save(); c.translate(x, y); c.rotate(dir); c.translate(F * k, 0);
        if (Math.abs(e) < 0.06) { c.fillStyle = K.rubber; c.fillRect(-RWH * k, -3, 2 * RWH * k, 6); }              // seen edge-on
        else { c.scale(1, e); Drawings.wheel(c, 0, 0, RWH * k, -spin); }   // a negative ratio also reverses the rotation, as it must
        c.restore();
      };
      wheel();
      Drawings.personTop(c, x, y, s, dir, { hands: [hand(-1), hand(1)], shirt: 'fabric', hair: 'wood', skin: '#e0b08c' });
      const wx = x + F * k * Math.cos(dir), wy = y + F * k * Math.sin(dir);
      turn(c, wx, wy, (RWH + 0.07) * k, Lw() * e, 6, C.p, 4, dir); turn(c, x, y, 0.33 * k + 8, Lp(), 10, C.p, 4, dir + Math.PI);
      lab(c, 'dall\'alto', 10, 16, 'left', C.ink, SMALL);
      // angular momenta along the vertical: from −Lw to 2 Lw around the zero line
      const y1 = b.y + 34, h = b.h - (narrow ? 62 : 84), y0 = y1 + h * 0.64, ks = h * 0.3 / (IW * 20);
      line(c, b.x + 14, y0, b.x + b.w - 14, y0, C.obj, 1.5);
      lab(c, 'momento angolare, di lato', b.x + b.w / 2, b.y + 16, 'center', C.ink, SMALL);
      [['ruota', Lw() * e], ['persona', Lp()], ['totale', Lw()]].forEach(([name, v], i) => {
        const cx = b.x + 14 + (i + 0.5) * (b.w - 28) / 3;
        if (i === 0 && Math.abs(Math.sin(th * DEG)) > 0.03) {         // the whole vector of the wheel, tilted with its axis
          const tx = cx + Lw() * Math.sin(th * DEG) * ks, ty = y0 - Lw() * e * ks;
          arrow(c, cx, y0, tx, ty, alpha(C.p, 0.4), { width: 4 }); line(c, tx, ty, cx, ty, C.muted, 1.5, [4, 4]);
        }
        if (Math.abs(v) * ks > 2) arrow(c, cx, y0, cx, y0 - v * ks, C.p, { width: i === 2 ? 7 : 5 }); else dot(c, cx, y0, 5, C.p);
        lab(c, name, cx, b.y + b.h - 14, 'center', C.ink);
      });
    }
  });
  $('b-flip').addEventListener('click', () => { goal = goal > 90 ? 0 : 180; });
  report();
}
}
