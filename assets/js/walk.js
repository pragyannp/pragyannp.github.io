/* walk.js: Node2Vec's walker, and the two places a hub can have: on the map of India, and in the space Node2Vec learnt.
   The first vertical slide and the delivery figure (delivery.js) both use it. The walk is drawn afresh in the browser by
   the rule of the project's cpp/node2vec.cpp. The learnt places come from the project itself (delivery-data.js). */
(function () {
  'use strict';
  var D = window.PNP_DELIVERY, K = window.PNP_K, P = window.PNP; if (!D || !K) return;
  var N = D.hubs.length / 3, C = P.C, COLOR = [C.blueMark, C.redMark, C.greenMark, '#b98a1f', C.greyMark], NAMES = ['North', 'South', 'East', 'West'], near = [], kept = {};
  for (var i = 0; i < D.roads.length; i += 3) { var a = D.roads[i], b = D.roads[i + 1]; if (a !== b) { (near[a] = near[a] || {})[b] = 1; (near[b] = near[b] || {})[a] = 1; } }
  var list = near.map(function (o) { return Object.keys(o).map(Number); }), region = function (i) { return Number(D.region[i]); };
  var W = {
    color: function (i) { return COLOR[region(i)]; }, on: function (i) { return D.flat[2 * i] >= 0; }, alike: function (i, n) { return D.alike.slice(6 * i, 6 * i + (n || 6)); },
    dice: function (s) { return function () { s = (s + 0x6D2B79F5) | 0; var t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; },
    /* One walk of the second order. Going back to the last hub weighs 1/p, a hub that the last one also has a road to weighs 1, any other 1/q. */
    walk: function (from, steps, p, q, dice) {
      var way = [from], last = -1, now = from;
      for (var s = 0; s < steps && list[now]; s++) {
        var sum = 0, all = list[now].map(function (x) { return sum += last < 0 ? 1 : x === last ? 1 / p : near[last][x] ? 1 : 1 / q; }), u = dice() * sum, k = 0;
        while (k < all.length - 1 && all[k] < u) k++;
        last = now; now = list[now][k]; way.push(now);
      }
      return way;
    },
    // where every hub stands in a box of w by h, on the map and in the learnt space; null for the few that have no such place
    map: function (w, h) { var k = Math.cos(22 * Math.PI / 180), s = Math.min(w / (29.3 * k), h / 25.4), dx = (w - 29.3 * k * s) / 2, dy = (h - 25.4 * s) / 2; return each(function (i) { return D.hubs[3 * i] > 0 ? [dx + (D.hubs[3 * i] / 100 - 68.1) * k * s, dy + (33.3 - D.hubs[3 * i + 1] / 100) * s] : null; }); },
    space: function (w, h) { var x1 = 0, y1 = 0; D.flat.forEach(function (v, i) { if (i % 2) y1 = Math.max(y1, v); else x1 = Math.max(x1, v); }); var m = 12, s = Math.min((w - 2 * m) / x1, (h - 2 * m) / y1), dx = (w - x1 * s) / 2, dy = (h - y1 * s) / 2; return each(function (i) { return W.on(i) ? [dx + D.flat[2 * i] * s, h - dy - D.flat[2 * i + 1] * s] : null; }); },
    // the names of the regions, each in the middle of its own hubs
    names: function (ctx, at, alpha, size) {
      ctx.save(); ctx.globalAlpha = alpha; ctx.font = K.font(size || 17, 700); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = C.ink;
      var mid = function (v) { return v.sort(function (a, b) { return a - b; })[v.length >> 1]; }, w = 32, h = 13, taken = [], key = at.length && [at[0] && at[0][0], ctx.canvas.width, size].join(); if (kept[key]) { kept[key].forEach(function (q, r) { ctx.fillText(NAMES[r], q[0], q[1]); }); ctx.restore(); return; }
      NAMES.forEach(function (t, r) { // as near as possible to the middle, where it covers no hub
        var x = [], y = []; at.forEach(function (p, i) { if (p && region(i) === r) { x.push(p[0]); y.push(p[1]); } }); var X = mid(x), Y = mid(y), best = [X, Y], cost = Infinity;
        for (var dx = -120; dx <= 120; dx += 12) for (var dy = -96; dy <= 96; dy += 12) { var u = X + dx, v = Y + dy, hit = 0; if (taken.some(function (q) { return Math.abs(q[0] - u) < 80 && Math.abs(q[1] - v) < 34; })) continue; at.forEach(function (p) { if (p && Math.abs(p[0] - u) < w && Math.abs(p[1] - v) < h) hit++; }); var c = hit * 60 + Math.sqrt(dx * dx + dy * dy); if (c < cost) { cost = c; best = [u, v]; } }
        taken.push(best); ctx.fillText(t, best[0], best[1]);
      }); kept[key] = taken; ctx.restore();
    },
    size: function (i) { return 1.7 + Math.sqrt(D.hubs[3 * i + 2]) * 0.16; }
  };
  function each(f) { var out = []; for (var i = 0; i < N; i++) out.push(f(i)); return out; }
  window.PNP_WALK = W;

  // ---------- the film: the walker crosses India, then every hub moves to the place it has learnt ----------
  window.PNP_FILMS = window.PNP_FILMS || {};
  var films = new Map();
  function film(cv) {
    var WALK = 5.2, MOVE = 2.1, LEN = WALK + MOVE + 0.5, T = LEN, way = null, was = 0, A, B, board;
    function prepare(w, h) {
      if (was === w + h / 1e4) return; was = w + h / 1e4; A = W.map(w, h); B = W.space(w, h);
      if (way) return; // of a few hundred walks from the largest hub, one that sees much of the country in little time
      var home = 0, best = -1; for (var i = 0; i < N; i++) if (D.hubs[3 * i + 2] > D.hubs[3 * home + 2]) home = i;
      for (var s = 1; s <= 300; s++) { var v = W.walk(home, 26, 4, 0.25, W.dice(s)), seen = {}, sum = 0, ok = v.every(function (i) { return A[i]; }); if (!ok) continue; v.forEach(function (i) { seen[Math.round(D.hubs[3 * i] / 250) + ' ' + Math.round(D.hubs[3 * i + 1] / 250)] = 1; }); sum = Object.keys(seen).length; if (sum > best) { best = sum; way = v; } }
    }
    function paint(ctx, w, h) {
      prepare(w, h); var u = K.ease((T - WALK) / MOVE), step = Math.min(way.length - 1, Math.max(0, T) / (WALK - 0.5) * (way.length - 1)), k = Math.floor(step), i, p;
      if (u < 1) { ctx.strokeStyle = C.ink; ctx.lineWidth = 0.7; ctx.globalAlpha = 0.09 * (1 - u); ctx.beginPath(); for (i = 0; i < D.roads.length; i += 3) { var a = A[D.roads[i]], b = A[D.roads[i + 1]]; if (a && b) { ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); } } ctx.stroke(); }
      for (i = 0; i < N; i++) { if (!A[i] && u < 1) continue; if (!B[i]) { if (u < 1) { ctx.globalAlpha = 0.4 * (1 - u); K.dot(ctx, A[i][0], A[i][1], W.size(i), C.greyMark); } continue; } p = A[i] ? [A[i][0] + (B[i][0] - A[i][0]) * u, A[i][1] + (B[i][1] - A[i][1]) * u] : B[i]; ctx.globalAlpha = 0.62 + 0.23 * u; K.dot(ctx, p[0], p[1], W.size(i) * (1 + 0.15 * u), W.color(i)); }
      if (u < 1) {
        ctx.globalAlpha = 0.85 * (1 - u); ctx.strokeStyle = C.ink; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(A[way[0]][0], A[way[0]][1]); for (i = 1; i <= k; i++) ctx.lineTo(A[way[i]][0], A[way[i]][1]);
        var x = A[way[k]], y = A[way[Math.min(k + 1, way.length - 1)]], f = step - k, me = [x[0] + (y[0] - x[0]) * f, x[1] + (y[1] - x[1]) * f]; ctx.lineTo(me[0], me[1]); ctx.stroke();
        ctx.globalAlpha = 1 - u; for (i = 0; i <= k; i++) K.dot(ctx, A[way[i]][0], A[way[i]][1], 4.6, W.color(way[i]), '#fff', 1.4); K.dot(ctx, me[0], me[1], 7.5, C.ink, '#fff', 2.2);
      }
      ctx.globalAlpha = 1; if (u > 0.55) W.names(ctx, B, (u - 0.55) / 0.45, w < 420 ? 15 : 18);
      var say = cv.parentNode.querySelector('.down-say'), t = u < 0.5 ? say.dataset.map : say.dataset.space; if (say.textContent !== t) say.textContent = t;
    }
    board = K.board(cv, paint);
    return { len: LEN, at: function (t) { T = Math.max(0, t); board.draw(); }, end: function () { T = LEN; board.draw(); } };
  }
  window.PNP_FILMS.walk = function (cv) { if (!films.has(cv)) films.set(cv, film(cv)); var f = films.get(cv); return { len: f.len, at: f.at, end: f.end }; };
  // drawn once without the film, for visitors who asked for less movement
  document.querySelectorAll('canvas[data-play="walk"]').forEach(function (cv) { window.PNP_FILMS.walk(cv); });
})();
