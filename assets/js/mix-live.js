/* mix-live.js: the marketing mix project, to try out. Three questions.
   Guess the test        five prices of the real experiment. The visitor, the sales history and the model all say what the volume did, then the tills open
   Plan a week           an everyday price and a promotion for one category, with ranges, and a maker who pays a part of the discount
   Share out the credit  an invented shop in which a letter does nothing, and six rules that thank it all the same */
(function () {
  'use strict';
  var X = window.PNP_MIX, root = document.querySelector('[data-live="mix"]'); if (!X || !root) return;
  var P = window.PNP, K = window.PNP_K, C = P.C, D = X.D, YOU = '#d99a1e', SUN = '#f0c35a', one = function (q) { return root.querySelector(q); }, all = function (q) { return [].slice.call(root.querySelectorAll(q)); }, words = one('.c-words'), mode = 'guess';
  var sign = function (v, d) { var t = Math.abs(v).toFixed(d === undefined ? 0 : d); return (Number(t) === 0 ? '' : v < 0 ? '−' : '+') + t; }, pc = function (v, d) { return sign(100 * v, d) + '%'; }, usd = function (v) { var r = Math.round(v / 100) * 100; return (r < 0 ? '−' : r > 0 ? '+' : '') + P.fmt(Math.abs(r)) + ' dollars'; };
  var facts = function (node, rows) { node.innerHTML = rows.map(function (r) { return '<div><dt>' + r[0] + '</dt><dd><b>' + r[1] + '</b></dd></div>'; }).join(''); };
  function line(ctx, pts, color, w, dash) { ctx.strokeStyle = color; ctx.lineWidth = w; ctx.setLineDash(dash || []); ctx.beginPath(); pts.forEach(function (p, i) { ctx[i ? 'lineTo' : 'moveTo'](p[0], p[1]); }); ctx.stroke(); ctx.setLineDash([]); }

  function label(ctx, s, x, y, o) { ctx.save(); ctx.lineJoin = 'round'; ctx.fillStyle = 'rgba(255,255,255,.9)'; var half = s.length * o.size * 0.27; ctx.fillRect(x - half, y - o.size * 0.86, 2 * half, o.size * 1.1); ctx.restore(); K.text(ctx, s, x, y, o); }

  // ---------- 1. the test ----------
  // a row of D.test: name, stores, the price in %, what the volume did in %, what the history says, what the model says
  var ROUNDS = 5, deck = [], at = 0, open = 0, last = 0, miss = [], guess = P.slider('mx-guess', function (v) { return v ? pc(v / 100) : 'nothing changed'; }, function () { scale.soon(); });
  function deal() { var seen = {}, d = D.test.slice(); for (var i = d.length - 1; i; i--) { var j = Math.floor(Math.random() * (i + 1)), t = d[i]; d[i] = d[j]; d[j] = t; } deck = d.filter(function (r) { if (seen[r[0]]) return false; seen[r[0]] = true; return true; }).slice(0, ROUNDS); at = 0; miss = []; open = 0; }
  var mean = function (k) { return miss.reduce(function (a, m) { return a + m[k]; }, 0) / (miss.length || 1); };
  function look() {
    var r = deck[at], done = open > 0, end = done && at === ROUNDS - 1, dearer = r[2] > 0; one('#mx-guess').disabled = done;
    one('.mx-step').textContent = 'Price ' + (at + 1) + ' of ' + ROUNDS; one('.mx-ask').textContent = r[0] + ', ' + Math.abs(r[2]).toFixed(0) + '% ' + (dearer ? 'dearer' : 'cheaper') + ' in ' + r[1] + ' stores';
    one('.mx-note').textContent = done ? 'The tills say ' + sign(r[3], 1) + '%.' : 'For forty weeks, while the other stores kept their price.'; one('.mx-go').textContent = !done ? 'Open the tills' : end ? 'Five new prices' : 'The next price';
    var long = Math.max(20, mean(0), mean(1), mean(2)); one('.mx-score').innerHTML = [['You', 0, YOU], ['The history', 1, C.redMark], ['My model', 2, C.blueMark]].map(function (s) { var v = miss.length ? mean(s[1]) : 0; return '<div class="tf-line"><span>' + s[0] + '</span><i style="width:' + (62 * v / long).toFixed(1) + '%;background:' + s[2] + '"></i><b>' + (miss.length ? v.toFixed(1) : '') + '</b></div>'; }).join('');
    if (!done && !miss.length) words.innerHTML = 'In May 1993 a supermarket chain in Chicago changed its everyday prices in some stores and left them alone in others, just to see what would happen. Five of these prices are waiting for you. <strong>Guess what the shoppers did!</strong> Then I open the tills.';
    else if (!done) words.innerHTML = 'So far you’re off by <strong>' + mean(0).toFixed(1) + ' points</strong> on average, the sales history by ' + mean(1).toFixed(1) + ' and my model by ' + mean(2).toFixed(1) + '. The next one?';
    else if (!end) words.innerHTML = 'You said ' + sign(guess()) + '%, the sales history says ' + sign(r[4]) + '%, my model ' + sign(r[5], 1) + '%. And the tills? <strong>' + sign(r[3], 1) + '%.</strong> ' + (Math.abs(r[3]) < 2 ? 'Nobody looked up from their trolley.' : (r[3] > 0) === dearer ? 'The wrong way round, even! That’s luck, and it is in every number like this.' : 'Less than one would think, isn’t it?');
    else { var y = mean(0), h = mean(1), m = mean(2); words.innerHTML = 'After five prices you’re off by <strong>' + y.toFixed(1) + ' points</strong>, the sales history by ' + h.toFixed(1) + ' and my model by ' + m.toFixed(1) + '. ' + (y < m ? 'You beat my model! Have you ever worked in a supermarket?' : y < h ? 'You know shoppers better than five years of their own receipts do.' : 'Don’t worry, the history believed it too.') + ' And now the funny part. Always saying “nothing changed” would have missed by ' + mean(3).toFixed(1) + '.'; }
    scale.soon();
  }
  one('.mx-go').addEventListener('click', function () {
    if (!open) { var r = deck[at]; miss.push([Math.abs(guess() - r[3]), Math.abs(r[4] - r[3]), Math.abs(r[5] - r[3]), Math.abs(r[3])]); open = K.calm ? 1 : 0.001; last = 0; look(); if (!K.calm) requestAnimationFrame(reveal); return; }
    if (at === ROUNDS - 1) deal(); else { at++; open = 0; } var g = one('#mx-guess'); g.value = 0; g.dispatchEvent(new Event('input')); look();
  });
  function reveal(t) { if (!last) last = t; open = Math.min(1, open + (t - last) / 1700); last = t; scale.draw(); if (open < 1) requestAnimationFrame(reveal); }
  var scale = K.board(one('.mx-scale'), function (ctx, W, H) {
    if (!deck.length) return; var r = deck[at], slim = W < 480, X0 = function (v) { return 22 + (W - 44) * (K.clamp(v, -40, 30) + 40) / 70; }, y = H * 0.56;
    line(ctx, [[X0(-40), y], [X0(30), y]], C.ink, 2); for (var v = -40; v <= 30; v += 10) { line(ctx, [[X0(v), y - (v ? 5 : 12)], [X0(v), y + (v ? 5 : 12)]], C.ink, v ? 1.4 : 2.4); if (!slim || v % 20 === 0) K.text(ctx, v ? sign(v) + '%' : 'no change', X0(v), y + 30, { align: 'center', size: slim ? 12 : 13.5 }); }
    var put = function (v, name, color, a, b, up) { var u = K.ease(K.clamp((open - a) / (b - a), 0, 1)); if (!u) return; var x = X0(v * u), h = up * 32; K.dot(ctx, x, y, 11, color, '#fff', 3); if (u < 1) return; line(ctx, [[x, y + (up < 0 ? -12 : 40)], [x, y + (up < 0 ? h : 40)]], color, 2); label(ctx, name + ' ' + sign(v, 1) + '%', K.clamp(x, 70, W - 70), up < 0 ? y + h - 6 : y + 56 + 17 * (up - 1), { align: 'center', size: slim ? 13 : 15, weight: 700, color: C.ink }); };
    put(r[5], 'model', C.blueMark, 0.3, 0.6, -2); put(r[4], 'history', C.redMark, 0, 0.35, -1);
    var g = X0(guess()); K.dot(ctx, g, y, 11, YOU, '#fff', 3); label(ctx, 'you', g, y - 17, { align: 'center', size: 15, weight: 700, color: C.ink });
    put(r[3], 'the tills', C.ink, 0.62, 1, 1);
  });

  // ---------- 2. a week ----------
  var KIND = D.kinds.map(function (k, i) { return [i, k]; }).filter(function (k) { return k[1].margin > 0.05; }).sort(function (a, b) { return a[1].name < b[1].name ? -1 : 1; }), pick = one('#mx-kind');
  pick.innerHTML = KIND.map(function (k) { return '<option value="' + k[0] + '"' + (k[1].id === 'coo' ? ' selected' : '') + '>' + k[1].name + '</option>'; }).join(''); pick.addEventListener('change', later);
  var change = P.slider('mx-change', function (v) { return v ? pc(v / 100) : 'as it is'; }, later), push = P.slider('mx-push', function (v) { return v ? v.toFixed(2) : 'none'; }, later), maker = P.slider('mx-maker', function (v) { return v ? v + '%' : 'nothing'; }, later), made = {}, hill = {};
  function paths() { var i = +pick.value, key = i + '/' + maker(); if (made.i !== i) { made = { i: i, at: [] }; for (var c = -10; c <= 10; c += 1) made.at.push([c, X.price(i, c / 100)]); } if (hill.key !== key) { hill = { key: key, at: [] }; for (var x = 0; x < 1.51; x += 0.1) hill.at.push([x, X.promotion(i, x, maker() / 100).dollars]); } }
  function plan() {
    var i = +pick.value, k = D.kinds[i], c = change(), x = push(), m = maker(), a = X.price(i, c / 100), b = X.promotion(i, x, m / 100), base = k.sales * k.margin; paths();
    var up = a.margin[1] > 0, t = '';
    if (!c) t = 'The price stays, and so does everything else. ';
    else t = k.name + ' ' + Math.abs(c) + '% ' + (c > 0 ? 'dearer' : 'cheaper') + ' moves the volume by <strong>' + pc(a.volume[1], 1) + '</strong> and the margin by <strong>' + pc(a.margin[1]) + '</strong>. ' + ((a.history.margin > 0) !== up ? 'The sales history would have told you the opposite! ' : 'The sales history agrees on the direction and promises ' + pc(a.history.margin) + '. ');
    if (x) t += 'The promotion sells <strong>' + pc(b.volume[1]) + '</strong> more, and ' + (b.sure > 0.95 ? 'the till is happy about it.' : b.sure < 0.05 ? 'the till loses money on it' + (m < 100 ? '. Ask the maker for more!' : ' all the same, since people stock up and stay away afterwards.') : 'nobody can say whether it pays.');
    words.innerHTML = t;
    facts(one('.mx-facts'), [['Sold in an ordinary week', P.fmt(Math.round(k.sales / 1000)) + ',000 dollars'], ['Of which margin', P.fmt(Math.round(base / 1000)) + ',000 dollars'], ['Margin at the new price, nine times in ten', c ? pc(a.margin[0]) + ' to ' + pc(a.margin[2]) : 'as it is'], ['Margin of the promotion a week', x ? usd(b.dollars[1]) : 'none'], ['Nine times in ten', x ? usd(b.dollars[0]).replace(' dollars', '') + ' to ' + usd(b.dollars[2]).replace(' dollars', '') : 'none'], ['A price cut pays from an elasticity of', '−' + (1 / k.margin).toFixed(1)]]);
    upper.soon(); lower.soon();
  }
  function frame(ctx, W, H, o) {
    var x0 = o.left || 54, x1 = W - 14, y0 = H - 30, y1 = 14, Xs = function (v) { return x0 + (x1 - x0) * (v - o.x[0]) / (o.x[1] - o.x[0]); }, Ys = function (v) { return y0 - (y0 - y1) * (v - o.y[0]) / (o.y[1] - o.y[0]); };
    P.ticks(o.y[0], o.y[1], 4).forEach(function (v) { if (Ys(v) > y0 + 1 || Ys(v) < y1 - 1) return; line(ctx, [[x0, Ys(v)], [x1, Ys(v)]], Math.abs(v) < 1e-9 ? C.ink : 'rgba(36,36,74,.13)', Math.abs(v) < 1e-9 ? 1.6 : 1); K.text(ctx, o.say(v), x0 - 8, Ys(v) + 4, { align: 'right', size: 12.5 }); });
    o.xs.forEach(function (v, i) { K.text(ctx, o.name(v), Xs(v), y0 + 20, { align: i === o.xs.length - 1 ? 'right' : i ? 'center' : 'left', size: 12.5 }); }); return [Xs, Ys];
  }
  function ribbon(ctx, F, rows, get, color, fill) { var up = rows.map(function (r) { return [F[0](r[0]), F[1](get(r)[2])]; }), low = rows.map(function (r) { return [F[0](r[0]), F[1](get(r)[0])]; }); ctx.fillStyle = fill; ctx.beginPath(); up.concat(low.reverse()).forEach(function (q, i) { ctx[i ? 'lineTo' : 'moveTo'](q[0], q[1]); }); ctx.fill(); line(ctx, rows.map(function (r) { return [F[0](r[0]), F[1](get(r)[1])]; }), color, 3.5); }
  var span = function (v) { var a = Math.min.apply(null, v), b = Math.max.apply(null, v), g = (b - a) * 0.06; return [a - g, b + g]; };
  var upper = K.board(one('.mx-price'), function (ctx, W, H) {
    if (!made.at) return; var ys = [0]; made.at.forEach(function (r) { ys.push(r[1].margin[0], r[1].margin[2], r[1].history.margin); }); var F = frame(ctx, W, H, { x: [-10, 10], y: span(ys), xs: [-10, -5, 0, 5, 10], say: function (v) { return pc(v); }, name: function (v) { return v ? sign(v) + '%' : 'price today'; } });
    ribbon(ctx, F, made.at, function (r) { return r[1].margin; }, C.blueMark, 'rgba(100,116,229,.2)'); line(ctx, made.at.map(function (r) { return [F[0](r[0]), F[1](r[1].history.margin)]; }), C.redMark, 3);
    var c = change(), a = X.price(+pick.value, c / 100); K.dot(ctx, F[0](c), F[1](a.history.margin), 6, C.redMark, '#fff', 2); K.dot(ctx, F[0](c), F[1](a.margin[1]), 8, C.ink, '#fff', 2.5);
  });
  var lower = K.board(one('.mx-promo'), function (ctx, W, H) {
    if (!hill.at) return; var ys = [0]; hill.at.forEach(function (r) { ys.push(r[1][0], r[1][2]); }); var F = frame(ctx, W, H, { x: [0, 1.5], y: span(ys), xs: [0, 0.5, 1, 1.5], left: 66, say: function (v) { return v ? sign(v / 1000, Math.abs(v) < 1000 || v % 1000 ? 1 : 0) + 'k' : '0'; }, name: function (v) { return v === 1 ? 'a strong week' : v ? String(v) : 'none'; } });
    ribbon(ctx, F, hill.at, function (r) { return r[1]; }, C.greenMark, 'rgba(43,155,136,.2)'); var x = push(); K.dot(ctx, F[0](x), F[1](X.promotion(+pick.value, x, maker() / 100).dollars[1]), 8, C.ink, '#fff', 2.5);
  });

  // ---------- 3. the credit ----------
  var RULES = [['first', 'First message'], ['last', 'Last message'], ['equal', 'The same for each'], ['fading', 'Recent ones more'], ['markov', 'Markov chain'], ['shapley', 'Shapley value']], now = null, shown = null, before = 0;
  var points = function (v) { return v ? '+' + v + ' buyers in 100' : 'nothing'; }, aim = P.slider('mx-aim', function (v) { return v === 100 ? 'the best customers' : v ? v + '% by love' : 'anybody'; }, later), letter = P.slider('mx-letter', points, later), display = P.slider('mx-display', points, later);
  function share() {
    var r = X.credit(aim() / 100, letter() / 100, display() / 100), rows = RULES.map(function (k) { return r.rules[k[0]]; }).concat([r.truth]), lo = Math.min.apply(null, rows.slice(0, 6).map(function (v) { return v[0]; })), hi = Math.max.apply(null, rows.slice(0, 6).map(function (v) { return v[0]; })), sum = r.truth[0] + r.truth[1] + r.truth[2];
    now = { rows: rows, all: r.all };
    words.innerHTML = 'The six rules thank the letter for <strong>' + lo.toFixed(0) + ' to ' + hi.toFixed(0) + '</strong> purchases. It really brought <strong>' + r.truth[0].toFixed(0) + '</strong>. ' + (!letter() && aim() >= 50 ? 'It only went to people who were on their way to the shelf anyway, and no rule can see that. ' : !letter() ? 'A letter that does nothing gets thanked even when it goes to anybody, just for having been there. ' : '') + 'All together they share out ' + r.all.toFixed(0) + ' purchases, although the three messages brought only ' + sum.toFixed(0) + '. Only a comparison with people who got no letter finds that out.';
    facts(one('.mx-sum'), [['Purchases that every rule shares out', r.all.toFixed(0)], ['Really brought by the three', sum.toFixed(0)], ['Would have come anyway', (r.all - sum).toFixed(0)]]);
    if (K.calm || !shown) { shown = rows.map(function (v) { return v.slice(); }); bars.soon(); } else { before = 0; requestAnimationFrame(glide); }
  }
  function glide() { var far = 0; now.rows.forEach(function (v, i) { v.forEach(function (x, j) { var d = x - shown[i][j]; far = Math.max(far, Math.abs(d)); shown[i][j] += d * 0.16; }); }); if (far < 0.05) shown = now.rows.map(function (v) { return v.slice(); }); bars.draw(); if (far >= 0.05) requestAnimationFrame(glide); }
  var bars = K.board(one('.mx-credit'), function (ctx, W, H) {
    if (!shown) return; var slim = W < 480, x0 = slim ? 116 : 150, h = (H - 34) / 7, most = 175, w = (W - x0 - 12) / most, col = [C.redMark, C.blueMark, SUN];
    shown.forEach(function (v, i) { var y = 4 + i * h + (i === 6 ? 22 : 0), x = x0, name = i < 6 ? RULES[i][1] : 'What they brought'; if (i === 6) line(ctx, [[0, y - 12], [W, y - 12]], 'rgba(36,36,74,.25)', 1); K.text(ctx, name, 0, y + h * 0.5 + 1, { size: slim ? 13 : 15, weight: i === 6 ? 700 : 560, color: C.ink });
      v.forEach(function (n, j) { ctx.fillStyle = col[j]; ctx.fillRect(x, y, Math.max(0, n * w), h * 0.72); if (n * w > 26) K.text(ctx, n.toFixed(0), x + n * w / 2, y + h * 0.5, { align: 'center', size: slim ? 13 : 15, weight: 700, color: j === 2 ? C.ink : '#fff' }); x += n * w; }); });
  });

  function choose(v) { mode = v; ['guess', 'plan', 'credit'].forEach(function (m) { all('.for-' + m).forEach(function (n) { n.hidden = m !== v; }); }); show(); boards(); }
  var boards = function () { [scale, upper, lower, bars].forEach(function (b) { b.size(); }); }, wait = 0;
  P.segmented(one('.kind'), choose);
  function later() { cancelAnimationFrame(wait); wait = requestAnimationFrame(show); }
  function show() { if (mode === 'guess') { if (!deck.length) deal(); look(); } else if (mode === 'plan') plan(); else share(); root.dataset.ready = '1'; }
  P.fit(root, function () { boards(); if (!root.dataset.ready) show(); });
})();
