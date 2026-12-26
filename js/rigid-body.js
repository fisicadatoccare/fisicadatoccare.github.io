/* Simulations of the chapter "L'equilibrio del corpo rigido" (equilibrium of a rigid body).
   Each { } block is an independent simulation, bound to a <div class="fig"> in corporigido.html.
   Shared conventions:
   - physical quantities are in SI units (m, kg, N, N·m); conversion to pixels happens only when drawing;
   - on screen y grows downwards, in the physical world upwards: hence the minus signs;
   - moments are signed numbers: positive anticlockwise, negative clockwise. They are not drawn as vectors, so they have
     two soft colours of their own (see tint), while red is reserved for the forces;
   - the arm b of a force is the distance between the pole and the line of action (dashed);
   - st holds the state of the simulation, step() advances it by dt seconds, draw() draws it.
   g = 9.8 m/s² throughout the chapter. */
{
const $ = id => document.getElementById(id);
const { C, arrow, text, alpha } = Lab;
const num = (x, d) => Lab.num(x, d).replace('-', '−');              // with a real minus sign
const UIF = '600 13px "Atkinson Hyperlegible Next", system-ui, sans-serif';
const SMALL = '500 12px "Atkinson Hyperlegible Next", system-ui, sans-serif';
const g = 9.8, DEG = Math.PI / 180, TAU = 2 * Math.PI;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const snap = (x, s) => Math.round(x / s) * s;
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

/* ---------- Shared tools ---------- */

// Colours of the moments, read when drawing because they follow the theme
const tint = {
  get ccw() { return Drawings.colours().fabric; },    // anticlockwise, positive
  get cw() { return Drawings.colours().hot; }         // clockwise, negative
};
const tintOf = M => M > 0 ? tint.ccw : tint.cw;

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
// Readout line below a figure: writes to the page only when the text changes
function readout(id) { const el = $(id); return s => { if (el.textContent !== s) el.textContent = s; }; }

// Descriptive label in grey, with a halo in the background colour
const lab = (c, s, x, y, align = 'left', col = C.muted, font = UIF) => text(c, s, x, y, { align, color: col, font });
function line(c, x1, y1, x2, y2, col, w = 2, dash = []) {
  c.save(); c.strokeStyle = col; c.lineWidth = w; c.setLineDash(dash);
  c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); c.restore();
}
const dashed = (c, x1, y1, x2, y2, col = C.muted, w = 1.5) => line(c, x1, y1, x2, y2, col, w, [6, 5]);
// Round handle that can be dragged
function knob(c, x, y, r = 8) {
  c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = C.paper; c.fill();
  c.strokeStyle = C.ink; c.lineWidth = 2.5; c.stroke();
}
// Pole of the moments: a cross in a circle, with its name
function pole(c, x, y, name = 'polo', dy = 22) {
  knob(c, x, y, 8);
  line(c, x - 4, y, x + 4, y, C.ink); line(c, x, y - 4, x, y + 4, C.ink);
  if (name) lab(c, name, x, y + dy, 'center', C.ink);
}
// Centre of gravity: disc with two dark and two light quarters
function centre(c, x, y, r = 8, name = 'G') {
  c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = C.paper; c.fill();
  c.fillStyle = C.ink;
  for (const a of [0, Math.PI]) { c.beginPath(); c.moveTo(x, y); c.arc(x, y, r, a, a + Math.PI / 2); c.closePath(); c.fill(); }
  c.beginPath(); c.arc(x, y, r, 0, TAU); c.strokeStyle = C.ink; c.lineWidth = 2; c.stroke();
  if (name) lab(c, name, x + r + 6, y - r, 'left', C.ink);
}
// Curved arrow around (x, y) in the sense of the moment M
function turn(c, x, y, r, M, w = 4) {
  if (Math.abs(M) < 1e-9) return;
  const s = M > 0 ? -1 : 1, a0 = -Math.PI / 2 - s * 1.1, a1 = -Math.PI / 2 + s * 0.9;   // canvas angles: they grow clockwise
  const x1 = x + r * Math.cos(a1), y1 = y + r * Math.sin(a1), t = a1 + s * Math.PI / 2, k = 5 + 1.6 * w;
  c.save(); c.strokeStyle = c.fillStyle = tintOf(M); c.lineWidth = w; c.lineCap = 'round';
  c.beginPath(); c.arc(x, y, r, a0, a1, s < 0); c.stroke();
  c.translate(x1, y1); c.rotate(t + s * 0.2);
  c.beginPath(); c.moveTo(k, 0); c.lineTo(-k * 0.3, -k * 0.62); c.lineTo(-k * 0.3, k * 0.62); c.closePath(); c.fill();
  c.restore();
}
/* Arm of the force applied at A = {x, y} with direction (ux, uy) (unit vector, px) with respect to the pole O.
   Draws the line of action, the arm with its right angle, and returns the arm in pixels. ext = half length of the line drawn;
   far = −1 writes the name on the other side of the arm. */
function arm(c, O, A, ux, uy, ext, name = 'b', far = 1) {
  const s = (O.x - A.x) * ux + (O.y - A.y) * uy, H = { x: A.x + s * ux, y: A.y + s * uy }, b = dist(O, H);
  dashed(c, A.x - ux * ext, A.y - uy * ext, A.x + ux * ext, A.y + uy * ext, alpha(C.F, 0.7));
  if (b > 3) {
    const nx = (O.x - H.x) / b, ny = (O.y - H.y) / b, q = Math.min(9, b * 0.5), v = s > 0 ? -1 : 1;
    line(c, O.x, O.y, H.x, H.y, C.ink, 3);
    c.strokeStyle = C.ink; c.lineWidth = 1.5; c.beginPath();
    c.moveTo(H.x + nx * q, H.y + ny * q); c.lineTo(H.x + nx * q + v * ux * q, H.y + ny * q + v * uy * q); c.lineTo(H.x + v * ux * q, H.y + v * uy * q); c.stroke();
    if (name && b > 18) lab(c, name, (O.x + H.x) / 2 - v * far * ux * 13, (O.y + H.y) / 2 - v * far * uy * 13, 'center', C.ink);
  }
  return b;
}
/* Signed horizontal bars, one row for each moment, growing right (anticlockwise) or left (clockwise) from a middle line.
   rows = [{name, val, total}], full = moment corresponding to half the width; rows are 25 px apart, starting at y. */
function rows(c, x, y, w, items, full, dec = 1) {
  const left = 74, right = 84, x0 = x + left + (w - left - right) / 2, half = (w - left - right) / 2;
  lab(c, 'orario −', x0 - 8, y - 6, 'right', tint.cw, SMALL); lab(c, '+ antiorario', x0 + 8, y - 6, 'left', tint.ccw, SMALL);
  items.forEach((r, i) => {
    const yy = y + 18 + i * 25, d = clamp(r.val / full, -1, 1) * half;
    if (r.total) line(c, x, yy - 13, x + w, yy - 13, C.obj, 1.5);
    c.fillStyle = tintOf(r.val); c.fillRect(Math.min(x0, x0 + d), yy - 7, Math.abs(d), 14);
    lab(c, r.name, x, yy, 'left', C.ink);
    lab(c, num(r.val, dec) + ' N·m', x + w, yy, 'right', C.ink);
  });
  line(c, x0, y + 4, x0, y + 8 + items.length * 25, C.obj, 1.5);
}

/* ---------- Simulations 1 and 11: a crate on a plank that sticks out of a terrace ----------
   Axis x (m) along the plank, with the origin at the edge of the terrace and x > 0 over the drop. The plank (length PL) sticks out by s,
   so its centre of gravity is at xG = s − PL/2. It tips over when the moments of the two weights about the edge add up clockwise:
   M·x > m·(PL/2 − s). Then it turns about the edge with angular acceleration (total moment)/(moment of inertia), until its end rests
   on the mattress, DROP metres below; if the crate is brought back it returns flat. The crate is treated as a point
   at the height of the plank, and friction keeps it from sliding (the slope stays below 25°).
   o = {fig, start: first position of the crate, M(), s(), m(): crate mass, overhang, plank mass; forces: true draws forces and moments; report(state), extra(c, geometry)} */
