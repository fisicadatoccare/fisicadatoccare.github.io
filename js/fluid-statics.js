/* Simulations of the chapter "La statica dei fluidi" (fluid statics).
   Each { } block is an independent simulation, bound to a <div class="fig"> in fluidostatica.html.
   Shared conventions (the same as in the other chapters):
   - physical quantities are in SI units (m, kg, N, Pa); conversion to pixels happens only when drawing,
     with a scale ppm (pixels per metre) chosen in each figure;
   - on screen y grows downwards; depths h are measured from the free surface downwards;
   - st holds the state of the simulation, step() advances it by dt seconds, draw() draws it;
   - containers and liquids are drawn with Drawings.tank and Drawings.liquid (js/drawings.js), people with People;
   - force arrows are red and have a scale k (pixels per newton, or per pascal) chosen in each figure;
   - unless stated otherwise, the pressures drawn are the hydrostatic ones ρ g h, i.e. on top of
     the air pressure p0, which acts the same way on all sides and cancels out in the balances.
   g = 9.8 m/s², water ρ = 1000 kg/m³, p0 = 101 300 Pa throughout the chapter. */
{
const $ = id => document.getElementById(id);
const { C, arrow, text, alpha, num } = Lab;
const UIF = '600 13px "Atkinson Hyperlegible Next", system-ui, sans-serif';
const BIG = '600 20px "Atkinson Hyperlegible Next", system-ui, sans-serif';
const g = 9.8, RHO_W = 1000, P0 = 101300;

// Group of exclusive buttons (only one pressed): updates aria-pressed and calls on(button)
function seg(btns, on) {
  btns.forEach(b => b.addEventListener('click', () => {
    btns.forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
    on(b);
  }));
}

// Descriptive label in grey (or in colour col), with a halo in the background colour
const lab = (c, s, x, y, align = 'left', col = C.muted) => text(c, s, x, y, { align, color: col, font: UIF });

// Pressure in kPa with 2 decimals below 10 kPa and 1 decimal above
const kPa = p => num(p / 1000, Math.abs(p) < 10000 ? 2 : 1) + ' kPa';

// Vertical depth ruler on edge x, from the surface ys down to hmax metres:
// ticks every tick metres, labels every labelEvery ticks; side = −1 writes on the left, +1 on the right
function ruler(c, x, ys, ppm, hmax, tick, labelEvery, fmt, side = -1) {
  c.strokeStyle = C.muted; c.lineWidth = 1.5;
  c.beginPath(); c.moveTo(x, ys); c.lineTo(x, ys + hmax * ppm); c.stroke();
  const n = Math.round(hmax / tick);
  for (let i = 0; i <= n; i++) {
    const y = ys + i * tick * ppm, l = i % labelEvery === 0 ? 10 : 5;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + side * l, y); c.stroke();
    if (i % labelEvery === 0) lab(c, fmt(i * tick), x + side * 14, y, side < 0 ? 'right' : 'left');
  }
}

// Water force on a surface, as an arrow reaching the point (x, y) from the direction (nx, ny)
// (unit vector pointing out of the body, towards the water): the arrow starts at distance L and points towards the body
function thrust(c, x, y, nx, ny, L, col = C.F, w = 2.5) {
  if (L < 1.5) return;
  arrow(c, x + nx * L, y + ny * L, x, y, col, { width: w });
}

/* ---------- S1. The hydrostatic paradox (at the top of the page) ----------
   Three axially symmetric containers, 30 cm tall, with a bottom of radius 5 cm. The profile r(y) gives the radius
   at height y above the bottom (m): cylinder; funnel widening upwards (r = 5 cm + 0.25 y); bottle wide
   at the bottom, narrowing from 10 to 16 cm down to a 1.5 cm neck. The volume of water up to height h is
   the integral of π r² dy, computed in 0.5 mm steps. The hydrostatic pressure on the bottom is ρ g h for all three,
   and the force on the bottom is ρ g h · π (5 cm)². */
{
  const R0 = 0.05, HV = 0.30;
  const SHAPES = [
    { name: 'cilindro', r: () => R0 },
    { name: 'imbuto', r: y => R0 + 0.25 * y },
    { name: 'bottiglia', r: y => y < 0.10 ? R0 : y < 0.16 ? R0 + (0.015 - R0) * (y - 0.10) / 0.06 : 0.015 }
  ];
  const volume = (f, h) => { let v = 0; for (let y = 0; y < h; y += 0.0005) v += Math.PI * f.r(y + 0.00025) ** 2 * 0.0005; return v; };
  let showGauges = false;
  const ro = $('ro-paradox');
  const level = Lab.range('r-par', v => num(v, 1) + ' cm');
  function report() {
    const h = level() / 100, p = RHO_W * g * h, F = p * Math.PI * R0 * R0;
    const m = SHAPES.map(f => num(RHO_W * volume(f, h), 2) + ' kg');
    let s = 'Acqua: ' + m[0] + ' nel cilindro, ' + m[1] + ' nell\'imbuto, ' + m[2] + ' nella bottiglia.';
    if (showGauges) s += ' Pressione sul fondo: ' + kPa(p) + ' in tutti e tre, e quindi forza sul fondo di ' + num(F, 1) + ' N in tutti e tre.';
    ro.textContent = s;
  }
  const sim = Lab.create($('fig-paradox'), {
    draw(S, c) {
      const { W, H } = S, KD = Drawings.colours();
      const yb = H - 58;                                                     // height of the bottom of the containers
      const gr = W < 600 ? 15 : 24;                                           // radius of the pressure gauges (smaller on phones)
      const ppm = Math.min((yb - 22) / HV, (W / 3 - 2 * gr - 24) / (2 * 0.125)); // the funnel (25 cm at the top) and the gauge fit in their third
      const h = level() / 100, p = RHO_W * g * h;
      SHAPES.forEach((f, i) => {
        const cx = W * (2 * i + 1) / 6 - gr - 4;
        // outline of the container: left side from top to bottom, then right side from bottom to top
        const pts = [];
        for (let i = 60; i >= 0; i--) pts.push([cx - f.r(i * HV / 60) * ppm, yb - i * HV / 60 * ppm]);
        for (let i = 0; i <= 60; i++) pts.push([cx + f.r(i * HV / 60) * ppm, yb - i * HV / 60 * ppm]);
        const trace = () => pts.forEach(([x, y], k) => k ? c.lineTo(x, y) : c.moveTo(x, y));
        c.save(); c.globalAlpha = 0.3; c.fillStyle = KD.glass; c.beginPath(); trace(); c.fill(); c.restore();
        if (h > 0) Drawings.liquid(c, trace, yb - h * ppm);
        c.strokeStyle = KD.metal; c.lineWidth = 5; c.lineJoin = 'round';
        c.beginPath(); trace(); c.stroke();
        // pressure gauge to the right of the bottom, connected by a small tube
        const gx = cx + R0 * ppm + gr + 14, gy = yb + 2;
        c.strokeStyle = KD.metal; c.lineWidth = 5; c.beginPath(); c.moveTo(cx + R0 * ppm, yb - 3); c.lineTo(gx - 20, yb - 3); c.stroke();
        Drawings.gauge(c, gx, gy, gr, showGauges ? p / 3000 : 0, showGauges ? num(p / 1000, 2) : '?');
        lab(c, f.name, cx, yb + 20, 'center', C.ink);
        lab(c, num(RHO_W * volume(f, h), 2) + (W < 600 ? ' kg' : ' kg d\'acqua'), cx, yb + 38, 'center');
      });
      // dashed line at the water height, shared by the three containers
      if (h > 0) {
        c.strokeStyle = alpha(C.muted, 0.7); c.lineWidth = 1; c.setLineDash([5, 5]);
        c.beginPath(); c.moveTo(10, yb - h * ppm); c.lineTo(W - 10, yb - h * ppm); c.stroke(); c.setLineDash([]);
      }
      if (showGauges) lab(c, 'pressione in kPa', W - 12, 14, 'right');
    }
  });
  $('r-par').addEventListener('input', () => { report(); sim.render(); });
  $('b-par').addEventListener('click', e => {
    showGauges = !showGauges;
    e.target.textContent = showGauges ? 'Nascondi i manometri' : 'Mostra i manometri';
    report(); sim.render();
  });
  report();
}

