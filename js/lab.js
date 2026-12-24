/* Lab: small shared library for the simulations of every chapter.
   Lab.create(figure, {resize, draw, step, down, move, up}) creates a canvas that:
   - resizes itself (high-density screens included),
   - animates only while visible,
   - handles dragging with mouse and touch.
   Lab.C holds the colours of the current theme (light or dark), already resolved. */
window.Lab = (() => {
  // The CSS colour variables are read through hidden <span>s: getComputedStyle returns
  // the resolved colour (rgb), even when the CSS writes it with light-dark().
  const names = ['bg','ink','muted','line','paper','grid','panel','F','v','a','p','obj','objhi','ok'];
  const probe = document.createElement('div');
  probe.setAttribute('aria-hidden', 'true');
  probe.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none';
  document.body.appendChild(probe);
  const spans = {};
  for (const n of names) {
    const s = document.createElement('span');
    s.style.color = 'var(--' + n + ')';
    probe.appendChild(s);
    spans[n] = s;
  }
  const C = {};
  const sims = [];
  // re-read the colours and redraw every simulation (called when the light/dark theme changes)
  function refresh() {
    for (const n of names) C[n] = getComputedStyle(spans[n]).color;
    for (const s of sims) s.render();
  }
  refresh();
  // canvases are drawn right away, possibly before the site font has loaded:
  // once the fonts are ready everything is redrawn, so still figures use the right font too
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(refresh);
  const themeObs = new MutationObserver(refresh);
  themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-site-theme', 'class', 'style'] });
  const mq = matchMedia('(prefers-color-scheme: dark)');
  if (mq.addEventListener) mq.addEventListener('change', refresh);

  // same colour with opacity a (0–1); col is in the form 'rgb(r, g, b)'
  function alpha(col, a) {
    const m = String(col).match(/[\d.]+/g);
    if (!m || m.length < 3) return col;
    return 'rgba(' + m[0] + ',' + m[1] + ',' + m[2] + ',' + a + ')';
  }

  const UI = '600 13px "Atkinson Hyperlegible Next", system-ui, sans-serif';

  // text with a halo in the background colour, readable even over lines and grid
  function text(ctx, s, x, y, o = {}) {
    ctx.save();
    ctx.font = o.font || UI;
    ctx.textAlign = o.align || 'left';
    ctx.textBaseline = o.base || 'middle';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = o.halo || C.paper;
    ctx.lineWidth = 4;
    ctx.strokeText(s, x, y);
    ctx.fillStyle = o.color || C.ink;
    ctx.fillText(s, x, y);
    ctx.restore();
  }

  // vector label: italic letter with the small arrow above and an optional subscript
  function vlabel(ctx, name, x, y, col, sub) {
    ctx.save();
    ctx.font = 'italic 600 17px "Atkinson Hyperlegible Next", system-ui, sans-serif';
    const w = ctx.measureText(name).width;
    let sw = 0;
    if (sub) { ctx.font = '600 11px "Atkinson Hyperlegible Next", system-ui, sans-serif'; sw = ctx.measureText(sub).width + 1; }
    const tw = w + sw, x0 = x - tw / 2;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = C.paper; ctx.lineWidth = 4; ctx.fillStyle = col;
    ctx.font = 'italic 600 17px "Atkinson Hyperlegible Next", system-ui, sans-serif';
    ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    ctx.strokeText(name, x0, y + 3); ctx.fillText(name, x0, y + 3);
    if (sub) {
      ctx.font = '600 11px "Atkinson Hyperlegible Next", system-ui, sans-serif';
      ctx.strokeText(sub, x0 + w + 1, y + 9); ctx.fillText(sub, x0 + w + 1, y + 9);
    }
    // small arrow
    const ay = y - 8;
    ctx.strokeStyle = col; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x0 + 1, ay); ctx.lineTo(x0 + w + 1, ay); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x0 + w + 3, ay); ctx.lineTo(x0 + w - 2, ay - 3); ctx.lineTo(x0 + w - 2, ay + 3); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  // arrow from (x1,y1) to (x2,y2); o.label = [name, subscript] draws the label past the tip
  function arrow(ctx, x1, y1, x2, y2, col, o = {}) {
    const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy);
    if (L < 2) return;
    const w = o.width || 3.5;
    const head = Math.min(o.head || 6 + w * 2.6, L * 0.7);
    const ux = dx / L, uy = dy / L;
    const bx = x2 - ux * head, by = y2 - uy * head;
    ctx.save();
    ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round';
    if (o.dash) ctx.setLineDash(o.dash);
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(bx + ux * 1, by + uy * 1); ctx.stroke();
    ctx.setLineDash([]);
    const hw = head * 0.48;
    ctx.beginPath(); ctx.moveTo(x2, y2); ctx.lineTo(bx - uy * hw, by + ux * hw); ctx.lineTo(bx + uy * hw, by - ux * hw); ctx.closePath(); ctx.fill();
    ctx.restore();
    if (o.label) {
      const d = o.ldist || 16;
      let lx = x2 + ux * d, ly = y2 + uy * d;
      if (o.lside) { lx += -uy * o.lside; ly += ux * o.lside; }
      vlabel(ctx, o.label[0], lx, ly, col, o.label[1]);
    }
  }

  // square grid with side step (px), aligned to the point (ox, oy); +.5 keeps 1 px lines sharp
  function grid(ctx, W, H, step, col, ox = 0, oy = 0) {
    ctx.save();
    ctx.strokeStyle = col; ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = ((ox % step) + step) % step; x <= W; x += step) { ctx.moveTo(Math.round(x) + .5, 0); ctx.lineTo(Math.round(x) + .5, H); }
    for (let y = ((oy % step) + step) % step; y <= H; y += step) { ctx.moveTo(0, Math.round(y) + .5); ctx.lineTo(W, Math.round(y) + .5); }
    ctx.stroke();
    ctx.restore();
  }

  // path of a rectangle with rounded corners of radius r (then call fill or stroke)
  function rrect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  // sphere lit from the top left, with shading
  function ball(ctx, x, y, r, base, hi) {
    ctx.save();
    const g = ctx.createRadialGradient(x - r * .4, y - r * .45, r * .1, x, y, r);
    g.addColorStop(0, hi); g.addColorStop(1, base);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function create(fig, opt) {
    const cv = document.createElement('canvas');
    cv.setAttribute('role', 'img');
    if (fig.dataset.label) cv.setAttribute('aria-label', fig.dataset.label);
    fig.appendChild(cv);
    const ctx = cv.getContext('2d');
    const S = { fig, cv, ctx, W: 1, H: 1, C, visible: false, raf: 0, drag: false, ready: false };
    S.render = () => {
      if (!S.ready) return;
      ctx.save(); ctx.clearRect(0, 0, S.W, S.H); opt.draw(S, ctx); ctx.restore();
    };
    // fit the canvas to the figure; d = screen pixel density (at most 2, to keep it light)
    const resize = () => {
      const r = fig.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const d = Math.min(window.devicePixelRatio || 1, 2);
      S.W = r.width; S.H = r.height;
      cv.width = Math.round(S.W * d); cv.height = Math.round(S.H * d);
      ctx.setTransform(d, 0, 0, d, 0, 0);
      S.ready = true;
      if (opt.resize) opt.resize(S);
      S.render();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(fig);
    let last = 0;
    // animation loop: dt in seconds, capped at 0.05 s to avoid jumps after a pause
    const frame = ts => {
      S.raf = 0;
      if (!S.visible || document.hidden) return;
      const dt = last ? Math.min(0.05, (ts - last) / 1000) : 0;
      last = ts;
      if (opt.step && S.ready) opt.step(S, dt);
      S.render();
      S.raf = requestAnimationFrame(frame);
    };
    S.play = () => { if (!S.raf && S.visible && opt.step) { last = 0; S.raf = requestAnimationFrame(frame); } };
    // the animation starts when the figure enters the screen and stops when it leaves
    const io = new IntersectionObserver(es => { S.visible = es[es.length - 1].isIntersecting; if (S.visible) S.play(); }, { rootMargin: '80px' });
    io.observe(fig);
    document.addEventListener('visibilitychange', () => S.play());
    // dragging: down() decides whether to start (returning false ignores it), move() and up() follow it
    const pos = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    cv.addEventListener('pointerdown', e => {
      if (!opt.down) return;
      if (opt.down(S, pos(e)) !== false) {
        S.drag = true;
        try { cv.setPointerCapture(e.pointerId); } catch (err) {}
        e.preventDefault(); S.render();
      }
    });
    cv.addEventListener('pointermove', e => {
      const p = pos(e);
      if (S.drag) { if (opt.move) opt.move(S, p); S.render(); }
      else if (opt.hover) cv.style.cursor = opt.hover(S, p) ? 'grab' : '';
    });
    const up = e => { if (S.drag) { S.drag = false; if (opt.up) opt.up(S, pos(e)); S.render(); } };
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', up);
    sims.push(S);
    return S;
  }

  // link a slider to its <output>; fmt formats the value
  function range(id, fmt, on) {
    const el = document.getElementById(id);
    const out = document.querySelector('output[for="' + id + '"]');
    const upd = () => { const v = parseFloat(el.value); if (out) out.textContent = fmt(v); if (on) on(v); };
    el.addEventListener('input', upd);
    upd();
    return () => parseFloat(el.value);
  }

  // number with d decimals and Italian decimal comma; avoids printing "-0" and "-0,00"
  const num = (x, d = 2) => x.toFixed(d).replace('.', ',').replace(/^-(0(,0*)?)$/, '$1');

  return { C, create, arrow, vlabel, text, grid, rrect, ball, alpha, range, num };
})();
