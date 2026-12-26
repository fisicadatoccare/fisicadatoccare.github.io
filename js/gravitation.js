/* Simulations of the chapter "La gravitazione" (gravitation).
   Each { } block is an independent simulation, bound to a <div class="fig"> in gravitazione.html.
   Shared conventions (the same as in the previous chapters):
   - st holds the state of the simulation, step() advances it by dt seconds, draw() draws it;
   - on screen y grows downwards, in the physical world upwards: hence the minus signs when drawing;
   - objects and people are drawn with Drawings (js/drawings.js) and People (js/people.js), graphs with Graphs (js/graphs.js);
   - vectors: red = force, blue = velocity, purple = acceleration, and therefore also the gravitational field g.
   Units: near the planets lengths are in km and times in s, so G M is in km³/s² and speeds in km/s;
   for the orbits around the Sun lengths are in astronomical units (1 AU = distance Earth–Sun) and times in years.
   Space is dark in both themes: on it vectors and labels use the light colours of SKY. */
{
const $ = id => document.getElementById(id);
const { C, arrow, text, alpha } = Lab;
const num = (x, d = 0) => Lab.num(x, d).replace('-', '−');         // with a real minus sign
const UIF = '600 13px "Atkinson Hyperlegible Next", system-ui, sans-serif';
const SMALL = '500 12px "Atkinson Hyperlegible Next", system-ui, sans-serif';
const BIG = '600 15px "Atkinson Hyperlegible Next", system-ui, sans-serif';
const TAU = 2 * Math.PI, DEG = Math.PI / 180;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

/* ---------- Physical data ---------- */
const BIG_G = 6.674e-11;                                             // N·m²/kg²
const AU = 149.6;                                                    // millions of km
// GM = G × mass (km³/s²), R = radius (km)
const WORLDS = {
  earth: { name: 'Terra', GM: 398600, R: 6371 },
  moon: { name: 'Luna', GM: 4903, R: 1737 },
  mars: { name: 'Marte', GM: 42830, R: 3390 }
};
const EARTH = WORLDS.earth;
const MOON = { r: 384400, T: 27.32 * 86400 };                        // orbit of the Moon: radius (km) and period (s)

/* ---------- Shared tools ---------- */

const NIGHT = '#0a1330';                                             // the sky in space, in both themes
const SKY = { ink: '#e7eaf4', muted: '#9aa3bf', F: '#ff5d70', v: '#62a0ff', a: '#b896ff' };

// Energies: the same soft colours as in the chapter on energy, read when drawing because they follow the theme
const tint = {
  get K() { return Drawings.colours().paint; },
  get U() { return Drawings.colours().fabric; }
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

// Shows or hides a control
const visible = (id, on) => { $(id).style.display = on ? '' : 'none'; };

// Readout line below a figure: writes to the page only when the text changes
function readout(id) {
  const el = $(id);
  return s => { if (el.textContent !== s) el.textContent = s; };
}

// Whole number with a space every three digits: 384 400
const whole = x => num(Math.round(x)).replace(/\B(?=(\d{3})+$)/g, ' ');
// Scientific notation: 3,27 · 10⁻⁷
function sci(x, d = 2) {
  let e = Math.floor(Math.log10(x)), m = x / 10 ** e;
  if (+m.toFixed(d) >= 10) { m /= 10; e++; }                         // 9,996 would be rounded to 10,00
  return num(m, d) + ' · 10' + String(e).replace(/./g, ch => ch === '-' ? '⁻' : '⁰¹²³⁴⁵⁶⁷⁸⁹'[ch]);
}

// Label on the page background, and label on the dark sky
const lab = (c, s, x, y, align = 'left', col = C.muted, font = UIF) => text(c, s, x, y, { align, color: col, font });
const skyLab = (c, s, x, y, align = 'center', col = SKY.ink, font = UIF) => text(c, s, x, y, { align, color: col, font, halo: NIGHT });

const disc = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
// Line through the points [[x, y], ...] (px)
function path(c, pts, col, w = 2, dash = []) {
  c.save(); c.strokeStyle = col; c.lineWidth = w; c.lineJoin = c.lineCap = 'round'; c.setLineDash(dash);
  c.beginPath(); for (const p of pts) c.lineTo(p[0], p[1]); c.stroke(); c.restore();
}
// Handle that shows that an object can be dragged
function handle(c, x, y, r = 9) { disc(c, x, y, r, SKY.ink); disc(c, x, y, r - 3.5, NIGHT); }

// Runs f with the drawing clipped to a rectangle
function within(c, x, y, w, h, f) { c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); f(); c.restore(); }

// Dark sky with stars in the rectangle (x, y, w, h). The steps 0.755 and 0.57 (modulo 1) scatter the stars without a visible pattern
function night(c, x, y, w, h) {
  c.fillStyle = NIGHT; c.fillRect(x, y, w, h);
  c.fillStyle = '#f3efd9';
  for (let i = 1; i < Math.min(90, w * h / 2600); i++) {
    c.globalAlpha = 0.18 + 0.12 * (i % 4);
    c.beginPath(); c.arc(x + (i * 0.7549) % 1 * w, y + (i * 0.5698) % 1 * h, 0.6 + 0.3 * (i % 3), 0, TAU); c.fill();
  }
  c.globalAlpha = 1;
}

// Draws one of the WORLDS as a disc; rot = rotation of the Earth
function globe(c, world, x, y, r, rot = 0.6) {
  if (r < 2.5) r = 2.5;                                              // always visible, even from far away
  if (world === 'earth') Drawings.earth(c, x, y, r, rot);
  else Drawings.rockyGlobe(c, x, y, r, world === 'mars' ? 'hot' : 'light');
}

/* Advances a body {x, y, vx, vy} (km, km/s) by dt seconds in the gravity of a mass at the origin: a = −GM r / r³.
   Fourth-order Runge-Kutta method, in steps of at most 0.01 √(r³/GM), about 1/600 of a turn: orbits close to within a few metres. */
function fly(b, GM, dt) {
  const f = s => { const q = GM / Math.hypot(s[0], s[1]) ** 3; return [s[2], s[3], -q * s[0], -q * s[1]]; };
  const plus = (s, k, h) => s.map((v, i) => v + k[i] * h);
  while (dt > 0) {
    const h = Math.min(dt, 0.01 * Math.sqrt(Math.hypot(b.x, b.y) ** 3 / GM)), s = [b.x, b.y, b.vx, b.vy];
    const k1 = f(s), k2 = f(plus(s, k1, h / 2)), k3 = f(plus(s, k2, h / 2)), k4 = f(plus(s, k3, h));
    [b.x, b.y, b.vx, b.vy] = s.map((v, i) => v + h / 6 * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]));
    dt -= h;
  }
}

/* Position on a Kepler orbit with semi-major axis a and eccentricity e, with the Sun in the origin and the perihelion on the +x side.
   M = mean anomaly (rad): it grows evenly in time, 2π per turn. The eccentric anomaly E solves E − e sin E = M (Newton's method). */
function eccentricAnomaly(M, e) {
  const turns = Math.floor((M + Math.PI) / TAU) * TAU, m = M - turns;
  let E = e > 0.8 ? Math.PI * Math.sign(m || 1) : m;
  for (let i = 0; i < 30; i++) E -= (E - e * Math.sin(E) - m) / (1 - e * Math.cos(E));
  return E + turns;
}
const onOrbit = (E, a, e) => [a * (Math.cos(E) - e), a * Math.sqrt(1 - e * e) * Math.sin(E)];

/* ---------- 1 and 13. The cannon on the mountain ----------
   A cannon on a mountain as tall as 1/10 of the radius of the planet (much taller than any real one) fires horizontally, without air.
   The ball feels a = GM/r² towards the centre: depending on its speed it falls, orbits or escapes.
   The same scene is used twice; o = {fig, ro, slider, fire, clear, energy}:
   - energy = false (top of the page): fixed view, time runs 500 times faster;
   - energy = true (end of the chapter): the view widens to follow the ball, time runs faster far from the planet (0.7 rad/s on a circular
     orbit) and the bars show the energies of a 1 kg ball: K = v²/2, U = −GM/r (km²/s² = MJ/kg).
   Lengths of the state are in km; st.path and the past shots are lists of points in units of the radius R. */
