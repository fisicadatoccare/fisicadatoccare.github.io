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

// Outdoor scene shared by the crate simulations, Galileo's planes and the cart: landscape and stone pavement whose surface is at y, with the distance (m)
// written under the joint at every metre. cam = abscissa of the left edge (m), ppm = pixels per metre,
// o = optional settings of the landscape (see Drawings.landscape)
function outdoors(c, W, H, y, cam, ppm, o) {
  Drawings.landscape(c, W, H, y, cam, ppm, o);
  const soil = Drawings.colours().soil;
  for (let m = Math.max(0, Math.ceil(cam - 1)); (m - cam) * ppm < W + 20; m++) text(c, m + ' m', (m - cam) * ppm, y + 23, { align: 'center', halo: soil });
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
   Still figure shared with the chapter on forces and equilibrium: see Drawings.vectorParts. */
Lab.create($('fig-vector'), { draw: (S, c) => Drawings.vectorParts(c, S.W, S.H) });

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
   needed a force. No vectors are drawn: friction, which explains what happens, is introduced by the text right after the figure.
   Model: crate of mass M on a floor with kinetic friction μ·M·g, so M·a = F − μ·M·g while it moves.
   - Steady push: F = μ·M·g, so the velocity stays constant (a little more during the first instants, to get it moving).
   - Shove: constant force F = SHOVE while the hands stay on the crate, over the distance REACH; then F = 0. By the work-energy
     theorem the crate then slides by REACH·(F / (μ·M·g) − 1), about 0.8 m.
   st.x = left side of the crate (m), where the hands are; st.hip = abscissa of the person's hip (m).
   Phases (st.ph): 'idle' (waiting for a command), 'approach' (walking up to the crate), 'grip' (placing hands and feet to push),
   'push', 'release' (hands still on the crate, which stops), 'windUp' (bending the elbows), 'shove', 'slide'. */
{
  const M = 20, MU = 0.4, G = 9.8, DEC = MU * G;    // mass (kg), friction coefficient, g (m/s²), braking deceleration (m/s²)
  const V = 0.8, ACC = 2;                           // pushing speed (m/s) and initial acceleration (m/s²)
  const SHOVE = 250, REACH = 0.35;                  // force of the shove (N) and distance over which it acts (m)
  const SIDE = 1, HP = 1.7;                         // side of the crate, height of the person (m)
  const WALK = 1.4, STEP = 4.5;                     // walking speed (m/s), step phase per metre walked (rad/m)
  const PALM = 0.04 * HP;                           // from the wrist to the palm (m)
  const LEFT = -1.55;                               // abscissa of the left edge of the figure at the start (m)
  const LOOK = { head: 'curly', torso: 'turtleneck', shirt: 'paint', skin: '#a66a4a', shoe: 'tennis' };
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
  const upright = (foot, front) => planted(foot, front, { hip: -0.17, height: 0.866, lean: 0 });
  // shove: k = 0 elbows bent and weight back, k = 1 arms stretched and body forward; the hands always stay on the crate
  const shoving = k => planted(st.foot, st.front, {
    hip: 0.1 + 0.04 * k, height: 0.76, lean: 0.3 + 0.25 * k, heel: 0.07 * k, wrist: { x: st.x - PALM, y: 0.86 }
  });
  // upright stance reached from s without moving the foot that s rests on: the other foot lands ahead of it or behind it
  function straightened(s) {
    const [a, b] = s.J.feet, down = a.y < b.y ? 0 : 1, front = frontOf(s);
    const x = s.xh + s.J.feet[down].x * HP;
    return upright(front === down ? x : x + 0.35, front);
  }
  const ease = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
  // from stance A to stance B (t from 0 to 1); a foot that has to move is lifted a little, heel first, first one foot and then the other
  function between(A, B, t) {
    const k = ease(t), xh = A.xh + (B.xh - A.xh) * k, J = People.mixJoints(A.J, B.J, k), front = frontOf(B);
    J.feet = J.feet.map((foot, i) => {
      const q = ease(i === front ? t * 2 : t * 2 - 1), a = A.J.feet[i], b = B.J.feet[i];
      const xa = A.xh / HP + a.x, xb = B.xh / HP + b.x;               // absolute positions, so a foot at rest does not slide
      const lift = Math.min(0.03, Math.abs(xb - xa) * 0.3) * 4 * q * (1 - q);
      return { x: xa + (xb - xa) * q - xh / HP, y: a.y + (b.y - a.y) * q + lift, tilt: a.tilt + (b.tilt - a.tilt) * q - 8 * lift * (1 - q) };
    });
    return { xh, J };
  }

  let held = false;                                 // «Spingi» is being held down
  let st;
  /* from, to: stances the person is moving between, in dur seconds; x0 = where the crate was when the current shove or slide began;
     want = a shove has been asked for. */
  function reset() {
    const s = stepping('pushing', -handX, strideStart(0));
    st = { ph: 'idle', t: 0, x: 0, v: 0, hip: -handX, phase: strideStart(0), foot: 0, front: 0, from: s, to: s, dur: 1, x0: 0,
           want: false };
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
      st.front = frontOf(s); st.foot = st.x - 0.5;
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
      const stop = st.x - handX;                    // where the hands reach the crate
      const d = Math.min(WALK * ease(st.t / 0.25) * dt, stop - st.hip);
      st.hip += d; st.phase += STEP * d;
      if (stop - st.hip < 0.001) obey();
    } else if (st.ph === 'grip') {
      if (st.t >= st.dur) { st.hip = st.x - handX; enter(held ? 'push' : 'release'); }
    } else if (st.ph === 'push') {
      if (!held) { enter('release'); return; }
      st.v = Math.min(V, st.v + ACC * dt);
      st.x += st.v * dt;
      follow();
    } else if (st.ph === 'release') {
      brake(dt); follow();
      if (held) enter('push');
      else if (st.v === 0 && st.want) obey();
      else if (st.t > 0.4) moveTo('idle', straightened(person()), 0.6);
    } else if (st.ph === 'windUp') {
      if (st.t >= st.dur + 0.1) { st.x0 = st.x; st.want = false; enter('shove'); }
    } else if (st.ph === 'shove') {
      // uniformly accelerated from rest: v² = 2·a·(distance), so the speed at release is right at any frame rate
      const a = SHOVE / M - DEC;
      st.x = Math.min(st.x0 + REACH, st.x0 + a * st.t * st.t / 2);
      st.v = Math.sqrt(2 * a * (st.x - st.x0));
      if (st.x >= st.x0 + REACH) {
        st.x0 = st.x;
        moveTo('slide', upright(st.foot, st.front), 0.8);
      }
    } else if (st.ph === 'slide') {
      brake(dt);
      if (st.v === 0 && st.t >= st.dur) st.ph = 'idle';   // same stances as before, already completed
    }
  }
  // width of the figure in metres and abscissa of its left edge: the camera follows the crate once it is past 44% of the width
  let width = 7.2;
  const camera = () => Math.max(LEFT, st.x - 0.44 * width);
  const sim = Lab.create($('fig-aristotle'), {
    resize(S) { width = Math.max(5.8, Math.min(7.2, S.W / 58)); },   // 5.8 m keep the person in view even after the longest slide
    step(S, dt) { advance(dt); },
    draw(S, c) {
      const { W, H } = S;
      const ppm = W / width, cam = camera();            // ppm = pixels per metre
      const X = x => (x - cam) * ppm, gy = H - 34;
      outdoors(c, W, H, gy, cam, ppm);
      const side = SIDE * ppm, bx = X(st.x), p = person();
      Drawings.crate(c, bx + side / 2, gy, side, side);
      People.draw(c, X(p.xh), gy, HP * ppm, { ...LOOK, pose: p.J });
    }
  });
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
  $('b-aristotle-reset').addEventListener('click', () => { reset(); sim.render(); });
}

