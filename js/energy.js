/* Simulations of the chapter "Il lavoro e l'energia meccanica" (work and mechanical energy).
   Each { } block is an independent simulation, bound to a <div class="fig"> in energia.html.
   Shared conventions (the same as in the previous chapters):
   - physical quantities are in SI units (m, s, kg, N, J); conversion to pixels happens only when drawing;
   - on screen y grows downwards, in the physical world upwards: hence the minus signs;
   - st holds the state of the simulation, step() advances it by dt seconds, draw() draws it;
   - objects and people are drawn with Drawings (js/drawings.js) and People (js/people.js);
   - red, blue and purple are reserved for the vectors, so each form of energy has its own soft colour (see tint).
   g = 9.8 m/s² throughout the chapter. */
{
const $ = id => document.getElementById(id);
const { C, arrow, text, alpha } = Lab;
const num = (x, d) => Lab.num(x, d).replace('-', '−');              // with a real minus sign: many quantities here are negative
const UIF = '600 13px "Atkinson Hyperlegible Next", system-ui, sans-serif';
const SMALL = '500 12px "Atkinson Hyperlegible Next", system-ui, sans-serif';
const g = 9.8;
const DEG = Math.PI / 180;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

/* ---------- Shared tools ---------- */

// Colours of the forms of energy, read when drawing because they follow the theme
const tint = {
  get K() { return Drawings.colours().paint; },       // kinetic
  get U() { return Drawings.colours().fabric; },      // gravitational potential
  get S() { return Drawings.colours().wood; },        // elastic (spring)
  get Q() { return Drawings.colours().hot; }          // thermal
};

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

// Readout line below a figure: writes to the page only when the text changes
function readout(id) {
  const el = $(id);
  return s => { if (el.textContent !== s) el.textContent = s; };
}

// Descriptive label in grey, with a halo in the background colour
const lab = (c, s, x, y, align = 'left', col = C.muted, font = UIF) => text(c, s, x, y, { align, color: col, font });

// Plain floor at height y, for the scenes that are mostly a graph
function floor(c, W, H, y) {
  c.fillStyle = alpha(C.obj, 0.1); c.fillRect(0, y, W, H - y);
  c.strokeStyle = C.obj; c.lineWidth = 2;
  c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke();
}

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
   Returns the functions that convert values to pixels: {X, Y}. The axes cross at (0, 0) when it is in range. */
function axes(c, x, y, w, h, o) {
  const xmin = o.xmin || 0, ymin = o.ymin || 0;
  const X = v => x + (v - xmin) / (o.xmax - xmin) * w, Y = v => y + h - (v - ymin) / (o.ymax - ymin) * h;
  const sx = niceStep(o.xmax - xmin, w < 220 ? 3 : 6), sy = niceStep(o.ymax - ymin, 4);
  const dec = s => s < 0.1 ? 2 : s < 1 ? 1 : 0;                      // decimals needed by the ticks
  c.strokeStyle = C.grid; c.lineWidth = 1; c.beginPath();
  for (let v = Math.ceil(xmin / sx - 1e-9) * sx; v <= o.xmax + 1e-9; v += sx) { c.moveTo(X(v), y); c.lineTo(X(v), y + h); }
  for (let v = Math.ceil(ymin / sy - 1e-9) * sy; v <= o.ymax + 1e-9; v += sy) { c.moveTo(x, Y(v)); c.lineTo(x + w, Y(v)); }
  c.stroke();
  c.strokeStyle = C.obj; c.lineWidth = 1.5; c.beginPath();
  c.moveTo(x, Y(0)); c.lineTo(x + w, Y(0)); c.moveTo(X(0), y); c.lineTo(X(0), y + h); c.stroke();
  for (let v = Math.ceil(xmin / sx - 1e-9) * sx; v <= o.xmax + 1e-9; v += sx) lab(c, num(v, dec(sx)), X(v), y + h + 11, 'center', C.muted, SMALL);
  for (let v = Math.ceil(ymin / sy - 1e-9) * sy; v <= o.ymax + 1e-9; v += sy) lab(c, num(v, dec(sy)), x - 6, Y(v), 'right', C.muted, SMALL);
  lab(c, o.yl, x - 4, y - 13, 'left', C.ink);
  lab(c, o.xl, x + w, y + h + 27, 'right', C.ink);
  return { X, Y };
}

/* Energy bar: one horizontal bar split into the forms of energy, as long as the total: it makes conservation visible.
   parts = [{sym, name, val, col}], total in joules; the legend with the values is written above the bar.
   full = energy corresponding to the whole width w (by default the total). */
function energyBar(c, x, y, w, h, parts, total, full = total) {
  const long = w > 150 * parts.length;                              // room for the full names?
  let px = x;
  c.fillStyle = alpha(C.obj, 0.1); c.fillRect(x, y, w, h);
  parts.forEach((p, i) => {
    const d = full > 0 ? Math.max(0, p.val) / full * w : 0;
    c.fillStyle = p.col; c.fillRect(px, y, d, h); px += d;
    const lx = x + i * w / parts.length;
    c.fillStyle = p.col; c.fillRect(lx, y - 20, 12, 12);
    lab(c, (long ? p.name + ' ' : '') + p.sym + ' ' + num(p.val, p.val < 99.95 ? 1 : 0) + ' J', lx + 17, y - 14, 'left', C.ink);
  });
  c.strokeStyle = C.obj; c.lineWidth = 1.5; c.strokeRect(x, y, w, h);
}

/* Vertical bars with sign, side by side, growing up (positive) or down (negative) from the line at height y0.
   items = [{name, val, col}], k = pixels per unit, unit = unit written after the value, dec = decimals. */
function signedBars(c, x, w, y0, items, k, unit, dec = 0) {
  const slot = w / items.length, bw = Math.min(54, slot * 0.6);
  c.strokeStyle = C.obj; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x, y0); c.lineTo(x + w, y0); c.stroke();
  items.forEach((b, i) => {
    const cx = x + (i + 0.5) * slot, d = b.val * k;
    c.fillStyle = b.col; c.fillRect(cx - bw / 2, Math.min(y0, y0 - d), bw, Math.abs(d));
    const below = d < 0;                                            // the name goes on the side opposite to the bar
    lab(c, b.name, cx, y0 + (below ? -11 : 12), 'center', C.ink, slot < 72 ? SMALL : UIF);
    lab(c, num(b.val, dec) + ' ' + unit, cx, y0 - d + (below ? 12 : -11), 'center', C.muted, slot < 72 ? SMALL : UIF);
  });
}

/* ---------- Track shared by simulations 1, 10 and 13 ----------
   The track is a smooth curve y(x) through 6 points 2 m apart, dragged up and down between 0 and HMAX metres.
   The curve is a monotone cubic (Fritsch–Carlson): it never rises above the highest of two neighbouring points,
   so the height of a hill is exactly that of its point.
   Model: a cart of mass m held on the track by a rail, with light wheels (their rotation is neglected). Along the track
   dv/dt = −g sin φ ∓ μ g cos φ, with φ = local slope: the friction force is taken as μ m g cos φ, leaving out the effect
   of the curvature on the normal force. The energy turned into heat is then μ m g times the horizontal distance covered.
   Energies are per unit mass inside the model (J/kg); they are multiplied by m only when shown.
   After each step the speed is corrected so that K + U + Q stays exactly equal to the initial energy.
   o = {fig, start: heights of the points, bar: true to show the energies, mass(), mu(), report(state)} */
