/* Simulations of the chapter "La temperatura e il calore" (thermology).
   Each { } block is an independent simulation, bound to a <div class="fig"> in termologia.html.
   Shared conventions (the same as in the other chapters):
   - physical quantities are in SI units (m, kg, s, J, W), temperatures in °C unless the name says K;
     conversion to pixels happens only when drawing;
   - on screen y grows downwards;
   - st holds the state of the simulation, step() advances it by dt seconds of real time, draw() draws it;
     many simulations run faster than real time: the factor is written in each block (and in the figure caption);
   - temperatures are shown with a colour scale from Drawings role "cold" (teal) to "hot" (orange):
     red and blue stay reserved for forces and velocities;
   - objects come from js/drawings.js (thermometer, burner, pot, beaker, calorimeter, iceCube, heater), people from js/people.js.
   Data used throughout: water c = 4186 J/(kg·°C), ice c = 2100, latent heat of fusion of ice 3.34e5 J/kg,
   latent heat of vaporization of water 2.26e6 J/kg, g = 9.8 m/s². */
{
const $ = id => document.getElementById(id);
const { C, arrow, text, alpha, num } = Lab;
const UIF = '600 13px "Atkinson Hyperlegible Next", system-ui, sans-serif';
const BIG = '600 18px "Atkinson Hyperlegible Next", system-ui, sans-serif';
const C_WATER = 4186, C_ICE = 2100, L_FUSION = 3.34e5, L_VAPOR = 2.26e6, g = 9.8;

// Group of exclusive buttons (only one pressed): updates aria-pressed and calls on(button)
function seg(btns, on) {
  btns.forEach(b => b.addEventListener('click', () => {
    btns.forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
    on(b);
  }));
}

// Descriptive label in grey (or in colour col), with a halo in the background colour
const lab = (c, s, x, y, align = 'left', col = C.muted, font = UIF) => text(c, s, x, y, { align, color: col, font });
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
// temperature with the Italian decimal comma, d decimals
const deg = (t, d = 0) => num(t, d) + ' °C';

// Colours: 'rgb(r, g, b)' strings are mixed channel by channel (f = 0 → a, f = 1 → b)
function rgb(s) { const m = String(s).match(/[\d.]+/g) || [0, 0, 0]; return [+m[0], +m[1], +m[2]]; }
function mix(a, b, f) {
  const A = rgb(a), B = rgb(b); f = clamp(f, 0, 1);
  return 'rgb(' + A.map((v, i) => Math.round(v + (B[i] - v) * f)).join(',') + ')';
}
// colour of temperature t on the scale from t0 (fully "cold") to t1 (fully "hot"), passing through the pale
// "light" colour in the middle, so that mid temperatures look neutral instead of a muddy mix of the two
const tempColour = (t, t0, t1) => {
  const K = Drawings.colours(), f = clamp((t - t0) / (t1 - t0), 0, 1);
  return f < 0.5 ? mix(K.cold, K.light, 2 * f) : mix(K.light, K.hot, 2 * f - 1);
};

/* Graph axes in the rectangle (x, y, w, h) of the canvas. o = { x0, x1, y0, y1 } (data ranges),
   xs, ys (spacing of the grid lines, data units), fx, fy (label formats), xl, yl (axis titles).
   Returns { X, Y }: functions from data to pixels. */
function axes(c, x, y, w, h, o) {
  const X = v => x + (v - o.x0) / (o.x1 - o.x0) * w, Y = v => y + h - (v - o.y0) / (o.y1 - o.y0) * h;
  c.save();
  c.strokeStyle = C.grid; c.lineWidth = 1; c.beginPath();
  for (let v = Math.ceil(o.x0 / o.xs) * o.xs; v <= o.x1 + 1e-9; v += o.xs) { c.moveTo(Math.round(X(v)) + .5, y); c.lineTo(Math.round(X(v)) + .5, y + h); }
  for (let v = Math.ceil(o.y0 / o.ys) * o.ys; v <= o.y1 + 1e-9; v += o.ys) { c.moveTo(x, Math.round(Y(v)) + .5); c.lineTo(x + w, Math.round(Y(v)) + .5); }
  c.stroke();
  c.strokeStyle = C.muted; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + h); c.lineTo(x + w, y + h); c.stroke();
  c.restore();
  const every = o.every || 1;
  let i = 0;
  for (let v = Math.ceil(o.x0 / o.xs) * o.xs; v <= o.x1 + 1e-9; v += o.xs, i++) if (i % every === 0) lab(c, o.fx(v), X(v), y + h + 12, 'center');
  i = 0;
  for (let v = Math.ceil(o.y0 / o.ys) * o.ys; v <= o.y1 + 1e-9; v += o.ys, i++) if (i % (o.everyY || 1) === 0) lab(c, o.fy(v), x - 6, Y(v), 'right');
  if (o.xl) lab(c, o.xl, x + w, y + h - 10, 'right', C.ink);
  if (o.yl) lab(c, o.yl, x + 6, y + 8, 'left', C.ink);
  return { X, Y };
}
// polyline through the points pts = [[x, y], ...] (already in pixels)
function line(c, pts, col, w = 2.5, dash = null) {
  if (pts.length < 2) return;
  c.save(); c.strokeStyle = col; c.lineWidth = w; c.lineJoin = 'round'; c.lineCap = 'round';
  if (dash) c.setLineDash(dash);
  c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke(); c.restore();
}
// rounded speech bubble centred at (x, y) with text s; the border takes colour col
function bubble(c, s, x, y, col) {
  c.save(); c.font = BIG;
  const w = c.measureText(s).width + 22, h = 32;
  c.fillStyle = C.paper; c.strokeStyle = col; c.lineWidth = 2.5;
  Lab.rrect(c, x - w / 2, y - h / 2, w, h, 12); c.fill(); c.stroke();
  c.beginPath(); c.moveTo(x - 7, y + h / 2 - 1); c.lineTo(x, y + h / 2 + 9); c.lineTo(x + 7, y + h / 2 - 1); c.fill();
  c.beginPath(); c.moveTo(x - 7, y + h / 2); c.lineTo(x, y + h / 2 + 9); c.lineTo(x + 7, y + h / 2); c.stroke();
  c.fillStyle = C.ink; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, x, y + 1);
  c.restore();
}
// rising bubbles in boiling water: n bubbles in the rectangle (x0..x1, y0..y1), animated by time t (s)
function boil(c, x0, x1, y0, y1, t, n = 10, a = 0.7) {
  c.save(); c.fillStyle = 'rgba(255,255,255,' + a + ')';
  for (let i = 0; i < n; i++) {
    const f = ((t * (0.5 + 0.13 * (i % 4)) + i * 0.37) % 1), x = x0 + (x1 - x0) * ((i * 0.618) % 1) + 3 * Math.sin(8 * t + i);
    const y = y1 - f * (y1 - y0), r = 1.5 + 2.5 * f;
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  }
  c.restore();
}
// wisps of steam rising from (x, y): n wavy strokes, animated by time t, opacity a
function steam(c, x, y, w, t, a = 0.5, n = 3) {
  c.save(); c.strokeStyle = alpha(C.muted, a); c.lineWidth = 3; c.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const xi = x + (i - (n - 1) / 2) * w / n, ph = t * 2 + i * 1.3;
    c.beginPath();
    for (let k = 0; k <= 12; k++) { const yy = y - k * 4.5, xx = xi + 5 * Math.sin(ph + k * 0.5); k ? c.lineTo(xx, yy) : c.moveTo(xx, yy); }
    c.stroke();
  }
  c.restore();
}

/* ---------- S1. Three basins (at the top of the page) ----------
   Water at 10, 30 and 45 °C. Each hand has a skin temperature Ts (°C) that relaxes towards the temperature
   of the water it is in, with time constant 3 s (in the air, towards 25 °C with 30 s): a crude model of the skin adapting.
   What the hand feels depends on the difference between water and skin, i.e. on the heat flowing into or out of the skin:
   above +1.5 °C "warm", below −1.5 °C "cold", beyond ±6 °C "very" warm or cold.
   Hands: drawn pointing down, with the forearm coming from the top of the figure; they can be dragged
   and, when released, drop into the nearest basin. */
{
  const TW = [10, 30, 45], NAMES = ['fredda', 'tiepida', 'calda'];
  // hands: side −1 = left, +1 = right; b = basin; x = current horizontal position (px), lift = 0 (in the water) … 1 (raised)
  const hands = [{ side: -1, b: 0, Ts: 10, x: null, lift: 0, name: 'sinistra' }, { side: 1, b: 2, Ts: 45, x: null, lift: 0, name: 'destra' }];
  let grabbed = null, layout = null, roT = 0;
  const ro = $('ro-basins');
  // where each hand goes in basin b: left or right of the centre, so the two hands do not overlap
  const target = (h, b) => layout.cx[b] + h.side * layout.bw * 0.2;
  function feel(h) {
    if (h.lift > 0.3) return ['in aria', C.muted];
    const d = TW[h.b] - h.Ts, K = Drawings.colours();
    if (d > 6) return ['molto calda!', K.hot];
    if (d > 1.5) return ['calda', K.hot];
    if (d < -6) return ['molto fredda!', K.cold];
    if (d < -1.5) return ['fredda', K.cold];
    return ['né calda né fredda', C.muted];
  }
  function report() {
    ro.textContent = hands.map(h => 'Mano ' + h.name + ': pelle a ' + deg(h.Ts) +
      (h.lift > 0.3 ? ', fuori dall\'acqua.' : ', nell\'acqua ' + NAMES[h.b] + ' a ' + deg(TW[h.b]) + ': la sente ' + feel(h)[0].replace('!', '') + '.')).join(' ');
  }
  const sim = Lab.create($('fig-basins'), {
    resize(S) {
      const bw = Math.min(S.W / 3 - 24, 190);
      layout = { bw, cx: [S.W / 6, S.W / 2, 5 * S.W / 6] };
      for (const h of hands) if (h.x === null || !S.drag) h.x = target(h, h.b);
    },
    step(S, dt) {
      for (const h of hands) {
        if (h !== grabbed) {
          const tx = target(h, h.b), d = tx - h.x;
          h.x += Math.sign(d) * Math.min(Math.abs(d), 420 * dt);
          h.lift = Math.abs(tx - h.x) > 2 ? Math.min(1, h.lift + 4 * dt) : Math.max(0, h.lift - 3 * dt);
        }
        const env = h.lift > 0.3 ? 25 : TW[h.b], tau = h.lift > 0.3 ? 30 : 3;
        h.Ts += (env - h.Ts) * (1 - Math.exp(-dt / tau));
      }
      roT += dt; if (roT > 0.25) { roT = 0; report(); }
    },
    draw(S, c) {
      const { W, H } = S, { bw, cx } = layout, yb = H - 14, bh = Math.min(0.36 * H, 120), ys = yb - bh * 0.78;
      // basins: water tinted with its temperature, a small thermometer and the label
      for (let i = 0; i < 3; i++) {
        Drawings.tank(c, cx[i] - bw / 2, yb - bh, cx[i] + bw / 2, yb, ys, tempColour(TW[i], 5, 50), 8);
        const tx = cx[i] + bw / 2 - 16;
        Drawings.thermometer(c, tx, ys - 46, yb - 16, yb - 16 - (TW[i] + 5) / 55 * (yb - ys + 30), 5);
        lab(c, (W < 600 ? '' : 'acqua a ') + deg(TW[i]), cx[i] - bw / 2 + 10, yb - 18, 'left', C.ink);
      }
      // hands: forearm from the top edge, hand pointing down; the depth depends on lift
      const u = Math.min(bh * 0.6, H * 0.24) / 34;                           // hand scale: the hand is about 34·u px long
      for (const h of hands) {
        const yw = ys - 34 * u * 0.55 - h.lift * (bh * 0.75);                    // wrist height: fingertips below the surface
        c.save(); c.fillStyle = Drawings.colours()[h.side < 0 ? 'fabric' : 'fabric2'];
        Lab.rrect(c, h.x - 11 * u, -20, 22 * u, yw + 20 - 12 * u, 8 * u); c.fill(); c.restore();       // sleeve
        c.save(); c.fillStyle = '#c69c7b'; c.fillRect(h.x - 8 * u, yw - 14 * u, 16 * u, 16 * u); c.restore(); // wrist
        c.save(); c.translate(h.x, yw); if (h.side > 0) c.scale(-1, 1);
        People.drawHand(c, 0, 0, Math.PI / 2, u * 430, '#c69c7b'); c.restore();
        // water over the submerged part of the fingers, so the hand looks inside the basin
        if (h.lift < 0.5) Drawings.liquid(c, () => c.rect(h.x - 18 * u, ys, 36 * u, yb - ys - 8), ys, tempColour(TW[h.b], 5, 50), 0.45);
        const [s, col] = feel(h);
        c.font = BIG; const half = c.measureText(s).width / 2 + 14;
        // with both hands in the same basin the bubbles move apart (and on phones, where they are too wide, one goes lower)
        const same = hands[0].b === hands[1].b && h.lift < 0.3 && hands[1 - hands.indexOf(h)].lift < 0.3;
        const bx = h.x + (same ? h.side * half * 0.7 : 0), stagger = same && W < 600 && h.side > 0 ? 40 : 0;
        bubble(c, s, clamp(bx, half + 4, W - half - 4), Math.max(22, yw - 24 * u) + stagger, col);
      }
    },
    hover(S, p) { return hands.some(h => Math.abs(p.x - h.x) < 30 && p.y < S.H - 40); },
    down(S, p) {
      let best = null, bd = 40;
      for (const h of hands) { const d = Math.abs(p.x - h.x); if (d < bd && p.y < S.H - 30) { bd = d; best = h; } }
      if (!best) return false;
      grabbed = best; best.lift = 1;
    },
    move(S, p) { if (grabbed) grabbed.x = clamp(p.x, 20, S.W - 20); },
    up() {
      if (!grabbed) return;
      let b = 0, bd = 1e9;
      layout.cx.forEach((x, i) => { if (Math.abs(x - grabbed.x) < bd) { bd = Math.abs(x - grabbed.x); b = i; } });
      grabbed.b = b; grabbed = null; sim.play();
    }
  });
  $('b-basins-start').addEventListener('click', () => {
    hands[0].b = 0; hands[1].b = 2; hands[0].Ts = TW[0]; hands[1].Ts = TW[2];
    report(); sim.play();
  });
  $('b-basins-mid').addEventListener('click', () => { hands[0].b = 1; hands[1].b = 1; sim.play(); });
  report();
}