const PL = 5, DROP = 0.42, CRATE = 0.6;
function plankSim(o) {
  const st = { x: o.start, th: 0, w: 0, goal: null };
  const total = () => g * (o.m() * (PL / 2 - o.s()) - o.M() * st.x);                  // moment about the edge (N·m), with the plank flat
  const thMax = () => Math.asin(Math.min(0.42, DROP / o.s()));
  const span = () => [o.s() - PL + CRATE / 2, o.s() - CRATE / 2];     // allowed positions of the crate
  const place = x => { st.x = clamp(x, ...span()); o.report(st); };
  let geo = null, grab = 0;
  const sim = Lab.create($(o.fig), {
    resize(S) {
      const k = Math.min(S.W / 7.1, 118), top = S.H - (o.forces ? 128 : 0);
      geo = { k, x0: S.W * 0.5 + 0.95 * k, y0: top - 1.35 * k, ground: top - 0.42 * k, W: S.W, H: S.H };
    },
    step(S, dt) {
      if (st.goal !== null) {                                         // crate moving by itself towards the chosen point
        const d = st.goal - st.x; st.x += clamp(d, -1.6 * dt, 1.6 * dt);
        if (Math.abs(st.goal - st.x) < 1e-6) st.goal = null;
      }
      const xG = o.s() - PL / 2, I = o.m() * (PL * PL / 12 + xG * xG) + o.M() * (st.x * st.x + CRATE * CRATE / 6);
      const top = thMax(), M = total();
      st.w += (Math.abs(M) < 1e-6 ? 0 : -M * Math.cos(st.th) / I) * dt; st.w *= Math.exp(-0.6 * dt);
      st.th += st.w * dt;
      if (st.th <= 0) { st.th = 0; st.w = 0; }
      if (st.th >= top) { st.th = top; st.w = Math.min(0, -0.2 * st.w); if (Math.abs(st.w) < 0.05) st.w = 0; }
      o.report(st);
    },
    down(S, p) {
      const q = local(p);
      if (Math.abs(q - st.x) > 0.55 || Math.abs(p.y - yAt(st.x)) > 0.9 * geo.k) return false;
      grab = q - st.x; st.goal = null;
    },
    move(S, p) { place(local(p) - grab); },
    hover(S, p) { return Math.abs(local(p) - st.x) < CRATE / 2 && Math.abs(p.y - yAt(st.x) + 0.3 * geo.k) < 0.4 * geo.k; },
    draw(S, c) {
      const { W, H } = S, { k, x0, y0, ground } = geo, KD = Drawings.colours(), sp = 0.09 * k;
      Drawings.landscape(c, W, o.forces ? H - 118 : H, ground, 0, k, { ground: 'lawn' });
      Scenery.outdoors(c, W, ground, [['umbrellaPine', 0.89, 0.36]]);
      // terrace: wall with a floor slab whose edge is the origin; the mattress is DROP below the plank's end
      c.fillStyle = KD.wall; c.fillRect(0, y0, x0 - 0.12 * k, ground - y0);
      c.strokeStyle = 'rgba(0,0,0,.12)'; c.lineWidth = 1.5; c.beginPath();
      for (let r = 0, y = y0 + 0.36 * k; y < ground; y += 0.2 * k, r++) { c.moveTo(0, y); c.lineTo(x0 - 0.12 * k, y); for (let x = x0 - 0.12 * k - (r % 2 ? 0.25 : 0.5) * k; x > 0; x -= 0.5 * k) { c.moveTo(x, y); c.lineTo(x, Math.min(ground, y + 0.2 * k)); } }
      c.stroke();
      c.fillStyle = KD.stone; c.fillRect(0, y0, x0, 0.16 * k);
      c.fillStyle = 'rgba(0,0,0,.16)'; c.fillRect(0, y0 + 0.16 * k, x0 - 0.12 * k, 3);
      const ym = y0 + DROP * k + 2, x1 = Math.min(W - 6, x0 + 2.45 * k);
      Drawings.block(c, x0 + 0.95 * k, ground, 1.3 * k, ground - ym - 0.24 * k, 'wood');
      Drawings.mattress(c, x0 + 0.12 * k, x1, ym + 0.24 * k, 0.24 * k);
      // plank and crate, turned about the edge
      const s = o.s();
      c.save(); c.translate(x0, y0); c.rotate(st.th);
      Drawings.plank(c, (s - PL) * k, -sp, s * k, -sp, sp);
      Drawings.crate(c, st.x * k, -sp, CRATE * k, CRATE * k);
      if (o.extra) o.extra(c, k, sp);
      c.restore();
      if (o.forces) o.forces(c, S, geo, st, total());
    }
  });
  const local = p => (p.x - geo.x0) / (geo.k * Math.cos(st.th));      // position along the plank under the pointer
  const yAt = x => geo.y0 + x * Math.sin(st.th) * geo.k;
  return { st, sim, place, total, go: x => { st.goal = clamp(x, ...span()); }, refresh() { place(st.x); sim.render(); } };
}
const tipping = st => st.th > 0.01;
const side = x => num(Math.abs(x), 2) + ' m ' + (x < 0 ? 'prima del' : 'oltre il') + ' bordo';

/* ---------- Simulation 1: how far can the crate go? No forces and no numbers for the moments: just try ---------- */
{
  const ro = readout('ro-plank');
  let P = null;
  const M = slider('r-pkM', v => v + ' kg', () => P.refresh()), s = slider('r-pkS', v => num(v, 1) + ' m', () => P.refresh());
  P = plankSim({
    fig: 'fig-plank', start: -1.2, M, s, m: () => 20,
    report: st => ro('Centro della cassa: ' + side(st.x) + '. ' + (tipping(st) ? 'L\'asse si è ribaltata!' : 'L\'asse resta appoggiata.'))
  });
  P.refresh();
  $('b-plank').addEventListener('click', () => { P.st.goal = null; P.place(-1.2); P.st.th = P.st.w = 0; P.sim.render(); });
}

/* ---------- Simulation 2: the same push at different points of a bar lying on ice, seen from above ----------
   Free rigid body without friction: bar of length BL and mass BM, moment of inertia BM·BL²/12. The push F acts for TP seconds at the
   point r (m from the centre, along the bar) with a fixed direction; it is short, so it is treated as an impulse:
   v = F·TP/BM along the push, ω = r·F·TP·sin(angle between bar and push)/I. The motion is stopped after TS seconds. */
{
  const BL = 2, BM = 10, F = 12.5, TP = 0.4, TS = 3, IB = BM * BL * BL / 12;
  const ro = readout('ro-bar');
  const st = { r: 0.6, a: 90 * DEG, t: -1 };                          // a = direction of the push (anticlockwise from the x axis); t < 0: not pushed yet
  let grab = '', k = 75, O = { x: 0, y: 0 };
  const v = F * TP / BM, omega = () => st.r * F * TP * Math.sin(st.a) / IB;
  const at = t => ({ x: O.x + v * t * Math.cos(st.a) * k, y: O.y - v * t * Math.sin(st.a) * k, th: omega() * t });
  const tip = () => ({ x: O.x + st.r * k, y: O.y }), LA = 78;
  const tail = () => ({ x: tip().x - LA * Math.cos(st.a), y: tip().y + LA * Math.sin(st.a) });
  function report() {
    const b = Math.abs(st.r * Math.sin(st.a));
    ro('La retta d\'azione passa ' + (b < 0.005 ? 'per il centro' : 'a ' + num(b, 2) + ' m dal centro') + ': ' + (b < 0.005 ? 'la sbarra trasla soltanto.' : 'la sbarra trasla e ruota.'));
  }
  function bar(c, p, a = 1) {
    c.save(); c.globalAlpha = a; c.translate(p.x, p.y); c.rotate(-p.th);
    Drawings.block(c, 0, 0.09 * k, BL * k, 0.18 * k, 'wood');
    c.fillStyle = Drawings.colours().rubber; c.beginPath(); c.arc(0, 0, 4, 0, TAU); c.fill(); c.restore();
  }
  const sim = Lab.create($('fig-bar'), {
    resize(S) { k = Math.min(S.W / 4.9, S.H / 4.5); O = { x: S.W / 2, y: S.H / 2 }; },
    step(S, dt) { if (st.t >= 0 && st.t < TS) st.t = Math.min(TS, st.t + dt); },
    down(S, p) {
      const dt = dist(p, tip()), da = dist(p, tail());
      if (Math.min(dt, da) > 30) return false;
      grab = dt < da ? 'point' : 'angle'; st.t = -1;
    },
    move(S, p) {
      if (grab === 'point') { const r = clamp((p.x - O.x) / k, -0.95, 0.95); st.r = Math.abs(r) < 0.06 ? 0 : r; }
      else { const a = Math.atan2(p.y - tip().y, tip().x - p.x); st.a = snap(a, 5 * DEG); }
      report();
    },
    hover: (S, p) => dist(p, tip()) < 18 || dist(p, tail()) < 18,
    draw(S, c) {
      const { W, H } = S, KD = Drawings.colours();
      c.fillStyle = KD.ice; c.fillRect(0, 0, W, H);
      c.strokeStyle = alpha(KD.light, 0.8); c.lineWidth = 1.5; c.beginPath();                                   // scratches on the ice
      for (let i = 0; i < 26; i++) { const x = (i * 0.7549) % 1 * W, y = (i * 0.5698) % 1 * H, l = 18 + i % 4 * 9; c.moveTo(x, y); c.quadraticCurveTo(x + l / 2, y - 5, x + l, y + (i % 3 - 1) * 6); }
      c.stroke();
      if (st.t < 0) bar(c, at(0));
      else {
        for (let t = 0; t < st.t - 0.05; t += 0.5) bar(c, at(t), 0.22);
        const p = at(st.t); dashed(c, O.x, O.y, p.x, p.y, C.muted, 2); bar(c, p);
      }
      const A = tip(), B = tail(), ux = Math.cos(st.a), uy = -Math.sin(st.a), w = st.t < 0 ? 1 : 0.35;
      if (st.t < 0) dashed(c, A.x - ux * 900, A.y - uy * 900, A.x + ux * 900, A.y + uy * 900, alpha(C.F, 0.6));
      c.globalAlpha = w; arrow(c, B.x, B.y, A.x, A.y, C.F); Lab.vlabel(c, 'F', B.x + uy * 20, B.y - ux * 20, C.F); c.globalAlpha = 1;
      if (st.t < 0) { knob(c, B.x, B.y); knob(c, A.x, A.y, 6); }
    }
  });
  report();
  $('b-bar').addEventListener('click', () => { st.t = 0; sim.render(); });
  $('b-bar-reset').addEventListener('click', () => { st.t = -1; sim.render(); });
}

/* ---------- Simulation 3: wrench and bolt ----------
   The force F is applied at the distance r from the bolt, along the handle; the pole is the centre of the bolt.
   M = r × F (signed) = ± F·b. "Tira" turns the wrench by an angle proportional to M (12° for 10 N·m, at most 30°):
   it stands for a bolt that resists more the faster it turns. The force keeps its direction relative to the wrench. */
{
  const LH = 0.3, SF = 100;                                           // length of the wrench (m); newtons for SF_px pixels
  const ro = readout('ro-wrench');
  const st = { r: 0.24, fx: 50, fy: 80, turn: 0, on: false };         // force components in newtons, y upwards
  let O = { x: 0, y: 0 }, k = 1, kf = 1, grab = '';
  const M = () => st.r * st.fy, A = () => ({ x: O.x + st.r * k, y: O.y }), T = () => ({ x: A().x + st.fx * kf, y: A().y - st.fy * kf });
  const goal = () => clamp(M() * 1.2 * DEG, -30 * DEG, 30 * DEG);
  function report() {
    const F = Math.hypot(st.fx, st.fy), b = F ? Math.abs(M()) / F : 0;
    ro('F = ' + num(F, 0) + ' N · braccio b = ' + num(b * 100, 1) + ' cm · momento M = ' + num(M(), 1) + ' N·m' +
      (Math.abs(M()) < 0.05 ? ' → braccio nullo: la chiave non gira' : M() > 0 ? ' → verso antiorario' : ' → verso orario'));
  }
  const sim = Lab.create($('fig-wrench'), {
    resize(S) { k = Math.min((S.W - 110) / 0.42, 1500); O = { x: S.W / 2 - 0.17 * k, y: S.H * 0.56 }; kf = Math.min(1, S.W / 620) * 1.15; },
    step(S, dt) { const to = st.on ? goal() : 0; st.turn += (to - st.turn) * (1 - Math.exp(-3.2 * dt)); },
    down(S, p) {
      st.on = false; st.turn = 0;
      const da = dist(p, A()), db = dist(p, T());
      if (Math.min(da, db) > 32) return false;
      grab = db <= da ? 'tip' : 'point';
    },
    move(S, p) {
      if (grab === 'point') st.r = clamp(snap((p.x - O.x) / k, 0.01), 0.06, LH - 0.01);
      else {
        let fx = (p.x - A().x) / kf, fy = (A().y - p.y) / kf;
        const f = Math.hypot(fx, fy) || 1, m = clamp(f, 20, 150) / f; fx *= m; fy *= m;
        if (Math.abs(fy) < 5) fy = 0;                                 // easy to aim exactly at the bolt
        if (Math.abs(fx) < 5) fx = 0;
        st.fx = fx; st.fy = fy;
      }
      report();
    },
    hover: (S, p) => dist(p, A()) < 16 || dist(p, T()) < 16,
    draw(S, c) {
      const { W, H } = S, r = Math.min(20, 0.02 * k + 6);
      Lab.grid(c, W, H, 0.05 * k, C.grid, O.x, O.y);
      c.save(); c.translate(O.x, O.y); c.rotate(-st.turn); c.translate(-O.x, -O.y);
      Drawings.wrench(c, O.x, O.y, LH * k, r); Drawings.bolt(c, O.x, O.y, r);
      const F = Math.hypot(st.fx, st.fy), a = A(), t = T();
      arm(c, O, a, st.fx / F, -st.fy / F, 1200);
      arrow(c, a.x, a.y, t.x, t.y, C.F, { width: 4.5, label: ['F'], ldist: 24 });
      knob(c, a.x, a.y, 6); knob(c, t.x, t.y, 6);
      c.restore();
      c.beginPath(); c.arc(O.x, O.y, 4, 0, TAU); c.fillStyle = C.paper; c.fill();
      turn(c, O.x, O.y, 3.3 * r, Math.abs(M()) < 0.05 ? 0 : M(), 3 + Math.min(4, Math.abs(M()) / 8));
      lab(c, 'lato dei quadretti: 5 cm', W - 12, H - 14, 'right', C.muted, SMALL);
    }
  });
  report();
  $('b-wrench').addEventListener('click', () => { st.turn = 0; st.on = true; });
  $('b-wrench-reset').addEventListener('click', () => { st.on = false; });
  $('b-wrench-zero').addEventListener('click', () => { st.on = false; st.turn = 0; const f = Math.hypot(st.fx, st.fy); st.fx = -f; st.fy = 0; report(); sim.render(); });
}