const HMAX = 4, GAP = 2;
function trackSim(o) {
  const y = o.start.slice(), n = y.length, LEN = GAP * (n - 1), X0 = 0.45, X1 = LEN - 0.45;
  const mass = o.mass || (() => 1), mu = o.mu || (() => 0);
  let slopes = [], geo = null, grabbed = -1;
  const st = {};
  function fit() {
    const d = y.slice(1).map((v, i) => (v - y[i]) / GAP);           // slopes of the segments
    slopes = y.map((_, i) => i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
  }
  // height and slope of the track at abscissa x (cubic Hermite on each segment)
  function at(x) {
    const i = clamp(Math.floor(x / GAP), 0, n - 2), t = x / GAP - i, a = slopes[i] * GAP, b = slopes[i + 1] * GAP, D = y[i + 1] - y[i];
    const c2 = 3 * D - 2 * a - b, c3 = a + b - 2 * D;
    return { h: y[i] + t * (a + t * (c2 + t * c3)), dh: (a + t * (2 * c2 + 3 * c3 * t)) / GAP };
  }
  function reset() {
    fit();
    Object.assign(st, { x: X0, v: 0, q: 0, moving: false, where: 'start', turned: false, vmax: 0 });
    st.e0 = g * at(X0).h;                                            // total energy per unit mass
    if (geo) o.report(info());
  }
  // energies in joules; whatever is not U or Q is K, so the sum is exact
  function info() {
    const m = mass(), U = m * g * at(st.x).h, Q = m * st.q, E = m * st.e0;
    return { ...st, E, U, Q, K: Math.max(0, E - U - Q), h: at(st.x).h, h0: st.e0 / g };
  }
  function advance(dt) {
    for (let k = 0, N = 40; k < N && st.moving; k++) {
      const h = dt / N, p = at(st.x), cos = 1 / Math.hypot(1, p.dh), sin = p.dh * cos, f = mu() * g * cos;
      // if it is almost still and friction can balance the slope, it stops: the last crumb of energy becomes heat
      if (Math.abs(st.v) < 0.02 && mu() > 0 && Math.abs(p.dh) <= mu()) { st.v = 0; st.q = st.e0 - g * p.h; st.moving = false; st.where = 'stopped'; break; }
      const a = -g * sin - (st.v ? Math.sign(st.v) * f : -Math.sign(p.dh) * f), old = st.v;
      st.v += a * h;
      if (old * st.v < 0) { st.turned = true; }
      const dx = st.v * cos * h;
      st.x += dx; st.q += mu() * g * Math.abs(dx);
      const v2 = 2 * (st.e0 - st.q - g * at(st.x).h);
      if (v2 > 0.01) st.v = Math.sign(st.v) * Math.sqrt(v2);         // energy correction (skipped near the turning points)
      if (st.x >= X1) { st.x = X1; st.moving = false; st.where = 'arrived'; }
      if (st.x < X0) { st.x = X0; st.v = 0; if (at(X0).dh >= 0) { st.moving = false; st.where = 'uphill'; } }
      st.vmax = Math.max(st.vmax, Math.abs(st.v));
    }
  }
  const scene = S => {                                              // scale and origin of the track in the figure
    const top = o.bar ? 78 : 26, k = Math.min((S.W - 28) / LEN, (S.H - top - 30) / (HMAX + 0.5));
    return { k, x: v => (S.W - LEN * k) / 2 + v * k, y: v => S.H - 26 - v * k };
  };
  let roT = 0;
  const sim = Lab.create($(o.fig), {
    resize(S) { geo = scene(S); o.report(info()); },
    step(S, dt) {
      if (!st.moving) return;
      advance(dt);
      roT += dt; if (roT > 0.1 || !st.moving) { roT = 0; o.report(info()); }
    },
    hover: (S, p) => y.some((v, i) => Math.hypot(p.x - geo.x(i * GAP), p.y - geo.y(v)) < 24),
    down(S, p) {                                                    // grab the nearest point, if it is close enough
      grabbed = -1; let best = 30;
      y.forEach((v, i) => { const d = Math.hypot(p.x - geo.x(i * GAP), p.y - geo.y(v)); if (d < best) { best = d; grabbed = i; } });
      return grabbed >= 0;
    },
    move(S, p) {
      y[grabbed] = clamp((S.H - 26 - p.y) / geo.k, grabbed === 0 ? 1 : 0.1, HMAX);
      reset();
    },
    draw(S, c) {
      const { W, H } = S, G = geo = scene(S), i = info(), KD = Drawings.colours();
      const path = () => { for (let k = 0; k <= 150; k++) { const x = k / 150 * LEN; c.lineTo(G.x(x), G.y(at(x).h)); } };
      // landscape, then the earth under the track
      Drawings.landscape(c, W, H, G.y(0), 0, 80, { ground: 'lawn' });
      c.fillStyle = KD.soil; c.beginPath(); c.moveTo(G.x(0), G.y(0)); path(); c.lineTo(G.x(LEN), G.y(0)); c.closePath(); c.fill();
      // level of the total energy: with friction it goes down together with the mechanical energy
      const hE = (st.e0 - st.q) / g, yE = G.y(i.h0);
      dashed(c, G.x(0), yE, G.x(LEN), yE);
      if (o.mu && st.q > 0) dashed(c, G.x(0), G.y(hE), G.x(LEN), G.y(hE), tint.Q, 2.5);
      // at the cart, the height available is split between U (from the ground to the track) and K (from the track to the energy line)
      if (o.bar) {
        const px = G.x(st.x), w = 10;
        c.fillStyle = tint.U; c.fillRect(px - w / 2, G.y(i.h), w, G.y(0) - G.y(i.h));
        c.fillStyle = tint.K; c.fillRect(px - w / 2, G.y(hE), w, Math.max(0, G.y(i.h) - G.y(hE)));
      }
      c.strokeStyle = C.obj; c.lineWidth = 5; c.lineJoin = 'round'; c.beginPath(); path(); c.stroke();
      // finishing flag
      const fx = G.x(LEN) - 5, fy = G.y(y[n - 1]);
      c.strokeStyle = KD.metal; c.lineWidth = 3; c.beginPath(); c.moveTo(fx, fy); c.lineTo(fx, fy - 40); c.stroke();
      c.fillStyle = KD.paint; c.beginPath(); c.moveTo(fx, fy - 40); c.lineTo(fx - 22, fy - 32); c.lineTo(fx, fy - 24); c.closePath(); c.fill();
      // handles to drag
      y.forEach((v, k) => {
        c.fillStyle = C.paper; c.strokeStyle = C.ink; c.lineWidth = 2.5;
        c.beginPath(); c.arc(G.x(k * GAP), G.y(v), 8, 0, Math.PI * 2); c.fill(); c.stroke();
      });
      // cart, rotated like the track
      const p = at(st.x), w = Math.max(28, 0.62 * G.k);
      c.save(); c.translate(G.x(st.x), G.y(p.h) - 2); c.rotate(-Math.atan(p.dh)); Drawings.cart(c, 0, 0, w, w * 0.34, st.x * G.k / 6); c.restore();
      lab(c, 'quota di partenza ' + num(i.h0, 1) + ' m', W / 2, yE - 12, 'center');
      if (o.bar) {
        const parts = [{ sym: 'K', name: 'cinetica', val: i.K, col: tint.K }, { sym: 'U', name: 'potenziale', val: i.U, col: tint.U }];
        if (o.mu) parts.push({ sym: 'Q', name: 'termica', val: i.Q, col: tint.Q });
        energyBar(c, 14, 32, W - 28, 20, parts, i.E);
      }
    }
  });
  reset();
  return {
    go() { reset(); st.moving = true; st.where = 'moving'; sim.render(); },
    reset() { reset(); sim.render(); },
    refresh() { o.report(info()); sim.render(); }
  };
}

/* ---------- 1. The track to shape (at the top of the page) ----------
   Frictionless track (see trackSim). The last hill starts higher than the cart: the reader has to lower it. */
{
  const ro = readout('ro-track');
  const T = trackSim({
    fig: 'fig-track', start: [2.8, 0.4, 1.9, 0.3, 3.3, 0.5],
    report(i) {
      ro(i.where === 'start' ? 'Trascina i punti bianchi per cambiare la pista, poi lascia andare il carrellino.'
        : i.where === 'uphill' ? 'Qui la pista parte in salita: da fermo il carrellino non può andare avanti.'
        : i.where === 'arrived' ? 'Arrivato alla bandierina! Nessuna collina superava la quota di partenza.'
        : 'Quota ' + num(i.h, 1) + ' m · velocità ' + num(Math.abs(i.v), 1) + ' m/s' + (i.turned ? ' · Una collina è troppo alta: il carrellino torna indietro.' : ''));
    }
  });
  $('b-track').addEventListener('click', T.go);
  $('b-track-reset').addEventListener('click', T.reset);
}

/* ---------- 2. Crate and rope: the work of each force ----------
   A crate of 20 kg slides 5 m to the right on a floor with kinetic friction μ = 0.3. A person pulls the rope with force F
   at an angle α between force and displacement: up to 90° from the front, beyond 90° from behind, holding the crate back.
   Normal force N = m g − F sin α, friction A = μ N; works: F s cos α, −A s, 0 (weight), 0 (normal).
   The crate is already moving at the start, fast enough to cover the 5 m whatever the total work:
   v² = v0² + 2 Wtot(s)/m. The clip always lasts about 4 seconds, so the speed on screen is not to scale. */
{
  const m = 20, mu = 0.3, D = 5;
  const ro = readout('ro-work');
  let s = D, running = false;
  const restart = () => { s = D; running = false; report(); sim.render(); };
  const F = slider('r-wF', v => v + ' N', () => restart()), A = slider('r-wA', v => v + '°', () => restart());
  const works = d => {
    const a = A() * DEG, fr = mu * (m * g - F() * Math.sin(a));
    const rope = F() * d * Math.cos(a), friction = -fr * d;
    return { rope, friction, total: rope + friction, fr };
  };
  function report() {
    const w = works(s), a = A();
    ro('Spostamento ' + num(s, 1) + ' m · lavoro della fune: ' + F() + ' N · ' + num(s, 1) + ' m · cos ' + a + '° = ' + num(w.rope, 0) + ' J' +
      (a < 90 ? ' (motore)' : a > 90 ? ' (resistente)' : ' (nullo)'));
  }
  const sim = Lab.create($('fig-work'), {
    step(S, dt) {
      if (!running) return;
      // relative speed of the clip: v(s) divided by its average between start and end, times D / 4 s
      const w = works(D).total, v0 = Math.sqrt(1 + Math.max(0, -2 * w / m)), v1 = Math.sqrt(v0 * v0 + 2 * w / m);
      s += Math.sqrt(v0 * v0 + 2 * works(s).total / m) / ((v0 + v1) / 2) * D / 4 * dt;
      if (s >= D) { s = D; running = false; }
      report();
    },
    draw(S, c) {
      const { W, H } = S, yf = Math.min(H * 0.5, 230), bw = 92, bh = 76, a = A() * DEG, ppm = 70, cx = W / 2;
      Drawings.landscape(c, W, yf + 16, yf, s - D, ppm);
      Scenery.outdoors(c, W, yf, [['tree', 0.16, 0.3], ['house', 0.86, 0.24]], (s - D) * ppm);
      const top = yf - bh, fromBehind = A() > 90;
      // the rope is tied to a ring on top of the crate; the hand holds its other end
      const Lr = 92, hx = cx + Lr * Math.cos(a), hy = top - 6 - Lr * Math.sin(a);
      const h = 168, reach = 0.13 + 0.08 * Math.sin(a), side = fromBehind ? -1 : 1, px = hx + side * h * reach;   // the lower the hand, the closer the person
      // the arms of a standing pose are moved so that both hands hold the rope; hands and feet are fractions of h (see People.joints)
      const pose = People.joints({ pose: 'walking', ph: s * 3.2 * (fromBehind ? 1 : -1) });   // step phase per metre: the feet do not slide on the floor
      pose.hands = [0, 1].map(() => ({ x: reach, y: (yf - hy) / h })); pose.palm = 0; pose.lean = 0;
      People.draw(c, px, yf, h, { pose, dir: -side, head: 'short-beard', torso: 'hoodie', shirt: 'fabric', skin: '#d4a181', shoe: 'tennis' });
      Drawings.crate(c, cx, yf, bw, bh);
      Drawings.rope(c, [[cx, top], [cx, top - 6], [hx, hy]]);
      // forces that do work, at 0.75 px per newton (weight and normal force appear only among the bars)
      const kF = 0.75, w = works(D), y0 = top - 6;
      arrow(c, cx, y0, cx + F() * kF * Math.cos(a), y0 - F() * kF * Math.sin(a), C.F, { width: 4 });
      Lab.vlabel(c, 'F', cx + F() * kF * Math.cos(a) * 0.6 + (fromBehind ? 14 : -14) * Math.sin(a), y0 - F() * kF * Math.sin(a) * 0.6 - 16 * Math.abs(Math.cos(a)), C.F);
      arrow(c, cx - bw / 2, yf - 7, cx - bw / 2 - w.fr * kF, yf - 7, C.F, { width: 4 });
      Lab.vlabel(c, 'F', cx - bw / 2 - w.fr * kF - 18, yf - 16, C.F, 'att');
      // displacement
      const yd = yf + 34, k = Math.min(ppm, (W - 60) / D);
      c.strokeStyle = C.ink; c.fillStyle = C.ink;
      arrow(c, W / 2 - D * k / 2, yd, W / 2 - D * k / 2 + s * k, yd, C.ink, { width: 2.5 });
      lab(c, 'spostamento ' + num(s, 1) + ' m', W / 2, yd + 16, 'center', C.ink);
      // bars of the works; scale: from −800 J (total, when the person holds the crate back) to 500 J (rope) must fit
      const q = works(s), yTop = yd + 34, room = H - yTop - 40, kB = room / 1300, y0b = yTop + 14 + 500 * kB;
      const sgn = v => v >= 0 ? tint.U : tint.Q, narrow = W < 480;
      signedBars(c, 8, W - 16, y0b, [
        { name: 'fune', val: q.rope, col: sgn(q.rope) }, { name: 'attrito', val: q.friction, col: sgn(q.friction) },
        { name: 'peso', val: 0, col: C.obj }, { name: 'normale', val: 0, col: C.obj },
        { name: narrow ? 'totale' : 'lavoro totale', val: q.total, col: C.obj }], kB, 'J');
    }
  });
  $('b-work').addEventListener('click', () => { s = 0; running = true; report(); sim.render(); });
  report();
}

/* ---------- 3. Work is an area ----------
   Force along the displacement drawn by the reader: 6 points 0.8 m apart, between 0 and 10 N, joined by straight lines.
   A cart of 10 kg goes through the 4 m, starting at 0.5 m/s: v² = v0² + 2 W(s)/m, with W(s) = area under the graph up to s.
   The area is exact (trapezoids); the n rectangles take the force at the beginning of each interval, so their sum
   approaches the exact value as n grows. */
{
  const f = [2, 5, 8, 7, 3, 4], DS = 0.8, D = DS * (f.length - 1), FM = 10, m = 10, v0 = 0.5;
  const ro = readout('ro-area');
  let s = 0, running = false, grabbed = -1, ax = null;
  const N = slider('r-area', v => String(v), () => { report(); sim.render(); });
  const force = x => { const i = clamp(Math.floor(x / DS), 0, f.length - 2), t = x / DS - i; return f[i] + t * (f[i + 1] - f[i]); };
  const work = x => {                                               // area up to x: whole trapezoids, then the last piece
    let W = 0; const i = clamp(Math.floor(x / DS), 0, f.length - 2);
    for (let k = 0; k < i; k++) W += (f[k] + f[k + 1]) / 2 * DS;
    return W + (f[i] + force(x)) / 2 * (x - i * DS);
  };
  function report() {
    const n = N(); let sum = 0;
    for (let k = 0; k < n; k++) sum += force(k * D / n) * D / n;
    ro('Lavoro compiuto finora ' + num(work(s), 1) + ' J su ' + num(work(D), 1) + ' J · somma di ' + n + ' rettangoli: ' + num(sum, 1) + ' J');
  }
  const sim = Lab.create($('fig-area'), {
    step(S, dt) {
      if (!running) return;
      s = Math.min(D, s + Math.sqrt(v0 * v0 + 2 * work(s) / m) * dt);
      if (s >= D) running = false;
      report();
    },
    hover: (S, p) => !!ax && f.some((v, i) => Math.hypot(p.x - ax.X(i * DS), p.y - ax.Y(v)) < 24),
    down(S, p) {
      grabbed = -1; let best = 34;
      f.forEach((v, i) => { const d = Math.hypot(p.x - ax.X(i * DS), p.y - ax.Y(v)); if (d < best) { best = d; grabbed = i; } });
      return grabbed >= 0;
    },
    move(S, p) {
      f[grabbed] = clamp((ax.Y(0) - p.y) / (ax.Y(0) - ax.Y(1)), 0, FM);
      s = 0; running = false; report();
    },
    draw(S, c) {
      const { W, H } = S, x0 = 44, w = W - 44 - 50, yf = H - 18, hG = H - 185;
      ax = axes(c, x0, 34, w, hG, { xmax: D, ymax: FM, xl: 'posizione s (m)', yl: 'forza F (N)' });
      const { X, Y } = ax, n = N();
      // area already covered, then the rectangles
      c.fillStyle = alpha(tint.U, 0.55); c.beginPath(); c.moveTo(X(0), Y(0));
      for (let k = 0; k <= 60; k++) c.lineTo(X(s * k / 60), Y(force(s * k / 60)));
      c.lineTo(X(s), Y(0)); c.closePath(); c.fill();
      c.strokeStyle = alpha(C.ink, 0.45); c.lineWidth = 1; c.beginPath();
      for (let k = 0; k < n; k++) { const a = k * D / n; c.rect(X(a), Y(force(a)), X(D / n) - X(0), Y(0) - Y(force(a))); }
      c.stroke();
      c.strokeStyle = C.F; c.lineWidth = 3; c.lineJoin = 'round'; c.beginPath();
      f.forEach((v, i) => c.lineTo(X(i * DS), Y(v))); c.stroke();
      f.forEach((v, i) => { c.fillStyle = C.paper; c.beginPath(); c.arc(X(i * DS), Y(v), 8, 0, Math.PI * 2); c.fill(); c.stroke(); });
      // the cart below, at the same abscissa as on the graph
      floor(c, W, H, yf);
      const top = Drawings.cart(c, X(s), yf, 62, 24, s * 10);
      dashed(c, X(s), Y(0), X(s), top - 4, alpha(C.muted, 0.7));
      if (force(s) > 0.05) arrow(c, X(s) + 31, yf - 26, X(s) + 31 + Math.min(force(s) * 6, W - X(s) - 36), yf - 26, C.F, { width: 4 });
    }
  });
  $('b-area').addEventListener('click', () => { s = 0; running = true; report(); });
  report();
}

/* ---------- 4. Same push, different masses ----------
   Two carts start from rest and are pushed by the same force F over the same distance d, without friction:
   a = F/m, and at the end of the stretch K = F d for both, while v = √(2 F d / m). Then they coast at constant speed.
   t = common time; each cart keeps the time tf at which it leaves the stretch. */
{
  const ro = readout('ro-push');
  let t = 0, running = false;
  const restart = () => { t = 0; running = false; report(); sim.render(); };
  const M = [slider('r-pA', v => v + ' kg', () => restart()), slider('r-pB', v => v + ' kg', () => restart())];
  const F = slider('r-pF', v => v + ' N', () => restart()), D = slider('r-pD', v => num(v, 1) + ' m', () => restart());
  // position, speed and "still pushed" of cart i at time t
  function cart(i) {
    const a = F() / M[i](), tf = Math.sqrt(2 * D() / a);
    return t < tf ? { s: a * t * t / 2, v: a * t, pushed: true } : { s: D() + a * tf * (t - tf), v: a * tf, pushed: false };
  }
  function report() {
    const p = [cart(0), cart(1)], done = p.map(q => !q.pushed);
    if (t === 0) return ro('Lavoro della spinta su ogni carrello: ' + F() + ' N · ' + num(D(), 1) + ' m = ' + num(F() * D(), 0) + ' J.');
    ro(p.map((q, i) => 'Carrello ' + 'AB'[i] + ': v = ' + num(q.v, 2) + ' m/s, K = ' + num(M[i]() * q.v * q.v / 2, 1) + ' J').join(' · ') +
      (done[0] && done[1] ? '. Stessa energia cinetica' + (M[0]() === M[1]() ? '.' : ', velocità diverse.') : ''));
  }
  const sim = Lab.create($('fig-push'), {
    step(S, dt) {
      if (!running) return;
      t += dt; report();
      const both = [cart(0), cart(1)];
      if (both.every(q => !q.pushed && q.s > D() + 0.6)) running = false;
    },
    draw(S, c) {
      const { W, H } = S, laneH = (H - 20) / 2, x0 = Math.min(90, W * 0.24), k = (W - x0 - 50) / 5;
      const xF = x0 + D() * k, KD = Drawings.colours();
      [0, 1].forEach(i => {
        const q = cart(i), yf = 10 + laneH * (i + 1) - 44, m = M[i](), w = Math.min(62, W * 0.17), front = x0 + q.s * k;
        c.fillStyle = alpha(KD.paint, 0.25); c.fillRect(x0, yf, xF - x0, 10);          // stretch where the push acts
        c.strokeStyle = C.obj; c.lineWidth = 2; c.beginPath(); c.moveTo(0, yf); c.lineTo(W, yf); c.stroke();
        dashed(c, xF, yf - 74, xF, yf + 10);
        // cart with as many plates as its mass; its front is the point that is tracked
        const top = Drawings.cart(c, front - w / 2, yf, w, 18, q.s * 9), hm = 5 + m * 3.6;
        Drawings.block(c, front - w / 2, top, w * 0.6, hm);
        lab(c, 'AB'[i], front - w / 2, top - hm / 2, 'center', C.ink);
        if (q.pushed) arrow(c, front - w - 6 - F() * 0.9, yf - 20, front - w - 6, yf - 20, C.F, { width: 4 });
        if (q.v > 0.05) arrow(c, front + 6, yf - 20, front + 6 + Math.min(q.v * 14, 90), yf - 20, C.v, { width: 4 });
        // kinetic energy: full width = 60 N · 4 m = 240 J
        const y = yf + 20, wb = W - 28, K = m * q.v * q.v / 2;
        c.fillStyle = alpha(C.obj, 0.1); c.fillRect(14, y, wb, 14);
        c.fillStyle = tint.K; c.fillRect(14, y, wb * K / 240, 14);
        c.strokeStyle = C.obj; c.lineWidth = 1; c.strokeRect(14, y, wb, 14);
        lab(c, 'K = ' + num(K, 1) + ' J', W - 20, y + 7, 'right', C.ink);
      });
      lab(c, 'fine della spinta', xF, 14, 'center');
    }
  });
  $('b-push').addEventListener('click', () => { t = 0; running = true; });
  $('b-push-reset').addEventListener('click', restart);
  report();
}

/* ---------- 5. Braking distance ----------
   Two equal cars start braking on the same line with the wheels at the limit of grip: friction force μ m g, constant.
   Its work cancels the kinetic energy: ½ m v² = μ m g d, so d = v²/(2 μ g), whatever the mass.
   Indicative coefficients: dry asphalt 0.7, wet 0.4. The driver's reaction time is left out.
   The cars are drawn larger than the road (the front bumper is the point that is tracked). Every trial stays on the graph. */
{
  const VMAX = 130, DMAX = 180, KMH = 1 / 3.6;
  const ro = readout('ro-brake');
  let mu = 0.7, t = 0, running = false;
  const trials = [];                                                 // {v (km/h), d (m), mu}
  const restart = () => { t = 0; running = false; report(); sim.render(); };
  const V = [slider('r-bA', v => v + ' km/h', () => restart()), slider('r-bB', v => v + ' km/h', () => restart())];
  const dist = v => (v * KMH) ** 2 / (2 * mu * g);
  function car(i) {                                                  // state of car i at time t
    const v = V[i]() * KMH, a = mu * g, tt = Math.min(t, v / a);
    return { s: v * tt - a * tt * tt / 2, v: v - a * tt };
  }
  function report() {
    if (t === 0) return ro('Le due auto cominciano a frenare sulla stessa linea.');
    ro([0, 1].map(i => 'Auto ' + 'AB'[i] + ' a ' + V[i]() + ' km/h: ' + (car(i).v > 0 ? num(car(i).s, 0) + ' m…' : 'si ferma in ' + num(dist(V[i]()), 1) + ' m')).join(' · '));
  }
  const sim = Lab.create($('fig-brake'), {
    step(S, dt) {
      if (!running) return;
      t += dt;
      if (car(0).v <= 0 && car(1).v <= 0) {
        running = false;
        for (const f of V) if (!trials.some(q => q.v === f() && q.mu === mu)) trials.push({ v: f(), d: dist(f()), mu });
      }
      report();
    },
    draw(S, c) {
      const { W, H } = S, L = Math.min(74, W * 0.18), x0 = L + 12, k = (W - x0 - 16) / DMAX, KD = Drawings.colours();
      [0, 1].forEach(i => {                                          // one strip of road for each car; when wet, a film of water on it
        const q = car(i), y = 58 + i * 68;
        c.save(); c.translate(0, y - 58); c.beginPath(); c.rect(0, 0, W, 67); c.clip();
        Drawings.landscape(c, W, 67, 58, i * 5, 80, { ground: 'road' }); c.restore();
        if (mu < 0.5) { c.fillStyle = KD.water; c.fillRect(0, y, W, 5); }
        c.fillStyle = C.ink; c.fillRect(x0, y + 1, q.s * k, 4);       // skid mark, as long as the braking distance
        Drawings.car(c, x0 + q.s * k, y, L, i ? 'paint' : 'fabric', q.s);
        lab(c, 'AB'[i], x0 + q.s * k - L * 0.5, y - L * 0.17, 'center', C.ink);
        if (q.v > 0.1) arrow(c, x0 + q.s * k + 5, y - 14, x0 + q.s * k + 5 + q.v * 1.6, y - 14, C.v, { width: 4 });
        if (t > 0 && q.v <= 0) lab(c, num(q.s, 1) + ' m', x0 + q.s * k + 8, y - 14, q.s * k + x0 > W - 70 ? 'right' : 'left', C.ink);
      });
      dashed(c, x0, 8, x0, 130);
      const { X, Y } = axes(c, 46, 172, W - 66, H - 172 - 42, { xmax: VMAX + 10, ymax: DMAX, xl: 'velocità (km/h)', yl: 'spazio di frenata (m)' });
      for (const q of trials) {
        c.beginPath(); c.arc(X(q.v), Y(q.d), 6, 0, Math.PI * 2);
        c.fillStyle = q.mu < 0.5 ? KD.water : C.obj; c.fill(); c.strokeStyle = C.obj; c.lineWidth = 1.5; c.stroke();
      }
      // legend
      [['asciutto', C.obj], ['bagnato', KD.water]].forEach(([s, col], i) => {
        c.beginPath(); c.arc(66, 192 + i * 20, 6, 0, Math.PI * 2); c.fillStyle = col; c.fill(); c.strokeStyle = C.obj; c.stroke();
        lab(c, s, 78, 192 + i * 20);
      });
    }
  });
  seg([...document.querySelectorAll('[data-road]')], b => { mu = +b.dataset.road; restart(); });
  $('b-brake').addEventListener('click', () => { t = 0; running = true; });
  $('b-brake-clear').addEventListener('click', () => { trials.length = 0; restart(); });
  report();
}

/* ---------- 6. Three ways to the terrace ----------
   A crate goes from the ground to a terrace of height h by lift, smooth ramp or stairs, at 2 m/s along the path.
   Each path is a polyline (m) from the same start to the same end. On each piece the work of the weight is −m g Δy:
   zero on the horizontal ones. The graph shows the work against the distance covered: the curves differ, the last value does not. */
{
  const ro = readout('ro-ways'), XE = 6, NS = 6;                     // XE = edge of the terrace (m), NS = number of steps
  const NAMES = { lift: 'Montacarichi', ramp: 'Rampa', stairs: 'Scala' }, TINTS = { lift: 'metal', ramp: 'paint', stairs: 'fabric' };
  let way = 'lift', d = 0, running = false, done = {};
  const restart = () => { d = 0; running = false; report(); sim.render(); };
  const M = slider('r-ym', v => v + ' kg', () => { done = {}; restart(); }), Hh = slider('r-yh', v => num(v, 1) + ' m', () => { done = {}; restart(); });
  function points(w) {
    const h = Hh();
    if (w === 'lift') return [[0, 0], [5.4, 0], [5.4, h], [7, h]];
    if (w === 'ramp') return [[0, 0], [XE, h], [7, h]];
    const P = [[0, 0]], x0 = 1.5, dx = (XE - x0) / (NS - 1);          // the last riser is the edge of the terrace
    for (let i = 0; i < NS; i++) { const x = x0 + i * dx - 0.35; P.push([x, i * h / NS], [x, (i + 1) * h / NS]); }
    return P.concat([[7, h]]);
  }
  const length = P => P.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - P[i][0], p[1] - P[i][1]), 0);
  // position after a distance q along the path, with the slope of the current piece
  function along(P, q) {
    for (let i = 1; i < P.length; i++) {
      const dx = P[i][0] - P[i - 1][0], dy = P[i][1] - P[i - 1][1], l = Math.hypot(dx, dy);
      if (q <= l || i === P.length - 1) { const t = Math.min(1, q / l); return { x: P[i - 1][0] + t * dx, y: P[i - 1][1] + t * dy, tilt: Math.atan2(dy, dx) }; }
      q -= l;
    }
  }
  function report() {
    const P = points(way), p = along(P, d);
    ro(NAMES[way] + ': strada percorsa ' + num(d, 1) + ' m su ' + num(length(P), 1) + ' m · altezza ' + num(p.y, 1) + ' m · lavoro del peso ' + num(-M() * g * p.y, 0) + ' J');
  }
  const sim = Lab.create($('fig-ways'), {
    step(S, dt) {
      if (!running) return;
      const Lp = length(points(way));
      d = Math.min(Lp, d + 2 * dt);
      if (d >= Lp) { running = false; done[way] = true; }
      report();
    },
    draw(S, c) {
      const { W, H } = S, KD = Drawings.colours(), h = Hh(), yf = H * 0.56, k = Math.min((W - 10) / 8.2, (yf - 26) / 5);
      const ox = (W - 8.2 * k) / 2 + 0.5 * k, X = x => ox + x * k, Y = y => yf - y * k;
      Drawings.landscape(c, W, yf + 14, yf, 0, 80);
      Scenery.outdoors(c, W, yf, [['tree', 0.07, 0.27], ['bush', 0.15, 0.08]]);
      const faint = w => { c.globalAlpha = w === way ? 1 : 0.22; };
      // ramp
      faint('ramp'); c.fillStyle = KD.wood; c.beginPath(); c.moveTo(X(0), Y(0)); c.lineTo(X(XE), Y(h)); c.lineTo(X(XE), Y(0)); c.closePath(); c.fill();
      // stairs
      faint('stairs'); c.fillStyle = KD.stone; c.beginPath(); c.moveTo(X(1.5), Y(0));
      for (let i = 0; i < NS; i++) { const x = 1.5 + i * (XE - 1.5) / (NS - 1); c.lineTo(X(x), Y(i * h / NS)); c.lineTo(X(x), Y((i + 1) * h / NS)); }
      c.lineTo(X(XE), Y(0)); c.closePath(); c.fill();
      // lift: two guides and a platform that goes up with the crate
      const pos = along(points(way), d);
      faint('lift');
      c.strokeStyle = KD.metal; c.lineWidth = 3; c.beginPath();
      for (const x of [4.95, 5.85]) { c.moveTo(X(x), Y(0)); c.lineTo(X(x), Y(h + 0.9)); }
      c.moveTo(X(4.95), Y(h + 0.9)); c.lineTo(X(5.85), Y(h + 0.9)); c.stroke();
      const yl = way === 'lift' ? pos.y : 0;
      c.fillStyle = KD.metal; c.fillRect(X(4.95), Y(yl), 0.9 * k, 5);
      c.globalAlpha = 1;
      // terrace, with a person waiting for the crate
      c.fillStyle = KD.wall; c.fillRect(X(XE), Y(h), W, h * k);
      c.fillStyle = KD.stone; c.fillRect(X(XE), Y(h), W, 8);
      People.draw(c, X(7.55), Y(h), Math.min(1.5 * k, yf), { pose: 'standing', dir: -1, head: 'chongo', torso: 'turtleneck', shirt: 'paint', skin: '#8d5b3e', shoe: 'tennis' });
      // height h
      dashed(c, X(-0.3), Y(h), X(XE), Y(h));
      lab(c, 'h = ' + num(h, 1) + ' m', X(-0.3), Y(h) - 12);
      // path already covered, then the crate
      const P = points(way);
      c.strokeStyle = C.ink; c.lineWidth = 2; c.setLineDash([2, 5]); c.beginPath();
      P.forEach(p => c.lineTo(X(p[0]), Y(p[1]) - 0.25 * k)); c.stroke(); c.setLineDash([]);
      const s = 0.6 * k;
      c.save(); c.translate(X(pos.x), Y(pos.y)); c.rotate(way === 'ramp' ? -pos.tilt : 0); Drawings.crate(c, 0, 0, s, s * 0.8); c.restore();
      arrow(c, X(pos.x), Y(pos.y) - s * 0.4, X(pos.x), Y(pos.y) - s * 0.4 + 20 + M() * 0.7, C.F, { width: 4, label: ['P'] });
      // graph: work of the weight against the distance covered
      const Wt = M() * g * h, y0 = yf + 50;
      const G = axes(c, 58, y0, W - 78, H - y0 - 42, { xmax: 12, ymin: -Wt * 1.25, ymax: 0, xl: 'strada percorsa (m)', yl: 'lavoro del peso (J)' });
      for (const w of Object.keys(NAMES)) {
        const upTo = w === way ? d : done[w] ? length(points(w)) : 0;
        if (!upTo) continue;
        c.strokeStyle = KD[TINTS[w]]; c.lineWidth = 3.5; c.beginPath();
        for (let i = 0; i <= 160; i++) { const q = upTo * i / 160; c.lineTo(G.X(q), G.Y(-M() * g * along(points(w), q).y)); }
        c.stroke();
        const e = along(points(w), upTo);
        c.fillStyle = KD[TINTS[w]]; c.beginPath(); c.arc(G.X(upTo), G.Y(-M() * g * e.y), 5, 0, Math.PI * 2); c.fill();
      }
      dashed(c, 58, G.Y(-Wt), W - 20, G.Y(-Wt));
      lab(c, '−m g h = ' + num(-Wt, 0) + ' J', 64, G.Y(-Wt) + 12, 'left', C.ink);
      Object.keys(NAMES).forEach((w, i) => { c.fillStyle = KD[TINTS[w]]; c.fillRect(W - 116, y0 + 6 + i * 18, 12, 12); lab(c, NAMES[w], W - 99, y0 + 12 + i * 18); });
    }
  });
  seg([...document.querySelectorAll('[data-way]')], b => { way = b.dataset.way; restart(); });
  $('b-ways').addEventListener('click', () => { d = 0; running = true; });
  report();
}