/* ---------- S2. A person on fresh snow ----------
   The weight P = m g is spread over the support area A (two feet): p = P / A.
   Indicative areas: shoes 0.05 m², snowshoes 0.40 m², skis 0.32 m²; support length seen from the side
   (for the drawing): 0.28 m, 0.60 m, 1.70 m.
   Snow model, very simplified: it sinks by d = p / K, with K = 45 kPa/m, up to a maximum of 40 cm.
   The drawn depth chases the equilibrium one with a lag of about 0.3 s.
   The arrows under the feet are the force on equal strips of the support surface: their length
   is proportional to the pressure (2.5 px per kPa), their number to the support length. */
{
  const SUPPORTS = [
    { name: 'le scarpe', A: 0.05, L: 0.28 },
    { name: 'le ciaspole', A: 0.40, L: 0.60 },
    { name: 'gli sci', A: 0.32, L: 1.70 }
  ];
  const K = 45000, DMAX = 0.40;
  let support = SUPPORTS[0], d = 0, roT = 0;
  const ro = $('ro-snow');
  const mass = Lab.range('r-snow', v => num(v, 0) + ' kg');
  const target = () => Math.min(DMAX, mass() * g / support.A / K);
  function report() {
    const P = mass() * g, p = P / support.A;
    ro.textContent = 'Con ' + support.name + ': peso ' + num(P, 0) + ' N · area d\'appoggio ' + num(support.A, 2).replace(/0$/, '') + ' m² · pressione ' + kPa(p) + ' · affonda di circa ' + num(d * 100, 0) + ' cm';
  }
  const sim = Lab.create($('fig-snow'), {
    step(S, dt) {
      d += (target() - d) * Math.min(1, dt * 4);
      roT += dt; if (roT > 0.1) { roT = 0; report(); }
    },
    draw(S, c) {
      const { W, H } = S, KD = Drawings.colours();
      const ppm = Math.min((H - 30) / 2.6, W / 4.2), ys = H - 0.75 * ppm;   // ys = snow surface
      const xp = W * 0.42, yf = ys + d * ppm;                                 // xp = feet of the person
      const hp = 1.72 * ppm;
      const o = { pose: 'standing', head: 'curly', torso: 'hoodie', shirt: 'fabric', trousers: 'fabric2', skin: '#c58c68', shoe: 'tennis' };
      // landscape; behind the snow in front, the farther snow slightly darker
      Drawings.landscape(c, W, H, ys, 0, 80, { ground: 'ice' });
      Scenery.outdoors(c, W, ys, [['fir', 0.07, 0.3, { snow: true }], ['fir', 0.87, 0.24, { snow: true }], ['fir', 0.94, 0.32, { snow: true }]]);
      c.fillStyle = KD.light; c.fillRect(0, ys - 14, W, H);
      c.fillStyle = alpha(C.obj, 0.12); c.fillRect(0, ys - 14, W, 14);
      People.draw(c, xp, yf - (support === SUPPORTS[0] ? 0 : 5), hp, o);
      // snowshoes or skis under the shoes, centred under the sole of the foot
      const xc = xp + 0.04 * ppm, Lp = support.L * ppm;
      if (support === SUPPORTS[1]) {
        c.fillStyle = KD.rubber; c.beginPath(); Drawings.rr(c, xc - Lp / 2, yf - 5, Lp, 5, 2.5); c.fill();
        c.fillStyle = KD.paint; c.fillRect(xc - Lp / 2 + 6, yf - 5, Lp - 12, 2);
      } else if (support === SUPPORTS[2]) {
        c.fillStyle = KD.paint; c.beginPath(); Drawings.rr(c, xc - Lp / 2, yf - 5, Lp, 5, 2.5); c.fill();
        c.beginPath(); c.moveTo(xc + Lp / 2 - 4, yf - 5); c.quadraticCurveTo(xc + Lp / 2 + 10, yf - 6, xc + Lp / 2 + 14, yf - 16);
        c.lineTo(xc + Lp / 2 + 10, yf - 17); c.quadraticCurveTo(xc + Lp / 2 + 6, yf - 9, xc + Lp / 2 - 4, yf - 1); c.fill();  // raised tip
      }
      // the snow in front, slightly transparent: the sunken part shows through
      c.save(); c.globalAlpha = 0.88; c.fillStyle = KD.light;
      const snow = () => { c.beginPath(); c.moveTo(0, ys);
      if (d > 0.005) {                                                        // the hollow left by the support
        c.lineTo(xc - Lp / 2 - 8, ys); c.quadraticCurveTo(xc - Lp / 2, ys, xc - Lp / 2, yf);
        c.lineTo(xc + Lp / 2, yf); c.quadraticCurveTo(xc + Lp / 2, ys, xc + Lp / 2 + 8, ys);
      }
      c.lineTo(W, ys); c.lineTo(W, H); c.lineTo(0, H); c.closePath(); };
      snow(); c.fill();
      c.globalAlpha = 0.3; c.fillStyle = KD.glass; snow(); c.fill();                // a light blue film, so the snow stands out from the page
      c.globalAlpha = 1; c.strokeStyle = alpha(C.obj, 0.35); c.lineWidth = 1.5; snow(); c.stroke(); c.restore();
      lab(c, 'neve fresca', 12, ys + 18);
      // forces on the strips of the support surface, every 14 px or so
      const p = mass() * g / support.A, L = p / 1000 * 2.5, n = Math.max(2, Math.round(Lp / 14));
      for (let i = 0; i < n; i++) {
        const x = xc - Lp / 2 + (i + 0.5) * Lp / n;
        arrow(c, x, yf, x, yf + L, C.F, { width: 2, head: Math.min(9, 3 + L * 0.4) });
      }
      // total weight, from the centre of gravity (about half height)
      const P = mass() * g, kP = 0.12;
      arrow(c, xp - 0.13 * ppm, yf - hp * 0.55, xp - 0.13 * ppm, yf - hp * 0.55 + P * kP, C.F, { width: 4, label: ['P'], ldist: 14 });
      lab(c, 'stessa forza totale,', W - 12, 22, 'right', C.ink);
      lab(c, 'area ' + num(support.A, 2).replace(/0$/, '') + ' m²', W - 12, 40, 'right');
      lab(c, 'pressione ' + kPa(p), W - 12, 58, 'right', C.F);
    }
  });
  $('r-snow').addEventListener('input', () => sim.play());
  seg([...document.querySelectorAll('[data-support]')], b => { support = SUPPORTS[+b.dataset.support]; report(); sim.play(); });
  report();
}

/* ---------- S3. The probe in the tank ----------
   A water tank 60 cm deep. The probe is a small box with a membrane of area A = 10 cm² = 0.001 m²;
   its position is dragged, the orientation of the membrane is chosen with the slider (0° = membrane facing right,
   90° = facing up, angles anticlockwise).
   Hydrostatic pressure at depth h: p = ρ g h; force on the membrane F = p A, perpendicular to it and directed
   towards the probe. Arrow scale: 12 px per kPa. The gauge has a full scale of 6 kPa. */
{
  const DEPTH = 0.60, AREA = 0.001;
  const st = { x: 0.5, h: 0.30 };                    // x = horizontal position as a fraction of the tank; h = depth (m)
  const ro = $('ro-probe');
  let allDirections = false;
  const ang = Lab.range('r-probe', v => num(v, 0) + '°');
  function report() {
    const p = RHO_W * g * st.h;
    ro.textContent = 'Profondità ' + num(st.h * 100, 0) + ' cm · pressione idrostatica ρgh = ' + kPa(p) + ' · forza sulla membrana ' + num(p * AREA, 2) + ' N';
  }
  let G = null;                                      // geometry of the last drawing (for dragging)
  const sim = Lab.create($('fig-probe'), {
    draw(S, c) {
      const { W, H } = S, KD = Drawings.colours();
      const yb = H - 24, ppm = (yb - 40) / 0.7, ys = yb - DEPTH * ppm;      // ys = water surface
      const x0 = Math.max(66, W * 0.08), x1 = Math.min(W * 0.66, x0 + 1.4 * ppm);
      G = { x0, x1, ys, yb, ppm };
      Drawings.tank(c, x0, yb - 0.7 * ppm, x1, yb, ys);
      ruler(c, x0 - 10, ys, ppm, DEPTH, 0.05, 2, v => num(v * 100, 0) + ' cm');
      const px = x0 + 22 + st.x * (x1 - x0 - 44), py = ys + st.h * ppm;
      const p = RHO_W * g * st.h, L = p / 1000 * 12;
      // pressure gauge and the tube linking it to the probe, running over the rim of the tank
      const gx = Math.min(W - 52, x1 + (W - x1) / 2), gy = Math.max(70, ys - 10), gr = Math.min(46, (W - x1) / 2 - 8);
      c.strokeStyle = KD.rubber; c.lineWidth = 4; c.lineCap = 'round';
      const a = ang() * Math.PI / 180, nx = Math.cos(a), ny = -Math.sin(a);  // normal of the membrane (outwards)
      const tx = px - nx * 14, ty = py - ny * 14;                            // tube attachment, at the back of the probe
      c.beginPath(); c.moveTo(tx, ty); c.bezierCurveTo(tx - nx * 30, ty - ny * 30, px, ys - 70, (px + gx) / 2, ys - 60);
      c.quadraticCurveTo(gx, ys - 60, gx, gy + gr); c.stroke();
      Drawings.gauge(c, gx, gy, gr, p / 6000, num(p / 1000, 2) + ' kPa');
      // forces in all directions, around the probe (faded)
      if (allDirections) for (let i = 0; i < 12; i++) {
        const t = i * Math.PI / 6, ux = Math.cos(t), uy = Math.sin(t);
        thrust(c, px + ux * 24, py + uy * 24, ux, uy, L, alpha(C.F, 0.4), 2);
      }
      // probe: grey body and coloured membrane on the side the normal points to
      c.save(); c.translate(px, py); c.rotate(-a);
      c.fillStyle = KD.metal; c.beginPath(); Drawings.rr(c, -14, -15, 22, 30, 4); c.fill();
      c.fillStyle = KD.paint; c.beginPath(); Drawings.rr(c, 6, -15, 6, 30, 3); c.fill();
      c.restore();
      // film of water over the probe: it shows that it is submerged
      Drawings.liquid(c, () => c.rect(x0, ys, x1 - x0, yb - ys), ys, 'water', 0.25);
      thrust(c, px + nx * 13, py + ny * 13, nx, ny, L, C.F, 3.5);
      if (L > 12) Lab.vlabel(c, 'F', px + nx * (L + 26), py + ny * (L + 26), C.F);
      lab(c, 'trascina la sonda', x0 + 8, ys - 14);
    },
    down(S, q) {
      if (!G) return false;
      const px = G.x0 + 22 + st.x * (G.x1 - G.x0 - 44), py = G.ys + st.h * G.ppm;
      if (Math.hypot(q.x - px, q.y - py) > 36) return false;
      this.move(S, q);
    },
    move(S, q) {
      st.x = Math.max(0, Math.min(1, (q.x - G.x0 - 22) / (G.x1 - G.x0 - 44)));
      st.h = Math.max(0.02, Math.min(DEPTH - 0.03, (q.y - G.ys) / G.ppm));
      report();
    },
    hover(S, q) { return G && Math.hypot(q.x - (G.x0 + 22 + st.x * (G.x1 - G.x0 - 44)), q.y - (G.ys + st.h * G.ppm)) < 36; }
  });
  $('r-probe').addEventListener('input', () => sim.render());
  $('c-probe').addEventListener('change', e => { allDirections = e.target.checked; sim.render(); });
  report();
}