/* ---------- Simulation 4: the pedal of a bicycle ----------
   Crank CR long, turning clockwise (the bicycle goes to the right). a = angle of the crank from the upward vertical (0–180° while the pedal goes down).
   The foot pushes straight down with a constant force on the pedal that is going down: |M| = F·CR·sin a, always clockwise.
   In the second half turn the other foot does the same. The other foot's weight on the rising pedal is neglected. */
{
  const CR = 0.17, FMAX = 500;
  const ro = readout('ro-pedal');
  const st = { a: 50 * DEG, run: false };
  let sim = null;
  const refresh = () => { report(); sim.render(); };
  const F = slider('r-pdF', v => v + ' N', () => refresh());
  const deg = slider('r-pdA', v => v + '°', () => { if (!moving) { st.run = false; label(); st.a = deg() * DEG; } refresh(); });
  let moving = false;                                                 // true while the animation itself moves the slider
  const M = () => F() * CR * Math.abs(Math.sin(st.a));
  const label = () => { $('b-pedal').textContent = st.run ? 'Fermati' : 'Pedala'; };
  function report() {
    ro('Braccio b = ' + num(CR * 100 * Math.abs(Math.sin(st.a)), 1) + ' cm · momento ' + num(M(), 1) + ' N·m in verso orario (M = −' + num(M(), 1) + ' N·m)');
  }
  sim = Lab.create($('fig-pedal'), {
    step(S, dt) {
      if (!st.run) return;
      st.a = (st.a + 1.9 * dt) % TAU;
      const el = $('r-pdA'); moving = true; el.value = Math.round(st.a / DEG); el.dispatchEvent(new Event('input')); moving = false;
    },
    draw(S, c) {
      const { W, H } = S, KD = Drawings.colours(), wide = W > 600, w = wide ? W * 0.46 : W, h = wide ? H : H * 0.55;
      const R = Math.min(w * 0.27, h * 0.27), O = { x: w * 0.48, y: h * 0.45 }, P = Drawings.pen(c, 3);
      c.save(); c.beginPath(); c.rect(0, 0, w, h); c.clip();
      // frame (seat tube, down tube, chain stay), chainring, cranks and pedals
      P.strand('fabric', () => { c.moveTo(O.x, O.y); c.lineTo(O.x - 0.9 * R, O.y - 2 * R); c.moveTo(O.x, O.y); c.lineTo(O.x + 2.3 * R, O.y - 2 * R); }, 4);
      P.strand('fabric', () => { c.moveTo(O.x, O.y); c.lineTo(O.x - 2.6 * R, O.y + 0.1 * R); }, 2.6);
      P.dot(O.x, O.y, 0.42 * R, 'metal');
      const ends = [0, Math.PI].map(d => ({ x: O.x + R * Math.sin(st.a + d), y: O.y - R * Math.cos(st.a + d) }));
      const act = Math.sin(st.a) >= 0 ? 0 : 1;                        // pedal that is going down
      for (const i of [1 - act, act]) {
        c.globalAlpha = i === act ? 1 : 0.45;
        P.strand('rubber', () => { c.moveTo(O.x, O.y); c.lineTo(ends[i].x, ends[i].y); }, 3);
        P.shape('rubber', () => Drawings.rr(c, ends[i].x - 0.24 * R, ends[i].y - 5, 0.48 * R, 10, 4));
      }
      c.globalAlpha = 1;
      const A = ends[act], L = 18 + F() / FMAX * (h * 0.27 - 10);
      arm(c, O, A, 0, 1, h);
      arrow(c, A.x, A.y, A.x, A.y + L, C.F, { width: 4.5, label: ['F'] });
      pole(c, O.x, O.y, '');
      turn(c, O.x, O.y, 0.62 * R, M() > 0.3 ? -1 : 0, 2.5 + M() / 25);
      c.restore();
      // graph of the moment over a whole turn
      const gx = (wide ? w : 0) + 50, gy = (wide ? 0 : h) + 46, gw = W - gx - 24, gh = H - gy - 48, full = 100;
      const X = a => gx + a / TAU * gw, Y = m => gy + gh * (1 - m / full);
      c.strokeStyle = C.grid; c.lineWidth = 1; c.beginPath();
      for (let m = 0; m <= full; m += 25) { c.moveTo(gx, Y(m)); c.lineTo(gx + gw, Y(m)); lab(c, m + '', gx - 7, Y(m), 'right', C.muted, SMALL); }
      for (let d = 0; d <= 360; d += 90) { c.moveTo(X(d * DEG), gy); c.lineTo(X(d * DEG), gy + gh); lab(c, d + '°', X(d * DEG), gy + gh + 13, 'center', C.muted, SMALL); }
      c.stroke();
      line(c, gx, gy + gh, gx + gw, gy + gh, C.obj); line(c, gx, gy, gx, gy + gh, C.obj);
      c.strokeStyle = tint.cw; c.lineWidth = 3; c.beginPath();
      for (let i = 0; i <= 120; i++) { const a = i / 120 * TAU; c.lineTo(X(a), Y(F() * CR * Math.abs(Math.sin(a)))); }
      c.stroke();
      dashed(c, X(st.a), gy + gh, X(st.a), Y(M()));
      c.beginPath(); c.arc(X(st.a), Y(M()), 6, 0, TAU); c.fillStyle = tint.cw; c.fill(); c.strokeStyle = C.ink; c.lineWidth = 2; c.stroke();
      lab(c, 'momento orario (N·m)', gx - 34, gy - 20, 'left', C.ink); lab(c, 'angolo della pedivella', gx + gw, gy + gh + 32, 'right', C.ink);
    }
  });
  report();
  $('b-pedal').addEventListener('click', () => { st.run = !st.run; label(); });
}

/* ---------- Simulation 5: small weights on a pivoted disc ----------
   Hooks every 5 cm on a diameter, up to 4 weights of 1 N each. n[i] = weights on hook i, hooks from −4 to −1 (left) and 1 to 4 (right).
   With the disc turned by th (anticlockwise) every arm becomes |x|·cos th. Once released, the disc obeys
   I·th″ = M − friction, with I = ID (disc) + sum of m·x²: the weights hang freely, so each acts as a point mass at its hook. */
{
  const HOOKS = [-4, -3, -2, -1, 1, 2, 3, 4], STEP = 0.05, ID = 0.012;
  const ro = readout('ro-disc');
  const start = () => [1, 0, 0, 0, 0, 1, 0, 0];
  const st = { n: start(), th: 0, w: 0, free: false };
  let O = { x: 0, y: 0 }, R = 100;
  const pos = i => { const d = HOOKS[i] / 4 * 0.86 * R; return { x: O.x + d * Math.cos(st.th), y: O.y - d * Math.sin(st.th) }; };
  // moments of the weights on each side, with the arms of the current position
  const sums = () => { let L = 0, Q = 0; HOOKS.forEach((h, i) => { const m = -h * STEP * st.n[i] * Math.cos(st.th); if (m > 0) L += m; else Q += m; }); return { L, Q, tot: st.n.reduce((s, n, i) => s - n * HOOKS[i], 0) }; };
  function report() {
    const { tot } = sums();                                           // integer: no rounding in the comparison
    ro((tot === 0 ? 'I momenti si compensano: ' : tot > 0 ? 'Prevale il momento antiorario: ' : 'Prevale il momento orario: ') +
      (st.free ? (tot === 0 ? 'il disco resta fermo.' : 'il disco ruota.') : 'che cosa farà il disco senza il fermo?'));
  }
  const free = on => { st.free = on; if (!on) st.th = st.w = 0; $('b-disc').textContent = on ? 'Rimetti il fermo' : 'Togli il fermo'; report(); };
  const hit = p => HOOKS.findIndex((h, i) => { const q = pos(i); return Math.abs(p.x - q.x) < 0.108 * R && p.y > q.y - 24 && p.y < q.y + 24 + st.n[i] * 0.2 * R; });
  const sim = Lab.create($('fig-disc'), {
    resize(S) { R = Math.min(S.W * 0.4, (S.H - 130) * 0.4); O = { x: S.W / 2, y: 18 + R }; },
    step(S, dt) {
      if (!st.free) return;
      const { L, Q, tot } = sums(), I = ID + st.n.reduce((s, n, i) => s + n / g * (HOOKS[i] * STEP) ** 2, 0);
      if (tot === 0) st.w *= Math.exp(-6 * dt); else st.w += (L + Q) / I * dt;
      st.w *= Math.exp(-1.1 * dt); st.th += st.w * dt;
    },
    down(S, p) { const i = hit(p); if (i < 0) return false; free(false); st.n[i] = (st.n[i] + 1) % 5; report(); },
    hover: (S, p) => hit(p) >= 0,
    draw(S, c) {
      const { W, H } = S, KD = Drawings.colours(), P = Drawings.pen(c, 2);
      P.shape('metal', () => c.rect(O.x - 7, O.y, 14, H - 118 - O.y), true);                                    // stand
      P.shape('wood', () => Drawings.rr(c, O.x - 0.5 * R, H - 122, R, 10, 3));
      c.save(); c.translate(O.x, O.y); c.rotate(-st.th);
      P.shape('wall', () => { c.moveTo(R, 0); c.arc(0, 0, R, 0, TAU); });
      c.strokeStyle = 'rgba(0,0,0,.14)'; c.lineWidth = 1.5; c.beginPath();
      for (const q of [1, 2, 3, 4]) { c.moveTo(q / 4 * 0.86 * R, 0); c.arc(0, 0, q / 4 * 0.86 * R, 0, TAU); } c.moveTo(-R, 0); c.lineTo(R, 0); c.stroke();
      c.restore();
      const size = 0.17 * R;
      HOOKS.forEach((h, i) => {
        const q = pos(i), n = st.n[i];
        if (n) {
          P.strand('metal', () => { c.moveTo(q.x, q.y); c.lineTo(q.x, q.y + 12); }, 1);
          for (let j = 0; j < n; j++) Drawings.block(c, q.x, q.y + 12 + (j + 1) * size, size, size - 2, h < 0 ? 'fabric' : 'hot');
        }
        knob(c, q.x, q.y, 5);
        if (!st.free) lab(c, Math.abs(h) * 5 + '', q.x, q.y - 15, 'center', C.ink, SMALL);
      });
      if (!st.free) lab(c, 'cm', O.x, O.y - 24, 'center', C.muted, SMALL);
      pole(c, O.x, O.y, '');
      if (!st.free) P.shape('paint', () => Drawings.rr(c, O.x - 5, O.y + R - 16, 10, 26, 3));                    // the stop
      const { L, Q } = sums(), w = Math.min(W - 28, 640);
      rows(c, (W - w) / 2, H - 92, w, [{ name: 'Sinistra', val: L }, { name: 'Destra', val: Q }, { name: 'Somma', val: L + Q, total: true }], Math.max(0.5, L, -Q), 2);
    }
  });
  report();
  $('b-disc').addEventListener('click', () => { free(!st.free); sim.render(); });
  $('b-disc-reset').addEventListener('click', () => { st.n = start(); free(false); sim.render(); });
}

