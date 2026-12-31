/* ledger-live.js: the causal ledger, line by line. The visitor puts circumstances into the books in any order and sees what each of them does to the difference.
   Nothing is estimated here: ledger-data.js holds the 256 estimates of each outcome, and bit j of their number says whether circumstance j is in. */
(function () {
  'use strict';
  var D = window.PNP_LEDGERDATA, root = document.querySelector('[data-live="ledger"]'); if (!D || !root) return;
  var P = window.PNP, K = window.PNP_K, C = P.C, UP = '#d99a1e', one = function (q) { return root.querySelector(q); }, words = one('.c-words'), what = 'sti', books = [], shown = null;
  var SAY = {
    sti: { title: 'Women with an infection, sore or discharge in the last year', unit: ' points', d: 1, more: 'report an infection, a sore or a discharge more often, by', top: 9 },
    care: { title: 'Women with fewer than 4 check-ups in the last pregnancy', unit: ' points', d: 1, more: 'miss the four check-ups of a pregnancy more often, by', top: 17 },
    home: { title: 'Women whose last child was born outside a facility', unit: ' points', d: 1, more: 'give birth outside a health facility more often, by', top: 9.5 },
    height: { title: 'Her height, which no husband can change', unit: ' cm', d: 2, more: 'are smaller, by', top: 0.42 }
  };
  var sign = function (v, d) { var t = Math.abs(v).toFixed(d); return (Number(t) === 0 ? '' : v < 0 ? '−' : '+') + t; }, size = function (v, d) { return Math.abs(v).toFixed(d); };
  var state = function (list) { return list.reduce(function (a, j) { return a | 1 << j; }, 0); };
  var marks = one('.lg-marks'); marks.innerHTML = D.players.map(function (p, j) { return '<label class="tick"><input type="checkbox" value="' + j + '">' + p[1] + '</label>'; }).join('');
  var boxes = [].slice.call(marks.querySelectorAll('input'));

  // the lines of the ledger: where each bar begins and ends
  function lines() {
    var o = D.outcomes[what], now = o.tau[0], mask = 0, out = [[0, now]];
    books.forEach(function (j) { mask |= 1 << j; out.push([now, o.tau[mask]]); now = o.tau[mask]; });
    return out;
  }
  function tell() {
    var o = D.outcomes[what], s = SAY[what], n = books.length, all = state(books), now = o.tau[all], se = o.se[all], low = now - 1.96 * se, high = now + 1.96 * se, sure = low > 0 || high < 0, t;
    if (!n) t = 'Women who were hurt ' + s.more + ' <strong>' + size(now, s.d) + s.unit + '</strong>. A simple table ends here. Now put the circumstances of their lives into the books, one after the other, and watch how much of the difference they take.';
    else if (n < 8) {
      var j = books[n - 1], was = o.tau[state(books.slice(0, -1))];
      t = '<strong>' + D.players[j][1] + '</strong> has just moved the difference by ' + sign(now - was, s.d) + s.unit + '. At another place in the order it would be another number, so I take the average over all 40,320 orders. That gives ' + sign(o.row[j], s.d) + ', and this is its row in my ledger.';
    } else t = {
      sti: 'All eight are in, and <strong>' + size(now, 1) + ' of ' + size(o.tau[0], 1) + ' points</strong> are still there. In the first wave of states it was ' + o.waves[0].toFixed(1) + ', in the second ' + o.waves[1].toFixed(1) + '. Among women who spoke to the same interviewer it’s ' + o.same[0].toFixed(1) + ', so my answer is 4 to 6 points. These circumstances don’t explain it.',
      care: 'All eight are in, and of ' + size(o.tau[0], 1) + ' points <strong>' + size(now, 1) + '</strong> are left, which may also be none, or nearly six. Most of the missed check-ups belong to where and how she lives. They need a clinic within reach, whatever else is done against violence.',
      home: 'All eight are in, and <strong>nothing is left</strong> of ' + size(o.tau[0], 1) + ' points. Where a child is born depends on the place, on money, schooling and marriage, and those also go with violence.',
      height: 'All eight are in, and <strong>' + size(now, 2) + ' cm</strong> are left of ' + size(o.tau[0], 2) + '. That’s how it has to be. She was grown up before he could hurt her, so a method that finds an effect here has overlooked something.'
    }[what];
    words.innerHTML = t; one('.lg-title').textContent = s.title;
    one('.lg-facts').innerHTML = [['Difference now', sign(now, s.d) + s.unit], ['Its 95% range', sign(low, s.d) + ' to ' + sign(high, s.d)], ['Told apart from zero', sure ? 'yes' : 'no']].map(function (r) { return '<div><dt>' + r[0] + '</dt><dd><b>' + r[1] + '</b></dd></div>'; }).join('');
    boxes.forEach(function (b, k) { b.checked = books.indexOf(k) >= 0; });
    one('.lg-all').disabled = n === 8; one('.lg-none').disabled = !n; go();
  }

  // every bar glides from where it was to where it belongs
  function target() { var o = D.outcomes[what], all = state(books), rows = lines(), out = {}; out.before = rows[0]; books.forEach(function (j, k) { out[j] = rows[k + 1]; }); out.after = [0, o.tau[all]]; out.se = [o.se[all], 0]; out.top = [SAY[what].top, 0]; return out; }
  var running = 0;
  function go() { var want = target(); if (K.calm || !shown) { shown = want; board.soon(); return; } var next = {}; Object.keys(want).forEach(function (k) { next[k] = shown[k] ? shown[k].slice() : [want[k][0], want[k][0]]; }); shown = next; if (!running) { running = 1; requestAnimationFrame(glide); } }
  function glide() { var want = target(), far = 0; Object.keys(want).forEach(function (k) { if (!shown[k]) shown[k] = want[k].slice(); want[k].forEach(function (v, i) { var d = v - shown[k][i]; far = Math.max(far, Math.abs(d) / SAY[what].top); shown[k][i] += d * 0.17; }); }); if (far < 0.002) { shown = want; running = 0; } board.draw(); if (running) requestAnimationFrame(glide); }

  var board = K.board(one('.lg-book'), function (ctx, W, H) {
    if (!shown) return; var s = SAY[what], o = D.outcomes[what], down = what === 'height', slim = W < 520, x0 = slim ? 124 : 214, top = shown.top[0], step = H / 10, h = Math.min(27, step * 0.64), f = slim ? 13 : 15.5;
    var range = down ? [-1.12, top] : what === 'sti' ? [0, top] : [-3, top], X = function (v) { return x0 + (W - x0 - 10) * (v - range[0]) / (range[1] - range[0]); };
    ctx.strokeStyle = 'rgba(36,36,74,.55)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(X(0), 4); ctx.lineTo(X(0), H - 4); ctx.stroke();
    var order = books.concat(D.players.map(function (_, j) { return j; }).filter(function (j) { return books.indexOf(j) < 0; }));
    var bar = function (a, b, y, color) { ctx.fillStyle = color; ctx.fillRect(Math.min(X(a), X(b)), y, Math.max(1.5, Math.abs(X(b) - X(a))), h); };
    var name = function (t, y, o) { K.text(ctx, t, 0, y + h * 0.72, { size: f, weight: o.bold ? 700 : 500, color: o.pale ? 'rgba(36,36,74,.48)' : C.ink }); };
    var number = function (t, a, b, y, o) { var right = Math.max(X(a), X(b)) + 7, wide = ctx.measureText(t).width; K.text(ctx, t, right, y + h * 0.72, { size: f, weight: o.bold ? 700 : 560, color: C.ink }); };
    var y = step * 0.18; name('Before', y, { bold: true }); bar(shown.before[0], shown.before[1], y, C.greyMark); number(sign(o.tau[0], s.d), 0, shown.before[1], y, { bold: true });
    order.forEach(function (j, k) {
      var yy = step * (k + 1.18), r = shown[j], is = books.indexOf(j) >= 0, title = slim ? D.players[j][1].replace('Husband’s school and work', 'His school, work').replace('Her childhood home', 'Childhood home') : D.players[j][1];
      name(title, yy, { pale: !is }); if (!is || !r) return;
      ctx.strokeStyle = 'rgba(36,36,74,.28)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(X(r[0]), yy - step + h); ctx.lineTo(X(r[0]), yy + h); ctx.stroke();
      bar(r[0], r[1], yy, Math.abs(r[1]) <= Math.abs(r[0]) ? C.blueMark : UP); var goal = target()[j]; number(sign(goal[1] - goal[0], s.d), r[0], r[1], yy, {});
    });
    var last = step * 9.18, e = shown.after[1], w = 1.96 * shown.se[0]; name(books.length === 8 ? 'After' : books.length ? 'So far' : 'Nothing in yet', last, { bold: true }); bar(0, e, last, C.redMark);
    ctx.strokeStyle = C.ink; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(X(e - w), last + h / 2); ctx.lineTo(X(e + w), last + h / 2); [e - w, e + w].forEach(function (v) { ctx.moveTo(X(v), last + h * 0.28); ctx.lineTo(X(v), last + h * 0.72); }); ctx.stroke();
    K.text(ctx, sign(o.tau[state(books)], s.d) + (slim ? '' : s.unit), Math.max(X(e + w), X(0)) + 8, last + h * 0.72, { size: f, weight: 700, color: '#a8432e' });
  });

  boxes.forEach(function (b, j) { b.addEventListener('change', function () { books = books.filter(function (k) { return k !== j; }); if (b.checked) books.push(j); tell(); }); });
  one('.lg-all').addEventListener('click', function () { var o = D.outcomes[what]; D.players.map(function (_, j) { return j; }).filter(function (j) { return books.indexOf(j) < 0; }).sort(function (a, b) { return Math.abs(o.row[b]) - Math.abs(o.row[a]); }).forEach(function (j) { books.push(j); }); tell(); });
  one('.lg-none').addEventListener('click', function () { books = []; tell(); });
  P.segmented(one('.kind'), function (v) { what = v; tell(); });
  P.fit(root, function () { board.size(); if (!root.dataset.ready) { tell(); root.dataset.ready = '1'; } });
})();
