/* Simulations of the chapter "I fluidi in movimento" (fluids in motion, fluidodinamica.html).
   Each { } block is an independent simulation, bound to a <div class="fig"> of the page.
   Shared conventions (the same as in the other chapters):
   - physical quantities are in SI units (m, s, kg, N, Pa); conversion to pixels happens only when drawing;
   - on screen y grows downwards, in the physical world upwards: hence the minus signs;
   - st holds the state of the simulation, step() advances it by dt seconds, draw() draws it;
   - vector colours: red for forces, blue for velocities, purple for accelerations; everything else in soft colours;
   - the numeric readout line below the figure (.ro) updates at most ~10 times per second.
   Chapter constants: g = 9.8 m/s², water density 1000 kg/m³, atmospheric pressure 1.013·10⁵ Pa. */
{
const $ = id => document.getElementById(id);
const { C, arrow, text, alpha, num } = Lab;
const UIF = '600 13px "Atkinson Hyperlegible Next", system-ui, sans-serif';
const BIG = '600 20px "Atkinson Hyperlegible Next", system-ui, sans-serif';
const g = 9.8, RHO = 1000, P0 = 101300;
const DEG = Math.PI / 180;

// Group of exclusive buttons (only one pressed): updates aria-pressed and calls on(button)
function seg(btns, on) {
  btns.forEach(b => b.addEventListener('click', () => {
    btns.forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
    on(b);
  }));
}

// Set a slider's value from code and notify its listeners (also updates the <output>)
function setRange(id, v) {
  const el = $(id);
  el.value = v;
  el.dispatchEvent(new Event('input'));
}

// Descriptive label (grey unless a colour is given), with a halo in the background colour
const lab = (c, s, x, y, align = 'left', col = C.muted, font = UIF) => text(c, s, x, y, { align, color: col, font });

// Number with a decimal comma and no useless decimals for the readouts: 1234,5 → «1235», 0,0423 → «0,042»
const sigFigs = (x, sig = 3) => {
  if (x === 0 || !isFinite(x)) return '0';
  const d = Math.max(0, sig - 1 - Math.floor(Math.log10(Math.abs(x))));
  return num(x, Math.min(d, 4));
};

/* Drawing colours: K = roles of js/drawings.js (they follow the theme). Water uses the 'water' role if the drawing
   library offers it, otherwise the glass colour, which is already a light blue (light theme) or a deep blue (dark theme). */
const K = () => Drawings.colours();
const water = () => K().water || K().glass;

/* ---------- Duct: a pipe described by its centre line ----------
   points = [[x, y, r], ...] closely spaced along the centre line (pixels), r = inner radius of the pipe at that point.
   The pipe has a circular cross-section: the area is proportional to r², so by the continuity equation the velocity
   at a point is v(s) = v₁ · (r₁ / r(s))², where s is the distance measured along the centre line.
   Returns:
   - L: length of the centre line (px);
   - at(s): point of the centre line {x, y, r, nx, ny} (n = normal, i.e. the "across" direction);
   - vrel(s): ratio v(s)/v₁ = (r₁/r(s))²;
   - draw(c, wall): water and walls; slice(c, sa, sb, col): colours the stretch of fluid between sa and sb.
   The fluid particles are pairs (s, u), with u between −1 and 1 the position across: they move along s with
   ds/dt = v(s) and stay at the same fraction u of the radius, as in an orderly flow. */
function pipe(points) {
  const P = points.map(([x, y, r]) => ({ x, y, r, s: 0, nx: 0, ny: 0 }));
  for (let i = 1; i < P.length; i++) P[i].s = P[i - 1].s + Math.hypot(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y);
  for (let i = 0; i < P.length; i++) {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)];
    const L = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    P[i].nx = -(b.y - a.y) / L; P[i].ny = (b.x - a.x) / L;          // tangent rotated by 90°
  }
  const L = P[P.length - 1].s, r1 = P[0].r;
  // linear interpolation between the two samples enclosing s (binary search)
  function at(s) {
    s = Math.max(0, Math.min(L, s));
    let lo = 0, hi = P.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (P[m].s <= s) lo = m; else hi = m; }
    const a = P[lo], b = P[hi], t = b.s > a.s ? (s - a.s) / (b.s - a.s) : 0;
    const f = k => a[k] + (b[k] - a[k]) * t;
    return { x: f('x'), y: f('y'), r: f('r'), nx: f('nx'), ny: f('ny') };
  }
  const vrel = s => (r1 / at(s).r) ** 2;
  // outline of the fluid between sa and sb: one side on the way out and the other on the way back
  function outline(c, sa, sb, d = 0) {
    const n = Math.max(2, Math.ceil((sb - sa) / 6));
    c.beginPath();
    for (let i = 0; i <= n; i++) { const q = at(sa + (sb - sa) * i / n); c.lineTo(q.x + q.nx * (q.r + d), q.y + q.ny * (q.r + d)); }
    for (let i = n; i >= 0; i--) { const q = at(sa + (sb - sa) * i / n); c.lineTo(q.x - q.nx * (q.r + d), q.y - q.ny * (q.r + d)); }
    c.closePath();
  }
  function draw(c, wall = 7) {
    c.fillStyle = water(); outline(c, 0, L); c.fill();
    c.strokeStyle = K().metal; c.lineWidth = wall; c.lineCap = 'round'; c.lineJoin = 'round';
    for (const sgn of [1, -1]) {
      c.beginPath();
      for (const q of P) c.lineTo(q.x + sgn * q.nx * (q.r + wall / 2), q.y + sgn * q.ny * (q.r + wall / 2));
      c.stroke();
    }
  }
  function slice(c, sa, sb, col) {
    sa = Math.max(0, sa); sb = Math.min(L, sb);
    if (sb <= sa) return;
    c.fillStyle = col; outline(c, sa, sb); c.fill();
  }
  return { L, at, vrel, draw, slice, outline };
}

/* Fluid in a duct: particles and "slices" of equal volume.
   - particles: n dots (s, u) that move with the local velocity and re-enter from the start when they leave;
   - slice boundaries: every T seconds a new one is born at the inlet, then it moves with the fluid. Between two boundaries
     there is always the same volume (what enters in T seconds), so a slice gets longer where the pipe narrows.
   advance(dt, v1px): v1px = inlet velocity in pixels per second. */
function fluid(tube, n, T = 0) {
  const F = { tube, part: [], borders: [], t: 0, T };
  for (let i = 0; i < n; i++) F.part.push({ s: Math.random() * tube.L, u: (Math.random() * 2 - 1) * 0.85 });
  F.advance = (dt, v1px) => {
    const travel = s => v1px * tube.vrel(s) * dt;
    for (const p of F.part) { p.s += travel(p.s); if (p.s > tube.L) p.s -= tube.L; }
    if (!F.T) return;
    F.t += dt;
    for (let i = 0; i < F.borders.length; i++) F.borders[i].s += travel(F.borders[i].s);
    while (F.borders.length && F.borders[0].s > tube.L) F.borders.shift();
    if (F.t >= F.T) { F.t -= F.T; F.k = (F.k || 0) + 1; F.borders.push({ s: 0, k: F.k }); }
  };
  // fill the pipe with slices from the start, simulating the necessary time in advance
  F.prepare = v1px => {
    F.borders = []; F.t = 0;
    let guard = 0;
    while ((!F.borders.length || F.borders[0].s < tube.L * 0.98) && guard++ < 4000) F.advance(0.02, v1px);
  };
  F.draw = (c, sliceCol, particleCol = 'rgba(255,255,255,.75)') => {
    if (F.T && sliceCol) {
      // slices with even k are coloured, odd ones keep the water colour
      // boundaries are in order of birth: b[0] is the oldest, i.e. the furthest along the pipe.
      // The fluid between boundary k (in front) and k + 1 (behind) entered between those two instants: it is slice k.
      const b = F.borders;
      if (!b.length) return;
      if ((b[0].k - 1) % 2 === 0) tube.slice(c, b[0].s, tube.L, sliceCol);
      for (let i = 0; i < b.length; i++) if (b[i].k % 2 === 0) tube.slice(c, i + 1 < b.length ? b[i + 1].s : 0, b[i].s, sliceCol);
    }
    c.fillStyle = particleCol;
    for (const p of F.part) {
      const q = tube.at(p.s);
      c.beginPath(); c.arc(q.x + q.nx * q.r * p.u, q.y + q.ny * q.r * p.u, 1.8, 0, Math.PI * 2); c.fill();
    }
  };
  return F;
}

/* Profile of a pipe with a constriction: relative radius (1 = wide pipe) at point t ∈ [0, 1] of the length.
   The pipe stays wide up to t = 0.30, narrows with a smooth transition (half cosine) up to t = 0.42, stays
   narrow up to 0.58 and widens again by 0.70. k = A₂/A₁ is the ratio between the areas; the radius goes as √k. */
function throat(t, k) {
  const a = 0.3, b = 0.42, c = 0.58, d = 0.7;
  let s = 0;
  if (t > a && t < b) s = 0.5 - 0.5 * Math.cos((t - a) / (b - a) * Math.PI);
  else if (t >= b && t <= c) s = 1;
  else if (t > c && t < d) s = 0.5 + 0.5 * Math.cos((t - c) / (d - c) * Math.PI);
  return 1 - (1 - Math.sqrt(k)) * s;
}