/* ---------- Simulation 6: a couple of forces on a steering wheel ----------
   Two vertical forces F, up at x = +d/2 and down at x = −d/2 (origin at the centre of the wheel). With the pole at xp:
   M1 = F·(d/2 − xp) and M2 = F·(d/2 + xp): their sum is always F·d. The vertical position of the pole does not matter. */
{
  const RW = 0.19;                                                    // radius of the wheel (m)
  const ro = readout('ro-couple');
  let sim = null;
  const refresh = () => { report(); sim.render(); };
  const F = slider('r-cpF', v => v + ' N', () => refresh()), D = slider('r-cpD', v => v + ' cm', () => refresh());
  const st = { x: -0.1, y: 0.09 };                                    // pole (m), y upwards
  let O = { x: 0, y: 0 }, k = 1, S0 = null;
  const M1 = () => F() * (D() / 200 - st.x), M2 = () => F() * (D() / 200 + st.x);
  function report() { ro('M₁ + M₂ = ' + num(M1(), 1) + ' N·m + (' + num(M2(), 1) + ' N·m) = ' + num(M1() + M2(), 1) + ' N·m, e anche F · d = ' + num(F() * D() / 100, 1) + ' N·m'); }
  const pl = () => ({ x: O.x + st.x * k, y: O.y - st.y * k });
  sim = Lab.create($('fig-couple'), {
    resize(S) { const h = S.H - 112; k = Math.min(h * 0.29 / RW, S.W * 0.3 / RW); O = { x: S.W / 2, y: h * 0.5 }; S0 = S; },
    down(S, p) { if (p.y > S.H - 112) return false; this.move(S, p); },
    move(S, p) {
      st.x = (clamp(p.x, 14, S.W - 14) - O.x) / k; st.y = (O.y - clamp(p.y, 14, S.H - 132)) / k;
      if (Math.abs(st.x) < 0.008 && Math.abs(st.y) < 0.02) st.x = st.y = 0;
      report();
    },
    draw(S, c) {
      const { W, H } = S, d = D() / 200, yh = Math.sqrt(Math.max(0, RW * RW - d * d)), L = 16 + F() * (H * 0.0036);
      Drawings.steeringWheel(c, O.x, O.y, RW * k);
      const A = { x: O.x + d * k, y: O.y - yh * k }, B = { x: O.x - d * k, y: O.y + yh * k }, Q = pl();
      People.drawHand(c, A.x + 13, A.y + 9, -2.5, 330, '#d4a181'); People.drawHand(c, B.x - 13, B.y - 9, 0.64, 330, '#d4a181');
      c.save(); c.beginPath(); c.rect(0, 0, W, H - 114); c.clip();
      arm(c, Q, A, 0, 1, H, 'b₁'); arm(c, Q, B, 0, 1, H, 'b₂', -1);
      c.restore();
      const yd = 20;                                                  // distance between the two lines of action
      line(c, B.x, yd, A.x, yd, C.muted, 1.5); lab(c, 'd', O.x, yd - 1, 'center', C.ink);
      arrow(c, A.x, A.y, A.x, A.y - L, C.F, { width: 4.5 }); arrow(c, B.x, B.y, B.x, B.y + L, C.F, { width: 4.5 });
      Lab.vlabel(c, 'F', A.x + 22, A.y - L + 12, C.F, '1'); Lab.vlabel(c, 'F', B.x - 22, B.y + L - 12, C.F, '2');
      pole(c, Q.x, Q.y);
      const w = Math.min(W - 28, 640);
      rows(c, (W - w) / 2, H - 92, w, [{ name: 'M₁', val: M1() }, { name: 'M₂', val: M2() }, { name: 'M₁ + M₂', val: M1() + M2(), total: true }], Math.max(4, 40 * 0.38, Math.abs(M1()), Math.abs(M2())));
    }
  });
  report();
}

/* ---------- Simulation 7: a rod on two scales ----------
   Rod LR long, of negligible weight, resting on scale A (x = 0) and on scale B (x = LR); load of weight P at x.
   Moments about A give RB = P·x/LR, then RA = P − RB. The moment of a vertical force f (upwards positive) at x about the pole xp is f·(x − xp). */
{
  const LR = 2, ro = readout('ro-scales');
  let sim = null;
  const refresh = () => { report(); sim.render(); };
  const P = slider('r-scP', v => v + ' N', () => refresh());
  const st = { x: 0.6, p: 1.3 };
  let x0 = 0, k = 1, yr = 0, grab = '', tied = false;                 // tied: the pole was under the load when the drag began
  const RB = () => P() * st.x / LR, RA = () => P() - RB(), X = x => x0 + x * k;
  function report() {
    const on = x => Math.abs(st.p - x) < 1e-6, name = on(0) ? 'della bilancia A' : on(LR) ? 'della bilancia B' : on(st.x) ? 'del carico' : '';
    ro('A segna ' + num(RA(), 1) + ' N, B segna ' + num(RB(), 1) + ' N: in tutto ' + num(P(), 0) + ' N.' + (name ? ' Con questo polo la forza ' + name + ' ha braccio nullo e sparisce dal calcolo dei momenti.' : ''));
  }
  const near = p => {                                                 // the pole lies below the rod, the load above it
    if (Math.abs(p.x - X(st.p)) < 26 && p.y > yr + 4 && p.y < yr + 60) return 'pole';
    return Math.abs(p.x - X(st.x)) < 36 && p.y < yr + 14 && p.y > yr - 80 ? 'load' : '';
  };
  sim = Lab.create($('fig-scales'), {
    resize(S) { k = Math.min((S.W - 110) / LR, 280); x0 = S.W / 2 - k * LR / 2; yr = S.H - 274; },
    down(S, p) { grab = near(p); if (!grab) return false; tied = Math.abs(st.p - st.x) < 1e-6; },
    move(S, p) {
      const x = snap((p.x - x0) / k, 0.05);
      if (grab === 'load') { st.x = clamp(x, 0, LR); if (tied) st.p = st.x; }   // a pole under the load follows it
      else st.p = clamp(x, -0.1, LR + 0.1);
      report();
    },
    hover: (S, p) => !!near(p),
    draw(S, c) {
      const { W, H } = S, yt = yr + 86, sw = Math.min(100, 0.38 * k);
      Drawings.room(c, W, H - 138, yt + 32, 0, 90);
      Scenery.indoors(c, W, yt + 32, [['picture', 0.14, 0.2, { up: 0.68 }], ['wallClock', 0.87, 0.14, { up: 0.72 }]]);
      Drawings.table(c, x0 - 0.23 * k - 10, X(LR) + 0.23 * k + 10, yt, yt + 32);
      for (const [x, R, n] of [[0, RA(), 'A'], [LR, RB(), 'B']]) {
        const y = Drawings.scale(c, X(x), yt, sw, num(R, 1) + ' N');
        c.fillStyle = Drawings.colours().fabric2; c.beginPath(); c.moveTo(X(x), yr + 9); c.lineTo(X(x) + 13, y); c.lineTo(X(x) - 13, y); c.closePath(); c.fill();
        lab(c, n, X(x) + (x ? 26 : -26), y - 16, 'center', C.ink);
      }
      Drawings.plank(c, X(-0.08), yr, X(LR + 0.08), yr, 9);
      const s = 26 + P() * 0.35;
      Drawings.block(c, X(st.x), yr, s, s, 'paint');
      // forces: length proportional to the intensity
      const f = Math.min(1.6, (yr - 36) / 90);
      const up = (x, R, sub) => { if (R > 0.5) arrow(c, X(x), yr, X(x), yr - R * f, C.F, { width: 4.5 }); Lab.vlabel(c, 'R', X(x) + (x ? 24 : -24), yr - Math.max(20, R * f * 0.6), C.F, sub); };
      up(0, RA(), 'A'); up(LR, RB(), 'B');
      arrow(c, X(st.x), yr - s / 2, X(st.x), yr - s / 2 + P() * f, C.F, { width: 4.5 }); Lab.vlabel(c, 'P', X(st.x) + (st.p >= st.x && st.p < st.x + 0.25 ? -22 : 22), yr + 26, C.F);
      dashed(c, X(st.p), yr + 8, X(st.p), yr + 34); pole(c, X(st.p), yr + 34);
      const it = [{ name: 'di A', val: -RA() * st.p }, { name: 'del carico', val: -P() * (st.x - st.p) }, { name: 'di B', val: RB() * (LR - st.p) }], w = Math.min(W - 28, 640);
      it.push({ name: 'Somma', val: it.reduce((q, r) => q + r.val, 0), total: true });
      rows(c, (W - w) / 2, H - 118, w, it, Math.max(20, ...it.map(r => Math.abs(r.val))));
    }
  });
  report();
}

