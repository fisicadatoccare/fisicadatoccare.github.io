/* Simulations of the chapter "Applicazioni dei principi della dinamica" (applying the laws of motion).
   Each { } block is an independent simulation, bound to a <div class="fig"> in applicazioni.html.
   Shared conventions (the same as in js/dynamics.js):
   - physical quantities are in SI units (m, s, kg, N); conversion to pixels happens only when drawing;
   - on screen y grows downwards, in the physical world upwards: hence the minus signs;
   - st holds the state of the simulation, step() advances it by dt seconds, draw() draws it;
   - objects (crates, carts, vehicles...) and people are drawn with Drawings (js/drawings.js) and People (js/people.js);
   - force arrows have a scale k (pixels per newton) chosen in each figure;
   - the numeric readout line below the figure (.ro) updates at most ~10 times per second.
   g = 9.8 m/s² throughout the chapter. */
{
const $ = id => document.getElementById(id);
const { C, arrow, text, alpha, num } = Lab;
const UIF = '600 13px "Atkinson Hyperlegible Next", system-ui, sans-serif';
const g = 9.8;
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

// Wooden crate of width w and height h, centred at (cx, cy) and rotated by ang radians (anticlockwise on screen);
// a = opacity (1 = solid). With metal = true it is a metal block instead (the hanging masses).
function box(c, cx, cy, w, h, ang = 0, a = 1, metal = false) {
  c.save();
  c.translate(cx, cy); c.rotate(-ang); c.globalAlpha *= a;
  if (metal) Drawings.block(c, 0, h / 2, w, h); else Drawings.crate(c, 0, h / 2, w, h);
  c.restore();
}

// Cart: painted body of width w and height h with its bottom at height y, centred at cx;
// below, two wheels of radius r ≤ 9 px that touch the ground at y + 2r and turn by rot radians
function cart(c, cx, y, w, h, rot = 0) {
  const r = Math.min(9, h * 0.3);
  for (const dx of [-w * 0.3, w * 0.3]) Drawings.wheel(c, cx + dx, y + r, r, rot);
  c.fillStyle = Drawings.colours().paint; c.beginPath(); Drawings.rr(c, cx - w / 2, y - h, w, h, 6); c.fill();
  c.fillStyle = 'rgba(0,0,0,.12)'; c.fillRect(cx - w / 2 + 6, y - h + 6, w - 12, 2);    // edge of the body
}

// Taut rope along a polyline of points [[x, y], ...], in the rope colour
function chord(c, points) {
  c.strokeStyle = Drawings.colours().rope; c.lineWidth = 2.5; c.lineJoin = 'round'; c.lineCap = 'round';
  c.beginPath(); points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke();
}

// Descriptive label in grey, with a halo in the background colour
const lab = (c, s, x, y, align = 'left', col = C.muted) => text(c, s, x, y, { align, color: col, font: UIF });

/* ---------- S1. Objects on a tilting board (at the top of the page) ----------
   A board L = 1 m long, hinged on the left, is raised from the right end with the slider (0–45°).
   Model: point mass with sliding friction.
   - At rest: it stays still as long as tan α ≤ μs (static friction can balance m g sin α).
   - Moving (downwards): a = g (sin α − μd cos α). If a < 0 it slows down and, when the velocity reaches zero,
     the static condition applies again.
   s = distance (m) travelled along the board from the starting position, near the upper end.
   The coefficients are indicative: coin on wood, eraser on wood, ice on wood. */
{
  const L = 1, S0 = 0.08;
  const ITEMS = [
    { name: 'la moneta', ms: 0.40, md: 0.30, w: 44, h: 9 },
    { name: 'la gomma', ms: 0.75, md: 0.60, w: 54, h: 22 },
    { name: 'il cubetto di ghiaccio', ms: 0.10, md: 0.05, w: 32, h: 32 }
  ];
  let item = ITEMS[0];
  /* drawItem(c, cx, cy, o, al): draws object o centred at (cx, cy), rotated like the board.
     Coin on its edge (golden, with a milled rim), eraser (half light and half coloured),
     ice cube (light blue with a highlight). */
  function drawItem(c, cx, cy, o, tilt) {
    const KD = Drawings.colours(), w = o.w, h = o.h;
    c.save(); c.translate(cx, cy); c.rotate(-tilt);
    const f = (col, x, y, ww, hh, r) => { c.fillStyle = col; c.beginPath(); Drawings.rr(c, x, y, ww, hh, r); c.fill(); };
    if (o === ITEMS[0]) {
      f(KD.paint, -w / 2, -h / 2, w, h, h / 2);
      c.strokeStyle = 'rgba(0,0,0,.22)'; c.lineWidth = 1; c.beginPath();
      for (let x = -w / 2 + 5; x < w / 2 - 3; x += 4) { c.moveTo(x, -h / 2 + 2); c.lineTo(x, h / 2 - 2); }
      c.stroke();
    } else if (o === ITEMS[1]) {
      f(KD.light, -w / 2, -h / 2, w, h, 5);
      c.save(); c.beginPath(); Drawings.rr(c, -w / 2, -h / 2, w, h, 5); c.clip();
      c.fillStyle = KD.fabric; c.fillRect(-w / 2, -h / 2, w * 0.45, h); c.restore();
    } else {
      f(KD.glass, -w / 2, -h / 2, w, h, 5);
      f('rgba(255,255,255,.55)', -w / 2 + 5, -h / 2 + 5, w * 0.35, 4, 2);
      c.strokeStyle = 'rgba(0,0,0,.15)'; c.lineWidth = 1.5; c.beginPath(); Drawings.rr(c, -w / 2, -h / 2, w, h, 5); c.stroke();
    }
    c.restore();
  }
  const st = { s: S0, v: 0, moving: false, atBottom: false, startedAt: null };
  const ro = $('ro-plank');
  const ang = Lab.range('r-plank', v => num(v, 1) + '°');
  const reset = () => { st.s = S0; st.v = 0; st.moving = false; st.atBottom = false; st.startedAt = null; report(); };
  function report() {
    const a = ang(), name = item.name.charAt(0).toUpperCase() + item.name.slice(1);
    let s;
    if (st.atBottom) s = name + ' è arrivata in fondo all\'asse.';
    else if (st.moving) s = name + ' scivola a ' + num(st.v, 2) + ' m/s.';
    else s = name + ' è ferma.';
    if (st.startedAt !== null) s += ' È partita quando l\'asse era inclinata di ' + num(st.startedAt, 1) + '°.';
    // grammatical agreement: «la gomma è arrivata/ferma» is fine, «il cubetto» needs the masculine
    if (item === ITEMS[2]) s = s.replace(/arrivata/g, 'arrivato').replace(/ferma/g, 'fermo').replace(/partita/g, 'partito');
    ro.textContent = 'Inclinazione ' + num(a, 1) + '° · ' + s;
  }
  let roT = 0;
  Lab.create($('fig-plank'), {
    step(S, dt) {
      const tilt = ang() * DEG;
      if (!st.atBottom) {
        if (!st.moving && Math.tan(tilt) > item.ms) { st.moving = true; if (st.startedAt === null) st.startedAt = ang(); }
        if (st.moving) {
          const a = g * (Math.sin(tilt) - item.md * Math.cos(tilt));
          st.v += a * dt;
          if (st.v <= 0) { st.v = 0; st.moving = false; }
          st.s += st.v * dt;
          // end of travel: the object rests against the stop at the bottom of the board
          // the stop is 6 px from the hinge: the object stops when its edge touches it (st.ppm from the drawing)
          const sEnd = L - (item.w / 2 + 6) / (st.ppm || 700);
          if (st.s >= sEnd) { st.s = sEnd; st.v = 0; st.moving = false; st.atBottom = true; }
        }
      }
      roT += dt;
      if (roT > 0.1) { roT = 0; report(); }
    },
    draw(S, c) {
      const { W, H } = S;
      const tilt = ang() * DEG;
      // ppm: pixels per metre, chosen so that the board fits even at 45°
      const ppm = Math.min(W * 0.72, (H - 60) / 0.75) / L;
      st.ppm = ppm;
      const x0 = (W - L * ppm) / 2, y0 = H - 34; // hinge at the bottom left
      const ux = Math.cos(tilt), uy = -Math.sin(tilt); // direction of the board, upwards, on screen
      const x1 = x0 + ux * L * ppm, y1 = y0 + uy * L * ppm;
      Drawings.room(c, W, H, y0 + 8, 0, 80, [[W * 0.1, H * 0.14, Math.min(110, W * 0.2), H * 0.32]]);
      Scenery.indoors(c, W, y0 + 8, [['bookcase', 0.91, 0.5, { wide: true }]]);
      // vertical support (metal rod) lifting the right end
      const KD = Drawings.colours();
      c.strokeStyle = KD.metal; c.lineWidth = 6; c.lineCap = 'round';
      c.beginPath(); c.moveTo(x1, y0 + 8); c.lineTo(x1, y1 + 6); c.stroke();
      // wooden board 10 px thick, rotated around the hinge, with the stop at the bottom
      Drawings.plank(c, x0, y0, x1, y1, 10);
      c.save(); c.translate(x0, y0); c.rotate(-tilt);
      c.fillStyle = KD.wood; c.fillRect(0, -16, 6, 16); c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(0, -16, 6, 16);
      c.restore();
      // angle α at the hinge
      if (tilt > 0.02) {
        c.strokeStyle = C.muted; c.lineWidth = 1.5;
        c.beginPath(); c.arc(x0, y0, 46, -tilt, 0); c.stroke();
        lab(c, 'α', x0 + 56 * Math.cos(tilt / 2), y0 - 56 * Math.sin(tilt / 2) + 2, 'left', C.ink);
      }
      // object: resting on top of the board, at distance d from the hinge
      const d = (L - st.s) * ppm;
      const nx = -uy, ny = ux; // perpendicular to the board (upwards is −n)
      const cx = x0 + ux * d - nx * (item.h / 2), cy = y0 + uy * d - ny * (item.h / 2);
      drawItem(c, cx, cy, item, tilt);
      // velocity, along the board downwards, drawn above the object
      if (st.v > 0.01) {
        const bx = cx - nx * (item.h / 2 + 16), by = cy - ny * (item.h / 2 + 16), Lv = Math.min(st.v * 40, 160);
        arrow(c, bx, by, bx - ux * Lv, by - uy * Lv, C.v, { width: 4, label: ['v'] });
      }
    }
  });
  report();
  seg([...document.querySelectorAll('[data-item]')], b => { item = ITEMS[+b.dataset.item]; reset(); });
  $('b-plank').addEventListener('click', reset);
}

/* ---------- S2. Build the free-body diagram ----------
   A 10 kg crate dragged to the right over a rough floor by a rope pulling with T = 40 N at 30°.
   The four real forces (magnitudes in N, used only for the length of the arrows):
   weight P = m g = 98; tension T = 40; normal N = P − T sin 30° = 78; kinetic friction Fa = μd N with μd = 0.3 → 23.4.
   The other three items in the list are typical mistakes and are not drawn: the button turns red
   and the readout line explains why. The chosen forces appear in the scene (left) and in the diagram (right). */
{
  const m = 10, T = 40, th = 30 * DEG, P = m * g, N = P - T * Math.sin(th), Fa = 0.3 * N;
  const CORRECT = { P: 1, N: 1, T: 1, A: 1 };
  const EXPLAIN = {
    P: 'Giusto: il peso è la forza con cui la Terra attira la cassa.',
    N: 'Giusto: il pavimento sostiene la cassa spingendola verso l\'alto, perpendicolarmente alla superficie.',
    T: 'Giusto: la fune tesa tira la cassa lungo la propria direzione.',
    A: 'Giusto: il pavimento ruvido si oppone allo scivolamento con una forza d\'attrito, rivolta all\'indietro.',
    motion: 'No: chi la eserciterebbe? Nessun corpo spinge la cassa «perché si muove». Per il primo principio il moto non ha bisogno di una forza che lo mantenga.',
    rope: 'No: questa forza agisce sulla fune, non sulla cassa. È la reazione della tensione, e va nel diagramma della fune.',
    floor: 'No: questa forza agisce sul pavimento. È la reazione della forza normale, e non va nel diagramma della cassa.'
  };
  const sel = new Set();
  const ro = $('ro-fbd');
  const btns = [...document.querySelectorAll('#fbd-choices button')];
  const sim = Lab.create($('fig-fbd'), {
    draw(S, c) {
      const { W, H } = S;
      // k: pixels per newton, so that the weight (98 N) takes about a third of the height
      const k = Math.min(H * 0.34, W * 0.2) / P;
      // --- scene, in the left half ---
      const fy = H * 0.62, bw = Math.min(110, W * 0.16), bh = bw * 0.75;
      const cx = W * 0.22, cy = fy - bh / 2;
      c.save(); c.beginPath(); c.rect(0, 0, W / 2 - 10, H); c.clip();
      Drawings.landscape(c, W / 2 - 10, H, fy, 0, 80); Scenery.outdoors(c, W / 2 - 10, fy, [['tree', 0.12, 0.38]]); c.restore();
      box(c, cx, cy, bw, bh);
      // rope towards the hand, at the top right
      // the rope leaves from the right side of the crate, where the tension is applied, and has the same direction (30°)
      const hx = cx + bw / 2 + Math.cos(th) * W * 0.17, hy = cy - Math.sin(th) * W * 0.17;
      chord(c, [[cx + bw / 2, cy], [hx, hy]]);
      // the hand grips the rope: fingers towards the crate, wrist and sleeve beyond the end of the rope
      const ux = Math.cos(th), uy = -Math.sin(th), hp = 360, u = hp / 430;   // (ux, uy) = direction of the rope towards the hand
      c.save(); c.beginPath(); c.rect(0, 0, W / 2 - 10, H); c.clip();                 // the sleeve stays within the scene half
      c.translate(hx, hy); c.rotate(Math.atan2(uy, ux));
      c.fillStyle = Drawings.colours().fabric; c.fillRect(8 * u, -10 * u, Math.hypot(W, H), 20 * u); c.restore();
      People.drawHand(c, hx + ux * 10 * u, hy + uy * 10 * u, Math.atan2(-uy, -ux), hp);
      lab(c, 'mano', hx, hy - 20, 'center');
      // velocity of the crate, above it
      arrow(c, cx - 30, cy - bh / 2 - 20, cx + 30, cy - bh / 2 - 20, C.v, { width: 4, label: ['v'] });
      // --- divider and diagram, in the right half ---
      c.strokeStyle = C.line; c.lineWidth = 1; c.setLineDash([4, 5]);
      c.beginPath(); c.moveTo(W / 2, 14); c.lineTo(W / 2, H - 14); c.stroke(); c.setLineDash([]);
      lab(c, 'scena', 14, 18); lab(c, 'diagramma di corpo libero', W / 2 + 14, 18);
      const dx = W * 0.72, dy = H * 0.5;
      c.strokeStyle = alpha(C.muted, 0.5); c.lineWidth = 1; c.setLineDash([3, 5]);
      c.beginPath(); c.moveTo(W / 2 + 20, dy); c.lineTo(W - 14, dy); c.moveTo(dx, 30); c.lineTo(dx, H - 14); c.stroke(); c.setLineDash([]);
      c.fillStyle = C.obj; c.beginPath(); c.arc(dx, dy, 6, 0, Math.PI * 2); c.fill();
      // draw a force in the scene (with its own point of application) and in the diagram (from the point)
      const both = (key, sx, sy, fx, fy2, label) => {
        if (!sel.has(key)) return;
        arrow(c, sx, sy, sx + fx * k, sy - fy2 * k, C.F, { width: 3.5, label });
        arrow(c, dx, dy, dx + fx * k, dy - fy2 * k, C.F, { width: 3.5, label });
      };
      both('P', cx, cy, 0, -P, ['P']);
      both('N', cx - 14, fy, 0, N, ['N']);
      both('T', cx + bw / 2, cy, T * Math.cos(th), T * Math.sin(th), ['T']);
      both('A', cx, fy - 4, -Fa, 0, ['F', 'att']);
    }
  });
  function update(msg) {
    const correct = [...sel].filter(f => CORRECT[f]).length;
    const wrong = btns.filter(b => b.classList.contains('no')).length;
    let s = msg || 'Scegli dalla lista le forze che agiscono sulla cassa.';
    if (correct === 4 && !wrong) s = 'Diagramma completo: quattro forze, ognuna con il suo autore (la Terra, il pavimento due volte, la fune).';
    else if (!msg) s += ' Forze giuste trovate: ' + correct + ' su 4.';
    ro.textContent = s;
    sim.render();
  }
  btns.forEach(b => b.addEventListener('click', () => {
    const f = b.dataset.f, on = b.getAttribute('aria-pressed') !== 'true';
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    b.classList.remove('ok', 'no');
    if (on) {
      b.classList.add(CORRECT[f] ? 'ok' : 'no');
      if (CORRECT[f]) sel.add(f);
      update(EXPLAIN[f]);
    } else { sel.delete(f); update(); }
  }));
  $('b-fbd').addEventListener('click', () => {
    sel.clear();
    btns.forEach(b => { b.setAttribute('aria-pressed', 'false'); b.classList.remove('ok', 'no'); });
    update();
  });
  update();
}

/* ---------- S3. Crate pulled by a slanted rope: components and normal force ----------
   A 10 kg crate (P = 98 N) on a smooth floor. The rope pulls with a force F at angle α above the horizontal.
   Components: Fx = F cos α, Fy = F sin α. Vertical equilibrium: N = P − F sin α (if it turns negative the crate
   lifts off and N = 0). Horizontally the crate accelerates with a = Fx / m (not animated: the vertical is what matters).
   The arrow tip can be dragged: distance and direction from the centre of the crate give F and α. */
{
  const m = 10, P = m * g;
  const ro = $('ro-rope');
  let sim, geo = null; // geo: centre of the crate (cx, cy) and scale k, saved while drawing for the dragging
  // the update functions act only after the figure (sim) has been created, not during Lab.range
  const F = Lab.range('r-fF', v => v + ' N', () => { if (sim) { report(); sim.render(); } });
  const A = Lab.range('r-fA', v => v + '°', () => { if (sim) { report(); sim.render(); } });
  function report() {
    const f = F(), a = A() * DEG, fx = f * Math.cos(a), fy = f * Math.sin(a), N = P - fy;
    ro.textContent = 'Fx = ' + num(fx, 1) + ' N · Fy = ' + num(fy, 1) + ' N · ' +
      (N > 0 ? 'normale N = 98 − ' + num(fy, 1) + ' = ' + num(N, 1) + ' N' : 'la cassa si stacca dal pavimento: N = 0') +
      ' · in orizzontale a = Fx / m = ' + num(fx / m, 2) + ' m/s²';
  }
  // dragging: the vector from the centre of the crate to the pointer becomes the force of the rope
  const drag = (S, p) => {
    const dx = p.x - geo.cx, dy = geo.cy - p.y;
    setRange('r-fF', Math.round(Math.min(120, Math.hypot(dx, dy) / geo.k)));
    setRange('r-fA', Math.round(Math.max(0, Math.min(90, Math.atan2(dy, dx) / DEG))));
  };
  sim = Lab.create($('fig-rope'), {
    down(S, p) { if (!geo) return false; drag(S, p); },
    move: drag,
    draw(S, c) {
      const { W, H } = S;
      const f = F(), a = A() * DEG, fx = f * Math.cos(a), fy = f * Math.sin(a), N = Math.max(0, P - fy);
      const lift = fy > P;
      // k: pixels per newton; room is needed for 120 N upwards and 98 N downwards
      const cy0 = H * 0.5;
      const k = Math.min((cy0 - 16) / 120, (H - cy0 - 12) / P, (W * 0.55) / 120);
      const bw = Math.min(90, W * 0.2), bh = bw * 0.7;
      const fyl = cy0 + bh / 2; // floor
      const cx = W * 0.3, cy = cy0 - (lift ? 18 : 0); // if it lifts off, the crate rises a little
      geo = { cx, cy, k };
      Drawings.landscape(c, W, H, fyl, 0, 80);
      Scenery.outdoors(c, W, fyl, [['house', 0.74, 0.22], ['tree', 0.88, 0.28]]);
      box(c, cx, cy, bw, bh, 0, 0.45); // semi-transparent crate: the arrows from the centre stay visible
      // rope: from the centre of the crate past the arrow tip
      const ux = Math.cos(a), uy = -Math.sin(a), Lr = Math.max(f * k, 40) + 40;
      chord(c, [[cx + ux * bw * 0.3, cy + uy * bw * 0.3], [cx + ux * Lr, cy + uy * Lr]]);
      // weight and normal force, moved to the left of the centre so they do not overlap the components
      const px = cx - bw * 0.25;
      arrow(c, px, cy, px, cy + P * k, C.F, { width: 3.5, label: ['P'] });
      if (N > 0.5) arrow(c, px, fyl, px, fyl - N * k, C.F, { width: 3.5, label: ['N'] });
      // dashed components and rectangle lines
      if (f > 0) {
        c.strokeStyle = alpha(C.F, 0.45); c.lineWidth = 1.2; c.setLineDash([4, 4]);
        c.beginPath(); c.moveTo(cx + fx * k, cy); c.lineTo(cx + fx * k, cy - fy * k); c.lineTo(cx, cy - fy * k); c.stroke(); c.setLineDash([]);
        if (fx * k > 8) arrow(c, cx, cy, cx + fx * k, cy, alpha(C.F, 0.7), { width: 2.5, dash: [6, 5], label: ['F', 'x'], ldist: 18 });
        if (fy * k > 8) arrow(c, cx, cy, cx, cy - fy * k, alpha(C.F, 0.7), { width: 2.5, dash: [6, 5], label: ['F', 'y'], ldist: 16 });
        arrow(c, cx, cy, cx + fx * k, cy - fy * k, C.F, { width: 4.5, label: ['F'], ldist: 18 });
        // draggable handle on the tip
        c.strokeStyle = C.F; c.lineWidth = 2; c.beginPath(); c.arc(cx + fx * k, cy - fy * k, 11, 0, Math.PI * 2); c.stroke();
      }
      // angle α of the rope
      if (a > 0.03 && f > 0) {
        c.strokeStyle = C.muted; c.lineWidth = 1.5; c.beginPath(); c.arc(cx, cy, 34, -a, 0); c.stroke();
        lab(c, 'α', cx + 44 * Math.cos(a / 2), cy - 44 * Math.sin(a / 2), 'left', C.ink);
      }
      if (lift) text(c, 'la cassa si stacca dal pavimento', cx, fyl + 26, { align: 'center', halo: Drawings.colours().soil, font: UIF });
    }
  });
  report();
}

/* ---------- S4. Push the crate: static and kinetic friction ----------
   A 10 kg crate on wood: μs = 0.50, μd = 0.35, normal N = m g = 98 N.
   Maximum static friction Fs,max = μs N = 49 N; kinetic friction Fd = μd N = 34.3 N.
   - At rest: if the push F ≤ Fs,max friction equals F (it balances the push) and the crate stays still; otherwise it starts.
   - Moving: friction Fd backwards, a = (F − Fd) / m. If the velocity returns to zero, the crate stops
     and the static rule applies again.
   Graph at the bottom: a point (push, friction) every 0.05 s, when something changes.
   «Aumenta piano piano» (increase slowly) raises the push by 6 N per second, up to 70 N. */
{
  const m = 10, N = m * g, FS = 0.5 * N, FD = 0.35 * N;
  // st.f is the push used in the calculations: the slider sets it, the automatic increase makes it grow continuously
  // (the slider has a 0.5 N step and could not follow small increments by itself)
  const st = { x: 0, v: 0, moving: false, att: 0, auto: false, pts: [], tPt: 0, f: 0 };
  const ro = $('ro-push'), out = document.querySelector('output[for="r-push"]');
  let sim;
  Lab.range('r-push', v => num(v, 1) + ' N', v => { st.f = v; });
  $('r-push').addEventListener('input', e => { if (e.isTrusted) st.auto = false; }); // moving the slider by hand stops the automatic increase
  const F = () => st.f;
  function report() {
    const f = F();
    ro.textContent = 'Spinta ' + num(f, 1) + ' N · ' + (st.moving
      ? 'attrito dinamico ' + num(FD, 1) + ' N · la cassa scivola a ' + num(st.v, 2) + ' m/s, accelerazione ' + num((f - FD) / m, 2) + ' m/s²'
      : 'attrito statico ' + num(st.att, 1) + ' N · la cassa è ferma');
  }
  let roT = 0;
  sim = Lab.create($('fig-push'), {
    step(S, dt) {
      if (st.auto) {
        st.f = Math.min(70, st.f + 6 * dt);
        $('r-push').value = st.f; out.textContent = num(st.f, 1) + ' N';
        if (st.f >= 70) st.auto = false;
      }
      const f = F();
      if (!st.moving && f > FS) st.moving = true;
      if (st.moving) {
        st.v += (f - FD) / m * dt;
        if (st.v <= 0) { st.v = 0; st.moving = false; }
        st.x += st.v * dt;
      }
      st.att = st.moving ? FD : Math.min(f, FS);
      // record a graph point if the push has changed since the last point
      st.tPt += dt;
      const last = st.pts[st.pts.length - 1];
      if (st.tPt > 0.05 && (!last || Math.abs(last.f - f) > 0.05 || Math.abs(last.a - st.att) > 0.05)) {
        st.tPt = 0; st.pts.push({ f, a: st.att });
        if (st.pts.length > 1500) st.pts.shift();
      }
      roT += dt;
      if (roT > 0.1) { roT = 0; report(); }
    },
    draw(S, c) {
      const { W, H } = S;
      const f = F();
      // --- scene, in the upper part ---
      const sh = H * 0.42, fy = sh - 22, ppm = Math.max(60, Math.min(110, W / 9));
      const cam = Math.max(0, st.x - 2);
      const hp = Math.min(1.7 * ppm, fy - 22);        // height of the person who pushes
      const bw = Math.min(90, W * 0.18), bh = 0.59 * hp;   // the top of the crate is just above the hands
      const cx = W * 0.4 + (st.x - cam) * ppm, cy = fy - bh / 2;
      Drawings.landscape(c, W, sh, fy, cam, ppm);
      Scenery.outdoors(c, W, fy, [['tree', 0.12, 0.38], ['house', 0.76, 0.3]], cam * ppm);
      // a person pushes the crate with their hands on its left side; they walk only if the crate moves
      const o = { pose: 'pushing', ph: st.x * 4.5, head: 'short-beard', torso: 'jacket', shirt: 'fabric', skin: '#915b3c' };
      if (f > 0) { const mn = People.hand(hp, o); People.draw(c, cx - bw / 2 - mn.x, fy, hp, o); }
      box(c, cx, cy, bw, bh);
      const k = Math.min(1.6, W * 0.3 / 80); // pixels per newton
      // the push F starts from the left side of the crate, where the hands are, and goes through it
      if (f > 0) arrow(c, cx - bw / 2 + 4, cy + bh * 0.15, cx - bw / 2 + 4 + f * k, cy + bh * 0.15, C.F, { width: 4, label: ['F'] });
      if (st.att > 0.2) arrow(c, cx + 10, fy - 5, cx + 10 - st.att * k, fy - 5, C.F, { width: 4, label: ['F', 'att'], ldist: 22 });
      if (st.v > 0.01) arrow(c, cx - 20, cy - bh / 2 - 18, cx - 20 + Math.min(st.v * 40, 150), cy - bh / 2 - 18, C.v, { width: 4, label: ['v'] });
      // --- friction-push graph, in the lower part ---
      const gx0 = 56, gx1 = W - 20, gy0 = H - 34, gy1 = sh + 26;
      const X = v => gx0 + v / 80 * (gx1 - gx0), Y = v => gy0 - v / 60 * (gy0 - gy1);
      c.strokeStyle = C.line; c.lineWidth = 1;
      c.beginPath();
      for (let v = 0; v <= 80; v += 10) { c.moveTo(X(v) + .5, gy0); c.lineTo(X(v) + .5, gy1); }
      for (let v = 0; v <= 60; v += 10) { c.moveTo(gx0, Y(v) + .5); c.lineTo(gx1, Y(v) + .5); }
      c.stroke();
      c.strokeStyle = C.muted; c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(gx0, gy1); c.lineTo(gx0, gy0); c.lineTo(gx1, gy0); c.stroke();
      for (let v = 0; v <= 80; v += 20) lab(c, String(v), X(v), gy0 + 14, 'center');
      for (let v = 0; v <= 60; v += 20) lab(c, String(v), gx0 - 8, Y(v), 'right');
      lab(c, 'spinta (N)', gx1, gy0 - 12, 'right');
      lab(c, 'attrito (N)', gx0 + 8, gy1 + 2);
      // reference lines: friction = push (diagonal), maximum static, kinetic
      c.setLineDash([5, 5]); c.lineWidth = 1.5;
      c.strokeStyle = alpha(C.muted, 0.5); c.beginPath(); c.moveTo(X(0), Y(0)); c.lineTo(X(60), Y(60)); c.stroke();
      c.strokeStyle = alpha(C.F, 0.6);
      c.beginPath(); c.moveTo(gx0, Y(FS)); c.lineTo(gx1, Y(FS)); c.moveTo(gx0, Y(FD)); c.lineTo(gx1, Y(FD)); c.stroke();
      c.setLineDash([]);
      lab(c, 'statico massimo, 49 N', gx1, Y(FS) - 10, 'right');
      lab(c, 'dinamico, 34 N', gx1, Y(FD) + 12, 'right');
      c.fillStyle = alpha(C.F, 0.55);
      for (const p of st.pts) { c.beginPath(); c.arc(X(p.f), Y(p.a), 2.2, 0, Math.PI * 2); c.fill(); }
      c.fillStyle = C.F; c.beginPath(); c.arc(X(f), Y(st.att), 6, 0, Math.PI * 2); c.fill();
    }
  });
  report();
  $('b-push-auto').addEventListener('click', () => { if (F() >= 70) setRange('r-push', 0); st.auto = true; sim.play(); });
  $('b-push-reset').addEventListener('click', () => {
    st.x = 0; st.v = 0; st.moving = false; st.auto = false; st.pts = [];
    setRange('r-push', 0); st.att = 0; report(); sim.render();
  });
}

/* ---------- S5. Resolving the weight on the inclined plane ----------
   A 2 kg block (P = 19.6 N) at rest on a plane inclined at α (5°–70°), of length l (fixed on screen) and height h.
   Weight components: P∥ = P sin α along the plane downwards; P⊥ = P cos α perpendicular to the plane, into the plane.
   The force triangle (P, P⊥ and the parallel one) has the same angles as the triangle of the plane: the angle between P and P⊥ is α.
   The top vertex of the plane can be dragged: the angle of the pointer seen from the bottom vertex gives α. */
{
  const P = 2 * g;
  const ro = $('ro-decompose');
  let sim, geo = null;
  const A = Lab.range('r-sim', v => v + '°', () => { if (sim) { report(); sim.render(); } });
  const tri = $('c-sim-tri');
  tri.addEventListener('change', () => sim.render());
  function report() {
    const a = A() * DEG;
    ro.textContent = 'α = ' + A() + '° · P∥ = P sin α = ' + num(P * Math.sin(a), 1) + ' N · P⊥ = P cos α = ' + num(P * Math.cos(a), 1) +
      ' N · h / l = sin α = ' + num(Math.sin(a), 2);
  }
  const drag = (S, p) => setRange('r-sim', Math.round(Math.max(5, Math.min(70, Math.atan2(geo.ay - p.y, p.x - geo.ax) / DEG))));
  sim = Lab.create($('fig-decompose'), {
    down(S, p) { if (!geo) return false; drag(S, p); },
    move: drag,
    draw(S, c) {
      const { W, H } = S;
      const a = A() * DEG, sa = Math.sin(a), ca = Math.cos(a);
      // length of the plane in pixels: it must fit in width (small α) and in height (large α)
      const lp = Math.min(W * 0.66, (H - 40) / Math.sin(70 * DEG));
      const ax = W * 0.08, ay = H - 26; // bottom left vertex, where the angle α is
      const bx = ax + lp * ca, cyT = ay - lp * sa; // B: right angle at the bottom right; top vertex above B
      geo = { ax, ay };
      const show = tri.checked;
      // triangle of the plane
      c.fillStyle = show ? alpha(C.obj, 0.14) : alpha(C.obj, 0.08);
      c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, ay); c.lineTo(bx, cyT); c.closePath(); c.fill();
      c.strokeStyle = C.obj; c.lineWidth = 2; c.stroke();
      c.strokeStyle = C.obj; c.lineWidth = 1.5; c.strokeRect(bx - 12, ay - 12, 12, 12); // right angle
      lab(c, 'h', bx + 12, (ay + cyT) / 2, 'left', C.ink);
      lab(c, 'l', ax + lp * ca * 0.3 - sa * 16, ay - lp * sa * 0.3 - ca * 16, 'center', C.ink);
      c.strokeStyle = C.muted; c.lineWidth = 1.5; c.beginPath(); c.arc(ax, ay, 40, -a, 0); c.stroke();
      lab(c, 'α', ax + 50 * Math.cos(a / 2), ay - 50 * Math.sin(a / 2), 'left', C.ink);
      // handle on the top vertex
      c.strokeStyle = C.v; c.lineWidth = 2; c.beginPath(); c.arc(bx, cyT, 10, 0, Math.PI * 2); c.stroke();
      // block halfway along the plane; u = direction of the plane upwards, n = outward normal
      const ux = ca, uy = -sa, nx = -sa, ny = -ca, bs = 44;
      const mx = ax + ux * lp * 0.62, my = ay + uy * lp * 0.62;
      const cx = mx + nx * bs / 2, cy = my + ny * bs / 2;
      box(c, cx, cy, bs, bs, a);
      // forces: k pixels per newton
      const k = Math.min(H * 0.27, W * 0.24) / P;
      const pPar = P * sa, pPer = P * ca;
      const tx = cx, ty = cy + P * k; // tip of the weight
      const parX = cx - ux * pPar * k, parY = cy - uy * pPar * k; // tip of P∥ (downwards along the plane)
      const perX = cx - nx * pPer * k, perY = cy - ny * pPer * k; // tip of P⊥ (into the plane)
      if (show) {
        c.fillStyle = alpha(C.F, 0.1);
        c.beginPath(); c.moveTo(cx, cy); c.lineTo(perX, perY); c.lineTo(tx, ty); c.closePath(); c.fill();
        // angle α between P and P⊥, at the centre of the block
        const a0 = Math.PI / 2, a1 = Math.atan2(perY - cy, perX - cx);
        c.strokeStyle = C.F; c.lineWidth = 1.5; c.beginPath(); c.arc(cx, cy, 30, Math.min(a0, a1), Math.max(a0, a1)); c.stroke();
        const am = (a0 + a1) / 2;
        lab(c, 'α', cx + 40 * Math.cos(am), cy + 40 * Math.sin(am), 'center', C.F);
      }
      c.strokeStyle = alpha(C.F, 0.45); c.lineWidth = 1.2; c.setLineDash([4, 4]);
      c.beginPath(); c.moveTo(parX, parY); c.lineTo(tx, ty); c.lineTo(perX, perY); c.stroke(); c.setLineDash([]);
      arrow(c, cx, cy, parX, parY, alpha(C.F, 0.75), { width: 3, dash: [7, 5], label: ['P', '∥'], ldist: 18 });
      arrow(c, cx, cy, perX, perY, alpha(C.F, 0.75), { width: 3, dash: [7, 5], label: ['P', '⊥'], ldist: 18 });
      arrow(c, cx, cy, tx, ty, C.F, { width: 4.5, label: ['P'], ldist: 16 });
    }
  });
  report();
}