/* ---------- 7. Where do I put the zero? ----------
   A 2 kg vase on the balcony of a house (street 0 m, balcony 3 m, roof 6 m). The zero line y0 can be dragged:
   U = m g (y − y0) changes at every level, the difference between two levels does not. */
{
  const m = 2, LEVELS = [{ name: 'tetto', y: 6 }, { name: 'balcone', y: 3 }, { name: 'strada', y: 0 }];
  const ro = readout('ro-zero');
  let y0 = 0, geo = null;
  const U = y => m * g * (y - y0);
  function report() {
    ro('Zero a ' + num(y0, 1) + ' m dalla strada · U del vaso sul balcone = ' + num(U(3), 1) + ' J · dal balcone alla strada: ΔU = ' + num(U(0), 1) + ' − ' + (U(3) < 0 ? '(' + num(U(3), 1) + ')' : num(U(3), 1)) + ' = ' + num(U(0) - U(3), 1) + ' J');
  }
  const set = v => { y0 = clamp(v, 0, 6); for (const L of LEVELS) if (Math.abs(y0 - L.y) < 0.12) y0 = L.y; report(); };
  const sim = Lab.create($('fig-zero'), {
    hover: (S, p) => !!geo && Math.abs(p.y - geo.Y(y0)) < 20,
    down: (S, p) => !!geo && Math.abs(p.y - geo.Y(y0)) < 30,
    move(S, p) { set((geo.yf - p.y) / geo.k); },
    draw(S, c) {
      const { W, H } = S, KD = Drawings.colours(), yf = H - 40, k = (yf - 66) / 6, Y = y => yf - y * k;
      geo = { yf, k, Y };
      Drawings.landscape(c, W, H, yf, 0, 80);
      Scenery.outdoors(c, W, yf, [['tree', 0.62, 0.22], ['cypress', 0.71, 0.22, { wide: true }], ['cypress', 0.75, 0.17, { wide: true }]]);
      // house: wall, flat roof, door, windows and balcony
      const xh = W * 0.07, wh = Math.min(W * 0.34, 230);
      c.fillStyle = KD.wall; c.fillRect(xh, Y(6), wh, 6 * k);
      c.fillStyle = KD.stone; c.fillRect(xh - 8, Y(6), wh + 16, 9);
      c.fillStyle = KD.wood; c.fillRect(xh + wh * 0.15, Y(2.1), wh * 0.24, 2.1 * k);
      c.fillStyle = KD.glass; c.fillRect(xh + wh * 0.6, Y(1.9), wh * 0.25, k); c.fillRect(xh + wh * 0.15, Y(5), wh * 0.25, 1.1 * k); c.fillRect(xh + wh * 0.62, Y(5.1), wh * 0.25, 2.1 * k);
      const xb = xh + wh, wb = Math.max(46, W * 0.11);
      c.fillStyle = KD.stone; c.fillRect(xb - wh * 0.45, Y(3), wb + wh * 0.45, 8);
      Drawings.vase(c, xb + wb * 0.6, Y(3), Math.min(50, 1.2 * k));
      // levels, zero line with its handle, values of U at the three levels
      const xr = W - 14;
      for (const L of LEVELS) {
        dashed(c, xb + (L.y === 3 ? wb : 8), Y(L.y), xr, Y(L.y), alpha(C.muted, 0.6), 1);
      }
      c.strokeStyle = tint.U; c.lineWidth = 4; c.beginPath(); c.moveTo(0, Y(y0)); c.lineTo(W, Y(y0)); c.stroke();
      const xg = xb + wb + (xr - xb - wb) * 0.3;
      c.fillStyle = tint.U; c.beginPath(); c.arc(xg, Y(y0), 13, 0, Math.PI * 2); c.fill();
      c.fillStyle = C.paper; c.beginPath(); c.moveTo(xg, Y(y0) - 9); c.lineTo(xg - 5, Y(y0) - 3); c.lineTo(xg + 5, Y(y0) - 3); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(xg, Y(y0) + 9); c.lineTo(xg - 5, Y(y0) + 3); c.lineTo(xg + 5, Y(y0) + 3); c.closePath(); c.fill();
      for (const L of LEVELS) {                                      // on top of the line, so that the halo keeps them readable
        lab(c, L.name, xr, Y(L.y) - 32, 'right');
        lab(c, 'U = ' + num(U(L.y), 1) + ' J', xr, Y(L.y) - 14, 'right', C.ink, '600 16px "Atkinson Hyperlegible Next", system-ui, sans-serif');
      }
      lab(c, 'zero', xg, Y(y0) + 25, 'center', C.ink);
    }
  });
  document.querySelectorAll('[data-zero]').forEach(b => b.addEventListener('click', () => { set(+b.dataset.zero); sim.render(); }));
  report();
}