/* ---------- Simulation 8: seesaw ----------
   Plank balanced on its middle (its own weight has no moment about the pivot). Two people of mass mA and mB at the distances xA and xB from the pivot.
   I·th″ = g·cos th·(mA·xA − mB·xB) − friction, th positive when it leans to the left (anticlockwise). It stops when an end touches the ground.
   Each person is treated as a point at the height of the plank. */
{
  const HL = 2.2, HP = 0.5, TMAX = Math.asin(HP / HL);                 // half length and height of the pivot (m)
  const ro = readout('ro-seesaw');
  const st = { xa: 1.5, xb: 1.5, th: 0, w: 0, free: false };
  let sim = null, k = 1, O = { x: 0, y: 0 }, grab = '';
  const refresh = () => { report(); sim.render(); };
  const MA = slider('r-ssA', v => v + ' kg', () => refresh()), MB = slider('r-ssB', v => v + ' kg', () => refresh());
  // difference of the products mass × distance; distances are multiples of 5 cm, so rounding removes the numerical noise
  const diff = () => Math.round((MA() * st.xa - MB() * st.xb) * 1000) / 1000;
  function report() {
    const at = 'A è a ' + num(st.xa, 2) + ' m dal fulcro, B a ' + num(st.xb, 2) + ' m. ';
    if (!st.free) return ro(at + 'Da che parte penderà l\'altalena?');
    const d = diff();
    ro(at + 'Momento di A: ' + num(MA() * g * st.xa, 0) + ' N·m, momento di B: ' + num(-MB() * g * st.xb, 0) + ' N·m → ' + (d === 0 ? 'equilibrio' : d > 0 ? 'pende verso A' : 'pende verso B'));
  }
  const free = on => { st.free = on; if (!on) st.w = 0; $('b-seesaw').textContent = on ? 'Blocca l\'altalena' : 'Lasciala andare'; report(); };
  // sitting on the plank with bent knees, hands on the shins (format of People.joints)
  const sitting = { lean: 0.06, hip: 0.085, feet: [{ x: 0.31, y: 0.042, tilt: 0 }, { x: 0.27, y: 0.042, tilt: 0 }], hands: [{ x: 0.25, y: 0.2 }, { x: 0.23, y: 0.18 }], palm: 0 };
  const seat = s => ({ x: O.x + (s < 0 ? -st.xa : st.xb) * k * Math.cos(st.th), y: O.y + (s < 0 ? st.xa : -st.xb) * k * Math.sin(st.th) });
  const near = p => { const a = seat(-1), b = seat(1); return Math.abs(p.x - a.x) < 0.45 * k && Math.abs(p.y - a.y + 0.4 * k) < 0.65 * k ? 'a' : Math.abs(p.x - b.x) < 0.45 * k && Math.abs(p.y - b.y + 0.4 * k) < 0.65 * k ? 'b' : ''; };
  sim = Lab.create($('fig-seesaw'), {
    resize(S) { k = Math.min(S.W / 5.4, 135); O = { x: S.W / 2, y: S.H - 44 - HP * k }; },
    step(S, dt) {
      if (!st.free) { st.th *= Math.exp(-5 * dt); if (Math.abs(st.th) < 1e-3) st.th = 0; return; }
      const d = diff(), I = 90 + MA() * st.xa ** 2 + MB() * st.xb ** 2;   // 90 kg·m²: plank
      if (d === 0) { st.w -= (4 * st.w + 3 * st.th) * dt; } else st.w += g * Math.cos(st.th) * d / I * dt;   // balanced: brought back level, so the equilibrium is easy to see
      st.w *= Math.exp(-0.8 * dt); st.th += st.w * dt;
      if (Math.abs(st.th) >= TMAX) { st.th = Math.sign(st.th) * TMAX; st.w = Math.abs(st.w) > 0.3 ? -0.2 * st.w : 0; }
    },
    down(S, p) { grab = near(p); if (!grab) return false; },
    move(S, p) {
      const x = snap(Math.abs(p.x - O.x) / k, 0.05), ok = grab === 'a' ? p.x < O.x : p.x > O.x;
      st['x' + grab] = ok ? clamp(x, 0.4, HL - 0.15) : 0.4; report();
    },
    hover: (S, p) => !!near(p),
    draw(S, c) {
      const { W, H } = S, KD = Drawings.colours(), y = H - 44;
      Drawings.landscape(c, W, H, y, 3, k, { ground: 'lawn' });
      Scenery.outdoors(c, W, y, [['tree', 0.05, 0.3], ['oak', 0.93, 0.3]]);
      c.fillStyle = KD.fabric2; c.beginPath(); c.moveTo(O.x, O.y); c.lineTo(O.x + 0.3 * k, y); c.lineTo(O.x - 0.3 * k, y); c.closePath(); c.fill();
      if (!st.free) for (const s of [-1, 1]) Drawings.block(c, O.x + s * 1.9 * k, y, 0.16 * k, HP * k, 'metal');     // props that keep it level
      c.save(); c.translate(O.x, O.y); c.rotate(-st.th);
      Drawings.plank(c, -HL * k, -0.04 * k, HL * k, -0.04 * k, 0.08 * k);
      line(c, 0, 0.12 * k, 0, 0.12 * k, C.ink);
      // the height grows a little with the mass; the hips are at the chosen distance
      const tall = m => (1.25 + 0.55 * clamp((m - 20) / 60, 0, 1)) * k;
      People.draw(c, -st.xa * k, -0.04 * k, tall(MA()), { pose: sitting, head: 'pony', torso: 'hoodie', shirt: 'paint', skin: '#d4a181', shoe: 'tennis' });
      People.draw(c, st.xb * k, -0.04 * k, tall(MB()), { pose: sitting, dir: -1, head: 'short-2', torso: 'tshirt', shirt: 'fabric', skin: '#8a5a3c', shoe: 'tennis' });
      c.restore();
      pole(c, O.x, O.y, '');
      const a = seat(-1), b = seat(1), f = 0.075 * Math.min(1, W / 700);     // pixels per newton
      arrow(c, a.x, a.y, a.x, a.y + MA() * g * f, C.F, { width: 4.5 }); arrow(c, b.x, b.y, b.x, b.y + MB() * g * f, C.F, { width: 4.5 });
      Lab.vlabel(c, 'P', a.x - 18, a.y + MA() * g * f - 4, C.F, 'A'); Lab.vlabel(c, 'P', b.x + 20, b.y + MB() * g * f - 4, C.F, 'B');
      lab(c, 'A', a.x, a.y - 1.25 * k, 'center', C.ink); lab(c, 'B', b.x, b.y - 1.25 * k, 'center', C.ink);
    }
  });
  refresh();
  $('b-seesaw').addEventListener('click', () => free(!st.free));
}

