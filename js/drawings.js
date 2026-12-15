/* Drawings: the objects of the simulations, in flat style (filled shapes in a few soft colours, no outlines).
   Each object is a function that draws on the 2D canvas, in pixels: Drawings.crate(c, x, y, w, h), etc.
   Each part of a drawing has a "role" (wood, fabric, metal, glass...) that maps to a colour:
   the colours are the CSS variables --d-* of css/style.css, so they follow the light/dark theme like the rest of the site.
   Conventions: (x, y) is usually the point resting on the ground, at the centre of the object; y grows downwards;
   sizes (w, h, L, r) are in pixels; rot is the rotation angle of the wheels (radians).
   To draw a tilted object (on a slope, on a board) just rotate the canvas before calling it. */
window.Drawings = (() => {
  // ---- colours: the CSS variables --d-* read through hidden <span>s, as Lab does for the site colours ----
  const ROLES = ['wood', 'fabric', 'fabric2', 'hair', 'metal', 'rubber', 'paint', 'glass', 'backdrop', 'wall', 'rope', 'light', 'water', 'oil'];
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

  /* ---- the "pen": three ways to fill or stroke a path ----
     shape(role, trace, far): trace() builds the path, which is filled with the colour of the role;
       far = true darkens it a little (parts at the back, to give depth).
     strand(role, trace, w): just a line w times the base thickness s wide (ropes, cables, springs).
     detail(trace, w): thin dark detail on top of a shape (wood grain, spokes, seams).
     dot(x, y, r, role): small disc (pins, headlights). */
  function pen(c, s) {
    const K = colours();
    return {
      shape(role, trace, far = false) {
        c.beginPath(); trace(); c.fillStyle = K[role]; c.fill();
        if (far) { c.fillStyle = 'rgba(0,0,0,.2)'; c.fill(); }
      },
      strand(role, trace, w = 1) {
        c.beginPath(); trace(); c.strokeStyle = K[role];
        c.lineWidth = s * w; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke();
      },
      detail(trace, w = 0.6) {
        c.beginPath(); trace(); c.strokeStyle = 'rgba(0,0,0,.24)';
        c.lineWidth = s * w; c.lineCap = 'round'; c.stroke();
      },
      dot(x, y, r, role) { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = K[role]; c.fill(); }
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
  //      The wheels (radius r ≤ 12 px) stick out halfway below the body. Returns the height of the top of the body.
  function cart(c, x, y, w, hb, rot = 0) {
    const P = pen(c, baseWidth(w)), r = Math.min(0.1 * w, 12), yb = y - 1.3 * r;     // yb = bottom of the body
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

  return { colours, pen, baseWidth, rr, wheel, crate, block, cart, weight, pulley, rope, scale, elevator, bus,
           platform, carriage, ball, table, book, suitcase, plank, liquid, tank, gauge };
})();