/* ---------- S1. The water hose with a thumb (at the top of the page) ----------
   A person holds a garden hose horizontally with arms stretched, with the nozzle in the hand, about 1.3 m above the ground.
   Model: the tap always delivers the same flow rate q = 0.30 L/s (i.e. 3.0·10⁻⁴ m³/s); the hose has an inner
   diameter of 15 mm (area A = 1.77·10⁻⁴ m²). The thumb covers a fraction f of the nozzle, so the water leaves through
   an area A (1 − f) with velocity v = q / (A (1 − f)) (continuity equation). Outside the hose each drop is a
   projectile launched horizontally: x = v t, y = h − ½ g t², and it hits the ground after t = √(2h/g).
   Simplifications: air is neglected, as is the fact that in reality the thumb also reduces the flow rate a little. */
{
  const Q = 3.0e-4, A = Math.PI * 0.0075 ** 2;
  let HB = 1.3;                                     // height of the nozzle (m): that of the hand, computed in resize
  const st = { drops: [], acc: 0, tr: 0 };
  const ro = $('ro-tube');
  const frac = Lab.range('r-tube', v => num(v, 0) + '%');
  const vOut = () => Q / (A * (1 - frac() / 100));
  let ppm = 100, x0 = 60, yT = 200, hand = { x: 0, y: 0 };
  const OP = { pose: 'reaching', head: 'curly', torso: 'tshirt', shirt: 'fabric', trousers: 'fabric2', skin: '#c58c62', shoe: 'tennis' };
  function report() {
    const v = vOut(), d = v * Math.sqrt(2 * HB / g);
    ro.innerHTML = 'Bocca coperta al ' + num(frac(), 0) + '%: l\'acqua esce a <b>' + num(v, 1) + ' m/s</b> e arriva a <b>' + num(d, 1) + ' m</b> dai piedi del getto.';
  }
  const sim = Lab.create($('fig-tube'), {
    resize(S) {
      // horizontally about 0.8 m (person) + 5.5 m (longest jet) are needed; vertically the person, 1.8 m
      ppm = Math.min((S.W - 40) / 7.2, (S.H - 40) / 2.0);
      yT = S.H - 26; x0 = 20 + 0.25 * ppm;
      const h = 1.7 * ppm, m = People.hand(h, OP);
      hand = { x: x0 + m.x, y: yT + m.y };
      HB = -m.y / ppm;
    },
    step(S, dt) {
      const v = vOut();
      // new drops at the nozzle: many per second, with a little scatter to look like real water
      st.acc += dt * 90;
      while (st.acc >= 1) {
        st.acc -= 1;
        const age = Math.random() * dt;
        st.drops.push({ x: 0, y: 0, vx: v * (1 + (Math.random() - 0.5) * 0.04), vy: (Math.random() - 0.5) * 0.08, t: -age });
      }
      // projectile motion of each drop (coordinates in metres relative to the nozzle, y upwards)
      for (const d of st.drops) { d.t += dt; d.x += d.vx * dt; d.vy -= g * dt; d.y += d.vy * dt; }
      st.drops = st.drops.filter(d => d.y > -HB);
      st.tr += dt; if (st.tr > 0.1) { st.tr = 0; report(); }
    },
    draw(S, c) {
      const KD = K(), bx = hand.x + 0.03 * ppm, by = hand.y;
      Drawings.landscape(c, S.W, S.H, yT, 0, ppm, { ground: 'lawn' });
      Scenery.outdoors(c, S.W, yT, [['tree', 0.68, 0.26], ['house', 0.87, 0.2], ['bush', 0.77, 0.08, { flowers: 'paint' }]]);
      // ticks every metre on the lawn, measured from the nozzle
      c.strokeStyle = alpha(C.muted, 0.7); c.lineWidth = 1.5;
      for (let m = 1; bx + m * ppm < S.W - 10; m++) {
        const x = bx + m * ppm;
        c.beginPath(); c.moveTo(x, yT); c.lineTo(x, yT + 8); c.stroke();
        text(c, m + ' m', x, yT + 17, { align: 'center', halo: KD.soil, font: UIF });
      }
      // the jet: first the thin theoretical trajectory, then the drops
      const v = vOut(), tv = Math.sqrt(2 * HB / g);
      c.strokeStyle = alpha(water(), 0.9); c.lineWidth = 5; c.lineCap = 'round';
      c.beginPath();
      for (let i = 0; i <= 30; i++) { const t = tv * i / 30; c.lineTo(bx + v * t * ppm, by + 0.5 * g * t * t * ppm); }
      c.stroke();
      c.fillStyle = water();
      for (const d of st.drops) { c.beginPath(); c.arc(bx + d.x * ppm, by - d.y * ppm, 2.6, 0, Math.PI * 2); c.fill(); }
      // puddle where the jet lands
      const xd = bx + v * tv * ppm;
      c.fillStyle = alpha(water(), 0.8); c.beginPath(); c.ellipse(xd, yT + 2, 26, 5, 0, 0, Math.PI * 2); c.fill();
      // hose (coming from the ground, behind the person, and rising to the hand), then the person on top
      const h = 1.7 * ppm;
      c.strokeStyle = KD.fabric2; c.lineWidth = 7; c.lineCap = 'round'; c.lineJoin = 'round';
      c.beginPath(); c.moveTo(0, yT - 4); c.bezierCurveTo(x0 + 0.3 * ppm, yT - 2, hand.x - 0.2 * ppm, by + 0.5 * ppm, hand.x - 0.1 * ppm, by);
      c.lineTo(bx, by); c.stroke();
      People.draw(c, x0, yT, h, OP);
      // the thumb on the nozzle: a skin-coloured disc covering the upper part of the opening
      const f = frac() / 100;
      c.fillStyle = '#c58c62';
      if (f > 0) { c.beginPath(); Drawings.rr(c, bx - 5, by - 7, 9, 14 * f, 4); c.fill(); }
      // blue arrow of the exit velocity (scale: 14 px per m/s)
      arrow(c, bx + 6, by - 16, bx + 6 + v * 14, by - 16, C.v, { width: 3.5, label: ['v'], ldist: 12 });
    }
  });
  report();
}

/* ---------- S2. Streamlines around an obstacle ----------
   A channel where water flows from left to right around a pole (a circle of radius R).
   Ink is injected from the left in stripes of two colours; each dot moves with the local velocity of the fluid.
   - Slow flow: the ideal flow around a cylinder (potential flow) is used, with velocity
       u = U (1 − R² (x² − y²) / ρ⁴),  w = −U · 2 R² x y / ρ⁴   (ρ = distance from the centre of the pole).
     The ink stripes stay separate: they are the streamlines, and the picture does not change over time.
   - Fast flow: on top of the ideal flow, behind the pole, vortices shed alternately from
     above and below (Rankine vortices) and are carried away; the ink gets mixed.
     It is a qualitative picture of turbulent motion, not the exact solution of the fluid equations.
   Units: coordinates are in pole radii (R = 1); U = 2.5 radii per second for the slow flow, 6 for the fast one. */
{
  const st = { p: [], vort: [], tv: 0, fast: false, acc: 0, side: 1, t: 0 };
  let sc = 30, cx = 200, cy = 150, xmin = -6, xmax = 14, ymax = 4;
  const ROWS = 11;
  const U = () => st.fast ? 6 : 2.5;
  function vel(x, y) {
    const r2 = x * x + y * y, U0 = U();
    if (r2 < 1) return [0, 0];
    const r4 = r2 * r2;
    let u = U0 * (1 - (x * x - y * y) / r4), w = -U0 * 2 * x * y / r4;
    // wake vortices: tangential velocity Γ/(2π d) outside the core, rigid rotation inside
    for (const v of st.vort) {
      const dx = x - v.x, dy = y - v.y, d2 = dx * dx + dy * dy, a2 = 0.45 * 0.45;
      const k = v.G / (2 * Math.PI * Math.max(d2, a2));
      u += -k * dy; w += k * dx;
    }
    return [u, w];
  }
  // one simulation step: new ink, vortices, movement of the dots
  function advance(dt) {
    st.t += dt;
    const U0 = U(), gap = (2 * ymax - 0.6) / (ROWS - 1);
    // ink: one dot per stripe every 0.25 radii travelled by the flow
    st.acc += dt * U0 / 0.25;
    while (st.acc >= 1) {
      st.acc -= 1;
      for (let i = 0; i < ROWS; i++) st.p.push({ x: xmin, y: -ymax + 0.3 + i * gap + (st.fast ? (Math.random() - 0.5) * 0.05 : 0), k: i % 2 });
    }
    // vortices: in the fast flow one sheds every 0.45 s, alternating the direction of rotation
    if (st.fast) {
      st.tv += dt;
      if (st.tv > 0.45) { st.tv = 0; st.side = -st.side; st.vort.push({ x: 1.4, y: 0.55 * st.side, G: -st.side * 2.8 * U() }); }
    }
    for (const v of st.vort) { v.x += 0.75 * U0 * dt; v.y += 0.05 * Math.sin(st.t * 3 + v.G) * dt; }
    st.vort = st.vort.filter(v => v.x < xmax + 3);
    // move the dots in two half steps (midpoint method), then drop those that left or are inside the pole
    for (const p of st.p) {
      const [u1, w1] = vel(p.x, p.y);
      const [u2, w2] = vel(p.x + u1 * dt / 2, p.y + w1 * dt / 2);
      p.x += u2 * dt; p.y += w2 * dt;
      if (st.fast && p.x > 0.5) p.y += (Math.random() - 0.5) * 0.15 * dt * U0;   // small mixing
    }
    st.p = st.p.filter(p => p.x < xmax && Math.abs(p.y) < ymax + 1 && p.x * p.x + p.y * p.y > 0.9);
  }
  // fill the channel with ink before showing it, simulating the crossing time in advance
  const refill = () => { for (let t = 0; t < (xmax - xmin) / U() * 1.3; t += 0.03) advance(0.03); };
  const sim = Lab.create($('fig-lines'), {
    resize(S) {
      sc = Math.min(S.W / 20, S.H / 8.6); cy = S.H / 2; cx = sc * 6.2;
      xmin = -cx / sc - 0.5; xmax = (S.W - cx) / sc + 0.5; ymax = cy / sc;
      if (!st.p.length) refill();
    },
    step(S, dt) { advance(dt); },
    draw(S, c) {
      const KD = K();
      c.fillStyle = alpha(water(), 0.55); c.fillRect(0, 0, S.W, S.H);
      const col = [KD.fabric, KD.paint];
      for (const p of st.p) {
        c.fillStyle = col[p.k];
        c.beginPath(); c.arc(cx + p.x * sc, cy - p.y * sc, 2.4, 0, Math.PI * 2); c.fill();
      }
      // the pole, seen from above
      c.fillStyle = KD.wood; c.beginPath(); c.arc(cx, cy, sc, 0, Math.PI * 2); c.fill();
      c.fillStyle = 'rgba(0,0,0,.12)'; c.beginPath(); c.arc(cx, cy, sc * 0.62, 0, Math.PI * 2); c.fill();
      // blue arrow of the incoming flow velocity (scale: 9 px per radius per second)
      arrow(c, 16, 26, 16 + U() * 9, 26, C.v, { width: 3.5, label: ['v'], ldist: 12 });
      lab(c, st.fast ? 'corrente veloce: moto turbolento' : 'corrente lenta: moto stazionario', S.W - 14, S.H - 16, 'right', C.ink);
    }
  });
  seg([...document.querySelectorAll('[data-lines]')], b => {
    st.fast = b.dataset.lines === '1'; st.vort = []; st.tv = 0;
    if (!st.fast) { st.p = []; refill(); }       // going back to the slow flow restarts from orderly stripes
    sim.play();
  });
}

