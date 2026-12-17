/* shift.js: the data-generating process changes part-way through, and two sellers respond.
   Both learn demand q = A - b p + noise in the first 40 weeks and set the price that earns
   most. One never looks back. The other watches its forecast errors with a CUSUM test and
   learns demand again when the test says the world has moved. Simulated. */
(function () {
  'use strict';
  var root = document.querySelector('[data-live="shift"]');
  if (!root) return;
  var $ = function (q) { return root.querySelector(q); };
  var BLUE = PNP.C.blueMark, RED = PNP.C.redMark, INK = PNP.C.ink;
  var T = 150, LEARN = 40, BREAK = 70, COST = 2, seed = 7, sudden = false;
  var size = PNP.slider('s-size', function (v) { return Math.round(v * 100) + '%'; }, draw);
  var noise = PNP.slider('s-noise', function (v) { return v < 2.5 ? 'low' : v < 5 ? 'medium' : 'high'; }, draw);
  PNP.segmented($('.seg'), function (v) { sudden = v === 'sudden'; draw(); });
  $('.redo').addEventListener('click', function () { seed += 1; draw(); });

  function fitLine(d) {
    var n = d.length, mp = 0, mq = 0, sp = 0, sq = 0;
    d.forEach(function (x) { mp += x[0] / n; mq += x[1] / n; });
    d.forEach(function (x) { sp += (x[0] - mp) * (x[0] - mp); sq += (x[0] - mp) * (x[1] - mq); });
    var b = Math.max(2, -sq / (sp || 1));
    return { A: mq + b * mp, b: b };
  }
  var best = function (e) { return (e.A / e.b + COST) / 2; };

  function run() {
    var u = PNP.rng(seed * 7919), s = size(), sd = noise(), truth = [], shocks = [], jig = [];
    for (var t = 0; t < T; t++) {
      var g = t < BREAK ? 0 : sudden ? 1 : Math.min(1, (t - BREAK + 1) / 45);
      truth.push({ A: 100 - 24 * s * g, b: 8 + 8 * s * g }); shocks.push(u.normal() * sd); jig.push(u() * 2 - 1);
    }
    var profit = function (p, w) { return (p - COST) * Math.max(0, w.A - w.b * p); };
    function seller(watches) {
      var seen = [], est = null, up = 0, down = 0, learning = 0, alarms = [], out = [], sig = sd, since = 0;
      for (var t = 0; t < T; t++) {
        var p, w = truth[t];
        if (t < LEARN) p = 7 + jig[t] * 2.2;
        else { if (t === LEARN) est = fitLine(seen); p = best(est) + jig[t] * (learning > 0 ? 1.7 : 0.35); }
        p = Math.max(COST + 0.2, Math.min(p, w.A / w.b + 1));
        var q = Math.max(0, w.A - w.b * p + shocks[t]);
        seen.push([p, q]);
        if (watches && t > LEARN) {
          if (learning > 0) { learning -= 1; since += 1; est = since >= 4 ? fitLine(seen.slice(-since)) : est; }
          else {
            var e = (q - (est.A - est.b * p)) / Math.max(sig, 0.8);
            up = Math.max(0, up + e - 0.5); down = Math.max(0, down - e - 0.5);
            if (up > 5 || down > 5) { alarms.push(t); learning = 9; since = 0; up = down = 0; }
          }
        }
        out.push({ p: p, q: q, v: profit(p, w) });
      }
      return { weeks: out, alarms: alarms };
    }
    return { truth: truth, still: seller(false), awake: seller(true), top: truth.map(function (w) { return profit(best(w), w); }) };
  }

  function draw() {
    var r = run(), box = $('.c-profit'), smooth = function (v) { return v.map(function (_, i) { var a = 0, n = 0; var lo = i < BREAK ? 0 : BREAK, hi2 = i < BREAK ? BREAK - 1 : v.length - 1; for (var j = Math.max(lo, i - 2); j <= Math.min(hi2, i + 2); j++) { a += v[j]; n += 1; } return a / n; }); };
    var y1 = smooth(r.still.weeks.map(function (w) { return w.v; })), y2 = smooth(r.awake.weeks.map(function (w) { return w.v; })), hi = Math.ceil(Math.max.apply(null, r.top) / 50) * 50;
    var f = PNP.frame(box, { h: 300, m: { t: 34, r: 12, l: 44 }, x: [0, T], y: [0, hi], xLabel: 'week', yFmt: function (v) { return '$' + v; }, label: 'Weekly profit of the two sellers against the best possible' });
    var at = function (v) { return v.map(function (y, i) { return [f.sx(i), f.sy(Math.max(0, y))]; }); };
    var gap = at(y2).slice(BREAK).concat(at(y1).slice(BREAK).reverse());
    PNP.el('path', { d: PNP.path(gap) + 'Z', fill: BLUE, opacity: 0.13 }, f.g);
    PNP.el('path', { d: PNP.path(at(r.top)), fill: 'none', stroke: INK, 'stroke-width': 1.5, 'stroke-dasharray': '2 4' }, f.g);
    PNP.el('path', { d: PNP.path(at(y1)), fill: 'none', stroke: RED, 'stroke-width': 2.5, 'stroke-linejoin': 'round' }, f.g);
    PNP.el('path', { d: PNP.path(at(y2)), fill: 'none', stroke: BLUE, 'stroke-width': 2.5, 'stroke-linejoin': 'round' }, f.g);
    function mark(x, word, row) {
      PNP.el('line', { x1: f.sx(x), x2: f.sx(x), y1: f.m.t - 4, y2: f.h - f.m.b, stroke: INK, 'stroke-width': 1.5, 'stroke-dasharray': row ? '1 4' : null }, f.g);
      var end = f.sx(x) > f.w * 0.62, t = PNP.el('text', { x: f.sx(x) + (end ? -6 : 6), y: 12 + row * 15, 'text-anchor': end ? 'end' : 'start', class: 'ref-t' }, f.g); t.textContent = word;
    }
    mark(BREAK, sudden ? 'The world shifts' : 'The world starts to shift', 0);
    var seenAt = r.awake.alarms.filter(function (t) { return t >= BREAK; })[0];
    r.awake.alarms.filter(function (t) { return t > seenAt; }).forEach(function (t) { PNP.el('path', { d: 'M' + (f.sx(t) - 5) + ' ' + (f.h - f.m.b) + 'l5 -9 5 9z', fill: BLUE }, f.g); });
    if (seenAt !== undefined) mark(seenAt, 'Change detected', 1);
    PNP.hover(box, f, function (x) {
      var i = Math.round(x); if (i < 0 || i >= T) return null;
      return { html: 'Week ' + (i + 1) + '<br>Best possible $' + PNP.fmt(r.top[i]) + '<br><i class="c-blue"></i>Watching $' + PNP.fmt(y2[i]) + '<br><i class="c-red"></i>Unchanged $' + PNP.fmt(y1[i]), x: f.sx(i), y: f.sy(Math.max(y1[i], y2[i])) };
    });

    var b2 = $('.c-world'), g2 = PNP.frame(b2, { h: 300, m: { t: 34, r: 12, l: 40 }, x: [2, 11], y: [0, 100], xLabel: 'price', xFmt: function (v) { return '$' + v; }, label: 'Demand before and after the shift' });
    var dot = function (w, c) { if (w.p > 2 && w.p < 11) PNP.el('circle', { cx: g2.sx(w.p).toFixed(1), cy: g2.sy(Math.min(100, w.q)).toFixed(1), r: 3.4, fill: c, opacity: 0.5 }, g2.g); };
    r.awake.weeks.forEach(function (w, t) { dot(w, t < BREAK ? INK : BLUE); });
    function line(w, c, dash) { var p2 = Math.min(11, w.A / w.b); PNP.el('path', { d: 'M' + g2.sx(2) + ' ' + g2.sy(w.A - 2 * w.b) + 'L' + g2.sx(p2) + ' ' + g2.sy(w.A - p2 * w.b), stroke: c, 'stroke-width': 2.5, 'stroke-dasharray': dash }, g2.g); }
    line(r.truth[0], INK); line(r.truth[T - 1], BLUE);
    var t1 = PNP.el('text', { x: g2.sx(2.1), y: 12, class: 'ref-t' }, g2.g); t1.textContent = 'Units sold at each price';

    var sum = function (v) { return v.slice(BREAK).reduce(function (a, x) { return a + x; }, 0); };
    var lost = function (s) { return sum(r.top) - sum(s.weeks.map(function (w) { return w.v; })); }, l1 = lost(r.still), l2 = lost(r.awake);
    var again = r.awake.alarms.filter(function (t) { return t >= BREAK; }).length;
    var late = seenAt === undefined ? 'It never raised an alarm, because the change is too small to tell from noise.' : 'It noticed after ' + (seenAt - BREAK + 1) + (seenAt === BREAK ? ' week' : ' weeks') + (again > 1 ? ', and learned demand again ' + (again === 2 ? 'twice' : again + ' times') + '.' : '.');
    $('.c-words').innerHTML = size() < 0.03 ? 'Nothing has changed, so last year\u2019s model is still the right one. Now move the first slider.' :
      'After the shift, the unchanged model gives up <b class="t-red">$' + PNP.fmt(l1) + '</b> against the best possible. The model that watches for change gives up <b class="t-blue">$' + PNP.fmt(l2) + '</b>. ' + late;
  }
  PNP.fit(root, draw);
})();
