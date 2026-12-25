/* Drawings: the objects of the simulations, in flat style (filled shapes in a few soft colours, no outlines).
   Each object is a function that draws on the 2D canvas, in pixels: Drawings.crate(c, x, y, w, h), etc.
   Each part of a drawing has a "role" (wood, fabric, metal, glass...) that maps to a colour:
   the colours are the CSS variables --d-* of css/style.css, so they follow the light/dark theme like the rest of the site.
   Conventions: (x, y) is usually the point resting on the ground, at the centre of the object; y grows downwards;
   sizes (w, h, L, r) are in pixels; rot is the rotation angle of the wheels (radians).
   To draw a tilted object (on a slope, on a board) just rotate the canvas before calling it. */
window.Drawings = (() => {
  // ---- colours: the CSS variables --d-* read through hidden <span>s, as Lab does for the site colours ----
  const ROLES = ['wood', 'fabric', 'fabric2', 'hair', 'metal', 'rubber', 'paint', 'glass', 'backdrop', 'wall', 'rope', 'light', 'water', 'oil', 'hot', 'cold', 'flame', 'ice', 'sky', 'horizon', 'cloud', 'hill', 'meadow', 'stone', 'soil', 'star', 'marble', 'asphalt', 'plaster', 'parquet', 'ray',
    'leaf', 'pine', 'bark', 'rock', 'peak', 'facade', 'roof', 'brick', 'pane', 'glow', 'slate', 'snow', 'opening', 'ochre', 'sienna', 'sage'];                       // these are for js/scenery.js
  const K = {};
  const probe = document.createElement('div');
  probe.setAttribute('aria-hidden', 'true');
  probe.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none';
  document.body.appendChild(probe);
  const span = {};
  for (const n of ROLES) { const s = document.createElement('span'); s.style.color = 'var(--d-' + n + ')'; probe.appendChild(s); span[n] = s; }
  // re-read only when the theme changes (data-site-theme on <html>), not on every frame
  let themeRead;
  function colours() {
    const t = document.documentElement.dataset.siteTheme;
    if (t !== themeRead) { themeRead = t; for (const n of ROLES) K[n] = getComputedStyle(span[n]).color; }
    return K;
  }

  // blend of two colours in the form 'rgb(r, g, b)': k = 0 gives a, k = 1 gives b
  function mix(a, b, k) {
    const p = a.match(/[\d.]+/g), q = b.match(/[\d.]+/g);
    return 'rgb(' + [0, 1, 2].map(i => Math.round(p[i] * (1 - k) + q[i] * k)).join(',') + ')';
  }

  /* ---- the "pen": three ways to fill or stroke a path ----
     shape(role, trace, far): trace() builds the path, which is filled with the colour of the role;
       far = true darkens it a little (parts at the back, to give depth).
     strand(role, trace, w): just a line w times the base thickness s wide (ropes, cables, springs).
     detail(trace, w): thin dark detail on top of a shape (wood grain, spokes, seams).
     dot(x, y, r, role): small disc (pins, headlights).
     haze (0 to 1) blends the colours into the horizon, for things far away. */
  function pen(c, s, haze = 0) {
    const K = colours(), col = role => haze ? mix(K[role], K.horizon, haze) : K[role];
    return {
      shape(role, trace, far = false) {
        c.beginPath(); trace(); c.fillStyle = col(role); c.fill();
        if (far) { c.fillStyle = 'rgba(0,0,0,.2)'; c.fill(); }
      },
      strand(role, trace, w = 1) {
        c.beginPath(); trace(); c.strokeStyle = col(role);
        c.lineWidth = s * w; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke();
      },
      detail(trace, w = 0.6) {
        c.beginPath(); trace(); c.strokeStyle = 'rgba(0,0,0,.24)';
        c.lineWidth = s * w; c.lineCap = 'round'; c.stroke();
      },
      dot(x, y, r, role) { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = col(role); c.fill(); }
    };
  }
  // base thickness suited to the size of the drawing: proportional, but between 1.5 and 3 px
  const baseWidth = size => Math.max(1.5, Math.min(3, size * 0.013));

  // ---- basic paths (they add to the current path, without beginPath) ----
  function rr(c, x, y, w, h, r) {                                    // rectangle with rounded corners
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  const circle = (c, x, y, r) => { c.moveTo(x + r, y); c.arc(x, y, r, 0, Math.PI * 2); };

  // ---- WHEEL: tyre, rim and three spokes that turn with rot ----
  function wheel(c, x, y, r, rot = 0, P = pen(c, baseWidth(4 * r))) {
    P.shape('rubber', () => circle(c, x, y, r));
    P.shape('metal', () => circle(c, x, y, r * 0.56));
    P.detail(() => { for (let i = 0; i < 3; i++) { const a = rot + i * 2.0944; c.moveTo(x, y); c.lineTo(x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.5); } });
    P.dot(x, y, r * 0.13, 'rubber');
  }

  // ---- wooden CRATE: base centred at (x, y), w wide and h tall; frame, diagonal brace and boards ----
  function crate(c, x, y, w, h) {
    const P = pen(c, baseWidth(Math.min(w, h) * 1.6)), x0 = x - w / 2, y0 = y - h, b = 0.13 * Math.min(w, h);
    P.shape('wood', () => rr(c, x0, y0, w, h, Math.min(w, h) * 0.04));
    P.detail(() => {
      c.rect(x0 + b, y0 + b, w - 2 * b, h - 2 * b);                  // frame
      c.moveTo(x0 + b, y - b); c.lineTo(x0 + w - b, y0 + b);         // diagonal brace
      if (h > w * 0.8) for (const f of [1 / 3, 2 / 3]) { c.moveTo(x0 + b, y0 + b + f * (h - 2 * b)); c.lineTo(x0 + w - b, y0 + b + f * (h - 2 * b)); }
    }, 0.55);
  }

  // ---- metal BLOCK (lab mass): base centred at (x, y), w wide and h tall; colour = role ----
  function block(c, x, y, w, h, role = 'metal') {
    const P = pen(c, baseWidth(Math.min(w, h) * 1.6));
    P.shape(role, () => rr(c, x - w / 2, y - h, w, h, Math.min(w, h) * 0.12));
    P.detail(() => { c.moveTo(x - w / 2 + 0.15 * w, y - h + 0.2 * h); c.lineTo(x + w / 2 - 0.15 * w, y - h + 0.2 * h); }, 0.6);
  }

  // ---- lab CART: w long, wheels resting at y, body hb tall above the wheels ----
  //      The wheels (radius r, by default 0.1 w up to 12 px) stick out halfway below the body. Returns the height of the top of the body.
  function cart(c, x, y, w, hb, rot = 0, r = Math.min(0.1 * w, 12)) {
    const P = pen(c, baseWidth(w)), yb = y - 1.3 * r;     // yb = bottom of the body
    P.shape('metal', () => rr(c, x - w / 2 - 4, yb - hb * 0.6, 8, Math.min(hb * 0.4, 12), 2)); // bumpers
    P.shape('metal', () => rr(c, x + w / 2 - 4, yb - hb * 0.6, 8, Math.min(hb * 0.4, 12), 2));
    P.shape('paint', () => rr(c, x - w / 2, yb - hb, w, hb, Math.min(6, hb / 3)));
    P.detail(() => { c.moveTo(x - w / 2 + 6, yb - hb + 5); c.lineTo(x + w / 2 - 6, yb - hb + 5); }, 0.6);
    wheel(c, x - 0.3 * w, y - r, r, rot, P);
    wheel(c, x + 0.3 * w, y - r, r, rot, P);
    return yb - hb;
  }

  // ---- lab hook WEIGHT: hook at (x, y), w wide, h tall; three stacked discs ----
  function weight(c, x, y, w, h) {
    const P = pen(c, baseWidth(w * 1.6)), yg = y + 0.16 * h;           // yg = top of the discs
    P.strand('metal', () => { c.moveTo(x, y); c.lineTo(x, yg); }, 1);
    P.shape('metal', () => rr(c, x - w / 2, yg, w, h - 0.16 * h, w * 0.1));
    P.detail(() => {
      for (const f of [1 / 3, 2 / 3]) { c.moveTo(x - w / 2, yg + f * (h - 0.16 * h)); c.lineTo(x + w / 2, yg + f * (h - 0.16 * h)); }
      c.moveTo(x, yg); c.lineTo(x, yg + 0.22 * h);                  // slot where the hook goes in
    }, 0.6);
  }

  // ---- PULLEY with centre (x, y) and radius R; the groove and the spokes turn with rot.
  //      If ys is a number, the pulley hangs from the ceiling at height ys with a bracket; otherwise it only has the pin ----
  function pulley(c, x, y, R, rot = 0, ys = null) {
    const P = pen(c, baseWidth(4 * R));
    if (ys !== null) {
      P.shape('wall', () => c.rect(x - 2.2 * R, ys - 12, 4.4 * R, 12));
      P.detail(() => { for (let xx = x - 2.2 * R + 6; xx < x + 2.2 * R; xx += 10) { c.moveTo(xx, ys - 12); c.lineTo(xx + 8, ys); } }, 0.5);
      P.shape('metal', () => c.rect(x - 0.22 * R, ys, 0.44 * R, y - ys));
    }
    P.shape('paint', () => circle(c, x, y, R));
    P.detail(() => {
      circle(c, x, y, R * 0.84);                                     // groove where the rope runs
      for (let i = 0; i < 4; i++) { const a = rot + i * Math.PI / 2; c.moveTo(x + Math.cos(a) * R * 0.2, y + Math.sin(a) * R * 0.2); c.lineTo(x + Math.cos(a) * R * 0.72, y + Math.sin(a) * R * 0.72); }
    }, 0.6);
    P.shape('metal', () => circle(c, x, y, R * 0.18));
  }

  // ---- ROPE: polyline through the given points [[x, y], ...] ----
  function rope(c, points, w = 2.5) {
    const P = pen(c, w);
    P.strand('rope', () => points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)), 1);
  }

  // ---- bathroom SCALE: base centred at (x, y), w wide; the display shows caption (string) if there is room ----
  function scale(c, x, y, w, caption) {
    const P = pen(c, baseWidth(w)), h = 0.16 * w;
    P.shape('metal', () => rr(c, x - w / 2, y - h, w, h, h * 0.35));
    P.shape('rubber', () => rr(c, x - 0.18 * w, y - h * 0.78, 0.36 * w, h * 0.5, 2));
    if (caption && w > 50) {
      c.save(); c.fillStyle = '#9fe8c2';
      c.font = '700 ' + Math.round(h * 0.42) + 'px "Atkinson Hyperlegible Next", system-ui, sans-serif';
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(caption, x, y - h * 0.52); c.restore();
    }
    return y - h;                                                     // height of the platform, where the feet rest
  }

  // ---- LIFT: car w wide and h tall with the floor at y, hanging from the cable that rises up to height yc ----
  function elevator(c, x, y, w, h, yc = null) {
    const sp = Math.max(4, 0.05 * w), P = pen(c, baseWidth(w));
    if (yc !== null) P.strand('metal', () => { c.moveTo(x, yc); c.lineTo(x, y - h); }, 1.4);
    P.shape('fabric2', () => rr(c, x - w / 2, y - h, w, h, sp));
    P.shape('backdrop', () => c.rect(x - w / 2 + sp, y - h + sp, w - 2 * sp, h - 2 * sp));
    P.shape('metal', () => rr(c, x - 0.1 * w, y - h - sp * 0.6, 0.2 * w, sp * 1.4, 3)); // cable attachment
    P.detail(() => { c.moveTo(x - w / 2 + sp, y - h + 0.3 * h); c.lineTo(x + w / 2 - sp, y - h + 0.3 * h); }, 0.5); // handrail
    return sp;                                                        // wall thickness
  }

  // ---- BUS seen from the side, from x0 (rear) to x1 (front): wheels on the ground at y, roof at yt, inside floor at yp.
  //      The side has a large band of light windows through which the inside shows; rot = wheel rotation ----
  function bus(c, x0, x1, y, yt, yp, rot = 0) {
    const L = x1 - x0, h = y - yt, P = pen(c, baseWidth(h)), r = Math.min(0.1 * h, 0.05 * L) * 1.4, sp = Math.max(4, 0.05 * h);
    P.shape('paint', () => rr(c, x0, yt, L, yp - yt + r * 0.9, Math.min(12, 0.08 * h)));    // body
    const yv = yt + sp * 1.6, hv = (yp - yt) * 0.62;                                          // window band
    P.shape('backdrop', () => c.rect(x0 + sp, yv, L - 2 * sp, yp - yv));                          // inside
    c.save(); c.globalAlpha = 0.45; P.shape('glass', () => c.rect(x0 + sp, yv, L - 2 * sp, hv)); c.restore();
    for (let i = 1; i < 5; i++) P.shape('paint', () => c.rect(x0 + i * L / 5 - sp / 3, yv, sp * 0.66, hv * 0.25)); // pillars (top only)
    P.shape('rubber', () => rr(c, x0 - 0.01 * L, yp + r * 0.3, 0.03 * L, r * 0.5, 2));       // bumper
    P.shape('rubber', () => rr(c, x1 - 0.02 * L, yp + r * 0.3, 0.03 * L, r * 0.5, 2));
    P.dot(x1 - 0.012 * L, yp + r * 0.05, Math.max(2, 0.012 * L), 'light');                 // headlight
    wheel(c, x0 + 0.18 * L, y - r, r, rot, P);
    wheel(c, x0 + 0.82 * L, y - r, r, rot, P);
  }

  // ---- railway FLATCAR from x0 to x1: wheels on the rail at y, deck at yd ----
  function platform(c, x0, x1, y, yd, rot = 0) {
    const L = x1 - x0, P = pen(c, baseWidth(L * 0.3)), hd = Math.min(0.045 * L, (y - yd) * 0.3), r = Math.min(0.045 * L, (y - yd - hd) * 0.42);
    P.shape('metal', () => c.rect(x0 - 0.04 * L, yd + hd * 0.3, 0.05 * L, hd * 0.5));        // buffers
    P.shape('metal', () => c.rect(x1 - 0.01 * L, yd + hd * 0.3, 0.05 * L, hd * 0.5));
    P.shape('rubber', () => c.rect(x0 + 0.06 * L, yd + hd, L - 0.12 * L, Math.max(2, y - r - yd - hd))); // frame
    P.shape('wood', () => rr(c, x0, yd, L, hd, 2));                                          // plank deck
    P.detail(() => { for (let i = 1; i < 12; i++) { c.moveTo(x0 + i * L / 12, yd + 2); c.lineTo(x0 + i * L / 12, yd + hd - 2); } }, 0.45);
    for (const f of [0.12, 0.24, 0.76, 0.88]) wheel(c, x0 + f * L, y - r, r, rot, P);
  }

  // ---- railway COACH seen from the side from x0 to x1, wheels on the rail at y, h tall:
  //      large light windows through which the inside shows; sp = wall thickness (px).
  //      Returns the height of the inside floor ----
  function carriage(c, x0, x1, y, h, rot = 0, sp = Math.max(5, 0.07 * h)) {
    const L = x1 - x0, P = pen(c, baseWidth(h)), r = Math.min(0.06 * L, 0.14 * h), yb = y - 2 * r, top = yb - h;
    P.shape('rubber', () => c.rect(x0 + 0.08 * L, yb - 2, L - 0.16 * L, r + 2));                 // wheel bogie
    P.shape('fabric', () => rr(c, x0, top, L, h, Math.min(14, 0.08 * h)));
    // one single large pane, split by the pillars: the lower part of the side stays solid
    const yv = top + sp * 1.6, hv = h * 0.86 - sp * 1.6;
    P.shape('backdrop', () => c.rect(x0 + sp, yv, L - 2 * sp, hv));
    c.save(); c.globalAlpha = 0.5; P.shape('glass', () => c.rect(x0 + sp, yv, L - 2 * sp, hv)); c.restore();
    for (let i = 1; i < 4; i++) P.shape('fabric', () => c.rect(x0 + i * L / 4 - sp / 3, yv, sp * 0.66, hv * 0.3)); // pillars (top only)
    P.shape('fabric', () => c.rect(x0, top + h * 0.86, L, h * 0.14));                          // lower band
    wheel(c, x0 + 0.18 * L, y - r, r, rot, P);
    wheel(c, x1 - 0.18 * L, y - r, r, rot, P);
    return top + h * 0.86;                                            // inside floor (above the lower band)
  }

  // ---- BALL of radius r with two seams that turn with rot ----
  function ball(c, x, y, r, rot = 0, role = 'paint') {
    const P = pen(c, baseWidth(4 * r));
    P.shape(role, () => circle(c, x, y, r));
    P.detail(() => {
      c.save(); c.translate(x, y); c.rotate(rot);
      c.moveTo(-r, 0); c.bezierCurveTo(-r * 0.3, -r * 0.5, r * 0.3, r * 0.5, r, 0);
      c.moveTo(0, -r); c.bezierCurveTo(-r * 0.5, -r * 0.3, -r * 0.5, r * 0.3, 0, r);
      c.restore();
    }, 0.7);
  }

  // ---- wooden TABLE: top from x0 to x1 at height yp (upper edge), legs down to the floor yf ----
  function table(c, x0, x1, yp, yf) {
    const L = x1 - x0, P = pen(c, baseWidth(L * 0.3)), sp = Math.max(6, Math.min(14, 0.04 * L)), gw = Math.max(6, Math.min(12, 0.03 * L));
    for (const gx of [x0 + 0.06 * L, x1 - 0.06 * L - gw]) P.shape('wood', () => c.rect(gx, yp + sp, gw, yf - yp - sp), true);
    P.shape('wood', () => rr(c, x0, yp, L, sp, 3));
    P.detail(() => { c.moveTo(x0 + 0.05 * L, yp + sp * 0.5); c.lineTo(x1 - 0.05 * L, yp + sp * 0.5); }, 0.4);
  }

  // ---- closed BOOK seen from the side: base centred at (x, y), w wide and h tall (cover and pages) ----
  function book(c, x, y, w, h) {
    const P = pen(c, baseWidth(w * 0.5)), x0 = x - w / 2, cover = Math.max(2, 0.14 * h);
    P.shape('fabric', () => rr(c, x0, y - h, w, h, cover));                                     // cover
    P.shape('light', () => c.rect(x0 + cover * 1.4, y - h + cover, w - cover * 1.4, h - 2 * cover));  // pages
    P.detail(() => { for (const f of [0.35, 0.65]) { c.moveTo(x0 + cover * 2, y - h + f * h); c.lineTo(x0 + w - 2, y - h + f * h); } }, 0.35);
  }

  // ---- SUITCASE standing on the ground: left side x0, base at y, w wide and h tall, with the handle on top ----
  function suitcase(c, x0, y, w, h) {
    const P = pen(c, baseWidth(w)), mh = 0.3 * h;
    P.strand('rubber', () => { c.moveTo(x0 + 0.32 * w, y - h); c.lineTo(x0 + 0.32 * w, y - h - mh); c.lineTo(x0 + 0.68 * w, y - h - mh); c.lineTo(x0 + 0.68 * w, y - h); }, 1.2);
    P.shape('fabric2', () => rr(c, x0, y - h, w, h, Math.min(w, h) * 0.12));
    P.shape('rubber', () => { c.rect(x0 + 0.22 * w, y - h, 0.07 * w, h); c.rect(x0 + 0.71 * w, y - h, 0.07 * w, h); }); // straps
  }

  // ---- wooden BOARD from (x1, y1) to (x2, y2), sp thick: the upper edge passes through the two points ----
  function plank(c, x1, y1, x2, y2, sp) {
    const L = Math.hypot(x2 - x1, y2 - y1), P = pen(c, baseWidth(L * 0.2));
    c.save(); c.translate(x1, y1); c.rotate(Math.atan2(y2 - y1, x2 - x1));
    P.shape('wood', () => rr(c, 0, 0, L, sp, Math.min(3, sp / 2)));
    P.detail(() => { c.moveTo(L * 0.04, sp * 0.5); c.lineTo(L * 0.96, sp * 0.5); }, 0.4);
    c.restore();
  }

  // ---- MATTRESS lying on the ground: from x0 to x1, base at y, h thick ----
  function mattress(c, x0, x1, y, h) {
    const P = pen(c, 2), L = x1 - x0;
    P.shape('fabric', () => rr(c, x0, y - h, L, h, h * 0.35));
    P.shape('light', () => rr(c, x0, y - h * 0.62, L, h * 0.24, 0));
    P.detail(() => { for (let x = x0 + 18; x < x1 - 8; x += 22) { c.moveTo(x, y - h * 0.88); c.lineTo(x, y - h * 0.7); } }, 0.6);
  }

  // ---- hexagonal BOLT head seen from above, centred at (x, y), radius r, turned by rot ----
  function bolt(c, x, y, r, rot = 0) {
    const P = pen(c, 2);
    P.shape('rubber', () => { for (let i = 0; i < 6; i++) { const a = rot + i * Math.PI / 3; c[i ? 'lineTo' : 'moveTo'](x + r * Math.cos(a), y + r * Math.sin(a)); } c.closePath(); });
    P.dot(x, y, r * 0.35, 'metal');
  }

  // ---- WRENCH around a bolt at (x, y): L = distance from the bolt to the end of the handle, r = radius of the bolt.
  //      It lies along the x axis: rotate the canvas to tilt it ----
  function wrench(c, x, y, L, r) {
    const P = pen(c, 2.4), t = r * 0.72;                             // t = half width of the handle
    P.shape('metal', () => rr(c, x + r, y - t, L - r, 2 * t, t));
    // open jaw: a disc with a slot as wide as the bolt, open on the side opposite to the handle
    P.shape('metal', () => {
      const R = 2.1 * r, a = Math.asin(0.87 * r / R);
      c.moveTo(x + 0.75 * r, y - 0.87 * r); c.lineTo(x - R * Math.cos(a), y - 0.87 * r);
      c.arc(x, y, R, Math.PI + a, Math.PI - a + 2 * Math.PI); c.lineTo(x + 0.75 * r, y + 0.87 * r); c.closePath();
    });
    P.detail(() => { c.moveTo(x + 3 * r, y); c.lineTo(x + L - 1.5 * r, y); }, 1.2);
  }

  // ---- STEERING WHEEL centred at (x, y), radius R, turned by rot ----
  function steeringWheel(c, x, y, R, rot = 0) {
    const P = pen(c, 0.13 * R);
    P.strand('metal', () => { for (const a of [0, Math.PI, Math.PI / 2]) { c.moveTo(x, y); c.lineTo(x + 0.94 * R * Math.cos(a + rot), y + 0.94 * R * Math.sin(a + rot)); } }, 0.9);
    P.strand('rubber', () => circle(c, x, y, R), 1.1);
    P.shape('rubber', () => circle(c, x, y, 0.24 * R));
    P.dot(x, y, 0.1 * R, 'metal');
  }

  // ---- LADDER from (x1, y1) to (x2, y2), seen almost from the side: two rails w apart and rungs every gap px ----
  function ladder(c, x1, y1, x2, y2, w, gap) {
    const L = Math.hypot(x2 - x1, y2 - y1), P = pen(c, Math.max(2.5, w * 0.35));
    c.save(); c.translate(x1, y1); c.rotate(Math.atan2(y2 - y1, x2 - x1));
    P.strand('rope', () => { for (let s = gap; s < L - gap * 0.4; s += gap) { c.moveTo(s, 0); c.lineTo(s, -w); } }, 0.9);
    P.strand('wood', () => { c.moveTo(0, 0); c.lineTo(L, 0); c.moveTo(0, -w); c.lineTo(L, -w); });
    c.restore();
  }

  /* ---- three everyday levers, drawn along the segment from x (left end) to x + L, at height y ----
     crowbar: the bent tip is at the left end; wheelbarrow: the axle of the wheel is at (x, y), the handles at the right end;
     tweezers: the two arms are joined at the left end, the lower one runs along y at its right end. */
  function crowbar(c, x, y, L) {
    const P = pen(c, 9);
    P.strand('fabric2', () => { c.moveTo(x, y); c.lineTo(x + 0.03 * L, y + 7); c.lineTo(x + 0.1 * L, y + 2); c.lineTo(x + L, y); });
  }
  function wheelbarrow(c, x, y, L) {
    const P = pen(c, 6), r = Math.min(30, 0.085 * L), t = Math.min(64, 0.2 * L);   // t = depth of the tray
    P.strand('metal', () => { c.moveTo(x + 0.58 * L, y - 2); c.lineTo(x + 0.63 * L, y + r); c.lineTo(x + 0.7 * L, y + r); }, 0.8);   // leg
    P.shape('fabric', () => { c.moveTo(x + 0.08 * L, y - t); c.lineTo(x + 0.68 * L, y - 0.85 * t); c.lineTo(x + 0.56 * L, y - 3); c.lineTo(x + 0.2 * L, y - 3); c.closePath(); });
    P.shape('soil', () => { c.moveTo(x + 0.1 * L, y - t); c.quadraticCurveTo(x + 0.36 * L, y - 1.65 * t, x + 0.66 * L, y - 0.86 * t); c.closePath(); }, true);
    P.strand('wood', () => { c.moveTo(x, y); c.lineTo(x + L, y); });
    wheel(c, x, y, r);
  }
  function tweezers(c, x, y, L) {
    const P = pen(c, 6), g = 0.1 * L;                               // g = opening at the tips
    P.strand('metal', () => { c.moveTo(x, y - g / 2); c.quadraticCurveTo(x + 0.5 * L, y - 1.35 * g, x + L, y - g); }, 1);
    P.strand('metal', () => { c.moveTo(x, y - g / 2); c.quadraticCurveTo(x + 0.5 * L, y + 0.35 * g, x + L, y); }, 1);
    P.dot(x, y - g / 2, 6, 'metal');
  }

  /* ---- ROLY-POLY toy: hemisphere of radius R whose centre is at (x, y), with a puppet on top, tilted by rot;
     the ballast is a small disc at the distance b above the centre (negative = below) ---- */
  function rolyPoly(c, x, y, R, rot, b) {
    const P = pen(c, 2);
    c.save(); c.translate(x, y); c.rotate(rot);
    P.shape('fabric', () => { c.moveTo(-0.62 * R, 0); c.bezierCurveTo(-0.6 * R, -0.75 * R, -0.36 * R, -1.02 * R, 0, -1.02 * R); c.bezierCurveTo(0.36 * R, -1.02 * R, 0.6 * R, -0.75 * R, 0.62 * R, 0); c.closePath(); });
    P.shape('paint', () => { c.moveTo(-R, 0); c.arc(0, 0, R, Math.PI, 0, true); c.closePath(); });
    c.beginPath(); c.arc(0, -1.36 * R, 0.4 * R, 0, Math.PI * 2); c.fillStyle = '#d4a181'; c.fill();                  // head
    P.shape('fabric2', () => { c.moveTo(-0.42 * R, -1.5 * R); c.lineTo(0, -2.2 * R); c.lineTo(0.42 * R, -1.5 * R); c.closePath(); });   // hat
    P.dot(0, -2.2 * R, 0.09 * R, 'paint');
    P.dot(-0.14 * R, -1.34 * R, 0.045 * R, 'rubber'); P.dot(0.14 * R, -1.34 * R, 0.045 * R, 'rubber');
    P.detail(() => c.arc(0, -1.27 * R, 0.14 * R, 0.3, Math.PI - 0.3), 1);
    P.dot(0, -b, 0.17 * R, 'rubber');
    c.restore();
  }

  /* ---- LIQUID inside any container: trace() builds the inner outline of the container,
     the liquid fills it from height y (free surface, px) downwards. role = colour of the liquid
     ('water', 'oil', 'metal' for mercury...) or an 'rgb(...)'/'#rrggbb' colour; a = opacity.
     A lighter line marks the free surface ---- */
  function liquid(c, trace, y, role = 'water', a = 0.85) {
    const K = colours(), col = K[role] || role;
    c.save();
    c.beginPath(); trace(); c.clip();
    c.globalAlpha *= a; c.fillStyle = col; c.fillRect(-1e4, y, 2e4, 2e4);
    c.globalAlpha = Math.min(1, c.globalAlpha * 1.2); c.fillStyle = 'rgba(255,255,255,.45)'; c.fillRect(-1e4, y, 2e4, 2);
    c.restore();
  }

  /* ---- glass TANK open at the top, seen from the side: inside from x0 to x1 and from the rim y0 to the bottom y1 (px),
     walls sp thick outside the inside. If level is a number, it holds liquid up to that height.
     Returns the function that traces the inside (useful to redraw the liquid over submerged objects) ---- */
  function tank(c, x0, y0, x1, y1, level = null, role = 'water', sp = 6) {
    const P = pen(c, baseWidth(x1 - x0)), inner = () => c.rect(x0, y0 - 50, x1 - x0, y1 - y0 + 50);
    c.save(); c.globalAlpha *= 0.35; P.shape('glass', () => c.rect(x0, y0, x1 - x0, y1 - y0)); c.restore();  // the glass at the back
    if (level !== null) liquid(c, inner, level, role);
    P.shape('metal', () => { c.rect(x0 - sp, y0, sp, y1 - y0 + sp); c.rect(x1, y0, sp, y1 - y0 + sp); c.rect(x0 - sp, y1, x1 - x0 + 2 * sp, sp); });
    P.shape('light', () => { c.rect(x0 - sp, y0 - 2, sp, 3); c.rect(x1, y0 - 2, sp, 3); });          // upper rim
    return inner;
  }

  /* ---- dial PRESSURE GAUGE with centre (x, y) and radius r: needle on a 270° arc, frac (0–1) = full scale;
     caption (optional) = value written in the small window below the centre ---- */
  function gauge(c, x, y, r, frac, caption) {
    const P = pen(c, baseWidth(4 * r)), a0 = 0.75 * Math.PI, a1 = 2.25 * Math.PI;
    const a = a0 + Math.max(0, Math.min(1, frac)) * (a1 - a0);
    P.shape('metal', () => circle(c, x, y, r));
    P.shape('light', () => circle(c, x, y, r * 0.84));
    P.detail(() => { for (let i = 0; i <= 10; i++) { const t = a0 + i * (a1 - a0) / 10, l = i % 5 ? 0.12 : 0.22;
      c.moveTo(x + Math.cos(t) * r * 0.8, y + Math.sin(t) * r * 0.8); c.lineTo(x + Math.cos(t) * r * (0.8 - l), y + Math.sin(t) * r * (0.8 - l)); } }, 0.6);
    if (caption && r > 22) {
      c.save(); c.fillStyle = '#2b3043'; c.font = '700 ' + Math.round(r * 0.28) + 'px "Atkinson Hyperlegible Next", system-ui, sans-serif';
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(caption, x, y + r * 0.45); c.restore();
    }
    c.save(); c.strokeStyle = '#d1263b'; c.lineWidth = Math.max(1.5, r * 0.07); c.lineCap = 'round';
    c.beginPath(); c.moveTo(x - Math.cos(a) * r * 0.15, y - Math.sin(a) * r * 0.15); c.lineTo(x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.7); c.stroke(); c.restore();
    P.dot(x, y, r * 0.1, 'rubber');
  }

  /* ---- liquid THERMOMETER, vertical: capillary from yTop down to the bulb centred at (x, yBulb), bulb radius r.
     The coloured liquid fills the bulb and rises in the capillary up to height level (px; null = only the bulb).
     The scale (ticks, numbers) is drawn by whoever uses it, next to the capillary (at x + r) ---- */
  function thermometer(c, x, yTop, yBulb, level = null, r = 7) {
    const P = pen(c, baseWidth(4 * r)), tw = r * 1.1, cw = Math.max(2, r * 0.42);   // tw = glass tube, cw = capillary
    P.shape('glass', () => { rr(c, x - tw / 2, yTop - tw / 2, tw, yBulb - yTop + tw / 2, tw / 2); circle(c, x, yBulb, r * 1.3); });
    P.shape('hot', () => circle(c, x, yBulb, r));
    if (level !== null) P.shape('hot', () => c.rect(x - cw / 2, Math.max(yTop, Math.min(level, yBulb)), cw, yBulb - Math.max(yTop, Math.min(level, yBulb))));
    c.save(); c.fillStyle = 'rgba(255,255,255,.45)'; c.fillRect(x - tw / 2 + 1, yTop, 1.5, yBulb - yTop - r); c.restore();  // glint on the glass
  }

  /* ---- gas BURNER resting on the ground at y, centred at x, w wide: metal body and a crown of flames.
     power (0–1) sets the height of the flames (0 = off); t (s) makes them flicker.
     Returns the height of the grid on top, where a pot rests ---- */
  function burner(c, x, y, w, power = 1, t = 0) {
    const P = pen(c, baseWidth(w)), hb = 0.28 * w, yg = y - hb - 0.32 * w;
    P.shape('metal', () => rr(c, x - w / 2, y - hb, w, hb, hb * 0.25));
    P.shape('rubber', () => rr(c, x - 0.32 * w, y - hb - 0.06 * w, 0.64 * w, 0.06 * w, 2));      // burner crown
    P.shape('metal', () => { c.rect(x - w / 2, yg, 0.05 * w, y - hb - yg); c.rect(x + 0.45 * w, yg, 0.05 * w, y - hb - yg); });  // grid legs
    P.shape('rubber', () => c.rect(x - w / 2, yg - 0.035 * w, w, 0.035 * w));                       // grid
    if (power > 0.01) {
      const n = 6, fh = 0.24 * w * (0.35 + 0.65 * power);
      for (let i = 0; i < n; i++) {
        const fx = x - 0.27 * w + i * 0.54 * w / (n - 1), k = 1 + 0.12 * Math.sin(9 * t + i * 1.7), hh = fh * k, bw = 0.045 * w;
        const yb = y - hb - 0.06 * w;
        P.shape('flame', () => { c.moveTo(fx - bw, yb); c.quadraticCurveTo(fx - bw, yb - hh * 0.55, fx, yb - hh); c.quadraticCurveTo(fx + bw, yb - hh * 0.55, fx + bw, yb); });
        c.save(); c.globalAlpha *= 0.5; P.shape('light', () => { c.moveTo(fx - bw * 0.45, yb); c.quadraticCurveTo(fx, yb - hh * 0.7, fx + bw * 0.45, yb); }); c.restore();
      }
    }
    return yg - 0.035 * w;
  }

  /* ---- metal POT resting at y (bottom), centred at x, w wide and h tall, with two side handles.
     If level is a number it holds liquid (role) up to that height. Returns the function that traces the inside ---- */
  function pot(c, x, y, w, h, level = null, role = 'water') {
    const P = pen(c, baseWidth(w)), sp = Math.max(3, 0.035 * w), x0 = x - w / 2, inner = () => c.rect(x0 + sp, y - h - 50, w - 2 * sp, h - sp + 50);
    P.shape('metal', () => { rr(c, x0 - 0.13 * w, y - h + 0.12 * h, 0.15 * w, 0.06 * h + 3, 3); rr(c, x0 + w - 0.02 * w, y - h + 0.12 * h, 0.15 * w, 0.06 * h + 3, 3); }, true); // handles
    P.shape('metal', () => c.rect(x0, y - h, w, h), true);           // inside wall at the back (darker)
    if (level !== null) liquid(c, inner, level, role);
    P.shape('metal', () => { c.rect(x0, y - h, sp, h); c.rect(x0 + w - sp, y - h, sp, h); rr(c, x0, y - sp, w, sp, 2); });
    P.shape('light', () => { c.rect(x0, y - h - 1, sp, 2); c.rect(x0 + w - sp, y - h - 1, sp, 2); });
    return inner;
  }

  /* ---- glass BEAKER resting at y, centred at x, w wide and h tall, with a pour spout and a few graduation ticks.
     If level is a number it holds liquid (role) up to that height. Returns the function that traces the inside ---- */
  function beaker(c, x, y, w, h, level = null, role = 'water') {
    const P = pen(c, baseWidth(w)), sp = Math.max(2, 0.03 * w), x0 = x - w / 2, inner = () => c.rect(x0 + sp, y - h - 50, w - 2 * sp, h - sp + 50);
    c.save(); c.globalAlpha *= 0.35; P.shape('glass', () => c.rect(x0, y - h, w, h)); c.restore();
    if (level !== null) liquid(c, inner, level, role);
    c.save(); c.globalAlpha *= 0.9;
    P.shape('glass', () => { c.rect(x0, y - h, sp, h); c.rect(x0 + w - sp, y - h, sp, h); rr(c, x0, y - sp, w, sp, 2);
      c.moveTo(x0, y - h); c.lineTo(x0 - 0.08 * w, y - h - 0.05 * w); c.lineTo(x0 + sp, y - h + 0.04 * w); });  // spout
    c.restore();
    P.detail(() => { for (let i = 1; i <= 4; i++) { const yy = y - h * i / 5; c.moveTo(x0 + w - sp - 0.18 * w, yy); c.lineTo(x0 + w - sp - 2, yy); } }, 0.45);
    return inner;
  }

  /* ---- CALORIMETER resting at y, centred at x, w wide and h tall: a thick insulating jacket around a thin
     inner vessel, open at the top. If level is a number the vessel holds liquid up to that height.
     Returns { inner, x0, x1, y0, y1 }: tracing function and edges of the inner vessel (px) ---- */
  function calorimeter(c, x, y, w, h, level = null, role = 'water') {
    const P = pen(c, baseWidth(w)), j = 0.14 * w, x0 = x - w / 2 + j, x1 = x + w / 2 - j, y0 = y - h + 0.06 * h, y1 = y - j * 0.8;
    const inner = () => c.rect(x0, y0 - 50, x1 - x0, y1 - y0 + 50);
    P.shape('wall', () => rr(c, x - w / 2, y - h, w, h, j * 0.5));                  // insulating jacket
    P.detail(() => { for (let yy = y - h + j; yy < y - 4; yy += j * 0.7) { c.moveTo(x - w / 2 + 3, yy); c.lineTo(x0 - 3, yy); c.moveTo(x1 + 3, yy); c.lineTo(x + w / 2 - 3, yy); } }, 0.4);
    P.shape('backdrop', () => c.rect(x0, y0, x1 - x0, y1 - y0));
    c.save(); c.globalAlpha *= 0.4; P.shape('glass', () => c.rect(x0, y0, x1 - x0, y1 - y0)); c.restore();
    if (level !== null) liquid(c, inner, level, role);
    P.shape('metal', () => { c.rect(x0 - 3, y0, 3, y1 - y0 + 3); c.rect(x1, y0, 3, y1 - y0 + 3); c.rect(x0 - 3, y1, x1 - x0 + 6, 3); });
    return { inner, x0, x1, y0, y1 };
  }

  // ---- ICE CUBE with centre (x, y) and side s, rotated by rot (radians); a white glint gives the shine ----
  function iceCube(c, x, y, s, rot = 0) {
    const P = pen(c, baseWidth(s * 3));
    c.save(); c.translate(x, y); c.rotate(rot);
    P.shape('ice', () => rr(c, -s / 2, -s / 2, s, s, s * 0.18));
    c.fillStyle = 'rgba(255,255,255,.6)'; c.fillRect(-s * 0.3, -s * 0.3, s * 0.32, s * 0.1);
    c.restore();
  }

  /* ---- electric HEATER standing on the floor at y, centred at x, w wide and h tall: a case with
     four horizontal heating bars that glow (role hot) when glow = 1 and stay dark when glow = 0 ---- */
  function heater(c, x, y, w, h, glow = 0) {
    const P = pen(c, baseWidth(w)), x0 = x - w / 2;
    P.shape('metal', () => { c.rect(x0 + 0.1 * w, y - 0.1 * h, 0.08 * w, 0.1 * h); c.rect(x0 + 0.82 * w, y - 0.1 * h, 0.08 * w, 0.1 * h); }); // feet
    P.shape('fabric2', () => rr(c, x0, y - h, w, 0.9 * h, 0.08 * w));
    P.shape('rubber', () => rr(c, x0 + 0.1 * w, y - 0.9 * h, 0.8 * w, 0.66 * h, 0.04 * w));
    for (let i = 0; i < 4; i++) {
      const yy = y - 0.82 * h + i * 0.15 * h;
      P.shape('metal', () => rr(c, x0 + 0.15 * w, yy, 0.7 * w, 0.06 * h, 0.03 * h));
      if (glow > 0) { c.save(); c.globalAlpha *= glow; P.shape('hot', () => rr(c, x0 + 0.15 * w, yy, 0.7 * w, 0.06 * h, 0.03 * h)); c.restore(); }
    }
  }

  /* ---- leaning TOWER of Pisa, h tall, base centred at (x, y): ground storey with blind arches, six galleries, narrower belfry.
     The lean is a little more than the real one (about 4°), so that it shows at a small size ---- */
  function tower(c, x, y, h) {
    const P = pen(c, 1), w = 0.27 * h, ring = 0.018 * h;
    c.save(); c.translate(x, y); c.rotate(5.5 * Math.PI / 180);
    // storey from height a to height b (fractions of h), sw wide, with n arches: seen on a cylinder, they get narrower towards the sides
    const storey = (a, b, sw, n, tall) => {
      const y0 = -a * h, y1 = -b * h, room = y0 - y1 - ring;
      P.shape('marble', () => c.rect(-sw / 2, y1, sw, y0 - y1));
      c.beginPath();
      for (let i = 0; i < n; i++) {
        const edge = k => Math.sin((k / n - 0.5) * 2.6) / Math.sin(1.3) * sw * 0.47;
        const l = edge(i + 0.17), r = edge(i + 0.83), rad = (r - l) / 2, top = y0 - room * tall + rad;
        c.moveTo(l, y0); c.lineTo(l, top); c.arc((l + r) / 2, top, rad, Math.PI, 0); c.lineTo(r, y0); c.closePath();
      }
      c.fillStyle = 'rgba(20,30,70,.3)'; c.fill();
      P.shape('marble', () => c.rect(-sw / 2 - ring * 0.6, y1, sw + ring * 1.2, ring));   // cornice
    };
    storey(0, 0.2, w, 5, 0.8);
    for (let i = 0; i < 6; i++) storey(0.2 + i * 0.11, 0.31 + i * 0.11, w * 0.94, 7, 0.82);
    storey(0.86, 1, w * 0.72, 4, 0.75);
    // side in the shade
    c.fillStyle = 'rgba(20,30,70,.13)';
    c.fillRect(w * 0.2, -0.86 * h, w * 0.27, 0.86 * h); c.fillRect(w * 0.15, -h, w * 0.21, 0.14 * h);
    c.restore();
  }

  /* ---- GUELPH TOWER of Pisa (15th century), h tall, base centred at (x, y): slender square brick shaft, with a slightly wider top
     resting on tall pointed arches with white stone corbels, openings under the eaves and a low roof. Drawn 100 units tall, y downwards; haze as in pen ---- */
  function guelphTower(c, x, y, h, haze = 0) {
    const P = pen(c, 0.6, haze);
    c.save(); c.translate(x, y); c.scale(h / 100, h / 100);
    P.shape('brick', () => { c.moveTo(-11, 0); c.lineTo(-9.6, -84); c.lineTo(9.6, -84); c.lineTo(11, 0); c.closePath(); });   // shaft, tapering slightly
    P.detail(() => { for (let i = 0; i < 28; i++) { const a = -8 + (i * 0.618 % 1) * 13, b = -4 - i * 2.6; c.moveTo(a, b); c.lineTo(a + 3, b); } });
    P.shape('marble', () => { for (const [a, b, w] of [[-9.6, -72, 2.6], [-9.8, -67, 1.8], [-5, -38, 2.6], [-1.5, -36, 1.8], [6.9, -70, 2.6]]) c.rect(a, b, w, 1.8); });   // a few white stones among the bricks
    P.shape('brick', () => c.rect(-12, -97, 24, 13));                 // wider top
    for (let i = 0; i < 5; i++) {
      const a = -12 + i * 4.8;                                        // left end of the i-th arch
      P.shape('rubber', () => { c.moveTo(a + 0.9, -80); c.lineTo(a + 0.9, -85.5); c.quadraticCurveTo(a + 1.1, -88, a + 2.4, -89.6); c.quadraticCurveTo(a + 3.7, -88, a + 3.9, -85.5); c.lineTo(a + 3.9, -80); c.closePath(); });
    }
    P.shape('marble', () => {                                         // corbels: they narrow downwards until they meet the shaft
      for (let i = 0; i < 6; i++) { const a = -12 + i * 4.8, k = a * 0.8; c.moveTo(a - 0.9, -85); c.lineTo(a + 0.9, -85); c.lineTo(k + 0.5, -78.5); c.lineTo(k - 0.5, -78.5); c.closePath(); }
    });
    P.shape('opening', () => { for (const a of [-9.6, -2.6, 4.4]) c.rect(a, -96, 5.2, 2.8); c.rect(-1.2, -66, 2.4, 3.6); c.rect(-1.2, -47, 2.4, 3.6); });
    P.shape('bark', () => c.rect(-3, -10, 6, 10));
    c.fillStyle = 'rgba(20,30,70,.13)'; c.beginPath(); c.moveTo(4.6, -84); c.lineTo(9.6, -84); c.lineTo(11, 0); c.lineTo(5.4, 0); c.closePath(); c.fill(); c.fillRect(6, -97, 6, 13);   // side in the shade
    P.shape('roof', () => { c.moveTo(-14, -97); c.lineTo(-7, -100); c.lineTo(7, -100); c.lineTo(14, -97); c.closePath(); });
    c.restore();
  }

  /* ---- outdoor LANDSCAPE filling a W × H scene: sky with clouds (and stars, in the dark theme), two rows of hills, the ground with its surface at y.
     cam = abscissa (m) of the left edge, ppm = pixels per metre: when the camera moves, the farther things are the less they shift.
     o = optional settings:
     - ground: 'stone' (default: slabs 1 m long, with their joints at whole metres, and soil below), 'lawn', 'road', 'rails', 'ice'
       or 'water' (a river or a lake: y is the edge of the far bank, the ripples are still relative to it);
     - clouds: false leaves them out;
     - landmark(dx, yb) changes the setting: a plain with low hills beyond it and, standing on the horizon line, whatever the function draws;
       dx = how far it has shifted to the left (px), yb = height of its base ---- */
  function landscape(c, W, H, y, cam, ppm, { ground = 'stone', clouds = true, landmark } = {}) {
    const K = colours(), P = pen(c, 2);
    const sky = c.createLinearGradient(0, 0, 0, y);
    sky.addColorStop(0, K.sky); sky.addColorStop(1, K.horizon);
    c.fillStyle = sky; c.fillRect(0, 0, W, y);
    // stars: so far away that they do not shift with the camera. Steps of 0.755 and 0.57 (modulo 1) scatter them evenly without a
    // visible pattern, always in the same places; they have three sizes and brightnesses, and fade towards the horizon
    c.fillStyle = K.star;
    for (let i = 1; i <= Math.min(60, W / 9); i++) {
      const sx = (i * 0.7549) % 1 * W, sy = (i * 0.5698) % 1, bright = [0.45, 0.65, 1][i * 7 % 11 % 3];
      c.globalAlpha = bright * (1 - 0.7 * sy);
      c.beginPath(); c.arc(sx, sy * y * 0.8, 0.6 + 0.8 * bright, 0, Math.PI * 2); c.fill();
    }
    c.globalAlpha = 1;
    // clouds: [abscissa and height as fractions of the scene, width in px on a wide scene]; those leaving on the left come back on the right.
    // They are smaller on narrow screens and in low scenes
    const span = W + 160, size = Math.max(0.65, Math.min(1, W / 650)) * Math.min(1, y / 150);
    if (clouds) for (const [fx, fy, full] of [[0.16, 0.3, 74], [0.5, 0.16, 96], [0.83, 0.34, 64]]) {
      const x = (((fx * span - cam * ppm * 0.06) % span) + span) % span - 80, yc = fy * y, w = full * size;
      P.shape('cloud', () => {
        rr(c, x - w / 2, yc - w * 0.1, w, w * 0.2, w * 0.1);
        circle(c, x - w * 0.14, yc - w * 0.09, w * 0.15); circle(c, x + w * 0.12, yc - w * 0.13, w * 0.2);
      });
    }
    // hills: height h (fraction of y) modulated by two sine waves, shifted by the fraction "shift" of the camera movement.
    // In the scenes seen from far away (few pixels per metre) they are drawn at 45 px/m, otherwise they would be too close together
    const hillScale = Math.max(45, ppm);
    const hills = (role, h, shift, phase) => P.shape(role, () => {
      c.moveTo(0, y);
      for (let x = 0; x <= W + 8; x += 8) {
        const m = (x + cam * ppm * shift) / hillScale + phase;         // position along the hills (m)
        c.lineTo(x, y - y * h * (1 + 0.3 * Math.sin(m * 0.9) + 0.18 * Math.sin(m * 2.1 + 1)));
      }
      c.lineTo(W + 8, y); c.closePath();
    });
    if (landmark) {
      const yb = y * 0.9;                                             // horizon: far edge of the plain
      hills('hill', 0.17, 0.06, 3);
      landmark(cam * ppm * 0.15, yb + 3);
      c.fillStyle = K.meadow; c.fillRect(0, yb, W, y - yb);           // the plain covers the foot of the landmark, which rests on the horizon
    } else {
      hills('hill', 0.24, 0.15, 0);
      hills('meadow', 0.11, 0.35, 4);
    }
    // ground: what lies below the surface, then the surface layer
    c.fillStyle = { road: K.asphalt, ice: K.ice, water: K.water }[ground] || K.soil; c.fillRect(0, y, W, H - y);
    if (ground === 'stone') paving(c, W, y, cam, ppm, 'stone');
    else if (ground === 'lawn') {
      c.fillStyle = K.meadow; c.fillRect(0, y, W, 9);
      c.fillStyle = 'rgba(0,0,0,.14)'; c.fillRect(0, y, W, 9);        // darker than the meadow behind
    } else if (ground === 'road') { c.fillStyle = 'rgba(0,0,0,.22)'; c.fillRect(0, y, W, 2); }
    else if (ground === 'ice') { c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(0, y, W, 3); }
    else if (ground === 'water') {                                    // strip of bare earth along the bank, then short ripples in four rows
      P.shape('soil', () => c.rect(0, y - 2, W, 4));
      c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 1.5; c.lineCap = 'round'; c.beginPath();
      const gap = Math.max(1.6, 60 / ppm);                            // distance between two ripples of the same row (m)
      for (let row = 0; row < 4; row++) for (let i = Math.floor(cam / gap) - 1; (i * gap - cam) * ppm < W; i++) {
        const x = ((i + row * 0.37 % 1) * gap - cam) * ppm, yr = y + 8 + row * (H - y - 8) / 4;
        c.moveTo(x, yr); c.lineTo(x + (row % 2 ? 0.2 : 0.32) * gap * ppm, yr);
      }
      c.stroke();
    } else if (ground === 'rails') {                                    // sleepers about 0.6 m apart, at least 14 px, and the rail on top of them
      const gap = Math.max(0.6, 14 / ppm);
      P.shape('rope', () => { for (let i = Math.floor(cam / gap); (i * gap - cam) * ppm < W; i++) c.rect((i * gap - cam) * ppm, y + 4, gap * ppm * 0.5, 5); });
      P.shape('metal', () => c.rect(0, y, W, 4));
      c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(0, y + 3, W, 1);
    }
  }

  // surface layer of a floor, 10 px thick below height y: slabs 1 m long (2 m, 3 m... if they would be too short to be seen)
  function paving(c, W, y, cam, ppm, role) {
    const P = pen(c, 2), thick = 10, long = Math.ceil(24 / ppm);
    P.shape(role, () => c.rect(0, y, W, thick));
    P.detail(() => { for (let m = Math.floor(cam / long) * long; (m - cam) * ppm < W + 1; m += long) { const x = (m - cam) * ppm; c.moveTo(x, y + 1); c.lineTo(x, y + thick - 1); } }, 0.9);
    c.fillStyle = 'rgba(0,0,0,.16)'; c.fillRect(0, y + thick, W, 2);  // shadow under the slabs
  }

  /* ---- ROOM filling a W × H scene, for the indoor experiments: plain wall with a panelled lower part and a skirting board,
     wooden floor whose surface is at y. cam and ppm as in landscape: the wall and the floor shift together.
     windows = list of [x, y, w, h] (px): each shows the sky and a hill ---- */
  function room(c, W, H, y, cam = 0, ppm = 80, windows = []) {
    const K = colours(), P = pen(c, 2), yp = y - Math.min(90, y * 0.3);   // yp = top of the panelling
    c.fillStyle = K.plaster; c.fillRect(0, 0, W, y);
    for (const [wx, wy, w, h] of windows) {
      const sky = c.createLinearGradient(0, wy, 0, wy + h);
      sky.addColorStop(0, K.sky); sky.addColorStop(1, K.horizon);
      c.fillStyle = sky; c.fillRect(wx, wy, w, h);
      P.shape('hill', () => { c.moveTo(wx, wy + h); c.lineTo(wx, wy + h * 0.8); c.quadraticCurveTo(wx + w * 0.4, wy + h * 0.55, wx + w, wy + h * 0.78); c.lineTo(wx + w, wy + h); c.closePath(); });
      P.shape('wall', () => {                                        // frame, central bar and sill
        c.rect(wx - 5, wy - 5, w + 10, 5); c.rect(wx - 5, wy, 5, h); c.rect(wx + w, wy, 5, h);
        c.rect(wx + w / 2 - 2, wy, 4, h); c.rect(wx - 10, wy + h, w + 20, 6);
      });
    }
    c.fillStyle = 'rgba(120,90,50,.09)'; c.fillRect(0, yp, W, y - yp);
    c.strokeStyle = 'rgba(120,90,50,.16)'; c.lineWidth = 1.5; c.beginPath();
    c.moveTo(0, yp); c.lineTo(W, yp);
    const wide = Math.ceil(40 / ppm);                                 // width of a panel (m)
    for (let m = Math.floor(cam / wide) * wide; (m - cam) * ppm < W; m += wide) { const x = (m - cam) * ppm; c.moveTo(x, yp); c.lineTo(x, y); }
    c.stroke();
    P.shape('wall', () => c.rect(0, y - 7, W, 7));                    // skirting board
    P.shape('parquet', () => c.rect(0, y, W, H - y));
    c.fillStyle = 'rgba(0,0,0,.1)'; c.fillRect(0, y + 10, W, H - y - 10);
    paving(c, W, y, cam, ppm, 'parquet');
  }

  // ---- coil SPRING from (x1, y1) to (x2, y2), wide 2·a px, with n coils: the more it is stretched, the wider apart they are ----
  function spring(c, x1, y1, x2, y2, a = 10, n = 9) {
    const L = Math.hypot(x2 - x1, y2 - y1), P = pen(c, 2.6), end = Math.min(8, L * 0.12);   // end = straight piece at each end
    c.save(); c.translate(x1, y1); c.rotate(Math.atan2(y2 - y1, x2 - x1));
    P.strand('metal', () => {
      c.moveTo(0, 0); c.lineTo(end, 0);
      for (let i = 0; i < 2 * n; i++) c.lineTo(end + (i + 0.5) / (2 * n) * (L - 2 * end), i % 2 ? a : -a);
      c.lineTo(L - end, 0); c.lineTo(L, 0);
    });
    c.restore();
  }

  // ---- CAR seen from the side, facing right: front bumper at x, wheels on the ground at y, L long; colour = role; rot = wheel rotation ----
  function car(c, x, y, L, role = 'fabric', rot = 0) {
    const P = pen(c, baseWidth(L)), r = 0.085 * L, x0 = x - L, yb = y - 0.9 * r, hb = 0.15 * L;  // yb = bottom of the body, hb = its height
    P.shape(role, () => {                                             // cabin
      c.moveTo(x0 + 0.14 * L, yb - hb); c.lineTo(x0 + 0.27 * L, yb - 2 * hb); c.lineTo(x0 + 0.56 * L, yb - 2 * hb); c.lineTo(x0 + 0.74 * L, yb - hb); c.closePath();
    });
    P.shape('glass', () => {                                          // side windows
      c.moveTo(x0 + 0.21 * L, yb - hb); c.lineTo(x0 + 0.29 * L, yb - 1.83 * hb); c.lineTo(x0 + 0.40 * L, yb - 1.83 * hb); c.lineTo(x0 + 0.40 * L, yb - hb); c.closePath();
      c.moveTo(x0 + 0.44 * L, yb - hb); c.lineTo(x0 + 0.44 * L, yb - 1.83 * hb); c.lineTo(x0 + 0.54 * L, yb - 1.83 * hb); c.lineTo(x0 + 0.67 * L, yb - hb); c.closePath();
    });
    P.shape(role, () => rr(c, x0, yb - hb, L, hb, 0.05 * L));         // body
    P.dot(x - 0.03 * L, yb - 0.65 * hb, Math.max(1.5, 0.018 * L), 'light');   // headlight
    wheel(c, x0 + 0.2 * L, y - r, r, rot, P);
    wheel(c, x - 0.2 * L, y - r, r, rot, P);
  }

  // ---- flower VASE: base centred at (x, y), h tall including the plant ----
  function vase(c, x, y, h) {
    const P = pen(c, 2), hv = 0.45 * h, w = 0.5 * h;
    P.strand('meadow', () => { for (const d of [-0.24, 0, 0.24]) { c.moveTo(x, y - hv); c.quadraticCurveTo(x, y - 0.7 * h, x + d * h, y - 0.84 * h); } });
    for (const [d, r] of [[-0.24, 0.1], [0, 0.13], [0.24, 0.1]]) P.dot(x + d * h, y - 0.86 * h, r * h, 'paint');
    P.shape('hot', () => { c.moveTo(x - w * 0.42, y - hv * 0.8); c.lineTo(x + w * 0.42, y - hv * 0.8); c.lineTo(x + w * 0.28, y); c.lineTo(x - w * 0.28, y); c.closePath(); });
    P.shape('hot', () => rr(c, x - w / 2, y - hv, w, hv * 0.26, 2));
  }

  // ---- CANDLE: base centred at (x, y), h tall including the flame; a negative h draws it upside down (inverted images) ----
  function candle(c, x, y, h) {
    c.save(); c.translate(x, y); c.scale(Math.abs(h) / 100, h / 100);  // drawn 100 units tall, y still downwards
    const P = pen(c, 2.5);
    P.shape('metal', () => rr(c, -16, -5, 32, 5, 2));                 // saucer
    P.shape('cold', () => rr(c, -8, -62, 16, 58, 2));
    P.detail(() => { c.moveTo(4, -56); c.lineTo(4, -10); }, 1);
    P.strand('rubber', () => { c.moveTo(0, -62); c.lineTo(0, -70); });
    P.shape('flame', () => { c.moveTo(0, -100); c.bezierCurveTo(4, -88, 9, -82, 9, -75); c.bezierCurveTo(9, -63, -9, -63, -9, -75); c.bezierCurveTo(-9, -82, -4, -88, 0, -100); });
    P.shape('light', () => { c.moveTo(0, -84); c.bezierCurveTo(5, -76, 4, -68, 0, -68); c.bezierCurveTo(-4, -68, -5, -76, 0, -84); });
    c.restore();
  }

  // ---- LASER pointer, L long: the light comes out at (x, y) towards the angle ang (radians, y downwards) ----
  function laser(c, x, y, L, ang) {
    c.save(); c.translate(x, y); c.rotate(ang);
    const P = pen(c, 2), h = L * 0.3;
    P.shape('metal', () => rr(c, -L * 0.18, -h * 0.35, L * 0.18, h * 0.7, 1));
    P.shape('fabric2', () => rr(c, -L, -h / 2, L * 0.85, h, 3));
    P.shape('paint', () => rr(c, -L * 0.62, -h / 2, L * 0.16, h, 0));
    c.restore();
  }

  // ---- EYE of an observer: ball of radius r centred at (x, y), looking towards the angle ang (radians) ----
  function eye(c, x, y, r, ang) {
    c.save(); c.translate(x, y); c.rotate(ang);
    c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.fillStyle = '#ffffff'; c.fill();
    c.strokeStyle = colours().metal; c.lineWidth = 1.5; c.stroke();
    c.save(); c.clip();
    const P = pen(c, 2);
    P.shape('fabric', () => c.ellipse(r * 0.78, 0, r * 0.36, r * 0.62, 0, 0, Math.PI * 2));
    P.shape('rubber', () => c.ellipse(r * 0.92, 0, r * 0.2, r * 0.3, 0, 0, Math.PI * 2));
    c.restore(); c.restore();
  }

  /* ---- glass LENS centred at (x, y), seen in section: half height a, bulge s of each face (px):
     s > 0 thicker in the middle (converging), s < 0 thinner in the middle (diverging) ---- */
  function lens(c, x, y, a, s) {
    const e = s >= 0 ? 1.5 : 1.5 - s;                                 // half thickness at the rim
    c.beginPath();
    c.moveTo(x - e, y - a); c.lineTo(x + e, y - a); c.quadraticCurveTo(x + e + 2 * s, y, x + e, y + a);
    c.lineTo(x - e, y + a); c.quadraticCurveTo(x - e - 2 * s, y, x - e, y - a); c.closePath();
    c.save(); c.globalAlpha *= 0.75; c.fillStyle = colours().glass; c.fill(); c.restore();
    c.strokeStyle = colours().metal; c.lineWidth = 1.5; c.stroke();
  }

  // ---- basketball HOOP facing left: centre of the rim at (x, y), foot of the pole on the ground at yf; ppm = pixels per metre.
  //      Rim 45 cm wide; the backboard starts 15 cm behind the rim, 15 cm below it, and is 1.05 m tall ----
  function hoop(c, x, y, yf, ppm) {
    const P = pen(c, Math.max(2, 0.05 * ppm)), r = 0.225 * ppm, xb = x + 0.375 * ppm;
    P.strand('metal', () => { c.moveTo(xb + 0.95 * ppm, yf); c.lineTo(xb + 0.95 * ppm, y - 0.1 * ppm); c.lineTo(xb + 0.05 * ppm, y - 0.35 * ppm); }, 2);
    P.shape('light', () => rr(c, xb, y - 0.9 * ppm, 0.07 * ppm, 1.05 * ppm, 2));
    c.save(); c.globalAlpha *= 0.8;
    P.strand('rope', () => {                                          // net: crossed strands, narrower at the bottom
      for (let i = 0; i <= 3; i++) {
        const a = -r + i * 2 * r / 3;
        c.moveTo(x + a, y); c.lineTo(x + 0.6 * a + 0.12 * r, y + 0.42 * ppm);
        c.moveTo(x + a, y); c.lineTo(x + 0.6 * a - 0.12 * r, y + 0.42 * ppm);
      }
    }, 0.35);
    c.restore();
    P.strand('hot', () => { c.moveTo(x - r, y); c.lineTo(xb, y); });  // rim and its support
  }

  /* ---- tower CRANE: tower at x with its foot at y, jib at height yj (y of its lower edge) reaching xe on the right; the trolley is at xt
     and its hook hangs at yh. s = side of the lattice (px) ---- */
  function crane(c, x, y, yj, xe, xt, yh, s = 14) {
    const P = pen(c, 2), xl = x - 0.18 * (xe - x);                    // xl = end of the short arm, with the counterweight
    const lattice = (x1, y1, x2, y2) => {                             // two rails joined by zigzag bars
      const L = Math.hypot(x2 - x1, y2 - y1), n = Math.max(1, Math.round(L / s)), ux = (x2 - x1) / L, uy = (y2 - y1) / L;
      P.strand('paint', () => {
        for (const d of [-s / 2, s / 2]) { c.moveTo(x1 - uy * d, y1 + ux * d); c.lineTo(x2 - uy * d, y2 + ux * d); }
        for (let i = 0; i <= n; i++) {
          const d = i % 2 ? s / 2 : -s / 2, t = i / n * L, px = x1 + ux * t - uy * d, py = y1 + uy * t + ux * d;
          i ? c.lineTo(px, py) : c.moveTo(px, py);
        }
      });
    };
    P.shape('metal', () => c.rect(x - 1.6 * s, y - 6, 3.2 * s, 6));
    lattice(x, y - 6, x, yj - s);
    P.strand('metal', () => { c.moveTo(xl, yj - s); c.lineTo(x, yj - 3.6 * s); c.lineTo(x + 0.7 * (xe - x), yj - s); }, 0.7);
    lattice(x, yj - s, x, yj - 3.4 * s);
    lattice(xl, yj - s / 2, xe, yj - s / 2);
    P.shape('metal', () => c.rect(xl, yj, 1.6 * s, 1.5 * s));
    P.shape('fabric2', () => rr(c, x - 0.8 * s, yj, 1.6 * s, 1.5 * s, 3));   // cabin
    P.shape('glass', () => c.rect(x, yj + 0.25 * s, 0.6 * s, 0.6 * s));
    P.strand('rubber', () => { c.moveTo(xt, yj + 4); c.lineTo(xt, yh); }, 0.7);
    P.shape('rubber', () => rr(c, xt - 0.7 * s, yj - 1, 1.4 * s, 6, 3));     // trolley
    P.dot(xt, yh, 3, 'rubber');
  }

  // ---- racing CAR seen from above, centred at (x, y), L long, heading towards ang (radians, y downwards); steer = angle of the front wheels ----
  function carTop(c, x, y, L, ang, steer = 0) {
    c.save(); c.translate(x, y); c.rotate(ang); c.scale(L / 100, L / 100);  // drawn 100 units long
    const P = pen(c, 3), tyre = (tx, ty, a) => { c.save(); c.translate(tx, ty); c.rotate(a); P.shape('rubber', () => rr(c, -10, -5, 20, 10, 3)); c.restore(); };
    for (const s of [-1, 1]) { tyre(-28, 22 * s, 0); tyre(28, 21 * s, steer); }
    P.shape('fabric', () => { c.moveTo(-46, -15); c.lineTo(8, -16); c.lineTo(48, -6); c.lineTo(48, 6); c.lineTo(8, 16); c.lineTo(-46, 15); c.closePath(); });
    P.shape('fabric', () => c.rect(-50, -21, 10, 42), true);          // rear wing
    P.shape('light', () => c.rect(-40, -3, 84, 6));                   // stripe
    P.dot(-6, 0, 9, 'rubber'); P.dot(-6, 0, 6.5, 'paint');            // cockpit and helmet
    c.restore();
  }

  // ---- DOG seen from above, centred at (x, y), L long, heading towards ang; ph = phase of the run (legs and tail) ----
  function dogTop(c, x, y, L, ang, ph = 0) {
    c.save(); c.translate(x, y); c.rotate(ang); c.scale(L / 100, L / 100);
    const P = pen(c, 9), w = Math.sin(ph);
    P.strand('wood', () => {
      c.moveTo(-34, 0); c.quadraticCurveTo(-48, 3 * w, -56, 12 * w);  // tail
      for (const [px, py, s] of [[-24, -14, 1], [-24, 14, -1], [16, -14, -1], [16, 14, 1]]) { c.moveTo(px, py * 0.7); c.lineTo(px + 10 * w * s, py * 1.25); }
    });
    P.shape('wood', () => rr(c, -38, -15, 66, 30, 15));               // body
    P.shape('hair', () => rr(c, -20, -10, 26, 20, 10));               // spot on the back
    P.shape('wood', () => { c.ellipse(34, 0, 15, 13, 0, 0, Math.PI * 2); rr(c, 40, -6, 17, 12, 6); });
    P.shape('hair', () => { c.ellipse(29, -13, 9, 5, 0.5, 0, Math.PI * 2); c.closePath(); c.moveTo(38, 13); c.ellipse(29, 13, 9, 5, -0.5, 0, Math.PI * 2); });
    P.dot(56, 0, 3.5, 'rubber');                                      // nose
    c.restore();
  }

  // ---- TREE seen from above: crown of radius r centred at (x, y) ----
  function treeTop(c, x, y, r) {
    const P = pen(c, 2);
    c.fillStyle = 'rgba(0,0,0,.12)'; c.beginPath(); c.arc(x + 0.12 * r, y + 0.16 * r, r, 0, Math.PI * 2); c.fill();
    P.shape('meadow', () => { for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; circle(c, x + 0.62 * r * Math.cos(a), y + 0.62 * r * Math.sin(a), 0.42 * r); } circle(c, x, y, 0.7 * r); }, true);
    P.shape('hill', () => circle(c, x - 0.12 * r, y - 0.14 * r, 0.45 * r));
  }

  // ---- ball LAUNCHER: barrel L long from the pivot (x, y) towards ang (radians above the horizontal, to the right), standing on yf ----
  function launcher(c, x, y, L, ang, yf) {
    const P = pen(c, baseWidth(3 * L)), w = 0.42 * L;
    P.shape('metal', () => { c.moveTo(x - 0.1 * L, y); c.lineTo(x + 0.1 * L, y); c.lineTo(x + 0.45 * L, yf); c.lineTo(x - 0.45 * L, yf); c.closePath(); }, true);
    c.save(); c.translate(x, y); c.rotate(-ang);
    P.shape('fabric2', () => rr(c, -0.35 * L, -w / 2, 1.35 * L, w, 0.12 * L));
    P.shape('metal', () => rr(c, 0.86 * L, -0.58 * w, 0.14 * L, 1.16 * w, 2));
    c.restore();
    P.dot(x, y, 0.11 * L, 'metal');
  }

  // ---- RECORD on a turntable seen from above: radius r, turned by rot (radians) ----
  function record(c, x, y, r, rot = 0) {
    const P = pen(c, 2);
    P.shape('rubber', () => circle(c, x, y, r));
    c.strokeStyle = 'rgba(255,255,255,.1)'; c.lineWidth = 1;
    for (let k = 0.44; k < 0.97; k += 0.075) { c.beginPath(); c.arc(x, y, k * r, 0, Math.PI * 2); c.stroke(); }
    P.shape('cold', () => circle(c, x, y, 0.33 * r));                 // label, with a mark that shows the rotation
    c.save(); c.translate(x, y); c.rotate(rot); P.shape('light', () => rr(c, 0.13 * r, -0.035 * r, 0.15 * r, 0.07 * r, 2)); c.restore();
    P.dot(x, y, Math.max(2.5, 0.025 * r), 'light');
  }

  // ---- LADYBIRD seen from above, centred at (x, y), L long, heading towards ang; colour = role (not red, which is kept for the forces) ----
  function ladybird(c, x, y, L, ang, role = 'paint') {
    c.save(); c.translate(x, y); c.rotate(ang); c.scale(L / 100, L / 100);
    const P = pen(c, 5);
    P.dot(38, 0, 18, 'hair');
    P.shape(role, () => c.ellipse(-6, 0, 43, 37, 0, 0, Math.PI * 2));
    P.detail(() => { c.moveTo(-48, 0); c.lineTo(36, 0); }, 1);
    for (const [px, py] of [[12, 18], [12, -18], [-18, 21], [-18, -21]]) P.dot(px, py, 7, 'hair');
    c.restore();
  }

  /* ---- BICYCLE seen from the side, facing right, L long: wheels on the ground at y, midpoint between the hubs at x;
     rot = rotation of the wheels, ped = angle of the pedals (radians) ---- */
  function bicycle(c, x, y, L, rot = 0, ped = 0) {
    const P = pen(c, Math.max(1.2, 0.022 * L)), r = 0.19 * L;
    const at = ([a, b]) => [x + a * L, y - b * L];                    // points in fractions of L, from the ground up
    const lines = (role, w, ...paths) => P.strand(role, () => paths.forEach(p => p.forEach((q, i) => i ? c.lineTo(...at(q)) : c.moveTo(...at(q)))), w);
    const hubs = [[-0.31, 0.19], [0.31, 0.19]], crank = [-0.05, 0.17], seat = [-0.15, 0.49], head = [0.2, 0.5];
    for (const h of hubs) {
      const [hx, hy] = at(h);
      c.strokeStyle = 'rgba(130,140,165,.55)'; c.lineWidth = 1; c.beginPath();   // spokes
      for (let i = 0; i < 8; i++) { const a = rot + i * Math.PI / 4; c.moveTo(hx, hy); c.lineTo(hx + Math.cos(a) * r, hy + Math.sin(a) * r); }
      c.stroke();
      P.strand('rubber', () => circle(c, hx, hy, r * 0.94), 1.15);
      P.strand('metal', () => circle(c, hx, hy, r * 0.84), 0.5);
    }
    const foot = k => [crank[0] + 0.085 * Math.cos(ped) * k, crank[1] - 0.085 * Math.sin(ped) * k];
    lines('metal', 0.8, [crank, foot(-1)]);
    lines('paint', 1.3, [hubs[0], crank, head, seat, hubs[0]], [crank, seat], [head, hubs[1]]);
    lines('rubber', 1, [head, [0.18, 0.58], [0.26, 0.59]]);            // stem and handlebar
    lines('metal', 0.8, [seat, [-0.16, 0.53]]);
    lines('rubber', 2, [[-0.2, 0.545], [-0.11, 0.54]]);                // saddle
    P.dot(...at(crank), 0.035 * L, 'metal');
    lines('metal', 0.8, [crank, foot(1)]);
  }

  // ---- BICYCLE with its rider seen from above, centred at (x, y), L long, heading towards the angle ang (radians) ----
  function bicycleTop(c, x, y, L, ang) {
    c.save(); c.translate(x, y); c.rotate(ang);
    const P = pen(c, Math.max(1, 0.03 * L));
    P.shape('rubber', () => rr(c, -L / 2, -0.02 * L, L, 0.04 * L, 0.02 * L));                 // the two wheels, in line
    P.strand('paint', () => { c.moveTo(-0.3 * L, 0); c.lineTo(0.27 * L, 0); });
    P.strand('metal', () => { c.moveTo(0.2 * L, -0.17 * L); c.quadraticCurveTo(0.3 * L, 0, 0.2 * L, 0.17 * L); });
    P.strand('fabric', () => { for (const s of [-1, 1]) { c.moveTo(0, 0.11 * L * s); c.lineTo(0.2 * L, 0.16 * L * s); } }, 1.8);   // arms
    P.shape('fabric', () => c.ellipse(-0.05 * L, 0, 0.1 * L, 0.145 * L, 0, 0, Math.PI * 2));  // shoulders
    P.dot(0.02 * L, 0, 0.075 * L, 'hair');
    c.restore();
  }

  /* ---- SPEEDOMETER with centre (x, y) and radius r: needle on a 240° arc from 0 to max, numbers every "step" (km/h);
     limit (optional) = the part of the scale beyond it is marked in orange ---- */
  function speedometer(c, x, y, r, v, max, step, limit) {
    const P = pen(c, 2), ang = q => (150 + 240 * Math.max(0, Math.min(1, q / max))) * Math.PI / 180;
    P.shape('metal', () => circle(c, x, y, r));
    P.shape('light', () => circle(c, x, y, r * 0.93));
    if (limit) { c.strokeStyle = colours().hot; c.lineWidth = r * 0.08; c.lineCap = 'butt'; c.beginPath(); c.arc(x, y, r * 0.86, ang(limit), ang(max)); c.stroke(); }
    c.save(); c.fillStyle = '#2b3043'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = '600 ' + Math.max(9, Math.round(r * 0.17)) + 'px "Atkinson Hyperlegible Next", system-ui, sans-serif';
    for (let q = 0; q <= max + 1e-9; q += step / 2) {
      const a = ang(q), big = Math.round(q / step * 2) % 2 === 0;
      P.detail(() => { c.moveTo(x + Math.cos(a) * r * 0.9, y + Math.sin(a) * r * 0.9); c.lineTo(x + Math.cos(a) * r * (big ? 0.77 : 0.83), y + Math.sin(a) * r * (big ? 0.77 : 0.83)); });
      if (big) c.fillText(String(Math.round(q)), x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62);
    }
    c.restore();
    const a = ang(v);
    P.strand('rubber', () => { c.moveTo(x - Math.cos(a) * r * 0.14, y - Math.sin(a) * r * 0.14); c.lineTo(x + Math.cos(a) * r * 0.74, y + Math.sin(a) * r * 0.74); });
    P.dot(x, y, r * 0.09, 'rubber');
  }

  // ---- motorway GANTRY with a camera, seen from the side of the road: post at x on the ground at y, h tall, arm towards the left ----
  function gantry(c, x, y, h) {
    const P = pen(c, 2);
    P.shape('metal', () => { rr(c, x - 0.03 * h, y - h, 0.06 * h, h, 1); rr(c, x - 0.4 * h, y - h, 0.43 * h, 0.07 * h, 1); });
    P.shape('fabric2', () => rr(c, x - 0.4 * h, y - 0.93 * h, 0.2 * h, 0.13 * h, 2));
    P.dot(x - 0.36 * h, y - 0.865 * h, 0.035 * h, 'glass');
  }

  /* ---- DYNAMOMETER (spring balance): its fixed ring at (x, y), the body L long towards ang (radians, y downwards).
     The hook rod comes out of the other end by 0.45·L at full scale; frac (0–1) = reading / full scale.
     Returns the position of the hook {x, y}, where the rope or the object is attached ---- */
  function dynamometer(c, x, y, ang, L, frac) {
    const P = pen(c, baseWidth(L * 1.4)), w = Math.max(11, 0.2 * L), f = Math.max(0, Math.min(1, frac)), out = 0.45 * L * f, end = L + 12 + out;
    c.save(); c.translate(x, y); c.rotate(ang);
    P.strand('metal', () => { c.moveTo(0, 0); c.lineTo(6, 0); c.moveTo(L, 0); c.lineTo(end, 0); }, 1.3);
    P.shape('fabric2', () => rr(c, 5, -w / 2, L - 5, w, w * 0.25));
    P.shape('light', () => rr(c, 0.18 * L, -w * 0.3, 0.7 * L, w * 0.6, 2));                 // window with the scale
    P.detail(() => { for (let i = 0; i <= 10; i++) { const t = (0.25 + 0.056 * i) * L; c.moveTo(t, -w * 0.3); c.lineTo(t, i % 5 ? -w * 0.05 : w * 0.12); } }, 0.45);
    P.shape('hot', () => c.rect((0.25 + 0.56 * f) * L - 1.5, -w * 0.3, 3, w * 0.6));        // pointer
    c.restore();
    return { x: x + end * Math.cos(ang), y: y + end * Math.sin(ang) };
  }

  /* ---- two-pan BALANCE standing on the ground at y, centred at x, w wide (between the two pans) and h tall.
     tilt = angle of the beam (radians, positive = right pan lower). Returns the resting points on the two pans [{x, y}, {x, y}] ---- */
  function balance(c, x, y, w, h, tilt = 0) {
    const P = pen(c, baseWidth(w)), yb = y - h, pan = 0.36 * w, drop = 0.62 * h, a = w / 2;
    P.shape('fabric2', () => rr(c, x - 0.2 * w, y - 8, 0.4 * w, 8, 3));                       // foot
    P.shape('metal', () => c.rect(x - 3, yb, 6, h - 6));
    const pans = [-1, 1].map(s => {
      const ex = x + s * a * Math.cos(tilt), ey = yb + s * a * Math.sin(tilt), py = ey + drop;
      P.strand('rope', () => { c.moveTo(ex - pan / 2, py); c.lineTo(ex, ey); c.lineTo(ex + pan / 2, py); }, 0.7);
      P.shape('metal', () => { c.moveTo(ex - pan / 2 - 3, py); c.lineTo(ex + pan / 2 + 3, py); c.quadraticCurveTo(ex, py + 16, ex - pan / 2 - 3, py); });
      return { x: ex, y: py };
    });
    P.strand('paint', () => { c.moveTo(x - a * Math.cos(tilt), yb - a * Math.sin(tilt)); c.lineTo(x + a * Math.cos(tilt), yb + a * Math.sin(tilt)); }, 2.4);
    P.dot(x, yb, 5, 'metal');
    return pans;
  }

  // ---- BACKPACK: base centred at (x, y), h tall including the loop on top (at y − h), from which it can hang ----
  function backpack(c, x, y, h) {
    const P = pen(c, 2), w = 0.72 * h, hb = 0.86 * h;
    P.strand('fabric2', () => { c.moveTo(x - 0.1 * h, y - hb + 2); c.quadraticCurveTo(x - 0.1 * h, y - h, x, y - h); c.quadraticCurveTo(x + 0.1 * h, y - h, x + 0.1 * h, y - hb + 2); }, 1.3);
    P.shape('fabric', () => rr(c, x - w / 2, y - hb, w, hb, 0.24 * h));
    P.shape('fabric2', () => rr(c, x - 0.36 * w, y - 0.42 * h, 0.72 * w, 0.34 * h, 0.07 * h));  // pocket
    P.detail(() => { c.moveTo(x - 0.4 * w, y - 0.55 * h); c.lineTo(x + 0.4 * w, y - 0.55 * h); c.moveTo(x - 0.28 * w, y - 0.33 * h); c.lineTo(x + 0.28 * w, y - 0.33 * h); }, 0.6);
  }

  // ---- T-SHIRT on a hanger whose hook is at (x, y); w = width between the ends of the sleeves ----
  function laundry(c, x, y, w, role = 'fabric') {
    const P = pen(c, 2), ys = y + 0.17 * w, s = f => x + f * w;
    P.strand('metal', () => { c.moveTo(x, y); c.lineTo(x, ys); }, 0.9);
    P.shape(role, () => {
      c.moveTo(s(-0.13), ys); c.quadraticCurveTo(x, ys + 0.12 * w, s(0.13), ys);                 // neckline
      c.lineTo(s(0.5), ys + 0.2 * w); c.lineTo(s(0.41), ys + 0.38 * w); c.lineTo(s(0.27), ys + 0.3 * w);
      c.lineTo(s(0.27), ys + 0.95 * w); c.lineTo(s(-0.27), ys + 0.95 * w); c.lineTo(s(-0.27), ys + 0.3 * w);
      c.lineTo(s(-0.41), ys + 0.38 * w); c.lineTo(s(-0.5), ys + 0.2 * w); c.closePath();
    });
    P.detail(() => { c.moveTo(s(-0.27), ys + 0.3 * w); c.lineTo(s(-0.25), ys + 0.18 * w); c.moveTo(s(0.27), ys + 0.3 * w); c.lineTo(s(0.25), ys + 0.18 * w); }, 0.6);
  }

  // ---- ceiling LAMP: attached at (x, y), shade w wide, with the bulb showing below ----
  function lamp(c, x, y, w) {
    const P = pen(c, 2);
    c.save(); c.globalAlpha *= 0.22; P.shape('flame', () => circle(c, x, y + 0.62 * w, 0.62 * w)); c.restore();   // glow
    P.dot(x, y + 0.6 * w, 0.15 * w, 'light');
    P.shape('metal', () => rr(c, x - 0.07 * w, y, 0.14 * w, 0.16 * w, 2));
    P.shape('paint', () => { c.moveTo(x - 0.17 * w, y + 0.14 * w); c.lineTo(x + 0.17 * w, y + 0.14 * w); c.lineTo(x + 0.5 * w, y + 0.6 * w); c.lineTo(x - 0.5 * w, y + 0.6 * w); c.closePath(); });
  }

  /* ---- the parts of a VECTOR, a still figure that fills a W × H canvas: a force F drawn as an arrow, with its magnitude
     (dimension line as long as the arrow), its direction (dashed line the arrow lies on) and its sense (the tip). No physical scale.
     Everything is drawn in a frame rotated along the arrow: origin at the centre of the figure, x towards the tip ---- */
  function vectorParts(c, W, H) {
    const { C, arrow, text, vlabel } = Lab;
    const TILT = 38 * Math.PI / 180; // angle of the arrow above the horizontal
    const TAIL = -52, TIP = 88;      // ends of the arrow along the rotated x axis (px)
    const DIM = 26;                  // distance of the dimension line from the arrow (px)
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

  // ---- PUCK seen from above: centre (x, y), radius r; colour = role ----
  function puck(c, x, y, r, role = 'paint') {
    const P = pen(c, baseWidth(4 * r));
    P.shape(role, () => circle(c, x, y, r));
    P.detail(() => circle(c, x, y, r * 0.76), 0.7);
  }

  // ---- EGG standing at (x, y), h tall; broken = true draws the shell in pieces with the spilled yolk ----
  const SHELL = '#e3bd93';                                            // same in both themes, like the skin of the people
  function egg(c, x, y, h, broken = false) {
    const P = pen(c, 2), w = 0.38 * h;                                // w = half width at the widest point
    if (!broken) {
      c.fillStyle = SHELL; c.beginPath(); c.moveTo(x, y - h); c.bezierCurveTo(x + w * 0.8, y - h, x + w * 1.25, y, x, y); c.bezierCurveTo(x - w * 1.25, y, x - w * 0.8, y - h, x, y - h); c.fill();
      c.strokeStyle = 'rgba(0,0,0,.28)'; c.lineWidth = 1.2; c.stroke();
      return;
    }
    P.shape('light', () => c.ellipse(x, y - 2, h * 0.95, h * 0.13, 0, 0, Math.PI * 2));      // egg white
    P.shape('paint', () => { c.moveTo(x - h * 0.3, y - 3); c.quadraticCurveTo(x, y - h * 0.5, x + h * 0.3, y - 3); c.closePath(); });
    for (const s of [-1, 1]) {                                         // two halves of the shell with a jagged edge
      const cx = x + s * h * 0.62;
      c.fillStyle = SHELL; c.beginPath(); c.moveTo(cx - 0.3 * h, y - 0.3 * h);
      for (let i = 1; i <= 6; i++) c.lineTo(cx - 0.3 * h + i * 0.1 * h, y - (i % 2 ? 0.2 : 0.32) * h);
      c.quadraticCurveTo(cx + 0.28 * h, y, cx, y); c.quadraticCurveTo(cx - 0.28 * h, y, cx - 0.3 * h, y - 0.3 * h); c.fill();
    }
  }

  // ---- ROCKET pointing right, centred at (x, y), L long; fuel = fraction of the tank still full (0–1); fire = true shows the flame ----
  function rocket(c, x, y, L, fuel = 1, fire = false) {
    const P = pen(c, baseWidth(L)), a = 0.13 * L, xb = x - 0.45 * L, xn = x + 0.2 * L;   // a = half thickness, xb = back, xn = base of the nose
    if (fire) P.shape('flame', () => { c.moveTo(xb - 0.05 * L, y - a * 0.55); c.quadraticCurveTo(xb - 0.32 * L, y, xb - 0.05 * L, y + a * 0.55); c.closePath(); });
    P.shape('metal', () => { c.moveTo(xb + 2, y - a * 0.4); c.lineTo(xb - 0.07 * L, y - a * 0.75); c.lineTo(xb - 0.07 * L, y + a * 0.75); c.lineTo(xb + 2, y + a * 0.4); c.closePath(); });   // nozzle
    for (const s of [-1, 1]) P.shape('hot', () => { c.moveTo(xb, y + s * a); c.lineTo(xb - 0.06 * L, y + s * a * 2.1); c.lineTo(xb + 0.08 * L, y + s * a * 1.9); c.lineTo(xb + 0.2 * L, y + s * a); c.closePath(); });   // fins
    P.shape('light', () => c.rect(xb, y - a, xn - xb, 2 * a));
    P.shape('hot', () => { c.moveTo(xn, y - a); c.quadraticCurveTo(xn + 0.2 * L, y - a * 0.85, x + 0.5 * L, y); c.quadraticCurveTo(xn + 0.2 * L, y + a * 0.85, xn, y + a); c.closePath(); });
    const x1 = xb + 0.05 * L, w = 0.38 * L;                           // window on the tank, with the level of the fuel
    P.shape('fabric2', () => rr(c, x1, y - a * 0.6, w, a * 1.2, 3));
    P.shape('paint', () => rr(c, x1, y - a * 0.6, w * fuel, a * 1.2, 3));
    P.dot(xn - 0.09 * L, y, a * 0.45, 'glass');                       // porthole
  }

  // ---- archery ARROW flying to the right: tip at (x, y), L long ----
  function archeryArrow(c, x, y, L) {
    const P = pen(c, Math.max(2.5, 0.035 * L));
    P.strand('wood', () => { c.moveTo(x - L, y); c.lineTo(x - 6, y); });
    P.shape('rubber', () => { c.moveTo(x, y); c.lineTo(x - 11, y - 5); c.lineTo(x - 11, y + 5); c.closePath(); });
    for (const s of [-1, 1]) P.shape('hot', () => { c.moveTo(x - L, y + s * 7); c.lineTo(x - L * 0.82, y + s * 7); c.lineTo(x - L * 0.74, y); c.lineTo(x - L * 0.94, y); c.closePath(); });
  }

  // ---- STRAW BALE: base centred at (x, y), w wide and h tall, with two strings ----
  function bale(c, x, y, w, h) {
    const P = pen(c, 2.5), x0 = x - w / 2, y0 = y - h;
    P.shape('paint', () => rr(c, x0, y0, w, h, 0.08 * h));
    P.detail(() => {                                                 // stalks, scattered always in the same way
      for (let i = 1; i <= 26; i++) { const px = x0 + 0.05 * w + (i * 0.7549 % 1) * 0.78 * w, py = y0 + 0.1 * h + (i * 0.5698 % 1) * 0.8 * h; c.moveTo(px, py); c.lineTo(px + 0.12 * w, py + (i % 3 - 1) * 0.03 * h); }
    }, 0.5);
    P.strand('rope', () => { for (const f of [0.27, 0.73]) { c.moveTo(x0 + f * w, y0 + 1); c.lineTo(x0 + f * w, y - 1); } });
  }

  // ---- TRAM seen from the side, facing right: front at x, wheels on the rails at y, L long; rot = wheel rotation ----
  function tram(c, x, y, L, rot = 0) {
    const P = pen(c, baseWidth(L)), x0 = x - L, r = 0.04 * L, h = 0.3 * L, yb = y - 1.2 * r;   // yb = bottom of the body, h = its height
    P.strand('metal', () => { const xm = x0 + 0.42 * L; c.moveTo(xm, yb - h); c.lineTo(xm + 0.06 * L, yb - h - 0.05 * L); c.lineTo(xm, yb - h - 0.1 * L); });   // pantograph
    P.shape('paint', () => {                                          // body, with a slanted front
      c.moveTo(x0 + 0.03 * L, yb); c.lineTo(x0, yb - 0.1 * h); c.lineTo(x0 + 0.02 * L, yb - h); c.lineTo(x - 0.07 * L, yb - h); c.lineTo(x, yb - 0.35 * h); c.lineTo(x, yb); c.closePath();
    });
    P.shape('light', () => c.rect(x0 + 0.008 * L, yb - 0.4 * h, L * 0.99, 0.08 * h));
    P.shape('glass', () => {                                          // windows, door, windscreen
      for (const a of [0.05, 0.19, 0.47, 0.61]) rr(c, x0 + a * L, yb - 0.86 * h, 0.12 * L, 0.38 * h, 2);
      rr(c, x0 + 0.34 * L, yb - 0.86 * h, 0.1 * L, 0.8 * h, 2);
      c.moveTo(x - 0.22 * L, yb - 0.86 * h); c.lineTo(x - 0.08 * L, yb - 0.86 * h); c.lineTo(x - 0.022 * L, yb - 0.48 * h); c.lineTo(x - 0.22 * L, yb - 0.48 * h); c.closePath();
    });
    for (const a of [0.14, 0.24, 0.7, 0.8]) wheel(c, x0 + a * L, y - r, r, rot, P);
  }

  /* ---- EARTH: disc centred at (x, y) with radius r; rot (rad, counterclockwise) turns the continents around the centre, as seen from above
     the North Pole. The continents are simple blobs, [distance from the centre, angle, size] in fractions of r ---- */
  function earth(c, x, y, r, rot = 0) {
    const K = colours();
    c.save(); c.beginPath(); circle(c, x, y, r); c.clip();
    c.fillStyle = K.water; c.fillRect(x - r, y - r, 2 * r, 2 * r);
    c.translate(x, y); c.rotate(-rot);
    c.fillStyle = K.meadow; c.beginPath();
    for (const [d, a, s] of [[0.62, 0.3, 0.3], [0.78, 0.75, 0.24], [0.45, 0.85, 0.2], [0.72, 2.3, 0.28], [0.95, 2.75, 0.24], [0.8, 4, 0.2], [0.6, 4.5, 0.26], [0.9, 5.1, 0.24]]) circle(c, d * r * Math.cos(a), d * r * Math.sin(a), s * r);
    c.fill();
    c.fillStyle = K.light; c.beginPath(); circle(c, 0, 0, 0.14 * r); c.fill();     // polar ice
    c.restore();
  }

  // ---- MOON (or another rocky globe): disc centred at (x, y) with radius r and a few craters; role = its colour ----
  function rockyGlobe(c, x, y, r, role = 'light') {
    const P = pen(c, 1);
    P.shape(role, () => circle(c, x, y, r));
    if (r < 5) return;
    c.fillStyle = 'rgba(0,0,0,.14)'; c.beginPath();
    for (const [dx, dy, s] of [[-0.35, -0.3, 0.22], [0.3, -0.45, 0.13], [0.38, 0.2, 0.2], [-0.2, 0.42, 0.16], [-0.65, 0.2, 0.1]]) circle(c, x + dx * r, y + dy * r, s * r);
    c.fill();
  }

  // ---- SUN: disc centred at (x, y) with radius r and a soft halo ----
  function sun(c, x, y, r) {
    const P = pen(c, 1);
    c.globalAlpha = 0.3; P.shape('flame', () => circle(c, x, y, r * 1.35)); c.globalAlpha = 1;
    P.shape('flame', () => circle(c, x, y, r));
  }

  // ---- CANNON on its carriage, pointing right: wheel resting at (x, y), L long ----
  function cannon(c, x, y, L) {
    const P = pen(c, baseWidth(L)), r = 0.2 * L, ya = y - 1.25 * r;     // ya = axis of the barrel
    P.shape('wood', () => { c.moveTo(x - 0.5 * L, y); c.lineTo(x - 0.4 * L, y); c.lineTo(x + 0.12 * L, ya + 0.1 * L); c.lineTo(x - 0.06 * L, ya); c.closePath(); });
    P.shape('metal', () => { rr(c, x - 0.38 * L, ya - 0.15 * L, 0.3 * L, 0.3 * L, 0.12 * L); c.rect(x - 0.12 * L, ya - 0.12 * L, 0.58 * L, 0.24 * L); rr(c, x + 0.42 * L, ya - 0.15 * L, 0.08 * L, 0.3 * L, 2); });
    wheel(c, x, y - r, r, 0.4, P);
  }

  // ---- SATELLITE centred at (x, y): body with two solar panels, 2.6 s wide, turned by the angle a ----
  function satellite(c, x, y, s, a = 0) {
    const P = pen(c, baseWidth(s * 2));
    c.save(); c.translate(x, y); c.rotate(a);
    P.shape('metal', () => c.rect(-1.3 * s, -0.05 * s, 2.6 * s, 0.1 * s));
    P.shape('glass', () => { c.rect(-1.3 * s, -0.3 * s, 0.85 * s, 0.6 * s); c.rect(0.45 * s, -0.3 * s, 0.85 * s, 0.6 * s); });
    P.shape('paint', () => rr(c, -0.33 * s, -0.38 * s, 0.66 * s, 0.76 * s, 0.08 * s));
    c.restore();
  }

  // ---- dish ANTENNA with its foot at (x, y), h tall, pointing upwards; turn the canvas to tilt it ----
  function dish(c, x, y, h) {
    const P = pen(c, baseWidth(h * 2));
    P.shape('wall', () => { c.moveTo(x - 0.25 * h, y); c.lineTo(x + 0.25 * h, y); c.lineTo(x + 0.06 * h, y - 0.6 * h); c.lineTo(x - 0.06 * h, y - 0.6 * h); c.closePath(); });
    P.strand('metal', () => { c.moveTo(x, y - 0.6 * h); c.lineTo(x, y - h); }, 0.8);
    P.shape('light', () => { c.moveTo(x - 0.5 * h, y - 0.85 * h); c.quadraticCurveTo(x, y - 0.25 * h, x + 0.5 * h, y - 0.85 * h); c.closePath(); });
    P.dot(x, y - h, 0.08 * h, 'hot');
  }

  // ---- APPLE centred at (x, y), radius r ----
  function apple(c, x, y, r) {
    const P = pen(c, Math.max(1.5, r * 0.18));
    P.shape('hot', () => {                                            // two lobes with a hollow at the stalk, narrower at the bottom
      c.moveTo(x, y - 0.62 * r);
      for (const s of [1, -1]) {
        if (s < 0) c.moveTo(x, y - 0.62 * r);
        c.bezierCurveTo(x + s * 0.45 * r, y - 1.05 * r, x + s * 1.1 * r, y - 0.65 * r, x + s * 0.95 * r, y + 0.05 * r);
        c.bezierCurveTo(x + s * 0.85 * r, y + 0.7 * r, x + s * 0.45 * r, y + 1.1 * r, x, y + 0.88 * r); c.closePath();
      }
    });
    P.strand('wood', () => { c.moveTo(x, y - 0.5 * r); c.lineTo(x + 0.12 * r, y - 1.15 * r); }, 1);
    P.shape('meadow', () => { c.moveTo(x + 0.1 * r, y - 0.8 * r); c.quadraticCurveTo(x + 0.45 * r, y - 1.35 * r, x + 0.95 * r, y - 1.05 * r); c.quadraticCurveTo(x + 0.6 * r, y - 0.65 * r, x + 0.1 * r, y - 0.8 * r); c.closePath(); });
  }

  // ---- cargo SHIP seen from the side, floating with its waterline at y: centre at x, L long; dir = side of the bow ----
  function ship(c, x, y, L, dir = 1) {
    const P = pen(c, baseWidth(L));
    c.save(); c.translate(x, y); c.scale(dir, 1);
    P.shape('light', () => { c.rect(-0.42 * L, -0.36 * L, 0.17 * L, 0.24 * L); c.rect(-0.37 * L, -0.43 * L, 0.07 * L, 0.08 * L); });
    ['paint', 'fabric', 'wood', 'cold'].forEach((role, i) => P.shape(role, () => c.rect((-0.2 + i * 0.14) * L, (-0.12 - (i % 2 ? 0.1 : 0.16)) * L, 0.13 * L, (i % 2 ? 0.1 : 0.16) * L)));
    P.shape('fabric2', () => { c.moveTo(-0.5 * L, -0.12 * L); c.lineTo(0.5 * L, -0.12 * L); c.lineTo(0.42 * L, 0.05 * L); c.lineTo(-0.46 * L, 0.05 * L); c.closePath(); });
    c.restore();
  }

  /* ---- small motor BOAT seen from the side, from the stern x0 to the bow x1, floating with its waterline at y: flat deck at height yd,
     free from 0.3 to 0.85 of the length, with the wheelhouse at the stern (h tall). The bottom of the hull is under water ---- */
  function boat(c, x0, x1, y, yd, h) {
    const L = x1 - x0, X = k => x0 + k * L, d = y - yd, P = pen(c, baseWidth(L * 0.4));   // d = height of the deck above the water
    // wheelhouse: walls, window, roof and mast
    P.strand('metal', () => { c.moveTo(X(0.15), yd - h); c.lineTo(X(0.15), yd - 1.3 * h); });
    P.shape('light', () => rr(c, X(0.07), yd - h, 0.17 * L, h, 3));
    P.shape('glass', () => rr(c, X(0.1), yd - 0.85 * h, 0.11 * L, 0.34 * h, 3));
    P.shape('paint', () => rr(c, X(0.05), yd - h - 0.07 * h, 0.21 * L, 0.09 * h, 3));
    // hull, with the bow rising above the deck, then the rubbing strake and the part under water
    const hull = () => {
      c.moveTo(X(0), yd); c.lineTo(X(0.86), yd); c.quadraticCurveTo(X(0.95), yd - 0.05 * d, X(1), yd - 0.5 * d);
      c.quadraticCurveTo(X(0.97), y + 0.1 * d, X(0.88), y + 0.35 * d); c.lineTo(X(0.03), y + 0.35 * d); c.closePath();
    };
    P.shape('fabric2', hull);
    c.save(); c.beginPath(); hull(); c.clip();
    P.shape('wood', () => c.rect(X(0), yd, 0.87 * L, 0.18 * d));                           // edge of the deck
    P.shape('light', () => c.rect(X(0), y - 0.16 * d, L, 0.09 * d));
    c.globalAlpha = 0.75; P.shape('water', () => c.rect(X(0), y, L, d)); c.globalAlpha = 1;
    c.restore();
    c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 2; c.lineCap = 'round';           // foam along the waterline
    c.beginPath(); c.moveTo(X(-0.05), y); c.lineTo(X(0.97), y); c.stroke();
  }

  /* ---- ground and sky of another world, filling a W × H scene with the ground at height y.
     world = 'moon' (no air: plain sky, craters), 'mars' (dusty sky, reddish ground) or 'invented' (like the Moon, teal ground) ---- */
  function planet(c, W, H, y, world) {
    const K = colours(), P = pen(c, 2), mars = world === 'mars';
    const sky = c.createLinearGradient(0, 0, 0, y);
    sky.addColorStop(0, mars ? K.backdrop : K.wall); sky.addColorStop(1, K.backdrop);
    c.fillStyle = sky; c.fillRect(0, 0, W, y);
    if (mars) { c.globalAlpha = 0.28; c.fillStyle = K.hot; c.fillRect(0, 0, W, y); c.globalAlpha = 1; }
    const role = { mars: 'hot', moon: 'metal' }[world] || 'cold';
    c.globalAlpha = 0.55;
    P.shape(role, () => { c.moveTo(0, y); for (let x = 0; x <= W + 8; x += 8) c.lineTo(x, y - 16 - 9 * Math.sin(x * 0.021) - 5 * Math.sin(x * 0.053 + 1)); c.lineTo(W + 8, y); c.closePath(); });
    c.globalAlpha = 1;
    P.shape(role, () => c.rect(0, y, W, H - y));
    c.fillStyle = 'rgba(0,0,0,.16)'; c.beginPath();                   // craters (or stones, on Mars)
    for (let i = 0; i * 74 < W; i++) { const x = 30 + i * 74, w = mars ? 4 + i % 3 * 2 : 9 + i % 3 * 5; c.moveTo(x + w, y + 9 + i % 2 * 6); c.ellipse(x, y + 9 + i % 2 * 6, w, 3, 0, 0, Math.PI * 2); }
    c.fill();
  }

  // ---- ROLLING BODY seen from the front, centred at (x, y), radius r, turned by rot (radians, clockwise on screen).
  //      kind = 'sphere' (full ball), 'disc' (full disc) or 'ring' (thin metal hoop); each has marks that show the rotation ----
  function roller(c, x, y, r, rot = 0, kind = 'disc') {
    if (kind === 'sphere') return ball(c, x, y, r, rot, 'hot');
    const P = pen(c, baseWidth(4 * r));
    c.save(); c.translate(x, y); c.rotate(rot);
    if (kind === 'ring') {
      P.shape('metal', () => { circle(c, 0, 0, r); c.moveTo(0.82 * r, 0); c.arc(0, 0, 0.82 * r, 0, Math.PI * 2, true); });
      for (let i = 0; i < 4; i++) P.dot(0.91 * r * Math.cos(i * Math.PI / 2), 0.91 * r * Math.sin(i * Math.PI / 2), Math.max(1.2, 0.055 * r), 'rubber');
    } else {
      P.shape('fabric', () => circle(c, 0, 0, r));
      P.detail(() => { circle(c, 0, 0, 0.66 * r); circle(c, 0, 0, 0.33 * r); });
      P.detail(() => { c.moveTo(0, 0); c.lineTo(0.9 * r, 0); }, 1.4);
      P.dot(0, 0, Math.max(1.5, 0.08 * r), 'rubber');
    }
    c.restore();
  }

  // ---- FLYWHEEL seen from the front, centred at (x, y), radius R, with a heavy rim (fraction rim of R), five spokes
  //      and an axle of radius ra around which a rope can wind ----
  function flywheel(c, x, y, R, rot = 0, ra = 0.15 * R, rim = 0.2) {
    const P = pen(c, Math.max(3, 0.075 * R)), ri = R * (1 - rim);
    c.save(); c.translate(x, y); c.rotate(rot);
    P.strand('metal', () => { for (let i = 0; i < 5; i++) { const a = i * Math.PI * 0.4; c.moveTo(0, 0); c.lineTo(ri * Math.cos(a), ri * Math.sin(a)); } });
    P.shape('fabric2', () => { circle(c, 0, 0, R); c.moveTo(ri, 0); c.arc(0, 0, ri, 0, Math.PI * 2, true); });
    P.dot((R + ri) / 2, 0, Math.max(2, 0.28 * (R - ri)), 'light');    // mark that shows the rotation
    P.dot(0, 0, ra, 'wood'); P.dot(0, 0, 0.35 * ra, 'rubber');
    c.restore();
  }

  // ---- MERRY-GO-ROUND (or turning platform) seen from above: radius R, eight sectors in two tones, turned by rot ----
  function merryGoRound(c, x, y, R, rot = 0) {
    const P = pen(c, 2);
    c.save(); c.translate(x, y); c.rotate(rot);
    P.dot(0, 0, R, 'metal');
    for (let i = 0; i < 8; i++) P.shape(i % 2 ? 'wall' : 'glass', () => { c.moveTo(0, 0); c.arc(0, 0, 0.95 * R, i * Math.PI / 4, (i + 1) * Math.PI / 4); c.closePath(); });
    P.dot(0, 0, Math.max(3, 0.06 * R), 'rubber');
    c.restore();
  }

  // ---- turning PLATFORM seen from the side, base centred at (x, y), w wide; returns the height of its upper face ----
  function swivel(c, x, y, w) {
    const P = pen(c, 2), h = 0.13 * w;
    P.shape('rubber', () => rr(c, x - 0.32 * w, y - 0.35 * h, 0.64 * w, 0.35 * h, 2));
    P.shape('metal', () => c.rect(x - 0.1 * w, y - 0.65 * h, 0.2 * w, 0.4 * h));
    P.shape('fabric2', () => rr(c, x - w / 2, y - h, w, 0.4 * h, 3));
    return y - h;
  }

  /* ---- PERSON seen from above, centred at (x, y), s wide at the shoulders, facing the angle ang (radians, y downwards).
     o.hands = [[forward, right], ...] positions of the hands in units of s, left hand first; o.ph = phase of the step (null: feet hidden);
     o.shirt, o.hair = roles, o.skin = colour ---- */
  function personTop(c, x, y, s, ang, { hands = [[0.12, -0.6], [0.12, 0.6]], ph = null, shirt = 'paint', hair = 'hair', skin = '#b28b67' } = {}) {
    const P = pen(c, 0.2 * s);
    c.save(); c.translate(x, y); c.rotate(ang);
    if (ph !== null) for (const k of [-1, 1]) P.shape('rubber', () => rr(c, (0.32 * k * Math.sin(ph) - 0.16) * s, (0.17 * k - 0.09) * s, 0.4 * s, 0.18 * s, 0.09 * s));
    hands.forEach(([f, r], i) => {
      const k = i ? 1 : -1;
      c.fillStyle = skin; c.beginPath(); c.arc(f * s, r * s, 0.1 * s, 0, Math.PI * 2); c.fill();
      P.strand(shirt, () => { c.moveTo(0, 0.38 * k * s); c.lineTo(f * 0.88 * s, (0.38 * k + (r - 0.38 * k) * 0.88) * s); });
    });
    P.shape(shirt, () => c.ellipse(0, 0, 0.21 * s, 0.5 * s, 0, 0, Math.PI * 2));
    c.fillStyle = skin; c.beginPath(); c.ellipse(0.07 * s, 0, 0.2 * s, 0.17 * s, 0, 0, Math.PI * 2); c.fill();   // face, under the hair
    P.shape(hair, () => c.ellipse(-0.02 * s, 0, 0.19 * s, 0.19 * s, 0, 0, Math.PI * 2));
    c.restore();
  }

  /* ---- thick DISC lying flat, seen from slightly above: centre of the upper face at (x, y), radius R, th thick, turned by rot.
     The circle is squashed into an ellipse (ratio 0.28); the two-tone sectors show the rotation ---- */
  function flatDisc(c, x, y, R, th, rot = 0, role = 'paint') {
    const P = pen(c, 2), q = 0.28;
    P.shape(role, () => { c.ellipse(x, y, R, q * R, 0, Math.PI, 0, true); c.lineTo(x + R, y + th); c.ellipse(x, y + th, R, q * R, 0, 0, Math.PI); c.closePath(); }, true);
    P.shape(role, () => c.ellipse(x, y, R, q * R, 0, 0, Math.PI * 2));
    c.save(); c.translate(x, y); c.scale(1, q); c.rotate(rot); c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath();
    for (let i = 0; i < 3; i++) { c.moveTo(0, 0); c.arc(0, 0, 0.92 * R, i * Math.PI * 2 / 3, i * Math.PI * 2 / 3 + 0.6); c.closePath(); }
    c.fill(); c.restore();
  }
  return { colours, roller, flywheel, merryGoRound, swivel, personTop, flatDisc, tram, planet, hoop, crane, carTop, dogTop, treeTop, launcher, record, ladybird, bicycle, bicycleTop, speedometer, gantry, puck, egg, rocket, archeryArrow, bale, candle, laser, eye, lens, spring, car, vase, dynamometer, balance, backpack, laundry, lamp, vectorParts, landscape, room, tower, guelphTower, mix, pen, baseWidth, rr, wheel, crate, block, cart, weight, pulley, rope, scale, elevator, bus,
           platform, carriage, ball, table, book, suitcase, plank, liquid, tank, gauge,
           mattress, bolt, wrench, steeringWheel, ladder, crowbar, wheelbarrow, tweezers, rolyPoly,
           earth, rockyGlobe, sun, cannon, satellite, dish, apple, ship, boat,
           thermometer, burner, pot, beaker, calorimeter, iceCube, heater };
})();
