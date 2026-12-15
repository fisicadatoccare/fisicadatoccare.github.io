/* Chapter covers on the home page: a small still scene for each chapter (no animation), drawn with the same
   objects (js/disegni.js) and the same people (js/persone.js) as the simulations.
   Each scene is designed in a 400 × 280 unit box that is scaled up to cover the figure,
   like an image with object-fit: cover; the parts beyond the edges are cropped.
   Arrows follow the site colours: red for forces, blue for velocities. */
{
  const { C, arrow, alpha } = Lab;

  // background squares, like the squared paper of the simulations
  function quadretti(c, W, H) {
    c.strokeStyle = C.grid; c.lineWidth = 1; c.beginPath();
    for (let x = 0.5; x < W; x += 20) { c.moveTo(x, 0); c.lineTo(x, H); }
    for (let y = 0.5; y < H; y += 20) { c.moveTo(0, y); c.lineTo(W, y); }
    c.stroke();
  }
  // floor: a line with a darker strip below, at height y (scene units)
  function pavimento(c, y) {
    c.fillStyle = alpha(C.obj, 0.1); c.fillRect(-400, y, 1200, 200);
    c.strokeStyle = C.obj; c.lineWidth = 2.5; c.beginPath(); c.moveTo(-400, y); c.lineTo(800, y); c.stroke();
  }

  const SCENE = {
    // Chapter 1: a person pushes a crate; the force of the hand (red) and the velocity of the crate (blue)
    1(c) {
      pavimento(c, 236);
      const o = { posa: 'spinge', ph: 0.8, testa: 'pony', busto: 'felpa', maglia: 'vernice', pelle: '#d4a181', scarpa: 'tennis' };
      const h = 175, mn = Persone.mano(h, o), xc = 250;              // xc = left side of the crate
      Persone.disegna(c, xc - mn.x, 236, h, o);
      Disegni.cassa(c, xc + 55, 236, 110, 100);
      arrow(c, xc + 4, 160, xc + 74, 160, C.F, { width: 6 });
      arrow(c, xc + 18, 112, xc + 88, 112, C.v, { width: 6 });
    },
    // Chapter 2: the girl on the moving cart throws the ball straight up; seen from the ground the ball traces a parabola
    2(c) {
      c.strokeStyle = alpha(C.muted, 0.45); c.lineWidth = 3; c.beginPath();
      for (let x = 40; x < 400; x += 80) { c.moveTo(x, 236); c.lineTo(x, 150); }          // poles along the railway
      c.stroke();
      pavimento(c, 236);
      Disegni.pianale(c, 110, 290, 236, 196, 0.4);
      const h = 92, mn = Persone.mano(h, { posa: 'lancia' }), xp = 180;
      Persone.disegna(c, xp, 196, h, { posa: 'lancia', testa: 'pony', busto: 'felpa', maglia: 'stoffa', pelle: '#d4a181', scarpa: 'tennis' });
      // parabola seen from the ground: blue dots growing stronger, from the hand up to the ball
      const x0 = xp + mn.x - 110, y0 = 196 + mn.y;                   // launch point, 110 units further back
      for (let i = 0; i <= 10; i++) {
        const t = i / 10, x = x0 + 110 * t * 0.8, y = y0 - 4 * 70 * t * 0.8 * (1 - t * 0.8);
        c.fillStyle = alpha(C.v, 0.15 + 0.6 * t); c.beginPath(); c.arc(x, y, 3, 0, Math.PI * 2); c.fill();
      }
      Disegni.palla(c, x0 + 110 * 0.85, y0 - 4 * 70 * 0.85 * 0.15 - 4, 9, 0.6);
      arrow(c, 300, 176, 350, 176, C.v, { width: 6 });
    },
    // Chapter 3: a crate on an inclined plane with its weight and the weight's components; at the top, a pulley with a hanging mass
    3(c) {
      const KD = Disegni.colori();
      c.fillStyle = KD.muro; c.beginPath(); c.moveTo(40, 240); c.lineTo(300, 240); c.lineTo(300, 90); c.closePath(); c.fill();
      c.strokeStyle = C.obj; c.lineWidth = 2.5; c.beginPath(); c.moveTo(0, 240); c.lineTo(400, 240); c.stroke();
      const a = Math.atan2(150, 260);                                  // slope angle
      c.save(); c.translate(176, 166); c.rotate(-a); Disegni.cassa(c, 0, 0, 52, 44); c.restore();
      const cx = 176 - Math.sin(a) * 22, cy = 166 - Math.cos(a) * 22; // centre of the crate
      // rope from the crate to the pulley, then down to the hanging mass
      const R = 14;
      Disegni.fune(c, [[cx + Math.cos(a) * 26, cy - Math.sin(a) * 26], [316 - R * Math.sin(a), 84 - R * Math.cos(a)]]);
      Disegni.fune(c, [[316 + R, 84], [316 + R, 172]]);
      c.strokeStyle = KD.metallo; c.lineWidth = 4; c.beginPath(); c.moveTo(300, 92); c.lineTo(316, 84); c.stroke();
      Disegni.carrucola(c, 316, 84, R * 1.1, 0.5);
      Disegni.blocco(c, 316 + R, 202, 30, 30);
      // weight (solid red) and its components parallel and perpendicular to the plane (dashed)
      const P = 100;
      arrow(c, cx, cy, cx, cy + P, C.F, { width: 6 });
      const pp = P * Math.sin(a), pn = P * Math.cos(a);
      arrow(c, cx, cy, cx - Math.cos(a) * pp, cy + Math.sin(a) * pp, alpha(C.F, 0.75), { width: 4, dash: [8, 6] });
      arrow(c, cx, cy, cx + Math.sin(a) * pn, cy + Math.cos(a) * pn, alpha(C.F, 0.75), { width: 4, dash: [8, 6] });
    },
    // Chapter 4: a water tank; a wooden cube floats (weight and buoyant force equal and opposite),
    // a submerged cube gets forces from the water on every face, larger at the bottom
    4(c) {
      const KD = Disegni.colori(), ys = 110, yb = 250;
      Disegni.vasca(c, 40, 70, 360, yb, ys);
      // floating cube, half submerged
      c.fillStyle = KD.legno; c.beginPath(); Disegni.rr(c, 90, ys - 30, 60, 60, 4); c.fill();
      // submerged cube, then a film of water over the submerged parts
      const x0 = 230, y0 = 160, s = 50;
      c.fillStyle = KD.vernice; c.beginPath(); Disegni.rr(c, x0, y0, s, s, 4); c.fill();
      Disegni.liquido(c, () => c.rect(40, 70, 320, yb - 70), ys, 'acqua', 0.3);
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
    // Chapter 5: a bottle with holes at three heights; the jets follow Torricelli's law (v ∝ √depth)
    // and land on the table at distance 2√(d · y), with d = depth below the free surface and y = height of the hole
    5(c) {
      const KD = Disegni.colori(), acqua = KD.acqua || KD.vetro;
      const yT = 236, x0 = 100, w = 56, liv = 156;                   // table, bottle, water level
      c.strokeStyle = C.obj; c.lineWidth = 2.5; c.beginPath(); c.moveTo(-400, yT); c.lineTo(800, yT); c.stroke();
      const xr = x0 + w;
      for (const y of [36, 84, 132]) {
        const d = liv - y, R = 2 * Math.sqrt(d * y);
        c.strokeStyle = acqua; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath();
        for (let i = 0; i <= 20; i++) { const s = i / 20; c.lineTo(xr + R * s, yT - y + y * s * s); }
        c.stroke();
        arrow(c, xr + 4, yT - y - 14, xr + 4 + 5 * Math.sqrt(d), yT - y - 14, C.v, { width: 5 });
      }
      c.fillStyle = alpha(KD.vetro, 0.5); c.beginPath(); Disegni.rr(c, x0, yT - 176, w, 176, 8); c.fill();
      c.fillStyle = acqua; c.fillRect(x0 + 3, yT - liv, w - 6, liv - 3);
      c.strokeStyle = KD.metallo; c.lineWidth = 3; c.beginPath(); Disegni.rr(c, x0, yT - 176, w, 176, 8); c.stroke();
    }
  };

  for (const pic of document.querySelectorAll('.chap .pic[data-copertina]')) {
    const scena = SCENE[pic.dataset.copertina];
    const S = Lab.create(pic, {
      draw(S, c) {
        const { W, H } = S;
        quadretti(c, W, H);
        // the 400 × 280 scene covers the whole figure: scale k and centring
        const k = Math.max(W / 400, H / 280);
        c.save(); c.translate((W - 400 * k) / 2, (H - 280 * k) / 2); c.scale(k, k);
        scena(c);
        c.restore();
      }
    });
    // the canvas fills the figure without widening it (the same rule is in css/stile.css: here it also holds with an old cached stylesheet)
    S.cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block';
  }
}
