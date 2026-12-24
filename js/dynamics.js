/* Simulations of the chapter "I principi della dinamica" (the laws of motion).
   Each { } block is an independent simulation, bound to a <div class="fig"> in dinamica.html.
   Shared conventions:
   - physical quantities are in SI units (m, s, kg, N); conversion to pixels happens only when drawing;
   - on screen y grows downwards, in the physical world upwards: hence the minus signs;
   - st holds the state of the simulation, step() advances it by dt seconds, draw() draws it;
   - objects (crates, carts, vehicles...) and people are drawn with Drawings (js/drawings.js) and People (js/people.js);
   - ro/report() update the numeric readout line below the figure (at most ~10 times per second). */
{
const $ = id => document.getElementById(id);
const { C, arrow, vlabel, text, grid, rrect, ball, alpha, num } = Lab;
const UIF = '600 13px "Atkinson Hyperlegible Next", system-ui, sans-serif';

// Group of exclusive buttons (only one pressed): updates aria-pressed and calls on(button)
function seg(btns, on) {
  btns.forEach(b => b.addEventListener('click', () => {
    btns.forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
    on(b);
  }));
}

// If the figure is not fully visible, scroll the page just enough to show it (used by the clickable words in the text).
// The strip at the top covered by the sticky menu (scroll-padding-top in style.css) does not count as visible
function reveal(fig) {
  const box = fig.getBoundingClientRect();
  const top = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
  if (box.top < top || box.bottom > innerHeight) {
    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    fig.scrollIntoView({ block: 'nearest', behavior: reduceMotion ? 'auto' : 'smooth' });
  }
}

/* ---------- 1. Puck on ice (at the top of the page) ----------
   Shows the first and second laws together. Frictionless rink: with no force the velocity stays constant.
   While pressed, the pointer pulls the puck with a force proportional to the distance (like a spring):
   a = K · (pointer − puck). Here we work directly in pixels, with no conversion to metres.
   Collisions with the edges are elastic: the velocity component perpendicular to the edge is reversed. */
{
  const fig = $('fig-puck');
  const R = 17, K = 3.2; // R puck radius (px), K "spring" constant (1/s²)
  const st = { x: 0, y: 0, vx: 0, vy: 0, trail: [], acc: 0, pull: null, init: false, showTrail: true };
  Lab.create(fig, {
    resize(S) {
      if (!st.init) { st.x = S.W * 0.2; st.y = S.H * 0.62; const sp = Math.min(S.W, 700) * 0.2; st.vx = sp; st.vy = -sp * 0.4; st.init = true; }
      st.x = Math.min(Math.max(st.x, R), S.W - R); st.y = Math.min(Math.max(st.y, R), S.H - R);
    },
    down(S, p) { st.pull = p; },
    move(S, p) { st.pull = p; },
    up() { st.pull = null; },
    step(S, dt) {
      let ax = 0, ay = 0;
      if (st.pull) { ax = (st.pull.x - st.x) * K; ay = (st.pull.y - st.y) * K; }
      // semi-implicit Euler: first the velocity (v += a·dt), then the position (x += v·dt)
      st.vx += ax * dt; st.vy += ay * dt;
      const sp = Math.hypot(st.vx, st.vy), max = 1500; // maximum speed, so the puck is not lost
      if (sp > max) { st.vx *= max / sp; st.vy *= max / sp; }
      st.x += st.vx * dt; st.y += st.vy * dt;
      if (st.x < R) { st.x = R; st.vx = Math.abs(st.vx); }
      if (st.x > S.W - R) { st.x = S.W - R; st.vx = -Math.abs(st.vx); }
      if (st.y < R) { st.y = R; st.vy = Math.abs(st.vy); }
      if (st.y > S.H - R) { st.y = S.H - R; st.vy = -Math.abs(st.vy); }
      // trail: one point every 0.1 s, the last 40
      st.acc += dt;
      if (st.acc >= 0.1) { st.acc = 0; st.trail.push([st.x, st.y]); if (st.trail.length > 40) st.trail.shift(); }
    },
    draw(S, c) {
      const { W, H } = S;
      grid(c, W, H, 40, C.grid, W / 2, H / 2);
      // rink markings
      c.save();
      c.lineWidth = 4; c.strokeStyle = alpha(C.F, 0.22);
      c.beginPath(); c.moveTo(W / 2, 0); c.lineTo(W / 2, H); c.stroke();
      c.lineWidth = 3; c.strokeStyle = alpha(C.v, 0.25);
      c.beginPath(); c.arc(W / 2, H / 2, Math.min(W, H) * 0.2, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.moveTo(W * 0.18, 0); c.lineTo(W * 0.18, H); c.moveTo(W * 0.82, 0); c.lineTo(W * 0.82, H); c.stroke();
      c.restore();
      if (st.showTrail) {
        const n = st.trail.length;
        st.trail.forEach((p, i) => { c.fillStyle = alpha(C.v, 0.1 + 0.45 * i / n); c.beginPath(); c.arc(p[0], p[1], 3, 0, Math.PI * 2); c.fill(); });
      }
      // shadow and puck
      c.fillStyle = 'rgba(0,0,0,.18)';
      c.beginPath(); c.ellipse(st.x + 3, st.y + 5, R, R * 0.9, 0, 0, Math.PI * 2); c.fill();
      ball(c, st.x, st.y, R, C.obj, C.objhi);
      if (st.pull) arrow(c, st.x, st.y, st.pull.x, st.pull.y, C.F, { width: 4, label: ['F'] });
      arrow(c, st.x, st.y, st.x + st.vx * 0.45, st.y + st.vy * 0.45, C.v, { width: 4, label: ['v'] });
    }
  });
  $('b-puck-stop').addEventListener('click', () => { st.vx = 0; st.vy = 0; st.trail = []; });
  $('c-puck-trail').addEventListener('change', e => { st.showTrail = e.target.checked; });
}

/* ---------- 1b. The parts of a vector (next to the paragraph that introduces vectors) ----------
   Still figure: a force F drawn as an arrow, with its magnitude (dimension line as long as the arrow),
   its direction (dashed line the arrow lies on) and its sense (the tip). No physical scale.
   Everything is drawn in a frame rotated along the arrow: origin at the centre of the figure, x towards the tip. */
{
  const TILT = 38 * Math.PI / 180; // angle of the arrow above the horizontal
  const TAIL = -52, TIP = 88;      // ends of the arrow along the rotated x axis (px)
  const DIM = 26;                  // distance of the dimension line from the arrow (px)
  Lab.create($('fig-vector'), {
    draw(S, c) {
      const { W, H } = S;
      c.translate(W / 2, H / 2);
      c.rotate(-TILT);
      // direction: dashed line across the whole figure
      c.strokeStyle = C.muted; c.lineWidth = 1.5; c.setLineDash([6, 5]);
      c.beginPath(); c.moveTo(-W, 0); c.lineTo(W, 0); c.stroke();
      c.setLineDash([]);
      text(c, 'direzione', TAIL - 14, -14, { align: 'right' });
      // magnitude: dimension line parallel to the arrow, with a tick at each end
      c.strokeStyle = C.ink;
      c.beginPath();
      c.moveTo(TAIL, DIM); c.lineTo(TIP, DIM);
      for (const x of [TAIL, TIP]) { c.moveTo(x, DIM - 6); c.lineTo(x, DIM + 6); }
      c.stroke();
      text(c, 'intensità', (TAIL + TIP) / 2, DIM + 16, { align: 'center' });
      // the force
      arrow(c, TAIL, 0, TIP, 0, C.F, { width: 5 });
      // upright labels, back in the unrotated frame: the name above the middle of the arrow,
      // the sense to the left of the tip, joined to it by a thin leader line
      const mid = (TAIL + TIP) / 2 - 8, up = 24;
      c.rotate(TILT);
      vlabel(c, 'F', mid * Math.cos(TILT) - up * Math.sin(TILT), -mid * Math.sin(TILT) - up * Math.cos(TILT), C.F);
      const tx = TIP * Math.cos(TILT), ty = -TIP * Math.sin(TILT); // screen position of the tip
      c.strokeStyle = C.muted; c.lineWidth = 1;
      c.beginPath(); c.moveTo(tx - 30, ty - 25); c.lineTo(tx - 3, ty - 4); c.stroke();
      text(c, 'verso', tx - 34, ty - 28, { align: 'right' });
    }
  });
}

/* ---------- 2. Adding forces ----------
   Three forces applied to the same box; the resultant R is the vector sum R = F1 + F2 + F3.
   Forces are in newtons, with y upwards; sc = pixels per newton (one square = 1 N).
   The tips are dragged and snap to half a newton. Static figure: it is redrawn only when it changes. */
{
  const fig = $('fig-sum');
  const start = () => [{ x: 4, y: 2 }, { x: -1, y: 4 }, { x: -1, y: -3 }];
  let F = start(), sc = 30, cx = 0, cy = 0, sel = -1, chain = false, S;
  // tip: screen position of the tip of force f; hit: index of the tip under the pointer (or -1)
  const tip = f => ({ x: cx + f.x * sc, y: cy - f.y * sc });
  const hit = p => { let best = -1, bd = 24; F.forEach((f, i) => { const t = tip(f), d = Math.hypot(t.x - p.x, t.y - p.y); if (d < bd) { bd = d; best = i; } }); return best; };
  // usual scale for the figure size
  const baseScale = S => Math.max(20, Math.min(36, Math.min(S.W, S.H) / 11));
  // choose the scale: the usual one, or a smaller one if something would not fit: the forces, the resultant and,
  // with the tip-to-tail method, the points where the arrows of the chain meet (34 px are left at the edges for the labels).
  // Not called while dragging: the figure would change scale under the pointer
  function fit() {
    const { W, H } = S;
    const F12 = { x: F[0].x + F[1].x, y: F[0].y + F[1].y }, R = { x: F12.x + F[2].x, y: F12.y + F[2].y };
    sc = baseScale(S);
    for (const f of chain ? [...F, R, F12] : [...F, R]) sc = Math.min(sc, (W / 2 - 34) / Math.abs(f.x), (H / 2 - 34) / Math.abs(f.y));
  }
  S = Lab.create(fig, {
    resize(S) { cx = S.W / 2; cy = S.H / 2; fit(); },
    hover(S, p) { return hit(p) >= 0; },
    down(S, p) { sel = hit(p); return sel >= 0 ? true : false; },
    move(S, p) {
      if (sel < 0) return; // a second finger touched the figure away from the tips
      // largest components: what fits at the usual scale (otherwise the forces could grow at every change of scale),
      // or the present value if it is larger, as F3 may be after balancing
      const b = baseScale(S), f = F[sel];
      const lim = { x: Math.max((S.W / 2 - 14) / b, Math.abs(f.x)), y: Math.max((S.H / 2 - 14) / b, Math.abs(f.y)) };
      const x = Math.max(-lim.x, Math.min(lim.x, (p.x - cx) / sc)), y = Math.max(-lim.y, Math.min(lim.y, (cy - p.y) / sc));
      F[sel] = { x: Math.round(x * 2) / 2, y: Math.round(y * 2) / 2 };
    },
    up() { sel = -1; fit(); },
    draw(S, c) {
      grid(c, S.W, S.H, sc, C.grid, cx, cy);
      const R = F.reduce((s, f) => ({ x: s.x + f.x, y: s.y + f.y }), { x: 0, y: 0 });
      // box: designed for 34.5 px per newton (usual scale on wide screens) and resized with the grid, so it always covers the same squares
      const k = sc / 34.5;
      c.save(); c.translate(cx, cy); c.scale(k, k);
      c.fillStyle = 'rgba(0,0,0,.15)'; rrect(c, -19, -15, 42, 38, 5); c.fill();
      c.fillStyle = C.obj; rrect(c, -21, -19, 42, 38, 5); c.fill();
      c.fillStyle = alpha(C.objhi, 0.5); c.fillRect(-17, -16, 34, 4);
      c.restore();
      if (chain) {
        let px = cx, py = cy;
        F.forEach((f, i) => { const nx = px + f.x * sc, ny = py - f.y * sc; arrow(c, px, py, nx, ny, alpha(C.F, 0.5), { width: 2.5, dash: [6, 5] }); px = nx; py = ny; });
      }
      F.forEach((f, i) => {
        const t = tip(f);
        arrow(c, cx, cy, t.x, t.y, alpha(C.F, 0.6), { width: 3, label: ['F', String(i + 1)], ldist: 24 });
        c.strokeStyle = C.F; c.lineWidth = 2; c.fillStyle = C.paper;
        c.beginPath(); c.arc(t.x, t.y, sel === i ? 9 : 7, 0, Math.PI * 2); c.fill(); c.stroke();
      });
      if (Math.hypot(R.x, R.y) > 0.05) arrow(c, cx, cy, cx + R.x * sc, cy - R.y * sc, C.F, { width: 6, label: ['R'], ldist: 20 });
      else text(c, 'risultante nulla', cx, cy + 23 * k + 17, { align: 'center', color: C.F, font: UIF });
    }
  });
  $('c-tip-to-tail').addEventListener('change', e => { chain = e.target.checked; fit(); S.render(); });
  $('b-sum-reset').addEventListener('click', () => { F = start(); fit(); S.render(); });
  // Clickable words in the text below the figure: F3 = −(F1 + F2), so that the resultant is zero
  $('b-balance').addEventListener('click', () => {
    F[2] = { x: -(F[0].x + F[1].x), y: -(F[0].y + F[1].y) };
    fit(); S.render();
    reveal(fig);
  });
}

/* ---------- 2b. Aristotle's everyday experience: pushing a crate ----------
   While «Spingi» is held down a person pushes a crate at constant velocity; when it is released the crate stops almost at once.
   «Dai uno spintone» gives it a shove: the crate leaves their hands, slides a short way and stops. It looks as if motion
   needed a force; friction is deliberately neither drawn nor mentioned here, because the text introduces it right after the figure.
   A second person watches from the right, stepping back to make room for the crate; once the visitor has tried both the push and
   the shove, each time the crate has stopped a thought cloud above their head says what the experience suggests.
   Model: crate of mass M on a floor with kinetic friction μ·M·g, so M·a = F − μ·M·g while it moves.
   - Steady push: F = μ·M·g (a little more during the first instants, to get it moving).
   - Shove: constant force F (slider) while the hands stay on the crate, over the distance REACH; then F = 0. By the work-energy
     theorem the crate then slides by REACH·(F / (μ·M·g) − 1).
   st.x = left side of the crate (m), where the hands are; st.hip = abscissa of the person's hip (m).
   Phases (st.ph): 'idle' (waiting for a command), 'approach' (walking up to the crate), 'grip' (placing hands and feet to push),
   'push', 'release' (hands still on the crate, which stops), 'windUp' (bending the elbows), 'shove', 'slide'. */
{
  const M = 20, MU = 0.4, G = 9.8, DEC = MU * G;    // mass (kg), friction coefficient, g (m/s²), braking deceleration (m/s²)
  const V = 0.8, ACC = 2, REACH = 0.35;             // pushing speed (m/s), initial acceleration (m/s²), distance covered by the shove (m)
  const SIDE = 1, HP = 1.7;                         // side of the crate, height of the person (m)
  const WALK = 1.4, STEP = 4.5;                     // walking speed (m/s), step phase per metre walked (rad/m)
  const PALM = 0.044 * HP;                          // from the wrist to the palm (m)
  const LEFT = -1.35;                               // abscissa of the left edge of the figure at the start (m)
  const LOOK = { head: 'curly', torso: 'turtleneck', shirt: 'paint', skin: '#a66a4a', shoe: 'tennis' };
  const WATCHER = { head: 'long', torso: 'hoodie', shirt: 'fabric', skin: '#e8c4a0', dir: -1 };
  const WATCHER_H = 1.62, BACK = 1.6;               // height of the watcher (m) and their top speed when stepping back (m/s)
  const THOUGHT = 'Sembra che per tenere la cassa in movimento serva una forza continua';
  const handX = People.hand(HP, { pose: 'pushing' }).x;   // from the hip to the palms while pushing (m)

  /* A "stance" is {xh, J}: abscissa of the hip (m) and joints of the person (People.joints, in fractions of the height).
     front = index of the front foot (0 = nearer the viewer). */
  const stepping = (pose, xh, phase) => ({ xh, J: People.joints({ pose, ph: phase }) });
  const frontOf = s => s.J.feet[0].x > s.J.feet[1].x ? 0 : 1;
  const strideStart = front => front ? 1.5 * Math.PI : 0.5 * Math.PI;   // step phase with that foot forward and on the ground
  /* Stance with both feet on the ground. foot = abscissa of the front ankle (m); the back one is 0.35 m behind it.
     hip = distance of the hip from the front ankle (m), height = height of the hip (m), heel = how much the back heel is raised (m),
     wrist = wrist {x, y} (m, x absolute), or null if the arms hang down. */
  function planted(foot, front, { hip, height, lean, heel = 0, wrist = null }) {
    const xh = foot + hip, up = 18 / 430 * HP;      // up = height of the ankle when the shoe is flat
    const w = wrist ? { x: wrist.x - xh, y: wrist.y } : { x: 0.06, y: height - 0.07 };
    const f = v => v / HP;
    const feet = [{ x: f(-hip), y: f(up), tilt: 0 }, { x: f(-hip - 0.35), y: f(up + heel), tilt: -heel * 5 }];
    if (front) feet.reverse();
    const hand = { x: f(w.x), y: f(w.y) };
    return { xh, J: { lean, hip: f(height), palm: wrist ? 1 : 0, feet, hands: [hand, hand] } };
  }
  const upright = (foot, front) => planted(foot, front, { hip: -0.17, height: 0.86, lean: 0 });
  // shove: k = 0 elbows bent and weight back, k = 1 arms stretched and body forward; the hands always stay on the crate
  const shoving = k => planted(st.foot, st.front, {
    hip: -0.02 + 0.1 * k, height: 0.8, lean: 0.12 + 0.26 * k, heel: 0.07 * k, wrist: { x: st.x - PALM, y: 0.85 }
  });
  // upright stance reached from s without moving the foot that s rests on: the other foot lands ahead of it or behind it
  function straightened(s) {
    const [a, b] = s.J.feet, down = a.y < b.y ? 0 : 1, front = frontOf(s);
    const x = s.xh + s.J.feet[down].x * HP;
    return upright(front === down ? x : x + 0.35, front);
  }
  const ease = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
  // from stance A to stance B (t from 0 to 1); a foot that has to move is lifted a little, first one foot and then the other
  function between(A, B, t) {
    const k = ease(t), xh = A.xh + (B.xh - A.xh) * k, J = People.mixJoints(A.J, B.J, k), front = frontOf(B);
    J.feet = J.feet.map((foot, i) => {
      const q = ease(i === front ? t * 2 : t * 2 - 1), a = A.J.feet[i], b = B.J.feet[i];
      const xa = A.xh / HP + a.x, xb = B.xh / HP + b.x;               // absolute positions, so a foot at rest does not slide
      const lift = Math.min(0.03, Math.abs(xb - xa) * 0.3) * 4 * q * (1 - q);
      return { x: xa + (xb - xa) * q - xh / HP, y: a.y + (b.y - a.y) * q + lift, tilt: a.tilt + (b.tilt - a.tilt) * q };
    });
    return { xh, J };
  }

  const force = Lab.range('r-shove', v => num(v, 0) + ' N (' + (v < 210 ? 'debole' : v < 290 ? 'medio' : 'forte') + ')');
  const ro = $('ro-aristotle');
  let held = false;                                 // «Spingi» is being held down
  let st;
  /* from, to: stances the person is moving between, in dur seconds; x0 = where the crate was when the current shove or slide began;
     want = a shove has been asked for; msg = what the readout says.
     Watcher: wx = abscissa (m; null = at their usual place), wphase = step phase, wgait = how much they are walking (0 = still, 1 = full step);
     rest = time since the crate stopped (s), null if it has not moved yet;
     pushed, shoved = what the visitor has already tried. */
  function reset() {
    const s = stepping('pushing', -handX, strideStart(0));
    st = { ph: 'idle', t: 0, x: 0, v: 0, F: 0, hip: -handX, phase: strideStart(0), foot: 0, front: 0, from: s, to: s, dur: 1, x0: 0,
           want: false, msg: 'La cassa è ferma.', wx: null, wphase: 0, wgait: 0, rest: null,
           pushed: false, shoved: false };
  }
  reset();
  const enter = ph => { st.ph = ph; st.t = 0; };
  const moveTo = (ph, to, dur) => { st.from = person(); st.to = to; st.dur = dur; enter(ph); };

  // the person now
  function person() {
    if (st.ph === 'push' || st.ph === 'release') return stepping('pushing', st.hip, st.phase);
    if (st.ph === 'approach') {                     // the first steps start from the previous stance
      const s = stepping('walking', st.hip, st.phase), k = ease(st.t / 0.25);
      return { xh: st.hip, J: People.mixJoints(st.from.J, s.J, k) };
    }
    if (st.ph === 'shove') return shoving((st.x - st.x0) / REACH);
    return between(st.from, st.to, st.t / st.dur);
  }
  // starts the push or the shove that has been asked for: if the crate is far away the person first walks up to it
  function obey() {
    const s = person();
    if (st.x - s.xh > 1) {
      st.phase = strideStart(frontOf(s)); st.hip = s.xh; st.from = s; enter('approach');
    } else if (st.want) {
      st.front = frontOf(s); st.foot = st.x - 0.33;
      moveTo('windUp', shoving(0), 0.5);
    } else {
      st.phase = strideStart(frontOf(s));
      moveTo('grip', stepping('pushing', st.x - handX, st.phase), 0.3);
    }
  }
  // crate sliding on its own: exact braking, stopping at v = 0
  function brake(dt) {
    const t = Math.min(dt, st.v / DEC);
    st.x += st.v * t - DEC * t * t / 2;
    st.v = t < dt ? 0 : st.v - DEC * t;
  }
  // the hands stay on the crate and the legs follow it
  function follow() { const d = st.x - handX - st.hip; st.hip += d; st.phase += STEP * d; }

  function advance(dt) {
    st.t += dt;
    if (st.ph === 'idle') {
      if (held || st.want) obey();
    } else if (st.ph === 'approach') {
      if (!held && !st.want) { moveTo('idle', straightened(person()), 0.45); return; }
      const d = Math.min(WALK * ease(st.t / 0.25) * dt, st.x - 0.7 - st.hip);   // up to 0.7 m from the crate
      st.hip += d; st.phase += STEP * d;
      if (st.x - st.hip < 0.701) obey();
    } else if (st.ph === 'grip') {
      if (st.t >= st.dur) { st.hip = st.x - handX; enter(held ? 'push' : 'release'); }
    } else if (st.ph === 'push') {
      if (!held) { st.F = 0; st.msg = 'La persona smette di spingere: la cassa si ferma.'; enter('release'); return; }
      const a = st.v < V ? ACC : 0;
      st.F = M * (DEC + a);
      st.v = Math.min(V, st.v + a * dt);
      st.x += st.v * dt;
      follow();
      st.msg = 'La persona spinge: la cassa si muove a velocità costante.';
    } else if (st.ph === 'release') {
      brake(dt); follow();
      if (held) enter('push');
      else if (st.v === 0 && st.want) obey();
      else if (st.t > 0.4) moveTo('idle', straightened(person()), 0.6);
    } else if (st.ph === 'windUp') {
      if (st.t >= st.dur + 0.1) { st.x0 = st.x; st.F = force(); st.want = false; st.msg = 'La persona dà uno spintone alla cassa.'; enter('shove'); }
    } else if (st.ph === 'shove') {
      // uniformly accelerated from rest: v² = 2·a·(distance), so the speed at release is right at any frame rate
      const a = st.F / M - DEC;
      st.x = Math.min(st.x0 + REACH, st.x0 + a * st.t * st.t / 2);
      st.v = Math.sqrt(2 * a * (st.x - st.x0));
      if (st.x >= st.x0 + REACH) {
        st.F = 0; st.x0 = st.x;
        st.msg = 'Nessuno la spinge più: la cassa scivola ancora un po\'…';
        moveTo('slide', upright(st.foot, st.front), 0.8);
      }
    } else if (st.ph === 'slide') {
      brake(dt);
      if (st.v === 0) st.msg = 'Dopo lo spintone la cassa è scivolata per ' + num(st.x - st.x0, 1) + ' m, poi si è fermata.';
      if (st.v === 0 && st.t >= st.dur) st.ph = 'idle';   // same stances as before, already completed
    }
  }
  // width of the figure in metres and abscissa of its left edge: the camera follows the crate once it is past 44% of the width
  let width = 7.2;
  const camera = () => Math.max(LEFT, st.x - 0.44 * width);
  // the watcher steps back, still facing the crate, to stay near the right edge; they stand still while the crate slides or rests
  function watch(dt) {
    const place = camera() + width - 0.6;
    if (st.wx === null) st.wx = place;
    const free = st.ph !== 'idle' && st.ph !== 'shove' && st.ph !== 'slide';
    const d = free ? Math.max(0, Math.min(BACK * dt, place - st.wx)) : 0;
    st.wx += d; st.wphase -= STEP * d;              // the phase runs backwards, like their steps
    const gait = dt > 0 ? Math.min(1, d / dt / 0.6) : 0;
    st.wgait += (gait - st.wgait) * Math.min(1, dt * 8);
    if (st.v > 0) st.rest = 0;
    else if (st.rest !== null) st.rest += dt;
    if (st.ph === 'push') { st.rest = 0; st.pushed = true; }
    if (st.ph === 'shove' || st.ph === 'slide') st.shoved = true;
    if (st.ph === 'shove') st.rest = 0;
  }
  // thought cloud with its bottom at y, centred on x as far as the figure (W wide) allows; (hx, hy) = top of the thinker's head
  function cloud(c, W, x, y, hx, hy) {
    const LH = 17, lines = [''];
    c.font = UIF;
    for (const word of THOUGHT.split(' ')) {        // wrap the text at 175 px
      const last = lines[lines.length - 1], longer = last ? last + ' ' + word : word;
      if (last && c.measureText(longer).width > 175) lines.push(word); else lines[lines.length - 1] = longer;
    }
    // ellipse around the text: semi-axes A and B; the puffs are centred on its edge, so the cloud is R wider on every side
    const R = 14, A = Math.max(...lines.map(l => c.measureText(l).width)) / 2 + 18, B = lines.length * LH / 2 + 8;
    const x0 = Math.min(x, W - A - R - 4), y0 = y - R - B;           // centre
    // puffs about 25 px apart along the edge, alternately larger and smaller, plus two small ones leading to the head
    const DA = 0.01, piece = a => DA * Math.hypot(A * Math.sin(a), B * Math.cos(a));   // length of a small piece of edge at angle a
    let edge = 0;
    for (let a = 0; a < 2 * Math.PI; a += DA) edge += piece(a);
    const n = 2 * Math.round(edge / 50), puffs = [];
    for (let a = 0, run = 0; puffs.length < n; a += DA) {
      if (run >= puffs.length * edge / n) puffs.push([x0 + A * Math.cos(a), y0 + B * Math.sin(a), puffs.length % 2 ? R - 2 : R]);
      run += piece(a);
    }
    puffs.push([hx - 2, hy - 14, 4.5], [hx + 2, hy - 5, 2.5]);
    // the same shape twice, first slightly larger: what is left visible of the first is the outline
    for (const [colour, extra] of [[C.muted, 1.5], [C.bg, 0]]) {
      c.fillStyle = colour; c.beginPath(); c.ellipse(x0, y0, A, B, 0, 0, Math.PI * 2);
      for (const [px, py, r] of puffs) { c.moveTo(px + r + extra, py); c.arc(px, py, r + extra, 0, Math.PI * 2); }
      c.fill();
    }
    lines.forEach((l, i) => text(c, l, x0, y0 + LH * (i + 0.5 - lines.length / 2), { align: 'center', halo: C.bg }));
  }
  const report = () => { if (ro.textContent !== st.msg) ro.textContent = st.msg; };
  const sim = Lab.create($('fig-aristotle'), {
    resize(S) { width = Math.max(6.5, Math.min(7.2, S.W / 58)); st.wx = null; },   // 6.5 m leave room for the longest slide before the watcher
    step(S, dt) { advance(dt); watch(dt); report(); },
    draw(S, c) {
      const { W, H } = S;
      const ppm = W / width, cam = camera();            // ppm = pixels per metre
      const X = x => (x - cam) * ppm, gy = H - 34;
      c.fillStyle = alpha(C.obj, 0.1); c.fillRect(0, gy, W, H - gy);
      c.strokeStyle = C.obj; c.lineWidth = 2; c.beginPath(); c.moveTo(0, gy); c.lineTo(W, gy); c.stroke();
      for (let m = Math.max(0, Math.ceil(cam - 1)); X(m) < W + 20; m++) {   // a mark every metre
        c.strokeStyle = C.muted; c.lineWidth = 1; c.beginPath(); c.moveTo(X(m), gy); c.lineTo(X(m), gy + 8); c.stroke();
        text(c, m + ' m', X(m), gy + 21, { align: 'center', color: C.muted });
      }
      const side = SIDE * ppm, bx = X(st.x), p = person();
      Drawings.crate(c, bx + side / 2, gy, side, side);
      People.draw(c, X(p.xh), gy, HP * ppm, { ...LOOK, pose: p.J });
      const wx = X(st.wx === null ? cam + width - 0.6 : st.wx), wh = WATCHER_H * ppm;
      const still = People.joints({ pose: 'standing' }), walking = People.joints({ pose: 'walking', ph: st.wphase });
      People.draw(c, wx, gy, wh, { ...WATCHER, pose: People.mixJoints(still, walking, st.wgait) });
      if (st.pushed && st.shoved && st.rest > 0.4) { // shortly after the crate has stopped, the cloud grows out of the head
        const k = ease((st.rest - 0.4) / 0.3), hy = gy - wh;
        c.save(); c.translate(wx, hy); c.scale(k, k); c.translate(-wx, -hy);
        cloud(c, W, wx, hy - 21, wx, hy);
        c.restore();
      }
      // force: from the hands into the crate (0.0045 m per newton); velocity: above the crate (0.5 m per m/s)
      if (st.F > 0) { const y = gy - 0.68 * ppm; arrow(c, bx + 3, y, bx + 3 + st.F * 0.0045 * ppm, y, C.F, { width: 4, label: ['F'] }); }
      if (st.v > 0) { const y = gy - side - 16, x = bx + side / 2; arrow(c, x, y, x + st.v * 0.5 * ppm, y, C.v, { width: 4, label: ['v'] }); }
    }
  });
  report();
  // «Spingi» works while it is held down, with the pointer or with the space bar or Enter
  const push = $('b-push-hold');
  const hold = on => { held = on; push.classList.toggle('held', on); };
  push.addEventListener('pointerdown', e => {
    if (e.button) return;
    try { push.setPointerCapture(e.pointerId); } catch (err) {}
    hold(true);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) push.addEventListener(type, () => hold(false));
  push.addEventListener('contextmenu', e => e.preventDefault());      // a long press on a touch screen would open a menu
  const isKey = e => e.key === ' ' || e.key === 'Enter';
  push.addEventListener('keydown', e => { if (isKey(e)) { e.preventDefault(); hold(true); } });
  push.addEventListener('keyup', e => { if (isKey(e)) { e.preventDefault(); hold(false); } });
  window.addEventListener('blur', () => hold(false));
  $('b-shove').addEventListener('click', () => { if (st.ph !== 'windUp' && st.ph !== 'shove') st.want = true; });
  $('b-aristotle-reset').addEventListener('click', () => { reset(); report(); sim.render(); });
}

/* ---------- 3. Block slowed down by friction ----------
   Block launched at v0 on a horizontal plane. Kinetic friction: F = μ·m·g, hence deceleration a = μ·g
   (independent of mass). With μ = 0 the block keeps going at constant velocity: the law of inertia.
   The camera follows the block; the silhouettes ("ghosts") are positions every 0.25 s, as in a stroboscopic photo. */
{
  const g = 9.8, v0 = 4, L = 0.7; // g (m/s²), launch speed (m/s), block length (m)
  let st = { x: 0, v: v0, t: 0, ghosts: [0], gT: 0, done: false };
  const surf = m => m === 0 ? 'nessun attrito' : m < 0.05 ? 'ghiaccio' : m < 0.15 ? 'molto liscia' : m < 0.3 ? 'liscia' : 'ruvida';
  const mu = Lab.range('r-mu', v => num(v, 2) + ' (' + surf(v) + ')');
  const ro = $('ro-friction');
  let roT = 1;
  const launch = () => { st = { x: 0, v: v0, t: 0, ghosts: [0], gT: 0, done: false }; };
  Lab.create($('fig-friction'), {
    step(S, dt) {
      if (!st.done) {
        const dec = mu() * g;
        // if the block would stop during this step, use the exact braking time v/a and distance v²/(2a) so as not to overshoot zero
        if (dec > 0 && st.v - dec * dt <= 0) { st.t += st.v / dec; st.x += st.v * st.v / (2 * dec); st.v = 0; st.done = true; }
        // x += v·dt + a·dt²/2 with the already updated v = exact uniformly decelerated motion, at any frame rate
        else { st.t += dt; st.v -= dec * dt; st.x += st.v * dt + dec * dt * dt / 2; }
        st.gT += dt;
        if (st.gT >= 0.25) { st.gT -= 0.25; st.ghosts.push(st.x); if (st.ghosts.length > 400) st.ghosts.shift(); }
        if (st.x > 5000) st.done = true;
      }
      roT += dt;
      if (roT > 0.1) {
        roT = 0;
        let s = 'Tempo ' + num(st.t, 1) + ' s · spazio ' + num(st.x, 2) + ' m · velocità ' + num(st.v, 2) + ' m/s';
        if (st.done && st.v === 0) s += ' · si è fermato dopo ' + num(st.x, 2) + ' m';
        else if (mu() === 0 && st.t > 1.5) s += ' · senza attrito non si fermerà più';
        ro.textContent = s;
      }
    },
    draw(S, c) {
      const { W, H } = S;
      // ppm = pixels per metre (about 9 m visible), vw = visible metres, cam = abscissa (m) of the left edge
      const ppm = Math.max(36, Math.min(110, W / 9)), vw = W / ppm;
      const cam = Math.max(0, st.x - vw * 0.5) - 0.4;
      const X = x => (x - cam) * ppm, gy = H * 0.68;
      // floor
      c.fillStyle = alpha(C.obj, 0.1); c.fillRect(0, gy, W, H - gy);
      c.strokeStyle = C.obj; c.lineWidth = 2; c.beginPath(); c.moveTo(0, gy); c.lineTo(W, gy); c.stroke();
      const every = ppm < 55 ? 2 : 1;
      for (let m = Math.ceil(cam / every) * every; m < cam + vw + 1; m += every) {
        const x = X(m);
        c.strokeStyle = C.muted; c.lineWidth = 1; c.beginPath(); c.moveTo(x, gy); c.lineTo(x, gy + 10); c.stroke();
        text(c, m + ' m', x, gy + 24, { align: 'center', color: C.muted, halo: C.paper, font: UIF });
      }
      const bh = Math.max(28, 0.5 * ppm), bw = L * ppm;
      for (const gx of st.ghosts) { c.strokeStyle = alpha(C.obj, 0.3); c.lineWidth = 1.5; rrect(c, X(gx), gy - bh, bw, bh, 4); c.stroke(); }
      const bx = X(st.x);
      Drawings.crate(c, bx + bw / 2, gy, bw, bh);                    // the block is a wooden crate
      if (st.v > 0) {
        arrow(c, bx + bw / 2, gy - bh - 16, bx + bw / 2 + st.v * 28, gy - bh - 16, C.v, { width: 4, label: ['v'] });
        const f = mu() * g;
        if (f > 0) arrow(c, bx + bw / 2, gy - 6, bx + bw / 2 - f * 14, gy - 6, C.F, { width: 4, label: ['F', 'att'], ldist: 22 });
      }
    }
  });
  $('b-throw').addEventListener('click', launch);
  // Clickable words in the text below the figure (button.try with data-mu): they set the slider to the given value,
  // notify Lab.range with an 'input' event (so the label updates) and launch the crate.
  document.querySelectorAll('button.try[data-mu]').forEach(b => b.addEventListener('click', () => {
    const r = $('r-mu');
    r.value = b.dataset.mu;
    r.dispatchEvent(new Event('input'));
    launch();
    reveal($('fig-friction'));
  }));
}

/* ---------- 4. Galileo's two inclined planes ----------
   Frictionless sphere on two planes: the first tilted at 45°, the second with adjustable slope th,
   joined by a circular arc of radius R tangent to both, so the path has no corner.
   What is tracked is the centre of the sphere: it starts h0 = 1 m above its lowest point.
   A single coordinate s along the path is used: s = 0 at the lowest point, s < 0 towards the first plane, s > 0 towards the second.
   Acceleration along the path: a = −g·sin(φ), where φ is the slope at point s (negative going down, positive going up).
   By energy the sphere always climbs back to h0; with th = 0 it never climbs and goes on forever.
   (Simplified model: a sliding point mass, the rotation of the sphere is neglected.) */
{
  const g = 9.8, h0 = 1, t1 = Math.PI / 4, R = 0.5;
  const TOP = 0.15; // how far the planes extend above the starting height (m)
  // climb(t, y): path length from the lowest point up to height y, along the arc and then a plane of slope t
  const climb = (t, y) => R * t + (y - R * (1 - Math.cos(t))) / Math.sin(t);
  const s0 = -climb(t1, h0);
  let st, th = Math.PI / 6;
  const reset = () => { st = { s: s0, v: 0, maxY: 0, out: 0 }; };
  reset();
  const deg = Lab.range('r-th', v => v + '°', reset);
  const ro = $('ro-galileo');
  // slope(s): angle of the path at point s; on the arc it grows steadily from −t1 to th
  const slope = s => Math.min(Math.max(s / R, -t1), th);
  // pos(s): position (x, y in m) of the centre of the sphere and slope f of the path at point s
  const pos = s => {
    const f = slope(s), d = s - R * f; // d: stretch already covered on the straight plane (0 on the arc)
    return { x: R * Math.sin(f) + d * Math.cos(f), y: R * (1 - Math.cos(f)) + d * Math.sin(f), f };
  };
  // Fixed framing, the same for every slope: about 7.4 m wide, so from about 10° up the whole climb is visible.
  // On narrow screens the scale does not go below 58 px/m and the visible stretch is shorter.
  // (ox, oy) is the lowest point of the centre of the sphere, r the radius of the sphere (px)
  const layout = S => {
    const ppm = Math.max(S.W / 7.4, 58), r = ppm < 80 ? 9 : 11;
    const ox = 14 + r - pos(-climb(t1, h0 + TOP)).x * ppm;
    return { ppm, r, ox, oy: S.H - 36 - r, xmax: (S.W - ox) / ppm };
  };
  function report() {
    ro.textContent = deg() === 0
      ? 'Piano orizzontale: la sfera non può più risalire a 1 m, quindi non si ferma mai e prosegue a velocità costante.'
      : 'Per tornare a 1 m di altezza la sfera percorre ' + num(climb(th, h0), 2) + ' m dal punto più basso. Altezza massima raggiunta: ' + num(st.maxY, 2) + ' m.';
  }
  let roT = 1;
  Lab.create($('fig-galileo'), {
    step(S, dt) {
      th = deg() * Math.PI / 180;
      // 20 substeps per frame: the integration stays accurate and the sphere returns to the right height
      const n = 20, h = dt / n;
      for (let i = 0; i < n; i++) {
        st.v -= g * Math.sin(slope(st.s)) * h; st.s += st.v * h;
        if (st.s < s0) { st.s = s0; st.v = 0; }
      }
      if (st.s > 0) st.maxY = Math.max(st.maxY, pos(st.s).y);
      // on the horizontal plane the sphere never comes back: start again shortly after it leaves the frame
      if (th === 0 && pos(st.s).x > layout(S).xmax + 0.5) { st.out += dt; if (st.out > 0.8) reset(); }
      roT += dt; if (roT > 0.2) { roT = 0; report(); }
    },
    draw(S, c) {
      const { W, H } = S;
      const { ppm, r, ox, oy, xmax } = layout(S);
      const P = (x, y) => [ox + x * ppm, oy - y * ppm];
      // point of the surface under the sphere: one radius away from its centre, perpendicular to the path
      const under = s => { const p = pos(s), [x, y] = P(p.x, p.y); return [x + Math.sin(p.f) * r, y + Math.cos(p.f) * r]; };
      const floor = oy + r;
      // ground
      c.fillStyle = alpha(C.obj, 0.1); c.fillRect(0, floor, W, H - floor);
      c.strokeStyle = C.obj; c.lineWidth = 2; c.beginPath(); c.moveTo(0, floor); c.lineTo(W, floor); c.stroke();
      // starting height
      const [, hy] = P(0, h0);
      c.save(); c.setLineDash([6, 6]); c.strokeStyle = C.muted; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, hy); c.lineTo(W, hy); c.stroke(); c.restore();
      // surface: first plane, arc, second plane (up to its top or just past the edge of the figure)
      const sEdge = R * th + (xmax + 0.5) / Math.cos(th);
      const left = under(-climb(t1, h0 + TOP));
      const right = under(th > 0 ? Math.min(climb(th, h0 + TOP), sEdge) : sEdge);
      const surface = () => {
        c.beginPath(); c.moveTo(...left);
        c.arc(ox, oy - R * ppm, R * ppm + r, Math.PI / 2 + t1, Math.PI / 2 - th, true);
        c.lineTo(...right);
      };
      surface(); c.lineTo(right[0], floor); c.lineTo(left[0], floor); c.closePath();
      c.fillStyle = alpha(C.obj, 0.22); c.fill();
      surface(); c.strokeStyle = C.obj; c.lineWidth = 3; c.lineJoin = 'round'; c.stroke();
      // label between the two planes, where the line is free at every slope (shorter on narrow screens)
      text(c, ppm < 80 ? 'partenza: 1 m' : 'altezza di partenza: 1 m', P(pos(s0).x, 0)[0] + r + 8, hy - 12, { color: C.muted, font: UIF });
      // maximum height reached by the centre of the sphere
      if (th > 0 && st.maxY > 0.02) {
        const top = pos(climb(th, Math.max(st.maxY, R * (1 - Math.cos(th)))));
        const [mx, my] = P(top.x, st.maxY);
        c.fillStyle = C.v; c.beginPath(); c.arc(mx, my, 4, 0, Math.PI * 2); c.fill();
      }
      // sphere
      const p = pos(st.s), [bx, by] = P(p.x, p.y);
      c.fillStyle = 'rgba(0,0,0,.15)'; c.beginPath(); c.ellipse(bx + 2, by + 3, r, r * 0.9, 0, 0, Math.PI * 2); c.fill();
      Drawings.ball(c, bx, by, r, st.s * 1.2);                    // the ball spins as it moves (only for the eye)
      const k = st.v * 0.2 * ppm;                                 // length of the velocity arrow (px)
      if (Math.abs(st.v) > 0.05) arrow(c, bx, by, bx + Math.cos(p.f) * k, by - Math.sin(p.f) * k, C.v, { width: 3.5, label: ['v'] });
      // on the gentlest slopes the sphere leaves the frame for a while: say how far it is
      if (bx > W + r) text(c, 'sfera a ' + num(st.s, 1) + ' m →', W - 10, hy - 12, { align: 'right', color: C.muted, font: UIF });
    }
  });
  $('b-galileo').addEventListener('click', reset);
}

/* ---------- 5. The accelerating train: inertial and non-inertial frames ----------
   The coach accelerates with A = 1 m/s² for Tacc seconds; the ball on the floor feels no horizontal force,
   so relative to the ground it stays still until it touches the rear wall (then it is dragged along with the coach).
   The same scene is drawn from two observers: the velocities and accelerations shown are RELATIVE
   to the observer (v − v_observer, a − a_observer). From the train the ball accelerates with no force: non-inertial frame. */
{
  const A = 1, Lc = 6, rb = 0.3, Tacc = 5, Tend = 9; // acceleration (m/s²), coach length (m), ball radius (m), duration of the acceleration and of the simulation (s)
  const sp = 0.15;                                     // thickness of the coach walls (m): the ball stops against the inner face
  let st = { t: 0, run: false, xc: 0, vc: 0, xb: 3, vb: 0, stuck: false };
  let view = 0; // 0 = observer on the platform, 1 = observer on the train
  const ro = $('ro-train');
  const reset = () => { st = { t: 0, run: true, xc: 0, vc: 0, xb: 3, vb: 0, stuck: false }; };
  function report() {
    let s;
    if (!st.run && st.t === 0) s = view === 0 ? 'Premi «Parti». Guardi dalla banchina: un sistema di riferimento inerziale.' : 'Premi «Parti». Guardi dal treno: un sistema che accelera.';
    else if (st.stuck && st.t >= Tacc) s = 'Il treno ora viaggia a velocità costante: la pallina si muove insieme al treno, e la parete non la spinge più.';
    else if (st.stuck) s = 'La pallina ha toccato la parete posteriore: adesso la parete la spinge in avanti, e si muove insieme al treno.';
    else if (view === 0) s = 'Dalla banchina: sulla pallina non agisce nessuna forza orizzontale, e infatti resta ferma. Il primo principio funziona.';
    else s = 'Dal treno: la pallina accelera all\'indietro, ma nessuna forza la spinge. Il primo principio qui non funziona.';
    ro.textContent = s;
  }
  report();
  const S = Lab.create($('fig-train'), {
    step(S, dt) {
      if (st.run) {
        st.t += dt;
        const a = st.t < Tacc ? A : 0;
        st.vc += a * dt; st.xc += st.vc * dt;
        // contact with the inner face of the rear wall (at st.xc + sp): from here on the ball moves together with the coach
        if (!st.stuck && st.xb - rb <= st.xc + sp) st.stuck = true;
        if (st.stuck) { st.xb = st.xc + sp + rb; st.vb = st.vc; }
        if (st.t > Tend) st.run = false;
        report();
      }
    },
    draw(S, c) {
      const { W, H } = S;
      const ppm = Math.max(14, W / 20), vw = W / ppm;
      const accC = st.run && st.t < Tacc ? A : 0;
      // from the platform the camera is still; from the train it is centred on the coach and moves with it
      const cam = view === 0 ? -1 : st.xc - (vw - Lc) / 2;
      const vcam = view === 0 ? 0 : st.vc, acam = view === 0 ? 0 : accC;
      const X = x => (x - cam) * ppm, gy = H - 44;
      // platform and poles
      c.fillStyle = alpha(C.obj, 0.1); c.fillRect(0, gy, W, H - gy);
      c.strokeStyle = C.obj; c.lineWidth = 2; c.beginPath(); c.moveTo(0, gy); c.lineTo(W, gy); c.stroke();
      for (let m = Math.ceil(cam / 2) * 2; m < cam + vw + 2; m += 2) {
        const x = X(m);
        c.strokeStyle = alpha(C.muted, 0.6); c.lineWidth = 2; c.beginPath(); c.moveTo(x, gy); c.lineTo(x, gy - Math.min(3.4 * ppm, H * 0.5)); c.stroke();
        if (m % 4 === 0) text(c, m + ' m', x, gy + 20, { align: 'center', color: C.muted, font: UIF });
      }
      // coach
      // coach: a carriage with large windows, through which the ball on the floor is visible (fy = floor height)
      const ch = Math.min(2.6 * ppm, H * 0.42), x0 = X(st.xc), x1 = X(st.xc + Lc);
      const wr = Math.min(0.06 * (x1 - x0), 0.14 * ch);               // wheel radius, as in Drawings.carriage
      const fy = Drawings.carriage(c, x0, x1, gy, ch, st.xc * ppm / wr, sp * ppm);
      // ball: it rolls on the floor, so it turns by (displacement relative to the coach) / radius
      const br = Math.max(7, rb * ppm), bxp = X(st.xb), byp = fy - br;
      Drawings.ball(c, bxp, byp, br, (st.xb - st.xc) / rb);
      // arrows (velocity and acceleration relative to the observer)
      const vC = st.vc - vcam, vB = st.vb - vcam, aC = accC - acam, aB = (st.stuck ? accC : 0) - acam;
      const ay = gy - Math.min(0.12 * (x1 - x0), 0.28 * ch) - ch - 16;
      const cm = (x0 + x1) / 2;
      if (Math.abs(vC) > 0.02) arrow(c, cm, ay, cm + vC * 14, ay, C.v, { width: 3.5, label: ['v'] });
      if (Math.abs(aC) > 0) arrow(c, cm, ay - 24, cm + aC * 40, ay - 24, C.a, { width: 3.5, label: ['a'] });
      if (Math.abs(vB) > 0.02) arrow(c, bxp, byp - br - 10, bxp + vB * 14, byp - br - 10, C.v, { width: 3, label: ['v'] });
      if (st.run && Math.abs(aB) > 0) arrow(c, bxp, byp - br - 34, bxp + aB * 40, byp - br - 34, C.a, { width: 3, label: ['a'], lside: 0 });
      if (view === 0 && !st.stuck && st.t > 0) text(c, 'ferma', bxp, byp - br - 14, { align: 'center', color: C.muted, font: UIF });
    }
  });
  seg([$('b-obs-ground'), $('b-obs-train')], b => { view = b.id === 'b-obs-train' ? 1 : 0; report(); S.render(); });
  $('b-train').addEventListener('click', () => { reset(); $('b-train').textContent = 'Riparti'; });
}

/* ---------- 6. The cart: F = m a ----------
   Frictionless cart pulled by a constant force F for T = 4 s: acceleration a = F/m, velocity v = a·t.
   At the top the track (the camera follows the cart), at the bottom the v-t graph with a fixed 0–20 m/s scale,
   so the slopes of different runs can be compared at a glance. The last 5 runs stay in grey. */
{
  const T = 4, VMAX = 20;
  let st = { x: 0, v: 0, t: 0, run: false, ghosts: [] };
  let runs = [], cur = null, S = null; // runs: completed runs {F, m, pts: [[t, v], ...]}; cur: run in progress
  const ro = $('ro-cart');
  function report() {
    if (!getF || !getM) return;
    const F = getF(), m = getM();
    ro.innerHTML = '<b class="ca">a = F / m = ' + num(F, 1) + ' N / ' + num(m, 1) + ' kg = ' + num(F / m, 2) + ' m/s²</b>' + (st.t > 0 ? ' · velocità ' + num(st.v, 2) + ' m/s dopo ' + num(st.t, 1) + ' s' : '');
    if (S) S.render();
  }
  // the sliders call report() already during creation: report returns early until both exist
  let getF = null, getM = null;
  getF = Lab.range('r-F', v => num(v, 1) + ' N', report);
  getM = Lab.range('r-m', v => num(v, 1) + ' kg', report);
  // a sample run already in the graph, for comparison: F = 1 N, m = 1 kg
  runs.push({ F: 1, m: 1, pts: [[0, 0], [T, T]] });
  const go = () => {
    st = { x: 0, v: 0, t: 0, run: true, ghosts: [0], gT: 0 };
    cur = { F: getF(), m: getM(), pts: [[0, 0]] };
  };
  S = Lab.create($('fig-cart'), {
    step(S, dt) {
      if (!st.run) return;
      const a = getF() / getM(), h = Math.min(dt, T - st.t);
      // h does not exceed the time left to the end, so the run ends exactly at T
      st.v += a * h; st.x += st.v * h - a * h * h / 2; st.t += h; // x += v·h − a·h²/2 with the already updated v = exact uniformly accelerated motion
      st.gT += h; if (st.gT >= 0.5 - 1e-9) { st.gT -= 0.5; st.ghosts.push(st.x); }
      cur.pts.push([st.t, st.v]);
      if (st.t >= T - 1e-9) { st.run = false; runs.push(cur); if (runs.length > 5) runs.shift(); cur = null; }
      report();
    },
    draw(S, c) {
      const { W, H } = S;
      const F = getF(), m = getM(), a = F / m;
      // track (upper part)
      const th = Math.round(H * 0.4), gy = th - 30;
      const ppm = Math.max(40, Math.min(90, W / 11)), vw = W / ppm;
      const cam = Math.max(0, st.x - vw * 0.4) - 0.3;
      const X = x => (x - cam) * ppm;
      c.strokeStyle = C.obj; c.lineWidth = 2; c.beginPath(); c.moveTo(0, gy); c.lineTo(W, gy); c.stroke();
      const every = ppm < 60 ? 2 : 1;
      for (let k = Math.ceil(cam / every) * every; k < cam + vw + 1; k += every) {
        const x = X(k);
        c.strokeStyle = C.muted; c.lineWidth = 1; c.beginPath(); c.moveTo(x, gy); c.lineTo(x, gy + 8); c.stroke();
        if (k % (every * 2) === 0) text(c, k + ' m', x, gy + 20, { align: 'center', color: C.muted, font: UIF });
      }
      // lab cart: the body is taller when the mass is larger (chh in px)
      const cw = 1.2 * ppm, chh = 18 + m * 5, wr = Math.min(0.1 * cw, 12), by = gy - 1.3 * wr - chh;  // by = top of the body
      for (const gx of st.ghosts) { c.strokeStyle = alpha(C.obj, 0.3); c.lineWidth = 1.5; rrect(c, X(gx), by, cw, chh, 4); c.stroke(); }
      const bx = X(st.x);
      Drawings.cart(c, bx + cw / 2, gy, cw, chh, st.x * ppm / wr);
      text(c, num(m, 1) + ' kg', bx + cw / 2, by + chh / 2, { align: 'center', color: C.ink, halo: alpha(C.paper, 0.6), font: '700 13px "Atkinson Hyperlegible Next", system-ui, sans-serif' });
      if (F > 0) {
        arrow(c, bx + cw, by + chh / 2, bx + cw + F * 18, by + chh / 2, C.F, { width: 4, label: ['F'] });
        arrow(c, bx + cw / 2, by - 14, bx + cw / 2 + a * 14, by - 14, C.a, { width: 4, label: ['a'] });
      }
      // v-t graph (lower part)
      // graph margins (px); gx and gyy convert time (s) and velocity (m/s) to screen coordinates
      const L = 52, Rm = 18, top = th + 22, bot = H - 34;
      const gx = t => L + t / T * (W - L - Rm), gyy = v => bot - Math.min(v, VMAX) / VMAX * (bot - top);
      c.strokeStyle = C.grid; c.lineWidth = 1;
      for (let v = 0; v <= VMAX; v += 5) { c.beginPath(); c.moveTo(L, gyy(v)); c.lineTo(W - Rm, gyy(v)); c.stroke(); text(c, String(v), L - 8, gyy(v), { align: 'right', color: C.muted, font: UIF }); }
      for (let t = 0; t <= T; t++) text(c, t + ' s', gx(t), bot + 16, { align: 'center', color: C.muted, font: UIF });
      c.strokeStyle = C.muted; c.lineWidth = 1.5; c.beginPath(); c.moveTo(L, top - 6); c.lineTo(L, bot); c.lineTo(W - Rm, bot); c.stroke();
      text(c, 'velocità (m/s)', L + 6, top - 10, { color: C.muted, font: UIF });
      const line = (pts, col, w) => { c.strokeStyle = col; c.lineWidth = w; c.lineJoin = 'round'; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(gx(p[0]), gyy(p[1])) : c.moveTo(gx(p[0]), gyy(p[1]))); c.stroke(); };
      runs.forEach(r => {
        line(r.pts, alpha(C.muted, 0.7), 2);
        const e = r.pts[r.pts.length - 1];
        const lx = gx(e[0]) - 4, ly = Math.max(top + 8, gyy(e[1]) - 10);
        text(c, num(r.F, 1) + ' N, ' + num(r.m, 1) + ' kg', lx, ly, { align: 'right', color: C.muted, font: UIF });
      });
      if (cur) line(cur.pts, C.v, 3.5);
    }
  });
  report();
  $('b-cart').addEventListener('click', go);
  $('b-cart-clear').addEventListener('click', () => { runs = []; S.render(); });
}

/* ---------- 7. Free fall in vacuum and in air ----------
   Two spheres of the same size (A of 1 kg, B of adjustable mass) fall from h = 20 m.
   In vacuum: a = P/m = g for both, they arrive together.
   With air: drag D = cd·v² upwards, the same for equal spheres; so a = g − D/m,
   and the lighter sphere slows down more. Arrows: P and D at scale fs (px per N), acceleration 6 px per m/s². */
{
  const g = 9.8, h = 20, cd = 0.06; // g (m/s²), height (m), drag coefficient (kg/m)
  let air = false, st;
  const ro = $('ro-fall');
  let S = null;
  // fresh: initial state with both spheres at rest at the top; tl = landing time (null while still in flight)
  const fresh = m2 => ({ run: false, t: 0, b: [{ n: 'A', m: 1, y: h, v: 0, tl: null }, { n: 'B', m: m2, y: h, v: 0, tl: null }] });
  st = fresh(5);
  const getM2 = Lab.range('r-m2', v => num(v, 1) + ' kg', v => { if (!st.run) { st = fresh(v); report(); if (S) S.render(); } });
  function report() {
    const parts = st.b.map(b => b.n + ' (' + num(b.m, 1) + ' kg): ' + (b.tl !== null ? 'a terra dopo ' + num(b.tl, 2) + ' s' : st.run ? 'in caduta' : 'pronta'));
    ro.textContent = parts.join(' · ') + (air ? ' · con aria' : ' · nel vuoto');
  }
  report();
  S = Lab.create($('fig-fall'), {
    step(S, dt) {
      if (!st.run) return;
      const n = 10, hh = dt / n;
      for (let i = 0; i < n; i++) {
        st.t += hh;
        for (const b of st.b) {
          if (b.tl !== null) continue;
          const a = g - (air ? cd * b.v * b.v / b.m : 0);
          b.v += a * hh; b.y -= b.v * hh;
          // b.y is slightly negative: step back by b.y / b.v seconds to get the exact landing time
          if (b.y <= 0) { b.tl = st.t + b.y / b.v; b.y = 0; }
        }
      }
      if (st.b.every(b => b.tl !== null)) st.run = false;
      report();
    },
    draw(S, c) {
      const { W, H } = S;
      const top = 34, bot = H - 30, ppm = (bot - top) / h;
      c.fillStyle = alpha(C.obj, 0.1); c.fillRect(0, bot, W, H - bot);
      c.strokeStyle = C.obj; c.lineWidth = 2; c.beginPath(); c.moveTo(0, bot); c.lineTo(W, bot); c.stroke();
      for (let y = 0; y <= h; y += 5) {
        const yy = bot - y * ppm;
        c.strokeStyle = C.grid; c.lineWidth = 1; c.beginPath(); c.moveTo(44, yy); c.lineTo(W, yy); c.stroke();
        text(c, y + ' m', 36, yy, { align: 'right', color: C.muted, font: UIF });
      }
      const fs = Math.min(1.3, (H * 0.28) / 98);
      const moving = st.run || st.t > 0;
      st.b.forEach((b, i) => {
        const x = 44 + (W - 44) * (i ? 0.66 : 0.3), y = bot - b.y * ppm - 14;
        Drawings.ball(c, x, y, 14, 0, i ? 'metal' : 'paint');     // A: light ball, B: metal ball
        text(c, b.n + ' · ' + num(b.m, 1) + ' kg', x + 22, y - 2, { color: C.ink, font: UIF });
        const P = b.m * g;
        arrow(c, x, y, x, y + Math.max(6, P * fs), C.F, { width: 3.5, label: ['P'], lside: -14 });
        const D = air ? cd * b.v * b.v : 0;
        if (D > 0.3) arrow(c, x, y - 14, x, y - 14 - D * fs, alpha(C.F, 0.7), { width: 3.5 });
        if (moving && b.tl === null) {
          const a = g - D / b.m;
          arrow(c, x - 36, y - 10, x - 36, y - 10 + a * 6, C.a, { width: 3, label: ['a'], lside: 14 });
        }
      });
    }
  });
  $('c-air').addEventListener('change', e => { air = e.target.checked; st = fresh(getM2()); report(); S.render(); });
  $('b-fall').addEventListener('click', () => { st = fresh(getM2()); st.run = true; report(); });
}

/* ---------- 8. Skaters: action and reaction ----------
   Two skaters at rest on frictionless ice. During the push (Tp = 0.5 s) each one receives a force
   of Fp = 120 N in opposite directions (third law): aA = −Fp/mA, aB = +Fp/mB.
   At the end vA = Fp·Tp/mA and vB = Fp·Tp/mB, so mA·vA = mB·vB (= 60 kg·m/s): a preview of momentum.
   Movement: standing with their arms down, they bend knees and elbows until their palms meet, then stretch their arms and lean
   into the push; the palms part when the arms are straight, which is when the force ends, and they straighten up while gliding.
   Phases (st.ph): 'idle' (at rest), 'windUp' (hands up, elbows bent), 'push', 'glide' (constant velocity, until they leave the figure).
   st.t = time since the phase began (s); xA, xB = abscissas of the hips (m), with the palms meeting near x = 0. */
{
  const Fp = 120, Tp = 0.5;
  const WIND = 0.5, HOLD = 0.1, RISE = 0.9;         // time to bend the elbows, pause before the push, time to straighten up (s)
  /* Proportions of the body, as fractions of the height (see js/people.js): shoulder above the hip, length of the straight arm
     (a hair less, so the elbow never locks), from the wrist to the palm (forwards), height added by the skate blades */
  const TORSO = 0.295, ARM = 0.338, PALM = 0.022, BLADE = 10 / 430;
  const CROUCH = 0.47;                              // height of the hip during the push
  const heightOf = m => 1.7 * Math.cbrt(m / 70);    // height (m), growing a little with the mass
  const ease = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };

  /* The push for two given masses. During it the hips move apart by Fp·Tp²/2·(1/mA + 1/mB); both skaters stretch by the same
     fraction of their own height, so the distance from hip to palm goes from s0 to s1 (fractions of the height).
     lean0, lean1 = tilt of the torso at the start and at the end (rad); y = height of the palms above the ice (m). */
  function plan(mA, mB) {
    const hA = heightOf(mA), hB = heightOf(mB);
    const stretch = Fp * Tp * Tp / 2 * (1 / mA + 1 / mB) / (hA + hB);
    const lean1 = 0.2 + 1.3 * stretch, lean0 = lean1 - 1.6 * stretch;   // the torso does almost half of the stretch, the arms the rest
    const shoulder = CROUCH + TORSO * Math.cos(lean1) + BLADE;
    const y = 0.96 * shoulder * (hA + hB) / 2;      // halfway between the two shoulders, slightly lower
    // farthest reach of a skater: the straight arm slopes up or down to the common height of the palms
    const farthest = h => TORSO * Math.sin(lean1) + Math.sqrt(ARM ** 2 - (y / h - 0.04 - shoulder) ** 2) + PALM;
    const s1 = Math.min(farthest(hA), farthest(hB)), s0 = s1 - stretch;
    return { hA, hB, s0, s1, lean0, lean1, y };
  }
  // joints of a skater h metres tall (People.joints format); k = 0 elbows bent, k = 1 arms stretched
  function pushing(h, P, k) {
    const lean = P.lean0 + (P.lean1 - P.lean0) * k;
    const wrist = { x: P.s0 + (P.s1 - P.s0) * k - PALM, y: P.y / h - BLADE - 0.04 };   // the hand points up: its centre is 0.04 above the wrist
    return { lean, hip: CROUCH, palm: 1, feet: feet(0.2 * lean, 0.07), hands: [wrist, wrist] };   // feet under the centre of mass
  }
  // skates flat on the ice, one ahead and one behind (gap) of the point at distance x from the hip
  const feet = (x, gap) => [{ x: x - gap, y: 18 / 430, tilt: 0 }, { x: x + gap, y: 18 / 430, tilt: 0 }];
  const UPRIGHT = { ...People.joints({ pose: 'standing' }), hip: 0.51, feet: feet(0, 0.045) };
  // the pose of a skater h metres tall now
  function pose(h) {
    const P = st.plan;
    if (st.ph === 'idle') return UPRIGHT;
    if (st.ph === 'windUp') return People.mixJoints(UPRIGHT, pushing(h, P, 0), ease(st.t / WIND));
    if (st.ph === 'push') return pushing(h, P, (st.t / Tp) ** 2);        // uniformly accelerated from rest, like the bodies
    return People.mixJoints(pushing(h, P, 1), UPRIGHT, ease(st.t / RISE));
  }
  // both at rest, at the distance from which the push starts
  function fresh(mA, mB) {
    const P = plan(mA, mB);
    return { ph: 'idle', t: 0, xA: -P.s0 * P.hA, xB: P.s0 * P.hB, vA: 0, vB: 0, mA, mB, plan: P };
  }
  let st = fresh(50, 80);
  let S = null;
  const ro = $('ro-skaters');
  function report() {
    if (st.ph !== 'glide') ro.innerHTML = 'Durante la spinta: <b class="cF">' + Fp + ' N</b> su ciascun pattinatore, in versi opposti.';
    else ro.innerHTML = '<b class="cv">v<sub>A</sub> = ' + num(Math.abs(st.vA), 2) + ' m/s</b> · <b class="cv">v<sub>B</sub> = ' + num(st.vB, 2) + ' m/s</b> · m<sub>A</sub>·v<sub>A</sub> = ' + num(st.mA * Math.abs(st.vA), 0) + ' kg·m/s · m<sub>B</sub>·v<sub>B</sub> = ' + num(st.mB * st.vB, 0) + ' kg·m/s';
  }
  // the masses can be changed only before the push
  const getA = Lab.range('r-mA', v => v + ' kg', v => { if (st.ph === 'idle') { st = fresh(v, st.mB); if (S) S.render(); } });
  const getB = Lab.range('r-mB', v => v + ' kg', v => { if (st.ph === 'idle') { st = fresh(st.mA, v); if (S) S.render(); } });
  report();
  S = Lab.create($('fig-skaters'), {
    step(S, dt) {
      if (st.ph === 'idle') return;
      st.t += dt;
      if (st.ph === 'windUp' && st.t >= WIND + HOLD) { st.ph = 'push'; st.t -= WIND + HOLD; dt = st.t; }
      if (st.ph === 'windUp') return;
      // constant acceleration for h seconds, then constant velocity for what is left of dt: exact at any frame rate
      const h = st.ph === 'push' ? Math.min(dt, Tp - (st.t - dt)) : 0;
      const aA = -Fp / st.mA, aB = Fp / st.mB;
      st.xA += st.vA * dt + aA * h * (dt - h / 2); st.vA += aA * h;
      st.xB += st.vB * dt + aB * h * (dt - h / 2); st.vB += aB * h;
      if (st.ph === 'push') {
        if (st.t >= Tp) { st.ph = 'glide'; st.t -= Tp; }
        report();
      }
    },
    draw(S, c) {
      const { W, H } = S;
      // ppm = pixels per metre (16 m visible), gy = ice line
      const ppm = Math.min(W / 16, (H - 70) / 2.6), gy = H - 40;
      const X = x => W / 2 + x * ppm;
      c.fillStyle = alpha(C.v, 0.1); c.fillRect(0, gy, W, H - gy);
      c.strokeStyle = alpha(C.v, 0.5); c.lineWidth = 2; c.beginPath(); c.moveTo(0, gy); c.lineTo(W, gy); c.stroke();
      // fig: a skater with the hip at x (m), facing the other one (dir)
      const fig = (x, m, name, dir, o) => {
        const h = heightOf(m), hh = h * ppm, cx = X(x);
        People.draw(c, cx, gy, hh, { pose: pose(h), dir, skates: true, ...o });
        // labels on the outside (A on the left, B on the right), so they do not overlap when the two are close
        text(c, name + ' · ' + m + ' kg', dir > 0 ? Math.min(cx + 10, W / 2 - 5) : Math.max(cx - 10, W / 2 + 5), gy + 18, { align: dir > 0 ? 'right' : 'left', color: C.muted, font: UIF });
        return { cx, hh };
      };
      const a = fig(st.xA, st.mA, 'A', 1, { head: 'pony', torso: 'hoodie', shirt: 'paint', skin: '#d4a181', shoe: 'tennis' });
      const b = fig(st.xB, st.mB, 'B', -1, { head: 'short-beard', torso: 'tshirt', shirt: 'fabric', skin: '#915b3c', shoe: 'tennis' });
      const top = gy - Math.max(a.hh, b.hh);           // top of the taller head: forces just above it, velocities higher up
      if (st.ph === 'push') {
        const y = top - 14, L = Fp * Math.min(0.6, ppm / 60);
        arrow(c, a.cx, y, a.cx - L, y, C.F, { width: 4, label: ['F', 'BA'], ldist: 20 });
        arrow(c, b.cx, y, b.cx + L, y, C.F, { width: 4, label: ['F', 'AB'], ldist: 20 });
      }
      if (st.ph === 'idle') text(c, 'Premi «Spingi»', W / 2, 24, { align: 'center', color: C.muted, font: '600 15px "Atkinson Hyperlegible Next", system-ui, sans-serif' });
      if (st.ph === 'push' || st.ph === 'glide') {
        const k = 40, y = top - 46;
        if (Math.abs(st.vA) > 0.01) arrow(c, a.cx, y, a.cx + st.vA * k, y, C.v, { width: 3.5, label: ['v', 'A'], ldist: 18 });
        if (Math.abs(st.vB) > 0.01) arrow(c, b.cx, y, b.cx + st.vB * k, y, C.v, { width: 3.5, label: ['v', 'B'], ldist: 18 });
      }
    }
  });
  $('b-skaters').addEventListener('click', () => {
    st = fresh(getA(), getB());
    st.ph = 'windUp';
    $('b-skaters').textContent = 'Spingi di nuovo';
    report();
  });
}