/* ---------- S3. Flow rate: how much comes out of the pipe ----------
   A horizontal pipe 1.5 m long carries water into a 10 L bucket.
   Sliders: cross-section area A (1–10 cm²) and water velocity v (0.1–1.0 m/s), the same across the whole section.
   Every second, a "slice" of water v · 1 s long passes through a section of the pipe, i.e. a volume A · v · 1 s:
   the slices coloured in alternate stripes are exactly the volumes passing in one second. Flow rate q = A v (m³/s),
   also shown in litres per second (1 L = 10⁻³ m³). The bucket fills by q · Δt.
   The pipe diameter is drawn larger than real (proportional to √A) to make it visible. */
{
  const LT = 1.5, VS = 0.010;                      // length of the pipe (m), volume of the bucket (m³ = 10 L)
  const st = { V: 0, t: 0, tr: 0, full: false };
  const ro = $('ro-flow');
  let ppm = 300, tube = null, F = null, geo = {};
  const area = Lab.range('r-p-area', v => num(v, 0) + ' cm²', () => rebuild());
  const vel = Lab.range('r-p-vel', v => num(v, 2) + ' m/s', () => { if (F) F.prepare(vel() * ppm); });
  function rebuild() {
    if (!geo.x0) return;
    const r = 8 + 26 * Math.sqrt(area() / 10);       // drawn radius (px)
    const pts = [];
    for (let i = 0; i <= 60; i++) pts.push([geo.x0 + i / 60 * LT * ppm, geo.y, r]);
    tube = pipe(pts);
    F = fluid(tube, 70, 1.0);
    F.prepare(vel() * ppm);
  }
  function report() {
    const q = area() * 1e-4 * vel();
    let s = 'Portata <b>q = A v = ' + num(area(), 0) + ' cm² · ' + num(vel(), 2) + ' m/s = ' + sigFigs(q * 1e6) + ' cm³/s = ' + num(q * 1000, 2) + ' L/s</b>. ';
    s += st.full ? 'Secchio pieno in ' + num(st.t, 1) + ' s.' : 'Nel secchio: ' + num(st.V * 1000, 1) + ' L in ' + num(st.t, 1) + ' s.';
    ro.innerHTML = s;
  }
  Lab.create($('fig-flow'), {
    resize(S) {
      const bw = Math.min(150, S.W * 0.24);
      ppm = (S.W - bw * 0.6 - 70) / LT;
      const xe = 16 + LT * ppm;                          // mouth of the pipe: above the left part of the bucket
      geo = { x0: 16, y: S.H * 0.36, bx: xe + bw * 0.12, bw, bt: S.H * 0.52, bb: S.H - 22 };
      rebuild();
    },
    step(S, dt) {
      if (!F) return;
      F.advance(dt, vel() * ppm);
      if (!st.full) {
        st.V += area() * 1e-4 * vel() * dt; st.t += dt;
        if (st.V >= VS) { st.V = VS; st.full = true; }
      }
      st.tr += dt; if (st.tr > 0.1) { st.tr = 0; report(); }
    },
    draw(S, c) {
      if (!tube) return;
      const KD = K(), r = tube.at(0).r, xe = geo.x0 + LT * ppm, v = vel();
      // jet falling from the mouth of the pipe into the bucket (projectile trajectory, at the same scale)
      const yl = geo.bb - (geo.bb - geo.bt) * st.V / VS;           // water level in the bucket
      c.save(); c.beginPath(); c.rect(0, 0, S.W, yl + 2); c.clip();
      c.fillStyle = water(); c.beginPath();
      const n = 24, tmax = Math.sqrt(2 * Math.max(1, yl - geo.y + r) / (g * ppm));
      for (let i = 0; i <= n; i++) { const t = tmax * i / n; c.lineTo(xe + v * t * ppm, geo.y - r * 0.9 + 0.5 * g * t * t * ppm); }
      for (let i = n; i >= 0; i--) { const t = tmax * i / n; c.lineTo(xe + v * t * ppm - r * 0.5, geo.y + r * 0.9 + 0.5 * g * t * t * ppm); }
      c.fill(); c.restore();
      // bucket: slightly flared walls, water inside and ticks every 2 L
      const { bx, bw, bt, bb } = geo, hw = bw / 2, tw = bw * 0.58;
      c.save();
      c.beginPath(); c.moveTo(bx - hw, bt); c.lineTo(bx - tw, bb); c.lineTo(bx + tw, bb); c.lineTo(bx + hw, bt); c.closePath(); c.clip();
      c.fillStyle = alpha(KD.glass, 0.35); c.fillRect(bx - hw, bt, bw, bb - bt);
      c.fillStyle = water(); c.fillRect(bx - hw, yl, bw, bb - yl);
      c.restore();
      c.strokeStyle = KD.metal; c.lineWidth = 5; c.lineJoin = 'round';
      c.beginPath(); c.moveTo(bx - hw, bt); c.lineTo(bx - tw, bb); c.lineTo(bx + tw, bb); c.lineTo(bx + hw, bt); c.stroke();
      for (let l = 2; l <= 10; l += 2) {
        const y = bb - (bb - bt) * l / 10, xr = bx + tw + (hw - tw) * l / 10;
        c.strokeStyle = alpha(C.ink, 0.5); c.lineWidth = 1.5; c.beginPath(); c.moveTo(xr - 12, y); c.lineTo(xr - 3, y); c.stroke();
        lab(c, l + ' L', xr - 16, y, 'right');
      }
      // pipe with the one-second slices
      tube.draw(c);
      F.draw(c, alpha(KD.fabric, 0.45));
      // reference section halfway along the pipe and length of the 1 s slice
      const xm = geo.x0 + 0.25 * ppm;
      c.strokeStyle = C.ink; c.lineWidth = 2; c.setLineDash([5, 4]);
      c.beginPath(); c.ellipse(xm, geo.y, r * 0.35, r + 3, 0, 0, Math.PI * 2); c.stroke(); c.setLineDash([]);
      lab(c, 'sezione A', xm, geo.y - r - 18, 'center', C.ink);
      const yq = geo.y + r + 26;
      c.strokeStyle = C.muted; c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(xm, yq - 6); c.lineTo(xm, yq + 6); c.moveTo(xm + v * ppm, yq - 6); c.lineTo(xm + v * ppm, yq + 6);
      c.moveTo(xm, yq); c.lineTo(xm + v * ppm, yq); c.stroke();
      lab(c, 'v · 1 s = ' + num(v, 2) + ' m', xm + v * ppm / 2, yq + 16, 'center', C.ink);
      // blue velocity arrow (scale: 60 px per m/s)
      arrow(c, xe - 70, geo.y - r - 18, xe - 70 + v * 60, geo.y - r - 18, C.v, { width: 3.5, label: ['v'], ldist: 12 });
    }
  });
  $('b-flow').addEventListener('click', () => { st.V = 0; st.t = 0; st.full = false; report(); });
  report();
}

/* ---------- S4. The constriction: continuity equation ----------
   A horizontal pipe with a narrowed stretch in the middle. The radius profile is
     r(x) = r₁ · [1 − (1 − √k) · b(x)],   with b(x) = smooth (cosine) "bump" equal to 1 at the centre and 0 at the sides,
   where k = A₂/A₁ is the ratio between the area of the constriction and that of the wide pipe (A₁ = 20 cm²).
   By the continuity equation A₁ v₁ = A₂ v₂, so v₂ = v₁ / k. The striped slices all hold the same
   volume (what enters in 0.5 s): in the constriction they become longer and narrower.
   The pipe can be narrowed with the slider or by dragging the upper wall, at the centre. The pipe is 1.2 m long. */
{
  const A1 = 20, LT = 1.2;
  const st = { tr: 0 };
  const ro = $('ro-throat');
  let ppm = 500, tube = null, F = null, geo = {};
  const ratio = Lab.range('r-s-k', v => num(v * 100, 0) + '%', () => rebuild());
  const v1 = Lab.range('r-s-v', v => num(v, 2) + ' m/s', () => { if (F) F.prepare(v1() * ppm * 0.5); });
  function rebuild() {
    if (!geo.x0) return;
    const pts = [];
    for (let i = 0; i <= 120; i++) pts.push([geo.x0 + i / 120 * LT * ppm, geo.y, geo.r1 * throat(i / 120, ratio())]);
    tube = pipe(pts);
    // the particles are shown in slow motion (half speed), to follow them more easily
    F = fluid(tube, 140, 0.5);
    F.prepare(v1() * ppm * 0.5);
  }
  function report() {
    const k = ratio(), A2 = A1 * k, v2 = v1() / k;
    ro.innerHTML = 'Tubo largo: A₁ = ' + A1 + ' cm², <b>v₁ = ' + num(v1(), 2) + ' m/s</b>. Strozzatura: A₂ = ' + num(A2, 1) + ' cm², <b>v₂ = ' + num(v2, 2) + ' m/s</b>. In ogni sezione passano ' + num(A1 * 1e-4 * v1() * 1000, 2) + ' L/s.';
  }
  Lab.create($('fig-throat'), {
    resize(S) {
      ppm = (S.W - 40) / LT;
      geo = { x0: 20, y: S.H * 0.55, r1: Math.min(62, S.H * 0.22) };
      rebuild();
    },
    step(S, dt) {
      if (!F) return;
      F.advance(dt, v1() * ppm * 0.5);
      st.tr += dt; if (st.tr > 0.1) { st.tr = 0; report(); }
    },
    draw(S, c) {
      if (!tube) return;
      tube.draw(c);
      F.draw(c, alpha(K().fabric, 0.45));
      // blue velocity arrows at three points (scale: 70 px per m/s, at most 160 px)
      for (const t of [0.13, 0.5, 0.87]) {
        const q = tube.at(t * tube.L), v = v1() * tube.vrel(t * tube.L), L = Math.min(160, v * 70);
        arrow(c, q.x - L / 2, q.y, q.x + L / 2, q.y, C.v, { width: 4, label: ['v', t === 0.5 ? '2' : '1'], ldist: 13 });
      }
      // handle on the upper wall at the centre, to narrow the pipe
      const m = tube.at(0.5 * tube.L);
      st.hx = m.x; st.hy = m.y - m.r - 4;
      c.fillStyle = C.ink; c.beginPath(); c.arc(st.hx, st.hy, 8, 0, Math.PI * 2); c.fill();
      c.fillStyle = C.paper; c.beginPath(); c.arc(st.hx, st.hy, 3.5, 0, Math.PI * 2); c.fill();
      lab(c, 'trascina per stringere', st.hx, st.hy - 20, 'center');
      const q1 = tube.at(0.13 * tube.L);
      lab(c, 'A₁', q1.x, q1.y - q1.r - 18, 'center', C.ink);
      lab(c, 'A₂', m.x + 34, m.y - m.r - 4, 'left', C.ink);
    },
    hover: (S, p) => Math.hypot(p.x - st.hx, p.y - st.hy) < 22,
    down: (S, p) => Math.hypot(p.x - st.hx, p.y - st.hy) < 22 ? undefined : false,
    move(S, p) {
      // the wall follows the finger: radius = distance from the axis; area ∝ radius², limited between 20% and 100%
      const r = Math.max(4, geo.y - p.y - 4), k = Math.min(1, Math.max(0.2, (r / geo.r1) ** 2));
      setRange('r-s-k', Math.round(k * 100) / 100);
    }
  });
  $('fig-throat').classList.add('drag');
  report();
}

