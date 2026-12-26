/* Simulations of the chapter "Forze ed equilibrio del punto materiale" (forces and equilibrium of a point particle).
   Each { } block is an independent simulation, bound to a <div class="fig"> in forze.html.
   Shared conventions (the same as in the other chapters):
   - physical quantities are in SI units (m, kg, N); conversion to pixels happens only when drawing;
   - on screen y grows downwards, in the physical world upwards: hence the minus signs;
   - st holds the state of the simulation, step() advances it by dt seconds, draw() draws it;
   - objects and people are drawn with Drawings (js/drawings.js) and People (js/people.js);
   - red is reserved for the forces.
   This chapter comes before motion: everything is studied at rest, and the short animations between one
   equilibrium and the next are only a visual transition, not a computed motion.
   g = 9.8 N/kg on the Earth. */
{
const $ = id => document.getElementById(id);
const { C, arrow, vlabel, text, alpha, grid } = Lab;
const num = (x, d = 0) => Lab.num(x, d).replace('-', '−');          // with a real minus sign
const UIF = '600 13px "Atkinson Hyperlegible Next", system-ui, sans-serif';
const SMALL = '500 12px "Atkinson Hyperlegible Next", system-ui, sans-serif';
const g = 9.8;
const DEG = Math.PI / 180;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const approach = (x, target, dt, tau) => x + (target - x) * (1 - Math.exp(-dt / tau));   // smooth transition with time constant tau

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

// Set a slider from code (when the same quantity is changed by dragging) and notify its listeners
function setSlider(id, v) { const el = $(id); el.value = v; el.dispatchEvent(new Event('input')); }

// Readout line below a figure: writes to the page only when the text changes
function readout(id) {
  const el = $(id);
  return s => { if (el.textContent !== s) el.textContent = s; };
}

// Descriptive label in grey, with a halo in the background colour
const lab = (c, s, x, y, align = 'left', col = C.muted, font = UIF) => text(c, s, x, y, { align, color: col, font });

// Dashed line, for levels and references
function dashed(c, x1, y1, x2, y2, col = C.muted, w = 1.5) {
  c.save(); c.strokeStyle = col; c.lineWidth = w; c.setLineDash([6, 5]);
  c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); c.restore();
}

// Small disc
function dot(c, x, y, r, col) { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); }

// Round handle that can be dragged
function handle(c, x, y, r = 8, col = C.ink) {
  c.fillStyle = C.paper; c.strokeStyle = col; c.lineWidth = 2.5;
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); c.stroke();
}

/* Axes of a graph in the rectangle (x, y, w, h), both starting from zero, with a line every xs and ys units.
   Returns the functions that convert values to pixels: {X, Y}. */
function axes(c, x, y, w, h, { xmax, ymax, xs, ys, xl, yl }) {
  const X = v => x + v / xmax * w, Y = v => y + h - v / ymax * h;
  c.strokeStyle = C.grid; c.lineWidth = 1; c.beginPath();
  for (let v = xs; v <= xmax + 1e-9; v += xs) { c.moveTo(X(v), y); c.lineTo(X(v), y + h); }
  for (let v = ys; v <= ymax + 1e-9; v += ys) { c.moveTo(x, Y(v)); c.lineTo(x + w, Y(v)); }
  c.stroke();
  c.strokeStyle = C.obj; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + h); c.lineTo(x + w, y + h); c.stroke();
  for (let v = 0; v <= xmax + 1e-9; v += xs) lab(c, num(v), X(v), y + h + 11, 'center', C.muted, SMALL);
  for (let v = ys; v <= ymax + 1e-9; v += ys) lab(c, num(v), x - 6, Y(v), 'right', C.muted, SMALL);
  lab(c, yl, x - 24, y - 14, 'left', C.ink);
  lab(c, xl, x + w, y + h + 28, 'right', C.ink);
  return { X, Y };
}

/* Person of height h with the feet at (x, y) who pulls a rope while standing, leaning back by lean radians.
   dir = side the person faces; the hands hold the rope reach·h in front of the hip and hand·h above the ground. */
function puller(c, x, y, h, dir, { reach = 0.24, hand = 0.62, lean = 0.12, ...look }) {
  const pose = People.joints({ pose: 'standing' });
  pose.lean = -lean; pose.hip -= 0.02 + 0.12 * lean; pose.palm = 0;
  pose.feet[0].x = 0.13; pose.feet[1].x = -0.05;
  pose.hands = [{ x: reach, y: hand }, { x: reach - 0.05, y: hand }];
  People.draw(c, x, y, h, { pose, dir, shoe: 'tennis', ...look });
}

/* ---------- 1. The clothes line (at the top of the page) ----------
   A line runs over two pulleys on posts SPAN = 6 m apart; two people pull its ends with the same force T, and a wet shirt
   of weight P = 10 N hangs in the middle. Balance of the vertical components: 2 T sin θ = P, with θ = slope of the line, so
   the sag in the middle is (SPAN/2) tan θ: it gets smaller and smaller but never zero.
   The slider is logarithmic (each step multiplies T by the same factor), from 15 N to 800 N. When the sag is too small
   to be seen, a lens enlarges the middle of the line 10 times. */
{
  const SPAN = 6, P = 10, HP = 2.3, ro = readout('ro-line');       // HP = height of the pulleys (m)
  const force = v => { const f = 15 * (800 / 15) ** (v / 100); return f < 100 ? Math.round(f) : Math.round(f / 10) * 10; };
  const sag = T => SPAN / 2 * Math.tan(Math.asin(P / (2 * T)));
  let s = null;                                                      // sag shown (m): follows the computed one smoothly
  const v = slider('r-lineT', x => num(force(x)) + ' N', () => report());
  const report = () => {
    const T = force(v()), d = sag(T) * 100;
    ro('Il filo scende di ' + num(d, d < 20 ? 1 : 0) + ' cm al centro. ' + (T >= 800 ? 'Ogni persona tira con una forza uguale al peso di circa 80 kg, eppure il filo non è dritto!'
      : 'Ogni persona tira come per sollevare circa ' + num(T / g, T < 100 ? 1 : 0) + ' kg; la maglietta bagnata pesa 10 N, cioè circa 1 kg.'));
  };
  Lab.create($('fig-line'), {
    step(S, dt) { s = s === null ? sag(force(v())) : approach(s, sag(force(v())), dt, 0.12); },
    draw(S, c) {
      const { W, H } = S, T = force(v()), yg = H - 28, ppm = Math.min(W / 9.6, (yg - 60) / HP), KD = Drawings.colours();
      const d = s === null ? sag(T) : s, cx = W / 2, yp = yg - HP * ppm, half = SPAN / 2 * ppm, r = Math.max(5, 0.1 * ppm), h = 1.7 * ppm;
      Drawings.landscape(c, W, H, yg, 0, ppm, { ground: 'lawn' });
      Scenery.outdoors(c, W, yg, [['tree', 0.32, 0.3], ['cottage', 0.68, 0.24]]);
      // the harder the pull, the more the people lean back
      const lean = 0.06 + 0.22 * v() / 100, look = [{ head: 'curly', torso: 'turtleneck', shirt: 'paint', skin: '#a66a4a' }, { head: 'short-beard', torso: 'hoodie', shirt: 'wood', skin: '#d4a181' }];
      [-1, 1].forEach((side, i) => {
        const px = cx + side * half, x = px + side * 1.15 * ppm, hand = { x: x - side * 0.24 * h, y: yg - 0.62 * h };
        c.fillStyle = KD.metal; c.fillRect(px - 3, yp, 6, yg - yp);  // post
        puller(c, x, yg, h, -side, { lean, ...look[i] });
        Drawings.rope(c, [[hand.x + side * 0.05 * h, hand.y], [hand.x, hand.y], [px + side * r, yp]], 2.5);
        Drawings.pulley(c, px, yp, r, side * d * 6);
      });
      const y0 = yp - r, ym = y0 + d * ppm;                          // level of the taut line, and its middle
      dashed(c, cx - half, y0, cx + half, y0, alpha(C.muted, 0.8), 1.2);
      Drawings.rope(c, [[cx - half, y0], [cx, ym], [cx + half, y0]], 2.5);
      Drawings.laundry(c, cx, ym, 0.75 * ppm);
      // lens: the middle of the line enlarged 10 times, shown only when the kink fits inside it
      const R = Math.min(46, y0 - 16), K = 10;
      if (d * ppm * K < 1.7 * R) {
        const ly = R + 8, lx = cx + half * 0.55;
        c.strokeStyle = C.obj; c.lineWidth = 1.2; c.beginPath(); c.moveTo(cx + 6, ym - 3); c.lineTo(lx - R * 0.8, ly + R * 0.6); c.stroke();
        c.save(); c.beginPath(); c.arc(lx, ly, R, 0, Math.PI * 2); c.fillStyle = C.paper; c.fill(); c.clip();
        const yl = ly - d * ppm * K / 2, m = d / (SPAN / 2);         // the scale is the same in both directions, so the slope m does not change
        dashed(c, lx - R, yl, lx + R, yl);
        const edge = yl + d * ppm * K - m * R;
        Drawings.rope(c, [[lx - R, edge], [lx, yl + d * ppm * K], [lx + R, edge]], 5);
        c.restore();
        c.strokeStyle = C.obj; c.lineWidth = 3; c.beginPath(); c.arc(lx, ly, R, 0, Math.PI * 2); c.stroke();
        lab(c, '× 10', lx + R + 6, ly, 'left', C.ink);
      }
    }
  });
  report();
}

