/* delivery.js: the delivery project, to try out. The answers come from delivery-data.js, which the project's own
   model wrote: for each road and starting hour, the times a truck beats with 5% to 95% certainty.
   Trips with several stops are driven 4,000 times on a running clock, as in cpp/trip_engine.cpp.
   The hub game counts real late trips. The best plans were found by integer programming. */
(function () {
  'use strict';
  var root = document.querySelector('[data-live="delivery"]'), D = window.PNP_DELIVERY; if (!root || !D) return;
  var P = window.PNP, K = window.PNP_K, C = P.C, $ = function (i) { return document.getElementById(i); }, all = function (q) { return Array.prototype.slice.call(root.querySelectorAll(q)); };
  var DRAWS = 4000, MOST = 4, ENOUGH = 20, KNOTS = D.levels.map(P.PhiInv), N = D.hubs.length / 3;
  var hub = function (i) { return { lon: D.hubs[3 * i] / 100, lat: D.hubs[3 * i + 1] / 100, n: D.hubs[3 * i + 2] }; }, name = function (i) { return D.names[i] || 'A small hub'; };
  D.runs.forEach(function (r) { for (var i = 0; i < r[6].length; i++) if (i % 7) r[6][i] += r[6][i - 1]; }); // the file holds steps from level to level
  var from = {}; D.runs.forEach(function (r) { (from[r[0]] = from[r[0]] || []).push(r); });
  Object.keys(from).forEach(function (k) { from[k].sort(function (a, b) { return name(a[1]).localeCompare(name(b[1])); }); });
  var starts = Object.keys(from).map(Number).sort(function (a, b) { return name(a).localeCompare(name(b)); }), biggest = starts.slice().sort(function (a, b) { return hub(b).n - hub(a).n; });
  var road = function (a, b) { return (from[a] || []).filter(function (r) { return r[1] === b; })[0]; };
  var mode = 'promise', stops = [], mine = [], budget = '0.1', over = -1;

  // ---------- one trip, driven many times ----------
  var luck = (function () { // evenly spread luck, shuffled again for each leg (a Latin hypercube): much less noise than plain random numbers
    var u = P.rng(7), z = new Float64Array(DRAWS * MOST); for (var k = 0; k < MOST; k++) { var a = Array.from({ length: DRAWS }, function (_, i) { return P.PhiInv((i + 0.5) / DRAWS); }); if (k) for (var i = DRAWS - 1; i > 0; i--) { var j = Math.min(i, Math.floor(P.Phi(u.normal()) * (i + 1))), t = a[i]; a[i] = a[j]; a[j] = t; } for (i = 0; i < DRAWS; i++) z[i * MOST + k] = a[i]; } return z; })();
  function drive(way, hour) {
    var out = new Float64Array(DRAWS), begin = hour * 60;
    for (var i = 0; i < DRAWS; i++) {
      var t = begin;
      for (var k = 0; k < way.length; k++) {
        var z = luck[i * MOST + k], at = 7 * (Math.floor(t / 60) % 24), j = 1, q = way[k][6]; while (j < 6 && z > KNOTS[j]) j++;
        var lo = Math.log(q[at + j - 1]), hi = Math.log(q[at + j]); t += Math.exp(lo + (hi - lo) * (z - KNOTS[j - 1]) / (KNOTS[j] - KNOTS[j - 1]));
      }
      out[i] = t - begin;
    }
    return out.sort();
  }
  var beat = function (sorted, p) { var x = p * (sorted.length - 1), i = Math.floor(x); return sorted[i] + (sorted[Math.min(i + 1, sorted.length - 1)] - sorted[i]) * (x - i); };

  // ---------- the hub game ----------
  function rescued(list, trips) {
    var on = {}; list.forEach(function (h) { on[h] = 1; });
    return trips.reduce(function (n, t) { var got = 0; for (var i = 1; i < t.length; i += 2) if (on[t[i]]) got += t[i + 1]; return n + (got >= t[0]); }, 0);
  }
  var effort = function (list) { return list.reduce(function (s, h) { return s + hub(h).n; }, 0) / D.all; };
  var fixable = []; for (var i = 0; i < N; i++) if (hub(i).n >= ENOUGH) fixable.push(i);
  fixable.sort(function (a, b) { return name(a).localeCompare(name(b)); });
  window.PNP_DELIVERY_TEST = { drive: drive, beat: beat, rescued: rescued, road: road, starts: starts };

  // ---------- words for times ----------
  var hours = function (m) { return m < 90 ? Math.round(m) + ' minutes' : (m / 60).toFixed(m < 600 ? 1 : 0).replace('.0', '') + ' hours'; };
  var clock = function (m) { m = 5 * Math.round(m / 5); var h = Math.floor(m / 60) % 24, x = m % 60, d = Math.floor(m / 1440); return (h < 10 ? '0' : '') + h + ':' + (x < 10 ? '0' : '') + x + (d === 0 ? ' the same day' : d === 1 ? ' the next day' : ', ' + (['two', 'three', 'four', 'five', 'six'][d - 2] || d) + ' days later'); };
  var hour = P.slider('dl-hour', function (h) { return (h < 10 ? '0' : '') + h + ':00'; }, later), cost = P.slider('dl-cost', function (c) { return c === 1 ? 'one early' : c + ' early'; }, later);
  var wait = 0; function later() { cancelAnimationFrame(wait); wait = requestAnimationFrame(show); }

  // ---------- the map ----------
  var cv = root.querySelector('.dl-map canvas'), tip = root.querySelector('.dl-map .tip'), under = document.createElement('canvas'), spot = [];
  var board = K.board(cv, paint);
  function place(W, H) { var x0 = 68.1, x1 = 97.4, y0 = 7.9, y1 = 33.3, k = Math.cos(22 * Math.PI / 180), s = Math.min(W / ((x1 - x0) * k), H / (y1 - y0)), dx = (W - (x1 - x0) * k * s) / 2, dy = (H - (y1 - y0) * s) / 2; for (var i = 0; i < N; i++) { var h = hub(i); spot[i] = [dx + (h.lon - x0) * k * s, dy + (y1 - h.lat) * s]; } }
  function ground(W, H, sharp) { // roads and small hubs don't change, so they are drawn once
    under.width = W * sharp; under.height = H * sharp; var c = under.getContext('2d'); c.scale(sharp, sharp); c.lineCap = 'round'; c.strokeStyle = C.ink;
    for (var i = 0; i < D.roads.length; i += 3) { var a = spot[D.roads[i]], b = spot[D.roads[i + 1]], w = Math.sqrt(D.roads[i + 2] / 120); c.globalAlpha = 0.07 + 0.2 * Math.min(1, w); c.lineWidth = 0.5 + 1.6 * Math.min(1, w); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); }
    c.globalAlpha = 1; c.fillStyle = C.greyMark; for (i = 0; i < N; i++) { c.beginPath(); c.arc(spot[i][0], spot[i][1], 1.3, 0, 7); c.fill(); }
  }
  var size = 0, last = function () { return stops[stops.length - 1]; }, R = function (i) { return 3.4 + Math.sqrt(hub(i).n) * 0.33; };
  var open = function () { return mode === 'fix' ? fixable : starts.concat(stops.length < MOST + 1 ? (from[last()] || []).map(function (r) { return r[1]; }) : []); };
  function paint(ctx, W, H) {
    if (size !== W + H / 1e4) { size = W + H / 1e4; place(W, H); ground(W, H, Math.min(2, window.devicePixelRatio || 1)); }
    ctx.drawImage(under, 0, 0, W, H); var line = function (a, b, c, w) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(spot[a][0], spot[a][1]); ctx.lineTo(spot[b][0], spot[b][1]); ctx.stroke(); };
    if (mode === 'fix') { fixable.slice().sort(function (a, b) { return hub(b).n - hub(a).n; }).forEach(function (i) { var on = mine.indexOf(i) >= 0; K.dot(ctx, spot[i][0], spot[i][1], R(i) + (on ? 1.5 : 0), on ? C.redMark : C.blue, on ? '#fff' : C.blueMark, on ? 2 : 1); }); }
    else {
      if (stops.length <= MOST) (from[last()] || []).forEach(function (r) { line(r[0], r[1], C.blueMark, 1.1); });
      for (var i = 1; i < stops.length; i++) line(stops[i - 1], stops[i], C.redMark, 4);
      open().forEach(function (i) { if (stops.indexOf(i) < 0) K.dot(ctx, spot[i][0], spot[i][1], from[i] ? R(i) : 4, from[i] ? C.blueMark : '#fff', from[i] ? '#fff' : C.blueMark, 1.4); });
      stops.forEach(function (i, n) { K.dot(ctx, spot[i][0], spot[i][1], 8.5, C.redMark, '#fff', 2); K.text(ctx, String(n + 1), spot[i][0], spot[i][1] + 0.5, { size: 11, weight: 700, align: 'center', base: 'middle', color: '#fff' }); });
      var seen = []; stops.forEach(function (i, n) { if (seen.indexOf(i) >= 0) return; seen.push(i); tag(ctx, W, i, n === 0 || spot[i][0] <= spot[stops[0]][0]); });
    }
    if (over >= 0) K.dot(ctx, spot[over][0], spot[over][1], R(over) + 4, null, C.ink, 2);
  }
  function tag(ctx, W, i, left) { var t = name(i); ctx.font = K.font(13, 640); var w = ctx.measureText(t).width, x = spot[i][0], y = spot[i][1]; if (left && x - 14 - w < 2) left = false; if (!left && x + 14 + w > W - 2) left = true; x = left ? x - 14 - w : x + 14; ctx.fillStyle = 'rgba(255,255,255,.86)'; ctx.fillRect(x - 3, y - 10, w + 6, 20); K.text(ctx, t, x, y + 0.5, { size: 13, weight: 640, base: 'middle', color: C.ink }); }
  function near(ev, reach) { var p = K.at(cv, ev), best = -1, d = reach * reach; open().forEach(function (i) { var e = Math.pow(spot[i][0] - p[0], 2) + Math.pow(spot[i][1] - p[1], 2); if (e < d) { d = e; best = i; } }); return best; }
  cv.addEventListener('pointermove', function (ev) { if (ev.pointerType === 'touch') return; var i = near(ev, 18); cv.style.cursor = i >= 0 ? 'pointer' : ''; if (i === over) return; over = i; tip.classList.toggle('on', i >= 0); if (i >= 0) { tip.innerHTML = '<b>' + name(i) + '</b><br>' + (mode === 'fix' ? P.fmt(hub(i).n) + ' trucks sent out, ' + (100 * hub(i).n / D.all).toFixed(1) + '% of all' : road(last(), i) && stops.length <= MOST ? 'Go here next' : 'Start here'); tip.style.left = spot[i][0] + 'px'; tip.style.top = spot[i][1] - R(i) + 'px'; } board.soon(); });
  cv.addEventListener('pointerleave', function () { over = -1; tip.classList.remove('on'); board.soon(); });
  cv.addEventListener('click', function (ev) { var i = near(ev, 24); if (i < 0) return; if (mode === 'fix') toggle(i); else if (stops.length <= MOST && road(last(), i)) stops.push(i); else if (from[i]) stops = [i, from[i].slice().sort(function (a, b) { return b[3] - a[3]; })[0][1]]; tip.classList.remove('on'); show(); });

  // ---------- choosing stops with lists ----------
  var option = function (v, t, on) { return '<option value="' + v + '"' + (on ? ' selected' : '') + '>' + t + '</option>'; };
  function lists() {
    var box = root.querySelector('.dl-stops'), html = '<div class="ctl"><label for="dl-s0">From</label><select class="pick-one" id="dl-s0">' + starts.map(function (i) { return option(i, name(i), i === stops[0]); }).join('') + '</select></div>';
    for (var k = 1; k <= Math.min(stops.length, MOST); k++) { var next = from[stops[k - 1]]; if (!next) break; html += '<div class="ctl"><label for="dl-s' + k + '">' + (k === 1 ? 'To' : 'Then to') + '</label><select class="pick-one" id="dl-s' + k + '">' + (k > 1 ? option(-1, 'End of the trip', stops[k] === undefined) : '') + next.map(function (r) { return option(r[1], name(r[1]), r[1] === stops[k]); }).join('') + '</select></div>'; }
    var held = document.activeElement && document.activeElement.id; box.innerHTML = html; if (/^dl-s\d$/.test(held || '') && $(held)) $(held).focus();
    box.querySelectorAll('select').forEach(function (s, k) { s.addEventListener('change', function () { var v = Number(s.value); stops = stops.slice(0, k); if (v >= 0) stops.push(v); if (k === 0) stops.push(from[v].slice().sort(function (a, b) { return b[3] - a[3]; })[0][1]); show(); }); });
  }

  // ---------- promise a time ----------
  function promise() {
    lists(); var way = stops.slice(1).map(function (b, k) { return road(stops[k], b); }), h = hour(), c = cost(), p = c / (c + 1), t = drive(way, h), best = beat(t, p), map = way.reduce(function (s, r) { return s + r[2]; }, 0);
    var one = way.length === 1 ? way[0] : null, past = Math.min.apply(null, way.map(function (r) { return r[3]; }));
    root.querySelector('.c-words').innerHTML = 'The map says ' + hours(map) + '. <strong>Promise ' + hours(best) + '</strong>: arrival at ' + clock(h * 60 + best) + '. Of 100 trucks like this one, ' + Math.round(100 * p) + ' would be there by then. ' + (one && one[4] >= 4 ? 'In the week after, ' + one[4] + ' trucks drove this road, and ' + (one[5] === one[4] ? 'all of them' : one[5]) + ' met their 80% promise.' : 'It rests on ' + past + (way.length > 1 ? ' or more earlier trucks on each road.' : ' earlier trucks.'));
    // a hundred dots, each one truck in a hundred
    var v = Array.from({ length: 100 }, function (_, i) { return beat(t, (i + 0.5) / 100) / 60; }), lo = Math.min(map / 60, v[0]), hi = Math.max(v[98], best / 60 * 1.05), box = $('dl-dots'), high = 210, f = P.frame(box, { h: high, x: [Math.max(0, lo - (hi - lo) * 0.05), hi + (hi - lo) * 0.03], y: [0, 1], yTicks: [], xLabel: 'Hours from door to door', m: { t: 34, l: 6, r: 10 }, label: 'One hundred equally likely arrival times. ' + Math.round(100 * p) + ' fall before the promise.' });
    var r = Math.max(3, Math.min(5.4, f.w / 105)), bins = {}, late = 0, stack = {}; v.forEach(function (x) { var b = Math.round(f.sx(Math.min(x, hi)) / (2 * r + 0.8)); stack[b] = (stack[b] || 0) + 1; }); var tall = Math.max.apply(null, Object.keys(stack).map(function (k) { return stack[k]; })), step = Math.min(2 * r + 0.8, (high - 34 - 50 - r) / tall);
    v.forEach(function (x, i) { var b = Math.round(f.sx(Math.min(x, hi)) / (2 * r + 0.8)), n = bins[b] = (bins[b] || 0) + 1; var bad = i >= Math.round(100 * p); late += bad; P.el('circle', { cx: b * (2 * r + 0.8), cy: f.h - f.m.b - r - 2 - (n - 1) * step, r: r, fill: bad ? C.redMark : C.blueMark }, f.g); });
    P.refX(f, map / 60, 'The map', 'right'); var X = f.sx(best / 60); P.el('line', { x1: X, x2: X, y1: 20, y2: f.h - f.m.b, stroke: C.ink, 'stroke-width': 2 }, f.g); var word = P.el('text', { x: X, y: 13, 'text-anchor': X > f.w - 60 ? 'end' : 'middle', class: 'ref-t' }, f.g); word.textContent = 'Promise';
    // the promise for every starting hour
    var day = Array.from({ length: 24 }, function (_, i) { return beat(drive(way, i), p) / 60; }), top = Math.max.apply(null, day) * 1.12, g = P.frame($('dl-day'), { h: 190, x: [0, 24], y: [0, top], yn: 3, xTicks: [0, 6, 12, 18, 24], xFmt: function (x) { return (x < 10 ? '0' : '') + x + ':00'; }, yLabel: 'Hours', m: { t: 26, l: 40, r: 22 }, label: 'Promised hours by the hour the truck is scanned in' });
    var pts = [[g.sx(0), g.sy(day[0])]]; day.forEach(function (y, i) { pts.push([g.sx(i), g.sy(y)], [g.sx(i + 1), g.sy(y)]); }); P.el('path', { d: P.path(pts), fill: 'none', stroke: C.blueMark, 'stroke-width': 3, 'stroke-linejoin': 'round' }, g.g);
    P.el('circle', { cx: g.sx(h + 0.5), cy: g.sy(day[h]), r: 7, fill: C.redMark, stroke: '#fff', 'stroke-width': 2 }, g.g);
    P.hover($('dl-day'), g, function (x) { var i = P2(x); return { x: g.sx(i + 0.5), y: g.sy(day[i]), html: '<b>' + i + ':00 to ' + (i + 1) + ':00</b><br>Promise ' + hours(day[i] * 60) }; });
  }
  var P2 = function (x) { return Math.max(0, Math.min(23, Math.floor(x))); };

  // ---------- fix the hubs ----------
  var full = '';
  function toggle(i) { var at = mine.indexOf(i); full = ''; if (at >= 0) { mine.splice(at, 1); return; } if (effort(mine.concat(i)) > Number(budget) + 1e-9) { full = name(i); return; } mine.push(i); }
  function fix() {
    var plan = D.plans[budget], a = rescued(mine, D.train.trips), b = rescued(mine, D.test.trips), pa = rescued(plan, D.train.trips), pb = rescued(plan, D.test.trips), used = effort(mine), same = mine.length === plan.length && plan.every(function (h) { return mine.indexOf(h) >= 0; });
    $('dl-add').innerHTML = option(-1, 'Choose a hub', true) + fixable.filter(function (i) { return mine.indexOf(i) < 0; }).map(function (i) { return option(i, name(i) + ' (' + (100 * hub(i).n / D.all).toFixed(1) + '%)'); }).join('');
    root.querySelector('.c-words').innerHTML = (full ? '<strong>' + full + ' is too big</strong> for what is left of the budget. Take another hub away first, or click a smaller one. ' : '') + (same ? 'This is the best plan for the days it was made on, found with integer programming. It takes <strong>' + plan.length + ' hubs</strong>. In the week after, it would have rescued ' + pb + ' late trips.' : !mine.length ? 'You are the planner. Click the hubs you would send a team to. Each team <strong>halves the unusual waiting</strong> at its hub, and a late trip is rescued if that gets it there on time. The best plan rescues ' + pa + ' trips. Can you come close?' : (full ? '' : 'Your ' + (mine.length === 1 ? 'hub rescues' : mine.length + ' hubs rescue') + ' <strong>' + a + ' late trips</strong>. The best plan rescues ' + pa + '. ' + (a >= pa ? 'You matched it.' : a >= 0.85 * pa ? 'That is close.' : 'Some trips wait at two hubs, so they need both fixed.')));
    root.querySelector('.dl-used b').textContent = (100 * used).toFixed(1) + '% of ' + Math.round(100 * budget) + '%'; root.querySelector('.dl-used u').style.width = Math.min(100, 100 * used / budget) + '%';
    var box = $('dl-saved'), w = Math.max(260, box.clientWidth || 420), rows = [['The days you plan with', a, pa, D.train.late], ['The week after', b, pb, D.test.late]], most = Math.max(pa, a, 1), old = box.querySelector('svg'), svg = P.el('svg', { viewBox: '0 0 ' + w + ' 172', role: 'img', 'aria-label': 'Planning days: yours ' + a + ', best plan ' + pa + '. The week after: yours ' + b + ', best plan ' + pb + '.' }); if (old) old.remove(); box.insertBefore(svg, box.firstChild);
    rows.forEach(function (r, k) { var y = 88 * k; var t = P.el('text', { x: 0, y: y + 13, class: 'lab-t' }, svg); t.textContent = r[0] + ' (' + P.fmt(r[3]) + ' late trips)'; [[r[1], C.redMark, 'Yours'], [r[2], C.greyMark, 'Best plan']].forEach(function (q, j) { var yy = y + 22 + j * 24, len = Math.max(q[0] ? 2 : 0, (w - 132) * q[0] / most); P.el('rect', { x: 78, y: yy, width: len, height: 17, fill: q[1] }, svg); var a = P.el('text', { x: 0, y: yy + 13, class: 'lab-t' }, svg); a.textContent = q[2]; var b = P.el('text', { x: 78 + len + 7, y: yy + 13.5, class: 'ref-t' }, svg); b.textContent = q[0]; }); });
    root.querySelector('.dl-chosen').innerHTML = mine.length ? '<b>Chosen:</b> ' + mine.slice().sort(function (x, y) { return hub(y).n - hub(x).n; }).map(name).join(', ') + '.' : '';
  }
  $('dl-add').addEventListener('change', function (e) { if (Number(e.target.value) >= 0) { toggle(Number(e.target.value)); show(); } });
  root.querySelector('[data-do="plan"]').addEventListener('click', function () { full = ''; mine = D.plans[budget].slice(); show(); });
  root.querySelector('[data-do="clear"]').addEventListener('click', function () { full = ''; mine = []; show(); });
  P.segmented(root.querySelector('.budget'), function (v) { full = ''; budget = v; while (effort(mine) > Number(v) + 1e-9) mine.sort(function (a, b) { return hub(a).n - hub(b).n; }).pop(); show(); });
  P.segmented(root.querySelector('.kind'), function (v) { mode = v; over = -1; tip.classList.remove('on'); all('.for-promise').forEach(function (n) { n.hidden = v !== 'promise'; }); all('.for-fix').forEach(function (n) { n.hidden = v !== 'fix'; }); show(); });

  function show() { if (mode === 'fix') fix(); else promise(); board.soon(); root.dataset.ready = '1'; }
  stops = [biggest[0], biggest.slice(1).filter(function (b) { return road(biggest[0], b); })[0]]; P.fit(root, show);
})();