/* ---------- Simulation 9: one lever, three classes ----------
   Rod 1 m long; positions f (fulcrum), r (load) and h (hand), in steps of 5 cm. The load pulls down with FR = 100 N; balance requires
   FM = FR·|r − f|/|h − f|. The hand pushes down if the fulcrum is between hand and load (first class), otherwise it pulls up.
   Second class: load in the middle; third class: hand in the middle. */
{
  const FR = 100, ro = readout('ro-lever');
  // object: function of Drawings that shows a real lever with the same proportions
  const EX = { crowbar: { f: 0.1, r: 0, h: 1 }, wheelbarrow: { f: 0, r: 0.35, h: 1 }, tweezers: { f: 0, r: 1, h: 0.4 } };
  const st = { f: 0.4, r: 0.1, h: 0.9, ex: '' };
  let x0 = 0, L = 1, y = 0, grab = '';
  const X = v => x0 + v * L, bR = () => Math.abs(st.r - st.f), bM = () => Math.abs(st.h - st.f);
  const kind = () => (st.r - st.f) * (st.h - st.f) < 0 ? 1 : bM() > bR() ? 2 : 3;
  const FM = () => FR * bR() / bM();
  function report() {
    const V = FR / FM(), t = Math.abs(V - 1) < 0.005 ? 'indifferente' : V > 1 ? 'vantaggiosa' : 'svantaggiosa';
    const equal = Math.abs(st.r - st.h) < 1e-6;
    ro((equal ? 'Mano e carico nello stesso punto' : 'Leva di ' + ['primo', 'secondo', 'terzo'][kind() - 1] + ' genere') + ', ' + t + ': per reggere ' + FR + ' N servono ' + num(FM(), 0) + ' N (F resistente / F motrice = ' + num(V, 2) + ')');
  }
  const near = p => ['f', 'r', 'h'].map(n => [n, Math.hypot(p.x - X(st[n]), (p.y - (n === 'f' ? y + 26 : y)) * 0.6)]).sort((a, b) => a[1] - b[1])[0];
  const sim = Lab.create($('fig-lever'), {
    resize(S) { L = Math.min(S.W - 100, 620); x0 = (S.W - L) / 2; y = 160; },
    down(S, p) { const n = near(p); if (n[1] > 34 || p.y > 240) return false; grab = n[0]; },
    move(S, p) {
      const v = Math.round(clamp((p.x - x0) / L, 0, 1) * 20) / 20;
      // hand and load keep at least 5 cm from the fulcrum: with no arm there is no moment
      if (grab === 'f' ? Math.abs(v - st.r) < 0.04 || Math.abs(v - st.h) < 0.04 : Math.abs(v - st.f) < 0.04) return;
      if (v !== st[grab]) { st[grab] = v; choose(''); }
    },
    hover: (S, p) => near(p)[1] < 20 && p.y < 240,
    draw(S, c) {
      const { W, H } = S, KD = Drawings.colours(), F = FM(), k = Math.min(0.75, 105 / Math.max(F, FR)), up = kind() !== 1;
      // the lever as a scheme: rod, fulcrum, load and forces
      Drawings.plank(c, X(-0.03), y - 6, X(1.03), y - 6, 12);
      c.fillStyle = KD.fabric2; c.beginPath(); c.moveTo(X(st.f), y); c.lineTo(X(st.f) + 18, y + 40); c.lineTo(X(st.f) - 18, y + 40); c.closePath(); c.fill();
      pole(c, X(st.f), y, 'fulcro', 54);
      Drawings.block(c, X(st.r), y - 6, 34, 34, 'paint');
      arrow(c, X(st.r), y, X(st.r), y + FR * k, C.F, { width: 4.5 });
      const right = st.r <= st.f ? -1 : 1;                            // the labels stay away from the fulcrum
      lab(c, 'resistente ' + FR + ' N', clamp(X(st.r), 58, W - 58), y + FR * k + 14, 'center', C.F);
      const yh = up ? y - 6 : y - 6 - F * k, e = up ? y - 6 - F * k : y - 6;
      arrow(c, X(st.h), yh, X(st.h), e, C.F, { width: 4.5 });
      lab(c, 'motrice ' + num(F, 0) + ' N', clamp(X(st.h), 52, W - 52), y - 6 - F * k - 14, 'center', C.F);
      knob(c, X(st.h), y, 7); knob(c, X(st.r), y, 7);
      // the two arms, measured below the rod
      const yb = y + 128;
      for (const [q, n, col, dy] of [[st.r, 'braccio resistente ', tint.cw, 0], [st.h, 'braccio motore ', tint.ccw, 32]]) {
        dashed(c, X(st.f), y + 66, X(st.f), yb + 34, C.line); dashed(c, X(q), y + (dy ? 14 : 92), X(q), yb + dy, C.line);
        line(c, X(st.f), yb + dy, X(q), yb + dy, col, 5);
        lab(c, n + Math.round(Math.abs(q - st.f) * 100) + ' cm', clamp((X(st.f) + X(q)) / 2, 84, W - 84), yb + dy + 13, 'center', C.ink, SMALL);
      }
      // the real object, aligned with the scheme
      const yo = H - 48;
      if (st.ex) {
        if (st.ex === 'crowbar') { Drawings.block(c, X(0.1) + 2, yo + 34, 26, 26, 'stone'); Drawings.crate(c, X(0) - 16, yo - 3, 60, 52); Drawings.crowbar(c, X(0), yo, L); People.drawHand(c, X(1) + 16, yo - 22, 2.3, 480); }
        if (st.ex === 'wheelbarrow') { Drawings.wheelbarrow(c, X(0), yo, L); People.drawHand(c, X(1) + 16, yo - 22, 2.3, 480); }
        if (st.ex === 'tweezers') { Drawings.tweezers(c, X(0), yo - 10, L); Drawings.ball(c, X(1) - 4, yo - 10 - 0.05 * L, 0.05 * L - 3, 0, 'hot'); People.drawHand(c, X(0.4), yo + 28, -Math.PI / 2, 480); }
      } else lab(c, 'Scegli un esempio con i pulsanti', W / 2, yo - 26, 'center', C.muted, SMALL);
    }
  });
  function choose(ex) {
    st.ex = ex; if (ex) Object.assign(st, EX[ex]);
    document.querySelectorAll('[data-lever]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lever === ex ? 'true' : 'false'));
    report(); sim.render();
  }
  document.querySelectorAll('[data-lever]').forEach(b => b.addEventListener('click', () => choose(b.dataset.lever)));
  report();
}

/* ---------- Simulation 10: finding the centre of gravity with a plumb line ----------
   A cardboard shape is a polygon (units: 1 unit = 2 mm, y downwards) hanging from a nail at the point q of the shape. It swings as a physical
   pendulum with friction: th″ = −g·d·sin(…)/(K² + d²) − c·th′, with d = distance from the nail to G and K² = (moment of inertia about G)/mass,
   both computed exactly from the polygon. When it stops, the plumb line leaves a mark, stored in the frame of the shape. */
{
  const ro = readout('ro-plumb'), GU = 9.8 / 0.002, turnTo = a => Math.atan2(Math.sin(a), Math.cos(a));
  // crescent: outer arc and inner arc of two circles through the same tips
  const moon = (() => { const p = [], n = 28; for (let i = 0; i <= n; i++) { const a = (50 + 260 * i / n) * DEG; p.push([95 * Math.cos(a), 95 * Math.sin(a)]); }
    const cx = 95 * Math.cos(50 * DEG) - 35, t = Math.atan2(95 * Math.sin(50 * DEG), 95 * Math.cos(50 * DEG) - cx), r = 95 * Math.sin(50 * DEG) / Math.sin(t);
    for (let i = 1; i < n; i++) { const a = -t + (2 * t - TAU) * i / n; p.push([cx + r * Math.cos(a), r * Math.sin(a)]); } return p; })();
  // smooth closed curve through the given points (Catmull-Rom), as a polygon with 8 sides for each point
  const smooth = P => P.flatMap((_, i) => { const [a, b, d, e] = [-1, 0, 1, 2].map(j => P[(i + j + P.length) % P.length]);
    return Array.from({ length: 8 }, (_, q) => { const t = q / 8; return [0, 1].map(z => b[z] + t / 2 * (d[z] - a[z] + t * (2 * a[z] - 5 * b[z] + 4 * d[z] - e[z] + t * (3 * (b[z] - d[z]) + e[z] - a[z])))); }); });
  const SHAPES = {
    fish: smooth([[-104, 0], [-66, -40], [-24, -60], [4, -84], [22, -52], [62, -16], [104, -52], [90, 4], [106, 58], [60, 20], [14, 42], [-30, 46], [-72, 30]]),
    corner: [[-80, -95], [-28, -95], [-28, 38], [88, 38], [88, 90], [-80, 90]],
    moon
  };
  const FIRST = { fish: { x: -62, y: -26 }, corner: { x: -58, y: -82 }, moon: { x: 20, y: -88 } };                // first point of suspension of each shape
  function body(pts) {                                                // centroid and K² of a polygon (triangles from the origin)
    let A = 0, x = 0, y = 0, J = 0;
    pts.forEach(([a, b], i) => { const [p, q] = pts[(i + 1) % pts.length], t = a * q - p * b; A += t / 2; x += (a + p) * t / 6; y += (b + q) * t / 6; J += t * (a * a + a * p + p * p + b * b + b * q + q * q) / 12; });
    x /= A; y /= A;
    return { pts, G: { x, y }, K2: J / A - x * x - y * y };
  }
  const st = { b: null, q: null, th: 0, w: 0, marks: [], still: true, show: false };
  let N = { x: 0, y: 0 }, k = 1;
  function pick(name) { 
    Object.assign(st, { b: body(SHAPES[name]), q: { ...FIRST[name] }, th: 0, w: 0, marks: [], still: false, show: false });
    label(); report();
  }
  const inside = p => { let r = false; const P = st.b.pts; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > p.y) !== (P[j][1] > p.y) && p.x < (P[j][0] - P[i][0]) * (p.y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) r = !r; return r; };
  const rot = (v, a) => ({ x: v.x * Math.cos(a) - v.y * Math.sin(a), y: v.x * Math.sin(a) + v.y * Math.cos(a) });
  const toShape = p => { const v = rot({ x: (p.x - N.x) / k, y: (p.y - N.y) / k }, -st.th); return { x: v.x + st.q.x, y: v.y + st.q.y }; };
  const label = () => { $('b-plumb-g').textContent = st.show ? 'Nascondi il baricentro' : 'Mostra il baricentro'; };
  function report() {
    const n = st.marks.length;
    ro(!st.still ? 'La sagoma oscilla…' : n < 2 ? 'Il filo ha segnato una verticale. Tocca un altro punto della sagoma per appenderla da lì.' : n + ' linee: si incrociano tutte nello stesso punto, il baricentro' + (inside(st.b.G) ? '.' : ', che qui è fuori dal cartone.'));
  }
  const sim = Lab.create($('fig-plumb'), {
    resize(S) { k = Math.min(1.35, S.W / 330, S.H / 330); N = { x: S.W / 2, y: S.H * 0.4 }; },
    step(S, dt) {
      if (st.still) return;
      const dx = st.b.G.x - st.q.x, dy = st.b.G.y - st.q.y, d = Math.hypot(dx, dy), rest = Math.atan2(dx, dy);  // th at rest: G right below the nail
      for (let i = 0; i < 8; i++) { const h = dt / 8; st.w += (-GU * d * Math.sin(st.th - rest) / (st.b.K2 + d * d) - 2.6 * st.w) * h; st.th += st.w * h; }
      if (Math.abs(st.w) < 0.02 && Math.abs(Math.sin(st.th - rest)) < 0.004) {
        st.th = rest; st.w = 0; st.still = true;
        st.marks.push({ x: st.q.x, y: st.q.y, a: rest }); if (st.marks.length > 6) st.marks.shift();
        report();
      }
    },
    down(S, p) {
      const q = toShape(p); if (!inside(q)) return false;
      if (Math.hypot(q.x - st.b.G.x, q.y - st.b.G.y) < 7) { ro('Appesa qui, vicinissimo al baricentro, la sagoma resta quasi in qualunque posizione: scegli un punto più lontano.'); return false; }
      Object.assign(st, { q, w: 0, still: false, th: turnTo(st.th) }); report();
    },
    hover: (S, p) => inside(toShape(p)),
    draw(S, c) {
      const { W, H } = S, KD = Drawings.colours();
      c.fillStyle = KD.plaster; c.fillRect(0, 0, W, H);
      c.save(); c.translate(N.x, N.y); c.rotate(st.th); c.scale(k, k); c.translate(-st.q.x, -st.q.y);
      const path = () => { c.beginPath(); st.b.pts.forEach(p => c.lineTo(p[0], p[1])); c.closePath(); };
      path(); c.fillStyle = KD.wood; c.fill();
      for (const m of st.marks) {                                     // full lines on the cardboard, dashed where they leave it
        const u = { x: Math.sin(m.a), y: Math.cos(m.a) }, l = [m.x, m.y, m.x + u.x * 400, m.y + u.y * 400];
        const e = Math.hypot(st.b.G.x - m.x, st.b.G.y - m.y) + 22;
        dashed(c, m.x, m.y, m.x + u.x * e, m.y + u.y * e, C.muted, 1.2 / k);
        c.save(); path(); c.clip(); line(c, ...l, C.ink, 1.8 / k); c.restore();
        c.beginPath(); c.arc(m.x, m.y, 3, 0, TAU); c.fillStyle = C.ink; c.fill();
      }
      c.restore();
      if (st.show) { const v = rot({ x: st.b.G.x - st.q.x, y: st.b.G.y - st.q.y }, st.th); centre(c, N.x + v.x * k, N.y + v.y * k); }
      // plumb line and nail
      line(c, N.x, N.y, N.x, H - 40, KD.fabric2, 1.8);
      c.fillStyle = KD.fabric2; c.beginPath(); c.moveTo(N.x - 7, H - 42); c.lineTo(N.x + 7, H - 42); c.lineTo(N.x, H - 18); c.closePath(); c.fill();
      c.beginPath(); c.arc(N.x, N.y, 5.5, 0, TAU); c.fillStyle = KD.rubber; c.fill();
    }
  });
  pick('fish'); sim.render();
  seg('[data-shape]', b => { pick(b.dataset.shape); sim.render(); });
  $('b-plumb-clear').addEventListener('click', () => { st.marks = []; st.still = false; report(); sim.render(); });
  $('b-plumb-g').addEventListener('click', () => { st.show = !st.show; label(); sim.render(); });
}