/* ---------- 1b. The parts of a vector (still figure shared with the chapter on the principles of dynamics) ---------- */
Lab.create($('fig-vector'), { draw: (S, c) => Drawings.vectorParts(c, S.W, S.H) });

/* ---------- 2. Adding two forces ----------
   Two ropes pull a crate seen from above: F1 towards the right, F2 at an angle α from it. The resultant is the diagonal of the
   parallelogram, R² = F1² + F2² + 2 F1 F2 cos α, or the last side of the triangle with the tip-to-tail method.
   The bar at the bottom shows where R lies between |F1 − F2| (opposite forces) and F1 + F2 (same direction).
   One square of the grid = 10 N. The tips of the arrows can be dragged too. */
{
  const MAX = 50, ro = readout('ro-two');
  let mode = 'parallelogram', geo = null, sel = 0;
  const upd = () => { report(); S.render(); };
  const F1 = slider('r-two1', v => v + ' N', upd), F2 = slider('r-two2', v => v + ' N', upd), A = slider('r-twoA', v => v + '°', upd);
  const sum = () => { const a = A() * DEG, x = F1() + F2() * Math.cos(a), y = F2() * Math.sin(a); return { x, y, R: Math.hypot(x, y) }; };
  function report() {
    const { R } = sum(), a = A();
    ro('F₁ + F₂ = ' + (F1() + F2()) + ' N se sommi solo le intensità, ma la risultante vale ' + num(R, 1) + ' N' +
      (a === 0 ? ': stessa direzione e stesso verso, le intensità si sommano.' : a === 180 ? ': versi opposti, le intensità si sottraggono.' : a === 90 ? ': ad angolo retto vale il teorema di Pitagora.' : '.'));
  }
  const near = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const hit = p => { if (!geo) return 0; const a = near(p, geo.t1), b = near(p, geo.t2); return Math.min(a, b) > 28 ? 0 : a < b ? 1 : 2; };
  const S = Lab.create($('fig-two'), {
    hover: (S, p) => hit(p) > 0,
    down(S, p) { sel = hit(p); return sel > 0; },
    move(S, p) {
      const x = (p.x - geo.ox) / geo.k, y = Math.max(0, (geo.oy - p.y) / geo.k), snap = f => clamp(Math.round(f / 5) * 5, 10, MAX);
      if (sel === 1) setSlider('r-two1', snap(x));
      else { setSlider('r-two2', snap(Math.hypot(x, y))); setSlider('r-twoA', Math.round(Math.atan2(y, x) / DEG / 5) * 5); }
    },
    draw(S, c) {
      const { W, H } = S, hb = 74;                                   // hb = strip of the bar at the bottom
      const k = Math.min((W - 76) / 150, (H - hb - 74) / 50), ox = 38 + 50 * k, oy = H - hb - 34;
      const a = A() * DEG, r = sum();
      const t1 = { x: ox + F1() * k, y: oy }, t2 = { x: ox + F2() * k * Math.cos(a), y: oy - F2() * k * Math.sin(a) }, tr = { x: ox + r.x * k, y: oy - r.y * k };
      geo = { k, ox, oy, t1, t2 };
      grid(c, W, H - hb, 10 * k, C.grid, ox, oy);
      // crate from above (a square lid with its boards) and the two ropes, a little longer than the arrows
      const s = Math.min(46, 11 * k);
      for (const [t, f] of [[t1, F1()], [t2, F2()]]) { const e = 1 + 26 / (f * k); Drawings.rope(c, [[ox, oy], [ox + (t.x - ox) * e, oy + (t.y - oy) * e]], 2.5); }
      Drawings.crate(c, ox, oy + s / 2, s, s);
      if (mode === 'parallelogram') { dashed(c, t1.x, t1.y, tr.x, tr.y, alpha(C.F, 0.6)); dashed(c, t2.x, t2.y, tr.x, tr.y, alpha(C.F, 0.6)); }
      else arrow(c, t1.x, t1.y, tr.x, tr.y, alpha(C.F, 0.55), { width: 3, dash: [6, 5] });
      if (r.R > 0.5) arrow(c, ox, oy, tr.x, tr.y, C.F, { width: 6 });
      const soft = alpha(C.F, 0.65);
      arrow(c, ox, oy, t1.x, t1.y, soft, { width: 3.5 }); arrow(c, ox, oy, t2.x, t2.y, soft, { width: 3.5 });
      handle(c, t1.x, t1.y, 7, C.F); handle(c, t2.x, t2.y, 7, C.F);
      vlabel(c, 'F', t1.x, t1.y + 21, C.F, '1');
      const side = A() > 150 ? -1 : 1;                               // F2 label: beside the tip, above it when almost horizontal
      vlabel(c, 'F', t2.x - 20 * Math.sin(a) * side, t2.y - 6 - 18 * Math.abs(Math.cos(a)), C.F, '2');
      if (r.R > 6) vlabel(c, 'R', tr.x + 20, tr.y - (r.y * k < 24 ? 20 : 0), C.F);
      else lab(c, 'risultante nulla', ox, oy + s / 2 + 14, 'center', C.F);
      // bar from 0 to 100 N: interval of the possible resultants and present value
      const bx = 38, bw = W - 76, y = H - 34, X = f => bx + f / 100 * bw, lo = Math.abs(F1() - F2()), hi = F1() + F2();
      c.fillStyle = alpha(C.obj, 0.12); c.fillRect(bx, y - 5, bw, 10);
      c.fillStyle = alpha(C.F, 0.3); c.fillRect(X(lo), y - 5, Math.max(2, X(hi) - X(lo)), 10);
      dot(c, X(r.R), y, 8, C.F);
      lab(c, 'intensità di R: ' + num(r.R, 1) + ' N', clamp(X(r.R), bx + 72, W - bx - 72), y - 21, 'center', C.ink);
      const tight = X(hi) - X(lo) < 100;                             // little room for both labels: one goes on each side of the bar
      lab(c, 'min ' + num(lo) + ' N', X(lo), y + 19, tight && X(lo) > 90 ? 'right' : 'left', C.muted, SMALL);
      lab(c, 'max ' + num(hi) + ' N', Math.min(X(hi), W - 12), y + 19, tight && X(lo) > 90 && X(hi) < W - 90 ? 'left' : 'right', C.muted, SMALL);
    }
  });
  seg([$('b-two-par'), $('b-two-tip')], b => { mode = b === $('b-two-par') ? 'parallelogram' : 'tip'; S.render(); });
  report();
}

