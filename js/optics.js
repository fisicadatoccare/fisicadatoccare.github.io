/* Simulations of the chapter "L'ottica geometrica" (geometrical optics).
   Each { } block is an independent simulation, bound to a <div class="fig"> in ottica.html.
   Shared conventions:
   - light is made of rays: straight lines that change direction only where they meet a mirror or a different medium;
   - lengths are in cm (in m for the person, the pool and the eye's distances); conversion to pixels happens only when drawing;
   - rays are amber (Drawings role "ray"), because red, blue and purple are reserved for the vectors;
     solid line = the path of the light, dashed line = the prolongation of a ray, where there is no light;
   - directions are unit vectors [x, y]; formulas on directions hold whether y grows upwards or downwards;
   - sign rules: p > 0; q > 0 for real images, q < 0 for virtual ones; f > 0 for concave mirrors and converging lenses. */
{
const $ = id => document.getElementById(id);
const { C, text, alpha } = Lab;
const num = (x, d) => Lab.num(x, d).replace('-', '−');              // with a real minus sign
const UIF = '600 13px "Atkinson Hyperlegible Next", system-ui, sans-serif';
const SMALL = '500 12px "Atkinson Hyperlegible Next", system-ui, sans-serif';
const DEG = Math.PI / 180, TAU = 2 * Math.PI;
const NIGHT = 'rgb(11, 18, 48)';                                     // sky seen from space or at night, the same in both themes
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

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
const lab = (c, s, x, y, align = 'left', col = C.muted, font = UIF, halo) => text(c, s, x, y, { align, color: col, font, halo });
function dashed(c, x1, y1, x2, y2, col = C.muted, w = 1.5) {
  c.save(); c.strokeStyle = col; c.lineWidth = w; c.setLineDash([6, 5]);
  c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); c.restore();
}
function disc(c, x, y, r, col) { c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU); c.fillStyle = col; c.fill(); }

/* Light ray through the points [[x, y], ...]. a = opacity (how much light it carries), w = width,
   tip = true draws a small arrowhead halfway along every segment that is long enough */
function ray(c, pts, { a = 1, w = 2, tip = true } = {}) {
  const col = alpha(Drawings.colours().ray, a);
  c.save(); c.strokeStyle = c.fillStyle = col; c.lineWidth = w; c.lineJoin = 'round';
  c.beginPath(); pts.forEach(p => c.lineTo(p[0], p[1])); c.stroke();
  if (tip) for (let i = 1; i < pts.length; i++) {
    const [x1, y1] = pts[i - 1], [x2, y2] = pts[i], L = Math.hypot(x2 - x1, y2 - y1);
    if (L < 36) continue;
    const s = Math.min(0.5, 140 / L), ux = (x2 - x1) / L, uy = (y2 - y1) / L, x = x1 + (x2 - x1) * s, y = y1 + (y2 - y1) * s;
    c.beginPath(); c.moveTo(x + ux * 6, y + uy * 6); c.lineTo(x - ux * 4 - uy * 5, y - uy * 4 + ux * 5); c.lineTo(x - ux * 4 + uy * 5, y - uy * 4 - ux * 5); c.fill();
  }
  c.restore();
}
// Prolongation of a ray: dashed, because no light travels along it
const virtual = (c, x1, y1, x2, y2, a = 0.8) => dashed(c, x1, y1, x2, y2, alpha(Drawings.colours().ray, a), 1.7);
// Point at distance L from [x, y] along the direction [dx, dy]
const along = (p, d, L) => [p[0] + d[0] * L, p[1] + d[1] * L];

// Direction d after a reflection on a surface with unit normal m
function reflect(d, m) { const k = 2 * (d[0] * m[0] + d[1] * m[1]); return [d[0] - k * m[0], d[1] - k * m[1]]; }
/* Refraction (Snell's law in vector form) of the direction d on a surface with unit normal m, from index n1 to n2.
   Returns {dir, R}: R = fraction of the light that is reflected (Fresnel's formulas, unpolarised light);
   beyond the critical angle dir is null and R = 1 */
function refract(d, m, n1, n2) {
  let ci = -(d[0] * m[0] + d[1] * m[1]);
  if (ci < 0) { ci = -ci; m = [-m[0], -m[1]]; }                      // the normal must point towards the incoming light
  const e = n1 / n2, s2 = e * e * (1 - ci * ci);
  if (s2 >= 1) return { dir: null, R: 1 };
  const ct = Math.sqrt(1 - s2), a = e * ci - ct;
  const rs = (n1 * ci - n2 * ct) / (n1 * ci + n2 * ct), rp = (n1 * ct - n2 * ci) / (n1 * ct + n2 * ci);
  return { dir: [e * d[0] + a * m[0], e * d[1] + a * m[1]], R: (rs * rs + rp * rp) / 2 };
}

// Area shared by two discs of radii a and b whose centres are d apart
function overlap(a, b, d) {
  if (d >= a + b) return 0;
  if (d <= Math.abs(a - b)) return Math.PI * Math.min(a, b) ** 2;
  const A = Math.acos((d * d + a * a - b * b) / (2 * d * a)), B = Math.acos((d * d + b * b - a * a) / (2 * d * b));
  return a * a * (A - Math.sin(2 * A) / 2) + b * b * (B - Math.sin(2 * B) / 2);
}

// Colours: 'rgb(r, g, b)' strings as arrays, and mixed channel by channel (f = 0 → a, f = 1 → b)
const rgb = s => (String(s).match(/[\d.]+/g) || [0, 0, 0]).slice(0, 3).map(Number);
const mixed = (A, B, f) => A.map((v, i) => v + (B[i] - v) * f);
const mix = (a, b, f) => 'rgb(' + mixed(rgb(a), rgb(b), clamp(f, 0, 1)).map(Math.round).join(',') + ')';

// Framed panel with a title above it: paint(c) draws inside, clipped to the frame, with the origin at its top left corner
function panel(c, x, y, w, h, title, paint) {
  c.save(); Lab.rrect(c, x, y, w, h, 10); c.clip(); c.translate(x, y); paint(c); c.restore();
  c.strokeStyle = C.obj; c.lineWidth = 1.5; Lab.rrect(c, x, y, w, h, 10); c.stroke();
  lab(c, title, x + w / 2, y - 12, 'center', C.ink);
}

/* Out-of-focus picture, w × h, drawn at the origin: every point becomes a disc of radius r (px).
   paint(o, pad) draws the sharp picture on an opaque background that extends pad px beyond the edges; each pixel is then the average
   of the picture over the disc. (The blur filter of the canvas would be shorter, but Safari does not support it) */
const [sharp, soft] = [0, 1].map(() => document.createElement('canvas').getContext('2d', { willReadFrequently: true }));
function blurred(c, w, h, r, paint) {
  if (r < 0.5) return paint(c, 0);
  w = Math.round(w); h = Math.round(h);
  const pad = Math.ceil(r) + 1, W = w + 2 * pad, N = 48;
  sharp.canvas.width = W; sharp.canvas.height = h + 2 * pad;
  sharp.translate(pad, pad); paint(sharp, pad);
  const src = sharp.getImageData(0, 0, W, h + 2 * pad).data, img = new ImageData(w, h), shifts = [];
  for (let i = 0; i < N; i++) {                                      // points spread evenly over the disc, along a spiral
    const q = r * Math.sqrt((i + 0.5) / N), t = i * 2.39996;
    shifts.push(4 * ((Math.round(q * Math.sin(t)) + pad) * W + Math.round(q * Math.cos(t)) + pad));
  }
  for (let y = 0, k = 0; y < h; y++) for (let x = 0; x < w; x++, k += 4) {
    let R = 0, G = 0, B = 0;
    for (const s of shifts) { const p = s + 4 * (y * W + x); R += src[p]; G += src[p + 1]; B += src[p + 2]; }
    img.data[k] = R / N; img.data[k + 1] = G / N; img.data[k + 2] = B / N; img.data[k + 3] = 255;
  }
  soft.canvas.width = w; soft.canvas.height = h; soft.putImageData(img, 0, 0);
  c.drawImage(soft.canvas, 0, 0);
}

/* ---------- Coin in the cup, shared by simulations 1 and 10 ----------
   Section of a cup through its axis (cm): inside from x = 0 to 8 and from y = 0 to 9 (y upwards), water up to the level h.
   The coin lies on the bottom; the eye looks from the left over the rim (0, 9).
   The ray from a point of the bottom to the eye crosses the surface where n sin(angle in water) = sin(angle in air).
   The panel shows what the eye sees: for every pixel a ray is followed backwards from the eye into the cup, in three
   dimensions, bending it at the water surface; the colour is that of the first thing it meets.
   o = {fig, level (slider id), ro, rays (true = draw the rays and let the reader drag the eye)} */