/* ---------- S6. Inclined-plane lab with friction ----------
   A 1 kg block on a plane LP = 3 m long, inclined at α. s = position of the lower edge of the block along the plane,
   measured from the bottom; v = velocity along the plane, positive going up.
   Forces along the plane: weight component −m g sin α (downwards); normal N = m g cos α.
   - Going up (v > 0): friction −μd N, so a = −g (sin α + μd cos α).
   - Going down (v < 0): friction +μd N, so a = −g (sin α − μd cos α).
   - At rest: it stays still if m g sin α ≤ μs N, i.e. tan α ≤ μs (static friction equals m g sin α); otherwise it starts down.
   When the velocity would change sign within a step, the block stops and the static rule decides again.
   At both ends there are stops that hold the block.
   The sliders are linked: μd cannot exceed μs (if it does, the other slider follows). */
{
  const m = 1, LP = 3, BL = 0.3, V0 = 4;
  const st = { s: LP - BL, v: 0 };
  const ro = $('ro-incline');
  let sim;
  const A = Lab.range('r-pa', v => num(v, 1) + '°', () => { if (sim) sim.play(); });
  const MS = Lab.range('r-pms', v => num(v, 2), v => { if (sim && v < MD()) setRange('r-pmd', v); });
  const MD = Lab.range('r-pmd', v => num(v, 2), v => { if (sim && v > MS()) setRange('r-pms', v); });
  const comp = $('c-inc-comp');
  comp.addEventListener('change', () => sim.render());
  // forces along the plane (positive upwards) and acceleration, in the current state
  function forces() {
    const tilt = A() * DEG, N = m * g * Math.cos(tilt), par = m * g * Math.sin(tilt); // par: magnitude of P∥
    let att, a;
    if (st.v > 1e-6) { att = -MD() * N; a = (att - par) / m; }
    else if (st.v < -1e-6) { att = MD() * N; a = (att - par) / m; }
    else if (par <= MS() * N + 1e-9) { att = par; a = 0; }        // at rest: static friction balances P∥
    else if (st.s <= 0) { att = MS() * N; a = 0; }                // at the bottom: the stop holds the block
    else { att = MD() * N; a = (att - par) / m; }                 // starts going down
    return { N, par, att, a, still: Math.abs(st.v) < 1e-6 && a === 0 };
  }
  function report() {
    const f = forces(), t = Math.tan(A() * DEG);
    let s;
    if (st.v > 1e-6) s = 'Sale a ' + num(st.v, 2) + ' m/s · attrito dinamico ' + num(-f.att, 2) + ' N verso il basso · accelerazione ' + num(-f.a, 2) + ' m/s² verso il basso';
    else if (st.v < -1e-6) s = 'Scende a ' + num(-st.v, 2) + ' m/s · attrito dinamico ' + num(f.att, 2) + ' N verso l\'alto · accelerazione ' + num(Math.abs(f.a), 2) + ' m/s² ' + (f.a < 0 ? 'verso il basso' : 'verso l\'alto: sta frenando');
    else if (f.a !== 0) s = 'Sta partendo';
    else if (st.s <= 0 && f.par > MS() * f.N) s = 'È in fondo, trattenuto dal fermo';
    else s = 'Fermo: l\'attrito statico (' + num(f.att, 2) + ' N) bilancia P∥; al massimo potrebbe valere μs N = ' + num(MS() * f.N, 2) + ' N';
    ro.textContent = s + ' · tan α = ' + num(t, 2);
  }
  let roT = 0;
  sim = Lab.create($('fig-incline'), {
    step(S, dt) {
      const f = forces();
      let v = st.v + f.a * dt;
      if ((st.v > 0 && v < 0) || (st.v < 0 && v > 0)) v = 0; // reversal: the block stops
      st.v = v; st.s += v * dt;
      if (st.s <= 0) { st.s = 0; if (st.v < 0) st.v = 0; }
      if (st.s >= LP - BL) { st.s = LP - BL; if (st.v > 0) st.v = 0; }
      roT += dt;
      if (roT > 0.1) { roT = 0; report(); }
    },
    draw(S, c) {
      const { W, H } = S;
      const tilt = A() * DEG, sa = Math.sin(tilt), ca = Math.cos(tilt);
      const lp = Math.min(W * 0.8, (H - 90) / Math.sin(45 * DEG)), ppm = lp / LP;
      const ax = W * 0.1, ay = H - 28;
      const ux = ca, uy = -sa, nx = -sa, ny = -ca; // u: along the plane upwards; n: outward normal
      // plane (triangle) and stops at both ends
      Drawings.landscape(c, W, H, ay, 0, 80);
      Scenery.outdoors(c, W, ay, [['tree', 0.93, 0.2, { wide: true }]]);
      c.fillStyle = Drawings.colours().soil;
      c.beginPath(); c.moveTo(ax, ay); c.lineTo(ax + lp * ca, ay); c.lineTo(ax + lp * ca, ay - lp * sa); c.closePath(); c.fill();
      c.strokeStyle = C.obj; c.lineWidth = 2.5; c.beginPath(); c.moveTo(ax, ay); c.lineTo(ax + ux * lp, ay + uy * lp); c.stroke();
      c.lineWidth = 5; c.lineCap = 'round';
      for (const d of [0, lp]) { c.beginPath(); c.moveTo(ax + ux * d, ay + uy * d); c.lineTo(ax + ux * d + nx * 14, ay + uy * d + ny * 14); c.stroke(); }
      if (tilt > 0.02) {
        c.strokeStyle = C.muted; c.lineWidth = 1.5; c.beginPath(); c.arc(ax, ay, 44, -tilt, 0); c.stroke();
        lab(c, 'α', ax + 54 * Math.cos(tilt / 2), ay - 54 * Math.sin(tilt / 2), 'left', C.ink);
      }
      // block
      const bw = BL * ppm, bh = bw * 0.7, d = (st.s + BL / 2) * ppm;
      const px = ax + ux * d, py = ay + uy * d;          // contact point, at the centre of the base
      const cx = px + nx * bh / 2, cy = py + ny * bh / 2;  // centre of the block
      box(c, cx, cy, bw, bh, tilt);
      // forces, with k pixels per newton
      const f = forces(), k = Math.min(H * 0.21, 95) / (m * g);
      if (comp.checked && tilt > 0.02) {
        arrow(c, cx, cy, cx - ux * f.par * k, cy - uy * f.par * k, alpha(C.F, 0.6), { width: 2.5, dash: [6, 5], label: ['P', '∥'], ldist: 16 });
        arrow(c, cx, cy, cx - nx * f.N * k, cy - ny * f.N * k, alpha(C.F, 0.6), { width: 2.5, dash: [6, 5], label: ['P', '⊥'], ldist: 16 });
      }
      arrow(c, cx, cy, cx, cy + m * g * k, C.F, { width: 4, label: ['P'] });
      arrow(c, px, py, px + nx * f.N * k, py + ny * f.N * k, C.F, { width: 4, label: ['N'] });
      if (Math.abs(f.att) > 0.05) {
        const qx = px + nx * 4, qy = py + ny * 4;
        arrow(c, qx, qy, qx + ux * f.att * k, qy + uy * f.att * k, C.F, { width: 4, label: ['F', 'att'], ldist: 22 });
      }
      // velocity and acceleration, above the block, along the plane
      const o1 = bh / 2 + 22, o2 = bh / 2 + 50;
      if (Math.abs(st.v) > 0.02) {
        const sx = cx + nx * o1, sy = cy + ny * o1, Lv = Math.max(-160, Math.min(160, st.v * 32));
        arrow(c, sx, sy, sx + ux * Lv, sy + uy * Lv, C.v, { width: 4, label: ['v'] });
      }
      if (Math.abs(f.a) > 0.02) {
        const sx = cx + nx * o2, sy = cy + ny * o2, La = Math.max(-150, Math.min(150, f.a * 12));
        arrow(c, sx, sy, sx + ux * La, sy + uy * La, C.a, { width: 4, label: ['a'] });
      }
    }
  });
  report();
  $('b-inc-down').addEventListener('click', () => { st.s = LP - BL; st.v = 0; report(); sim.play(); });
  $('b-inc-up').addEventListener('click', () => { st.s = 0; st.v = V0; report(); sim.play(); });
}