/* ---------- S5. The Venturi tube: where water runs faster, pressure drops ----------
   The same pipe with a constriction (A₁ = 20 cm², A₂ = k A₁), with three small vertical tubes open at the top: before, inside and
   after the constriction. In a small tube the water rises to the height H = (p − p₀) / (ρ g) (Stevin's law).
   Model: ideal fluid (no friction), horizontal pipe. By Bernoulli's equation
     p₂ = p₁ − ½ ρ (v₂² − v₁²),   so   H₂ = H₁ − (v₂² − v₁²) / (2 g),   with H₁ = 0.40 m fixed at the inlet.
   After the constriction the area returns to A₁, the velocity returns to v₁ and (without friction) the pressure returns to p₁ too.
   If H₂ < 0 the pressure in the constriction is lower than atmospheric pressure: the central tube empties and
   sucks in air (bubbles), which is the principle of water-jet aspirator pumps and of atomisers.
   Option: a small cube of water travelling along the axis, with the net pressure force (red) and the velocity
   (blue). The force per unit volume is −dp/ds = ρ v dv/ds: forwards where the pipe narrows, backwards where it widens. */
{
  const A1 = 20, LT = 1.2, H1 = 0.40;
  const st = { tr: 0, cube: 0, bubbles: [] };
  const ro = $('ro-venturi');
  let ppm = 500, ppmV = 400, tube = null, F = null, geo = {};
  const XS = [0.13, 0.5, 0.87];                      // positions of the small tubes (fractions of the length)
  const ratio = Lab.range('r-v-k', v => num(v * 100, 0) + '%', () => rebuild());
  const v1 = Lab.range('r-v-v', v => num(v, 2) + ' m/s', () => { if (F) F.prepare(v1() * ppm * 0.5); });
  const forces = $('c-v-forces');
  function rebuild() {
    if (!geo.x0) return;
    const pts = [];
    for (let i = 0; i <= 120; i++) pts.push([geo.x0 + i / 120 * LT * ppm, geo.y, geo.r1 * throat(i / 120, ratio())]);
    tube = pipe(pts);
    F = fluid(tube, 120, 0);
    F.prepare(v1() * ppm * 0.5);
  }
  // height of the water in the small tube (m) at point s of the pipe; v(s) = v₁ · vrel(s)
  const Hs = s => H1 - ((v1() * tube.vrel(s)) ** 2 - v1() ** 2) / (2 * g);
  function report() {
    const v2 = v1() / ratio(), H2 = H1 - (v2 * v2 - v1() ** 2) / (2 * g);
    const dp = RHO * (v2 * v2 - v1() ** 2) / 2;
    let s = '<b>v₁ = ' + num(v1(), 2) + ' m/s</b>, <b>v₂ = ' + num(v2, 2) + ' m/s</b>. Nella strozzatura la pressione è più bassa di <b>' + sigFigs(dp / 1000) + ' kPa</b>';
    s += H2 >= 0 ? ': l\'acqua nel tubicino centrale scende a ' + num(H2 * 100, 0) + ' cm.' : ', meno della pressione atmosferica: il tubicino centrale aspira aria.';
    ro.innerHTML = s;
  }
  Lab.create($('fig-venturi'), {
    resize(S) {
      ppm = (S.W - 40) / LT;
      const r1 = Math.min(46, S.H * 0.11);
      geo = { x0: 20, y: S.H - r1 - 26, r1 };
      ppmV = (geo.y - r1 - 44) / (H1 + 0.05);        // vertical scale of the small tubes (px per metre of water)
      rebuild();
    },
    step(S, dt) {
      if (!F) return;
      F.advance(dt, v1() * ppm * 0.5);
      // small cube in slow motion, like the particles; it restarts from the beginning when it leaves
      st.cube += v1() * ppm * 0.5 * tube.vrel(st.cube) * dt; if (st.cube > tube.L) st.cube = 0;
      // air bubbles sucked into the constriction when the pressure drops below atmospheric pressure
      const sm = 0.5 * tube.L;
      if (Hs(sm) < 0 && Math.random() < dt * 8) st.bubbles.push({ s: sm, u: -0.9 + Math.random() * 0.3 });
      for (const b of st.bubbles) { b.s += v1() * ppm * 0.5 * tube.vrel(b.s) * dt; b.u += dt * 0.5; }
      st.bubbles = st.bubbles.filter(b => b.s < tube.L);
      st.tr += dt; if (st.tr > 0.1) { st.tr = 0; report(); }
    },
    draw(S, c) {
      if (!tube) return;
      const KD = K();
      // small tubes: glass, water up to height H, scale in cm to the left of the first one
      const yb = geo.y, tw = 14;
      for (const t of XS) {
        const s = t * tube.L, q = tube.at(s), H = Hs(s), top = yb - geo.r1 - (H1 + 0.06) * ppmV;
        c.fillStyle = alpha(KD.glass, 0.5); c.fillRect(q.x - tw / 2, top, tw, q.y - q.r - top);
        if (H > 0) { c.fillStyle = water(); c.fillRect(q.x - tw / 2, q.y - q.r - H * ppmV - (yb - q.y), tw, H * ppmV + (yb - q.y) - 0 + 1); }
        c.strokeStyle = KD.metal; c.lineWidth = 3;
        c.beginPath(); c.moveTo(q.x - tw / 2 - 1.5, top); c.lineTo(q.x - tw / 2 - 1.5, q.y - q.r); c.moveTo(q.x + tw / 2 + 1.5, top); c.lineTo(q.x + tw / 2 + 1.5, q.y - q.r); c.stroke();
        lab(c, H >= 0 ? num(H * 100, 0) + ' cm' : 'aspira aria', q.x + tw / 2 + 8, Math.min(q.y - q.r - 12, yb - geo.r1 - Math.max(0, H) * ppmV), 'left', C.ink);
      }
      // dashed reference level of the first small tube, to compare the heights
      const yH1 = yb - geo.r1 - H1 * ppmV;
      c.strokeStyle = alpha(C.muted, 0.7); c.lineWidth = 1.2; c.setLineDash([5, 5]);
      c.beginPath(); c.moveTo(geo.x0, yH1); c.lineTo(S.W - 20, yH1); c.stroke(); c.setLineDash([]);
      tube.draw(c);
      F.draw(c, null);
      c.fillStyle = 'rgba(255,255,255,.9)';
      for (const b of st.bubbles) { const q = tube.at(b.s); c.beginPath(); c.arc(q.x, q.y - q.r * Math.min(0.9, -b.u), 4, 0, Math.PI * 2); c.fill(); }
      if (forces.checked) {
        // small cube on the axis, with net pressure force and velocity
        const q = tube.at(st.cube), v = v1() * tube.vrel(st.cube), ds = 2;
        const dv = v1() * (tube.vrel(st.cube + ds) - tube.vrel(st.cube - ds)) / (2 * ds / ppm);   // dv/ds in 1/s
        const f = v * dv;                                   // force per unit mass (m/s²), i.e. −(dp/ds)/ρ
        c.fillStyle = KD.paint; c.fillRect(q.x - 8, q.y - 8, 16, 16);
        if (Math.abs(f) > 0.05) arrow(c, q.x, q.y, q.x + Math.max(-90, Math.min(90, f * 6)), q.y, C.F, { width: 4, label: ['F'], ldist: 12 });
        arrow(c, q.x, q.y - 20, q.x + Math.min(120, v * 40), q.y - 20, C.v, { width: 3, label: ['v'], ldist: 11 });
      }
    }
  });
  report();
}