/* ---------- S2. Calibrating a thermometer ----------
   A liquid thermometer without a scale. The thermometer temperature Tth relaxes towards that of the bath it is in
   (time constant 1.2 s) or towards the room (20 °C, 4 s) when it is out. The column height is linear in Tth:
   fraction of the capillary f = (Tth + 15) / 130. The user marks the column at the ice point and at the steam point;
   the scale is then the linear map through the two marks, so marking before equilibrium gives a wrong scale.
   The mystery glass has a random temperature between 25 and 75 °C, chosen again at each restart. */
{
  const BATHS = [{ t: 0, name: 'ghiaccio fondente' }, { t: 100, name: 'acqua che bolle' }, { t: 50, name: 'bicchiere misterioso' }, { t: 20, name: 'aria della stanza' }];
  const frac = T => (T + 15) / 130;
  let place = 3, x = null, Tth = 20, marks = [], time = 0, roT = 0;
  const ro = $('ro-calibrate'), bMark = $('b-mark');
  const pick = () => { BATHS[2].t = 25 + Math.round(Math.random() * 50); };
  pick();
  const settled = () => Math.abs(Tth - BATHS[place].t) < 0.3;
  // temperature read on the user's scale (null if the scale is not finished)
  const reading = () => marks.length < 2 ? null : (frac(Tth) - marks[0]) / (marks[1] - marks[0]) * 100;
  function report() {
    let s;
    if (marks.length === 0) s = 'Metti il termometro nel ghiaccio fondente, aspetta che la colonna si fermi e segna lo 0.';
    else if (marks.length === 1) s = 'Ora mettilo nell\'acqua che bolle, aspetta e segna il 100.';
    else {
      const r = reading(), ok = Math.abs(marks[0] - frac(0)) < 0.004 && Math.abs(marks[1] - frac(100)) < 0.004;
      s = 'Termometro tarato: lo spazio fra le due tacche è diviso in 10 parti da 10 °C. Ora segna ' + num(r, 1) + ' °C.';
      if (!ok) s += ' Attenzione: almeno una tacca non era all\'equilibrio, o non era nel posto giusto, e la scala è spostata.';
      else if (place === 2 && settled()) s += ' È la temperatura del bicchiere misterioso.';
    }
    if (marks.length < 2 && place !== 3 && !settled()) s += ' La colonna si sta ancora muovendo…';
    ro.textContent = s;
  }
  const sim = Lab.create($('fig-calibrate'), {
    step(S, dt) {
      time += dt;
      const px = S.W * [0.4, 0.62, 0.84, 0.14][place];
      if (x === null) x = px;
      x += Math.sign(px - x) * Math.min(Math.abs(px - x), 360 * dt);
      const inside = Math.abs(px - x) < 2 && place !== 3;
      const env = inside ? BATHS[place].t : 20, tau = inside ? 1.2 : 4;
      Tth += (env - Tth) * (1 - Math.exp(-dt / tau));
      roT += dt; if (roT > 0.2) { roT = 0; report(); }
    },
    draw(S, c) {
      const { W, H } = S, yb = H - 16, bw = Math.min(W * 0.17, 110), bh = Math.min(H * 0.34, 140), ys = yb - bh * 0.72;
      if (x === null) x = W * [0.4, 0.62, 0.84, 0.14][place];
      Drawings.room(c, W, H, yb);
      Scenery.indoors(c, W, yb, [['picture', 0.85, 0.2, { up: 0.6 }]]);
      // ice bath: water with floating ice cubes
      const xi = W * 0.4, xb = W * 0.62, xm = W * 0.84;
      Drawings.beaker(c, xi, yb, bw, bh, ys, tempColour(0, 0, 100));
      [[-0.3, 0.1], [0.05, -0.05], [0.28, 0.12]].forEach(([dx, r]) => Drawings.iceCube(c, xi + dx * bw, ys + 4, bw * 0.2, r));
      // boiling water: beaker on a burner
      const yg = Drawings.burner(c, xb, yb, bw * 1.05, 1, time);
      Drawings.beaker(c, xb, yg, bw, bh * 0.85, yg - bh * 0.85 * 0.72, tempColour(100, 0, 100));
      boil(c, xb - bw / 2 + 8, xb + bw / 2 - 8, yg - bh * 0.85 * 0.7, yg - 6, time);
      steam(c, xb, yg - bh * 0.9, bw * 0.6, time, 0.35);
      // mystery glass
      Drawings.beaker(c, xm, yb, bw * 0.85, bh * 0.9, yb - bh * 0.9 * 0.7, tempColour(BATHS[2].t, 0, 100));
      lab(c, '?', xm, yb - bh * 0.45, 'center', C.ink, '700 26px "Atkinson Hyperlegible Next", system-ui, sans-serif');
      // the thermometer: the bulb goes to the bottom of the bath when inside, otherwise hangs above the table
      const px = W * [0.4, 0.62, 0.84, 0.14][place], inside = Math.abs(px - x) < 2 && place !== 3;
      const bathBottom = [yb - 18, yg - 18, yb - 18][place] || yb - 40;
      const lift = inside ? 0 : 40;
      const yBulb = (place === 3 ? yb - 60 : bathBottom) - lift, len = Math.min(H * 0.62, 260), yTop = yBulb - len;
      const capTop = yTop + 10, capBot = yBulb - 14, level = capBot - frac(Tth) * (capBot - capTop);
      Drawings.thermometer(c, x, yTop, yBulb, level, 9);
      // marks drawn by the user and, once calibrated, the scale divided in 10
      c.save(); c.strokeStyle = C.ink; c.lineWidth = 1.5;
      const yOf = f => capBot - f * (capBot - capTop);
      if (marks.length === 2) {
        for (let k = 0; k <= 10; k++) {
          const yy = yOf(marks[0] + (marks[1] - marks[0]) * k / 10);
          c.beginPath(); c.moveTo(x + 8, yy); c.lineTo(x + (k % 5 ? 14 : 19), yy); c.stroke();
          if (k % 5 === 0) lab(c, String(k * 10), x + 23, yy, 'left', C.ink);
        }
      } else marks.forEach((f, k) => {
        const yy = yOf(f);
        c.beginPath(); c.moveTo(x + 8, yy); c.lineTo(x + 19, yy); c.stroke();
        lab(c, k ? '100' : '0', x + 23, yy, 'left', C.ink);
      });
      c.restore();
    }
  });
  function updateButton() {
    bMark.textContent = ['Segna lo 0', 'Segna il 100', 'Termometro tarato'][marks.length];
    bMark.disabled = marks.length === 2;
  }
  seg([...document.querySelectorAll('[data-bath]')], b => { place = +b.dataset.bath; report(); sim.play(); });
  bMark.addEventListener('click', () => { if (marks.length < 2) marks.push(frac(Tth)); updateButton(); report(); sim.render(); });
  $('b-calibrate-reset').addEventListener('click', () => { marks = []; pick(); updateButton(); report(); sim.render(); });
  updateButton(); report();
}

/* ---------- S3. Three scales side by side ----------
   Celsius t, Kelvin T = t + 273.15, Fahrenheit tF = 1.8 t + 32, drawn at the same height for the same temperature:
   one vertical pixel scale from −285 °C to 125 °C is shared by the three columns. A few notable temperatures are marked. */
{
  const NOTABLE = [[-273.15, 'zero assoluto'], [-196, 'l\'azoto liquido bolle'], [-78.5, 'il ghiaccio secco sublima'], [0, 'il ghiaccio fonde'], [37, 'corpo umano'], [100, 'l\'acqua bolle']];
  const ro = $('ro-scales');
  let t = 20;
  const sim = Lab.create($('fig-scales'), {
    draw(S, c) {
      const { W, H } = S, y0 = H - 26, y1 = 26, Y = v => y0 - (v + 285) / 410 * (y0 - y1);
      const narrow = W < 560, cols = narrow ? [0.11, 0.26, 0.41] : [0.14, 0.3, 0.46], xs = cols.map(f => f * W);
      const SC = [
        { name: '°C', v: t, tick: 50, lab: 100, f: v => v, inv: v => v },
        { name: 'K', v: t + 273.15, tick: 50, lab: 100, f: v => v - 273.15, inv: v => v + 273.15 },
        { name: '°F', v: 1.8 * t + 32, tick: 50, lab: 100, f: v => (v - 32) / 1.8, inv: v => 1.8 * v + 32 }
      ];
      // notable temperatures: dashed lines across the three scales, label on the right
      c.save(); c.setLineDash([3, 5]); c.strokeStyle = alpha(C.muted, 0.6); c.lineWidth = 1;
      for (const [v] of NOTABLE) { c.beginPath(); c.moveTo(xs[0] - 20, Y(v)); c.lineTo(xs[2] + 40, Y(v)); c.stroke(); }
      c.restore();
      NOTABLE.forEach(([v, s]) => lab(c, s, xs[2] + 46, Y(v) + (v === 37 ? -4 : v === 0 ? 5 : 0)));
      SC.forEach((sc, i) => {
        const x = xs[i];
        Drawings.thermometer(c, x, y1 - 6, y0 + 4, Y(t), 7);
        lab(c, sc.name, x, 12, 'center', C.ink);
        // ticks every 50 units of this scale (labels every 100), converted to Celsius to find the height
        c.strokeStyle = C.muted; c.lineWidth = 1.2;
        const lo = Math.ceil(sc.inv(-285) / sc.tick) * sc.tick, hi = sc.inv(125);
        for (let v = lo; v <= hi; v += sc.tick) {
          const yy = Y(sc.f(v)); c.beginPath(); c.moveTo(x - 8, yy); c.lineTo(x - (v % sc.lab ? 13 : 17), yy); c.stroke();
          if (v % sc.lab === 0) lab(c, String(v), x - 20, yy, 'right');
        }
      });
      // current temperature: line across and values in the three scales
      c.save(); c.strokeStyle = C.ink; c.lineWidth = 1.5; c.beginPath(); c.moveTo(xs[0] - 6, Y(t)); c.lineTo(xs[2] + 6, Y(t)); c.stroke(); c.restore();
      SC.forEach((sc, i) => lab(c, num(sc.v, 1).replace(',0', ''), xs[i] + 10, Y(t) - 12, 'left', C.ink));
    }
  });
  Lab.range('r-scales', v => num(v, 1).replace(',0', '') + ' °C', v => {
    t = v;
    ro.textContent = 't = ' + num(t, 2) + ' °C   ·   T = ' + num(t + 273.15, 2) + ' K   ·   tF = ' + num(1.8 * t + 32, 1) + ' °F';
    sim.render();
  });
}