/* ---------- S4. The hydraulic lift (press) ----------
   Two connected cylinders, full of oil: large area A2 = 0.05 m², small area A1 = A2 / r, with r chosen by the slider.
   The car has a mass of 1000 kg: to hold it, the pressure p = m g / A2 (196 kPa) is needed under the large piston,
   and so on the small piston the force F1 = p A1 = m g / r.
   The small piston is dragged (maximum stroke 0.20 m). A valve lets the oil through only towards the large cylinder:
   when the small piston goes down by Δs, the car rises by Δs / r (same oil volume: A1 Δs = A2 Δz);
   when it goes back up, oil comes from the reservoir and the car stays still. When released, the small piston rises at 0.6 m/s.
   The «Riabbassa l'auto» (lower the car) button opens the release valve. Drawing: same ppm scale for both cylinders,
   but the car is not to scale (it would be too large). */
{
  const A2 = 0.05, M = 1000, STROKE = 0.20, ZMAX = 0.30;
  const st = { s: 0, z: 0, held: false, auto: 0 };   // s = descent of the small piston, z = rise of the car (m)
  const ro = $('ro-press');
  const ratio = Lab.range('r-press', v => num(v, 0));
  function report() {
    const r = ratio(), p = M * g / A2, F1 = M * g / r;
    ro.textContent = 'Pressione nell\'olio ' + kPa(p) + ' · forza sul pistone piccolo ' + num(F1, 0) + ' N, sul grande ' + num(M * g, 0) + ' N · auto sollevata di ' + num(st.z * 1000, 1) + ' mm';
  }
  // move the small piston to descent s: if it goes down, the pushed oil lifts the car
  function setStroke(s) {
    s = Math.max(0, Math.min(STROKE, s));
    if (s > st.s) st.z = Math.min(ZMAX, st.z + (s - st.s) / ratio());
    st.s = s;
  }
  let G = null, roT = 0;
  const sim = Lab.create($('fig-press'), {
    step(S, dt) {
      if (st.auto > 0) {                               // automatic pumping: 0.4 s down, 0.3 s up
        st.auto -= dt;
        const t = (10 * 0.7 - st.auto) % 0.7;
        setStroke(t < 0.4 ? STROKE * t / 0.4 : STROKE * (1 - (t - 0.4) / 0.3));
        if (st.auto <= 0) st.auto = 0;
      } else if (!st.held && st.s > 0) st.s = Math.max(0, st.s - 0.6 * dt);
      roT += dt; if (roT > 0.1) { roT = 0; report(); }
    },
    draw(S, c) {
      const { W, H } = S, KD = Drawings.colours(), r = ratio();
      const yf = H - 22, yp = yf - 26;                                     // floor and connecting pipe
      const ppm = (yp - 150) / 0.9;                                        // cylinders 0.5 m tall, with 0.4 m of room for the car above
      const wB = Math.min(W * 0.3, 190), wS = Math.max(8, wB / Math.sqrt(r)); // widths proportional to the square root of the areas
      const xS = Math.max(W * 0.2, 96), xB = W * 0.6, ytop = yp - 0.5 * ppm;
      Drawings.room(c, W, H, yf);
      Scenery.indoors(c, W, yf, [['wallClock', 0.37, 0.13, { up: 0.78 }]]);
      // reservoir to the left of the small cylinder
      const xr = xS - wS / 2 - 70;
      Drawings.tank(c, xr, yp - 60, xr + 44, yp, yp - 40, 'oil', 4);
      // insides: pipe at the bottom, small cylinder, large cylinder
      const inner = () => { c.rect(xr + 44, yp - 12, xB - xr - 44, 12); c.rect(xS - wS / 2, ytop, wS, yp - ytop); c.rect(xB - wB / 2, ytop, wB, yp - ytop); };
      c.save(); c.globalAlpha = 0.3; c.fillStyle = KD.glass; c.beginPath(); inner(); c.fill(); c.restore();
      const yS = ytop + 0.1 * ppm + st.s * ppm;                            // lower face of the small piston
      const yB = yp - 0.15 * ppm - st.z * ppm;                              // lower face of the large piston
      Drawings.liquid(c, () => c.rect(xr + 44, yp - 12, xB - xr - 44, 12), yp - 12, 'oil');
      Drawings.liquid(c, () => c.rect(xS - wS / 2, ytop, wS, yp - ytop), yS, 'oil');
      Drawings.liquid(c, () => c.rect(xB - wB / 2, ytop, wB, yp - ytop), yB, 'oil');
      // base and walls
      c.fillStyle = KD.wall; c.fillRect(xr - 6, yp + 5, xB + wB / 2 - xr + 12, yf - yp - 5);
      c.fillStyle = KD.metal;
      for (const [x, w] of [[xS, wS], [xB, wB]]) { c.fillRect(x - w / 2 - 5, ytop, 5, yp - ytop + 5); c.fillRect(x + w / 2, ytop, 5, yp - ytop + 5); }
      c.fillRect(xr + 44, yp, xB + wB / 2 - xr - 44, 5); c.fillRect(xr + 44, yp - 17, xS - wS / 2 - xr - 49, 5); c.fillRect(xS + wS / 2, yp - 17, xB - wB / 2 - xS - wS / 2, 5);
      c.fillStyle = alpha(C.obj, 0.5); c.fillRect(xr + 44 + 8, yp - 12, 4, 12);   // valve
      // small piston, rod and handle
      c.fillStyle = KD.rubber; c.fillRect(xS - wS / 2, yS - 12, wS, 12);
      c.fillStyle = KD.metal; c.fillRect(xS - 3, yS - 0.32 * ppm, 6, 0.32 * ppm - 12);
      const yh = yS - 0.32 * ppm;                                          // handle
      c.fillStyle = KD.rubber; c.beginPath(); Drawings.rr(c, xS - 26, yh - 10, 52, 12, 5); c.fill();
      // large piston, rod and platform
      c.fillStyle = KD.rubber; c.fillRect(xB - wB / 2, yB - 18, wB, 18);
      const ypl = yB - 0.4 * ppm;                                          // platform
      c.fillStyle = KD.metal; c.fillRect(xB - 10, ypl, 20, yB - 18 - ypl); c.fillRect(xB - wB / 2 - 20, ypl - 8, wB + 40, 8);
      auto(c, xB, ypl - 8, Math.min(W * 0.36, 230));
      // the hand pushes the handle from above, with the sleeve
      const u = 300 / 430;
      c.fillStyle = KD.fabric; c.fillRect(xS - 10 * u * 1.6, 0, 20 * u * 1.6, Math.max(0, yh - 10 - 22));
      People.drawHand(c, xS, yh - 10 - 22, Math.PI / 2, 300, '#a66a4a');
      // forces: F1 on the handle (downwards) and F2 on the large piston (upwards), same scale
      const k = 150 / (M * g), F1 = M * g / r;
      arrow(c, xS + 34, yh - 4, xS + 34, yh - 4 + F1 * k, C.F, { width: 3.5 });
      arrow(c, xB + wB / 2 + 22, yB, xB + wB / 2 + 22, yB - M * g * k, C.F, { width: 4 });
      Lab.vlabel(c, 'F', xS + 48, yh - 4, C.F, '1'); if (W >= 600) lab(c, '= ' + num(F1, 0) + ' N', xS + 60, yh - 2, 'left', C.F);
      if (W - xB - wB / 2 > 130) { Lab.vlabel(c, 'F', xB + wB / 2 + 38, yB - M * g * k / 2, C.F, '2'); lab(c, '= ' + num(M * g, 0) + ' N', xB + wB / 2 + 50, yB - M * g * k / 2 + 2, 'left', C.F); }
      else Lab.vlabel(c, 'F', xB + wB / 2 + 38, yB - M * g * k / 2, C.F, '2');      // narrow screen: name only
      lab(c, 'serbatoio', xr + 22, yp - 74, 'center');
      lab(c, 'olio', xB, yp - 0.07 * ppm, 'center', C.ink);
      G = { xS, yh, ppm };
    },
    // dragging the handle: the descent follows the vertical movement of the pointer from where it was grabbed
    down(S, q) {
      if (!G || Math.abs(q.x - G.xS) > 50 || Math.abs(q.y - G.yh) > 50 || st.auto > 0) return false;
      st.held = true; st.y0 = q.y; st.s0 = st.s;
    },
    move(S, q) { setStroke(st.s0 + (q.y - st.y0) / G.ppm); if (st.s === 0) { st.y0 = q.y; st.s0 = 0; } report(); },
    up() { st.held = false; sim.play(); },
    hover(S, q) { return G && Math.abs(q.x - G.xS) < 50 && Math.abs(q.y - G.yh) < 50; }
  });
  // Car seen from the side, wheels resting at (x, y), L long (not to scale)
  function auto(c, x, y, L) {
    const KD = Drawings.colours(), h = 0.36 * L, r = 0.11 * L;
    c.fillStyle = KD.fabric;
    c.beginPath(); Drawings.rr(c, x - L / 2, y - r - 0.5 * h, L, 0.5 * h, 0.1 * h); c.fill();               // body
    c.beginPath(); c.moveTo(x - 0.3 * L, y - r - 0.5 * h + 1); c.lineTo(x - 0.2 * L, y - r - h); c.lineTo(x + 0.15 * L, y - r - h);
    c.lineTo(x + 0.3 * L, y - r - 0.5 * h + 1); c.closePath(); c.fill();                                       // cabin
    c.save(); c.globalAlpha = 0.8; c.fillStyle = KD.glass;
    c.beginPath(); c.moveTo(x - 0.25 * L, y - r - 0.52 * h); c.lineTo(x - 0.18 * L, y - r - 0.92 * h); c.lineTo(x - 0.03 * L, y - r - 0.92 * h); c.lineTo(x - 0.03 * L, y - r - 0.52 * h); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(x + 0.01 * L, y - r - 0.52 * h); c.lineTo(x + 0.01 * L, y - r - 0.92 * h); c.lineTo(x + 0.13 * L, y - r - 0.92 * h); c.lineTo(x + 0.25 * L, y - r - 0.52 * h); c.closePath(); c.fill();
    c.restore();
    c.fillStyle = KD.light; c.beginPath(); c.arc(x + L / 2 - 6, y - r - 0.32 * h, 4, 0, 7); c.fill();       // headlight
    Drawings.wheel(c, x - 0.3 * L, y - r, r); Drawings.wheel(c, x + 0.3 * L, y - r, r);
  }
  $('r-press').addEventListener('input', () => { st.z = 0; st.s = 0; st.auto = 0; report(); sim.render(); });
  $('b-press').addEventListener('click', () => { st.z = 0; st.s = 0; st.auto = 0; report(); sim.render(); });
  $('b-pump').addEventListener('click', () => { if (!st.held) { st.auto = 10 * 0.7; st.s = 0; sim.play(); } });
  report();
}