/* ---------- 8. Stretching and compressing a spring ----------
   Ideal spring: the hand must pull with F = k x, x = stretch (m, negative = compression). The work done from rest is the area
   of the triangle under the graph, ½ k x², stored as elastic energy. Drag the free end (or the slider, for the keyboard). */
{
  const XM = 0.2, ro = readout('ro-spring');
  let geo = null;
  const upd = () => { report(); sim.render(); };
  const k = slider('r-sk', v => v + ' N/m', upd), x = slider('r-sx', v => num(v, 0) + ' cm', upd);
  const X = () => x() / 100;
  const report = () => ro((X() < 0 ? 'Molla compressa di ' : 'Molla allungata di ') + num(Math.abs(x()), 0) + ' cm · forza della mano ' + num(k() * Math.abs(X()), 1) + ' N · energia elastica ' + num(k() * X() * X() / 2, 2) + ' J');
  const sim = Lab.create($('fig-spring'), {
    hover: (S, p) => !!geo && p.y < geo.yf && Math.abs(p.x - geo.xe) < 40,
    down: (S, p) => !!geo && p.y < geo.yf + 10 && Math.abs(p.x - geo.xe) < 60,
    move(S, p) {
      const el = $('r-sx');
      el.value = Math.round(clamp((p.x - geo.x0) / geo.ppm, -XM, XM) * 100); el.dispatchEvent(new Event('input'));
    },
    draw(S, c) {
      const { W, H } = S, KD = Drawings.colours(), yf = 116, wall = 22, bw = 44;
      const x0 = W * 0.48, ppm = Math.min(W * 0.27, 170) / XM, xe = x0 + X() * ppm;    // x0 = free end of the spring at rest
      geo = { x0, ppm, xe, yf };
      Drawings.room(c, W, yf + 12, yf);
      c.fillStyle = KD.wall; c.fillRect(0, 34, wall, yf - 34);
      Drawings.spring(c, wall, yf - 24, xe, yf - 24, 13, 10);
      Drawings.block(c, xe + bw / 2, yf, bw, 44, 'wood');
      dashed(c, x0, 30, x0, yf + 12); lab(c, 'riposo', x0, 20, 'center');
      // force of the hand: at most 80 N, that is 90 px
      const f = k() * X();
      if (Math.abs(f) > 0.5) {
        const xs = xe + bw, tail = f > 0 ? xs : xs - f * 1.1;       // pulling, the arrow starts at the block; pushing, it ends there
        arrow(c, tail, yf - 22, tail + f * 1.1, yf - 22, C.F, { width: 4 });
        Lab.vlabel(c, 'F', xs + Math.abs(f) * 1.1 + 14, yf - 22, C.F);
      }
      // graphs side by side: force and energy, both against x
      const gy = yf + 56, gh = H - gy - 42, gw = W / 2 - 60;
      const A = axes(c, 44, gy, gw, gh, { xmin: -XM, xmax: XM, ymin: -80, ymax: 80, xl: 'x (m)', yl: 'forza della mano (N)' });
      c.fillStyle = alpha(tint.S, 0.55); c.beginPath(); c.moveTo(A.X(0), A.Y(0)); c.lineTo(A.X(X()), A.Y(0)); c.lineTo(A.X(X()), A.Y(f)); c.closePath(); c.fill();
      c.strokeStyle = C.F; c.lineWidth = 3; c.beginPath(); c.moveTo(A.X(-XM), A.Y(-k() * XM)); c.lineTo(A.X(XM), A.Y(k() * XM)); c.stroke();
      c.fillStyle = C.F; c.beginPath(); c.arc(A.X(X()), A.Y(f), 6, 0, Math.PI * 2); c.fill();
      const B = axes(c, W / 2 + 40, gy, gw, gh, { xmin: -XM, xmax: XM, ymax: 8, xl: 'x (m)', yl: 'energia elastica (J)' });
      c.strokeStyle = tint.S; c.lineWidth = 3; c.beginPath();
      for (let i = -20; i <= 20; i++) { const v = i / 20 * XM; c.lineTo(B.X(v), B.Y(k() * v * v / 2)); }
      c.stroke();
      c.fillStyle = tint.S; c.beginPath(); c.arc(B.X(X()), B.Y(k() * X() * X() / 2), 6, 0, Math.PI * 2); c.fill();
    }
  });
  report();
}