/* ---------- S7. Two blocks in contact pushed by a force ----------
   Smooth floor. A hand pushes the rear block with force F; the rear block pushes the front one.
   Whole system: a = F / (mA + mB). Front block alone: contact force Fc = m_front · a.
   Rear block alone: F − Fc = m_rear · a (check). The two contact forces are a third-law pair.
   The floor slides under the blocks to show the motion; every 4 s the run restarts from rest. */
{
  const st = { x: 0, v: 0, t: 0, swap: false };
  const ro = $('ro-contact');
  let sim;
  const F = Lab.range('r-contactF', v => num(v, 1) + ' N', () => { if (sim) { report(); sim.render(); } });
  const MA = Lab.range('r-contactA', v => num(v, 1) + ' kg', () => { if (sim) { report(); sim.render(); } });
  const MB = Lab.range('r-contactB', v => num(v, 1) + ' kg', () => { if (sim) { report(); sim.render(); } });
  // back = the block pushed by the hand (on the left), front = the one on the right
  function vals() {
    const A = { n: 'A', m: MA() }, B = { n: 'B', m: MB() };
    const back = st.swap ? B : A, front = st.swap ? A : B;
    const a = F() / (A.m + B.m);
    return { back, front, a, fc: front.m * a };
  }
  function report() {
    const q = vals();
    ro.textContent = 'a = F / (mA + mB) = ' + num(q.a, 2) + ' m/s² · forza di contatto = m' + q.front.n + ' · a = ' + num(q.fc, 2) +
      ' N (davanti c\'è il blocco ' + q.front.n + ') · sul blocco ' + q.back.n + ': F − contatto = ' + num(F() - q.fc, 2) + ' N = m' + q.back.n + ' · a';
  }
  sim = Lab.create($('fig-contact'), {
    step(S, dt) {
      const q = vals();
      st.t += dt; st.v += q.a * dt; st.x += st.v * dt;
      if (st.t > 4) { st.t = 0; st.v = 0; st.x = 0; }
    },
    draw(S, c) {
      const { W, H } = S;
      const q = vals(), sc = Math.min(1.15, W / 600);
      const k = Math.min(W * 0.2, 150) / 30; // pixels per newton (30 N = maximum push)
      const size = mm => (48 + 11 * mm) * sc;
      const fy = H * 0.5;
      Drawings.landscape(c, W, fy + 30, fy, st.x, 80);
      Scenery.outdoors(c, W, fy, [['tree', 0.12, 0.32], ['cottage', 0.84, 0.28]], st.x * 80);
      const wR = size(q.back.m), wF = size(q.front.m), hR = wR * 0.7, hF = wF * 0.7;
      const x0 = W * 0.55 - (wR + wF) / 2; // left edge of the rear block
      const xi = x0 + wR;                   // contact surface
      box(c, x0 + wR / 2, fy - hR / 2, wR, hR); box(c, xi + wF / 2, fy - hF / 2, wF, hF);
      lab(c, q.back.n + ' · ' + num(q.back.m, 1) + ' kg', x0 + wR / 2, fy - hR - 12, 'center', C.ink);
      lab(c, q.front.n + ' · ' + num(q.front.m, 1) + ' kg', xi + wF / 2, fy - hF - 12, 'center', C.ink);
      // push of the hand, on the left side of the rear block
      const yF = fy - hR / 2;
      if (F() > 0.1) {
        arrow(c, x0 - F() * k - 3, yF, x0 - 3, yF, C.F, { width: 4 });
        Lab.vlabel(c, 'F', x0 - F() * k / 2 - 3, yF - 20, C.F);
      }
      // pair of contact forces, one above the other so they do not overlap
      const hm = Math.min(hR, hF);
      if (q.fc > 0.1) {
        arrow(c, xi, fy - hm * 0.68, xi + q.fc * k, fy - hm * 0.68, C.F, { width: 3.5 });
        arrow(c, xi, fy - hm * 0.3, xi - q.fc * k, fy - hm * 0.3, C.F, { width: 3.5 });
      }
      // common acceleration, above the blocks
      const top = fy - Math.max(hR, hF) - 34;
      if (q.a > 0.01) arrow(c, W * 0.55 - 30, top, W * 0.55 - 30 + Math.min(q.a * 14, 200), top, C.a, { width: 4, label: ['a'] });
      // free-body diagrams, in the lower part
      const dy = fy + 30 + (H - fy - 30) * 0.5;
      c.strokeStyle = C.line; c.lineWidth = 1; c.beginPath(); c.moveTo(16, fy + 30.5); c.lineTo(W - 16, fy + 30.5); c.stroke();
      // fbd: point of the block, name and sum of the forces on two lines, horizontal arrows
      const fbd = (x, name, sum, forces) => {
        c.fillStyle = C.obj; c.beginPath(); c.arc(x, dy, 6, 0, Math.PI * 2); c.fill();
        lab(c, name, x, dy + 34, 'center'); lab(c, sum, x, dy + 52, 'center');
        for (const [val, l] of forces) if (Math.abs(val) > 0.1) arrow(c, x, dy, x + val * k * 0.8, dy, C.F, { width: 3.5, label: l, lside: -14, ldist: 8 });
      };
      fbd(W * 0.27, 'blocco ' + q.back.n + ' (dietro)', num(F(), 1) + ' N − ' + num(q.fc, 1) + ' N', [[F(), ['F']], [-q.fc, ['F', 'contatto']]]);
      fbd(W * 0.73, 'blocco ' + q.front.n + ' (davanti)', num(q.fc, 1) + ' N', [[q.fc, ['F', 'contatto']]]);
    }
  });
  report();
  $('b-contact-swap').addEventListener('click', () => { st.swap = !st.swap; report(); sim.render(); });
}