/* ---------- S5. The water column in equilibrium ----------
   A tank 1 m deep. The imaginary column has a square base of area A = 0.010 m² and goes from depth h1
   (upper base) to depth h2 (lower base); both bases can be dragged.
   Vertical forces on the column (without the p0·A part, the same above and below):
   F1 = ρ g h1 A downwards, weight P = ρ g (h2 − h1) A downwards, F2 = ρ g h2 A upwards.
   The diagram on the right lines them up: F1 and P one after the other, F2 beside them, as long as their sum.
   Scale: 2 px per newton (at most 98 N, for h2 = 1 m). The forces on the side walls are horizontal
   and grow with depth: they are drawn in strips, with the pressure scale (8 px per kPa). */
{
  const D = 1.0, A = 0.010, SIDE = 0.1;
  const st = { h1: 0.25, h2: 0.70, held: 0 };
  const ro = $('ro-column');
  let lateral = true, G = null;
  function report() {
    const F1 = RHO_W * g * st.h1 * A, F2 = RHO_W * g * st.h2 * A, P = F2 - F1;
    ro.textContent = 'Basi a ' + num(st.h1 * 100, 0) + ' cm e ' + num(st.h2 * 100, 0) + ' cm di profondità · F1 = ' + num(F1, 1) + ' N, P = ' + num(P, 1) + ' N, F2 = ' + num(F2, 1) + ' N = F1 + P';
  }
  const sim = Lab.create($('fig-column'), {
    draw(S, c) {
      const { W, H } = S;
      const yb = H - 24, ppm = (yb - 50) / 1.08, ys = yb - D * ppm;
      const x0 = Math.max(70, W * 0.07), x1 = Math.min(W * 0.5, x0 + 1.0 * ppm), xc = (x0 + x1) / 2, wc = SIDE * ppm * 1.4;
      G = { ys, ppm, xc, wc };
      Drawings.tank(c, x0, ys - 0.08 * ppm, x1, yb, ys);
      ruler(c, x0 - 10, ys, ppm, D, 0.05, 2, v => num(v * 100, 0) + ' cm');
      const y1 = ys + st.h1 * ppm, y2 = ys + st.h2 * ppm;
      // the column: dashed box, slightly darker than the surrounding water
      c.fillStyle = alpha(C.v, 0.12); c.fillRect(xc - wc / 2, y1, wc, y2 - y1);
      c.strokeStyle = C.ink; c.lineWidth = 1.5; c.setLineDash([6, 4]); c.strokeRect(xc - wc / 2, y1, wc, y2 - y1); c.setLineDash([]);
      // handles of the two bases
      for (const y of [y1, y2]) { c.fillStyle = C.ink; c.beginPath(); Drawings.rr(c, xc - 16, y - 4, 32, 8, 4); c.fill(); }
      // forces on the side walls, in strips, towards the column
      if (lateral) {
        const n = Math.max(2, Math.round((y2 - y1) / 18));
        for (let i = 0; i < n; i++) {
          const y = y1 + (i + 0.5) * (y2 - y1) / n, L = RHO_W * g * (y - ys) / ppm / 1000 * 8;
          thrust(c, xc - wc / 2, y, -1, 0, L, alpha(C.F, 0.55), 2);
          thrust(c, xc + wc / 2, y, 1, 0, L, alpha(C.F, 0.55), 2);
        }
      }
      // vertical forces on the column, in the drawing
      const k = 2, F1 = RHO_W * g * st.h1 * A, F2 = RHO_W * g * st.h2 * A, P = F2 - F1;
      if (F1 * k > 3) thrust(c, xc, y1, 0, -1, Math.min(F1 * k, y1 - ys + 30), C.F, 3);
      arrow(c, xc + 8, (y1 + y2) / 2, xc + 8, (y1 + y2) / 2 + Math.min(P * k, (y2 - y1) / 2 - 2), C.F, { width: 3 });
      lab(c, 'colonna', xc, y1 - 12, 'center', C.ink);
      // --- force diagram, on the right: F1 and P in a row, F2 beside them ---
      const dx = x1 + (W - x1) * 0.42, top = 60;
      lab(c, 'forze verticali sulla colonna', dx + 20, 22, 'center', C.ink);
      if (F1 * k > 2) arrow(c, dx, top, dx, top + F1 * k, C.F, { width: 4 });
      arrow(c, dx, top + F1 * k, dx, top + (F1 + P) * k, alpha(C.F, 0.75), { width: 4, dash: [7, 5] });
      arrow(c, dx + 44, top + F2 * k, dx + 44, top, C.F, { width: 4 });
      Lab.vlabel(c, 'F', dx - 22, top + F1 * k / 2, C.F, '1');
      Lab.vlabel(c, 'P', dx - 20, top + (F1 + P / 2) * k, C.F);
      Lab.vlabel(c, 'F', dx + 70, top + F2 * k / 2, C.F, '2');
      c.strokeStyle = alpha(C.muted, 0.6); c.lineWidth = 1; c.setLineDash([3, 4]);
      for (const y of [top, top + F2 * k]) { c.beginPath(); c.moveTo(dx - 12, y); c.lineTo(dx + 56, y); c.stroke(); }
      c.setLineDash([]);
      lab(c, 'F1 + P = F2', dx + 22, top + F2 * k + 22, 'center', C.ink);
    },
    down(S, q) {
      if (!G || Math.abs(q.x - G.xc) > G.wc / 2 + 24) return false;
      const y1 = G.ys + st.h1 * G.ppm, y2 = G.ys + st.h2 * G.ppm;
      if (Math.abs(q.y - y1) < 20) st.held = 1; else if (Math.abs(q.y - y2) < 20) st.held = 2; else return false;
    },
    move(S, q) {
      const h = (q.y - G.ys) / G.ppm;
      if (st.held === 1) st.h1 = Math.max(0, Math.min(st.h2 - 0.05, h));
      else st.h2 = Math.max(st.h1 + 0.05, Math.min(D - 0.01, h));
      report();
    },
    hover(S, q) {
      if (!G || Math.abs(q.x - G.xc) > G.wc / 2 + 24) return false;
      return Math.abs(q.y - G.ys - st.h1 * G.ppm) < 20 || Math.abs(q.y - G.ys - st.h2 * G.ppm) < 20;
    }
  });
  $('c-col-side').addEventListener('change', e => { lateral = e.target.checked; sim.render(); });
  report();
}

/* ---------- S6. The probe in the lake and the p(h) graph ----------
   On the left a lake 50 m deep, with a boat and a probe hanging from a cable; on the right the graph of the total
   pressure p = p0 + ρ g h as a function of depth, with the depth axis shared with the scene
   (the horizontal lines are every 10 m). Pressure axis from 0 to 700 kPa.
   Densities: fresh water 1000, sea water 1030, oil 920, mercury 13 600 kg/m³. */
{
  const LIQ = [
    { name: 'acqua dolce', rho: 1000, col: 'water' },
    { name: 'acqua di mare', rho: 1030, col: 'water' },
    { name: 'olio', rho: 920, col: 'oil' },
    { name: 'mercurio', rho: 13600, col: 'metal' }
  ];
  const HMAX = 50, PMAX = 700000;
  let liquid = LIQ[0];
  const ro = $('ro-lake');
  const depth = Lab.range('r-lake', v => num(v, 1) + ' m');
  function report() {
    const h = depth(), ph = liquid.rho * g * h, p = P0 + ph;
    ro.textContent = 'In ' + liquid.name + ' a ' + num(h, 1) + ' m: pressione idrostatica ρgh = ' + kPa(ph) + ' · pressione totale ' + kPa(p) + ', cioè ' + num(p / 101325, 2) + ' atm';
  }
  const sim = Lab.create($('fig-lake'), {
    draw(S, c) {
      const { W, H } = S, KD = Drawings.colours();
      const ys = 64, yb = H - 26, ppm = (yb - ys) / HMAX;                  // ppm: pixels per metre of depth
      const xl = 52, xr = Math.max(xl + 90, W * 0.42);                   // the lake goes from xl to xr
      const h = depth();
      // sky above the lake only, not above the graph
      c.save(); c.beginPath(); c.rect(xl - 20, 0, xr - xl + 34, ys); c.clip(); c.translate(xl - 20, 0);
      Drawings.landscape(c, xr - xl + 34, ys, ys, 0, 80); Scenery.outdoors(c, xr - xl + 34, ys, [['fir', 0.06, 0.4], ['tree', 0.92, 0.4]]); c.restore();
      // lake: bed sloping at the sides, liquid up to the surface
      const backdrop = () => { c.moveTo(xl, ys); c.lineTo(xl + 30, yb); c.lineTo(xr - 30, yb); c.lineTo(xr, ys); c.closePath(); };
      Drawings.liquid(c, backdrop, ys, liquid.col, 0.8);
      if (liquid === LIQ[1]) Drawings.liquid(c, backdrop, ys, 'rgb(20,90,90)', 0.12);     // the sea a little greener
      c.fillStyle = KD.wall; c.beginPath(); c.moveTo(xl - 20, ys); c.lineTo(xl, ys); c.lineTo(xl + 30, yb); c.lineTo(xr - 30, yb); c.lineTo(xr, ys); c.lineTo(xr + 14, ys); c.lineTo(xr + 14, yb + 14); c.lineTo(xl - 20, yb + 14); c.closePath(); c.fill();
      // lines every 10 m, across the whole figure (graph included)
      c.strokeStyle = alpha(C.muted, 0.35); c.lineWidth = 1;
      for (let d = 0; d <= HMAX; d += 10) { const y = ys + d * ppm; c.beginPath(); c.moveTo(xl, y); c.lineTo(W - 16, y); c.stroke(); }
      for (let d = 0; d <= HMAX; d += 10) lab(c, d + ' m', xl - 8, ys + d * ppm, 'right');
      // boat, cable and probe
      const xs = (xl + xr) / 2, yp = ys + h * ppm;
      c.fillStyle = KD.paint; c.beginPath(); c.moveTo(xs - 46, ys - 16); c.lineTo(xs + 46, ys - 16); c.lineTo(xs + 34, ys + 4); c.lineTo(xs - 34, ys + 4); c.closePath(); c.fill();
      c.fillStyle = KD.metal; c.fillRect(xs - 3, ys - 40, 6, 24); c.fillRect(xs - 3, ys - 40, 22, 5);
      c.strokeStyle = KD.rubber; c.lineWidth = 1.5; c.beginPath(); c.moveTo(xs + 17, ys - 36); c.lineTo(xs + 17, yp - 9); c.stroke();
      c.fillStyle = KD.paint; c.beginPath(); Drawings.rr(c, xs + 9, yp - 9, 16, 20, 5); c.fill();
      c.fillStyle = KD.metal; c.fillRect(xs + 9, yp + 5, 16, 6);
      // --- graph ---
      const gx0 = xr + 46, gx1 = W - 24, kp = (gx1 - gx0) / PMAX;         // kp: pixels per pascal
      c.strokeStyle = C.ink; c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(gx0, ys); c.lineTo(gx0, yb + 4); c.moveTo(gx0, ys); c.lineTo(gx1, ys); c.stroke();
      for (let pk = 0; pk <= 700; pk += 100) {
        const x = gx0 + pk * 1000 * kp;
        c.beginPath(); c.moveTo(x, ys - 4); c.lineTo(x, ys + 4); c.stroke();
        if (pk % (gx1 - gx0 > 250 ? 200 : 600) === 0) lab(c, String(pk), x, ys - 14, 'center');
      }
      lab(c, 'p (kPa)', gx1, ys - 32, 'right', C.ink);
      // p0 at the surface
      c.strokeStyle = alpha(C.muted, 0.6); c.setLineDash([4, 4]);
      c.beginPath(); c.moveTo(gx0 + P0 * kp, ys); c.lineTo(gx0 + P0 * kp, yb); c.stroke(); c.setLineDash([]);
      lab(c, 'p0', gx0 + P0 * kp + 4, yb - 10);
      // lines p = p0 + ρ g h: the one of the chosen liquid highlighted, the others faded
      c.save(); c.beginPath(); c.rect(gx0, ys - 2, gx1 - gx0 + 2, yb - ys + 4); c.clip();
      for (const L of LIQ) {
        const sel = L === liquid, hEnd = Math.min(HMAX, (PMAX - P0) / (L.rho * g));
        c.strokeStyle = sel ? C.ink : alpha(C.muted, 0.45); c.lineWidth = sel ? 3 : 1.5;
        c.beginPath(); c.moveTo(gx0 + P0 * kp, ys); c.lineTo(gx0 + (P0 + L.rho * g * hEnd) * kp, ys + hEnd * ppm); c.stroke();
      }
      c.restore();
      for (const L of LIQ) {
        const hEnd = Math.min(HMAX, (PMAX - P0) / (L.rho * g)), x = gx0 + (P0 + L.rho * g * hEnd) * kp, y = ys + hEnd * ppm;
        if (L.rho > 5000) lab(c, L.name, x - 4, y + 12, 'right', L === liquid ? C.ink : C.muted);
        else if (L === liquid || L.rho === 920) lab(c, L.name, x - 6, y - 12 + (L.rho === 920 ? 22 : 0), 'right', L === liquid ? C.ink : C.muted);
      }
      // point of the probe on the graph, joined by a dashed line
      const p = P0 + liquid.rho * g * h, xp = gx0 + Math.min(p, PMAX) * kp;
      c.strokeStyle = alpha(C.ink, 0.5); c.lineWidth = 1; c.setLineDash([3, 4]);
      c.beginPath(); c.moveTo(xs + 28, yp); c.lineTo(xp, yp); c.stroke(); c.setLineDash([]);
      if (p <= PMAX) { c.fillStyle = C.F; c.beginPath(); c.arc(xp, yp, 6, 0, 7); c.fill(); lab(c, kPa(p), xp + 10, yp - 12, xp > gx1 - 80 ? 'right' : 'left', C.ink); }
      else lab(c, 'fuori scala: ' + kPa(p), gx1, yp - 12, 'right', C.F);
    }
  });
  $('r-lake').addEventListener('input', () => { report(); sim.render(); });
  seg([...document.querySelectorAll('[data-liquid]')], b => { liquid = LIQ[+b.dataset.liquid]; report(); sim.render(); });
  report();
}