/* ---------- 3. Components of a force ----------
   A force F (at most 10 N) whose tip can be dragged, and two perpendicular axes turned by φ. Components along the axes:
   Fx = F cos(β − φ), Fy = F sin(β − φ), with β = direction of the force. Turning the axes changes the components, not the force. */
{
  const MAX = 10, ro = readout('ro-comp');
  let F = { x: 7, y: 4 }, geo = null;
  const upd = () => { report(); S.render(); };
  const phi = slider('r-axes', v => num(v) + '°', upd);
  const comps = () => { const a = phi() * DEG; return { x: F.x * Math.cos(a) + F.y * Math.sin(a), y: -F.x * Math.sin(a) + F.y * Math.cos(a) }; };
  function report() {
    const q = comps(), f = Math.hypot(F.x, F.y);
    ro('Intensità di F: ' + num(f, 1) + ' N · componente lungo x: ' + num(q.x, 1) + ' N · componente lungo y: ' + num(q.y, 1) + ' N' +
      (Math.min(Math.abs(q.x), Math.abs(q.y)) < 0.05 ? ' · Un asse è allineato con la forza: basta una sola componente.' : ''));
  }
  const S = Lab.create($('fig-comp'), {
    hover: (S, p) => !!geo && Math.hypot(p.x - geo.tx, p.y - geo.ty) < 26,
    down: (S, p) => !!geo && Math.hypot(p.x - geo.tx, p.y - geo.ty) < 32,
    move(S, p) {
      let x = (p.x - S.W / 2) / geo.k, y = (S.H / 2 - p.y) / geo.k;
      const f = Math.hypot(x, y) || 1, m = clamp(f, 1.5, MAX);
      F = { x: x * m / f, y: y * m / f }; report();
    },
    draw(S, c) {
      const { W, H } = S, cx = W / 2, cy = H / 2, k = (Math.min(W, H) / 2 - 34) / MAX, a = phi() * DEG, q = comps();
      const ux = Math.cos(a), uy = -Math.sin(a), vx = -Math.sin(a), vy = -Math.cos(a);   // axis directions on screen
      const tx = cx + F.x * k, ty = cy - F.y * k, L = Math.min(W, H) / 2 - 14;
      geo = { k, tx, ty };
      // squared paper turned with the axes, 1 square = 1 N
      c.save(); c.translate(cx, cy); c.rotate(-a); c.strokeStyle = C.grid; c.lineWidth = 1; c.beginPath();
      const n = Math.ceil(Math.hypot(W, H) / 2 / k);
      for (let i = -n; i <= n; i++) { c.moveTo(i * k, -n * k); c.lineTo(i * k, n * k); c.moveTo(-n * k, i * k); c.lineTo(n * k, i * k); }
      c.stroke(); c.restore();
      arrow(c, cx - ux * L, cy - uy * L, cx + ux * L, cy + uy * L, C.obj, { width: 1.5, head: 10 });
      arrow(c, cx - vx * L, cy - vy * L, cx + vx * L, cy + vy * L, C.obj, { width: 1.5, head: 10 });
      lab(c, 'x', cx + ux * (L - 4) + vx * 14, cy + uy * (L - 4) + vy * 14, 'center', C.ink); lab(c, 'y', cx + vx * (L - 4) + ux * 14, cy + vy * (L - 4) + uy * 14, 'center', C.ink);
      // the components are the sides of the rectangle that has F as its diagonal
      const px = { x: cx + ux * q.x * k, y: cy + uy * q.x * k }, py = { x: cx + vx * q.y * k, y: cy + vy * q.y * k };
      dashed(c, tx, ty, px.x, px.y, alpha(C.F, 0.5)); dashed(c, tx, ty, py.x, py.y, alpha(C.F, 0.5));
      const soft = alpha(C.F, 0.6), sy = q.y >= 0 ? -1 : 1, sx = q.x >= 0 ? -1 : 1;     // labels on the outer sides of the rectangle
      if (Math.abs(q.x) > 0.05) { arrow(c, cx, cy, px.x, px.y, soft, { width: 4 }); if (Math.abs(q.x) > 0.8) vlabel(c, 'F', (cx + px.x) / 2 + vx * 18 * sy, (cy + px.y) / 2 + vy * 18 * sy, C.F, 'x'); }
      if (Math.abs(q.y) > 0.05) { arrow(c, cx, cy, py.x, py.y, soft, { width: 4 }); if (Math.abs(q.y) > 0.8) vlabel(c, 'F', (cx + py.x) / 2 + ux * 18 * sx, (cy + py.y) / 2 + uy * 18 * sx, C.F, 'y'); }
      arrow(c, cx, cy, tx, ty, C.F, { width: 5.5 });
      handle(c, tx, ty, 8, C.F);
      const f = Math.hypot(F.x, F.y);
      // label past the tip, or beside it when the arrow lies on an axis
      const on = Math.min(Math.abs(q.x), Math.abs(q.y)) < 0.8, lx = on ? F.y / f * 22 : F.x / f * 22, ly = on ? F.x / f * 22 : -F.y / f * 22;
      vlabel(c, 'F', clamp(tx + lx, 14, W - 14), clamp(ty + ly, 18, H - 18), C.F);
    }
  });
  $('b-axes-align').addEventListener('click', () => {               // nearest direction of the x axis (or of the y axis) along F, within ±90°
    let b = Math.atan2(F.y, F.x) / DEG;
    if (b > 90) b -= 180; if (b < -90) b += 180;
    setSlider('r-axes', Math.round(b));
    // the slider has whole degrees: the force is turned by the remaining fraction, so that the alignment is exact
    const f = Math.hypot(F.x, F.y), s = Math.sign(F.x * Math.cos(phi() * DEG) + F.y * Math.sin(phi() * DEG)) || 1;
    F = { x: s * f * Math.cos(phi() * DEG), y: s * f * Math.sin(phi() * DEG) };
    upd();
  });
  report();
}

/* ---------- 4. The same backpack on other worlds ----------
   Weight P = m g, with g of each world. The two-pan balance compares two masses: the weight changes by the same factor on both
   pans, so it stays level everywhere. The dynamometer measures the weight, so its reading changes. Full scale: 125 N. */
{
  const FULL = 125, ro = readout('ro-worlds');
  // sky and ground: colours of the scene in the light theme; in the dark theme a dark veil covers them
  const WORLDS = {
    earth: { name: 'sulla Terra', g: 9.8 },
    moon: { name: 'sulla Luna', g: 1.6, sky: ['#1b2138', '#2b3350'], ground: '#b9bcc6' },
    mars: { name: 'su Marte', g: 3.7, sky: ['#d9a37e', '#f0d3b4'], ground: '#b8683f' },
    jupiter: { name: 'su Giove', g: 24.8, sky: ['#b98a62', '#ecd6b4'], ground: '#a87650' }
  };
  let w = WORLDS.earth, shown = 5 * 9.8;                             // shown = reading on the dynamometer (N)
  const m = slider('r-worldM', v => v + ' kg', () => report());
  const report = () => ro('Massa ' + m() + ' kg ovunque · peso ' + w.name + ': ' + m() + ' kg · ' + num(w.g, 1) + ' N/kg = ' + num(m() * w.g, 1) + ' N');
  function scenery(c, W, H, y) {
    if (!w.sky) { Drawings.landscape(c, W, H, y, 0, 80, { ground: 'lawn' }); Scenery.outdoors(c, W, y, [['tree', 0.05, 0.26, { wide: true }], ['cypress', 0.62, 0.26], ['cypress', 0.67, 0.2]]); return; }
    const G = c.createLinearGradient(0, 0, 0, y); G.addColorStop(0, w.sky[0]); G.addColorStop(1, w.sky[1]);
    c.fillStyle = G; c.fillRect(0, 0, W, y);
    if (w === WORLDS.moon) for (let i = 1; i < 50; i++) { c.globalAlpha = 0.3 + 0.6 * (i * 0.37 % 1); dot(c, i * 0.7549 % 1 * W, i * 0.5698 % 1 * y * 0.9, 1.1, '#fff'); }
    c.globalAlpha = 1;
    if (w === WORLDS.jupiter) { c.fillStyle = 'rgba(120,70,40,.16)'; for (const f of [0.18, 0.42, 0.6, 0.84]) c.fillRect(0, f * y, W, 0.07 * y); }   // cloud bands
    else {                                                           // low hills on the horizon
      c.fillStyle = w.ground; c.globalAlpha = 0.55; c.beginPath(); c.moveTo(0, y);
      for (let x = 0; x <= W; x += 10) c.lineTo(x, y - 22 - 12 * Math.sin(x / 70) - 6 * Math.sin(x / 29));
      c.lineTo(W, y); c.fill(); c.globalAlpha = 1;
    }
    c.fillStyle = w.ground; c.fillRect(0, y, W, H - y);
    c.fillStyle = 'rgba(0,0,0,.16)'; c.fillRect(0, y, W, 4);
    if (document.documentElement.dataset.siteTheme === 'dark') { c.fillStyle = 'rgba(8,17,40,.5)'; c.fillRect(0, 0, W, H); }
  }
  Lab.create($('fig-worlds'), {
    step(S, dt) { shown = approach(shown, m() * w.g, dt, 0.15); },
    draw(S, c) {
      const { W, H } = S, y = H - 30, KD = Drawings.colours(), small = W < 480;
      scenery(c, W, H, y);
      const bs = (small ? 34 : 50) * (0.8 + 0.06 * m()), bw = small ? 118 : 200, bx = W * (small ? 0.27 : 0.3), bh = small ? 150 : 190;
      // balance: backpack on the left pan, standard masses of 1 kg on the right one
      const [L, R] = Drawings.balance(c, bx, y, bw, bh);
      Drawings.backpack(c, L.x, L.y, bs);
      const mw = small ? 14 : 20, mh = small ? 15 : 20;
      for (let i = 0; i < m(); i++) { const row = i < 3 ? 0 : 1, col = row ? i - 3 - 0.5 : i - (Math.min(m(), 3) - 1) / 2; Drawings.block(c, R.x + col * (mw + 2), R.y - row * (mh + 1), mw, mh, 'metal'); }
      lab(c, m() + ' × 1 kg', R.x, R.y + 26, 'center', C.ink, SMALL);
      lab(c, small ? 'bilancia' : 'bilancia a due piatti', bx, 20, 'center', C.ink);
      // stand with the dynamometer
      const dx = W * (small ? 0.76 : 0.78), top = 44, L0 = small ? 74 : 96;
      c.fillStyle = KD.metal; c.fillRect(dx + 62, top - 6, 7, y - top + 6); c.fillRect(dx - 8, top - 6, 76, 7);
      const hook = Drawings.dynamometer(c, dx, top, Math.PI / 2, L0, shown / FULL);
      Drawings.backpack(c, dx, hook.y + bs, bs);
      lab(c, 'dinamometro', dx + 16, 20, 'center', C.ink);
      lab(c, num(shown, 1) + ' N', dx - 14, top + L0 * 0.5, 'right', C.ink, '700 17px "Atkinson Hyperlegible Next", system-ui, sans-serif');
      // weight of the backpack, 0.75 px per newton from the middle of the bag
      const k = small ? 0.62 : 0.75, y0 = hook.y + bs * 0.55;
      arrow(c, dx, y0, dx, y0 + shown * k, C.F, { width: 5 });
      vlabel(c, 'P', dx - 18, y0 + Math.max(22, shown * k * 0.75), C.F);
    }
  });
  seg([...document.querySelectorAll('[data-world]')], b => { w = WORLDS[b.dataset.world]; report(); });
  report();
}

