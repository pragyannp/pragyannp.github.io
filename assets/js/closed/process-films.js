/* process-films.js: the moving pictures inside the project "The process behind the data".
   The project is only a card for visitors, so this file stays on this computer. engine/build.js publishes a file of this folder only when a page uses it.
   All data in here is invented. The scores are exact, since the density is a mixture of normal distributions around known points. */
(function () {
  'use strict';
  var T = window.PNP_GAP_DRAW, K = window.PNP_K, P = window.PNP; if (!T || !K) return;
  var C = P.C, part = T.part, span = T.span, mix = T.mix, line = T.line, text = K.text, fade = T.fade, small = function (w) { return w < 430 ? 12 : 14; }, minus = function (s) { return String(s).replace('-', '−'); };
  var PILOT = {"full": [[-0.51, 0.12, 0.44], [-81.55, 222.18, 1.76], [91.44, -8.79, -1.01], [0.32, 0.03, -22.83], [-0.19, 0.46, -0.5], [-0.09, -0.81, 81.21], [1.82, -244.34, -1.47], [0.29, 0.42, -0.73], [-1.05, 0.12, 0.59], [-0.2, -0.21, 0.65]], "left": [[0.0, 0.0, 0.0], [-10.0, 27.94, 0.0], [9.99, -0.96, 0.0], [0.0, 0.0, -2.67], [0.0, 0.0, 0.0], [0.0, 0.0, 1.0], [0.0, -1.0, 0.0], [0.0, 0.0, 0.0], [0.0, 0.0, 0.0], [0.0, 0.0, 0.0]]}; // first_test.py, 400,000 invented steps, 0.002 apart

  // The process of all pictures: the Lorenz equations, seen from the front
  function next(p, h) { var f = function (q) { return [10 * (q[1] - q[0]), q[0] * (28 - q[2]) - q[1], q[0] * q[1] - 8 / 3 * q[2]]; }, go = function (q, d, s) { return [q[0] + s * d[0], q[1] + s * d[1], q[2] + s * d[2]]; }, a = f(p), b = f(go(p, a, h / 2)), c = f(go(p, b, h / 2)), e = f(go(p, c, h)); return [0, 1, 2].map(function (i) { return p[i] + h / 6 * (a[i] + 2 * b[i] + 2 * c[i] + e[i]); }); }
  var flat = function (p) { return [(p[0] + p[1]) / 17.5, (p[2] - 23.5) / 9.2]; }; // about one unit wide in both directions
  var path = function (n, h, from) { var p = from || [3, 3, 20], out = [], i; if (!from) for (i = 0; i < 800; i++) p = next(p, 0.01); for (i = 0; i < n; i++) { out.push(p); p = next(p, h); } return out; };
  var cloud = null, points = function () { if (!cloud) cloud = path(560, 0.073).map(flat); return cloud; }; // 560 points of it
  var ground = function (ctx, w, h) { T.box(ctx, 0, 0, w, h, 0, '#fff'); };
  var place = function (x0, y0, w, h, wide) { var s = Math.min(w / (2 * (wide || 2.9)), h / 6); return function (q) { return [x0 + w / 2 + q[0] * s, y0 + h / 2 - q[1] * s]; }; };
  // the arrow at x, when the data was made smaller by a and blurred by s
  var score = function (x, y, a, s) { var d = points(), n = d.length, sum = 0, mx = 0, my = 0, top = -1e9, l = score.l || (score.l = new Float64Array(n)), i; for (i = 0; i < n; i++) { var u = a * d[i][0] - x, v = a * d[i][1] - y; l[i] = -(u * u + v * v) / (2 * s * s); if (l[i] > top) top = l[i]; } for (i = 0; i < n; i++) { var w = Math.exp(l[i] - top); sum += w; mx += w * d[i][0]; my += w * d[i][1]; } return [(a * mx / sum - x) / (s * s), (a * my / sum - y) / (s * s)]; };

  // 1. A process runs, somebody writes down a few places, and then only the table is left
  T.film('footprints', 15, [[0, 'A process runs. At every moment an equation decides where it goes next.'], [4.6, 'Somebody looks from time to time and writes down what there is to be seen.'], [9.8, 'The process is gone, and a table is all that it has left. I want to find the equation from this table.']], function () {
    var run = path(1700, 0.0085).slice(600), seen = [], i; for (i = 0; i < 14; i++) seen.push(Math.round(24 + i * 77 + 21 * Math.sin(5 * i)));
    return function (ctx, w, h, t) {
      ground(ctx, w, h); var px = small(w), tw = Math.min(190, w * 0.4), left = w - tw - 14, at = place(4, 8, left, h - 16, 3.1), now = Math.floor(1099 * part(t, 0, 9.4)), gone = span(t, 9.9, 11.6), rowH = Math.min(25, (h - 52) / 15), x0 = w - tw, y0 = 26;
      fade(ctx, 1 - gone, function () { line(ctx, run.slice(0, now + 1).map(function (p) { return at(flat(p)); }), C.blueMark, 1.9); });
      var looking = span(t, 4.6, 5.4);
      seen.forEach(function (s, n) { var when = Math.max(4.6 + n * 0.05, 9.4 * s / 1099), on = span(t, when, when + 0.35); if (!on) return; var q = at(flat(run[s])); fade(ctx, on, function () { K.dot(ctx, q[0], q[1], 4.6, C.redMark, '#fff', 1.5); }); var y = y0 + (n + 1) * rowH; fade(ctx, on, function () { text(ctx, String(n + 1), x0 + tw * 0.2, y, { size: px, align: 'right', color: C.ink2 }); text(ctx, minus(run[s][0].toFixed(1).replace('-0.0', '0.0')), x0 + tw * 0.58, y, { size: px, align: 'right', color: C.ink }); text(ctx, run[s][2].toFixed(1), x0 + tw * 0.94, y, { size: px, align: 'right', color: C.ink }); }); });
      fade(ctx, looking, function () { text(ctx, 'time', x0 + tw * 0.2, y0 - 6, { size: px, weight: 660, align: 'right', color: C.ink }); text(ctx, 'x', x0 + tw * 0.58, y0 - 6, { size: px, weight: 660, align: 'right', color: C.ink }); text(ctx, 'z', x0 + tw * 0.94, y0 - 6, { size: px, weight: 660, align: 'right', color: C.ink }); line(ctx, [[x0 + 4, y0 + 1], [w - 4, y0 + 1]], C.ink, 1.2); });
      fade(ctx, 1 - gone, function () { var q = at(flat(run[now])); T.ball(ctx, q[0], q[1], 7.5, C.blueMark); });
    };
  });

  // 2. The same points, mixed with more and more noise
  T.film('dissolve', 14.5, [[0, 'These are the points of the table. Together they have a shape.'], [3, 'At each step every point moves a little towards the middle and gets a small random push. One of them is marked in red.'], [9.6, 'At the end the shape is gone, and what is left is ordinary noise. Noise is easy to make, so this is where the model begins.']], function () {
    var d = points(), u = T.dice(41), n = 60, walk = d.map(function (p) { var out = [p], x = p[0], y = p[1]; for (var k = 1; k <= n; k++) { var b = 0.0008 + 0.34 * Math.pow(k / n, 2), r = Math.sqrt(1 - b), s = Math.sqrt(b); x = r * x + s * T.bell(u); y = r * y + s * T.bell(u); out.push([x, y]); } return out; }), keep = [1]; for (var k = 1; k <= n; k++) keep[k] = keep[k - 1] * Math.sqrt(1 - 0.0008 - 0.34 * Math.pow(k / n, 2));
    return function (ctx, w, h, t) {
      ground(ctx, w, h); var bar = 46, at = place(0, 4, w, h - bar - 8, 3.3), s = n * Math.pow(part(t, 3, 10.4), 0.9), i = Math.min(n - 1, Math.floor(s)), r = s - i, px = small(w), a = mix(keep[i], keep[i + 1], r);
      walk.forEach(function (p, m) { if (m === 77) return; var q = at([mix(p[i][0], p[i + 1][0], r), mix(p[i][1], p[i + 1][1], r)]); K.dot(ctx, q[0], q[1], 2.5, 'rgba(100,116,229,.62)'); });
      var one = walk[77], trail = one.slice(0, i + 1).map(at), q = at([mix(one[i][0], one[i + 1][0], r), mix(one[i][1], one[i + 1][1], r)]); line(ctx, trail.concat([q]), C.redMark, 1.5); K.dot(ctx, q[0], q[1], 6, C.redMark, '#fff', 1.6);
      var x0 = 8, wide = w - 16, y = h - 18, cut = x0 + wide * a; T.box(ctx, x0, y - 7, wide, 14, 7, '#e3e4ef'); ctx.save(); T.box(ctx, x0, y - 7, wide, 14, 7); ctx.clip(); ctx.fillStyle = C.blueMark; ctx.fillRect(x0, y - 7, cut - x0, 14); ctx.restore();
      text(ctx, 'what is left of the data ' + Math.round(100 * a) + '%', x0, y - 14, { size: px, weight: 620, color: C.blueInk || C.ink }); text(ctx, 'noise', x0 + wide, y - 14, { size: px, weight: 620, align: 'right', color: C.ink2 });
    };
  });

  // 3. The score of the data at a falling level of noise
  T.film('arrows', 14, [[0, 'At every place the model learns one arrow. It points to where the data becomes more likely, and it is called the score.'], [4.6, 'With much noise all arrows point to the middle, because only the rough place is known.'], [8.6, 'With less noise they turn to the nearest part of the shape. Whoever follows them comes back to the data.']], function () {
    var kept = {};
    return function (ctx, w, h, t) {
      ground(ctx, w, h); var at = place(0, 4, w, h - 8, 3.2), lv = Math.round(40 * span(t, 4.8, 11.4)), s = Math.exp(mix(Math.log(1.25), Math.log(0.24), lv / 40)), a = Math.sqrt(Math.max(0.06, 1 - Math.min(0.94, s * s * 0.62))), key = lv, step = w < 430 ? 0.62 : 0.5, list = kept[key];
      if (!list) { list = kept[key] = []; for (var y = -2.75; y <= 2.8; y += step) for (var x = -3; x <= 3.05; x += step) { var g = score(x, y, a, s); list.push([x, y, g[0] * s, g[1] * s]); } }
      points().forEach(function (p) { var q = at([a * p[0], a * p[1]]); K.dot(ctx, q[0], q[1], 2.2, 'rgba(240,147,122,.55)'); });
      var grow = span(t, 0.4, 2.2), unit = at([step, 0])[0] - at([0, 0])[0]; list.forEach(function (l) { var q = at([l[0], l[1]]); if (q[1] < 36 && q[0] > w - 118) return; var m = Math.hypot(l[2], l[3]), len = unit * 0.82 * Math.min(1, 0.25 + m / 2.4) * grow, dx = l[2] / (m || 1) * len, dy = -l[3] / (m || 1) * len; if (len < 2) return; T.arrow(ctx, q[0] - dx / 2, q[1] - dy / 2, q[0] + dx / 2, q[1] + dy / 2, K.css(P.rgb(C.ink), 0.35 + 0.5 * Math.min(1, m / 2)), 1.1); });
      T.tag(ctx, s > 0.9 ? 'much noise' : s > 0.42 ? 'less noise' : 'little noise', w - 8, 18, { align: 'right', size: small(w), ring: C.ink });
    };
  });

  // 4. From pure noise along the arrows to new points. The data is blurred a little, so the new points aren't copies of the old ones
  T.film('wayback', 14, [[0, 'The model starts with pure noise. None of these points has anything to do with the data.'], [3, 'Every point follows the arrows, and a little of the noise is taken away at each step.'], [9.4, 'They arrive as new data. The red points are the old table. The blue ones were never in it, yet they follow the same law.']], function () {
    var u = T.dice(907), n = 46, runs = null, ready = function () { // the exact flow for a variance that grows from 0.1² to 1.9²
      var LO = 0.1, HI = 1.9; runs = []; for (var i = 0; i < 330; i++) { var x = T.bell(u) * HI, y = T.bell(u) * HI, out = [[x / 1.5, y / 1.5]]; for (var k = 0; k < n; k++) { var s0 = HI * Math.pow(LO / HI, k / n), s1 = HI * Math.pow(LO / HI, (k + 1) / n), g = score(x, y, 1, s0), mx = x + (s0 - s1) * s0 * g[0], my = y + (s0 - s1) * s0 * g[1], e = score(mx, my, 1, s1); x += (s0 - s1) * (s0 * g[0] + s1 * e[0]) / 2; y += (s0 - s1) * (s0 * g[1] + s1 * e[1]) / 2; var z = Math.sqrt(1 + s1 * s1 / 2.9); out.push([x / z, y / z]); } runs.push(out); } };
    return function (ctx, w, h, t) {
      if (!runs) ready(); ground(ctx, w, h); var at = place(0, 4, w, h - 8, 3.2), s = n * Math.pow(part(t, 3, 9.6), 0.85), i = Math.min(n - 1, Math.floor(s)), r = s - i;
      fade(ctx, span(t, 9.2, 10.6), function () { points().forEach(function (p) { var q = at(p); K.dot(ctx, q[0], q[1], 2.2, 'rgba(224,106,80,.5)'); }); });
      runs.forEach(function (p, m) { if (m % 11 === 0 && s > 0) { var far = Math.max(0, i - 12); fade(ctx, 0.5 * (1 - span(t, 9, 10.4)), function () { line(ctx, p.slice(far, i + 1).map(at), C.blueMark, 1.2); }); } var q = at([mix(p[i][0], p[i + 1][0], r), mix(p[i][1], p[i + 1][1], r)]); K.dot(ctx, q[0], q[1], 3, C.blueMark, '#fff', 0.7); });
    };
  });

  // 5. Many steps from nearly the same place: their mean is the drift, and what is left is the noise
  T.film('onestep', 14.5, [[0, 'In a large table the process is often at nearly the same place, and each time it goes on a little differently.'], [5.4, 'The mean of all these steps is the <strong>drift</strong>. This is the part that an equation can hold.'], [9.8, 'What is spread around the mean is the <strong>noise</strong> of the process. With both of them the process is complete.']], function () {
    var u = T.dice(555), list = [], i; for (i = 0; i < 90; i++) list.push([1 + 0.27 * T.bell(u), 0.56 + 0.2 * T.bell(u), T.bell(u) * 0.025, T.bell(u) * 0.025]); var mx = 0, my = 0; list.forEach(function (l) { mx += l[0] / 90; my += l[1] / 90; }); var sx = 0, sy = 0; list.forEach(function (l) { sx += Math.pow(l[0] - mx, 2) / 89; sy += Math.pow(l[1] - my, 2) / 89; }); sx = Math.sqrt(sx); sy = Math.sqrt(sy);
    return function (ctx, w, h, t) {
      ground(ctx, w, h); var px = small(w), s = Math.min(w / 2.35, h / 1.6), ox = (w - 1.75 * s) / 2, oy = h * 0.5 + 0.55 * s, at = function (x, y) { return [ox + x * s, oy - y * s]; }, pale = 1 - 0.62 * span(t, 5.4, 6.4);
      list.forEach(function (l, k) { var a = span(t, 0.7 + k * 0.045, 1.5 + k * 0.045); if (!a) return; var p = at(l[2], l[3]), q = at(l[2] + l[0] * a, l[3] + l[1] * a); fade(ctx, pale * 0.55, function () { line(ctx, [p, q], C.blueMark, 1); }); fade(ctx, Math.max(pale, 0.55 + 0.3 * span(t, 9.8, 10.6)), function () { K.dot(ctx, q[0], q[1], 3, C.blueMark); }); });
      var o = at(0, 0); K.dot(ctx, o[0], o[1], 8, C.ink, '#fff', 2); text(ctx, 'now', o[0], o[1] + 25, { size: px, weight: 640, align: 'center', color: C.ink });
      var d = span(t, 5.5, 7), e = at(mx, my), n = span(t, 9.8, 11.2); if (d > 0) { T.arrow(ctx, o[0], o[1], mix(o[0], e[0], d), mix(o[1], e[1], d), C.redMark, 4.2); fade(ctx, span(t, 6.6, 7.4), function () { var m = at(mx * 0.5, my * 0.5); T.tag(ctx, 'drift', m[0] + 4, m[1] + 30, { size: px + 1, color: C.redMark, inside: w }); }); }
      if (n > 0) { ctx.save(); ctx.globalAlpha = n; ctx.strokeStyle = C.greenMark; ctx.lineWidth = 2.6; [1, 2].forEach(function (k) { ctx.beginPath(); ctx.ellipse(e[0], e[1], k * sx * s * n, k * sy * s * n, 0, 0, 6.2832); ctx.setLineDash(k === 2 ? [5, 6] : []); ctx.stroke(); }); ctx.restore(); fade(ctx, span(t, 10.6, 11.4), function () { T.tag(ctx, 'noise', e[0], Math.max(15, e[1] - 2 * sy * s - 16), { size: px + 1, color: C.greenMark, inside: w }); }); }
    };
  });

  // 6. The first test of the plan: thirty candidates, of which seven are left
  T.film('terms', 17, [[0, 'Each row is one equation, and each column a term that could stand in it. A large circle means that the term seems to matter.'], [4.8, 'The smallest ones are taken out again and again, and the others are estimated anew.'], [10, 'Seven of the thirty terms are left. The process was invented, so I know that these are the right ones.'], [13.4, 'The numbers are right as well. The truth is −10 and 10, then 28, −1 and −1, then −2.67 and 1.']], function () {
    var NAMES = ['1', 'x', 'y', 'z', 'x²', 'xy', 'xz', 'y²', 'yz', 'z²'], out = [], big = 0, j, k;
    for (j = 0; j < 3; j++) for (k = 0; k < 10; k++) { var v = PILOT.full[k][j]; big = Math.max(big, Math.abs(v)); out.push({ j: j, k: k, v: v, stays: PILOT.left[k][j] !== 0, c: PILOT.left[k][j] }); }
    out.filter(function (o) { return !o.stays; }).sort(function (a, b) { return Math.abs(a.v) - Math.abs(b.v); }).forEach(function (o, i, l) { o.leaves = 5 + 4.4 * i / l.length; });
    return function (ctx, w, h, t) {
      ground(ctx, w, h); var px = small(w), x0 = w < 430 ? 30 : 46, cw = (w - x0 - 6) / 10, top = 30, eq = 96, rh = (h - top - eq) / 3, r1 = Math.min(cw * 0.46, rh * 0.4), up = span(t, 0.3, 1.6);
      NAMES.forEach(function (n, k) { text(ctx, n, x0 + (k + 0.5) * cw, 19, { size: px, weight: 620, align: 'center', color: C.ink }); }); ['dx', 'dy', 'dz'].forEach(function (n, j) { var y = top + (j + 0.5) * rh; text(ctx, n, x0 - 10, y + 5, { size: px + 1, weight: 680, align: 'right', color: C.ink }); line(ctx, [[x0, top + j * rh], [w - 6, top + j * rh]], T.THIN, 1); });
      out.forEach(function (o) { var gone = o.stays ? 0 : span(t, o.leaves, o.leaves + 0.5), x = x0 + (o.k + 0.5) * cw, y = top + (o.j + 0.5) * rh, r = Math.max(2.6, r1 * Math.pow(Math.abs(o.v) / big, 0.36)) * up; if (gone < 1) fade(ctx, 1 - gone, function () { K.dot(ctx, x, y, r * (1 + 0.5 * gone), o.v > 0 ? C.blueMark : C.redMark); }); else K.dot(ctx, x, y, 1.6, '#c6c7d6'); if (!o.stays) return; });
      var say = ['dx', 'dy', 'dz'].map(function (n, j) { return n + ' = ' + out.filter(function (o) { return o.j === j && o.stays; }).map(function (o, i) { return (i ? (o.c < 0 ? ' − ' : ' + ') : o.c < 0 ? '−' : '') + Math.abs(o.c).toFixed(2) + ' ' + NAMES[o.k]; }).join(''); });
      say.forEach(function (s, j) { var a = span(t, 10.2 + j * 0.7, 11 + j * 0.7); fade(ctx, a, function () { text(ctx, s, x0, h - eq + 32 + j * 25 + 6 * (1 - a), { size: px + 2.5, weight: 620, color: C.ink }); }); });
    };
  });

  // 7. A hundred futures from today, and a hundred more after one term was changed
  T.film('manyfutures', 15, [[0, 'From today’s state the equation runs on a hundred times, each time with other noise.'], [5, 'Every run is one possible future, and together they give the chances. Here two states attract the process.'], [9.4, 'Then one term of the equation is changed, as a price or a policy would change it, and the same runs begin again. The chances move.']], function () {
    var STEPS = 150, h1 = 0.04, n = 100, sets = [0, 0.3].map(function (push) { var u = T.dice(733), out = []; for (var i = 0; i < n; i++) { var x = 0, p = [0]; for (var k = 0; k < STEPS; k++) { x += h1 * (x - x * x * x + push) + Math.sqrt(h1) * 0.42 * T.bell(u); p.push(x); } out.push(p); } return out; }), bins = sets.map(function (s) { var b = new Array(22).fill(0); s.forEach(function (p) { var i = Math.floor((p[STEPS] + 2) / 4 * 22); b[K.clamp(i, 0, 21)]++; }); return b; }), above = sets.map(function (s) { return s.filter(function (p) { return p[STEPS] > 0; }).length; });
    var most = Math.max.apply(null, bins[0].concat(bins[1]));
    return function (ctx, w, h, t) {
      ground(ctx, w, h); var px = small(w), right = Math.min(120, w * 0.24), x0 = 14, x1 = w - right, X = function (k) { return mix(x0, x1, k / STEPS); }, Y = function (v) { return mix(h - 30, 12, (v + 2) / 4); }, two = span(t, 9.4, 10.4);
      line(ctx, [[x0, h - 30], [x1, h - 30]], T.THIN, 1.2); text(ctx, 'today', x0, h - 10, { size: px, color: C.ink2 }); text(ctx, 'later', x1, h - 10, { size: px, align: 'right', color: C.ink2 });
      var show = function (s, upto, color, a) { if (upto < 1 || a <= 0) return; ctx.save(); ctx.globalAlpha = a; ctx.strokeStyle = color; ctx.lineWidth = 1; s.forEach(function (p) { ctx.beginPath(); for (var k = 0; k <= upto; k++) ctx[k ? 'lineTo' : 'moveTo'](X(k), Y(p[k])); ctx.stroke(); }); ctx.restore(); };
      show(sets[0], Math.floor(STEPS * part(t, 0.5, 4.8)), C.blueMark, mix(0.42, 0.1, two)); show(sets[1], Math.floor(STEPS * part(t, 9.9, 13)), C.redMark, 0.42);
      var tall = Y(-2) - Y(2), bar = function (b, a, color, n2) { if (a <= 0) return; b.forEach(function (v, i) { var y = Y(-2 + (i + 1) * 4 / 22); ctx.fillStyle = color; ctx.globalAlpha = a; ctx.fillRect(x1 + 8, y + 1, (right - 14) * v / most * n2, tall / 22 - 2); ctx.globalAlpha = 1; }); };
      bar(bins[0], 0.85 * (1 - 0.7 * two), C.blueMark, span(t, 4.9, 6)); bar(bins[1], 0.8, C.redMark, span(t, 12.8, 13.8));
      fade(ctx, span(t, 5.6, 6.4) * (1 - two), function () { T.tag(ctx, above[0] + ' of 100 end above', w - 4, 18, { align: 'right', size: px, color: C.blueMark }); }); fade(ctx, span(t, 13.2, 14), function () { T.tag(ctx, above[1] + ' of 100 end above', w - 4, 18, { align: 'right', size: px, color: C.redMark }); });
      K.dot(ctx, X(0), Y(0), 6.5, C.ink, '#fff', 2);
    };
  });

  // 8. Three variables, measured at one moment. The curvature of the log density is the same for everybody only in the last one
  T.film('lastvariable', 16, [[0, 'Three variables are measured once, for 240 people. Nothing in the table says which of them comes first.'], [3.8, 'For every person the curvature of the density is computed. In one variable it is the same for all, so nothing else depends on it.'], [8.2, 'This variable comes last. It is taken out, and the search begins again with the other two.'], [12, 'In the end the order is known, and it says which way the arrows may run.']], function () {
    var u = T.dice(3107), n = 240, s2 = 0.25, F = function (v) { return Math.sin(1.6 * v) + 0.3 * v; }, F1 = function (v) { return 1.6 * Math.cos(1.6 * v) + 0.3; }, F2 = function (v) { return -2.56 * Math.sin(1.6 * v); }, rows = [], i; for (i = 0; i < n; i++) { var a = T.bell(u), b = F(a) + 0.5 * T.bell(u), c = F(b) + 0.5 * T.bell(u), two = -1 / s2 - (F1(b) * F1(b) - (c - F(b)) * F2(b)) / s2; rows.push([-1 - (F1(a) * F1(a) - (b - F(a)) * F2(a)) / s2, two, -1 / s2, -1 / s2, (u() - 0.5)]); } // column 3: the second variable once the third is gone
    var low = 0, high = 0; rows.forEach(function (r) { low = Math.min(low, r[0], r[1]); high = Math.max(high, r[0], r[1]); }); low -= 1; high += 1;
    var WHERE = [1, 2, 0], NAMES = ['variable A', 'variable B', 'variable C']; // where each variable of the chain stands in the table: a in the middle, b on the right, c on the left
    return function (ctx, w, h, t) {
      ground(ctx, w, h); var px = small(w), y0 = 26, tall = h - 128, mid = function (v) { return w * (WHERE[v] + 0.5) / 3; }, Y = function (v) { return y0 + tall * (1 - (v - low) / (high - low)); }, up = span(t, 3.9, 5.4), out3 = span(t, 8.4, 9.4), again = span(t, 9.4, 10.8), end = span(t, 12, 13.4);
      [0, 1, 2].forEach(function (v) { var x = mid(v), gone = v === 2 ? out3 : 0, wide = w / 3 * 0.66, flatNow = v === 2 || (v === 1 && again > 0.98), color = flatNow && up > 0.98 ? C.redMark : C.blueMark; fade(ctx, 1 - 0.8 * gone, function () { T.box(ctx, x - w / 6 + 5, y0 - 18, w / 3 - 10, tall + 32, 10, '#f5f6fd'); rows.forEach(function (r) { var c = v === 1 ? mix(r[1], r[3], again) : r[v], y = mix(y0 + tall * 0.5, Y(c), up), xx = x + r[4] * wide; K.dot(ctx, xx, y, 2.3, color); }); }); text(ctx, NAMES[WHERE[v]], x, y0 + tall + 34, { size: px, weight: 620, align: 'center', color: C.ink }); });
      fade(ctx, span(t, 5.6, 6.4) * (1 - out3), function () { T.tag(ctx, 'the same for all', mid(2), Y(-4) - 20, { size: px, color: C.redMark, inside: w }); }); fade(ctx, span(t, 10.8, 11.4) * (1 - end), function () { T.tag(ctx, 'the same for all', mid(1), Y(-4) - 20, { size: px, color: C.redMark, inside: w }); });
      fade(ctx, end, function () { var y = h - 24, xs = [w * 0.17, w * 0.5, w * 0.83], order = [0, 1, 2]; order.forEach(function (v, i) { T.tag(ctx, NAMES[WHERE[v]], xs[i], y, { size: px, color: C.ink }); if (i < 2) { var gap = px * 3.6; T.arrow(ctx, xs[i] + gap + 4, y, xs[i + 1] - gap - 6, y, C.ink, 1.8); } }); });
    };
  });
})();
