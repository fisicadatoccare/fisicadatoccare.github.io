/* Simulations of the chapter "Sistemi di riferimento e relatività galileiana" (reference frames and Galilean relativity).
   Each { } block is an independent simulation, bound to a <div class="fig"> in riferimento.html.
   Shared conventions (the same as in js/dynamics.js):
   - physical quantities are in SI units (m, s, m/s); conversion to pixels happens only when drawing;
   - on screen y grows downwards, in the physical world upwards: hence the minus signs;
   - ppm = pixels per metre; a "camera" (cam) is the abscissa in metres of the left edge of the figure:
     an observer at rest has a still camera, a moving observer carries it along;
   - objects (crates, carts, vehicles...) and people are drawn with Drawings (js/drawings.js) and People (js/people.js);
   - velocity vectors are blue (C.v), forces red (C.F), accelerations purple (C.a);
     fictitious forces are dashed red. */
{
const $ = id => document.getElementById(id);
const { C, arrow, text, grid, rrect, ball, alpha, num } = Lab;
const UIF = '600 13px "Atkinson Hyperlegible Next", system-ui, sans-serif';
const BIG = '600 15px "Atkinson Hyperlegible Next", system-ui, sans-serif';
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// Group of exclusive buttons (only one pressed): updates aria-pressed and calls on(button)
function seg(btns, on) {
  btns.forEach(b => b.addEventListener('click', () => {
    btns.forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
    on(b);
  }));
}

// Horizontal bracket with a label, from x1 to x2 at height y (pixels); up = label above or below
function bracket(c, x1, x2, y, label, col, up = true) {
  if (Math.abs(x2 - x1) < 2) return;
  c.save();
  c.strokeStyle = col; c.lineWidth = 1.5;
  const d = up ? 5 : -5;
  c.beginPath(); c.moveTo(x1, y + d); c.lineTo(x1, y); c.lineTo(x2, y); c.lineTo(x2, y + d); c.stroke();
  c.restore();
  text(c, label, (x1 + x2) / 2, y + (up ? -10 : 12), { align: 'center', color: col, font: 'italic 600 15px "Atkinson Hyperlegible Next", system-ui, sans-serif' });
}

/* ---------- 1. The jump on the boat: one motion, two trajectories (at the top of the page) ----------
   A boat travels at constant velocity V relative to the bank. A person on deck jumps towards the stern or the bow; the slider
   «Slancio» sets w, the horizontal speed of the jump relative to the boat (m/s). Its value is not shown on the page, because the text
   has not yet explained how velocities add up; in the middle of the slider w = V. On board the trajectory is always a parabola. Relative to the bank the
   horizontal velocity is V + w towards the bow (a wider parabola) and V − w towards the stern (forwards if
   w < V, backwards if w > V, a vertical segment if w = V).
   Model: the body is followed through its centre of mass, taken at the hip. In flight it is in free fall without air;
   while the feet are on the deck (push and landing) its acceleration is constant. The boat is so heavy that the jump does not disturb it.
   The figure has two panels: above, the frame of the bank (still camera); below, the frame of the boat
   (camera moving with the boat: it is the bank that slides backwards).
   The boat reappears from the left when it leaves on the right; a jump starts only if it can be seen from the bank. */
{
  const g = 9.8, u = 3.2;                              // gravity (m/s²), vertical velocity at take-off (m/s)
  const Lb = 7, deck = 0.6, hp = 1.7;                  // length of the boat, height of the deck above the water, height of the person (m)
  const V = 2;                                         // velocity of the boat relative to the bank (m/s)
  let w = 2;                                           // horizontal speed of the jump relative to the boat (m/s)
  let side = -1;                                       // direction of the jump: −1 towards the stern, +1 towards the bow
  const start = () => side < 0 ? 1.7 : -1;             // where the person stands before the jump, from the middle of the boat towards the bow (m)
  // heights of the hip as fractions of hp: standing, crouched before the push, at take-off, at touch-down, crouched after landing
  const STAND = 0.521, LOW = 0.36, OFF = 0.56, DOWN = 0.5, SOFT = 0.34;
  const ANKLE = 18 / 430;                              // height of the ankle with the foot flat (fraction of hp, as in js/people.js)
  const vd = Math.sqrt(u * u + 2 * g * (OFF - DOWN) * hp);                    // vertical speed at touch-down (m/s)
  // durations (s): crouching, push and landing (uniformly accelerated: 2·distance/speed), flight, standing up, pause before walking back
  const Tc = 0.45, Tp = 2 * (OFF - LOW) * hp / u, Tf = (u + vd) / g, Tl = 2 * (DOWN - SOFT) * hp / vd, Tu = 0.5, Tw = 0.4;
  const tOff = Tc + Tp, tDown = tOff + Tf, tStop = tDown + Tl, tUp = tStop + Tu, tWalk = tUp + Tw;   // instants at which the phases end
  const smooth = s => { s = Math.max(0, Math.min(1, s)); return s * s * (3 - 2 * s); };
  const lerp = (a, b, s) => a + (b - a) * s;

  /* Joints (format of People.joints) from: hip height, tilt of the torso, ankle = [x from the hip, height], tilt of the shoes,
     swing of the arms (rad from the downward line of the torso, positive = forwards) */
  function body(hip, lean, [fx, fy], tilt, swing) {
    const reach = 0.31, a = swing - lean;               // reach = distance from shoulder to wrist, arms slightly bent
    const sx = 0.295 * Math.sin(lean), sy = hip + 0.295 * Math.cos(lean);
    const wrist = d => ({ x: sx + reach * Math.sin(a + d), y: sy - reach * Math.cos(a + d) });
    return { lean, hip, feet: [{ x: fx + 0.024, y: fy, tilt }, { x: fx - 0.024, y: fy, tilt }], hands: [wrist(0), wrist(-0.12)], palm: 0 };
  }
  const standing = People.joints({ pose: 'standing' });

  // whole displacement of the jump relative to the boat (m), and duration of the walk back to the starting place (s)
  const span = () => w * (Tp / 2 + Tf + Tl / 2), walkTime = () => span() / 1.1 + 0.3;

  /* The person at time t from the start of a jump towards the stern, in the frame of the boat: x = displacement of the hip from the
     starting place (m, positive towards the bow), y = height of the hip above the deck (m),
     dir = side they face, pose = joints. t ≤ 0 or after the walk: standing at the starting place */
  function sternwards(t) {
    const still = (x, dir = -1) => ({ x, y: STAND * hp, dir, pose: standing });
    if (t <= 0 || t >= tWalk + walkTime()) return still(0);
    if (t < Tc) {                                       // crouches, swinging the arms back
      const s = smooth(t / Tc), hip = lerp(STAND, LOW, s);
      return { x: 0, y: hip * hp, dir: -1, pose: body(hip, 0.6 * s, [0, ANKLE], 0, lerp(0.06, -0.8, s)) };
    }
    if (t < tOff) {                                     // pushes: the feet stay on the same spot of the deck, the heels rise
      const q = t - Tc, s = q / Tp, x = -w * q * q / (2 * Tp), hip = LOW + u * q * q / (2 * Tp) / hp;
      return { x, y: hip * hp, dir: -1, pose: body(hip, lerp(0.6, 0.2, s), [x / hp, ANKLE + 0.07 * s * s], -0.7 * s * s, lerp(-0.8, 1.9, smooth(s))) };
    }
    if (t < tDown) {                                    // flies: the legs fold, then stretch forwards to land
      const q = t - tOff, s = q / Tf, x = -w * (Tp / 2 + q), y = OFF * hp + u * q - g * q * q / 2, hip = y / hp;
      const fold = 4 * s * (1 - s);
      const drop = lerp(OFF - ANKLE - 0.07, DOWN - ANKLE, s) - 0.13 * fold;    // from the hip down to the ankles
      const fx = lerp(-w * Tp / 2, w * Tl / 2, smooth(s)) / hp;
      return { x, y, dir: -1, pose: body(hip, lerp(0.2, 0.3, s), [fx, hip - drop], lerp(-0.7, 0, smooth(s * 1.3)), lerp(1.9, 1.3, s)) };
    }
    const xEnd = -span();
    if (t < tStop) {                                    // lands: the knees give until the body is still over the feet
      const q = tStop - t, s = 1 - q / Tl, x = xEnd + w * q * q / (2 * Tl), hip = SOFT + vd * q * q / (2 * Tl) / hp;
      return { x, y: hip * hp, dir: -1, pose: body(hip, lerp(0.3, 0.65, s), [(x - xEnd) / hp, ANKLE], 0, lerp(1.3, 0.8, s)) };
    }
    if (t < tUp) {                                      // stands up
      const s = smooth((t - tStop) / Tu), hip = lerp(SOFT, STAND, s);
      return { x: xEnd, y: hip * hp, dir: -1, pose: body(hip, 0.65 * (1 - s), [0, ANKLE], 0, lerp(0.8, 0.06, s)) };
    }
    if (t < tWalk) return still(xEnd);
    // walks back, starting and stopping gradually; 4.5 rad of step phase per metre, so the feet do not slide
    const s = (t - tWalk) / walkTime(), done = span() * smooth(s);
    const stride = Math.min(1, done / 0.3, (span() - done) / 0.3);             // 0 standing, 1 full step
    const pose = People.mixJoints(standing, People.joints({ pose: 'walking', ph: done * 4.5 }), stride);
    return { x: xEnd + done, y: pose.hip * hp, dir: 1, pose };
  }
  // the same for the chosen direction: the jump towards the bow is the mirror image of the other one
  function person(t) {
    const p = sternwards(t);
    return side < 0 ? p : { ...p, x: -p.x, dir: -p.dir };
  }

  // xb = middle of the boat in the frame of the bank (m); xu = the same without the jumps back to the left edge;
  // t = time from the start of the jump; jump = position of the boat when that jump started (null = no jump yet); vw = visible metres
  const st = { xb: null, xu: 0, t: -0.5, jump: null, showTrail: true, slow: false, vw: 14, ppm: 60 };
  const depth = 36;                                     // from the waterline to the bottom of a panel (px)
  // take-off points, seen from the bank, from which the whole jump stays inside the figure (m)
  const nearest = () => st.vw * (side < 0 ? 0.4 : 0.25), farthest = () => side < 0 ? st.vw * 0.75 : st.vw - 1 - (V + w) * Tf;
  // the person rests at the starting place, with the boat about to reach the nearest take-off point
  const restart = () => { st.t = -0.5; st.jump = null; st.xb = nearest() - start() - V * (tOff + 0.55); };
  // a new speed or direction in mid-jump would break the trajectory: the scene starts again (once the size of the figure is known)
  Lab.range('r-boat-w', null, v => { w = v; if (st.xb !== null) restart(); });
  seg([$('b-boat-stern'), $('b-boat-bow')], b => { side = b.id === 'b-boat-bow' ? 1 : -1; restart(); });
  $('c-boat-trail').addEventListener('change', e => { st.showTrail = e.target.checked; });
  $('c-boat-slow').addEventListener('change', e => { st.slow = e.target.checked; });

  Lab.create($('fig-boat'), {
    resize(S) {
      // the highest point is the head at the top of the jump, about 3.1 m above the water; at least 10 m must be visible
      st.ppm = Math.min(S.W / 10, (S.H / 2 - depth - 22) / 3.2);
      st.vw = S.W / st.ppm;
      if (st.xb === null) restart();
    },
    step(S, dt) {
      if (st.slow) dt /= 4;
      st.xb += V * dt; st.xu += V * dt;
      const flying = st.t > 0 && st.t < tStop;
      if (!flying && st.xb - Lb / 2 > st.vw + 0.5) st.xb = -Lb / 2 - 0.5;      // reappears from the left
      if (st.t > tWalk + walkTime()) st.t = -0.5;                             // back at the starting place: a short rest
      // t < 0: resting; t = 0: ready, waiting for the take-off point (seen from the bank) to be suitable
      if (st.t < 0) st.t = Math.min(0, st.t + dt);
      else if (st.t > 0) st.t += dt;
      else {
        const xj = st.xb + start() + V * tOff;
        if (xj > nearest() && xj < farthest()) { st.jump = st.xb - V * dt; st.t = dt; }
      }
    },
    draw(S, c) {
      const { W, H } = S, ppm = st.ppm, half = H / 2, p = person(st.t);
      // pan = 0: panel of the bank; pan = 1: panel of the boat
      for (let pan = 0; pan < 2; pan++) {
        const top = pan * half, gy = top + half - depth;          // waterline of the boat
        const cam = pan === 0 ? 0 : st.xb - st.vw / 2;             // abscissa of the left edge (m)
        const X = x => (x - cam) * ppm, Y = h => gy - h * ppm;     // h = height above the water (m)
        c.save();
        c.beginPath(); c.rect(0, top, W, half); c.clip();
        // river and far bank: still in the upper panel, sliding in the lower one (which follows the "unwrapped" position)
        const camB = pan === 0 ? 0 : st.xu - st.vw / 2, yb = half - depth - 12;   // yb = edge of the bank
        c.save(); c.translate(0, top);
        Drawings.landscape(c, W, half, yb, camB, ppm, { ground: 'water' });
        bank(c, W, yb, camB, ppm);
        c.restore();
        const x0 = X(st.xb - Lb / 2), x1 = X(st.xb + Lb / 2), yd = Y(deck);
        Drawings.boat(c, x0, x1, gy, yd, 1.75 * ppm);
        // person: the hip is drawn at the computed position, so the feet line is hip·hp lower
        const px = X(st.xb + start() + p.x), py = Y(deck + p.y);
        People.draw(c, px, py + p.pose.hip * hp * ppm, hp * ppm, { pose: p.pose, dir: p.dir, head: 'short-1', torso: 'tshirt', shirt: 'paint', trousers: 'fabric', skin: '#b28b67', shoe: 'tennis' });
        // trajectory of the hip in flight: one dot every 0.03 s, each where the observer of this panel saw it
        if (st.showTrail && st.jump !== null) {
          c.fillStyle = C.v;
          for (let t = tOff; t <= Math.min(st.t, tDown); t += 0.03) {
            const q = person(t), xq = (pan === 0 ? st.jump + V * t : st.xb) + start() + q.x;
            c.beginPath(); c.arc(X(xq), Y(deck + q.y), 2.5, 0, Math.PI * 2); c.fill();
          }
        }
        // motion of the boat (from the bank) or of the bank (from the boat)
        text(c, pan === 0 ? 'la barca avanza a ' + num(V, 0) + ' m/s →' : '← la riva scorre all\'indietro a ' + num(V, 0) + ' m/s', 12, top + half - 12, { halo: Drawings.colours().water, font: UIF });
        text(c, pan === 0 ? 'Visto dalla riva' : 'Visto dalla barca', 12, top + 18, { font: BIG });
        c.restore();
      }
      c.strokeStyle = C.line; c.lineWidth = 1; c.beginPath(); c.moveTo(0, Math.round(half) + 0.5); c.lineTo(W, Math.round(half) + 0.5); c.stroke();
    }
  });

  // things on the far bank, repeated every 16 m: [object, abscissa (m), height (m), options]; hazy, so the trajectory stands out
  function bank(c, W, y, cam, ppm) {
    const things = [['tree', 1, 2.6], ['house', 4.2, 2.3], ['bush', 6.3, 0.6], ['streetLamp', 7.6, 2], ['bench', 8.8, 0.5], ['cypress', 10.6, 2.7], ['cypress', 11.5, 2.2], ['oak', 14, 2.4]];
    for (let m = Math.floor(cam / 16) * 16 - 16; (m - cam) * ppm < W + 3 * ppm; m += 16)
      for (const [name, x, h] of things) Scenery[name](c, (m + x - cam) * ppm, y, h * ppm, { haze: 0.45 });
  }
}

/* ---------- 2. Coordinates of two points in a movable set of axes ----------
   A floor plan seen from above, with a 1 m grid. The origin O and the points P, Q are dragged (snapping to half a metre);
   the slider rotates the axes by an angle θ. The coordinates of a point are found by projecting the vector OP
   onto the axes: x = dx·cosθ + dy·sinθ, y = −dx·sinθ + dy·cosθ. The distance PQ = √(Δx² + Δy²) does not depend on the axes.
   Static figure: it is redrawn only when something changes. */
{
  const start = () => ({ O: { x: -4, y: -3 }, P: { x: 2, y: 1.5 }, Q: { x: -1.5, y: 3 } });
  let pts = start(), th = 0, sc = 36, sel = null, S;
  const ro = $('ro-origin');
  const scr = p => ({ x: S.W / 2 + p.x * sc, y: S.H / 2 - p.y * sc });          // metres → pixels
  const coord = p => {                                                          // coordinates of p in the rotated axes
    const dx = p.x - pts.O.x, dy = p.y - pts.O.y, cs = Math.cos(th), sn = Math.sin(th);
    return { x: dx * cs + dy * sn, y: -dx * sn + dy * cs };
  };
  const hit = p => {
    let best = null, bd = 24;
    for (const k of ['P', 'Q', 'O']) { const s = scr(pts[k]), d = Math.hypot(s.x - p.x, s.y - p.y); if (d < bd) { bd = d; best = k; } }
    return best;
  };
  function report() {
    const a = coord(pts.P), b = coord(pts.Q), d = Math.hypot(pts.P.x - pts.Q.x, pts.P.y - pts.Q.y);
    ro.innerHTML = '<b>P = (' + num(a.x, 1) + ' m; ' + num(a.y, 1) + ' m)</b> · <b>Q = (' + num(b.x, 1) + ' m; ' + num(b.y, 1) + ' m)</b> · distanza PQ = <b>' + num(d, 2) + ' m</b>';
  }
  S = Lab.create($('fig-origin'), {
    resize(S) { sc = clamp(Math.min(S.W, S.H) / 10, 24, 44); },
    hover(S, p) { return !!hit(p); },
    down(S, p) { sel = hit(p); return sel ? true : false; },
    move(S, p) {
      const lx = (S.W / 2 - 12) / sc, ly = (S.H / 2 - 12) / sc;
      pts[sel] = { x: Math.round(clamp((p.x - S.W / 2) / sc, -lx, lx) * 2) / 2, y: Math.round(clamp((S.H / 2 - p.y) / sc, -ly, ly) * 2) / 2 };
      report();
    },
    up() { sel = null; },
    draw(S, c) {
      const { W, H } = S;
      grid(c, W, H, sc, C.grid, W / 2, H / 2);
      // unit vectors of the axes on screen (y downwards): physical x (cosθ, sinθ) → (cosθ, −sinθ); physical y (−sinθ, cosθ) → (−sinθ, −cosθ)
      const o = scr(pts.O), ex = { x: Math.cos(th), y: -Math.sin(th) }, ey = { x: -Math.sin(th), y: -Math.cos(th) };
      const far = Math.hypot(W, H);
      // long, thin axes, with ticks every metre and numbers every 2 m
      c.strokeStyle = alpha(C.ink, 0.35); c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(o.x - ex.x * far, o.y - ex.y * far); c.lineTo(o.x + ex.x * far, o.y + ex.y * far);
      c.moveTo(o.x - ey.x * far, o.y - ey.y * far); c.lineTo(o.x + ey.x * far, o.y + ey.y * far);
      c.stroke();
      const n = Math.ceil(far / sc);
      for (let k = -n; k <= n; k++) {
        if (!k) continue;
        for (const [e, f] of [[ex, ey], [ey, ex]]) {
          const tx = o.x + e.x * k * sc, ty = o.y + e.y * k * sc;
          if (tx < -10 || tx > W + 10 || ty < -10 || ty > H + 10) continue;
          c.strokeStyle = alpha(C.ink, 0.5); c.beginPath(); c.moveTo(tx - f.x * 4, ty - f.y * 4); c.lineTo(tx + f.x * 4, ty + f.y * 4); c.stroke();
          if (k % 2 === 0) text(c, String(k), tx - f.x * 13, ty - f.y * 13, { align: 'center', color: C.muted, font: '600 11px "Atkinson Hyperlegible Next", system-ui, sans-serif' });
        }
      }
      // projections of P onto the axes
      const a = coord(pts.P), p = scr(pts.P);
      const fx = { x: o.x + ex.x * a.x * sc, y: o.y + ex.y * a.x * sc }, fy = { x: o.x + ey.x * a.y * sc, y: o.y + ey.y * a.y * sc };
      c.save(); c.setLineDash([5, 4]); c.strokeStyle = C.muted; c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(fx.x, fx.y); c.moveTo(p.x, p.y); c.lineTo(fy.x, fy.y); c.stroke();
      // segment PQ
      const q = scr(pts.Q);
      c.strokeStyle = alpha(C.ink, 0.6); c.setLineDash([2, 4]); c.lineWidth = 2;
      c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(q.x, q.y); c.stroke();
      c.restore();
      text(c, 'x = ' + num(a.x, 1), fx.x + ey.x * -14, fx.y + ey.y * -14, { align: 'center', color: C.muted, font: UIF });
      text(c, 'y = ' + num(a.y, 1), fy.x + ex.x * -22, fy.y + ex.y * -22, { align: 'center', color: C.muted, font: UIF });
      // axis arrows starting from the origin
      const L = 2.2 * sc;
      arrow(c, o.x, o.y, o.x + ex.x * L, o.y + ex.y * L, C.ink, { width: 2.5 });
      arrow(c, o.x, o.y, o.x + ey.x * L, o.y + ey.y * L, C.ink, { width: 2.5 });
      text(c, 'x', o.x + ex.x * (L + 14), o.y + ex.y * (L + 14), { align: 'center', font: 'italic 600 16px "Atkinson Hyperlegible Next", system-ui, sans-serif' });
      text(c, 'y', o.x + ey.x * (L + 14), o.y + ey.y * (L + 14), { align: 'center', font: 'italic 600 16px "Atkinson Hyperlegible Next", system-ui, sans-serif' });
      // origin and points (draggable circles)
      c.fillStyle = C.paper; c.strokeStyle = C.ink; c.lineWidth = 2.5;
      c.beginPath(); c.arc(o.x, o.y, sel === 'O' ? 9 : 7, 0, Math.PI * 2); c.fill(); c.stroke();
      text(c, 'O', o.x - 14, o.y + 14, { align: 'center', font: BIG });
      for (const k of ['P', 'Q']) {
        const s = scr(pts[k]);
        ball(c, s.x, s.y, sel === k ? 10 : 8, C.obj, C.objhi);
        text(c, k, s.x + 14, s.y - 12, { font: BIG });
      }
    }
  });
  report();
  Lab.range('r-rot', v => v + '°', v => { th = v * Math.PI / 180; report(); if (S) S.render(); });
  $('b-origin-reset').addEventListener('click', () => { pts = start(); report(); S.render(); });
}

/* ---------- 3. Moving walkway: adding velocities ----------
   The walkway (16 m long) moves at V relative to the floor; the traveller walks at v′ relative to the walkway.
   Relative to the floor their velocity is v = v′ + V (uniform straight-line motion).
   Two observers: from the floor the camera is still; from the walkway the camera moves at velocity V,
   so a point of the floor at x appears at x − V t. The silhouettes are positions at 1 s intervals. */
{
  const xa = 2, xb = 18;                                   // start and end of the walkway (m, floor frame)
  let V = 0.8, vp = 1.2, view = 0;
  let st = null;
  const ro = $('ro-walkway');
  function reset() {
    const v = vp + V;
    const x0 = v >= 0 ? xa + 0.6 : xb - 0.6;               // start from the end it moves away from
    st = { t: 0, x: x0, x0, ghosts: [[x0, 0]], gT: 0 };
  }
  function report() {
    const v = vp + V;
    let s = '<b>v = v′ + V = ' + num(vp, 1) + ' + ' + num(V, 1) + ' = ' + num(v, 1) + ' m/s</b> rispetto al pavimento';
    if (Math.abs(v) < 0.05) s += ' · il viaggiatore è fermo rispetto al pavimento, pur camminando!';
    else if (v < 0) s += ' · va all\'indietro rispetto al pavimento';
    if (view === 1) s += ' · Dal tappeto si vede solo il passo del viaggiatore, v′ = ' + num(vp, 1) + ' m/s: è il pavimento a scorrere a ' + num(-V, 1) + ' m/s.';
    ro.innerHTML = s;
  }
  Lab.range('r-walkway-V', x => num(x, 1) + ' m/s', x => { V = x; reset(); report(); });
  Lab.range('r-walkway-v', x => num(x, 1) + ' m/s', x => { vp = x; reset(); report(); });
  const S = Lab.create($('fig-walkway'), {
    step(S, dt) {
      st.t += dt; st.x += (vp + V) * dt;
      st.gT += dt;
      if (st.gT >= 1) { st.gT -= 1; st.ghosts.push([st.x, st.t]); }
      if (st.x > xb + 0.4 || st.x < xa - 0.4 || st.t > 14) reset();
    },
    draw(S, c) {
      const { W, H } = S;
      const ppm = Math.max(16, W / 20), vw = W / ppm;
      // camera: from the floor, still on the walkway; from the walkway, it starts at the same point and moves with V
      const camG = (xa + xb) / 2 - vw / 2;
      const cam0 = view === 0 ? camG : st.x0 - (vp >= 0 ? 0.3 : 0.7) * vw;
      const sh = view === 0 ? 0 : V * st.t;                  // camera displacement (m)
      const X = x => (x - cam0 - sh) * ppm;                   // x in the floor frame → pixels
      const fy = H - 46, by = fy - 10;                         // floor and walkway surface (px)
      // floor with ticks every metre; from the floor, below the start of the walkway there is the arrow of V:
      // the metre labels that would land on it (between xV0 and xV1, in pixels) are not written
      const kV = clamp(ppm * 0.95, 26, 60);
      const xV0 = X(xa) - 10, xV1 = view === 0 && V > 0.01 ? X(xa) + 12 + V * kV + 34 : xV0;
      // hall with a window every 4 m: like the floor, it slides when seen from the walkway
      const windows = [];
      for (let m = Math.floor((cam0 + sh) / 4) * 4; m < cam0 + sh + vw; m += 4) windows.push([X(m + 0.8), fy * 0.1, 2.4 * ppm, fy * 0.3]);
      Drawings.room(c, W, H, fy, cam0 + sh, ppm, windows);
      const parquet = Drawings.colours().parquet;
      for (let m = Math.floor(cam0 + sh); m < cam0 + sh + vw + 1; m++) {
        const x = X(m);
        c.strokeStyle = C.muted; c.lineWidth = 1; c.beginPath(); c.moveTo(x, fy); c.lineTo(x, fy + 7); c.stroke();
        if (m % (ppm < 30 ? 4 : 2) === 0 && (x + 18 < xV0 || x - 18 > xV1)) text(c, m + ' m', x, fy + 22, { align: 'center', halo: parquet, font: UIF });
      }
      // walkway: body and stripes that move with it (stripe position = k·0.5 m + V t)
      const ta = X(xa), tb = X(xb);
      const KD = Drawings.colours();
      c.fillStyle = KD.rubber; rrect(c, ta, by, tb - ta, fy - by, (fy - by) / 2); c.fill();          // rubber belt
      c.fillStyle = KD.metal;                                                                  // rollers at the ends
      for (const x of [ta + (fy - by) / 2, tb - (fy - by) / 2]) { c.beginPath(); c.arc(x, (by + fy) / 2, (fy - by) * 0.3, 0, Math.PI * 2); c.fill(); }
      const sp = 0.5, ph = ((V * st.t) % sp + sp) % sp;
      c.strokeStyle = alpha(KD.metal, 0.7); c.lineWidth = 2;
      c.beginPath();
      for (let m = xa + ph; m < xb; m += sp) { const x = X(m); c.moveTo(x, by + 2); c.lineTo(x - 4, fy - 2); }
      c.stroke();
      // silhouettes at 1 s intervals: in each frame they are left where that observer saw the traveller
      const h = Math.min(1.7 * ppm, H * 0.5);
      const walker = { head: 'curly', torso: 'jacket', shirt: 'fabric2', trousers: 'wood', skin: '#915b3c', shoe: 'tennis', dir: vp >= 0 ? 1 : -1 };
      for (const [gx, gt] of st.ghosts) {
        const x = view === 0 ? X(gx) : X(gx - V * gt + V * st.t);
        People.faded(c, x, by, h, walker, 0.22);
      }
      // traveller: the step phase depends on the distance covered relative to the walkway
      const xr = st.x - st.x0 - V * st.t, px = X(st.x);
      // one full step (phase 2π) every 1.4 m or so
      People.draw(c, px, by, h, Object.assign({ pose: Math.abs(vp) > 0.01 ? 'walking' : 'standing', ph: xr * walker.dir * 4.5 }, walker));
      // velocity arrows (k = pixels per m/s)
      const k = clamp(ppm * 0.95, 26, 60), ay = by - h - 18;
      if (view === 0) {
        if (Math.abs(vp) > 0.01) arrow(c, px, ay, px + vp * k, ay, alpha(C.v, 0.55), { width: 3, label: ['v′'] });
        if (V > 0.01) arrow(c, px + vp * k, ay - 22, px + (vp + V) * k, ay - 22, alpha(C.v, 0.55), { width: 3, dash: [5, 4], label: ['V'] });
        if (Math.abs(vp + V) > 0.01) arrow(c, px, ay - 46, px + (vp + V) * k, ay - 46, C.v, { width: 4.5, label: ['v'] });
        if (V > 0.01) arrow(c, ta + 12, fy + 30, ta + 12 + V * k, fy + 30, C.v, { width: 3, label: ['V'] });
      } else {
        if (Math.abs(vp) > 0.01) arrow(c, px, ay, px + vp * k, ay, C.v, { width: 4.5, label: ['v′'] });
        if (V > 0.01) text(c, '← il pavimento scorre all\'indietro', 12, 20, { color: C.muted, font: UIF });
      }
    }
  });
  report();
  seg([$('b-walkway-ground'), $('b-walkway-walkway')], b => { view = b.id === 'b-walkway-walkway' ? 1 : 0; report(); S.render(); });
}

/* ---------- 4. Galilean transformations: two rulers ----------
   S is at rest (lower ruler); S′ moves with velocity V along x, and at t = 0 the origins coincide.
   The object P starts from x = 2 m with velocity v (measured in S): x(t) = 2 + v t.
   In S′ its position is x′ = x − V t and its velocity v′ = v − V. Time is the same for both (t′ = t).
   The animation stops after 8 s or when P or O′ leave the figure. */
{
  const x0 = 2, Tmax = 8;
  let V = 1, v = 2, st = { t: 0, run: true };
  const ro = $('ro-transf'), bp = $('b-transf-pause');
  function report() {
    const x = x0 + v * st.t, xp = x - V * st.t;
    ro.innerHTML = '<i>t</i> = <i>t</i>′ = ' + num(st.t, 1) + ' s · <b><i>x</i> = ' + num(x, 1) + ' m</b> · <i>V t</i> = ' + num(V * st.t, 1) + ' m · <b><i>x</i>′ = <i>x</i> − <i>V t</i> = ' + num(xp, 1) + ' m</b> · <i>v</i>′ = <i>v</i> − <i>V</i> = ' + num(v - V, 1) + ' m/s';
  }
  const restart = () => { st = { t: 0, run: true }; bp.textContent = 'Pausa'; report(); };
  Lab.range('r-train-V', x => num(x, 1) + ' m/s', x => { V = x; restart(); });
  Lab.range('r-train-v', x => num(x, 1) + ' m/s', x => { v = x; restart(); });
  let vwm = 20; // visible metres, updated while drawing
  const S = Lab.create($('fig-transf'), {
    step(S, dt) {
      if (!st.run) return;
      st.t += dt;
      const x = x0 + v * st.t;
      if (st.t >= Tmax || x > vwm - 1.6 || x < -0.6 || V * st.t > vwm - 1.6) st.run = false;
      report();
    },
    draw(S, c) {
      const { W, H } = S;
      const ppm = Math.max(16, (W - 30) / 21); vwm = (W - 30) / ppm;
      const X = x => 30 + x * ppm;                             // the origin of S is 30 px from the edge
      const yS = H - 52, yP = H * 0.5, yS2 = H * 0.24;         // ruler of S, track of P, ruler of S′
      const x = x0 + v * st.t, xO2 = V * st.t, xp = x - xO2;
      // ruler: axis with ticks every metre, numbers every 2 m; origin = position of zero (m in S)
      function ruler(y, origin, name) {
        c.strokeStyle = C.ink; c.lineWidth = 2;
        c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke();
        for (let k = Math.floor(-origin - 2); X(origin + k) < W + 10; k++) {
          const px = X(origin + k);
          if (px < -10) continue;
          c.lineWidth = k % 2 ? 1 : 1.6; c.beginPath(); c.moveTo(px, y); c.lineTo(px, y + (k % 2 ? 5 : 9)); c.stroke();
          if (k % 2 === 0) text(c, String(k), px, y + 20, { align: 'center', color: k ? C.muted : C.ink, font: UIF });
        }
        // origin and name of the frame
        c.fillStyle = C.ink; c.beginPath(); c.arc(X(origin), y, 4.5, 0, Math.PI * 2); c.fill();
        text(c, name, X(origin) + 8, y - 12, { font: BIG });
      }
      // cart carrying the ruler of S′
      const cw = Math.max(40, 1.6 * ppm);
      c.fillStyle = alpha(C.obj, 0.18); rrect(c, X(xO2) - cw / 2, yS2 - 26, cw, 22, 5); c.fill();
      ruler(yS2, xO2, 'O′ (S′)');
      ruler(yS, 0, 'O (S)');
      // P and its projections on the two rulers
      const px = X(x);
      c.save(); c.setLineDash([4, 4]); c.strokeStyle = C.muted; c.lineWidth = 1.2;
      c.beginPath(); c.moveTo(px, yS2); c.lineTo(px, yS); c.stroke(); c.restore();
      ball(c, px, yP, 10, C.obj, C.objhi);
      text(c, 'P', px + 14, yP - 14, { font: BIG });
      if (Math.abs(v) > 0.01) arrow(c, px, yP + 22, px + v * ppm * 0.6, yP + 22, C.v, { width: 3, label: ['v'] });
      if (V > 0.01) arrow(c, X(xO2), yS2 - 36, X(xO2) + V * ppm * 0.6, yS2 - 36, C.v, { width: 3, label: ['V'] });
      // brackets: x on S, V t between the origins (below S), x′ on S′
      bracket(c, X(0), px, yS - 30, 'x', C.ink, true);
      bracket(c, X(0), X(xO2), yS + 32, 'V t', C.muted, false);
      bracket(c, X(xO2), px, yS2 + 32, 'x′', C.ink, false);
      if (!st.run && st.t > 0) text(c, 't = ' + num(st.t, 1) + ' s', W - 12, 18, { align: 'right', color: C.muted, font: UIF });
    }
  });
  report();
  $('b-transf').addEventListener('click', restart);
  bp.addEventListener('click', () => {
    if (st.run) { st.run = false; bp.textContent = 'Continua'; }
    else if (st.t < Tmax) { st.run = true; bp.textContent = 'Pausa'; S.play(); }
  });
}

/* ---------- 5. The ship's cabin: guess how it is moving ----------
   Game inspired by Galileo's thought experiment. The hidden state is: ship at rest, in uniform motion,
   or accelerating with A = 1.5 m/s² towards the bow (right). Everything is computed IN THE SHIP'S FRAME:
   if the ship accelerates, every object also feels a fictitious acceleration −A (towards the stern).
   - lamp: damped pendulum, L θ'' = −g sinθ − A cosθ (θ > 0 towards the bow); at steady state tanθ = −A/g;
   - drops: fall from rest, y = h − g t²/2, x = x_tap − A t²/2;
   - ball (solid sphere) rolling on the floor without slipping: static friction turns it and pushes it towards the bow,
     so its acceleration is −5/7 A instead of −A; it bounces off the walls with coefficient 0.5.
   With A = 0 the formulas do not contain the ship's velocity: at rest and uniform motion give the SAME scene.
   Only the porthole, opened after the answer, shows the sea sliding by. */
{
  const g = 9.8, Wc = 6, Hc = 2.6, Lp = 0.8, xf = 3.6, yf = 2.15, yT = 0.75, gw = 0.07; // cabin (m), lamp, tap, table, half width of the glass
  const names = ['ferma', 'in moto a velocità costante', 'in accelerazione'];
  let st;
  const ro = $('ro-ship');
  function newCrossing() {
    const r = Math.random();
    const mode = r < 0.3 ? 0 : r < 0.65 ? 1 : 2;
    st = {
      mode, A: mode === 2 ? 1.5 : 0, v: mode === 0 ? 0 : mode === 1 ? 3 + Math.round(Math.random() * 6) : 2,
      s: 0, th: 0.12, om: 0, drops: [], dT: 0, puddle: 0, bx: 1.4, bv: 0, open: false, t: 0
    };
    ro.textContent = 'Osserva la cabina, poi scegli una risposta.';
  }
  newCrossing();
  const S = Lab.create($('fig-ship'), {
    step(S, dt) {
      st.t += dt;
      st.v += st.A * dt; st.s += st.v * dt;                     // motion of the ship relative to the sea (needed only for the porthole)
      // lamp (semi-implicit Euler, with damping 1.5/s)
      const tilt = -(g * Math.sin(st.th) + st.A * Math.cos(st.th)) / Lp - 1.5 * st.om;
      st.om += tilt * dt; st.th += st.om * dt;
      // drops: one every 0.5 s
      st.dT += dt;
      if (st.dT > 0.5) { st.dT = 0; st.drops.push(0); }
      st.drops = st.drops.map(t => t + dt).filter(t => {
        const y = yf - g * t * t / 2, x = xf - st.A * t * t / 2;
        if (y > yT) return true;
        if (Math.abs(x - xf) > gw) st.puddle = Math.min(0.45, st.puddle + 0.02); // drop outside the glass
        return false;
      });
      // ball rolling on the floor
      st.bv += -5 / 7 * st.A * dt; st.bx += st.bv * dt;
      const r = 0.15;
      if (st.bx < r) { st.bx = r; st.bv = Math.abs(st.bv) * 0.5; }
      if (st.bx > Wc - r) { st.bx = Wc - r; st.bv = -Math.abs(st.bv) * 0.5; }
    },
    draw(S, c) {
      const { W, H } = S;
      const ppm = Math.min((W - 24) / Wc, (H - 26) / Hc), ox = (W - Wc * ppm) / 2, fy = H - 12;
      const X = x => ox + x * ppm, Y = y => fy - y * ppm;
      // wooden walls, ceiling and floor
      c.fillStyle = alpha(C.obj, 0.06); c.fillRect(X(0), Y(Hc), Wc * ppm, Hc * ppm);
      c.strokeStyle = alpha(C.obj, 0.12); c.lineWidth = 1;
      for (let y = 0.3; y < Hc; y += 0.3) { c.beginPath(); c.moveTo(X(0), Y(y)); c.lineTo(X(Wc), Y(y)); c.stroke(); }
      c.strokeStyle = C.obj; c.lineWidth = 3; c.strokeRect(X(0), Y(Hc), Wc * ppm, Hc * ppm);
      text(c, '← poppa', X(0) + 8, Y(Hc) + 16, { color: C.muted, font: UIF });
      text(c, 'prua →', X(Wc) - 8, Y(Hc) + 16, { align: 'right', color: C.muted, font: UIF });
      // porthole on the back wall: closed by a cover until the answer is given
      const pr = 0.36 * ppm, pxo = X(1.0), pyo = Y(1.65);
      c.save();
      c.beginPath(); c.arc(pxo, pyo, pr, 0, Math.PI * 2); c.clip();
      if (st.open) {
        c.fillStyle = alpha(C.v, 0.12); c.fillRect(pxo - pr, pyo - pr, 2 * pr, 2 * pr);
        c.fillStyle = alpha(C.v, 0.35); c.fillRect(pxo - pr, pyo + pr * 0.1, 2 * pr, pr);
        // wave crests every 1.5 m, sliding towards the stern at the ship's speed (reduced scale: it is far away)
        const k = ppm * 0.5, sp = 1.5 * k, ph = ((-st.s * k) % sp + sp) % sp;
        c.strokeStyle = C.v; c.lineWidth = 2;
        for (let row = 0; row < 3; row++) {
          const y = pyo + pr * (0.3 + row * 0.25);
          for (let x = pxo - pr - sp + ph + row * sp / 3; x < pxo + pr + sp; x += sp) { c.beginPath(); c.arc(x, y + 4, 6, Math.PI * 1.15, Math.PI * 1.85); c.stroke(); }
        }
      } else {
        c.fillStyle = alpha(C.obj, 0.55); c.fillRect(pxo - pr, pyo - pr, 2 * pr, 2 * pr);
        c.strokeStyle = alpha(C.objhi, 0.6); c.lineWidth = 2;
        c.beginPath(); c.moveTo(pxo - pr, pyo); c.lineTo(pxo + pr, pyo); c.moveTo(pxo, pyo - pr); c.lineTo(pxo, pyo + pr); c.stroke();
      }
      c.restore();
      c.strokeStyle = C.obj; c.lineWidth = 4; c.beginPath(); c.arc(pxo, pyo, pr, 0, Math.PI * 2); c.stroke();
      // lamp hanging from the ceiling
      const hx = X(2.2), hy = Y(Hc), lx = hx + Math.sin(st.th) * Lp * ppm, ly = hy + Math.cos(st.th) * Lp * ppm;
      c.strokeStyle = C.obj; c.lineWidth = 2; c.beginPath(); c.moveTo(hx, hy); c.lineTo(lx, ly); c.stroke();
      c.save(); c.translate(lx, ly); c.rotate(-st.th);
      c.fillStyle = C.obj; c.beginPath(); c.moveTo(-0.16 * ppm, 0.14 * ppm); c.lineTo(0.16 * ppm, 0.14 * ppm); c.lineTo(0.06 * ppm, 0); c.lineTo(-0.06 * ppm, 0); c.closePath(); c.fill();
      c.restore();
      // dashed reference vertical
      c.save(); c.setLineDash([3, 4]); c.strokeStyle = alpha(C.muted, 0.6); c.lineWidth = 1;
      c.beginPath(); c.moveTo(hx, hy); c.lineTo(hx, hy + (Lp + 0.2) * ppm); c.stroke(); c.restore();
      // table, puddle, glass and tap
      Drawings.table(c, X(xf - 0.7), X(xf + 0.7), Y(yT), fy);
      if (st.puddle > 0) { c.fillStyle = alpha(C.v, 0.35); c.beginPath(); c.ellipse(X(xf - 0.22), Y(yT) - 2, st.puddle * ppm * 0.5, 3, 0, 0, Math.PI * 2); c.fill(); }
      c.strokeStyle = C.obj; c.lineWidth = 2; c.fillStyle = alpha(C.v, 0.25);
      c.beginPath(); c.moveTo(X(xf - gw), Y(yT + 0.22)); c.lineTo(X(xf - gw * 0.8), Y(yT)); c.lineTo(X(xf + gw * 0.8), Y(yT)); c.lineTo(X(xf + gw), Y(yT + 0.22)); c.stroke();
      c.fillRect(X(xf - gw * 0.85), Y(yT + 0.1), gw * 1.7 * ppm, 0.1 * ppm);
      c.fillStyle = C.obj; c.fillRect(X(xf) - 3, Y(Hc), 6, (Hc - yf) * ppm); c.fillRect(X(xf) - 7, Y(yf) - 4, 14, 5);
      for (const t of st.drops) {
        const y = yf - g * t * t / 2, x = xf - st.A * t * t / 2;
        c.fillStyle = C.v; c.beginPath(); c.ellipse(X(x), Y(y), 2.5, 4, 0, 0, Math.PI * 2); c.fill();
      }
      // ball on the floor
      const br = 0.15 * ppm;
      Drawings.ball(c, X(st.bx), fy - br, br, st.bx / 0.15);           // it rolls: angle = distance / radius
    }
  });
  document.querySelectorAll('#fig-ship ~ .ctl button[data-g]').forEach(b => b.addEventListener('click', () => {
    const gss = +b.dataset.g, m = st.mode;
    const kmh = Math.round(st.v * 3.6);
    let s;
    if (m === 2) s = gss === 2 ? 'Esatto: la nave accelera. La lampada inclinata verso poppa, le gocce che mancano il bicchiere e la pallina che rotola indietro la tradiscono.'
      : 'No: la nave sta accelerando. Guarda la lampada, inclinata verso poppa, e le gocce che cadono dietro al bicchiere.';
    else if (gss === 2) s = 'No: se la nave accelerasse la lampada si inclinerebbe e le gocce mancherebbero il bicchiere. Dall\'oblò: la nave è ' + (m === 0 ? 'ferma.' : 'in moto uniforme a ' + kmh + ' km/h.');
    else s = 'Dall\'oblò: la nave è ' + (m === 0 ? 'ferma' : 'in moto uniforme a ' + kmh + ' km/h') + '. ' + (gss === m ? 'Hai indovinato, ma per fortuna' : 'Non potevi saperlo') + ': dentro la cabina la quiete e il moto rettilineo uniforme sono indistinguibili.';
    ro.textContent = s;
    st.open = true; S.render();
  }));
  $('b-ship').addEventListener('click', () => { newCrossing(); S.render(); });
}

/* ---------- 6. The braking bus: fictitious forces ----------
   The bus (10 m long) travels at v0 = 6 m/s; from t = 0.8 s it brakes with constant deceleration A until it stops.
   The suitcase, on frictionless wheels, feels no horizontal force: relative to the ground it keeps going at v0 until
   it touches the front wall; from then on it moves together with the bus.
   The strap handle is a damped pendulum in the bus frame: L θ'' = −g sinθ − a_bus cosθ (θ > 0 forwards),
   where a_bus is the acceleration of the bus (negative while braking); at steady state tanθ = A/g, forwards.
   From the bus, the fictitious force F_app = −m a_bus (dashed) appears on the suitcase, pointing forwards. */
{
  const v0 = 6, Lb = 10, Hb = 3, tb = 0.8, Ls = 0.7, rs0 = 2.5, sw = 0.55, wall = Lb - 0.3; // suitcase: width sw, starts rs0 from the rear
  let A = 3, view = 0, st;
  const ro = $('ro-bus');
  const reset = run => { st = { t: 0, run, xb: 1, vb: v0, xs: 1 + rs0, vs: v0, stuck: false, th: 0, om: 0, ab: 0 }; };
  reset(false);
  function report() {
    let s;
    if (!st.run && st.t === 0) s = 'Premi «Frena». ' + (view === 0 ? 'Guardi da terra: un sistema di riferimento inerziale.' : 'Guardi dall\'autobus, che sta per frenare.');
    else if (st.stuck) s = 'La valigia ha urtato la parete anteriore: da qui in poi la parete la spinge, e si muove con l\'autobus.';
    else if (st.t < tb) s = 'L\'autobus viaggia a velocità costante: la valigia è ferma rispetto all\'autobus.';
    else if (view === 0) s = 'Da terra: sulla valigia non agisce nessuna forza orizzontale, e infatti continua a ' + num(v0, 0) + ' m/s. È l\'autobus a rallentare.';
    else s = 'Dall\'autobus: la valigia accelera in avanti a ' + num(A, 1) + ' m/s² senza che nessuno la spinga. Per usare F = m a serve la forza apparente.';
    ro.textContent = s;
  }
  Lab.range('r-bus-A', x => num(x, 1) + ' m/s²', x => { A = x; reset(false); report(); });
  const S = Lab.create($('fig-bus'), {
    step(S, dt) {
      if (!st.run) return;
      st.t += dt;
      st.ab = st.t > tb && st.vb > 0 ? -A : 0;
      st.vb = Math.max(0, st.vb + st.ab * dt); st.xb += st.vb * dt;
      if (!st.stuck) { st.xs += st.vs * dt; if (st.xs + sw >= st.xb + wall) st.stuck = true; }
      if (st.stuck) { st.xs = st.xb + wall - sw; st.vs = st.vb; }
      const tilt = -(9.8 * Math.sin(st.th) + st.ab * Math.cos(st.th)) / Ls - 1.2 * st.om;
      st.om += tilt * dt; st.th += st.om * dt;
      if (st.vb === 0 && st.stuck && Math.abs(st.om) < 0.01 && Math.abs(st.th) < 0.01) st.run = false;
      report();
    },
    draw(S, c) {
      const { W, H } = S;
      // from the ground: still camera framing the whole braking (about 31 m); from the bus: closer and moving with it
      const ppm = view === 0 ? Math.max(9, W / 31) : Math.min(W / 13, (H - 60) / (Hb + 1.2));
      const cam = view === 0 ? 0 : st.xb - (W / ppm - Lb) / 2;
      const X = x => (x - cam) * ppm, gy = H - 34, Y = y => gy - y * ppm;
      // landscape, road with the dashed line and numbers every 5 m
      Drawings.landscape(c, W, H, gy, cam, ppm, { ground: 'road' });
      Scenery.outdoors(c, W, gy, [['tree', 0.1, 0.22], ['flats', 0.6, 0.32], ['house', 0.74, 0.18], ['tree', 0.85, 0.24]], cam * ppm);
      const { asphalt, light } = Drawings.colours();
      for (let m = Math.floor(cam); m < cam + W / ppm + 1; m++) {
        if (m % 2 === 0) { c.fillStyle = light; c.fillRect(X(m), gy + 10, ppm * 0.9, 3); }
        if (m % 5 === 0) text(c, m + ' m', X(m), gy + 25, { align: 'center', halo: asphalt, font: UIF });
      }
      // bus
      const x0 = X(st.xb), x1 = X(st.xb + Lb), top = Y(Hb), flo = Y(0.55) + 4;
      Drawings.bus(c, x0, x1, gy, top, flo, st.xb / 0.45);     // wheels of about 0.45 m radius
      // strap handle hanging from the ceiling
      const hx = X(st.xb + 5.5), hy = top + 2, mx = hx + Math.sin(st.th) * Ls * ppm, my = hy + Math.cos(st.th) * Ls * ppm;
      const KD = Drawings.colours();
      c.strokeStyle = KD.metal; c.lineWidth = 2; c.beginPath(); c.moveTo(hx, hy); c.lineTo(mx, my); c.stroke();
      c.strokeStyle = KD.rubber; c.lineWidth = 3; c.beginPath(); c.arc(mx, my + 0.1 * ppm, 0.1 * ppm, 0, Math.PI * 2); c.stroke();
      // suitcase
      const sx = X(st.xs), sh = 0.65 * ppm;
      Drawings.suitcase(c, sx, flo - 4, sw * ppm, sh);
      // arrows: velocities and accelerations measured by the chosen observer (k px per m/s, ka px per m/s²)
      const k = clamp(ppm * 0.55, 6, 22), ka = clamp(ppm * 0.6, 7, 24);
      const vB = view === 0 ? st.vb : 0, vS = st.vs - (view === 0 ? 0 : st.vb);
      const scx = sx + sw * ppm / 2, scy = flo - 4 - sh - 0.25 * ppm - 14;
      if (Math.abs(vS) > 0.02) arrow(c, scx, scy, scx + vS * k, scy, C.v, { width: 3, label: ['v'] });
      const mid = (x0 + x1) / 2;
      if (view === 0) {
        if (vB > 0.02) arrow(c, mid, top - 16, mid + vB * k, top - 16, C.v, { width: 3.5, label: ['v'] });
        if (st.ab) arrow(c, mid, top - 40, mid + st.ab * ka, top - 40, C.a, { width: 3.5, label: ['a'] });
      } else {
        if (st.ab && !st.stuck) {
          const fy = flo - 4 - sh / 2;
          arrow(c, sx + sw * ppm + 4, fy, sx + sw * ppm + 4 - st.ab * ka * 1.4, fy, C.F, { width: 3.5, dash: [6, 4], label: ['F', 'app'] });
        }
        if (st.vb > 0.02) text(c, '← la strada scorre all\'indietro a ' + num(st.vb, 1) + ' m/s', 12, 18, { color: C.muted, font: UIF });
      }
    }
  });
  report();
  seg([$('b-bus-ground'), $('b-bus-bus')], b => { view = b.id === 'b-bus-bus' ? 1 : 0; report(); S.render(); });
  $('b-bus').addEventListener('click', () => { reset(true); report(); $('b-bus').textContent = 'Frena di nuovo'; S.play(); });
}

/* ---------- 7. The scale in the lift: apparent weight ----------
   A person of mass m = 60 kg stands on a scale on the floor of a lift. The lift follows a
   "program" of stretches at constant acceleration A (positive upwards): [duration (s), A (m/s²)].
   - Trip up: at rest, start (+2), constant velocity, braking (−2), at rest.
   - Broken cable: free fall (A = −g) for 1 s, then emergency brakes (A = +1.5 g) until it stops.
   Forces on the person: weight P = m g (down) and push of the scale N (up). From the ground (inertial frame)
   N − m g = m A, so N = m (g + A); the scale divides N by g and reads m* = m (g + A) / g.
   From the lift the person is at rest: N + F_app − m g = 0, with the fictitious force F_app = −m A.
   On the left the scene (shaft with floors every 3 m), on the right (or below, on narrow screens) the display
   of the scale and the force diagram; fs = pixels per newton. */
{
  const g = 9.8, m = 60, Hc = 2.6, Wcab = 2.2, top = 15;          // g, mass (kg), cabin height and width (m), height of the top floor (m)
  const TRIP = [[0.8, 0], [1.5, 2], [3, 0], [1.5, -2], [1.2, 0]];
  const CABLE = [[0.8, 0], [1, -g], [0, 1.5 * g], [1.2, 0]];       // duration 0 = "until it stops"
  const names = { trip: ['fermo', 'parte verso l\'alto', 'sale a velocità costante', 'frena salendo', 'fermo'],
                 cable: ['fermo', 'cavo spezzato: caduta libera!', 'freni di emergenza', 'fermo'] };
  let view = 0, st;
  const ro = $('ro-elevator');
  const reset = (kind, run) => {
    st = { kind, prog: kind === 'trip' ? TRIP : CABLE, i: 0, ti: 0, run,
           z: kind === 'trip' ? 0 : top - 3, v: 0, A: 0 };      // z = height of the cabin floor (m)
  };
  reset('trip', false);
  const reading = () => m * (g + st.A) / g;                        // mass read on the scale (kg)
  function report() {
    const phase = st.run ? names[st.kind][st.i] : 'fermo';
    let s = 'Ascensore: ' + phase + ' · la bilancia segna <b>' + num(reading(), 1) + ' kg</b>';
    if (Math.abs(st.A) < 0.01) s += ', cioè la massa vera';
    else if (st.A <= -g + 0.01) s += ': la persona non preme più sulla bilancia, è in assenza di peso';
    else s += st.A > 0 ? ': più della massa vera, perché l\'accelerazione è verso l\'alto' : ': meno della massa vera, perché l\'accelerazione è verso il basso';
    ro.innerHTML = s;
  }
  report();
  const S = Lab.create($('fig-elevator'), {
    step(S, dt) {
      if (!st.run) return;
      const [dur, A] = st.prog[st.i];
      st.A = A;
      st.v += A * dt; st.z += st.v * dt;
      st.ti += dt;
      // "until it stops" stretch: it ends when the velocity returns to zero
      const finished = dur === 0 ? st.v >= 0 : st.ti >= dur;
      if (finished) {
        if (dur === 0) st.v = 0;
        st.i++; st.ti = 0;
        if (st.i >= st.prog.length) { st.run = false; st.i = st.prog.length - 1; st.A = 0; st.v = 0; }
        else st.A = st.prog[st.i][1];
      }
      report();
    },
    draw(S, c) {
      const { W, H } = S;
      const wide = W > 560;
      // panels: scene (sx, sy, sw, sh) and scale panel (px, py, pw, ph)
      const sw = wide ? W * 0.56 : W, sh = wide ? H : H * 0.56;
      const px = wide ? sw : 0, py = wide ? 0 : sh, pw = W - px, ph = H - py;
      // ---- scene ----
      c.save(); c.beginPath(); c.rect(0, 0, sw, sh); c.clip();
      const ppm = view === 0 ? (sh - 30) / (top + Hc + 1) : (sh - 40) / (Hc + 2.2);
      const camZ = view === 0 ? -0.5 : st.z - 1.1;                  // height (m) of the lower edge of the scene
      const Y = z => sh - 14 - (z - camZ) * ppm, cx = sw / 2;
      // shaft: walls and floor slabs every 3 m
      const half = (Wcab / 2 + 0.25) * ppm;
      c.fillStyle = alpha(C.obj, 0.06); c.fillRect(cx - half, 0, 2 * half, sh);
      c.strokeStyle = alpha(C.obj, 0.5); c.lineWidth = 2;
      c.beginPath(); c.moveTo(cx - half, 0); c.lineTo(cx - half, sh); c.moveTo(cx + half, 0); c.lineTo(cx + half, sh); c.stroke();
      for (let f = 0; f * 3 <= top; f++) {
        const y = Y(f * 3);
        if (y < -10 || y > sh + 10) continue;
        c.strokeStyle = alpha(C.obj, 0.5); c.lineWidth = 3;
        c.beginPath(); c.moveTo(0, y); c.lineTo(cx - half, y); c.moveTo(cx + half, y); c.lineTo(sw, y); c.stroke();
        text(c, f === 0 ? 'piano terra' : 'piano ' + f, 10, y - 10, { color: C.muted, font: UIF });
      }
      // cabin, cable (missing after it breaks), person on the scale
      const yf = Y(st.z), yt = Y(st.z + Hc), cw = Wcab * ppm;
      const broken = st.kind === 'cable' && (st.i > 0 || !st.run && st.z < top - 3.01);
      if (!broken) { c.strokeStyle = C.obj; c.lineWidth = 2; c.beginPath(); c.moveTo(cx, 0); c.lineTo(cx, yt); c.stroke(); }
      else { c.strokeStyle = C.obj; c.lineWidth = 2; c.beginPath(); c.moveTo(cx, yt); c.lineTo(cx + 3, yt - 0.5 * ppm); c.stroke(); }
      // cabin, scale on the floor and person on top (the cabin height is reduced by the wall thickness)
      const spc = Drawings.elevator(c, cx, yf, cw, yf - yt);
      const yb = Drawings.scale(c, cx, yf - spc, 0.7 * ppm);
      People.draw(c, cx - 0.05 * ppm, yb, 1.7 * ppm, { head: 'short-1', torso: 'tshirt', shirt: 'paint', skin: '#e8c4a0' });
      // velocity and acceleration of the cabin measured from the ground
      const k = clamp(ppm * 0.9, 8, 26), ka = clamp(ppm * 0.9, 6, 18);
      const ax = cx + cw / 2 + 18, ay = (yt + yf) / 2;
      if (view === 0) {
        if (Math.abs(st.v) > 0.02) arrow(c, ax, ay, ax, ay - st.v * k, C.v, { width: 3, label: ['v'], lside: 14 });
        if (Math.abs(st.A) > 0.01) arrow(c, ax + 34, ay, ax + 34, ay - st.A * ka, C.a, { width: 3, label: ['a'], lside: 14 });
      } else if (Math.abs(st.v) > 0.02) {
        text(c, st.v > 0 ? 'il vano scorre verso il basso' : 'il vano scorre verso l\'alto', 10, 38, { align: 'left', color: C.muted, font: UIF });
      }
      text(c, view === 0 ? 'Visto da terra' : 'Visto dall\'ascensore', 10, 16, { font: BIG });
      c.restore();
      // ---- panel: scale display and diagram of the forces on the person ----
      c.fillStyle = alpha(C.obj, 0.05); c.fillRect(px, py, pw, ph);
      c.strokeStyle = C.line; c.lineWidth = 1;
      c.beginPath(); if (wide) { c.moveTo(px + 0.5, 0); c.lineTo(px + 0.5, H); } else { c.moveTo(0, py + 0.5); c.lineTo(W, py + 0.5); } c.stroke();
      const dw = Math.min(170, pw * (wide ? 0.7 : 0.42)), dh = 54;
      const dx = wide ? px + (pw - dw) / 2 : px + 14, dy = wide ? py + 34 : py + (ph - dh) / 2 + 8;
      text(c, 'La bilancia segna', dx + dw / 2, dy - 14, { align: 'center', color: C.muted, font: UIF });
      c.fillStyle = C.ink; rrect(c, dx, dy, dw, dh, 10); c.fill();
      c.fillStyle = C.bg; c.font = '700 28px "Atkinson Hyperlegible Next", system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(num(reading(), 1) + ' kg', dx + dw / 2, dy + dh / 2 + 1);
      // free-body diagram: the person is a point, forces are red arrows
      const N = m * (g + st.A), P = m * g, Fapp = -m * st.A;
      const fcx = wide ? px + pw / 2 : px + dw + 28 + (pw - dw - 28) / 2;
      const fcy = wide ? py + dh + 34 + (ph - dh - 34) / 2 : py + ph / 2;
      const room = wide ? (ph - dh - 70) / 2 : ph / 2 - 16;
      const fs = room / (2.5 * P);                                  // the largest force (emergency braking) is 2.5 m g
      const off = view === 1 && Math.abs(Fapp) > 1 ? 16 : 0;       // move N and P sideways when the fictitious force is also present
      if (N > 1) arrow(c, fcx - off, fcy, fcx - off, fcy - N * fs, C.F, { width: 3.5, label: ['N'], lside: -14 });
      arrow(c, fcx - off, fcy, fcx - off, fcy + P * fs, C.F, { width: 3.5, label: ['P'], lside: -14 });
      if (view === 1 && Math.abs(Fapp) > 1) arrow(c, fcx + off, fcy, fcx + off, fcy - Fapp * fs, C.F, { width: 3.5, dash: [6, 4], label: ['F', 'app'], lside: 16 });
      if (view === 0 && Math.abs(st.A) > 0.01) arrow(c, fcx + 30, fcy, fcx + 30, fcy - st.A * fs * m, C.a, { width: 3, label: ['a'], lside: 14 });
      c.fillStyle = C.ink; c.beginPath(); c.arc(fcx, fcy, 5, 0, Math.PI * 2); c.fill();
      const note = view === 0 ? (Math.abs(st.A) > 0.01 ? 'N − P = m a' : 'N = P') : 'ferma: N + F app = P';
      text(c, note, fcx, wide ? H - 14 : py + ph - 12, { align: 'center', color: C.muted, font: UIF });
    }
  });
  seg([$('b-elev-ground'), $('b-elev-elev')], b => { view = b.id === 'b-elev-elev' ? 1 : 0; S.render(); });
  $('b-elev-trip').addEventListener('click', () => { reset('trip', true); report(); S.play(); });
  $('b-elev-cable').addEventListener('click', () => { reset('cable', true); report(); S.play(); });
}

/* ---------- 8. The merry-go-round: a rotating frame is not inertial ----------
   Platform of radius R = 4 m rotating anticlockwise with angular velocity ω (from the slider in rpm:
   ω = rpm · 2π / 60 rad/s). The ball starts from the centre at u = 2 m/s towards the friend sitting on the edge and slides
   without friction: in the ground frame its motion is uniform and straight.
   In the merry-go-round frame every point is rotated by the angle −φ(t), with φ = ω t: so the platform stands still,
   the ball's trajectory curves and the ground in the background turns. The velocity of the ball seen from the platform
   is v′ = v − ω × r, i.e. v′ = v − ω (−y, x). */
{
  const R = 4, u = 2;
  let w = 6 * 2 * Math.PI / 60, view = 0, phi = 0, b = null, wait = 0.5, trail = [];
  const ro = $('ro-carousel');
  function report() {
    let s;
    if (w === 0) s = 'La giostra è ferma: i due punti di vista coincidono e la palla arriva all\'amico.';
    else if (view === 0) s = 'Da terra: la palla va dritta a velocità costante, come vuole il principio d\'inerzia. È l\'amico a spostarsi, girando con la giostra.';
    else s = 'Dalla giostra: la palla curva e manca l\'amico, eppure nessuna forza orizzontale agisce su di essa. Il sistema della giostra non è inerziale.';
    ro.textContent = s;
  }
  const throwBall = () => { b = { t: 0, dir: phi }; trail = []; };   // the ball starts towards the friend, who is at angle φ
  Lab.range('r-carousel', x => x + ' giri/min', x => { w = x * 2 * Math.PI / 60; report(); });
  const S = Lab.create($('fig-carousel'), {
    step(S, dt) {
      phi += w * dt;
      if (b) {
        b.t += dt;
        const r = u * b.t;
        trail.push([r * Math.cos(b.dir), r * Math.sin(b.dir), phi]);   // position in the ground frame and angle of the platform
        if (r > R * 1.35) { b = null; wait = 0; }
      } else if ((wait += dt) > 1) throwBall();
    },
    draw(S, c) {
      const { W, H } = S;
      const ppm = Math.min(W, H) / (2 * R * 1.42), cx = W / 2, cy = H / 2;
      const rot = view === 0 ? 0 : -phi;                    // rotation used to draw the world
      // (x, y) in metres in the ground frame → pixels, rotating by a radians
      const P = (x, y, a) => { const cs = Math.cos(a), sn = Math.sin(a); return [cx + (x * cs - y * sn) * ppm, cy - (x * sn + y * cs) * ppm]; };
      // ground: a grid that turns when seen from the platform
      c.save(); c.translate(cx, cy); c.rotate(-rot); c.translate(-cx, -cy);
      const big = Math.hypot(W, H);
      c.strokeStyle = C.grid; c.lineWidth = 1; c.beginPath();
      for (let d = -big; d <= big; d += ppm) { c.moveTo(cx + d, cy - big); c.lineTo(cx + d, cy + big); c.moveTo(cx - big, cy + d); c.lineTo(cx + big, cy + d); }
      c.stroke(); c.restore();
      // platform with its spokes, rotated by the platform angle as seen by the observer
      const ang = phi + rot;
      c.fillStyle = alpha(C.obj, 0.08); c.beginPath(); c.arc(cx, cy, R * ppm, 0, Math.PI * 2); c.fill();
      c.strokeStyle = C.obj; c.lineWidth = 3; c.stroke();
      c.strokeStyle = alpha(C.obj, 0.3); c.lineWidth = 1.5; c.beginPath();
      for (let k = 0; k < 8; k++) { const [x, y] = P(R * Math.cos(k * Math.PI / 4), R * Math.sin(k * Math.PI / 4), ang); c.moveTo(cx, cy); c.lineTo(x, y); }
      c.stroke();
      // friend on the edge (at angle 0 of the platform)
      const [fx, fy] = P(R, 0, ang);
      c.fillStyle = C.objhi; c.strokeStyle = C.obj; c.lineWidth = 3; c.beginPath(); c.arc(fx, fy, 11, 0, Math.PI * 2); c.fill(); c.stroke();
      text(c, 'amico', fx + (fx > cx ? 16 : -16), fy - 14, { align: fx > cx ? 'left' : 'right', font: UIF });
      // trajectory: each point rotated by the platform angle at its instant (from the platform) or left as it is (from the ground)
      for (let i = 0; i < trail.length; i += 3) {
        const [x, y, p] = trail[i];
        const [sx, sy] = P(x, y, view === 0 ? 0 : -p);
        c.fillStyle = alpha(C.v, 0.5); c.beginPath(); c.arc(sx, sy, 2.5, 0, Math.PI * 2); c.fill();
      }
      // ball and its velocity measured by the observer
      if (b) {
        const r = u * b.t, x = r * Math.cos(b.dir), y = r * Math.sin(b.dir);
        let vx = u * Math.cos(b.dir), vy = u * Math.sin(b.dir);
        if (view === 1) { vx += w * y; vy -= w * x; }        // v′ = v − ω × r
        const [bx, by] = P(x, y, rot), [ex, ey] = P(x + vx * 0.7, y + vy * 0.7, rot);
        ball(c, bx, by, 8, C.F, C.objhi);
        arrow(c, bx, by, ex, ey, C.v, { width: 3, label: ['v'] });
      }
      // curved arrow showing the direction of rotation of the platform (from the ground only)
      if (view === 0 && w > 0) {
        c.strokeStyle = C.muted; c.lineWidth = 2; c.beginPath(); c.arc(cx, cy, R * ppm + 14, -0.9, -0.35); c.stroke();
        const a = -0.9, px = cx + (R * ppm + 14) * Math.cos(a), py = cy + (R * ppm + 14) * Math.sin(a);
        c.fillStyle = C.muted; c.beginPath(); c.moveTo(px - 6, py + 2); c.lineTo(px + 4, py - 6); c.lineTo(px + 5, py + 6); c.closePath(); c.fill();
      }
      text(c, view === 0 ? 'Visto da terra' : 'Visto dalla giostra', 12, 18, { font: BIG });
    }
  });
  report();
  seg([$('b-carousel-ground'), $('b-carousel-carousel')], x => { view = x.id === 'b-carousel-carousel' ? 1 : 0; report(); S.render(); });
  $('b-carousel').addEventListener('click', throwBall);
}

/* ---------- 9. The limits: adding velocities close to c ----------
   Comparison between the Galilean sum v′ + V and the velocity-addition law of special relativity,
   v = (v′ + V) / (1 + v′V/c²). All velocities are in units of c (c = 1).
   Bar chart: the horizontal scale goes from 0 to 2c; the vertical line marks c. Static figure. */
{
  let V = 0.5, vp = 0.5, S;
  const ro = $('ro-light');
  const rel = () => (vp + V) / (1 + vp * V);
  function report() {
    const galSum = vp + V, r = rel();
    ro.innerHTML = 'Somma di Galileo: <b>' + num(galSum, 2) + ' c</b> · valore misurato: <b>' + num(r, 3) + ' c</b>' +
      (galSum > 1 ? ' · la somma galileiana supera la velocità della luce' : galSum > 0 ? ' · differenza: ' + num(100 * (galSum - r) / galSum, 1) + '%' : '');
  }
  S = Lab.create($('fig-light'), {
    draw(S, c) {
      const { W, H } = S;
      const L = 16, Rm = 24, sc = (W - L - Rm) / 2;            // pixels per unit of c
      const rows = [['Astronave, V', V, 0.55], ['Sonda rispetto all\'astronave, v′', vp, 0.55], ['Somma di Galileo, v′ + V', vp + V, 0.55], ['Valore misurato', rel(), 1]];
      const top = 22, rh = (H - top - 14) / rows.length, bh = Math.min(18, rh * 0.32);
      // zone beyond c, with the line of c
      const xc = L + sc;
      c.fillStyle = alpha(C.F, 0.06); c.fillRect(xc, 0, W - xc, H);
      c.strokeStyle = C.ink; c.lineWidth = 2; c.beginPath(); c.moveTo(xc, 14); c.lineTo(xc, H - 6); c.stroke();
      text(c, 'c', xc + 6, 12, { font: 'italic 600 16px "Atkinson Hyperlegible Next", system-ui, sans-serif' });
      text(c, 'più veloce della luce', W - 8, 12, { align: 'right', color: C.muted, font: UIF });
      rows.forEach(([name, val, a], i) => {
        const y = top + i * rh;
        text(c, name, L, y + rh * 0.3, { font: UIF, color: C.ink });
        const by = y + rh * 0.5, w = val * sc;
        c.fillStyle = alpha(C.v, a); rrect(c, L, by, Math.max(w, 2), bh, 4); c.fill();
        if (i === 2 && val > 1) { c.save(); c.setLineDash([5, 4]); c.strokeStyle = C.F; c.lineWidth = 2; rrect(c, xc, by, w - sc, bh, 4); c.stroke(); c.restore(); }
        text(c, num(val, i === 3 ? 3 : 2) + ' c', L + w + 8, by + bh / 2, { font: UIF, color: C.ink });
      });
    }
  });
  report();
  Lab.range('r-light-V', x => num(x, 2) + ' c', x => { V = x; report(); if (S) S.render(); });
  Lab.range('r-light-v', x => num(x, 2) + ' c' + (x === 1 ? ' (luce)' : ''), x => { vp = x; report(); if (S) S.render(); });
}

/* ---------- 10. Quiz ----------
   Each question (.q with .opts) has buttons; the right one has the data-ok attribute. A click colours the choice
   and shows the explanation written in the button's data-fb attribute. Worked exercises use <details> instead. */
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