/* ---------- S4. Two bodies in contact ----------
   Two boxes of hard disks (equal masses, radius 4 px) in two dimensions, separated by a thin wall.
   Units: positions in px, speeds in px/s. The temperature of a box is proportional to the mean kinetic energy
   of its particles: T (K) = 300 · <v²> / V0², with V0 = 85 px/s. Speeds start from the 2D equilibrium
   (Rayleigh) distribution of the chosen temperature.
   Collisions between disks are elastic; collisions with the outer walls just reflect.
   The middle wall passes on the collisions: when a particle hits it, it shares its kinetic energy with a particle
   picked at random on the other side, splitting the total k1 + k2 at random (uniform fraction; the directions
   of motion do not change). This keeps the total energy constant and leads the two boxes to the same mean energy,
   i.e. to the same temperature.
   The temperatures shown are smoothed with a 1 s moving average, because with few particles they fluctuate. */
{
  const V0 = 85, R = 4, NBASE = 34;
  let P = [], size = 1, time = 0, hist = [], sm = [0, 0], recT = 0, roT = 0, box = null;
  const ro = $('ro-contact');
  const tl = Lab.range('r-contact-l', v => deg(v)), tr = Lab.range('r-contact-r', v => deg(v));
  // mean temperature (K) of the particles of side s (0 = left, 1 = right)
  const tempK = s => { let e = 0, n = 0; for (const p of P) if (p.s === s) { e += p.vx * p.vx + p.vy * p.vy; n++; } return 300 * e / n / V0 / V0; };
  function reset(S) {
    const W = S.W, Hb = S.H - 160, nL = NBASE * size, nR = NBASE;
    const x0 = 14, x1 = W - 14, xm = x0 + (x1 - x0) * nL / (nL + nR);
    box = { x0, x1, xm, y0: 14, y1: 14 + Hb };
    P = [];
    for (const [s, n, T] of [[0, nL, tl() + 273.15], [1, nR, tr() + 273.15]]) {
      const a = s ? xm + 3 + R : x0 + R, b = s ? x1 - R : xm - 3 - R;
      for (let i = 0; i < n; i++) {
        let x, y, ok, tries = 0;
        do { x = a + Math.random() * (b - a); y = box.y0 + R + Math.random() * (Hb - 2 * R); ok = P.every(q => (q.x - x) ** 2 + (q.y - y) ** 2 > 4 * R * R); } while (!ok && ++tries < 200);
        const sp = Math.sqrt(-2 * Math.log(1 - Math.random())) * V0 * Math.sqrt(T / 600), th = Math.random() * 2 * Math.PI;
        P.push({ x, y, vx: sp * Math.cos(th), vy: sp * Math.sin(th), s });
      }
    }
    time = 0; hist = []; sm = [tempK(0), tempK(1)]; recT = 0;
  }
  function report() {
    const nL = NBASE * size, te = (nL * (tl() + 273.15) + NBASE * (tr() + 273.15)) / (nL + NBASE) - 273.15;
    ro.textContent = 'Sinistra: ' + deg(sm[0] - 273.15) + '   ·   Destra: ' + deg(sm[1] - 273.15) +
      '   ·   Equilibrio atteso: ' + deg(te) + ' (la media delle temperature assolute, pesata con il numero di particelle).';
  }
  const sim = Lab.create($('fig-contact'), {
    resize(S) { reset(S); },
    step(S, dt) {
      const n = 3, h = dt / n, { x0, x1, xm, y0, y1 } = box;
      for (let k = 0; k < n; k++) {
        for (const p of P) {
          p.x += p.vx * h; p.y += p.vy * h;
          if (p.y < y0 + R) { p.y = y0 + R; p.vy = Math.abs(p.vy); }
          if (p.y > y1 - R) { p.y = y1 - R; p.vy = -Math.abs(p.vy); }
          if (p.s === 0 && p.x < x0 + R) { p.x = x0 + R; p.vx = Math.abs(p.vx); }
          if (p.s === 1 && p.x > x1 - R) { p.x = x1 - R; p.vx = -Math.abs(p.vx); }
          // the middle wall: reflect and share the energy at random with the wall
          const hit = p.s === 0 ? p.x > xm - 3 - R : p.x < xm + 3 + R;
          if (hit) {
            p.x = p.s === 0 ? xm - 3 - R : xm + 3 + R;
            p.vx = p.s === 0 ? -Math.abs(p.vx) : Math.abs(p.vx);
            const other = P.filter(q => q.s !== p.s), q = other[Math.floor(Math.random() * other.length)];
            const kp = 0.5 * (p.vx * p.vx + p.vy * p.vy), kq = 0.5 * (q.vx * q.vx + q.vy * q.vy), tot = kp + kq, k1 = Math.random() * tot;
            const sp = kp > 1e-9 ? Math.sqrt(k1 / kp) : 0, sq = kq > 1e-9 ? Math.sqrt((tot - k1) / kq) : 0;
            p.vx *= sp; p.vy *= sp; q.vx *= sq; q.vy *= sq;
          }
        }
        // elastic collisions between disks of the same box (equal masses: exchange the normal components)
        for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
          const a = P[i], b = P[j]; if (a.s !== b.s) continue;
          const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy;
          if (d2 > 4 * R * R || d2 < 1e-6) continue;
          const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
          if (rel <= 0) continue;
          a.vx -= rel * nx; a.vy -= rel * ny; b.vx += rel * nx; b.vy += rel * ny;
          const o = (2 * R - d) / 2; a.x -= nx * o; a.y -= ny * o; b.x += nx * o; b.y += ny * o;
        }
      }
      time += dt;
      const f = 1 - Math.exp(-dt / 1); sm[0] += (tempK(0) - sm[0]) * f; sm[1] += (tempK(1) - sm[1]) * f;
      recT += dt; if (recT > 0.25 && time < 60) { recT = 0; hist.push([time, sm[0] - 273.15, sm[1] - 273.15]); }
      roT += dt; if (roT > 0.3) { roT = 0; report(); }
    },
    draw(S, c) {
      const { W, H } = S, { x0, x1, xm, y0, y1 } = box, K = Drawings.colours();
      c.fillStyle = alpha(C.obj, 0.06); c.fillRect(x0, y0, x1 - x0, y1 - y0);
      c.strokeStyle = C.obj; c.lineWidth = 2; c.strokeRect(x0, y0, x1 - x0, y1 - y0);
      c.fillStyle = K.metal; c.fillRect(xm - 3, y0, 6, y1 - y0);
      for (const p of P) {
        const Tp = 300 * (p.vx * p.vx + p.vy * p.vy) / V0 / V0;
        c.fillStyle = tempColour(Tp, 120, 750); c.beginPath(); c.arc(p.x, p.y, R, 0, Math.PI * 2); c.fill();
      }
      // graph of the two temperatures in the first 60 s
      const gy = y1 + 26, gh = H - gy - 26;
      const { X, Y } = axes(c, 52, gy, W - 70, gh, { x0: 0, x1: 60, y0: -100, y1: 400, xs: 10, ys: 100, fx: v => v + ' s', fy: v => v + ' °C', yl: '' });
      const nL = NBASE * size, te = (nL * (tl() + 273.15) + NBASE * (tr() + 273.15)) / (nL + NBASE) - 273.15;
      line(c, [[X(0), Y(te)], [X(60), Y(te)]], C.muted, 1.2, [4, 4]);
      line(c, hist.map(h => [X(h[0]), Y(h[1])]), K.hot, 2.5);
      line(c, hist.map(h => [X(h[0]), Y(h[2])]), K.cold, 2.5);
      lab(c, 'sinistra', X(1), Y(tl()) + (tl() > tr() ? -10 : 12), 'left', C.ink);
      lab(c, 'destra', X(1), Y(tr()) + (tr() > tl() ? -10 : 12), 'left', C.ink);
    }
  });
  const restart = () => { reset(sim); report(); sim.play(); };
  $('r-contact-l').addEventListener('change', restart);
  $('r-contact-r').addEventListener('change', restart);
  seg([...document.querySelectorAll('[data-contact-size]')], b => { size = +b.dataset.contactSize; restart(); });
  $('b-contact').addEventListener('click', restart);
}

/* ---------- S5. The rod that gets longer ----------
   Δl = λ l0 ΔT, with ΔT = t − 20 °C (the length l0 is measured at 20 °C).
   λ in 1/°C: steel 12e-6, aluminium 23e-6, brass 19e-6, ordinary glass 9e-6.
   Scene: the rod is drawn with scale ppm (px per metre) so that 2 m fit; the elongation is magnified 20 times.
   The dial gauge reads up to 10 mm (Drawings.gauge, needle on a 270° arc).
   Graph: Δl (mm) against ΔT (°C) for the four materials, at the chosen length. */
{
  const MAT = [{ name: 'acciaio', l: 12e-6, role: 'metal' }, { name: 'alluminio', l: 23e-6, role: 'light' }, { name: 'ottone', l: 19e-6, role: 'paint' }, { name: 'vetro', l: 9e-6, role: 'glass' }];
  let mat = 0;
  const ro = $('ro-rod');
  let sim = null;                                                  // created below; the slider callbacks wait for it
  const L0 = Lab.range('r-rod-l', v => num(v, 1) + ' m', () => upd()), T = Lab.range('r-rod-t', v => deg(v), () => upd());
  const dl = (m, l, t) => MAT[m].l * l * (t - 20);
  function upd() {
    if (!sim) return;
    const d = dl(mat, L0(), T());
    ro.textContent = 'Δl = λ · l₀ · ΔT = ' + num(MAT[mat].l * 1e6, 0) + ' · 10⁻⁶ °C⁻¹ · ' + num(L0(), 1) + ' m · ' + num(T() - 20, 0) + ' °C = ' + num(d * 1000, 2) + ' mm';
    sim.render();
  }
  sim = Lab.create($('fig-rod'), {
    draw(S, c) {
      const { W, H } = S, K = Drawings.colours(), m = MAT[mat], l = L0(), t = T(), d = dl(mat, l, t);
      const sh = Math.min(170, H * 0.42), yr = sh * 0.5, x0 = 34, ppm = (W - x0 - 120) / 2.1, rh = 14;
      // wall with the clamp
      c.fillStyle = K.wall; c.fillRect(0, yr - 50, x0, 100);
      c.fillStyle = 'rgba(0,0,0,.15)'; for (let y = yr - 46; y < yr + 50; y += 12) c.fillRect(4, y, x0 - 8, 2);
      // rod: material colour mixed with "hot" as it warms; its length includes the magnified elongation
      const xe = x0 + l * ppm + d * 20 * ppm;
      c.fillStyle = mix(K[m.role], K.hot, (t - 20) / 260); Lab.rrect(c, x0, yr - rh / 2, xe - x0, rh, 4); c.fill();
      if (m.role === 'glass') { c.strokeStyle = alpha(C.obj, 0.4); c.lineWidth = 1; Lab.rrect(c, x0, yr - rh / 2, xe - x0, rh, 4); c.stroke(); }
      // flames under the rod, taller when hotter
      const pw = (t - 20) / 200;
      if (pw > 0.01) for (let x = x0 + 30; x < x0 + l * ppm - 20; x += 34) {
        const hh = 8 + 26 * pw;
        c.fillStyle = K.flame; c.beginPath(); c.moveTo(x - 6, yr + rh / 2 + 6 + hh); c.quadraticCurveTo(x - 6, yr + rh / 2 + 6 + hh * 0.4, x, yr + rh / 2 + 6); c.quadraticCurveTo(x + 6, yr + rh / 2 + 6 + hh * 0.4, x + 6, yr + rh / 2 + 6 + hh); c.fill();
      }
      // dial gauge: the plunger touches the end of the rod; the body stays where the rod ends at 20 °C
      const gx = x0 + l * ppm + 0.25 * ppm * 0 + 62, gr = 30;
      c.fillStyle = K.metal; c.fillRect(xe, yr - 3, gx - gr - xe, 6);
      Drawings.gauge(c, gx, yr, gr, d * 1000 / 10, num(d * 1000, 2));
      lab(c, 'mm', gx, yr + gr + 12, 'center');
      // length ruler
      lab(c, 'l₀ = ' + num(l, 1) + ' m', x0 + l * ppm / 2, yr - 26, 'center', C.ink);
      // graph Δl–ΔT
      const gy = sh + 16, gh = H - gy - 28;
      const { X, Y } = axes(c, 56, gy, W - 76, gh, { x0: 0, x1: 200, y0: 0, y1: 10, xs: 25, ys: 2, every: 2, fx: v => v + ' °C', fy: v => v + ' mm', xl: 'ΔT', yl: 'Δl' });
      MAT.forEach((q, i) => {
        const end = Math.min(200, 10 / (q.l * l * 1000));
        line(c, [[X(0), Y(0)], [X(end), Y(q.l * l * end * 1000)]], i === mat ? C.ink : alpha(C.muted, 0.6), i === mat ? 3 : 1.5);
        const lx = Math.min(end, 200) * 0.98;
        lab(c, q.name, X(lx), Y(q.l * l * lx * 1000) - 10, 'right', i === mat ? C.ink : C.muted);
      });
      c.fillStyle = C.ink; c.beginPath(); c.arc(X(t - 20), Y(d * 1000), 5, 0, Math.PI * 2); c.fill();
    }
  });
  seg([...document.querySelectorAll('[data-rod]')], b => { mat = +b.dataset.rod; upd(); });
  upd();
}