const N_WATER = 1.33;
function cupSim(o) {
  const CUP = { w: 8, h: 9, wall: 0.5, foot: 0.7 }, COIN = { x: 5.75, r: 0.9 };
  const eye = { x: -10, y: 22 }, ro = readout(o.ro);
  let geo = null, view = null, sim = null;
  const refresh = () => { view = null; report(); sim.render(); };
  const level = slider(o.level, v => v ? num(v, 1) + ' cm' : 'vuota', () => refresh());

  // where the ray from (px, 0) to the eye crosses the surface: the expression grows with s, so bisection finds its zero
  function crossing(px) {
    const h = level();
    if (!h) return px;
    let a = Math.min(px, eye.x), b = Math.max(px, eye.x);
    for (let i = 0; i < 40; i++) {
      const s = (a + b) / 2;
      N_WATER * (s - px) / Math.hypot(s - px, h) + (s - eye.x) / Math.hypot(s - eye.x, eye.y - h) > 0 ? b = s : a = s;
    }
    return (a + b) / 2;
  }
  // height at which that ray passes over the near side of the cup (x = 0)
  function overRim(px) {
    if (eye.x >= 0) return Infinity;
    const h = level(), s = crossing(px);
    return s < 0 ? h * px / (px - s) : h + (eye.y - h) * s / (s - eye.x);
  }
  const seen = px => overRim(px) >= CUP.h;
  // apparent position of the point (px, 0): intersection of the prolongations of two very close rays
  function apparent(px) {
    const h = level(), s = crossing(px);
    if (!h) return { x: px, y: 0 };
    const slope = u => { const i = N_WATER * (u - px) / Math.hypot(u - px, h); return i / Math.sqrt(1 - i * i); };   // dx/dy in air
    const e = 1e-3, t0 = slope(s), t1 = slope(s + e), y = h - e / (t1 - t0);
    return { x: s + t0 * (y - h), y };
  }
  function report() {
    const a = seen(COIN.x - COIN.r), b = seen(COIN.x + COIN.r), h = level();
    const what = a && b ? 'La moneta si vede tutta.' : a || b ? 'Si vede una parte della moneta.' : 'La moneta è nascosta dal bordo.';
    ro((h ? 'Acqua: ' + num(h, 1) + ' cm. ' : 'Tazza vuota. ') + what +
      (o.rays && h ? ' Sembra ' + num(apparent(COIN.x).y, 1) + ' cm più in alto di dov\'è.' : ''));
  }

  // picture seen by the eye, w × h pixels
  function look(w, h) {
    const KD = Drawings.colours(), img = new ImageData(w, h), lev = level(), R = CUP.w / 2, Ro = R + CUP.wall;
    const col = { out: rgb(KD.fabric), rim: rgb(KD.light), wall: rgb(mix(KD.light, KD.metal, 0.35)), floor: rgb(mix(KD.light, KD.metal, 0.7)), coin: rgb(KD.paint), water: rgb(KD.water), table: rgb(KD.parquet) };
    // camera: it looks at the middle of the cup; the horizontal axis of the picture is the z axis of the scene
    const E = [eye.x - R, eye.y, 0], T = [0, 5.4, 0], D = Math.hypot(E[0], E[1] - T[1]), F = [-E[0] / D, (T[1] - E[1]) / D];
    const up = [-F[1], F[0]], unit = 11.5 / Math.min(h, w) / D;      // the cup fills the shorter side of the picture
    // along the ray P + t d: distance at which it leaves (or, with sign −1, enters) the vertical cylinder of radius q
    const cyl = (P, d, q, sign) => {
      const a = d[0] * d[0] + d[2] * d[2], b = P[0] * d[0] + P[2] * d[2], k = b * b - a * (P[0] * P[0] + P[2] * P[2] - q * q);
      return k < 0 ? Infinity : (-b + sign * Math.sqrt(k)) / a;
    };
    const go = (P, d, t) => [P[0] + d[0] * t, P[1] + d[1] * t, P[2] + d[2] * t];
    const trace = d => {
      const top = go(E, d, (CUP.h - E[1]) / d[1]), r = Math.hypot(top[0], top[2]);
      if (r > R) {
        if (r <= Ro) return col.rim;
        const s = go(E, d, cyl(E, d, Ro, -1));
        return s[1] < CUP.h && s[1] > -CUP.foot ? mixed(col.out, [0, 0, 0], 0.25 * Math.abs(s[2]) / Ro) : col.table;
      }
      const shade = p => mixed(col.wall, [0, 0, 0], 0.16 * Math.abs(p[2]) / R);
      const wall = go(top, d, cyl(top, d, R, 1));
      if (wall[1] > lev) return shade(wall);                         // dry part of the wall
      const S = go(top, d, (lev - top[1]) / d[1]);
      let e = d;
      if (lev > 0) {                                                 // refraction on the horizontal surface: the horizontal part is divided by n
        const L = Math.hypot(...d), x = d[0] / L / N_WATER, z = d[2] / L / N_WATER;
        e = [x, -Math.sqrt(1 - x * x - z * z), z];
      }
      const bot = go(S, e, -S[1] / e[1]);
      let q;
      if (Math.hypot(bot[0], bot[2]) < R) q = Math.hypot(bot[0] - (COIN.x - R), bot[2]) < COIN.r ? col.coin : col.floor;
      else q = shade(go(S, e, cyl(S, e, R, 1)));
      return lev > 0 ? mixed(q, col.water, 0.35) : q;
    };
    for (let j = 0, i = 0; j < h; j++) for (let k = 0; k < w; k++, i += 4) {
      const u = (k + 0.5 - w / 2) * unit, v = (h / 2 - j - 0.5) * unit;
      const q = trace([F[0] + up[0] * v, F[1] + up[1] * v, u]);
      img.data[i] = q[0]; img.data[i + 1] = q[1]; img.data[i + 2] = q[2]; img.data[i + 3] = 255;
    }
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    cv.getContext('2d').putImageData(img, 0, 0);
    return cv;
  }

  const near = p => geo && Math.hypot(p.x - geo.X(eye.x), p.y - geo.Y(eye.y)) < 34;
  sim = Lab.create($(o.fig), {
    hover: o.rays ? (S, p) => near(p) : undefined,
    down: o.rays ? (S, p) => near(p) : undefined,
    move(S, p) { eye.x = clamp((p.x - geo.x0) / geo.k, -12, 3); eye.y = clamp((geo.y0 - p.y) / geo.k, 13, 23); refresh(); },
    resize() { view = null; },
    draw(S, c) {
      const { W, H } = S, KD = Drawings.colours(), wide = W >= 520;
      const ws = wide ? W * 0.56 : W, hs = wide ? H : H - 200;         // side view; the panel is on its right, or below on narrow screens
      const k = Math.min((hs - 34) / 25, (ws - 16) / 26), x0 = ws / 2 + 0.2 * k, y0 = hs - 14 - CUP.foot * k;
      const X = x => x0 + x * k, Y = y => y0 - y * k;
      geo = { k, x0, y0, X, Y };
      c.save(); c.beginPath(); c.rect(0, 0, W, hs); c.clip();
      // table, handle, cup in section
      c.fillStyle = KD.parquet; c.fillRect(0, Y(-CUP.foot), W, hs);
      c.strokeStyle = KD.fabric; c.lineWidth = 0.8 * k; c.beginPath(); c.arc(X(8.4), Y(4.6), 2.3 * k, -Math.PI / 2, Math.PI / 2); c.stroke();
      c.fillStyle = mix(KD.light, KD.metal, 0.35); c.fillRect(X(0), Y(CUP.h), CUP.w * k, CUP.h * k);
      const lev = level();
      c.fillStyle = KD.paint; c.fillRect(X(COIN.x - COIN.r), Y(0.3), 2 * COIN.r * k, 0.3 * k);
      if (lev) Drawings.liquid(c, () => c.rect(X(0), Y(CUP.h), CUP.w * k, CUP.h * k), Y(lev), 'water', 0.6);
      c.fillStyle = KD.fabric; c.beginPath();
      c.moveTo(X(-CUP.wall), Y(CUP.h)); c.lineTo(X(0), Y(CUP.h)); c.lineTo(X(0), Y(0)); c.lineTo(X(CUP.w), Y(0)); c.lineTo(X(CUP.w), Y(CUP.h));
      c.lineTo(X(CUP.w + CUP.wall), Y(CUP.h)); c.lineTo(X(CUP.w + CUP.wall), Y(-CUP.foot)); c.lineTo(X(-CUP.wall), Y(-CUP.foot)); c.closePath(); c.fill();
      if (o.rays) {
        for (const px of [COIN.x - COIN.r, COIN.x + COIN.r]) {
          const s = crossing(px), y = overRim(px), P = [X(px), Y(0.3)];
          if (y >= CUP.h) ray(c, lev ? [P, [X(s), Y(lev)], [X(eye.x), Y(eye.y)]] : [P, [X(eye.x), Y(eye.y)]]);
          else ray(c, lev && s > 0 ? [P, [X(s), Y(lev)], [X(0), Y(y)]] : [P, [X(0), Y(y)]], { a: 0.45, tip: false });   // stopped by the cup
          if (lev && s > 0) { const q = apparent(px); virtual(c, X(s), Y(lev), X(q.x), Y(q.y + 0.3)); }
        }
        if (lev) {                                                   // the coin where it seems to be
          const a = apparent(COIN.x - COIN.r), b = apparent(COIN.x + COIN.r);
          c.save(); c.globalAlpha = 0.6; c.strokeStyle = KD.paint; c.lineWidth = 0.35 * k; c.beginPath(); c.moveTo(X(a.x), Y(a.y + 0.3)); c.lineTo(X(b.x), Y(b.y + 0.3)); c.stroke(); c.restore();
        }
      }
      Drawings.eye(c, X(eye.x), Y(eye.y), Math.max(9, 0.95 * k), Math.atan2(eye.y - 5, 4 - eye.x));
      c.restore();
      const w = Math.round(wide ? W - ws - 18 : Math.min(W - 40, 250)), h = Math.round(wide ? Math.min(H - 70, w) : 160);
      const key = w + 'x' + h + KD.fabric;                           // the picture is computed again only when something has changed
      if (!view || view.key !== key) view = { key, cv: look(w * 2, h * 2) };
      panel(c, wide ? ws : (W - w) / 2, wide ? (H - h) / 2 + 12 : hs + 26, w, h, 'Che cosa vede l\'occhio', q => q.drawImage(view.cv, 0, 0, w, h));
    }
  });
  report();
}

/* ---------- 1. The coin that appears (at the top of the page) ---------- */
cupSim({ fig: 'fig-coin', level: 'r-coin', ro: 'ro-coin' });