/* ---------- 9. The pendulum and the peg ----------
   Pendulum of length L = 1 m, mass 0.5 kg, no friction. A peg at distance d below the pivot catches the string when the ball goes
   past the vertical to the right: from there on it swings around the peg with radius r = L − d. The speed does not change
   when the string touches the peg, so the energy is conserved and the ball climbs back to the starting height h0.
   th = angle from the vertical around the current centre, w = its angular velocity: th'' = −(g/r) sin th.
   If r < h0 the ball cannot reach h0 on its small circle: the string goes slack (tension m(w² r + g cos th) ≤ 0) or it winds
   around the peg; in both cases the motion stops there and the readout says so. */
{
  const L = 1, m = 0.5, ro = readout('ro-pend');
  let th0 = -50 * DEG, th = th0, w = 0, running = false, state = '', geo = null, trail = [];
  const restart = () => { th = th0; w = 0; running = false; state = ''; trail = []; report(); sim.render(); };
  const D = slider('r-peg', v => v < 0.05 ? 'nessun chiodo' : num(v * 100, 0) + ' cm', () => restart());
  const h0 = () => L * (1 - Math.cos(th0)), peg = () => D() >= 0.05 ? D() : 0;
  const radius = () => th > 0 ? L - peg() : L;
  const height = () => radius() * (1 - Math.cos(th));
  function report() {
    ro(state === 'slack' ? 'Il chiodo è troppo in basso: la pallina non può risalire alla quota di partenza e il filo si allenta.'
      : state === 'wound' ? 'Il chiodo è troppo in basso: il filo si avvolge attorno al chiodo.'
      : 'Quota di partenza ' + num(h0() * 100, 0) + ' cm · quota ora ' + num(height() * 100, 0) + ' cm · velocità ' + num(Math.abs(w) * radius(), 2) + ' m/s');
  }
  const sim = Lab.create($('fig-pend'), {
    step(S, dt) {
      if (!running) return;
      for (let i = 0; i < 50 && running; i++) {
        const h = dt / 50, old = th, r = radius();
        w -= g / r * Math.sin(th) * h; th += w * h;
        if (old * th < 0 || (old === 0 && th !== 0)) w *= r / radius();                    // same speed, new radius
        // energy correction, away from the turning points
        const v2 = 2 * g * (h0() - height());
        if (v2 > 0.05) w = Math.sign(w) * Math.sqrt(v2) / radius();
        if (th > Math.PI / 2 && w * w * radius() + g * Math.cos(th) <= 0) { state = 'slack'; running = false; }
        if (th > 2 * Math.PI) { state = 'wound'; running = false; th = 2 * Math.PI; }
      }
      const p = ball(); trail.push([p.x, p.y]); if (trail.length > 400) trail.shift();
      report();
    },
    hover: (S, p) => { const q = geo && ball(), s = geo && geo.px(q); return !!s && Math.hypot(p.x - s[0], p.y - s[1]) < 26; },
    down(S, p) { const s = geo.px(ball()); if (Math.hypot(p.x - s[0], p.y - s[1]) > 40) return false; running = false; },
    move(S, p) { th0 = clamp(Math.atan2(p.x - geo.x0, p.y - geo.y0), -80 * DEG, -15 * DEG); restart(); },
    draw(S, c) {
      const { W, H } = S, k = Math.min((H - 130) / 1.12, (W - 60) / 2.1), x0 = W / 2, y0 = 82, KD = Drawings.colours();
      geo = { x0, y0, k, px: p => [x0 + p.x * k, y0 + p.y * k] };
      Drawings.room(c, W, H, H - 18);
      Scenery.indoors(c, W, H - 18, [['plant', 0.07, 0.18], ['bookcase', 0.92, 0.27]]);
      c.fillStyle = KD.wood; c.fillRect(x0 - 70, y0 - 10, 140, 10);                       // support
      const yS = y0 + (L - h0()) * k;                                                      // starting height
      dashed(c, 14, yS, W - 14, yS); lab(c, 'quota di partenza', W - 14, yS - 12, 'right');
      c.strokeStyle = alpha(C.muted, 0.5); c.lineWidth = 2; c.beginPath(); trail.forEach(q => c.lineTo(x0 + q[0] * k, y0 + q[1] * k)); c.stroke();
      const [bx, by] = geo.px(ball()), yp = y0 + peg() * k;
      Drawings.rope(c, peg() && th > 0 ? [[x0, y0], [x0, yp], [bx, by]] : [[x0, y0], [bx, by]], 2);
      if (peg()) { c.fillStyle = C.obj; c.beginPath(); c.arc(x0, yp, 6, 0, Math.PI * 2); c.fill(); }
      Drawings.ball(c, bx, by, 14, th);
      if (running && Math.abs(w) > 0.05) { const v = w * radius() * 22; arrow(c, bx, by, bx + v * Math.cos(th), by - v * Math.sin(th), C.v, { width: 4 }); }
      const E = m * g * h0(), U = Math.min(E, m * g * height());
      energyBar(c, 14, 32, W - 28, 20, [{ sym: 'K', name: 'cinetica', val: E - U, col: tint.K }, { sym: 'U', name: 'potenziale', val: U, col: tint.U }], E);
    }
  });
  // position of the ball relative to the pivot (m, y downwards)
  function ball() { const r = radius(), y = th > 0 ? peg() : 0; return { x: r * Math.sin(th), y: y + r * Math.cos(th) }; }
  $('b-pend').addEventListener('click', () => { restart(); running = true; });
  $('b-pend-reset').addEventListener('click', restart);
  report();
}