function cannonScene(o) {
  const TOP = 1.1, ro = readout(o.ro);                               // TOP = height of the cannon, in radii from the centre
  let world = 'earth', st, past = [], sim = null, seen = 0;          // seen = how far down the view reaches (radii)
  const W0 = () => WORLDS[world];
  const v = slider(o.slider, x => num(x, W0().R < 3000 ? 2 : 1) + ' km/s', () => { ready(); sim.render(); });
  const START = 1.95;                                                // enough for the widest orbit of the first scene
  function ready() {
    if (st && st.path.length > 1) { past.push(st.path); if (past.length > 6) past.shift(); }
    const r = TOP * W0().R;
    st = { state: 'ready', x: 0, y: r, vx: v(), vy: 0, t: 0, turn: 0, path: [], far: 0 };
    seen = START; report();
  }
  const energy = () => { const K = (st.vx ** 2 + st.vy ** 2) / 2, U = -W0().GM / Math.hypot(st.x, st.y); return { K, U, E: K + U }; };
  const vCirc = () => Math.sqrt(W0().GM / (TOP * W0().R)), vEsc = () => vCirc() * Math.SQRT2;
  function report() {
    const E = energy().E, time = st.t < 36000 ? whole(st.t / 60) + ' minuti' : num(st.t / 3600) + ' ore';
    const sign = o.energy ? 'Energia totale ' + num(E, 1) + ' MJ: ' : '';
    if (st.state === 'ready') return ro(sign ? sign + (E < 0 ? 'è negativa, quindi la palla non può allontanarsi all\'infinito.' : 'non è negativa, quindi la palla può allontanarsi per sempre.') : 'Scegli la velocità e spara. La palla riuscirà a non cadere?');
    const now = Math.hypot(st.x, st.y) - W0().R;
    if (st.state === 'flying') return ro(sign + (o.energy ? '' : 'Tempo di volo ' + time + ', ') + 'altezza ' + whole(now) + ' km, velocità ' + num(Math.hypot(st.vx, st.vy), 1) + ' km/s.');
    if (st.state === 'landed') return ro((sign ? sign + 'la' : 'La') + ' palla cade a ' + whole(st.turn * W0().R) + ' km dal cannone, misurati lungo la superficie.');
    if (st.state === 'gone') return ro(sign + 'la palla continua ad allontanarsi e non tornerà più. È una fuga!');
    const round = Math.abs(v() / vCirc() - 1) < 0.012;
    ro((sign ? sign + 'dopo ' : 'Dopo ') + time + ' la palla è tornata al cannone, senza mai toccare terra: è in orbita!' + (o.energy ? round ? ' L\'orbita è quasi circolare.' : ' L\'orbita è un\'ellisse.' : ''));
  }
  function advance(dt) {
    const { GM, R } = W0(), r0 = Math.hypot(st.x, st.y);
    let left = dt * (o.energy ? 0.7 * Math.sqrt(r0 ** 3 / GM) : 500);
    // short stretches, so that the path is smooth and the landing point precise
    while (left > 0 && (st.state === 'flying' || st.state === 'orbit')) {
      const h = Math.min(left, 0.02 * Math.sqrt(Math.hypot(st.x, st.y) ** 3 / GM)), a = Math.atan2(st.x, st.y);
      fly(st, GM, h); left -= h; if (st.state === 'flying') st.t += h;
      const d = Math.atan2(st.x, st.y) - a, r = Math.hypot(st.x, st.y);
      st.turn += d < -Math.PI ? d + TAU : d;                         // angle covered clockwise from the cannon
      if (st.state === 'flying') st.path.push([st.x / R, st.y / R]);
      seen = Math.max(seen, r / R * 1.12);
      if (r <= R) st.state = 'landed';
      else if (st.state === 'flying' && st.turn >= TAU) st.state = 'orbit';
      else if (r > 60 * R && energy().E >= 0) st.state = 'gone';
    }
    report();
  }
  sim = Lab.create($(o.fig), {
    step(S, dt) { if (st.state === 'flying' || st.state === 'orbit') advance(dt); },
    draw(S, c) {
      const { W, H } = S, hs = o.energy ? H - 132 : H, K = Drawings.colours();
      const k0 = Math.min(hs / 3.4, (W / 2 - 8) / 1.5), k = k0 * START / (o.energy ? seen : START);   // px per radius
      const cx = W / 2, cy = hs / 2 - 0.33 * k0, X = p => cx + p[0] * k, Y = p => cy - p[1] * k;
      within(c, 0, 0, W, hs, () => {
        night(c, 0, 0, W, hs);
        for (const p of past) path(c, p.map(q => [X(q), Y(q)]), alpha(SKY.muted, 0.5), 1.5);
        if (st.path.length > 1) path(c, st.path.map(q => [X(q), Y(q)]), SKY.v, 2.5);
        const foot = Math.sqrt(1 - 0.17 ** 2) * k - 1;
        c.fillStyle = K.stone; c.beginPath(); c.moveTo(cx - 0.17 * k, cy - foot); c.lineTo(cx - 0.035 * k, cy - TOP * k + 0.04 * k0); c.lineTo(cx + 0.035 * k, cy - TOP * k + 0.04 * k0); c.lineTo(cx + 0.17 * k, cy - foot); c.closePath(); c.fill();
        globe(c, world, cx, cy, k);
        if (k > 0.35 * k0) Drawings.cannon(c, cx - 0.03 * k, cy - (TOP - 0.04) * k, 0.26 * k);
        // ball, with its velocity
        const R = W0().R, bx = X([st.x / R]), by = Y([0, st.y / R]);
        if (st.state !== 'ready') {
          if (st.state !== 'landed') { const kv = 60 / vEsc(); arrow(c, bx, by, bx + st.vx * kv, by - st.vy * kv, SKY.v, { width: 3.5 }); }
          disc(c, bx, by, 5, K.hot);
        } else { const kv = 60 / vEsc(); arrow(c, cx + 0.1 * k + 6, cy - (TOP + 0.01) * k, cx + 0.1 * k + 6 + v() * kv, cy - (TOP + 0.01) * k, SKY.v, { width: 3.5 }); }
      });
      if (!o.energy) return;
      // energies: bars from a common zero, negative to the left, positive to the right
      const e = energy(), x1 = 130, x2 = W - 14, U0 = W0().GM / W0().R, zero = x1 + (x2 - x1) * 0.5, s = (x2 - zero) / Math.max(U0 * 1.05, v() ** 2 / 2);
      lab(c, 'energie di una palla di 1 kg (MJ)', 14, hs + 18, 'left', C.ink);
      [['cinetica', e.K, tint.K], ['potenziale', e.U, tint.U], ['totale', e.E, C.obj]].forEach(([name, val, col], i) => {
        const y = hs + 36 + i * 30;
        lab(c, name, 14, y + 10, 'left', C.ink); lab(c, num(val, 1), x1 - 8, y + 10, 'right', C.ink);
        c.fillStyle = alpha(C.obj, 0.08); c.fillRect(x1, y, x2 - x1, 20);
        c.fillStyle = col; c.fillRect(Math.min(zero, zero + val * s), y, Math.abs(val * s), 20);
      });
      c.strokeStyle = C.obj; c.lineWidth = 1.5; c.beginPath(); c.moveTo(zero, hs + 32); c.lineTo(zero, H - 6); c.stroke();
      lab(c, '0', zero, hs + 22, 'center', C.muted, SMALL);
    }
  });
  $(o.fire).addEventListener('click', () => { ready(); st.state = 'flying'; const R = W0().R; st.path = [[0, st.y / R]]; });
  $(o.clear).addEventListener('click', () => { st = null; past = []; ready(); sim.render(); });
  ready();
  return {
    vCirc, vEsc,
    // changes planet: new range of speeds, no past shots
    go(w, max, step) {
      const f = v() / vEsc(), el = $(o.slider); world = w; st = null; past = [];
      el.max = max; el.step = step; el.min = step * 10; setSlider(o.slider, f * vEsc());
      past = []; sim.render();
    }
  };
}
cannonScene({ fig: 'fig-cannon', ro: 'ro-cannon', slider: 'r-cannon', fire: 'b-cannon', clear: 'b-cannon-clear', energy: false });
{
  const scene = cannonScene({ fig: 'fig-escape', ro: 'ro-escape', slider: 'r-escape', fire: 'b-escape', clear: 'b-escape-clear', energy: true });
  const RANGE = { earth: [14, 0.1], moon: [3, 0.02], mars: [6, 0.05] };   // fastest shot and step of the slider (km/s)
  seg('[data-gun]', b => scene.go(b.dataset.gun, ...RANGE[b.dataset.gun]));
  const step = () => +$('r-escape').step;
  $('b-circ').addEventListener('click', () => setSlider('r-escape', Math.round(scene.vCirc() / step()) * step()));
  $('b-esc').addEventListener('click', () => setSlider('r-escape', Math.ceil(scene.vEsc() / step()) * step()));   // rounded up, so that the energy is not negative
}