/* ---------- S7. Communicating vessels and U-tube ----------
   Communicating vessels: four vessels 0.40 m tall, of width w(y) at height y above the connecting pipe (side view;
   the volume per unit thickness is the integral of w dy). The pipe at the bottom is always full.
   The flow from the pipe into vessel i is Q_i = k (h̄ − h_i), where h̄ is the average of the levels: it is proportional to the
   pressure difference ρ g (h̄ − h_i) between the pipe junction (where four equal branches meet) and the bottom of the vessel;
   the sum of the Q_i is zero, so the liquid is conserved. k = 0.08 m/s; the levels are found from the volumes.
   «Versa acqua» (pour water) adds 0.012 m² of liquid into the first vessel in 1.2 s.
   U-tube: branches 4 cm wide, water initially at 25 cm. h_olio cm of oil are poured into the right branch:
   the interface goes down by s and the water on the left rises by s, with ρ_water · 2s = ρ_oil · h_olio. */
{
  const HV = 0.40, K = 0.08, RHO_O = 920;
  const VESSELS = [
    { w: () => 0.08, off: () => 0 },                                // cylinder
    { w: y => 0.05 + 0.45 * y, off: () => 0 },                       // funnel
    { w: () => 0.025, off: () => 0 },                                // narrow tube
    { w: () => 0.045, off: y => 0.5 * y }                            // slanted tube (shifted to the right going up)
  ];
  // volume → level table for each vessel (1 mm steps)
  for (const v of VESSELS) { v.tab = [0]; for (let i = 1; i <= 400; i++) v.tab.push(v.tab[i - 1] + v.w((i - 0.5) / 1000) / 1000); }
  const level = (v, V) => { let i = 0; while (i < 400 && v.tab[i + 1] < V) i++; return i < 400 ? (i + (V - v.tab[i]) / (v.tab[i + 1] - v.tab[i])) / 1000 : HV; };
  const st = { mode: 0, V: [], pouring: 0, oil: 0 };
  const reset = () => { st.V = VESSELS.map(v => v.tab[100]); st.pouring = 0; };         // all filled up to 10 cm
  reset();
  const ro = $('ro-vessels');
  const oil = Lab.range('r-oil', v => num(v, 1) + ' cm');
  let roT = 0;
  function report() {
    if (st.mode === 0) {
      const h = VESSELS.map((v, i) => num(level(v, st.V[i]) * 100, 1));
      ro.textContent = 'Livelli sopra il tubo: ' + h.join(' cm, ') + ' cm';
    } else {
      const ho = oil() / 100, s = RHO_O * ho / (2 * RHO_W);
      ro.textContent = 'Olio alto ' + num(ho * 100, 1) + ' cm, acqua dall\'altra parte alta ' + num(2 * s * 100, 1) + ' cm sopra la separazione · verifica: 1000 · ' + num(2 * s * 100, 1) + ' = 920 · ' + num(ho * 100, 1);
    }
  }
  const sim = Lab.create($('fig-vessels'), {
    step(S, dt) {
      if (st.mode !== 0) return;
      for (let n = 0; n < 4; n++) {                                  // four small steps per frame, for stability
        const t = dt / 4, h = VESSELS.map((v, i) => level(v, st.V[i])), hm = h.reduce((a, b) => a + b) / 4;
        VESSELS.forEach((v, i) => { st.V[i] += K * (hm - h[i]) * t; });
        if (st.pouring > 0) { const q = Math.min(st.pouring, 0.01 * t); st.V[0] += q; st.pouring -= q; }
      }
      // not beyond the rim: the highest vessel stops at 39 cm
      if (VESSELS.some((v, i) => level(v, st.V[i]) > HV - 0.01)) st.pouring = 0;
      roT += dt; if (roT > 0.1) { roT = 0; report(); }
    },
    draw(S, c) {
      const { W, H } = S, KD = Drawings.colours();
      const yb = H - 50, ppm = Math.min((yb - 40) / 0.45, W / 1.3);
      if (st.mode === 0) {
        const yt = yb - 0.03 * ppm;                                  // height above the connecting pipe
        const xs = VESSELS.map((v, i) => W * (0.14 + 0.22 * i));
        // outlines of the vessels and of the pipe, as a single shape
        const shape = () => {
          c.rect(xs[0] - 0.04 * ppm, yt, xs[3] - xs[0] + 0.08 * ppm, 0.03 * ppm);
          VESSELS.forEach((v, i) => {
            c.moveTo(xs[i] - v.w(0) / 2 * ppm, yt + 1);
            for (let k = 0; k <= 40; k++) { const y = k / 100; c.lineTo(xs[i] + (v.off(y) - v.w(y) / 2) * ppm, yt - y * ppm); }
            for (let k = 40; k >= 0; k--) { const y = k / 100; c.lineTo(xs[i] + (v.off(y) + v.w(y) / 2) * ppm, yt - y * ppm); }
            c.closePath();
          });
        };
        c.save(); c.globalAlpha = 0.3; c.fillStyle = KD.glass; c.beginPath(); shape(); c.fill(); c.restore();
        Drawings.liquid(c, () => c.rect(xs[0] - 0.04 * ppm, yt, xs[3] - xs[0] + 0.08 * ppm, 0.03 * ppm), yt - 1, 'water');
        VESSELS.forEach((v, i) => {
          const h = level(v, st.V[i]);
          Drawings.liquid(c, () => {
            c.moveTo(xs[i] - v.w(0) / 2 * ppm, yt + 2);
            for (let k = 0; k <= 40; k++) { const y = k / 100; c.lineTo(xs[i] + (v.off(y) - v.w(y) / 2) * ppm, yt - y * ppm); }
            for (let k = 40; k >= 0; k--) { const y = k / 100; c.lineTo(xs[i] + (v.off(y) + v.w(y) / 2) * ppm, yt - y * ppm); }
            c.lineTo(xs[i] + v.w(0) / 2 * ppm, yt + 2); c.closePath();
          }, yt - h * ppm);
        });
        c.strokeStyle = KD.metal; c.lineWidth = 4; c.lineJoin = 'round'; c.beginPath(); shape(); c.stroke();
        // cover the outline segments between vessels and pipe, where the liquid flows through
        Drawings.liquid(c, () => VESSELS.forEach((v, i) => c.rect(xs[i] - v.w(0) / 2 * ppm + 2, yt - 3, v.w(0) * ppm - 4, 6)), yt - 3, 'water', 1);
        // water jet while pouring
        if (st.pouring > 0) {
          c.fillStyle = KD.water; c.fillRect(xs[0] - 3, 10, 6, yt - level(VESSELS[0], st.V[0]) * ppm - 10);
        }
        // dashed line at the level of the first vessel
        const y0 = yt - level(VESSELS[0], st.V[0]) * ppm;
        c.strokeStyle = alpha(C.muted, 0.7); c.lineWidth = 1; c.setLineDash([5, 5]);
        c.beginPath(); c.moveTo(10, y0); c.lineTo(W - 10, y0); c.stroke(); c.setLineDash([]);
      } else {
        // U-tube: branches wt wide, semicircular bottom; heights in metres above the inner bottom
        const wt = 0.04 * ppm, xa = W * 0.4, xbr = W * 0.4 + 0.22 * ppm, R = (xbr - xa) / 2, ycu = yb - R - wt / 2; // ycu = centre of the bend
        const L0 = 0.25, ho = oil() / 100, s = RHO_O * ho / (2 * RHO_W);
        const yL = yb - (L0 + s) * ppm, yI = yb - (L0 - s) * ppm, yO = yI - ho * ppm, yTop = yb - 0.48 * ppm;
        const tube = () => {
          c.moveTo(xa - wt / 2, yTop); c.lineTo(xa - wt / 2, ycu); c.arc(xa + R, ycu, R + wt / 2, Math.PI, 0, true);
          c.lineTo(xbr + wt / 2, yTop); c.lineTo(xbr - wt / 2, yTop); c.lineTo(xbr - wt / 2, ycu); c.arc(xa + R, ycu, R - wt / 2, 0, Math.PI, false);
          c.lineTo(xa + wt / 2, yTop); c.closePath();
        };
        c.save(); c.globalAlpha = 0.3; c.fillStyle = KD.glass; c.beginPath(); tube(); c.fill(); c.restore();
        // water: left branch up to yL, bend, right branch up to yI; oil in the right branch from yI to yO
        // (the liquids are clipped inside the tube: the left and right halves have different levels)
        c.save(); c.beginPath(); tube(); c.clip();
        Drawings.liquid(c, () => c.rect(xa - wt, yTop, R + wt + 1, yb - yTop + 10), yL);
        Drawings.liquid(c, () => c.rect(xa + R, yTop, R + wt, yb - yTop + 10), yI);
        if (ho > 0) Drawings.liquid(c, () => c.rect(xbr - wt, yO, 2 * wt, yI - yO), yO, 'oil');
        c.restore();
        // tube walls
        c.strokeStyle = KD.metal; c.lineWidth = 4; c.lineJoin = 'round';
        c.beginPath(); c.moveTo(xa - wt / 2, yTop); c.lineTo(xa - wt / 2, ycu); c.arc(xa + R, ycu, R + wt / 2, Math.PI, 0, true); c.lineTo(xbr + wt / 2, yTop); c.stroke();
        c.beginPath(); c.moveTo(xa + wt / 2, yTop); c.lineTo(xa + wt / 2, ycu); c.arc(xa + R, ycu, R - wt / 2, Math.PI, 0, true); c.lineTo(xbr - wt / 2, yTop); c.stroke();
        // the interface line and the two heights
        c.strokeStyle = C.ink; c.lineWidth = 1.2; c.setLineDash([6, 4]);
        c.beginPath(); c.moveTo(xa - 70, yI); c.lineTo(xbr + 70, yI); c.stroke(); c.setLineDash([]);
        const dimension = (x, ya, yb2, caption, side) => {
          if (Math.abs(yb2 - ya) < 2) return;
          c.strokeStyle = C.ink; c.lineWidth = 1.2; c.beginPath();
          c.moveTo(x, ya); c.lineTo(x, yb2); c.moveTo(x - 5, ya); c.lineTo(x + 5, ya); c.moveTo(x - 5, yb2); c.lineTo(x + 5, yb2); c.stroke();
          lab(c, caption, x + side * 10, (ya + yb2) / 2, side < 0 ? 'right' : 'left', C.ink);
        };
        dimension(xa - wt / 2 - 22, yL, yI, 'h acqua = ' + num(2 * s * 100, 1) + ' cm', -1);
        dimension(xbr + wt / 2 + 22, yO, yI, 'h olio = ' + num(ho * 100, 1) + ' cm', 1);
        lab(c, 'acqua', xa + R, yb + 22, 'center');
        if (ho > 0) lab(c, 'olio', xbr + wt / 2 + 32, yO - 14, 'left', C.ink);
      }
    }
  });
  function mode(m) {
    st.mode = m;
    // show only the controls of the chosen experiment (style.display, because .rng already has its own display)
    $('b-vessels').style.display = $('b-vessels-reset').style.display = m === 0 ? '' : 'none';
    $('l-oil').style.display = m === 1 ? '' : 'none';
    report(); sim.render(); sim.play();
  }
  seg([...document.querySelectorAll('[data-vessels]')], b => mode(+b.dataset.vessels));
  mode(0);
  $('b-vessels').addEventListener('click', () => { st.pouring += 0.012; sim.play(); });
  $('b-vessels-reset').addEventListener('click', () => { reset(); report(); sim.render(); });
  $('r-oil').addEventListener('input', () => { report(); sim.render(); });
  report();
}