/* ---------- 5. The ring and the three weights ----------
   Force table seen from above: a ring is tied to three ropes that run over pulleys on the rim (radius 1) and carry the weights
   P1, P2, P3. Each rope pulls the ring towards its pulley with a force equal to its weight.
   The ring creeps along the resultant (speed proportional to it: overdamped motion, only a way to find the balance) until the
   resultant is zero or it reaches a pulley. If a weight exceeds the sum of the other two no position works;
   otherwise the pulleys can always be moved so that a balance exists.
   On the right the three forces are drawn tip to tail: they close a triangle exactly when the resultant is zero. */
{
  const ro = readout('ro-ring'), HOLD = 0.1;                         // HOLD = smallest distance between ring and pulley (radii of the table)
  const START = [150, 40, 270].map(d => d * DEG);
  let ang = START.slice(), pos = { x: 0, y: 0 }, geo = null, sel = -1;
  const P = ['r-ring1', 'r-ring2', 'r-ring3'].map(id => slider(id, v => v + ' N', () => S.play()));
  const forces = () => ang.map((a, i) => {                          // y upwards
    const dx = Math.cos(a) - pos.x, dy = Math.sin(a) - pos.y, d = Math.hypot(dx, dy), f = P[i]();
    return { x: f * dx / d, y: f * dy / d, d, a: Math.atan2(dy, dx) };
  });
  const total = F => F.reduce((s, f) => ({ x: s.x + f.x, y: s.y + f.y }), { x: 0, y: 0 });
  let res = 1;                                                       // intensity of the resultant (N)
  function advance(dt) {
    for (let k = 0; k < 20; k++) {
      const F = forces(), R = total(F), h = 0.35 * dt / 20;
      pos.x += R.x * h; pos.y += R.y * h;
      ang.forEach(a => {                                             // the ring cannot go past a pulley
        const dx = pos.x - Math.cos(a), dy = pos.y - Math.sin(a), d = Math.hypot(dx, dy);
        if (d < HOLD) { const q = d || 1; pos.x = Math.cos(a) + dx / q * HOLD; pos.y = Math.sin(a) + dy / q * HOLD; }
      });
    }
    res = Math.hypot(total(forces()).x, total(forces()).y);
  }
  function report() {
    const F = forces(), f = P.map(p => p()), big = f.findIndex((v, i) => v >= f[(i + 1) % 3] + f[(i + 2) % 3]);
    if (big >= 0) {
      const [a, b] = [0, 1, 2].filter(i => i !== big);
      ro('Il peso ' + (big + 1) + ' (' + f[big] + ' N) non è minore della somma degli altri due (' + f[a] + ' N + ' + f[b] + ' N): il triangolo non si chiude e l\'equilibrio non esiste.');
    } else if (res < 0.05) {
      const between = (i, j) => { let d = Math.abs(F[i].a - F[j].a) / DEG % 360; return num(d > 180 ? 360 - d : d) + '°'; };
      ro('Equilibrio: risultante nulla. Angoli tra le funi: ' + between(0, 1) + ' tra 1 e 2, ' + between(1, 2) + ' tra 2 e 3, ' + between(0, 2) + ' tra 1 e 3.');
    } else if (F.some(q => q.d < HOLD * 1.05)) ro('L\'anello è bloccato contro una carrucola. Con questi pesi l\'equilibrio è possibile: prova a spostare le carrucole.');
    else ro('Risultante ' + num(res, 1) + ' N: l\'anello si sta spostando…');
  }
  const S = Lab.create($('fig-ring'), {
    step(S, dt) { if (dt) advance(dt); report(); },
    hover: (S, p) => !!geo && ang.some(a => Math.hypot(p.x - geo.X(Math.cos(a)), p.y - geo.Y(Math.sin(a))) < 26),
    down(S, p) {
      sel = ang.findIndex(a => Math.hypot(p.x - geo.X(Math.cos(a)), p.y - geo.Y(Math.sin(a))) < 32);
      return sel >= 0;
    },
    move(S, p) {                                                     // the pulley slides along the rim, at least 25° away from the others
      const a = Math.atan2(geo.cy - p.y, p.x - geo.cx), far = (u, v) => Math.abs(Math.atan2(Math.sin(u - v), Math.cos(u - v)));
      if (ang.every((b, i) => i === sel || far(a, b) > 25 * DEG)) ang[sel] = a;
    },
    draw(S, c) {
      const { W, H } = S, wide = W > 540, KD = Drawings.colours();
      const area = wide ? { w: W * 0.56, h: H } : { w: W, h: H * 0.58 };
      const R = Math.min(area.w / 2 - 44, area.h / 2 - 48), cx = area.w / 2, cy = area.h / 2, X = v => cx + v * R, Y = v => cy - v * R;
      geo = { X, Y, cx, cy };
      const F = forces(), f = P.map(p => p()), sum = total(F);
      // table top, with a mark in the centre
      dot(c, cx, cy, R + 6, KD.wood); dot(c, cx, cy, R - 4, C.paper);
      c.strokeStyle = C.line; c.lineWidth = 1.5; c.beginPath(); c.arc(cx, cy, 13, 0, Math.PI * 2); c.moveTo(cx - 5, cy); c.lineTo(cx + 5, cy); c.moveTo(cx, cy - 5); c.lineTo(cx, cy + 5); c.stroke();
      const rx = X(pos.x), ry = Y(pos.y);
      ang.forEach((a, i) => {
        const px = X(Math.cos(a)), py = Y(Math.sin(a)), ox = px + 30 * Math.cos(a), oy = py - 30 * Math.sin(a);
        Drawings.rope(c, [[rx, ry], [px, py], [px + 14 * Math.cos(a), py - 14 * Math.sin(a)]], 2.5);
        // weight seen from above, hanging outside the rim: a disc that grows with the weight
        const rw = 11 + 0.6 * f[i];
        dot(c, ox, oy, rw, KD.metal); lab(c, String(f[i]), ox, oy, 'center', C.ink);
        handle(c, px, py, 9, KD.paint);
      });
      // forces on the ring: 10 N = 0.75 R
      const k = 0.075 * R;
      c.strokeStyle = C.obj; c.lineWidth = 4; c.beginPath(); c.arc(rx, ry, 8, 0, Math.PI * 2); c.stroke();
      F.forEach((q, i) => {
        arrow(c, rx, ry, rx + q.x * k, ry - q.y * k, C.F, { width: 4 });
        const n = f[i] || 1; vlabel(c, 'F', rx + q.x * k * 0.7 - q.y / n * 17, clamp(ry - q.y * k * 0.7 - q.x / n * 17, 18, area.h - 16), C.F, String(i + 1));
      });
      // forces tip to tail, centred in their area and scaled to fit it
      const T = wide ? { x: area.w, y: 34, w: W - area.w, h: H - 44 } : { x: 0, y: area.h + 24, w: W, h: H - area.h - 32 };
      c.strokeStyle = C.line; c.lineWidth = 1; c.beginPath();
      if (wide) { c.moveTo(T.x, 14); c.lineTo(T.x, H - 14); } else { c.moveTo(14, area.h); c.lineTo(W - 14, area.h); }
      c.stroke();
      lab(c, 'le tre forze in fila', T.x + T.w / 2, T.y - 10, 'center', C.ink);
      const pts = [{ x: 0, y: 0 }]; F.forEach(q => { const l = pts[pts.length - 1]; pts.push({ x: l.x + q.x, y: l.y + q.y }); });
      const xs = pts.map(q => q.x), ys = pts.map(q => q.y), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      const q = Math.min((T.w - 60) / Math.max(4, x1 - x0), (T.h - 56) / Math.max(4, y1 - y0), 22);
      const U = v => T.x + T.w / 2 + (v - (x0 + x1) / 2) * q, V = v => T.y + T.h / 2 - (v - (y0 + y1) / 2) * q;
      const closed = Math.hypot(sum.x, sum.y) < 0.05, mx = (pts[0].x + pts[1].x + pts[2].x) / 3, my = (pts[0].y + pts[1].y + pts[2].y) / 3;
      if (closed) { c.fillStyle = alpha(C.F, 0.1); c.beginPath(); pts.forEach(p => c.lineTo(U(p.x), V(p.y))); c.fill(); }
      else {                                                         // missing side, moved 16 px aside when it is almost parallel to a force, which would hide it
        const e = Math.hypot(sum.x, sum.y), flat = F.some((v, i) => Math.abs(sum.x * v.y - sum.y * v.x) < 0.25 * e * f[i]), sx = flat ? 16 * sum.y / e : 0, sy = flat ? 16 * sum.x / e : 0;
        arrow(c, U(pts[3].x) + sx, V(pts[3].y) + sy, U(0) + sx, V(0) + sy, C.muted, { width: 2, dash: [5, 5] });
      }
      F.forEach((_, i) => {
        const A = pts[i], B = pts[i + 1]; arrow(c, U(A.x), V(A.y), U(B.x), V(B.y), C.F, { width: 4 });
        const ex = (A.x + B.x) / 2 - mx, ey = (A.y + B.y) / 2 - my, l = Math.hypot(ex, ey) || 1;    // label pushed away from the centre of the triangle
        vlabel(c, 'F', U((A.x + B.x) / 2) + ex / l * 18, V((A.y + B.y) / 2) - ey / l * 18, C.F, String(i + 1));
      });
      lab(c, closed ? 'triangolo chiuso' : 'manca questo tratto', T.x + T.w / 2, T.y + T.h - 4, 'center', closed ? C.ok : C.muted);
    }
  });
  $('b-ring-reset').addEventListener('click', () => { ang = START.slice(); pos = { x: 0, y: 0 }; [3, 4, 5].forEach((v, i) => setSlider('r-ring' + (i + 1), v)); });
}

