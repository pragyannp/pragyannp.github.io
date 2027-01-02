/* gap-draw.js: what the pictures of the ETF project are made of. The same thing looks the same everywhere:
   the blue ball is the fund, the dark line its ten twins, the yellow bar the gap, the coil what pulls it together, a coin is money.
   Used by gap-films.js (slides and stages) and gap-live.js (to try out). */
(function () {
  'use strict';
  var K = window.PNP_K, P = window.PNP; if (!K || !P) return;
  var C = P.C, T = { GOLD: '#f3c14f', DEEP: '#a8740f', SEA: '#dfe6ff', SKY: '#f6f7ff', THIN: 'rgba(36,36,74,.16)', GREY: '#b9bacd' };
  T.part = function (t, a, b) { return K.clamp((t - a) / (b - a), 0, 1); };
  T.span = function (t, a, b) { return K.ease((t - a) / (b - a)); };
  T.mix = function (a, b, u) { return a + (b - a) * u; };
  T.dice = function (seed) { var a = seed % 2147483646 + 1; return function () { a = a * 48271 % 2147483647; return (a - 1) / 2147483646; }; };
  T.bell = function (u) { return Math.sqrt(-2 * Math.log(1 - u())) * Math.cos(2 * Math.PI * u()); };
  T.fade = function (ctx, a, f) { if (a <= 0.003) return; ctx.save(); ctx.globalAlpha *= Math.min(1, a); f(); ctx.restore(); };

  T.line = function (ctx, pts, color, w, dash) { if (pts.length < 2) return; ctx.strokeStyle = color; ctx.lineWidth = w; ctx.setLineDash(dash || []); ctx.beginPath(); pts.forEach(function (p, i) { ctx[i ? 'lineTo' : 'moveTo'](p[0], p[1]); }); ctx.stroke(); ctx.setLineDash([]); };
  T.arrow = function (ctx, x0, y0, x1, y1, color, w) { var a = Math.atan2(y1 - y0, x1 - x0), s = 5 + 2.4 * w; T.line(ctx, [[x0, y0], [x1 - Math.cos(a) * s * 0.7, y1 - Math.sin(a) * s * 0.7]], color, w); K.head(ctx, x1, y1, a, s, color); };
  T.box = function (ctx, x, y, w, h, r, fill, ring, lw) { K.round(ctx, x, y, w, h, r); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (ring) { ctx.strokeStyle = ring; ctx.lineWidth = lw || 1.5; ctx.stroke(); } };
  // words that break into lines; gives back the height they took
  T.words = function (ctx, s, x, y, wide, o) { o = o || {}; ctx.font = K.font(o.size || 14, o.weight); var out = [], row = ''; String(s).split(' ').forEach(function (w) { var next = row ? row + ' ' + w : w; if (row && ctx.measureText(next).width > wide) { out.push(row); row = w; } else row = next; }); out.push(row); var lh = (o.size || 14) * (o.tall || 1.28); out.forEach(function (r, i) { K.text(ctx, r, x, y + i * lh, o); }); return out.length * lh; };
  // a small label with a ground of its own, so that no line runs through it
  T.tag = function (ctx, s, x, y, o) { o = o || {}; var size = o.size || 13.5; ctx.font = K.font(size, o.weight || 640); var w = ctx.measureText(s).width + size * 1.1, h = size * 1.72, left = o.align === 'right' ? x - w : o.align === 'left' ? x : x - w / 2; if (o.inside) left = K.clamp(left, 2, o.inside - w - 2); T.box(ctx, left, y - h / 2, w, h, h / 2, o.fill || '#fff', o.ring === undefined ? o.color || C.ink : o.ring, 1.5); K.text(ctx, s, left + w / 2, y + size * 0.35, { size: size, weight: o.weight || 640, align: 'center', color: o.ink || C.ink }); return w; };

  T.ball = function (ctx, x, y, r, color) { ctx.save(); ctx.globalAlpha *= 0.13; K.dot(ctx, x + r * 0.12, y + r * 0.2, r * 1.06, C.ink); ctx.restore(); K.dot(ctx, x, y, r, color || C.blueMark, '#fff', Math.max(1.4, r * 0.13)); ctx.save(); ctx.globalAlpha *= 0.42; K.dot(ctx, x - r * 0.32, y - r * 0.36, r * 0.27, '#fff'); ctx.restore(); };
  // a coil between two points: it opens when they move apart
  T.coil = function (ctx, x0, y0, x1, y1, o) { o = o || {}; var n = o.turns || 7, wide = o.wide || 8, L = Math.hypot(x1 - x0, y1 - y0), a = Math.atan2(y1 - y0, x1 - x0), end = Math.min(L * 0.18, 9), k = n * 14; if (L < 3) return; ctx.save(); ctx.translate(x0, y0); ctx.rotate(a); ctx.strokeStyle = o.color || C.greenMark; ctx.lineWidth = o.w || 2.4; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(end, 0); for (var i = 0; i <= k; i++) { var u = i / k; ctx.lineTo(end + (L - 2 * end) * u, Math.sin(u * n * 2 * Math.PI) * wide * Math.min(1, 8 * u, 8 * (1 - u))); } ctx.lineTo(L, 0); ctx.stroke(); ctx.restore(); };
  T.coin = function (ctx, x, y, r, flat, sign) { ctx.save(); ctx.translate(x, y); ctx.scale(1, flat || 1); K.dot(ctx, 0, 0, r, T.GOLD, T.DEEP, Math.max(1, r * 0.14)); if (r > 6.5) K.text(ctx, sign || '$', 0, r * 0.42, { size: r * 1.18, weight: 700, align: 'center', color: T.DEEP }); ctx.restore(); };
  T.tree = function (ctx, x, y, s, color, up) { up = up === undefined ? 1 : up; if (up <= 0) return; ctx.save(); ctx.translate(x, y); ctx.scale(up, up); ctx.fillStyle = '#8a7a68'; ctx.fillRect(-s * 0.07, -s * 0.42, s * 0.14, s * 0.42); ctx.fillStyle = color; ctx.beginPath(); ctx.arc(0, -s * 0.66, s * 0.31, 0, 6.2832); ctx.fill(); ctx.restore(); };
  T.boat = function (ctx, x, y, s, color, tilt) { ctx.save(); ctx.translate(x, y); ctx.rotate(tilt || 0); ctx.fillStyle = C.ink; ctx.beginPath(); ctx.moveTo(-s * 0.5, -s * 0.13); ctx.lineTo(s * 0.5, -s * 0.13); ctx.quadraticCurveTo(s * 0.36, s * 0.17, s * 0.22, s * 0.17); ctx.lineTo(-s * 0.26, s * 0.17); ctx.quadraticCurveTo(-s * 0.42, s * 0.12, -s * 0.5, -s * 0.13); ctx.fill(); ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(-s * 0.02, -s * 1.12); ctx.lineTo(s * 0.44, -s * 0.24); ctx.lineTo(-s * 0.02, -s * 0.24); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.moveTo(-s * 0.1, -s * 0.96); ctx.lineTo(-s * 0.1, -s * 0.24); ctx.lineTo(-s * 0.4, -s * 0.24); ctx.closePath(); ctx.fill(); ctx.restore(); };
  T.sun = function (ctx, x, y, r, turn) { K.dot(ctx, x, y, r * 0.52, T.GOLD); for (var i = 0; i < 8; i++) { var a = (turn || 0) + i * Math.PI / 4; T.line(ctx, [[x + Math.cos(a) * r * 0.72, y + Math.sin(a) * r * 0.72], [x + Math.cos(a) * r, y + Math.sin(a) * r]], T.GOLD, Math.max(1.6, r * 0.1)); } };
  T.cloud = function (ctx, x, y, r, color, rain) { ctx.fillStyle = color || '#8e90ab'; ctx.beginPath(); ctx.arc(x - r * 0.42, y, r * 0.36, 0, 6.2832); ctx.arc(x + r * 0.02, y - r * 0.24, r * 0.46, 0, 6.2832); ctx.arc(x + r * 0.46, y, r * 0.34, 0, 6.2832); ctx.rect(x - r * 0.44, y, r * 0.9, r * 0.35); ctx.fill(); if (rain !== undefined) for (var i = 0; i < 4; i++) { var u = (rain + i * 0.29) % 1, X = x - r * 0.45 + i * r * 0.3; T.fade(ctx, 1 - u, function () { T.line(ctx, [[X, y + r * (0.46 + 0.5 * u)], [X - r * 0.07, y + r * (0.66 + 0.5 * u)]], C.blueMark, 2); }); } };
  T.bell2 = function (ctx, x, y, s, swing, color) { ctx.save(); ctx.translate(x, y - s * 0.5); ctx.rotate(swing || 0); ctx.translate(0, s * 0.5); ctx.fillStyle = color || C.redMark; ctx.beginPath(); ctx.moveTo(-s * 0.5, s * 0.3); ctx.quadraticCurveTo(-s * 0.34, s * 0.12, -s * 0.33, -s * 0.12); ctx.arc(0, -s * 0.12, s * 0.33, Math.PI, 0); ctx.quadraticCurveTo(s * 0.34, s * 0.12, s * 0.5, s * 0.3); ctx.closePath(); ctx.fill(); K.dot(ctx, 0, s * 0.4, s * 0.11, color || C.redMark); ctx.restore(); };
  T.news = function (ctx, x, y, s) { T.box(ctx, x - s * 0.62, y - s * 0.46, s * 1.24, s * 0.92, 3, '#fff', C.ink, 1.8); K.text(ctx, 'NEWS', x, y - s * 0.1, { size: s * 0.36, weight: 800, align: 'center', color: C.ink }); T.line(ctx, [[x - s * 0.42, y + s * 0.1], [x + s * 0.42, y + s * 0.1]], C.ink, 1.4); T.line(ctx, [[x - s * 0.42, y + s * 0.28], [x + s * 0.2, y + s * 0.28]], C.ink, 1.4); };

  // The world in dots. One row holds 144 places, written as 36 letters
  var W = window.PNP_GAP_DATA && window.PNP_GAP_DATA.land, dots = null;
  T.land = function () { if (!dots && W) { dots = []; W.rows.forEach(function (row, j) { for (var i = 0; i < W.wide; i++) if (parseInt(row[i >> 2], 16) >> (3 - i % 4) & 1) dots.push([W.west + i * W.step, W.north - j * W.step]); }); } return dots || []; };
  T.world = function (w, h) { var s = Math.min(w / 350, h / 122), x0 = (w - 350 * s) / 2, y0 = (h - 122 * s) / 2; var at = function (lon, lat) { return [x0 + (lon + 170) * s, y0 + (75 - lat) * s]; }; at.s = s; return at; };
  T.map = function (ctx, at, color) { ctx.fillStyle = color || '#c9cde4'; var r = at.s * 0.86; T.land().forEach(function (d) { var p = at(d[0], d[1]); ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 6.2832); ctx.fill(); }); };

  T.PLACE = { US: [-98, 39], CA: [-106, 58], EU: [9, 49], CN: [103, 35], KR: [128, 37], JP: [139, 36], HK: [114, 22.5], TW: [121, 23.7], IN: [79, 22], AU: [134, -25], IL: [35, 31.5] }; // the middle of each market

  // A film is painted as a function of the time that has passed, says in one line what is to be seen, and ends as a finished picture
  var kept = new Map(); window.PNP_FILMS = window.PNP_FILMS || {};
  T.film = function (name, len, says, make) {
    var get = function (cv) { if (!kept.has(cv)) { var f = { t: len, said: -1, line: cv.parentNode.querySelector('.gf-say') }, paint = make(); f.board = K.board(cv, function (ctx, w, h) { if (w > 150 && h > 90) paint(ctx, w, h, f.t); }); f.tell = function () { var i = says.length - 1; while (i > 0 && says[i][0] > f.t) i--; if (f.line && f.said !== i) { f.said = i; f.line.innerHTML = says[i][1]; } }; f.board.size(); kept.set(cv, f); } return kept.get(cv); };
    window.PNP_FILMS[name] = function (cv) { var f = get(cv); return { len: len, at: function (t) { f.t = t; f.tell(); f.board.draw(); }, end: function () { f.t = len; f.tell(); f.board.draw(); } }; };
    [].slice.call(document.querySelectorAll('canvas[data-play="' + name + '"]')).forEach(function (cv) { get(cv).tell(); });
  };
  window.PNP_GAP_DRAW = T;
})();