/* ---------- S6. The bimetallic thermostat ----------
   Room model (time in minutes; the simulation shows 1 minute per second):
   dT/dt = (25 °C · on − (T − 5 °C)) / 40 min, i.e. outside 5 °C, the heater alone would bring the room to 30 °C,
   time constant 40 min. The strip (brass below, steel above) bends upwards when it warms: tip deflection
   δ(T) proportional to T − 10 °C. It rests on a contact placed at δ(set): while δ(T) < δ(contact) the strip
   presses on it and the circuit is closed; with a play of ±0.4 °C (a real thermostat has a small snap action). */
{
  let T = 12, on = true, time = 0, hist = [], set = 20, roT = 0;
  const ro = $('ro-bimetal');
  Lab.range('r-bimetal', v => deg(v, 1), v => { set = v; });
  function report() { ro.textContent = 'Stanza: ' + deg(T, 1) + '   ·   Stufetta ' + (on ? 'accesa' : 'spenta') + '   ·   Tempo: ' + Math.floor(time) + ' min'; }
  const sim = Lab.create($('fig-bimetal'), {
    step(S, dt) {
      const n = 4, h = dt / n;                                          // dt seconds of real time = dt minutes
      for (let i = 0; i < n; i++) {
        T += (25 * (on ? 1 : 0) - (T - 5)) / 40 * h;
        if (on && T > set + 0.4) on = false;
        else if (!on && T < set - 0.4) on = true;
      }
      time += dt;
      hist.push([time, T, on]); while (hist.length && hist[0][0] < time - 120) hist.shift();
      roT += dt; if (roT > 0.3) { roT = 0; report(); }
    },
    draw(S, c) {
      const { W, H } = S, K = Drawings.colours(), sh = Math.min(250, H * 0.56), narrow = W < 560;
      // the room: walls tinted by temperature, window, heater on the floor
      const rw = narrow ? W * 0.44 : W * 0.4;
      c.fillStyle = mix(K.backdrop, K.hot, (T - 10) / 40); c.fillRect(0, 0, rw, sh);
      c.fillStyle = K.wall; c.fillRect(0, sh - 14, rw, 14);
      c.fillStyle = alpha(K.glass, 0.7); Lab.rrect(c, rw * 0.12, sh * 0.16, rw * 0.3, sh * 0.34, 4); c.fill();
      lab(c, 'fuori 5 °C', rw * 0.27, sh * 0.16 + sh * 0.17, 'center');
      Drawings.heater(c, rw * 0.7, sh - 14, rw * 0.36, sh * 0.32, on ? 1 : 0);
      // small thermostat box on the wall, and the zoom lines
      const bx = rw * 0.7, by = sh * 0.3;
      c.fillStyle = K.light; Lab.rrect(c, bx - 14, by - 10, 28, 20, 4); c.fill();
      c.strokeStyle = alpha(C.muted, 0.5); c.lineWidth = 1; c.setLineDash([3, 3]);
      c.beginPath(); c.moveTo(bx + 14, by - 10); c.lineTo(rw + 10, 10); c.moveTo(bx + 14, by + 10); c.lineTo(rw + 10, sh - 10); c.stroke(); c.setLineDash([]);
      lab(c, deg(T, 1), 10, 14, 'left', C.ink);
      // zoom on the bimetallic strip
      const zx = rw + 10, zw = W - zx - 10;
      c.fillStyle = C.panel; Lab.rrect(c, zx, 10, zw, sh - 20, 10); c.fill();
      const ax = zx + zw * 0.12, ay = sh * 0.62, Ls = zw * 0.66;          // anchor and length of the strip (px)
      // strip shape: a circular arc whose total bending angle is 0.025 rad per °C above 10 °C (exaggerated)
      const shape = Tt => { const pts = [], k = 0.025 * (Tt - 10) / Ls, ds = Ls / 40; let x = ax, y = ay, th = 0;
        for (let i = 0; i <= 40; i++) { pts.push([x, y, th]); th = -k * (i + 1) * ds; x += Math.cos(th) * ds; y += Math.sin(th) * ds; } return pts; };
      const tipY = Tt => { const p = shape(Tt); return p[p.length - 1][1]; };
      // the strip rests on the contact when it would bend less than the contact allows
      const Tdraw = T < set ? set : T, pts = shape(Tdraw), tip = pts[pts.length - 1];
      const cy = tipY(set) + 9;                                          // contact just below the tip at the set temperature
      const layer = (off, col) => { c.strokeStyle = col; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath();
        pts.forEach(([x, y, th], i) => { const px = x - Math.sin(th) * off, py = y + Math.cos(th) * off; i ? c.lineTo(px, py) : c.moveTo(px, py); }); c.stroke(); };
      layer(-3.5, K.metal); layer(3.5, K.paint);
      c.fillStyle = K.rubber; c.fillRect(ax - 16, ay - 18, 16, 36);
      // contact screw
      const cx = tip[0];
      c.fillStyle = K.metal; c.fillRect(cx - 5, cy + 3, 10, sh - 20 - cy); c.fillStyle = K.paint; c.beginPath(); c.arc(cx, cy + 3, 6, 0, Math.PI * 2); c.fill();
      // wires to the heater: drawn in the ink colour, with the state written next to them
      lab(c, 'ottone', ax + 4, ay + 16); lab(c, 'acciaio', ax + 4, ay - 16);
      lab(c, on ? 'contatto chiuso: stufetta accesa' : 'contatto aperto: stufetta spenta', zx + zw / 2, sh - 24, 'center', C.ink);
      lab(c, 'contatto', cx - 10, cy + 18, 'right');
      // graph of the room temperature in the last 120 minutes
      const gy = sh + 14, gh = H - gy - 26, t0 = Math.max(0, time - 120);
      const { X, Y } = axes(c, 50, gy, W - 66, gh, { x0: t0, x1: t0 + 120, y0: 10, y1: 30, xs: 20, ys: 5, fx: v => Math.round(v) + ' min', fy: v => v + ' °C' });
      line(c, [[X(t0), Y(set)], [X(t0 + 120), Y(set)]], C.muted, 1.2, [4, 4]);
      line(c, hist.map(h => [X(h[0]), Y(h[1])]), K.hot, 2.5);
    }
  });
  $('b-bimetal').addEventListener('click', () => { T = 12; on = true; time = 0; hist = []; report(); sim.play(); });
  report();
}

/* ---------- S7. A lake in winter ----------
   Density of water near 4 °C: ρ(t) ≈ 999.972 − 0.0068 (t − 3.98)² kg/m³ (a good fit between 0 and 12 °C).
   The lake is a column 10 m deep split into 20 layers of 0.5 m; time unit 1 day, 4 days per second of real time.
   - Without ice, the surface layer exchanges heat with the air: dt_s/dt = −0.4/day · (t_s − t_air)
     (about 100 W/m² for 10 °C of difference, over a 0.5 m layer).
   - Convection: if a layer is denser than the one below, the two mix (equal temperatures); repeated until stable.
   - A small diffusion between neighbouring layers (0.03/day) smooths the profile.
   - Ice: when the surface would go below 0 °C it stays at 0 °C and ice grows; through the ice the heat flows
     by conduction, so dh/dt = k_ice (0 − t_air) / (h ρ_ice L) with k_ice = 2.2 W/(m·K): a few cm per day.
     With the air above 0 °C the ice melts at 1 cm per day per degree. */
{
  const N = 20, DZ = 0.5, rho = t => 999.972 - 0.0068 * (t - 3.98) ** 2;
  let L = [], ice = 0, day = 0, tAir = -5, roT = 0, time = 0;
  const ro = $('ro-lake');
  Lab.range('r-lake', v => deg(v), v => { tAir = v; });
  const reset = () => { L = new Array(N).fill(12); ice = 0; day = 0; };
  reset();
  function report() {
    ro.textContent = 'Giorno ' + Math.floor(day) + '.  Superficie: ' + (ice > 0.002 ? 'ghiaccio spesso ' + num(ice * 100, 0) + ' cm, acqua sotto a ' + deg(L[0], 1) : deg(L[0], 1)) + '.  Fondo: ' + deg(L[N - 1], 1) + '.';
  }
  function advance(dd) {
    if (ice > 0.002 || (L[0] < 0.05 && tAir < 0)) {
      if (tAir < 0) ice += 2.2 * (0 - tAir) / (Math.max(ice, 0.02) * 917 * L_FUSION) * 86400 * dd;
      else ice = Math.max(0, ice - 0.01 * tAir * dd);
      L[0] += (0 - L[0]) * Math.min(1, 0.3 * dd);                          // the water under the ice touches 0 °C
    } else {
      L[0] += -0.4 * (L[0] - tAir) * dd;
      if (L[0] < 0) L[0] = 0;
    }
    for (let i = 0; i < N - 1; i++) { const f = 0.03 * dd * (L[i + 1] - L[i]); L[i] += f; L[i + 1] -= f; }
    for (let pass = 0; pass < N; pass++) {
      let moved = false;
      for (let i = 0; i < N - 1; i++) if (rho(L[i]) > rho(L[i + 1]) + 1e-6) { const m = (L[i] + L[i + 1]) / 2; L[i] = m; L[i + 1] = m; moved = true; }
      if (!moved) break;
    }
  }
  const sim = Lab.create($('fig-lake'), {
    step(S, dt) {
      time += dt;
      const dd = dt * 4, n = Math.ceil(dd / 0.05);
      for (let i = 0; i < n; i++) advance(dd / n);
      day += dd;
      roT += dt; if (roT > 0.25) { roT = 0; report(); }
    },
    draw(S, c) {
      const { W, H } = S, K = Drawings.colours(), narrow = W < 560;
      // graph of the density (left; on phones on top)
      const gw = narrow ? W - 80 : W * 0.42, gh = narrow ? H * 0.36 : H - 70;
      const { X, Y } = axes(c, 62, 24, gw, gh, { x0: 0, x1: 12, y0: 999.45, y1: 1000.0, xs: 2, ys: 0.1, fx: v => v + ' °C', fy: v => num(v, 1), yl: 'ρ (kg/m³)' });
      const pts = []; for (let t = 0; t <= 12.01; t += 0.2) pts.push([X(t), Y(rho(t))]);
      line(c, pts, C.ink, 2.5);
      lab(c, 'massimo a 4 °C', X(4), Y(rho(4)) + 16, 'center');
      lab(c, 'ghiaccio: 917, molto più in basso', X(0) + 4, 24 + gh - 12, 'left');
      const dot = (t, full) => { c.beginPath(); c.arc(X(clamp(t, 0, 12)), Y(rho(clamp(t, 0, 12))), 6, 0, Math.PI * 2); c.lineWidth = 2.5; c.strokeStyle = tempColour(t, 0, 12); if (full) { c.fillStyle = tempColour(t, 0, 12); c.fill(); } c.stroke(); };
      dot(L[N - 1], false); dot(L[0], true);
      // the lake in section
      const lx0 = narrow ? 14 : W * 0.42 + 100, lx1 = W - 14, ly0 = narrow ? gh + 24 + 64 : 60, ly1 = H - 14, sky = ly0 - (narrow ? 30 : 50);
      c.fillStyle = mix(K.backdrop, K.cold, clamp(-tAir / 15, 0, 0.6)); c.fillRect(lx0, sky, lx1 - lx0, ly0 - sky);
      lab(c, 'aria ' + deg(tAir), lx0 + 8, sky + 12, 'left', C.ink);
      const lh = (ly1 - ly0) / N;
      const basin = () => { c.moveTo(lx0, ly0); c.lineTo(lx1, ly0); c.lineTo(lx1 - (lx1 - lx0) * 0.08, ly1); c.lineTo(lx0 + (lx1 - lx0) * 0.08, ly1); c.closePath(); };
      c.save(); c.beginPath(); basin(); c.clip();
      for (let i = 0; i < N; i++) { c.fillStyle = tempColour(L[i], 0, 12); c.fillRect(lx0, ly0 + i * lh, lx1 - lx0, lh + 1); }
      c.restore();
      c.fillStyle = K.wood; c.beginPath(); c.moveTo(lx0, ly0); c.lineTo(lx0 + (lx1 - lx0) * 0.08, ly1); c.lineTo(lx0, ly1); c.fill();
      c.beginPath(); c.moveTo(lx1, ly0); c.lineTo(lx1 - (lx1 - lx0) * 0.08, ly1); c.lineTo(lx1, ly1); c.fill();
      if (ice > 0.002) { const ih = Math.max(3, ice * (ly1 - ly0) / 10 * 2); c.fillStyle = K.ice; c.fillRect(lx0, ly0 - ih * 0.1, lx1 - lx0, ih); c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(lx0, ly0 - ih * 0.1, lx1 - lx0, 2); }
      // a fish near the bottom, swimming slowly
      const fx = lx0 + (lx1 - lx0) * (0.5 + 0.25 * Math.sin(time * 0.4)), fy = ly1 - lh * 2.2, fd = Math.cos(time * 0.4) > 0 ? 1 : -1;
      c.save(); c.translate(fx, fy); c.scale(fd, 1); c.fillStyle = K.paint;
      c.beginPath(); c.ellipse(0, 0, 14, 6, 0, 0, Math.PI * 2); c.fill(); c.beginPath(); c.moveTo(-12, 0); c.lineTo(-22, -7); c.lineTo(-22, 7); c.fill();
      c.fillStyle = K.rubber; c.beginPath(); c.arc(8, -1.5, 1.5, 0, Math.PI * 2); c.fill(); c.restore();
      lab(c, deg(L[0], 1), lx1 - 8, ly0 + lh * 1.2, 'right', C.ink);
      lab(c, deg(L[N - 1], 1), lx1 - (lx1 - lx0) * 0.1, ly1 - lh * 0.8, 'right', C.ink);
      if (ice > 0.002) lab(c, 'ghiaccio ' + num(ice * 100, 0) + ' cm', lx0 + 8, ly0 - 12, 'left', C.ink);
    }
  });
  $('b-lake').addEventListener('click', () => { reset(); report(); sim.play(); });
  report();
}

