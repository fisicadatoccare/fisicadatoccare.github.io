/* Chapter covers on the home page and on the drafts page (bozze.html): a small still scene for each chapter (no animation), drawn with the same
   objects (js/drawings.js) and the same people (js/people.js) as the simulations.
   Each scene is designed in a 400 × 280 unit box that is scaled up to cover the figure,
   like an image with object-fit: cover; the parts beyond the edges are cropped.
   Arrows follow the site colours: red for forces, blue for velocities, petrol green for momenta. */
{
  const { C, arrow, alpha } = Lab;

  // background squares, like the squared paper of the simulations
  function squaredPaper(c, W, H) {
    c.strokeStyle = C.grid; c.lineWidth = 1; c.beginPath();
    for (let x = 0.5; x < W; x += 20) { c.moveTo(x, 0); c.lineTo(x, H); }
    for (let y = 0.5; y < H; y += 20) { c.moveTo(0, y); c.lineTo(W, y); }
    c.stroke();
  }
  // floor: a line with a darker strip below, at height y (scene units)
  function floor(c, y) {
    c.fillStyle = alpha(C.obj, 0.1); c.fillRect(-400, y, 1200, 200);
    c.strokeStyle = C.obj; c.lineWidth = 2.5; c.beginPath(); c.moveTo(-400, y); c.lineTo(800, y); c.stroke();
  }

  const SCENE = {
    // Chapter 1: a T-shirt on a clothes line between two pulleys; the two tensions balance its weight.
    // The arrows are in scale: tension T = P / (2 sin θ), with θ = slope of the line
    1(c) {
      const KD = Drawings.colours(), yp = 84, half = 160, sag = 40, y = 236;       // height of the pulleys, half span, sag, ground
      Drawings.landscape(c, 400, 280, y, 0, 60, { ground: 'lawn' });
      for (const s of [-1, 1]) {
        c.fillStyle = KD.metal; c.fillRect(200 + s * half - 4, yp, 8, y - yp);
        Drawings.rope(c, [[200 + s * half, yp - 11], [200 + s * 400, yp + 90]], 4);
        Drawings.pulley(c, 200 + s * half, yp, 11);
      }
      const y0 = yp - 11, ym = y0 + sag, P = 52, L = Math.hypot(half, sag), T = P / (2 * sag / L);
      Drawings.rope(c, [[200 - half, y0], [200, ym], [200 + half, y0]], 4);
      Drawings.laundry(c, 200, ym, 100);
      for (const s of [-1, 1]) arrow(c, 200, ym, 200 + s * T * half / L, ym - T * sag / L, C.F, { width: 6 });
      arrow(c, 200, ym + 62, 200, ym + 62 + P, C.F, { width: 6 });
    },
    // Chapter 2: the plank that sticks out of the terrace with the crate, and the two weights that would turn it opposite ways
    // around the edge
    2(c) {
      const KD = Drawings.colours(), k = 74, x0 = 214, y0 = 138;      // pixels per metre; edge of the terrace
      Drawings.landscape(c, 400, 280, 244, 0, k, { ground: 'lawn' });
      c.fillStyle = KD.wall; c.fillRect(0, y0, x0 - 8, 244 - y0);
      c.fillStyle = KD.stone; c.fillRect(0, y0, x0, 12);
      Drawings.plank(c, x0 - 3.2 * k, y0 - 9, x0 + 1.8 * k, y0 - 9, 9);
      Drawings.crate(c, x0 + 1.05 * k, y0 - 9, 60, 60);
      arrow(c, x0 - 0.7 * k, y0 - 4, x0 - 0.7 * k, y0 + 66, C.F, { width: 6 });
      arrow(c, x0 + 1.05 * k, y0 - 39, x0 + 1.05 * k, y0 + 66, C.F, { width: 6 });
      c.beginPath(); c.arc(x0, y0, 7, 0, Math.PI * 2); c.fillStyle = C.paper; c.fill(); c.strokeStyle = C.ink; c.lineWidth = 3; c.stroke();
    },
    // Chapter 3: a water tank; a wooden cube floats (weight and buoyant force equal and opposite),
    // a submerged cube gets forces from the water on every face, larger at the bottom
    3(c) {
      const KD = Drawings.colours(), ys = 110, yb = 250;
      Drawings.tank(c, 40, 70, 360, yb, ys);
      // floating cube, half submerged
      c.fillStyle = KD.wood; c.beginPath(); Drawings.rr(c, 90, ys - 30, 60, 60, 4); c.fill();
      // submerged cube, then a film of water over the submerged parts
      const x0 = 230, y0 = 160, s = 50;
      c.fillStyle = KD.paint; c.beginPath(); Drawings.rr(c, x0, y0, s, s, 4); c.fill();
      Drawings.liquid(c, () => c.rect(40, 70, 320, yb - 70), ys, 'water', 0.3);
      // weight and buoyant force of the floating cube; water forces on the faces of the submerged cube
      arrow(c, 112, ys, 112, ys + 62, C.F, { width: 5 });
      arrow(c, 128, ys, 128, ys - 62, C.F, { width: 5 });
      for (const t of [0.25, 0.75]) {
        const xx = x0 + t * s, yy = y0 + t * s, L = 14 + 18 * t;
        arrow(c, xx, y0 - 22, xx, y0 - 2, C.F, { width: 3 });
        arrow(c, xx, y0 + s + 38, xx, y0 + s + 2, C.F, { width: 3 });
        arrow(c, x0 - L - 2, yy, x0 - 2, yy, C.F, { width: 3 });
        arrow(c, x0 + s + L + 2, yy, x0 + s + 2, yy, C.F, { width: 3 });
      }
    },
    // Chapter 4: a person walks along a street leaving a silhouette every second; above, the position-time line drawn by the same walk
    4(c) {
      const KD = Drawings.colours(), y = 244, x = i => 80 + 35 * i, look = { pose: 'walking', ph: 0.9, head: 'pony', torso: 'hoodie', shirt: 'fabric', skin: '#d4a181', shoe: 'tennis' };
      floor(c, y);
      c.strokeStyle = C.obj; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(76, 20); c.lineTo(76, 126); c.lineTo(336, 126); c.stroke();   // axes
      const P = [[0, 118], [1, 94], [2, 70], [3, 70], [4, 48], [5, 26]].map(([i, v]) => [76 + 48 * i, v]);
      c.strokeStyle = KD.fabric; c.lineWidth = 6; c.lineJoin = 'round'; c.beginPath(); P.forEach(p => c.lineTo(...p)); c.stroke();
      for (const p of P) { c.fillStyle = KD.fabric; c.beginPath(); c.arc(p[0], p[1], 7, 0, Math.PI * 2); c.fill(); }
      for (let i = 0; i < 5; i++) People.faded(c, x(i), y, 96, look, 0.15 + 0.1 * i);
      People.draw(c, x(5), y, 96, look);
      arrow(c, x(5) + 26, y - 46, x(5) + 80, y - 46, C.v, { width: 6 });
    },
    // Chapter 5: a car that starts from rest; the marks left at equal time intervals are farther and farther apart (1, 3, 5),
    // the velocity arrows above them grow by the same amount each time, and the acceleration of the car stays the same
    5(c) {
      const y = 226, x0 = 52, d = 25;
      Drawings.landscape(c, 400, 280, y, 2, 80, { ground: 'road' });
      for (let i = 0; i <= 3; i++) {
        const x = x0 + d * i * i;
        c.fillStyle = C.ink; c.beginPath(); c.arc(x, y + 20, 6, 0, Math.PI * 2); c.fill();
        if (i) arrow(c, x, y - 80 - i * 24, x + 30 * i, y - 80 - i * 24, i < 3 ? alpha(C.v, 0.6) : C.v, { width: 6 });
      }
      const x = x0 + 9 * d;
      Drawings.car(c, x + 62, y, 138, 'fabric', 0.6);
      arrow(c, x, y - 66, x + 62, y - 66, C.a, { width: 6 });
    },
    // Chapter 7: the person who pushes the crate in the simulation on Aristotle, in the same landscape and with the same proportions
    // (person 1.7 m tall, crate 1 m wide); the force of the hands (red) and the velocity of the crate (blue) are added.
    // Step phase: just after the front foot has landed, when it lies flat and clear of the crate
    7(c) {
      const ppm = 104, y = 240, h = 1.7 * ppm, xc = 212;             // pixels per metre, ground, height of the person, left side of the crate
      const o = { pose: 'pushing', ph: 1.5 * Math.PI + 0.4, head: 'curly', torso: 'turtleneck', shirt: 'paint', skin: '#a66a4a', shoe: 'tennis' };
      Drawings.landscape(c, 400, 280, y, 16 - xc / ppm, ppm);        // crate at a joint between two slabs; at 16 m no cloud is right above the head
      const hand = People.hand(h, o);
      Drawings.crate(c, xc + ppm / 2, y, ppm, ppm);
      People.draw(c, xc - hand.x, y, h, o);
      arrow(c, xc + 4, y + hand.y, xc + 74, y + hand.y, C.F, { width: 6 });
      arrow(c, xc + 17, y - ppm - 22, xc + 87, y - ppm - 22, C.v, { width: 6 });
    },
    // Chapter 8: the girl on the moving cart throws the ball straight up; seen from the ground the ball traces a parabola
    8(c) {
      c.strokeStyle = alpha(C.muted, 0.45); c.lineWidth = 3; c.beginPath();
      for (let x = 40; x < 400; x += 80) { c.moveTo(x, 236); c.lineTo(x, 150); }          // poles along the railway
      c.stroke();
      floor(c, 236);
      Drawings.platform(c, 110, 290, 236, 196, 0.4);
      const h = 92, mn = People.hand(h, { pose: 'throwing' }), xp = 180;
      People.draw(c, xp, 196, h, { pose: 'throwing', head: 'pony', torso: 'hoodie', shirt: 'fabric', skin: '#d4a181', shoe: 'tennis' });
      // parabola seen from the ground: blue dots growing stronger, from the hand up to the ball
      const x0 = xp + mn.x - 110, y0 = 196 + mn.y;                   // launch point, 110 units further back
      for (let i = 0; i <= 10; i++) {
        const t = i / 10, x = x0 + 110 * t * 0.8, y = y0 - 4 * 70 * t * 0.8 * (1 - t * 0.8);
        c.fillStyle = alpha(C.v, 0.15 + 0.6 * t); c.beginPath(); c.arc(x, y, 3, 0, Math.PI * 2); c.fill();
      }
      Drawings.ball(c, x0 + 110 * 0.85, y0 - 4 * 70 * 0.85 * 0.15 - 4, 9, 0.6);
      arrow(c, 300, 176, 350, 176, C.v, { width: 6 });
    },
    // Chapter 9: a crate on an inclined plane with its weight and the weight's components; at the top, a pulley with a hanging mass
    9(c) {
      const KD = Drawings.colours();
      c.fillStyle = KD.wall; c.beginPath(); c.moveTo(40, 240); c.lineTo(300, 240); c.lineTo(300, 90); c.closePath(); c.fill();
      c.strokeStyle = C.obj; c.lineWidth = 2.5; c.beginPath(); c.moveTo(0, 240); c.lineTo(400, 240); c.stroke();
      const a = Math.atan2(150, 260);                                  // slope angle
      c.save(); c.translate(176, 166); c.rotate(-a); Drawings.crate(c, 0, 0, 52, 44); c.restore();
      const cx = 176 - Math.sin(a) * 22, cy = 166 - Math.cos(a) * 22; // centre of the crate
      // rope from the crate to the pulley, then down to the hanging mass
      const R = 14;
      Drawings.rope(c, [[cx + Math.cos(a) * 26, cy - Math.sin(a) * 26], [316 - R * Math.sin(a), 84 - R * Math.cos(a)]]);
      Drawings.rope(c, [[316 + R, 84], [316 + R, 172]]);
      c.strokeStyle = KD.metal; c.lineWidth = 4; c.beginPath(); c.moveTo(300, 92); c.lineTo(316, 84); c.stroke();
      Drawings.pulley(c, 316, 84, R * 1.1, 0.5);
      Drawings.block(c, 316 + R, 202, 30, 30);
      // weight (solid red) and its components parallel and perpendicular to the plane (dashed)
      const P = 100;
      arrow(c, cx, cy, cx, cy + P, C.F, { width: 6 });
      const pp = P * Math.sin(a), pn = P * Math.cos(a);
      arrow(c, cx, cy, cx - Math.cos(a) * pp, cy + Math.sin(a) * pp, alpha(C.F, 0.75), { width: 4, dash: [8, 6] });
      arrow(c, cx, cy, cx + Math.sin(a) * pn, cy + Math.cos(a) * pn, alpha(C.F, 0.75), { width: 4, dash: [8, 6] });
    },
    // Chapter 10: a cart on a track with two hills; the dashed line is the starting height, and at the cart the column splits it
    // into potential energy (up to the track) and kinetic energy (from the track to the line), with the colours of the chapter
    10(c) {
      const KD = Drawings.colours(), y0 = 236, y = x => 158 - 56 * Math.cos((x - 40) / 38) * (1 - (x - 40) / 900) + (x - 40) * 0.05;
      const track = () => { for (let x = -40; x <= 440; x += 4) c.lineTo(x, y(x)); };
      c.fillStyle = KD.hill; c.beginPath(); c.moveTo(-40, y0); track(); c.lineTo(440, y0); c.closePath(); c.fill();
      floor(c, y0);
      const xc = 122, yc = y(xc), hs = y(40);                          // cart, and starting height
      c.fillStyle = KD.fabric; c.fillRect(xc - 8, yc, 16, y0 - yc);
      c.fillStyle = KD.paint; c.fillRect(xc - 8, hs, 16, yc - hs);
      c.strokeStyle = C.muted; c.lineWidth = 2; c.setLineDash([8, 6]); c.beginPath(); c.moveTo(-40, hs); c.lineTo(440, hs); c.stroke(); c.setLineDash([]);
      c.strokeStyle = C.obj; c.lineWidth = 6; c.lineJoin = 'round'; c.beginPath(); track(); c.stroke();
      const slope = Math.atan((y(xc + 1) - y(xc - 1)) / 2);
      c.save(); c.translate(xc, yc - 3); c.rotate(slope); Drawings.cart(c, 0, 0, 58, 20, 0.5); c.restore();
      arrow(c, xc + 38 * Math.cos(slope), yc - 20 + 38 * Math.sin(slope), xc + 100 * Math.cos(slope), yc - 20 + 100 * Math.sin(slope), C.v, { width: 6 });
    },
    // Chapter 11: the person on the ice throws a ball and slides the other way; the two momenta (petrol green) are equal and opposite
    11(c) {
      const y = 236, ppm = 92, h = 1.7 * ppm, x = 246;                  // ice, pixels per metre, height and position of the person
      Drawings.landscape(c, 400, 280, y, 0, ppm, { ground: 'ice' });
      // arms stretched after the throw, both hands forward (format of People.joints)
      const pose = { ...People.joints({ pose: 'standing' }), hands: [{ x: 0.3, y: 0.75 }, { x: 0.31, y: 0.72 }], lean: 0.08, palm: 0 };
      People.draw(c, x, y, h, { pose, dir: -1, head: 'curly', torso: 'turtleneck', shirt: 'paint', skin: '#a66a4a', shoe: 'tennis' });
      const yb = y - 0.72 * h, xb = 128;                               // ball
      Drawings.ball(c, xb, yb, 17, 0.6, 'hot');
      arrow(c, xb - 22, yb, xb - 98, yb, C.p, { width: 7 });
      arrow(c, x + 26, yb, x + 102, yb, C.p, { width: 7 });
    },
    // Chapter 14: a bottle with holes at three heights; the jets follow Torricelli's law (v ∝ √depth)
    // and land on the table at distance 2√(d · y), with d = depth below the free surface and y = height of the hole
    14(c) {
      const KD = Drawings.colours(), water = KD.water || KD.glass;
      const yT = 236, x0 = 100, w = 56, level = 156;                   // table, bottle, water level
      c.strokeStyle = C.obj; c.lineWidth = 2.5; c.beginPath(); c.moveTo(-400, yT); c.lineTo(800, yT); c.stroke();
      const xr = x0 + w;
      for (const y of [36, 84, 132]) {
        const d = level - y, R = 2 * Math.sqrt(d * y);
        c.strokeStyle = water; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath();
        for (let i = 0; i <= 20; i++) { const s = i / 20; c.lineTo(xr + R * s, yT - y + y * s * s); }
        c.stroke();
        arrow(c, xr + 4, yT - y - 14, xr + 4 + 5 * Math.sqrt(d), yT - y - 14, C.v, { width: 5 });
      }
      c.fillStyle = alpha(KD.glass, 0.5); c.beginPath(); Drawings.rr(c, x0, yT - 176, w, 176, 8); c.fill();
      c.fillStyle = water; c.fillRect(x0 + 3, yT - level, w - 6, level - 3);
      c.strokeStyle = KD.metal; c.lineWidth = 3; c.beginPath(); Drawings.rr(c, x0, yT - 176, w, 176, 8); c.stroke();
    },
    // Chapter "Dinamica dei corpi in rotazione" (key "rotation"): ball, disc and ring rolling down a slope, where they are
    // after the same time: the distances from the start are proportional to 1/(1 + β), with I = β m r²
    rotation(c) {
      const KD = Drawings.colours(), th = 0.3, cs = Math.cos(th), sn = Math.sin(th), x0 = 58, y0 = 118, r = 27, y = 258;
      Drawings.room(c, 400, 280, y, 0, 60);
      const at = (s, up) => [x0 + s * cs + up * sn, y0 + s * sn - up * cs];
      c.fillStyle = KD.wood; c.beginPath(); c.moveTo(...at(-90, 0)); c.lineTo(...at(400, 0)); c.lineTo(at(400, 0)[0], 400); c.lineTo(at(-90, 0)[0], 400); c.closePath(); c.fill();
      for (const [kind, beta] of [['ring', 1], ['disc', 0.5], ['sphere', 0.4]]) {
        const s = 330 / (1 + beta) + (kind === 'sphere' ? 38 : 0) - 110, [x, yb] = at(s, r);   // the ball is moved a little ahead, so as not to cover the disc
        Drawings.roller(c, x, yb, r, s / r, kind);
        const [xa, ya] = at(s, 2 * r + 13), L = 72 / (1 + beta);
        arrow(c, xa - 14 * cs, ya - 14 * sn, xa + (L - 14) * cs, ya + (L - 14) * sn, C.v, { width: 6 });
      }
    },
    // Chapter "I moti nel piano" (key "plane", so that it does not depend on the numbering): a free throw, with the ball
    // drawn at equal time intervals along its parabola and the velocity tangent to the path
    plane(c) {
      const ppm = 50, y = 244, x0 = 108, h = 1.8 * ppm;               // pixels per metre, ground, feet of the player
      Drawings.landscape(c, 400, 280, y, 0, ppm, { ground: 'road' });
      const stand = People.joints({ pose: 'standing' });
      const o = { pose: { ...stand, lean: 0.05, palm: 0, hands: [{ x: 0.17, y: 1.1 }, { x: 0.15, y: 1.1 }] }, head: 'short-1', torso: 'tshirt', shirt: 'paint', skin: '#a66a4a', shoe: 'tennis' };
      People.draw(c, x0, y, h, o);
      const m = People.hand(h, o), xs = x0 + m.x + 3, ys = y + m.y - 7, xr = 284, yr = y - 3.05 * ppm;
      Drawings.hoop(c, xr, yr, y, ppm);
      // parabola through the hands and the rim, with its top at yt: x grows evenly in time
      const yt = 46, a = Math.sqrt(ys - yt), b = Math.sqrt(yr - yt), at = t => [xs + (xr - xs) * t, yt + (t * (a + b) - a) ** 2];
      for (let i = 0; i <= 10; i++) { const [px, py] = at(i / 10); c.fillStyle = alpha(C.v, 0.25 + 0.05 * i); c.beginPath(); c.arc(px, py, 3, 0, Math.PI * 2); c.fill(); }
      const [bx, by] = at(0.3), [nx, ny] = at(0.31), L = Math.hypot(nx - bx, ny - by);
      Drawings.ball(c, bx, by, 8, 0.5, 'hot');
      arrow(c, bx, by, bx + (nx - bx) / L * 60, by + (ny - by) / L * 60, C.v, { width: 6 });
    },
    // Chapter "La gravitazione" (key "gravity", so that it does not depend on the numbering): the cannon on the mountain,
    // a shot that falls, one that goes into orbit, and the Moon. The sky is dark in both themes, like space in the simulations
    gravity(c) {
      const KD = Drawings.colours(), x = 200, y = 172, r = 84, top = 1.12 * r;
      c.fillStyle = '#0a1330'; c.fillRect(-400, -400, 1200, 1200);
      c.fillStyle = '#f3efd9';
      for (let i = 1; i < 60; i++) { c.globalAlpha = 0.3 + 0.15 * (i % 4); c.beginPath(); c.arc((i * 0.7549) % 1 * 400, (i * 0.5698) % 1 * 280, 0.8 + 0.3 * (i % 3), 0, Math.PI * 2); c.fill(); }
      c.globalAlpha = 1;
      c.strokeStyle = 'rgba(98,160,255,.55)'; c.lineWidth = 3; c.setLineDash([7, 7]);
      c.beginPath(); c.arc(x, y, top, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.moveTo(x, y - top); c.quadraticCurveTo(x + 52, y - top, x + 66, y - 52); c.stroke(); c.setLineDash([]);
      c.fillStyle = KD.stone; c.beginPath(); c.moveTo(x - 17, y - r + 3); c.lineTo(x - 5, y - top + 4); c.lineTo(x + 5, y - top + 4); c.lineTo(x + 17, y - r + 3); c.closePath(); c.fill();
      Drawings.earth(c, x, y, r, 0.6);
      Drawings.cannon(c, x - 3, y - top + 5, 30);
      const a = 0.95, bx = x + top * Math.sin(a), by = y - top * Math.cos(a);   // ball in orbit, with its velocity tangent to the circle
      arrow(c, bx, by, bx + 62 * Math.cos(a), by + 62 * Math.sin(a), '#62a0ff', { width: 6 });
      c.fillStyle = KD.hot; c.beginPath(); c.arc(bx, by, 7, 0, Math.PI * 2); c.fill();
      Drawings.rockyGlobe(c, 338, 58, 23);
    },
    // Chapter 15: a pot of water boiling on a burner, with a thermometer, and an ice cube melting on a saucer
    15(c) {
      const KD = Drawings.colours();
      floor(c, 236);
      const yg = Drawings.burner(c, 175, 236, 120, 0.9, 0.4);
      Drawings.pot(c, 175, yg, 140, 86, yg - 60, KD.hot);
      c.fillStyle = 'rgba(255,255,255,.7)';
      for (const [x, y, r] of [[135, yg - 20, 3], [165, yg - 34, 4], [197, yg - 14, 3], [215, yg - 40, 2.5], [153, yg - 50, 2.5]]) { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); }
      c.strokeStyle = alpha(C.muted, 0.6); c.lineWidth = 4; c.lineCap = 'round';
      for (const x of [145, 175, 205]) { c.beginPath(); for (let k = 0; k <= 10; k++) { const yy = yg - 96 - k * 6, xx = x + 6 * Math.sin(k * 0.7 + x); k ? c.lineTo(xx, yy) : c.moveTo(xx, yy); } c.stroke(); }
      Drawings.thermometer(c, 221, yg - 150, yg - 16, yg - 110, 7);
      c.fillStyle = KD.light; c.beginPath(); c.ellipse(290, 232, 40, 5, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = alpha(KD.water, 0.8); c.beginPath(); c.ellipse(290, 228, 30, 4, 0, 0, Math.PI * 2); c.fill();
      Drawings.iceCube(c, 290, 214, 26, 0.15);
    },
    // Chapter 16: a candle, a converging lens and the upside-down image on a screen, with the three principal rays.
    // The image is where the rays really meet: 1/p + 1/q = 1/f, with p = 130 and f = 66 units
    16(c) {
      const KD = Drawings.colours(), y0 = 142, x0 = 196, p = 130, f = 66, q = p * f / (p - f), h = 92, hi = h * q / p;
      c.strokeStyle = C.muted; c.lineWidth = 2; c.setLineDash([8, 6]); c.beginPath(); c.moveTo(-400, y0); c.lineTo(800, y0); c.stroke(); c.setLineDash([]);
      c.fillStyle = KD.wall; c.fillRect(x0 + q, y0 - 110, 9, 226);     // screen
      c.strokeStyle = KD.ray; c.lineWidth = 4; c.lineJoin = 'round';
      for (const y of [h, 0, -hi]) { c.beginPath(); c.moveTo(x0 - p, y0 - h); c.lineTo(x0, y0 - y); c.lineTo(x0 + q, y0 + hi); c.stroke(); }
      Drawings.lens(c, x0, y0, 112, 13);
      Drawings.candle(c, x0 - p, y0, h);
      Drawings.candle(c, x0 + q, y0, -hi);
    }
  };

  for (const pic of document.querySelectorAll('.chap .pic[data-cover]')) {
    const scene = SCENE[pic.dataset.cover];
    const S = Lab.create(pic, {
      draw(S, c) {
        const { W, H } = S;
        squaredPaper(c, W, H);
        // the 400 × 280 scene covers the whole figure: scale k and centring
        const k = Math.max(W / 400, H / 280);
        c.save(); c.translate((W - 400 * k) / 2, (H - 280 * k) / 2); c.scale(k, k);
        scene(c);
        c.restore();
      }
    });
    // the canvas fills the figure without widening it (the same rule is in css/style.css: here it also holds with an old cached stylesheet)
    S.cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block';
  }
}