/* ---------- 6. Weights hanging from a spring ----------
   Hooke's law: at rest the elastic force k x balances the weight, so x = F / k. Springs: soft k = 50 N/m, stiff k = 100 N/m.
   Elastic limit: beyond lim newtons the soft spring stretches more than the law says and keeps part of the stretch for good:
   x = F/k + perm, with perm growing as BEND · (F − lim)² and never going back. The stiff one never gets there with these weights.
   Every time the spring settles the point (stretch, weight) is added to the graph. The mystery object weighs 4.6 N. */
{
  const BEND = 0.0035, NMAX = 10, MYSTERY = 4.6, ro = readout('ro-hooke');
  const SPRINGS = { soft: { k: 50, lim: 7, name: 'molla morbida', role: 'fabric', a: 13 }, stiff: { k: 100, lim: 14, name: 'molla rigida', role: 'wood', a: 10 } };
  const fresh = () => ({ soft: { perm: 0, pts: [] }, stiff: { perm: 0, pts: [] } });
  let id = 'soft', data = fresh(), n = 0, mystery = false, told = false, st = { x: 0, v: 0, still: true };
  const load = () => mystery ? MYSTERY : n;                          // each small weight is 1 N
  const target = () => load() / SPRINGS[id].k + data[id].perm;
  function hang() {                                                  // the load has changed: update the permanent stretch and set the spring moving
    const s = SPRINGS[id], d = data[id];
    d.perm = Math.max(d.perm, BEND * Math.max(0, load() - s.lim) ** 2);
    st.still = false; told = false; report(); S.play();
  }
  function report() {
    const s = SPRINGS[id], x = target() * 100;
    if (mystery) ro(told ? 'L\'oggetto misterioso pesa ' + num(MYSTERY, 1) + ' N.' : 'L\'oggetto misterioso allunga la molla di ' + num(x, 1) + ' cm. Leggi il suo peso sul grafico, poi controlla.');
    else if (!n) ro(data[id].perm > 0.001 ? 'La molla è scarica, ma resta allungata di ' + num(x, 1) + ' cm: si è deformata per sempre.' : 'Appendi i pesetti uno alla volta: ognuno pesa 1 N, cioè circa 100 g.');
    else ro('Peso ' + n + ' N · allungamento ' + num(x, 1) + ' cm' + (data[id].perm > 0.0001 ? ' · Troppo peso: la molla si è deformata e la proporzionalità non vale più.' : ' · rapporto F/x = ' + num(n / target()) + ' N/m'));
    $('b-hooke-add').disabled = mystery || n >= NMAX; $('b-hooke-remove').disabled = mystery || !n; $('b-hooke-check').disabled = !mystery;
    $('b-hooke-mystery').setAttribute('aria-pressed', mystery);
  }
  const S = Lab.create($('fig-hooke'), {
    step(S, dt) {
      if (st.still) return;
      const x1 = target();
      for (let i = 0; i < 5; i++) { st.v += (-220 * (st.x - x1) - 11 * st.v) * dt / 5; st.x += st.v * dt / 5; }   // damped oscillation around the new balance
      if (dt && Math.abs(st.x - x1) < 0.0004 && Math.abs(st.v) < 0.004) {
        st = { x: x1, v: 0, still: true };
        const pts = data[id].pts;
        if (!mystery && n && !pts.some(p => p.f === n && Math.abs(p.x - x1) < 1e-4)) pts.push({ f: n, x: x1 });
      }
    },
    draw(S, c) {
      const { W, H } = S, KD = Drawings.colours(), s = SPRINGS[id], left = Math.min(W * 0.36, 230), top = 34, L0 = 62;
      const ppm = (H - top - L0 - 122) / 0.24, X0 = left * 0.52, y0 = top + L0, y = y0 + st.x * ppm;
      Drawings.room(c, left, H, H - 22);
      c.fillStyle = KD.metal; c.fillRect(12, top - 7, left - 24, 8); c.fillRect(left - 22, top - 7, 7, H - 15 - top);
      Drawings.spring(c, X0, top, X0, y, s.a, 9);
      // hanger with one disc per weight, or the closed bag
      if (mystery) {
        c.fillStyle = KD.fabric2; c.beginPath(); c.moveTo(X0, y); c.lineTo(X0 + 10, y + 12); c.quadraticCurveTo(X0 + 32, y + 48, X0 + 18, y + 56); c.lineTo(X0 - 18, y + 56); c.quadraticCurveTo(X0 - 32, y + 48, X0 - 10, y + 12); c.fill();
        text(c, '?', X0, y + 37, { align: 'center', color: '#fff', halo: 'transparent', font: '700 22px "Atkinson Hyperlegible Next", system-ui, sans-serif' });
      } else {
        const dh = 8, bot = y + 14 + NMAX * dh;
        c.strokeStyle = KD.metal; c.lineWidth = 2.5; c.beginPath(); c.moveTo(X0, y); c.lineTo(X0, bot); c.stroke();
        c.fillStyle = KD.metal; c.fillRect(X0 - 20, bot, 40, 3);
        for (let i = 0; i < n; i++) { c.beginPath(); Drawings.rr(c, X0 - 18, bot - (i + 1) * dh, 36, dh - 1, 2); c.fillStyle = KD.hot; c.fill(); }
      }
      // stretch: from the end of the unloaded spring to the present end
      dashed(c, 14, y0, left - 26, y0);
      if (st.x > 0.004) {
        const xa = 22;
        arrow(c, xa, y0, xa, y, C.ink, { width: 2, head: 8 }); lab(c, 'x', xa - 12, (y0 + y) / 2, 'center', C.ink);
      }
      // elastic force and weight on the hook, 6 px per newton
      const f = load(), e = clamp(s.k * (st.x - data[id].perm), 0, 20);
      if (f) { arrow(c, X0 + 27, y + 4, X0 + 27, y + 4 - e * 6, C.F, { width: 3.5 }); arrow(c, X0 + 27, y + 10, X0 + 27, y + 10 + f * 6, C.F, { width: 3.5 }); }
      if (f && left > 180) { vlabel(c, 'F', X0 + 47, y - 4 - e * 3, C.F, 'el'); vlabel(c, 'P', X0 + 44, y + 16 + f * 3, C.F); }
      // graph
      c.fillStyle = C.paper; c.fillRect(left, 0, W - left, H);
      const gx = left + 44, G = axes(c, gx, 42, W - gx - 16, H - 96, { xmax: 24, ymax: 10, xs: 4, ys: 2, xl: 'allungamento x (cm)', yl: 'peso appeso (N)' });
      for (const key of ['soft', 'stiff']) {
        const q = SPRINGS[key], pts = data[key].pts, good = pts.filter(p => Math.abs(p.x - p.f / q.k) < 1e-6);
        const col = KD[q.role];
        if (good.length > 2) {                                      // enough aligned points: the straight line through the origin
          const fm = Math.min(10, 0.24 * q.k); c.strokeStyle = alpha(col, 0.7); c.lineWidth = 2; c.beginPath(); c.moveTo(G.X(0), G.Y(0)); c.lineTo(G.X(fm / q.k * 100), G.Y(fm)); c.stroke();
        }
        pts.forEach(p => dot(c, Math.min(G.X(p.x * 100), W - 6), G.Y(p.f), 5, col));
        if (pts.length) { const p = pts.reduce((a, b) => b.f > a.f ? b : a); lab(c, key === 'soft' ? 'morbida' : 'rigida', G.X(p.x * 100) + (key === 'soft' ? 2 : -10), G.Y(p.f) + (key === 'soft' ? 18 : 0), key === 'soft' ? 'center' : 'right', C.ink, SMALL); }
      }
      if (mystery && st.still) {
        const xm = target() * 100;
        dashed(c, G.X(xm), G.Y(0), G.X(xm), told ? G.Y(MYSTERY) : G.Y(10), C.ink);
        if (told) { dashed(c, G.X(0), G.Y(MYSTERY), G.X(xm), G.Y(MYSTERY), C.ink); dot(c, G.X(xm), G.Y(MYSTERY), 6, C.ink); }
      }
    }
  });
  $('b-hooke-add').addEventListener('click', () => { n = Math.min(NMAX, n + 1); hang(); });
  $('b-hooke-remove').addEventListener('click', () => { n = Math.max(0, n - 1); hang(); });
  $('b-hooke-mystery').addEventListener('click', () => { mystery = !mystery; hang(); });
  $('b-hooke-check').addEventListener('click', () => { told = true; report(); S.render(); });
  $('b-hooke-new').addEventListener('click', () => { data = fresh(); n = 0; mystery = false; st = { x: 0, v: 0, still: true }; report(); S.render(); });
  seg([$('b-hooke-soft'), $('b-hooke-stiff')], b => { id = b === $('b-hooke-soft') ? 'soft' : 'stiff'; n = 0; mystery = false; st = { x: data[id].perm, v: 0, still: true }; report(); S.render(); });
  report();
}