/* ---------- S8. Joule's paddle wheel ----------
   One weight M = 20 kg falls by h = 2 m at constant slow speed (0.4 m/s): the work M g h = 392 J goes
   to the 0.50 kg of water through the paddles, which raises its temperature by M g h / (m c) ≈ 0.19 °C per descent.
   Then the person rewinds the cord with the crank (1 m/s), with the paddles disengaged.
   Drawing: insulated vessel with a vertical shaft; the cord winds on a roller at the top of the shaft and runs
   over a pulley to the weight. The thermometer has a magnified scale, from 20 to 23 °C. */
{
  const M = 20, Hd = 2, MW = 0.5, T0 = 20;
  let pos = 0, phase = 'idle', queue = 0, n = 0, Tw = T0, ang = 0, time = 0;    // pos = 0 (top) … 1 (bottom)
  const ro = $('ro-joule');
  const PERSON = { pose: 'reaching', dir: -1, head: 'curly', torso: 'labcoat', shirt: 'fabric2', skin: '#8d5524', shoe: 'tennis', hair: 'hair' };
  function report() {
    const Wk = n * M * g * Hd + (phase === 'down' ? pos * M * g * Hd : 0), dT = Tw - T0;
    let s = 'Discese complete: ' + n + '.  Lavoro del peso: ' + num(Wk, 0) + ' J.  Temperatura dell\'acqua: ' + deg(Tw, 2) + ' (+' + num(dT, 2) + ' °C).';
    if (n > 0) s += '  Lavoro / (massa · aumento di temperatura) = ' + num(n * M * g * Hd / (MW * (n * M * g * Hd / (MW * C_WATER))), 0) + ' J/(kg · °C): per scaldare 1 g d\'acqua di 1 °C servono 4,19 J.';
    ro.textContent = s;
  }
  function go(k) { queue += k; if (phase === 'idle') { phase = pos > 0.5 ? 'up' : 'down'; } sim.play(); }
  const sim = Lab.create($('fig-joule'), {
    step(S, dt) {
      time += dt;
      if (phase === 'down') {
        const dp = 0.4 / Hd * dt * 2.5;                                   // 2.5× faster than 0.4 m/s, so a descent lasts 2 s
        const before = pos; pos = Math.min(1, pos + dp);
        Tw += (pos - before) * M * g * Hd / (MW * C_WATER);
        ang += dp * 40;
        if (pos >= 1) { n++; queue--; phase = 'up'; }
      } else if (phase === 'up') {
        pos = Math.max(0, pos - 1.0 / Hd * dt * 1.5);
        if (pos <= 0) phase = queue > 0 ? 'down' : 'idle';
      }
      report();
    },
    draw(S, c) {
      const { W, H } = S, K = Drawings.colours(), yf = H - 16;
      Drawings.room(c, W, H, yf);
      Scenery.indoors(c, W, yf, [['picture', 0.34, 0.19, { up: 0.68 }], ['bookcase', 0.91, 0.42, { wide: true }]]);
      const hp = Math.min(H * 0.62, 250), hand = People.hand(hp, PERSON);
      const vx = W * 0.5, vw = Math.min(W * 0.22, 150), vh = Math.min(H * 0.3, 130);
      const cal = Drawings.calorimeter(c, vx, yf, vw, vh, yf - vh * 0.75, tempColour(Tw, 18, 26));
      // shaft and paddles (their width oscillates with the rotation, seen from the side)
      const yr = yf + hand.y + 8;                                          // roller height = height of the hand
      c.fillStyle = K.metal; c.fillRect(vx - 3, yr, 6, cal.y1 - 6 - yr);
      for (const yy of [cal.y1 - 20, cal.y1 - 42]) { const w = (cal.x1 - cal.x0) * 0.36 * Math.cos(ang); c.fillStyle = K.metal; c.fillRect(vx - Math.abs(w), yy - 6, 2 * Math.abs(w), 12); }
      // roller and crank on top
      c.fillStyle = K.wood; Lab.rrect(c, vx - 16, yr - 10, 32, 28, 5); c.fill();
      // pulley on the left and the weight hanging from it
      const px = Math.max(40, vx - W * 0.33), py = yr - 4, pr = 14, drop = Math.min(yf - py - 70, H * 0.48), ppm = drop / Hd;
      Drawings.rope(c, [[vx - 16, yr - 6], [px, py - pr]]);
      Drawings.pulley(c, px, py, pr, -pos * 6, 4);
      const wy = py + 14 + pos * drop;
      Drawings.rope(c, [[px - pr, py], [px - pr, wy]]);
      Drawings.weight(c, px - pr, wy, 34, 46);
      lab(c, '20 kg', px - pr, wy + 58, 'center');
      // 2 m ruler next to the weight
      c.strokeStyle = C.muted; c.lineWidth = 1.5; c.beginPath(); c.moveTo(px + 26, py + 14); c.lineTo(px + 26, py + 14 + drop); c.stroke();
      for (const yy of [py + 14, py + 14 + drop]) { c.beginPath(); c.moveTo(px + 21, yy); c.lineTo(px + 31, yy); c.stroke(); }
      lab(c, '2 m', px + 34, py + 14 + drop / 2);
      // thermometer in the water, with a magnified scale 20–23 °C next to it
      const tx = cal.x1 - 14, tb = cal.y1 - 12, tt = yr - 60;
      const lev = tb - 16 - (Tw - 20) / 3 * (tb - 16 - tt - 10);
      Drawings.thermometer(c, tx, tt, tb, lev, 7);
      c.strokeStyle = C.ink; c.lineWidth = 1.2;
      for (let k = 0; k <= 6; k++) { const yy = tb - 16 - k / 6 * (tb - 16 - tt - 10); c.beginPath(); c.moveTo(tx + 6, yy); c.lineTo(tx + (k % 2 ? 11 : 15), yy); c.stroke(); if (k % 2 === 0) lab(c, String(20 + k / 2), tx + 18, yy, 'left', C.ink); }
      // the person: on the right of the vessel, the hand on the crank knob; turning sways the body a little
      const sway = phase === 'up' ? 6 * Math.sin(time * 9) : 0;
      const fx = vx + 16 + hand.x + 18 + sway;
      People.draw(c, fx, yf, hp, phase === 'up' ? PERSON : { ...PERSON, pose: 'standing' });
      c.strokeStyle = K.metal; c.lineWidth = 4; c.lineCap = 'round';
      const kx = phase === 'up' ? fx - hand.x : vx + 16 + 18;
      c.beginPath(); c.moveTo(vx, yr - 10); c.lineTo(vx, yr - 16); c.lineTo(kx, yr - 16); c.lineTo(kx, yr - 8); c.stroke();
    }
  });
  $('b-joule-1').addEventListener('click', () => go(1));
  $('b-joule-10').addEventListener('click', () => go(10));
  $('b-joule-reset').addEventListener('click', () => { pos = 0; phase = 'idle'; queue = 0; n = 0; Tw = T0; report(); sim.render(); });
  report();
}

/* ---------- S9. Same burner, different substances ----------
   Three equal burners give P = 500 W each. Equal masses m of water (c = 4186), olive oil (1970) and aluminium (900)
   start at 20 °C: dT/dt = P / (c m). Time runs 20 times faster than real time. Water stops at 100 °C (it boils),
   oil and aluminium are switched off at 150 °C. The heat capacity of the pots and the losses are neglected. */
{
  const SUB = [{ name: 'acqua', c: C_WATER, role: 'water', stop: 100 }, { name: 'olio', c: 1970, role: 'oil', stop: 150 }, { name: 'alluminio', c: 900, role: 'light', stop: 150 }];
  const P = 500, SPEED = 20;
  let T = [20, 20, 20], hist = [[], [], []], time = 0, running = false, roT = 0;
  const ro = $('ro-heating');
  let ready = false;
  const mass = Lab.range('r-heating', v => num(v, 2) + ' kg', () => { if (ready && !running && time === 0) report(); });
  function report() {
    const m = mass();
    ro.textContent = 'Tempo: ' + num(time / 60, 1) + ' min.  ' + SUB.map((s, i) => s.name + ' ' + deg(T[i]) + ' (sale di ' + num(P * 60 / (s.c * m), 1) + ' °C al minuto)').join(', ') + '.';
  }
  const sim = Lab.create($('fig-heating'), {
    step(S, dt) {
      if (!running) return;
      const ds = dt * SPEED, m = mass();
      time += ds;
      let all = true;
      SUB.forEach((s, i) => {
        if (T[i] < s.stop) { T[i] = Math.min(s.stop, T[i] + P / (s.c * m) * ds); all = false; }
        hist[i].push([time, T[i]]);
      });
      if (all || time > 600) running = false;
      roT += dt; if (roT > 0.2) { roT = 0; report(); }
    },
    draw(S, c) {
      const { W, H } = S, K = Drawings.colours(), sh = Math.min(200, H * 0.44), yb = sh - 6, t = performance.now() / 1000;
      SUB.forEach((s, i) => {
        const x = W * (2 * i + 1) / 6, bw = Math.min(W / 3 - 30, 120), on = running && T[i] < s.stop;
        const yg = Drawings.burner(c, x, yb, bw * 0.9, on ? 0.8 : 0, t);
        const ph = sh * 0.36, yt = yg - ph;
        if (s.role === 'light') {
          Drawings.pot(c, x, yg, bw, ph, null);
          c.fillStyle = mix(K.light, K.hot, (T[i] - 20) / 200); Lab.rrect(c, x - bw * 0.36, yg - ph * 0.62, bw * 0.72, ph * 0.56, 4); c.fill();
        } else Drawings.pot(c, x, yg, bw, ph, yg - ph * 0.7, s.role);
        if (i === 0 && T[0] >= 100) { boil(c, x - bw / 2 + 8, x + bw / 2 - 8, yg - ph * 0.68, yg - 6, t); steam(c, x, yt - 6, bw * 0.6, t, 0.4); }
        lab(c, s.name, x, 14, 'center', C.ink);
        lab(c, deg(T[i]), x, 32, 'center', C.ink, BIG);
      });
      const gy = sh + 16, gh = H - gy - 28;
      const { X, Y } = axes(c, 52, gy, W - 70, gh, { x0: 0, x1: 10, y0: 0, y1: 160, xs: 1, ys: 20, every: 2, everyY: 2, fx: v => v + ' min', fy: v => v + ' °C' });
      const cols = [K.water, K.oil, C.muted];
      SUB.forEach((s, i) => {
        line(c, [[X(0), Y(20)], ...hist[i].map(h => [X(h[0] / 60), Y(h[1])])], cols[i] === K.water ? mix(K.water, C.ink, 0.35) : cols[i] === K.oil ? mix(K.oil, C.ink, 0.25) : C.obj, 3);
        const last = hist[i].length ? hist[i][hist[i].length - 1] : [0, 20];
        if (hist[i].length) lab(c, s.name, X(last[0] / 60) + 6, Y(last[1]) - 10, 'left', C.ink);
      });
    }
  });
  $('b-heating').addEventListener('click', e => {
    if (time > 0 && !running && SUB.every((s, i) => T[i] >= s.stop)) return;
    running = !running; e.target.textContent = running ? 'Pausa' : 'Accendi i fornelli'; sim.play();
  });
  $('b-heating-reset').addEventListener('click', () => {
    T = [20, 20, 20]; hist = [[], [], []]; time = 0; running = false; $('b-heating').textContent = 'Accendi i fornelli'; report(); sim.render();
  });
  ready = true; report();
}