/* ---------- 2. Mars goes backwards ----------
   Circular orbits in units of AU and years: Earth a = 1, T = 1; Mars a = 1.524, T = 1.881. The orbit of Mars is tilted by 1.85°.
   lon = direction of Mars seen from the Earth, lat = its height above the plane of the Earth's orbit.
   When the Earth overtakes Mars, lon decreases for a couple of months: Mars moves backwards among the stars.
   In the sky panel longitudes grow to the left (east), as for an observer of the northern hemisphere looking south.
   With "Earth still" the first panel shows the positions relative to the Earth: the path of Mars gets its loops. */
{
  const AM = 1.524, TM = 1.881, TILT = 1.85 * DEG, NODE = 50 * DEG, SPEED = 20 / 365.25;   // SPEED = years per second
  const M0 = 75 * DEG, SPAN = 56;                                    // M0 = angle of Mars ahead of the Earth at the start; SPAN = width of the sky panel (°)
  const ro = readout('ro-mars');
  let t = 0, playing = true, still = 'sun', cam = null;
  const place = t => {
    const e = TAU * t, m = M0 + TAU * t / TM, E = [Math.cos(e), Math.sin(e)], M = [AM * Math.cos(m), AM * Math.sin(m)];
    const dx = M[0] - E[0], dy = M[1] - E[1], d = Math.hypot(dx, dy);
    return { E, M, d, lon: Math.atan2(dy, dx) / DEG, lat: Math.atan2(AM * Math.sin(TILT) * Math.sin(m - NODE), d) / DEG };
  };
  const diff = (a, b) => ((a - b + 540) % 360 + 360) % 360 - 180;     // difference between two angles, from −180 to 180
  const backwards = t => diff(place(t + 0.002).lon, place(t).lon) < 0;
  function report() {
    const p = place(t);
    ro((backwards(t) ? 'Marte torna indietro: la Terra lo sta sorpassando' : 'Marte avanza verso est') + ' · distanza dalla Terra ' + whole(p.d * AU) + ' milioni di km');
  }
  function follow() {                                                // the sky panel moves only when Mars gets near its edges
    const lon = place(t).lon;
    if (cam === null) cam = lon;
    const d = diff(lon, cam), free = SPAN * 0.3;
    if (Math.abs(d) > free) cam += d - Math.sign(d) * free;
  }
  const sim = Lab.create($('fig-mars'), {
    step(S, dt) { if (playing) { t += dt * SPEED; follow(); report(); } },
    draw(S, c) {
      const { W, H } = S, narrow = W < 520, w = narrow ? W : W * 0.54, h = narrow ? H - 190 : H, p = place(t), KD = Drawings.colours();
      // orbits seen from above, with the Sun or the Earth at the centre
      const reach = still === 'sun' ? AM : AM + 1, k = (Math.min(w, h) / 2 - 22) / reach, cx = w / 2, cy = h / 2;
      within(c, 0, 0, w, h, () => {
        night(c, 0, 0, w, h);
        const o = still === 'sun' ? () => [0, 0] : q => q.E, at = (P, O) => [cx + (P[0] - O[0]) * k, cy - (P[1] - O[1]) * k];
        const O = o(p), trail = f => { const pts = [], n = 320, len = still === 'sun' ? 0.5 : Math.min(t, 7.5); for (let i = 0; i <= n; i++) { const q = place(t - len * (1 - i / n)); pts.push(at(f(q), o(q))); } return pts; };
        if (still === 'sun') for (const a of [1, AM]) { c.strokeStyle = alpha(SKY.muted, 0.35); c.lineWidth = 1; c.beginPath(); c.arc(cx, cy, a * k, 0, TAU); c.stroke(); }
        else path(c, trail(() => [0, 0]), alpha('#f2a43d', 0.45), 1.5);
        path(c, trail(q => q.M), alpha('#e8935a', 0.8), 2);
        if (still === 'sun') path(c, trail(q => q.E), alpha('#8cc4ea', 0.7), 2);
        const s = at([0, 0], O), e = at(p.E, O), m = at(p.M, O), L = Math.hypot(m[0] - e[0], m[1] - e[1]) || 1;
        // line of sight, prolonged beyond Mars
        path(c, [e, [e[0] + (m[0] - e[0]) / L * 900, e[1] + (m[1] - e[1]) / L * 900]], alpha(SKY.ink, 0.55), 1.3, [5, 5]);
        Drawings.sun(c, s[0], s[1], 11); globe(c, 'earth', e[0], e[1], 8); globe(c, 'mars', m[0], m[1], 6.5);
        skyLab(c, 'Sole', s[0], s[1] + 25); skyLab(c, 'Terra', e[0], e[1] + 18); skyLab(c, 'Marte', m[0], m[1] + 17);
        skyLab(c, still === 'sun' ? 'visto da sopra, con il Sole fermo' : 'visto da sopra, con la Terra ferma', 12, 18, 'left', SKY.muted);
      });
      // the sky seen from the Earth
      const x0 = narrow ? 0 : w, y0 = narrow ? h : 0, ws = W - x0, hs = H - y0, q = ws / SPAN, yc = y0 + hs * 0.52;
      const X = lon => x0 + ws / 2 - diff(lon, cam ?? p.lon) * q, Y = lat => yc - lat * q;
      within(c, x0, y0, ws, hs, () => {
        c.fillStyle = NIGHT; c.fillRect(x0, y0, ws, hs);
        c.fillStyle = '#f3efd9';
        for (let i = 0; i < 260; i++) {                              // stars, fixed in longitude and latitude
          const x = X(i * 137.508 % 360), y = y0 + (i * 0.5698) % 1 * hs;
          c.globalAlpha = 0.25 + 0.2 * (i % 4); c.beginPath(); c.arc(x, y, 0.7 + 0.4 * (i % 3), 0, TAU); c.fill();
        }
        c.globalAlpha = 1;
        for (let i = 0; i < 40; i++) {                               // positions in the previous months, one every 10 days
          const tt = (Math.floor(t * 36.5) - i) / 36.5; if (tt < 0) break;
          const a = place(tt); if (Math.abs(diff(a.lon, p.lon)) > SPAN) break;
          disc(c, X(a.lon), Y(a.lat), 2, alpha('#e8935a', 0.9 - i * 0.02));
        }
        disc(c, X(p.lon), Y(p.lat), 6, KD.hot);
        skyLab(c, 'Marte tra le stelle, visto dalla Terra', x0 + 12, y0 + 18, 'left', SKY.muted);
        skyLab(c, '← est', x0 + 12, y0 + hs - 16, 'left', SKY.muted); skyLab(c, 'ovest →', x0 + ws - 12, y0 + hs - 16, 'right', SKY.muted);
        if (backwards(t)) skyLab(c, 'torna indietro', x0 + ws / 2, y0 + 44, 'center', '#ffc44d', BIG);
      });
      c.strokeStyle = alpha(SKY.muted, 0.5); c.lineWidth = 1; c.beginPath();
      if (narrow) { c.moveTo(0, h); c.lineTo(W, h); } else { c.moveTo(w, 0); c.lineTo(w, H); }
      c.stroke();
    }
  });
  seg('[data-still]', b => { still = b.dataset.still; sim.render(); });
  $('b-mars').addEventListener('click', e => { playing = !playing; e.target.textContent = playing ? 'Pausa' : 'Riprendi'; });
  report();
}

/* ---------- 3. The ellipse with two nails and a string ----------
   The string has a fixed length 2a: the pencil P satisfies PF1 + PF2 = 2a. e = distance of a nail from the centre / a.
   The reader drags a nail (it changes e; the other one moves symmetrically) or the pencil (u = its eccentric anomaly). */
{
  const REAL = { earth: ['della Terra', 0.017], mars: ['di Marte', 0.093], mercury: ['di Mercurio', 0.206], halley: ['della cometa di Halley', 0.967] };
  const ro = readout('ro-ellipse');
  let e = 0.6, goal = null, u = 1.1, real = null, grabbed = null, G = { cx: 0, cy: 0, a: 1 };
  const P = () => [G.cx + G.a * Math.cos(u), G.cy - G.a * Math.sqrt(1 - e * e) * Math.sin(u)];
  const near = p => {                                                // the object closest to the pointer, within 34 px
    const spots = { pencil: P(), left: [G.cx - e * G.a, G.cy], right: [G.cx + e * G.a, G.cy] };
    let best = null, d = 34;
    for (const s in spots) { const q = Math.hypot(p.x - spots[s][0], p.y - spots[s][1]); if (q < d) { d = q; best = s; } }
    return best;
  };
  function report() {
    // with half string = 10 cm: distances of the pencil from the two nails
    const d2 = 10 * (1 - e * Math.cos(u)), d1 = 20 - d2;
    ro((real ? 'Orbita ' + real + ': ' : '') + 'eccentricità ' + num(e, e < 0.1 || e > 0.9 ? 3 : 2) +
      ' · distanze della matita dai chiodi: ' + num(d1, 1) + ' cm + ' + num(d2, 1) + ' cm = 20 cm · semiasse minore b = ' + num(Math.sqrt(1 - e * e), 3) + ' a');
  }
  const sim = Lab.create($('fig-ellipse'), {
    resize(S) { G = { cx: S.W / 2, cy: S.H / 2, a: Math.min(S.W / 2 - 24, S.H / 2 - 30) }; },
    step(S, dt) {
      if (goal === null) return;
      e += (goal - e) * Math.min(1, dt * 5);
      if (Math.abs(goal - e) < 0.0005) { e = goal; goal = null; }
      report();
    },
    hover: (S, p) => !!near(p),
    down(S, p) { grabbed = near(p); if (grabbed) goal = null; return !!grabbed; },
    move(S, p) {
      if (grabbed === 'pencil') u = Math.atan2((G.cy - p.y) / Math.sqrt(1 - e * e), p.x - G.cx);
      else { e = clamp((p.x - G.cx) / G.a * (grabbed === 'left' ? -1 : 1), 0, 0.97); real = null; }
      report();
    },
    draw(S, c) {
      const { W, H } = S, { cx, cy, a } = G, b = a * Math.sqrt(1 - e * e), KD = Drawings.colours(), p = P(), f = [cx - e * a, cx + e * a];
      Lab.grid(c, W, H, 20, C.grid, cx, cy);
      c.save(); c.strokeStyle = C.muted; c.lineWidth = 1.5; c.setLineDash([3, 5]); c.beginPath(); c.arc(cx, cy, a, 0, TAU); c.stroke(); c.restore();
      lab(c, 'circonferenza di raggio a', cx, cy + a + 14, 'center', C.muted, SMALL);
      c.strokeStyle = C.ink; c.lineWidth = 3; c.beginPath(); c.ellipse(cx, cy, a, b, 0, 0, TAU); c.stroke();
      // semi-axes
      path(c, [[cx, cy], [cx - a, cy]], C.muted, 1.5, [6, 5]); path(c, [[cx, cy], [cx, cy + b]], C.muted, 1.5, [6, 5]);
      lab(c, 'a', cx - a * (e > 0.5 ? 0.25 : 0.72), cy + 14, 'center', C.ink); if (b > 40) lab(c, 'b', cx + 11, cy + b * 0.6, 'center', C.ink);
      Drawings.rope(c, [[f[0], cy], p, [f[1], cy]], 3);
      f.forEach((x, i) => {
        if (real && i === 1) Drawings.sun(c, x, cy, 9);               // on real orbits one of the two foci is the Sun
        else { disc(c, x, cy, 8, KD.metal); disc(c, x, cy, 3, KD.rubber); }
        lab(c, real && i === 1 ? 'Sole' : 'fuoco', x + (e * a < 28 ? (i ? 26 : -26) : 0), cy - 21, 'center', C.ink);
      });
      // pencil seen from above, leaning outwards
      const s = p[0] >= cx ? 1 : -1;
      c.save(); c.translate(p[0], p[1]); c.rotate(s > 0 ? -0.7 : -Math.PI + 0.7);
      c.fillStyle = KD.wood; c.beginPath(); c.moveTo(0, 0); c.lineTo(13, -5); c.lineTo(13, 5); c.closePath(); c.fill();
      c.fillStyle = KD.paint; c.fillRect(13, -5, 40, 10); c.fillStyle = KD.hot; c.fillRect(53, -5, 7, 10); c.restore();
      disc(c, p[0], p[1], 3.5, C.ink);
    }
  });
  document.querySelectorAll('[data-orbit]').forEach(b => b.addEventListener('click', () => { [real, goal] = REAL[b.dataset.orbit]; }));
  report();
}