/* ---------- 10. The track again, with the energy bars ----------
   Same track as in simulation 1, frictionless, with the energies and the mass of the cart. */
{
  const ro = readout('ro-bars');
  let T;
  const M = slider('r-tm', v => num(v, 1) + ' kg', () => T.refresh());
  T = trackSim({
    fig: 'fig-bars', start: [3.2, 0.5, 2.4, 0.8, 2.8, 1.2], bar: true, mass: M,
    report(i) {
      ro('Quota ' + num(i.h, 2) + ' m · velocità ' + num(Math.abs(i.v), 2) + ' m/s · E = K + U = ' + num(i.E, 1) + ' J' +
        (i.where === 'arrived' ? ' · Arrivato!' : i.where === 'uphill' ? ' · La pista parte in salita.' : i.turned ? ' · Torna indietro.' : ''));
    }
  });
  $('b-bars').addEventListener('click', T.go);
  $('b-bars-reset').addEventListener('click', T.reset);
}

/* ---------- 11. The spring launcher ----------
   A compressed spring throws a ball straight up. y = height of the ball above the point where it leaves the spring (y = 0,
   spring at rest); it starts at y = −x. For y < 0: a = k(−y)/m − g; for y > 0: a = −g. No friction, so
   ½ k x² = m g (x + y_max), with the zero of U at the starting point.
   The contact with the spring lasts a few hundredths of a second: it is shown 20 times slower. The spring is drawn 6 times
   larger than the height scale. */
{
  const YM = 4.2, ZOOM = 6, ro = readout('ro-launch');
  let y = 0, v = 0, running = false, top = 0, guess = 1.5, geo = null;
  const restart = () => { y = -X(); v = 0; running = false; top = 0; report(); sim.render(); };
  const Xc = slider('r-lx', q => num(q, 1) + ' cm', () => restart()), K = slider('r-lk', q => q + ' N/m', () => restart()), M = slider('r-lm', q => q + ' g', () => restart());
  const X = () => Xc() / 100, mass = () => M() / 1000;
  function report() {
    if (top > 0 && v <= 0) ro('Altezza massima ' + num(top, 2) + ' m · la tua previsione era ' + num(guess, 2) + ' m (scarto ' + num(Math.abs(top - guess), 2) + ' m).');
    else ro(running ? 'Altezza ' + num(Math.max(0, y), 2) + ' m · velocità ' + num(v, 2) + ' m/s' : 'Trascina la bandierina all\'altezza che prevedi, poi lancia.');
  }
  const sim = Lab.create($('fig-launch'), {
    step(S, dt) {
      if (!running) return;
      for (let left = dt; left > 1e-9;) {                            // left = screen time still to spend in this frame
        const slow = y < 0 ? 0.05 : 1, h = Math.min(1e-4, left * slow);
        const acc = q => (q < 0 ? -K() * q / mass() : 0) - g, a = acc(y);
        y += v * h + a * h * h / 2; v += (a + acc(y)) / 2 * h;       // velocity Verlet: keeps the energy
        top = Math.max(top, y); left -= h / slow;
        if (y <= -X() || (y < 0 && top > 0 && v >= 0)) { y = -X(); v = 0; running = false; break; }   // back to the start
      }
      report();
    },
    hover: (S, p) => !!geo && Math.abs(p.y - geo.Y(guess)) < 20 && p.x > geo.xa - 20,
    down: (S, p) => !!geo && Math.abs(p.y - geo.Y(guess)) < 34 && p.x > geo.xa - 20,
    move(S, p) { guess = clamp((geo.yr - p.y) / geo.k, 0, YM); if (!running) report(); },
    draw(S, c) {
      const { W, H } = S, KD = Drawings.colours(), yf = H - 16, spring = 0.13, k = (yf - 84) / (YM + spring * ZOOM), yr = yf - spring * ZOOM * k;
      const Y = q => q < 0 ? yr - q * ZOOM * k : yr - q * k, xc = W * 0.36, xa = W * 0.56;
      geo = { Y, yr, k, xa };
      Drawings.landscape(c, W, H, yf, 0, 80, { ground: 'lawn' });
      Scenery.outdoors(c, W, yf, [['tree', 0.12, 0.2], ['house', 0.84, 0.15]]);
      // axis of the heights
      c.strokeStyle = C.obj; c.lineWidth = 1.5; c.beginPath(); c.moveTo(xa, Y(0)); c.lineTo(xa, Y(YM)); c.stroke();
      for (let q = 0; q <= 4; q++) { c.beginPath(); c.moveTo(xa - 5, Y(q)); c.lineTo(xa + 5, Y(q)); c.stroke(); lab(c, q + ' m', xa + 11, Y(q)); }
      // guide tube, spring (its top follows the ball while they touch), ball
      const r = 9 + M() * 0.035, ys = y < 0 ? Y(y) : Y(0);
      c.fillStyle = alpha(KD.glass, 0.45); c.fillRect(xc - 24, yr - 14, 48, yf - yr + 14);
      Drawings.spring(c, xc, yf, xc, ys + 5, 13, 8);
      c.fillStyle = KD.metal; c.fillRect(xc - 18, ys, 36, 5);
      Drawings.ball(c, xc, Y(y) - r, r, 0);
      if (running && Math.abs(v) > 0.1) arrow(c, xc + 32, Y(y) - r, xc + 32, Y(y) - r - v * 10, C.v, { width: 4 });
      if (top > 0) { dashed(c, xc - 40, Y(top), xa, Y(top)); }
      // flag with the prediction
      const yg = Y(guess);
      dashed(c, xc - 40, yg, xa, yg, C.ink);
      c.fillStyle = KD.paint; c.beginPath(); c.moveTo(xa, yg); c.lineTo(xa + 16, yg - 12); c.lineTo(xa + 118, yg - 12); c.lineTo(xa + 118, yg + 12); c.lineTo(xa + 16, yg + 12); c.closePath(); c.fill();
      c.fillStyle = '#2b2100'; c.font = UIF; c.textBaseline = 'middle'; c.textAlign = 'left'; c.fillText('previsione ' + num(guess, 1), xa + 18, yg + 1);
      const E = K() * X() * X() / 2, Ue = y < 0 ? K() * y * y / 2 : 0, U = mass() * g * (y + X());
      energyBar(c, 14, 32, W - 28, 20, [{ sym: 'Uₑ', name: 'elastica', val: Ue, col: tint.S }, { sym: 'K', name: 'cinetica', val: Math.max(0, E - Ue - U), col: tint.K }, { sym: 'U', name: 'di quota', val: U, col: tint.U }], E);
    }
  });
  $('b-launch').addEventListener('click', () => { restart(); running = true; });
  restart();
}