/* ---------- S6. The Bernoulli balance ----------
   A pipe that starts low (section 1, height 0, area A₁) and rises to a stretch at the top (section 2, height h, area A₂).
   By Bernoulli's equation, the following sum stays constant along the pipe
     p + ½ ρ v² + ρ g h      (three "energies per unit volume", in Pa = J/m³).
   Fixed data: p₁ = 200 kPa (absolute pressure at the bottom), A₁ = 10 cm². Sliders: v₁, ratio A₂/A₁, height difference h.
   Calculation: v₂ = v₁ A₁/A₂ (continuity), p₂ = p₁ + ½ ρ (v₁² − v₂²) − ρ g h.
   If p₂ came out ≤ 0 the model no longer holds (the water "tears" and vapour bubbles form): this is flagged.
   The drawing of the pipe is not to scale: the height difference goes from 0 to 5 m but is shown in a fixed height. */
{
  const P1 = 200000;
  const st = { tr: 0 };
  const ro = $('ro-bern');
  let tube = null, F = null, geo = {}, ready = false;     // ready: all the sliders are connected
  const v1 = Lab.range('r-b-v', v => num(v, 1) + ' m/s', () => { if (F) F.prepare(v1() * 12); report(); });
  const kA = Lab.range('r-b-k', v => num(v, 2) + ' A₁', () => { rebuild(); report(); });
  const dh = Lab.range('r-b-h', v => num(v, 1) + ' m', () => { rebuild(); report(); });
  function values() {
    const va = v1(), vb = va / kA(), h = dh();
    const ca = RHO * va * va / 2, cb = RHO * vb * vb / 2, gb = RHO * g * h;
    return { va, vb, h, ca, cb, gb, pa: P1, pb: P1 + ca - cb - gb, tot: P1 + ca };
  }
  function rebuild() {
    if (!geo.x0 || !ready) return;
    // centre line: lower stretch, S-shaped rise (cosine), upper stretch; the radius goes from r₁ to r₂ along the rise
    const r1 = geo.r1, r2 = r1 * Math.sqrt(kA()), rise = geo.rise * (0.15 + 0.85 * dh() / 5);
    const pts = [], n = 160;
    for (let i = 0; i <= n; i++) {
      const t = i / n, x = geo.x0 + t * geo.len;
      const u = Math.min(1, Math.max(0, (t - 0.36) / 0.28)), sm = 0.5 - 0.5 * Math.cos(u * Math.PI);
      pts.push([x, geo.yb - rise * sm, r1 + (r2 - r1) * sm]);
    }
    tube = pipe(pts);
    F = fluid(tube, 110, 0);
    F.prepare(v1() * 12);
  }
  function report() {
    if (!ready) return;
    const V = values();
    let s = 'In basso: p₁ = ' + sigFigs(V.pa / 1000) + ' kPa, v₁ = ' + num(V.va, 1) + ' m/s. In alto: v₂ = ' + num(V.vb, 1) + ' m/s, ';
    s += V.pb > 0 ? '<b>p₂ = ' + sigFigs(V.pb / 1000) + ' kPa</b>.' : '<b>la pressione dovrebbe diventare negativa</b>: l\'acqua non riesce a seguire il tubo e il modello non vale più.';
    ro.innerHTML = s;
  }
  Lab.create($('fig-bern'), {
    resize(S) {
      const narrow = S.W < 640;
      // room on the right for columns and legend: at least 290 px, so that the legend («2,00 → 8,00 kPa») is not cut off
      const bars = narrow ? 0 : Math.min(300, Math.max(290, S.W * 0.36));
      const r1 = 22;
      geo = { x0: 16, len: (narrow ? S.W : S.W - bars) - 40, yb: narrow ? S.H * 0.42 : S.H - 50, rise: narrow ? S.H * 0.26 : S.H - 150, r1, bars, narrow };
      rebuild();
    },
    step(S, dt) {
      if (!F) return;
      // particles in slow motion: 12 px per m/s
      F.advance(dt, v1() * 12);
    },
    draw(S, c) {
      if (!tube) return;
      const KD = K(), V = values();
      // reference height and height difference
      const qa = tube.at(0.1 * tube.L), qb = tube.at(0.9 * tube.L);
      c.strokeStyle = alpha(C.muted, 0.7); c.lineWidth = 1.2; c.setLineDash([5, 5]);
      c.beginPath(); c.moveTo(geo.x0, qa.y); c.lineTo(geo.x0 + geo.len, qa.y); c.stroke(); c.setLineDash([]);
      if (V.h > 0.05) {
        const xh = qb.x + 6;
        c.strokeStyle = C.muted; c.lineWidth = 1.5; c.beginPath(); c.moveTo(xh, qa.y); c.lineTo(xh, qb.y); c.stroke();
        lab(c, 'h = ' + num(V.h, 1) + ' m', xh - 6, (qa.y + qb.y) / 2, 'right');
      }
      tube.draw(c);
      F.draw(c, null);
      lab(c, '1', qa.x, qa.y - qa.r - 16, 'center', C.ink, BIG);
      lab(c, '2', qb.x, qb.y - qb.r - 16, 'center', C.ink, BIG);
      arrow(c, qa.x - 20, qa.y, qa.x - 20 + Math.min(110, V.va * 14), qa.y, C.v, { width: 3.5, label: ['v', '1'], ldist: 12 });
      arrow(c, qb.x - 50, qb.y, qb.x - 50 + Math.min(120, V.vb * 14), qb.y, C.v, { width: 3.5, label: ['v', '2'], ldist: 12 });
      // balance columns: for each section three stacked pieces, with heights proportional to their value in kPa
      const col = { p: KD.wood, c: KD.paint, g: KD.fabric };
      let bx, by, bh, bw;
      if (geo.narrow) { bx = 30; by = S.H - 34; bh = S.H * 0.32; bw = Math.min(70, S.W * 0.16); }
      else { bx = S.W - geo.bars + 10; by = S.H - 40; bh = S.H - 100; bw = Math.min(50, geo.bars * 0.18); }
      const k = bh / Math.max(V.tot, 1);
      const pieces = [
        { name: '1', p: V.pa, c: V.ca, g: 0 },
        { name: '2', p: Math.max(0, V.pb), c: V.cb, g: V.gb }
      ];
      pieces.forEach((z, i) => {
        const x = bx + i * (bw + 26);
        let y = by;
        for (const [key, val] of [['p', z.p], ['g', z.g], ['c', z.c]]) {
          const hpx = val * k;
          if (hpx > 0.5) { c.fillStyle = col[key]; c.fillRect(x, y - hpx, bw, hpx); }
          y -= hpx;
        }
        lab(c, 'sez. ' + z.name, x + bw / 2, by + 14, 'center', C.ink);
      });
      // total line: it is the same for both sections
      c.strokeStyle = C.ink; c.lineWidth = 1.5; c.setLineDash([4, 4]);
      c.beginPath(); c.moveTo(bx - 6, by - V.tot * k); c.lineTo(bx + 2 * bw + 32, by - V.tot * k); c.stroke(); c.setLineDash([]);
      lab(c, 'somma = ' + sigFigs(V.tot / 1000) + ' kPa', bx - 6, by - V.tot * k - 14, 'left', C.ink);
      // legend
      const lx = bx + 2 * bw + 44;
      const leg = [['c', '½ρv²', [V.ca, V.cb]], ['g', 'ρgh', [0, V.gb]], ['p', 'p', [V.pa, V.pb]]];
      leg.forEach(([key, name, vals], i) => {
        const y = by - bh + 10 + i * (geo.narrow ? 42 : 52);
        c.fillStyle = col[key]; c.fillRect(lx, y - 7, 14, 14);
        lab(c, name, lx + 20, y, 'left', C.ink);
        lab(c, sigFigs(vals[0] / 1000) + ' → ' + (vals[1] > 0 || key !== 'p' ? sigFigs(vals[1] / 1000) : '< 0') + ' kPa', lx + 20, y + 18, 'left');
      });
    }
  });
  ready = true;
  rebuild();
  report();
}