/* ---------- 4. Equal areas in equal times ----------
   Planet on an orbit with a = 1 AU, so the period is 1 year = 12 months, shown in LAP seconds. The orbit is divided into slices
   swept in the same time dm (months): they are painted as the planet goes by. The area of every slice is π a b · dm / 12.
   Speed from the energy integral: v = 29.8 km/s · √(2/r − 1), with r in AU. */
{
  const LAP = 14, ro = readout('ro-areas');
  let t = 0, playing = true;                                         // t in months, from the perihelion
  const again = () => { t = 0; report(); sim.render(); };
  const e = slider('r-areae', v => num(v, 2), () => again());
  const dm = slider('r-areat', v => num(v, 1) + (v === 1 ? ' mese' : ' mesi'), () => again());
  const spot = m => onOrbit(eccentricAnomaly(TAU * m / 12, e()), 1, e());
  // length of the arc covered between two times (AU)
  const arc = (m1, m2) => { let L = 0, p = spot(m1); for (let i = 1; i <= 40; i++) { const q = spot(m1 + (m2 - m1) * i / 40); L += Math.hypot(q[0] - p[0], q[1] - p[1]); p = q; } return L; };
  function report() {
    const p = spot(t), r = Math.hypot(...p), v = 29.8 * Math.sqrt(2 / r - 1), n = Math.floor(t / dm() + 1e-9);
    ro('Velocità ' + num(v, 1) + ' km/s · distanza dal Sole ' + whole(r * AU) + ' milioni di km' +
      (n ? ' · ultimo spicchio: arco di ' + whole(arc((n - 1) * dm(), n * dm()) * AU) + ' milioni di km, area ' + num(Math.PI * Math.sqrt(1 - e() ** 2) * dm() / 12, 3) + ' UA²' : ''));
  }
  const sim = Lab.create($('fig-areas'), {
    step(S, dt) {
      if (!playing) return;
      t += dt * 12 / LAP;
      if (t >= 24) t -= 12;                                          // after the first turn all the slices stay painted
      report();
    },
    draw(S, c) {
      const { W, H } = S, b = Math.sqrt(1 - e() ** 2), k = Math.min((W - 50) / 2, (H - 60) / 2), cx = W / 2 + e() * k, cy = H / 2;   // (cx, cy) = the Sun
      const at = p => [cx + p[0] * k, cy - p[1] * k], KD = Drawings.colours(), N = Math.round(12 / dm());
      night(c, 0, 0, W, H);
      c.strokeStyle = alpha(SKY.muted, 0.6); c.lineWidth = 1.5; c.beginPath(); c.ellipse(W / 2, cy, k, b * k, 0, 0, TAU); c.stroke();
      for (let i = 0; i < N; i++) {
        const from = i * dm(), to = Math.min(t, (i + 1) * dm()); if (to <= from) break;
        const col = i % 2 ? KD.fabric : KD.paint;
        c.fillStyle = alpha(col, Math.floor((t % 12) / dm()) === i ? 0.85 : 0.5);
        c.beginPath(); c.moveTo(cx, cy); for (let j = 0; j <= 24; j++) c.lineTo(...at(spot(from + (to - from) * j / 24))); c.closePath(); c.fill();
      }
      const p = spot(t), q = at(p), r = Math.hypot(...p), v = 29.8 * Math.sqrt(2 / r - 1);
      Drawings.sun(c, cx, cy, 10);
      skyLab(c, 'perielio', cx + (1 - e()) * k - 10, cy + 22, 'right'); skyLab(c, 'afelio', cx - (1 + e()) * k + 10, cy + 22, 'left');
      path(c, [[cx, cy], q], alpha(SKY.ink, 0.8), 1.5);
      const h = spot(t + 0.001), L = Math.hypot(h[0] - p[0], h[1] - p[1]);   // direction of the velocity, tangent to the orbit
      arrow(c, q[0], q[1], q[0] + (h[0] - p[0]) / L * v * 1.6, q[1] - (h[1] - p[1]) / L * v * 1.6, SKY.v, { width: 4 });
      globe(c, 'earth', q[0], q[1], 8);
    }
  });
  $('b-areas').addEventListener('click', ev => { playing = !playing; ev.target.textContent = playing ? 'Pausa' : 'Riprendi'; });
  report();
}

/* ---------- 5. The race of the planets ----------
   Circular orbits around the Sun: T = √(a³) with a in AU and T in years. The reader drags the planet to choose a, then the race starts:
   the Earth takes YEAR seconds per turn. When the planet completes its first turn, the point (a, T) is added to the graph.
   With the axes a³ and T² all the points lie on the line T² = a³. */
{
  const YEAR = 4, AMAX = 2.2, REAL = [['Mercurio', 0.387, 0.241], ['Venere', 0.723, 0.615], ['Marte', 1.524, 1.881]];
  const ro = readout('ro-race');
  let a = 1.6, t = null, done = [], powers = false, G = { cx: 0, cy: 0, k: 1 };   // t = years since the start; null = not started
  const T = x => Math.sqrt(x ** 3), start = 90 * DEG;
  const real = $('c-race');
  function report(end) {
    if (end) ro('Il pianeta ha finito il giro in ' + num(T(a), 2) + ' anni · a³ = ' + num(a ** 3, 2) + ' UA³, T² = ' + num(T(a) ** 2, 2) + ' anni²');
    else if (t === null) ro('Distanza dal Sole a = ' + num(a, 2) + ' UA. Quanto durerà un giro? Falli correre.');
    else ro('Tempo ' + num(t, 2) + ' anni · giri della Terra ' + num(t, 2) + ' · giri del pianeta ' + num(t / T(a), 2));
  }
  function layout(S) {
    const narrow = S.W < 560, w = narrow ? S.W : S.W * 0.52, h = narrow ? S.H * 0.52 : S.H;
    return { narrow, w, h, cx: w / 2, cy: h / 2, k: (Math.min(w, h) / 2 - 14) / AMAX };
  }
  const planetAt = (A, period) => { const g = start + TAU * (t || 0) / period; return [G.cx + A * G.k * Math.cos(g), G.cy - A * G.k * Math.sin(g)]; };
  const sim = Lab.create($('fig-race'), {
    resize(S) { G = layout(S); },
    step(S, dt) {
      if (t === null || t >= T(a)) return;
      t += dt / YEAR;
      if (t >= T(a)) { t = T(a); if (!done.some(d => Math.abs(d - a) < 0.02)) done.push(a); report(true); } else report();
    },
    hover: (S, p) => { const q = planetAt(a, T(a)); return Math.hypot(p.x - q[0], p.y - q[1]) < 24; },
    down(S, p) { const q = planetAt(a, T(a)); return Math.hypot(p.x - q[0], p.y - q[1]) < 44; },
    move(S, p) { a = clamp(Math.round(Math.hypot(p.x - G.cx, p.y - G.cy) / G.k * 20) / 20, 0.4, 2.1); t = null; report(); },
    draw(S, c) {
      G = layout(S);
      const { W, H } = S, { w, h, cx, cy, k } = G, KD = Drawings.colours();
      within(c, 0, 0, w, h, () => {
        night(c, 0, 0, w, h);
        c.strokeStyle = alpha(SKY.muted, 0.45); c.lineWidth = 1;
        for (const r of [1, a]) { c.beginPath(); c.arc(cx, cy, r * k, 0, TAU); c.stroke(); }
        path(c, [[cx, cy], [cx, cy - AMAX * k]], alpha(SKY.muted, 0.5), 1, [4, 5]);   // starting line
        Drawings.sun(c, cx, cy, 10);
        const E = planetAt(1, 1), Q = planetAt(a, T(a));
        globe(c, 'earth', E[0], E[1], 8); skyLab(c, 'Terra', E[0] + 13, E[1] + 12, 'left');
        if (t === null) { c.strokeStyle = SKY.ink; c.lineWidth = 2; c.beginPath(); c.arc(Q[0], Q[1], 13, 0, TAU); c.stroke(); }
        disc(c, Q[0], Q[1], 8, KD.paint); skyLab(c, 'pianeta', Q[0] + 17, Q[1] - 8, 'left');
      });
      // graph of the finished races
      const gx = (G.narrow ? 0 : w) + 48, gy = (G.narrow ? h : 0) + 34, gw = W - gx - 18, gh = H - gy - 46, val = (A, P) => powers ? [A ** 3, P ** 2] : [A, P];
      const g = Graphs.axes(c, gx, gy, gw, gh, powers ? { xmax: 10, ymax: 10, xl: 'a³ (UA³)', yl: 'T² (anni²)' } : { xmax: 2.2, ymax: 3.4, xl: 'a (UA)', yl: 'T (anni)', xs: 0.5, ys: 0.5 });
      const all = [1, ...done, ...(real.checked ? REAL.map(q => q[1]) : [])];
      if (all.length > 3) g.fn(x => powers ? x : T(x), 0, powers ? 10 : 2.2, C.muted, { w: 1.5, dash: [5, 5] });
      if (real.checked) for (const [name, A, P] of REAL) {
        const q = val(A, P); g.dot(...q, KD.hot, 6);
        if (!powers || A > 1) lab(c, name, g.X(q[0]) + 9, g.Y(q[1]) + 10, 'left', C.ink, SMALL);
      }
      g.dot(...val(1, 1), KD.fabric, 6); lab(c, 'Terra', g.X(1) + 9, g.Y(1) + 11, 'left', C.ink, SMALL);
      for (const A of done) g.dot(...val(A, T(A)), KD.paint, 6);
    }
  });
  $('b-race').addEventListener('click', () => { t = 0; report(); });
  $('b-race-clear').addEventListener('click', () => { done = []; t = null; report(); sim.render(); });
  real.addEventListener('change', () => sim.render());
  seg('[data-kepler]', b => { powers = b.dataset.kepler === 'powers'; sim.render(); });
  report();
}

