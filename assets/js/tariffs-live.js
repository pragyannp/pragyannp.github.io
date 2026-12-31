/* tariffs-live.js: the EV charging project, to try out.
   Beat my agent                 the visitor sets one price for every hour, under the same promise as the agent (tariffs.js)
   Walk through the city         the agent's prices on the map, and the price of one zone taken apart
   Share a street with a robot   two sellers week by week, one of them a Q-learning agent that has learnt from another one */
(function () {
  'use strict';
  var A = window.PNP_EV, root = document.querySelector('[data-live="tariffs"]'); if (!A || !root) return;
  var P = window.PNP, K = window.PNP_K, C = P.C, n = A.n, one = function (q) { return root.querySelector(q); }, all = function (q) { return [].slice.call(root.querySelectorAll(q)); }, words = one('.c-words'), mode = 'beat', YOU = '#d99a1e', GRID = '#cfd3e6';
  var yuan = function (v) { return '¥' + v.toFixed(2); }, big = function (v) { var r = Math.round(v / 100) * 100; return (r < 0 ? '−' : r > 0 ? '+' : '') + '¥' + P.fmt(Math.abs(r)); }, clock = function (h) { return h + ':00'; }, line = function (ctx, pts, color, w, dash) { ctx.strokeStyle = color; ctx.lineWidth = w; ctx.setLineDash(dash || []); ctx.beginPath(); pts.forEach(function (p, i) { ctx[i ? 'lineTo' : 'moveTo'](p[0], p[1]); }); ctx.stroke(); ctx.setLineDash([]); };
  function axes(ctx, W, H, o) { var x0 = 46, x1 = W - 8, y0 = H - 28, y1 = 14, w = (x1 - x0) / 24, Y = function (v) { return y0 - (y0 - y1) * (v - (o.from || 0)) / (o.to - (o.from || 0)); }; o.ys.forEach(function (v, i) { ctx.strokeStyle = i ? 'rgba(36,36,74,.13)' : C.ink; ctx.lineWidth = i ? 1 : 1.6; ctx.beginPath(); ctx.moveTo(x0, Y(v)); ctx.lineTo(x1, Y(v)); ctx.stroke(); K.text(ctx, o.say(v), x0 - 8, Y(v) + 4, { align: 'right', size: 12.5 }); }); [0, 6, 12, 18].forEach(function (h) { K.text(ctx, clock(h), x0 + h * w, y0 + 19, { size: 12.5 }); }); return { x: x0, w: w, Y: Y, y0: y0, X: function (h) { return x0 + (h + 0.5) * w; } }; }
  function stairs(a, v) { var p = []; for (var h = 0; h < 24; h++) { p.push([a.x + h * a.w, a.Y(v[h])], [a.x + (h + 1) * a.w, a.Y(v[h])]); } return p; }

  // ---------- 1. your timetable: the price of the average zone in every hour ----------
  var all_ = 0, weight = [], today = [], h, z; // how much of an ordinary day is charged in each hour, and what is asked today
  for (h = 0; h < 24; h++) { var u = 0, m = 0; for (z = 0; z < n; z++) { u += A.ordinary[h * n + z]; m += A.ordinary[h * n + z] * A.today[h * n + z]; } weight.push(u); today.push(m / u); all_ += u; } weight = weight.map(function (v) { return v / all_; });
  var share = Array.from({ length: n }, function (_, z) { var s = 0; for (var h = 0; h < 24; h++) s += A.ordinary[h * n + z]; return s; }), level = weight.reduce(function (s, w, h) { return s + w * today[h]; }, 0), mine = today.slice(), at = 11, before = null, agent = null, yours = null, seen = null, job = null, open = false, known = '', own = 1; // seen: today and the agent as the map shows them, always of the same city
  function keep(fixed) { // the promise: whatever one hour takes, the others give back
    for (var i = 0; i < 30; i++) { var bill = 0, room = 0, free = []; for (var h = 0; h < 24; h++) bill += weight[h] * mine[h]; var gap = level - bill; if (Math.abs(gap) < 1e-5) break; for (h = 0; h < 24; h++) if (!fixed[h] && (gap > 0 ? mine[h] < A.high[h] - 1e-6 : mine[h] > A.L.least + 1e-6)) { free.push(h); room += weight[h]; } if (!free.length) break; free.forEach(function (h) { mine[h] = K.clamp(mine[h] + gap / room, A.L.least, A.high[h]); }); }
    var over = 0; for (h = 0; h < 24; h++) over += weight[h] * mine[h]; if (over > level + 1e-4) { var k = (level - A.L.least) / (over - A.L.least); mine = mine.map(function (v) { return A.L.least + (v - A.L.least) * k; }); }
  }
  function perZone() { // a zone keeps what is its own about today's price, unless the start was one timetable for everybody
    var ask = function (h, z) { return mine[h] + own * (A.today[h * n + z] - today[h]); }, lift = new Float64Array(n); for (var z = 0; z < n; z++) { var s = 0; for (var h = 0; h < 24; h++) s += A.ordinary[h * n + z] * ask(h, z); lift[z] = (A.bill[z] - s) / share[z]; } return function (h, z) { return ask(h, z) + lift[z]; };
  }
  var cars = P.slider('tf-cars', function (v) { return Math.abs(v - 1) < 0.01 ? 'as in 2022' : '× ' + v.toFixed(1); }, slow), worth = P.slider('tf-worth', function (v) { return '¥' + v; }, slow), promise = P.slider('tf-promise', function (v) { return Math.round(100 * v) + '% of today’s'; }, slow), temper = P.slider('tf-temper', function (v) { return Math.abs(v - 1) < 0.01 ? 'as measured' : '× ' + v.toFixed(1); }, slow), hour = P.slider('tf-hour', clock, function () { map.soon(); parts.soon(); tell(); });
  function city() { // today and the agent change only when the city does
    var walk = mode === 'walk', o = { cars: cars(), patience: worth() / 40, promise: walk ? promise() : 1, temper: walk ? temper() : 1 }, key = JSON.stringify(o); if (key === known) return; known = key; before = A.run(Object.assign({}, o, { by: 'today' })); agent = null; meanOf(before); if (job) job.off = true;
    job = A.run(o, function (out) { agent = meanOf(out); seen = { agent: agent, before: before }; if (mode === 'beat') { score(); day.soon(); queue.soon(); } else { map.soon(); parts.soon(); } tell(); root.dataset.ready = '1'; });
  }
  function meanOf(r) { r.mean = []; r.waits = []; for (var h = 0; h < 24; h++) { var s = 0, q = 0; for (var z = 0; z < n; z++) { s += r.prices[h * n + z] * A.ordinary[h * n + z]; q += r.charging[h * n + z] * r.wait[h * n + z]; } r.mean.push(s / weight[h] / all_); r.waits.push(q); } r.gain = r.margin - before.margin - worth() * (r.queue - before.queue); return r; }
  function still() { return own === 1 && mine.every(function (v, h) { return Math.abs(v - today[h]) < 1e-6; }); }
  function play() { yours = still() ? before : meanOf(A.run({ by: perZone(), cars: cars(), patience: worth() / 40 })); score(); day.soon(); queue.soon(); tell(); }
  function score() {
    if (!yours) return; var a = agent ? agent.gain : 0, top = Math.max(a, Math.abs(yours.gain), 1), bar = function (name, v, cls, shut) { return '<div class="tf-line"><span>' + name + '</span><i class="' + cls + '" style="width:' + (shut ? 0 : Math.max(0.6, 62 * Math.max(0, v) / top)).toFixed(1) + '%"></i><b>' + (shut || big(v)) + '</b></div>'; };
    one('.tf-score').innerHTML = '<h3>Better than today, per day</h3>' + bar('You', yours.gain, 'tf-yours') + bar('My agent', a, 'c-blue', !agent ? 'is thinking' : !open && 'sealed'); one('.tf-show').hidden = open; one('.tf-sealed').hidden = !open;
    one('.tf-facts').innerHTML = [['Your margin', big(yours.margin - before.margin)], ['Waiting', (Math.abs(yours.queue - before.queue) < 0.5 ? '' : yours.queue < before.queue ? '−' : '+') + P.fmt(Math.abs(yours.queue - before.queue)) + ' hours'], ['Drivers, by the price', big(A.gain(yours, before))]].map(function (v) { return '<div><dt>' + v[0] + '</dt><dd><b>' + v[1] + '</b></dd></div>'; }).join('');
  }
  var day = K.board(one('.tf-day'), function (ctx, W, H) {
    if (!yours) return; var a = axes(ctx, W, H, { to: 1.5, ys: [0, 0.5, 1, 1.5], say: function (v) { return v ? yuan(v) : '¥0'; } }), h; a.top = 1.5; day.a = a;
    for (h = 0; h < 24; h++) { ctx.fillStyle = GRID; ctx.fillRect(a.x + h * a.w + 1, a.Y(A.tariff[h]), a.w - 2, a.y0 - a.Y(A.tariff[h])); ctx.fillStyle = h === at ? '#c4830f' : YOU; ctx.fillRect(a.x + (h + 0.2) * a.w, a.Y(mine[h]), a.w * 0.6, a.y0 - a.Y(mine[h])); }
    line(ctx, stairs(a, today), C.ink, 1.8, [5, 5]); if (open && agent) line(ctx, stairs(a, agent.mean), C.blueMark, 4);
    K.dot(ctx, a.X(at), a.Y(mine[at]), 7, '#fff', C.ink, 2.4); K.text(ctx, yuan(mine[at]), K.clamp(a.X(at), a.x + 18, W - 26), Math.max(13, a.Y(mine[at]) - 13), { align: 'center', size: 14.5, weight: 700, color: C.ink });
  });
  var queue = K.board(one('.tf-queue'), function (ctx, W, H) {
    if (!yours) return; var top = Math.max.apply(null, before.waits.concat(yours.waits)) * 1.05, step = Math.pow(10, Math.floor(Math.log10(top))); step *= top / step > 5 ? 2 : top / step > 2 ? 1 : 0.5; var ys = []; for (var v = 0; v < top; v += step) ys.push(v);
    var a = axes(ctx, W, H, { to: top, ys: ys, say: function (v) { return P.fmt(v, step < 1 ? 1 : 0); } }); for (var h = 0; h < 24; h++) { ctx.fillStyle = YOU; ctx.fillRect(a.x + h * a.w + 2, a.Y(yours.waits[h]), a.w - 4, a.y0 - a.Y(yours.waits[h])); } line(ctx, stairs(a, before.waits), C.ink, 1.8, [5, 5]); if (open && agent) line(ctx, stairs(a, agent.waits), C.blueMark, 3.4);
  });
  // a stroke may touch several hours: those keep what they got, and the others pay for it
  var cv = one('.tf-day'), stroke = null; cv.style.touchAction = 'pan-y'; cv.style.cursor = 'ns-resize';
  function pull(e) { var q = K.at(cv, e), a = day.a, h = K.clamp(Math.floor((q[0] - a.x) / a.w), 0, 23), v = (a.y0 - q[1]) / (a.y0 - a.Y(a.top)) * a.top; at = h; stroke[h] = 1; mine[h] = K.clamp(v, A.L.least, A.high[h]); keep(stroke); later(); }
  cv.addEventListener('pointerdown', function (e) { if (!day.a) return; stroke = {}; cv.setPointerCapture(e.pointerId); pull(e); }); cv.addEventListener('pointermove', function (e) { if (stroke) pull(e); }); ['pointerup', 'pointercancel'].forEach(function (t) { cv.addEventListener(t, function () { stroke = null; }); });
  cv.addEventListener('keydown', function (e) { var d = { ArrowLeft: -1, ArrowRight: 1 }[e.key], v = { ArrowUp: 0.05, ArrowDown: -0.05 }[e.key]; if (!d && !v) return; e.preventDefault(); if (d) at = (at + d + 24) % 24; else { var f = {}; f[at] = 1; mine[at] = K.clamp(mine[at] + v, A.L.least, A.high[at]); keep(f); } later(); });
  one('.tf-tries').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; var t = b.dataset.try; own = t === 'flat' || t === 'grid' ? 0 : 1; mine = t === 'today' ? today.slice() : A.tariff.map(function (c, h) { return t === 'flat' ? level : t === 'grid' ? c + 0.2 : today[h] + (h > 10 && h < 15 ? -0.4 : h < 7 || h > 22 ? 0.2 : 0); }); keep({}); later(); });
  one('.tf-open').addEventListener('click', function () { open = true; score(); day.soon(); queue.soon(); tell(); });

  // ---------- 2. the map ----------
  var paint = 'price', chosen = 0, GOOD = K.ramp(['#2b9b88', '#a9d6cd', '#f1f0f5', '#f0b3a2', '#c9472b']), FULL = K.ramp(['#eceafc', '#aab4f4', '#6474e5', '#3a2f8f', '#e0523a']);
  chosen = A.piles.reduce(function (b, _, z) { var v = A.R.centre[z] && A.piles[z] > 60 && A.piles[z] < 200 ? A.need[8 * n + z] / A.piles[z] : 0; return v > b[1] ? [z, v] : b; }, [0, 0])[0];
  function spot(W, H) { var m = 16, s = Math.min((W - 2 * m) / A.R.wide, (H - 2 * m) / A.R.high), x = (W - s * A.R.wide) / 2, y = (H - s * A.R.high) / 2; return function (z) { return [x + s * A.R.x[z], y + s * A.R.y[z]]; }; }
  var map = K.board(one('.tf-map'), function (ctx, W, H) {
    if (!seen) return; var agent = seen.agent, before = seen.before, at = map.at = spot(W, H), h = hour(), to = A.R.roads.to, of = A.R.roads.of, i, z, q; ctx.strokeStyle = 'rgba(36,36,74,.13)'; ctx.lineWidth = 1; ctx.beginPath(); for (i = 0; i < to.length; i++) if (to[i] < of[i]) { ctx.moveTo.apply(ctx, at(to[i])); ctx.lineTo.apply(ctx, at(of[i])); } ctx.stroke();
    ctx.strokeStyle = C.ink; ctx.lineWidth = 2; ctx.beginPath(); for (i = 0; i < to.length; i++) if (to[i] === chosen) { ctx.moveTo.apply(ctx, at(to[i])); ctx.lineTo.apply(ctx, at(of[i])); } ctx.stroke();
    for (z = 0; z < n; z++) { q = h * n + z; var p = at(z), r = (W < 520 ? 1.7 : 2.4) + Math.sqrt(A.piles[z]) * W / 2300, c = paint === 'price' ? GOOD(0.5 + (agent.prices[q] - before.prices[q]) / 1.2) : FULL(agent.load[q]); K.dot(ctx, p[0], p[1], r, K.css(c), z === chosen ? C.ink : 'rgba(36,36,74,.45)', z === chosen ? 3 : 0.8); }
  });
  one('.tf-map').addEventListener('click', function (e) { var q = K.at(this, e), best = 1e9; if (!map.at) return; for (var z = 0; z < n; z++) { var p = map.at(z), d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d < best) { best = d; chosen = z; } } map.soon(); parts.soon(); tell(); });
  var parts = K.board(one('.tf-parts'), function (ctx, W, H) {
    if (!seen) return; var agent = seen.agent, before = seen.before, a = axes(ctx, W, H, { to: 1.5, ys: [0, 0.5, 1, 1.5], say: function (v) { return v ? yuan(v) : '¥0'; } }), old = []; for (var h = 0; h < 24; h++) { var q = h * n + chosen, p = agent.prices[q], e = Math.min(p, A.tariff[h]), c = Math.min(p - e, A.crowding(agent.charging[q], agent.load[q], chosen)), low = 0; old.push(before.prices[q]); [[e, GRID], [c, C.redMark], [p - e - c, C.blueMark]].forEach(function (v) { if (v[0] <= 0) return; ctx.fillStyle = v[1]; ctx.globalAlpha = h === hour() ? 1 : 0.72; ctx.fillRect(a.x + h * a.w + 2, a.Y(low + v[0]), a.w - 4, a.Y(low) - a.Y(low + v[0])); low += v[0]; }); ctx.globalAlpha = 1; } line(ctx, stairs(a, old), C.ink, 1.8, [5, 5]);
    K.text(ctx, yuan(agent.prices[hour() * n + chosen]), K.clamp(a.X(hour()), a.x + 18, W - 26), a.Y(agent.prices[hour() * n + chosen]) - 9, { align: 'center', size: 14.5, weight: 700, color: C.ink });
  });
  P.segmented(one('.tf-paint'), function (v) { paint = v; map.soon(); legend(); });
  function legend() { one('.tf-colours').innerHTML = (paint === 'price' ? [['#2b9b88', 'cheaper than today'], ['#f1f0f5', 'as today'], ['#c9472b', 'dearer']] : [['#eceafc', 'empty'], ['#6474e5', 'half full'], ['#e0523a', 'full']]).map(function (v) { return '<span><i class="dot" style="background:' + v[0] + ';outline:1px solid #24244a55"></i>' + v[1] + '</span>'; }).join('') + '<span>Click on a zone to look inside</span>'; }
  var since = 0; K.player(one('.tf-map'), one('.tf-clock .redo'), function (dt) { if (mode !== 'walk') return; since += dt; if (since < 0.9) return; since = 0; var i = document.getElementById('tf-hour'); i.value = (hour() + 1) % 24; i.dispatchEvent(new Event('input')); }, { auto: false });

  // ---------- 3. the street ----------
  var S = A.R.street, M = S ? S.prices.length : 0, weeks = [], ask = P.slider('tf-ask', function (v) { return S ? yuan(S.prices[v]) : ''; }, function () { });
  function earn(p, q) { var a = Math.exp((S.outside - S.react * p) / S.between), b = Math.exp((S.outside - S.react * q) / S.between), nest = Math.pow(a + b, S.between); return (p - S.cost) * a / (a + b) * nest / (1 + nest) * 10000; } // of 10,000 kWh that the street could use in a week
  function again() { weeks = [{ robot: S.now[0], you: S.now[1], first: true }]; }
  function week() { var l = weeks[weeks.length - 1], r = S.answers[l.robot * M + l.you], y = ask(); weeks.push({ robot: r, you: y, a: earn(S.prices[y], S.prices[r]), b: earn(S.prices[r], S.prices[y]) }); till(); war.soon(); tell(); }
  var war = K.board(one('.tf-war'), function (ctx, W, H) {
    if (!S || !weeks.length) return; var lo = Math.floor(S.prices[0] * 10 - 0.5) / 10, hi = Math.ceil(S.prices[M - 1] * 10 + 0.5) / 10, x0 = 46, x1 = W - 14, y0 = H - 30, Y = function (v) { return y0 - (y0 - 14) * (v - lo) / (hi - lo); }, from = Math.max(0, weeks.length - 21), X = function (i) { return x0 + (x1 - x0) * (i - from + 0.5) / 21; };
    for (var v = lo; v <= hi + 1e-6; v += 0.1) { ctx.strokeStyle = 'rgba(36,36,74,.13)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x0, Y(v)); ctx.lineTo(x1, Y(v)); ctx.stroke(); K.text(ctx, yuan(v), x0 - 6, Y(v) + 4, { align: 'right', size: 12 }); }
    [[S.competition, 'honest competition', C.greenMark, C.greenInk], [S.cartel, 'a cartel', C.redMark, C.redInk]].forEach(function (l) { line(ctx, [[x0, Y(l[0])], [x1, Y(l[0])]], l[2], 2.4, [6, 6]); K.text(ctx, l[1], x1, Y(l[0]) - 8, { align: 'right', size: 13.5, weight: 700, color: l[3] }); });
    [['robot', C.blueMark, 5], ['you', YOU, 3.4]].forEach(function (w) { var pts = []; for (var i = from; i < weeks.length; i++) pts.push([X(i), Y(S.prices[weeks[i][w[0]]])]); line(ctx, pts, w[1], w[2]); pts.forEach(function (p) { K.dot(ctx, p[0], p[1], w[0] === 'you' ? 5 : 7, w[1], '#fff', 1.8); }); });
    for (var i = from; i < weeks.length; i += 5) K.text(ctx, i ? 'week ' + i : W < 460 ? 'start' : 'before you', X(i), y0 + 20, { align: i ? 'center' : 'left', size: 12.5 });
  });
  function till() { var a = 0, b = 0, k = weeks.length - 1; weeks.forEach(function (w) { a += w.a || 0; b += w.b || 0; }); var fair = earn(S.competition, S.competition) * k; one('.tf-till').innerHTML = [['You, in ' + k + (k === 1 ? ' week' : ' weeks'), '¥' + P.fmt(a)], ['The robot', '¥' + P.fmt(b)], ['Each, if you competed', '¥' + P.fmt(fair)]].map(function (v) { return '<div><dt>' + v[0] + '</dt><dd><b>' + v[1] + '</b></dd></div>'; }).join(''); }
  one('.tf-next').addEventListener('click', week); one('.tf-new').addEventListener('click', function () { again(); till(); war.soon(); tell(); });

  // ---------- the words above ----------
  function tell() {
    var t = '';
    if (mode === 'beat') {
      if (!yours) return; var g = yours.gain, a = agent ? agent.gain : 0; if (still()) t = 'These are the prices of today. Pull one hour up, and all the others sink a little, because an ordinary day may not cost anybody more than it does now. So where would you be dear, and where cheap? ';
      else if (g < -200) t = 'Oh dear, today’s timetable was better, by <strong>¥' + P.fmt(-Math.round(g / 100) * 100) + '</strong> a day. Look at the lower picture and at the grey bars. Be cheap where nobody waits and where electricity is cheap, and dear where the queue is. '; else t = 'You are <strong>' + big(g) + '</strong> a day better than today, for the margin and the shorter queues together. ';
      if (!agent) t += 'My agent is still thinking.'; else if (open) t += g > a && g > 200 ? 'And better than my agent! I’m not sure if I should congratulate you or be offended :)' : a <= 200 ? 'My agent isn’t better than today here either. Nobody has taught it a city like this one.' : g < 200 ? 'My agent brings ' + big(a) + '.' : 'My agent brings ' + big(a) + ', so you got <strong>' + Math.round(100 * g / a) + '%</strong> of that. It has an unfair advantage, since it sets 247 prices every hour and you set one.'; else if (g >= -200 && t.indexOf('You are') === 0) t += 'My agent has written its answer down already. Do you want to see it, or do you try a little longer?';
    } else if (mode === 'walk') {
      if (!seen) return; var now = seen.agent, was = seen.before, h = hour(), q = h * n + chosen, up = 0, down = 0; for (var z = 0; z < n; z++) { var d = now.prices[h * n + z] - was.prices[h * n + z]; if (d > 0.02) up++; else if (d < -0.02) down++; } var p = now.prices[q], o = was.prices[q];
      t = 'It’s ' + clock(h) + ', and the agent is dearer than today in <strong>' + up + '</strong> zones and cheaper in <strong>' + down + '</strong>. In zone ' + A.R.zone[chosen] + ' it asks <strong>' + yuan(p) + '</strong> for a kilowatt hour instead of ' + yuan(o) + ', and <strong>' + Math.round(100 * now.load[q]) + '%</strong> of its ' + A.piles[chosen] + ' piles are taken. ' + (now.wait[q] > 1 / 60 ? 'Who comes now waits ' + (now.wait[q] < 1 / 40 ? 'a minute' : Math.round(60 * now.wait[q]) + ' minutes') + ' on average.' : 'Who comes now doesn’t have to wait.');
      one('.tf-name').textContent = 'Zone ' + A.R.zone[chosen] + ', its price taken apart';
    } else {
      var l = weeks[weeks.length - 1], w = weeks[weeks.length - 2]; if (l.first) t = 'The robot asks <strong>' + yuan(S.prices[l.robot]) + '</strong>, although honest competition would lead to ' + yuan(S.competition) + '. It has learnt this on its own! Undercut it for a week and see what it does then.';
      else { var r = l.robot - w.robot; t = 'You asked ' + yuan(S.prices[l.you]) + ', the robot ' + yuan(S.prices[l.robot]) + '. This week brought you <strong>¥' + P.fmt(l.a) + '</strong> and the robot ¥' + P.fmt(l.b) + '. ' + (r < 0 ? 'It has gone down after your last price. That’s the punishment, and nobody taught it that.' : r > 0 ? 'It has gone up again, as if it wanted to make peace.' : l.you < l.robot ? 'You are cheaper, so most drivers come to you. Wait for next week!' : 'It stays where it is.') + (weeks.length > 3 && S.prices[l.robot] < S.prices[S.now[0]] - 0.05 ? ' Ask ' + yuan(S.prices[S.now[1]]) + ' for a few weeks, as in the old days, and this one forgives. Most of them never do!' : ''); }
    }
    words.innerHTML = t;
  }

  // ---------- together ----------
  var wait = 0, calm = 0; function later() { cancelAnimationFrame(wait); wait = requestAnimationFrame(play); }
  function slow() { clearTimeout(calm); calm = setTimeout(show, 90); }
  function show() { if (mode === 'street') { if (!weeks.length) { again(); var i = document.getElementById('tf-ask'); i.value = S.now[1]; i.dispatchEvent(new Event('input')); } till(); war.soon(); tell(); } else { city(); if (mode === 'beat') play(); else { map.soon(); parts.soon(); legend(); tell(); } } if (mode === 'street' || agent) root.dataset.ready = '1'; }
  function boards() { [day, queue, map, parts, war].forEach(function (b) { b.size(); }); }
  P.segmented(one('.kind'), function (v) { mode = v; all('.tf-city').forEach(function (c) { one(v === 'walk' ? '.tf-there' : '.tf-here').appendChild(c); }); ['beat', 'walk', 'street'].forEach(function (m) { all('.for-' + m).forEach(function (x) { x.hidden = m !== v; }); }); show(); boards(); });
  P.fit(root, function () { boards(); if (!root.dataset.ready) show(); });
})();