/* ---------- 2. Shadow and penumbra ----------
   Round lamp of radius R at x = 0, ball of radius 4 cm at x = b, screen at x = 120 cm, all on the same axis.
   The ball is treated as a disc: the angles are small. Edge of the shadow: line from the top of the lamp over the top of the
   ball; edge of the penumbra: line from the bottom of the lamp over the top of the ball.
   Visible part of the lamp from a point y of the screen: the ball, projected from that point onto the plane of the lamp,
   is a disc of radius r D/(D − b), and what it covers is the overlap of the two discs. */
{
  const D = 120, r = 4, ro = readout('ro-shadow');
  let y = 5, geo = null, sim = null;
  const refresh = () => { report(); sim.render(); };
  const lampSize = slider('r-lamp', v => num(v, v < 1 ? 1 : 0) + ' cm', () => refresh());
  const ballAt = slider('r-ball', v => v + ' cm', () => refresh());
  const R = () => lampSize() / 2;
  const cover = y => { const m = D / (D - ballAt()); return { rad: r * m, off: y * (1 - m) }; };           // projected ball: radius and centre
  const visible = y => { const q = cover(y); return 1 - overlap(R(), q.rad, Math.abs(q.off)) / (Math.PI * R() ** 2); };
  const umbra = () => R() + (r - R()) * D / ballAt(), penumbra = () => -R() + (r + R()) * D / ballAt();
  function report() {
    const v = visible(y);
    ro(v < 0.001 ? 'L\'occhio è nell\'ombra: la lampada è tutta coperta.' : v > 0.999 ? 'L\'occhio è in piena luce: vede tutta la lampada.' :
      Math.abs(y) < -umbra() ? 'La lampada è più grande della palla vista da qui: l\'occhio ne vede il bordo tutto intorno.' :
      'L\'occhio è nella penombra: vede il ' + num(v * 100, 0) + ' % della lampada.');
  }
  sim = Lab.create($('fig-shadow'), {
    hover: (S, p) => geo && Math.abs(p.x - geo.xs) < 40 && p.y < geo.hs,
    down(S, p) { if (Math.abs(p.x - geo.xs) > 60 || p.y > geo.hs) return false; this.move(S, p); },
    move(S, p) { y = clamp((geo.yc - p.y) / geo.k, -geo.top, geo.top); refresh(); },
    draw(S, c) {
      const { W, H } = S, KD = Drawings.colours(), hs = H - 176, yc = hs / 2, k = Math.min((W - 64) / (D + 4), 5.4);
      const x0 = (W - D * k) / 2 - 4, X = x => x0 + x * k, Y = v => yc - v * k, b = ballAt(), xs = X(D);
      geo = { xs, yc, k, hs, top: yc / k - 2 };
      y = clamp(y, -geo.top, geo.top);
      // light from the whole lamp, then penumbra and shadow behind the ball
      const beam = (pts, col) => { c.beginPath(); pts.forEach(p => c.lineTo(X(p[0]), Y(p[1]))); c.closePath(); c.fillStyle = col; c.fill(); };
      const u = umbra(), pe = penumbra(), T = geo.top + 2;
      c.save(); c.beginPath(); c.rect(0, 0, xs, hs); c.clip();
      beam([[0, R()], [D, T], [D, -T], [0, -R()]], alpha(KD.ray, 0.28));
      beam([[b, r], [D, pe], [D, -pe], [b, -r]], alpha(C.ink, 0.22));
      const tip = u > 0 ? D : b + r * b / (R() - r);                 // with a big lamp the shadow ends in a point before the screen
      beam([[b, r], [tip, Math.max(u, 0)], [tip, -Math.max(u, 0)], [b, -r]], alpha(C.ink, 0.5));
      c.restore();
      for (const s of [1, -1]) {                                     // the four rays that graze the ball
        ray(c, [[X(0), Y(s * R())], [X(D), Y(s * u)]], { tip: false, w: 1.5 });
        ray(c, [[X(0), Y(-s * R())], [X(D), Y(s * pe)]], { tip: false, w: 1.5 });
      }
      disc(c, X(0), yc, Math.max(3, R() * k), KD.flame); disc(c, X(0), yc, Math.max(2, R() * k * 0.6), KD.light);
      Drawings.ball(c, X(b), yc, r * k, 0, 'fabric');
      c.fillStyle = KD.metal; c.fillRect(xs, 6, 5, hs - 12);
      lab(c, 'lampada', Math.max(X(0), 34), hs - 14, 'center'); lab(c, 'palla', X(b), hs - 14, 'center'); lab(c, 'schermo', xs - 8, hs - 14, 'right');
      Drawings.eye(c, xs + 2, Y(y), 11, Math.PI);
      // panel 1: the screen seen from the front, with the brightness computed at growing distances from the centre
      const w = Math.min((W - 48) / 2, 260), h = 126, yp = H - h - 12, s = h / 2 / (geo.top + 1);
      const lit = f => mix(NIGHT, mix(KD.flame, 'rgb(255,250,235)', 0.75), 0.12 + 0.88 * f);
      panel(c, W / 2 - w - 8, yp, w, h, 'Lo schermo visto di fronte', q => {
        const far = Math.hypot(w, h) / 2, g = q.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, far);
        for (let i = 0; i <= 60; i++) g.addColorStop(i / 60, lit(visible(i / 60 * far / s)));
        q.fillStyle = g; q.fillRect(0, 0, w, h);
        q.strokeStyle = '#ffffff'; q.lineWidth = 4; q.beginPath(); q.arc(w / 2, h / 2 - y * s, 5, 0, TAU); q.stroke();
        q.strokeStyle = KD.rubber; q.lineWidth = 2; q.stroke();
      });
      // panel 2: lamp and ball seen by the eye
      panel(c, W / 2 + 8, yp, w, h, 'Che cosa vede l\'occhio', q => {
        const m = cover(y), z = 40 / Math.max(R(), 2);
        q.fillStyle = NIGHT; q.fillRect(0, 0, w, h);
        disc(q, w / 2, h / 2, R() * z, KD.flame); disc(q, w / 2, h / 2, R() * z * 0.6, 'rgb(255,250,235)');
        disc(q, w / 2, h / 2 - m.off * z, m.rad * z, KD.fabric);
      });
    }
  });
  report();
}

/* ---------- 3. Eclipses ----------
   Model not to scale, but consistent: Sun of radius 10 at the origin, Earth of radius 4 at x = 100, Moon of radius 2 around the Earth.
   The distances of the Moon are chosen so that, seen from the Earth, Moon and Sun have the same ratio of apparent sizes as in
   reality: Moon 6.6 % larger than the Sun at 356 000 km, 6.5 % smaller at 407 000 km. So total, partial and annular eclipses
   follow from the geometry. The Moon's orbit is drawn in the plane of the figure: its real tilt, which makes eclipses rare, is left out.
   ph = angle of the Moon from the direction of the Sun; ob = position of the observer from the same direction. */
{
  const RS = 10, RE = 4, RM = 2, D = 100, ro = readout('ro-eclipse');
  let sim = null;
  const refresh = () => { report(); sim.render(); };
  const ph = slider('r-moon', v => v + '°', () => refresh());
  const dist = slider('r-moond', v => v + ' 000 km', () => refresh());
  const ob = slider('r-obs', v => v + '°', () => refresh());
  function state() {
    const ratio = 1.066 - (dist() - 356) / 51 * 0.131, d = RE + RM * (D - RE) / RS / ratio;
    const a = ph() * DEG, b = ob() * DEG, M = [D - d * Math.cos(a), d * Math.sin(a)], O = [D - RE * Math.cos(b), RE * Math.sin(b)];
    const angle = P => Math.atan2(P[1] - O[1], O[0] - P[0]);          // direction in the sky, 0 = towards the left
    const rs = Math.asin(RS / Math.hypot(...O)), rm = Math.asin(RM / Math.hypot(M[0] - O[0], M[1] - O[1]));
    const sep = angle(M) - angle([0, 0]), as = Math.abs(sep);
    const hid = M[0] < D ? overlap(rs, rm, as) / (Math.PI * rs * rs) : 0;
    let kind = 'none';
    if (hid > 0) kind = as <= rm - rs ? 'total' : as <= rs - rm ? 'annular' : 'partial';
    const u = RE - (M[0] - D) * (RS - RE) / D, off = Math.abs(M[1]);  // radius of the Earth's shadow where the Moon is
    if (M[0] > D && off < u + RM) kind = off < u - RM ? 'moonTotal' : 'moonPartial';
    return { M, O, d, rs, rm, sep, hid, kind, u };
  }
  function report() {
    const s = state();
    ro({ none: 'Nessuna eclissi: Sole, Terra e Luna non sono allineati, o l\'ombra non arriva all\'osservatore.',
      total: 'Eclissi totale di Sole: l\'osservatore è nell\'ombra della Luna.',
      annular: 'Eclissi anulare di Sole: la Luna è lontana e non basta a coprire tutto il Sole.',
      partial: 'Eclissi parziale di Sole: è coperto il ' + num(s.hid * 100, 0) + ' % del disco.',
      moonTotal: 'Eclissi totale di Luna: la Luna è tutta nell\'ombra della Terra.',
      moonPartial: 'Eclissi parziale di Luna: solo una parte della Luna è nell\'ombra della Terra.' }[s.kind]);
  }
  // ball lit from the Sun at the origin: the half facing away is dark
  function globe(c, x, y, r, a, col) {
    disc(c, x, y, r, col);
    c.beginPath(); c.arc(x, y, r, a - Math.PI / 2, a + Math.PI / 2); c.fillStyle = 'rgba(5,8,25,.72)'; c.fill();
  }
  sim = Lab.create($('fig-eclipse'), {
    draw(S, c) {
      const { W, H } = S, KD = Drawings.colours(), hs = H - 176, k = Math.min((W - 10) / 146, hs / 50), yc = hs / 2;
      const X = x => (W - 146 * k) / 2 + (x + 12) * k, Y = y => yc - y * k, s = state();
      c.save(); c.beginPath(); c.rect(0, 0, W, hs); c.clip();
      c.fillStyle = NIGHT; c.fillRect(0, 0, W, hs);
      // shadow cone and penumbra behind a body of radius r centred at P
      const cone = (P, r, penumbra) => {
        const L = Math.hypot(...P), ux = P[0] / L, uy = P[1] / L, at = (t, w) => [X(P[0] + ux * t - uy * w), Y(P[1] + uy * t + ux * w)];
        const poly = (pts, col) => { c.beginPath(); pts.forEach(p => c.lineTo(...p)); c.closePath(); c.fillStyle = col; c.fill(); };
        if (penumbra) { const t = 26, w = r + t * (RS + r) / L; poly([at(0, r), at(t, w), at(t, -w), at(0, -r)], 'rgba(150,165,215,.22)'); }
        poly([at(0, r), at(L * r / (RS - r), 0), at(0, -r)], 'rgba(150,165,215,.42)');
      };
      cone([D, 0], RE, false); cone(s.M, RM, true);
      c.strokeStyle = 'rgba(200,210,240,.35)'; c.lineWidth = 1; c.setLineDash([4, 5]); c.beginPath(); c.arc(X(D), yc, s.d * k, 0, TAU); c.stroke(); c.setLineDash([]);
      disc(c, X(0), yc, RS * k * 1.12, alpha(KD.flame, 0.35)); disc(c, X(0), yc, RS * k, KD.flame);
      globe(c, X(D), yc, RE * k, 0, KD.fabric);
      globe(c, X(s.M[0]), Y(s.M[1]), RM * k, -Math.atan2(s.M[1], s.M[0]), s.kind === 'moonTotal' ? KD.hot : 'rgb(214,218,228)');
      disc(c, X(s.O[0]), Y(s.O[1]), 4, KD.paint); c.strokeStyle = NIGHT; c.lineWidth = 1; c.stroke();
      const L = (t, x, y, al = 'center') => lab(c, t, x, y, al, 'rgb(214,220,240)', UIF, NIGHT);
      L('Sole', Math.max(X(0), 24), yc + RS * k + 18); L('Terra', X(D), yc + RE * k + 15); L('Luna', X(s.M[0]), Y(s.M[1]) - RM * k - 12);
      c.restore();
      // panel: the sky seen by the observer
      const w = Math.min(W - 40, 300), h = 126, moon = s.M[0] > D && s.kind !== 'none', R = 36;
      panel(c, (W - w) / 2, H - h - 12, w, h, moon ? 'Il cielo di notte: la Luna' : 'Il cielo visto dall\'osservatore: il Sole', q => {
        if (moon) {
          q.fillStyle = NIGHT; q.fillRect(0, 0, w, h);
          const z = R / RM;                                          // px per unit of the model
          disc(q, w / 2, h / 2, R, 'rgb(226,226,216)');
          q.save(); q.beginPath(); q.arc(w / 2, h / 2, R, 0, TAU); q.clip();
          disc(q, w / 2, h / 2 + s.M[1] * z, s.u * z, alpha(s.kind === 'moonTotal' ? mix(KD.hot, 'rgb(40,15,10)', 0.35) : 'rgb(45,25,30)', 0.93));   // the little light bent by the Earth's air is reddish
          q.restore();
          return;
        }
        const z = R / s.rs, dark = clamp((s.hid - 0.6) / 0.4, 0, 1) ** 2, sky = mix('rgb(120,185,235)', NIGHT, s.kind === 'annular' ? dark * 0.5 : dark);
        q.fillStyle = sky; q.fillRect(0, 0, w, h);
        if (s.kind === 'total') { const g = q.createRadialGradient(w / 2, h / 2, R, w / 2, h / 2, R * 1.9); g.addColorStop(0, 'rgba(255,255,255,.8)'); g.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = g; q.fillRect(0, 0, w, h); }
        disc(q, w / 2, h / 2, R, 'rgb(255,226,130)');
        if (s.hid > 0) disc(q, w / 2, h / 2 - s.sep * z, s.rm * z, s.kind === 'total' ? 'rgb(8,10,24)' : mix(sky, 'rgb(20,28,60)', 0.45));
      });
    }
  });
  $('b-sun').addEventListener('click', () => { setSlider('r-moon', 0); setSlider('r-obs', 0); });
  $('b-moon').addEventListener('click', () => setSlider('r-moon', 180));
  report();
}