/* ---------- S8. Train of three carts tied by ropes ----------
   Smooth track, ideal ropes. The force F pulls cart 1 (at the head, on the right); rope 1 ties carts 1 and 2,
   rope 2 ties carts 2 and 3. Masses m1 = m2 = m, m3 = m or 3m (loaded cart).
   Whole system: a = F / (m1 + m2 + m3). Each rope accelerates everything behind it:
   T1 = (m2 + m3) a, T2 = m3 a. The floor slides; every 4 s the run restarts from rest. */
{
  const st = { x: 0, v: 0, t: 0 };
  const ro = $('ro-train');
  let sim;
  const F = Lab.range('r-trF', v => num(v, 1) + ' N', () => { if (sim) { report(); sim.render(); } });
  const M = Lab.range('r-trm', v => num(v, 1) + ' kg', () => { if (sim) { report(); sim.render(); } });
  const loaded = $('c-train-triple');
  loaded.addEventListener('change', () => { report(); sim.render(); });
  function vals() {
    const m1 = M(), m2 = M(), m3 = loaded.checked ? 3 * M() : M();
    const a = F() / (m1 + m2 + m3);
    return { m1, m2, m3, a, T1: (m2 + m3) * a, T2: m3 * a };
  }
  function report() {
    const q = vals();
    ro.textContent = 'a = ' + num(q.a, 2) + ' m/s² · fune 1 (tra i carrelli 1 e 2): T1 = (m2 + m3) a = ' + num(q.T1, 2) +
      ' N · fune 2 (tra i carrelli 2 e 3): T2 = m3 a = ' + num(q.T2, 2) + ' N';
  }
  sim = Lab.create($('fig-train'), {
    step(S, dt) {
      const q = vals();
      st.t += dt; st.v += q.a * dt; st.x += st.v * dt;
      if (st.t > 4) { st.t = 0; st.v = 0; st.x = 0; }
    },
    draw(S, c) {
      const { W, H } = S;
      const q = vals();
      const fy = H * 0.66, cw = Math.min(W * 0.17, 130), gap = Math.min(W * 0.14, 120), ch = cw * 0.5;
      const k = (gap / 2 - 5) / 30; // pixels per newton: with 30 N the two arrows of a rope meet in the middle
      Drawings.landscape(c, W, H, fy + 18, st.x, 80);
      Scenery.outdoors(c, W, fy + 18, [['fir', 0.26, 0.32], ['fir', 0.57, 0.32], ['fir', 0.62, 0.25]], st.x * 80);
      // from the left: cart 3, cart 2, cart 1, then the room for the force F
      const x0 = (W - (3 * cw + 3 * gap)) / 2;
      const left = i => x0 + (3 - i) * (cw + gap); // left edge of cart i (1, 2, 3)
      const ry = fy - ch * 0.5;                    // height of the ropes
      chord(c, [[left(3) + cw, ry], [left(2), ry]]); chord(c, [[left(2) + cw, ry], [left(1), ry]]);
      for (const i of [1, 2, 3]) {
        cart(c, left(i) + cw / 2, fy, cw, ch, st.x * 80 / 9);       // 9 px wheels; 80 px per metre like the floor
        text(c, 'carrello ' + i, left(i) + cw / 2, fy + 46, { align: 'center', halo: Drawings.colours().soil, font: UIF });
      }
      if (loaded.checked) { box(c, left(3) + cw * 0.3, fy - ch - 16, cw * 0.32, 32, 0, 1, true); box(c, left(3) + cw * 0.68, fy - ch - 16, cw * 0.32, 32, 0, 1, true); }
      // tensions: in each rope, one arrow forwards on the rear cart and one backwards on the front cart
      const tens = (iBack, T, name) => {
        const xa = left(iBack) + cw, xb = xa + gap;
        if (T > 0.05) {
          arrow(c, xa, ry - 9, xa + T * k, ry - 9, C.F, { width: 3.5 });
          arrow(c, xb, ry - 9, xb - T * k, ry - 9, C.F, { width: 3.5 });
        }
        lab(c, name + ' = ' + num(T, 1) + ' N', xa + gap / 2, ry - 34, 'center', C.F);
      };
      tens(3, q.T2, 'T2'); tens(2, q.T1, 'T1');
      // force on the head cart
      const xf = left(1) + cw;
      c.strokeStyle = C.muted; c.lineWidth = 2.5; c.beginPath(); c.moveTo(xf, ry); c.lineTo(xf + gap * 0.9, ry); c.stroke();
      if (F() > 0.05) arrow(c, xf, ry - 9, xf + F() * k, ry - 9, C.F, { width: 3.5 });
      lab(c, 'F = ' + num(F(), 1) + ' N', xf + gap / 2, ry - 34, 'center', C.F);
      // common acceleration
      if (q.a > 0.01) arrow(c, W / 2 - 40, 26, W / 2 - 40 + Math.min(q.a * 20, 200), 26, C.a, { width: 4, label: ['a'] });
    }
  });
  report();
}