/* ---------- 3. Block slowed down by friction ----------
   Block launched at v0 on a horizontal plane. Kinetic friction: F = μ·m·g, hence deceleration a = μ·g
   (independent of mass). With μ = 0 the block keeps going at constant velocity: the law of inertia.
   The camera follows the block; the silhouettes ("ghosts") are positions every 0.25 s, as in a stroboscopic photo.
   Same scenery, scale and kind of crate as the previous simulation; the crate is smaller, so the silhouettes stay apart. */
{
  const g = 9.8, v0 = 4, L = 0.7; // g (m/s²), launch speed (m/s), side of the crate (m)
  let st = { x: 0, v: v0, t: 0, ghosts: [0], gT: 0, done: false };
  const mu = Lab.range('r-mu', v => num(v, 2));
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
    },
    draw(S, c) {
      const { W, H } = S;
      // vw = visible metres (as in the previous simulation), ppm = pixels per metre, cam = abscissa (m) of the left edge
      const vw = Math.max(5.8, Math.min(7.2, W / 58)), ppm = W / vw;
      const cam = Math.max(0, st.x - vw * 0.38) - 0.6;
      const X = x => (x - cam) * ppm, gy = H - 34, side = L * ppm;
      outdoors(c, W, H, gy, cam, ppm);
      const light = Drawings.colours().light;
      for (const gx of st.ghosts) {
        rrect(c, X(gx), gy - side, side, side, 3);
        c.fillStyle = alpha(light, 0.28); c.fill();
        c.strokeStyle = alpha(light, 0.95); c.lineWidth = 1.5; c.stroke();
      }
      const bx = X(st.x);
      Drawings.crate(c, bx + side / 2, gy, side, side);
      if (st.v > 0) {
        arrow(c, bx + side / 2, gy - side - 16, bx + side / 2 + st.v * 28, gy - side - 16, C.v, { width: 4, label: ['v'] });
        const f = mu() * g;
        if (f > 0) arrow(c, bx + side / 2, gy - 6, bx + side / 2 - f * 14, gy - 6, C.F, { width: 4, label: ['F', 'att'], ldist: 22 });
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
   Solid sphere rolling without slipping on two planes, with nothing that slows it down: the first tilted at 60°, the second with adjustable slope th,
   joined by a circular arc of radius R tangent to both, so the path has no corner.
   What is tracked is the centre of the sphere: it starts h0 = 1 m above its lowest point.
   A single coordinate s along the path is used: s = 0 at the lowest point, s < 0 towards the first plane, s > 0 towards the second.
   Acceleration along the path: a = −5/7·g·sin(φ), where φ is the slope at point s (negative going down, positive going up).
   The factor 5/7 comes from the moment of inertia of a solid sphere, 2/5·m·r²: part of the energy goes into the rotation.
   Static friction makes the sphere roll but does no work, so energy is conserved.
   By energy the sphere always climbs back to h0; with th = 0 it never climbs and goes on forever. */
{
  const g = 9.8, gRoll = 5 / 7 * g, h0 = 1, t1 = Math.PI / 3, R = 0.5; // gRoll: g reduced by the rolling (m/s²)
  const TOP = 0.15; // how far the planes extend above the starting height (m)
  // climb(t, y): path length from the lowest point up to height y, along the arc and then a plane of slope t
  const climb = (t, y) => R * t + (y - R * (1 - Math.cos(t))) / Math.sin(t);
  const s0 = -climb(t1, h0);
  let st, th = Math.PI / 3;
  const reset = () => { st = { s: s0, v: 0 }; };
  reset();
  const deg = Lab.range('r-th', v => v + '°', reset);
  // While the slider is pressed the sphere waits at the starting point; it sets off on release.
  // 'change' also fires on release: it is a safety net if the browser does not send pointerup
  let held = false;
  $('r-th').addEventListener('pointerdown', e => { if (e.button === 0) { held = true; reset(); } });
  for (const type of ['pointerup', 'pointercancel', 'blur']) addEventListener(type, () => { held = false; });
  $('r-th').addEventListener('change', () => { held = false; });
  // slope(s): angle of the path at point s; on the arc it grows steadily from −t1 to th
  const slope = s => Math.min(Math.max(s / R, -t1), th);
  // pos(s): position (x, y in m) of the centre of the sphere and slope f of the path at point s
  const pos = s => {
    const f = slope(s), d = s - R * f; // d: stretch already covered on the straight plane (0 on the arc)
    return { x: R * Math.sin(f) + d * Math.cos(f), y: R * (1 - Math.cos(f)) + d * Math.sin(f), f };
  };
  // The scale is the same for every slope: about 7.4 m wide, so from about 10° up the whole climb is visible.
  // On narrow screens the scale does not go below 58 px/m and the visible stretch is shorter.
  // (ox, oy) is the lowest point of the centre of the sphere, r the radius of the sphere (px)
  const layout = S => {
    const ppm = Math.max(S.W / 7.4, 58), r = ppm < 80 ? 9 : 11;
    const ox = 14 + r - pos(-climb(t1, h0 + TOP)).x * ppm;
    return { ppm, r, ox, oy: S.H - 36 - r };
  };
  // camera(S): how far the view has moved to the right (px). If the whole path fits in the figure the view stays still;
  // otherwise it follows the sphere, keeping it away from the right edge by at least 15% of the width
  // (a little more on narrow screens, so that the longest velocity arrow fits too)
  const VSCALE = 0.2; // length of the velocity arrow: metres of drawing per m/s
  const camera = S => {
    const { ppm, r, ox } = layout(S);
    if (th > 0 && ox + pos(climb(th, h0)).x * ppm + r <= S.W) return 0;
    const margin = Math.max(0.15 * S.W, Math.sqrt(2 * gRoll * h0) * VSCALE * ppm + 28);
    return Math.max(0, ox + pos(st.s).x * ppm - (S.W - margin));
  };
  // The town on the horizon: the leaning tower of Pisa, h tall and with its base at (x, y), and around it the Guelph Tower, lower buildings and trees,
  // of kinds that Galileo could have seen.
  // Each row: object of Scenery, distance from the tower and height (fractions of size), options.
  // size (px) is as large as h on wide screens; on narrow ones it is smaller, so that the houses do not crowd the sphere.
  // They are slightly faded (HAZE), so that the tower stands out, and stay below the dashed line of the starting height
  // The town houses stand side by side, in the warm colours of the streets along the Arno
  const HAZE = 0.22;
  const TOWN = [
    ['townWall', -2.4, 0.17, { w: 4, haze: 0.4 }], ['townWall', 2.25, 0.17, { w: 4, haze: 0.4 }],
    ['cypress', -2.15, 0.3], ['oldHouse', -1.92, 0.25], ['umbrellaPine', -1.7, 0.33],
    ['townHouse', -1.504, 0.42, { walls: 'ochre', columns: 2, loggia: true }], ['palace', -1.254, 0.34, { walls: 'marble' }],
    ['townHouse', -0.976, 0.4, { walls: 'sage' }], ['townHouse', -0.609, 0.36, { walls: 'ochre', floors: 2 }],
    ['townHouse', -0.436, 0.4, { walls: 'sienna', columns: 2 }], ['towerHouse', -0.787, 0.54], ['cypress', -0.27, 0.3],
    ['tree', 0.27, 0.22], ['townHouse', 0.463, 0.38, { walls: 'facade' }], ['townHouse', 0.88, 0.36, { walls: 'sage', columns: 2, floors: 2 }],
    ['townHouse', 0.689, 0.46, { walls: 'sienna', loggia: true }], ['oldHouse', 1.36, 0.26, { flip: true, walls: 'marble' }],
    ['cypress', 1.55, 0.3], ['palace', 1.8, 0.35, { walls: 'ochre' }], ['umbrellaPine', 2.08, 0.32]
  ];
  function town(c, x, y, h, size) {
    const gap = 0.12 * (h - size);                              // the tower keeps its width: smaller houses move away from it
    for (const [name, d, k, o] of TOWN) Scenery[name](c, x + d * size + Math.sign(d) * gap, y, k * size, { haze: HAZE, ...o });
    Drawings.guelphTower(c, x + 1.1 * size + gap, y, 0.62 * size, HAZE);   // the real one is about 35 m tall, against the 57 m of the leaning tower
    Drawings.tower(c, x, y, h);
  }
  Lab.create($('fig-galileo'), {
    step(S, dt) {
      th = deg() * Math.PI / 180;
      // 20 substeps per frame: the integration stays accurate and the sphere returns to the right height
      const n = 20, h = dt / n;
      for (let i = 0; i < n && !held; i++) {
        st.v -= gRoll * Math.sin(slope(st.s)) * h; st.s += st.v * h;
        if (st.s < s0) { st.s = s0; st.v = 0; }
      }
    },
    draw(S, c) {
      const { W, H } = S;
      const { ppm, r, ox: ox0, oy } = layout(S);
      const cam = camera(S), ox = ox0 - cam, xmax = (W - ox) / ppm; // xmax: abscissa of the right edge of the figure (m)
      const P = (x, y) => [ox + x * ppm, oy - y * ppm];
      // point of the surface under the sphere: one radius away from its centre, perpendicular to the path
      const under = s => { const p = pos(s), [x, y] = P(p.x, p.y); return [x + Math.sin(p.f) * r, y + Math.cos(p.f) * r]; };
      const floor = oy + r;
      // plain with the leaning tower of Pisa among the houses; the distances on the pavement are horizontal, from the lowest point
      // of the path. They show the motion when the view follows the sphere
      outdoors(c, W, H, floor, -ox / ppm, ppm, { landmark: (dx, yb) => town(c, W * 0.74 - dx, yb, floor * 0.68, Math.min(floor * 0.68, 1.4 * ppm)) });
      // starting height
      const [, hy] = P(0, h0);
      c.save(); c.setLineDash([6, 6]); c.lineDashOffset = cam; c.strokeStyle = C.muted; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, hy); c.lineTo(W, hy); c.stroke(); c.restore();
      // wooden track: first plane, arc, second plane (up to its top or just past the edge of the figure)
      const sEdge = R * th + (xmax + 0.5) / Math.cos(th);
      const left = under(-climb(t1, h0 + TOP));
      const right = under(th > 0 ? Math.min(climb(th, h0 + TOP), sEdge) : sEdge);
      const surface = () => {
        c.beginPath(); c.moveTo(...left);
        c.arc(ox, oy - R * ppm, R * ppm + r, Math.PI / 2 + t1, Math.PI / 2 - th, true);
        c.lineTo(...right);
      };
      surface(); c.lineTo(right[0], floor); c.lineTo(left[0], floor); c.closePath();
      const { wood } = Drawings.colours();
      c.fillStyle = wood; c.fill();
      surface(); c.lineWidth = 4; c.lineJoin = 'round';
      for (const col of [wood, 'rgba(0,0,0,.28)']) { c.strokeStyle = col; c.stroke(); }   // running surface: darker wood
      // label between the two planes, where the line is free at every slope (shorter on narrow screens);
      // when the view moves it stops at the left edge
      text(c, ppm < 80 ? 'partenza: 1 m' : 'altezza di partenza: 1 m', Math.max(10, P(pos(s0).x, 0)[0] + r + 8), hy - 12, { color: C.muted, font: UIF });
      // sphere
      const p = pos(st.s), [bx, by] = P(p.x, p.y);
      Drawings.ball(c, bx, by, r, st.s * ppm / r);                // it rolls without slipping: angle = distance / radius
      const k = st.v * VSCALE * ppm;                              // length of the velocity arrow (px)
      if (Math.abs(st.v) > 0.05) arrow(c, bx, by, bx + Math.cos(p.f) * k, by - Math.sin(p.f) * k, C.v, { width: 3.5, label: ['v'] });
    }
  });
  $('b-galileo').addEventListener('click', reset);
  // Clickable words in the text below the figure (button.try with data-slope): they set the slider to the given slope in degrees;
  // the 'input' event updates the label and puts the sphere back at the start (see Lab.range above)
  document.querySelectorAll('button.try[data-slope]').forEach(b => b.addEventListener('click', () => {
    const r = $('r-th');
    r.value = b.dataset.slope;
    r.dispatchEvent(new Event('input'));
    reveal($('fig-galileo'));
  }));
}

/* ---------- 5a. The jump on the boat: one motion, two trajectories ----------
   A boat travels at constant velocity V relative to the bank. A person on deck jumps with a horizontal velocity
   relative to the boat as large as V: towards the stern it is −V, so relative to the bank it is −V + V = 0 for the whole flight
   (vertical segment); towards the bow it is +V, so relative to the bank it is 2V (a parabola twice as wide as the one seen on board).
   Model: the body is followed through its centre of mass, taken at the hip. In flight it is in free fall without air;
   while the feet are on the deck (push and landing) its acceleration is constant. The boat is so heavy that the jump does not disturb it.
   The figure has two panels: above, the frame of the bank (still camera); below, the frame of the boat
   (camera moving with the boat: it is the bank that slides backwards).
   The boat reappears from the left when it leaves on the right; a jump starts only if it can be seen from the bank. */
{
  const g = 9.8, u = 3.2;                              // gravity (m/s²), vertical velocity at take-off (m/s)
  const Lb = 7, deck = 0.6, hp = 1.7;                  // length of the boat, height of the deck above the water, height of the person (m)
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

  let V = 2.5;
  // whole displacement of the jump relative to the boat (m), and duration of the walk back to the starting place (s)
  const span = () => V * (Tp / 2 + Tf + Tl / 2), walkTime = () => span() / 1.1 + 0.3;

  /* The person at time t from the start of a jump towards the stern, in the frame of the boat: x = displacement of the hip from the
     starting place (m, positive towards the bow), y = height of the hip above the deck (m), vx and vy = its velocity (m/s),
     dir = side they face, pose = joints. t ≤ 0 or after the walk: standing at the starting place */
  function sternwards(t) {
    const still = (x, dir = -1) => ({ x, y: STAND * hp, vx: 0, vy: 0, dir, pose: standing });
    if (t <= 0 || t >= tWalk + walkTime()) return still(0);
    if (t < Tc) {                                       // crouches, swinging the arms back
      const s = smooth(t / Tc), hip = lerp(STAND, LOW, s);
      return { x: 0, y: hip * hp, vx: 0, vy: 0, dir: -1, pose: body(hip, 0.6 * s, [0, ANKLE], 0, lerp(0.06, -0.8, s)) };
    }
    if (t < tOff) {                                     // pushes: the feet stay on the same spot of the deck, the heels rise
      const q = t - Tc, s = q / Tp, x = -V * q * q / (2 * Tp), hip = LOW + u * q * q / (2 * Tp) / hp;
      return { x, y: hip * hp, vx: -V * s, vy: u * s, dir: -1, pose: body(hip, lerp(0.6, 0.2, s), [x / hp, ANKLE + 0.07 * s * s], -0.7 * s * s, lerp(-0.8, 1.9, smooth(s))) };
    }
    if (t < tDown) {                                    // flies: the legs fold, then stretch forwards to land
      const q = t - tOff, s = q / Tf, x = -V * (Tp / 2 + q), y = OFF * hp + u * q - g * q * q / 2, hip = y / hp;
      const fold = 4 * s * (1 - s);
      const drop = lerp(OFF - ANKLE - 0.07, DOWN - ANKLE, s) - 0.13 * fold;    // from the hip down to the ankles
      const fx = lerp(-V * Tp / 2, V * Tl / 2, smooth(s)) / hp;
      return { x, y, vx: -V, vy: u - g * q, dir: -1, pose: body(hip, lerp(0.2, 0.3, s), [fx, hip - drop], lerp(-0.7, 0, smooth(s * 1.3)), lerp(1.9, 1.3, s)) };
    }
    const xEnd = -span();
    if (t < tStop) {                                    // lands: the knees give until the body is still over the feet
      const q = tStop - t, s = 1 - q / Tl, x = xEnd + V * q * q / (2 * Tl), hip = SOFT + vd * q * q / (2 * Tl) / hp;
      return { x, y: hip * hp, vx: -V * (1 - s), vy: -vd * (1 - s), dir: -1, pose: body(hip, lerp(0.3, 0.65, s), [(x - xEnd) / hp, ANKLE], 0, lerp(1.3, 0.8, s)) };
    }
    if (t < tUp) {                                      // stands up
      const s = smooth((t - tStop) / Tu), hip = lerp(SOFT, STAND, s);
      return { x: xEnd, y: hip * hp, vx: 0, vy: 0, dir: -1, pose: body(hip, 0.65 * (1 - s), [0, ANKLE], 0, lerp(0.8, 0.06, s)) };
    }
    if (t < tWalk) return still(xEnd);
    // walks back, starting and stopping gradually; 4.5 rad of step phase per metre, so the feet do not slide
    const s = (t - tWalk) / walkTime(), done = span() * smooth(s);
    const stride = Math.min(1, done / 0.3, (span() - done) / 0.3);             // 0 standing, 1 full step
    const pose = People.mixJoints(standing, People.joints({ pose: 'walking', ph: done * 4.5 }), stride);
    return { x: xEnd + done, y: pose.hip * hp, vx: 6 * s * (1 - s) * span() / walkTime(), vy: 0, dir: 1, pose };
  }
  // the same for the chosen direction: the jump towards the bow is the mirror image of the other one
  function person(t) {
    const p = sternwards(t);
    return side < 0 ? p : { ...p, x: -p.x, vx: -p.vx, dir: -p.dir };
  }

  // xb = middle of the boat in the frame of the bank (m); xu = the same without the jumps back to the left edge;
  // t = time from the start of the jump; jump = position of the boat when that jump started (null = no jump yet); vw = visible metres
  const st = { xb: null, xu: 0, t: -0.5, jump: null, showTrail: true, slow: false, vw: 14, ppm: 60 };
  const depth = 36;                                     // from the waterline to the bottom of a panel (px)
  // take-off points, seen from the bank, from which the whole jump stays inside the figure (m)
  const nearest = () => st.vw * (side < 0 ? 0.4 : 0.25), farthest = () => side < 0 ? st.vw * 0.75 : st.vw - 1 - 2 * V * Tf;
  // the person rests at the starting place, with the boat about to reach the nearest take-off point
  const restart = () => { st.t = -0.5; st.jump = null; st.xb = nearest() - start() - V * (tOff + 0.55); };
  // changing the velocity in mid-jump would break the trajectory: the person goes back to the starting place
  Lab.range('r-boat-V', v => num(v, 1) + ' m/s', v => { V = v; st.t = -0.5; st.jump = null; });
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
        // velocity of the person measured by this observer: relative to the boat, plus V if seen from the bank
        const k = Math.max(11, ppm * 0.28), vx = p.vx + (pan === 0 ? V : 0);
        if (Math.hypot(vx, p.vy) > 0.3) arrow(c, px, py, px + vx * k, py - p.vy * k, C.v, { width: 3.5, label: ['v'], ldist: 14 });
        // velocity of the boat (from the bank) or of the bank (from the boat)
        if (pan === 0) arrow(c, x1 + 8, Y(deck * 0.6), x1 + 8 + V * k, Y(deck * 0.6), C.v, { width: 3, label: ['V'] });
        else text(c, '← la riva scorre all\'indietro a ' + num(V, 1) + ' m/s', 12, top + half - 12, { halo: Drawings.colours().water, font: UIF });
        text(c, pan === 0 ? 'Visto dalla riva' : 'Visto dalla barca', 12, top + 18, { font: '600 15px "Atkinson Hyperlegible Next", system-ui, sans-serif' });
        c.restore();
      }
      c.strokeStyle = C.line; c.lineWidth = 1; c.beginPath(); c.moveTo(0, Math.round(half) + 0.5); c.lineTo(W, Math.round(half) + 0.5); c.stroke();
    }
  });

  // things on the far bank, repeated every 16 m: [object, abscissa (m), height (m), options]; hazy, so the vectors stand out
  function bank(c, W, y, cam, ppm) {
    const things = [['tree', 1, 2.6], ['house', 4.2, 2.3], ['bush', 6.3, 0.6], ['streetLamp', 7.6, 2], ['bench', 8.8, 0.5], ['cypress', 10.6, 2.7], ['cypress', 11.5, 2.2], ['oak', 14, 2.4]];
    for (let m = Math.floor(cam / 16) * 16 - 16; (m - cam) * ppm < W + 3 * ppm; m += 16)
      for (const [name, x, h] of things) Scenery[name](c, (m + x - cam) * ppm, y, h * ppm, { haze: 0.45 });
  }
}