/* ---------- 4. Pinhole camera ----------
   Candle 10 cm tall at distance p from the hole, back wall at distance b behind it: the image is upside down and b/p times as tall.
   A hole of diameter d turns every point of the candle into a spot of diameter d (1 + b/p).
   Brightness of the image ∝ d²/b²: it changes by a factor of thousands, so it is shown on a compressed (logarithmic) scale. */
{
  const HC = 10, ro = readout('ro-pin');
  let sim = null;
  const refresh = () => { report(); sim.render(); };
  const P = slider('r-pinp', v => v + ' cm', () => refresh()), B = slider('r-pinb', v => v + ' cm', () => refresh());
  const D = slider('r-pind', v => num(v, 1) + ' mm', () => refresh());
  const spot = () => D() / 10 * (1 + B() / P());                     // cm
  function report() {
    ro('L\'immagine è capovolta e alta ' + num(HC * B() / P(), 1) + ' cm (la candela 10 cm). Ogni punto della candela diventa una macchia di ' + num(spot() * 10, 1) + ' mm.');
  }
  sim = Lab.create($('fig-pin'), {
    draw(S, c) {
      const { W, H } = S, KD = Drawings.colours(), hs = H - 186, k = Math.min((W - 40) / 78, hs / 26), yc = hs / 2;
      const xh = W / 2 + 7 * k, xb = xh + B() * k, xc = xh - P() * k, bh = 11 * k, hc = HC * k / 2, hi = hc * B() / P(), g = Math.max(1.5, D() / 20 * k);
      // box in section, with the hole (g = half its height on screen, never too thin to be seen)
      c.fillStyle = alpha(C.ink, 0.16); c.fillRect(xh, yc - bh, xb - xh, 2 * bh);
      Drawings.candle(c, xc, yc + hc, 2 * hc);
      for (const s of [1, -1]) for (const e of [1, -1]) ray(c, [[xc, yc - s * hc], [xh, yc + e * g], [xb, yc + s * hi + e * g * (1 + B() / P())]], { tip: e > 0, w: 1.6 });
      c.fillStyle = KD.wood;
      c.fillRect(xh - 4, yc - bh - 5, xb - xh + 9, 5); c.fillRect(xh - 4, yc + bh, xb - xh + 9, 5); c.fillRect(xb, yc - bh, 5, 2 * bh);
      c.fillRect(xh - 4, yc - bh, 5, bh - g); c.fillRect(xh - 4, yc + g, 5, bh - g);
      // panel: the back wall seen from the front
      const w = Math.min(W - 40, 240), h = 140, z = h / 22;           // px per cm: the panel is as tall as the box
      const light = clamp(0.75 + 0.2 * Math.log10(D() ** 2 / B() ** 2 * 100), 0.12, 1);
      panel(c, (W - w) / 2, H - h - 12, w, h, 'Il fondo della scatola visto di fronte', q => {
        const size = HC * B() / P() * z;
        blurred(q, w, h, spot() / 2 * z, (o, pad) => {
          o.fillStyle = NIGHT; o.fillRect(-pad, -pad, w + 2 * pad, h + 2 * pad);
          Drawings.candle(o, w / 2, h / 2 - size / 2, -size);
        });
        q.fillStyle = alpha(NIGHT, 1 - light); q.fillRect(0, 0, w, h);
      });
    }
  });
  report();
}

/* ---------- 5. The laser and the mirror ----------
   Horizontal surface: the reflected ray makes with the normal the same angle as the incident ray.
   Rough surface: a profile of small waves, height z(x) = Σ A sin(w x + p) in px; each ray of a parallel beam finds a different
   normal, perpendicular to the profile where it lands, and obeys the same law. */
{
  const WAVES = [[2.6, 0.11, 0], [1.7, 0.23, 1.3], [1, 0.41, 4]], ro = readout('ro-laser');
  const z = x => WAVES.reduce((s, [A, w, p]) => s + A * Math.sin(w * x + p), 0);
  const slope = x => WAVES.reduce((s, [A, w, p]) => s + A * w * Math.cos(w * x + p), 0);
  let rough = false, geo = null, sim = null;
  const refresh = () => { report(); sim.render(); };
  const I = slider('r-laser', v => v + '°', () => refresh());
  function report() {
    ro(rough ? 'I raggi arrivano paralleli, ma ognuno trova una perpendicolare diversa: ripartono in tutte le direzioni.'
      : 'Angolo di incidenza ' + I() + '° · angolo di riflessione ' + I() + '°');
  }
  sim = Lab.create($('fig-laser'), {
    hover: (S, p) => geo && Math.hypot(p.x - geo.lx, p.y - geo.ly) < 44,
    down(S, p) { if (p.y > geo.y0 || p.x > geo.x0 + 20) return false; this.move(S, p); },
    move(S, p) { setSlider('r-laser', clamp(Math.round(Math.atan2(geo.x0 - p.x, geo.y0 - p.y) / DEG), 0, 80)); },
    draw(S, c) {
      const { W, H } = S, KD = Drawings.colours(), x0 = W / 2, y0 = H - 34, R = Math.min(y0 - 44, W / 2 - 24), i = I() * DEG;
      const d = [Math.sin(i), Math.cos(i)];                          // direction of the incident light (y downwards)
      geo = { x0, y0, lx: x0 - d[0] * R, ly: y0 - d[1] * R };
      if (!rough) {
        // protractor: a mark every 10° from the normal
        const r = R * 0.62;
        c.strokeStyle = C.line; c.lineWidth = 1.5; c.beginPath(); c.arc(x0, y0, r, Math.PI, 0); c.stroke();
        for (let a = -90; a <= 90; a += 10) {
          const s = Math.sin(a * DEG), q = Math.cos(a * DEG), l = a % 30 ? 6 : 11;
          c.beginPath(); c.moveTo(x0 + s * r, y0 - q * r); c.lineTo(x0 + s * (r - l), y0 - q * (r - l)); c.stroke();
          if (a % 30 === 0 && a && Math.abs(a) < 90) lab(c, Math.abs(a) + '°', x0 + s * (r + 14), y0 - q * (r + 14), 'center', C.muted, SMALL);
        }
        dashed(c, x0, y0, x0, y0 - R - 14); lab(c, 'perpendicolare', x0, y0 - R - 26, 'center');
        c.fillStyle = alpha(KD.ray, 0.2);
        for (const s of [-1, 1]) { c.beginPath(); c.moveTo(x0, y0); c.arc(x0, y0, r * 0.55, -Math.PI / 2, -Math.PI / 2 + s * i, s < 0); c.closePath(); c.fill(); }
        if (i > 8 * DEG) for (const s of [-1, 1]) lab(c, s < 0 ? 'i' : 'r', x0 + s * Math.sin(i / 2) * r * 0.7, y0 - Math.cos(i / 2) * r * 0.7, 'center', C.ink);
        ray(c, [[geo.lx, geo.ly], [x0, y0], [x0 + d[0] * (R + 20), y0 - d[1] * (R + 20)]], { w: 3 });
        c.fillStyle = KD.glass; c.fillRect(0, y0, W, 8); c.fillStyle = KD.metal; c.fillRect(0, y0 + 8, W, 5);
      } else {
        for (let j = -5; j <= 5; j++) {                              // 11 parallel rays that land 13 px apart on a level surface
          const F = [x0 + j * 13, y0], A = along(F, d, -R - j * 13 * d[0]);
          let x = F[0];                                              // landing point: a few steps are enough, the waves are low
          for (let n = 0; n < 12; n++) x = F[0] - z(x) * Math.tan(i);
          const m = [-slope(x), -1], l = Math.hypot(...m), hit = [x, y0 - z(x)], N = [slope(x) / -l, -1 / l];
          dashed(c, ...hit, ...along(hit, N, 24), alpha(C.muted, 0.7), 1);
          ray(c, [A, hit], { w: 1.6 }); ray(c, [hit, along(hit, reflect(d, N), R + 60)], { w: 1.6 });
        }
        c.fillStyle = KD.stone; c.beginPath(); c.moveTo(0, H);
        for (let x = 0; x <= W; x += 2) c.lineTo(x, y0 - z(x));
        c.lineTo(W, H); c.closePath(); c.fill();
        const wide = 65 * Math.cos(i) + 8;                           // a lamp as wide as the beam
        c.save(); c.translate(geo.lx, geo.ly); c.rotate(Math.atan2(d[1], d[0]));
        c.fillStyle = KD.fabric2; c.beginPath(); Drawings.rr(c, -30, -wide, 30, 2 * wide, 5); c.fill();
        c.fillStyle = KD.paint; c.fillRect(-7, -wide, 7, 2 * wide); c.restore();
      }
      if (!rough) Drawings.laser(c, geo.lx, geo.ly, 58, Math.atan2(d[1], d[0]));
    }
  });
  seg('[data-surface]', b => { rough = b.dataset.surface === 'rough'; refresh(); });
  report();
}

