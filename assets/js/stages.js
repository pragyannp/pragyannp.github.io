/* stages.js: the stages of a project, one at a time, the vertical slides (.down) and the flash cards (.cards), which work the same way.
   They slide to the left (or upwards) by themselves and whatever the visitor does; only Pause stops them. Each leaves 1.5 seconds after its picture
   has finished moving, unless the editor gives it a number of seconds. The circle, the names and the dots follow, and each can be clicked, like the arrows.
   A drawing is played once when its stage arrives, and is finished before it leaves. It moves only the lines that are already in the page (engine/minis.js),
   never the words, and always ends as the picture that was sent. */
(function () {
  'use strict';
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var part = function (t, a, b) { t = (t - a) / (b - a); return t < 0 ? 0 : t > 1 ? 1 : t; }, ease = function (t) { return t * t * (3 - 2 * t); }, mix = function (a, b, t) { return a + (b - a) * t; };
  var list = function (n, q) { return [].slice.call(n.querySelectorAll(q)); };
  var put = function (n, name, v) { if (v === null) n.removeAttribute(name); else if (n.getAttribute(name) !== String(v)) n.setAttribute(name, v); };
  var read = function (n) { return n.getAttribute('d').slice(1).split('L').map(function (p) { return p.split(/[ ,]/).map(Number); }); };
  var write = function (p) { return 'M' + p.map(function (q) { return q[0].toFixed(1) + ' ' + q[1].toFixed(1); }).join('L'); };

  // Thin lines arrive one by one, the first ones slowly, and the bold line is always the average of those that are there
  function crowd(svg, also) {
    var thin = list(svg, '.strand'), bold = svg.querySelector('.avg'), P = thin.map(read), full = Number(thin[0].getAttribute('opacity')), n = thin.length, T = 6.4;
    var due = thin.map(function (_, i) { return i ? T * Math.pow(i / (n - 1), 0.6) : -1; });
    return { len: T + 0.8, at: function (t) {
      var w = due.map(function (d, i) { var v = ease(part(t, d, d + 0.6)); put(thin[i], 'opacity', (v * full).toFixed(3)); return v; }), all = w.reduce(function (a, b) { return a + b; }, 0);
      var mean = P[0].map(function (q, k) { var y = 0; for (var i = 0; i < n; i++) if (w[i]) y += w[i] * P[i][k][1]; return [q[0], y / all]; });
      put(bold, 'd', write(mean)); if (also) also(mean);
    } };
  }

  // Bars that grow from the ground, one after the other
  function piles(svg, step, take) {
    var bar = list(svg, '.pile').map(function (n) { var d = n.getAttribute('d'), m = /V([\d.]+)H/.exec(d); return { n: n, d: d, at: m[0], top: Number(m[1]), low: Number(/ ([\d.]+)V/.exec(d)[1]) }; });
    return { len: 0.3 + step * (bar.length - 1) + take + 0.2, at: function (t) { bar.forEach(function (b, i) { var u = ease(part(t, 0.3 + step * i, 0.3 + step * i + take)); put(b.n, 'd', b.d.replace(b.at, 'V' + mix(b.low, b.top, u).toFixed(1) + 'H')); }); } };
  }
  // Dots that travel from one line to their places, and a range that opens around each
  function ranges(svg, from) {
    var dot = list(svg, '.mean').map(function (n) { return [n, Number(n.getAttribute('cx'))]; }), wide = list(svg, '.span').map(function (n) { return [n, read(n)]; });
    return { len: Math.max(5.2, 0.95 * dot.length + 1.4), at: function (t) { dot.forEach(function (d, i) { var at = 0.3 + 0.95 * i, u = ease(part(t, at, at + 0.9)), v = ease(part(t, at + 0.8, at + 1.5)), p = wide[i][1]; put(d[0], 'cx', mix(from, d[1], u).toFixed(1)); put(wide[i][0], 'visibility', v ? null : 'hidden'); put(wide[i][0], 'd', write([[mix(d[1], p[0][0], v), p[0][1]], [mix(d[1], p[1][0], v), p[1][1]]])); }); } };
  }

  // Arrows that find their circles one after the other, and a last shape that lights up at the end
  function flow(svg, home, due) {
    var arc = list(svg, '.arc').map(function (n) { return [n, read(n)]; }), gem = svg.querySelector('.gem'), full = 'translate(' + home.join(' ') + ') scale(1) translate(-' + home.join(' -') + ')', end = due[due.length - 1];
    return { len: end + 1.8, at: function (t) {
      arc.forEach(function (a, i) { var u = ease(part(t, due[i], due[i] + 0.95)), p = a[1]; put(a[0], 'visibility', u ? null : 'hidden'); put(a[0], 'd', write([p[0], [mix(p[0][0], p[1][0], u), mix(p[0][1], p[1][1], u)]])); });
      var g = part(t, end + 0.8, end + 1.6), s = 0.55 + 0.45 * ease(part(g, 0, 0.6)) + 0.22 * Math.sin(3.1416 * g); put(gem, 'transform', full.replace('scale(1)', 'scale(' + s.toFixed(3) + ')'));
    } };
  }

  var FILMS = {
    // One red line tries every road through the tree and stays on the best
    tree: function (svg) {
      var road = list(svg, '.road'), fork = 0.53, legs = [[4, 0, 1, 0.95], [4, 1, 0, 0.5], [3, 0, 1, 0.95], [3, 1, fork, 0.4], [2, fork, 1, 0.6], [2, 1, 0, 0.5], [1, 0, 1, 0.95], [1, 1, fork, 0.4], [0, fork, 1, 0.8]], rest = 0.22;
      return { len: legs.reduce(function (s, l) { return s + l[3] + rest; }, 0), at: function (t) {
        var i = 0; while (i < legs.length - 1 && t > legs[i][3] + rest) { t -= legs[i][3] + rest; i++; }
        var l = legs[i]; road.forEach(function (r, k) { put(r, 'visibility', k === l[0] ? null : 'hidden'); }); put(road[l[0]], 'stroke-dasharray', mix(l[1], l[2], ease(part(t, 0, l[3]))).toFixed(4) + ' 2');
      } };
    },
    choice: function (svg) { return crowd(svg); },
    // Taste first, dot by dot, because it is the problem; then the cost that solves it; then the effect
    dag: function (svg) {
      var a = list(svg, '.arrow').map(function (n) { var p = read(n), dots = n.hasAttribute('stroke-dasharray'); return { n: n, p: p, dots: dots && Math.ceil((Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]) - 1) / 10), head: n.getAttribute('marker-end') }; });
      var plan = [], t0 = 0.3; [a[2], a[3], a[0], a[1]].forEach(function (x) { var s = x.dots ? x.dots * 0.2 + 0.2 : 0.9; plan.push([x, t0, t0 + s]); t0 += s + 0.35; });
      return { len: t0 + 0.1, at: function (t) { plan.forEach(function (l) {
        var x = l[0], u = part(t, l[1], l[2]); put(x.n, 'visibility', u ? null : 'hidden');
        if (!x.dots) { u = ease(u); put(x.n, 'd', write([x.p[0], [mix(x.p[0][0], x.p[1][0], u), mix(x.p[0][1], x.p[1][1], u)]])); return; }
        var k = Math.floor(u * (x.dots + 1)); put(x.n, 'stroke-dasharray', '4 6 '.repeat(Math.min(k, x.dots)) + '0 999'); put(x.n, 'marker-end', k > x.dots ? x.head : 'none');
      }); } };
    },
    // The curve swings around the points until it fits, while its band narrows. Then more and more simulations fill ever finer bars.
    fit: function (box) {
      var curve = box.querySelector('.curve'), band = box.querySelector('.band'), bars = list(box, '.bars'), FLOOR = 122, HIGH = 94, BINS = [4, 8, 12, 16, 24, 32, 48]; // as drawn in minis.js
      var P = read(curve).map(function (q) { var p = (FLOOR - q[1]) / HIGH; return [q[0], Math.log(p / (1 - p))]; });
      var a = 41, u = function () { a = a * 48271 % 2147483647; return a / 2147483647; }, draws = []; while (draws.length < 3000) draws.push(0.5 + 0.15 * Math.sqrt(-2 * Math.log(u())) * Math.cos(6.2832 * u()));
      return { len: 8.6, at: function (t) {
        var fade = Math.exp(-1.15 * t), tilt = 1 - 0.95 * fade * Math.cos(3.4 * t), push = 1.25 * fade * Math.sin(3.4 * t + 0.9), z = 0.38 + 0.8 * fade;
        var line = function (more) { return P.map(function (q) { return [q[0], FLOOR - HIGH / (1 + Math.exp(-(q[1] * tilt + push + more)))]; }); };
        put(curve, 'd', write(line(0))); put(band, 'd', write(line(z).concat(line(-z).reverse())) + 'Z');
        var v = part(t, 2.4, 8), n = BINS[Math.min(BINS.length - 1, Math.floor(v * BINS.length))], many = v ? Math.round(14 * Math.pow(draws.length / 14, v)) : 0, h = new Array(n).fill(0), w = 246 / n, sure = ease(part(v, 0.86, 1)), d = ['', ''];
        for (var i = 0; i < many; i++) { var b = Math.floor(draws[i] * n); if (b >= 0 && b < n) h[b]++; }
        if (many) h.forEach(function (c, k) { var y = Math.min(98, mix(c / many * n * 0.376 * 86, 86 * Math.exp(-0.5 * Math.pow(((k + 0.5) / n - 0.5) / 0.15, 2)), sure)); if (y > 0.2) d[k < n / 4 ? 0 : 1] += 'M' + (8 + k * w).toFixed(1) + ' ' + FLOOR + 'v-' + y.toFixed(1) + 'h' + (w - 0.8).toFixed(1) + 'V' + FLOOR + 'z'; });
        bars.forEach(function (n, k) { put(n, 'd', d[k] || 'M0 0'); });
      } };
    },
    // The same as the choices, with the lowest point of the average marked
    loss: function (svg) {
      var low = svg.querySelector('.low'), drop = svg.querySelector('.drop');
      return crowd(svg, function (m) {
        var k = 1; m.forEach(function (q, i) { if (i && i < m.length - 1 && q[1] > m[k][1]) k = i; });
        var a = m[k - 1][1], b = m[k][1], c = m[k + 1][1], s = (a - c) / (2 * (a - 2 * b + c) || 1), x = (m[k][0] + s * (m[k + 1][0] - m[k][0])).toFixed(1), y = b.toFixed(1);
        put(low, 'cx', x); put(low, 'cy', y); put(drop, 'd', 'M' + x + ' ' + y + 'V242');
      });
    },

    // ---------- the delivery project ----------
    // The promise grows longer and draws its cost as it goes, then rolls back to where the cost is lowest
    promise: function (svg) {
      var line = svg.querySelector('.cost'), drop = svg.querySelector('.drop'), dot = svg.querySelector('circle'), P = read(line), n = P.length - 1, home = Number(dot.getAttribute('cx')), far = P[n][0];
      var high = function (x) { var i = 1; while (i < n && P[i][0] < x) i++; return mix(P[i - 1][1], P[i][1], part(x, P[i - 1][0], P[i][0])); };
      return { len: 5.6, at: function (t) {
        var u = ease(part(t, 0.2, 2.9)), r = Math.max(0, t - 3.1), x = r ? home + (far - home) * Math.exp(-1.5 * r) * Math.cos(3 * r) * (1 - part(r, 1.7, 2.5)) : mix(P[0][0], far, u), y = high(x);
        put(line, 'd', write(r ? P : P.filter(function (q) { return q[0] < x; }).concat([[x, y]]))); put(dot, 'cx', x.toFixed(1)); put(dot, 'cy', y.toFixed(1)); put(drop, 'd', 'M' + x.toFixed(1) + ' ' + y.toFixed(1) + 'V242');
      } };
    },
    // The walker comes from t to v, then tries every step it can take from there, and each arrow grows behind it
    turns: function (svg) {
      var tips = list(svg, '.head-of'), me = svg.querySelector('.walker'), legs = list(svg, '.leg').map(function (n, i) { var p = read(n), d = Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]); return { n: n, a: p[0], b: p[1], u: [(p[1][0] - p[0][0]) / d, (p[1][1] - p[0][1]) / d], len: d, tip: tips[i] }; }), GO = 0.95, REST = 0.2;
      return { len: 0.2 + legs.length * (GO + REST), at: function (t) { legs.forEach(function (l, i) {
        var u = part(t, 0.2 + i * (GO + REST), 0.2 + i * (GO + REST) + GO), way = -26 + ease(u) * (l.len + 64), s = Math.max(0, Math.min(l.len, way - 11)), q = [l.a[0] + l.u[0] * s, l.a[1] + l.u[1] * s]; // from the middle of one hub to the middle of the other
        put(l.n, 'visibility', s ? null : 'hidden'); put(l.tip, 'visibility', s ? null : 'hidden'); put(l.n, 'd', write([l.a, q])); put(l.tip, 'transform', 'translate(' + (q[0] - l.b[0]).toFixed(1) + ' ' + (q[1] - l.b[1]).toFixed(1) + ')');
        if (u && u < 1 || !i && !u) { put(me, 'cx', (l.a[0] + l.u[0] * way).toFixed(1)); put(me, 'cy', (l.a[1] + l.u[1] * way).toFixed(1)); }
      }); } };
    },
    // The look-alikes are found around both hubs, trucks run on the roads between them, and only then one runs on the road whose record is hidden
    hidden: function (svg) {
      var halo = list(svg, '.halo-of'), alike = list(svg, '.alike'), way = list(svg, '.way'), P = way.map(read), truck = list(svg, '.truck'), own = read(svg.querySelector('path:not(.way)')), full = [halo, alike].map(function (all) { return all.map(function (n) { return Number(n.getAttribute('r')); }); });
      var ride = function (n, p, u) { put(n, 'cx', mix(p[0][0], p[1][0], u).toFixed(1)); put(n, 'cy', mix(p[0][1], p[1][1], u).toFixed(1)); put(n, 'visibility', u ? null : 'hidden'); };
      return { len: 5.9, at: function (t) {
        halo.forEach(function (n, i) { put(n, 'r', (full[0][i] * ease(part(t, 0.2, 1.2))).toFixed(1)); });
        alike.forEach(function (n, i) { var u = part(t, 0.8 + 0.2 * (i % 3), 1.3 + 0.2 * (i % 3)); put(n, 'r', (full[1][i] * (ease(u) + 0.5 * Math.sin(3.1416 * u))).toFixed(1)); });
        way.forEach(function (n, i) { var u = ease(part(t, 1.7 + 0.5 * i, 3 + 0.5 * i)), p = P[i]; put(n, 'd', write([p[0], [mix(p[0][0], p[1][0], u), mix(p[0][1], p[1][1], u)]])); ride(truck[i], p, u); });
        ride(truck[3], own, ease(part(t, 4.2, 5.7)));
      } };
    },
    // Every hub begins somewhere and moves to the place it learns. Then the close ones are joined, the closest with the thickest line
    space: function (svg) {
      var a = 17, u = function () { a = a * 48271 % 2147483647; return a / 2147483647; }, close = svg.querySelector('.close'), size = [Number(close.getAttribute('rx')), Number(close.getAttribute('ry'))], way = list(svg, '.way'), P = way.map(read), dots = list(svg, '.spot').map(function (n) { return { n: n, to: [Number(n.getAttribute('cx')), Number(n.getAttribute('cy')), Number(n.getAttribute('r'))], from: [16 + 388 * u(), 18 + 244 * u(), 4], at: 0.3 + 0.9 * u() }; });
      return { len: 5.4, at: function (t) {
        dots.forEach(function (d) { var v = ease(part(t, d.at, d.at + 1.9)); ['cx', 'cy', 'r'].forEach(function (k, i) { put(d.n, k, mix(d.from[i], d.to[i], v).toFixed(1)); }); });
        var g = ease(part(t, 2.9, 3.7)); put(close, 'rx', (size[0] * g).toFixed(1)); put(close, 'ry', (size[1] * g).toFixed(1));
        way.forEach(function (n, i) { var at = 3.4 + 1.3 * i / way.length, v = ease(part(t, at, at + 0.6)), p = P[i]; put(n, 'visibility', v ? null : 'hidden'); put(n, 'd', write([p[0], [mix(p[0][0], p[1][0], v), mix(p[0][1], p[1][1], v)]])); });
      } };
    },
    // One truck after the other. The simulated line leaves the real one and rings the alarm where it crosses the limit
    alarm: function (svg) {
      var real = svg.querySelector('.real'), twice = svg.querySelector('.twice'), dot = svg.querySelector('circle'), A = read(real), B = read(twice), hit = Number(dot.getAttribute('cx')), R = Number(dot.getAttribute('r')), x0 = A[0][0], x1 = A[A.length - 1][0];
      var upto = function (P, x) { var i = 1; while (i < P.length && P[i][0] <= x) i++; if (i >= P.length) return P; var v = part(x, P[i - 1][0], P[i][0]); return P.slice(0, i).concat([[mix(P[i - 1][0], P[i][0], v), mix(P[i - 1][1], P[i][1], v)]]); };
      var RUN = 5, when = 0.2 + RUN * part(hit, x0, x1);
      return { len: RUN + 0.4, at: function (t) {
        var x = mix(x0, x1, part(t, 0.2, 0.2 + RUN)), u = part(t, when, when + 0.7); put(real, 'd', write(upto(A, x))); put(twice, 'visibility', x > B[0][0] ? null : 'hidden'); put(twice, 'd', write(upto(B, x)));
        put(dot, 'r', (R * (ease(part(u, 0, 0.4)) + 0.9 * Math.sin(3.1416 * u))).toFixed(1));
      } };
    },

    // ---------- the film recommendations ----------
    // The curve is drawn film by film, and the dot returns to the few films that carry half of the ratings
    crowded: function (svg) {
      var line = svg.querySelector('.curve'), dot = svg.querySelector('circle'), P = read(line), n = P.length - 1, home = [Number(dot.getAttribute('cx')), Number(dot.getAttribute('cy'))];
      var upto = function (x) { var i = 1; while (i < n && P[i][0] < x) i++; var v = part(x, P[i - 1][0], P[i][0]); return P.slice(0, i).concat([[mix(P[i - 1][0], P[i][0], v), mix(P[i - 1][1], P[i][1], v)]]); };
      return { len: 5.2, at: function (t) {
        var u = part(t, 0.2, 2.8), q = upto(mix(P[0][0], P[n][0], u * u)), back = ease(part(t, 3.1, 4.9)), e = back ? upto(mix(P[n][0], home[0], back)) : q, m = e[e.length - 1];
        put(line, 'd', write(q)); put(dot, 'cx', m[0].toFixed(1)); put(dot, 'cy', m[1].toFixed(1));
      } };
    },
    // Every member begins somewhere and moves to the position the encoder gives them. Then the segments show
    bells: function (svg) {
      var a = 23, u = function () { a = a * 48271 % 2147483647; return a / 2147483647; }, bell = list(svg, '.bell').map(function (n) { return [n, Number(n.getAttribute('rx')), Number(n.getAttribute('ry'))]; });
      var dots = list(svg, '.spot').map(function (n) { return { n: n, to: [Number(n.getAttribute('cx')), Number(n.getAttribute('cy'))], from: [16 + 388 * u(), 16 + 248 * u()], at: 0.4 + 1.1 * u() }; });
      return { len: 5, at: function (t) {
        dots.forEach(function (d) { var v = ease(part(t, d.at, d.at + 2.2)); put(d.n, 'cx', mix(d.from[0], d.to[0], v).toFixed(1)); put(d.n, 'cy', mix(d.from[1], d.to[1], v).toFixed(1)); });
        bell.forEach(function (b, i) { var v = ease(part(t, 2.7 + 0.15 * i, 3.5 + 0.15 * i)); put(b[0], 'rx', (b[1] * v).toFixed(1)); put(b[0], 'ry', (b[2] * v).toFixed(1)); });
      } };
    },
    // Film B comes as close to film A as chance explains, leaves its outline there, and then comes closer
    pair: function (svg) {
      var real = svg.querySelector('.real'), chance = svg.querySelector('.chance'), end = Number(real.getAttribute('cx')), mid = Number(chance.getAttribute('cx'));
      return { len: 5, at: function (t) {
        var one = ease(part(t, 0.3, 1.9)), two = ease(part(t, 2.7, 4.5)); put(real, 'cx', (two ? mix(mid, end, two) : mix(mid + 34, mid, one)).toFixed(1)); put(chance, 'visibility', t > 2 ? null : 'hidden');
      } };
    },
    // The ratings are there first. ALS then goes through the members and the films in turns, and every missing dot settles at its size
    fill: function (svg) {
      var miss = list(svg, '.miss').map(function (n) { return { n: n, r: Number(n.getAttribute('r')), x: Number(n.getAttribute('cx')), y: Number(n.getAttribute('cy')) }; }), have = list(svg, '.have').map(function (n) { return [n, Number(n.getAttribute('r')), Number(n.getAttribute('cx'))]; });
      return { len: 5.6, at: function (t) {
        have.forEach(function (h) { var at = 0.1 + h[2] / 700; put(h[0], 'r', (h[1] * ease(part(t, at, at + 0.5))).toFixed(1)); });
        miss.forEach(function (m) {
          var row = 1.2 + (m.y - 48) / 185 * 1.1, column = 2.7 + (m.x - 52) / 333 * 1.1, last = 4.2 + (m.y - 48) / 185 * 0.8, a = ease(part(t, row, row + 0.35)), b = ease(part(t, column, column + 0.35)), c = ease(part(t, last, last + 0.4));
          put(m.n, 'r', mix(mix(0, 5, a), mix(mix(5, m.r, 0.6), m.r, c), b).toFixed(1));
        });
      } };
    },
    // Month by month. The model left alone falls to the alarm, and the one that has learnt again joins in
    fresh: function (svg) { return FILMS.alarm(svg); },

    // ---------- the insurance project ----------
    // The piles grow one after the other, from the ground up
    dearpast: function (svg) { return piles(svg, 0.85, 1.1); },
    // One arrow after the other finds its circle, and at the end the value lights up
    influence: function (svg) { return flow(svg, [384, 146], [0.3, 0.6, 0.9, 1.5, 1.8, 1.8, 2.4, 2.8, 2.9]); },
    // Each estimate comes in from today's line, and its range opens around it
    adds: function (svg) { return ranges(svg, 36); },
    years: function (svg) {
      var mark = svg.querySelector('.mark'), m = read(mark), p = piles(svg, 0.05, 0.8); return { len: 5.4, at: function (t) { p.at(t); var u = ease(part(t, 4.2, 5.2)); put(mark, 'visibility', u ? null : 'hidden'); put(mark, 'd', write([m[1], [m[0][0], mix(m[1][1], m[0][1], u)]].reverse())); } };
    },
    watched: function (svg) { return ranges(svg, 220); },

    // ---------- the credit project ----------
    classes: function (svg) { return piles(svg, 0.3, 0.9); },
    chain: function (svg) { return flow(svg, [384, 158], [0.3, 0.5, 0.7, 1.4, 1.6, 1.8, 1.4, 2.2, 2.9, 3.1]); },
    forget: function (svg) { return ranges(svg, 210); },
    badyears: function (svg) { return FILMS.years(svg); },
    older: function (svg) { return FILMS.alarm(svg); },

    // ---------- the EV charging project ----------
    gridclock: function (svg) { return piles(svg, 0.12, 0.7); },
    threeagents: function (svg) { return flow(svg, [385, 62], [0.3, 1.8, 2.7, 3.6, 4.4]); },
    putoff: function (svg) { return piles(svg, 0.7, 0.9); },
    otherdrivers: function (svg) { return ranges(svg, 60); },
    switchback: function (svg) { return piles(svg, 0.075, 0.4); },


    // ---------- the marketing mix project ----------
    // Both lines start at today's price and open like a pair of scissors
    twobeliefs: function (svg) { var L = [svg.querySelector('.real'), svg.querySelector('.twice')].map(function (n) { var p = read(n); return [n, p, p[(p.length - 1) / 2]]; }); return { len: 4.2, at: function (t) { L.forEach(function (l, i) { var u = Math.max(0.001, ease(part(t, 0.3 + 1.6 * i, 2 + 1.6 * i))), h = (l[1].length - 1) / 2, q = l[1].filter(function (_, k) { return Math.abs(k - h) <= u * h + 1e-6; }); put(l[0], 'visibility', q.length > 1 ? null : 'hidden'); put(l[0], 'd', write(q.length > 1 ? q : l[1])); }); } }; },
    coinandprice: function (svg) { return flow(svg, [84, 246], [0.3, 0.7, 1.7, 2.9]); },
    dealtstores: function (svg) { return FILMS.years(svg); },
    marginrace: function (svg) { return piles(svg, 0.65, 0.9); },
    // Every discount leaves its place of today and draws its way behind it
    movedbudget: function (svg) { var span = list(svg, '.span'), P = span.map(read); return { len: 0.4 + 0.55 * P.length + 1.1, at: function (t) { list(svg, '.mean').forEach(function (n, i) { var u = ease(part(t, 0.3 + 0.55 * i, 1.3 + 0.55 * i)), x = mix(P[i][0][0], P[i][1][0], u); put(n, 'cx', x.toFixed(1)); put(n, 'visibility', u ? null : 'hidden'); put(span[i], 'visibility', u ? null : 'hidden'); put(span[i], 'd', write([P[i][0], [x, P[i][1][1]]])); }); } }; },

    // ---------- the causal ledger: violence and health ----------
    twogaps: function (svg) { return piles(svg, 0.9, 0.9); },
    lifeorder: function (svg) { return flow(svg, [84, 234], [0.3, 1.2, 2.3, 3.4]); },
    threeplacebos: function (svg) { return FILMS.movedbudget(svg); },
    askedagain: function (svg) { return ranges(svg, 170); },
    threealarms: function (svg) { return FILMS.movedbudget(svg); },

    // ---------- the art valuation project ----------
    saidyes: function (svg) { return piles(svg, 0.7, 0.9); },
    samepurse: function (svg) { return flow(svg, [384, 138], [0.3, 0.7, 1.1, 2.0, 3.0]); },
    rupeeknown: function (svg) { return ranges(svg, 210); },
    possible: function (svg) { return crowd(svg); },
    soldalarm: function (svg) { return ranges(svg, 210); },

    // ---------- the emotion project ----------
    threesaid: function (svg) { return flow(svg, [384, 138], [0.3, 0.6, 0.9, 1.8, 2.1, 2.4]); },
    oldfriends: function (svg) { return piles(svg, 1.1, 1.1); },
    threeknow: function (svg) { return piles(svg, 0.7, 0.9); },
    cornersfound: function (svg) { return ranges(svg, 190); },
    // Three dots leave their places and meet in one
    onetable: function (svg) { var d = list(svg, '.mean').map(function (n) { return [n, Number(n.getAttribute('cx')), Number(n.getAttribute('cy'))]; }), arc = list(svg, '.arc').map(function (n) { return [n, read(n)]; }), gem = svg.querySelector('.gem'); return { len: 4.6, at: function (t) { d.forEach(function (x, i) { put(x[0], 'r', (9 * ease(part(t, 0.3 + 0.6 * i, 0.9 + 0.6 * i))).toFixed(2)); }); arc.forEach(function (x, i) { var u = ease(part(t, 2.2, 3.5)), p = x[1]; put(x[0], 'visibility', u ? null : 'hidden'); put(x[0], 'd', write([p[0], [mix(p[0][0], p[1][0], u), mix(p[0][1], p[1][1], u)]])); }); put(gem, 'r', (13 * ease(part(t, 3.4, 4.1))).toFixed(2)); } }; },

    // ---------- the customer project ----------
    tenths: function (svg) { return piles(svg, 0.3, 0.8); },
    twoasked: function (svg) { return flow(svg, [384, 138], [0.3, 0.8, 0.8, 1.6, 1.6, 2.4]); },
    whobought: function (svg) { return ranges(svg, 40); },
    ladder: function (svg) { return ranges(svg, 156); },
    narrowdoor: function (svg) { return FILMS.alarm(svg); },

    // ---------- the six ideas on the home page (the numbers are those of engine/minis.js) ----------
    // Somebody tries what the money allows, too little of one thing and then too much, and stays where happiness is highest
    one: function (svg) {
      var best = svg.querySelector('.best'), dot = svg.querySelector('circle'), X = function (v) { return 40 + v * 34; }, Y = function (v) { return 218 - v * 20.5; };
      return { len: 3, at: function (t) {
        var x = t < 1.65 ? mix(1.1, 6.7, ease(part(t, 0.15, 1.5))) : mix(6.7, 4.5, ease(part(t, 1.65, 2.8))), p = [], a, i;
        for (i = 0; i < 70; i++) { a = 0.9 + i * 0.145; if (Y(x * (9 - x) / a) > 14 && X(a) < 404) p.push([X(a), Y(x * (9 - x) / a)]); }
        put(best, 'd', write(p)); put(dot, 'cx', X(x).toFixed(1)); put(dot, 'cy', Y(9 - x).toFixed(1));
      } };
    },
    // The belief begins as wide as before. Four tests come in, and each makes it narrower and moves it to the truth
    doubt: function (svg) {
      var line = svg.querySelector('.belief'), under = svg.querySelector('.under');
      return { len: 3, at: function (t) {
        var u = 0, i, p = []; for (i = 0; i < 4; i++) u += ease(part(t, 0.3 + 0.62 * i, 0.8 + 0.62 * i)) / 4;
        var sure = mix(25, 177.8, u), m = (11 + (sure - 25) * 0.6727) / sure, high = mix(84, 160, u); for (i = 0; i <= 100; i++) p.push([30 + 3.66 * i, 214 - high * Math.exp(-0.5 * sure * (i / 100 - m) * (i / 100 - m))]);
        put(line, 'd', write(p)); put(under, 'd', write(p) + 'L396 214L30 214Z');
      } };
    },
    // Both keep the fee. Red earns more by a cut, then blue answers with a cut too, and nobody wants to leave that place
    table: function (svg) {
      var mark = svg.querySelector('.mark'); return { len: 2.9, at: function (t) { put(mark, 'transform', 'translate(' + (-112 * (1 - ease(part(t, 0.7, 1.25)))).toFixed(1) + ' ' + (-78 * (1 - ease(part(t, 1.9, 2.45)))).toFixed(1) + ')'); } };
    },
    // Everybody begins with a choice of their own and then looks at the neighbours, until the crowd has settled
    crowd: function (svg) {
      var dots = list(svg, 'path'), w = 34, h = 18, a = 8, u = function () { a = a * 48271 % 2147483647; return a / 2147483647; }, g = [], shots = [], n = 32, i, k, x, y, m, last = -1;
      var keep = function () { shots.push([1, 0].map(function (v) { return g.map(function (b, j) { return b === v ? 'M' + (36 + j % w * 10.8).toFixed(1) + ' ' + (24 + Math.floor(j / w) * 10.8).toFixed(1) + 'h0' : ''; }).join(''); })); };
      for (i = 0; i < w * h; i++) g.push(u() < 0.5 ? 1 : 0); keep();
      for (k = 0; k < 26000; k++) { i = Math.floor(u() * w * h); x = i % w; y = (i - x) / w; m = g[y * w + (x + 1) % w] + g[y * w + (x + w - 1) % w] + g[(y + 1) % h * w + x] + g[(y + h - 1) % h * w + x]; g[i] = u() < 1 / (1 + Math.exp(-2.3 * (m - 2))) ? 1 : 0; if (k + 1 >= 26000 * Math.pow(shots.length / n, 2)) keep(); }
      return { len: 3.1, at: function (t) { var f = Math.min(shots.length - 1, Math.round(n * part(t, 0.35, 3))); if (f !== last) { last = f; dots.forEach(function (d, j) { put(d, 'd', shots[f][j]); }); } } };
    },
    // Each period steps out of the one before it, moves on and changes its shape
    moves: function (svg) {
      var P = list(svg, 'path'), rows = [[0.26, 0.07, 92], [0.3, 0.075, 122], [0.4, 0.1, 152], [0.56, 0.1, 182], [0.7, 0.08, 212]];
      return { len: 3.1, at: function (t) { rows.forEach(function (r, i) {
        if (!i) return; var u = ease(part(t, 0.3 + 0.66 * (i - 1), 0.3 + 0.66 * i)), q = [0, 1, 2].map(function (k) { return mix(rows[i - 1][k], r[k], u); }), p = [], j; for (j = 0; j <= 80; j++) p.push([30 + 4.575 * j, q[2] - 66 * Math.exp(-0.5 * Math.pow((j / 80 - q[0]) / q[1], 2))]);
        put(P[2 * i], 'visibility', u ? null : 'hidden'); put(P[2 * i + 1], 'visibility', u ? null : 'hidden'); put(P[2 * i], 'd', write(p) + 'L396 ' + q[2].toFixed(1) + 'L30 ' + q[2].toFixed(1) + 'Z'); put(P[2 * i + 1], 'd', write(p));
      }); } };
    },
    // The errors add up day by day. The red field grows from the day of the change until the alarm
    watch: function (svg) {
      var sum = svg.querySelector('.sum'), late = svg.querySelector('.late'), dot = svg.querySelector('circle'), P = read(sum), n = P.length - 1, box = /M([\d.]+) ([\d.]+)H/.exec(late.getAttribute('d')), x0 = Number(box[1]), R = Number(dot.getAttribute('r'));
      return { len: 3, at: function (t) {
        var x = mix(P[0][0], P[n][0], part(t, 0.2, 2.4)), i = 1, v, u = part(t, 2.4, 2.95); while (i < n && P[i][0] <= x) i++; v = part(x, P[i - 1][0], P[i][0]);
        put(sum, 'd', write(P.slice(0, i).concat([[x, mix(P[i - 1][1], P[i][1], v)]]))); put(late, 'visibility', x > x0 ? null : 'hidden'); put(late, 'd', 'M' + x0 + ' ' + box[2] + 'H' + x.toFixed(1) + 'V208H' + x0 + 'Z');
        put(dot, 'r', (R * (ease(part(u, 0, 0.4)) + 0.9 * Math.sin(3.1416 * u))).toFixed(1));
      } };
    }
  };
  var MOVED = ['d', 'opacity', 'visibility', 'stroke-dasharray', 'marker-end', 'cx', 'cy', 'r', 'rx', 'ry', 'transform'], AFTER = 1.5, STILL = 8; // seconds: from the end of the picture to the next stage, and on a stage without one

  list(document, '.show').forEach(function (show) {
    var down = show.classList.contains('down'), cards = show.classList.contains('cards'), up = down || cards, axis = up ? 'translateY(' : 'translateX(', key = down ? 'slide' : cards ? 'card' : 'stage'; // a page can have all three
    // The text beside the cards is as wide as the longest line of its heading
    var head = cards && show.parentNode.querySelector('.idea-head'), title = head && head.querySelector('h2, h1');
    if (title && window.ResizeObserver) new ResizeObserver(function () { var r = document.createRange(); r.selectNodeContents(title); head.style.setProperty('--head', Math.ceil(r.getBoundingClientRect().width) + 'px'); }).observe(title);
    var box = show.querySelector('.stages'), button = show.querySelector('.redo'), bar = show.querySelector('.nums'), now = 0, on = !calm, secs = 0, spent = 0, rest = 0, seen = false, from = null, film = null, loop = 0, steps = 0, last = 0, drawn = 0, arc = null, told = '';

    // ---------- the drawing ----------
    var finish = function () { if (film && film.end) film.end(); if (film) film.was.forEach(function (w) { MOVED.forEach(function (a, i) { put(w[0], a, w[1][i]); }); }); film = null; };
    var play = function (stage, wait) {
      finish(); var node = stage.querySelector('[data-play]'), make = node && (FILMS[node.dataset.play] || (window.PNP_FILMS || {})[node.dataset.play]); if (calm || !make) return;
      var was = list(node, 'path, circle, ellipse').map(function (n) { return [n, MOVED.map(function (a) { return n.getAttribute(a); })]; });
      try { film = make(node); film.was = was; film.t = -wait; if (!secs) secs = wait + film.len + AFTER; film.rate = on ? Math.max(1, film.len / Math.max(1, secs - wait - 1.2)) : 1; film.at(0); } catch (e) { film = { was: was }; finish(); } // a drawing this file doesn't know stays still
    };

    // How long a stage without a film stays: until its last bar or dot has arrived (stages.css), and a moment more
    var own = function () { return Number((box.querySelector('.stage.on') || box).dataset.seconds) || 0; }; // the time set in the editor; 0 lets the picture decide
    var measure = function () {
      var s = box.querySelector('.stage.on'), end = 0; if (s && s.getAnimations) s.getAnimations({ subtree: true }).forEach(function (a) { var e = a.animationName ? a.effect.getComputedTiming().endTime : 0; if (e > end && e < Infinity) end = e; });
      return end ? end / 1000 + AFTER : STILL;
    };

    // ---------- the stages ----------
    var mark = function () {
      list(show, '[data-to]').forEach(function (n) { var me = Number(n.dataset.to) === now; n.classList.toggle('on', me); if (n.closest('ol, .nums')) put(n, 'aria-current', me ? 'step' : null); });
      if (down) bar.className = 'nums ' + (/on-\w+/.exec(list(box, '.stage')[now].className) || [''])[0]; // the bar takes the colour of its slide
      list(show, '.arc.run').forEach(function (n, i) { n.style.strokeDashoffset = ''; if (i === now) arc = n; });
    };
    var tall = function () { var s = box.querySelector('.stage.on'); if (s) box.style.setProperty('--tall', s.offsetHeight + 'px'); };
    // way: 1 to the left, -1 to the right, 0 without moving
    var turn = function (i, way) {
      var all = list(box, '.stage'), out = box.querySelector('.stage.on'), into = all[(i + all.length) % all.length]; if (!into) return;
      now = all.indexOf(into); spent = 0; from = null; mark();
      if (into !== out) {
        list(box, '.stage').forEach(function (s) { if (s.getAnimations) s.getAnimations().forEach(function (a) { a.cancel(); }); s.classList.remove('off', 'on'); }); into.classList.add('on'); tall();
        if (way && !calm && into.animate && out) {
          var how = { duration: 850, easing: 'cubic-bezier(.65, 0, .2, 1)' }; out.classList.add('off');
          out.animate([{ transform: 'none' }, { transform: axis + -way * (down ? 100 : 104) + '%)' }], how).onfinish = function () { out.classList.remove('off'); };
          into.animate([{ transform: axis + way * (down ? 100 : 104) + '%)' }, { transform: 'none' }], how);
        }
        try { var place = {}; place[key] = now; history.replaceState(Object.assign({}, history.state, place), ''); } catch (e) { /* not allowed here */ } // the way back leads to this stage
      }
      secs = own(); play(into, way ? 0.75 : 0.3); hurry();
    };
    var choose = function (i, way) { // by hand
      rest = 0; turn(i, way || (i < now ? -1 : 1));
      var top = box.getBoundingClientRect().top; if (top < -0.3 * window.innerHeight || top > 0.75 * window.innerHeight) window.scrollBy({ top: top - 16, behavior: calm ? 'auto' : 'smooth' });
    };

    // ---------- the clock: it runs while the stage is in sight, whatever the visitor does ----------
    var tick = function (t) {
      loop = 0; var dt = Math.min(0.25, Math.max(0, t - last) / 1000); last = t;
      if (film) { film.t += film.t < 0 ? dt : dt * film.rate; if (film.t >= film.len) finish(); else if (film.t > 0 && t - drawn > 12) { drawn = t; film.at(film.t); } } // a fast screen need not draw every time
      if (on && !secs) secs = measure();
      if (on && performance.now() >= rest) { spent += dt / secs; if (spent >= 1) turn(now + 1, 1); else if (arc) arc.style.strokeDashoffset = (1 - spent).toFixed(2); }
      wake();
    };
    var hurry = function () { loop = 0; wake(); }; // a step that was already planned no longer counts
    var wake = function () {
      var say = [on, seen].join(); // only a change is written into the page
      if (say !== told) { told = say; show.classList.toggle('going', on && seen); put(box, 'aria-live', on ? 'off' : 'polite'); }
      if (loop || !seen || !(film || on)) return;
      var me = loop = ++steps, step = function (t) { if (me === loop) tick(t); };
      if (film) requestAnimationFrame(step); else setTimeout(function () { requestAnimationFrame(step); }, 90); // unhurried when only the clock runs
    };

    show.addEventListener('click', function (e) {
      var n = e.target.closest('[data-to]'), step = e.target.closest('[data-step]');
      if (e.target.closest('.redo')) { on = !on; button.textContent = on ? 'Pause' : 'Play'; if (on) { rest = spent = 0; secs = own(); play(box.querySelector('.stage.on'), 0); } else finish(); hurry(); }
      else if (step) choose(now + Number(step.dataset.step), Number(step.dataset.step));
      else if (n && !e.ctrlKey && !e.metaKey && !e.shiftKey) { e.preventDefault(); choose(Number(n.dataset.to)); }
    });
    bar.addEventListener('keydown', function (e) { var d = e.key === 'ArrowRight' || up && e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || up && e.key === 'ArrowUp' ? -1 : 0; if (!d) return; e.preventDefault(); choose(now + d, d); var b = bar.querySelector('.on'); if (b) b.focus(); });
    // a finger that sweeps sideways turns the stage, unless it moves a wide equation
    box.addEventListener('touchstart', function (e) { var q = e.target.closest('.eq'); from = e.touches.length === 1 && !(q && q.scrollWidth > q.clientWidth + 2) ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, { passive: true });
    box.addEventListener('touchend', function (e) { if (!from) return; var x = e.changedTouches[0].clientX - from[0], y = e.changedTouches[0].clientY - from[1]; from = null; if (Math.abs(x) > 48 && Math.abs(x) > 1.6 * Math.abs(y)) choose(now + (x < 0 ? 1 : -1), x < 0 ? 1 : -1); }, { passive: true });
    show.addEventListener('hold', function (e) { rest = performance.now() + e.detail * 1000; wake(); }); // asked for by the editor while a stage is being written
    window.addEventListener('beforeprint', finish);
    if (window.ResizeObserver) { var size = new ResizeObserver(tall); list(box, '.stage').forEach(function (s) { size.observe(s); }); }

    button.hidden = false; button.textContent = on ? 'Pause' : 'Play';
    var hash = function () { var s = /^#(stage|slide|card)-\d+$/.test(location.hash) && box.querySelector(location.hash); return s ? list(box, '.stage').indexOf(s) : -1; };
    window.addEventListener('hashchange', function () { if (hash() >= 0) choose(hash()); });
    turn(hash() >= 0 ? hash() : (history.state && history.state[key]) || 0, 0);
    // In sight means: some of the stage is between a fifth and seven tenths of the way down the screen. The browser says when, so until then nothing runs at all.
    // On a phone the stages differ in height, so there it stops once the next section fills more than a third of the screen, which would jump
    var phone = window.matchMedia('(max-width: 680px)'), eye = null, watch = function () {
      if (eye) eye.disconnect();
      eye = new IntersectionObserver(function (all) {
        var was = seen; seen = all[all.length - 1].isIntersecting; if (seen && !was && on && !own()) { secs = spent = 0; play(box.querySelector('.stage.on'), 0.3); } // its picture begins when it is seen, and so does its time
        wake();
      }, { rootMargin: (phone.matches ? -65 : -20) + '% 0px -30% 0px' }); eye.observe(box);
    };
    if (window.IntersectionObserver) { watch(); if (phone.addEventListener) phone.addEventListener('change', watch); } else { seen = true; wake(); }
  });
})();