/* ---------- Simulation 11: the plank again, now with forces and moments ----------
   Same model as simulation 1 (see plankSim). The flag marks the reader's prediction. While the plank is flat the terrace pushes it with a single
   resultant N, applied where the moments balance: x = (M·x + m·xG)/(M + m), which reaches the edge exactly at the limit. */
{
  const ro = readout('ro-limit');
  let P = null;
  const upd = () => { tried = false; P.refresh(); };
  let tried = false;
  const M = slider('r-lmM', v => v + ' kg', () => upd()), m = slider('r-lmP', v => v + ' kg', () => upd()), s = slider('r-lmS', v => num(v, 1) + ' m', () => upd());
  const flag = slider('r-lmX', v => num(v, 2) + ' m', () => upd());
  const limit = () => m() * (PL / 2 - s()) / M();
  P = plankSim({
    fig: 'fig-limit', start: -2.4, M, m, s,
    report(st) {
      const a = m() * g * (PL / 2 - s()), b = -M() * g * st.x, end = s() - CRATE / 2;
      if (tried && st.goal === null && (tipping(st) || P.total() >= -1e-6)) {
        const x = Math.min(flag(), end), top = Math.min(limit(), end);
        return ro(tipping(st) ? 'Troppo lontano: l\'asse si ribalta. Rifai il conto con i momenti rispetto al bordo.'
          : top - x < 0.03 ? (limit() > end ? 'Giusto: qui l\'asse non si ribalta nemmeno con la cassa all\'estremità.' : 'Giusto: è proprio il punto limite. Un soffio più in là e l\'asse si ribalta.')
            : 'L\'asse regge, ma la cassa può andare ancora più in là.');
      }
      ro('Momenti rispetto al bordo: peso dell\'asse ' + num(a, 0) + ' N·m, peso della cassa ' + num(b, 0) + ' N·m, somma ' + num(a + b, 0) + ' N·m');
    },
    extra(c, k, sp) {                                                 // flag of the prediction, and centre of gravity of the plank
      const x = flag() * k, KD = Drawings.colours();
      if (flag() <= s()) { line(c, x, -sp, x, -sp - 1.05 * k, KD.rubber, 2.5); c.fillStyle = KD.paint; c.beginPath(); c.moveTo(x, -sp - 1.05 * k); c.lineTo(x + 0.28 * k, -sp - 0.95 * k); c.lineTo(x, -sp - 0.84 * k); c.closePath(); c.fill(); }
      centre(c, (s() - PL / 2) * k, -sp / 2, 6, '');
    },
    forces(c, S, geo, st, tot) {
      const { W, H } = S, { k, x0, y0 } = geo, f = 0.11 * Math.min(1, k / 90), co = Math.cos(st.th), si = Math.sin(st.th);
      const at = x => ({ x: x0 + x * k * co, y: y0 + x * k * si });
      const force = (x, F, sub, dx) => { const p = at(x); arrow(c, p.x, p.y, p.x, p.y + F * f, C.F, { width: 4.5 }); Lab.vlabel(c, F > 0 ? 'P' : 'N', p.x + dx, p.y + F * f * 0.75 + (F > 0 ? 6 : -6), C.F, sub); };
      const xG = s() - PL / 2, W1 = m() * g, W2 = M() * g;
      const xN = tot < 0 ? 0 : (M() * st.x + m() * xG) / (M() + m());
      const d = st.x < xG ? 1 : -1;                                     // each label on the outer side of its arrow
      force(xG, W1, 'asse', 30 * d); force(st.x, W2, 'cassa', -34 * d);
      if (!tipping(st)) force(xN, -(W1 + W2), '', -18);               // once it turns, the push is no longer equal to the weights
      pole(c, x0, y0, '');
      c.fillStyle = C.paper; c.fillRect(0, H - 118, W, 118);
      const a = -W1 * xG, b = -W2 * st.x, w = Math.min(W - 28, 640);
      rows(c, (W - w) / 2, H - 94, w, [{ name: 'dell\'asse', val: a * co }, { name: 'della cassa', val: b * co }, { name: 'Somma', val: (a + b) * co, total: true }], Math.max(300, Math.abs(a), Math.abs(b)), 0);
    }
  });
  P.refresh();
  $('b-limit').addEventListener('click', () => { tried = true; P.st.th = P.st.w = 0; P.place(Math.min(P.st.x, limit() - 0.3)); P.go(flag()); });
  $('b-limit-reset').addEventListener('click', () => { tried = false; P.st.goal = null; P.st.th = P.st.w = 0; P.place(-2.4); P.sim.render(); });
}

/* ---------- Simulation 12: a crate on a tilting board ----------
   Crate CH tall and w wide, of mass 10 kg with its centre at CH/2, and a load of 40 kg at the height h: hG = (10·CH/2 + 40·h)/50.
   It tips over about its lower corner when the vertical through G leaves the base: tan a > (w/2)/hG (friction is taken large enough to prevent sliding).
   ph = further rotation about that corner, obeying ph″ = g·D·sin(angle between corner–G and the vertical)/(K² + D²), until it lies on its side. */
{
  const CH = 1.5, ro = readout('ro-tip');
  const st = { ph: 0, w: 0 };
  let sim = null;
  const refresh = () => { if (!unstable()) st.ph = st.w = 0; report(); sim.render(); };
  const A = slider('r-tpA', v => v + '°', () => refresh()), w = slider('r-tpW', v => num(v, 1) + ' m', () => refresh()), h = slider('r-tpH', v => num(v, 1) + ' m', () => refresh());
  const hG = () => (10 * CH / 2 + 40 * h()) / 50, limit = () => Math.atan(w() / 2 / hG()) / DEG;
  const unstable = () => A() > limit();
  function report() {
    ro('Baricentro a ' + num(hG(), 2) + ' m dalla base. ' + (unstable() ? 'La verticale per G cade fuori dalla base: la cassa si ribalta.' : 'La verticale per G cade dentro la base: la cassa resta in piedi.'));
  }
  sim = Lab.create($('fig-tip'), {
    step(S, dt) {
      if (!unstable() || st.ph >= Math.PI / 2) return;
      const D = Math.hypot(w() / 2, hG()), e = A() * DEG - Math.atan(w() / 2 / hG()) + st.ph;                    // e > 0: G is beyond the vertical through the corner
      st.w += g * D * Math.sin(Math.max(e, 0.02)) / (D * D + (w() ** 2 + CH ** 2) / 12) * dt; st.ph += st.w * dt;
      if (st.ph >= Math.PI / 2) { st.ph = Math.PI / 2; st.w = 0; }
    },
    draw(S, c) {
      const { W, H } = S, KD = Drawings.colours(), k = Math.min(W / 4.3, (H - 50) / 3.35), y = H - 34, LB = 2.7, a = A() * DEG, hx = W / 2 - 1.2 * k;
      Drawings.room(c, W, H, y, 0, k);
      Scenery.indoors(c, W, y, [['picture', 0.17, 0.2, { up: 0.55 }], ['plant', 0.92, 0.22]]);
      // board hinged at its lower left end, held up by a prop
      const e = { x: hx + LB * k * Math.cos(a), y: y - 8 - LB * k * Math.sin(a) };
      if (A() > 2) line(c, e.x - 0.25 * k * Math.cos(a), e.y + 0.25 * k * Math.sin(a) + 5, e.x - 0.25 * k * Math.cos(a), y, KD.metal, 7);
      c.save(); c.translate(hx, y - 8); c.rotate(-a);
      Drawings.plank(c, 0, 0, LB * k, 0, 8);
      // crate: its lower corner is at xc along the board; the load is a block on a shelf
      const xc = 1.6 * k, ww = w() * k, hh = CH * k;
      c.translate(xc, 0); c.rotate(-st.ph);
      c.fillStyle = alpha(KD.wood, 0.4); c.fillRect(0, -hh, ww, hh);
      const P = Drawings.pen(c, 5); P.strand('wood', () => c.rect(2.5, 2.5 - hh, ww - 5, hh - 5)); P.strand('wood', () => { c.moveTo(4, -h() * k + 0.13 * k); c.lineTo(ww - 4, -h() * k + 0.13 * k); }, 0.8);
      Drawings.block(c, ww / 2, -h() * k + 0.13 * k - 2, 0.3 * k, 0.26 * k, 'rubber');
      const inside = !unstable();
      if (st.ph === 0) line(c, 0, 3, ww, 3, inside ? tint.ccw : tint.cw, 6);                                        // base
      c.restore();
      // G and the vertical through it, in the coordinates of the figure
      const rot = (x, y, t) => [x * Math.cos(t) + y * Math.sin(t), -x * Math.sin(t) + y * Math.cos(t)];
      const [gx, gy] = rot(ww / 2, -hG() * k, a + st.ph), [cx, cy] = rot(xc, 0, a), G = { x: hx + cx + gx, y: y - 8 + cy + gy };
      const yb = y - 8 - (G.x - hx) * Math.tan(a);                                                                // where the vertical meets the board
      dashed(c, G.x, G.y, G.x, Math.min(y, G.x < hx ? y : yb), C.ink, 1.8);
      arrow(c, G.x, G.y, G.x, G.y + 0.62 * k, C.F, { width: 4.5 }); Lab.vlabel(c, 'P', G.x - 18, G.y + 0.5 * k, C.F);
      centre(c, G.x, G.y);
    }
  });
  report();
  $('b-tip').addEventListener('click', () => { const el = $('r-tpA'); el.value = 0; el.dispatchEvent(new Event('input')); });
}