/* ---------- 6. A person in the mirror ----------
   Person 1.70 m tall with the eyes at 1.60 m, at distance d from a mirror on the wall (x = 0). The image is symmetric, behind the wall.
   The light from a point at height a reaches the eye bouncing at height (a + eye)/2, whatever d is: so the mirror must go from
   half the height of the eyes to halfway between eyes and top of the head, that is half the person's height. */
{
  const HP = 1.7, EYE = 1.6, ro = readout('ro-mirror');
  const WHO = { pose: 'standing', head: 'pony', torso: 'hoodie', shirt: 'fabric', skin: '#d4a181', shoe: 'tennis' };
  let sim = null;
  const refresh = () => { report(); sim.render(); };
  const dist = slider('r-mird', v => num(v, 1) + ' m', () => refresh());
  const size = slider('r-mirh', v => num(v * 100, 0) + ' cm', () => refresh()), low = slider('r-mirb', v => num(v * 100, 0) + ' cm', () => refresh());
  const span = () => [clamp(2 * low() - EYE, 0, HP), clamp(2 * (low() + size()) - EYE, 0, HP)];                  // lowest and highest visible point
  function report() {
    const [a, b] = span();
    ro(b <= a ? 'Lo specchio è troppo in basso o troppo in alto: la persona non si vede.'
      : a <= 0.005 && b >= HP - 0.005 ? 'La persona si vede tutta, dai piedi alla testa.'
      : 'La persona vede di sé la parte tra ' + num(a * 100, 0) + ' cm e ' + num(b * 100, 0) + ' cm da terra.');
  }
  sim = Lab.create($('fig-mirror'), {
    draw(S, c) {
      const { W, H } = S, KD = Drawings.colours(), yf = H - 24, k = Math.min((W - 10) / 6.1, (yf - 40) / 2.05), xw = W / 2, d = dist() * k, Y = y => yf - y * k;
      c.save(); c.beginPath(); c.rect(0, 0, xw, H); c.clip(); Drawings.room(c, W, H, yf, 0, k); c.restore();
      c.fillStyle = alpha(C.obj, 0.08); c.fillRect(xw, 0, W - xw, H);
      // the image: solid where the eye can see it, faint elsewhere
      const [a, b] = span();
      People.faded(c, xw + d, yf, HP * k, { ...WHO, dir: -1 }, 0.16);
      if (b > a) {
        c.save(); c.beginPath(); c.rect(xw, b >= HP - 0.005 ? 0 : Y(b), W, (b >= HP - 0.005 ? Y(a) : (b - a) * k) + (a <= 0.005 ? 30 : 0)); c.clip();
        People.faded(c, xw + d, yf, HP * k, { ...WHO, dir: -1 }, 0.6); c.restore();
      }
      People.draw(c, xw - d, yf, HP * k, WHO);
      c.fillStyle = KD.wall; c.fillRect(xw, 0, 9, yf); c.fillStyle = KD.glass; c.fillRect(xw - 4, Y(low() + size()), 6, size() * k);
      c.strokeStyle = KD.metal; c.lineWidth = 1.5; c.strokeRect(xw - 4, Y(low() + size()), 6, size() * k);
      const ex = xw - d + 0.09 * k;                                  // the eyes are a little in front of the axis of the body
      for (const h of [0.02, HP]) {
        const m = (h + EYE) / 2, ok = m >= low() - 0.012 && m <= low() + size() + 0.005, from = [xw - d + 0.06 * k, Y(h)];
        if (!ok) { ray(c, [from, [xw - 2, Y(m)]], { a: 0.35, tip: false }); continue; }               // it meets the bare wall
        ray(c, [from, [xw - 4, Y(m)], [ex, Y(EYE)]]);
        virtual(c, xw + 9, Y(m), xw + d - 0.06 * k, Y(h));
      }
      disc(c, ex, Y(EYE), 3, C.ink);
      lab(c, 'specchio', xw + 14, Y(low() + size() / 2), 'left', C.ink); lab(c, 'immagine', Math.min(xw + d, W - 40), Y(HP) - 16, 'center', C.ink);
    }
  });
  $('b-mirror').addEventListener('click', () => { setSlider('r-mirh', 0.85); setSlider('r-mirb', 0.8); });
  report();
}

/* ---------- 7. Where the rays meet ----------
   A beam parallel to the axis comes from the left onto a mirror with its vertex at V = (0, 0); each ray obeys exactly the law of reflection.
   k = curvature set by the slider: r = 250/|k| cm, concave for k > 0, convex for k < 0. y = height of the ray (cm).
   Spherical mirror: x = −s (r − √(r² − y²)); parabolic mirror: x = −s y²/(2 r); s = sign of k. Both have the focus at r/2 from the vertex,
   but on the sphere only for the rays close to the axis. */
{
  let parabola = false, sim = null;
  const ro = readout('ro-focus');
  const refresh = () => { report(); sim.render(); };
  const K = slider('r-curv', v => v === 0 ? 'piano' : (v > 0 ? 'concavo' : 'convesso') + ', r = ' + num(250 / Math.abs(v), 0) + ' cm', () => refresh());
  const A = slider('r-aper', v => 2 * v + ' cm', () => refresh());
  const radius = () => K() ? 250 / Math.abs(K()) : Infinity;
  // ray at height y: point where it hits, reflected direction (y upwards), abscissa where it (or its prolongation) crosses the axis
  function hit(y) {
    const r = radius(), s = Math.sign(K());
    if (!s) return { P: [0, y], d: [-1, 0], x: null };
    const x = -s * (parabola ? y * y / (2 * r) : r - Math.sqrt(r * r - y * y));
    const t = parabola ? y / r : y / Math.sqrt(r * r - y * y), l = Math.hypot(1, t);   // t = slope of the profile, |dx/dy|
    const d = reflect([1, 0], [-1 / l, -s * t / l]);
    return { P: [x, y], d, x: Math.abs(y) < 1e-9 ? -s * r / 2 : x - y * d[0] / d[1] };
  }
  function report() {
    if (!K()) return ro('Specchio piano: i raggi tornano indietro paralleli e non si incontrano mai.');
    const f = radius() / 2, edge = Math.abs(hit(A()).x), real = K() > 0;
    ro('Fuoco a r/2 = ' + num(f, 1) + ' cm dal vertice. I raggi più esterni ' + (real ? 'passano' : 'sembrano venire da un punto') + ' a ' + num(edge, 1) + ' cm' +
      (Math.abs(edge - f) < 0.35 ? (real ? ': si incontrano tutti nel fuoco.' : ': i prolungamenti si incontrano nel fuoco.') : ': mancano il fuoco.'));
  }
  sim = Lab.create($('fig-focus'), {
    draw(S, c) {
      const { W, H } = S, k = Math.min(W / 118, (H - 20) / 38), xv = W * 0.72, yc = H / 2, X = x => xv + x * k, Y = y => yc - y * k, KD = Drawings.colours(), a = A(), s = Math.sign(K());
      dashed(c, 0, yc, W, yc, alpha(C.muted, 0.7), 1); lab(c, 'asse ottico', W - 10, yc - 12, 'right');
      for (let j = -5; j <= 5; j++) {
        const y = j / 5 * a * 0.97, q = hit(y), P = [X(q.P[0]), Y(q.P[1])];
        ray(c, [[-20, Y(y)], P], { w: 1.6, a: 0.75 });
        ray(c, [P, [P[0] + q.d[0] * 2000, P[1] - q.d[1] * 2000]], { w: 1.6 });
        if (s < 0) virtual(c, ...P, X(q.x), yc, 0.65);
      }
      // mirror: light front, dark back
      const profile = dx => { c.beginPath(); for (let i = -20; i <= 20; i++) { const y = i / 20 * a; c.lineTo(X(hit(y).P[0]) + dx, Y(y)); } c.stroke(); };
      c.lineCap = 'round'; c.lineWidth = 6; c.strokeStyle = KD.metal; profile(4); c.lineWidth = 3; c.strokeStyle = C.obj; profile(0);
      if (s) for (const [n, x] of [['F', -s * radius() / 2], ['C', -s * radius()]]) if (X(x) > 6 && X(x) < W - 6) { disc(c, X(x), yc, 4.5, C.ink); lab(c, n, X(x), yc + 18, 'center', C.ink); }
      lab(c, 'V', X(0) + (s < 0 ? -14 : 18), yc + 16, 'center', C.ink);
    }
  });
  seg('[data-shape]', b => { parabola = b.dataset.shape === 'parabola'; refresh(); });
  report();
}

/* ---------- Optical bench shared by simulations 8 (spherical mirror) and 14 (thin lens) ----------
   Candle 10 cm tall standing on the axis at distance p. Law of conjugate points: 1/p + 1/q = 1/f, magnification G = −q/p.
   Small-aperture approximation: the rays change direction on the plane through the vertex (or the centre of the lens).
   u = +1 lens (the light goes on to the right), −1 mirror (it comes back to the left): the image is at abscissa u·q.
   Principal rays from the tip of the candle: parallel to the axis, through the centre (C of the mirror, O of the lens), through the focus.
   Screen at distance s: every point of the candle makes a spot, sharp only if s = q; its diameter is AP |1 − s/q|, with AP = aperture.
   o = {fig, id (prefix of the ids of the controls), mirror} */
function benchSim(o) {
  const HC = 10, AP = 6, u = o.mirror ? -1 : 1, id = s => o.id + s, ro = readout('ro-' + o.id);
  let sign = 1, geo = null, sim = null, held = null;
  const refresh = () => { report(); sim.render(); };
  const P = slider('r-' + id('p'), v => v + ' cm', () => refresh()), F = slider('r-' + id('f'), v => (sign < 0 ? '−' : '') + v + ' cm', () => refresh());
  const Sc = slider('r-' + id('s'), v => v + ' cm', () => refresh());
  const f = () => sign * F(), q = () => Math.abs(P() - f()) < 1e-9 ? Infinity : P() * f() / (P() - f());
  const spot = () => AP * Math.abs(1 - Sc() / q());
  function report() {
    const Q = q(), G = -Q / P();
    if (!isFinite(Q)) return ro('La candela è nel fuoco: i raggi escono paralleli e non si forma alcuna immagine.');
    const size = Math.abs(Math.abs(G) - 1) < 0.005 ? 'grande come la candela' : Math.abs(G) > 1 ? 'ingrandita' : 'rimpicciolita';
    ro('p = ' + P() + ' cm · q = ' + num(Q, 1) + ' cm · G = ' + num(G, 2) + '. Immagine ' + (Q > 0 ? 'reale, capovolta, ' : 'virtuale, diritta, ') + size + '.');
  }
  sim = Lab.create($(o.fig), {
    hover: (S, p) => geo && p.y < geo.hs && (Math.abs(p.x - geo.X(-P())) < 24 || Math.abs(p.x - geo.X(u * Sc())) < 14),
    down(S, p) {
      if (p.y > geo.hs) return false;
      const a = Math.abs(p.x - geo.X(-P())), b = Math.abs(p.x - geo.X(u * Sc()));
      // the candle stands above the axis: below it, or when nearer, the screen is taken
      held = Math.min(a, b) > 40 ? null : (p.y > geo.yc + 6 && b < 40) || b < a - 4 ? 's' : 'p';
      return !!held;
    },
    move(S, p) { const x = (p.x - geo.x0) / geo.k; setSlider('r-' + id(held), Math.round(held === 'p' ? -x : u * x)); },
    draw(S, c) {
      const { W, H } = S, KD = Drawings.colours(), hs = H - 160, yc = hs * 0.47, k = (W - 16) / (o.mirror ? 135 : 150);
      const x0 = 8 + (o.mirror ? 88 : 72) * k, X = x => x0 + x * k, Y = y => yc - y * k, p = P(), Q = q(), fo = f(), HM = 16;   // HM = half height drawn for mirror and lens
      geo = { X, yc, hs, x0, k };
      c.save(); c.beginPath(); c.rect(0, 0, W, hs); c.clip();
      dashed(c, 0, yc, W, yc, alpha(C.muted, 0.7), 1);
      // principal rays: height at which each one meets the plane of the mirror or lens, and direction afterwards
      const rays = [[HC, -HC / fo]];                                 // parallel to the axis, then through the focus
      if (Math.abs(p - fo) > 0.4) rays.push([-HC * fo / (p - fo), 0]);                                        // through the focus, then parallel
      if (!o.mirror) rays.push([HC, 0, true]);                       // through the centre of the lens: straight on
      else if (Math.abs(p - 2 * fo) > 0.4) { const y = -HC * 2 * fo / (p - 2 * fo); rays.push([y, -y / (2 * fo)]); }   // through C, then back on itself
      const tip = [X(-p), Y(HC)];
      for (const [y1, m, centre] of rays) {
        const y = centre ? 0 : y1, t = centre ? -HC / p : m, hit = [X(0), Y(y)];                             // t = slope after, along the direction of travel
        if (Math.abs(y) > HM) continue;                              // it would miss the mirror
        ray(c, [tip, hit]); ray(c, [hit, [X(u * 400), Y(y + t * 400)]]);
        if (isFinite(Q) && Q < 0) virtual(c, ...hit, X(u * Q), Y(-HC * Q / p));
        // when the path towards the focus or the centre is only a prolongation, show it
        if (!centre && t === 0) { if (fo < 0) virtual(c, ...hit, X(-fo), yc, 0.4); else if (p < fo) virtual(c, ...tip, X(-fo), yc, 0.4); }
      }
      // mirror or lens (thickness and curvature only suggest the shape), focus and centre
      if (o.mirror) {
        const b = 260 / F() * sign * 0.22 * k;
        const arc = dx => { c.beginPath(); c.moveTo(X(0) - b + dx, Y(HM)); c.quadraticCurveTo(X(0) + b + dx, yc, X(0) - b + dx, Y(-HM)); c.stroke(); };
        c.lineWidth = 6; c.lineCap = 'round'; c.strokeStyle = KD.metal; arc(4); c.lineWidth = 3; c.strokeStyle = C.obj; arc(0);
      } else Drawings.lens(c, X(0), yc, HM * k, 26 / F() * sign * k);
      for (const [n, x] of o.mirror ? [['F', -fo], ['C', -2 * fo]] : [['F', fo], ['F′', -fo]]) if (X(x) > 4 && X(x) < W - 4) { disc(c, X(x), yc, 4, C.ink); lab(c, n, X(x), yc + 16, 'center', C.ink); }
      // screen, candle and image
      c.fillStyle = alpha(C.obj, 0.55); c.fillRect(X(u * Sc()) - 2, Y(18), 4, 36 * k);
      lab(c, 'schermo', clamp(X(u * Sc()), 32, W - 32), Y(-18) + 12, 'center', C.ink);
      Drawings.candle(c, X(-p), yc, HC * k);
      if (isFinite(Q) && Math.abs(Q) < 400) { c.save(); c.globalAlpha = Q > 0 ? 0.75 : 0.4; Drawings.candle(c, X(u * Q), yc, -HC * Q / p * k); c.restore(); }
      c.restore();
      // panel: what is seen on the screen (the centre of each spot is on the ray through V or O)
      const w = Math.min(W - 40, 240), h = 116, big = HC * Sc() / p, z = h / 2 / Math.max(12, big * 1.05), ok = spot() < 0.35;
      panel(c, (W - w) / 2, H - h - 10, w, h, ok ? 'Sullo schermo: immagine nitida' : 'Sullo schermo: niente di nitido', g => {
        blurred(g, w, h, Math.min(60, ok ? 0 : spot() / 2 * z), (b, pad) => {
          b.fillStyle = NIGHT; b.fillRect(-pad, -pad, w + 2 * pad, h + 2 * pad);
          Drawings.candle(b, w / 2, h / 2 - big * z / 2, -big * z);
        });
      });
    }
  });
  seg('[data-' + o.id + ']', b => { sign = +b.dataset[o.id]; setSlider('r-' + id('f'), F()); });
  $('b-' + o.id).addEventListener('click', () => {
    const Q = q(), el = $('r-' + id('s'));
    if (Q > 0 && Q >= +el.min && Q <= +el.max) return setSlider('r-' + id('s'), Q);
    ro(Q > 0 ? 'L\'immagine è reale, ma troppo lontana o troppo vicina per lo schermo di questa figura.' : 'L\'immagine è virtuale: nessuno schermo può raccoglierla.');
  });
  report();
}