/* ---------- 12. The longer road costs more ----------
   Rough floor seen from above, 6 m between A and B. The reader drags a 20 kg crate along any path; friction (μ = 0.3) always
   opposes the motion, so its work is −μ m g ℓ, with ℓ = length of the path. The finished paths stay in a small ranking. */
{
  const f = 0.3 * 20 * g, D = 6, ro = readout('ro-floor');            // f = friction force (N)
  let path = [[0, 0]], len = 0, auto = false, geo = null, done = false;
  const trials = [];
  const restart = () => { path = [[0, 0]]; len = 0; auto = false; done = false; report(); sim.render(); };
  function add(x, y) {                                               // new point of the path (m, from A)
    const q = path[path.length - 1], d = Math.hypot(x - q[0], y - q[1]);
    if (done || d < 0.03) return;
    path.push([x, y]); len += d;
    if (Math.hypot(x - D, y) < 0.25) {                               // arrived: the crate snaps onto B
      len += Math.hypot(x - D, y); path.push([D, 0]); done = true; auto = false;
      trials.push(len); if (trials.length > 4) trials.shift();
    }
    report();
  }
  function report() {
    ro(path.length < 2 ? 'Trascina la cassa da A a B seguendo la strada che vuoi.'
      : 'Strada ' + num(len, 1) + ' m · lavoro dell\'attrito −' + num(f, 0) + ' N · ' + num(len, 1) + ' m = ' + num(-f * len, 0) + ' J' + (done ? ' · Arrivata in B.' : ''));
  }
  const sim = Lab.create($('fig-floor'), {
    step(S, dt) { if (auto) add(Math.min(D, path[path.length - 1][0] + 2.5 * dt + 0.03), 0); },
    hover: (S, p) => { if (!geo) return false; const q = path[path.length - 1]; return Math.hypot(p.x - geo.X(q[0]), p.y - geo.Y(q[1])) < 30; },
    down(S, p) {
      if (done) { path = [[0, 0]]; len = 0; done = false; report(); }
      const q = path[path.length - 1]; auto = false;
      return Math.hypot(p.x - geo.X(q[0]), p.y - geo.Y(q[1])) < 40;
    },
    move(S, p) { add((clamp(p.x, 20, S.W - 20) - geo.x0) / geo.k, (clamp(p.y, 20, geo.h - 20) - geo.y0) / geo.k); },
    draw(S, c) {
      const { W, H } = S, KD = Drawings.colours(), h = H - 116, k = (W - 110) / D, x0 = 55, y0 = h / 2;
      const X = x => x0 + x * k, Y = y => y0 + y * k;
      geo = { X, Y, x0, y0, k, h };
      c.fillStyle = alpha(KD.wood, 0.22); c.fillRect(0, 0, W, h);     // floorboards
      c.strokeStyle = alpha(KD.wood, 0.6); c.lineWidth = 1; c.beginPath();
      for (let y = 24, i = 0; y < h; y += 24, i++) { c.moveTo(0, y + .5); c.lineTo(W, y + .5); for (let x = (i % 2) * 70; x < W; x += 140) { c.moveTo(x + .5, y - 24); c.lineTo(x + .5, y); } }
      c.stroke();
      dashed(c, X(0), Y(0), X(D), Y(0));
      for (const [n, x] of [['A', 0], ['B', D]]) {
        c.fillStyle = C.paper; c.strokeStyle = C.ink; c.lineWidth = 2.5; c.beginPath(); c.arc(X(x), Y(0), 22, 0, Math.PI * 2); c.fill(); c.stroke();
        lab(c, n, X(x), Y(0) - 33, 'center', C.ink);
      }
      c.strokeStyle = tint.Q; c.lineWidth = 5; c.lineJoin = 'round'; c.lineCap = 'round'; c.beginPath(); path.forEach(q => c.lineTo(X(q[0]), Y(q[1]))); c.stroke();
      const q = path[path.length - 1], p = path[Math.max(0, path.length - 4)], px = X(q[0]), py = Y(q[1]);
      Drawings.crate(c, px, py + 15, 30, 30);
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]);                 // friction force, opposite to the last piece of the path
      if (l > 0 && !done) arrow(c, px, py, px - (q[0] - p[0]) / l * 46, py - (q[1] - p[1]) / l * 46, C.F, { width: 4 });
      // energy lost in the last trials, compared with the straight road
      c.fillStyle = C.paper; c.fillRect(0, h, W, H - h);
      const rows = [{ n: 'strada diritta', l: D }, ...trials.map((t, i) => ({ n: 'prova ' + (i + 1), l: t }))], max = Math.max(...rows.map(r => r.l), 12);
      rows.forEach((r, i) => {
        const y = h + 8 + i * 21, w = (W - 210) * r.l / max;
        lab(c, r.n, 12, y + 8, 'left', C.ink, SMALL);
        c.fillStyle = i ? tint.Q : alpha(tint.Q, 0.45); c.fillRect(100, y, w, 15);
        lab(c, num(-f * r.l, 0) + ' J', 106 + w, y + 8, 'left', C.ink, SMALL);
      });
    }
  });
  $('b-floor').addEventListener('click', () => { restart(); auto = true; });
  $('b-floor-reset').addEventListener('click', () => { trials.length = 0; restart(); });
  report();
}

