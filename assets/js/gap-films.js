/* gap-films.js: the moving pictures of the ETF project. Each one shows how something happens, step by step, and says it in one line.
   The numbers in them were measured (gap-data.js). The single funds, trees and days are invented. stages.js plays them. */
(function () {
  'use strict';
  var T = window.PNP_GAP_DRAW, K = window.PNP_K, P = window.PNP, D = window.PNP_GAP_DATA; if (!T || !D || !D.story) return;
  var C = P.C, S = D.story, part = T.part, span = T.span, mix = T.mix, line = T.line, text = K.text, fade = T.fade, pc = function (v, d) { return (100 * v).toFixed(d || 0) + '%'; }, minus = function (s) { return String(s).replace('-', '−'); };
  var small = function (w) { return w < 430 ? 12 : 14; };

  // ---------- slides ----------

  // 1. Eleven boats and one tide. First seen from the shore, then from a boat that rides along: only the small differences are left
  T.film('tide', 15, [[0, 'The market is like the tide. It lifts and lowers all of the boats at once.'], [4.4, 'Subtract the tide, and the water is calm. Only small waves are left.'], [8, 'The grey boats are the ten twins, the funds that moved most like the blue one for two years. Its distance to their mean is the <strong>gap</strong>.'], [11.6, 'A fund usually moves by ' + pc(S.alone, 1) + ' a month, and the gap by only ' + pc(S.against, 1) + '. This is what the forest is asked about.']], function () {
    var u = T.dice(11), N = 11, ME = 5, wob = Array.from({ length: N }, function () { return [u() * 6.28, 0.8 + u() * 0.9, 0.5 + u() * 0.7]; });
    return function (ctx, w, h, t) {
      var sz = small(w), ride = span(t, 4.4, 6.4), foot = Math.max(74, h * 0.2), sea = h - foot, base = sea * 0.62, A = sea * 0.24, tide = A * (Math.sin(t * 1.25) * 0.85 + 0.35 * Math.sin(t * 2.3 + 1)) * (1 - ride), size = Math.min(w / N * 0.92, 52), up = sea * 0.17 * span(t, 6.8, 8.6), big = mix(1.6, 4.2, ride), step = w / N;
      var own = function (i) { return big * wob[i][2] * Math.sin(t * wob[i][1] * 1.7 + wob[i][0]); }, X = function (i) { return step * (i + 0.5); };
      var top = function (x) { var i = K.clamp(x / step - 0.5, 0, N - 1), a = Math.floor(i), b = Math.min(N - 1, a + 1), y = mix(own(a), own(b), K.ease(i - a)); return base - tide - y - up * Math.exp(-Math.pow((x - X(ME)) / (step * 0.95), 2)); };
      ctx.fillStyle = T.SKY; ctx.fillRect(0, 0, w, sea); var g = ctx.createLinearGradient(0, base - A, 0, sea); g.addColorStop(0, '#c4d0ff'); g.addColorStop(1, '#e9edff'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, sea); for (var x = 0; x <= w; x += 4) ctx.lineTo(x, top(x)); ctx.lineTo(w, top(w)); ctx.lineTo(w, sea); ctx.closePath(); ctx.fill();
      fade(ctx, 1 - span(t, 4.2, 5), function () { var v = Math.cos(t * 1.25) * 1.06 + 0.8 * Math.cos(t * 2.3 + 1), x = 20, y = sz + 22, d = v > 0 ? -1 : 1; T.arrow(ctx, x, y - d * 13, x, y + d * 13, d < 0 ? C.greenMark : C.redMark, 3.4); text(ctx, d < 0 ? 'the market rises' : 'the market falls', x + 20, y + 5, { size: sz + 2, weight: 700, color: C.ink }); });
      for (var i = 0; i < N; i++) { var y = top(X(i)); T.boat(ctx, X(i), y - size * 0.05, size, i === ME ? C.blueMark : T.GREY, 0.05 * Math.sin(t * 1.9 + wob[i][0]) + (1 - ride) * 0.05 * Math.cos(t * 1.25)); }
      fade(ctx, span(t, 7.4, 8.4), function () { var by = top(X(ME)); line(ctx, [[0, base], [w * span(t, 7.4, 8.6), base]], C.ink, 2.2, [7, 6]); text(ctx, 'mean of the ten twins', w - 8, base + sz + 8, { size: sz, align: 'right', weight: 640, color: C.ink }); fade(ctx, span(t, 8.4, 9.2), function () { ctx.fillStyle = C.sun; T.box(ctx, X(ME) - size * 0.62 - 12, by, 11, base - by, 3, '#e7a92c'); T.tag(ctx, 'the gap', X(ME) - size * 0.62 - 22, (by + base) / 2, { align: 'right', size: sz + 1, fill: C.straw, color: '#c98a12' }); T.tag(ctx, 'the fund', X(ME), by - size * 1.12 - 16, { size: sz, color: C.blueMark }); }); });
      // how much a month moves, both on one scale
      var L = w < 430 ? 96 : 128, full = w - L - 54, y0 = sea + 26, rows = [['A fund', S.alone, C.blueMark, 9.8], ['Its gap', S.against, '#e7a92c', 11.2]];
      rows.forEach(function (r, k) { var y = y0 + k * (foot - 26) / 2, a = span(t, r[3], r[3] + 1.2); text(ctx, r[0] + ' in a month', 0, y + 5, { size: w < 430 ? 10.5 : sz - 0.5, color: C.ink }); T.box(ctx, L, y - 8, Math.max(3, full * r[1] / S.alone * a), 16, 4, a > 0 ? r[2] : null); fade(ctx, a, function () { text(ctx, pc(r[1], 1), L + full * r[1] / S.alone * a + 8, y + 5, { size: sz, weight: 700, color: C.ink }); }); });
    };
  });

  // 2. Three hundred trees are asked twice. About the direction they are split, about the width they agree
  T.film('treevote', 16.5, [[0, 'Three hundred trees. Each has learnt from other months, and each has one vote.'], [2.9, 'The first question is whether the fund will end higher or lower than its twins.'], [6, 'On average only ' + S.agree + ' of 100 trees agree. In seven unseen years their vote was worth as much as a coin.'], [8.6, 'The second question is <strong>how far</strong> it can go. Now each tree names a width, and together they make a range.'], [11.2, 'Ten gaps arrive, and eight of them end inside the range. It promised 80% and held in ' + pc(S.inside, 1) + ' of ' + P.fmt(S.gaps) + '.']], function () {
    var u = T.dice(5), N = 300, vote = [], when = [], shade = []; for (var i = 0; i < N; i++) { vote.push(0); when.push(u()); shade.push(u()); } var need = Math.round(N * S.agree / 100), order = when.map(function (v, i) { return [u(), i]; }).sort(function (a, b) { return a[0] - b[0]; }); order.forEach(function (o, k) { vote[o[1]] = k < need ? 1 : -1; });
    var balls = [[0.32, 1], [-0.55, 1], [0.12, 1], [0.78, 1], [-1.34, 0], [-0.2, 1], [0.6, 1], [-0.86, 1], [1.5, 0], [0.02, 1]], TREE = '#9fc9ae';
    return function (ctx, w, h, t) {
      var sz = small(w), slim = w < 460, cols = slim ? 25 : 30, rows = N / cols, wood = h * (slim ? 0.5 : 0.55), cw = w / cols, rh = wood / rows, s = Math.min(cw * 1.35, rh * 1.12), one = span(t, 2.9, 3.4), two = span(t, 8.6, 9.6), blue = K.mix.bind(null, P.rgb(TREE)), up = 0, down = 0;
      for (var i = 0; i < N; i++) { var c = i % cols, r = Math.floor(i / cols), x = cw * (c + 0.5), y = rh * (r + 1), grow = span(t, 0.1 + 1.6 * c / cols + 0.25 * when[i], 0.6 + 1.6 * c / cols + 0.25 * when[i]), v = span(t, 3.1 + 2.3 * when[i], 3.35 + 2.3 * when[i]), col = blue(P.rgb(vote[i] > 0 ? C.blueMark : C.redMark), v); if (v > 0.5) { if (vote[i] > 0) up++; else down++; } if (two) col = K.mix(col, P.rgb(shade[i] < 0.33 ? '#f3c14f' : shade[i] < 0.66 ? '#e7a92c' : '#f7d27b'), span(t, 8.6 + 1.2 * c / cols, 9.1 + 1.2 * c / cols)); T.tree(ctx, x, y, s, K.css(col), grow); }
      var y0 = wood + 14, room = h - y0;
      fade(ctx, one * (1 - span(t, 8.2, 8.7)), function () { // the count, as two sides that push against each other
        var mid = w / 2, y = y0 + room * 0.42, full = w * 0.47, a = full * up / N * 1.9, b = full * down / N * 1.9, H = Math.min(34, room * 0.24); T.box(ctx, mid - a, y - H / 2, a, H, 4, C.blueMark); T.box(ctx, mid, y - H / 2, b, H, 4, C.redMark); line(ctx, [[mid, y - H], [mid, y + H]], C.ink, 2); text(ctx, up + ' say higher', mid - 10, y - H / 2 - 10, { size: sz + 1, weight: 700, align: 'right', color: C.blueInk }); text(ctx, down + ' say lower', mid + 10, y - H / 2 - 10, { size: sz + 1, weight: 700, color: C.redInk });
        fade(ctx, span(t, 6, 6.8), function () { text(ctx, 'Rank correlation with the truth, 2016 to 2022, −0.001', mid, y + H + 14, { size: sz, align: 'center', color: C.ink }); text(ctx, '(1 is perfect, 0 is a coin)', mid, y + H + 14 + sz * 1.4, { size: sz, align: 'center' }); });
      });
      fade(ctx, span(t, 8.8, 9.4), function () { // the range that the trees make together, and ten gaps that fall into it
        var y = y0 + room * 0.62, mid = w / 2, R = w * 0.29 * (1 + 0.5 * (1 - span(t, 9.2, 11)) * Math.sin(t * 9)), H = Math.min(46, room * 0.4); T.box(ctx, mid - R, y - H / 2, 2 * R, H, 6, '#ffe3a6', '#d99a1e', 2); line(ctx, [[8, y], [w - 8, y]], T.THIN, 1.5); line(ctx, [[mid, y - H * 0.72], [mid, y + H * 0.72]], C.ink, 2.4); text(ctx, 'mean of the twins', mid, y + H * 0.72 + sz + 3, { size: sz, align: 'center', weight: 640, color: C.ink }); if (!slim) text(ctx, 'lower', 8, y + H * 0.72 + sz + 3, { size: sz }); if (!slim) text(ctx, 'higher', w - 8, y + H * 0.72 + sz + 3, { size: sz, align: 'right' });
        var seen = 0; balls.forEach(function (b, k) { var a = part(t, 11.2 + 0.36 * k, 11.75 + 0.36 * k); if (a <= 0) return; if (a >= 1 && b[1]) seen++; var bx = mid + b[0] * w * 0.29, by = mix(-10, y, a * a), r = slim ? 8 : 10; T.ball(ctx, bx, by, r, b[1] ? C.blueMark : C.redMark); });
        fade(ctx, span(t, 14.8, 15.4), function () { T.tag(ctx, seen + ' of 10 inside', mid, y - H / 2 - 16, { size: sz + 1, fill: C.straw, color: '#d99a1e' }); });
      });
    };
  });

  // 3. The same push for all three. What happens next tells them apart
  T.film('threepushes', 15.5, [[0, 'Three things can open a gap. To tell them apart, give each of them the same push.'], [3.2, '<strong>The walk</strong> stays where it was pushed. A fee or a tax does that, and it never comes back.'], [6.6, '<strong>The noise</strong> is gone on the next day. It was only the last trade before the close.'], [9.8, '<strong>The spring</strong> comes back step by step. Only this one can be traded, and it is the smallest.'], [12.8, 'Between close twins, ' + pc(S.walk) + ' of the movement is a walk, ' + pc(S.noise) + ' is noise, and only ' + pc(S.spring) + ' is a spring.']], function () {
    var u = T.dice(21), jit = Array.from({ length: 400 }, function () { return T.bell(u); }), at = [1.2, 4.6, 8], size = [1, -0.9, 0.95];
    var way = [function (s) { return at.reduce(function (y, a, i) { return y + size[i] * span(s, a, a + 0.22); }, 0) * 0.72; }, function (s) { return at.reduce(function (y, a, i) { return y + size[i] * (span(s, a, a + 0.14) - span(s, a + 0.36, a + 0.5)); }, 0); }, function (s) { return at.reduce(function (y, a, i) { return y + (s > a ? size[i] * span(s, a, a + 0.2) * Math.exp(-Math.max(0, s - a - 0.2) / 0.95) : 0); }, 0); }];
    var ROW = [['The walk', S.walk, C.ink, 3.2], ['The noise', S.noise, C.redMark, 6.6], ['The spring', S.spring, C.greenMark, 9.8]];
    return function (ctx, w, h, t) {
      var sz = small(w), slim = w < 460, foot = Math.max(58, h * 0.13), rh = (h - foot) / 3, L = slim ? 92 : 124, now = Math.min(t, 11.6), X = function (s) { return L + 26 + (w - L - 34) * s / 11.6; };
      ROW.forEach(function (r, k) {
        var mid = rh * (k + 0.56), A = rh * 0.31, hot = k === 0 ? span(t, 3.2, 3.6) * (1 - span(t, 6.4, 6.7)) : k === 1 ? span(t, 6.6, 7) * (1 - span(t, 9.6, 9.9)) : span(t, 9.8, 10.2) * (1 - span(t, 12.6, 13)), y = function (s) { return mid - A * way[k](s) - 1.3 * jit[Math.floor(s * 26) % 400]; };
        T.fade(ctx, hot, function () { ctx.fillStyle = C.straw; ctx.fillRect(0, rh * k + 3, w, rh - 6); }); if (k) line(ctx, [[0, rh * k], [w, rh * k]], T.THIN, 1); text(ctx, r[0], 4, rh * k + sz + 7, { size: sz + 1, weight: 700, color: r[2] === C.ink ? C.ink : r[2] === C.redMark ? C.redInk : C.greenInk });
        line(ctx, [[L + 26, mid], [w - 6, mid]], T.THIN, 1.4, [5, 5]);
        var pts = [], s; for (s = 0; s < now; s += 0.05) pts.push([X(s), y(s)]); pts.push([X(now), y(now)]); line(ctx, pts, r[2], 2.6);
        var bx = L - 20, by = y(now), rr = slim ? 9 : 12; if (k === 2) { T.coil(ctx, bx, rh * k + 10, bx, by - rr, { turns: 5, wide: rr * 0.62, w: 2, color: C.greenMark }); T.coil(ctx, bx, rh * (k + 1) - 6, bx, by + rr, { turns: 5, wide: rr * 0.62, w: 2, color: C.greenMark }); } else line(ctx, [[bx - 16, mid], [bx + 16, mid]], T.THIN, 1.4);
        line(ctx, [[bx + rr, by], [X(now), by]], T.THIN, 1.2); T.ball(ctx, bx, by, rr, C.blueMark); K.dot(ctx, X(now), by, 3.4, r[2]);
        at.forEach(function (a, i) { var on = 1 - Math.abs(part(t, a - 0.45, a + 0.45) * 2 - 1); if (on > 0 && t < 12) fade(ctx, on * 1.6, function () { var d = size[i] > 0 ? 1 : -1, y1 = by + d * (rr + 5); T.arrow(ctx, bx, y1 + d * 20, bx, y1, C.ink, 2.6); if (!slim) text(ctx, 'push', bx + 10, y1 + d * 15 + 4, { size: 12.5, weight: 640, color: C.ink }); }); });
      });
      // their shares, as one bar
      var x = 0, y0 = h - foot + 13, H = 20, go = span(t, 12.8, 14.2); line(ctx, [[0, h - foot + 4], [w, h - foot + 4]], T.THIN, 1); ROW.forEach(function (r) { var W = w * r[1] * go; T.box(ctx, x, y0, Math.max(0, W - 2), H, 3, go > 0 ? r[2] : null); if (go > 0.98) text(ctx, pc(r[1]), x + W / 2, y0 + H + sz + 2, { size: sz, weight: 700, align: 'center', color: C.ink }); x += W; });
    };
  });

  // 4. One gap, two observers. Somebody who watches all the time sees the spring close. A photograph at the month end shows what is left
  T.film('monthend', 17, [[0, 'News arrives, and a gap opens. The market works it into the price.'], [3.4, 'After a day ' + pc(S.day) + ' of it is in the price, after a week ' + pc(S.week) + '. Somebody who watches every minute sees all of this.'], [7.8, 'I see one photograph, on the last evening of the month. By then ' + pc(S.month) + ' is in the price already.'], [11.4, 'So the age of the news decides. What opened early in the month is gone, and what opened yesterday is still there.'], [14.4, 'The data agree. The older part of a gap hardly comes back (' + pc(S.earlier) + '). The last day comes back by half, and that is mostly noise.']], function () {
    var u = T.dice(8), wig = Array.from({ length: 121 }, function () { return T.bell(u); }), k = Math.LN2 / S.half, left = function (d) { return Math.exp(-k * d); };
    return function (ctx, w, h, t) {
      var sz = small(w), slim = w < 460, H1 = h * 0.43, H2 = h * 0.27, L = 12, R = w - 14, X = function (d) { return L + (R - L) * d / 31.5; }, day = 30.4 * (t < 3.4 ? 0.04 * span(t, 2.2, 3.4) : t < 7.6 ? mix(0.04, 1, part(t, 3.4, 7.6)) : 1), open = span(t, 1.1, 1.7), top = 40, low = H1 - 16, Y = function (v) { return low - (low - top) * v; }, i;
      text(ctx, 'Somebody who watches every minute', 0, sz + 1, { size: sz, weight: 700, color: C.ink }); line(ctx, [[L, low], [R, low]], C.ink, 1.6);
      if (open) { // what is still open is yellow, what the market has digested is striped
        ctx.fillStyle = '#ffe3a6'; ctx.beginPath(); ctx.moveTo(X(0), low); for (i = 0; i <= 60; i++) { var d = day * i / 60; ctx.lineTo(X(d), Y(open * left(d))); } ctx.lineTo(X(day), low); ctx.closePath(); ctx.fill();
        var pts = []; for (i = 0; i <= 120 && i / 4 <= day; i++) pts.push([X(i / 4), Y(open * left(i / 4)) + (i ? wig[i] * 2 : 0)]); pts.push([X(day), Y(open * left(day))]); line(ctx, pts, C.blueMark, 2.8);
        var bx = X(day), by = Y(open * left(day)); T.coil(ctx, bx, low, bx, by + 9, { turns: 6, wide: 6, w: 2, color: C.greenMark }); T.ball(ctx, bx, by, slim ? 8 : 10, C.blueMark);
        fade(ctx, span(t, 3, 3.6), function () { T.tag(ctx, pc(1 - left(day)) + ' in the price', bx + (bx > w * 0.6 ? 10 : 18), Math.max(top - 4, by - 24), { size: sz, align: bx > w * 0.6 ? 'right' : 'left', fill: C.green, color: C.greenMark, inside: w }); });
        [[1, 'a day'], [7, 'a week'], [30.4, 'a month']].forEach(function (m) { if (day >= m[0] - 0.05) text(ctx, m[1], X(m[0]) + (m[0] === 1 ? -2 : 0), low + sz + 3, { size: sz - 1, align: m[0] > 20 ? 'right' : m[0] === 1 ? 'left' : 'center' }); });
      }
      fade(ctx, span(t, 0.2, 0.6) * (1 - span(t, 1.7, 2.3)), function () { T.news(ctx, mix(w * 0.5, X(0) + 34, span(t, 0.3, 1.1)), mix(top + 20, Y(0.55), span(t, 0.3, 1.1)), slim ? 34 : 44); });
      // the photograph
      var y0 = H1 + 14, y1 = y0 + H2 - 22, flash = part(t, 7.9, 8.6), seen = t > 7.95; text(ctx, 'Me, with one photograph a month', 0, y0 + sz - 2, { size: sz, weight: 700, color: C.ink }); T.box(ctx, L, y0 + sz + 8, R - L, y1 - y0 - sz, 4, '#eceaf3'); ctx.save(); K.round(ctx, L, y0 + sz + 8, R - L, y1 - y0 - sz, 4); ctx.clip(); for (i = -20; i < w / 9 + 20; i++) line(ctx, [[i * 9, y0], [i * 9 + 60, y1 + 30]], 'rgba(36,36,74,.06)', 3); ctx.restore();
      var fw = slim ? 78 : 112, fx = R - fw - 4, fy = y0 + sz + 4, fh = y1 - fy + 12; if (!seen) text(ctx, 'nothing to see until the last evening', (L + fx) / 2, (y0 + y1) / 2 + sz, { size: sz, align: 'center' });
      fade(ctx, seen ? 1 : 0, function () { T.box(ctx, fx, fy, fw, fh, 4, '#fff', C.ink, 2.4); line(ctx, [[fx + 6, fy + fh - 11], [fx + fw - 6, fy + fh - 11]], C.ink, 1.4); ctx.save(); ctx.setLineDash([3, 3]); K.dot(ctx, fx + fw / 2, fy + 15, slim ? 5.5 : 7, null, C.greyMark, 1.4); ctx.restore(); line(ctx, [[fx + fw / 2, fy + 24], [fx + fw / 2, fy + fh - 24]], C.greyMark, 1.2, [3, 4]); T.ball(ctx, fx + fw / 2, fy + fh - 11 - (fh - 24) * left(30.4), slim ? 5.5 : 7, C.blueMark); text(ctx, 'only ' + pc(left(30.4)) + ' of the gap is left', fx - 12, (y0 + y1) / 2 + sz, { size: sz + 1, weight: 700, align: 'right', color: C.ink }); });
      if (flash > 0 && flash < 1) fade(ctx, 0.9 * (1 - flash), function () { K.dot(ctx, fx + fw / 2, fy + fh / 2, fw * (0.8 + 2.4 * flash), '#fff8dc'); });
      // three ages of a gap
      var z0 = H1 + H2 + 8, rows = [['opened on the first', left(30.4)], ['opened a week before', left(7)], ['opened the day before', left(1)]], gh = (h - z0 - sz - 8) / 3, G = slim ? 132 : 168; fade(ctx, span(t, 11.2, 11.8), function () { text(ctx, 'What is left of a gap on the last evening', 0, z0 + sz, { size: sz, weight: 700, color: C.ink }); }); rows.forEach(function (r, j) { var a = span(t, 11.7 + 0.7 * j, 12.5 + 0.7 * j), y = z0 + sz + 10 + gh * (j + 0.45); fade(ctx, span(t, 11.4 + 0.7 * j, 11.9 + 0.7 * j), function () { text(ctx, r[0], 0, y + 4, { size: sz, color: C.ink }); T.box(ctx, G, y - gh * 0.3, w - G - 48, gh * 0.6, 3, '#eceaf3'); T.box(ctx, G, y - gh * 0.3, Math.max(3, (w - G - 48) * r[1] * a), gh * 0.6, 3, '#e7a92c'); text(ctx, pc(r[1] * a), w, y + 5, { size: sz, weight: 700, align: 'right', color: C.ink }); }); });
    };
  });

  // 5. Econometrics cleans the question, the forest looks for a pattern, econometrics judges the answer
  T.film('threehands', 17, [[0, 'A gap has to pass three stations before anybody may believe it.'], [2.2, '<strong>Econometrics cleans the question.</strong> With the noise of the closing price a simple bet looks brilliant (t ' + S.illusion[0].toFixed(0) + '). Without it nothing is left (t ' + S.illusion[1].toFixed(1) + ').'], [6.2, '<strong>The forest looks for a pattern</strong> in what is left. It needs no formula for its shape.'], [10, '<strong>Econometrics judges the answer.</strong> It asks whether this could be luck, and the needle shows how sure one can be.'], [13.6, 'Until 2015 the forest reached ' + S.before.toFixed(1) + '. But I had tried about fifty strategies, and the best of fifty useless ones reaches ' + S.luck.toFixed(1) + '. After 2016 it was 0.']], function () {
    var u = T.dice(31), N = 46, P0 = Array.from({ length: N }, function (_, i) { return { t: 0.6 + i * 0.27, y: (u() - 0.5), bad: i % 3 === 1, v: u() < 0.5 ? 1 : -1, r: 0.8 + u() * 0.5, f: u() }; });
    return function (ctx, w, h, t) {
      var sz = small(w), slim = w < 460, foot = slim ? 104 : 104, H = h - foot, cx = [w * 0.165, w * 0.5, w * 0.835], y = H * 0.56, R = Math.min(w * 0.138, H * 0.34), hot = [span(t, 2.2, 2.6) * (1 - span(t, 6, 6.4)), span(t, 6.2, 6.6) * (1 - span(t, 9.8, 10.2)), span(t, 10, 10.4)];
      hot.forEach(function (a, i) { fade(ctx, a, function () { T.box(ctx, cx[i] - w * 0.155, 4, w * 0.31, h - 8, 8, C.straw); }); }); line(ctx, [[0, y], [w, y]], T.THIN, 1.4, [3, 7]);
      // the sieve
      var a = Math.max(4, R * 0.95); ctx.strokeStyle = C.ink; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(cx[0] - a, y - a * 0.1); ctx.quadraticCurveTo(cx[0] - a * 0.9, y + a * 0.75, cx[0], y + a * 0.75); ctx.quadraticCurveTo(cx[0] + a * 0.9, y + a * 0.75, cx[0] + a, y - a * 0.1); ctx.stroke(); for (var i = -3; i <= 3; i++) line(ctx, [[cx[0] + i * a * 0.24, y + a * (0.72 - 0.045 * i * i)], [cx[0] + i * a * 0.24, y + a * (0.86 - 0.045 * i * i)]], C.ink, 2);
      // the forest
      [[-0.75, 0.62], [0.02, 0.5], [0.78, 0.62], [-0.4, 0.98], [0.42, 0.98]].forEach(function (q, i) { T.tree(ctx, cx[1] + q[0] * R, y + q[1] * R, R * 1.02, K.css(K.mix(P.rgb('#9fc9ae'), P.rgb(i % 2 ? C.blueMark : C.redMark), 0.55 * hot[1] * (0.5 + 0.5 * Math.sin(t * 5 + i * 2))))); });
      // the needle: from 0 to 4, with the two marks of luck and of proof
      var S0 = 4, ang = function (v) { return Math.PI * (1 - K.clamp(v, -0.3, S0) / S0); }, gy = y + R * 0.34, rr = R * 1.02, val = t < 10.4 ? 0.12 * Math.sin(t * 3) : t < 13.8 ? S.before * span(t, 10.4, 11.8) + 0.05 * Math.sin(t * 6) : mix(S.before, S.exam, span(t, 15, 16.2)); ctx.lineWidth = rr * 0.2; ctx.lineCap = 'butt'; [[0, S.luck, '#e4e4ee'], [S.luck, 3, '#ffd98a'], [3, S0, '#a9d8c8']].forEach(function (q) { ctx.strokeStyle = q[2]; ctx.beginPath(); ctx.arc(cx[2], gy, rr, -ang(q[0]), -ang(q[1])); ctx.stroke(); }); ctx.lineCap = 'round'; var g = ang(val); line(ctx, [[cx[2], gy], [cx[2] + Math.cos(g) * rr * 0.98, gy - Math.sin(g) * rr * 0.98]], C.ink, 3.4); K.dot(ctx, cx[2], gy, 6, C.ink);
      ['1. Clean', '2. Learn', '3. Judge'].forEach(function (q, i) { text(ctx, q, cx[i], sz + (slim ? 18 : 24), { size: slim ? 15 : 21, weight: 700, align: 'center', color: C.ink }); }); [[0, '0'], [S.luck, 'luck'], [3, '3']].forEach(function (q) { text(ctx, q[1], cx[2] + Math.cos(ang(q[0])) * rr * (q[0] ? 1.28 : 1), gy - Math.sin(ang(q[0])) * rr * 1.28 + (q[0] ? 5 : sz + 5), { size: sz, weight: 700, align: 'center', color: C.ink }); }); text(ctx, 't = ' + minus((Math.abs(val) < 0.15 ? 0 : val).toFixed(1)), cx[2], gy + sz + 12, { size: sz + 1, weight: 700, align: 'center', color: C.ink });
      // the gaps on their way
      P0.forEach(function (q) { var s = (t - q.t) / 1.9; if (s <= 0 || s > 3.1) return; var x = -14 + s * (w * 0.335), wob = q.y * R * 0.5 * (s < 1 ? 1 : 0.7), Y = y + wob - (s < 0.9 ? 6 : 0), rad = (slim ? 3.2 : 4.4) * q.r; if (q.bad && x > cx[0]) { var d = s - (cx[0] + 14) / (w * 0.335), fall = d * 1.9; if (fall > 1.2) return; fade(ctx, 1 - fall / 1.2, function () { K.dot(ctx, cx[0] + (q.f - 0.5) * a, y + a * 0.5 + fall * fall * (H - y) * 0.9, rad, C.redMark); }); return; } if (x > cx[2] - rr * 0.9) return; K.dot(ctx, x, Y, rad, q.bad ? C.redMark : x > cx[1] ? (q.v > 0 ? C.blueMark : C.redMark) : C.blueMark, x > cx[1] && q.v < 0 ? '#fff' : null, 1); });
      var W = w * 0.29; [['Econometrics', 'a simple bet, t ' + S.illusion[0].toFixed(0) + ' with the noise, ' + S.illusion[1].toFixed(1) + ' without'], ['Random forest', '300 trees and 126 features, no formula'], ['Econometrics', '3 is needed, and it never got there']].forEach(function (q, i) { text(ctx, q[0], cx[i], H + 18, { size: sz + (slim ? 0 : 1), weight: 700, align: 'center', color: C.ink }); fade(ctx, span(t, [4, 7.6, 14][i], [4.6, 8.2, 14.6][i]), function () { T.words(ctx, q[1], cx[i], H + 20 + sz * 1.35, W, { size: sz - 0.5, align: 'center' }); }); });
    };
  });

  // 6. The world: where the funds are traded, how news travels within a month, and one promise that holds everywhere
  var PLACE = T.PLACE;
  T.film('sixmarkets', 17, [[0, 'The files hold funds from eleven markets. A larger circle means more funds.'], [4.2, 'News travels. When the US market moves in a month, most of the others move in the <strong>same</strong> month. China does so the least.'], [8.6, 'A month later hardly anything arrives. The news is in the prices already.'], [12.6, 'In ' + ['', '', 'two', 'three', 'four', 'five', 'six', 'seven'][Object.keys(S.markets).filter(function (k) { return S.markets[k].inside !== undefined; }).length] + ' markets enough was traded to judge the model, and the range kept its promise of 80% in each of them.']], function () {
    var M = S.markets, keys = Object.keys(M).filter(function (k) { return PLACE[k]; }).sort(function (a, b) { return M[b].files - M[a].files; }), near = keys.filter(function (k) { return M[k].same !== undefined; });
    return function (ctx, w, h, t) {
      var sz = small(w), slim = w < 460, mh = Math.min(h * 0.6, w * 0.4), at = T.world(w, mh), size = function (k) { return Math.sqrt(M[k].files) * at.s * 0.3 + 2; }, pos = function (k) { return at(PLACE[k][0], PLACE[k][1]); }, A = span(t, 4.2, 4.8), B = span(t, 12.6, 13.2), us = pos('US'); T.map(ctx, at);
      if (A) near.forEach(function (k, i) { var p = pos(k), mx = (us[0] + p[0]) / 2, my = Math.min(us[1], p[1]) - Math.abs(p[0] - us[0]) * 0.22 - 8, second = t > 8.6, s = second ? 8.6 : 4.4, v = second ? Math.max(0, M[k].later) : M[k].same, go = part(t, s + 0.12 * i, s + 1.5 + 0.12 * i), q = function (z) { return [(1 - z) * (1 - z) * us[0] + 2 * z * (1 - z) * mx + z * z * p[0], (1 - z) * (1 - z) * us[1] + 2 * z * (1 - z) * my + z * z * p[1]]; }, pts = []; if (B >= 1) return; fade(ctx, (1 - B) * 0.9, function () { for (var z = 0; z <= go + 1e-6; z += 0.05) pts.push(q(z)); line(ctx, pts, second ? C.redMark : C.blueInk, Math.max(0.5, 5.5 * v)); if (go > 0 && go < 1) K.dot(ctx, q(go)[0], q(go)[1], 4, C.ink, '#fff', 1.5); }); });
      keys.forEach(function (k, i) { var p = pos(k), a = span(t, 0.3 + 0.25 * i, 0.9 + 0.25 * i), on = M[k].inside !== undefined, pulse = k === 'US' && t > 4.2 && t < 12 ? 1 + 0.12 * Math.sin(t * 6) : 1; fade(ctx, a * (B && !on ? 1 - 0.65 * B : 1), function () { K.dot(ctx, p[0], p[1], Math.max(3, size(k) * a * pulse), B && on ? C.greenMark : C.blueMark, '#fff', 1.8); }); });
      // below the map: what it says, as a small table that changes with the story
      var y0 = mh + 12, room = h - y0, list = B > 0.5 ? keys.filter(function (k) { return M[k].inside !== undefined; }) : near, cols = B > 0.5 ? list.length : list.length, cw = w / cols, mode = B > 0.5 ? 3 : t < 4.2 ? 0 : t < 8.6 ? 1 : 2; if (!mode) { list = keys; cols = list.length; cw = w / cols; }
      var title = ['Funds in the files in 2022', 'Moves with the US in the same month (1 is perfectly together)', 'Moves with the US of the month before', 'Share of gaps inside the range of 80%'][mode], val = function (k) { return mode === 0 ? M[k].files / M.US.files : mode === 1 ? M[k].same : mode === 2 ? Math.max(0, M[k].later) : M[k].inside; }, say = function (k) { return mode === 0 ? P.fmt(M[k].files) : mode === 3 ? pc(M[k].inside) : minus((mode === 1 ? M[k].same : M[k].later).toFixed(2)); }, s0 = [0.3, 4.4, 8.6, 13][mode], bh = room - sz * 2 - 40, base = h - sz - 6;
      T.words(ctx, title, 0, y0 + sz, w, { size: sz, weight: 700, color: C.ink }); list.forEach(function (k, i) { var a = span(t, s0 + 0.12 * i, s0 + 1 + 0.12 * i), x = cw * (i + 0.5), H = Math.max(2, bh * val(k) * a); T.box(ctx, x - cw * 0.3, base - sz - H, cw * 0.6, H, 3, [C.blueMark, C.blueInk, C.redMark, C.greenMark][mode]); fade(ctx, a, function () { text(ctx, say(k), x, base - sz - H + (mode === 3 ? sz + 9 : -5), { size: slim ? 10 : mode === 3 ? sz + 1 : sz - 1, weight: 700, align: 'center', color: mode === 3 ? '#fff' : C.ink }); }); text(ctx, slim ? k : { US: 'US', KR: 'Korea' }[k] || M[k].name, x, base, { size: slim ? 10.5 : list.length > 8 ? 10.5 : sz, align: 'center', color: C.ink }); }); if (mode === 3) line(ctx, [[0, base - sz - bh * 0.8], [w, base - sz - bh * 0.8]], C.ink, 1.4, [5, 5]);
    };
  });

  // 7. A hundred coins, seven years, and three hands that take some
  T.film('hundredcoins', 15, [[0, 'The textbook strategy starts in 2016 with a hundred dollars. It buys the best tenth of the funds and sells the worst.'], [2.4, 'Every month some coins leave. Some are lost on wrong bets, some pay for the trades, and some go to the lender.'], [9.8, 'After seven years ' + S.left + ' are left. The bets alone lost ' + S.lost[0] + ', the trades ' + S.lost[1] + ' and the borrowing ' + S.lost[2] + '.'], [12.2, 'A careful version trades little and keeps ' + S.careful + '. Doing nothing would have kept all hundred.']], function () {
    var u = T.dice(17), order = Array.from({ length: 100 }, function (_, i) { return [u(), i]; }).sort(function (a, b) { return a[0] - b[0]; }).map(function (a) { return a[1]; }), bins = [], home = []; S.lost.forEach(function (n, b) { for (var i = 0; i < n; i++) bins.push(b); }); bins = bins.map(function (b) { return [u(), b]; }).sort(function (a, b) { return a[0] - b[0]; }).map(function (a) { return a[1]; }); order.slice(0, bins.length).forEach(function (c, k) { home[c] = k; }); var place = [0, 0, 0], slot = bins.map(function (b) { return place[b]++; });
    var NAME = ['wrong bets', 'trades', 'the lender'], TONE = [C.redMark, '#d99a1e', '#8b79d6'];
    return function (ctx, w, h, t) {
      var sz = small(w), slim = w < 460, foot = 92, H = h - foot, side = Math.min(w * 0.52, H - 34), c = side / 10, r = c * 0.42, x0 = 0, y0 = 30, bx = side + w * 0.07, bw = w - bx, bh = (H - 8) / 3, year = 2016 + 6.9 * part(t, 2.4, 9.4), out = 0, seen = [0, 0, 0];
      text(ctx, String(Math.floor(year)), side / 2, 20, { size: sz + 5, weight: 700, align: 'center', color: C.ink });
      NAME.forEach(function (n, b) { var y = 8 + bh * b; T.box(ctx, bx, y, bw, bh - 12, 8, '#f3f2f8', TONE[b], 1.8); });
      for (var i = 0; i < 100; i++) { var X = x0 + c * (i % 10 + 0.5), Y = y0 + c * (Math.floor(i / 10) + 0.5), k = home[i], fresh = span(t, 0.2 + 0.013 * i, 0.5 + 0.013 * i); if (k === undefined) { T.coin(ctx, X, Y, r * fresh); continue; } var s = 2.5 + 6.7 * k / bins.length, a = part(t, s, s + 0.7), b = bins[k], cr = r * (slim ? 0.72 : 0.8), per = Math.max(1, Math.floor((bw - 16) / (cr * 2.15))), gx = bx + 10 + cr + (slot[k] % per) * cr * 2.15, gy = 8 + bh * b + bh - 12 - 9 - cr - Math.floor(slot[k] / per) * cr * 2.05; if (a > 0) { K.dot(ctx, X, Y, r * 0.86, null, T.THIN, 1.4); out++; } if (a >= 1) seen[b]++; var e = K.ease(a); T.coin(ctx, mix(X, gx, e), mix(Y, gy, e) - Math.sin(Math.PI * a) * 46, mix(r, cr, e) * fresh); }
      NAME.forEach(function (n, b) { text(ctx, n, bx + 10, 8 + bh * b + sz + 8, { size: sz + (slim ? 0 : 1), weight: 700, color: C.ink }); text(ctx, String(seen[b]), bx + bw - 10, 8 + bh * b + sz + 9, { size: sz + 5, weight: 700, align: 'right', color: C.ink }); });
      // three endings on one scale
      var L = slim ? 84 : 112, F = w - L - 40, y1 = H + 14; [['textbook', 100 - out, C.redMark, 0], ['careful', S.careful, C.blueMark, 12.2], ['doing nothing', 100, C.greenMark, 12.9]].forEach(function (q, j) { var a = j ? span(t, q[3], q[3] + 0.8) : 1, y = y1 + j * (foot - 12) / 3 + 6; if (!a) return; text(ctx, q[0], 0, y + 5, { size: sz, color: C.ink }); T.box(ctx, L, y - 7, Math.max(2, F * q[1] / 100 * a), 15, 3, q[2]); text(ctx, String(Math.round(q[1] * a)), L + F * q[1] / 100 * a + 7, y + 5, { size: sz, weight: 700, color: C.ink }); });
    };
  });

  // 8. Two rooms and one ball. Nobody sees the ball, so the chain guesses its room from the months that come in
  T.film('tworooms', 17, [[0, 'The market has two states, calm and stormy, and nobody can see which one it is in.'], [2.2, 'Each month a return comes in. After small ones the chain believes in calm, after a wild one in storm.'], [5.6, 'The states last. A calm month stays calm with ' + pc(S.stays[0]) + ', and a stormy one stays stormy with ' + pc(S.stays[1]) + '.'], [9.6, 'So today’s belief says how risky the next month is, and the careful strategy holds less in a storm.'], [14.4, 'A calm month has a risk of ' + pc(S.risk[0]) + ' a year, a stormy one of ' + pc(S.risk[1]) + '. From 2016 to 2022 the chain foresaw this a little better than GARCH.']], function () {
    var R = S.weather, n = R.length;
    return function (ctx, w, h, t) {
      var sz = small(w), slim = w < 460, H1 = h * 0.5, k = K.clamp((t - 2) / 12 * n, 0, n - 0.001), i = Math.floor(k), f = K.ease(k - i), p = mix(i ? R[i - 1][1] : R[0][1], R[i][1], f), storm = p > 0.5, cx = [w * 0.24, w * 0.76], cy = H1 * 0.52, r = Math.min(w * 0.17, H1 * 0.4);
      [[C.blue, 'calm'], ['#ffd9c7', 'storm']].forEach(function (q, j) { K.dot(ctx, cx[j], cy, r, q[0], (j ? storm : !storm) ? C.ink : null, 2.6); text(ctx, q[1], cx[j], cy + r + sz + 6, { size: sz + 2, weight: 700, align: 'center', color: C.ink }); }); T.sun(ctx, cx[0], cy - r * 0.42, r * 0.34, t * 0.5); T.cloud(ctx, cx[1], cy - r * 0.44, r * 0.5, '#7f81a3', t * 0.9);
      [[0, 1, -1], [1, 0, 1]].forEach(function (q) { var y = cy + q[2] * r * 0.3; T.arrow(ctx, cx[q[0]] + (q[0] ? -1 : 1) * (r + 6), y, cx[q[1]] + (q[1] ? -1 : 1) * (r + 6), y, 'rgba(36,36,74,.4)', 1.8); text(ctx, pc(1 - S.stays[q[0]]), w / 2, y - 7, { size: sz, align: 'center', color: C.ink }); }); fade(ctx, span(t, 5.6, 6.2), function () { cx.forEach(function (x, j) { T.tag(ctx, 'stays ' + pc(S.stays[j]), x, cy + r * 0.72, { size: sz, color: C.ink, ring: null }); }); });
      T.ball(ctx, mix(cx[0], cx[1], p), cy + r * 0.12 - Math.sin(Math.PI * p) * r * 0.5, slim ? 10 : 13, K.css(K.mix(P.rgb(C.blueMark), P.rgb(C.redMark), p))); text(ctx, String(2005 + Math.floor((i + 1) / 12.0001)), w / 2, sz + 6, { size: sz + 5, weight: 700, align: 'center', color: C.ink });
      var y0 = H1 + 26, bh = h - y0 - sz - 10, mid = y0 + bh * 0.5, X = function (j) { return w * (j + 0.5) / n; }; text(ctx, 'The market, month by month', 0, y0 - 2, { size: sz, weight: 700, color: C.ink }); line(ctx, [[0, mid], [w, mid]], T.THIN, 1.2);
      for (var j = 0; j <= i; j++) { var v = R[j][0], c = K.css(K.mix(P.rgb(C.blueMark), P.rgb(C.redMark), R[j][1])), H = v / 0.17 * bh * 0.5; ctx.fillStyle = c; ctx.fillRect(X(j) - w / n * 0.42, Math.min(mid, mid - H), w / n * 0.84, Math.max(1, Math.abs(H))); }
      [2008, 2012, 2016, 2020].forEach(function (y) { text(ctx, String(y), X((y - 2005) * 12), h - 3, { size: sz - 1, align: 'center' }); });
    };
  });

  // ---------- the five stages: smaller, one idea each ----------
  var tiny = function (w) { return w < 300 ? 11.5 : 13; };

  // 1. What the metric means: the order that was promised against the order that came
  T.film('promisedorder', 8.8, [[0, '']], function () {
    var good = [0, 1, 2, 3, 4], bad = [3, 0, 4, 1, 2], TONE = [C.blueMark, '#8390ea', '#b9bacd', '#eb9c88', C.redMark], NAME = ['best', '2nd', '3rd', '4th', 'worst'];
    return function (ctx, w, h, t) {
      var sz = tiny(w), top = sz + 14, low = h - sz * 3.7, step = (low - top) / 4, x0 = w * 0.24, x1 = w * 0.76, u = span(t, 5, 6.4), Y = function (i) { return mix(good[i], bad[i], u) * step + top; };
      text(ctx, 'promised', x0, sz + 1, { size: sz, weight: 700, align: 'center', color: C.ink }); text(ctx, 'what came', x1, sz + 1, { size: sz, weight: 700, align: 'center', color: C.ink });
      good.forEach(function (g, i) { var y = top + i * step, a = part(t, 1.2 + 0.25 * i, 2.4 + 0.25 * i), e = K.ease(a), Y1 = Y(i), xx = mix(x0, x1, e), yy = mix(y, Y1, e); text(ctx, NAME[i], x0 - 18, y + 4.5, { size: sz, align: 'right', color: C.ink }); if (a) line(ctx, [[x0, y], [xx, yy]], TONE[i], 3); T.ball(ctx, x0, y, 7.5, TONE[i]); if (a) T.ball(ctx, xx, yy, 7.5, TONE[i]); });
      var v = mix(1, 0, u); fade(ctx, span(t, 3.2, 3.8), function () { text(ctx, u < 0.5 ? 'Same order, rank correlation 1' : 'Mixed up, rank correlation 0, a coin', w / 2, h - sz * 1.2, { size: sz, weight: 700, align: 'center', color: v > 0.5 ? C.greenInk : C.redInk }); }); fade(ctx, span(t, 7.6, 8.2), function () { text(ctx, 'My forest of 2024 had −0.02', w / 2, h - 1, { size: sz, align: 'center', color: C.ink }); });
    };
  });

  // 2. A window walks through the years. The last seven stay locked until everything is decided
  T.film('walkingwindow', 10.7, [[0, '']], function () {
    return function (ctx, w, h, t) {
      var sz = tiny(w), n = 17, c = w / n, y = h * 0.36, H = Math.min(c * 1.5, h * 0.2), a = part(t, 1, 6.4), b = part(t, 8, 10.4), pos = t < 8 ? 3 + a * 6.999 : 10 + b * 6.999, k = Math.floor(pos), open = span(t, 7.2, 7.9); // years 2006 to 2022
      text(ctx, 'It learns from three years and is asked about the next', 0, sz + 1, { size: sz, weight: 700, color: C.ink });
      for (var i = 0; i < n; i++) { var sealed = i >= 10, learn = i >= k - 3 && i < k && t > 0.8, ask = i === k && t > 0.8 && (t < 7 || t > 8), done = i >= 3 && i < k && t > 0.8; T.box(ctx, i * c + 1.5, y, c - 3, H, 3, ask ? '#e7a92c' : learn ? C.blueMark : done ? '#cdd3f7' : sealed && open < 1 ? '#d8d7e2' : '#eceaf3'); if (sealed && open < 1 && !ask) fade(ctx, 1 - open, function () { var X = i * c + c / 2, Y = y + H * 0.56, q = Math.min(c * 0.2, 5); ctx.strokeStyle = C.ink; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(X, Y - q * 0.6, q * 0.75, Math.PI, 0); ctx.stroke(); ctx.fillStyle = C.ink; ctx.fillRect(X - q, Y - q * 0.6, 2 * q, q * 1.6); }); }
      [2006, 2010, 2016, 2022].forEach(function (v) { text(ctx, String(v), (v - 2006 + 0.5) * c, y + H + sz + 5, { size: sz, align: v === 2006 ? 'left' : v === 2022 ? 'right' : 'center' }); }); var z = y + H + sz * 2 + 16; [[C.blueMark, 'learns'], ['#e7a92c', 'is asked'], ['#d8d7e2', 'locked until the end']].reduce(function (x, q) { T.box(ctx, x, z - 9, 11, 11, 2, q[0]); text(ctx, q[1], x + 16, z + 1, { size: sz, color: C.ink }); ctx.font = K.font(sz); return x + 32 + ctx.measureText(q[1]).width; }, 0);
      text(ctx, t < 7.2 ? 'The last seven years stay locked.' : t < 8 ? 'Everything is written down. Now they open.' : 'Seven years that nobody had looked at.', 0, z + sz * 2 + 2, { size: sz, weight: 700, color: t < 7.2 ? C.ink : C.greenInk });
    };
  });

  // 3. Could the forest see a signal if there was one? Three coins of different size are buried, and a detector walks over them
  T.film('buriedcoins', 9.9, [[0, '']], function () {
    return function (ctx, w, h, t) {
      var sz = tiny(w), g = h * 0.42, X = [0.2, 0.52, 0.84].map(function (v) { return v * w; }), Q = S.planted, go = mix(-0.02, 1.0, part(t, 1.6, 8.8)) * w, near = 0;
      ctx.fillStyle = '#f3e7cf'; ctx.fillRect(0, g, w, h * 0.32); ctx.fillStyle = '#d9c7a0'; for (var i = 0; i < 70; i++) { ctx.beginPath(); ctx.arc((i * 73.7) % w, g + 6 + (i * 41.3) % (h * 0.32 - 10), 1.2, 0, 6.2832); ctx.fill(); }
      X.forEach(function (x, i) { var r = 5 + 95 * Q[i][0], y = g + h * 0.17; T.coin(ctx, x, y, r); var close = Math.max(0, 1 - Math.abs(go - x) / (w * 0.09)); if (close) near = Math.max(near, close * Q[i][1] / 0.11); for (var k = 0; k < 3; k++) fade(ctx, close * Math.min(1, Q[i][1] / 0.05) * (1 - k * 0.25) * (0.6 + 0.4 * Math.sin(t * 16 - k)), function () { ctx.strokeStyle = C.greenMark; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, r + 5 + k * 6, -2.4, -0.74); ctx.stroke(); }); var a = part(t, 1.6 + 7.2 * (x / w + 0.02) / 1.02, 2.2 + 7.2 * (x / w + 0.02) / 1.02); text(ctx, 'hidden ' + Q[i][0].toFixed(3), x, g + h * 0.32 + sz + 4, { size: sz, align: 'center' }); fade(ctx, a, function () { text(ctx, 'found ' + Q[i][1].toFixed(3), x, g + h * 0.32 + sz * 2.3 + 6, { size: sz, weight: 700, align: 'center', color: Q[i][1] > 0.05 ? C.greenInk : C.redInk }); }); });
      if (t < 9.3) { line(ctx, [[go - h * 0.18, g - h * 0.34], [go, g - 7]], C.ink, 3); T.box(ctx, go - 15, g - 9, 30, 6, 3, C.ink); K.dot(ctx, go - h * 0.18, g - h * 0.34, 6 + 4 * near, near > 0.3 ? C.greenMark : T.GREY, '#fff', 1.5); }
      text(ctx, t < 9 ? 'Can the forest find a signal that I hid myself?' : 'The strong ones yes, the weakest hardly.', 0, sz + 1, { size: sz, weight: 700, color: C.ink });
    };
  });

  // 4. Balloons that looked good until 2013, and what became of them in the unseen years
  T.film('sinkingballoons', 10.5, [[0, '']], function () {
    return function (ctx, w, h, t) {
      var sz = tiny(w), Q = S.gone, n = Q.length, c = w / n, base = h - sz * 2.6, top = sz * 2 + 20, u = span(t, 4.4, 7.4), r = Math.min(c * 0.32, h * 0.085), Y = function (v) { return base - r - (base - top - r) * K.clamp(v, -0.012, 0.05) / 0.05; }; line(ctx, [[0, base], [w, base]], C.ink, 2);
      text(ctx, t < 4.4 ? '2010 to 2013, the years I tuned on' : '2016 to 2022, unseen, as good as a coin', 0, sz + 1, { size: sz, weight: 700, color: t < 4.4 ? C.blueInk : C.redInk });
      Q.forEach(function (q, i) { var x = c * (i + 0.5), up = span(t, 0.4 + 0.18 * i, 1.6 + 0.18 * i), v = mix(q[1] * up, q[2], u), y = Y(Math.max(0, v)) + 2.5 * Math.sin(t * 1.6 + i) * (1 - u) * up, flat = mix(1, 0.72, u), col = i ? (u > 0.5 ? '#eb9c88' : '#a9b2f0') : (u > 0.5 ? C.redMark : C.blueMark); line(ctx, [[x, y + r * flat], [x + 2 * Math.sin(t * 2 + i), Math.min(base, y + r * flat + h * 0.12)]], T.GREY, 1.4); ctx.save(); ctx.translate(x, y); ctx.scale(1 + 0.1 * u, flat); T.ball(ctx, 0, 0, r, col); ctx.restore(); T.words(ctx, q[0], x, base + sz + 2, c - 2, { size: w < 330 ? 9.5 : 11, align: 'center', tall: 1.12, color: C.ink, weight: i ? 400 : 700 }); });
    };
  });

  // 5. Month after month twenty gaps fall into their range. In March 2020 most of them miss it, and the alarm rings
  T.film('alarmbell', 12.1, [[0, '']], function () {
    var A = S.alarm, n = A.length, u = T.dice(9), J = Array.from({ length: n * 20 }, function () { return [u(), u()]; });
    return function (ctx, w, h, t) {
      var sz = tiny(w), k = K.clamp((t - 0.4) / 11.4 * n, 0, n - 0.001), i = Math.floor(k), f = K.ease(Math.min(1, (k - i) * 1.7)), q = A[i], ring = q[1] < S.limit, foot = Math.max(58, h * 0.3), top = sz + 14, H = h - top - foot, mid = top + H / 2, R = H * 0.3, W = w * 0.8, inside = Math.round(20 * q[1]);
      text(ctx, q[0], 0, sz + 2, { size: sz + 1, weight: 700, color: C.ink }); text(ctx, pc(q[1]) + ' inside', W, sz + 2, { size: sz + 1, weight: 700, align: 'right', color: ring ? C.redInk : C.greenInk }); T.box(ctx, 0, mid - R, W, 2 * R, 5, ring ? '#ffd9c7' : '#ffe3a6', ring ? C.redMark : '#d99a1e', 1.6); line(ctx, [[0, mid], [W, mid]], T.THIN, 1.4);
      for (var j = 0; j < 20; j++) { var a = J[i * 20 + j], ok = j < inside, d = a[1] < 0.5 ? -1 : 1, y = ok ? mid + (a[1] - 0.5) * 1.7 * R : mid + d * (R + 6 + a[0] * (H * 0.2 - 8)), x = 9 + (W - 18) * ((j * 0.618 + a[0] * 0.05) % 1); T.ball(ctx, x, mix(mid, y, f), 4.6, ok ? C.blueMark : C.redMark); }
      T.bell2(ctx, w * 0.905, mid, Math.min(34, w * 0.1), ring ? 0.4 * Math.sin(t * 34) : 0, ring ? C.redMark : T.GREY);
      // the months so far, and the line below which somebody has to look
      var y1 = h - sz - 5, bh = foot - sz - 14, c = w / n; for (j = 0; j <= i; j++) { var s = A[j][1] * (j === i ? f : 1), low = A[j][1] < S.limit; T.box(ctx, c * j + 2, y1 - bh * s, c - 4, bh * s, 2, low ? C.redMark : '#a9b2f0'); if (low) text(ctx, A[j][0], K.clamp(c * (j + 0.5), 40, w - 40), h - 1, { size: sz, weight: 700, align: 'center', color: C.redInk }); } line(ctx, [[0, y1 - bh * S.limit], [w, y1 - bh * S.limit]], C.ink, 1.3, [5, 4]); text(ctx, 'alarm below ' + pc(S.limit), 0, h - 1, { size: sz, color: C.ink });
    };
  });
})();