/* ---------- S8. Torricelli's experiment ----------
   Air pressure at altitude q (m), with a constant-temperature model: p0(q) = 101 300 Pa · e^(−q / 8400 m).
   The liquid in the tube rises to the vertical height H = p0 / (ρ g) above the surface of the dish
   (above the column there is vacuum, zero pressure). If the tube is tilted by θ, the liquid fills it for a length of
   H / cos θ; if this exceeds the length of the tube, the tube stays completely full.
   Mercury: ρ = 13 600 kg/m³, 1.0 m tube; water: ρ = 1000 kg/m³, 12 m tube. The drawing scale adapts to the tube. */
{
  const LIQ = [{ name: 'mercurio', rho: 13600, L: 1.0, col: 'metal' }, { name: 'acqua', rho: 1000, L: 12, col: 'water' }];
  let liquid = LIQ[0];
  const ro = $('ro-torricelli');
  const ang = Lab.range('r-torr-a', v => num(v, 0) + '°');
  const dimension = Lab.range('r-torr-q', v => num(v, 0) + ' m');
  const p0 = () => P0 * Math.exp(-dimension() / 8400);
  const height = h => liquid.rho > 5000 ? num(h * 100, 1) + ' cm' : num(h, 2) + ' m';
  function report() {
    const p = p0(), Hc = p / (liquid.rho * g), th = ang() * Math.PI / 180, l = Hc / Math.cos(th);
    let s = 'Pressione dell\'aria ' + kPa(p) + ' · colonna di ' + liquid.name + ' alta ' + height(Math.min(Hc, liquid.L * Math.cos(th)));
    s += l > liquid.L ? ' · il tubo è tutto pieno: non c\'è spazio per il vuoto' : ' · lunga ' + height(l) + ' lungo il tubo';
    ro.textContent = s;
  }
  const sim = Lab.create($('fig-torricelli'), {
    draw(S, c) {
      const { W, H } = S, KD = Drawings.colours();
      const ysup = H - 56, ppm = (ysup - 40) / (liquid.L * 1.02), th = ang() * Math.PI / 180;
      const p = p0(), Hc = p / (liquid.rho * g), l = Math.min(liquid.L, Hc / Math.cos(th));
      const xb = W * 0.4, bw = Math.min(260, W * 0.4);
      // dish with the liquid
      const yfb = H - 20;
      c.fillStyle = KD.metal;
      c.beginPath(); c.moveTo(xb - bw / 2, ysup - 14); c.lineTo(xb - bw / 2 + 14, yfb); c.lineTo(xb + bw / 2 - 14, yfb); c.lineTo(xb + bw / 2, ysup - 14); c.lineTo(xb + bw / 2 - 6, ysup - 14); c.lineTo(xb + bw / 2 - 19, yfb - 6); c.lineTo(xb - bw / 2 + 19, yfb - 6); c.lineTo(xb - bw / 2 + 6, ysup - 14); c.closePath(); c.fill();
      Drawings.liquid(c, () => { c.moveTo(xb - bw / 2 + 6, ysup - 14); c.lineTo(xb - bw / 2 + 19, yfb - 6); c.lineTo(xb + bw / 2 - 19, yfb - 6); c.lineTo(xb + bw / 2 - 6, ysup - 14); c.closePath(); }, ysup, liquid.col, 0.9);
      // tube: starts from the mouth, 22 px below the surface, tilted by θ to the right
      const tw = 18, mx = xb, my = ysup + 22, ux = Math.sin(th), uy = -Math.cos(th);
      const Lt = liquid.L * ppm + 22 / Math.cos(th);                              // length of the tube in px, from the mouth
      c.save(); c.translate(mx, my); c.rotate(th);
      c.save(); c.globalAlpha = 0.35; c.fillStyle = KD.glass; c.fillRect(-tw / 2, -Lt, tw, Lt); c.restore();
      const lpx = 22 / Math.cos(th) + l * ppm;                                 // stretch full of liquid, from the mouth
      c.fillStyle = Drawings.colours()[liquid.col]; c.globalAlpha = 0.95; c.fillRect(-tw / 2, -lpx, tw, lpx); c.globalAlpha = 1;
      c.fillStyle = KD.metal; c.fillRect(-tw / 2 - 3, -Lt, 3, Lt); c.fillRect(tw / 2, -Lt, 3, Lt);
      c.beginPath(); c.arc(0, -Lt, tw / 2 + 3, Math.PI, 0); c.fill();                   // closed end
      c.restore();
      if (lpx < Lt - 4) {                                                      // the vacuum at the top
        const vx = mx + ux * (lpx + Lt) / 2, vy = my + uy * (lpx + Lt) / 2;
        lab(c, 'vuoto', vx + 18, vy, 'left', C.ink);
      }
      // vertical height of the column, with the dashed line
      const yc = ysup - Math.min(Hc, liquid.L * Math.cos(th)) * ppm;
      c.strokeStyle = C.ink; c.lineWidth = 1.2; c.setLineDash([6, 4]);
      c.beginPath(); c.moveTo(xb - 90, yc); c.lineTo(Math.max(mx + ux * (lpx) + 30, xb + 40), yc); c.stroke(); c.setLineDash([]);
      const xq = xb - 70;
      c.beginPath(); c.moveTo(xq, ysup); c.lineTo(xq, yc); c.moveTo(xq - 5, ysup); c.lineTo(xq + 5, ysup); c.moveTo(xq - 5, yc); c.lineTo(xq + 5, yc); c.stroke();
      lab(c, height(Math.min(Hc, liquid.L * Math.cos(th))), xq - 10, (ysup + yc) / 2, 'right', C.ink);
      // the push of the air on the surface of the dish: downward arrows, with length proportional to p0
      const La = p / P0 * 26;
      for (let i = 0; i < 6; i++) {
        const x = xb - bw / 2 + 20 + i * (bw - 40) / 5;
        if (Math.abs(x - xb) < 22) continue;
        arrow(c, x, ysup - La - 4, x, ysup - 2, C.F, { width: 2.5 });
      }
      lab(c, 'aria: ' + kPa(p), xb + bw / 2 + 10, ysup - 18, 'left', C.F);
      lab(c, 'altitudine ' + num(dimension(), 0) + ' m', W - 14, 22, 'right', C.ink);
      // vertical ruler next to the tube: ticks every 10 cm (mercury) or every metre (water)
      const tick = liquid.rho > 5000 ? 0.1 : 1, n = Math.round(liquid.L / tick);
      const xr = Math.max(xb + bw / 2 + 40, W * 0.78);
      c.strokeStyle = C.muted; c.lineWidth = 1.5; c.beginPath(); c.moveTo(xr, ysup); c.lineTo(xr, ysup - liquid.L * ppm); c.stroke();
      for (let i = 0; i <= n; i++) {
        const y = ysup - i * tick * ppm; c.beginPath(); c.moveTo(xr, y); c.lineTo(xr + (i % 5 ? 5 : 10), y); c.stroke();
        if (tick === 1 ? i % 2 === 0 : i % 5 === 0) lab(c, liquid.rho > 5000 ? num(i * 10, 0) + ' cm' : i + ' m', xr + 14, y);
      }
    }
  });
  for (const id of ['r-torr-a', 'r-torr-q']) $(id).addEventListener('input', () => { report(); sim.render(); });
  seg([...document.querySelectorAll('[data-tube-liquid]')], b => { liquid = LIQ[+b.dataset.tubeLiquid]; report(); sim.render(); });
  report();
}

