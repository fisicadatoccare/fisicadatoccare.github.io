/* Scenery: decorative objects for the backgrounds of the simulations (trees, bushes, houses, street and room furniture...),
   in the same flat style as js/drawings.js, whose colours (--d-* in css/style.css) and basic paths it uses: load it after that file.
   They have no physical role: keep them behind the experiment, away from vectors and labels.
   Every object is called in the same way:
     Scenery.house(c, x, y, h, options)
   (x, y) = middle of the base, resting on the ground (or bottom edge, for things in the sky or on a wall); h = height, all in pixels.
   Options shared by all the objects:
   - haze: 0 (default) to 1, blends the colours into the horizon, for objects far away;
   - air: role of the colour that haze blends into (default 'horizon');
   - flip: true mirrors the object left to right.
   Other options are listed above each object. "Role" options (leaves, walls, roof...) take a colour role of drawings.js.
   Scenery.names lists all the objects.
   To decorate a whole scene, call Scenery.outdoors after Drawings.landscape and Scenery.indoors after Drawings.room (see the end of the file). */
window.Scenery = (() => {
  const { rr, colours, mix } = Drawings;
  const TAU = Math.PI * 2;

  // ---- colours and tools ----

  const circle = (c, x, y, r) => { c.moveTo(x + r, y); c.arc(x, y, r, 0, TAU); };
  const polygon = (c, ...pts) => { pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); };

  /* The brush: like Drawings.pen, but it knows about haze. trace() always builds the path.
     fill(role, trace): filled shape;   line(role, trace, w): stroke w wide;   shade(trace, a): darker area on top of a shape;
     seam(trace, w): thin dark detail;  dot(role, x, y, r): disc;
     round(role, trace, dx, dy): shape lit from the top left. It is filled with a darker colour, then again
       shifted by (-dx, -dy) inside its own outline, so that a dark crescent is left at the bottom right. */
  function brush(c, haze, air = 'horizon') {
    const K = colours();
    const col = role => haze ? mix(K[role], K[air], haze) : K[role];
    const dark = a => 'rgba(15,25,60,' + a * (1 - haze) + ')';
    const B = {
      fill(role, trace) { c.beginPath(); trace(); c.fillStyle = col(role); c.fill(); },
      line(role, trace, w) { c.beginPath(); trace(); c.strokeStyle = col(role); c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.stroke(); },
      shade(trace, a = 0.13) { c.beginPath(); trace(); c.fillStyle = dark(a); c.fill(); },
      seam(trace, w = 1) { c.beginPath(); trace(); c.strokeStyle = dark(0.22); c.lineWidth = w; c.lineCap = 'round'; c.stroke(); },
      dot(role, x, y, r) { B.fill(role, () => circle(c, x, y, r)); },
      round(role, trace, dx = 4, dy = 4) {
        B.fill(role, trace); B.shade(trace, 0.15);
        c.save(); c.beginPath(); trace(); c.clip(); c.translate(-dx, -dy); B.fill(role, trace); c.restore();
      }
    };
    return B;
  }

  // Every object is drawn in its own units: origin at the middle of the base, 100 units tall, y downwards (so heights are negative).
  // item() places it, scales it to the height h and hands it the brush B and the options o
  const item = draw => (c, x, y, h, o = {}) => {
    c.save(); c.translate(x, y); c.scale((o.flip ? -1 : 1) * h / 100, h / 100);
    draw(c, brush(c, o.haze || 0, o.air), o);
    c.restore();
  };

  // glow around a lamp: visible only in the dark theme, where the role glow is not transparent
  function glow(c, x, y, r) {
    const g = c.createRadialGradient(x, y, 0, x, y, r), k = colours().glow;
    g.addColorStop(0, k); g.addColorStop(1, k.replace(/[\d.]+\)$/, '0)'));
    c.fillStyle = g; c.beginPath(); circle(c, x, y, r); c.fill();
  }

  // window with top left corner (x, y): frame, panes (lit in the dark theme) and glazing bars; shutters = role of the shutters, if any
  function pane(c, B, x, y, w, h, shutters) {
    if (shutters) {
      B.fill(shutters, () => { c.rect(x - 0.55 * w, y, 0.5 * w, h); c.rect(x + 1.05 * w, y, 0.5 * w, h); });
      B.seam(() => { for (let i = 1; i < 5; i++) for (const s of [-0.45, 1.15]) { c.moveTo(x + s * w, y + i * h / 5); c.lineTo(x + (s + 0.3) * w, y + i * h / 5); } }, 0.5);
    }
    B.fill('pane', () => c.rect(x, y, w, h));
    B.line('light', () => { c.rect(x, y, w, h); c.moveTo(x + w / 2, y); c.lineTo(x + w / 2, y + h); c.moveTo(x, y + 0.45 * h); c.lineTo(x + w, y + 0.45 * h); }, 0.9);
    B.fill('light', () => c.rect(x - 0.12 * w, y + h, 1.24 * w, 1.6));
  }

  // door with a rounded top (arch = true) or square, base centred at (x, 0)
  function door(c, B, x, w, h, role = 'bark', arch = false) {
    B.fill(role, () => { if (!arch) c.rect(x - w / 2, -h, w, h); else { c.moveTo(x - w / 2, 0); c.lineTo(x - w / 2, w / 2 - h); c.arc(x, w / 2 - h, w / 2, Math.PI, 0); c.lineTo(x + w / 2, 0); } });
    B.dot('paint', x + 0.3 * w, -0.45 * h, 0.07 * w);
  }

  // ---- TREES ----

  // broad-leaved tree. leaves = role of the crown (leaf, pine, hot for autumn...); fruit = role of the fruits, if any
  const tree = item((c, B, { leaves = 'leaf', fruit }) => {
    B.fill('bark', () => { c.moveTo(-5, 0); c.quadraticCurveTo(-2.5, -8, -3, -45); c.lineTo(3, -45); c.quadraticCurveTo(2.5, -8, 5, 0); c.closePath(); });
    B.line('bark', () => { c.moveTo(0, -28); c.lineTo(12, -44); c.moveTo(0, -24); c.lineTo(-11, -38); }, 3);
    B.round(leaves, () => { for (const [x, y, r] of [[-19, -50, 15], [19, -52, 15], [-14, -68, 17], [14, -70, 17], [0, -82, 18], [0, -56, 20]]) circle(c, x, y, r); }, 6, 6);
    B.seam(() => { for (const [x, y] of [[-16, -62], [8, -78], [12, -56]]) { c.moveTo(x - 4, y); c.quadraticCurveTo(x, y + 4, x + 4, y); } }, 1.1);
    if (fruit) for (const [x, y] of [[-22, -52], [-9, -70], [6, -86], [17, -66], [4, -52], [24, -48], [-8, -47]]) B.dot(fruit, x, y, 2.8);
  });

  // old tree with a wide, low crown and a thick trunk
  const oak = item((c, B, { leaves = 'leaf' }) => {
    B.fill('bark', () => { c.moveTo(-11, 0); c.quadraticCurveTo(-5, -8, -6, -28); c.lineTo(-22, -48); c.lineTo(-17, -51); c.lineTo(0, -36); c.lineTo(17, -53); c.lineTo(22, -50); c.lineTo(6, -28); c.quadraticCurveTo(5, -8, 11, 0); c.closePath(); });
    B.round(leaves, () => { for (const [x, y, r] of [[-42, -53, 15], [42, -54, 15], [-28, -67, 19], [28, -68, 19], [-9, -78, 20], [12, -80, 20], [0, -62, 22]]) circle(c, x, y, r); }, 6, 7);
    B.seam(() => { for (const [x, y] of [[-34, -60], [-12, -72], [14, -66], [34, -62], [6, -86]]) { c.moveTo(x - 5, y); c.quadraticCurveTo(x, y + 5, x + 5, y); } }, 1.1);
    B.dot('rubber', 0, -21, 2.4);                                     // hollow in the trunk
  });

  // birch: slim, with a light bark marked by dark dashes
  const birch = item((c, B, { leaves = 'leaf' }) => {
    B.fill('marble', () => polygon(c, [-2.8, 0], [-1.6, -70], [1.6, -70], [2.8, 0]));
    B.seam(() => { for (const [x, y] of [[-2, -6], [0, -14], [-1.8, -21], [0.3, -29]]) { c.moveTo(x, y); c.lineTo(x + 1.8, y); } }, 1.4);
    B.round(leaves, () => { for (const [x, y, r] of [[-9, -46, 10], [9, -43, 9], [-8, -62, 12], [9, -60, 12], [0, -76, 12], [1, -88, 9]]) circle(c, x, y, r); }, 4, 4);
  });

  // cypress: a tall flame-shaped crown
  const cypress = item((c, B) => {
    B.fill('bark', () => c.rect(-1.8, -9, 3.6, 9));
    B.round('pine', () => { c.moveTo(0, -100); c.bezierCurveTo(7, -78, 13, -45, 9, -14); c.quadraticCurveTo(7, -5, 0, -5); c.quadraticCurveTo(-7, -5, -9, -14); c.bezierCurveTo(-13, -45, -7, -78, 0, -100); }, 4, 1);
  });

  // fir with four tiers of branches; snow = true whitens their tips
  const fir = item((c, B, { snow }) => {
    B.fill('bark', () => c.rect(-3, -14, 6, 14));
    for (let i = 0; i < 4; i++) {                                     // from the lowest tier to the top
      const y = -10 - i * 20, w = 29 - i * 5.5, top = i === 3 ? -100 : y - 34;
      B.fill('pine', () => { c.moveTo(0, top); c.quadraticCurveTo(0.35 * w, y - 10, w, y); c.quadraticCurveTo(0, y + 6, -w, y); c.quadraticCurveTo(-0.35 * w, y - 10, 0, top); });
      B.shade(() => { c.moveTo(0, top); c.quadraticCurveTo(0.35 * w, y - 10, w, y); c.quadraticCurveTo(0.5 * w, y + 3, 0.1 * w, y + 3); c.closePath(); }, 0.14);
      if (snow) B.fill('snow', () => { for (const k of [-w, w]) { c.moveTo(0.3 * k, y - 15); c.quadraticCurveTo(0.55 * k, y - 7, k, y); c.quadraticCurveTo(0.8 * k, y + 1, 0.62 * k, y - 2); c.quadraticCurveTo(0.45 * k, y - 1, 0.3 * k, y - 15); } });
    }
    if (snow) B.fill('snow', () => { c.moveTo(0, -100); c.quadraticCurveTo(2, -92, 5, -86); c.quadraticCurveTo(2, -84, 0, -87); c.quadraticCurveTo(-2, -83, -5, -86); c.quadraticCurveTo(-2, -92, 0, -100); });
  });

  // umbrella pine: bare trunk and flat, wide crown
  const umbrellaPine = item((c, B) => {
    B.line('bark', () => { c.moveTo(0, -1); c.quadraticCurveTo(4, -35, 0, -66); c.moveTo(1.5, -46); c.lineTo(20, -70); c.moveTo(1.5, -50); c.lineTo(-20, -70); }, 4);
    B.round('pine', () => { rr(c, -44, -78, 88, 15, 7.5); circle(c, -24, -78, 12); circle(c, 24, -78, 12); c.moveTo(27, -82); c.ellipse(0, -82, 27, 18, 0, 0, TAU); }, 3, 5);
  });

  // palm
  const palm = item((c, B) => {
    B.fill('bark', () => { c.moveTo(-6, 0); c.quadraticCurveTo(-4, -45, 4, -80); c.lineTo(8, -79); c.quadraticCurveTo(2, -45, 3, 0); c.closePath(); });
    B.seam(() => { for (let i = 1; i < 9; i++) { const y = -i * 8.5, x = -1.6 + 0.0011 * y * y; c.moveTo(x - 2.5, y); c.lineTo(x + 2.5, y + 1); } }, 1);
    const leaf = (dx, dy, bend) => () => { c.moveTo(6, -81); c.quadraticCurveTo(6 + dx * 0.5, -81 + dy - bend, 6 + dx, -81 + dy); c.quadraticCurveTo(6 + dx * 0.42, -81 + dy - bend + 13, 6, -81); };
    for (const [dx, dy, b] of [[-26, 24, 24], [26, 24, 24]]) { B.fill('leaf', leaf(dx, dy, b)); B.shade(leaf(dx, dy, b), 0.18); }   // leaves behind
    for (const [dx, dy, b] of [[-38, 6, 16], [38, 6, 16], [-27, -10, 10], [27, -10, 10]]) B.fill('leaf', leaf(dx, dy, b));
    B.dot('wood', 3, -78, 3); B.dot('wood', 9, -77, 3);
  });

  // bare tree, for winter scenes
  const bareTree = item((c, B) => {
    B.fill('bark', () => { c.moveTo(-6, 0); c.quadraticCurveTo(-3, -8, -2.6, -48); c.lineTo(2.6, -48); c.quadraticCurveTo(3, -8, 6, 0); c.closePath(); });
    const branch = (x, y, a, L, w) => {                               // each branch splits into two shorter and thinner ones
      const x1 = x + L * Math.sin(a), y1 = y - L * Math.cos(a);
      B.line('bark', () => { c.moveTo(x, y); c.lineTo(x1, y1); }, w);
      if (w > 1) { branch(x1, y1, a - 0.42, L * 0.72, w * 0.62); branch(x1, y1, a + 0.36, L * 0.74, w * 0.62); }
    };
    branch(0, -46, 0.03, 20, 4.4); branch(0, -36, -0.8, 18, 3); branch(0, -31, 0.85, 17, 3);
  });

  // ---- LOW PLANTS, STONES ----

  // bush; flowers = role of its flowers, if any
  const bush = item((c, B, { leaves = 'leaf', flowers }) => {
    B.round(leaves, () => {
      c.moveTo(-86, 0); c.arc(-56, -30, 38, Math.PI * 0.72, Math.PI * 1.6); c.arc(-4, -54, 46, Math.PI * 1.1, Math.PI * 1.88);
      c.arc(54, -30, 40, Math.PI * 1.4, Math.PI * 0.27); c.closePath();
    }, 8, 12);
    B.seam(() => { for (const [x, y] of [[-50, -36], [0, -62], [44, -38], [-12, -24]]) { c.moveTo(x - 9, y); c.quadraticCurveTo(x, y + 9, x + 9, y); } }, 2.4);
    if (flowers) for (const [x, y] of [[-68, -28], [-42, -52], [-24, -18], [-6, -82], [14, -44], [36, -62], [58, -22], [74, -46]]) { B.dot(flowers, x, y, 7); B.dot('light', x, y, 2.6); }
  });

  // clipped hedge; w = width as a multiple of the height
  const hedge = item((c, B, { w = 3 }) => {
    const L = w * 100;
    B.round('leaf', () => { rr(c, -L / 2, -100, L, 100, 16); }, 9, 9);
    B.seam(() => { for (let i = 0; i < 5 * w; i++) { const x = -L / 2 + 16 + (i * 0.618 % 1) * (L - 40), y = -84 + (i * 0.755 % 1) * 66; c.moveTo(x - 5, y); c.quadraticCurveTo(x, y + 6, x + 5, y); } }, 2.4);
  });

  // tuft of grass
  const grass = item((c, B) => {
    for (const [x, tip, top] of [[-26, -58, -52], [-15, -30, -84], [0, 4, -100], [14, 34, -80], [25, 60, -48]])
      B.fill('leaf', () => { c.moveTo(x - 8, 0); c.quadraticCurveTo(x - 4, top * 0.6, tip, top); c.quadraticCurveTo(x + 9, top * 0.5, x + 8, 0); c.closePath(); });
  });

  // three flowers; petals = roles of the three corollas
  const flowers = item((c, B, { petals = ['paint', 'light', 'hot'] }) => {
    [[-30, -66], [0, -84], [31, -60]].forEach(([x, y], i) => {
      B.line('leaf', () => { c.moveTo(x * 0.3, 0); c.quadraticCurveTo(x * 0.4, y * 0.5, x, y); }, 4);
      B.fill('leaf', () => c.ellipse(x * 0.45 + 7, y * 0.38, 10, 4, -0.6, 0, TAU));
      B.fill(petals[i % petals.length], () => { for (let k = 0; k < 5; k++) circle(c, x + 9 * Math.sin(k * TAU / 5), y - 9 * Math.cos(k * TAU / 5), 7); });
      B.dot(petals[i % petals.length] === 'paint' ? 'bark' : 'paint', x, y, 5.5);
    });
  });

  // reeds, for the bank of a pond or river
  const reeds = item((c, B) => {
    for (const [x, tip, top] of [[-18, -40, -58], [6, -8, -76], [20, 42, -62]])
      B.fill('leaf', () => { c.moveTo(x - 3, 0); c.quadraticCurveTo(x, top * 0.6, tip, top); c.quadraticCurveTo(x + 6, top * 0.5, x + 3, 0); c.closePath(); });
    for (const [x, tip, top] of [[-9, -15, -82], [3, 5, -97], [13, 22, -76]]) {
      B.line('pine', () => { c.moveTo(x, 0); c.quadraticCurveTo(x, top * 0.6, tip, top); }, 2);
      B.fill('bark', () => rr(c, tip - 3, top, 6, 21, 3));
    }
  });

  // rock
  const rock = item((c, B) => {
    B.fill('rock', () => polygon(c, [-80, 0], [-72, -42], [-34, -88], [18, -100], [62, -64], [84, 0]));
    B.shade(() => polygon(c, [18, -100], [62, -64], [84, 0], [30, 0], [38, -52]), 0.16);
    B.shade(() => polygon(c, [-34, -88], [18, -100], [38, -52], [-20, -44]), 0.05);
    B.seam(() => { c.moveTo(-50, -30); c.lineTo(-34, -20); c.lineTo(-30, -6); }, 3);
  });

  // tree stump
  const stump = item((c, B) => {
    B.fill('bark', () => { c.moveTo(-66, 0); c.quadraticCurveTo(-46, -14, -46, -82); c.lineTo(46, -82); c.quadraticCurveTo(46, -14, 66, 0); c.closePath(); });
    B.seam(() => { for (const [x, a, b] of [[-26, -58, -20], [2, -48, -8], [27, -60, -26]]) { c.moveTo(x, a); c.lineTo(x, b); } }, 4);
    B.fill('wood', () => c.ellipse(0, -82, 46, 17, 0, 0, TAU));
    B.seam(() => { for (const k of [0.68, 0.36]) { c.moveTo(46 * k, -82); c.ellipse(0, -82, 46 * k, 17 * k, 0, 0, TAU); } }, 3);
  });

  // ---- BUILDINGS (their windows are lit in the dark theme) ----

  // small house with a gable roof, seen from the long side; walls, roof, shutters = roles; smoke = time (s) makes the chimney smoke
  const house = item((c, B, { walls = 'facade', roof = 'roof', shutters = 'fabric', smoke }) => {
    if (smoke !== undefined) for (let i = 0; i < 3; i++) {            // three puffs that rise, grow and fade, one after the other
      const k = (smoke * 0.25 + i / 3) % 1;
      c.save(); c.globalAlpha *= 0.8 * Math.sin(Math.PI * k); B.dot('cloud', 31 + 9 * k + 2 * Math.sin(6 * k), -100 - 28 * k, 3 + 5 * k); c.restore();
    }
    B.fill('brick', () => c.rect(26, -96, 10, 26)); B.fill('rock', () => c.rect(24.5, -99, 13, 4));
    B.fill(walls, () => c.rect(-50, -58, 100, 58));
    B.shade(() => c.rect(-50, -58, 100, 5));                          // shadow of the eaves
    B.fill('rock', () => c.rect(-50, -5, 100, 5));
    B.fill(roof, () => polygon(c, [-58, -56], [-42, -90], [42, -90], [58, -56]));
    B.seam(() => { for (const k of [0.33, 0.66]) { c.moveTo(-42 - 16 * k, -90 + 34 * k); c.lineTo(42 + 16 * k, -90 + 34 * k); } }, 0.9);
    pane(c, B, -36, -42, 13, 19, shutters); pane(c, B, 23, -42, 13, 19, shutters);
    door(c, B, 0, 16, 34); B.fill('rock', () => c.rect(-11, -2.5, 22, 2.5));
  });

  // cottage seen from the gable side, with a round attic window
  const cottage = item((c, B, { walls = 'facade', roof = 'roof', shutters = 'fabric2' }) => {
    B.fill(walls, () => polygon(c, [-34, 0], [-34, -54], [0, -94], [34, -54], [34, 0]));
    B.shade(() => polygon(c, [-34, -54], [0, -94], [34, -54], [34, -47], [0, -87], [-34, -47]));
    B.line(roof, () => { c.moveTo(-41, -47); c.lineTo(0, -95.5); c.lineTo(41, -47); }, 8);
    B.dot('pane', 0, -65, 6); B.line('light', () => { circle(c, 0, -65, 6); c.moveTo(-6, -65); c.lineTo(6, -65); c.moveTo(0, -71); c.lineTo(0, -59); }, 1.2);
    door(c, B, -13, 15, 33, 'bark', true);
    pane(c, B, 9, -35, 12, 16, shutters);
    B.fill('wood', () => c.rect(6, -17, 18, 5));                      // flower box
    for (const x of [9, 15, 21]) { B.dot('leaf', x, -18, 2.8); B.dot('paint', x, -20, 1.8); }
  });

  // block of flats: floors = number of storeys above the ground floor, columns = windows per storey, awning = role of the shop awning
  const flats = item((c, B, { floors = 4, columns = 3, walls = 'facade', awning = 'fabric' }) => {
    const step = 92 / (floors + 1.15), w = columns * step * 0.95, base = 1.15 * step, cell = w / columns;   // step = height of a storey
    B.fill(walls, () => c.rect(-w / 2, -93, w, 93));
    B.shade(() => c.rect(w / 2 - 0.08 * w, -93, 0.08 * w, 93));
    B.fill('roof', () => polygon(c, [-w / 2 - 3, -93], [-w / 2 + 3, -100], [w / 2 - 3, -100], [w / 2 + 3, -93]));
    for (let f = 0; f < floors; f++) for (let i = 0; i < columns; i++)
      pane(c, B, -w / 2 + (i + 0.36) * cell, -base - (f + 0.8) * step, cell * 0.28, step * 0.56, 'fabric2');
    B.shade(() => c.rect(-w / 2, -base, w, base), 0.09);
    B.fill('light', () => c.rect(-w / 2 - 1, -base - 1, w + 2, 1.6));
    door(c, B, -w / 2 + 0.5 * cell, cell * 0.38, base * 0.74);
    B.fill('pane', () => c.rect(-w / 2 + 1.05 * cell, -base * 0.68, w - 1.3 * cell, base * 0.52));   // shop window
    B.fill(awning, () => polygon(c, [-w / 2 + 1.05 * cell, -base * 0.84], [w / 2 - 0.25 * cell, -base * 0.84], [w / 2 - 0.13 * cell, -base * 0.58], [-w / 2 + 0.93 * cell, -base * 0.58]));
  });

  // wooden barn with a two-slope roof
  const barn = item((c, B) => {
    B.fill('brick', () => polygon(c, [-52, 0], [-52, -56], [-34, -83], [0, -96], [34, -83], [52, -56], [52, 0]));
    B.seam(() => { for (let x = -42; x < 50; x += 10.5) { c.moveTo(x, -2); c.lineTo(x, -61 - (52 - Math.abs(x)) * 0.5); } }, 0.8);
    B.line('fabric2', () => { c.moveTo(-57, -51); c.lineTo(-35, -84); c.lineTo(0, -97); c.lineTo(35, -84); c.lineTo(57, -51); }, 5);
    B.fill('bark', () => c.rect(-21, -40, 42, 40));
    B.line('light', () => { c.rect(-21, -40, 21, 40); c.rect(0, -40, 21, 40); c.moveTo(-21, -40); c.lineTo(0, 0); c.moveTo(21, -40); c.lineTo(0, 0); }, 2);
    B.fill('rubber', () => c.rect(-9, -71, 18, 15)); B.line('light', () => c.rect(-9, -71, 18, 15), 2);
    B.fill('paint', () => { c.moveTo(-9, -56); c.quadraticCurveTo(0, -69, 9, -56); c.closePath(); });   // hay
  });

  // windmill; rot = rotation of the sails (radians)
  const windmill = item((c, B, { rot = 0.4 }) => {
    B.fill('facade', () => polygon(c, [-19, 0], [-12, -63], [12, -63], [19, 0]));
    B.shade(() => polygon(c, [10, 0], [6, -63], [12, -63], [19, 0]));
    B.fill('roof', () => { c.moveTo(-15, -62); c.quadraticCurveTo(-12, -80, 0, -81); c.quadraticCurveTo(12, -80, 15, -62); c.closePath(); });
    door(c, B, 0, 11, 20, 'bark', true); pane(c, B, -3.5, -44, 7, 9);
    c.save(); c.translate(0, -67); c.rotate(rot);                     // the hub is at 67, the sails are 33 long
    for (let i = 0; i < 4; i++) {
      B.fill('light', () => c.rect(0.5, -32, 7, 24));
      B.seam(() => { for (let k = 0; k < 5; k++) { c.moveTo(0.5, -32 + k * 6); c.lineTo(7.5, -32 + k * 6); } c.moveTo(7.5, -32); c.lineTo(7.5, -8); }, 0.7);
      B.line('bark', () => { c.moveTo(0, 0); c.lineTo(0, -32.5); }, 1.5);
      c.rotate(Math.PI / 2);
    }
    B.dot('bark', 0, 0, 2.6); c.restore();
  });

  // lighthouse on a rock
  const lighthouse = item((c, B) => {
    B.fill('light', () => polygon(c, [-12, 0], [-7.5, -74], [7.5, -74], [12, 0]));
    const half = y => 12 + 4.5 * y / 74;                              // half width at the height y (negative)
    for (const y of [-12, -36, -60]) B.fill('fabric', () => polygon(c, [-half(y), y], [-half(y - 12), y - 12], [half(y - 12), y - 12], [half(y), y]));
    B.shade(() => polygon(c, [6, 0], [3.5, -74], [7.5, -74], [12, 0]));
    glow(c, 0, -83, 34);
    B.fill('pane', () => c.rect(-5, -89, 10, 13)); B.line('fabric2', () => { for (const x of [-5, 0, 5]) { c.moveTo(x, -89); c.lineTo(x, -76); } }, 1);
    B.fill('fabric2', () => { c.rect(-10.5, -76, 21, 2.6); c.moveTo(-7.5, -88); c.quadraticCurveTo(-5, -97, 0, -98); c.quadraticCurveTo(5, -97, 7.5, -88); c.closePath(); });
    B.dot('fabric2', 0, -98.4, 1.6);
    B.fill('rock', () => polygon(c, [-27, 0], [-20, -8], [-9, -6], [2, -10], [15, -5], [22, -7], [29, 0]));
  });

  // castle: two towers, a keep with a flag and a gate
  const castle = item((c, B, { flag = 'paint' }) => {
    // wall from x0 to x1, h tall, with n merlons on top
    const wall = (x0, x1, h, n) => {
      const m = (x1 - x0) / (2 * n - 1);
      B.fill('rock', () => { c.rect(x0, -h, x1 - x0, h); for (let i = 0; i < n; i++) c.rect(x0 + 2 * i * m, -h - 5, m, 5.5); });
    };
    B.line('metal', () => { c.moveTo(0, -76); c.lineTo(0, -99); }, 1.4);
    B.fill(flag, () => polygon(c, [0.6, -99], [17, -94], [0.6, -89]));
    wall(-15, 15, 73, 4); B.shade(() => c.rect(-15, -78, 30, 78), 0.1);
    wall(-46, 46, 34, 9);
    wall(-58, -36, 55, 3); wall(36, 58, 55, 3);
    B.shade(() => { c.rect(-42, -55, 6, 55); c.rect(52, -55, 6, 55); });
    door(c, B, 0, 20, 25, 'bark', true); B.seam(() => { for (const x of [-5, 0, 5]) { c.moveTo(x, -22); c.lineTo(x, 0); } }, 0.9);
    B.fill('pane', () => { for (const [x, y] of [[-47, -43], [47, -43], [-6, -60], [6, -60]]) rr(c, x - 1.8, y, 3.6, 9, 1.8); });
    B.seam(() => { for (const [x, y] of [[-28, -20], [-22, -10], [24, -22], [28, -8], [-53, -26], [42, -18]]) { c.moveTo(x, y); c.lineTo(x + 5, y); } }, 1);
  });

  // ---- OLD BUILDINGS, as in an Italian town between the 15th and the 17th century: small windows, coloured plaster, stone, brick and tiles ----

  // opening with a round top (window or arch), w wide and h tall, with the middle of its sill at (x, y); it adds to the current path
  const arched = (c, x, y, w, h) => { c.moveTo(x - w / 2, y); c.lineTo(x - w / 2, y - h + w / 2); c.arc(x, y - h + w / 2, w / 2, Math.PI, 0); c.lineTo(x + w / 2, y); c.closePath(); };

  // tiled roof with a low pitch: eaves w wide at the height y, th tall
  function tiles(c, B, y, w, th) {
    B.fill('roof', () => polygon(c, [-w / 2, y], [-w / 2 + 1.6 * th, y - th], [w / 2 - 1.6 * th, y - th], [w / 2, y]));
    B.shade(() => c.rect(-w / 2, y - 1.4, w, 1.4), 0.2);
  }

  // Renaissance palace: portico on the ground floor, two storeys of arched windows, projecting eaves
  const palace = item((c, B, { walls = 'facade' }) => {
    B.fill(walls, () => c.rect(-50, -90, 100, 90));
    B.shade(() => c.rect(-50, -90, 100, 5), 0.18);                    // shadow of the eaves
    B.fill('rubber', () => { for (let i = 0; i < 4; i++) arched(c, -36 + 24 * i, 0, 18, 25); });   // portico
    B.line('rock', () => { for (let i = 0; i < 4; i++) { const x = -36 + 24 * i; c.moveTo(x - 9, -16); c.arc(x, -16, 9, Math.PI, 0); } }, 1.8);
    B.fill('rock', () => { for (let i = 0; i < 5; i++) c.rect(-50 + 24 * i, -17, 4, 17); c.rect(-51, -32, 102, 2.4); c.rect(-51, -60, 102, 2.4); });
    for (const y of [-39, -67]) {
      B.fill('light', () => { for (let i = 0; i < 4; i++) arched(c, -36 + 24 * i, y + 1.5, 12, 18.5); });   // stone surrounds
      B.fill('opening', () => { for (let i = 0; i < 4; i++) arched(c, -36 + 24 * i, y, 8.5, 15); });
      B.line('light', () => { for (let i = 0; i < 4; i++) { c.moveTo(-36 + 24 * i, y); c.lineTo(-36 + 24 * i, y - 14); } }, 1.2);   // small central column
    }
    tiles(c, B, -89, 112, 11);
  });

  /* town house of a riverside street, meant to stand side by side with others of different colours and heights: rows of windows with
     shutters, smaller ones under the eaves, arched doors on the ground floor. floors = storeys above the ground floor,
     columns = windows per storey, walls and shutters = roles (ochre, sienna, sage, facade...), loggia = true adds a covered roof terrace.
     It is 6 + 16 · columns units wide, eaves excluded */
  const townHouse = item((c, B, { walls = 'ochre', shutters = 'pine', floors = 3, columns = 3, loggia }) => {
    const w = 6 + 16 * columns, top = loggia ? -76 : -93, base = -24, step = (base - top - 3) / floors;   // top = height of the eaves
    const X = i => (i - (columns - 1) / 2) * 16;                      // middle of the i-th column of windows
    if (loggia) {
      const xl = w * 0.12;
      B.fill(walls, () => c.rect(xl - 13, -95, 26, 16)); B.fill('opening', () => { for (const d of [-7.5, 0, 7.5]) arched(c, xl + d, -84, 5.5, 8.5); });
      B.fill('roof', () => polygon(c, [xl - 16, -95], [xl - 9, -100], [xl + 9, -100], [xl + 16, -95]));
    }
    B.fill(walls, () => c.rect(-w / 2, top, w, -top));
    B.shade(() => c.rect(-w / 2, top, w, 3.5), 0.18);                 // shadow of the eaves
    B.shade(() => c.rect(-w / 2, -4, w, 4), 0.14);                    // worn foot of the wall
    B.fill('light', () => c.rect(-w / 2, base, w, 1.6));
    for (let f = 0; f < floors; f++) {
      const attic = floors > 1 && f === floors - 1, wh = step * (attic ? 0.42 : 0.62), sill = base - f * step - step * 0.2;
      B.fill('opening', () => { for (let i = 0; i < columns; i++) c.rect(X(i) - 2.6, sill - wh, 5.2, wh); });
      if (!attic) B.fill(shutters, () => { for (let i = 0; i < columns; i++) for (const d of [-5.9, 2.8]) c.rect(X(i) + d, sill - wh, 3.1, wh); });
      B.fill('light', () => { for (let i = 0; i < columns; i++) c.rect(X(i) - 3.8, sill, 7.6, 1.4); });
    }
    B.fill('light', () => { for (let i = 0; i < columns; i++) arched(c, X(i), 0, 11, 18.5); });   // stone surrounds of the doors
    B.fill('bark', () => { for (let i = 0; i < columns; i++) arched(c, X(i), 0, 8, 16.5); });
    B.fill('roof', () => polygon(c, [-w / 2 - 3, top], [-w / 2 + 5, top - 7], [w / 2 - 5, top - 7], [w / 2 + 3, top]));
    B.shade(() => c.rect(-w / 2 - 3, top - 1.3, w + 6, 1.3), 0.2);
  });

  // medieval tower house: tall and narrow, brick between stone pillars, with a wooden balcony
  const towerHouse = item((c, B) => {
    B.fill('brick', () => c.rect(-15, -94, 30, 94));
    B.seam(() => { for (let y = -90, i = 0; y < -2; y += 4, i++) { const x = -9 + (i * 0.618 % 1) * 14; c.moveTo(x, y); c.lineTo(x + 4, y); } }, 0.6);
    B.fill('stone', () => { c.rect(-15, -94, 4.5, 94); c.rect(10.5, -94, 4.5, 94); });
    B.line('stone', () => { c.moveTo(-11.5, -27); c.arc(0, -27, 11.5, Math.PI, 0); }, 3);   // relieving arch above the door
    B.fill('bark', () => arched(c, 0, 0, 11, 21));
    B.fill('opening', () => { for (const [x, y] of [[0, -44], [-4.5, -68], [4.5, -68], [0, -82]]) arched(c, x, y, 5, 9); });
    B.fill('bark', () => { c.rect(-13, -57, 26, 2.2); c.rect(-13, -63.5, 26, 1.4); for (let x = -13; x < 13; x += 4.1) c.rect(x, -63, 1.2, 6); polygon(c, [-11, -55], [-9, -55], [-9, -50]); polygon(c, [9, -55], [11, -55], [9, -50]); });
    B.shade(() => c.rect(10.5, -94, 4.5, 94), 0.1);
    tiles(c, B, -93, 37, 7);
  });

  // modest old house: plaster worn down to the stones, small windows with one wooden shutter, outside staircase
  const oldHouse = item((c, B, { walls = 'facade' }) => {
    B.fill(walls, () => c.rect(-44, -84, 88, 84));
    B.shade(() => c.rect(-44, -84, 88, 6), 0.18);
    // stones where the plaster has fallen
    B.fill('stone', () => { for (const [x, y, w] of [[-44, -8, 13], [-30, -8, 9], [-44, -15, 9], [-34, -15, 10], [-44, -22, 12], [30, -66, 14], [35, -73, 9], [27, -59, 10], [38, -59, 6], [-14, -52, 10], [-8, -45, 11]]) rr(c, x, y, w, 6, 1.5); });
    for (const [x, y] of [[-30, -52], [2, -56]]) {
      B.fill('opening', () => c.rect(x, y, 11, 15)); B.fill('bark', () => { c.rect(x - 8, y - 0.5, 7.5, 16); c.rect(x - 1.5, y - 2.5, 14, 2.5); });
      B.fill('rock', () => c.rect(x - 1.5, y + 15, 14, 2.2));
    }
    B.fill('bark', () => { arched(c, -9, 0, 18, 28); c.rect(26, -58, 12, 22); });   // front door, and upper door at the top of the stairs
    B.fill('stone', () => { c.moveTo(46, 0); for (let i = 0; i < 6; i++) { c.lineTo(70 - 4 * i, -6 * i); c.lineTo(70 - 4 * i, -6 * (i + 1)); } c.lineTo(23, -36); c.lineTo(23, 0); c.closePath(); });
    B.fill('rubber', () => arched(c, 34, 0, 13, 23));                 // cellar under the stairs
    tiles(c, B, -83, 102, 17);
  });

  // stretch of town wall with square merlons and a gate; w = width as a multiple of the height
  const townWall = item((c, B, { w = 3 }) => {
    const L = w * 100, n = Math.round(w * 4.5), m = L / (2 * n - 1);  // n merlons as wide as the gaps between them
    B.fill('stone', () => { c.rect(-L / 2, -78, L, 78); for (let i = 0; i < n; i++) c.rect(-L / 2 + 2 * i * m, -100, m, 23); });
    B.shade(() => c.rect(-L / 2, -76, L, 5), 0.14);
    B.seam(() => { for (let i = 0; i < 8 * w; i++) { const x = -L / 2 + 6 + (i * 0.618 % 1) * (L - 26), y = -62 + Math.floor((i * 0.755 % 1) * 6) * 11; c.moveTo(x, y); c.lineTo(x + 13, y); } }, 2);
    B.fill('rubber', () => arched(c, 0, 0, 34, 54));
    B.line('rock', () => { c.moveTo(-19, 0); c.lineTo(-19, -37); c.arc(0, -37, 19, Math.PI, 0); c.lineTo(19, 0); }, 5);
  });

  // ---- STREET, FIELDS ----

  // street lamp, lit in the dark theme
  const streetLamp = item((c, B) => {
    glow(c, 10, -87, 30);
    B.fill('fabric2', () => { rr(c, -3.4, -7, 6.8, 7, 1.5); c.rect(-1.2, -90, 2.4, 84); });
    B.line('fabric2', () => { c.moveTo(0, -88); c.quadraticCurveTo(0, -98, 10, -97); }, 2);
    B.fill('pane', () => polygon(c, [6.4, -92], [13.6, -92], [12.4, -84], [7.6, -84]));
    B.fill('fabric2', () => { polygon(c, [4.6, -92], [10, -97.5], [15.4, -92]); c.rect(7, -84, 6, 1.4); });
  });

  // park bench
  const bench = item((c, B) => {
    B.fill('fabric2', () => { for (const x of [-72, 64]) { c.rect(x, -50, 8, 50); c.rect(x, -100, 6, 60); } });
    B.fill('wood', () => { for (const y of [-98, -78]) rr(c, -92, y, 184, 14, 3); rr(c, -96, -54, 192, 13, 3); });
    B.shade(() => c.rect(-92, -44, 184, 3), 0.18);
  });

  // wooden fence; w = width as a multiple of the height, paint = its role
  const fence = item((c, B, { w = 4, paint = 'light' }) => {
    const n = Math.max(2, Math.round(w * 2.6)), step = w * 100 / n;   // n pickets, step apart
    B.fill(paint, () => { c.rect(-w * 50, -74, w * 100, 11); c.rect(-w * 50, -34, w * 100, 11); });
    B.shade(() => { c.rect(-w * 50, -74, w * 100, 11); c.rect(-w * 50, -34, w * 100, 11); }, 0.14);
    B.fill(paint, () => { for (let i = 0; i < n; i++) { const x = -w * 50 + (i + 0.5) * step; polygon(c, [x - 9, 0], [x - 9, -86], [x, -100], [x + 9, -86], [x + 9, 0]); } });
  });

  // wooden signpost with two arrows (blank)
  const signpost = item((c, B) => {
    B.fill('bark', () => rr(c, -3, -100, 6, 100, 1.5));
    B.fill('wood', () => polygon(c, [-18, -94], [26, -94], [35, -85.5], [26, -77], [-18, -77]));
    B.fill('wood', () => polygon(c, [18, -70], [-24, -70], [-33, -61.5], [-24, -53], [18, -53]));
    B.seam(() => { for (const [a, b, y] of [[-11, 20, -88], [-11, 12, -83], [-18, 11, -64], [-18, 4, -59]]) { c.moveTo(a, y); c.lineTo(b, y); } }, 1.3);
  });

  // well with a small roof and a bucket
  const well = item((c, B) => {
    B.fill('bark', () => { c.rect(-31, -80, 5, 50); c.rect(26, -80, 5, 50); c.rect(-31, -66, 62, 4); });
    B.line('rope', () => { c.moveTo(4, -64); c.lineTo(4, -50); }, 1.4);
    B.fill('metal', () => polygon(c, [-3, -50], [11, -50], [9, -37], [-1, -37]));
    B.fill('roof', () => polygon(c, [-44, -73], [-26, -100], [26, -100], [44, -73]));
    B.seam(() => { c.moveTo(-35, -86); c.lineTo(35, -86); }, 1.2);
    B.fill('rock', () => { c.rect(-36, -34, 72, 34); rr(c, -40, -39, 80, 8, 2); });
    B.seam(() => { c.moveTo(-36, -21); c.lineTo(36, -21); c.moveTo(-36, -11); c.lineTo(36, -11); for (const [x, y] of [[-16, -31], [12, -31], [-26, -21], [0, -21], [24, -21], [-12, -11], [14, -11]]) { c.moveTo(x, y); c.lineTo(x, y + 10); } }, 1.1);
  });

  // round fountain with a jet of water
  const fountain = item((c, B) => {
    B.line('water', () => { for (const s of [-1, 1]) for (const [w, t] of [[34, -92], [17, -99]]) { c.moveTo(0, -62); c.bezierCurveTo(s * w * 0.2, t, s * w * 0.8, t, s * w, -44); } }, 2.6);
    B.fill('rock', () => c.rect(-5, -60, 10, 45));
    B.fill('rock', () => { c.moveTo(-26, -58); c.quadraticCurveTo(-20, -44, 0, -44); c.quadraticCurveTo(20, -44, 26, -58); c.closePath(); });
    B.fill('water', () => c.ellipse(0, -58, 26, 4, 0, 0, TAU));
    B.fill('water', () => c.rect(-60, -24, 120, 6));
    B.fill('rock', () => { rr(c, -68, -22, 136, 7, 3); c.moveTo(-62, -16); c.lineTo(62, -16); c.lineTo(54, 0); c.lineTo(-54, 0); c.closePath(); });
    B.shade(() => c.rect(-61, -15, 122, 3));
  });

  // haystack around its pole
  const haystack = item((c, B) => {
    B.line('bark', () => { c.moveTo(0, -80); c.lineTo(0, -98); }, 4);
    B.round('paint', () => { c.moveTo(-50, 0); c.bezierCurveTo(-62, -44, -26, -88, 0, -90); c.bezierCurveTo(26, -88, 62, -44, 50, 0); c.closePath(); }, 8, 2);
    B.seam(() => { for (const [x, y] of [[-30, -14], [-34, -36], [-14, -28], [-12, -58], [6, -12], [12, -44], [28, -24], [10, -72]]) { c.moveTo(x, y); c.lineTo(x + x * 0.12, y + 9); } }, 1.8);
  });

  // wind turbine; rot = rotation of the blades (radians). The hub is 68 units high, the blades are 32 long
  const windTurbine = item((c, B, { rot = 0 }) => {
    B.fill('light', () => polygon(c, [-2, 0], [-0.9, -68], [0.9, -68], [2, 0])); B.shade(() => polygon(c, [0.4, 0], [0.2, -68], [0.9, -68], [2, 0]));
    c.save(); c.translate(0, -68); c.rotate(rot);
    for (let i = 0; i < 3; i++) { B.fill('light', () => { c.moveTo(-0.7, 0); c.quadraticCurveTo(-2.4, -8, 0, -32); c.quadraticCurveTo(1, -12, 0.9, 0); c.closePath(); }); c.rotate(TAU / 3); }
    B.dot('metal', 0, 0, 1.8); c.restore();
  });

  // sheep, facing right
  const sheep = item((c, B) => {
    B.fill('rubber', () => { for (const x of [-34, -20, 18, 31]) rr(c, x, -32, 7, 32, 2); });
    B.round('snow', () => { for (const [x, y, r] of [[-36, -50, 19], [-22, -66, 20], [2, -70, 21], [25, -62, 19], [31, -45, 17], [8, -40, 20], [-18, -38, 20]]) circle(c, x, y, r); }, 6, 7);
    B.fill('rubber', () => { c.ellipse(52, -68, 13, 18, -0.5, 0, TAU); c.moveTo(40, -79); c.ellipse(36, -78, 9, 4, 0.5, 0, TAU); });
    B.dot('snow', 44, -84, 8); B.dot('light', 55, -72, 2.2);
  });

  // small sailing boat; its hull rests on y (waterline)
  const sailingBoat = item((c, B, { sail = 'light' }) => {
    B.fill('bark', () => c.rect(-1.4, -100, 2.8, 86));
    B.fill(sail, () => { c.moveTo(3, -95); c.quadraticCurveTo(32, -58, 36, -24); c.lineTo(3, -24); c.closePath(); });
    B.fill('paint', () => { c.moveTo(-3, -84); c.quadraticCurveTo(-18, -52, -28, -24); c.lineTo(-3, -24); c.closePath(); });
    B.fill('fabric', () => { c.moveTo(-40, -18); c.lineTo(44, -18); c.quadraticCurveTo(36, 0, 24, 0); c.lineTo(-26, 0); c.quadraticCurveTo(-37, -4, -40, -18); });
    B.fill('light', () => c.rect(-40, -18, 84, 3.4));
  });

  // ---- FAR AWAY AND IN THE SKY ----

  // mountain with a snowy top
  const mountain = item((c, B) => {
    B.fill('peak', () => polygon(c, [-105, 0], [-60, -46], [-46, -40], [-4, -100], [30, -58], [46, -66], [105, 0]));
    B.shade(() => polygon(c, [-4, -100], [30, -58], [46, -66], [105, 0], [18, 0], [8, -42], [16, -56]), 0.12);
    B.fill('snow', () => polygon(c, [-4, -100], [17, -74], [9, -68], [3, -75], [-6, -64], [-12, -73], [-21, -68], [-24, -71.5]));
  });

  // hot-air balloon; colours = roles of the two alternating stripes
  const balloon = item((c, B, { stripes = ['paint', 'fabric'] }) => {
    const envelope = k => () => { c.moveTo(0, -100); c.bezierCurveTo(k * 46, -100, k * 44, -52, k * 9, -26); c.lineTo(-k * 9, -26); c.bezierCurveTo(-k * 44, -52, -k * 46, -100, 0, -100); };
    [1, 0.66, 0.28].forEach((k, i) => B.fill(stripes[i % 2], envelope(k)));   // three nested outlines make five stripes
    c.save(); c.beginPath(); envelope(1)(); c.clip(); B.shade(() => { c.rect(-50, -100, 100, 80); c.moveTo(22, -68); c.ellipse(-8, -68, 34, 46, 0, 0, TAU, true); }, 0.12); c.restore();
    B.line('rope', () => { for (const s of [-1, 1]) { c.moveTo(s * 8.5, -26); c.lineTo(s * 6, -12); } }, 0.9);
    B.fill('wood', () => rr(c, -7, -12, 14, 12, 2)); B.fill('bark', () => rr(c, -8, -13, 16, 3, 1.5));
  });

  // small flock of three birds, 100 units tall in all; flap = phase of the wing beat (radians)
  const birds = item((c, B, { flap = 0.8 }) => {
    [[-62, -30, 1], [8, -66, 1.15], [74, -18, 0.85]].forEach(([x, y, s], i) => {
      const up = 20 * s * Math.sin(flap + i * 1.7), w = 30 * s;       // up = height of the wing tips above the body
      B.line('fabric2', () => { c.moveTo(x - w, y - up); c.quadraticCurveTo(x - w * 0.5, y - up - 10 * s, x, y); c.quadraticCurveTo(x + w * 0.5, y - up - 10 * s, x + w, y - up); }, 5 * s);
    });
  });

  // ---- INDOORS ----

  // bookcase, with books in fixed "random" sizes and colours
  const bookcase = item((c, B) => {
    B.fill('wood', () => rr(c, -32, -100, 64, 100, 1.5));
    B.shade(() => { for (let i = 0; i < 4; i++) c.rect(-28.5, -96.5 + i * 23.5, 57, 20.5); }, 0.38);
    const roles = ['fabric', 'paint', 'fabric2', 'hot', 'light', 'cold'];
    for (let s = 0, k = 1; s < 4; s++) {
      const yb = -76 + s * 23.5, end = [28, 8, 28, 16][s];            // yb = top of the shelf, end = where its row of books stops
      for (let x = -28; ; k++) {
        const w = 3.2 + 2.6 * (k * 0.618 % 1), hb = 12.5 + 5.5 * (k * 0.755 % 1);
        if (x + w > end) break;
        B.fill(roles[k * 5 % 7 % 6], () => c.rect(x, yb - hb, w - 0.4, hb));
        x += w;
      }
    }
    B.fill('roof', () => polygon(c, [13, -61], [23, -61], [21.5, -52.5], [14.5, -52.5]));   // small potted plant
    B.fill('leaf', () => { circle(c, 14.5, -63, 3.6); circle(c, 21.5, -63, 3.6); circle(c, 18, -66, 3.8); });
    B.dot('water', 22, -11, 4.6); B.fill('bark', () => c.rect(18.5, -7, 7, 1.5));   // globe
  });

  // potted plant with large leaves, standing on the floor
  const plant = item((c, B) => {
    for (const [a, L, role] of [[-1.05, 46, 'pine'], [1.05, 46, 'pine'], [-0.55, 60, 'leaf'], [0.55, 60, 'leaf'], [0, 68, 'pine'], [-0.25, 48, 'leaf'], [0.28, 46, 'leaf']]) {
      c.save(); c.translate(0, -31); c.rotate(a);
      B.fill(role, () => { c.moveTo(0, 0); c.bezierCurveTo(-3, -L * 0.3, -13, -L * 0.6, 0, -L); c.bezierCurveTo(13, -L * 0.6, 3, -L * 0.3, 0, 0); });
      B.seam(() => { c.moveTo(0, -L * 0.3); c.lineTo(0, -L * 0.85); }, 0.9); c.restore();
    }
    B.fill('roof', () => { polygon(c, [-17, -30], [17, -30], [13, 0], [-13, 0]); rr(c, -19.5, -35, 39, 8, 1.5); });
    B.shade(() => c.rect(-17, -27, 34, 2.5));
  });

  // framed picture of a landscape, hanging on a wall
  const picture = item((c, B) => {
    B.fill('bark', () => rr(c, -68, -100, 136, 100, 3)); B.fill('light', () => c.rect(-60, -92, 120, 84));
    c.save(); c.beginPath(); c.rect(-50, -82, 100, 64); c.clip();
    B.fill('sky', () => c.rect(-50, -82, 100, 64)); B.dot('paint', 25, -64, 8);
    B.fill('peak', () => polygon(c, [-50, -34], [-22, -66], [0, -40], [14, -52], [50, -20], [-50, -18]));
    B.fill('leaf', () => c.ellipse(10, -8, 80, 24, 0, 0, TAU)); c.restore();
  });

  // round wall clock; time = hours (for example 10.15 h, that is 10:09)
  const wallClock = item((c, B, { time = 10.15 }) => {
    B.dot('fabric2', 0, -50, 50); B.dot('light', 0, -50, 41);
    // the face is light in both themes, so marks and hands have the fixed dark colour of the people's shoes
    c.save(); c.translate(0, -50); c.strokeStyle = '#2b3043'; c.lineCap = 'round';
    c.lineWidth = 3; c.beginPath(); for (let i = 0; i < 12; i++) { const a = i * TAU / 12, r = i % 3 ? 34 : 30; c.moveTo(r * Math.sin(a), -r * Math.cos(a)); c.lineTo(36 * Math.sin(a), -36 * Math.cos(a)); } c.stroke();
    for (const [turns, L, w] of [[time / 12, 19, 5], [time, 28, 3.4]]) { c.lineWidth = w; c.beginPath(); c.moveTo(0, 0); c.lineTo(L * Math.sin(turns * TAU), -L * Math.cos(turns * TAU)); c.stroke(); }
    c.restore();
  });

  // floor lamp, lit in the dark theme
  const floorLamp = item((c, B) => {
    glow(c, 0, -84, 44);
    B.fill('fabric2', () => { c.rect(-1, -80, 2, 78); rr(c, -11, -3, 22, 3, 1.5); });
    B.fill('paint', () => polygon(c, [-9, -100], [9, -100], [16, -76], [-16, -76])); B.shade(() => polygon(c, [4, -100], [9, -100], [16, -76], [7, -76]), 0.1);
  });

  // blackboard on a wall, with a few chalk drawings and the ledge for the chalks
  const blackboard = item((c, B) => {
    B.fill('wood', () => rr(c, -92, -100, 184, 94, 2)); B.fill('slate', () => c.rect(-86, -94, 172, 82));
    B.fill('wood', () => rr(c, -95, -8, 190, 7, 2));
    c.save(); c.globalAlpha *= 0.75;
    B.line('snow', () => {
      c.moveTo(-68, -78); c.lineTo(-68, -28); c.lineTo(-12, -28); c.moveTo(-68, -28); c.quadraticCurveTo(-42, -32, -20, -72);   // graph
      polygon(c, [14, -28], [66, -28], [66, -58]); c.moveTo(60, -28); c.lineTo(60, -34); c.lineTo(66, -34);   // right-angled triangle
      c.moveTo(14, -76); c.lineTo(48, -76); c.moveTo(14, -68); c.lineTo(36, -68);
    }, 1.6);
    c.restore();
    B.fill('light', () => { rr(c, -50, -11, 12, 3, 1.5); rr(c, -34, -11, 8, 3, 1.5); }); B.fill('fabric2', () => rr(c, 40, -14, 22, 6, 1.5));
  });

  const objects = {
    tree, oak, birch, cypress, fir, umbrellaPine, palm, bareTree,
    bush, hedge, grass, flowers, reeds, rock, stump,
    house, cottage, flats, barn, windmill, lighthouse, castle,
    palace, townHouse, towerHouse, oldHouse, townWall,
    streetLamp, bench, fence, signpost, well, fountain, haystack, windTurbine, sheep, sailingBoat,
    mountain, balloon, birds,
    bookcase, plant, picture, wallClock, floorLamp, blackboard
  };
  // ---- decorating a whole scene ----

  /* Both functions take the size of the scene as Drawings.landscape and Drawings.room do (W = width, y = height of the ground, px) and
     things = list of [object, abscissa (fraction of W), height, options]. Heights are fractions of a unit that depends on both
     sides of the scene, so that the objects do not crowd narrow screens; those with the option wide: true are left out there.
     shift = how far the camera has moved (px, usually cam * ppm): objects leaving on one side come back on the other.
     Keep them few, and away from the vectors: the haze that fades them is set here */
  function scatter(c, W, y, things, shift, base, defaults) {
    const unit = Math.min(y, 0.55 * W), pad = 0.4 * unit, span = W + 2 * pad;   // pad: beyond the edges the objects are out of sight
    for (const [name, f, h, o = {}] of things) {
      if (o.wide && W < 500) continue;
      const x = (((f * W - shift + pad) % span) + span) % span - pad;
      objects[name](c, x, y * (1 - (o.up ?? base)), h * unit, { ...defaults, ...o });
    }
  }
  // outdoors the objects stand on the near meadow of the landscape, and shift with it (35% of the camera movement)
  const outdoors = (c, W, y, things, shift = 0) => scatter(c, W, y, things, shift * 0.35, 0.03, { haze: 0.4 });
  // indoors they stand on the floor, or hang on the wall if they have the option up = height of their lower edge (fraction of y)
  const indoors = (c, W, y, things, shift = 0) => scatter(c, W, y, things, shift, 0, { haze: 0.35, air: 'plaster' });

  return { ...objects, outdoors, indoors, names: Object.keys(objects) };
})();