/* ---------- 7. The table is a very stiff spring ----------
   A book of weight P = 10 N on a table; a hand pulls it up (F > 0) or presses it down (F < 0). At rest N = P − F, never negative:
   if the hand pulls with more than P, the book leaves the table and is held by the hand alone (it is then lifted slowly).
   The table top bends like a spring with k = 100 000 N/m: 0.1 mm for every 10 N. The lens shows, much enlarged,
   two layers of the table joined by springs: the more they are squeezed, the harder they push. */
{
  const P = 10, KT = 1e5, ro = readout('ro-table');
  let lift = 0, F = 0;                                                // lift = height of the book (px); F = force shown, follows the slider
  const f = slider('r-tableF', v => v === 0 ? 'nessuna' : num(Math.abs(v)) + (v > 0 ? ' N verso l\'alto' : ' N verso il basso'), () => report());
  const normal = v => Math.max(0, P - v);
  const report = () => ro(f() > P ? 'La mano tira più del peso: il libro si stacca e il tavolo non spinge più. Forza normale 0 N.'
    : f() === P ? 'La mano regge tutto il peso: il libro sfiora il tavolo e la forza normale è 0 N.'
    : 'Forza normale ' + num(normal(f())) + ' N · il piano si incurva di circa ' + num(normal(f()) / KT * 1000, 2) + ' mm · risultante nulla');
  Lab.create($('fig-table'), {
    step(S, dt) { F = approach(F, f(), dt, 0.1); lift = approach(lift, f() > P ? 34 : 0, dt, 0.35); },
    draw(S, c) {
      const { W, H } = S, KD = Drawings.colours(), yf = H - 24, yt = H * 0.58, small = W < 520;
      const tx = small ? W * 0.36 : W * 0.35, bw = small ? 96 : 130, bh = 26, N = normal(F), k = Math.min(5, H / 85);   // k = px per newton
      Drawings.room(c, W, H, yf, 0, 80, small ? [] : [[W * 0.05, 40, 70, 90]]);
      Scenery.indoors(c, W, yf, [['plant', 0.92, 0.2]]);
      Drawings.table(c, tx - (small ? 104 : 170), tx + (small ? 104 : 170), yt, yf);
      const yb = yt - lift, top = yb - bh;
      Drawings.book(c, tx, yb, bw, bh);
      // hand: with a string when it pulls, flat on the book when it presses
      const skin = '#d4a181', h = 330;
      if (F > 0.3) { Drawings.rope(c, [[tx - bw * 0.3, top], [tx, top - 40], [tx + bw * 0.3, top]], 2); People.drawHand(c, tx + 3, top - 66, Math.PI / 2, h, skin); }
      else if (F < -0.3) People.drawHand(c, tx, top - 28, Math.PI / 2, h, skin);
      // forces on the book, side by side to keep them readable: weight, normal force, hand
      const ym = yb - bh / 2, xs = bw * 0.27;
      arrow(c, tx, ym, tx, ym + P * k, C.F, { width: 4.5 }); vlabel(c, 'P', tx + 15, ym + P * k - 2, C.F);
      if (N > 0.2) { arrow(c, tx - xs, yb, tx - xs, yb - N * k, C.F, { width: 4.5 }); vlabel(c, 'N', tx - xs - 16, yb - N * k + 6, C.F); }
      if (Math.abs(F) > 0.3) {                                       // pulling: from the book upwards; pressing: down onto the book
        const x = tx + xs, y0 = F > 0 ? ym : top - 4 + F * k, y1 = F > 0 ? ym - F * k : top - 4;
        arrow(c, x, y0, x, y1, C.F, { width: 4.5 }); vlabel(c, 'F', x + 17, F > 0 ? y1 + 6 : y0 + 8, C.F);
      }
      // lens
      const R = small ? 56 : 82, lx = W - R - 14, ly = small ? 78 : H * 0.4, d = N * R * 0.017;
      c.strokeStyle = C.obj; c.lineWidth = 1.2; c.beginPath(); c.moveTo(tx + bw * 0.35, yt + 3); c.lineTo(lx - R * 0.75, ly + R * 0.67); c.stroke();
      c.save(); c.beginPath(); c.arc(lx, ly, R, 0, Math.PI * 2); c.fillStyle = C.paper; c.fill(); c.clip();
      const ys = ly - R * 0.28, yl = ly + R * 0.62, n = 5, edge = R * 0.72;
      const sag = x => d * Math.exp(-((Math.max(0, Math.abs(x - lx) - edge) / (R * 0.2)) ** 2));   // the layer is flat under the book and rises beside it
      const gap = lift > 1 ? Math.min(R, lift) : 0;
      c.fillStyle = KD.fabric; c.fillRect(lx - edge, ys - R * 0.05 + d - gap - R, 2 * edge, R);   // cover of the book
      dashed(c, lx - R, ys, lx + R, ys, alpha(C.muted, 0.7), 1.2);
      for (let i = 0; i < n; i++) {
        const x = lx + (i - (n - 1) / 2) * R * 0.4;
        Drawings.spring(c, x, yl, x, ys + sag(x), R * 0.09, 5);
        dot(c, x, yl, R * 0.1, KD.wood);
      }
      c.strokeStyle = KD.wood; c.lineWidth = R * 0.1; c.lineCap = 'round'; c.beginPath();
      for (let x = lx - R; x <= lx + R; x += 4) c.lineTo(x, ys + sag(x));
      c.stroke(); c.restore();
      c.strokeStyle = C.obj; c.lineWidth = 3; c.beginPath(); c.arc(lx, ly, R, 0, Math.PI * 2); c.stroke();
      lab(c, small ? 'piano ingrandito' : 'il piano del tavolo, molto ingrandito', lx + R, ly + R + 16, 'right', C.ink);
    }
  });
  report();
}