/* ---------- S9. Block on the table and mass hanging from a pulley ----------
   Block m1 on the table, tied with an ideal rope that runs over an ideal pulley and holds the hanging mass m2.
   Rough table: μs = 0.40, μd = 0.30; smooth table: μ = 0.
   - At rest (after release): it stays still if m2 g ≤ μs m1 g; then static friction = tension = m2 g.
   - Moving: a = (m2 g − μd m1 g) / (m1 + m2); tension T = m2 (g − a), less than the hanging weight.
   d = displacement (m) since release; the run ends after D0 = 1 m, when the block gets close to the pulley.
   «Lascia andare» (let go) brings everything back to the starting position and releases. */
{
  const D0 = 1;
  const st = { d: 0, v: 0, released: false, moving: false, finished: false };
  let rough = true, sim;
  const ro = $('ro-table');
  const M1 = Lab.range('r-tableA', v => num(v, 1) + ' kg', () => { if (sim) { report(); sim.play(); sim.render(); } });
  const M2 = Lab.range('r-tableB', v => num(v, 2) + ' kg', () => { if (sim) { report(); sim.play(); sim.render(); } });
  const mu = () => rough ? { s: 0.4, d: 0.3 } : { s: 0, d: 0 };
  function forces() {
    const m1 = M1(), m2 = M2(), P2 = m2 * g, u = mu();
    if (st.moving) {
      const a = (P2 - u.d * m1 * g) / (m1 + m2);
      return { a, T: m2 * (g - a), att: u.d * m1 * g, P2 };
    }
    return { a: 0, T: P2, att: P2, P2 }; // at rest: tension and static friction balance the hanging weight
  }
  function report() {
    const f = forces(), u = mu(), m1 = M1();
    let s;
    if (!st.released) s = 'Il sistema è tenuto fermo. Peso appeso ' + num(f.P2, 2) + ' N · attrito statico massimo ' + num(u.s * m1 * g, 2) + ' N. Premi «Lascia andare».';
    else if (st.finished) s = 'Corsa finita: il blocco è arrivato alla carrucola.';
    else if (st.moving) s = 'In moto: a = ' + num(f.a, 2) + ' m/s² · tensione ' + num(f.T, 2) + ' N, minore del peso appeso (' + num(f.P2, 2) + ' N) · attrito ' + num(f.att, 2) + ' N';
    else s = 'Fermo: l\'attrito statico (' + num(f.att, 2) + ' N) trattiene il blocco; il massimo è μs m1 g = ' + num(u.s * m1 * g, 2) + ' N. Tensione = peso appeso = ' + num(f.P2, 2) + ' N';
    ro.textContent = s;
  }
  let roT = 0;
  sim = Lab.create($('fig-table'), {
    step(S, dt) {
      if (st.released && !st.finished) {
        if (!st.moving && M2() * g > mu().s * M1() * g) st.moving = true;
        if (st.moving) {
          st.v += forces().a * dt;
          if (st.v <= 0) { st.v = 0; st.moving = false; }
          st.d += st.v * dt;
          if (st.d >= D0) { st.d = D0; st.v = 0; st.moving = false; st.finished = true; }
        }
      }
      roT += dt;
      if (roT > 0.1) { roT = 0; report(); }
    },
    draw(S, c) {
      const { W, H } = S;
      const m1 = M1(), m2 = M2(), f = forces();
      const tY = H * 0.32, xe = W * 0.62, R = 13;
      const bw = (40 + 10 * m1) * Math.min(1, W / 600), bh = bw * 0.6;
      const s2 = 24 + 14 * Math.sqrt(m2);
      const ry = tY - bh / 2;                 // height of the horizontal stretch of rope
      const pcx = xe + 6, pcy = ry + R;       // centre of the pulley
      const ppm = Math.min(170, (xe - W * 0.04 - 20 - bw) / (D0 + 0.05), (H - 30 - pcy - 30 - s2) / (D0 + 0.05));
      // room and table
      Drawings.room(c, W, H, H - 30);
      Scenery.indoors(c, W, H - 30, [['picture', 0.84, 0.2, { up: 0.68 }], ['bookcase', 0.9, 0.36]]);
      Drawings.table(c, W * 0.03, xe, tY, H - 30);
      // pulley, fixed to the edge of the table with a metal bracket; it turns with the rope (angle = distance / radius)
      c.strokeStyle = Drawings.colours().metal; c.lineWidth = 4; c.beginPath(); c.moveTo(xe - 4, tY + 4); c.lineTo(pcx, pcy); c.stroke();
      Drawings.pulley(c, pcx, pcy, R, st.d * ppm / R);
      // positions: the right edge of the block and the top of the hanging mass
      const bxR = pcx - 24 - (D0 - st.d) * ppm, bcx = bxR - bw / 2;
      const hx = pcx + R, hTop = pcy + 26 + st.d * ppm;
      c.strokeStyle = Drawings.colours().rope; c.lineWidth = 2.5;
      c.beginPath(); c.moveTo(bxR, ry); c.lineTo(pcx, ry); c.arc(pcx, pcy, R, -Math.PI / 2, 0); c.lineTo(hx, hTop); c.stroke();
      box(c, bcx, tY - bh / 2, bw, bh);
      box(c, hx, hTop + s2 / 2, s2, s2, 0, 1, true);                 // the hanging mass is a metal block
      lab(c, num(m1, 1) + ' kg', bcx, tY - bh - 12, 'center', C.ink);
      lab(c, num(m2, 2) + ' kg', hx + s2 / 2 + 8, hTop + s2 / 2, 'left', C.ink);
      // forces along the rope (k pixels per newton)
      const k = 4; // pixels per newton
      arrow(c, hx, hTop + s2, hx, hTop + s2 + f.P2 * k, C.F, { width: 3.5, label: ['P', '2'], lside: 14 });
      if (st.released) {
        arrow(c, bxR, ry - 8, bxR + f.T * k, ry - 8, C.F, { width: 3.5, label: ['T'], ldist: 12, lside: -12 });
        arrow(c, hx - 8, hTop, hx - 8, hTop - f.T * k, C.F, { width: 3.5, label: ['T'], lside: -14 });
        if (f.att > 0.05) arrow(c, bcx, tY - 4, bcx - f.att * k, tY - 4, C.F, { width: 3.5, label: ['F', 'att'], ldist: 22 });
      } else {
        lab(c, 'una mano trattiene il blocco', bcx - bw / 2, tY + 26, 'left');
      }
      if (st.v > 0.01) arrow(c, bcx - 30, tY - bh - 34, bcx - 30 + Math.min(st.v * 40, 140), tY - bh - 34, C.v, { width: 4, label: ['v'] });
    }
  });
  report();
  seg([...document.querySelectorAll('[data-surface]')], b => { rough = b.dataset.surface === '1'; report(); sim.play(); sim.render(); });
  $('b-table').addEventListener('click', () => {
    Object.assign(st, { d: 0, v: 0, released: true, moving: false, finished: false });
    report(); sim.play();
  });
}