/* ---------- 13. The rough track ----------
   Same track, with friction: the mechanical energy K + U falls, the thermal energy Q grows, their sum stays the same.
   The orange dashed line is the height that the cart could still reach. */
{
  const ro = readout('ro-rough');
  let T;
  const mu = slider('r-mu', v => num(v, 2), () => T.reset());
  T = trackSim({
    fig: 'fig-rough', start: [3.6, 0.4, 2.0, 0.5, 1.6, 1.0], bar: true, mu, mass: () => 1,
    report(i) {
      ro('Energia meccanica K + U = ' + num(i.K + i.U, 1) + ' J · termica Q = ' + num(i.Q, 1) + ' J · somma ' + num(i.E, 1) + ' J' +
        (i.where === 'stopped' ? ' · Il carrellino si è fermato.' : i.where === 'arrived' ? ' · Arrivato!' : i.where === 'uphill' ? ' · La pista parte in salita.' : ''));
    }
  });
  $('b-rough').addEventListener('click', T.go);
  $('b-rough-reset').addEventListener('click', T.reset);
}

/* ---------- 14. Running up the stairs ----------
   Two people climb the same stairs (6 m) at constant speed in the times chosen by the reader. Work against the weight W = m g h,
   average power P = W / t. The powers are compared with everyday machines on a logarithmic scale (each tick is ×10). */
{
  const HS = 6, ro = readout('ro-stairs');
  const WHO = [{ head: 'pony', torso: 'tshirt', shirt: 'fabric', skin: '#d4a181', shoe: 'tennis' }, { head: 'short-2', torso: 'hoodie', shirt: 'paint', skin: '#8d5b3e', shoe: 'tennis' }];
  const MACHINES = [['lampadina', 10, 'lampadina'], ['asciugacapelli', 2000, 'phon'], ['automobile', 70000, 'auto']];   // indicative powers (W), with a short name for narrow screens
  /* Joints of a person climbing N steps, each tw wide and rise tall (px), for a figure h tall. p = number of steps climbed by the feet:
     during the j-th unit of p one foot (0 when j is odd, 1 when it is even) goes from step j − 2 to step j, while the other stands still
     on step j − 1; one last move brings the feet together on the landing, so p goes from 0 to N + 1. The foot is lifted before it goes
     forward, to clear the edge of the step. The hip rises steadily: the standing leg starts bent and straightens, pushing the body up.
     Returns the pose and the position of the body: x from the foot of the stairs, y above the ground (px). */
  function climb(p, N, tw, rise, h) {
    const ease = q => q * q * (3 - 2 * q), at = k => (k - 1) * tw + (k > 0 ? 0.025 * h : 0);    // at(k) = abscissa of the ankle on step k: the heel is on the step
    const level = clamp(p - 0.9, 0, N), x = at(clamp(p - 0.6, 0, N)) + 0.03 * h, y = level * rise;
    const moving = ease(clamp(Math.min(p, N + 1 - p), 0, 1));         // 0 at rest, 1 in full stride: blends the two poses
    const pose = People.mixJoints(People.joints({ pose: 'standing' }), People.joints({ pose: 'walking', ph: Math.PI * (p - 0.5) }), moving);
    const hip = 0.505 - 0.015 * moving, drop = hip - pose.hip, lean = 0.13 * moving;
    const j = Math.min(Math.floor(p) + 1, N + 1), q = clamp((p - j + 1) / 0.9, 0, 1);   // current move and its progress: 10% with both feet down
    pose.feet = [0, 1].map(i => {
      const swinging = (j % 2 === 1) === (i === 0), a = Math.max(0, swinging ? j - 2 : j - 1), b = Math.min(j, N);
      let fx = at(a), fy = a * rise, tilt = 0;
      if (swinging) {
        fx += ease(q) ** 1.3 * (at(b) - at(a));
        fy += (1 - (1 - q) ** 2) * (b - a) * rise + 0.35 * rise * Math.sin(Math.PI * q);
        tilt = -0.45 * Math.sin(Math.PI * q) * (1 - q);               // the heel leaves the step first
      }
      return { x: (fx - x) / h + (i ? -0.012 : 0.012), y: (fy - y) / h + 18 / 430, tilt };
    });
    pose.hands = pose.hands.map(m => ({ x: m.x + 0.295 * Math.sin(lean), y: m.y + drop }));
    Object.assign(pose, { hip, lean });
    return { pose, x, y };
  }
  let t = 0, running = false;
  const restart = () => { t = 0; running = false; report(); sim.render(); };
  const M = [slider('r-mA', v => v + ' kg', () => restart()), slider('r-mB', v => v + ' kg', () => restart())];
  const T = [slider('r-tA', v => v + ' s', () => restart()), slider('r-tB', v => v + ' s', () => restart())];
  const work = i => M[i]() * g * HS, power = i => work(i) / T[i]();
  function report() {
    ro([0, 1].map(i => 'AB'[i] + ': W = ' + num(work(i), 0) + ' J in ' + T[i]() + ' s, P = ' + num(power(i), 0) + ' W').join(' · '));
  }
  const sim = Lab.create($('fig-stairs'), {
    step(S, dt) {
      if (!running) return;
      t += dt;
      if (t >= Math.max(T[0](), T[1]())) running = false;
    },
    draw(S, c) {
      const { W, H } = S, KD = Drawings.colours(), yf = H - 118, w = W / 2, sw = w * 0.62, hs = Math.min(yf - 110, sw * 1.15), N = Math.round(hs / 12);   // steps about 12 px tall, in proportion to the people
      Drawings.landscape(c, W, yf + 12, yf, 0, 80);
      [0, 1].forEach(i => {
        // one staircase in each half: N steps, then the landing
        const x0 = i * w + w * 0.2, f = Math.min(1, t / T[i]()), h = Math.min(92, w * 0.5);
        c.fillStyle = KD.stone; c.beginPath(); c.moveTo(x0, yf);
        for (let k = 0; k < N; k++) { c.lineTo(x0 + k * sw / N, yf - (k + 1) * hs / N); c.lineTo(x0 + (k + 1) * sw / N, yf - (k + 1) * hs / N); }
        c.lineTo((i + 1) * w - 8, yf - hs); c.lineTo((i + 1) * w - 8, yf); c.closePath(); c.fill();
        const b = climb(f * (N + 1), N, sw / N, hs / N, h);
        People.draw(c, x0 + b.x, yf - b.y, h, { ...WHO[i], pose: b.pose });
        lab(c, 'AB'[i] + ' · ' + num(Math.min(t, T[i]()), 1) + ' s', i * w + 14, 18, 'left', C.ink);
        lab(c, num(power(i), 0) + ' W', i * w + 14, 38, 'left', C.ink, '700 20px "Atkinson Hyperlegible Next", system-ui, sans-serif');
      });
      c.strokeStyle = C.line; c.beginPath(); c.moveTo(w, 10); c.lineTo(w, yf); c.stroke();
      // logarithmic scale from 1 W to 100 kW
      const xa = 24, wa = W - 48, ya = H - 50, X = P => xa + Math.log10(P) / 5 * wa;
      c.strokeStyle = C.obj; c.lineWidth = 2; c.beginPath(); c.moveTo(xa, ya); c.lineTo(xa + wa, ya);
      ['1 W', '10 W', '100 W', '1 kW', '10 kW', '100 kW'].forEach((s, e) => { c.moveTo(X(10 ** e), ya - 5); c.lineTo(X(10 ** e), ya + 5); lab(c, s, X(10 ** e), ya + 17, 'center', C.muted, SMALL); });
      c.stroke();
      for (const [long, P, short] of MACHINES) { const s = W < 480 ? short : long; c.fillStyle = KD.metal; c.beginPath(); c.arc(X(P), ya, 6, 0, Math.PI * 2); c.fill(); lab(c, s, X(P), ya + 36, 'center', C.ink, SMALL); }
      [0, 1].forEach(i => {                                          // the two people, above the line; B a little higher so that they never overlap
        const x = X(power(i)), up = i ? 30 : 12;
        c.strokeStyle = C.ink; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x, ya); c.lineTo(x, ya - up); c.stroke();
        c.fillStyle = i ? KD.paint : KD.fabric; c.beginPath(); c.arc(x, ya - up, 9, 0, Math.PI * 2); c.fill();
        text(c, 'AB'[i], x, ya - up, { align: 'center', color: '#1b1b1b', halo: 'transparent', font: SMALL });
      });
    }
  });
  $('b-stairs').addEventListener('click', () => { t = 0; running = true; });
  $('b-stairs-reset').addEventListener('click', restart);
  report();
}
}
