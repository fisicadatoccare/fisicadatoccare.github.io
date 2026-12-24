/* Graphs: shared graphs of a motion (position-time, velocity-time, ...), drawn on the canvas of a simulation.
   const G = Graphs.axes(c, x, y, w, h, o) draws the axes with grid, ticks and names, and returns the tools to draw in them.
   - (x, y, w, h): rectangle of the plot (px); leave about 45 px on its left, 24 above and 40 below for numbers and names;
   - o = {xmin, xmax, ymin, ymax, xl, yl, xs, ys}: ranges (minimum 0 if omitted), names of the axes, e.g. 't (s)' and 's (m)',
     and tick steps (chosen automatically if omitted).
   The axes cross at (0, 0) when it is in range. All the tools of G take values (s, m, m/s), not pixels:
   - G.X(t), G.Y(s): value → pixel;  G.t(px), G.s(px): pixel → value (for dragging);
   - G.line(points, colour, {w, dash}): broken line through [[t, s], ...]; it is clipped to the plot;
   - G.fn(f, t1, t2, colour, {w, dash}): curve s = f(t);
   - G.area(points, colour): area between the broken line and the horizontal axis (a displacement, in a velocity-time graph);
   - G.dot(t, s, colour, r), G.handle(t, s, colour): point, and point to drag;
   - G.guides(t, s): dashed lines from the point to the axes;
   - G.steps(t1, s1, t2, s2, [nameX, nameY]): the triangle Δt, Δs that gives the slope between two points. */