/* ---------- S9. The water forces on the faces of a cube ----------
   A tank with 1 m of water; a cube of side l = 0.20 m that can be dragged (even partly out of the water).
   On each face the hydrostatic pressure ρ g h depends on the depth h of the point (zero above the surface).
   The arrows are the force on 5 strips of each face (scale: 7 px per kPa). The vertical resultant is
   F = p_bottom A − p_top A = ρ g V_sub (Archimedes' buoyant force); the side forces cancel out.
   The resultant is drawn from the centre of the cube at a scale of 1.4 px per newton. */
{
  const D = 1.0, l = 0.20, A = l * l;
  const st = { x: 0.5, h: 0.45 };                    // h = depth of the centre of the cube (m); it can be negative
  let showResult = true, G = null;
  const ro = $('ro-cube');
  const pr = h => RHO_W * g * Math.max(0, h);        // hydrostatic pressure at depth h
  function forces() {
    const h1 = st.h - l / 2, h2 = st.h + l / 2;
    const Fsup = pr(h1) * A, Finf = pr(h2) * A;
    return { Fsup, Finf, FA: Finf - Fsup, Vimm: A * Math.max(0, Math.min(l, h2)) };
  }
  function report() {
    const f = forces();
    ro.textContent = 'Faccia inferiore ' + num(f.Finf, 1) + ' N verso l\'alto · superiore ' + num(f.Fsup, 1) + ' N verso il basso · risultante ' + num(f.FA, 1) + ' N verso l\'alto · peso dell\'acqua spostata: ' + num(RHO_W * f.Vimm * g, 1) + ' N';
  }
  const sim = Lab.create($('fig-cube'), {
    draw(S, c) {
      const { W, H } = S;
      const yb = H - 24, ppm = (yb - 50) / 1.25, ys = yb - D * ppm, yt = ys - 0.2 * ppm;
      const x0 = Math.max(70, W * 0.07), x1 = Math.min(W * 0.62, x0 + 1.4 * ppm);
      G = { x0, x1, ys, ppm };
      const inner = Drawings.tank(c, x0, yt, x1, yb, ys);
      ruler(c, x0 - 10, ys, ppm, D, 0.05, 2, v => num(v * 100, 0) + ' cm');
      const s = l * ppm, cx = x0 + s / 2 + 8 + st.x * (x1 - x0 - s - 16), cy = ys + st.h * ppm;
      Drawings.block(c, cx, cy + s / 2, s, s, 'paint');
      Drawings.liquid(c, inner, ys, 'water', 0.3);                      // film of water over the submerged part
      const k = 7 / 1000, n = 5;
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n;
        // side faces: depth of the strip
        const yy = cy - s / 2 + t * s, hh = (yy - ys) / ppm;
        thrust(c, cx - s / 2, yy, -1, 0, pr(hh) * k, C.F, 2);
        thrust(c, cx + s / 2, yy, 1, 0, pr(hh) * k, C.F, 2);
        // top and bottom faces
        const xx = cx - s / 2 + t * s;
        thrust(c, xx, cy - s / 2, 0, -1, pr(st.h - l / 2) * k, C.F, 2);
        thrust(c, xx, cy + s / 2, 0, 1, pr(st.h + l / 2) * k, C.F, 2);
      }
      const f = forces();
      if (showResult && f.FA > 0.3) {
        arrow(c, cx, cy, cx, cy - f.FA * 1.4, C.F, { width: 5 });
        Lab.vlabel(c, 'F', cx + 22, cy - f.FA * 0.7, C.F, 'A');
      }
      // balance on the right
      const bx = x1 + (W - x1) / 2;
      if (W - x1 > 150) {
        lab(c, 'faccia inferiore', bx, 40, 'center'); text(c, num(f.Finf, 1) + ' N ↑', bx, 62, { align: 'center', color: C.F, font: BIG });
        lab(c, 'faccia superiore', bx, 100, 'center'); text(c, num(f.Fsup, 1) + ' N ↓', bx, 122, { align: 'center', color: C.F, font: BIG });
        c.strokeStyle = C.line; c.lineWidth = 1.5; c.beginPath(); c.moveTo(bx - 60, 146); c.lineTo(bx + 60, 146); c.stroke();
        lab(c, 'differenza: la spinta', bx, 168, 'center', C.ink); text(c, num(f.FA, 1) + ' N ↑', bx, 192, { align: 'center', color: C.F, font: BIG });
        lab(c, 'facce laterali: si cancellano', bx, 232, 'center');
      }
      lab(c, 'trascina il cubo', x0 + 8, yt - 12);
    },
    down(S, q) {
      if (!G) return false;
      const s = l * G.ppm, cx = G.x0 + s / 2 + 8 + st.x * (G.x1 - G.x0 - s - 16), cy = G.ys + st.h * G.ppm;
      if (Math.abs(q.x - cx) > s / 2 + 10 || Math.abs(q.y - cy) > s / 2 + 10) return false;
      st.dx = q.x - cx; st.dy = q.y - cy;
    },
    move(S, q) {
      const s = l * G.ppm;
      st.x = Math.max(0, Math.min(1, (q.x - st.dx - G.x0 - s / 2 - 8) / (G.x1 - G.x0 - s - 16)));
      st.h = Math.max(-0.08, Math.min(D - l / 2 - 0.005, (q.y - st.dy - G.ys) / G.ppm));
      report();
    },
    hover(S, q) {
      if (!G) return false;
      const s = l * G.ppm, cx = G.x0 + s / 2 + 8 + st.x * (G.x1 - G.x0 - s - 16), cy = G.ys + st.h * G.ppm;
      return Math.abs(q.x - cx) < s / 2 + 10 && Math.abs(q.y - cy) < s / 2 + 10;
    }
  });
  $('c-cube-result').addEventListener('change', e => { showResult = e.target.checked; sim.render(); });
  report();
}

