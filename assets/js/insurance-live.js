/* insurance-live.js: the underwriting desk, to try out. Three questions.
   Assess a driver              the influence diagram decides about one policy (insurance.js)
   Follow the evidence          the Bayesian network, forwards and backwards
   Look at the whole portfolio  10,000 possible years, and what scarce capital changes */
(function () {
  'use strict';
  var R = window.PNP_RISK, root = document.querySelector('[data-live="insurance"]'); if (!R || !root) return;
  var P = window.PNP, K = window.PNP_K, C = P.C, D = R.D, $ = function (i) { return document.getElementById(i); }, one = function (q) { return root.querySelector(q); }, all = function (q) { return [].slice.call(root.querySelectorAll(q)); }, words = one('.c-words'), mode = 'driver';
  var euro = function (v) { return (v < 0 ? '−€' : '€') + P.fmt(Math.round(Math.abs(v))); }, percent = function (v, d) { return (100 * v).toFixed(d || 0) + '%'; }, cap = function (t) { return t[0].toUpperCase() + t.slice(1); };
  var DO = ['give a reward', 'accept the usual terms', 'charge more', 'add an excess', 'decline'], SHORT = ['a reward', 'as usual', 'dearer', 'an excess', 'no'], LONG = ['10% off the price', 'nothing changes', '15% on top', 'the first €300 of a claim', 'a friendly no'];

  // ---------- 1. one driver ----------
  var open = {}, chosen = -1, said = null, scores = Object.assign({}, D.scores), from = null, to = null, moved = 1, flow = 0;
  var age = P.slider('in-age', function (v) { return open.age ? 'open' : v; }, later), years = P.slider('in-years', function (v) { return open.years ? 'open' : v === 1 ? '1 year' : v + ' years'; }, later), worth = P.slider('in-value', function (v) { return open.value ? 'open' : '€' + v + ',000'; }, later), times = P.slider('in-times', function (v) { return v === 100 ? 'the usual one' : Math.abs(v - 100) + '% ' + (v > 100 ? 'above' : 'below') + ' the usual'; }, later);
  function driver() {
    if (!open.age && !open.years && years() > age() - 18) { $('in-years').value = age() - 18; $('in-years').dispatchEvent(new Event('input')); } // nobody gets a licence before 18
    var pick = function (id) { return $(id).value === '' ? undefined : $(id).value; }, power = pick('in-power');
    return { age: open.age ? undefined : age(), years: open.years ? undefined : years(), value: open.value ? undefined : 1000 * worth(), power: power === undefined ? undefined : Number(power), cover: pick('in-cover'), area: pick('in-area'), payment: pick('in-payment'), times: times() / 100 };
  }
  function past() { var a = $('in-n1').value, b = $('in-n2').value; return a === '' && b === '' ? null : [Number(a), Number(b)]; }
  function picture(r, w, j) { // the numbers that stand in the diagram
    var t = r.terms[j], n = r.rate.reduce(function (a, b) { return a + b; }, 0); return { often: n, much: t.cost / n, price: t.paid, year: t.cost, stays: t.stay, moved: r.moved ? (r.moved[0] * (r.plain[0] + r.plain[1]) + r.moved[1] * (r.plain[2] + r.plain[3])) / (r.plain[0] + r.plain[1] + r.plain[2] + r.plain[3]) : 0, u: t.u, w: w, total: R.value(t.u, w) };
  }
  function between(a, b, t) { var o = {}; Object.keys(b).forEach(function (k) { o[k] = Array.isArray(b[k]) ? b[k].map(function (v, i) { return a[k][i] + (v - a[k][i]) * t; }) : a[k] + (b[k] - a[k]) * t; }); return o; }
  var map = K.board(one('.in-map'), function (ctx, W, H) {
    if (!to) return; var s = between(from, to, K.ease(moved)), left = Object.keys(said.told).filter(function (k) { return k !== 'times' && said.told[k] === undefined; }).length, j = said.show;
    R.diagram(ctx, W, H, { driver: left ? (7 - left) + ' of 7 answers' : '7 answers', past: said.past ? 'risk × ' + s.moved.toFixed(2) : 'not asked', often: s.often.toFixed(2) + ' a year', much: euro(s.much), price: j === 4 ? 'nothing' : euro(s.price), year: j === 4 ? 'not ours' : euro(s.year), stays: percent(s.stays), terms: SHORT[j], u: s.u, w: s.w, total: s.total }, { flow: moved < 1 ? flow : 0 });
  });
  var last = 0; function glide(t) { var d = last && t - last < 60 ? t - last : 16; last = t; moved = Math.min(1, moved + d / 750); flow += d / 1500; map.draw(); if (moved < 1) requestAnimationFrame(glide); else last = 0; }

  one('.in-key').innerHTML = R.NAMES.map(function (n) { return '<span data-w="' + n + '"><i class="dot" style="background:' + R.TONE[n] + '"></i>' + cap(n) + ' <b></b></span>'; }).join('');
  one('.in-terms').innerHTML = DO.map(function (a, j) { return '<button type="button" data-term="' + j + '"><span class="t"><b>' + cap(a) + '</b><small>' + LONG[j] + '</small></span><span class="line">' + R.NAMES.map(function (n) { return '<i style="background:' + R.TONE[n] + '"></i>'; }).join('') + '</span><span class="s"></span></button>'; }).join('');
  one('.in-terms').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; chosen = Number(b.dataset.term) === said.best ? -1 : Number(b.dataset.term); show(); });
  var INFO = { margin: 'euros a year, with an aversion to risk', loyalty: 'the chance that they stay', fairness: 'how close the payment is to the risk', 'bad year': 'the chance of a claim above €5,000', injuries: 'the chance that somebody gets hurt', certainty: 'how much the forests agree' };
  one('.in-weights .in-ask').innerHTML = R.NAMES.map(function (n, i) { return '<div class="ctl"><label for="in-w' + i + '">' + cap(n) + ' <output for="in-w' + i + '"></output></label><input type="range" id="in-w' + i + '" min="0" max="100" step="1" value="' + Math.round(D.scores[n]) + '"><small>' + INFO[n] + '</small></div>'; }).join('');
  R.NAMES.forEach(function (n, i) { P.slider('in-w' + i, function (v) { return v + ' points'; }, function () { scores[n] = Number($('in-w' + i).value); if (!R.NAMES.some(function (m) { return scores[m] > 0; })) scores[n] = 1; later(); }); });
  one('.in-weights .redo').addEventListener('click', function () { scores = Object.assign({}, D.scores); R.NAMES.forEach(function (n, i) { $('in-w' + i).value = Math.round(D.scores[n]); $('in-w' + i).dispatchEvent(new Event('input')); }); scores = Object.assign({}, D.scores); show(); });
  all('.in-open').forEach(function (b) { b.addEventListener('click', function () { var k = b.dataset.open; open[k] = !open[k]; b.setAttribute('aria-pressed', open[k] ? 'true' : 'false'); b.textContent = open[k] ? 'Tell it after all' : 'Leave it open'; var s = b.parentNode.querySelector('input'); s.disabled = !!open[k]; s.dispatchEvent(new Event('input')); show(); }); });
  ['in-cover', 'in-power', 'in-area', 'in-payment', 'in-n1', 'in-n2'].forEach(function (i) { $(i).addEventListener('change', function () { if (/in-n/.test(i)) { var o = $(i === 'in-n1' ? 'in-n2' : 'in-n1'); if (this.value === '') o.value = ''; else if (o.value === '') o.value = '0'; } show(); }); });

  var YEARS = [['Somebody gets hurt', C.ink], ['Damage to others', C.redMark], ['Only their own car', C.blueMark], ['A quiet year', '#d5d6e2']], share = [0, 0, 0, 100];
  var dots = K.board(one('.in-hundred'), function (ctx, W, H) { var cols = W < 420 ? 20 : 25, rows = 100 / cols, g = Math.min(W / cols, H / rows), r = g * 0.36, i = 0; share.forEach(function (n, k) { for (var m = 0; m < n; m++, i++) K.dot(ctx, g * (i % cols + 0.5), g * (Math.floor(i / cols) + 0.5), r, YEARS[k][1]); }); });
  function whole(v) { var f = v.map(function (x) { return Math.floor(100 * x); }), left = 100 - f.reduce(function (a, b) { return a + b; }, 0); v.map(function (x, i) { return [100 * x - f[i], i]; }).sort(function (a, b) { return b[0] - a[0]; }).slice(0, left).forEach(function (o) { f[o[1]]++; }); return f; }
  var asked = 0;
  function drive() {
    var d = driver(), n = past(), key = JSON.stringify([d, n]), w = R.weights(scores); if (!said || said.key !== key) { said = R.assess(d, n); said.key = key; said.told = d; said.past = n; }
    var v = said.scored(w), b = R.best(v), rank = v.map(function (x, i) { return [x, i]; }).sort(function (x, y) { return y[0] - x[0]; }), unit = w[0] > 0.02 ? R.euros(w) : 0, j = chosen < 0 ? b : chosen, t = said.terms[j]; said.best = b; said.show = j;
    var behind = function (x) { return unit ? euro((v[b] - x) * unit) : (v[b] - x).toFixed(3); }, left = ['age', 'years', 'value', 'power', 'cover', 'area', 'payment'].filter(function (k) { return d[k] === undefined; }).length, small = v[b] - rank[1][0] < 0.006, n1 = said.rate.reduce(function (x, y) { return x + y; }, 0);
    words.innerHTML = 'The desk would <strong>' + DO[b] + (b === 3 ? ' of €300' : '') + '</strong>' + (small ? ', although it’s a close call with “' + DO[rank[1][1]] + '”' : '') + '. ' + (left ? 'With ' + (left === 7 ? 'all questions' : left === 1 ? 'one question' : left + ' questions') + ' open, the network thinks of ' + P.fmt(said.people) + ' likely drivers and weighs each of them. On average they claim ' : 'Somebody like this claims ') + n1.toFixed(2) + ' times a year and costs ' + euro(said.terms[1].cost) + ', which is more than ' + percent(said.place) + ' of all customers, and they pay ' + euro(said.price) + ', of which ' + euro(said.price * (1 - R.S.expenses) - D.fee) + ' is left for claims.' + (chosen >= 0 ? ' You’d rather ' + DO[j] + '? On the scale of the desk this costs ' + behind(v[j]) + (t.stay && j !== 4 ? ', and the customer stays with a chance of ' + percent(t.stay) : '') + '.' : '');
    all('.in-terms button').forEach(function (n, i) { var u = said.terms[i].u, top = i === b; n.setAttribute('aria-pressed', i === j ? 'true' : 'false'); n.classList.toggle('top', top); [].forEach.call(n.querySelectorAll('.line i'), function (s, k) { s.style.width = (100 * u[k] * w[k]).toFixed(2) + '%'; }); n.querySelector('.s').innerHTML = '<b>' + v[i].toFixed(3) + '</b><small>' + (top ? 'the advice' : behind(v[i]) + ' behind') + '</small>'; });
    all('.in-key [data-w]').forEach(function (s, i) { s.querySelector('b').textContent = percent(w[i]); });
    share = whole(said.years); dots.soon(); one('.in-hundred').setAttribute('aria-label', 'A hundred possible years. ' + YEARS.map(function (y, i) { return y[0] + ': ' + share[i]; }).join(', ') + '.'); one('.in-hundred-key').innerHTML = YEARS.map(function (y, i) { return '<span><i class="dot" style="background:' + y[1] + '"></i>' + y[0] + ' <b>' + share[i] + '</b></span>'; }).join('');
    var c = d.cover !== undefined && d.years !== undefined ? R.card(d, said.price) : null; one('.in-card').innerHTML = c ? 'The card with three questions knows less, but it is faster. ' + c.path.map(function (p) { return p[0] + ' <b>' + (p[1] ? 'Yes' : 'No') + '.</b>'; }).join(' ') + ' It would <b>' + DO[c.action] + '</b>' + (c.action === b ? ', too.' : '.') : 'The card with three questions needs the cover and the years with a licence.';
    var a = picture(said, w, j); from = to ? between(from, to, K.ease(moved)) : a; to = a; moved = K.calm || !root.dataset.ready ? 1 : 0; if (moved) map.soon(); else requestAnimationFrame(glide);
    clearTimeout(asked); var note = one('.in-worth'); if (n) note.innerHTML = 'What the register says moves the expected claims from ' + (said.plain[0] + said.plain[1] + said.plain[2] + said.plain[3]).toFixed(2) + ' to ' + n1.toFixed(2) + ' a year.'; else asked = setTimeout(function () { var q = said.asking(w); note.innerHTML = unit ? 'Is it worth looking into a claims register? Here the answer is worth <b>€' + q.worth.toFixed(q.worth < 10 ? 1 : 0) + '</b>, since in ' + percent(q.changes) + ' of the cases it would change the terms.' : 'In ' + percent(q.changes) + ' of the cases, a look into a claims register would change the terms.'; }, root.dataset.ready ? 160 : 0);
  }

  // ---------- 2. the network ----------
  var box = one('.in-net'), told = {}, COLUMNS = [['age', 'area'], ['experience', 'car value', 'power'], ['cover', 'payment', 'past claims'], ['price', 'risk class'], ['own claim', 'liability claim', 'injury', 'cost']], usual = {}, NAME = { experience: 'years with a licence', power: 'strength of the car', 'car value': 'value of the car', 'own claim': 'claim for the own car', 'liability claim': 'damage to others', injury: 'somebody hurt', cost: 'cost of the year', area: 'drives mostly in or on' };
  var TRY = { scratch: { 'own claim': 1 }, young: { age: 0, payment: 1 }, dear: { cost: 3 }, '': {} };
  COLUMNS.forEach(function (list) {
    var c = document.createElement('div'); c.className = 'in-col'; list.forEach(function (n) {
      usual[n] = R.ask(n, {}); var q = document.createElement('div'); q.className = 'in-node'; q.dataset.node = n; q.innerHTML = '<h4>' + cap(NAME[n] || n) + '</h4>' + D.net[n].states.map(function (s, i) { return '<button type="button" data-state="' + i + '" aria-pressed="false"><span>' + s + '</span><i><u></u><em style="left:' + percent(usual[n][i], 1) + '"></em></i><b></b></button>'; }).join(''); c.appendChild(q);
    }); box.appendChild(c);
  });
  box.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; var n = b.closest('.in-node').dataset.node, i = Number(b.dataset.state); if (told[n] === i) delete told[n]; else told[n] = i; show(); });
  one('.in-tries').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) { told = Object.assign({}, TRY[b.dataset.try]); show(); } });
  var links = []; R.NODES.forEach(function (n) { D.net[n].parents.forEach(function (p) { links.push([p, n]); }); });
  var web = K.board(one('.in-net canvas'), function (ctx, W) {
    if (getComputedStyle(box).display !== 'grid' || W < 800) return; var o = box.getBoundingClientRect(), at = {}; all('.in-node').forEach(function (q) { var r = q.getBoundingClientRect(); at[q.dataset.node] = [r.left - o.left, r.top - o.top, r.width, r.height]; });
    links.forEach(function (l) { // from the side of one box to the side of the next, or around the outside within a column
      var a = at[l[0]], b = at[l[1]], hot = l[0] in told || l[1] in told, same = Math.abs(a[0] - b[0]) < 8; ctx.strokeStyle = hot ? C.redMark : '#24244a4d'; ctx.lineWidth = hot ? 2 : 1.3; ctx.beginPath();
      var ya = a[1] + a[3] * 0.5, yb = b[1] + b[3] * 0.5; if (same) { var x = a[0] + a[2], k = 12 + 5 * (links.indexOf(l) % 3); ctx.moveTo(x, ya); ctx.bezierCurveTo(x + k, ya, x + k, yb, x, yb); } else { var x0 = a[0] < b[0] ? a[0] + a[2] : a[0], x1 = a[0] < b[0] ? b[0] : b[0] + b[2], m = (x0 + x1) / 2; ctx.moveTo(x0, ya); ctx.bezierCurveTo(m, ya, m, yb, x1, yb); } ctx.stroke();
    });
  });
  function net() {
    var most = null, now = {}, some = Object.keys(told), text = function (n, i) { return cap(NAME[n] || n) + ': ' + D.net[n].states[i]; };
    R.NODES.forEach(function (n) { now[n] = R.ask(n, told); if (!(n in told) && n !== 'cost') now[n].forEach(function (p, i) { var far = Math.abs(p - usual[n][i]); if (!most || far > most.far) most = { far: far, n: n, i: i, p: p }; }); });
    all('.in-node').forEach(function (q) { var n = q.dataset.node; q.classList.toggle('told', n in told); [].forEach.call(q.querySelectorAll('button'), function (b, i) { b.setAttribute('aria-pressed', told[n] === i ? 'true' : 'false'); b.querySelector('u').style.width = percent(now[n][i], 1); b.querySelector('b').textContent = percent(now[n][i]); }); });
    var dear = 1 - now.cost[0], base = 1 - usual.cost[0]; words.innerHTML = some.length ? 'You know <strong>' + some.map(function (n) { return text(n, told[n]); }).join('</strong> and <strong>') + '</strong>. The network now believes everything else a little differently, also what comes before it. Most of all, “' + text(most.n, most.i) + '” moves from ' + percent(usual[most.n][most.i]) + ' to <strong>' + percent(most.p) + '</strong>' + ('cost' in told ? '.' : ', and the chance of a year that costs something from ' + percent(base) + ' to <strong>' + percent(dear) + '</strong>.') : 'This is what the network believes about somebody of whom it knows nothing. Click any answer, for example that they drive in town or that somebody got hurt, and watch all the others move. It also works backwards, from a claim to the person.'; web.soon();
  }

  // ---------- 3. the whole portfolio ----------
  var SHARE = [100, 97, 94, 90, 85, 80], room = P.slider('in-cap', function (v) { return v ? (100 - SHARE[v]) + '% less than it would like' : 'as much as it likes'; }, later), Y = D.years, hill = null, goal = null, went = 1, was2 = 0;
  var million = function (v, d) { return '€' + (v / 1e6).toFixed(d === undefined ? 1 : d) + ' million'; };
  var hills = K.board(one('.in-years'), function (ctx, W, H) {
    var n = Y.count[0].length, top = Math.max.apply(null, Y.count[0].concat(Y.count[1])) * 1.16, x0 = 6, x1 = W - 6, low = H - 34, X = function (m) { return x0 + (m - Y.from) / (Y.to - Y.from) * (x1 - x0); }, B = D.books[0], N = goal.book, bw = (x1 - x0) / n, px = W < 460 ? 12.5 : 14, u = K.ease(went);
    var bars = function (c, color, a) { ctx.fillStyle = color; ctx.globalAlpha = a; c.forEach(function (v, i) { var h = v / top * (low - 50); ctx.fillRect(x0 + i * bw + 0.5, low - h, bw - 1, h); }); ctx.globalAlpha = 1; }, now = goal.count.map(function (v, i) { return hill.count[i] + (v - hill.count[i]) * u; });
    bars(Y.count[0], '#f3b6a6', 0.95); bars(now, C.blueMark, 0.62); ctx.strokeStyle = C.ink; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x0, low); ctx.lineTo(x1, low); ctx.stroke(); for (var m = 25; m <= 55; m += W < 460 ? 10 : 5) K.text(ctx, m === 25 ? '€25 million' : String(m), X(m), H - 14, { size: 12.5, align: 'center' });
    var mark = function (v, y, t, color) { ctx.strokeStyle = C.ink; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(X(v), y + 7); ctx.lineTo(X(v), low); ctx.stroke(); var right = X(v) > W * 0.62; K.text(ctx, t, X(v) + (right ? 4 : -4), y, { size: px, weight: 700, align: right ? 'right' : 'left', color: color }); };
    mark(B['simulated value at risk'] / 1e6, 16, 'Today: ' + million(B['simulated value at risk']), C.redInk); mark(hill.v + (N['simulated value at risk'] / 1e6 - hill.v) * u, 40, 'Desk: ' + million(N['simulated value at risk']), C.blueInk);
  });
  function slide2(t) { var d = was2 && t - was2 < 60 ? t - was2 : 16; was2 = t; went = Math.min(1, went + d / 700); hills.draw(); if (went < 1) requestAnimationFrame(slide2); else was2 = 0; }
  function book() {
    var i = room(), b = D.books[i + 1], f = D.books[1], T = D.books[0], u = K.ease(went), next = { count: Y.count[i + 1], book: b, v: b['simulated value at risk'] / 1e6 };
    hill = goal ? { count: goal.count.map(function (v, k) { return hill.count[k] + (v - hill.count[k]) * u; }), v: hill.v + (goal.v - hill.v) * u } : next; went = !goal || K.calm ? 1 : 0; goal = next; if (went) hills.soon(); else requestAnimationFrame(slide2);
    words.innerHTML = i ? 'With ' + (100 - SHARE[i]) + '% less capital, every policy has to pay a rent of <strong>€' + b.rent.toFixed(2) + '</strong> for each euro of capital it uses. The dangerous ones can’t afford it, so the desk adds more excesses and says no to ' + percent(b.decline, 1) + '. The worst year in 200 now costs ' + million(b['simulated value at risk']) + ', the margin is ' + million(b['expected margin']) + ', and ' + percent(b.customers, 1) + ' of the customers are kept.' + (i > 3 ? ' From here on, even the margin falls again.' : '') : 'Today, one year in 200 costs more than <strong>' + million(T['simulated value at risk']) + '</strong>. With the terms of the desk it is <strong>' + million(f['simulated value at risk']) + '</strong>, because more of the small claims stay with those who cause them. An insurer has to keep capital for such a year. What if there is less of it? Pull the slider.';
    one('.in-facts').innerHTML = [['Customers kept', percent(b.customers, 1)], ['Expected margin', million(b['expected margin'], 2)], ['Rent of one euro', i ? '€' + b.rent.toFixed(2) : 'none']].map(function (x) { return '<div><dt>' + x[0] + '</dt><dd><b>' + x[1] + '</b></dd></div>'; }).join('');
    one('.in-mix').innerHTML = R.ACTIONS.map(function (a, k) { return '<div class="bar-row"><span>' + cap(a) + '</span><div><i class="b" style="width:' + (130 * b[a]).toFixed(1) + '%"></i><b>' + percent(b[a], b[a] < 0.1 ? 1 : 0) + '</b></div></div>'; }).join('');
  }

  function choose(v) { mode = v; ['driver', 'net', 'book'].forEach(function (m) { all('.for-' + m).forEach(function (n) { n.hidden = m !== v; }); }); all('.kind button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.value === v ? 'true' : 'false'); }); show(); [map, dots, web, hills].forEach(function (b) { b.size(); }); }
  P.segmented(one('.kind'), choose);
  var wait = 0; function later() { cancelAnimationFrame(wait); wait = requestAnimationFrame(show); }
  function show() { (mode === 'driver' ? drive : mode === 'net' ? net : book)(); root.dataset.ready = '1'; }
  P.fit(root, function () { [map, dots, web, hills].forEach(function (b) { b.size(); }); if (!root.dataset.ready) show(); else web.soon(); });
})();
