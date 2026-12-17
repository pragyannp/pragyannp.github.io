/* plot.js: a very small SVG charting kit shared by the live figures. Charts are drawn at
   the width they are shown, so their text keeps its size on a phone. */
(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';

  /* The site's colours, read from site.css so that there is one list of them */
  var css = getComputedStyle(document.documentElement), C = {};
  ['ink', 'ink-2', 'blue', 'blue-mark', 'blue-ink', 'red', 'red-mark', 'red-ink', 'green', 'green-mark', 'green-ink', 'pink', 'lilac', 'straw', 'sun', 'grey-mark'].forEach(function (n) { C[n.replace(/-(.)/g, function (_, c) { return c.toUpperCase(); })] = css.getPropertyValue('--' + n).trim(); });
  var rgb = function (h) { return [1, 3, 5].map(function (i) { return parseInt(h.slice(i, i + 2), 16); }); };

  function el(tag, attrs, parent) {
    var n = document.createElementNS(NS, tag);
    if (attrs) for (var k in attrs) if (attrs[k] !== undefined && attrs[k] !== null) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }

  function scale(d0, d1, r0, r1) {
    var f = function (v) { return r0 + (v - d0) * (r1 - r0) / (d1 - d0); };
    f.inv = function (p) { return d0 + (p - r0) * (d1 - d0) / (r1 - r0); };
    f.domain = [d0, d1];
    return f;
  }

  function ticks(min, max, n) {
    var span = max - min;
    if (!(span > 0)) return [min];
    var step = Math.pow(10, Math.floor(Math.log10(span / n)));
    var err = (n * step) / span;
    if (err <= 0.15) step *= 10; else if (err <= 0.35) step *= 5; else if (err <= 0.75) step *= 2;
    var out = [];
    var start = Math.ceil(min / step - 1e-9) * step;
    for (var v = start; v <= max + step * 1e-6; v += step) out.push(+v.toFixed(10));
    return out;
  }

  /* frame(container, opts) draws axes and returns scales plus a group to draw data into. */
  function frame(container, o) {
    var w = Math.max(260, Math.min(1100, Math.round(container.clientWidth || o.w || 640))), h = o.h || 300;
    var m = Object.assign({ t: 14, r: 16, l: 46 }, o.m || {}); m.b = o.xLabel ? 50 : 30;
    if (w < 460 && m.l > 120) m.l = 112;
    container.querySelectorAll('svg').forEach(function (s) { s.remove(); });
    var svg = el('svg', { viewBox: '0 0 ' + w + ' ' + h, role: 'img', 'aria-label': o.label || '' });
    container.insertBefore(svg, container.firstChild);
    var sx = scale(o.x[0], o.x[1], m.l, w - m.r);
    var sy = scale(o.y[0], o.y[1], h - m.b, m.t);
    var xf = o.xFmt || String, yf = o.yFmt || String;

    var grid = el('g', { class: 'grid' }, svg);
    var yt = o.yTicks || ticks(o.y[0], o.y[1], o.yn || 5);
    yt.forEach(function (v) {
      el('line', { x1: m.l, x2: w - m.r, y1: sy(v), y2: sy(v) }, grid);
      var t = el('text', { x: m.l - 8, y: sy(v) + 4, 'text-anchor': 'end', class: 'lab-t' }, svg);
      t.textContent = yf(v);
    });
    var xt = o.xTicks || ticks(o.x[0], o.x[1], o.xn || (w < 460 ? 4 : 7));
    xt.forEach(function (v) {
      var t = el('text', { x: sx(v), y: h - m.b + 19, 'text-anchor': 'middle', class: 'lab-t' }, svg);
      t.textContent = xf(v);
    });
    el('line', { class: 'base', x1: m.l, x2: w - m.r, y1: h - m.b, y2: h - m.b }, svg);
    if (o.xLabel) {
      var xl = el('text', { x: w - m.r, y: h - 8, 'text-anchor': 'end', class: 'lab-t' }, svg);
      xl.textContent = o.xLabel;
    }
    if (o.yLabel) {
      var high = yt.some(function (v) { return sy(v) < m.t + 8; }); // a number at the very top needs the name lifted above it
      var yl = el('text', { x: Math.max(0, m.l - 40), y: high ? Math.max(11, m.t - 16) : m.t - 2, 'text-anchor': 'start', class: 'lab-t' }, svg);
      yl.textContent = o.yLabel;
    }
    var g = el('g', {}, svg);
    return { svg: svg, g: g, sx: sx, sy: sy, w: w, h: h, m: m };
  }

  function path(points) {
    var d = '';
    for (var i = 0; i < points.length; i++) d += (i ? 'L' : 'M') + points[i][0].toFixed(1) + ' ' + points[i][1].toFixed(1);
    return d;
  }

  /* A dashed reference line that ends in its name and number. */
  function refX(f, x, name, side) {
    var X = f.sx(x);
    el('line', { class: 'ref', x1: X, x2: X, y1: f.m.t, y2: f.h - f.m.b }, f.g);
    var t = el('text', { x: X + (side === 'left' ? -6 : 6), y: f.m.t + 12, 'text-anchor': side === 'left' ? 'end' : 'start', class: 'ref-t' }, f.g);
    t.textContent = name;
  }

  /* Hover layer: onMove(dataX, event) returns {html, x, y} in viewBox units, or null. */
  function hover(container, f, onMove) {
    var tip = container.querySelector('.tip');
    if (!tip) { tip = document.createElement('div'); tip.className = 'tip'; container.appendChild(tip); }
    var cross = el('line', { x1: 0, x2: 0, y1: f.m.t, y2: f.h - f.m.b, stroke: C.ink, 'stroke-width': 1, opacity: 0 }, f.svg);
    var hit = el('rect', { x: f.m.l, y: f.m.t, width: f.w - f.m.l - f.m.r, height: f.h - f.m.t - f.m.b, fill: 'transparent' }, f.svg);
    function move(ev) {
      var r = f.svg.getBoundingClientRect();
      var vx = (ev.clientX - r.left) * f.w / r.width;
      var res = onMove(f.sx.inv(vx), ev);
      if (!res) { leave(); return; }
      tip.innerHTML = res.html;
      tip.style.left = (res.x * r.width / f.w) + 'px';
      tip.style.top = (res.y * r.height / f.h) + 'px';
      tip.classList.add('on');
      if (res.cross !== false) { cross.setAttribute('x1', res.x); cross.setAttribute('x2', res.x); cross.setAttribute('opacity', 0.25); }
    }
    function leave() { tip.classList.remove('on'); cross.setAttribute('opacity', 0); }
    hit.addEventListener('pointermove', move);
    hit.addEventListener('pointerdown', move);
    hit.addEventListener('pointerleave', leave);
  }

  /* Seeded random numbers, so a "draw" can be repeated exactly. */
  function rng(seed) {
    var a = seed >>> 0;
    var u = function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    var spare = null;
    u.normal = function () {
      if (spare !== null) { var s = spare; spare = null; return s; }
      var r, x, y;
      do { x = 2 * u() - 1; y = 2 * u() - 1; r = x * x + y * y; } while (r === 0 || r >= 1);
      var k = Math.sqrt(-2 * Math.log(r) / r);
      spare = y * k;
      return x * k;
    };
    return u;
  }

  /* Standard normal pdf, cdf and inverse cdf. */
  function phi(x) { return Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI); }
  function Phi(x) {
    var t = 1 / (1 + 0.2316419 * Math.abs(x));
    var d = 0.3989422804014327 * Math.exp(-x * x / 2);
    var p = d * t * (0.319381530 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
    return x > 0 ? 1 - p : p;
  }
  function PhiInv(p) {
    // Acklam's rational approximation
    var a = [-39.6968302866538, 220.946098424521, -275.928510446969, 138.357751867269, -30.6647980661472, 2.50662827745924];
    var b = [-54.4760987982241, 161.585836858041, -155.698979859887, 66.8013118877197, -13.2806815528857];
    var c = [-0.00778489400243029, -0.322396458041136, -2.40075827716184, -2.54973253934373, 4.37466414146497, 2.93816398269878];
    var d = [0.00778469570904146, 0.32246712907004, 2.445134137143, 3.75440866190742];
    var q, r;
    if (p < 0.02425) { q = Math.sqrt(-2 * Math.log(p)); return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
    if (p > 1 - 0.02425) { q = Math.sqrt(-2 * Math.log(1 - p)); return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
    q = p - 0.5; r = q * q;
    return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
  }

  /* Wire a range input to its <output> and a callback. */
  function slider(id, fmt, cb) {
    var input = document.getElementById(id);
    var out = document.querySelector('output[for="' + id + '"]');
    var show = function () { if (out) out.textContent = fmt(+input.value); };
    input.addEventListener('input', function () { show(); cb(); });
    show();
    return function () { return +input.value; };
  }

  function segmented(group, cb) {
    var buttons = group.querySelectorAll('button');
    buttons.forEach(function (b) {
      b.addEventListener('click', function () {
        buttons.forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        cb(b.dataset.value);
      });
    });
  }

  /* Draws now, and again whenever the figure changes width. */
  function fit(node, draw) {
    var last = 0, wait = 0;
    draw();
    if (!window.ResizeObserver) return;
    new ResizeObserver(function () {
      var w = Math.round(node.clientWidth);
      if (!w) return; // hidden for a moment
      if (!last) { last = w; return; }
      if (Math.abs(w - last) < 2) return;
      last = w; clearTimeout(wait); wait = setTimeout(draw, 60);
    }).observe(node);
  }
  /* Runs a step on every frame, but only while the figure is on screen and motion is welcome. */
  function animate(node, step) {
    var seen = false, going = false, before = 0, calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (calm) return false;
    function tick(t) { if (!seen) { going = false; return; } step(Math.max(0, Math.min(50, t - before)) / 1000, t); before = t; requestAnimationFrame(tick); }
    new IntersectionObserver(function (e) { seen = e[e.length - 1].isIntersecting; if (seen && !going) { going = true; before = performance.now(); requestAnimationFrame(tick); } }).observe(node);
    return true;
  }

  function fmt(v, d) { return v.toLocaleString('en-US', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); }

  window.PNP = { C: C, rgb: rgb, el: el, scale: scale, ticks: ticks, frame: frame, path: path, refX: refX, hover: hover, rng: rng,
    phi: phi, Phi: Phi, PhiInv: PhiInv, slider: slider, segmented: segmented, fmt: fmt, fit: fit, animate: animate };
})();