/* ---------- S7. The bottle with holes: Torricelli's law ----------
   A bottle 30 cm tall, with an inner diameter of 9 cm, standing on the table, with three holes 4 mm in diameter
   at 6, 14 and 22 cm from the bottom. Water leaves a hole at depth d below the free surface with velocity
     v = √(2 g d)      (Torricelli's law, from Bernoulli's equation),
   horizontally; then it falls like a projectile and hits the table at distance x = v · √(2 y / g) from the wall,
   if the hole is at height y. Hence x = 2 √(d y): the longest jet comes from the hole at half the water height.
   Emptying: the level H drops with dH/dt = −Σ a vᵢ / A_b (a = area of one hole, A_b = area of the bottle).
   With «livello costante» (constant level) a tap replaces the water that leaves and H stays at 28 cm.
   Friction and the narrowing of the jet just outside the hole are neglected. */
{
  const HB = 0.30, DB = 0.09, YH = [0.06, 0.14, 0.22], H0 = 0.28;
  const a = Math.PI * 0.002 ** 2, Ab = Math.PI * (DB / 2) ** 2;
  const st = { H: H0, steady: false, tr: 0 };
  const ro = $('ro-bottle');
  let ppm = 900, xb = 20, yT = 300;
  const vHole = y => st.H > y ? Math.sqrt(2 * g * (st.H - y)) : 0;
  function report() {
    const partsText = YH.map((y, i) => {
      const v = vHole(y);
      return v > 0 ? 'foro ' + (i + 1) + ': <b>' + num(v, 2) + ' m/s</b>, arriva a ' + num(v * Math.sqrt(2 * y / g) * 100, 0) + ' cm' : 'foro ' + (i + 1) + ': fermo';
    });
    ro.innerHTML = 'Livello ' + num(st.H * 100, 1) + ' cm. ' + partsText.join('; ') + '.';
  }
  Lab.create($('fig-bottle'), {
    resize(S) {
      ppm = Math.min((S.W - 50) / 0.66, (S.H - 46) / 0.36);
      ppm = Math.min(ppm, (S.W - 40) / 0.5);
      yT = S.H - 30; xb = Math.max(24, (S.W - 0.46 * ppm) / 2);
    },
    step(S, dt) {
      if (!st.steady) {
        let q = 0;
        for (const y of YH) q += a * vHole(y);
        st.H = Math.max(0, st.H - q / Ab * dt);
      } else st.H = H0;
      st.tr += dt; if (st.tr > 0.1) { st.tr = 0; report(); }
    },
    draw(S, c) {
      const KD = K(), w = DB * ppm, xr = xb + w;
      Drawings.room(c, S.W, S.H, yT, 0, 80, [[S.W * 0.68, yT * 0.12, Math.min(130, S.W * 0.2), yT * 0.36]]);
      Scenery.indoors(c, S.W, yT, [['plant', 0.94, 0.22]]);
      // ticks every 5 cm on the table, measured from the wall of the bottle
      c.strokeStyle = alpha(C.muted, 0.7); c.lineWidth = 1.5;
      for (let cm = 5; xr + cm / 100 * ppm < S.W - 8; cm += 5) {
        const x = xr + cm / 100 * ppm;
        c.beginPath(); c.moveTo(x, yT); c.lineTo(x, yT + 7); c.stroke();
        if (cm % 10 === 0) text(c, cm + ' cm', x, yT + 17, { align: 'center', halo: KD.parquet, font: UIF });
      }
      // jets: thick parabolas from the hole down to the table, and the blue exit-velocity arrow (40 px per m/s)
      YH.forEach((y, i) => {
        const v = vHole(y), yh = yT - y * ppm;
        if (v > 0) {
          const tv = Math.sqrt(2 * y / g);
          c.strokeStyle = water(); c.lineWidth = 4; c.lineCap = 'round';
          c.beginPath();
          for (let k = 0; k <= 30; k++) { const t = tv * k / 30; c.lineTo(xr + v * t * ppm, yh + 0.5 * g * t * t * ppm); }
          c.stroke();
          c.fillStyle = alpha(water(), 0.8); c.beginPath(); c.ellipse(xr + v * tv * ppm, yT + 1, 10, 3, 0, 0, Math.PI * 2); c.fill();
          arrow(c, xr + 2, yh - 12, xr + 2 + v * 40, yh - 12, C.v, { width: 3, label: ['v', String(i + 1)], ldist: 12 });
        }
      });
      // bottle: glass, water up to level H, neck at the top, holes
      c.fillStyle = alpha(KD.glass, 0.45);
      c.beginPath(); Drawings.rr(c, xb, yT - HB * ppm, w, HB * ppm, 8); c.fill();
      c.fillStyle = water(); c.fillRect(xb + 3, yT - st.H * ppm, w - 6, st.H * ppm - 3);
      c.strokeStyle = KD.metal; c.lineWidth = 3; c.beginPath(); Drawings.rr(c, xb, yT - HB * ppm, w, HB * ppm, 8); c.stroke();
      YH.forEach((y, i) => {
        c.fillStyle = C.ink; c.beginPath(); c.arc(xr, yT - y * ppm, 3.2, 0, Math.PI * 2); c.fill();
        lab(c, String(i + 1), xb - 10, yT - y * ppm, 'right', C.ink);
      });
      // depth of the middle hole below the free surface
      if (st.H > YH[1]) {
        const x = xb + w * 0.5, y1 = yT - st.H * ppm, y2 = yT - YH[1] * ppm;
        c.strokeStyle = C.ink; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x, y1); c.lineTo(x, y2); c.moveTo(x - 5, y2); c.lineTo(xr, y2); c.stroke();
        lab(c, 'd', x - 6, (y1 + y2) / 2, 'right', C.ink);
      }
      // tap topping up, if the level is kept constant
      if (st.steady) {
        c.fillStyle = water(); c.fillRect(xb + w * 0.35, 6, 6, yT - st.H * ppm - 6);
        c.fillStyle = KD.metal; c.fillRect(xb + w * 0.2, 0, w * 0.5, 8);
      }
    }
  });
  seg([...document.querySelectorAll('[data-bottle]')], b => { st.steady = b.dataset.bottle === '1'; st.H = H0; report(); });
  $('b-bottle').addEventListener('click', () => { st.H = H0; report(); });
  report();
}

/* ---------- S8. The wing: streamlines, pressure and lift ----------
   Joukowski airfoil: the image of a circle under the transformation z = ζ + 1/ζ (complex numbers).
   The circle has centre μ = −0.09 + 0.10 i and passes through ζ = 1, so the airfoil has a sharp trailing edge at z = 2
   and a slight camber (it is "bulged" on top). The flow is the ideal (frictionless) flow around the circle, with the
   circulation Γ chosen so that the air leaves the wing at the trailing edge (Kutta condition); the velocity in the
   plane of the wing is obtained by dividing by the derivative of the transformation.
   In the drawing the wind comes horizontally from the left and the wing is tilted by the angle of attack α.
   Background colours: pressure coefficient Cp = 1 − (v/U)², green-blue where the pressure is lower than that
   of the distant air (Cp < 0), yellow where it is higher (Cp > 0). Cp does not depend on the wind speed U.
   Lift on a wing of area 1 m² (air density 1.2 kg/m³): L = ½ ρ U² · 1 m² · C_L, with
   C_L = 2 |Γ| / (U · chord), from the Kutta-Joukowski formula (lift per unit span = ρ U Γ).
   The ideal model does not predict stall, which in real wings comes at around 15°: that is why α stops at 12°.
   Drawing units: the airfoil is about 4 units long; the particles move in slow motion. */
{
  const mu = [-0.09, 0.10], R = Math.hypot(1 - mu[0], -mu[1]);
  // arithmetic of complex numbers represented as [real part, imaginary part]
  const add = (a, b) => [a[0] + b[0], a[1] + b[1]], sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
  const mul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
  const div = (a, b) => { const d = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; };
  const ex = t => [Math.cos(t), Math.sin(t)];
  const csqrt = a => { const m = Math.hypot(a[0], a[1]), r = Math.sqrt((m + a[0]) / 2), i = Math.sqrt(Math.max(0, (m - a[0]) / 2)); return [r, a[1] < 0 ? -i : i]; };
  const st = { p: [], acc: 0, tf: 0, tr: 0, key: '' };
  let tilt = 5 * DEG, Gam = 0, chord = 4, sc = 60, cx = 300, cy = 160, xmin = -4, xmax = 4, ymax = 2;
  const ro = $('ro-wing');
  let ready = false;                                              // ready: all the sliders are connected
  const wind = Lab.range('r-wing-v', v => num(v, 0) + ' m/s (' + num(v * 3.6, 0) + ' km/h)', () => report());
  Lab.range('r-wing-a', v => num(v, 0) + '°', v => { tilt = v * DEG; circulation(); report(); });
  // Γ from the Kutta condition: the velocity in the plane of the circle vanishes at ζ = 1 (wind of speed 1)
  function circulation() {
    const z1 = sub([1, 0], mu);
    const w0 = sub(ex(-tilt), div(mul([R * R, 0], ex(tilt)), mul(z1, z1)));
    Gam = -2 * Math.PI * div(mul(z1, w0), [0, 1])[0];
  }
  // velocity (in wind units) at point (X, Y) of the drawing, with Y upwards; null if the point is inside the wing
  function vel(X, Y) {
    const z = mul([X, Y], ex(tilt));                                 // from the drawing to the plane of the wing
    const s = csqrt(sub(mul(z, z), [4, 0]));
    let zeta = div(add(z, s), [2, 0]);
    if (Math.hypot(zeta[0] - mu[0], zeta[1] - mu[1]) < R) zeta = div(sub(z, s), [2, 0]);
    const zm = sub(zeta, mu);
    if (Math.hypot(zm[0], zm[1]) < R * 1.001) return null;
    const dW = add(sub(ex(-tilt), div(mul([R * R, 0], ex(tilt)), mul(zm, zm))), div([0, Gam / (2 * Math.PI)], zm));
    const dz = sub([1, 0], div([1, 0], mul(zeta, zeta)));
    const dz2 = dz[0] * dz[0] + dz[1] * dz[1];
    if (dz2 < 1e-4) return [1, 0];                                 // near the trailing edge: avoid 0/0
    const w = div(dW, dz);                                         // u − i v
    const vz = [w[0], -w[1]], vd = mul(vz, ex(-tilt));               // velocity rotated into the drawing
    const m = Math.hypot(vd[0], vd[1]);
    return m > 3 ? [vd[0] * 3 / m, vd[1] * 3 / m] : vd;
  }
  // outline of the airfoil in the drawing
  function profile() {
    const pts = [];
    for (let i = 0; i <= 120; i++) {
      const zeta = add(mu, mul([R, 0], ex(i / 120 * 2 * Math.PI)));
      const z = add(zeta, div([1, 0], zeta));
      pts.push(mul(z, ex(-tilt)));
    }
    return pts;
  }
  const backdrop = document.createElement('canvas');
  function background(S) {
    // pressure map, recomputed only when the angle, the size or the theme change
    const key = tilt + '|' + S.W + '|' + S.H + '|' + C.paper;
    if (key === st.key) return;
    st.key = key;
    const cell = 5, KD = K();
    backdrop.width = Math.ceil(S.W / cell); backdrop.height = Math.ceil(S.H / cell);
    const f = backdrop.getContext('2d');
    f.clearRect(0, 0, backdrop.width, backdrop.height);
    for (let j = 0; j < backdrop.height; j++) for (let i = 0; i < backdrop.width; i++) {
      const v = vel((i * cell + cell / 2 - cx) / sc, (cy - j * cell - cell / 2) / sc);
      if (!v) continue;
      const cp = 1 - (v[0] * v[0] + v[1] * v[1]);
      f.fillStyle = cp < 0 ? alpha(KD.fabric, Math.min(0.55, -cp * 0.32)) : alpha(KD.paint, Math.min(0.6, cp * 0.6));
      f.fillRect(i, j, 1, 1);
    }
  }
  function report() {
    if (!ready) return;
    const U = wind(), CL = 2 * Math.abs(Gam) / chord, L = 0.5 * 1.2 * U * U * CL;
    // maximum velocity above and below the airfoil, searched along two rows of points just outside the wing
    let above = 0, below = 9;
    for (let x = -1.6; x <= 1.6; x += 0.1) {
      const a = vel(x, 0.45 + 0.2 * Math.cos(x)), b = vel(x, -0.35);
      if (a) above = Math.max(above, Math.hypot(a[0], a[1]));
      if (b) below = Math.min(below, Math.hypot(b[0], b[1]));
    }
    ro.innerHTML = 'Sopra l\'ala l\'aria arriva a ' + num(above * U, 0) + ' m/s, sotto scende fino a ' + num(below * U, 0) + ' m/s. Portanza su un\'ala di 1 m²: <b>' + sigFigs(L) + ' N</b>, il peso di ' + sigFigs(L / g) + ' kg.';
  }
  // one simulation step: new particles on the left, then each one moves with the local velocity
  function advance(dt) {
    const sp = 1.1 + wind() / 25;                                // particle velocity (units per second)
    // horizontal rows of dots and, every 1.4 s, a vertical row of "smoke" to compare travel times
    st.acc += dt * sp / 0.22;
    while (st.acc >= 1) { st.acc -= 1; for (let y = -ymax + 0.2; y < ymax; y += 0.38) st.p.push({ x: xmin, y, f: false }); }
    st.tf += dt;
    if (st.tf > 1.4) { st.tf = 0; for (let y = -ymax + 0.1; y < ymax; y += 0.06) st.p.push({ x: xmin, y, f: true }); }
    for (const p of st.p) {
      const a = vel(p.x, p.y);
      if (!a) { p.x = 1e9; continue; }
      const b = vel(p.x + a[0] * sp * dt / 2, p.y + a[1] * sp * dt / 2) || a;
      p.x += b[0] * sp * dt; p.y += b[1] * sp * dt;
    }
    st.p = st.p.filter(p => p.x < xmax && Math.abs(p.y) < ymax + 0.5);
  }
  ready = true;
  circulation();
  Lab.create($('fig-wing'), {
    resize(S) {
      sc = Math.min(S.W / 9.5, S.H / 4.6); cx = S.W * 0.46; cy = S.H * 0.52;
      xmin = -cx / sc - 0.3; xmax = (S.W - cx) / sc + 0.3; ymax = cy / sc;
      const p = profile(); chord = Math.max(...p.map(q => q[0])) - Math.min(...p.map(q => q[0]));
      st.key = '';
      // the first time the figure is filled with particles, simulating the crossing time in advance
      if (!st.p.length) for (let t = 0; t < 5; t += 0.04) advance(0.04);
      report();
    },
    step(S, dt) {
      advance(dt);
      st.tr += dt; if (st.tr > 0.3) { st.tr = 0; report(); }
    },
    draw(S, c) {
      background(S);
      c.imageSmoothingEnabled = true;
      c.drawImage(backdrop, 0, 0, backdrop.width * 5, backdrop.height * 5);
      for (const p of st.p) {
        c.fillStyle = p.f ? C.ink : alpha(C.ink, 0.35);
        c.beginPath(); c.arc(cx + p.x * sc, cy - p.y * sc, p.f ? 2.2 : 1.8, 0, Math.PI * 2); c.fill();
      }
      const KD = K();
      c.fillStyle = KD.metal; c.beginPath();
      for (const q of profile()) c.lineTo(cx + q[0] * sc, cy - q[1] * sc);
      c.closePath(); c.fill();
      // lift (red, upwards): length proportional to L, 0.08 px per newton, at most 170 px
      const U = wind(), L = 0.5 * 1.2 * U * U * 2 * Math.abs(Gam) / chord;
      arrow(c, cx, cy, cx, cy - Math.min(170, L * 0.08), C.F, { width: 5, label: ['L'], ldist: 14 });
      arrow(c, 14, 24, 14 + U * 1.6, 24, C.v, { width: 3.5, label: ['v'], ldist: 12 });
      // legend of the pressure colours
      c.fillStyle = alpha(KD.fabric, 0.5); c.fillRect(14, S.H - 41, 14, 14);
      c.fillStyle = alpha(KD.paint, 0.6); c.fillRect(14, S.H - 21, 14, 14);
      lab(c, 'pressione più bassa', 34, S.H - 34, 'left', C.ink);
      lab(c, 'pressione più alta', 34, S.H - 14, 'left', C.ink);
    }
  });
  report();
}