/* ---------- 6. The apple and the Moon ----------
   Earth, apple and Moon on a line, with sizes and distances in scale. The acceleration of the apple is 9.8 m/s² / n², with n = distance
   from the centre in Earth radii. The point of the Moon is NOT computed from this law, but from its motion:
   centripetal acceleration 4π² r / T² with r = 384 400 km and T = 27.3 days. The curve passes through it. */
{
  const ro = readout('ro-apple'), zoom = $('c-apple'), NM = MOON.r / EARTH.R, AMOON = 4 * Math.PI ** 2 * MOON.r * 1000 / MOON.T ** 2;
  const X0 = 50, SEEN = 63;                                          // left edge of the axis (px), radii shown
  let n = 1, k = 10;                                                 // n = distance of the apple (radii), k = px per radius
  const acc = n => 9.8 / n ** 2;
  function report() {
    const a = acc(n), fall = a / 2, dist = fall >= 0.1 ? num(fall, 2) + ' m' : fall >= 0.01 ? num(fall * 100, 1) + ' cm' : num(fall * 1000, 2) + ' mm';
    ro('Mela a ' + num(n, n % 1 ? 1 : 0) + (n === 1 ? ' raggio terrestre' : ' raggi terrestri') + ' dal centro · accelerazione ' + (n === 1 ? '9,8' : '9,8 / ' + (n < 10 ? num(n * n, 1) : whole(n * n)) + ' = ' + num(a, a < 0.1 ? 4 : 2)) + ' m/s² · lasciata cadere, nel primo secondo scende di ' + dist);
  }
  const sim = Lab.create($('fig-apple'), {
    resize(S) { k = (S.W - X0 - 14) / SEEN; },
    hover: (S, p) => p.y < 140 && Math.abs(p.x - X0 - n * k) < 24,
    down: (S, p) => p.y < 140 && Math.abs(p.x - X0 - n * k) < 40,
    move(S, p) { n = clamp((p.x - X0) / k, 1, 60); n = n < 10 ? Math.round(n * 10) / 10 : Math.round(n); report(); },
    draw(S, c) {
      const { W, H } = S, hs = 140, y = 74, X = r => X0 + r * k, mm = zoom.checked;
      within(c, 0, 0, W, hs, () => {
        night(c, 0, 0, W, hs);
        path(c, [[X(0), y], [X(NM), y]], alpha(SKY.muted, 0.6), 1, [4, 5]);
        globe(c, 'earth', X(0), y, k); globe(c, 'moon', X(NM), y, 0.273 * k);
        skyLab(c, 'Terra', X(0), y + k + 17); skyLab(c, 'Luna', X(NM), y + 22);
        path(c, [[X(n), y], [X(n), hs]], alpha(SKY.ink, 0.5), 1, [4, 4]);
        const ya = n < 3 ? y - 24 : y;                               // near the ground the apple is drawn above the Earth's edge, so that both can be seen
        disc(c, X(n), y, 2.5, SKY.ink); Drawings.apple(c, X(n), ya, 10);
        skyLab(c, 'trascina la mela', clamp(X(n), 58, W - 58), 24, 'center', SKY.muted);
      });
      const g = Graphs.axes(c, X0, hs + 34, W - X0 - 14, H - hs - 80, { xmax: SEEN, ymax: 10, xl: 'distanza dal centro (raggi terrestri)', yl: 'accelerazione (' + (mm ? 'mm/s²' : 'm/s²') + ')', xs: 10, ys: 2 });
      const f = r => acc(r) * (mm ? 1000 : 1);
      g.fn(f, 1, 3, C.a); g.fn(f, 3, SEEN, C.a);
      const am = AMOON * (mm ? 1000 : 1);
      g.dot(NM, am, C.ink, 7); g.dot(NM, am, C.paper, 4);
      lab(c, 'Luna, dal suo moto:', W - 14, g.Y(am) - (mm ? 64 : 40), 'right', C.ink); lab(c, 'v² / r = ' + num(AMOON * 1000, 2) + ' mm/s²', W - 14, g.Y(am) - (mm ? 46 : 22), 'right', C.ink);
      if (f(n) <= 10) { g.guides(n, f(n)); g.dot(n, f(n), Drawings.colours().hot, 7); }
      else lab(c, 'qui l\'accelerazione della mela è fuori dal grafico', X0 + 12, hs + 50, 'left', C.muted);
    }
  });
  zoom.addEventListener('change', () => sim.render());
  report();
}

/* ---------- 7. Two bodies attract each other ----------
   F = G m1 m2 / d². Each example has its own reference masses and distance; the sliders multiply the masses, dragging changes the distance.
   On screen the reference distance is always UNIT × the width, and the arrows are as long as F / F of the reference. */
{
  const PAIRS = {
    people: { m: [70, 70], d: 1, unit: 'm', names: ['A', 'B'] },
    ships: { m: [1e8, 1e8], d: 500, unit: 'm', names: ['A', 'B'] },
    moon: { m: [5.97e24, 7.35e22], d: 3.844e8, unit: 'km', names: ['Terra', 'Luna'] }
  };
  const UNIT = 0.24, ro = readout('ro-pair');
  let kind = 'people', x = 1, sim = null;                            // x = distance / reference distance
  const refresh = () => { report(); sim.render(); };
  const f1 = slider('r-gm1', v => '× ' + num(v, 1), () => refresh()), f2 = slider('r-gm2', v => '× ' + num(v, 1), () => refresh());
  const rel = () => f1() * f2() / x ** 2;                            // force / reference force
  function report() {
    const p = PAIRS[kind], m = [p.m[0] * f1(), p.m[1] * f2()], d = p.d * x, F = BIG_G * m[0] * m[1] / d ** 2;
    const mass = v => v < 1000 ? num(v) + ' kg' : v < 1e10 ? whole(v / 1000) + ' t' : sci(v) + ' kg';
    ro(p.names[0] + ': ' + mass(m[0]) + ' · ' + p.names[1] + ': ' + mass(m[1]) + ' · distanza ' + (p.unit === 'km' ? whole(d / 1000) + ' km' : num(d, d < 10 ? 2 : 0) + ' m') +
      ' · forza su ciascuno: ' + (F >= 0.01 && F < 1e6 ? num(F, F < 10 ? 2 : 0) : sci(F)) + ' N');
  }
  const ends = W => [W / 2 - x * UNIT * W / 2, W / 2 + x * UNIT * W / 2];
  sim = Lab.create($('fig-pair'), {
    hover: (S, p) => p.y < 210 && ends(S.W).some(q => Math.abs(p.x - q) < 34),
    down: (S, p) => p.y < 210 && ends(S.W).some(q => Math.abs(p.x - q) < 48),
    move(S, p) { x = clamp(Math.round(Math.abs(p.x - S.W / 2) * 2 / (UNIT * S.W) * 20) / 20, 0.7, 3); report(); },
    draw(S, c) {
      const { W, H } = S, hs = 210, [xa, xb] = ends(W), KD = Drawings.colours(), p = PAIRS[kind];
      const yc = 84, size = [Math.cbrt(f1()), Math.cbrt(f2())];       // drawings grow like the cube root of the mass
      within(c, 0, 0, W, hs, () => {
        if (kind === 'moon') {
          night(c, 0, 0, W, hs);
          globe(c, 'earth', xa, yc, Math.min(27, W * 0.075) * size[0]); globe(c, 'moon', xb, yc, Math.min(27, W * 0.075) * 0.27 * size[1]);
        } else if (kind === 'ships') {
          const sky = c.createLinearGradient(0, 0, 0, yc + 14); sky.addColorStop(0, KD.sky); sky.addColorStop(1, KD.horizon);
          c.fillStyle = sky; c.fillRect(0, 0, W, yc + 14);
          const L = Math.min(100, UNIT * W * 0.6);
          Drawings.ship(c, xa, yc + 14, L * size[0], -1); Drawings.ship(c, xb, yc + 14, L * size[1], 1);
          c.fillStyle = KD.water; c.fillRect(0, yc + 14, W, hs);
        } else {
          c.fillStyle = C.paper; c.fillRect(0, 0, W, hs);
          c.fillStyle = alpha(C.obj, 0.1); c.fillRect(0, yc + 42, W, hs); path(c, [[0, yc + 42], [W, yc + 42]], C.obj, 2);
          const h = 100;
          People.draw(c, xa, yc + 42, h * size[0] ** 0.5, { dir: 1, head: 'wavy', torso: 'hoodie', shirt: 'paint', skin: '#d4a181', shoe: 'tennis' });
          People.draw(c, xb, yc + 42, h * size[1] ** 0.5, { dir: -1, head: 'short-beard', torso: 'jacket', shirt: 'fabric', skin: '#8d5a3c', shoe: 'tennis' });
        }
        // forces on two levels, so that they do not overlap; both start from the vertical of their body
        const space = kind === 'moon', say = space ? skyLab : lab, ink = space ? SKY.ink : C.ink, red = space ? SKY.F : C.F, L = clamp(rel() * 26, 3, W * 0.62);
        for (const [q, s, y, name] of [[xa, 1, hs - 54, p.names[0]], [xb, -1, hs - 24, p.names[1]]]) {
          path(c, [[q, yc + 48], [q, y]], alpha(ink, 0.5), 1, [3, 4]);
          arrow(c, q, y, q + s * L, y, red, { width: 4.5 }); disc(c, q, y, 4, red);
          say(c, 'su ' + name, q - s * 10, y, s > 0 ? 'right' : 'left', ink);
        }
        const yd = 18; path(c, [[xa, yd], [xb, yd]], ink, 1.5);
        for (const q of [xa, xb]) path(c, [[q, yd - 5], [q, yd + 5]], ink, 1.5);
        say(c, 'd', W / 2, yd + 1, 'center', ink, BIG);
      });
      const gm = f1() * f2(), ymax = Math.max(2.4, gm * 2.4), y0 = hs + 34;
      const g = Graphs.axes(c, 50, y0, W - 70, H - y0 - 46, { xmax: 3.1, ymax, xl: 'distanza (× quella iniziale)', yl: 'forza (× quella iniziale)', xs: 0.5 });
      g.fn(r => gm / r ** 2, 0.55, 3.1, C.F);
      g.guides(x, rel()); g.dot(x, rel(), C.F, 7);
    }
  });
  seg('[data-pair]', b => { kind = b.dataset.pair; x = 1; setSlider('r-gm1', 1); setSlider('r-gm2', 1); refresh(); });
  $('b-near').addEventListener('click', () => { x = 1; refresh(); });
  $('b-far').addEventListener('click', () => { x = 2; refresh(); });
  report();
}