window.Graphs = (() => {
  const { C, text, alpha } = Lab;
  const FONT = '600 13px "Atkinson Hyperlegible Next", system-ui, sans-serif';
  const SMALL = '500 12px "Atkinson Hyperlegible Next", system-ui, sans-serif';
  const num = (x, d) => Lab.num(x, d).replace('-', '−');              // with a real minus sign

  // round tick step (1, 2 or 5 times a power of ten) that divides the range into about n parts
  function niceStep(range, n = 5) {
    const raw = range / n, p = 10 ** Math.floor(Math.log10(raw)), f = raw / p;
    return p * (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10);
  }
  // multiples of step between a and b
  function ticks(a, b, step) {
    const list = [];
    for (let i = Math.ceil(a / step - 1e-9); i * step <= b + 1e-9; i++) list.push(i * step);
    return list;
  }
  const decimals = step => step < 0.1 ? 2 : step % 1 ? 1 : 0;

  function axes(c, x, y, w, h, o) {
    const { xmin = 0, xmax, ymin = 0, ymax, xl = 't (s)', yl = 's (m)' } = o;
    const X = v => x + (v - xmin) / (xmax - xmin) * w, Y = v => y + h - (v - ymin) / (ymax - ymin) * h;
    const xs = o.xs || niceStep(xmax - xmin, Math.min(8, w / 45)), ys = o.ys || niceStep(ymax - ymin, Math.min(6, h / 30));
    const tx = ticks(xmin, xmax, xs), ty = ticks(ymin, ymax, ys);
    c.fillStyle = C.paper; c.fillRect(x, y, w, h);
    c.strokeStyle = C.grid; c.lineWidth = 1; c.beginPath();
    for (const v of tx) { c.moveTo(X(v), y); c.lineTo(X(v), y + h); }
    for (const v of ty) { c.moveTo(x, Y(v)); c.lineTo(x + w, Y(v)); }
    c.stroke();
    const xa = X(Math.max(xmin, Math.min(xmax, 0))), ya = Y(Math.max(ymin, Math.min(ymax, 0)));   // where the axes are drawn
    c.strokeStyle = C.obj; c.lineWidth = 1.5; c.beginPath();
    c.moveTo(x, ya); c.lineTo(x + w + 6, ya); c.moveTo(xa, y + h); c.lineTo(xa, y - 6); c.stroke();
    c.fillStyle = C.obj; c.beginPath();                               // arrowheads
    c.moveTo(x + w + 11, ya); c.lineTo(x + w + 4, ya - 4); c.lineTo(x + w + 4, ya + 4); c.closePath();
    c.moveTo(xa, y - 11); c.lineTo(xa - 4, y - 4); c.lineTo(xa + 4, y - 4); c.closePath(); c.fill();
    for (const v of tx) text(c, num(v, decimals(xs)), X(v), y + h + 12, { align: 'center', color: C.muted, font: SMALL });
    for (const v of ty) text(c, num(v, decimals(ys)), x - 7, Y(v), { align: 'right', color: C.muted, font: SMALL });
    text(c, xl, x + w + 8, y + h + 29, { align: 'right', font: FONT });
    text(c, yl, xa + 9, y - 12, { font: FONT });

    // runs f with the drawing clipped to the plot (3 px of margin, so that lines on the edge keep their thickness)
    const clipped = f => { c.save(); c.beginPath(); c.rect(x - 3, y - 3, w + 6, h + 6); c.clip(); f(); c.restore(); };
    const G = {
      X, Y,
      t: px => xmin + (px - x) / w * (xmax - xmin),
      s: py => ymin + (y + h - py) / h * (ymax - ymin),
      line(points, col, { w = 3, dash = [] } = {}) {
        clipped(() => {
          c.strokeStyle = col; c.lineWidth = w; c.lineJoin = c.lineCap = 'round'; c.setLineDash(dash);
          c.beginPath(); for (const p of points) c.lineTo(X(p[0]), Y(p[1])); c.stroke();
        });
      },
      fn(f, t1, t2, col, o) {
        const n = Math.max(2, Math.ceil(Math.abs(X(t2) - X(t1)) / 3)), points = [];
        for (let i = 0; i <= n; i++) { const t = t1 + (t2 - t1) * i / n; points.push([t, f(t)]); }
        G.line(points, col, o);
      },
      area(points, col, a = 0.25) {
        if (points.length < 2) return;
        clipped(() => {
          c.fillStyle = alpha(col, a); c.beginPath(); c.moveTo(X(points[0][0]), Y(0));
          for (const p of points) c.lineTo(X(p[0]), Y(p[1]));
          c.lineTo(X(points[points.length - 1][0]), Y(0)); c.closePath(); c.fill();
        });
      },
      dot(t, s, col, r = 5) { c.fillStyle = col; c.beginPath(); c.arc(X(t), Y(s), r, 0, Math.PI * 2); c.fill(); },
      handle(t, s, col) { G.dot(t, s, col, 9); G.dot(t, s, C.paper, 5.5); },
      guides(t, s, col = C.muted) {
        c.save(); c.strokeStyle = col; c.lineWidth = 1.5; c.setLineDash([5, 5]); c.beginPath();
        c.moveTo(X(t), ya); c.lineTo(X(t), Y(s)); c.lineTo(xa, Y(s)); c.stroke(); c.restore();
      },
      steps(t1, s1, t2, s2, [nx, ny] = ['Δt', 'Δs'], col = C.ink) {
        const down = s2 < s1, right = t2 >= t1;
        c.save(); c.strokeStyle = col; c.lineWidth = 1.5; c.setLineDash([5, 4]); c.beginPath();
        c.moveTo(X(t1), Y(s1)); c.lineTo(X(t2), Y(s1)); c.lineTo(X(t2), Y(s2)); c.stroke(); c.restore();
        if (Math.abs(X(t2) - X(t1)) > 16) text(c, nx, (X(t1) + X(t2)) / 2, Y(s1) + (down ? -12 : 13), { align: 'center', font: FONT, color: col });
        if (Math.abs(Y(s2) - Y(s1)) > 14) text(c, ny, X(t2) + (right ? 8 : -8), (Y(s1) + Y(s2)) / 2, { align: right ? 'left' : 'right', font: FONT, color: col });
      }
    };
    return G;
  }
  return { axes, niceStep, ticks, num };
})();