/* ---------- S9. Marbles falling in three liquids: viscous drag and terminal velocity ----------
   Three cylinders 40 cm tall filled with water, olive oil and glycerine; in each one a steel marble
   (density 7800 kg/m³) of radius r is dropped from rest. Three forces act on the marble:
     weight P = m g,  Archimedes' buoyant force F_A = ρ_liquid V g,  viscous drag F_v (upwards, opposite to the motion).
   For F_v Stokes' law F_v = 6 π η r v is used, corrected when the marble goes fast: the Reynolds number
   Re = ρ v (2r) / η measures how "fast" the motion is for that liquid; for Re < 1000 Stokes is multiplied by
   (1 + 0.15 Re^0.687) (Schiller–Naumann empirical formula), above it F_v = ½ · 0.44 · ρ π r² v² is used.
   Viscosities at 20 °C: water 0.0010 Pa·s, olive oil 0.081 Pa·s, glycerine 1.41 Pa·s.
   The motion is all computed at the start, in 0.1 ms steps, then replayed in real time; below each cylinder the
   v(t) graph with the terminal velocity (dashed). The marbles are drawn larger than real. */
{
  const LIQ = [
    { name: 'acqua', rho: 1000, eta: 0.0010, role: 'water', reservoir: 'glass' },
    { name: 'olio d\'oliva', rho: 910, eta: 0.081, role: 'oil', reservoir: 'paint' },
    { name: 'glicerina', rho: 1260, eta: 1.41, role: 'wall', reservoir: 'wall' }
  ];
  const HC = 0.40, RS = 7800;
  const st = { t: 0, runs: [], tr: 0 };
  const ro = $('ro-marbles');
  let rmm = null;
  rmm = Lab.range('r-marbles-r', v => num(v, 1) + ' mm', () => { if (rmm) prepare(); });
  function friction(l, r, v) {
    const Re = l.rho * v * 2 * r / l.eta;
    return Re < 1000 ? 6 * Math.PI * l.eta * r * v * (1 + 0.15 * Re ** 0.687) : 0.5 * 0.44 * l.rho * Math.PI * r * r * v * v;
  }
  // simulate in advance the fall in the three liquids and save (t, y, v) every 5 ms
  function prepare() {
    const r = rmm() / 1000, V = 4 / 3 * Math.PI * r ** 3, m = RS * V;
    st.runs = LIQ.map(l => {
      const P = m * g, FA = l.rho * V * g, dt = 1e-4;
      let t = 0, y = 0, v = 0;
      const data = [{ t, y, v, Fv: 0 }];
      // terminal velocity: find v with P − F_A = F_v (bisection)
      let lo = 0, hi = 20;
      for (let k = 0; k < 60; k++) { const mid = (lo + hi) / 2; if (friction(l, r, mid) < P - FA) lo = mid; else hi = mid; }
      while (y < HC && t < 120) {
        for (let k = 0; k < 50; k++) { const Fv = friction(l, r, v); v += (P - FA - Fv) / m * dt; y += v * dt; t += dt; }
        data.push({ t, y: Math.min(y, HC), v, Fv: friction(l, r, v) });
      }
      return { l, data, P, FA, vlim: lo, finished: t, stokes: 2 / 9 * (RS - l.rho) * g * r * r / l.eta };
    });
    st.t = 0;
    report();
  }
  const sample = (trial, t) => trial.data[Math.min(trial.data.length - 1, Math.floor(t / 0.005))];
  function report() {
    if (!st.runs.length) return;
    const partsText = st.runs.map(trial => trial.l.name + ' <b>' + sigFigs(trial.vlim, 2) + ' m/s</b>');
    const gl = st.runs[2];
    ro.innerHTML = 'Velocità limite: ' + partsText.join(', ') + '. Per la glicerina la legge di Stokes da sola dà ' + sigFigs(gl.stokes, 2) + ' m/s.';
  }
  Lab.create($('fig-marbles'), {
    step(S, dt) { st.t += dt; },
    draw(S, c) {
      const KD = K(), n = 3, cw = S.W / n, tight = cw < 200;     // tight (narrow): phone screen, short labels
      const gh = Math.min(110, S.H * 0.26), top = 36, bot = S.H - gh - 80, ppm = (bot - top) / HC;
      st.runs.forEach((trial, i) => {
        const x0 = i * cw, xc = x0 + cw * 0.42, wc = Math.min(70, cw * 0.36);
        const d = sample(trial, st.t);
        // cylinder with the liquid
        // colour of the liquid: drawing roles 'water' and 'oil', or the fallback colour
        c.fillStyle = alpha(KD[trial.l.role] || KD[trial.l.reservoir], 0.75); c.fillRect(xc - wc / 2, top, wc, bot - top);
        c.strokeStyle = KD.metal; c.lineWidth = 3;
        c.beginPath(); c.moveTo(xc - wc / 2, top - 8); c.lineTo(xc - wc / 2, bot); c.lineTo(xc + wc / 2, bot); c.lineTo(xc + wc / 2, top - 8); c.stroke();
        lab(c, trial.l.name, xc, 16, 'center', C.ink);
        // marble and forces (scale: the weight is always 36 px long)
        const yb = top + d.y * ppm, rb = 7, k = 36 / trial.P;
        c.fillStyle = KD.metal; c.beginPath(); c.arc(xc, yb, rb, 0, Math.PI * 2); c.fill();
        c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.arc(xc - 2, yb - 2, 2.5, 0, Math.PI * 2); c.fill();
        // the arrows are shown while the marble is falling; on the bottom the push of the bottom would also come into play
        const xa = xc + wc / 2 + (tight ? 8 : 12), dx = tight ? 14 : 22;
        if (st.t < trial.finished) {
          arrow(c, xa, yb, xa, yb + trial.P * k, C.F, { width: 3, label: ['P'], ldist: 11 });
          arrow(c, xa + dx, yb, xa + dx, yb - trial.FA * k, C.F, { width: 3, label: ['F', 'A'], ldist: 11 });
          arrow(c, xa + 2 * dx, yb, xa + 2 * dx, yb - d.Fv * k, C.F, { width: 3, label: ['F', 'v'], ldist: 11 });
        } else if (!tight) lab(c, 'sul fondo', xa, bot - 12, 'left');
        // v(t) graph: time axis up to reaching the bottom, velocity axis up to 1.25 times the terminal velocity
        const gx = x0 + (tight ? 8 : 18), gy = S.H - 26, gw = cw - (tight ? 16 : 36), vmax = trial.vlim * 1.25, T = trial.finished;
        c.strokeStyle = C.muted; c.lineWidth = 1.2;
        c.beginPath(); c.moveTo(gx, gy - gh); c.lineTo(gx, gy); c.lineTo(gx + gw, gy); c.stroke();
        c.strokeStyle = alpha(C.muted, 0.8); c.setLineDash([4, 4]);
        c.beginPath(); c.moveTo(gx, gy - gh / 1.25); c.lineTo(gx + gw, gy - gh / 1.25); c.stroke(); c.setLineDash([]);
        lab(c, (tight ? '' : 'v lim = ') + sigFigs(trial.vlim, 2) + ' m/s', gx + 4, gy - gh / 1.25 - 11);
        lab(c, (tight ? 'fondo: ' : 'arriva sul fondo dopo ') + sigFigs(T, 2) + ' s', gx + gw, gy + 12, 'right');
        c.strokeStyle = C.v; c.lineWidth = 2.5; c.beginPath();
        for (const q of trial.data) { if (q.t > st.t) break; c.lineTo(gx + q.t / T * gw, gy - q.v / vmax * gh); }
        c.stroke();
      });
    }
  });
  $('b-marbles').addEventListener('click', () => { st.t = 0; });
  prepare();
}