/* ---------- 8. Weighing the Earth in a laboratory ----------
   Torsion balance: two small balls m at distance ARM from the wire, two large balls M at distance r from them (centre to centre).
   The torque of the two attractions, 2 F ARM, twists the wire until κ θ = 2 F ARM. The stiffness κ comes from the free oscillations:
   κ = 4π² I / PER², with I = 2 m ARM². Hence θ = G M PER² / (4π² r² ARM): m cancels out.
   A mirror on the rod turns the light ray by 2θ, so on a scale at distance FAR the spot moves by s = 2 θ FAR.
   The rod moves like a damped oscillator of period PER around its new equilibrium. In the figure its rotation is enlarged. */
{
  const ARM = 0.05, PER = 600, FAR = 5, RUSH = 90, DAMP = 1 / 420, ENLARGE = 14;   // m, s, m; RUSH = seconds of the experiment per second; DAMP (1/s)
  const ro = readout('ro-cav');
  let side = 0, th = 0, om = 0, seen = 0, time = 0;                  // side = 0 large balls far, ±1 near; th = rotation (rad), om = its rate; seen = side as drawn
  const M = slider('r-cavm', v => num(v, 1) + ' kg', () => { time = 0; report(); }), R = slider('r-cavr', v => num(v, 1) + ' cm', () => { time = 0; report(); });
  const target = () => side * BIG_G * M() * PER ** 2 / (4 * Math.PI ** 2 * (R() / 100) ** 2 * ARM);
  const settled = () => Math.abs(th - target()) < 5e-5 && Math.abs(om) < 1e-6;
  function report() {
    const s = 2 * th * FAR * 1000;                                   // displacement of the spot (mm)
    if (!side) return ro(settled() ? 'La macchia di luce è sullo zero. Avvicina le sfere grandi.' : 'Macchia di luce a ' + num(s, 0) + ' mm: il filo riporta l\'asta verso la posizione iniziale.');
    if (!settled()) return ro('Macchia di luce a ' + num(s, 0) + ' mm · tempo trascorso ' + num(time / 60, 0) + ' minuti. Aspetta che l\'asta si fermi…');
    const G = 4 * Math.PI ** 2 * (R() / 100) ** 2 * ARM * Math.abs(s / 2000 / FAR) / (M() * PER ** 2);
    ro('La macchia si è spostata di ' + num(Math.abs(s), 0) + ' mm. Da qui si ricava G = ' + sci(G) + ' N·m²/kg², e quindi la massa della Terra: M = g R² / G = ' + sci(9.81 * (EARTH.R * 1000) ** 2 / G) + ' kg.');
  }
  Lab.create($('fig-cav'), {
    step(S, dt) {
      let left = dt * RUSH; const w2 = (TAU / PER) ** 2;
      if (settled()) { th = target(); om = 0; } else time += left;
      while (left > 0) { const h = Math.min(left, 1); om += (-w2 * (th - target()) - 2 * DAMP * om) * h; th += om * h; left -= h; }
      seen += (side - seen) * Math.min(1, dt * 4);
      report();
    },
    draw(S, c) {
      const { W, H } = S, KD = Drawings.colours(), k = Math.min(W / 0.27, 1500), cx = W / 2, cy = 132, tt = th * ENLARGE;   // k = px per metre
      Lab.grid(c, W, H, 20, C.grid);
      lab(c, 'l\'apparato visto dall\'alto', 12, 18, 'left');
      // spot on the scale: 1 mm = q px
      const ys = H - 44, q = (W / 2 - 24) / 165, xs = cx + 2 * th * FAR * 1000 * q;
      path(c, [[cx, ys], [cx, cy]], alpha(KD.ray, 0.45), 3); path(c, [[cx, cy], [xs, ys]], KD.ray, 3);
      // large balls: on opposite sides of the rod, so that both attractions turn it the same way
      const rb = Math.cbrt(M() / (4 / 3 * Math.PI * 11340)) * k, rs = 0.0075 * k, near = R() / 100 * k, away = Math.min(cy - rb - 4, near * 1.9);
      const gap = away + (near - away) * Math.abs(seen), dir = seen < 0 ? -1 : 1;
      c.save(); c.translate(cx, cy); c.rotate(-tt);                  // positive angles turn the rod counterclockwise
      c.fillStyle = KD.wood; c.fillRect(-ARM * k, -3, 2 * ARM * k, 6);
      disc(c, -ARM * k, 0, rs, KD.hot); disc(c, ARM * k, 0, rs, KD.hot);
      c.fillStyle = KD.glass; c.fillRect(-13, 1, 26, 6); c.restore();
      disc(c, cx, cy, 3.5, KD.rubber); lab(c, 'filo e specchio', cx, cy - 17, 'center', C.ink);
      for (const s of [-1, 1]) {                                     // the right one is above the rod when dir = 1: it pulls it counterclockwise
        const x = cx + s * ARM * k, y = cy - s * dir * gap;
        disc(c, x, y, rb, KD.metal); c.fillStyle = 'rgba(255,255,255,.22)'; c.beginPath(); c.arc(x - rb * 0.3, y - rb * 0.3, rb * 0.35, 0, TAU); c.fill();
        lab(c, 'M', x, y, 'center', C.ink, BIG);
        if (side && Math.abs(seen) > 0.9) { const bx = cx + s * ARM * k * Math.cos(tt), by = cy - s * ARM * k * Math.sin(tt); arrow(c, bx, by, bx, by - s * dir * clamp(M() / R() ** 2 * 560, 14, 60), C.F, { width: 4 }); }
      }
      // lamp and scale in millimetres
      c.fillStyle = KD.light; c.fillRect(24 - 8, ys, W - 32, 22); c.strokeStyle = KD.rubber; c.lineWidth = 1; c.beginPath();
      for (let mm = -160; mm <= 160; mm += 10) { const x = cx + mm * q; c.moveTo(x, ys); c.lineTo(x, ys + (mm % 50 ? 6 : 10)); }
      c.stroke();
      for (let mm = -150; mm <= 150; mm += 50) lab(c, num(mm), cx + mm * q, ys + 32, 'center', C.muted, SMALL);
      disc(c, xs, ys + 1, 6, KD.ray); c.fillStyle = KD.rubber; c.fillRect(cx - 7, ys - 12, 14, 12);
      lab(c, 'scala in mm, a 5 m dallo specchio', 16, ys - 14, 'left');
    }
  });
  seg('[data-cav]', b => { side = +b.dataset.cav; time = 0; report(); });
  report();
}