/* ---------- 8. The candle in front of the mirror ---------- */
benchSim({ fig: 'fig-mimg', id: 'mimg', mirror: true });

/* ---------- 9. From one medium to another ----------
   Snell's law n1 sin i = n2 sin r; the reflected ray is drawn with the share of light given by Fresnel's formulas.
   In the graph (sin r, sin i) the trials with the same two media lie on a line through the origin with slope n2/n1. */
{
  const MEDIA = { air: ['aria', 1], water: ['acqua', 1.33], glass: ['vetro', 1.52], diamond: ['diamante', 2.42] };
  const ro = readout('ro-snell');
  let m1 = 'air', m2 = 'water', geo = null, sim = null;
  let trials = [];                                                   // {pair, x: sin r, y: sin i}
  const I = slider('r-snell', v => v + '°', () => { addTrial(); refresh(); });
  const refresh = () => { report(); sim.render(); };
  const n1 = () => MEDIA[m1][1], n2 = () => MEDIA[m2][1], sinR = () => n1() * Math.sin(I() * DEG) / n2();
  function addTrial() {
    const x = sinR(), pair = m1 + m2;
    if (x < 1 && !trials.some(t => t.pair === pair && Math.abs(t.x - x) + Math.abs(t.y - Math.sin(I() * DEG)) < 0.05)) trials.push({ pair, x, y: Math.sin(I() * DEG) });
  }
  function report() {
    const x = sinR(), names = 'Da ' + MEDIA[m1][0] + ' (n = ' + num(n1(), 2) + ') ' + (m2[0] === 'g' || m2[0] === 'd' ? 'a ' : 'ad ') + MEDIA[m2][0] + ' (n = ' + num(n2(), 2) + '): ';
    ro(names + 'i = ' + I() + '°, ' + (x >= 1 ? 'nessun raggio rifratto.' : 'r = ' + num(Math.asin(x) / DEG, 1) + '°.' + (I() ? ' sin i / sin r = ' + num(n2() / n1(), 2) : '')));
  }
  sim = Lab.create($('fig-snell'), {
    hover: (S, p) => geo && Math.hypot(p.x - geo.lx, p.y - geo.ly) < 44,
    down(S, p) { if (p.y > geo.y0 || p.x > geo.x0 + 20) return false; this.move(S, p); },
    move(S, p) { setSlider('r-snell', clamp(Math.round(Math.atan2(geo.x0 - p.x, geo.y0 - p.y) / DEG), 0, 85)); },
    draw(S, c) {
      const { W, H } = S, KD = Drawings.colours(), wide = W >= 520, ws = wide ? W * 0.56 : W, hs = wide ? H : H * 0.56;
      const x0 = ws / 2, y0 = hs / 2, R = Math.min(ws, hs) / 2 - 16, i = I() * DEG, d = [Math.sin(i), Math.cos(i)], q = refract(d, [0, -1], n1(), n2());
      geo = { x0, y0, lx: x0 - d[0] * R, ly: y0 - d[1] * R };
      const tint = { air: 'transparent', water: alpha(KD.water, 0.5), glass: alpha(KD.glass, 0.7), diamond: alpha(KD.cold, 0.6) };
      c.save(); c.beginPath(); c.rect(0, 0, ws, hs); c.clip();
      c.fillStyle = tint[m1]; c.fillRect(0, 0, ws, y0); c.fillStyle = tint[m2]; c.fillRect(0, y0, ws, hs - y0);
      c.strokeStyle = C.obj; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, y0); c.lineTo(ws, y0); c.stroke();
      dashed(c, x0, 12, x0, hs - 12);
      const sector = (from, a, rad) => { c.fillStyle = alpha(KD.ray, 0.22); c.beginPath(); c.moveTo(x0, y0); c.arc(x0, y0, rad, from, from - a, true); c.closePath(); c.fill(); };
      sector(-Math.PI / 2, i, R * 0.36);
      if (I() > 7) lab(c, 'i', x0 - Math.sin(i / 2) * R * 0.46, y0 - Math.cos(i / 2) * R * 0.46, 'center', C.ink);
      if (I()) ray(c, [[x0, y0], along([x0, y0], [d[0], -d[1]], 900)], { a: 0.15 + 0.85 * Math.sqrt(q.R) });
      if (q.dir) {
        const r = Math.asin(sinR()); sector(Math.PI / 2, r, R * 0.36);
        if (r > 7 * DEG) lab(c, 'r', x0 + Math.sin(r / 2) * R * 0.46, y0 + Math.cos(r / 2) * R * 0.46, 'center', C.ink);
        ray(c, [[x0, y0], along([x0, y0], q.dir, 900)], { w: 3, a: 0.3 + 0.7 * (1 - q.R) });
        dashed(c, x0, y0, ...along([x0, y0], d, R), alpha(C.muted, 0.6), 1);   // where the ray would go without refraction
      }
      ray(c, [[geo.lx, geo.ly], [x0, y0]], { w: 3 });
      Drawings.laser(c, geo.lx, geo.ly, 46, Math.atan2(d[1], d[0]));
      lab(c, MEDIA[m1][0], ws - 14, y0 - 14, 'right', C.ink); lab(c, MEDIA[m2][0], ws - 14, y0 + 16, 'right', C.ink);
      c.restore();
      if (wide) { c.fillStyle = C.line; c.fillRect(ws, 0, 1, H); }
      // graph
      const gs = wide ? Math.min(W - ws - 66, H - 100) : Math.min(H - hs - 66, W - 90), gx = (wide ? ws + (W - ws - gs) / 2 + 12 : (W - gs) / 2), gy = wide ? (H - gs) / 2 - 6 : hs + 28;
      const GX = v => gx + v * gs, GY = v => gy + gs - v * gs;
      c.strokeStyle = C.grid; c.lineWidth = 1; c.beginPath();
      for (let v = 0; v <= 1.001; v += 0.2) { c.moveTo(GX(v), GY(0)); c.lineTo(GX(v), GY(1)); c.moveTo(GX(0), GY(v)); c.lineTo(GX(1), GY(v)); }
      c.stroke();
      for (const v of [0, 0.5, 1]) { lab(c, num(v, v % 1 ? 1 : 0), GX(v), GY(0) + 12, 'center', C.muted, SMALL); if (v) lab(c, num(v, v % 1 ? 1 : 0), GX(0) - 6, GY(v), 'right', C.muted, SMALL); }
      c.strokeStyle = C.obj; c.lineWidth = 1.5; c.beginPath(); c.moveTo(GX(0), GY(1)); c.lineTo(GX(0), GY(0)); c.lineTo(GX(1), GY(0)); c.stroke();
      lab(c, 'sin i', GX(0), GY(1) - 14, 'center', C.ink); lab(c, 'sin r', GX(1), GY(0) + 28, 'right', C.ink);
      c.save(); c.beginPath(); c.rect(GX(0) - 8, GY(1) - 8, gs + 16, gs + 16); c.clip();
      const now = m1 + m2, count = trials.filter(t => t.pair === now).length, sl = n2() / n1();
      if (count >= 3) dashed(c, GX(0), GY(0), GX(Math.min(1, 1 / sl)), GY(Math.min(1, sl)), C.muted);
      for (const t of trials) disc(c, GX(t.x), GY(t.y), t.pair === now ? 4.5 : 3, t.pair === now ? C.obj : alpha(C.muted, 0.35));
      if (sinR() < 1) { disc(c, GX(sinR()), GY(Math.sin(i)), 6.5, KD.ray); c.strokeStyle = C.paper; c.lineWidth = 1.5; c.stroke(); }
      c.restore();
    }
  });
  seg('[data-m1]', b => { m1 = b.dataset.m1; refresh(); });
  seg('[data-m2]', b => { m2 = b.dataset.m2; refresh(); });
  $('b-snell').addEventListener('click', () => { trials = []; refresh(); });
  addTrial(); report();
}