/* ---------- S10. Mixing in the calorimeter ----------
   Water m1 at t1 in an ideal calorimeter (no exchanges with the outside, heat capacity of the vessel neglected);
   added: water, a copper block (c = 385) or aluminium block (c = 900), or a "mystery" metal whose c is drawn
   among lead 130, silver 235, tin 228, brass 380 and iron 450.
   Equilibrium: t_e = (c1 m1 t1 + c2 m2 t2) / (c1 m1 + c2 m2).
   Animation: 1 s to pour (or lower the block), then the two temperatures approach t_e exponentially (τ = 0.7 s).
   The bars show the heat received by the water, c1 m1 (T1 − t1), and the heat given by the added body, c2 m2 (t2 − T2):
   they grow together and are always equal. */
{
  const MYST = [{ name: 'piombo', c: 130 }, { name: 'argento', c: 235 }, { name: 'ottone', c: 380 }, { name: 'ferro', c: 450 }, { name: 'stagno', c: 228 }];
  const KINDS = [{ name: 'acqua calda', c: C_WATER }, { name: 'rame', c: 385 }, { name: 'alluminio', c: 900 }, { name: 'metallo misterioso', c: 450 }];
  let kind = 0, myst = MYST[3], phase = 'ready', ph = 0, T1 = 20, T2 = 80;
  const ro = $('ro-calorimeter');
  let sim = null;                                                  // created below; the slider callbacks wait for it
  const m1 = Lab.range('r-cal-m1', v => v + ' g', () => idle()), t1 = Lab.range('r-cal-t1', v => deg(v), () => idle());
  const m2 = Lab.range('r-cal-m2', v => v + ' g', () => idle()), t2 = Lab.range('r-cal-t2', v => deg(v), () => idle());
  const c2 = () => kind === 3 ? myst.c : KINDS[kind].c;
  const te = () => (C_WATER * m1() * t1() + c2() * m2() * t2()) / (C_WATER * m1() + c2() * m2());
  function idle() { if (!sim) return; phase = 'ready'; T1 = t1(); T2 = t2(); report(); sim.render(); }
  function report() {
    const Q = C_WATER * m1() / 1000 * (T1 - t1());
    let s;
    if (phase === 'ready') s = 'Premi «Versa e mescola». Prova a prevedere la temperatura di equilibrio: sarà più vicina a ' + deg(t1()) + ' o a ' + deg(t2()) + '?';
    else {
      s = 'Acqua del calorimetro: ' + deg(T1, 1) + '.  ' + (kind === 0 ? 'Acqua aggiunta' : 'Blocco') + ': ' + deg(T2, 1) + '.  Calore passato: ' + num(Q, 0) + ' J.';
      if (phase === 'done') {
        s += '  Equilibrio a ' + deg(te(), 1) + '.';
        if (kind === 3) {
          const cm = C_WATER * m1() * (te() - t1()) / (m2() * (t2() - te()));
          s += '  Dai dati: c = c_acqua · m₁ · (t_e − t₁) / (m₂ · (t₂ − t_e)) ≈ ' + num(cm, 0) + ' J/(kg · °C). Era ' + myst.name + '.';
        }
      }
    }
    ro.textContent = s;
  }
  sim = Lab.create($('fig-calorimeter'), {
    step(S, dt) {
      if (phase === 'pour') { ph += dt; if (ph > 1) { phase = 'mix'; ph = 0; } }
      else if (phase === 'mix') {
        ph += dt; const f = Math.exp(-ph / 0.7), e = te();
        T1 = e + (t1() - e) * f; T2 = e + (t2() - e) * f;
        if (ph > 5) { phase = 'done'; T1 = T2 = e; }
      }
      if (phase !== 'ready') report();
    },
    draw(S, c) {
      const { W, H } = S, K = Drawings.colours(), yf = H - 16, narrow = W < 560;
      Drawings.room(c, W, H, yf);
      Scenery.indoors(c, W, yf, [['picture', 0.14, 0.2, { up: 0.66 }]]);
      const sx = narrow ? W * 0.3 : W * 0.24, cw = Math.min(170, W * 0.32), ch = Math.min(H * 0.42, 190);
      const water = kind === 0, poured = phase !== 'ready' && !(phase === 'pour' && ph < 0.5);
      const level1 = m1() + (water && poured ? m2() : 0), lvlY = yf - 16 - level1 / 1000 * (ch * 0.8);
      const cal = Drawings.calorimeter(c, sx, yf, cw, ch, lvlY, tempColour(water && poured ? T1 : T1, 0, 100));
      // the thing added: a beaker that tilts and pours, or a block lowered on a thread
      if (water) {
        if (!poured || phase === 'pour') {
          const tilt = phase === 'pour' ? Math.min(1, ph * 2) * 1.6 : 0, bx = sx + cw * 0.5, by = cal.y0 - 30;
          c.save(); c.translate(bx, by); c.rotate(-tilt);
          Drawings.beaker(c, 0, 0, 56, 70, -70 * (m2() / 500) * (1 - Math.min(1, ph * 2)), tempColour(t2(), 0, 100));
          c.restore();
          if (phase === 'pour' && ph > 0.3) { c.fillStyle = alpha(tempColour(t2(), 0, 100), 0.8); c.fillRect(sx + cw * 0.12, cal.y0 - 30, 7, lvlY - cal.y0 + 30); }
        }
      } else {
        const down = phase === 'ready' ? 0 : phase === 'pour' ? Math.min(1, ph) : 1;
        const bs = 18 + 26 * Math.cbrt(m2() / 500), y0 = cal.y0 - bs - 70, y1 = cal.y1 - bs - 6, by = y0 + (y1 - y0) * down;
        c.strokeStyle = K.rope; c.lineWidth = 1.5; c.beginPath(); c.moveTo(sx - 10, 0); c.lineTo(sx - 10, by); c.stroke();
        c.fillStyle = mix(kind === 1 ? K.wood : kind === 2 ? K.light : K.metal, K.hot, (T2 - 20) / 160);
        Lab.rrect(c, sx - 10 - bs / 2, by, bs, bs, 3); c.fill();
        if (kind === 3) lab(c, '?', sx - 10, by + bs / 2, 'center', C.ink);
        Drawings.liquid(c, cal.inner, lvlY, tempColour(T1, 0, 100), 0.35);
      }
      // thermometer in the calorimeter
      const tx = cal.x1 - 12; Drawings.thermometer(c, tx, cal.y0 - 50, cal.y1 - 10, cal.y1 - 22 - T1 / 100 * (cal.y1 - cal.y0 + 20), 5);
      lab(c, deg(T1, 1), tx + 12, cal.y0 - 46, 'left', C.ink);
      // right: temperature axis 0–100 °C with t1, t2, te, and the two heat bars
      const ax = narrow ? W * 0.66 : W * 0.56, ay0 = 24, ay1 = yf - 20, A = v => ay1 - v / 100 * (ay1 - ay0);
      c.strokeStyle = C.muted; c.lineWidth = 1.5; c.beginPath(); c.moveTo(ax, ay0); c.lineTo(ax, ay1); c.stroke();
      for (let v = 0; v <= 100; v += 20) { c.beginPath(); c.moveTo(ax - 5, A(v)); c.lineTo(ax, A(v)); c.stroke(); lab(c, v + ' °C', ax - 8, A(v), 'right'); }
      const mark = (v, s, col) => { c.fillStyle = col; c.beginPath(); c.arc(ax, A(v), 6, 0, Math.PI * 2); c.fill(); lab(c, s, ax + 12, A(v), 'left', C.ink); };
      mark(T1, 'acqua', K.cold); mark(T2, kind === 0 ? (narrow ? 'aggiunta' : 'acqua aggiunta') : narrow ? 'blocco' : KINDS[kind].name, K.hot);
      if (phase === 'done') { c.strokeStyle = C.ink; c.setLineDash([4, 4]); c.beginPath(); c.moveTo(ax - 30, A(te())); c.lineTo(ax + 30, A(te())); c.stroke(); c.setLineDash([]); }
      if (!narrow) {
        const bx = W * 0.75, bwid = W * 0.22, Qe = Math.abs(C_WATER * m1() / 1000 * (te() - t1())), Qmax = Math.max(Qe, 1);
        const Qr = C_WATER * m1() / 1000 * (T1 - t1()), Qg = c2() * m2() / 1000 * (t2() - T2);
        lab(c, 'calore ricevuto dall\'acqua', bx, ay0 + 30, 'left', C.ink);
        c.fillStyle = K.cold; c.fillRect(bx, ay0 + 42, bwid * Qr / Qmax, 18);
        lab(c, 'calore ceduto dal corpo caldo', bx, ay0 + 86, 'left', C.ink);
        c.fillStyle = K.hot; c.fillRect(bx, ay0 + 98, bwid * Qg / Qmax, 18);
        lab(c, num(Qr, 0) + ' J', bx, ay0 + 72); lab(c, num(Qg, 0) + ' J', bx, ay0 + 128);
      }
    }
  });
  seg([...document.querySelectorAll('[data-cal]')], b => {
    kind = +b.dataset.cal;
    if (kind === 3) myst = MYST[Math.floor(Math.random() * MYST.length)];
    idle();
  });
  $('b-cal').addEventListener('click', () => { T1 = t1(); T2 = t2(); phase = 'pour'; ph = 0; sim.play(); });
  idle();
}