/* ---------- 9. The book on the table: who acts on whom ----------
   A 1 kg book at rest on the table. Forces on the book: weight P (Earth → book), normal N (table → book),
   optional push of the hand H; vertical equilibrium: N = P + H (first law, not third!).
   The three views show the forces on the book and the two action-reaction pairs: P with P' (book → Earth)
   and N with N' (book → table). Objects not involved in the view are faded. Static figure. */
{
  const P = 9.8;
  let mode = 0, S = null; // mode: 0 forces on the book, 1 weight pair, 2 contact pair
  const ro = $('ro-book');
  function report() {
    const Hm = getH ? getH() : 0, N = P + Hm;
    const t = [
      'Sul libro: peso ' + num(P, 1) + ' N verso il basso' + (Hm > 0 ? ', spinta della mano ' + num(Hm, 1) + ' N verso il basso' : '') + ', normale ' + num(N, 1) + ' N verso l\'alto. Risultante nulla: il libro resta fermo.',
      'Coppia del peso: la Terra attira il libro con ' + num(P, 1) + ' N, il libro attira la Terra con ' + num(P, 1) + ' N. Le due forze agiscono su corpi diversi.',
      'Coppia del contatto: il tavolo spinge il libro verso l\'alto con ' + num(N, 1) + ' N, il libro preme sul tavolo verso il basso con ' + num(N, 1) + ' N.'
    ];
    ro.textContent = t[mode];
    if (S) S.render();
  }
  let getH = null;
  getH = Lab.range('r-H', v => num(v, 1) + ' N', report);
  S = Lab.create($('fig-book'), {
    draw(S, c) {
      const { W, H } = S;
      const Hm = getH(), N = P + Hm;
      // fs = pixels per newton, chosen so that the largest force (P + 15 N) takes at most 40% of the height
      const fs = Math.min(9, (H * 0.4) / (P + 15));
      const cx = W / 2;
      const earthTop = H - 64, ER = Math.max(W, 600) * 1.4;
      const tw = Math.min(360, W * 0.72), ty = Math.round(H * 0.5), tth = 14;
      const bw = Math.min(130, W * 0.32), bh = 34, by = ty - bh;
      const dim = on => { c.globalAlpha = on ? 1 : 0.3; };
      // Earth
      dim(mode !== 2);
      const eg = c.createLinearGradient(0, earthTop, 0, H);
      eg.addColorStop(0, alpha(C.v, 0.45)); eg.addColorStop(1, alpha(C.v, 0.2));
      c.fillStyle = eg; c.beginPath(); c.arc(cx, earthTop + ER, ER, 0, Math.PI * 2); c.fill();
      text(c, 'Terra', 16, H - 20, { color: C.ink, font: '700 14px "Atkinson Hyperlegible Next", system-ui, sans-serif', halo: 'rgba(0,0,0,0)' });
      // table
      dim(mode !== 1);
      Drawings.table(c, cx - tw / 2, cx + tw / 2, ty, earthTop + 6);
      text(c, 'tavolo', cx - tw / 2 + 34, ty + tth + 16, { color: C.muted, font: UIF });
      // book
      dim(true);
      Drawings.book(c, cx, ty, bw, bh);
      // hand: the palm rests on the book, to the left of the arrows; the forearm (sleeve) comes from the top left,
      // tilted 30° from the horizontal. As for people, first the hand and then the sleeve, which covers the wrist.
      if (Hm > 0 && mode === 0) {
        const hp = 480, u = hp / 430, wx = Math.max(cx - bw / 2 + 4, cx - 72), wy = by - 9 * u;  // hp: height (px); (wx, wy) = wrist
        const fa = Math.PI + 0.52;                                    // direction from the wrist towards the elbow
        People.drawHand(c, wx + Math.cos(fa) * 2 * u, wy + Math.sin(fa) * 2 * u, 0.12, hp);
        c.save(); c.translate(wx, wy); c.rotate(fa);
        c.fillStyle = Drawings.colours().fabric; c.fillRect(0, -10 * u, Math.hypot(W, H), 20 * u); c.restore();
        text(c, 'mano', wx - 10, wy + 14 * u, { align: 'right', color: C.muted, font: UIF });
      }
      c.globalAlpha = 1;
      const mid = by + bh / 2;
      const lab = (s, x, y, tilt) => text(c, s, x, y, { align: tilt || 'left', color: C.ink, font: UIF });
      if (mode === 0) {
        arrow(c, cx - 18, mid, cx - 18, mid + P * fs, C.F, { width: 4, label: ['P'], lside: 0, ldist: 14 });
        lab('Terra sul libro', cx - 34, mid + P * fs, 'right');
        arrow(c, cx + 18, by + bh, cx + 18, by + bh - N * fs, C.F, { width: 4, label: ['N'], ldist: 14 });
        lab('tavolo sul libro', cx + 34, by + bh - N * fs + 4);
        if (Hm > 0) { arrow(c, cx, by - Hm * fs - 4, cx, by - 2, C.F, { width: 4 }); lab('mano sul libro', cx - 34, by - Hm * fs / 2 - 4, 'right'); }
      } else if (mode === 1) {
        arrow(c, cx, mid, cx, mid + P * fs, C.F, { width: 4, label: ['P'], lside: 0, ldist: 14 });
        lab('Terra sul libro', cx + 16, mid + 12);
        const ey = earthTop + 34;
        arrow(c, cx, ey, cx, ey - P * fs, C.F, { width: 4, label: ['P', "'"], lside: 0, ldist: 14 });
        lab('libro sulla Terra', cx + 16, ey - 8);
      } else {
        arrow(c, cx, by + bh, cx, by + bh - N * fs, C.F, { width: 4, label: ['N'], ldist: 14 });
        lab('tavolo sul libro', cx + 16, by + bh - N * fs + 4);
        arrow(c, cx + 50, ty + 2, cx + 50, ty + 2 + N * fs, C.F, { width: 4, label: ['N', "'"], ldist: 14 });
        lab('libro sul tavolo', cx + 66, ty + 2 + N * fs - 6);
      }
    }
  });
  report();
  const btns = [...document.querySelectorAll('#fig-book ~ .ctl .seg button')];
  seg(btns, b => { mode = +b.dataset.mode; report(); });
}

/* ---------- 10. Quiz ----------
   Each question (.q) has buttons; the right one has the data-ok attribute. A click colours the choice
   and shows the explanation written in the button's data-fb attribute. */
for (const q of document.querySelectorAll('.q')) {
  const fb = q.querySelector('.fb');
  const opts = [...q.querySelectorAll('.opts button')];
  opts.forEach(b => b.addEventListener('click', () => {
    opts.forEach(x => x.classList.remove('ok', 'no'));
    const ok = b.hasAttribute('data-ok');
    b.classList.add(ok ? 'ok' : 'no');
    fb.textContent = b.dataset.fb;
    fb.style.color = ok ? 'var(--ok)' : 'var(--no)';
  }));
}
}