/* ---------- 10. The coin again, with the rays ---------- */
cupSim({ fig: 'fig-coin2', level: 'r-coin2', ro: 'ro-coin2', rays: true });

/* ---------- 11. The lamp at the bottom of the pool ----------
   Small lamp at depth h in a liquid of index n; critical angle: sin L = 1/n. The rays leave the water only inside a circle of
   radius h tan L above the lamp. Opacity of the rays = share of light refracted or reflected (Fresnel). Lengths in m. */
{
  const ro = readout('ro-pool');
  let n = 1.33, name = 'acqua', sim = null;
  const refresh = () => { report(); sim.render(); };
  const Dp = slider('r-pool', v => num(v, 1) + ' m', () => refresh()), An = slider('r-poola', v => v + '°', () => refresh());
  const lim = () => Math.asin(1 / n);
  function report() {
    const i = An() * DEG, out = i < lim();
    ro('Angolo limite: ' + num(lim() / DEG, 1) + '°. Il raggio evidenziato ' + (out ? 'esce, con r = ' + num(Math.asin(n * Math.sin(i)) / DEG, 1) + '°.' : 'non esce: riflessione totale.') +
      ' Il cerchio di luce ha raggio ' + num(Dp() * Math.tan(lim()), 1) + ' m.');
  }
  sim = Lab.create($('fig-pool'), {
    draw(S, c) {
      const { W, H } = S, KD = Drawings.colours(), hs = H - 176, k = Math.min(W / 9, (hs - 92) / 3.1), ya = hs - 12 - 3 * k, yb = ya + Dp() * k, x0 = W / 2, col = name === 'olio' ? 'oil' : 'water';
      c.save(); c.beginPath(); c.rect(0, 0, W, hs); c.clip();
      const sky = c.createLinearGradient(0, 0, 0, ya); sky.addColorStop(0, NIGHT); sky.addColorStop(1, 'rgb(38,52,104)'); c.fillStyle = sky; c.fillRect(0, 0, W, ya);
      c.fillStyle = mix(KD[col], NIGHT, 0.55); c.fillRect(0, ya, W, yb - ya);
      c.fillStyle = mix(KD.stone, NIGHT, 0.35); c.fillRect(0, yb, W, hs - yb);
      c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(0, ya, W, 1.5);
      const lamp = [x0, yb - 5], h = yb - 5 - ya;
      const beam = (a, w, strong) => {                               // a = angle from the vertical (rad)
        const d = [Math.sin(a), -Math.cos(a)], P = [x0 + h * Math.tan(a), ya], q = refract(d, [0, 1], n, 1), o = strong ? 1 : 0.5;
        ray(c, [lamp, P], { w, a: o, tip: strong });
        if (q.dir) ray(c, [P, along(P, q.dir, 900)], { w, a: o * (0.25 + 0.75 * (1 - q.R)), tip: strong });
        const b = reflect(d, [0, 1]); ray(c, [P, along(P, b, (yb - ya) / Math.cos(a))], { w, a: o * (q.dir ? 0.7 * Math.sqrt(q.R) : 1), tip: strong && !q.dir });
      };
      for (let a = -80; a <= 80; a += 10) beam(a * DEG, 1.2, false);
      beam(An() * DEG, 3.2, true);
      c.fillStyle = KD.metal; c.fillRect(x0 - 11, yb - 4, 22, 5); disc(c, x0, yb - 6, 6, 'rgb(255,244,205)');
      const L = (s, x, y, al) => lab(c, s, x, y, al, 'rgb(225,230,245)', UIF, NIGHT);
      const rc = h * Math.tan(lim());                                // edge of the bright circle
      for (const s of [-1, 1]) dashed(c, x0 + s * rc, ya - 14, x0 + s * rc, ya + 14, 'rgb(225,230,245)');
      L('aria', 12, ya - 14); L(name, 12, ya + 16);
      c.restore();
      // panel: the pool from above
      const w = Math.min(W - 40, 300), hp = 126, z = hp / 7.6;        // px per m
      panel(c, (W - w) / 2, H - hp - 12, w, hp, 'La piscina vista dall\'alto', q => {
        q.fillStyle = mix(KD[col], NIGHT, 0.6); q.fillRect(0, 0, w, hp);
        const R = Dp() * Math.tan(lim()) * z, g = q.createRadialGradient(w / 2, hp / 2, 0, w / 2, hp / 2, R);
        g.addColorStop(0, 'rgb(255,246,214)'); g.addColorStop(0.35, mix('rgb(255,226,150)', KD[col], 0.25)); g.addColorStop(1, mix('rgb(255,226,150)', KD[col], 0.6));
        disc(q, w / 2, hp / 2, R, g);
      });
    }
  });
  seg('[data-liquid]', b => { n = +b.dataset.liquid; name = b.dataset.name; refresh(); });
  report();
}

/* ---------- 12. The optical fibre ----------
   Core of index 1.50 with a cladding of index 1.40, seen in section and drawn very thick. The fibre is an arc of a ring: axis of radius Rf,
   core between Rf − w and Rf + w, bent by the angle T (T = 0: almost straight, i.e. a huge radius).
   The ray is followed exactly: at each wall, beyond the critical angle all the light is reflected; otherwise part of it
   leaves through the side and the ray goes on with what is left. */
{
  const N1 = 1.5, N2 = 1.4, ro = readout('ro-fibre');
  let sim = null, out = { bounces: 0, left: 1 };
  const E = slider('r-fibrea', v => v + '°', () => sim.render()), B = slider('r-fibreb', v => v + '°', () => sim.render());
  function trace(Rf, w, T) {                                         // origin at the centre of the ring, y downwards; the fibre starts at the top
    let P = [0, -Rf], d = refract([Math.cos(E() * DEG), -Math.sin(E() * DEG)], [-1, 0], 1, N1).dir, I = 1, bounces = 0;
    const path = [], leaks = [];
    const circle = R => {                                            // distances at which the ray meets the circle of radius R
      const b = P[0] * d[0] + P[1] * d[1], k = b * b - (P[0] * P[0] + P[1] * P[1] - R * R);
      return k < 0 ? [] : [-b - Math.sqrt(k), -b + Math.sqrt(k)].filter(t => t > 1e-4);
    };
    const e = [Math.sin(T), -Math.cos(T)], across = [e[1], -e[0]];   // end face: along e, at the angle T
    for (let i = 0; i < 400; i++) {
      const den = d[0] * across[0] + d[1] * across[1], te = -(P[0] * across[0] + P[1] * across[1]) / den;
      const ends = te > 0 && (P[0] + d[0] * te) * e[0] + (P[1] + d[1] * te) * e[1] > 0 ? te : Infinity;
      const t = Math.min(ends, ...circle(Rf + w), ...circle(Rf - w)), Q = along(P, d, t);
      path.push({ a: P, b: Q, I });
      if (t === ends) return { path, leaks, bounces, left: I, exit: Q, dir: refract(d, across, N1, 1).dir || d };
      const r = Math.hypot(...Q), m = [Q[0] / r, Q[1] / r], q = refract(d, m, N1, N2);
      if (q.dir) { leaks.push({ P: Q, d: q.dir, I: I * (1 - q.R) }); I *= q.R; }
      d = reflect(d, m); P = Q; bounces++;
      if (I < 0.01) break;
    }
    return { path, leaks, bounces, left: 0 };
  }
  sim = Lab.create($('fig-fibre'), {
    draw(S, c) {
      const { W, H } = S, KD = Drawings.colours(), len = Math.min(W - 124, 540), T = Math.max(B() * DEG, 1e-4), Rf = len / T, w = len * 0.03;
      const x0 = (W - len) / 2 + 6, y0 = Math.max(40, (H - Rf * (1 - Math.cos(T))) / 2);   // the figure stays centred as the fibre bends
      out = trace(Rf, w, T);
      c.save(); c.translate(x0, y0 + Rf);                            // centre of the ring
      const band = (h, col) => {
        c.beginPath();
        for (let i = 0; i <= 80; i++) { const a = T * i / 80; c.lineTo((Rf + h) * Math.sin(a), -(Rf + h) * Math.cos(a)); }
        for (let i = 80; i >= 0; i--) { const a = T * i / 80; c.lineTo((Rf - h) * Math.sin(a), -(Rf - h) * Math.cos(a)); }
        c.closePath(); c.fillStyle = col; c.fill();
      };
      band(w * 1.75, KD.wall); band(w, mix(KD.glass, C.paper, 0.25));
      const s = [-Math.cos(E() * DEG), Math.sin(E() * DEG)], from = along([0, -Rf], s, 30);
      for (const l of out.leaks) if (l.I > 0.02) ray(c, [l.P, along(l.P, l.d, 60)], { a: clamp(0.2 + l.I, 0, 1), w: 1.5 });
      for (const q of out.path) ray(c, [q.a, q.b], { a: clamp(q.I, 0.08, 1), tip: false });
      ray(c, [from, [0, -Rf]], { w: 2.5, tip: false });
      if (out.exit && out.left > 0.02) ray(c, [out.exit, along(out.exit, out.dir, 50)], { w: 2.5, a: out.left });
      Drawings.laser(c, ...from, 34, Math.atan2(-s[1], -s[0]));
      c.restore();
      ro(out.left > 0.995 ? 'Tutta la luce arriva in fondo, dopo ' + out.bounces + (out.bounces === 1 ? ' riflessione totale.' : ' riflessioni totali.')
        : out.left > 0.01 ? 'La luce esce in parte dai lati: in fondo ne arriva il ' + num(out.left * 100, 0) + ' %.' : 'La luce esce dai lati e non arriva in fondo.');
    }
  });
}

/* ---------- 13. Shaping a lens ----------
   Symmetric thin lens: the radius of both faces is r = 250/|k| cm, so 1/f = 2 (n − 1)/r, positive for convex faces.
   Thin-lens model: every ray bends once, on the plane of the lens, and passes exactly through the focus. */
{
  const ro = readout('ro-lens');
  let n = 1.5, sim = null;
  const refresh = () => { report(); sim.render(); };
  const K = slider('r-lens', v => v === 0 ? 'facce piane' : (v > 0 ? 'convesse' : 'concave') + ', r = ' + num(250 / Math.abs(v), 0) + ' cm', () => refresh());
  const power = () => 2 * (n - 1) * K() / 2.5;                       // dioptres (1/m)
  function report() {
    const D = power();
    ro(!D ? 'Con le facce piane i raggi proseguono paralleli: non c\'è un fuoco.' : 'Lente ' + (D > 0 ? 'convergente' : 'divergente') + ' · f = ' + num(100 / D, 1) + ' cm · potere diottrico ' + (D > 0 ? '+' : '') + num(D, 1) + ' diottrie');
  }
  sim = Lab.create($('fig-lens'), {
    draw(S, c) {
      const { W, H } = S, A = 10, k = Math.min(W / 130, (H - 30) / 26), x0 = W * 0.4, yc = H / 2, X = x => x0 + x * k, Y = y => yc - y * k, D = power(), f = 100 / D;
      dashed(c, 0, yc, W, yc, alpha(C.muted, 0.7), 1);
      for (let j = -4; j <= 4; j++) {
        const y = j / 4 * A * 0.92;
        ray(c, [[-20, Y(y)], [x0, Y(y)]], { w: 1.8 });
        ray(c, [[x0, Y(y)], [X(300), Y(D ? y - y * 300 / f : y)]], { w: 1.8 });
        if (D < 0) virtual(c, x0, Y(y), X(f), yc, 0.65);
      }
      Drawings.lens(c, x0, yc, A * k, A * A * K() / 500 * k);        // bulge of a face: A²/(2 r)
      if (D) for (const [s, x] of [['F', f], ['F′', -f]]) if (X(x) > 6 && X(x) < W - 6) { disc(c, X(x), yc, 4.5, C.ink); lab(c, s, X(x), yc + 18, 'center', C.ink); }
      if (D && (X(f) > W || X(f) < 0)) lab(c, 'il fuoco è fuori dalla figura', f > 0 ? W - 12 : 12, H - 14, f > 0 ? 'right' : 'left');
    }
  });
  seg('[data-glass]', b => { n = +b.dataset.glass; refresh(); });
  report();
}

