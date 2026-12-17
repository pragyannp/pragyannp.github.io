/* lab-planning.js: planning a launch.
   path   critical path method: earliest and latest times, forwards and backwards (Kelley and Walker 1959)
   sure   PERT (1959): mean (o + 4m + p) / 6, spread (p - o) / 6, summed along the critical path, against a simulation
          that draws every step from the matching beta distribution and lets the paths compete
   fast   the cheapest way to finish in T days. The plan is a start, three branches and an end, in series, so the
          cheapest cut for every T is found exactly by trying every split between them */
(function () {
  'use strict';
  var P = window.PNP;
  // name, steps that must come first, if all goes well, most likely, if it goes badly, fewest days possible, cost of each day saved ($000), column and row in the drawing
  var STEPS = [
    ['Define the offer', [], 3, 5, 10, 3, 4, 0, 1], ['Build the credit model', [0], 10, 15, 32, 10, 3, 1, 0], ['Legal review', [0], 4, 8, 18, 5, 5, 1, 1], ['Design the screens', [0], 6, 10, 20, 6, 2, 1, 2],
    ['Connect the card network', [2], 12, 18, 36, 12, 6, 2, 1], ['Build the app', [3], 10, 14, 26, 10, 4, 2, 2], ['Test the model', [1], 4, 6, 14, 4, 3, 2, 0], ['Pilot with 500 customers', [4, 5, 6], 8, 10, 18, 7, 8, 3, 1], ['Launch', [7], 2, 3, 5, 2, 10, 4, 1]
  ].map(function (s, i) { return { id: 'ABCDEFGHI'[i], name: s[0], short: 'ABCDEFGHI'[i] + ' ' + ['Offer', 'Credit model', 'Legal', 'Screens', 'Card network', 'App', 'Model test', 'Pilot', 'Launch'][i], pre: s[1], o: s[2], m: s[3], p: s[4], min: s[5], cost: s[6], col: s[7], row: s[8] }; });
  var N = STEPS.length, next = STEPS.map(function (_, i) { return STEPS.map(function (s, j) { return s.pre.indexOf(i) >= 0 ? j : -1; }).filter(function (j) { return j >= 0; }); });

  function cpm(d) { // the steps are listed in an order where each comes after those it needs
    var es = [], ef = [], ls = [], lf = [], i; for (i = 0; i < N; i++) { es[i] = Math.max.apply(null, [0].concat(STEPS[i].pre.map(function (j) { return ef[j]; }))); ef[i] = es[i] + d[i]; } var T = Math.max.apply(null, ef);
    for (i = N - 1; i >= 0; i--) { lf[i] = Math.min.apply(null, [T].concat(next[i].map(function (j) { return ls[j]; }))); ls[i] = lf[i] - d[i]; } return { T: T, es: es, ef: ef, ls: ls, lf: lf, slack: es.map(function (e, k) { return ls[k] - e; }) };
  }
  function pert(steps) { var te = steps.map(function (s) { return (s.o + 4 * s.m + s.p) / 6; }), c = cpm(te), v = 0; steps.forEach(function (s, i) { if (c.slack[i] < 1e-9) v += Math.pow((s.p - s.o) / 6, 2); }); return { te: te, plan: c, mean: c.T, sd: Math.sqrt(v) }; }
  function gamma(k, u) { var d = k - 1 / 3, c = 1 / Math.sqrt(9 * d), x, v; for (;;) { do { x = u.normal(); v = 1 + c * x; } while (v <= 0); v = v * v * v; if (Math.log(u()) < 0.5 * x * x + d - d * v + d * Math.log(v)) return d * v; } } // Marsaglia and Tsang, 2000; k is at least 1 here
  function draw(s, u) { if (s.p - s.o < 1e-9) return s.m; var r = s.p - s.o, a = gamma(1 + 4 * (s.m - s.o) / r, u), b = gamma(1 + 4 * (s.p - s.m) / r, u); return s.o + r * a / (a + b); }
  function simulate(steps, runs, seed) { var u = P.rng(seed), T = new Float64Array(runs), hit = steps.map(function () { return 0; }); for (var k = 0; k < runs; k++) { var c = cpm(steps.map(function (s) { return draw(s, u); })); T[k] = c.T; for (var i = 0; i < N; i++) if (c.slack[i] < 1e-9) hit[i] += 1 / runs; } return { T: T, share: hit }; }
  // The cheapest way to take x days off steps that follow one another
  function cut(list, x) { var d = {}, cost = 0; list.slice().sort(function (a, b) { return STEPS[a].cost - STEPS[b].cost; }).forEach(function (i) { var t = Math.min(x, STEPS[i].m - STEPS[i].min); d[i] = t; x -= t; cost += t * STEPS[i].cost; }); return x > 1e-9 ? null : { cost: cost, d: d }; }
  var SERIES = [0, 7, 8], BRANCH = [[1, 6], [2, 4], [3, 5]], len = function (l) { return l.reduce(function (s, i) { return s + STEPS[i].m; }, 0); };
  function crash(T) { // whole days are enough: every length and every limit is a whole number of days
    var best = null, s0 = len(SERIES); for (var x = 0; x <= s0; x++) { var a = cut(SERIES, x); if (!a) break; var left = T - (s0 - x), parts = BRANCH.map(function (b) { return cut(b, Math.max(0, len(b) - left)); }); if (left < 0 || parts.some(function (p) { return !p; })) continue; var c = parts.reduce(function (s, p) { return s + p.cost; }, a.cost); if (!best || c < best.cost - 1e-9) best = { cost: c, d: Object.assign.apply(null, [{}, a.d].concat(parts.map(function (p) { return p.d; }))) }; }
    return best && { cost: best.cost, days: STEPS.map(function (s, i) { return s.m - (best.d[i] || 0); }), saved: STEPS.map(function (_, i) { return best.d[i] || 0; }) };
  }
  var LONG = cpm(STEPS.map(function (s) { return s.m; })).T, SHORT = cpm(STEPS.map(function (s) { return s.min; })).T;
  window.PNP_PLAN = { steps: STEPS, cpm: cpm, pert: pert, simulate: simulate, crash: crash, SHORT: SHORT, LONG: LONG };

  // ---------- the figure ----------
  var root = document.querySelector('[data-live="planning"]'); if (!root) return;
  var C = P.C, $ = function (i) { return document.getElementById(i); }, first = STEPS.map(function (s) { return [s.o, s.m, s.p]; }), now = STEPS.map(function (s) { return { o: s.o, m: s.m, p: s.p }; }), mode = 'path', pick = 4, wait = 0;
  var days = function (v) { var r = Math.round(v * 10) / 10; return r + (r === 1 ? ' day' : ' days'); }, pct = function (v) { return Math.round(100 * v) + '%'; }, put = function (g, x, y, cls, text, side) { var t = P.el('text', { x: x, y: y, class: cls, 'text-anchor': side || 'start' }, g); t.textContent = text; return t; };
  function later() { cancelAnimationFrame(wait); wait = requestAnimationFrame(show); }
  $('pl-t').min = SHORT; $('pl-t').max = LONG; $('pl-t').value = LONG;
  var edit = function (k) { return function () { var s = now[pick]; s[k] = +$('pl-' + k).value; if (k === 'o') { s.m = Math.max(s.m, s.o); s.p = Math.max(s.p, s.m); } if (k === 'm') { s.o = Math.min(s.o, s.m); s.p = Math.max(s.p, s.m); } if (k === 'p') { s.m = Math.min(s.m, s.p); s.o = Math.min(s.o, s.m); } sync(); later(); }; };
  ['o', 'm', 'p'].forEach(function (k) { P.slider('pl-' + k, days, edit(k)); }); var due = P.slider('pl-d', days, later), idle = P.slider('pl-w', function (v) { return '$' + P.fmt(v * 1000); }, later), goal = P.slider('pl-t', days, later);
  function sync() { ['o', 'm', 'p'].forEach(function (k) { $('pl-' + k).value = now[pick][k]; root.querySelector('output[for="pl-' + k + '"]').textContent = days(now[pick][k]); }); }
  function setGoal(v) { $('pl-t').value = v; root.querySelector('output[for="pl-t"]').textContent = days(v); }
  P.segmented(root.querySelector('.kind'), function (v) { mode = v; if (v === 'fast') setGoal(cheapest().T); show(); });
  $('pl-reset').addEventListener('click', function () { now = first.map(function (f) { return { o: f[0], m: f[1], p: f[2] }; }); sync(); show(); }); $('pl-best').addEventListener('click', function () { setGoal(cheapest().T); show(); });
  var totals = function () { var l = []; for (var T = SHORT; T <= LONG; T++) { var c = crash(T); l.push({ T: T, rush: c.cost, idle: idle() * T, all: c.cost + idle() * T }); } return l; }, cheapest = function () { return totals().reduce(function (a, b) { return b.all < a.all - 1e-9 ? b : a; }); };
  var choose = function (g, i) { g.style.cursor = 'pointer'; g.addEventListener('click', function () { pick = i; sync(); show(); }); };

  function network(d, c) {
    var box = $('pl-net'), w = Math.max(260, Math.round(box.clientWidth)), slim = w < 700, bw = slim ? Math.min(54, (w - 8) / 5 - 12) : Math.min(178, (w - 20) / 5 - 34), bh = slim ? 50 : 64, h = slim ? 226 : 268, X = function (k) { return 4 + k * (w - bw - 8) / 4; }, Y = function (r) { return 8 + r * (h - bh - 16) / 2; };
    box.querySelectorAll('svg').forEach(function (s) { s.remove(); }); var svg = P.el('svg', { viewBox: '0 0 ' + w + ' ' + h, role: 'img', 'aria-label': 'The steps of the plan and what each one waits for' }, box);
    STEPS.forEach(function (s, j) { s.pre.forEach(function (i) { var a = STEPS[i], hot = c.slack[i] < 1e-6 && c.slack[j] < 1e-6 && Math.abs(c.ef[i] - c.es[j]) < 1e-6, x0 = X(a.col) + bw, y0 = Y(a.row) + bh / 2, x1 = X(s.col) - 7, y1 = Y(s.row) + bh / 2, q = (x1 - x0) / 2; P.el('path', { d: 'M' + x0 + ' ' + y0 + 'C' + (x0 + q) + ' ' + y0 + ' ' + (x1 - q) + ' ' + y1 + ' ' + x1 + ' ' + y1, fill: 'none', stroke: hot ? C.redMark : C.greyMark, 'stroke-width': hot ? 4 : 2 }, svg); P.el('path', { d: 'M' + (x1 + 7) + ' ' + y1 + 'l-9 -5.5v11z', fill: hot ? C.redMark : C.greyMark }, svg); }); });
    STEPS.forEach(function (s, i) {
      var hot = c.slack[i] < 1e-6, g = P.el('g', {}, svg), x = X(s.col), y = Y(s.row); P.el('rect', { x: x, y: y, width: bw, height: bh, fill: hot ? C.red : C.blue, stroke: i === pick ? C.ink : hot ? C.redMark : C.blueMark, 'stroke-width': i === pick ? 3 : 1.5 }, g);
      if (slim) { put(g, x + bw / 2, y + 21, 'ref-t', s.id, 'middle'); put(g, x + bw / 2, y + 39, 'lab-t', Math.round(d[i] * 10) / 10, 'middle'); }
      else { var words = s.name.split(' '), a = words.shift(); while (words.length && (a + ' ' + words[0]).length < bw / 8) a += ' ' + words.shift(); put(g, x + 11, y + 22, 'ref-t', a); put(g, x + 11, y + 38, 'ref-t', words.join(' ')); put(g, x + 11, y + (words.length ? 54 : 42), 'lab-t', days(d[i])); } choose(g, i);
    });
  }
  function gantt(d, c, end, saved) {
    var f = P.frame($('pl-left'), { h: 30 * N + 66, x: [0, end], y: [0, 1], yTicks: [], xLabel: 'Working days', m: { l: 178, r: 14, t: 4 }, label: 'When each step runs' }), slim = f.m.l < 150;
    P.ticks(0, end, 6).forEach(function (v) { P.el('line', { x1: f.sx(v), x2: f.sx(v), y1: 4, y2: f.h - 52, stroke: '#24244a16' }, f.g); });
    STEPS.forEach(function (s, i) {
      var y = 6 + 30 * i, hot = c.slack[i] < 1e-6, g = P.el('g', {}, f.g); P.el('rect', { x: 0, y: y - 3, width: f.w, height: 28, fill: i === pick ? C.straw : 'transparent' }, g); put(g, 4, y + 15, i === pick ? 'ref-t' : 'lab-t', slim ? s.short : s.name);
      if (!hot) P.el('rect', { x: f.sx(c.ef[i]), y: y + 4, width: f.sx(c.lf[i]) - f.sx(c.ef[i]), height: 14, fill: C.ink, opacity: 0.16 }, g); P.el('rect', { x: f.sx(c.es[i]), y: y, width: Math.max(1, f.sx(c.ef[i]) - f.sx(c.es[i])), height: 22, fill: hot ? C.redMark : C.blueMark }, g);
      if (saved && saved[i]) put(g, f.sx(c.es[i]) + 6, y + 16, 'onbar', '−' + saved[i]); choose(g, i);
    });
  }
  function show() {
    root.querySelectorAll('[data-for]').forEach(function (n) { n.hidden = n.dataset.for.split(' ').indexOf(mode) < 0; }); var words = root.querySelector('.c-words'), s = STEPS[pick], me = now[pick], note = $('pl-note'), f;
    if (mode === 'path') {
      var d = now.map(function (x) { return x.m; }), c = cpm(d); network(d, c); $('pl-lh').textContent = 'When each step can run'; gantt(d, c, Math.max(50, c.T));
      var path = STEPS.filter(function (_, i) { return c.slack[i] < 1e-6; }), slack = c.slack[pick];
      words.innerHTML = 'The launch takes <strong>' + days(c.T) + '</strong>, set by ' + path.length + ' of the ' + N + ' steps. <strong>' + s.name + '</strong> takes ' + days(d[pick]) + ' and ' + (slack < 1e-6 ? 'has <strong>no time to spare</strong>. One day late here is one day late at the end.' : 'could slip by <strong>' + days(slack) + '</strong> and nobody outside would notice.') + ' Click another step, or change how long this one takes.';
      $('pl-rh').textContent = 'If a step runs a week late'; var late = STEPS.map(function (_, i) { return cpm(d.map(function (v, j) { return v + (i === j ? 5 : 0); })).T - c.T; }); f = P.frame($('pl-right'), { h: 30 * N + 66, x: [0, 5], y: [0, 1], yTicks: [], xTicks: [0, 1, 2, 3, 4, 5], xLabel: 'Days lost at the end', m: { l: 178, r: 26, t: 4 }, label: 'Days the launch slips if each step runs five days late' });
      STEPS.forEach(function (x, i) { var y = 6 + 30 * i, g = P.el('g', {}, f.g); P.el('rect', { x: 0, y: y - 3, width: f.w, height: 28, fill: i === pick ? C.straw : 'transparent' }, g); put(g, 4, y + 15, i === pick ? 'ref-t' : 'lab-t', f.m.l < 150 ? x.short : x.name); P.el('rect', { x: f.sx(0), y: y, width: f.sx(late[i]) - f.sx(0), height: 22, fill: late[i] > 4.999 ? C.redMark : C.blueMark }, g); put(g, f.sx(late[i]) + 6, y + 16, 'lab-t', Math.round(late[i] * 10) / 10); choose(g, i); });
      note.textContent = 'The same five days cost a week in one place and nothing in another. This is where attention belongs.';
    } else if (mode === 'sure') {
      var t = pert(now), sim = simulate(now, 6000, 11), D = due(), ok = 0, mean = 0, i; for (i = 0; i < 6000; i++) { if (sim.T[i] <= D) ok += 1 / 6000; mean += sim.T[i] / 6000; } var book = P.Phi((D - t.mean) / Math.max(t.sd, 1e-6)); network(t.te, t.plan);
      words.innerHTML = 'Every step is now a guess with a spread. The textbook sum along the critical path gives a <strong>' + pct(book) + '</strong> chance of being ready in ' + days(D) + '. Running the plan 6,000 times gives <strong>' + pct(ok) + '</strong>. ' + (book - ok > 0.04 ? 'Three branches have to finish before the pilot, and the slowest one decides. The textbook looks at one branch and forgets the others.' : 'Here one branch is so much longer than the others that the textbook is close.');
      $('pl-lh').textContent = 'When would it be ready?'; var lo = Math.floor(Math.min.apply(null, sim.T)) - 1, hi = Math.ceil(Math.max.apply(null, sim.T)) + 1, B = hi - lo, h = new Float64Array(B); for (i = 0; i < 6000; i++) h[Math.floor(sim.T[i] - lo)] += 1 / 6000; var peak = Math.max(Math.max.apply(null, h), 0.3989 / Math.max(t.sd, 1)) * 1.12;
      f = P.frame($('pl-left'), { h: 316, x: [lo, hi], y: [0, peak], yTicks: [], xLabel: 'Working days until launch', m: { l: 12, t: 26 }, label: 'Simulated finishing times with the textbook bell curve' }); for (i = 0; i < B; i++) P.el('rect', { x: f.sx(lo + i) + 0.7, y: f.sy(h[i]), width: f.sx(1) - f.sx(0) - 1.4, height: f.sy(0) - f.sy(h[i]), fill: lo + i + 1 <= D ? C.blueMark : C.redMark, opacity: 0.8 }, f.g);
      var curve = []; for (i = 0; i <= 120; i++) { var x = lo + (hi - lo) * i / 120; curve.push([f.sx(x), f.sy(P.phi((x - t.mean) / t.sd) / t.sd)]); } if (t.sd > 0.05) P.el('path', { d: P.path(curve), fill: 'none', stroke: C.ink, 'stroke-width': 2, 'stroke-dasharray': '5 4' }, f.g); if (D > lo && D < hi) P.refX(f, D, 'Promised', f.sx(D) > f.w * 0.7 ? 'left' : 'right');
      $('pl-rh').textContent = 'How often was each step the one that mattered?'; f = P.frame($('pl-right'), { h: 30 * N + 46, x: [0, 1], y: [0, 1], yTicks: [], xTicks: [0, 0.25, 0.5, 0.75, 1], xFmt: pct, m: { l: 178, r: 44, t: 4 }, label: 'Share of runs in which each step was on the critical path' });
      STEPS.forEach(function (a, k) { var y = 6 + 30 * k, g = P.el('g', {}, f.g); P.el('rect', { x: 0, y: y - 3, width: f.w, height: 28, fill: k === pick ? C.straw : 'transparent' }, g); put(g, 4, y + 15, k === pick ? 'ref-t' : 'lab-t', f.m.l < 150 ? a.short : a.name); P.el('rect', { x: f.sx(0), y: y, width: f.sx(sim.share[k]) - f.sx(0), height: 22, fill: t.plan.slack[k] < 1e-6 ? C.redMark : C.blueMark }, g); put(g, f.sx(sim.share[k]) + 6, y + 16, 'lab-t', pct(sim.share[k])); choose(g, k); });
      note.innerHTML = 'The bell curve is the textbook, the bars are the simulation. On average the launch takes ' + days(mean) + ', not ' + days(t.mean) + '. Change the three guesses for <strong>' + s.name.toLowerCase() + '</strong> below.';
    } else {
      var T = goal(), z = crash(T), k2 = cpm(z.days), list = totals(), best = cheapest(), here = list.filter(function (x2) { return x2.T === T; })[0], cutList = STEPS.map(function (x3, i3) { return z.saved[i3] ? days(z.saved[i3]) + ' off “' + x3.name + '”' : ''; }).filter(Boolean); network(z.days, k2);
      words.innerHTML = 'To finish in <strong>' + days(T) + '</strong>, ' + (cutList.length ? 'the cheapest way is to take ' + cutList.join(', ').replace(/, ([^,]*)$/, ' and $1') + '. That costs <strong>$' + P.fmt(z.cost * 1000) + '</strong> in overtime' : 'nothing needs to be rushed') + ', and waiting costs $' + P.fmt(here.idle * 1000) + '. ' + (T === best.T ? 'No other date is cheaper in total.' : 'Finishing in ' + days(best.T) + ' would be $' + P.fmt((here.all - best.all) * 1000) + ' cheaper in total.');
      $('pl-lh').textContent = 'The plan, with the days saved'; gantt(z.days, k2, 50, z.saved); $('pl-rh').textContent = 'What the date costs'; var top = Math.max.apply(null, list.map(function (x4) { return x4.all; })) * 1.06; f = P.frame($('pl-right'), { h: 316, x: [SHORT, LONG], y: [0, top], yFmt: function (v) { return '$' + v + 'k'; }, xLabel: 'Days until launch', m: { l: 56, t: 14, r: 20 }, label: 'Cost of rushing, cost of waiting and their sum, for every finishing date' });
      [['rush', C.blueMark, 2.5], ['idle', C.greenMark, 2.5], ['all', C.ink, 3]].forEach(function (c2) { P.el('path', { d: P.path(list.map(function (x5) { return [f.sx(x5.T), f.sy(x5[c2[0]])]; })), fill: 'none', stroke: c2[1], 'stroke-width': c2[2] }, f.g); }); P.el('circle', { cx: f.sx(best.T), cy: f.sy(best.all), r: 8, fill: C.sun, stroke: C.ink, 'stroke-width': 2 }, f.g); if (T !== best.T) P.el('circle', { cx: f.sx(T), cy: f.sy(here.all), r: 5, fill: C.ink }, f.g);
      P.hover($('pl-right'), f, function (v) { var q = list[Math.max(0, Math.min(list.length - 1, Math.round(v) - SHORT))]; return { x: f.sx(q.T), y: f.sy(q.all), html: '<b>' + days(q.T) + '</b><br><i style="background:' + C.blueMark + '"></i>Rushing $' + P.fmt(q.rush * 1000) + '<br><i style="background:' + C.greenMark + '"></i>Waiting $' + P.fmt(q.idle * 1000) + '<br>Together $' + P.fmt(q.all * 1000) }; });
      note.innerHTML = '<span class="keydot c-blue"></span>Rushing <span class="keydot c-green" style="margin-left:14px"></span>Waiting <span class="keydot c-ink" style="margin-left:14px"></span>Together. The yellow dot is the cheapest date.';
    }
    root.dataset.ready = '1';
  }
  sync(); P.fit($('pl-net'), show);
})();