/* ---------- S10. The spring scale and the buoyant force ----------
   A cylinder of volume V = 200 cm³ (diameter 5 cm, height 10.2 cm), made of aluminium (2700 kg/m³) or brass (8500 kg/m³),
   hanging from a spring scale. The slider gives the fraction f of the cylinder below the surface of the liquid.
   Spring scale reading (spring force): T = m g − ρ_liquid · f V · g. The spring stretches by 4 px per newton,
   so the cylinder rises a little when the reading drops; the beaker moves so that the surface of the liquid
   is exactly at the right height. Liquids: water 1000, salt water 1200, alcohol 790 kg/m³.
   Arrows on the cylinder (6 px per newton): weight, spring force, buoyant force. */
{
  const V = 0.0002, HC = 0.102, DC = 0.05;
  const CYLINDERS = [{ name: 'alluminio', rho: 2700, col: 'metal' }, { name: 'ottone', rho: 8500, col: 'paint' }];
  const LD = [{ name: 'acqua', rho: 1000, a: 0.85 }, { name: 'acqua salata', rho: 1200, a: 1 }, { name: 'alcol', rho: 790, a: 0.45 }];
  let cylinder = CYLINDERS[0], ld = LD[0];
  const ro = $('ro-dynamometer');
  const immersion = Lab.range('r-dyn', v => num(v, 0) + '%');
  const compute = () => { const P = cylinder.rho * V * g, FA = ld.rho * V * immersion() / 100 * g; return { P, FA, T: P - FA }; };
  function report() {
    const f = compute();
    ro.textContent = 'Peso ' + num(f.P, 2) + ' N · spinta ' + num(f.FA, 2) + ' N · il dinamometro segna ' + num(f.T, 2) + ' N';
  }
  const sim = Lab.create($('fig-dynamometer'), {
    draw(S, c) {
      const { W, H } = S, KD = Drawings.colours(), f = compute();
      const ppm = Math.min(700, (H - 60) / 0.58), xc = W * 0.4;
      // stand: base, vertical rod and arm
      const yf = H - 14;
      Drawings.room(c, W, H, yf);
      Scenery.indoors(c, W, yf, [['blackboard', 0.76, 0.26, { up: 0.52, wide: true }], ['plant', 0.93, 0.18]]);
      c.fillStyle = KD.rubber; c.fillRect(xc - 150, yf - 8, 100, 8); c.fillRect(xc - 108, 10, 8, yf - 18); c.fillRect(xc - 108, 10, 120, 8);
      // spring scale: body with the 0 to 20 N scale
      const y0 = 30, hb = 0.2 * ppm, kd = 4;                                 // kd: px of stretch per newton
      c.fillStyle = KD.light; c.beginPath(); Drawings.rr(c, xc - 14, y0, 28, hb, 6); c.fill();
      c.strokeStyle = KD.metal; c.lineWidth = 3; c.beginPath(); Drawings.rr(c, xc - 14, y0, 28, hb, 6); c.stroke();
      c.strokeStyle = C.muted; c.lineWidth = 1;
      for (let i = 0; i <= 20; i++) {
        const y = y0 + 14 + i * kd; c.beginPath(); c.moveTo(xc + 14, y); c.lineTo(xc + (i % 5 ? 8 : 4), y); c.stroke();
        if (i % 5 === 0) lab(c, i + ' N', xc + 20, y);
      }
      // spring inside the body, from the top down to the pointer
      const yi = y0 + 14 + f.T * kd;
      c.strokeStyle = KD.metal; c.lineWidth = 1.6; c.beginPath(); c.moveTo(xc, y0 + 4);
      for (let i = 1; i <= 12; i++) c.lineTo(xc + (i % 2 ? -6 : 6), y0 + 4 + (yi - y0 - 4) * i / 12);
      c.lineTo(xc, yi); c.stroke();
      c.fillStyle = C.F; c.fillRect(xc - 10, yi - 1.5, 20, 3);                              // pointer
      // rod and hook, then the cylinder
      const yg = y0 + hb + 10 + f.T * kd;
      c.strokeStyle = KD.metal; c.lineWidth = 3; c.beginPath(); c.moveTo(xc, yi); c.lineTo(xc, yg); c.stroke();
      const hc = HC * ppm, dc = DC * ppm, ytc = yg + 6;
      c.strokeStyle = KD.rubber; c.lineWidth = 1.5; c.beginPath(); c.moveTo(xc, yg); c.lineTo(xc, ytc); c.stroke();
      Drawings.block(c, xc, ytc + hc, dc, hc, cylinder.col);
      // beaker on a lab jack: the surface of the liquid is at f of the cylinder's height from its bottom
      const ysl = ytc + hc - immersion() / 100 * hc, depth = 0.13 * ppm, bw2 = 0.06 * ppm;
      const ybb = ysl + depth;                                                 // bottom of the beaker
      const inner = Drawings.tank(c, xc - bw2, ysl - 0.04 * ppm, xc + bw2, ybb, ysl, ld.rho === 790 ? 'glass' : 'water', 4);
      Drawings.block(c, xc, ytc + hc, dc, hc, cylinder.col);                      // the cylinder redrawn in front of the liquid
      Drawings.liquid(c, inner, ysl, ld.rho === 790 ? 'glass' : 'water', 0.35 * ld.a);
      c.fillStyle = KD.metal; c.fillRect(xc - bw2 - 10, ybb + 4, 2 * bw2 + 20, 6);                       // top plate of the lab jack
      c.strokeStyle = KD.metal; c.lineWidth = 3; c.beginPath();                                          // scissors
      c.moveTo(xc - bw2, ybb + 10); c.lineTo(xc + bw2, yf); c.moveTo(xc + bw2, ybb + 10); c.lineTo(xc - bw2, yf); c.stroke();
      c.fillStyle = KD.metal; c.fillRect(xc - bw2 - 10, yf - 6, 2 * bw2 + 20, 6);
      lab(c, ld.name, xc + bw2 + 12, ysl + 16);
      // forces on the cylinder, beside it
      const k = 6, xa = xc + dc / 2 + 26, ym = ytc + hc / 2;
      arrow(c, xa, ytc, xa, ytc - f.T * k, C.F, { width: 3.5 });
      Lab.vlabel(c, 'T', xa + 16, ytc - f.T * k / 2, C.F);
      arrow(c, xa + 40, ym, xa + 40, ym + f.P * k, C.F, { width: 3.5 });
      Lab.vlabel(c, 'P', xa + 56, ym + f.P * k / 2, C.F);
      if (f.FA > 0.05) { arrow(c, xa + 80, ytc + hc, xa + 80, ytc + hc - f.FA * k, C.F, { width: 3.5 }); Lab.vlabel(c, 'F', xa + 98, ytc + hc - f.FA * k / 2, C.F, 'A'); }
      text(c, num(f.T, 2) + ' N', xc - 26, y0 + hb / 2, { align: 'right', color: C.ink, font: BIG });
    }
  });
  $('r-dyn').addEventListener('input', () => { report(); sim.render(); });
  seg([...document.querySelectorAll('[data-cylinder]')], b => { cylinder = CYLINDERS[+b.dataset.cylinder]; report(); sim.render(); });
  seg([...document.querySelectorAll('[data-ld]')], b => { ld = LD[+b.dataset.ld]; report(); sim.render(); });
  report();
}

/* ---------- S11. Float or sink ----------
   Four cubes of side l = 0.10 m (V = 1 dm³) dropped from 15 cm above the surface into a tank with 45 cm of liquid.
   Vertical motion of each cube; z = depth of the lower face below the surface (positive downwards):
   m a = m g − ρ_f g l² s − b v (s/l) − ½ ρ_f C l² v|v| (s/l), with s = submerged part (between 0 and l),
   b = 6 N·s/m and C = 1.2: the drag of the liquid, covered in the next chapter, damps the oscillations.
   A little "added mass", 0.5 ρ_f l² s, is added to the mass, because a body moving in a liquid
   must also move the liquid around it. On the bottom the cube stops. Integration in 1 ms steps.
   Arrows: weight and buoyant force from the centre of the cube, 4 px per newton (at most 110 px; the weight of the iron, 77 N, is cut and dashed). */
{
  const l = 0.10, D = 0.45, Z0 = -0.15;              // Z0: at the start the lower face is 15 cm above the surface
  const CUBES = [
    { name: 'sughero', rho: 240, col: 'rope' },
    { name: 'legno', rho: 500, col: 'wood' },
    { name: 'ghiaccio', rho: 917, col: 'glass' },
    { name: 'ferro', rho: 7870, col: 'metal' }
  ];
  const LG = [{ name: 'acqua dolce', rho: 1000, a: 0.85 }, { name: 'acqua di mare', rho: 1030, a: 0.95 }, { name: 'alcol', rho: 790, a: 0.5 }];
  let lg = LG[0], forces = true, roT = 0;
  const ro = $('ro-float');
  const reset = () => CUBES.forEach(q => { q.z = Z0; q.v = 0; });
  reset();
  const s = q => Math.max(0, Math.min(l, q.z));                       // submerged part of cube q
  function report() {
    ro.textContent = CUBES.map(q => {
      const name = q.name.charAt(0).toUpperCase() + q.name.slice(1);
      if (q.z >= D - 1e-4) return name + ': a fondo';
      if (q.z < 0) return name + ': in aria';
      return name + ': ' + num(100 * s(q) / l, 0) + '% immerso';
    }).join(' · ');
  }
  const sim = Lab.create($('fig-float'), {
    step(S, dt) {
      const n = Math.round(dt / 0.001);
      for (const q of CUBES) for (let i = 0; i < n; i++) {
        const m = q.rho * l ** 3, si = s(q), fr = si / l, rf = lg.rho;
        const F = m * g - rf * g * l * l * si - 6 * q.v * fr - 0.5 * rf * 1.2 * l * l * q.v * Math.abs(q.v) * fr;
        q.v += F / (m + 0.5 * rf * l * l * si) * 0.001;
        q.z += q.v * 0.001;
        if (q.z > D) { q.z = D; q.v = 0; }
      }
      roT += dt; if (roT > 0.1) { roT = 0; report(); }
    },
    draw(S, c) {
      const { W, H } = S, KD = Drawings.colours();
      const yb = H - 18, ppm = Math.min((yb - 40) / 0.72, W / 1.4), ys = yb - D * ppm, yt = ys - 0.1 * ppm;
      const x0 = 24, x1 = W - 24, s0 = l * ppm;
      Drawings.tank(c, x0, yt, x1, yb, null);
      Drawings.liquid(c, () => c.rect(x0, yt, x1 - x0, yb - yt), ys, 'water', 0.85 * lg.a);
      CUBES.forEach((q, i) => {
        const cx = x0 + (x1 - x0) * (i + 0.5) / 4, ybase = ys + q.z * ppm;
        c.fillStyle = KD[q.col]; c.beginPath(); Drawings.rr(c, cx - s0 / 2, ybase - s0, s0, s0, 4); c.fill();
        if (q.col === 'glass') { c.strokeStyle = alpha(C.obj, 0.35); c.lineWidth = 1.5; c.stroke(); c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(cx - s0 / 2 + 5, ybase - s0 + 5, s0 * 0.35, 4); }
        if (q.col === 'wood') { c.strokeStyle = 'rgba(0,0,0,.2)'; c.lineWidth = 1; c.beginPath(); for (const t of [0.3, 0.55, 0.8]) { c.moveTo(cx - s0 / 2 + 4, ybase - s0 * t); c.lineTo(cx + s0 / 2 - 4, ybase - s0 * t + 2); } c.stroke(); }
        if (q.col === 'rope') { c.fillStyle = 'rgba(0,0,0,.16)'; for (const [a, b] of [[0.3, 0.3], [0.7, 0.45], [0.45, 0.75], [0.2, 0.8], [0.75, 0.15]]) { c.beginPath(); c.arc(cx - s0 / 2 + a * s0, ybase - s0 + b * s0, 2, 0, 7); c.fill(); } }
        lab(c, q.name, cx, Math.min(yt - 14, ybase - s0 - 12), 'center', C.ink);
        if (forces) {
          const m = q.rho * l ** 3, P = m * g, FA = lg.rho * g * l * l * s(q), k = 4, cy = ybase - s0 / 2;
          const Lp = Math.min(110, P * k, H - cy - 6);
          arrow(c, cx - 8, cy, cx - 8, cy + Lp, C.F, { width: 3.5, dash: P * k > Lp + 1 ? [10, 4] : null });
          if (FA * k > 3) arrow(c, cx + 8, cy, cx + 8, cy - FA * k, C.F, { width: 3.5 });
          Lab.vlabel(c, 'P', cx - 24, cy + Lp - 6, C.F);
          if (FA * k > 3) Lab.vlabel(c, 'F', cx + 26, cy - FA * k + 8, C.F, 'A');
        }
      });
      Drawings.liquid(c, () => c.rect(x0, yt, x1 - x0, yb - yt), ys, 'water', 0.25 * lg.a);    // film over the submerged parts
      lab(c, lg.name + ' (' + lg.rho + ' kg/m³)', x0 + 10, yb - 14);
    }
  });
  seg([...document.querySelectorAll('[data-lg]')], b => { lg = LG[+b.dataset.lg]; reset(); report(); sim.play(); });
  $('b-float').addEventListener('click', () => { reset(); report(); sim.play(); });
  $('c-float-forces').addEventListener('change', e => { forces = e.target.checked; sim.render(); });
  report();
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