/* ---------- S10. Atwood machine ----------
   Two masses m1 (left) and m2 (right) hanging from the ends of an ideal rope over an ideal pulley.
   Acceleration: a = g (m2 − m1) / (m1 + m2) (positive if the right one goes down); tension T = 2 g m1 m2 / (m1 + m2).
   Starting from rest: distance d = ½ |a| t². The stopwatch stops when the descending mass has travelled 1.00 m;
   there the motion stops (as if a hand stopped the masses).
   At the start the heavier mass is at the top, so it has one metre of travel ahead of it.
   To mimic a real measurement, g is recomputed from the time rounded to the hundredth of a second. */
{
  const DIST = 1;
  const st = { t: 0, run: false, finished: false };
  const ro = $('ro-atwood');
  let sim;
  const reset = () => { st.t = 0; st.run = false; st.finished = false; };
  const M1 = Lab.range('r-at1', v => num(v, 2) + ' kg', () => { if (sim) { reset(); report(); sim.render(); } });
  const M2 = Lab.range('r-at2', v => num(v, 2) + ' kg', () => { if (sim) { reset(); report(); sim.render(); } });
  function vals() {
    const m1 = M1(), m2 = M2();
    const a = g * (m2 - m1) / (m1 + m2), T = 2 * g * m1 * m2 / (m1 + m2);
    const d = Math.min(DIST, 0.5 * Math.abs(a) * st.t * st.t);
    return { m1, m2, a, T, d };
  }
  function report() {
    const q = vals();
    let s;
    if (Math.abs(q.m1 - q.m2) < 1e-9) s = 'Masse uguali: i due pesi si bilanciano e il sistema resta fermo. Rendi una massa un po\' più grande.';
    else if (!st.run) s = 'Pesi: m1 g = ' + num(q.m1 * g, 2) + ' N, m2 g = ' + num(q.m2 * g, 2) + ' N. Premi «Lascia andare» e cronometra la discesa di 1,00 m.';
    else if (!st.finished) s = 't = ' + num(st.t, 2) + ' s · percorso ' + num(q.d, 2) + ' m · tensione ' + num(q.T, 2) + ' N';
    else {
      const t = Math.round(st.t * 100) / 100, am = 2 * DIST / (t * t);
      const gm = am * (q.m1 + q.m2) / Math.abs(q.m2 - q.m1);
      s = 'Percorso 1,00 m in ' + num(t, 2) + ' s, quindi a = 2d / t² = ' + num(am, 3) + ' m/s² e g = a (m1 + m2) / |m2 − m1| = ' + num(gm, 2) +
        ' m/s². Tensione ' + num(q.T, 2) + ' N, compresa tra i due pesi.';
    }
    ro.textContent = s;
  }
  let roT = 0;
  sim = Lab.create($('fig-atwood'), {
    step(S, dt) {
      const q = vals();
      if (st.run && !st.finished && q.a !== 0) {
        st.t += dt;
        // reaching the metre: the exact time t = √(2 d / |a|) is used so as not to overshoot the mark
        if (0.5 * Math.abs(q.a) * st.t * st.t >= DIST) { st.t = Math.sqrt(2 * DIST / Math.abs(q.a)); st.finished = true; report(); }
      }
      roT += dt;
      if (roT > 0.1 && st.run && !st.finished) { roT = 0; report(); }
    },
    draw(S, c) {
      const { W, H } = S;
      const q = vals();
      const R = Math.min(38, W * 0.08), pcx = W * 0.5, pcy = 22 + R;
      const sz = mm => 24 + 16 * Math.sqrt(mm);     // side of the block in pixels
      const s1 = sz(q.m1), s2 = sz(q.m2), smax = Math.max(s1, s2);
      const yTop = pcy + R + 34;                     // top of the mass that is up
      const ppm = Math.min(300, (H - 30 - yTop - smax - 20) / DIST);
      // position of the top of each mass: the heavier one starts at the top and goes down by d
      const dir = Math.sign(q.m2 - q.m1);            // +1 the right one goes down, −1 the left one, 0 equilibrium
      let top1, top2;
      if (dir === 0) top1 = top2 = yTop + ppm * DIST / 2;
      else {
        const hi = yTop + q.d * ppm, lo = yTop + (DIST - q.d) * ppm;
        if (dir > 0) { top2 = hi; top1 = lo; } else { top1 = hi; top2 = lo; }
      }
      const xl = pcx - R, xr = pcx + R;
      // room, support and pulley
      Drawings.room(c, W, H, H - 30);
      Scenery.indoors(c, W, H - 30, [['picture', 0.17, 0.2, { up: 0.5 }], ['plant', 0.92, 0.2, { wide: true }]]);
      // pulley hanging from the ceiling (y = 6), a little larger than the rope radius R, so the rope runs in the groove;
      // it turns with the rope: angle = distance travelled / radius
      const rot = dir * q.d * ppm / R;
      Drawings.pulley(c, pcx, pcy, R * 1.1, rot, 6);
      // rope
      c.strokeStyle = Drawings.colours().rope; c.lineWidth = 2.5;
      c.beginPath(); c.moveTo(xl, top1); c.lineTo(xl, pcy); c.arc(pcx, pcy, R, Math.PI, 0); c.lineTo(xr, top2); c.stroke();
      // ruler next to the descending mass, from its starting base for 1 m (ticks every 10 cm)
      if (dir !== 0) {
        const sh = dir > 0 ? s2 : s1, side = dir > 0 ? 1 : -1;
        const rx = (dir > 0 ? xr : xl) + side * (sh / 2 + 64), y0 = yTop + sh; // beyond the force arrows
        c.strokeStyle = C.muted; c.lineWidth = 1.5; c.beginPath(); c.moveTo(rx, y0); c.lineTo(rx, y0 + DIST * ppm); c.stroke();
        for (let i = 0; i <= 10; i++) {
          const y = y0 + i * DIST * ppm / 10, l = i % 5 === 0 ? 12 : 6;
          c.beginPath(); c.moveTo(rx, y); c.lineTo(rx + side * l, y); c.stroke();
        }
        c.strokeStyle = C.F; c.lineWidth = 3; c.beginPath(); c.moveTo(rx - 10, y0 + DIST * ppm); c.lineTo(rx + 10, y0 + DIST * ppm); c.stroke();
        lab(c, '0', rx + side * 18, y0, side > 0 ? 'left' : 'right');
        lab(c, '1,00 m', rx + side * 18, y0 + DIST * ppm, side > 0 ? 'left' : 'right', C.F);
      }
      // masses
      box(c, xl, top1 + s1 / 2, s1, s1, 0, 1, true); box(c, xr, top2 + s2 / 2, s2, s2, 0, 1, true);   // metal blocks
      text(c, 'm1', xl, top1 + s1 / 2 + 3, { align: 'center', color: C.ink, halo: alpha(C.paper, 0.5), font: UIF });
      text(c, 'm2', xr, top2 + s2 / 2 + 3, { align: 'center', color: C.ink, halo: alpha(C.paper, 0.5), font: UIF });
      // forces: tension upwards from the top, weight downwards from the base (k pixels per newton)
      const k = 4.5; // pixels per newton
      for (const [x, top, s, mm, sd] of [[xl, top1, s1, q.m1, -1], [xr, top2, s2, q.m2, 1]]) {
        const ox = x + sd * (s / 2 + 14);
        arrow(c, ox, top + s / 2, ox, top + s / 2 - q.T * k, C.F, { width: 3.5, label: ['T'], ldist: 12 });
        arrow(c, ox, top + s / 2, ox, top + s / 2 + mm * g * k, C.F, { width: 3.5, label: ['P'], ldist: 12 });
      }
      // stopwatch
      text(c, 't = ' + num(st.t, 2) + ' s', 16, 26, { font: '600 22px "Atkinson Hyperlegible Next", system-ui, sans-serif', color: C.ink });
    }
  });
  report();
  $('b-atw').addEventListener('click', () => { reset(); st.run = true; report(); sim.play(); });
  $('b-atw-reset').addEventListener('click', () => { reset(); report(); sim.render(); });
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