/* ---------- 8. The lamp hanging from two wires ----------
   Lamp of weight P = 20 N in balance under the weight and the two tensions, directed along the wires. With α and β the angles of the
   wires above the horizontal: T1 cos α = T2 cos β and T1 sin α + T2 sin β = P, hence T1 = P cos β / sin(α + β), T2 = P cos α / sin(α + β).
   The two attachments slide on the ceiling and the lamp can be moved too (the wires get longer or shorter as needed).
   Lengths in metres, y downwards from the ceiling. Below, the three forces tip to tail: they always close a triangle. */
{
  const P = 20, HALF = 2.1, ro = readout('ro-lamp'), START = { a: -1.1, b: 0.8, x: 0, y: 1 };
  let q = { ...START }, geo = null, sel = '';
  const solve = () => {
    const al = Math.atan2(q.y, q.x - q.a), be = Math.atan2(q.y, q.b - q.x), s = Math.sin(al + be);
    return { al, be, T1: P * Math.cos(be) / s, T2: P * Math.cos(al) / s };
  };
  function report() {
    const r = solve(), d = a => num(a / DEG) + '°';
    ro('Lampada: 20 N · filo sinistro, a ' + d(r.al) + ' dall\'orizzontale: ' + num(r.T1, 1) + ' N · filo destro, a ' + d(r.be) + ': ' + num(r.T2, 1) + ' N');
  }
  const pts = () => ({ a: [geo.X(q.a), geo.Y(0)], b: [geo.X(q.b), geo.Y(0)], lamp: [geo.X(q.x), geo.Y(q.y) + 22] });
  const hit = p => { if (!geo) return ''; let best = '', bd = 34; for (const [k, [x, y]] of Object.entries(pts())) { const d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; best = k; } } return best; };
  const S = Lab.create($('fig-lamp'), {
    hover: (S, p) => !!hit(p),
    down(S, p) { sel = hit(p); return !!sel; },
    move(S, p) {                                                     // the lamp always stays between the two attachments
      const x = (p.x - S.W / 2) / geo.k, y = (p.y - 22 - geo.Y(0)) / geo.k, gap = 0.1;
      if (sel === 'a') q.a = clamp(x, -HALF, q.x - gap);
      else if (sel === 'b') q.b = clamp(x, q.x + gap, HALF);
      else { q.x = clamp(x, q.a + gap, q.b - gap); q.y = clamp(y, 0.25, 1.25); }
      report();
    },
    draw(S, c) {
      const { W, H } = S, yc = 30, hs = H * 0.6, k = Math.min((W - 40) / (2 * HALF), (hs - yc - 66) / 1.25), KD = Drawings.colours();
      geo = { k, X: v => W / 2 + v * k, Y: v => yc + v * k };
      const { X, Y } = geo, r = solve(), lx = X(q.x), ly = Y(q.y), kf = Math.min(2.4, W / 190);          // kf = px per newton
      c.fillStyle = KD.plaster; c.fillRect(0, 0, W, hs);
      c.fillStyle = KD.wall; c.fillRect(0, 0, W, yc); c.fillStyle = 'rgba(0,0,0,.12)'; c.fillRect(0, yc, W, 2);
      Drawings.rope(c, [[X(q.a), yc], [lx, ly], [X(q.b), yc]], 2.5);
      Drawings.lamp(c, lx, ly, 52);
      handle(c, X(q.a), yc, 9); handle(c, X(q.b), yc, 9);
      // forces on the point where the wires meet
      const t1 = { x: -r.T1 * Math.cos(r.al), y: -r.T1 * Math.sin(r.al) }, t2 = { x: r.T2 * Math.cos(r.be), y: -r.T2 * Math.sin(r.be) };
      arrow(c, lx, ly, lx, ly + P * kf, C.F, { width: 4.5 }); vlabel(c, 'P', lx + 34, ly + P * kf + 4, C.F);
      [[t1, r.T1, '1'], [t2, r.T2, '2']].forEach(([t, T, n], i) => {
        arrow(c, lx, ly, lx + t.x * kf, ly + t.y * kf, C.F, { width: 4.5 });
        const m = Math.max(0.6, 26 / (T * kf)), s = i ? 1 : -1;      // label beside the arrow, on the lower side of the wire
        vlabel(c, 'T', lx + t.x * kf * m - s * t.y / T * 18, ly + t.y * kf * m + s * t.x / T * 18, C.F, n);
      });
      // triangle: P downwards, then T2 up to the right, then T1 back to the start
      c.fillStyle = C.paper; c.fillRect(0, hs, W, H - hs); c.strokeStyle = C.line; c.lineWidth = 1; c.beginPath(); c.moveTo(0, hs); c.lineTo(W, hs); c.stroke();
      const kt = Math.min((H - hs - 64) / P, (W - 130) / 86),      // the tensions reach at most 86 N
            x0 = Math.max(70, W / 2 - t2.x * kt / 2), y0 = hs + 38;
      const B = [x0, y0 + P * kt], D = [x0 + t2.x * kt, y0 + P * kt + t2.y * kt];
      lab(c, 'le tre forze in fila', 14, hs + 16, 'left', C.ink);
      c.fillStyle = alpha(C.F, 0.1); c.beginPath(); c.moveTo(x0, y0); c.lineTo(...B); c.lineTo(...D); c.fill();
      arrow(c, x0, y0, ...B, C.F, { width: 4.5 }); arrow(c, ...B, ...D, C.F, { width: 4.5 }); arrow(c, ...D, x0, y0, C.F, { width: 4.5 });
      vlabel(c, 'P', x0 - 18, y0 + P * kt / 2, C.F);
      vlabel(c, 'T', (B[0] + D[0]) / 2 + 12, (B[1] + D[1]) / 2 + 18, C.F, '2'); vlabel(c, 'T', (x0 + D[0]) / 2 + 12, (y0 + D[1]) / 2 - 16, C.F, '1');
    }
  });
  $('b-lamp-flat').addEventListener('click', () => { q = { a: -HALF, b: HALF, x: 0, y: 0.25 }; report(); S.render(); });
  $('b-lamp-reset').addEventListener('click', () => { q = { ...START }; report(); S.render(); });
  report();
}

/* ---------- 9. How far does static friction hold? ----------
   A crate of 5 kg, with up to four extra loads of 5 kg, is pulled horizontally with a slowly growing force. It stays still, with friction
   equal to the pull, until the pull reaches Fmax = μs N, with N = m g; then it slips by half a metre and the pull stops.
   Every test adds the point (N, Fmax) to the graph: for each floor the points lie on a line through the origin with slope μs.
   The slip is only an animation: kinetic friction is studied in the chapter on the applications of the principles. */
{
  const STEP = 0.5, ro = readout('ro-slip');                         // STEP = distance covered when the crate slips (m)
  const FLOORS = {
    wood: { mu: 0.5, name: 'legno', role: 'wood', c: 0 },
    wet: { mu: 0.25, name: 'piastrelle bagnate', role: 'fabric', c: 1 },
    rubber: { mu: 0.75, name: 'gomma', role: 'fabric2', c: 2 }
  };
  let floor = FLOORS.wood, n = 0, F = 0, x = 0, t = 0, phase = 'rest', pts = [], last = null;   // phases: rest, pulling, slipping; x = position of the crate (m)
  const N = () => (n + 1) * 5 * g, fmax = () => floor.mu * N();
  const stop = () => { phase = 'rest'; F = 0; last = null; report(); S.render(); };
  function report() {
    if (phase === 'pulling') ro('Trazione ' + num(F, 1) + ' N · attrito statico ' + num(F, 1) + ' N: la cassa resta ferma.');
    else if (last) ro('La cassa si è staccata a ' + num(last.f, 1) + ' N, con forza normale ' + num(last.N, 0) + ' N: rapporto ' + num(last.f / last.N, 2));
    else ro('Forza normale ' + num(N(), 0) + ' N. Fino a quale forza la cassa resterà ferma?');
    $('b-slip-more').disabled = phase !== 'rest' || n >= 4; $('b-slip-less').disabled = phase !== 'rest' || n <= 0; $('b-slip-go').disabled = phase !== 'rest';
  }
  const S = Lab.create($('fig-slip'), {
    step(S, dt) {
      if (phase === 'pulling') {
        F += dt * Math.max(12, fmax() / 2.6);                       // about 2.5 s to reach the limit
        if (F >= fmax()) {
          F = fmax(); phase = 'slipping'; t = 0; last = { f: F, N: N() };
          if (!pts.some(p => p.floor === floor && p.N === N())) pts.push({ ...last, floor });
        }
        report();
      } else if (phase === 'slipping') {
        const T = 0.7, s = u => u * u * (3 - 2 * u), a = s(Math.min(1, t / T)); t += dt;
        x += STEP * (s(Math.min(1, t / T)) - a); F = last.f * Math.max(0, 1 - t / T);
        if (t >= T) { phase = 'rest'; F = 0; report(); }
      }
    },
    draw(S, c) {
      const { W, H } = S, yf = H * 0.42, KD = Drawings.colours(), ppm = Math.min(86, W / 4.6), bw = 0.85 * ppm, bh = 0.95 * ppm;
      const cam = x - (W / ppm) * 0.3, X = v => (v - cam) * ppm;
      Drawings.room(c, W, yf + 16, yf, cam, ppm);
      Scenery.indoors(c, W, yf, [['picture', 0.1, 0.26, { up: 0.55 }], ['plant', 0.93, 0.3]], cam * ppm);
      c.fillStyle = KD[floor.role]; c.fillRect(0, yf, W, 11);       // floor covering, with a mark every half metre that shows the slip
      c.fillStyle = 'rgba(0,0,0,.2)'; for (let v = Math.floor(cam * 2) / 2; X(v) < W; v += 0.5) c.fillRect(X(v), yf, 1.5, 11);
      const cx = X(x), h = 1.7 * ppm, yr = yf - 0.5 * h;     // yr = height of the rope, that of the hands
      Drawings.crate(c, cx, yf, bw, bh);
      for (let i = 0; i < n; i++) Drawings.block(c, cx, yf - bh - i * 0.12 * ppm, 0.5 * ppm, 0.115 * ppm, 'metal');
      // dynamometer between two pieces of rope; full scale 200 N
      const x1 = cx + bw / 2, L = 0.62 * ppm, hook = x1 + 0.3 * ppm, ring = hook + L + 12 + 0.45 * L * F / 200;
      Drawings.rope(c, [[x1, yr], [hook, yr]], 2.5);
      const px = X(x) + bw / 2 + 2.05 * ppm, hand = px - 0.15 * h;
      puller(c, px, yf, h, -1, { reach: 0.15, hand: 0.5, lean: 0.05 + 0.2 * F / 184, head: 'pony', torso: 'jacket', shirt: 'fabric', skin: '#d4a181' });
      Drawings.rope(c, [[ring, yr], [hand + 0.05 * h, yr]], 2.5);
      Drawings.dynamometer(c, ring, yr, Math.PI, L, F / 200);
      lab(c, num(F, 0) + ' N', (hook + ring) / 2, yr - 20, 'center', C.ink, '700 16px "Atkinson Hyperlegible Next", system-ui, sans-serif');
      // friction on the crate, 0.38 px per newton: equal to the pull while it is at rest
      const kf = 0.38 * ppm / 86;
      if (F > 4 && phase === 'pulling') { arrow(c, cx - bw / 2, yf - 5, cx - bw / 2 - F * kf - 6, yf - 5, C.F, { width: 4 }); vlabel(c, 'F', cx - bw / 2 - F * kf * 0.5 - 8, yf - 24, C.F, 'att'); }
      // graph, with one line per floor as soon as there are two points
      c.fillStyle = C.paper; c.fillRect(0, yf + 16, W, H - yf - 16);
      const G = axes(c, 46, yf + 54, W - 66, H - yf - 104, { xmax: 250, ymax: 200, xs: 50, ys: 50, xl: 'forza normale (N)', yl: 'attrito statico massimo (N)' });
      for (const fl of Object.values(FLOORS)) {
        const p = pts.filter(q => q.floor === fl), col = KD[fl.role];
        if (p.length > 1) { c.strokeStyle = alpha(col, 0.75); c.lineWidth = 2; c.beginPath(); c.moveTo(G.X(0), G.Y(0)); c.lineTo(G.X(250), G.Y(250 * fl.mu)); c.stroke(); }
        p.forEach(q => dot(c, G.X(q.N), G.Y(q.f), 5.5, col));
        if (p.length) { const m = p.reduce((a, b) => b.N > a.N ? b : a); lab(c, fl.name, G.X(m.N) - 10, G.Y(m.f) - 14, m.N < 60 ? 'left' : 'right', C.ink, SMALL); }
      }
      if (phase === 'pulling') { const gx = G.X(N()); c.strokeStyle = C.F; c.lineWidth = 3; c.beginPath(); c.moveTo(gx, G.Y(0)); c.lineTo(gx, G.Y(F)); c.stroke(); }  // friction growing at this normal force
    }
  });
  $('b-slip-go').addEventListener('click', () => { phase = 'pulling'; F = 0; last = null; report(); });
  $('b-slip-more').addEventListener('click', () => { n++; stop(); });
  $('b-slip-less').addEventListener('click', () => { n--; stop(); });
  $('b-slip-clear').addEventListener('click', () => { pts = []; stop(); });
  seg([...document.querySelectorAll('[data-floor]')], b => { floor = FLOORS[b.dataset.floor]; stop(); });
  report();
}