/* ---------- S10. The skydiver: air resistance proportional to v² ----------
   A person of 80 kg (with equipment) jumps from rest. At high speed the air resistance is
     F = ½ ρ C A v²,   ρ = 1.1 kg/m³ (air at a few km of altitude),
   where C A (in m²) depends on shape and position: 0.55 belly down, 0.18 head down, about 30 with the parachute
   open. Terminal velocity is reached when F = m g: v_lim = √(2 m g / (ρ C A)).
   On opening, C A grows in 3 s up to 30 m² (the parachute inflates). The graph shows v(t) in km/h over the first
   60 s; the clouds scroll upwards, faster the faster the fall. */
{
  const M = 80, RA = 1.1, CD_BELLY = 0.55, CD_HEAD = 0.18, CD_CHUTE = 30, TMAX = 60;
  const st = { t: 0, v: 0, ca: CD_BELLY, base: CD_BELLY, openedAt: -1, data: [], clouds: [], tr: 0 };
  const ro = $('ro-chute');
  const vlim = ca => Math.sqrt(2 * M * g / (RA * ca));
  function reset() {
    st.t = 0; st.v = 0; st.ca = st.base; st.openedAt = -1; st.data = [{ t: 0, v: 0 }];
    report();
  }
  function report() {
    const F = 0.5 * RA * st.ca * st.v * st.v;
    let s = 't = ' + num(st.t, 1) + ' s, <b>v = ' + num(st.v * 3.6, 0) + ' km/h</b>, resistenza dell\'aria ' + num(F, 0) + ' N (il peso è ' + num(M * g, 0) + ' N).';
    if (st.t >= TMAX) s += ' Fine del grafico: da qui la discesa continua sempre uguale.';
    ro.innerHTML = s;
  }
  Lab.create($('fig-chute'), {
    resize(S) {
      if (!st.clouds.length) for (let i = 0; i < 7; i++) st.clouds.push({ x: Math.random(), y: Math.random(), s: 0.6 + Math.random() * 0.8 });
    },
    step(S, dt) {
      if (st.t >= TMAX) return;
      // inflating parachute: C A goes from the free-fall value to 30 m² in 3 s, slowly at first
      if (st.openedAt >= 0) { const u = Math.min(1, (st.t - st.openedAt) / 3); st.ca = st.base + (CD_CHUTE - st.base) * u * u; }
      for (let k = 0; k < 10; k++) {
        const h = dt / 10, F = 0.5 * RA * st.ca * st.v * Math.abs(st.v);
        st.v += (g - F / M) * h;
      }
      st.t = Math.min(TMAX, st.t + dt);
      if (st.t - st.data[st.data.length - 1].t > 0.1) st.data.push({ t: st.t, v: st.v });
      for (const n of st.clouds) { n.y -= st.v * dt * 0.012 * n.s; if (n.y < -0.2) { n.y = 1.2; n.x = Math.random(); } }
      st.tr += dt; if (st.tr > 0.1) { st.tr = 0; report(); }
    },
    draw(S, c) {
      const KD = K(), narrow = S.W < 600;
      const sw = narrow ? S.W : S.W * 0.42, sh = narrow ? S.H * 0.55 : S.H;
      // sky with clouds (inside the scene box)
      c.save(); c.beginPath(); c.rect(0, 0, sw, sh); c.clip();
      const sky = c.createLinearGradient(0, 0, 0, sh);
      sky.addColorStop(0, KD.sky); sky.addColorStop(1, KD.horizon);
      c.fillStyle = sky; c.fillRect(0, 0, sw, sh);
      c.fillStyle = KD.cloud;
      for (const n of st.clouds) {
        const x = n.x * sw, y = n.y * sh, r = 16 * n.s;
        c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.arc(x + r, y + 4, r * 0.8, 0, Math.PI * 2); c.arc(x - r, y + 5, r * 0.7, 0, Math.PI * 2); c.fill();
      }
      // person: horizontal belly down, head down, or upright under the parachute
      const h = Math.min(120, sh * 0.42), cx = sw / 2;
      const cy = st.openedAt >= 0 ? sh - 24 - h * 0.55 : sh * 0.55;       // centre of the person (lower with the parachute)
      const O = { head: 'short-beard', torso: 'hoodie', shirt: 'paint', trousers: 'fabric2', skin: '#a8774f', shoe: 'tennis' };
      if (st.openedAt >= 0) {
        const u = Math.min(1, (st.t - st.openedAt) / 3), wc = h * (0.4 + 1.1 * u), yc = cy - h * 1.6;
        c.strokeStyle = alpha(C.ink, 0.5); c.lineWidth = 1.2;
        c.beginPath(); c.moveTo(cx - wc, yc); c.lineTo(cx - h * 0.1, cy - h * 0.55); c.moveTo(cx + wc, yc); c.lineTo(cx + h * 0.1, cy - h * 0.55); c.stroke();
        c.fillStyle = KD.fabric; c.beginPath(); c.ellipse(cx, yc, wc, h * 0.5 * (0.3 + 0.7 * u), 0, Math.PI, 0); c.closePath(); c.fill();
        c.fillStyle = KD.paint; c.beginPath(); c.ellipse(cx, yc, wc * 0.4, h * 0.5 * (0.3 + 0.7 * u), 0, Math.PI, 0); c.closePath(); c.fill();
        People.draw(c, cx, cy + h * 0.45, h, Object.assign({ pose: 'armsUp' }, O));
      } else {
        c.save(); c.translate(cx, cy);
        if (st.base === CD_BELLY) { c.rotate(Math.PI / 2); People.draw(c, 0, h / 2, h, Object.assign({ pose: 'armsUp' }, O)); }
        else { c.rotate(Math.PI); People.draw(c, 0, h / 2, h, Object.assign({ pose: 'standing' }, O)); }
        c.restore();
      }
      // forces (red, 0.07 px per newton, at most 170 px) and velocity (blue, 1.6 px per m/s)
      const F = 0.5 * RA * st.ca * st.v * st.v, k = 0.07;
      arrow(c, cx + h * 0.55, cy, cx + h * 0.55, cy + M * g * k, C.F, { width: 4, label: ['P'], ldist: 12 });
      if (F * k > 3) arrow(c, cx + h * 0.55 + 26, cy, cx + h * 0.55 + 26, cy - Math.min(170, F * k), C.F, { width: 4, label: ['F', 'aria'], ldist: 12 });
      if (st.v > 0.5) arrow(c, cx - h * 0.62, cy - 20, cx - h * 0.62, cy - 20 + st.v * 1.6, C.v, { width: 3.5, label: ['v'], ldist: 12 });
      c.restore();
      // v(t) graph in km/h, with the two terminal velocities dashed
      const gx = narrow ? 44 : sw + 56, gy = S.H - 30, gw = (narrow ? S.W : S.W - sw) - (narrow ? 60 : 76);
      const gh = narrow ? S.H - sh - 56 : S.H - 60, VMAX = 350;
      const X = t => gx + t / TMAX * gw, Y = v => gy - v * 3.6 / VMAX * gh;
      c.strokeStyle = C.muted; c.lineWidth = 1.2;
      c.beginPath(); c.moveTo(gx, gy - gh); c.lineTo(gx, gy); c.lineTo(gx + gw, gy); c.stroke();
      for (let v = 100; v <= 300; v += 100) lab(c, String(v), gx - 6, gy - v / VMAX * gh, 'right');
      for (let t = 10; t <= TMAX; t += 10) lab(c, String(t), X(t), gy + 13, 'center');
      lab(c, 'km/h', gx - 6, gy - gh - 2, 'right'); lab(c, 's', gx + gw + 4, gy, 'left');
      c.setLineDash([4, 4]); c.strokeStyle = alpha(C.muted, 0.8);
      for (const ca of [st.base, CD_CHUTE]) { c.beginPath(); c.moveTo(gx, Y(vlim(ca))); c.lineTo(gx + gw, Y(vlim(ca))); c.stroke(); }
      c.setLineDash([]);
      lab(c, 'velocità limite in caduta libera: ' + num(vlim(st.base) * 3.6, 0) + ' km/h', gx + 6, Y(vlim(st.base)) - 11);
      lab(c, 'col paracadute: ' + num(vlim(CD_CHUTE) * 3.6, 0) + ' km/h', gx + gw, Y(vlim(CD_CHUTE)) - 11, 'right');
      c.strokeStyle = C.v; c.lineWidth = 2.5; c.beginPath();
      for (const q of st.data) c.lineTo(X(q.t), Y(q.v));
      c.stroke();
    }
  });
  seg([...document.querySelectorAll('[data-pose]')], b => { st.base = b.dataset.pose === '1' ? CD_HEAD : CD_BELLY; reset(); });
  $('b-jump').addEventListener('click', reset);
  $('b-open').addEventListener('click', () => { if (st.openedAt < 0 && st.t < TMAX) st.openedAt = st.t; });
  reset();
}

/* ---------- Quiz ----------
   Each question (.q) with answer buttons; the right one has the data-ok attribute. A click colours the choice
   and shows the explanation written in the button's data-fb attribute. Worked exercises (.q without .opts) are left untouched. */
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