/* ---------- S11. From ice to steam ----------
   Ice of mass m at −20 °C, heated at power P (W); time runs 60 times faster (1 s of the simulation = 1 minute).
   The heat supplied Q = P t goes, in order, to:
   1) warming the ice to 0 °C: c_ice m · 20 °C;      2) melting it: L_f m (temperature fixed at 0 °C);
   3) warming the water to 100 °C: c_water m · 100 °C; 4) turning it into steam: L_v m (temperature fixed at 100 °C).
   The simulation stops when all the water has become steam (the steam leaves the open pot).
   Inset: particles in the state of most of the contents (solid lattice vibrating, liquid crowd, free gas). */
{
  const SPEED = 60;
  let Q = 0, time = 0, running = false, roT = 0, anim = 0, gas = null;
  const ro = $('ro-phase');
  let sim = null;                                                  // created below; the slider callbacks wait for it
  const mass = Lab.range('r-phase-m', v => num(v, 2) + ' kg', () => { if (sim && Q === 0) { report(); sim.render(); } }), power = Lab.range('r-phase-p', v => v + ' W');
  // boundaries of the four stages (J) for the current mass
  const stages = m => { const a = C_ICE * m * 20, b = a + L_FUSION * m, c = b + C_WATER * m * 100, d = c + L_VAPOR * m; return [a, b, c, d]; };
  // state for heat Q: temperature and masses of ice, water, steam
  function state(Q, m) {
    const [a, b, c, d] = stages(m);
    if (Q < a) return { T: -20 + Q / (C_ICE * m), ice: m, water: 0, steam: 0 };
    if (Q < b) { const f = (Q - a) / (b - a); return { T: 0, ice: m * (1 - f), water: m * f, steam: 0 }; }
    if (Q < c) return { T: (Q - b) / (C_WATER * m), ice: 0, water: m, steam: 0 };
    const f = Math.min(1, (Q - c) / (d - c)); return { T: 100, ice: 0, water: m * (1 - f), steam: m * f };
  }
  const STAGE_NAMES = ['il ghiaccio si scalda', 'il ghiaccio fonde: la temperatura resta a 0 °C', 'l\'acqua si scalda', 'l\'acqua bolle: la temperatura resta a 100 °C', 'tutta l\'acqua è diventata vapore'];
  const stageOf = (Q, m) => { const s = stages(m); let i = 0; while (i < 4 && Q >= s[i]) i++; return i; };
  function report() {
    const m = mass(), s = state(Q, m);
    ro.textContent = 'Tempo: ' + num(time / 60, 1) + ' min.  Calore fornito: ' + num(Q / 1000, 0) + ' kJ.  Temperatura: ' + deg(s.T, 1) + '.  ' +
      'Ghiaccio ' + num(s.ice * 1000, 0) + ' g, acqua ' + num(s.water * 1000, 0) + ' g, vapore ' + num(s.steam * 1000, 0) + ' g: ' + STAGE_NAMES[stageOf(Q, m)] + '.';
  }
  // inset with particles: 25 particles; the lattice positions are fixed, the gas ones bounce freely
  function inset(c, x, y, r, s, t) {
    const K = Drawings.colours();
    c.save(); c.fillStyle = C.panel; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); c.clip();
    const kind = s.steam > Math.max(s.water, s.ice) ? 2 : s.water > s.ice ? 1 : 0, d = r * 0.3, amp = 0.6 + 2.4 * (s.T + 30) / 130;
    c.fillStyle = tempColour(s.T, -20, 100);
    if (kind === 0) for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) {
      const px = x + (i - 2) * d + amp * Math.sin(t * 23 + i * 3.1 + j), py = y + (j - 2) * d + amp * Math.cos(t * 19 + j * 2.3 + i);
      c.beginPath(); c.arc(px, py, d * 0.4, 0, Math.PI * 2); c.fill();
    } else if (kind === 1) for (let k = 0; k < 25; k++) {
      // a crowd that wanders: each particle circles slowly around a point of a loose lattice in the lower part
      const i = k % 6, j = Math.floor(k / 6), cx = x + (i - 2.5) * d * 0.98 + d * 0.3 * (j % 2), cy = y - r * 0.05 + (j - 1.5) * d * 0.95;
      const px = cx + d * 0.35 * Math.sin(t * 2.1 + k * 1.7), py = cy + d * 0.3 * Math.cos(t * 1.7 + k * 2.3);
      c.beginPath(); c.arc(px, py, d * 0.4, 0, Math.PI * 2); c.fill();
    } else {
      if (!gas) gas = Array.from({ length: 9 }, () => ({ x: (Math.random() - 0.5) * r, y: (Math.random() - 0.5) * r, a: Math.random() * 7 }));
      for (const p of gas) {
        p.x += Math.cos(p.a) * r * 0.05; p.y += Math.sin(p.a) * r * 0.05;
        if (p.x * p.x + p.y * p.y > (r * 0.85) ** 2) { p.a = Math.atan2(-p.y, -p.x) + (Math.random() - 0.5); p.x *= 0.98; p.y *= 0.98; }
        c.beginPath(); c.arc(x + p.x, y + p.y, d * 0.4, 0, Math.PI * 2); c.fill();
      }
    }
    c.restore();
    lab(c, ['solido', 'liquido', 'aeriforme'][kind], x, y + r + 12, 'center', C.ink);
  }
  sim = Lab.create($('fig-phase'), {
    step(S, dt) {
      anim += dt;
      if (running) {
        const m = mass(), end = stages(m)[3], ds = dt * SPEED;
        time += ds; Q = Math.min(end, Q + power() * ds);
        if (Q >= end) { running = false; $('b-phase').textContent = 'Accendi'; }
      }
      roT += dt; if (roT > 0.2) { roT = 0; report(); }
    },
    draw(S, c) {
      const { W, H } = S, K = Drawings.colours(), m = mass(), s = state(Q, m), narrow = W < 640;
      // scene: pot on a burner (left, or on top on phones)
      const sw = narrow ? W : W * 0.4, sh = narrow ? H * 0.42 : H, yb = sh - 14, bw = Math.min(sw * 0.5, 150);
      const yg = Drawings.burner(c, sw * 0.38, yb, bw * 0.9, running ? power() / 2000 : 0, anim);
      const ph = Math.min(sh * 0.32, 110), x0 = sw * 0.38 - bw / 2;
      const lvl = yg - 4 - (s.water / m) * ph * 0.55;
      Drawings.pot(c, sw * 0.38, yg, bw, ph, s.water > 0.0005 ? lvl : null, tempColour(s.T, -20, 100));
      // ice cubes: 6 cubes whose side shrinks with the cube root of the ice left; they float once there is water
      if (s.ice > 0.0005) {
        const side = bw * 0.2 * Math.cbrt(s.ice / m);
        for (let i = 0; i < 6; i++) {
          const cx = x0 + bw * (0.2 + 0.13 * i), base = yg - 6 - side / 2 - (i % 2) * side * 0.9 * (s.water < 0.0005 ? 1 : 0);
          const cy = s.water > 0.0005 ? Math.min(base, lvl - side * 0.05) : base;
          Drawings.iceCube(c, cx, cy, side, (i - 2.5) * 0.12);
        }
      }
      if (s.T >= 99.99 && s.water > 0.0005) { boil(c, x0 + 8, x0 + bw - 8, lvl + 4, yg - 6, anim, 12); steam(c, sw * 0.38, yg - ph - 6, bw * 0.7, anim, 0.55, 4); }
      else if (s.T > 60 && s.water > 0) steam(c, sw * 0.38, yg - ph - 6, bw * 0.5, anim, (s.T - 60) / 100, 2);
      if (s.steam >= m - 1e-6) steam(c, sw * 0.38, yg - ph - 30, bw * 0.7, anim, 0.25, 4);
      inset(c, narrow ? sw * 0.82 : sw * 0.75, narrow ? sh * 0.3 : sh * 0.25, Math.min(55, sw * 0.18), s, anim);
      lab(c, deg(s.T, 1), x0, yg - ph - 18, 'left', C.ink, BIG);
      // graph T–Q
      const gx = narrow ? 56 : W * 0.4 + 56, gy = narrow ? sh + 12 : 20, gw = W - gx - 16, gh = (narrow ? H - sh : H) - 52;
      const st = stages(m), Qt = st[3] / 1000;
      const step = Qt > 2000 ? 500 : Qt > 1000 ? 250 : 100;
      const { X, Y } = axes(c, gx, gy, gw, gh, { x0: 0, x1: Qt, y0: -30, y1: 120, xs: step, ys: 20, everyY: 1, every: narrow ? 2 : 1, fx: v => v + ' kJ', fy: v => v + ' °C', xl: 'Q' });
      const pts = []; const n = 200;
      for (let i = 0; i <= n; i++) { const q = Q * i / n; pts.push([X(q / 1000), Y(state(q, m).T)]); }
      line(c, pts, C.ink, 3);
      // names of the stages under the reached parts of the curve
      const names = ['ghiaccio', 'fusione', 'acqua', 'ebollizione'], qs = [0, ...st];
      for (let i = 0; i < 4; i++) if (Q > qs[i] + (qs[i + 1] - qs[i]) * 0.3) {
        const qm = (qs[i] + Math.min(Q, qs[i + 1])) / 2, Tm = state(qm, m).T;
        if (i % 2) lab(c, names[i], X(qm / 1000), Y(Tm) - 14, 'center', C.muted);             // plateaus: above the line
        else lab(c, names[i], X(qm / 1000) + 8, Y(Tm) + 4, 'left', C.muted);                   // slopes: on the right
      }
    }
  });
  $('b-phase').addEventListener('click', e => {
    if (Q >= stages(mass())[3]) return;
    running = !running; e.target.textContent = running ? 'Pausa' : 'Accendi'; sim.play();
  });
  $('b-phase-reset').addEventListener('click', () => { Q = 0; time = 0; running = false; $('b-phase').textContent = 'Accendi'; report(); sim.render(); });
  report();
}