/* ---------- Simulation 13: roly-poly toy, the three kinds of equilibrium ----------
   Hemisphere of radius RB rolling without sliding; the ballast is much heavier than the rest, so G is where the ballast is, at the height b
   above the centre of the hemisphere (b < 0: below). While it rolls the centre stays at the height RB, so the height of G is RB + b·cos th:
   a valley at th = 0 if b < 0, a hill if b > 0, a flat line if b = 0. Equation: th″ = g·b·sin th/(K² + RB² + b² + 2·RB·b·cos th) − c·th′.
   Beyond TM the puppet lies on the floor. */
{
  const RB = 0.1, K2 = 0.0016, TM = 72 * DEG, ro = readout('ro-roly');
  const st = { th: 28 * DEG, w: 0, held: false };
  let sim = null, O = { x: 0, y: 0 }, R = 60;
  const refresh = () => { st.held = false; if (Math.abs(st.th) < 0.05) st.th = 0.05; if (Math.abs(st.th) > 0.95 * TM) st.th = Math.sign(st.th) * 0.35; report(); sim.render(); };
  const B = slider('r-ryB', v => v === 0 ? 'nel centro' : num(Math.abs(v), 0) + ' cm ' + (v < 0 ? 'sotto' : 'sopra') + ' il centro', () => refresh()), b = () => B() / 100;
  function report() {
    ro(B() < 0 ? 'Equilibrio stabile: se lo sposti, il baricentro sale e il pupazzo torna in piedi.' : B() > 0 ? 'Equilibrio instabile: basta un piccolo spostamento, il baricentro scende e il pupazzo cade.' : 'Equilibrio indifferente: il baricentro resta alla stessa altezza e il pupazzo rimane dove lo metti.');
  }
  const C0 = () => ({ x: O.x + R * st.th, y: O.y - R });              // centre of the hemisphere
  sim = Lab.create($('fig-roly'), {
    resize(S) { const wide = S.W > 600, w = wide ? S.W * 0.54 : S.W, h = wide ? S.H : S.H * 0.56; R = Math.min(w / 6.6, (h - 46) / 3.5); O = { x: w / 2, y: h - 30 }; },
    step(S, dt) {
      if (st.held) return;
      for (let i = 0; i < 6; i++) {
        const q = dt / 6, I = K2 + RB * RB + b() ** 2 + 2 * RB * b() * Math.cos(st.th);
        st.w += (g * b() * Math.sin(st.th) / I - (B() ? 1.1 : 7) * st.w) * q; st.th += st.w * q;
        if (Math.abs(st.th) > TM) { st.th = Math.sign(st.th) * TM; st.w = 0; }
      }
    },
    down(S, p) { const o = C0(); if (Math.hypot(p.x - o.x, p.y - o.y) > 2.4 * R) return false; st.held = true; st.w = 0; },
    // the pointer pulls the puppet by its head: the angle follows from the direction centre → pointer
    move(S, p) { const o = C0(); st.th = clamp(Math.atan2(p.x - o.x, Math.max(1, o.y - p.y)), -TM, TM); },
    up() { st.held = false; if (Math.abs(st.th) < 0.02) st.th = 0.02; },
    hover: (S, p) => Math.hypot(p.x - C0().x, p.y - C0().y) < 2.2 * R,
    draw(S, c) {
      const { W, H } = S, wide = W > 600, w = wide ? W * 0.54 : W, h = wide ? H : H * 0.56, o = C0(), bp = b() / RB * R;
      c.save(); c.beginPath(); c.rect(0, 0, w, h); c.clip();
      Drawings.room(c, w, h, O.y, 0, 90);
      Scenery.indoors(c, w, O.y, [['picture', 0.24, 0.3, { up: 0.66 }]]);
      Drawings.rolyPoly(c, o.x, o.y, R, st.th, bp);
      const G = { x: o.x + bp * Math.sin(st.th), y: o.y - bp * Math.cos(st.th) };
      dashed(c, 0, G.y, w, G.y, C.muted);                              // height of G
      c.beginPath(); c.arc(o.x, o.y, 3, 0, TAU); c.fillStyle = C.ink; c.fill();
      centre(c, G.x, G.y, 7);
      c.restore();
      // graph: height of G against the tilt
      const gx = (wide ? w : 0) + 46, gy = (wide ? 0 : h) + 46, gw = W - gx - 22, gh = H - gy - 46, y0 = 2, y1 = 18;
      const X = t => gx + (t / TM + 1) / 2 * gw, Y = z => gy + gh * (1 - (z - y0) / (y1 - y0)), z = t => 100 * (RB + b() * Math.cos(t));
      c.strokeStyle = C.grid; c.lineWidth = 1; c.beginPath();
      for (let v = 5; v <= 15; v += 5) { c.moveTo(gx, Y(v)); c.lineTo(gx + gw, Y(v)); lab(c, v + '', gx - 7, Y(v), 'right', C.muted, SMALL); }
      for (const d of [-60, -30, 0, 30, 60]) { c.moveTo(X(d * DEG), gy); c.lineTo(X(d * DEG), gy + gh); lab(c, (d < 0 ? '−' : '') + Math.abs(d) + '°', X(d * DEG), gy + gh + 13, 'center', C.muted, SMALL); }
      c.stroke();
      line(c, gx, gy, gx, gy + gh, C.obj); line(c, gx, gy + gh, gx + gw, gy + gh, C.obj);
      c.strokeStyle = tint.ccw; c.lineWidth = 3; c.beginPath(); for (let i = 0; i <= 60; i++) { const t = (i / 30 - 1) * TM; c.lineTo(X(t), Y(z(t))); } c.stroke();
      centre(c, X(st.th), Y(z(st.th)), 7, '');
      lab(c, 'altezza del baricentro (cm)', gx - 30, gy - 22, 'left', C.ink); lab(c, 'inclinazione', gx + gw, gy + gh + 32, 'right', C.ink);
    }
  });
  report();
}

/* ---------- Simulation 14: a ladder against a smooth wall ----------
   Ladder LL long, mass ML, tilted by a from the floor; person of mass MP standing at the distance s along it (their weight acts on the vertical
   through the feet). The wall is smooth: it only pushes horizontally with NW. Balance:
   NF = (ML + MP)·g; friction A = NW; moments about the foot of the ladder: NW·LL·sin a = g·cos a·(ML·LL/2 + MP·s).
   The ladder slips when A should exceed mu·NF. The slip is only sketched: the foot slides 0.45 m with growing speed, then the scene stops. */
{
  const LL = 4, ML = 12, MP = 70, SLIP = 0.45, ro = readout('ro-ladder');
  const st = { d: 0, v: 0, slipped: false };
  let sim = null;
  const refresh = () => { st.d = st.v = 0; st.slipped = false; report(); sim.render(); };
  const s = slider('r-ldS', v => num(v, 1) + ' m', () => refresh()), A = slider('r-ldA', v => v + '°', () => refresh()), mu = slider('r-ldM', v => num(v, 2), () => refresh());
  const NF = (ML + MP) * g, need = () => g * (ML / 2 + MP * s() / LL) / Math.tan(A() * DEG), most = () => mu() * NF;
  const top = () => clamp((mu() * (ML + MP) * Math.tan(A() * DEG) - ML / 2) / MP * LL, 0, LL);     // position at which it starts slipping
  function report() {
    ro('Per l\'equilibrio serve un attrito di ' + num(need(), 0) + ' N; il massimo possibile è ' + num(most(), 0) + ' N → ' + (need() > most() ? 'la scala scivola' + (top() > 0 ? ' (il limite è a ' + num(top(), 1) + ' m lungo la scala)' : ' anche con la persona in fondo') : 'la scala regge'));
  }
  sim = Lab.create($('fig-ladder'), {
    step(S, dt) { if (need() > most() && st.d < SLIP) { st.v += 2.2 * dt; st.d = Math.min(SLIP, st.d + st.v * dt); } },
    draw(S, c) {
      const { W, H } = S, KD = Drawings.colours(), k = Math.min((W - 110) / 3.1, (H - 64) / 4.7), y = H - 56, xw = Math.min(W - 64, W / 2 + 1.55 * k);
      Drawings.landscape(c, W, H, y, 0, k);
      Scenery.outdoors(c, W, y, [['cypress', 0.1, 0.3], ['cypress', 0.16, 0.23]]);
      c.fillStyle = KD.wall; c.fillRect(xw, 0, W - xw, y);
      c.strokeStyle = 'rgba(0,0,0,.1)'; c.lineWidth = 1.5; c.beginPath(); for (let yy = y - 0.5 * k; yy > 0; yy -= 0.5 * k) { c.moveTo(xw, yy); c.lineTo(W, yy); } c.stroke();
      const b = LL * Math.cos(A() * DEG) + st.d, a = Math.acos(Math.min(0.98, b / LL));                         // distance of the foot from the wall, current angle
      const foot = { x: xw - b * k, y }, head = { x: xw, y: y - LL * k * Math.sin(a) }, at = q => ({ x: foot.x + q * k * Math.cos(a), y: foot.y - q * k * Math.sin(a) });
      Drawings.ladder(c, foot.x, foot.y, head.x, head.y, 0.1 * k, 0.3 * k);
      // person climbing: the joints follow the slope of the ladder (lengths are fractions of the height)
      const Q = at(Math.max(s(), 0.02)), on = z => z / Math.tan(a);
      const pose = { lean: 0.2, hip: 0.5, feet: [{ x: 0, y: 0.042, tilt: 0 }, { x: on(0.17), y: 0.042 + 0.17, tilt: 0 }], hands: [{ x: Math.min(0.36, on(0.62)), y: 0.62 }, { x: Math.min(0.38, on(0.74)), y: 0.74 }], palm: 0 };
      People.draw(c, Q.x, Q.y, 1.7 * k, { pose, head: 'curly', torso: 'tshirt', shirt: 'paint', skin: '#a66a4a', shoe: 'tennis' });
      const f = 0.12 * Math.min(1, k / 80);
      const M = at(LL / 2);
      arrow(c, M.x, M.y, M.x, M.y + ML * g * f + 8, C.F, { width: 3.5 }); Lab.vlabel(c, 'P', M.x - 30, M.y + 12, C.F, 'scala');
      arrow(c, Q.x, Q.y, Q.x, Q.y + MP * g * f, C.F, { width: 4.5 }); Lab.vlabel(c, 'P', Q.x + 18, Q.y + MP * g * f - 4, C.F);
      arrow(c, foot.x, foot.y, foot.x, foot.y - NF * f, C.F, { width: 4.5 }); Lab.vlabel(c, 'N', foot.x - 30, foot.y - NF * f + 10, C.F, 'suolo');
      const fr = Math.min(need(), most());
      arrow(c, foot.x, foot.y + 6, foot.x + fr * f, foot.y + 6, C.F, { width: 4.5 }); Lab.vlabel(c, 'A', foot.x + fr * f + 14, foot.y + 22, C.F);
      arrow(c, head.x, head.y, head.x - need() * f, head.y, C.F, { width: 4.5 }); Lab.vlabel(c, 'N', head.x + 28, head.y - 4, C.F, 'muro');
    }
  });
  report();
  $('b-ladder').addEventListener('click', () => { const el = $('r-ldS'); el.value = 0; el.dispatchEvent(new Event('input')); });
}
}
