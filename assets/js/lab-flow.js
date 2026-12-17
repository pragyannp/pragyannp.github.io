/* lab-flow.js: designing a system that people pass through. A loan office as an open network of queues
   (Jackson 1957): random arrivals, random service times, several people at each stage, and papers that come back.
   Each stage then behaves like its own M/M/c queue, so the waits are exact (Erlang 1917), Little's law adds them up,
   and the cheapest team can be found one stage at a time. The dots are a separate event-by-event simulation. */
(function () {
  'use strict';
  var P = window.PNP;
  // minutes each application takes, dollars an hour for one person or machine
  var STAGES = [{ name: 'Check the papers', short: 'Papers', mins: 6, pay: 25 }, { name: 'Score the risk', short: 'Score', mins: 1, pay: 15 }, { name: 'Review by hand', short: 'Review', mins: 30, pay: 45 }, { name: 'Pay out', short: 'Pay out', mins: 4, pay: 25 }], REFUSED = 0.2, PASSED = 0.5, MOST = 45;

  var arrivals = function (g, r, v) { return [g / (1 - r), g, g * v, g * (1 - REFUSED - v + v * PASSED)]; }; // applications an hour reaching each stage
  function queue(l, mu, c) { // l an hour arrive, one person handles mu an hour, c people
    var a = l / mu, rho = a / c; if (l <= 0) return { rho: 0, wait: 0, inside: 0, line: 0 }; if (rho >= 1) return { rho: rho, wait: Infinity, inside: Infinity, line: Infinity };
    var b = 1; for (var k = 1; k <= c; k++) b = a * b / (k + a * b); var hold = b / (1 - rho * (1 - b)), wait = hold / (c * mu - l); return { rho: rho, hold: hold, wait: wait, line: l * wait, inside: l * wait + a };
  }
  function office(g, r, v, team) { var l = arrivals(g, r, v), q = STAGES.map(function (s, i) { return queue(l[i], 60 / s.mins, team[i]); }), all = q.reduce(function (s, x) { return s + x.inside; }, 0); return { rate: l, q: q, inside: all, time: all / g }; }
  function cheapest(g, r, v, cost) { var l = arrivals(g, r, v); return STAGES.map(function (s, i) { var best = 1, low = Infinity; for (var c = 1; c <= MOST; c++) { var q = queue(l[i], 60 / s.mins, c), k = c * s.pay + cost * q.inside; if (k < low - 1e-9) { low = k; best = c; } } return best; }); }

  // ---------- the simulation, in minutes ----------
  function Sim(seed) { this.u = P.rng(seed); this.t = 0; this.stage = STAGES.map(function () { return { busy: [], line: [] }; }); this.next = 0; this.moving = []; this.done = []; this.n = 0; this.sum = 0; }
  Sim.prototype.gap = function (m) { return -Math.log(1 - this.u()) * m; };
  Sim.prototype.enter = function (job, i) { job.at = i; job.since = this.t; this.stage[i].line.push(job); };
  // set: {g, r, v, team}. travel: minutes the dot spends on its way, left out of its time in the office
  Sim.prototype.run = function (to, set, travel) {
    var me = this; travel = travel || 0;
    for (;;) {
      this.stage.forEach(function (s, i) { while (s.line.length && s.busy.length < set.team[i]) { var j = s.line.shift(); j.end = me.t + me.gap(STAGES[i].mins); s.busy.push(j); } });
      var when = this.next, what = null; this.stage.forEach(function (s) { s.busy.forEach(function (j) { if (j.end < when) { when = j.end; what = j; } }); }); this.moving.forEach(function (j) { if (j.lands < when) { when = j.lands; what = j; } });
      if (when > to) { this.t = to; return; } this.t = when;
      if (!what) { this.next = this.t + this.gap(60 / set.g); this.send({ id: this.n++, spent: 0 }, -1, 0, travel); continue; }
      if (what.lands !== undefined && what.lands === when && what.at < 0) { var go = what.to; delete what.lands; this.moving.splice(this.moving.indexOf(what), 1); this.enter(what, go); continue; }
      var i = what.at, s = this.stage[i]; s.busy.splice(s.busy.indexOf(what), 1); what.spent += this.t - what.since; var p = this.u(), to2 = i === 0 ? (p < set.r ? 0 : 1) : i === 1 ? (p < REFUSED ? -1 : p < REFUSED + set.v ? 2 : 3) : i === 2 ? (p < PASSED ? 3 : -1) : 9;
      if (to2 < 0 || to2 === 9) { this.sum += what.spent; this.done.push({ t: this.t, spent: what.spent, from: i, good: to2 === 9 }); if (this.done.length > 400) this.done.shift(); this.left = (this.left || 0) + 1; } else this.send(what, i, to2, travel);
    }
  };
  Sim.prototype.send = function (job, from, to, travel) { if (!travel) { this.enter(job, to); return; } job.at = -1; job.from = from; job.to = to; job.began = this.t; job.lands = this.t + travel; this.moving.push(job); };
  window.PNP_FLOW = { STAGES: STAGES, queue: queue, office: office, cheapest: cheapest, Sim: Sim };

  // ---------- the figure ----------
  var root = document.querySelector('[data-live="flow"]'); if (!root) return;
  var C = P.C, $ = function (i) { return document.getElementById(i); }, team = [4, 1, 5, 2], sim = null, cv = root.querySelector('canvas'), ctx = cv.getContext('2d'), W = 0, H = 0, wait = 0, SPEED = 4, TRAVEL = 3, said = 0;
  function later() { cancelAnimationFrame(wait); wait = requestAnimationFrame(show); }
  var pct = function (v) { return v + '%'; }, g = P.slider('fl-g', String, later), r = P.slider('fl-r', pct, later), v = P.slider('fl-v', pct, later), cost = P.slider('fl-c', function (x) { return '$' + x; }, later);
  var set = function () { return { g: g(), r: r() / 100, v: v() / 100, team: team }; }, mins = function (h) { var m = h * 60; return !isFinite(m) ? 'no end' : m < 1 ? 'under a minute' : m < 100 ? Math.round(m) + (Math.round(m) === 1 ? ' minute' : ' minutes') : (m / 60).toFixed(1) + ' hours'; };
  var crew = root.querySelector('.crew'); STAGES.forEach(function (s, i) { var d = document.createElement('div'); d.innerHTML = '<b>' + s.name + '</b><span><button type="button" aria-label="One fewer at: ' + s.name.toLowerCase() + '">−</button><output></output><button type="button" aria-label="One more at: ' + s.name.toLowerCase() + '">+</button></span>'; var b = d.querySelectorAll('button'); b[0].addEventListener('click', function () { team[i] = Math.max(1, team[i] - 1); fresh(); }); b[1].addEventListener('click', function () { team[i] = Math.min(MOST, team[i] + 1); fresh(); }); crew.appendChild(d); });
  $('fl-best').addEventListener('click', function () { var s = set(); team = cheapest(s.g, s.r, s.v, cost()); fresh(); });
  // Start from a day that is already under way
  function fresh() { sim = new Sim(7); var s = set(); sim.next = 0; sim.run(stuck(s) ? 240 : 900, s); sim.sum = 0; sim.left = 0; sim.done = []; show(); paint(); }
  var stuck = function (s) { return office(s.g, s.r, s.v, s.team).q.some(function (q) { return q.rho >= 1; }); };

  var place = function (i) { return { x: W * (i + 0.5) / 4, y: H * 0.36 }; };
  function paint() {
    if (!W) return; ctx.clearRect(0, 0, W, H); var bw = Math.min(150, W / 4 - 18), bh = Math.min(92, H * 0.28), path = function (a, b, loop) { ctx.beginPath(); if (loop) { ctx.moveTo(a.x + bw * 0.3, a.y - bh / 2); ctx.bezierCurveTo(a.x + bw * 0.45, a.y - bh / 2 - 56, a.x - bw * 0.45, a.y - bh / 2 - 56, a.x - bw * 0.3, a.y - bh / 2 - 3); } else { ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); } ctx.stroke(); };
    ctx.lineWidth = 2; ctx.strokeStyle = '#24244a40'; path({ x: 0, y: place(0).y }, place(0)); path(place(0), place(1)); path(place(1), place(2)); path(place(2), place(3)); path(place(3), { x: W, y: place(3).y }); path(place(0), 0, true);
    var a = place(1), b = place(3); ctx.beginPath(); ctx.moveTo(a.x, a.y - bh / 2); ctx.bezierCurveTo(a.x + 30, a.y - bh / 2 - 60, b.x - 30, b.y - bh / 2 - 60, b.x, b.y - bh / 2); ctx.stroke();
    var slim = W < 560; ctx.textAlign = 'center';
    STAGES.forEach(function (s, i) {
      var p = place(i), st = sim.stage[i], hot = st.line.length > 12, n = team[i], per = Math.max(4, Math.ceil(Math.sqrt(n * 1.6))), size = Math.min(15, (bw - 16) / per - 3, (bh - 34) / Math.ceil(n / per) - 3); ctx.fillStyle = hot ? C.red : '#fff'; ctx.strokeStyle = C.ink; ctx.lineWidth = 1.5; ctx.fillRect(p.x - bw / 2, p.y - bh / 2, bw, bh); ctx.strokeRect(p.x - bw / 2, p.y - bh / 2, bw, bh);
      ctx.fillStyle = C.ink; ctx.font = '640 ' + (slim ? 13 : 15) + 'px Archivo, sans-serif'; ctx.fillText(s.short, p.x, p.y - bh / 2 + 20);
      for (var k = 0; k < n; k++) { var row = Math.floor(k / per), inRow = Math.min(per, n - row * per), x = p.x - inRow * (size + 3) / 2 + (k % per) * (size + 3) + 1.5, y = p.y - bh / 2 + 30 + row * (size + 3); ctx.fillStyle = k < st.busy.length ? C.blueMark : '#fff'; ctx.strokeStyle = C.blueInk; ctx.lineWidth = 1.2; ctx.fillRect(x, y, size, size); ctx.strokeRect(x, y, size, size); }
      var dots = slim ? 5 : 10, gap = slim ? 12 : 13, rows = Math.floor((H - p.y - bh / 2 - 34) / gap), show2 = Math.min(st.line.length, dots * rows); ctx.fillStyle = hot ? C.redMark : C.ink; for (k = 0; k < show2; k++) { ctx.beginPath(); ctx.arc(p.x - (dots - 1) * gap / 2 + (k % dots) * gap, p.y + bh / 2 + 16 + Math.floor(k / dots) * gap, 4.2, 0, 7); ctx.fill(); } if (st.line.length > show2) { ctx.fillStyle = C.ink; ctx.fillText('+ ' + (st.line.length - show2), p.x, H - 8); }
    });
    ctx.fillStyle = C.ink; sim.moving.forEach(function (j) { var f = (sim.t - j.began) / TRAVEL, x, y, to = place(j.to), from = j.from < 0 ? { x: -8, y: to.y } : place(j.from); if (j.from === j.to) { var q = f, x0 = from.x + bw * 0.3, x1 = from.x - bw * 0.3, y0 = from.y - bh / 2; x = x0 + (x1 - x0) * q; y = y0 - 4 * 42 * q * (1 - q); } else if (j.from === 1 && j.to === 3) { var m = 1 - f, yb = from.y - bh / 2; x = m * m * m * from.x + 3 * m * m * f * (from.x + 30) + 3 * m * f * f * (to.x - 30) + f * f * f * to.x; y = m * m * m * yb + 3 * m * f * (yb - 60) + f * f * f * yb; } else { x = from.x + (to.x - from.x) * f; y = from.y; if (Math.abs(x - from.x) < bw / 2 && j.from >= 0 || Math.abs(x - to.x) < bw / 2) return; } ctx.beginPath(); ctx.arc(x, y, 4.6, 0, 7); ctx.fill(); });
    sim.done.forEach(function (d) { var f = (sim.t - d.t) / 5; if (f > 1 || f < 0) return; var p = place(d.from); ctx.globalAlpha = 1 - f; ctx.fillStyle = d.good ? C.greenMark : C.greyMark; ctx.beginPath(); ctx.arc(d.good ? p.x + bw / 2 + f * (W - p.x - bw / 2) : p.x + bw * 0.28, d.good ? p.y : p.y + bh / 2 + f * 60, 5, 0, 7); ctx.fill(); ctx.globalAlpha = 1; });
  }
  function show() {
    var s = set(), o = office(s.g, s.r, s.v, team), jam = o.q.map(function (q, i) { return q.rho >= 1 ? i : -1; }).filter(function (i) { return i >= 0; }), top = o.q.reduce(function (m, q, i) { return q.rho > o.q[m].rho ? i : m; }, 0), name = function (i) { return STAGES[i].name.toLowerCase(); };
    var pay = team.reduce(function (z, n, i) { return z + n * STAGES[i].pay; }, 0), hourly = pay + cost() * o.inside, best = cheapest(s.g, s.r, s.v, cost()), bo = office(s.g, s.r, s.v, best), bc = best.reduce(function (z, n, i) { return z + n * STAGES[i].pay; }, 0) + cost() * bo.inside, same = best.join() === team.join();
    var without = jam.length ? null : team.slice(); if (without) without[top] += 1; var plus = without && office(s.g, s.r, s.v, without);
    root.querySelector('.c-words').innerHTML = jam.length ? 'At <strong>' + name(jam[0]) + '</strong>, ' + o.rate[jam[0]].toFixed(0) + ' applications arrive every hour and the team can finish ' + (team[jam[0]] * 60 / STAGES[jam[0]].mins).toFixed(0) + '. The line grows for as long as the doors stay open. Add a person there, or send fewer papers back.' : 'An application spends <strong>' + mins(o.time) + '</strong> in the office on average, for ' + mins(STAGES.reduce(function (z, x, i) { return z + o.rate[i] / s.g * x.mins / 60; }, 0)) + ' of actual work. The tightest stage is <strong>' + name(top) + '</strong>, busy ' + Math.round(100 * o.q[top].rho) + '% of the time. One more person there would bring it down to ' + mins(plus.time) + '. ' + (same ? 'This is the cheapest team for these numbers, at $' + P.fmt(hourly) + ' an hour with the waiting counted.' : 'This team costs $' + P.fmt(hourly) + ' an hour with the waiting counted. The best one costs $' + P.fmt(bc) + '.');
    crew.querySelectorAll('div').forEach(function (d, i) { d.querySelector('output').textContent = team[i]; d.classList.toggle('jam', o.q[i].rho >= 1); });
    var full = Math.min.apply(null, STAGES.map(function (x, i) { return team[i] * 60 / x.mins / (o.rate[i] / s.g || 1e-9); })), end = Math.max(70, Math.min(90, s.g + 8)), f = P.frame($('fl-curve'), { h: 320, x: [0, end], y: [0, 180], yTicks: [0, 30, 60, 90, 120, 150, 180], yLabel: 'Minutes in the office', xLabel: 'Applications an hour', m: { t: 28 }, label: 'Average time in the office as more applications arrive' }), pts = [], base = bo && [], add = function (t, list) { for (var x = 0.5; x <= end; x += 0.25) { var y = 60 * office(x, s.r, s.v, t).time; if (y > 180 || !isFinite(y)) break; list.push([f.sx(x), f.sy(y)]); } };
    if (!same) { add(best, base); P.el('path', { d: P.path(base), fill: 'none', stroke: C.greenMark, 'stroke-width': 2, 'stroke-dasharray': '6 5' }, f.g); } add(team, pts); if (pts.length) P.el('path', { d: P.path(pts), fill: 'none', stroke: C.blueMark, 'stroke-width': 3.5 }, f.g);
    if (full < end) { P.el('rect', { x: f.sx(full), y: f.m.t, width: f.sx(end) - f.sx(full), height: f.h - f.m.t - f.m.b, fill: C.red, opacity: 0.6 }, f.g); P.refX(f, full, 'All it can take', full > end * 0.62 ? 'left' : 'right'); } if (!jam.length && o.time * 60 <= 180) P.el('circle', { cx: f.sx(s.g), cy: f.sy(60 * o.time), r: 7, fill: C.sun, stroke: C.ink, 'stroke-width': 2 }, f.g); P.hover($('fl-curve'), f, function (x) { var q = office(Math.max(0.5, x), s.r, s.v, team); return { x: f.sx(x), y: f.sy(Math.min(180, 60 * q.time)), html: '<b>' + Math.round(x) + ' an hour</b><br>' + (isFinite(q.time) ? mins(q.time) : 'The line never stops growing') }; });
    $('fl-table').innerHTML = '<thead><tr><th scope="col">Stage</th><th scope="col">Arrive an hour</th><th scope="col">Busy</th><th scope="col">In line</th><th scope="col">Wait</th></tr></thead><tbody>' + STAGES.map(function (x, i) { var q = o.q[i], m = q.wait * 60; return '<tr><th scope="row">' + x.name + '</th><td>' + o.rate[i].toFixed(1) + '</td><td>' + (q.rho >= 1 ? '<strong class="t-red">over 100%</strong>' : Math.round(100 * q.rho) + '%') + '</td><td>' + (isFinite(q.line) ? q.line.toFixed(1) : '∞') + '</td><td>' + (isFinite(m) ? m.toFixed(m < 10 ? 1 : 0) + ' min' : '∞') + '</td></tr>'; }).join('') + '</tbody>'; tell(true); root.dataset.ready = '1';
  }
  function tell(now) { var s = set(), t = performance.now(); if (!now && t - said < 900) return; said = t; var o = office(s.g, s.r, s.v, team); $('fl-sim').innerHTML = !isFinite(o.time) ? 'No average exists here: every application waits longer than the one before.' : 'The yellow dot is you' + (cheapest(s.g, s.r, s.v, cost()).join() === team.join() ? '. ' : ', the dashed line the best team. ') + (sim && sim.left > 30 ? 'The last ' + P.fmt(sim.left) + ' dots averaged ' + mins(sim.sum / sim.left / 60) + ', and the theory says ' + mins(o.time) + '.' : 'Watch the dots for a while and compare.'); }
  function measure() { var k = Math.min(2, window.devicePixelRatio || 1); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * k; cv.height = H * k; ctx.setTransform(k, 0, 0, k, 0, 0); if (!sim) fresh(); else { show(); paint(); } }
  P.fit(cv, measure); if (document.fonts && document.fonts.ready) document.fonts.ready.then(paint);
  P.animate(cv, function (dt) { var s = set(); if (sim.stage.some(function (x) { return x.line.length > 400; })) return; sim.run(sim.t + dt * SPEED, s, TRAVEL); paint(); tell(); });
})();
