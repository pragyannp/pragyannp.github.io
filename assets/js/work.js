/* work.js: the small models that stand beside an experience on the About page. Each is the idea behind a piece of
   work in its smallest form, on simulated data. Several can stand on one page, so nothing here uses an id. */
(function () {
  'use strict';
  var P = window.PNP, C = P.C, pct = function (v, d) { return (100 * v).toFixed(d || 0) + '%'; }, b = function (t) { return '<strong>' + t + '</strong>'; };
  var line = function (f, pts, o) { return P.el('path', Object.assign({ d: P.path(pts.map(function (p) { return [f.sx(p[0]), f.sy(p[1])]; })), fill: 'none', 'stroke-width': 3 }, o), f.g); };
  var area = function (f, pts, o) { return P.el('path', Object.assign({ d: P.path(pts.map(function (p) { return [f.sx(p[0]), f.sy(p[1])]; })) + 'Z' }, o), f.g); };
  var dot = function (f, x, y, r, o) { return P.el('circle', Object.assign({ cx: f.sx(x), cy: f.sy(y), r: r }, o), f.g); };
  var word = function (f, x, y, t, side, cls) { var n = P.el('text', { x: x, y: y, 'text-anchor': side || 'start', class: cls || 'ref-t' }, f.g); n.textContent = t; return n; };
  var once = {}, data = function (name, make) { return once[name] || (once[name] = make()); };

  // Corners of the best-practice line: most output for each input, every kind of size allowed
  function frontier(list) {
    var up = [], s = list.slice().sort(function (p, q) { return p.x - q.x || q.y - p.y; });
    s.forEach(function (p) { if (up.length && p.y <= up[up.length - 1].y) return; while (up.length > 1) { var a = up[up.length - 2], z = up[up.length - 1]; if ((z.y - a.y) * (p.x - a.x) > (p.y - a.y) * (z.x - a.x)) break; up.pop(); } up.push(p); });
    return up;
  }
  function need(h, y) { if (y <= h[0].y) return h[0].x; for (var i = 1; i < h.length; i++) if (y <= h[i].y) return h[i - 1].x + (y - h[i - 1].y) * (h[i].x - h[i - 1].x) / (h[i].y - h[i - 1].y); return h[h.length - 1].x; }
  function sites() { var u = P.rng(21), l = []; for (var i = 0; i < 40; i++) { var x = 6 + 50 * u(), waste = Math.abs(u.normal()) * 0.28; l.push({ x: x, y: 3.1 * Math.pow(x, 0.86) * Math.exp(-waste) }); } var h = frontier(l); l.forEach(function (p) { p.e = need(h, p.y) / p.x; }); return { list: l, h: h, order: l.slice().sort(function (p, q) { return p.e - q.e; }) }; }

  // s: how strongly better-off families join. Returns the plain gap and the gap after allowing for income, each with its 95% margin
  function households(s) {
    var u = P.rng(8), n = 4000, i, d = [], w = [], y = [], mw = 0, md = 0, my = 0; for (i = 0; i < n; i++) { w[i] = u.normal(); d[i] = u() < P.Phi(1.1 * s * w[i]) ? 1 : 0; y[i] = 50 + 6 * d[i] + 8 * w[i] + 11 * u.normal(); mw += w[i] / n; md += d[i] / n; my += y[i] / n; }
    var sww = 0, sdd = 0, sdw = 0, sdy = 0, swy = 0, syy = 0; for (i = 0; i < n; i++) { var a = w[i] - mw, c = d[i] - md, e = y[i] - my; sww += a * a; sdd += c * c; sdw += a * c; sdy += c * e; swy += a * e; syy += e * e; }
    var plain = sdy / sdd, det = sdd * sww - sdw * sdw, fair = (sdy * sww - swy * sdw) / det, inc = (swy * sdd - sdy * sdw) / det;
    return { plain: plain, pm: 1.96 * Math.sqrt((syy - plain * sdy) / (n - 2) / sdd), fair: fair, fm: 1.96 * Math.sqrt((syy - fair * sdy - inc * swy) / (n - 3) * sww / det) };
  }
  // A learner that changes its share by what each gain or loss teaches it, and the share the formula gives
  function learner(g, rounds) { var u = P.rng(5), MU = 0.06, SD = 0.2, x = 0.02, path = [x], last = 0; for (var t = 1; t <= rounds; t++) { var r = MU + SD * u.normal(); x = Math.max(0, Math.min(1.2, x + 36 / g / (t + 70) * (r - g * x * r * r))); path.push(x); if (t > rounds * 0.75) last += x / (rounds - Math.floor(rounds * 0.75)); } return { path: path, settled: last, best: MU / (g * (MU * MU + SD * SD)) }; }

  var DRAW = {
    frontier: function (box, v) {
      var d = data('sites', sites), k = Math.round(d.list.length * v / 100), bad = d.order.slice(0, k), h = d.h, f = P.frame(box, { h: 270, x: [0, 60], y: [0, 110], yTicks: [0, 50, 100], xn: 4, xLabel: 'Electricity used', yLabel: 'Work done', m: { l: 40, t: 26, r: 10 }, label: box.dataset.label });
      line(f, [[h[0].x, 0]].concat(h.map(function (p) { return [p.x, p.y]; }), [[60, h[h.length - 1].y]]), { stroke: C.blueInk }); bad.forEach(function (p) { P.el('line', { x1: f.sx(p.x), x2: f.sx(p.x * p.e), y1: f.sy(p.y), y2: f.sy(p.y), stroke: C.redMark, 'stroke-width': 1.5, 'stroke-dasharray': '3 3' }, f.g); });
      d.list.forEach(function (p) { var red = bad.indexOf(p) >= 0; dot(f, p.x, p.y, red ? 6.5 : 5, { fill: red ? C.redMark : p.e > 0.999 ? C.greenMark : '#fff', stroke: C.ink, 'stroke-width': 1.3 }); });
      var used = 0, save = 0; bad.forEach(function (p) { used += p.x; save += p.x * (1 - p.e); }); return [v + '%', 'Run as well as the best of its size, these ' + b(k) + ' would do the same work with ' + b(pct(save / used)) + ' less electricity.'];
    },
    effect: function (box, v) {
      var r = households(v / 100), f = P.frame(box, { h: 210, x: [0, 24], y: [0, 1], yTicks: [], xTicks: [0, 6, 12, 18, 24], xLabel: 'Points better off', m: { l: 8, t: 20, r: 12 }, label: box.dataset.label }); P.refX(f, 6, 'The truth');
      [[0.7, r.plain, r.pm, C.redMark, 'As they are'], [0.26, r.fair, r.fm, C.blueMark, 'Like with like']].forEach(function (x) { var y = f.sy(x[0]); P.el('line', { x1: f.sx(x[1] - x[2]), x2: f.sx(x[1] + x[2]), y1: y, y2: y, stroke: x[3], 'stroke-width': 6, 'stroke-linecap': 'round' }, f.g); dot(f, x[1], x[0], 9, { fill: x[3], stroke: '#fff', 'stroke-width': 2 }); var right = x[1] < 14; word(f, f.sx(x[1]) + (right ? 1 : -1) * (f.sx(x[2]) - f.sx(0) + 14), y + 5, x[4], right ? 'start' : 'end'); });
      return [v === 0 ? 'not at all' : v < 35 ? 'a little' : v < 70 ? 'clearly' : 'strongly', 'Families with the scheme do ' + b(r.plain.toFixed(1)) + ' points better. Compare families with the same income and ' + b(r.fair.toFixed(1)) + ' remain.' + (r.plain - r.fair > 2 ? ' The rest was there before they joined.' : '')];
    },
    risk: function (box, v) {
      var N = 6000, r = learner(v, N), f = P.frame(box, { h: 250, x: [0, N], y: [0, 1], yTicks: [0, 0.5, 1], yFmt: pct, xn: 3, xFmt: P.fmt, xLabel: 'Decisions made', yLabel: 'Share put at risk', m: { l: 48, t: 28, r: 16 }, label: box.dataset.label }), pts = []; for (var i = 0; i <= N; i += 12) pts.push([i, r.path[i]]);
      line(f, pts, { stroke: C.redMark, 'stroke-width': 2 }); line(f, [[0, r.best], [N, r.best]], { stroke: C.ink, 'stroke-width': 2, 'stroke-dasharray': '6 5' }); word(f, f.sx(N), f.sy(r.best) - 10, 'The formula', 'end', 'ref-t');
      return [String(v), 'The formula says to put ' + b(pct(r.best)) + ' at risk. Learning only from its own gains and losses, the learner settles near ' + b(pct(r.settled)) + '.'];
    },
    cutoff: function (box, v) {
      var G = [62, 14], B = [40, 13], BAD = 0.2, f = P.frame(box, { h: 240, x: [0, 100], y: [0, 0.025], yTicks: [], xn: 5, xLabel: 'Score', m: { l: 8, t: 22, r: 10 }, label: box.dataset.label }), shape = function (m, w, from, to) { var p = []; for (var x = from; x <= to; x += 1) p.push([x, w * P.phi((x - m[0]) / m[1]) / m[1]]); return p; };
      [[G, 1 - BAD, C.blueMark], [B, BAD, C.redMark]].forEach(function (g) { var all = shape(g[0], g[1], 0, 100); line(f, all, { stroke: g[2] }); if (v < 100) area(f, [[v, 0]].concat(shape(g[0], g[1], v, 100), [[100, 0]]), { fill: g[2], opacity: 0.3 }); }); P.refX(f, v, 'Approve', v > 70 ? 'left' : 'right');
      var good = (1 - BAD) * (1 - P.Phi((v - G[0]) / G[1])), bad = BAD * (1 - P.Phi((v - B[0]) / B[1])); return [String(v), b(pct(good + bad)) + ' are approved, and ' + b(pct(bad / Math.max(1e-9, good + bad), 1)) + ' of them don’t repay. If a bad loan costs as much as five good ones earn, each 100 applicants ' + (good < 5 * bad ? 'lose ' : 'bring in ') + b(Math.abs(100 * (good - 5 * bad)).toFixed(0)) + ' good loans’ worth.'];
    },
    test: function (box, v) {
      var p = 0.1, q = 0.11, se = Math.sqrt(p * (1 - p) / v + q * (1 - q) / v), s0 = Math.sqrt(2 * 0.105 * 0.895 / v), cut = 1.96 * s0, f = P.frame(box, { h: 240, x: [-0.03, 0.04], y: [0, 0.46 / se], yTicks: [], xTicks: [-0.02, 0, 0.02, 0.04], xFmt: function (x) { return x === 0 ? 'no change' : (x > 0 ? '+' : '−') + Math.abs(100 * x).toFixed(0) + ' in 100'; }, xLabel: 'Measured difference', m: { l: 8, t: 22, r: 22 }, label: box.dataset.label });
      var bell = function (m, sd, from) { var l = []; for (var x = from; x <= 0.04; x += 0.0004) l.push([x, P.phi((x - m) / sd) / sd]); return l; }; line(f, bell(0, s0, -0.03), { stroke: C.greyMark }); line(f, bell(0.01, se, -0.03), { stroke: C.blueMark }); area(f, [[cut, 0]].concat(bell(0.01, se, cut), [[0.04, 0]]), { fill: C.blueMark, opacity: 0.3 }); P.refX(f, cut, 'Called a success');
      var power = 1 - P.Phi((cut - 0.01) / se) + P.Phi((-cut - 0.01) / se); return [P.fmt(v), 'The new version really is better, and this test would notice it ' + b(pct(power)) + ' of the time.' + (power < 0.8 ? ' Most teams want at least 80% before they start.' : ' That is enough to start.')];
    },
    forecast: function (box, v) {
      var d = data('series', function () { var u = P.rng(12), y = [100], i; for (i = 1; i < 48; i++) y.push(y[i - 1] + 0.7 + 2.6 * u.normal()); return y; }), n = d.length, now = d[n - 1], steps = d.slice(1).map(function (x, i) { return x - d[i]; }), m = (now - d[0]) / (n - 1), sd = Math.sqrt(steps.reduce(function (s, x) { return s + (x - m) * (x - m); }, 0) / (n - 2)), wide = function (h) { return 1.96 * sd * Math.sqrt(h + h * h / (n - 1)); };
      var f = P.frame(box, { h: 250, x: [0, n + 23], y: [60, 190], yn: 4, xTicks: [0, 12, 24, 36, 48, 60], xLabel: 'Month', m: { l: 40, t: 12, r: 12 }, label: box.dataset.label }), up = [], down = [], mid = []; for (var h = 0; h <= v; h++) { up.push([n - 1 + h, now + m * h + wide(h)]); down.unshift([n - 1 + h, now + m * h - wide(h)]); mid.push([n - 1 + h, now + m * h]); }
      area(f, up.concat(down), { fill: C.blueMark, opacity: 0.28 }); line(f, mid, { stroke: C.blueInk, 'stroke-dasharray': '6 5' }); line(f, d.map(function (y, i) { return [i, y]; }), { stroke: C.ink, 'stroke-width': 2.5 }); dot(f, n - 1 + v, now + m * v, 6, { fill: C.sun, stroke: C.ink, 'stroke-width': 1.5 });
      return [String(v), 'The best guess is ' + b((now + m * v).toFixed(0)) + ', and 19 times in 20 it should land between ' + b((now + m * v - wide(v)).toFixed(0)) + ' and ' + b((now + m * v + wide(v)).toFixed(0)) + '. Looking further doesn’t only move the guess. It widens the doubt.'];
    },
    portfolio: function (box, v) {
      var r = v / 100, at = function (w) { return [Math.sqrt(Math.max(0, w * w * 400 + (1 - w) * (1 - w) * 64 + 2 * w * (1 - w) * r * 160)), 4 + 5 * w]; }, w = Math.max(0, Math.min(1, (64 - r * 160) / Math.max(1e-9, 464 - 2 * r * 160))), low = at(w), f = P.frame(box, { h: 250, x: [0, 22], y: [3, 10], yTicks: [4, 6, 8, 10], xn: 5, xFmt: function (x) { return x + '%'; }, yFmt: function (x) { return x + '%'; }, xLabel: 'Risk', yLabel: 'Return', m: { l: 44, t: 28, r: 14 }, label: box.dataset.label }), l = []; for (var i = 0; i <= 100; i++) l.push(at(i / 100));
      line(f, l, { stroke: C.blueMark }); dot(f, 8, 4, 6, { fill: C.ink }); dot(f, 20, 9, 6, { fill: C.ink }); word(f, f.sx(8) + 12, f.sy(4) + 5, 'Calm one'); word(f, f.sx(20) - 12, f.sy(9) + 2, 'Wild one', 'end'); dot(f, low[0], low[1], 8, { fill: C.sun, stroke: C.ink, 'stroke-width': 2 });
      return [(v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(r).toFixed(2), w > 0.005 ? 'The calmest mix holds ' + b(pct(w)) + ' of the wild one. Its risk is ' + b(low[0].toFixed(2) + '%') + ', lower than either alone, and it earns more than the calm one.' : 'They move together so closely that mixing no longer helps. The calm one alone is the calmest choice.'];
    }
  };
  window.PNP_WORK = { frontier: frontier, need: need, sites: sites, households: households, learner: learner };

  document.querySelectorAll('[data-live="work"]').forEach(function (root) {
    var draw = DRAW[root.dataset.model], box = root.querySelector('.chart'), input = root.querySelector('input'), out = root.querySelector('output'), say = root.querySelector('figcaption'), was = 0, wait = 0; if (!draw) return;
    function show() { var r = draw(box, +input.value); out.textContent = r[0]; say.innerHTML = r[1]; root.dataset.ready = '1'; }
    input.addEventListener('input', function () { cancelAnimationFrame(wait); wait = requestAnimationFrame(show); }); show();
    // Inside a folded row the model has no width until the row is opened
    if (window.ResizeObserver) new ResizeObserver(function () { var w = Math.round(box.clientWidth); if (w && Math.abs(w - was) > 1) { was = w; show(); } }).observe(box);
  });
})();