/* ---------- S12. Conduction ----------
   Mode 0, four bars 30 cm long with one end held at 100 °C (boiling water) and the other end insulated.
   1D heat equation with losses to the air (20 °C) along the sides:
   ∂T/∂t = α ∂²T/∂x² − β (T − 20), with diffusivity α (m²/s) and β = 2h / (ρ c r) for a bar of radius r = 5 mm
   and h = 10 W/(m²·K):  copper α 1.11e-4, β 1.16e-3;  aluminium 9.7e-5, 1.65e-3;  steel 1.2e-5, 1.1e-3;  glass 3.4e-7, 2.1e-3 (1/s).
   Explicit finite differences, 60 cells; time runs 30 times faster. Wax drops at 5, 10, … 25 cm fall when the bar there
   goes above 55 °C.
   Mode 1, touch: skin at 33 °C on a block at temperature Tb. For two bodies suddenly put in contact, the contact
   temperature is Tc = (e_s · 33 + e_b · Tb) / (e_s + e_b), where e = √(k ρ c) is the "thermal effusivity" (how fast
   a material takes in or gives out heat at its surface): skin 1180, steel 13 300, pine wood 320 (SI units). */
{
  const BARS = [{ name: 'rame', a: 1.11e-4, b: 1.16e-3, role: 'paint' }, { name: 'alluminio', a: 9.7e-5, b: 1.65e-3, role: 'light' },
                { name: 'acciaio', a: 1.2e-5, b: 1.1e-3, role: 'metal' }, { name: 'vetro', a: 3.4e-7, b: 2.1e-3, role: 'glass' }];
  const NC = 60, LEN = 0.30, DX = LEN / NC, SPEED = 30, DROPS = [0.05, 0.10, 0.15, 0.20, 0.25];
  let mode = 0, time = 0, roT = 0, Tb = 20, anim = 0;
  const E = { skin: 1180, steel: 13300, wood: 320 };
  const ro = $('ro-conduction');
  const reset = () => { for (const b of BARS) { b.T = new Array(NC).fill(20); b.drops = DROPS.map(x => ({ x, y: 0, v: 0, fallen: false })); } time = 0; };
  reset();
  const contact = e => (E.skin * 33 + e * Tb) / (E.skin + e);
  const feeling = t => t < 25 ? 'fredda!' : t < 30 ? 'fresca' : t <= 36 ? 'né calda né fredda' : t < 45 ? 'calda' : 'scotta!';
  function report() {
    if (mode === 0) ro.textContent = 'Tempo: ' + num(time / 60, 1) + ' min.  ' + BARS.map(b => b.name + ': ' + b.drops.filter(d => d.fallen).length + ' gocce cadute').join(', ') + '.';
    else ro.textContent = 'Blocchi a ' + deg(Tb) + ', pelle a 33 °C.  Sul metallo la superficie di contatto va a ' + deg(contact(E.steel), 1) + ', sul legno a ' + deg(contact(E.wood), 1) + '.';
  }
  let sim = null;                                                  // created below; the slider callbacks wait for it
  const tb = Lab.range('r-cond-t', v => deg(v), v => { Tb = v; if (sim) { report(); sim.render(); } });
  sim = Lab.create($('fig-conduction'), {
    step(S, dt) {
      anim += dt;
      if (mode !== 0) return;
      const ds = dt * SPEED;
      for (const b of BARS) {
        const hmax = 0.4 * DX * DX / b.a, n = Math.max(1, Math.ceil(ds / hmax)), h = ds / n;
        let T = b.T;
        for (let k = 0; k < n; k++) {
          const N = T.slice();
          for (let i = 0; i < NC; i++) {
            const left = i === 0 ? 100 : T[i - 1], right = i === NC - 1 ? T[i] : T[i + 1];
            N[i] = T[i] + h * (b.a * (left - 2 * T[i] + right) / (DX * DX) - b.b * (T[i] - 20));
          }
          T = N;
        }
        b.T = T;
        for (const d of b.drops) {
          if (!d.fallen && b.T[Math.min(NC - 1, Math.round(d.x / DX))] > 55) d.fallen = true;
          if (d.fallen && d.y < 400) { d.v += 900 * dt; d.y += d.v * dt; }
        }
      }
      time += ds;
      roT += dt; if (roT > 0.25) { roT = 0; report(); }
    },
    draw(S, c) {
      const { W, H } = S, K = Drawings.colours();
      if (mode === 0) {
        // beaker of boiling water on the left, the bars coming out of it to the right
        const bx = 70, bw = 90, yb = H - 16, yg = Drawings.burner(c, bx, yb, bw, 1, anim), top = 40;
        Drawings.beaker(c, bx, yg, bw, yg - top, top + 20, tempColour(100, 20, 100));
        boil(c, bx - bw / 2 + 8, bx + bw / 2 - 8, top + 26, yg - 6, anim, 12);
        const x0 = bx + 10, x1 = W - 20, ppx = (x1 - x0 - 30) / LEN;
        BARS.forEach((b, j) => {
          const y = top + 40 + j * (yg - top - 60) / 4, hb = 12;
          // inside the water the bar is at 100 °C
          c.fillStyle = tempColour(100, 20, 100); c.fillRect(x0 - 30, y - hb / 2, 40, hb);
          c.fillStyle = K[b.role]; c.fillRect(x0 + 10, y - hb / 2 - 4, LEN * ppx, 4);           // thin stripe with the colour of the material
          // each cell is coloured by its temperature, from 20 °C (cold end of the scale) to 100 °C (hot end)
          for (let i = 0; i < NC; i++) { c.fillStyle = tempColour(b.T[i], 20, 100); c.fillRect(x0 + 10 + i * DX * ppx, y - hb / 2, DX * ppx + 0.6, hb); }
          lab(c, b.name, x0 + 16, y - hb / 2 - 10, 'left', C.ink);
          for (const d of b.drops) {
            const dxp = x0 + 10 + d.x * ppx, dy = y + hb / 2 + 5 + d.y;
            if (dy < H) { c.fillStyle = K.light; c.beginPath(); c.ellipse(dxp, dy, 4, 5, 0, 0, Math.PI * 2); c.fill(); c.strokeStyle = alpha(C.obj, 0.3); c.lineWidth = 1; c.stroke(); }
          }
        });
        // centimetre ruler at the bottom
        const ry = H - 10;
        for (let k = 0; k <= 30; k += W < 600 ? 10 : 5) { const xx = x0 + 10 + k / 100 * ppx; c.fillStyle = C.muted; c.fillRect(xx, ry - 6, 1.5, 6); lab(c, k + ' cm', xx, ry - 14, 'center'); }
      } else {
        // two blocks on a table, a hand resting on each
        const yt = H * 0.72, bwid = Math.min(W * 0.34, 220), bh = H * 0.2;
        Drawings.table(c, W * 0.06, W * 0.94, yt, H - 6);
        const xs = [W * 0.3, W * 0.7], es = [E.steel, E.wood], roles = ['metal', 'wood'], names = ['acciaio', 'legno'];
        xs.forEach((x, i) => {
          c.fillStyle = mix(K[roles[i]], Tb > 33 ? K.hot : K.cold, Math.abs(Tb - 20) / 80); Lab.rrect(c, x - bwid / 2, yt - bh, bwid, bh, 4); c.fill();
          if (i === 1) { c.strokeStyle = 'rgba(0,0,0,.2)'; c.lineWidth = 1; c.beginPath(); for (const f of [0.3, 0.55, 0.8]) { c.moveTo(x - bwid / 2 + 6, yt - bh * f); c.quadraticCurveTo(x, yt - bh * f - 4, x + bwid / 2 - 6, yt - bh * f + 2); } c.stroke(); }
          lab(c, names[i] + ' a ' + deg(Tb), x, yt - bh / 2, 'center', C.ink);
          const tc = contact(es[i]), u = Math.min(bwid / 70, 2.6);
          People.drawHand(c, x - 18 * u, yt - bh - 7 * u, 0, u * 430, '#c69c7b');
          c.fillStyle = Drawings.colours().fabric; Lab.rrect(c, x - 62 * u, yt - bh - 16 * u, 46 * u, 18 * u, 6 * u); c.fill();
          const col = tc > 36 ? K.hot : tc < 30 ? K.cold : C.muted;
          bubble(c, feeling(tc), x, yt - bh - 40 * u, col);
          lab(c, 'contatto a ' + deg(tc, 1), x, yt - bh - 70 * u, 'center');
        });
      }
    }
  });
  function setMode(m) { mode = m; $('l-cond-t').style.display = m ? '' : 'none'; $('b-cond').style.display = m ? 'none' : ''; report(); sim.play(); sim.render(); }
  seg([...document.querySelectorAll('[data-cond]')], b => setMode(+b.dataset.cond));
  $('b-cond').addEventListener('click', () => { reset(); report(); sim.play(); });
  setMode(0);
}

/* ---------- S13. Convection ----------
   Schematic (kinematic) flows: the fluid particles follow the streamlines of the stream function
   ψ = sin(π ξ) sin(π η) in each cell (ξ, η in 0…1 across the cell), with velocity u = ∂ψ/∂η, v = −∂ψ/∂ξ,
   so they go round closed loops. Each particle carries a temperature h (0 cold … 1 hot): it warms near the hot surface
   and cools near the cold one, and is coloured accordingly.
   - Pot: two cells, rising in the middle above the flame and sinking along the walls.
   - Coast: one cell from the sea to the land. By day the land is warmer: the air rises over the land and at ground level
     blows from the sea (sea breeze). At night the circulation is reversed (land breeze). */
{
  let mode = 0, P = [], anim = 0;
  const ro = $('ro-convection');
  // closed streamline ψ = lev of a cell (ξ, η in 0…1), as a list of points: upper half, then lower half backwards
  function loop(lev) {
    const top = [], bot = [], x0 = Math.asin(lev) / Math.PI;
    for (let i = 0; i <= 40; i++) {
      const xi = x0 + (1 - 2 * x0) * i / 40, r = clamp(lev / Math.sin(Math.PI * xi), -1, 1), e = Math.asin(r) / Math.PI;
      top.push([xi, e]); bot.unshift([xi, 1 - e]);
    }
    return top.concat(bot);
  }
  const LOOPS = [0.25, 0.55, 0.85].map(loop);
  const MSG = ['La pentola è scaldata dal fondo: l\'acqua calda sale al centro, si raffredda in superficie e ridiscende lungo le pareti.',
    'Di giorno la terra (30 °C) è più calda del mare (22 °C): l\'aria sale sopra la terra e al suolo soffia dal mare verso la terra. È la brezza di mare.',
    'Di notte la terra (14 °C) si è raffreddata più del mare (20 °C): l\'aria sale sopra il mare e al suolo soffia dalla terra verso il mare. È la brezza di terra.'];
  const reset = () => { P = Array.from({ length: 90 }, () => ({ x: Math.random(), y: Math.random(), h: 0.5 })); };
  reset();
  /* velocity at the point (x, y) of the unit square for the current scene (y = 0 at the top, 1 at the bottom).
     In a cell with coordinates ξ, η (0…1): dξ/dt = s π sin(πξ) cos(πη), dη/dt = −s π cos(πξ) sin(πη);
     s = +1 turns clockwise on screen. */
  function vel(x, y) {
    let xi = x, w = 1, s = mode === 1 ? -1 : 1;                     // coast: one cell; by day the ground flow goes sea → land
    if (mode === 0) { w = 0.5; xi = x < 0.5 ? x / 0.5 : (x - 0.5) / 0.5; s = x < 0.5 ? -1 : 1; }   // pot: rising in the middle
    const dxi = s * Math.PI * Math.sin(Math.PI * xi) * Math.cos(Math.PI * y), deta = -s * Math.PI * Math.cos(Math.PI * xi) * Math.sin(Math.PI * y);
    return [dxi * w, deta];
  }
  const sim = Lab.create($('fig-convection'), {
    step(S, dt) {
      anim += dt;
      for (const p of P) {
        // midpoint (second-order) step, so the particles stay on their closed loops
        const sp = (mode === 0 ? 0.12 : 0.07) * dt, [u1, v1] = vel(p.x, p.y), [u, v] = vel(p.x + u1 * sp / 2, p.y + v1 * sp / 2);
        p.x = clamp(p.x + u * sp, 0.005, 0.995); p.y = clamp(p.y + v * sp, 0.005, 0.995);
        // warming and cooling: pot heated at the bottom centre, cooled at the top; coast: warm over the warmer ground
        let target = null;
        if (mode === 0) { if (p.y > 0.85 && Math.abs(p.x - 0.5) < 0.3) target = 1; else if (p.y < 0.12) target = 0; }
        else { const warmLand = mode === 1, overLand = p.x > 0.5; if (p.y > 0.85) target = overLand === warmLand ? 1 : 0.2; else if (p.y < 0.15) target = 0.1; }
        if (target !== null) p.h += (target - p.h) * Math.min(1, 1.5 * dt);
      }
    },
    draw(S, c) {
      const { W, H } = S, K = Drawings.colours();
      let box;
      if (mode === 0) {
        const bw = Math.min(W * 0.6, 380), yb = H - 14, yg = Drawings.burner(c, W / 2, yb, bw * 0.6, 1, anim), ph = Math.min(H * 0.62, 260);
        Drawings.pot(c, W / 2, yg, bw, ph, yg - ph * 0.92, 'water');
        box = { x0: W / 2 - bw / 2 + 8, x1: W / 2 + bw / 2 - 8, y0: yg - ph * 0.9, y1: yg - 8 };
      } else {
        const night = mode === 2, yg = H * 0.72;
        c.fillStyle = night ? mix(K.backdrop, K.rubber, 0.6) : K.backdrop; c.fillRect(0, 0, W, yg);
        c.fillStyle = K.water; c.fillRect(0, yg, W / 2, H - yg);
        c.fillStyle = K.wood; c.fillRect(W / 2, yg - 4, W / 2, H - yg + 4);
        c.fillStyle = 'rgba(255,255,255,.4)'; for (let x = 10; x < W / 2; x += 40) c.fillRect(x + 8 * Math.sin(anim + x), yg + 10, 18, 2);
        // sun or moon
        c.fillStyle = night ? K.light : K.paint; c.beginPath(); c.arc(W * 0.85, 34, 16, 0, Math.PI * 2); c.fill();
        if (night) { c.fillStyle = mix(K.backdrop, K.rubber, 0.6); c.beginPath(); c.arc(W * 0.85 + 7, 30, 14, 0, Math.PI * 2); c.fill(); }
        lab(c, 'mare ' + (night ? '20 °C' : '22 °C'), 12, yg + 30, 'left', C.ink);
        lab(c, 'terra ' + (night ? '14 °C' : '30 °C'), W - 12, yg + 30, 'right', C.ink);
        box = { x0: W * 0.08, x1: W * 0.92, y0: 50, y1: yg - 4 };
        const dir = night ? -1 : 1, ay = yg - 18;
        arrow(c, W / 2 - dir * 50, ay, W / 2 + dir * 50, ay, C.v, { width: 4 });
        lab(c, night ? 'brezza di terra' : 'brezza di mare', W / 2, ay - 18, 'center', C.v);
      }
      // faint streamlines: the closed paths the particles follow
      const cells = mode === 0 ? [[0, 0.5], [0.5, 1]] : [[0, 1]];
      c.save(); c.setLineDash([4, 6]); c.strokeStyle = alpha(C.obj, 0.3); c.lineWidth = 1.2;
      for (const [a, b] of cells) for (const L of LOOPS) {
        c.beginPath();
        L.forEach(([xi, e], i) => { const x = box.x0 + (a + (b - a) * xi) * (box.x1 - box.x0), y = box.y0 + e * (box.y1 - box.y0); i ? c.lineTo(x, y) : c.moveTo(x, y); });
        c.closePath(); c.stroke();
      }
      c.restore();
      for (const p of P) {
        const x = box.x0 + p.x * (box.x1 - box.x0), y = box.y0 + p.y * (box.y1 - box.y0);
        c.fillStyle = mix(K.cold, K.hot, p.h); c.beginPath(); c.arc(x, y, 4.5, 0, Math.PI * 2); c.fill();
      }
    }
  });
  seg([...document.querySelectorAll('[data-conv]')], b => { mode = +b.dataset.conv; reset(); ro.textContent = MSG[mode]; sim.play(); });
  ro.textContent = MSG[0];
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