/* ---------- 9. The map of the field ----------
   Field of one or two bodies: g = Σ GM (r_body − r) / d³, in mm/s². Positions in thousands of km, masses in Earth masses.
   The arrows of the map show the true direction, but a compressed length: 24 px · √(g/(g + 40 mm/s²)).
   At the probe the two contributions and their sum are in scale with each other; the scale shrinks near the bodies. */
{
  const GE = EARTH.GM, WIDE = 520, ro = readout('ro-field');         // WIDE = thousands of km across the figure
  let two = false, sim = null, grabbed = null, found = false;
  const A = { x: 65, y: 0, m: 1 }, B = { x: 449.4, y: 0, m: 0.0123 }, probe = { x: 250, y: 60 };   // y upwards, 0 = middle of the figure
  const mass = slider('r-fieldm', v => num(v, 1) + (v === 1 ? ' Terra' : ' Terre'), () => { B.m = mass(); found = false; report(); sim.render(); });
  // field of a body at the point (x, y), in mm/s² (GM in km³/s², distances in 10³ km: the factors of ten cancel out)
  const from = (b, x, y) => { const dx = b.x - x, dy = b.y - y, d = Math.max(4, Math.hypot(dx, dy)), g = GE * b.m / d ** 2; return [g * dx / d, g * dy / d]; };
  const total = (x, y) => { const a = from(A, x, y); if (!two) return a; const b = from(B, x, y); return [a[0] + b[0], a[1] + b[1]]; };
  function report() {
    const a = from(A, probe.x, probe.y), b = from(B, probe.x, probe.y), t = total(probe.x, probe.y), g = Math.hypot(...t), show = v => num(v, v < 10 ? 2 : 0) + ' mm/s²';
    const d = Math.hypot(probe.x - A.x, probe.y - A.y) * 1000;
    if (!two) return ro('Sonda a ' + whole(d) + ' km dal centro della Terra: g = ' + show(g) + '. Al suolo è 9800 mm/s².');
    found = g < 0.05 * Math.hypot(...a);
    ro('Contributo di A ' + show(Math.hypot(...a)) + ' · contributo di B ' + show(Math.hypot(...b)) + ' · campo totale ' + show(g) + (found ? '. Trovato: qui i due campi si annullano, a ' + whole(d) + ' km da A!' : ''));
  }
  const px = S => S.W / WIDE;
  const spot = (S, b) => ({ x: b.x * px(S), y: S.H / 2 - b.y * px(S) });
  function near(S, p) {
    let best = null, d = 36;
    for (const b of two ? [probe, B, A] : [probe, A]) { const q = spot(S, b), h = Math.hypot(p.x - q.x, p.y - q.y); if (h < d) { d = h; best = b; } }
    return best;
  }
  sim = Lab.create($('fig-field'), {
    hover: (S, p) => !!near(S, p),
    down(S, p) { grabbed = near(S, p); return !!grabbed; },
    move(S, p) {
      const k = px(S);
      grabbed.x = clamp(p.x / k, 15, WIDE - 15); grabbed.y = clamp((S.H / 2 - p.y) / k, -S.H / 2 / k + 12, S.H / 2 / k - 12);
      report();
    },
    draw(S, c) {
      const { W, H } = S, k = px(S), step = Math.max(30, W / 21);
      night(c, 0, 0, W, H);
      for (let x = (W % step) / 2 + step / 2; x < W; x += step) for (let y = (H % step) / 2 + step / 2; y < H; y += step) {
        const g = total(x / k, (H / 2 - y) / k), v = Math.hypot(...g); if (v < 0.01) continue;
        const L = step * 0.8 * Math.sqrt(v / (v + 40)), ux = g[0] / v * L / 2, uy = -g[1] / v * L / 2;
        if ((two ? [A, B] : [A]).some(b => { const q = spot(S, b); return Math.hypot(q.x - x, q.y - y) < 20; })) continue;
        arrow(c, x - ux, y - uy, x + ux, y + uy, alpha(SKY.a, 0.3 + 0.5 * v / (v + 40)), { width: 1.8, head: 7 });
      }
      for (const b of two ? [A, B] : [A]) {
        const q = spot(S, b), r = b === B && b.m < 0.1 ? 7 : 13 * Math.cbrt(b.m);
        globe(c, b === B ? 'moon' : 'earth', q.x, q.y, r);
        skyLab(c, two ? b === A ? 'A' : B.m < 0.1 ? 'B (Luna)' : 'B' : 'Terra', q.x, q.y + r + 13);
      }
      const q = spot(S, probe), a = from(A, probe.x, probe.y), b = from(B, probe.x, probe.y), t = total(probe.x, probe.y);
      const z = Math.min(14, 95 / Math.max(Math.hypot(...a), two ? Math.hypot(...b) : 0));   // px per mm/s²
      const draw = (v, o) => arrow(c, q.x, q.y, q.x + v[0] * z, q.y - v[1] * z, o.col, o);
      if (two) { draw(a, { col: alpha(SKY.a, 0.75), width: 2.5, dash: [6, 5] }); draw(b, { col: alpha(SKY.a, 0.75), width: 2.5, dash: [6, 5] }); }
      draw(t, { col: SKY.a, width: 5 });
      handle(c, q.x, q.y, found && two ? 11 : 8); skyLab(c, 'sonda', q.x, q.y + 21);
    }
  });
  const show = on => { two = on; found = false; report(); sim.render(); };
  seg('[data-field]', b => {
    const kind = b.dataset.field;
    if (kind === 'moon') { Object.assign(A, { x: 65, y: 0 }); Object.assign(B, { x: 449.4, y: 0, m: 0.0123 }); }
    if (kind === 'two') { Object.assign(A, { x: 130, y: 0 }); Object.assign(B, { x: 390, y: 0, m: mass() }); }
    show(kind !== 'one'); visible('l-fieldm', kind === 'two');
  });
  show(false); visible('l-fieldm', false);
}

/* ---------- 10. A jump on other worlds ----------
   The same person (60 kg) leaves the ground with the same speed V0 = 2.8 m/s everywhere: height V0²/(2g), duration 2 V0/g.
   g = 9.8 m/s² · M / R², with mass and radius of the invented planet in units of those of the Earth. */
{
  const V0 = 2.8, m = 60, SQUAT = 0.35, ro = readout('ro-jump');
  const G = { earth: 9.8, moon: 1.62, mars: 3.73 }, NAMES = { earth: 'Terra', moon: 'Luna', mars: 'Marte', invented: 'pianeta inventato' };
  let world = 'earth', t = null, best = {}, sim = null;              // t = time since the start of the jump, squat included; null = standing
  const M = slider('r-jm', v => num(v, 1) + ' × Terra', () => change()), R = slider('r-jr', v => num(v, 1) + ' × Terra', () => change());
  const g = () => G[world] || 9.8 * M() / R() ** 2, top = () => V0 ** 2 / (2 * g()), long = () => 2 * V0 / g();
  function change() { t = null; delete best.invented; report(); sim.render(); }
  function report() {
    ro('g = ' + num(g(), 2) + ' m/s² · massa 60 kg, peso ' + whole(m * g()) + ' N' + (best[world] ? ' · altezza del salto ' + num(top(), 2) + ' m, durata ' + num(long(), 2) + ' s' : ''));
  }
  sim = Lab.create($('fig-jump'), {
    step(S, dt) {
      if (t === null) return;
      t += dt;
      if (t > SQUAT + long() + 0.4) { t = null; best[world] = top(); report(); }
    },
    draw(S, c) {
      const { W, H } = S, gy = H - 34, ppm = (gy - 16) / 6.6, x = W * 0.42, h = 1.7 * ppm, u = t === null ? -1 : t - SQUAT;   // u = time since leaving the ground
      if (world === 'earth') {
        Drawings.landscape(c, W, H, gy, 0, ppm, { ground: 'lawn' });
        Scenery.outdoors(c, W, gy, [['tree', 0.12, 0.22], ['house', 0.68, 0.17, { wide: true }]]);
      } else Drawings.planet(c, W, H, gy, world);
      const fly = u > 0 && u < long(), y = fly ? V0 * u - g() * u * u / 2 : 0;
      // ruler of the heights reached by the feet
      const xr = W - 96;
      path(c, [[xr, gy], [xr, gy - 6.2 * ppm]], C.ink, 2);
      for (let i = 0; i <= 6; i++) { path(c, [[xr - 6, gy - i * ppm], [xr, gy - i * ppm]], C.ink, 2); lab(c, i + ' m', xr - 10, gy - i * ppm - (i ? 0 : 8), 'right', C.ink, SMALL); }
      for (const w in best) { const yy = gy - best[w] * ppm; path(c, [[xr, yy], [xr + 10, yy]], Drawings.colours().hot, 4); lab(c, w === 'invented' ? 'inventato' : NAMES[w], xr + 14, yy, 'left', C.ink, SMALL); }
      // joints: squat before the jump and after landing, legs stretched in flight
      const stand = People.joints({ pose: 'standing' });
      const squat = { ...stand, hip: 0.4, lean: 0.45, hands: [{ x: -0.1, y: 0.42 }, { x: -0.12, y: 0.42 }] };
      const air = { ...stand, hands: [{ x: 0.2, y: 0.95 }, { x: 0.18, y: 0.93 }], feet: stand.feet.map((f, i) => ({ x: f.x - 0.03 * i, y: f.y, tilt: -0.45 })) };
      let pose = stand;
      if (t !== null) {
        if (u < 0) pose = t < SQUAT * 0.6 ? People.mixJoints(stand, squat, ease(t / SQUAT / 0.6)) : People.mixJoints(squat, air, ease((t / SQUAT - 0.6) / 0.4));
        else if (fly) pose = People.mixJoints(air, stand, ease((u / long() - 0.7) / 0.3));
        else { const q = (u - long()) / 0.4; pose = People.mixJoints(stand, squat, 0.6 * Math.sin(Math.PI * clamp(q, 0, 1))); }
      }
      c.fillStyle = 'rgba(0,0,0,.18)'; c.beginPath(); c.ellipse(x, gy + 3, 0.3 * ppm, 3.5, 0, 0, TAU); c.fill();
      People.draw(c, x, gy - y * ppm, h, { pose, head: 'pony', torso: 'hoodie', shirt: 'paint', skin: '#c48a62', shoe: 'tennis', shoes: 'hot' });
      const yw = gy - y * ppm - h * 0.55, full = m * g() * 0.11, most = gy + 28 - yw + y * ppm;   // weight, from about the centre of the body; most = room for its arrow
      arrow(c, x + 0.45 * ppm, yw, x + 0.45 * ppm, yw + Math.min(full, most), C.F, { width: 4.5 });
      lab(c, full > most ? 'peso (freccia accorciata)' : 'peso', x + 0.45 * ppm + 10, yw + 8, 'left', C.F);
      lab(c, world === 'invented' ? 'Pianeta inventato' : NAMES[world], 14, 20, 'left', C.ink, BIG);
    }
  });
  const show = () => { for (const id of ['l-jm', 'l-jr']) visible(id, world === 'invented'); };
  seg('[data-world]', b => { world = b.dataset.world; t = null; show(); report(); sim.render(); });
  $('b-jump').addEventListener('click', () => { if (t === null) t = 0; });
  show(); report();
}

