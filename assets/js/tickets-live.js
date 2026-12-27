/* tickets-live.js: the art valuation project, to try out. Three questions.
   Let it guess you    seven questions of the survey. The model writes down its guess before each answer and learns from it (tickets.js)
   Set the ticket      what is offered, for how much, and whether the bill is paid
   Count the worth     five measures of what the exhibition was worth, times the number of visitors */
(function () {
  'use strict';
  var A = window.PNP_ART, root = document.querySelector('[data-live="tickets"]'); if (!A || !root) return;
  var P = window.PNP, K = window.PNP_K, C = P.C, D = A.D, one = function (q) { return root.querySelector(q); }, all = function (q) { return [].slice.call(root.querySelectorAll(q)); }, words = one('.c-words'), mode = 'guess';
  var pc = function (v) { return Math.round(100 * v) + '%'; }, rs = function (v) { return '₹' + P.fmt(Math.round(v)); }, mix = function (a, b, t) { return a + (b - a) * t; }, esc = function (t) { return t.replace(/&/g, '&amp;').replace(/</g, '&lt;'); };

  // ---------- 1. seven questions ----------
  var BIDS = [20, 50, 100], bid = BIDS[Math.floor(Math.random() * 3)], given = {}, at = 0, told = [], guess = null, now = null, was = null, moved = 1, last = 0;
  var FREE = { t: 'Neither. The free show is enough for me', v: 3 };
  var CARD = [
    [['Student and guest artists, curated panels with a guided tour, two workshops, a virtual tour, and three more editions for sure', 60], ['Only student artists, a simple display, no workshops, posts on social media, and nothing is promised', 30]],
    [['Renowned artists, professional light, live music, a catalogue, a symposium with four workshops, everything online, and a fund for ever', 100], ['Student and guest artists, a curated display, a workshop with a guided tour, a virtual tour, and three more editions for sure', 60]],
    [['Student and guest artists, a curated display, two workshops, everything online, and three more editions for sure', 30], ['Only student artists, but with professional light, live music and a catalogue, and a fund for ever', 100]]
  ];
  var ASK = [
    { key: 'interest', q: 'How close are you to art?', a: [['I make art myself', 5], ['I follow it', 4], ['Now and then', 3], ['Neutral', 2], ['Not at all', 1]] },
    { key: 'gave', q: 'Did you give money to a cultural cause in the past year?', note: 'A donation box counts, and so does crowdfunding.', a: [['Yes', 1], ['No', 0]] },
    { key: 'pocket', q: 'You are a student again. How much can you spend in a month?', note: 'Pocket money, in rupees. A meal outside costs about 300 here.', a: [['Under 2,000', 1000], ['2,000 to 5,000', 3500], ['5,001 to 10,000', 7500], ['10,001 to 20,000', 15000], ['More', 25000]] },
    { key: 'yes', fee: true, a: [['Yes', 1], ['No', 0]] }
  ].concat(CARD.map(function (c, t) { return { card: t, q: 'Entry by day stays free. Which evening would you take?', a: [[c[0][0], 1, c[0][1]], [c[1][0], 2, c[1][1]], [FREE.t, 3]] }; }));
  var everybody = A.stranger({}).curve([1, 1, 1]);

  function look() {
    var s = ASK[at]; guess = !s ? null : s.fee ? now.fee(bid) : s.card !== undefined ? now.card(s.card) : null;
    one('.ti-step').textContent = s ? 'Question ' + (at + 1) + ' of ' + ASK.length : 'That was all. Thank you!'; one('.ti-ask').textContent = !s ? 'Now it knows you a little' : s.fee ? 'Would you pay ₹' + bid + ' a year for student-run exhibitions like this one?' : s.q;
    one('.ti-note').textContent = !s ? 'Seven answers aren’t a person, of course. But they are what an organiser gets from one, on a good day.' : s.fee ? 'A small voluntary fee, only for culture. In the survey, the first letter of the mother’s name decided the amount. Here it’s luck.' : s.note || '';
    one('.ti-answers').innerHTML = s ? s.a.map(function (a, i) { return '<button type="button" data-i="' + i + '"' + (a[2] ? ' class="ti-night"' : '') + '>' + esc(a[0]) + (a[2] ? '<b>₹' + a[2] + '</b>' : '') + '</button>'; }).join('') : table();
    one('.ti-sealed').innerHTML = ['Fee', 'Card 1', 'Card 2', 'Card 3'].map(function (n, i) { var g = told[i], on = s && (s.fee ? 0 : s.card === undefined ? -1 : s.card + 1) === i; return '<div class="ti-slip' + (g ? ' open' : on ? ' on' : '') + '"><b>' + n + '</b><span>' + (g ? 'gave your answer ' + pc(g) : on ? 'written down' : 'not yet') + '</span></div>'; }).join('');
    say();
  }
  function table() { // what the seven answers changed: the chance of a curated evening for three tickets, before and after
    var a = everybody, b = now.curve([1, 1, 1]); return '<table class="ti-learnt"><caption>The chance that you would take a curated evening</caption><thead><tr><th scope="col">Ticket</th><th scope="col">When it knew nothing</th><th scope="col">Now</th></tr></thead><tbody>' + [30, 60, 100, 150].map(function (p) { return '<tr><th scope="row">₹' + p + '</th><td>' + pc(a[p / 5][1]) + '</td><td><b>' + pc(b[p / 5][1]) + '</b></td></tr>'; }).join('') + '</tbody></table>';
  }
  function say() {
    var s = ASK[at], seen = told.length, area = function (c) { return c.reduce(function (v, p, i) { return i ? v + 5 * (p[1] + c[i - 1][1]) / 2 : 0; }, 0); }, mine = now.curve([1, 1, 1]), t = '';
    if (!at) t = 'Answer seven questions of the real survey, only a little shortened! Before each of the last four, the model writes down what it expects of you, and you can see afterwards how well it knew you. Nothing you click leaves this page.';
    else if (s && !seen) t = 'So far it only knows who you are. For a curated evening at ₹60 it sees a chance of <strong>' + pc(mine[12][1]) + '</strong> that you would buy a ticket, and ' + pc(everybody[12][1]) + ' for somebody it knows nothing about.';
    else if (s) t = 'Its guess gave your last answer <strong>' + pc(told[seen - 1]) + '</strong>' + (seen === 1 ? '. ' : ', where luck would give 33%. ') + 'A curated evening at ₹60? It now sees a chance of <strong>' + pc(mine[12][1]) + '</strong> that you’d come.';
    else { var three = told.slice(1).reduce(function (a, b) { return a * b; }, 1), odds = three * 27; t = 'It gave your three cards together a chance of <strong>' + (100 * three).toFixed(1) + '%</strong>, and pure luck gives 3.7%. ' + (odds > 2 ? 'So you were no great mystery :)' : odds > 1 ? 'A little better than luck. You kept some secrets!' : 'You are a mystery to it, and I like that!') + ' On average, a curated evening would be worth about <strong>' + rs(area(mine)) + '</strong> to somebody who answers like you, if I stop counting at ₹150.'; }
    words.innerHTML = t;
  }
  function answer(i) {
    var s = ASK[at], v = s.a[i][1]; was = now ? now.curve([1, 1, 1]) : everybody;
    if (s.card !== undefined) { told.push(guess[v - 1]); given.cards = (given.cards || []).concat([v]); } else { if (s.fee) { told.push(v ? guess : 1 - guess); given.bid = bid; } given[s.key] = v; }
    at++; now = A.stranger(given); look(); moved = K.calm ? 1 : 0; last = 0; if (moved) you.soon(); else requestAnimationFrame(glide);
    var next = one('.ti-answers button') || one('.ti-again button'); if (next) next.focus({ preventScroll: true });
  }
  function glide(t) { if (!last) last = t; moved = Math.min(1, moved + (t - last) / 900); last = t; you.draw(); if (moved < 1) requestAnimationFrame(glide); }
  one('.ti-answers').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) answer(+b.dataset.i); });
  one('.ti-again button').addEventListener('click', function () { bid = BIDS[Math.floor(Math.random() * 3)]; given = {}; at = 0; told = []; was = null; now = A.stranger({}); look(); you.soon(); });

  function axes(ctx, W, H, o) {   // a plain ground with a few lines, and prices below it
    var x0 = o.left || 44, x1 = W - 12, y0 = H - 30, y1 = 14, X = function (v) { return x0 + (x1 - x0) * v / o.x; }, Y = function (v) { return y0 - (y0 - y1) * v / o.y; };
    o.ys.forEach(function (v) { ctx.strokeStyle = v ? 'rgba(36,36,74,.13)' : C.ink; ctx.lineWidth = v ? 1 : 1.6; ctx.beginPath(); ctx.moveTo(x0, Y(v)); ctx.lineTo(x1, Y(v)); ctx.stroke(); K.text(ctx, o.say(v), x0 - 8, Y(v) + 4, { align: 'right', size: 12.5 }); });
    o.xs.forEach(function (v) { K.text(ctx, '₹' + v, X(v), y0 + 20, { align: v === o.x ? 'right' : v ? 'center' : 'left', size: 12.5 }); }); return [X, Y];
  }
  function line(ctx, pts, color, w, dash) { ctx.strokeStyle = color; ctx.lineWidth = w; ctx.setLineDash(dash || []); ctx.beginPath(); pts.forEach(function (p, i) { ctx[i ? 'lineTo' : 'moveTo'](p[0], p[1]); }); ctx.stroke(); ctx.setLineDash([]); }
  var you = K.board(one('.ti-you'), function (ctx, W, H) {
    if (!now) return; var a = axes(ctx, W, H, { x: 150, y: 1, xs: [0, 50, 100, 150], ys: [0, 0.5, 1], say: pc }), X = a[0], Y = a[1], u = K.ease(moved), to = now.curve([1, 1, 1]), from = was || to, on = function (c) { return c.map(function (p) { return [X(p[0]), Y(p[1])]; }); };
    line(ctx, on(everybody), C.ink, 1.6, [5, 6]); if (was) line(ctx, on(was), '#b9c1f3', 3); var me = to.map(function (p, i) { return [p[0], mix(from[i][1], p[1], u)]; }); line(ctx, on(me), C.blueMark, 4);
    var v = me[12]; K.dot(ctx, X(60), Y(v[1]), 7, C.redMark, '#fff', 2.5); K.text(ctx, pc(v[1]) + ' at ₹60', X(60) + 12, Y(v[1]) + (v[1] > 0.88 ? 22 : -11), { size: 14, weight: 700, color: C.ink });
  });

  // ---------- 2. the ticket ----------
  var PARTS = [['people', 'People', ['Student artists', 'Guests and workshops', 'Renowned artists, symposium']], ['stage', 'Stage', ['Simple display', 'Curated, 3 editions sure', 'Light, live music, a fund']], ['online', 'Online', ['Posts', 'Virtual tour', 'Everything online']]], offer = { people: 1, stage: 1, online: 1 }, shown = 0, goal = null, step = 0;
  var SEEN = ['000', '111', '222', '112', '020'];
  one('.ti-parts').innerHTML = PARTS.map(function (p) { return '<div class="ti-part"><b>' + p[1] + '</b><div class="seg" role="group" aria-label="' + p[1] + '" data-part="' + p[0] + '">' + p[2].map(function (t, i) { return '<button type="button" data-value="' + i + '" aria-pressed="' + (i === 1) + '">' + t + '</button>'; }).join('') + '</div></div>'; }).join('');
  var price = P.slider('ti-price', function (v) { return v ? '₹' + v : 'free'; }, later), cost = P.slider('ti-cost', function (v) { return v ? '₹' + v : 'nothing'; }, later), talk = P.slider('ti-talk', function (v) { return v === 1 ? 'nothing' : '× ' + v.toFixed(2); }, later), crowd = P.slider('ti-people', function (v) { return P.fmt(v); }, later);
  function press() { all('.ti-parts .seg').forEach(function (g) { [].forEach.call(g.children, function (b) { b.setAttribute('aria-pressed', +b.dataset.value === offer[g.dataset.part] ? 'true' : 'false'); }); }); }
  one('.ti-parts').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; offer[b.parentNode.dataset.part] = +b.dataset.value; press(); later(); });
  one('.ti-tries').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; ['people', 'stage', 'online'].forEach(function (k, i) { offer[k] = +b.dataset.try[i]; }); press(); later(); });
  function desk() {
    var p = price(), c = cost(), f = talk(), r = A.evening(offer, p, c, f), code = '' + offer.people + offer.stage + offer.online, n = Math.round(100 * r.guests), lo = Math.round(100 * r.low), hi = Math.round(100 * r.high);
    goal = r; one('[data-n="buys"]').textContent = lo; one('[data-n="maybe"]').textContent = hi - lo;
    var t = p ? 'About <strong>' + n + ' of 100</strong> visitors would take this evening for ₹' + p + ', and it brings <strong>' + rs(r.money) + '</strong> per visitor of the exhibition. ' : 'At no price at all, about <strong>' + n + ' of 100</strong> would come. ';
    if (c) t += (p ? (r.sure > 0.995 ? 'The bill is paid, almost for sure. ' : r.sure < 0.005 ? 'The bill isn’t paid, almost for sure. ' : 'The bill of ₹' + c + ' is paid with a certainty of ' + pc(r.sure) + '. ') : '') + (r.lowest ? (r.lowest === p ? 'And this is the lowest ticket that pays it in nine of ten cases. I would print it!' : 'The lowest ticket that pays it in nine of ten cases is <strong>₹' + r.lowest + '</strong>.') : 'No ticket up to ₹100 pays it in nine of ten cases, so somebody else has to help.');
    if (SEEN.indexOf(code) < 0) t += ' Mind you, this mixture was on none of the cards, so the model puts it together from its parts.';
    words.innerHTML = t; one('.ti-facts').innerHTML = [['Guests, eight times in ten', lo + ' to ' + hi + ' of 100'], ['Money per visitor, eight times in ten', rs(r.moneyLow) + ' to ' + rs(r.moneyHigh)], ['Turned away from the hall', 'nobody']].map(function (v) { return '<div><dt>' + v[0] + '</dt><dd><b>' + v[1] + '</b></dd></div>'; }).join('');
    if (K.calm || !step) { shown = r.guests; step = 1; hall.soon(); } else requestAnimationFrame(walk); bill.soon();
  }
  function walk() { var d = goal.guests - shown; if (Math.abs(d) < 0.002) { shown = goal.guests; hall.draw(); return; } shown += d * 0.14; hall.draw(); requestAnimationFrame(walk); }
  var ORDER = (function () { var a = 7, u = function () { a = a * 48271 % 2147483647; return a / 2147483647; }, l = Array.from({ length: 100 }, function (_, i) { return [u() + (i % 20) * 0.012, i]; }); l.sort(function (x, y) { return x[0] - y[0]; }); var o = []; l.forEach(function (v, k) { o[v[1]] = k; }); return o; })();
  var hall = K.board(one('.ti-hall'), function (ctx, W, H) {
    if (!goal) return; var cols = W < 460 ? 20 : 25, rows = 100 / cols, w = W / cols, h = H / rows, s = Math.min(w / 17, h / 34), move = shown - goal.guests;
    for (var i = 0; i < 100; i++) { var k = ORDER[i] + 0.5, x = (i % cols + 0.5) * w, y = (Math.floor(i / cols) + 0.5) * h, sure = k < 100 * (goal.low + move), may = k < 100 * (goal.high + move); ctx.fillStyle = sure ? C.blueMark : may ? '#b9c1f3' : '#dcdbe4'; ctx.beginPath(); ctx.arc(x, y - 9 * s, 4.4 * s, 0, 6.2832); ctx.fill(); K.round(ctx, x - 5.2 * s, y - 3.4 * s, 10.4 * s, 16 * s, 5 * s); ctx.fill(); }
  });
  var bill = K.board(one('.ti-money'), function (ctx, W, H) {
    if (!goal) return; var f = talk(), c = cost(), a = axes(ctx, W, H, { x: 100, y: 60, xs: [0, 25, 50, 75, 100], ys: [0, 20, 40, 60], say: function (v) { return '₹' + v; } }), X = a[0], Y = a[1], up = [], mid = [], low = [];
    for (var p = 0; p <= 100; p += 5) { var g = A.guests(offer, p, f); up.push([X(p), Y(p * A.part(g, 0.9))]); low.push([X(p), Y(p * A.part(g, 0.1))]); mid.push([X(p), Y(p * A.mean(g))]); }
    ctx.fillStyle = 'rgba(100,116,229,.2)'; ctx.beginPath(); up.concat(low.slice().reverse()).forEach(function (q, i) { ctx[i ? 'lineTo' : 'moveTo'](q[0], q[1]); }); ctx.fill(); line(ctx, mid, C.blueMark, 3.5);
    if (c) { line(ctx, [[X(0), Y(c)], [X(100), Y(c)]], C.redMark, 2.4, [6, 6]); K.text(ctx, 'the bill', X(0) + 8, Y(c) - 8, { size: 13.5, weight: 700, color: '#a8432e' }); }
    if (goal.lowest) { line(ctx, [[X(goal.lowest), Y(0)], [X(goal.lowest), Y(c)]], C.greenMark, 2.6); K.dot(ctx, X(goal.lowest), Y(c), 6, C.greenMark, '#fff', 2); }
    K.dot(ctx, X(price()), Y(goal.money), 8, C.ink, '#fff', 2.5);
  });

  // ---------- 3. the worth ----------
  var STAIRS = [['Their time', 4, 'what people did'], ['The box', 3, 'on the day'], ['The careful bound', 1, 'first answers only'], ['The model, less talk', 2, 'divided by 1.35'], ['The model', 0, 'up to ₹150']], grown = 0, before = 0;
  var stairs = K.board(one('.ti-stairs'), function (ctx, W, H) {
    var slim = W < 520, x0 = 6, w = (W - 12) / 5, top = 118, y0 = H - (slim ? 60 : 48), Y = function (v) { return y0 - (y0 - 26) * v / top; }, n = crowd();
    STAIRS.forEach(function (s, i) { var u = K.ease(K.clamp(grown * 2.2 - i * 0.3, 0, 1)), v = D.worth[s[1]] * u, x = x0 + i * w, b = w - (slim ? 6 : 14); ctx.fillStyle = i ? C.blueMark : C.greenMark; ctx.globalAlpha = i ? 0.45 + 0.13 * i : 1; ctx.fillRect(x, Y(v), b, y0 - Y(v)); ctx.globalAlpha = 1;
      line(ctx, [[x + b / 2, Y(D.worthLow[s[1]] * u)], [x + b / 2, Y(D.worthHigh[s[1]] * u)]], C.ink, 2); K.text(ctx, rs(v), x + b / 2, Y(D.worthHigh[s[1]] * u) - 9, { align: 'center', size: slim ? 13 : 17, weight: 700, color: C.ink });
      var name = slim ? s[0].replace('The careful bound', 'Careful').replace('The model, less talk', 'Less talk').replace('The model', 'Model').replace('Their time', 'Time').replace('The box', 'Box') : s[0]; K.text(ctx, name, x + b / 2, y0 + 20, { align: 'center', size: slim ? 11.5 : 13.5, weight: 640, color: C.ink }); if (!slim) K.text(ctx, s[2], x + b / 2, y0 + 38, { align: 'center', size: 12 }); });
    line(ctx, [[x0, y0], [W - 6, y0]], C.ink, 1.6);
  });
  function grow(t) { if (!before) before = t; grown = Math.min(1, grown + (t - before) / 1500); before = t; stairs.draw(); if (grown < 1) requestAnimationFrame(grow); }
  function count() {
    var n = crowd(), w = D.worth; one('.ti-sum').innerHTML = [['On the careful step', rs(n * w[1])], ['What the model says', rs(n * w[0])], ['Already paid in time', rs(n * w[4])]].map(function (v) { return '<div><dt>' + v[0] + '</dt><dd><b>' + v[1] + '</b></dd></div>'; }).join('');
    words.innerHTML = 'Nobody bought a ticket, so no receipt says what it was worth. With ' + P.fmt(n) + ' visitors, the careful answer is <strong>' + rs(n * w[1]) + '</strong> a year. It counts only what people said yes to, and not a rupee more. And in time alone they had already paid ' + rs(n * w[4]) + ', without anybody asking them!';
    if (!grown) { if (K.calm) { grown = 1; stairs.soon(); } else { before = 0; requestAnimationFrame(grow); } } else stairs.soon();
  }

  function choose(v) { mode = v; ['guess', 'set', 'count'].forEach(function (m) { all('.for-' + m).forEach(function (n) { n.hidden = m !== v; }); }); show(); boards(); }
  var boards = function () { [you, hall, bill, stairs].forEach(function (b) { b.size(); }); }, wait = 0;
  P.segmented(one('.kind'), choose);
  function later() { cancelAnimationFrame(wait); wait = requestAnimationFrame(show); }
  function show() { if (mode === 'guess') { if (!now) { now = A.stranger({}); } look(); you.soon(); } else if (mode === 'set') desk(); else count(); root.dataset.ready = '1'; }
  P.fit(root, function () { boards(); if (!root.dataset.ready) show(); });
})();