/* ---------- 5. The accelerating train: inertial and non-inertial frames ----------
   The coach accelerates with A = 1 m/s² for Tacc seconds, then travels at constant velocity until «Frena» is pressed
   (at any moment after the start), and brakes with deceleration B until it stops. The cart on the floor has ideal wheels
   (negligible mass, no friction on the axles), so it feels no horizontal force: the wheels turn as the floor moves under
   them, but relative to the ground its velocity changes only when a wall pushes it. When the coach starts, the cart stays
   still until the rear wall reaches it; when the coach brakes, the cart goes on at constant velocity until it reaches the
   front wall. Impacts are perfectly inelastic: the cart takes the velocity of the coach.
   The same scene is drawn from two observers: the velocities and accelerations shown are RELATIVE
   to the observer (v − v_observer, a − a_observer). From the train the cart accelerates with no force: non-inertial frame. */
{
  const A = 1, B = 1.5, Tacc = 4;                      // acceleration and braking deceleration (m/s²), duration of the acceleration (s)
  const Lc = 6, hw = 0.8;                              // coach length, half length of the cart (m)
  const sp = 0.15;                                     // thickness of the coach walls (m): the cart stops against the inner faces
  const xs = 3.8;                                      // starting position of the centre of the cart (m)
  // phase: 'ready', 'start' (accelerating), 'cruise' (constant velocity), 'brake', 'stop' (the coach is at rest again)
  // xc, vc: rear end of the coach; xb, vb: centre of the cart; wall: wall touched by the cart (-1 rear, 1 front, 0 none)
  // cam, vcam: left edge of the platform view (m) and its velocity
  const initial = phase => ({ phase, t: 0, xc: 0, vc: 0, xb: xs, vb: 0, wall: 0, cam: -0.5, vcam: 0 });
  let st = initial('ready');
  let view = 0; // 0 = observer on the platform, 1 = observer on the train
  const ro = $('ro-train'), brake = $('b-train-brake');
  const accel = () => st.phase === 'start' ? A : st.phase === 'brake' ? -B : 0;   // acceleration of the coach
  const pushed = () => st.wall * accel() < 0;          // the rear wall pushes while accelerating, the front wall while braking
  function report() {
    const ground = view === 0, free = 'sul carrello non agisce nessuna forza orizzontale, e infatti ';
    let s;
    if (st.phase === 'ready') s = ground ? 'Premi «Parti». Guardi dalla banchina: un sistema di riferimento inerziale.' : 'Premi «Parti». Guardi dal treno: un sistema che accelera.';
    else if (st.phase === 'start') {
      if (st.wall) s = 'Il carrello ha toccato la parete posteriore: adesso la parete lo spinge in avanti, e si muove insieme al treno.';
      else if (ground) s = 'Dalla banchina: ' + free + 'resta fermo. Il primo principio funziona.';
      else s = 'Dal treno: il carrello accelera all\'indietro, ma nessuna forza lo spinge. Il primo principio qui non funziona.';
    } else if (st.phase === 'cruise') s = 'Il treno ora viaggia a velocità costante: il carrello si muove insieme al treno, e la parete non lo spinge più. Premi «Frena».';
    else if (st.phase === 'brake') {
      if (st.wall > 0) s = 'Il carrello ha toccato la parete anteriore: adesso la parete lo spinge all\'indietro, e rallenta insieme al treno.';
      else if (ground) s = 'Dalla banchina: il treno frena, ma ' + free + (st.vb > 0 ? 'continua a muoversi a velocità costante.' : 'resta fermo.') + ' Il primo principio funziona.';
      else s = 'Dal treno: il carrello ' + (st.vb < st.vc ? 'rallenta, ma nessuna forza lo frena.' : 'accelera in avanti, ma nessuna forza lo spinge.') + ' Il primo principio qui non funziona.';
    } else if (st.vb > 0) s = 'Il treno si è fermato, ma ' + free + 'continua a muoversi a velocità costante, finché non tocca la parete anteriore.';
    else s = st.wall > 0 ? 'Il treno è fermo. Anche il carrello si è fermato, contro la parete anteriore.' : 'Il treno è fermo, e anche il carrello.';
    ro.textContent = s;
    brake.disabled = st.phase !== 'start' && st.phase !== 'cruise';
  }
  report();
  const S = Lab.create($('fig-train'), {
    step(S, dt) {
      if (st.phase === 'ready' || (st.phase === 'stop' && st.vb === 0)) return;
      st.t += dt;
      if (st.phase === 'start' && st.t >= Tacc) st.phase = 'cruise';
      st.vc = Math.max(0, st.vc + accel() * dt); st.xc += st.vc * dt;
      if (st.phase === 'brake' && st.vc === 0) st.phase = 'stop';
      // cart: constant velocity, unless it reaches the inner face of a wall; from there it moves with the coach as long as the wall pushes it
      st.xb += st.vb * dt;
      const rear = st.xc + sp + hw, front = st.xc + Lc - sp - hw;
      st.wall = st.xb <= rear + 1e-6 ? -1 : st.xb >= front - 1e-6 ? 1 : 0;
      if (st.wall) { st.xb = st.wall < 0 ? rear : front; st.vb = st.vc; }
      // platform view: still while the coach starts and brakes. At constant velocity it slides forward until the coach
      // is near the left edge (2 m), to leave room for the braking; its velocity changes gradually (0.3 s)
      const target = st.phase === 'cruise' ? st.vc + 0.6 * (st.xc - st.cam - 2) : 0;
      st.vcam += (target - st.vcam) * dt / 0.3; st.cam += st.vcam * dt;
      report();
    },
    draw(S, c) {
      const { W, H } = S;
      const ppm = Math.max(14, W / 20), vw = W / ppm;
      const accC = accel();
      // from the platform the camera is the one computed in step; from the train it is centred on the coach and moves with it
      const cam = view === 0 ? st.cam : st.xc - (vw - Lc) / 2;
      const vcam = view === 0 ? 0 : st.vc, acam = view === 0 ? 0 : accC;
      const X = x => (x - cam) * ppm, gy = H - 44;
      // landscape, railway and poles
      Drawings.landscape(c, W, H, gy, cam, ppm, { ground: 'rails' });
      for (let m = Math.ceil(cam / 2) * 2; m < cam + vw + 2; m += 2) {
        const x = X(m);
        c.strokeStyle = alpha(C.muted, 0.6); c.lineWidth = 2; c.beginPath(); c.moveTo(x, gy); c.lineTo(x, gy - Math.min(3.4 * ppm, H * 0.5)); c.stroke();
        if (m % 4 === 0) text(c, m + ' m', x, gy + 22, { align: 'center', halo: Drawings.colours().soil, font: UIF });
      }
      // coach: a carriage with large windows, through which the cart on the floor is visible (fy = floor height)
      const ch = Math.min(2.6 * ppm, H * 0.42), x0 = X(st.xc), x1 = X(st.xc + Lc);
      const wr = Math.min(0.06 * (x1 - x0), 0.14 * ch);               // wheel radius, as in Drawings.carriage
      const fy = Drawings.carriage(c, x0, x1, gy, ch, st.xc * ppm / wr, sp * ppm);
      // cart: its wheels roll on the floor, so they turn by (displacement relative to the coach) / radius
      const cw = 2 * hw * ppm - 8, bxp = X(st.xb);                    // body length: the bumpers add 4 px on each side
      const cr = Math.max(2, 0.065 * cw);                             // small wheels: their mass is negligible
      const top = Drawings.cart(c, bxp, fy, cw, Math.max(8, 0.4 * ppm), (st.xb - st.xc) * ppm / cr, cr);
      // arrows (velocity and acceleration relative to the observer)
      const vC = st.vc - vcam, vB = st.vb - vcam, aC = accC - acam, aB = (pushed() ? accC : 0) - acam;
      const ay = gy - Math.min(0.12 * (x1 - x0), 0.28 * ch) - ch - 16;
      const cm = (x0 + x1) / 2;
      if (Math.abs(vC) > 0.02) arrow(c, cm, ay, cm + vC * 14, ay, C.v, { width: 3.5, label: ['v'] });
      if (Math.abs(aC) > 0) arrow(c, cm, ay - 24, cm + aC * 40, ay - 24, C.a, { width: 3.5, label: ['a'] });
      if (Math.abs(vB) > 0.02) arrow(c, bxp, top - 10, bxp + vB * 14, top - 10, C.v, { width: 3, label: ['v'] });
      if (Math.abs(aB) > 0) arrow(c, bxp, top - 34, bxp + aB * 40, top - 34, C.a, { width: 3, label: ['a'], lside: 0 });
      if (view === 0 && st.vb === 0 && st.t > 0) text(c, 'fermo', bxp, top - 14, { align: 'center', color: C.muted, font: UIF });
    }
  });
  seg([$('b-obs-ground'), $('b-obs-train')], b => { view = b.id === 'b-obs-train' ? 1 : 0; report(); S.render(); });
  $('b-train').addEventListener('click', () => { st = initial('start'); report(); $('b-train').textContent = 'Riparti'; });
  brake.addEventListener('click', () => { st.phase = 'brake'; report(); });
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
      const cam = Math.max(0, st.x - vw * 0.4) - 0.3; // vw = visible metres, cam = abscissa of the left edge (m)
      const X = x => (x - cam) * ppm;
      outdoors(c, W, th, gy, cam, ppm);
      // lab cart: the body is taller when the mass is larger (chh in px)
      const cw = 1.2 * ppm, chh = 18 + m * 5, wr = Math.min(0.1 * cw, 12), by = gy - 1.3 * wr - chh;  // by = top of the body
      for (const gx of st.ghosts) { c.strokeStyle = alpha(Drawings.colours().light, 0.95); c.lineWidth = 1.5; rrect(c, X(gx), by, cw, chh, 4); c.stroke(); }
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
      Drawings.landscape(c, W, H, bot, 0, ppm, { clouds: air });   // in vacuum there are no clouds
      for (let y = 0; y <= h; y += 5) {
        const yy = bot - y * ppm;
        c.strokeStyle = alpha(C.muted, 0.35); c.lineWidth = 1; c.beginPath(); c.moveTo(44, yy); c.lineTo(W, yy); c.stroke();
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
  const heightOf = m => 1.7 * Math.cbrt(m / 70);    // height (m), growing a little with the mass
  const ease = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };

  // the push for two given masses: heights and poses (People.pushOff). During it the hips move apart by Fp·Tp²/2·(1/mA + 1/mB)
  function plan(mA, mB) {
    const hA = heightOf(mA), hB = heightOf(mB);
    return { hA, hB, ...People.pushOff(hA, hB, Fp * Tp * Tp / 2 * (1 / mA + 1 / mB)) };
  }
  // the pose of a skater h metres tall now
  function pose(h) {
    const P = st.plan;
    if (st.ph === 'idle') return P.upright;
    if (st.ph === 'windUp') return People.mixJoints(P.upright, P.pushing(h, 0), ease(st.t / WIND));
    if (st.ph === 'push') return P.pushing(h, (st.t / Tp) ** 2);        // uniformly accelerated from rest, like the bodies
    return People.mixJoints(P.pushing(h, 1), P.upright, ease(st.t / RISE));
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
      Drawings.landscape(c, W, H, gy, 0, ppm, { ground: 'ice' });
      // fig: a skater with the hip at x (m), facing the other one (dir)
      const fig = (x, m, name, dir, o) => {
        const h = heightOf(m), hh = h * ppm, cx = X(x);
        People.draw(c, cx, gy, hh, { pose: pose(h), dir, skates: true, ...o });
        // labels on the outside (A on the left, B on the right), so they do not overlap when the two are close
        text(c, name + ' · ' + m + ' kg', dir > 0 ? Math.min(cx + 10, W / 2 - 5) : Math.max(cx - 10, W / 2 + 5), gy + 18, { align: dir > 0 ? 'right' : 'left', halo: Drawings.colours().ice, font: UIF });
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