/* ---------- 11. Putting a satellite into orbit ----------
   Circular orbits above the equator, seen from above the North Pole: v = √(GM/r), T = 2π r / v. One hour lasts one second.
   The antenna on the equator turns with the Earth (once every 23 h 56 min); it sees the satellite when this is above its horizon,
   that is when r cos(angle between them) > R. The slider is logarithmic: altitude = LOW · (HIGH/LOW)^s. */
{
  const DAY = 86164, LOW = 300, HIGH = 400000, STILL = 35786, HOUR = 3600, ro = readout('ro-sat');
  let sat = 90 * DEG, ant = 60 * DEG, view = 2;                      // angles of satellite and antenna; view = half height of the scene (Earth radii)
  // round values, with a stop on the geostationary altitude
  function altitude(s) {
    const h = LOW * (HIGH / LOW) ** s;
    if (Math.abs(h / STILL - 1) < 0.006) return STILL;
    const p = 10 ** (Math.floor(Math.log10(h)) - 1); return Math.round(h / p * 2) / 2 * p;
  }
  const h = slider('r-sat', s => whole(altitude(s)) + ' km', () => report());
  const r = () => EARTH.R + altitude(h()), v = () => Math.sqrt(EARTH.GM / r()), T = () => TAU * r() / v();
  const fixed = () => altitude(h()) === STILL;
  function report() {
    const t = T();
    ro('Velocità ' + num(v(), 2) + ' km/s · periodo ' + (t < 7200 ? num(t / 60, 0) + ' minuti' : t < 172800 ? num(t / 3600, 1) + ' ore' : num(t / 86400, 1) + ' giorni') + ' · g a quella quota ' + num(EARTH.GM / r() ** 2 * 1000, r() > 40000 ? 3 : 2) + ' m/s²' +
      (fixed() ? '. Trovata! Il satellite gira insieme alla Terra: è geostazionario.' : ''));
  }
  Lab.create($('fig-sat'), {
    step(S, dt) {
      sat += TAU * dt * HOUR / T(); ant += TAU * dt * HOUR / DAY;
      const goal = Math.max(1.6, r() / EARTH.R * 1.15); view *= (goal / view) ** Math.min(1, dt * 4);
    },
    draw(S, c) {
      const { W, H } = S, cx = W / 2, cy = H / 2, k = (Math.min(W, H) / 2 - 6) / view, RE = Math.max(k, 3), ro = r() / EARTH.R * k;
      night(c, 0, 0, W, H);
      c.strokeStyle = alpha(SKY.muted, 0.5); c.lineWidth = 1.2; c.setLineDash([5, 5]); c.beginPath(); c.arc(cx, cy, ro, 0, TAU); c.stroke(); c.setLineDash([]);
      const sees = r() * Math.cos(sat - ant) > EARTH.R, size = clamp(RE * 0.22, 9, 34);
      const x = cx + ro * Math.cos(sat), y = cy - ro * Math.sin(sat), ax = cx + RE * Math.cos(ant), ay = cy - RE * Math.sin(ant);
      if (sees) path(c, [[ax + size * Math.cos(ant), ay - size * Math.sin(ant)], [x, y]], alpha('#ffc44d', 0.75), 3);
      globe(c, 'earth', cx, cy, RE, ant);
      c.save(); c.translate(ax, ay); c.rotate(Math.PI / 2 - ant); Drawings.dish(c, 0, 0, size); if (sees) disc(c, 0, -size, 5, '#ffc44d'); c.restore();
      const kv = 6.5; arrow(c, x, y, x - v() * kv * Math.sin(sat), y - v() * kv * Math.cos(sat), SKY.v, { width: 4 });
      Drawings.satellite(c, x, y, clamp(RE * 0.09, 8, 12), Math.PI / 2 - sat);
      skyLab(c, 'vista da sopra il polo nord · un\'ora dura un secondo', 12, 18, 'left', SKY.muted);
      skyLab(c, sees ? 'l\'antenna riceve il satellite' : 'il satellite è sotto l\'orizzonte dell\'antenna', 12, H - 16, 'left', sees ? '#ffc44d' : SKY.muted);
    }
  });
  document.querySelectorAll('[data-sat]').forEach(b => b.addEventListener('click', () => setSlider('r-sat', Math.log(+b.dataset.sat / LOW) / Math.log(HIGH / LOW))));
  report();
}

/* ---------- 12. The gravitational well ----------
   A probe of 1 kg is launched vertically from the surface of the Earth, without air. K = v²/2, U = −GM/r (km²/s² = MJ).
   Scene and graph share the horizontal axis (distance from the centre), so the probe is always above its point on the curve.
   It stops where U = E, at r = −GM/E; if E ≥ 0 there is no such point.
   Near the ground (first 100 km) the graph shows the change of U from the surface and, dashed, the straight line g h. */
{
  const { GM, R } = EARTH, G0 = GM / R ** 2, FAR = 12, UP = 100, ro = readout('ro-well');   // G0 in km/s²; FAR = radii shown; UP = km shown near the ground
  let near = false, body = null, moving = false, high = 0, sim = null;   // body = {x, y, vx, vy}, moving along y; high = greatest altitude (km)
  const v = slider('r-well', x => num(x, near ? 2 : 1) + ' km/s', () => { ready(); sim.render(); });
  function ready() { body = { x: 0, y: R, vx: 0, vy: v() }; moving = false; high = 0; report(); }
  const E = () => v() ** 2 / 2 - GM / R, K = () => Math.max(0, E() + GM / body.y);   // K from the conservation of energy
  function report() {
    const e = E(), hmax = e < 0 ? -GM / e - R : Infinity, U = -GM / body.y;
    if (!moving && high === 0) return ro('Energia totale ' + num(e, 1) + ' MJ: ' + (e < 0 ? 'negativa. A che distanza si fermerà la sonda?' : 'non negativa. La sonda si fermerà?'));
    const s = near ? 'K = ' + num(K(), 3) + ' MJ · U è aumentata di ' + num(U + GM / R, 3) + ' MJ, m g h vale ' + num(G0 * (body.y - R), 3) + ' MJ' : 'K = ' + num(K(), 1) + ' MJ · U = ' + num(U, 1) + ' MJ · E = ' + num(e, 1) + ' MJ';
    if (body.y > FAR * R) return ro(s + '. ' + (e < 0 ? 'La sonda esce dal grafico, ma si fermerà a ' + whole(hmax) + ' km di quota e tornerà indietro.' : 'La sonda non si fermerà mai.'));
    ro(s + (moving ? '' : '. Quota massima raggiunta: ' + whole(high) + ' km.'));
  }
  sim = Lab.create($('fig-well'), {
    step(S, dt) {
      if (!moving) return;
      fly(body, GM, dt * (near ? 60 : 0.5 * Math.sqrt(body.y ** 3 / GM)));
      high = Math.max(high, body.y - R);
      if (body.y <= R) { body.y = R; body.vy = 0; moving = false; high = -GM / E() - R; }
      if (body.y > FAR * R) moving = false;
      report();
    },
    draw(S, c) {
      const { W, H } = S, hs = 96, x0 = 54, w = W - x0 - 18, y0 = hs + 36, h = H - y0 - 46, e = E(), KD = Drawings.colours();
      const X = r => near ? x0 + (r - R) / UP * w : x0 + r / R / FAR * w, y = hs / 2 + 4, px = X(body.y);
      within(c, 0, 0, W, hs, () => {
        night(c, 0, 0, W, hs);
        if (near) { c.fillStyle = KD.meadow; c.fillRect(0, 0, x0, hs); } else globe(c, 'earth', X(0), y, w / FAR);
        const V = body.vy ? Math.sign(body.vy) * Math.sqrt(2 * K()) : 0;
        c.save(); c.translate(px + 2, y); Drawings.satellite(c, 0, 0, 7, Math.PI / 2); c.restore();
        if (Math.abs(V) > 0.02) arrow(c, px + 8 * Math.sign(V), y, px + 8 * Math.sign(V) + V * (near ? 45 : 7), y, SKY.v, { width: 3.5 });
        skyLab(c, near ? 'suolo' : 'Terra', near ? x0 / 2 : X(0), hs - 12);
      });
      const g = Graphs.axes(c, x0, y0, w, h, near ? { xmax: UP, ymin: 0, ymax: 1, xl: 'altezza dal suolo (km)', yl: 'energia (MJ), U = 0 al suolo' } : { xmax: FAR, ymin: -70, ymax: 40, xl: 'distanza dal centro (raggi terrestri)', yl: 'energia (MJ)', xs: 1, ys: 20 });
      const q = near ? body.y - R : body.y / R, up = near ? GM / R : 0;   // abscissa of the probe; shift of the zero of U
      const U = x => up - GM / (near ? R + x : x * R);
      if (near) g.fn(x => G0 * x, 0, UP, C.muted, { w: 2, dash: [6, 5] });
      g.fn(U, near ? 0 : 1, near ? UP : FAR, tint.U, { w: 3.5 });
      g.line([[near ? 0 : 1, e + up], [near ? UP : FAR, e + up]], C.ink, { w: 2.5 });
      // energies at the probe: from the curve U to the line E there is K
      const xp = g.X(q); if (q <= (near ? UP : FAR)) {
        c.fillStyle = tint.K; c.fillRect(xp - 4, g.Y(e + up), 8, Math.max(0, g.Y(U(q)) - g.Y(e + up)));
        disc(c, xp, g.Y(U(q)), 5.5, tint.U);
        if (K() > (near ? 0.08 : 7)) lab(c, 'K', xp + 13, (g.Y(U(q)) + g.Y(e + up)) / 2, 'center', C.ink);
      }
      lab(c, 'E', g.X(near ? UP : FAR) - 12, g.Y(e + up) - 11, 'center', C.ink, BIG);
      const xu = near ? 50 : 7.5; lab(c, 'U', g.X(xu), g.Y(U(xu)) + 15, 'center', C.ink, BIG);
      if (near) lab(c, 'm g h', g.X(87), g.Y(G0 * 87) - 12, 'right', C.muted);
    }
  });
  $('b-well').addEventListener('click', () => { ready(); moving = true; });
  $('c-well').addEventListener('change', ev => {
    near = ev.target.checked; const el = $('r-well');
    if (near) { el.min = 0.2; el.max = 1.3; el.step = 0.05; setSlider('r-well', 1.2); } else { el.min = 1; el.max = 14; el.step = 0.1; setSlider('r-well', 9); }
  });
  ready();
}
}