/* ---------- 10. How much must the rope hold? ----------
   A body of weight P = 100 N at rest on a ramp of height h and length l, held by a rope parallel to the ramp.
   Components of the weight: P∥ = P h / l along the ramp, P⊥ = P √(l² − h²) / l across it (similar triangles). The normal force is P⊥.
   - Cart: no friction, the rope pulls with P∥.
   - Crate on a rough ramp, μs = 0.3: friction helps with at most μs P⊥; the figure shows the smallest pull that keeps the crate
     at rest, max(0, P∥ − μs P⊥). When it is zero the rope is slack and friction equals P∥. */
{
  const P = 100, MU = 0.3, ro = readout('ro-ramp');
  let rough = false, T = 50;                                         // T = pull shown on the dynamometer, follows the computed one
  const h = slider('r-rampH', v => num(v, 1) + ' m', () => report()), l = slider('r-rampL', v => num(v, 1) + ' m', () => report());
  function forces() {
    const s = h() / l(), par = P * s, perp = P * Math.sqrt(1 - s * s), fr = rough ? Math.min(par, MU * perp) : 0;
    return { par, perp, fr, T: par - fr };
  }
  function report() {
    const f = forces(), a = 'P∥ = 100 N · ' + num(h(), 1) + ' m / ' + num(l(), 1) + ' m = ' + num(f.par, 1) + ' N · ';
    ro(a + (!rough ? 'la fune tira con ' + num(f.T, 1) + ' N'
      : f.T < 0.05 ? 'l\'attrito basta da solo (può arrivare a ' + num(MU * f.perp, 1) + ' N): la fune è allentata'
      : 'l\'attrito regge al massimo ' + num(f.fr, 1) + ' N, la fune deve tirare con almeno ' + num(f.T, 1) + ' N'));
  }
  Lab.create($('fig-ramp'), {
    step(S, dt) { T = approach(T, forces().T, dt, 0.12); },
    draw(S, c) {
      const { W, H } = S, KD = Drawings.colours(), yg = H - 84, ppm = Math.min((W - 96) / 4, (yg - 130) / 1.8);
      const s = h() / l(), a = Math.asin(s), base = Math.sqrt(l() ** 2 - h() ** 2), f = forces();
      const x0 = Math.max(26, (W - 40 - base * ppm) / 2), x1 = x0 + base * ppm, y1 = yg - h() * ppm;     // foot and top of the ramp
      Drawings.landscape(c, W, H, yg, 0, 80, { ground: 'stone' });
      Scenery.outdoors(c, W, yg, [['tree', 0.09, 0.24], ['house', 0.88, 0.18]]);
      // ramp, with a platform behind it that carries the post of the dynamometer
      c.fillStyle = rough ? KD.wood : KD.wall; c.beginPath(); c.moveTo(x0, yg); c.lineTo(x1, y1); c.lineTo(x1 + 40, y1); c.lineTo(x1 + 40, yg); c.closePath(); c.fill();
      c.strokeStyle = C.obj; c.lineWidth = 2.5; c.beginPath(); c.moveTo(x0, yg); c.lineTo(x1, y1); c.lineTo(x1 + 40, y1); c.stroke();
      if (rough) { c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 2; c.beginPath(); for (let d = 8; d < l() * ppm - 4; d += 9) { const x = x0 + d * Math.cos(a), y = yg - d * Math.sin(a); c.moveTo(x, y + 2); c.lineTo(x - 3, y + 8); } c.stroke(); }
      // measures of the ramp
      if (h() > 0.05) { lab(c, 'h = ' + num(h(), 1) + ' m', x1 + 34, (yg + y1) / 2, 'right', C.ink); }
      lab(c, 'l = ' + num(l(), 1) + ' m', x1 + 38, yg + 28, 'right', C.ink);
      // everything on the ramp is drawn in a frame turned along it: u along the ramp upwards, v away from it
      const size = Math.min(52, 0.75 * ppm), du = Math.max(size * 0.75, l() * ppm * 0.34), ro0 = size * 0.42;   // ro0 = height of the rope above the ramp
      const at = (u, v) => [x0 + u * Math.cos(a) - v * Math.sin(a), yg - u * Math.sin(a) - v * Math.cos(a)];
      const L = Math.min(84, 0.95 * ppm), uPost = l() * ppm + 22, post = at(uPost, ro0), foot = post[0];
      c.fillStyle = KD.metal; c.fillRect(foot - 3, Math.min(post[1] - 6, y1 - 10), 6, Math.max(10, y1 - post[1] + 6));
      const hook = Drawings.dynamometer(c, post[0], post[1], Math.PI - a, L, T / 100);
      const tie = at(du + size / 2, ro0), slack = rough && f.T < 0.05;
      if (slack) { const m = [(tie[0] + hook.x) / 2, (tie[1] + hook.y) / 2 + 9]; c.strokeStyle = KD.rope; c.lineWidth = 2.5; c.beginPath(); c.moveTo(...tie); c.quadraticCurveTo(...m, hook.x, hook.y); c.stroke(); }
      else Drawings.rope(c, [tie, [hook.x, hook.y]], 2.5);
      c.save(); c.translate(...at(du, 0)); c.rotate(-a);
      if (rough) Drawings.crate(c, 0, 0, size, size * 0.84); else Drawings.cart(c, 0, 0, size, size * 0.5);
      c.restore();
      // forces: 0.85 px per newton on wide screens
      const k = Math.min(0.85, W / 520), [gx, gy] = at(du, ro0), dir = (u, v) => [u * Math.cos(a) - v * Math.sin(a), -u * Math.sin(a) - v * Math.cos(a)];
      const vec = (u, v, o) => { const [dx, dy] = dir(u * k, v * k); arrow(c, gx, gy, gx + dx, gy + dy, o.soft ? alpha(C.F, 0.6) : C.F, { width: o.soft ? 3 : 4.5 }); return [gx + dx, gy + dy]; };
      const p1 = vec(-f.par, 0, { soft: true }), p2 = vec(0, -f.perp, { soft: true }), w = [gx, gy + P * k];
      dashed(c, ...p1, ...w, alpha(C.F, 0.5)); dashed(c, ...p2, ...w, alpha(C.F, 0.5));
      arrow(c, gx, gy, ...w, C.F, { width: 4.5 }); vlabel(c, 'P', w[0] - 4, Math.min(w[1] + 15, H - 14), C.F);
      if (f.par > 10) vlabel(c, 'P', p1[0] - 16, p1[1] - 8, C.F, '∥');
      if (f.par > 14) vlabel(c, 'P', p2[0] + 18, p2[1] + 6, C.F, '⊥');
      const nn = vec(0, f.perp, {}); vlabel(c, 'N', nn[0] - 16, nn[1] + 2, C.F);
      // rope and friction, one after the other up the ramp: together they balance the parallel component
      if (T > 3) { const t = vec(T, 0, {}); vlabel(c, 'T', t[0] - 14 * Math.sin(a) - 4, t[1] - 18, C.F); }
      if (f.fr > 3) {
        const [ax, ay] = at(du - size * 0.1, 3), [dx, dy] = dir(f.fr * k + 4, 0);
        arrow(c, ax, ay, ax + dx, ay + dy, C.F, { width: 4 }); vlabel(c, 'F', ax + dx + 16, ay + dy + 14, C.F, 'att');
      }
      lab(c, num(T, 0) + ' N', (post[0] + hook.x) / 2 - 24 * Math.sin(a), (post[1] + hook.y) / 2 - 22, 'center', C.ink, '700 16px "Atkinson Hyperlegible Next", system-ui, sans-serif');
    }
  });
  seg([$('b-ramp-cart'), $('b-ramp-crate')], b => { rough = b === $('b-ramp-crate'); report(); });
  report();
}
}
