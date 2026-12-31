/* lending-live.js: the lending desk, to try out. Four questions.
   Ask for a loan       three forests, two clocks and a price decide, and the letter says why (lending.js)
   Question the model   partial dependence: one answer moves, and everything else stays
   Walk the risk map    the same with two answers at once, as a landscape with a border between yes and no (lending-map.js)
   Set the fairness     what a stronger fairness term gives to each group, and what it costs */
(function () {
  'use strict';
  var R = window.PNP_LEND, root = document.querySelector('[data-live="lending"]'); if (!R || !root) return;
  var P = window.PNP, K = window.PNP_K, C = P.C, D = R.D, $ = function (i) { return document.getElementById(i); }, one = function (q) { return root.querySelector(q); }, all = function (q) { return [].slice.call(root.querySelectorAll(q)); }, words = one('.c-words'), mode = 'ask';
  var pc = function (v, d) { return (100 * v).toFixed(d === undefined ? 1 : d) + '%'; }, cap = function (t) { return t[0].toUpperCase() + t.slice(1); }, k = function (v) { return P.fmt(Math.round(v)) + ',000'; }, AMBER = '#d99a1e', TREES = [C.greenMark, C.blueMark, AMBER], PALE = '#f3b6a6';
  var SAY = { 'Random forest': 'the random forest', XGBoost: 'XGBoost', CatBoost: 'CatBoost' }, list = function (t) { return t.length < 2 ? t.join('') : t.slice(0, -1).join(', ') + ' and ' + t[t.length - 1]; };

  // ---------- 1. one application ----------
  var open = { s1: true }, now = null, said = null, from = null, went = 1, last = 0, years = function (v) { return v === 0 ? 'less than a year' : v === 1 ? '1 year' : v + ' years'; }, times = function (v) { return v === 0 ? 'none' : String(v); };
  var S = { credit: P.slider('ld-credit', k, later), months: P.slider('ld-months', function (v) { return v + ' months'; }, later), income: P.slider('ld-income', k, later), running: P.slider('ld-running', function (v) { return v ? P.fmt(1000 * v) : 'none'; }, later), goods: P.slider('ld-goods', function (v) { return v + '% of it'; }, later), job: P.slider('ld-job', years, later),
    s1: P.slider('ld-s1', bureau('s1'), later), s2: P.slider('ld-s2', bureau('s2'), later), s3: P.slider('ld-s3', bureau('s3'), later), loans: P.slider('ld-loans', times, later), refused: P.slider('ld-refused', times, later), asked: P.slider('ld-asked', times, later), id: P.slider('ld-id', years, later) }, lender = P.slider('ld-cap', function (v) { return v + '% a year'; }, later);
  function bureau(n) { return function (v) { return open[n] ? 'not known' : v.toFixed(2); }; }
  function person() { return { credit: 1000 * S.credit(), months: S.months(), income: 1000 * S.income(), running: 1000 * S.running(), goods: S.goods() / 100, job: S.job(), s1: open.s1 ? null : S.s1(), s2: open.s2 ? null : S.s2(), s3: open.s3 ? null : S.s3(), loans: S.loans(), refused: S.refused(), asked: S.asked(), id: S.id() }; }
  function leave(n, on) { open[n] = on; var b = one('.in-open[data-open="' + n + '"]'); b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.textContent = on ? 'Tell it after all' : 'Leave it open'; $('ld-' + n).disabled = on; $('ld-' + n).dispatchEvent(new Event('input')); }
  all('.in-open').forEach(function (b) { $('ld-' + b.dataset.open).disabled = !!open[b.dataset.open]; b.addEventListener('click', function () { leave(b.dataset.open, !open[b.dataset.open]); }); });
  var TRY = { calm: { credit: 400, months: 36, income: 200, running: 0, goods: 100, job: 9, s1: null, s2: 0.68, s3: 0.62, loans: 4, refused: 0, asked: 1, id: 11 }, torn: { credit: 550, months: 36, income: 140, running: 10, goods: 90, job: 2, s1: null, s2: 0.42, s3: 0.36, loans: 2, refused: 1, asked: 3, id: 5 }, no: { credit: 700, months: 48, income: 110, running: 20, goods: 80, job: 0.5, s1: null, s2: 0.14, s3: 0.16, loans: 1, refused: 4, asked: 5, id: 2 } };
  one('.ld-tries').addEventListener('click', function (e) { var b = e.target.closest('button'), t; if (!b) return; t = TRY[b.dataset.try]; Object.keys(t).forEach(function (n) { if (/^s\d$/.test(n)) { if (t[n] !== null) $('ld-' + n).value = t[n]; leave(n, t[n] === null); } else { $('ld-' + n).value = t[n]; $('ld-' + n).dispatchEvent(new Event('input')); } }); });

  var X = function (W, x0) { return function (p) { return x0 + (W - x0 - 14) * Math.pow(Math.min(p, 0.6) / 0.6, 0.55); }; }, mix = function (a, b, t) { return a + (b - a) * t; };
  function tree(ctx, x, y, color, s) { ctx.strokeStyle = C.ink; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 9 * s); ctx.stroke(); [[0, -17, 8.5], [-6, -12, 6], [6, -12, 6]].forEach(function (b) { K.dot(ctx, x + b[0] * s, y + b[1] * s, b[2] * s, color); }); }
  var votes = K.board(one('.ld-votes'), function (ctx, W, H) {
    if (!said) return; var slim = W < 460, x0 = slim ? 92 : 124, at = X(W, x0), rows = 4, gap = (H - 52) / rows, top = 26, u = K.ease(went), L = at(mix(from.limit, said.limit, u)), px = slim ? 12.5 : 14;
    ctx.fillStyle = 'rgba(58,142,124,.13)'; ctx.fillRect(x0, top, L - x0, gap * rows); ctx.fillStyle = 'rgba(225,93,66,.13)'; ctx.fillRect(L, top, W - L, gap * rows);
    ctx.strokeStyle = C.ink; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(L, top - 4); ctx.lineTo(L, top + gap * rows); ctx.stroke(); var right = L > W * 0.62; K.text(ctx, 'Limit of this loan ' + pc(said.limit), L + (right ? 6 : -4), 14, { size: px, weight: 700, align: right ? 'right' : 'left', color: C.ink });
    R.NAMES.concat('Together').forEach(function (n, i) {
      var y = top + gap * (i + 1) - 5, p = i < 3 ? mix(from.each[i], said.each[i], u) : mix(from.pd, said.pd, u), x = at(p); ctx.strokeStyle = '#24244a55'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(W, y); ctx.stroke(); K.text(ctx, n, 0, y - 6, { size: px, weight: i < 3 ? 500 : 700, color: C.ink });
      if (i < 3) tree(ctx, x, y, TREES[i], gap > 36 ? 1.05 : 0.86); else { ctx.fillStyle = C.ink; ctx.beginPath(); ctx.moveTo(x, y - 1); ctx.lineTo(x - 9, y - 17); ctx.lineTo(x + 9, y - 17); ctx.closePath(); ctx.fill(); }
      var far = x > W - 70 || (x < L && x + 58 > L && x - 51 > x0); K.text(ctx, pc(p), x + (far ? -18 : 18), y - 7, { size: px, weight: 700, align: far ? 'right' : 'left', color: C.ink });
    });
    [0.01, 0.05, 0.1, 0.2, 0.4].forEach(function (p) { K.text(ctx, Math.round(100 * p) + '%', at(p), H - 6, { size: slim ? 11.5 : 12.5, align: 'center' }); });
  });
  var clocks = K.board(one('.ld-clocks'), function (ctx, W, H) {
    if (!said) return; var n = now.months, x0 = 2, low = H - 24, top = 6, at = function (m) { return x0 + (W - 2 * x0) * m / n; }, y = function (v) { return low - (low - top) * v; }, f = said.fate;
    var area = function (a, b, color) { ctx.fillStyle = color; ctx.beginPath(); a.forEach(function (v, i) { ctx[i ? 'lineTo' : 'moveTo'](at(i), y(v)); }); for (var i = n; i >= 0; i--) ctx.lineTo(at(i), y(b[i])); ctx.closePath(); ctx.fill(); }, zero = f.runs.map(function () { return 0; }), one_ = zero.map(function () { return 1; }), mid = f.runs.map(function (v, i) { return v + f.early[i]; });
    area(f.runs, zero, C.blueMark); area(mid, f.runs, '#c5cdf8'); area(one_, mid, C.redMark); ctx.strokeStyle = C.ink; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(0, low); ctx.lineTo(W, low); ctx.stroke();
    for (var m = 0; m <= n; m += n > 36 ? 12 : 6) K.text(ctx, m ? (m === n || W < 460 ? String(m) : m + ' months') : 'today', at(m), H - 6, { size: 12.5, align: m ? (m === n ? 'right' : 'center') : 'left' });
  });
  function glide(t) { var d = last && t - last < 60 ? t - last : 16; last = t; went = Math.min(1, went + d / 520); votes.draw(); if (went < 1) requestAnimationFrame(glide); else last = 0; }

  one('.ld-why').innerHTML = Object.keys(D.topics).map(function (t) { return '<div class="ld-row" data-t="' + t + '"><span>' + t.replace(/^Your /, 'The ').replace('The short time in your present job', 'The time in the job').replace('The short history with us', 'The history with this lender').replace('How little of the loan is covered by the goods', 'What the goods cover') + '</span><div><i></i></div></div>'; }).join('');
  function ask() {
    now = person(); var was = said, c = lender() / 100; said = R.decide(now, c); var e = said.early, q = said.stays, n = now.months, alive = 1, f = { runs: [1], early: [0], bad: [0] };
    for (var m = 1; m <= n; m++) { var d = 1 - q[m] / q[m - 1]; f.bad.push(f.bad[m - 1] + alive * d); f.early.push(f.early[m - 1] + alive * (1 - d) * e[m - 1]); alive *= (1 - d) * (1 - e[m - 1]); f.runs.push(alive); } said.fate = f;
    var why = R.reasons(said.x), names = R.NAMES.map(function (x) { return SAY[x]; }), yes = names.filter(function (_, i) { return said.each[i] <= said.limit; }), no = names.filter(function (_, i) { return said.each[i] > said.limit; }), bad = why.filter(function (r) { return r[1] > 0.05; }).slice(0, 4);
    var price = said.fair >= 0.249 ? 'more than 25%' : pc(said.fair);
    words.innerHTML = said.verdict === 'yes' ? 'The desk says <strong>yes</strong>. All three forests stay below ' + pc(said.limit) + ', which is the highest risk that this loan can still pay for. Together they see a chance of ' + pc(said.pd) + ' that you get into difficulties, and a fair interest would be ' + price + ' a year.'
      : said.verdict === 'look' ? 'Here the desk <strong>calls a person</strong>. ' + cap(list(yes)) + (yes.length > 1 ? ' say' : ' says') + ' yes and ' + list(no) + (no.length > 1 ? ' say' : ' says') + ' no, although all three are about equally good. Nobody should be refused by a coin.'
        : 'The desk says <strong>no</strong>. Every forest sees more risk than the ' + pc(said.limit) + ' that this loan can carry, since it would need an interest of ' + price + ' a year to pay for itself.' + (bad.length ? ' The letter would name ' + bad.map(function (r) { return r[0].charAt(0).toLowerCase() + r[0].slice(1); }).join('; ') + '.' : '');
    var top = Math.max(1, Math.max.apply(null, why.map(function (r) { return Math.abs(r[1]); }))); why.forEach(function (r) { var i = one('.ld-row[data-t="' + r[0] + '"] i'), w = 50 * Math.abs(r[1]) / top; i.style.width = w.toFixed(1) + '%'; i.style.left = (r[1] > 0 ? 50 : 50 - w).toFixed(1) + '%'; i.style.background = r[1] > 0 ? C.redMark : C.blueMark; });
    one('.ld-why').setAttribute('aria-label', 'The strongest is ' + why.slice(0, 3).map(function (r) { return r[0]; }).join(', '));
    one('.ld-price').innerHTML = [['Instalment', P.fmt(Math.round(said.instalment / 100) * 100)], ['The old lender asked', pc(said.rate, 0)], ['Will probably last', Math.round(said.run.months) + ' months']].map(function (v) { return '<div><dt>' + v[0] + '</dt><dd><b>' + v[1] + '</b></dd></div>'; }).join('');
    [['runs', f.runs[n]], ['early', f.early[n]], ['bad', f.bad[n]]].forEach(function (v) { one('[data-n="' + v[0] + '"]').textContent = Math.round(100 * v[1]); });
    from = was ? { limit: mix(from.limit, was.limit, K.ease(went)), pd: mix(from.pd, was.pd, K.ease(went)), each: was.each.map(function (v, i) { return mix(from.each[i], v, K.ease(went)); }) } : said; went = K.calm || !was ? 1 : 0; clocks.soon(); if (went) votes.soon(); else if (!last) requestAnimationFrame(glide);
  }

  // ---------- 2. partial dependence ----------
  var Q = { months: ['Length of the loan', function (v) { return v + ' months'; }], credit: ['Amount', function (v) { return P.fmt(Math.round(v / 1000)) + 'k'; }], s2: ['Second bureau score', function (v) { return v.toFixed(2); }], s3: ['Third bureau score', function (v) { return v.toFixed(2); }], job: ['Years in the job', function (v) { return String(Math.round(10 * v) / 10); }], goods: ['Goods over credit', function (v) { return Math.round(100 * v) + '%'; }], income: ['Income', function (v) { return P.fmt(Math.round(v / 1000)) + 'k'; }], running: ['Other instalments', function (v) { return P.fmt(Math.round(v / 1000)) + 'k'; }], refused: ['Earlier refusals', String], loans: ['Earlier loans', String], asked: ['Enquiries in a year', String], id: ['Years with the same ID', String] }, chosen = 's2', mine = [], shown = null, slid = 1, last2 = 0;
  one('.ld-questions').innerHTML = Object.keys(Q).map(function (n) { return '<button type="button" data-q="' + n + '" aria-pressed="' + (n === chosen) + '">' + Q[n][0] + '</button>'; }).join('');
  one('.ld-questions').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; chosen = b.dataset.q; all('.ld-questions button').forEach(function (n) { n.setAttribute('aria-pressed', n === b ? 'true' : 'false'); }); show(); });
  var many = D.importance[0][1]; one('.ld-miss').innerHTML = D.importance.slice(0, 7).map(function (r) { return '<div class="bar-row"><span>' + r[0].replace(/^Your /, 'The ').replace('How little of the loan is covered by the goods', 'What the goods cover').replace('The short time in your present job', 'The time in the job').replace('The short history with us', 'The history with this lender').replace('How your present and earlier loans are going', 'How other loans are going').replace(' you had before', ' before') + '</span><div><i class="b" style="width:' + Math.max(1, 78 * r[1] / many).toFixed(1) + '%"></i><b>' + (100 * r[1]).toFixed(1) + '</b></div></div>'; }).join('');
  var curve = K.board(one('.ld-curve'), function (ctx, W, H) {
    if (!shown) return; var c = shown.c, u = K.ease(slid), slim = W < 460, x0 = 44, low = H - 34, top = 14, high = shown.high, A = c.at, a0 = A[0], a1 = A[A.length - 1], x = function (v) { return x0 + (W - x0 - 12) * (v - a0) / (a1 - a0); }, y = function (v) { return low - (low - top) * Math.min(v, high) / high; }, px = slim ? 12 : 13.5;
    for (var g = 0; g <= high + 1e-9; g += high > 0.32 ? 0.1 : 0.05) { ctx.strokeStyle = '#24244a22'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x0, y(g)); ctx.lineTo(W, y(g)); ctx.stroke(); K.text(ctx, Math.round(100 * g) + '%', x0 - 8, y(g) + 4, { size: px, align: 'right' }); }
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, x0 + (W - x0) * u + 1, H); ctx.clip();
    ctx.fillStyle = 'rgba(243,182,166,.5)'; ctx.beginPath(); c.high.forEach(function (v, i) { ctx[i ? 'lineTo' : 'moveTo'](x(A[i]), y(v)); }); for (var i = A.length - 1; i >= 0; i--) ctx.lineTo(x(A[i]), y(c.low[i])); ctx.closePath(); ctx.fill();
    [[c.mean, C.redMark, 4], [mine, C.blueMark, 4]].forEach(function (l) { ctx.strokeStyle = l[1]; ctx.lineWidth = l[2]; ctx.beginPath(); l[0].forEach(function (v, i) { ctx[i ? 'lineTo' : 'moveTo'](x(A[i]), y(v)); }); ctx.stroke(); }); ctx.restore();
    var v = K.clamp(shown.at === null ? a0 : shown.at, a0, a1); if (shown.at !== null && u > 0.98) { K.dot(ctx, x(v), y(shown.pd), 8, C.blueMark, '#fff', 2.5); var far = x(v) > W - 120; K.text(ctx, 'you, ' + pc(shown.pd), x(v) + (far ? -14 : 14), y(shown.pd) - 12, { size: px + 1, weight: 700, align: far ? 'right' : 'left', color: C.ink }); }
    var step = Math.ceil(A.length / (slim ? 4 : 7)); A.forEach(function (q, i) { if (i % step === 0) K.text(ctx, Q[chosen][1](q), x(q), H - 10, { size: px, align: i ? 'center' : 'left' }); });
  });
  function sweep(t) { var d = last2 && t - last2 < 60 ? t - last2 : 16; last2 = t; slid = Math.min(1, slid + d / 900); curve.draw(); if (slid < 1) requestAnimationFrame(sweep); else last2 = 0; }
  function ice() {
    var a = person(), c = D.curves[chosen], new_ = !shown || shown.q !== chosen; mine = R.own(a, chosen, c.at); var pd = R.risk(R.row(a)).pd, most = Math.max.apply(null, c.high.concat(mine, pd)); shown = { q: chosen, c: c, at: a[chosen], pd: pd, high: Math.ceil(most * 20 + 0.2) / 20 };
    var m = c.mean, hi = m.indexOf(Math.max.apply(null, m)), lo = m.indexOf(Math.min.apply(null, m)), own = Math.max.apply(null, mine) - Math.min.apply(null, mine);
    words.innerHTML = 'If everybody gave the same answer to <strong>' + Q[chosen][0].toLowerCase() + '</strong>, the average risk would be lowest at ' + Q[chosen][1](c.at[lo]) + ' (' + pc(m[lo]) + ') and highest at ' + Q[chosen][1](c.at[hi]) + ' (' + pc(m[hi]) + '). For you alone, this one answer could move the risk by ' + (100 * own).toFixed(1) + ' points.';
    if (new_ && !K.calm && root.dataset.ready) { slid = 0; if (!last2) requestAnimationFrame(sweep); } else { slid = 1; curve.soon(); }
  }

  // ---------- 3. the risk map ----------
  var M = window.PNP_MAP, two = 'length', land = null, seen = '', bare = function (n) { return function (v) { return Q[n][1](v); }; }, steps = function (a, b, n) { return Array.from({ length: n }, function (_, i) { return a + (b - a) * i / (n - 1); }); };
  Q.scores = ['All bureau scores', function (v) { return v.toFixed(2); }];
  var PAIRS = { length: ['Bureau scores and length', 'months', 6, 60, 'scores', 0.05, 0.78], amount: ['Amount and length', 'months', 6, 60, 'credit', 50000, 1500000], income: ['Amount and income', 'income', 40000, 400000, 'credit', 50000, 1500000], goods: ['Bureau scores and goods', 'goods', 0.6, 1.1, 'scores', 0.05, 0.78], job: ['Bureau scores and job', 'job', 0, 25, 'scores', 0.05, 0.78], refused: ['Refusals and earlier loans', 'loans', 0, 10, 'refused', 0, 8] };
  one('.ld-pairs').innerHTML = Object.keys(PAIRS).map(function (n) { return '<button type="button" data-p="' + n + '" aria-pressed="' + (n === two) + '">' + PAIRS[n][0] + '</button>'; }).join('');
  one('.ld-pairs').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; two = b.dataset.p; all('.ld-pairs button').forEach(function (n) { n.setAttribute('aria-pressed', n === b ? 'true' : 'false'); }); show(); });
  var place = function (a, n) { if (n !== 'scores') return a[n]; var s = [a.s1, a.s2, a.s3].filter(function (v) { return v !== null; }); return s.length ? s.reduce(function (u, v) { return u + v; }, 0) / s.length : null; };
  var frame = function (W, H) { var x0 = W < 460 ? 42 : 56; return [x0, 6, W - x0 - 4, H - 54]; };
  var map = K.board(one('.ld-map'), function (ctx, W, H) {
    if (!land) return; var f = frame(W, H), border = M.level(land, 0, land.over), x = f[0], y = f[1], w = f[2], h = f[3], q = PAIRS[two], slim = W < 460, px = slim ? 12 : 13.5, taken = []; M.paint(ctx, x, y, w, h, land);
    (Math.max.apply(null, land.z) - Math.min.apply(null, land.z) > 0.12 ? [0.03, 0.05, 0.08, 0.12, 0.18, 0.25, 0.35, 0.5] : [0.02, 0.03, 0.04, 0.05, 0.06, 0.07, 0.08, 0.09, 0.1, 0.11, 0.12, 0.14, 0.16, 0.18, 0.21, 0.25, 0.3, 0.4]).forEach(function (v, i) { var l = M.level(land, v); if (!l.length) return; M.draw(ctx, x, y, w, h, l, 'rgba(36,36,74,.62)', 1.1); M.label(ctx, x, y, w, h, l, Math.round(100 * v) + '%', 0.2 + 0.1 * (i % 5), px - 1, taken, border); });
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); M.draw(ctx, x, y, w, h, border, '#ffffff', 8); M.draw(ctx, x, y, w, h, border, C.ink, 4); ctx.restore();
    for (var i = 0; i <= 4; i++) { if (slim && i % 2) continue; K.text(ctx, Q[q[1]][1](mixed(q[2], q[3], i / 4, q[1])), x + w * i / 4, y + h + 19, { size: px, align: i === 0 ? 'left' : i === 4 ? 'right' : 'center' }); K.text(ctx, Q[q[4]][1](mixed(q[5], q[6], i / 4, q[4])), x - 7, y + h - h * i / 4 + (i === 4 ? 11 : i ? 4 : 0), { size: px - 1, align: 'right' }); }
    K.text(ctx, '→  ' + Q[q[1]][0].toLowerCase() + ',   ↑  ' + Q[q[4]][0].toLowerCase(), x, H - 8, { size: px, weight: 640, color: C.ink });
    if (land.me) { var X = x + w * land.me[0], Y = y + h * (1 - land.me[1]); K.dot(ctx, X, Y, 10, '#fff', C.ink, 3); var far = X > x + w - 96; K.text(ctx, 'you', X + (far ? -17 : 17), Y + 5, { size: px + 2, weight: 700, align: far ? 'right' : 'left', color: '#fff' }); ctx.strokeStyle = C.ink; }
  });
  function mixed(a, b, t, n) { var v = a + (b - a) * t; return n === 'months' ? Math.round(v) : n === 'refused' || n === 'loans' ? Math.round(v) : v; }
  function walk() {
    var a = person(), q = PAIRS[two], c = lender() / 100, key = JSON.stringify([two, c, Object.keys(a).filter(function (n) { return n !== q[1] && n !== q[4] && !(q[4] === 'scores' && /^s\d$/.test(n)); }).map(function (n) { return a[n]; }), q[4] === 'scores' ? [a.s1 === null, a.s2 === null, a.s3 === null] : 0]);
    if (key !== seen) { land = R.map(a, q[1], q[4], steps(q[2], q[3], q[1] === 'months' ? 28 : q[1] === 'loans' ? 11 : 33), steps(q[5], q[6], q[4] === 'refused' ? 9 : 31), c); land.usual = 0.0807; land.low = Math.min(0.05, Math.min.apply(null, land.z)); land.high = Math.max(0.2, Math.max.apply(null, land.z)); seen = key; }
    var u = place(a, q[1]), v = place(a, q[4]), d = R.decide(a, c); land.me = u === null || v === null ? null : [K.clamp((u - q[2]) / (q[3] - q[2]), 0, 1), K.clamp((v - q[5]) / (q[6] - q[5]), 0, 1)];
    var good = land.over.filter(function (o) { return o <= 0; }).length / land.over.length;
    words.innerHTML = 'On this map only <strong>' + Q[q[1]][0].toLowerCase() + '</strong> and <strong>' + Q[q[4]][0].toLowerCase() + '</strong> move. You stand at a risk of ' + pc(d.pd) + ', and ' + (d.verdict === 'yes' ? 'the desk says yes.' : d.verdict === 'no' ? 'the desk says no.' : 'the three forests don’t agree, so a person looks.') + ' ' + (good > 0.995 ? 'Wherever you walk here, it would stay a yes.' : good < 0.005 ? 'These two answers alone can’t turn it into a yes.' : 'On ' + pc(good, 0) + ' of the map you would get your loan.');
    one('.ld-here').innerHTML = [['Your risk here', pc(d.pd)], ['This loan can carry', pc(d.limit)], ['The desk says', d.verdict === 'look' ? 'a person looks' : d.verdict]].map(function (r) { return '<div><dt>' + r[0] + '</dt><dd><b>' + r[1] + '</b></dd></div>'; }).join(''); map.soon();
  }
  function set(n, v) { // a place on the map becomes an answer. All known bureau scores move together
    if (n === 'scores') { var some = ['s1', 's2', 's3'].filter(function (s) { return !open[s]; }); if (!some.length) { leave('s2', false); some = ['s2']; } some.forEach(function (s) { $('ld-' + s).value = v; $('ld-' + s).dispatchEvent(new Event('input')); }); return; }
    $('ld-' + n).value = n === 'credit' || n === 'income' ? v / 1000 : n === 'goods' ? 100 * v : v; $('ld-' + n).dispatchEvent(new Event('input'));
  }
  function to(u, v) { var q = PAIRS[two]; set(q[1], mixed(q[2], q[3], K.clamp(u, 0, 1), q[1])); set(q[4], mixed(q[5], q[6], K.clamp(v, 0, 1), q[4])); }
  (function (cv) {
    var held = false, go = function (e) { var p = K.at(cv, e), f = frame(map.W, map.H); to((p[0] - f[0]) / f[2], 1 - (p[1] - f[1]) / f[3]); };
    cv.addEventListener('pointerdown', function (e) { if (e.pointerType === 'mouse') { held = true; cv.setPointerCapture(e.pointerId); go(e); } }); cv.addEventListener('pointermove', function (e) { if (held) go(e); }); ['pointerup', 'pointercancel'].forEach(function (n) { cv.addEventListener(n, function () { held = false; }); });
    cv.addEventListener('click', go); // a finger taps, so that the page can still be scrolled over the map
    cv.addEventListener('keydown', function (e) { var d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (!d || !land || !land.me) return; e.preventDefault(); to(land.me[0] + d[0] * (PAIRS[two][1] === 'months' ? 0.112 : 0.05), land.me[1] + d[1] * 0.05); });
  })(one('.ld-map'));

  // ---------- 4. fairness ----------
  var F = D.fair, mu = P.slider('ld-mu', function (v) { return F.mu[v] ? String(F.mu[v]) : 'off'; }, later), share = P.slider('ld-share', function (v) { return pc(F.share[v], 0) + ' of all'; }, later), ORDER = ['Women', 'Men', 'Under 30', '30 to 44', '45 to 61', '62 and over'], put = null, goal = null, came = 1, last3 = 0;
  var groups = K.board(one('.ld-groups'), function (ctx, W, H) {
    if (!goal) return; var slim = W < 460, px = slim ? 13 : 14.5, x0 = slim ? 84 : 108, a = 0.6, x = function (v) { return x0 + (W - x0 - 18) * (K.clamp(v, a, 1.15) - a) / 0.55; }, low = H - 28, gap = low / 6, u = K.ease(came);
    for (var g = 0.6; g < 1.11; g += 0.1) { ctx.strokeStyle = '#24244a22'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x(g), 0); ctx.lineTo(x(g), low); ctx.stroke(); K.text(ctx, Math.round(100 * g) + '%', x(g), H - 6, { size: px - 1, align: g > 0.99 ? 'right' : 'center' }); }
    ctx.strokeStyle = C.ink; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x(0.8), 0); ctx.lineTo(x(0.8), low); ctx.stroke();
    ORDER.forEach(function (n, i) { var y = gap * (i + 0.5), p = mix(put[i][0], goal[i][0], u), q = mix(put[i][1], goal[i][1], u); K.text(ctx, n, 0, y, { size: px, weight: 640, base: 'middle', color: C.ink }); ctx.strokeStyle = '#24244a33'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x(Math.min(p, q, 1)), y); ctx.lineTo(x(Math.max(p, q, 1)), y); ctx.stroke(); K.dot(ctx, x(q), y, 9, '#fff', C.ink, 2.4); K.dot(ctx, x(p), y, 8, p < 0.8 ? C.redMark : C.blueMark, '#fff', 2); if (i === 2) { ctx.strokeStyle = '#24244a33'; ctx.lineWidth = 1; } });
  });
  function settle(t) { var d = last3 && t - last3 < 60 ? t - last3 : 16; last3 = t; came = Math.min(1, came + d / 600); groups.draw(); if (came < 1) requestAnimationFrame(settle); else last3 = 0; }
  function fair() {
    var m = F.mu[mu()], s = F.share[share()], rows = F.rows.filter(function (r) { return r[0] === m && r[1] === s; }), at = {}; rows.forEach(function (r) { at[r[2]] = r; }); var next = ORDER.map(function (n, i) { var kin = i < 2 ? ORDER.slice(0, 2) : ORDER.slice(2); return [R.others(at, kin, n, 3), R.others(at, kin, n, 4)]; }), most = Math.max.apply(null, ORDER.slice(2).map(function (n) { return at[n][3]; }));
    var a = F.all.filter(function (r) { return r[0] === m && r[1] === s; })[0], b = F.all.filter(function (r) { return r[0] === 0 && r[1] === s; })[0], low = ORDER.filter(function (_, i) { return next[i][0] < 0.8; }), worst = next[2][0], lost = b[3] - a[3];
    words.innerHTML = (m ? 'With a term of <strong>μ = ' + m + '</strong>' : 'Without any help') + ', and ' + pc(s, 0) + ' approved, people under 30 hear yes ' + pc(worst, 0) + ' as often as everybody else (and ' + pc(at['Under 30'][3] / most, 0) + ' as often as the oldest, who hear it most). ' + (low.length ? '<strong>' + list(low) + '</strong> ' + (low.length > 1 ? 'fall' : 'falls') + ' below four fifths, although nobody ever told the model an age or a gender.' : '<strong>Every group</strong> stays above four fifths.') + (m ? ' The price is ' + (lost > 0.0005 ? 'that ' + pc(lost) + ' of the defaults that the model would have caught slip through.' : 'nothing that this exam could notice.') : '') + (m === F.chosen ? ' This is the strength I use.' : '');
    one('.ld-facts').innerHTML = [['Defaults caught', pc(a[3])], ['Bad among approved', pc(a[4])], ['Ranking (AUC)', a[2].toFixed(3)]].map(function (v) { return '<div><dt>' + v[0] + '</dt><dd><b>' + v[1] + '</b></dd></div>'; }).join('');
    put = goal ? put.map(function (v, i) { return [mix(v[0], goal[i][0], K.ease(came)), mix(v[1], goal[i][1], K.ease(came))]; }) : next; came = K.calm || !goal ? 1 : 0; goal = next; if (came) groups.soon(); else if (!last3) requestAnimationFrame(settle);
  }

  function choose(v) { mode = v; ['ask', 'curve', 'map', 'fair'].forEach(function (m) { all('.for-' + m).forEach(function (n) { n.hidden = m !== v; }); }); show(); [votes, clocks, curve, map, groups].forEach(function (b) { b.size(); }); }
  P.segmented(one('.kind'), choose);
  var wait = 0; function later() { cancelAnimationFrame(wait); wait = requestAnimationFrame(show); }
  function show() { (mode === 'ask' ? ask : mode === 'curve' ? ice : mode === 'map' ? walk : fair)(); root.dataset.ready = '1'; }
  P.fit(root, function () { [votes, clocks, curve, map, groups].forEach(function (b) { b.size(); }); if (!root.dataset.ready) show(); });
})();
