/* lending-map.js: draws risk as a landscape. A grid of chances becomes colours, contour lines, or mountains that one can look at from the side.
   Blue is safer than the usual customer, cream is usual, red is riskier. Both the live figure and the slide use it, with grids from lending.js or lending-data.js. */
(function () {
  'use strict';
  var K = window.PNP_K, P = window.PNP; if (!K || !P) return;
  var SKY = ['#2b3482', '#5a6adf', '#aab4f4', '#fff6dc', '#f7bd86', '#e06a50', '#8a2c3b'].map(function (h) { return [1, 3, 5].map(function (i) { return parseInt(h.substr(i, 2), 16); }); });
  var mix = function (a, b, t) { return a + (b - a) * t; };
  function tone(p, g) { // the place of a chance on the sky: 0 the safest, 3 the usual, 6 the riskiest. Halves of their own, so that cream is always the usual risk
    var t = p < g.usual ? 3 * (p - g.low) / (g.usual - g.low) : 3 + 3 * (p - g.usual) / (g.high - g.usual), i = K.clamp(Math.floor(t), 0, 5), u = K.clamp(t - i, 0, 1), a = SKY[i], b = SKY[i + 1]; return [0, 1, 2].map(function (k) { return Math.round(mix(a[k], b[k], u)); });
  }
  var css = function (c) { return 'rgb(' + c.join(',') + ')'; };
  // g: { nx, ny, z: values row by row from below, usual, low, high }
  function at(g, u, v, z) { var x = K.clamp(u, 0, 1) * (g.nx - 1), y = K.clamp(v, 0, 1) * (g.ny - 1), i = Math.min(g.nx - 2, Math.floor(x)), j = Math.min(g.ny - 2, Math.floor(y)), a = x - i, b = y - j, q = z || g.z, r = j * g.nx + i; return (1 - b) * ((1 - a) * q[r] + a * q[r + 1]) + b * ((1 - a) * q[r + g.nx] + a * q[r + g.nx + 1]); }

  // the flat map, painted small and drawn large, so that the colours run into each other
  function paint(ctx, x, y, w, h, g) {
    if (!g.sheet) { var c = document.createElement('canvas'), W = c.width = 180, H = c.height = 130, t = c.getContext('2d'), d = t.createImageData(W, H); for (var j = 0; j < H; j++) for (var i = 0; i < W; i++) { var q = tone(at(g, i / (W - 1), 1 - j / (H - 1)), g), k = 4 * (j * W + i); d.data[k] = q[0]; d.data[k + 1] = q[1]; d.data[k + 2] = q[2]; d.data[k + 3] = 255; } t.putImageData(d, 0, 0); g.sheet = c; }
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(g.sheet, x, y, w, h);
  }
  // a line of equal height, by marching squares, in shares of the width and the height
  function level(g, v, z) {
    var out = [], q = z || g.z, cut = function (a, b) { return (v - a) / (b - a); };
    for (var j = 0; j < g.ny - 1; j++) for (var i = 0; i < g.nx - 1; i++) {
      var r = j * g.nx + i, a = q[r], b = q[r + 1], c = q[r + g.nx + 1], d = q[r + g.nx], p = []; if (a > v !== b > v) p.push([i + cut(a, b), j]); if (b > v !== c > v) p.push([i + 1, j + cut(b, c)]); if (d > v !== c > v) p.push([i + cut(d, c), j + 1]); if (a > v !== d > v) p.push([i, j + cut(a, d)]);
      for (var k = 0; k + 1 < p.length; k += 2) out.push([p[k][0] / (g.nx - 1), p[k][1] / (g.ny - 1), p[k + 1][0] / (g.nx - 1), p[k + 1][1] / (g.ny - 1)]);
    } return out;
  }
  function draw(ctx, x, y, w, h, lines, color, width, dash) { ctx.strokeStyle = color; ctx.lineWidth = width; ctx.setLineDash(dash || []); ctx.beginPath(); lines.forEach(function (s) { ctx.moveTo(x + s[0] * w, y + (1 - s[1]) * h); ctx.lineTo(x + s[2] * w, y + (1 - s[3]) * h); }); ctx.stroke(); ctx.setLineDash([]); }
  function label(ctx, x, y, w, h, lines, words, where, size, taken, wall) { // written on the line, as near as possible to one place, and never on another label or on the border (wall)
    var best = null; lines.forEach(function (s) { var px = x + s[0] * w, py = y + (1 - s[1]) * h, d = Math.abs(s[0] - where); if (px < x + 24 || px > x + w - 24 || py < y + 13 || py > y + h - 13 || taken.some(function (q) { return Math.abs(q[0] - px) < 44 && Math.abs(q[1] - py) < 19; }) || (wall || []).some(function (q) { return Math.abs(x + q[0] * w - px) < 26 && Math.abs(y + (1 - q[1]) * h - py) < 13; })) return; if (!best || d < best[2]) best = [px, py, d]; }); if (!best) return;
    taken.push(best); ctx.font = K.font(size, 700); var m = ctx.measureText(words).width; K.round(ctx, best[0] - m / 2 - 5, best[1] - size * 0.75, m + 10, size * 1.5, size * 0.75); ctx.fillStyle = 'rgba(255,255,255,.86)'; ctx.fill(); K.text(ctx, words, best[0], best[1] + 0.5, { size: size, weight: 700, align: 'center', base: 'middle', color: P.C.ink });
  }

  // the same grid as mountains. lie: 0 a landscape seen from the side, 1 the flat map. up: how high it stands
  function land(ctx, x, y, w, h, g, lie, up) {
    var turn = (1 - lie) * 2.55, n = Math.min(44, 2 * g.nx), m = Math.min(38, 2 * g.ny), s = Math.sin(turn), c = Math.cos(turn), flat = mix(0.42, 1, lie), wide = mix(0.72, 1, lie), cx = x + w / 2, cy = y + mix(h * 0.7, h / 2, lie), high = (1 - lie) * up * h * 0.44, pts = [], quads = [];
    for (var j = 0; j <= m; j++) for (var i = 0; i <= n; i++) { var u = i / n, v = j / m, p = at(g, u, v), a = u - 0.5, b = v - 0.5, X = a * c - b * s, Y = a * s + b * c, far = 1 - 0.16 * (1 - lie) * Y; pts.push([cx + X * w * wide * far, cy - Y * h * flat * far - high * (p - g.low) / (g.high - g.low), Y, p]); }
    for (j = 0; j < m; j++) for (i = 0; i < n; i++) { var r = j * (n + 1) + i, q = [pts[r], pts[r + 1], pts[r + n + 2], pts[r + n + 1]]; quads.push([q[0][2] + q[2][2], q]); }
    quads.sort(function (a, b) { return b[0] - a[0]; }); quads.forEach(function (d) {
      var q = d[1], t = tone((q[0][3] + q[1][3] + q[2][3] + q[3][3]) / 4, g), light = 1 + (1 - lie) * K.clamp(9 * (q[1][3] - q[0][3]) + 5 * (q[3][3] - q[0][3]), -0.12, 0.1), col = css(t.map(function (v) { return Math.round(K.clamp(v * light, 0, 255)); }));
      ctx.beginPath(); q.forEach(function (e, k) { ctx[k ? 'lineTo' : 'moveTo'](e[0], e[1]); }); ctx.closePath(); ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = lie < 1 ? 'rgba(255,255,255,' + (0.34 * (1 - lie)).toFixed(3) + ')' : col; ctx.lineWidth = 0.7; if (lie > 0.6) ctx.strokeStyle = col; ctx.stroke();
    });
  }
  window.PNP_MAP = { tone: tone, css: css, paint: paint, level: level, draw: draw, label: label, land: land, at: at };
})();