/* ---------- 14. The candle and the lens ---------- */
benchSim({ fig: 'fig-limg', id: 'limg', mirror: false });

/* ---------- 15. Focusing: the eye ----------
   Simplified eye: one thin lens 17 mm from the retina, so 58.8 dioptres are needed for a very distant object. Powers in dioptres add up:
   an object at distance p (m) asks for 1/p dioptres more, which the crystalline lens can give up to 4 (near point at 25 cm).
   err = defect of the relaxed eye: +3 for the short-sighted eye (too converging), −3 for the long-sighted one. G = glasses close to the eye.
   miss = err + accommodation + G − 1/p: if it is not zero the image forms in front of the retina (miss > 0) or behind it (miss < 0),
   and every point becomes a spot proportional to |miss|. Distances and shifts are drawn out of scale. */
{
  const ro = readout('ro-eye');
  let err = 0, sim = null;
  const refresh = () => { report(); sim.render(); };
  const N = slider('r-eyep', v => v === 0 ? 'lontanissimo' : 1 / v >= 1 ? num(1 / v, 1) + ' m' : num(100 / v, 0) + ' cm', () => refresh());   // the slider moves 1/p
  const G = slider('r-eyeg', v => v === 0 ? 'nessuna lente' : (v > 0 ? '+' : '') + num(v, 1) + ' diottrie', () => refresh());
  const acc = () => clamp(N() - G() - err, 0, 4), miss = () => { const m = err + acc() + G() - N(); return Math.abs(m) < 0.05 ? 0 : m; };
  function report() {
    const m = miss();
    ro(m === 0 ? 'L\'immagine cade sulla retina: l\'occhio vede nitido.' + (acc() > 0.05 ? ' Il cristallino è più curvo del normale.' : ' Il cristallino è a riposo.')
      : m > 0 ? 'I raggi si incontrano davanti alla retina: l\'occhio vede sfocato.' : 'I raggi si incontrerebbero dietro la retina: l\'occhio vede sfocato.');
  }
  sim = Lab.create($('fig-eye'), {
    draw(S, c) {
      const { W, H } = S, KD = Drawings.colours(), hs = H - 176, R = Math.min(hs / 2 - 22, W * 0.17), cx = W - R - 18, yc = hs / 2;
      const xl = cx - R * 0.62, xr = cx + R - 4, pup = R * 0.3, xg = cx - R - 34;                              // crystalline lens, retina, half pupil, glasses
      const near = N() / 10, xo = 26 + near * (xg - 70);             // the object comes closer as 1/p grows
      // eyeball, cornea, iris
      disc(c, xl - R * 0.1, yc, R * 0.55, alpha(KD.glass, 0.6));
      disc(c, cx, yc, R, KD.light); disc(c, cx, yc, R - 5, mix(KD.light, KD.glass, 0.45));
      c.strokeStyle = KD.hot; c.lineWidth = 6; c.beginPath(); c.arc(cx, yc, R - 3, -1.05, 1.05); c.stroke();
      // rays from a point of the object to the edges of the pupil, then to the focus
      const m = miss(), xf = xr - m * R * 0.17, far = N() === 0;
      for (const s of [-1, 0, 1]) {
        const y = s * pup, from = far ? [0, yc + y] : [xo + 14, yc], t = far ? 0 : (xg - from[0]) / (xl - from[0]), pts = [from];
        // the glasses bend the rays a little before the eye: outwards if diverging, inwards if converging
        if (G()) pts.push([xg, yc + (far ? y : y * t) * (1 - clamp(G() * 0.045, -0.3, 0.3))]);
        pts.push([xl, yc + y]);
        const yr = yc + y * (xf - xr) / (xf - xl); pts.push([xr, yr]);
        ray(c, pts);
        if (xf > xr) virtual(c, xr, yr, xf, yc, 0.6);
      }
      Drawings.lens(c, xl + 2, yc, R * 0.44, R * (0.09 + 0.03 * acc()));
      c.strokeStyle = KD.fabric; c.lineWidth = 5; c.lineCap = 'butt';
      for (const s of [-1, 1]) { c.beginPath(); c.moveTo(xl - R * 0.12, yc + s * pup * 1.08); c.lineTo(xl - R * 0.12, yc + s * R * 0.62); c.stroke(); }
      if (G()) Drawings.lens(c, xg, yc, R * 0.6, G() * R * 0.018);
      // object: a card with a letter
      const card = (o, x, y, h) => {
        o.fillStyle = '#ffffff'; o.fillRect(x - h * 0.4, y - h / 2, h * 0.8, h); o.strokeStyle = KD.metal; o.lineWidth = 1.5; o.strokeRect(x - h * 0.4, y - h / 2, h * 0.8, h);
        o.fillStyle = '#1d2440'; o.font = '700 ' + Math.round(h * 0.75) + 'px "Red Hat Display", sans-serif'; o.textAlign = 'center'; o.textBaseline = 'middle'; o.fillText('E', x, y + h * 0.04);
      };
      if (!far) card(c, xo, yc, 34); else lab(c, 'da un oggetto lontanissimo', 10, yc - pup - 16);
      lab(c, 'cristallino', xl + 4, yc + R * 0.62, 'left', C.ink, SMALL); lab(c, 'retina', xr - 8, yc - R * 0.42, 'right', C.ink, SMALL);
      const w = Math.min(W - 40, 240), h = 126;
      panel(c, (W - w) / 2, H - h - 12, w, h, 'Che cosa vede', q => blurred(q, w, h, Math.abs(m) * 3.2, (o, pad) => {
        o.fillStyle = KD.meadow; o.fillRect(-pad, -pad, w + 2 * pad, h + 2 * pad); o.fillStyle = KD.sky; o.fillRect(-pad, -pad, w + 2 * pad, h * 0.7 + pad);
        card(o, w / 2, h / 2, 92);
      }));
    }
  });
  seg('[data-eye]', b => { err = +b.dataset.eye; refresh(); });
  report();
}

/* ---------- 16. The telescope ----------
   Two converging thin lenses at distance f1 + f2: the objective makes an upside-down image of the Moon in the common focal plane,
   the eyepiece sends out parallel rays again, tilted f1/f2 times as much. TH = angle of the incoming rays (rad), drawn in scale with the tube. */
{
  const TH = 0.028, ro = readout('ro-tel');
  let sim = null;
  const refresh = () => { report(); sim.render(); };
  const F1 = slider('r-tel1', v => v + ' cm', () => refresh()), F2 = slider('r-tel2', v => v + ' cm', () => refresh());
  const M = () => F1() / F2();
  function report() { ro('Ingrandimento angolare f₁/f₂ = ' + num(M(), 1) + ' · lunghezza del cannocchiale f₁ + f₂ = ' + (F1() + F2()) + ' cm'); }
  // the Moon, radius r, with its dark plains; flip = seen upside down
  function moon(c, x, y, r, flip) {
    c.save(); c.translate(x, y); if (flip) c.rotate(Math.PI);
    c.beginPath(); c.arc(0, 0, r, 0, TAU); c.clip();
    disc(c, 0, 0, r, 'rgb(233,231,218)');
    for (const [a, b, q] of [[-0.35, -0.45, 0.3], [0.2, -0.38, 0.2], [0.42, -0.12, 0.2], [-0.6, 0, 0.27], [-0.3, 0.25, 0.17], [0.72, -0.2, 0.09]]) disc(c, a * r, b * r, q * r, 'rgb(168,170,172)');
    disc(c, 0.08 * r, 0.72 * r, 0.08 * r, 'rgb(250,250,244)');
    c.restore();
  }
  sim = Lab.create($('fig-tel'), {
    draw(S, c) {
      const { W, H } = S, KD = Drawings.colours(), hs = H - 186, k = (W - 130) / 120, yc = hs / 2, x1 = 40 + (120 - F1() - F2()) * k * 0.4, xf = x1 + F1() * k, x2 = xf + F2() * k;
      const a = Math.min(34, hs * 0.2), hi = TH * F1() * k, out = TH * M();                                    // half height of the objective, image height, slope of the outgoing rays
      c.fillStyle = alpha(C.obj, 0.12); c.fillRect(x1, yc - a - 8, xf - 14 - x1, 2 * a + 16); c.fillRect(xf - 14, yc - a * 0.65, x2 - xf + 14, a * 1.3);
      dashed(c, 0, yc, W, yc, alpha(C.muted, 0.6), 1);
      let eyeY = 0;
      for (const s of [-1, 0, 1]) {
        const y = s * a * 0.8, y2 = yc + hi + (hi - y) * F2() / F1();                                          // heights on objective and eyepiece (y downwards)
        ray(c, [[x1 - 60, yc + y - TH * 60], [x1, yc + y], [xf, yc + hi], [x2, y2], [x2 + 90, y2 - out * 90]], { w: 1.8 });
        if (!s) eyeY = y2;
      }
      c.strokeStyle = C.ink; c.lineWidth = 4; c.lineCap = 'butt'; c.beginPath(); c.moveTo(xf, yc); c.lineTo(xf, yc + hi); c.stroke();   // image in the focal plane
      Drawings.lens(c, x1, yc, a, 90 / F1() * 3); Drawings.lens(c, x2, yc, a * 0.75, clamp(24 / F2(), 2, 6));
      Drawings.eye(c, Math.min(x2 + 44, W - 14), eyeY - out * Math.min(44, W - 14 - x2), 10, Math.PI - Math.atan(out));
      lab(c, 'obiettivo', x1, yc + a + 22, 'center', C.ink); lab(c, 'oculare', x2, yc + a + 22, 'center', C.ink);
      lab(c, 'immagine', xf - 4, yc - a * 0.65 - 12, 'center', C.muted, SMALL);
      const w = Math.min((W - 48) / 2, 200), h = 136;
      for (const [i, title, m] of [[0, 'A occhio nudo', 1], [1, 'Nel cannocchiale', M()]]) panel(c, W / 2 + (i ? 8 : -w - 8), H - h - 12, w, h, title, q => {
        q.fillStyle = NIGHT; q.fillRect(0, 0, w, h);
        moon(q, w / 2, h / 2, 2.4 * m, i === 1);
      });
    }
  });
  report();
}
}
