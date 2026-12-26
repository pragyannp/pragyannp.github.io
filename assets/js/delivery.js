/* delivery.js: the delivery project, to try out. Four questions on one map.
   Walk the network   Node2Vec's walker (walk.js), and the look-alikes the trained model has found
   Make a hub late    CPM's forward pass on a typical week, the same steps as the project's cpp/cascade.cpp
   Promise a time     PERT on the model's good, usual and bad day, with LIME's reasons
   Repair the hubs    late trips of an unseen week; the best plans were found by integer programming
   Everything it knows is in delivery-data.js, which the project wrote. */
(function () {
  'use strict';
  var D = window.PNP_DELIVERY; if (!D) return;
  var HANDLING = 60, WINDOW = 360, HORIZON = 4320, N = D.hubs.length / 3, DAY = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

  // ---------- a typical week as a network of trucks ----------
  var roads = {}, out = {}; // roads by "from * N + to", each with its trucks in order of leaving; out: the roads that begin at a hub
  (function () {
    var first = Infinity, last = -Infinity, n = 0;
    D.routes.forEach(function (line) {
      for (var w = 0; w < 3; w++) for (var d = 0; d < 7; d++) if (line[1] >> d & 1) for (var k = 2, before = null, begin = 1440 * (7 * w + d) + line[0]; k < line.length; k += 5) {
        var leg = { i: line[k], j: line[k + 1], leave: begin + line[k + 2], arrive: begin + line[k + 2] + line[k + 3], total: line[k + 4], next: null, stop: 0, late: 0, n: n++ }, key = leg.i * N + leg.j;
        if (before && before.j === leg.i) { before.next = leg; before.stop = Math.max(0, leg.leave - before.arrive); }
        if (!roads[key]) { roads[key] = { i: leg.i, j: leg.j, legs: [] }; (out[leg.i] = out[leg.i] || []).push(roads[key]); }
        roads[key].legs.push(leg); before = leg; first = Math.min(first, leg.leave); last = Math.max(last, leg.leave);
      }
    });
    Object.keys(roads).forEach(function (k) {
      var r = roads[k], t = r.legs.map(function (l) { return l.total; }).sort(function (a, b) { return a - b; }), m = t.length >> 1;
      r.legs.sort(function (a, b) { return a.leave - b.leave || a.n - b.n; }); r.legs.forEach(function (l, i) { l.at = i; l.road = r; });
      r.gap = (last - first) / t.length; r.cost = (t.length % 2 ? t[m] : (t[m - 1] + t[m]) / 2) + r.gap / 2;
    });
  })();
  // The usual way from one hub to every other: hubs from near to far, each with the road that leads to it
  var trees = {};
  function tree(hub) {
    if (trees[hub]) return trees[hub];
    var far = {}, by = {}, done = [], open = [[0, hub]]; far[hub] = 0;
    while (open.length) {
      var top = open[0], end = open.pop(), i = 0; if (open.length) { open[0] = end; for (;;) { var c = 2 * i + 1; if (c >= open.length) break; if (c + 1 < open.length && open[c + 1][0] < open[c][0]) c++; if (open[c][0] >= open[i][0]) break; var s = open[i]; open[i] = open[c]; open[c] = s; i = c; } }
      if (top[0] > far[top[1]]) continue; done.push(top[1]);
      (out[top[1]] || []).forEach(function (r) { var d = top[0] + r.cost; if (far[r.j] === undefined || d < far[r.j]) { far[r.j] = d; by[r.j] = r; open.push([d, r.j]); for (var k = open.length - 1; k; k = p) { var p = (k - 1) >> 1; if (open[p][0] <= open[k][0]) break; var s = open[p]; open[p] = open[k]; open[k] = s; } } });
    }
    return trees[hub] = { order: done, by: by };
  }
  function from(list, minute) { var a = 0, b = list.length; while (a < b) { var m = (a + b) >> 1; if (list[m].leave < minute) a = m + 1; else b = m; } return a; }
  /* Every truck that leaves the hub within six hours of `start` leaves `held` minutes late. One row per hub that parcels reach. */
  function hold(hub, start, held) {
    var touched = [], at = {}, rows = [];
    (out[hub] || []).forEach(function (r) { // the trucks, which drag their later legs along
      for (var k = from(r.legs, start); k < r.legs.length && r.legs[k].leave < start + WINDOW; k++) for (var leg = r.legs[k], delay = held; leg && delay > 0; leg = leg.next) { if (!leg.late) touched.push(leg); leg.late = Math.max(leg.late, delay); delay = Math.max(0, delay - Math.max(0, leg.stop - HANDLING)); }
    });
    var t = tree(hub); t.order.forEach(function (to) { // the parcels, once as planned and once as it happens
      var r = t.by[to]; if (!r) return;
      var L = r.legs, ready = start, readyLate = start, leg = null, was = at[r.i];
      if (r.i !== hub) {
        if (!was) return;
        ready = was.planned + HANDLING; readyLate = was.delayed + HANDLING; var on = was.leg.next && was.leg.next.road === r ? was.leg.next : null;
        if (on && was.got === was.leg) { if (on.arrive <= start + HORIZON) add(on, on, on.arrive, on.arrive + on.late, on.leave + on.late); return; }
        leg = on;
      }
      if (!leg) leg = L[from(L, ready)];
      if (!leg || leg.arrive > start + HORIZON) return;
      var k = leg.at; while (k < L.length && L[k].leave + L[k].late < readyLate) k++;
      var got = L[k] || null, then = got ? got.arrive + got.late : Math.max(readyLate, L[L.length - 1].leave) + r.gap + leg.arrive - leg.leave;
      add(leg, got, leg.arrive, Math.max(then, leg.arrive), got ? got.leave + got.late : then - leg.arrive + leg.leave);
      function add(leg, got, planned, delayed, leaves) { var e = { hub: to, from: r.i, leg: leg, got: got, planned: planned, delayed: delayed, leaves: leaves - start, arrives: delayed - start, lost: delayed - planned }; e.fell = r.i === hub || at[r.i].lost >= 1; e.kind = e.lost >= 1 ? 'late' : e.fell && held > 0 ? 'saved' : 'fine'; at[to] = e; rows.push(e); }
    });
    var late = rows.filter(function (e) { return e.kind === 'late'; }), lost = late.map(function (e) { return e.lost; }).sort(function (a, b) { return a - b; }), m = lost.length >> 1;
    touched.forEach(function (l) { l.late = 0; });
    return { rows: rows, reached: rows.length, late: late.length, missed: rows.filter(function (e) { return e.got !== e.leg; }).length, saved: rows.filter(function (e) { return e.kind === 'saved'; }).length, typical: lost.length ? (lost.length % 2 ? lost[m] : (lost[m - 1] + lost[m]) / 2) / 60 : 0, trucks: touched.length };
  }

  // ---------- a promise ----------
  var way = {}; D.runs.forEach(function (r, k) { r.why = D.why[k]; (way[r[0]] = way[r[0]] || []).push(r); });
  function path(list, hour, sure) { // PERT adds up along the trip, and the next road starts at the hour the truck is expected there
    var t = 0, v = 0, legs = list.map(function (r) { var h = Math.floor(hour + t / 60) % 24, m = r[5][h], a = m - r[6][h], b = m + r[7][h], e = (a + 4 * m + b) / 6, s = (b - a) / 3.3, l = { a: a, m: m, b: b, t: e, begins: t }; t += e; v += s * s; return l; });
    return { legs: legs, t: t, sigma: Math.sqrt(v), promise: t + D.z[Math.round(sure / 5) - 1] * Math.sqrt(v), map: list.reduce(function (s, r) { return s + r[2]; }, 0) };
  }

  // ---------- repairs ----------
  function repair(list) {
    var on = {}, trips = 0, min = 0, all = 0, home = 0, away = 0, hours = 0, gains = {}, best = D.plans[list.length]; list.forEach(function (h) { on[h] = 1; hours += D.hours[h]; });
    D.trips.forEach(function (t) { var g = 0; for (var i = 1; i < t.length; i += 2) if (on[t[i]]) g += t[i + 1]; trips += g >= t[0]; min += Math.min(g, t[0]); all += t[0]; });
    list.forEach(function (h) { var q = D.quiet[h]; if (!q) return; away += q[0]; for (var i = 1; i < q.length; i += 2) if (on[q[i]]) home += q[i + 1]; else { away += q[i + 1]; gains[q[i]] = (gains[q[i]] || 0) + q[i + 1]; } });
    if (best && D.together && best.every(function (h) { return on[h]; })) { home = D.together[list.length][0]; away = D.together[list.length][1]; } // one by one the hubs add up to nearly this
    return { trips: 100 * trips / D.trips.length, minutes: 100 * min / all, late: min / 10, hours: hours, home: home, away: away, gains: gains };
  }
  window.PNP_DELIVERY_TEST = { hold: hold, path: path, repair: repair, way: way };

  var root = document.querySelector('[data-live="delivery"]'); if (!root) return;
  var P = window.PNP, K = window.PNP_K, V = window.PNP_WALK, C = P.C, $ = function (i) { return document.getElementById(i); }, all = function (q) { return Array.prototype.slice.call(root.querySelectorAll(q)); }, words = root.querySelector('.c-words');
  var name = function (i) { return D.names[i]; }, sent = function (i) { return D.hubs[3 * i + 2]; }, byName = function (a, b) { return name(a).localeCompare(name(b)); }, bySize = function (a, b) { return sent(b) - sent(a); };
  var option = function (v, t, on) { return '<option value="' + v + '"' + (on ? ' selected' : '') + '>' + t + '</option>'; };
  var two = function (h) { return (h < 10 ? '0' : '') + h; }, one = function (v) { return v.toFixed(1).replace('.0', ''); };
  var hours = function (m) { return m < 90 ? Math.round(m) + ' minutes' : (m < 600 ? one(m / 60) : Math.round(m / 60)) + ' hours'; }, span = function (m) { return m < 60 ? m + ' minutes' : m === 60 ? '1 hour' : m / 60 + ' hours'; };
  var mode = 'walk', T = 0, over = -1, start = 0;

  // ---------- the map ----------
  var cv = root.querySelector('.dl-map canvas'), tip = root.querySelector('.dl-map .tip'), under = document.createElement('canvas'), spot = [], size = 0, board = K.board(cv, paint), real = function (i) { return D.hubs[3 * i] > 0; };
  function place(W, H) { var x0 = 68.1, x1 = 97.4, y0 = 7.9, y1 = 33.3, k = Math.cos(22 * Math.PI / 180), s = Math.min(W / ((x1 - x0) * k), H / (y1 - y0)), dx = (W - (x1 - x0) * k * s) / 2, dy = (H - (y1 - y0) * s) / 2; for (var i = 0; i < N; i++) spot[i] = real(i) ? [dx + (D.hubs[3 * i] / 100 - x0) * k * s, dy + (y1 - D.hubs[3 * i + 1] / 100) * s] : [-99, -99]; }
  function ground(W, H, sharp) { // roads and small hubs don't change, so they are drawn once
    under.width = W * sharp; under.height = H * sharp; var c = under.getContext('2d'); c.scale(sharp, sharp); c.lineCap = 'round'; c.strokeStyle = C.ink;
    for (var i = 0; i < D.roads.length; i += 3) { if (!real(D.roads[i]) || !real(D.roads[i + 1])) continue; var a = spot[D.roads[i]], b = spot[D.roads[i + 1]], w = Math.min(1, Math.sqrt(D.roads[i + 2] / 120)); c.globalAlpha = 0.05 + 0.13 * w; c.lineWidth = 0.5 + 1.2 * w; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); }
    c.globalAlpha = 1; c.fillStyle = '#c3c3d1'; for (i = 0; i < N; i++) { c.beginPath(); c.arc(spot[i][0], spot[i][1], 1.2, 0, 7); c.fill(); }
  }
  var R = function (i) { return 3.2 + Math.sqrt(sent(i)) * 0.3; };
  function paint(ctx, W, H) {
    if (size !== W + H / 1e4) { size = W + H / 1e4; place(W, H); ground(W, H, Math.min(2, window.devicePixelRatio || 1)); }
    ctx.drawImage(under, 0, 0, W, H); draw[mode](ctx, W, H);
    if (over >= 0) K.dot(ctx, spot[over][0], spot[over][1], (mode === 'delay' ? 6 : R(over)) + 4, null, C.ink, 2);
  }
  function line(ctx, a, b, color, w, p) { if (a[0] < 0 || b[0] < 0) return; ctx.strokeStyle = color; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(a[0] + (b[0] - a[0]) * p, a[1] + (b[1] - a[1]) * p); ctx.stroke(); }
  var taken = [];
  function tag(ctx, W, i, must) { // a name beside its hub, on the side where there is room; without room only if it must be there
    var t = name(i), x = spot[i][0], y = spot[i][1]; if (x < 0) return; ctx.font = K.font(13, 640); var w = ctx.measureText(t).width, sides = [[x + 13, y], [x - 13 - w, y], [x + 8, y - 17], [x + 8, y + 17], [x - 8 - w, y - 17], [x - 8 - w, y + 17]];
    var ok = sides.filter(function (s) { return s[0] > 2 && s[0] + w < W - 2 && !taken.some(function (q) { return s[0] < q[2] + 4 && s[0] + w + 4 > q[0] && Math.abs(s[1] - q[1]) < 19; }); })[0] || (must && sides[x + 13 + w > W - 2 ? 1 : 0]); if (!ok) return;
    taken.push([ok[0], ok[1], ok[0] + w]); ctx.fillStyle = 'rgba(255,255,255,.88)'; ctx.fillRect(ok[0] - 3, ok[1] - 9.5, w + 6, 19); K.text(ctx, t, ok[0], ok[1] + 0.5, { size: 13, weight: 640, base: 'middle', color: C.ink });
  }
  var draw = {
    walk: function (ctx, W) {
      taken = []; var i, k = Math.floor(trip.step), way = trip.way, friends = V.alike(trip.home);
      ctx.globalAlpha = 0.5; for (i = 0; i < N; i++) if (V.on(i)) K.dot(ctx, spot[i][0], spot[i][1], V.size(i), V.color(i)); ctx.globalAlpha = 1;
      ctx.strokeStyle = 'rgba(36,36,74,.62)'; ctx.lineWidth = 1.7; ctx.beginPath(); ctx.moveTo(spot[trip.home][0], spot[trip.home][1]); for (i = 1; i <= k; i++) if (real(way[i]) && real(way[i - 1])) ctx.lineTo(spot[way[i]][0], spot[way[i]][1]);
      var a = spot[way[k]], b = spot[way[Math.min(k + 1, way.length - 1)]], f = trip.step - k, me = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; ctx.lineTo(me[0], me[1]); ctx.stroke();
      for (i = 0; i <= k; i++) K.dot(ctx, spot[way[i]][0], spot[way[i]][1], 4.4, V.color(way[i]), '#fff', 1.3);
      friends.forEach(function (h) { K.dot(ctx, spot[h][0], spot[h][1], 7, V.color(h), C.ink, 2.2); }); K.dot(ctx, spot[trip.home][0], spot[trip.home][1], 9, C.ink, '#fff', 2.2);
      if (k < way.length - 1) K.dot(ctx, me[0], me[1], 7, C.ink, '#fff', 2.2); tag(ctx, W, trip.home, true); friends.slice(0, 3).forEach(function (h) { tag(ctx, W, h); });
    },
    delay: function (ctx, W, H) {
      var now = T * 60, dots = [], late = 0, saved = 0, small = W < 480; taken = [0, 1, 2, 3].map(function (k) { return [W - (small ? 130 : 180), H - 12 - 18 * k, W]; }); // the clock stands there
      event.rows.forEach(function (e) {
        if (now < e.leaves) return; var p = Math.min(1, (now - e.leaves) / Math.max(1, e.arrives - e.leaves)), a = spot[e.from], b = spot[e.hub];
        line(ctx, a, b, e.kind === 'late' ? 'rgba(224,106,80,.72)' : e.kind === 'saved' ? 'rgba(43,155,136,.6)' : 'rgba(100,116,229,.34)', e.kind === 'late' ? 2.2 : 1.4, p);
        if (p < 1) dots.push([a[0] + (b[0] - a[0]) * p, a[1] + (b[1] - a[1]) * p, 2.2, C.ink]); else { late += e.kind === 'late'; saved += e.kind === 'saved'; dots.push(e.kind === 'late' ? [b[0], b[1], 3.6 + Math.sqrt(e.lost / 60) * 1.15, C.redMark, 1] : e.kind === 'saved' ? [b[0], b[1], 4.4, C.greenMark, 1] : [b[0], b[1], 2.3, C.blueMark]); }
      });
      dots.sort(function (a, b) { return (a[4] || 0) - (b[4] || 0) || b[2] - a[2]; }).forEach(function (d) { if (d[0] >= 0) K.dot(ctx, d[0], d[1], d[2], d[3], d[4] ? '#fff' : null, 1.2); });
      var o = spot[pick.hub]; if (T > 0 && T < 72) { ctx.globalAlpha = 1 - (T % 6) / 6; K.dot(ctx, o[0], o[1], 9 + (T % 6) * 3, null, C.redMark, 2); ctx.globalAlpha = 1; }
      K.dot(ctx, o[0], o[1], 8.5, C.redInk, '#fff', 2); tag(ctx, W, pick.hub, true);
      event.worst.slice(0, small ? 4 : 7).forEach(function (e) { if (now >= e.arrives) tag(ctx, W, e.hub); });
      var m = start + now, x = W - 4, y = H - (small ? 46 : 62); K.text(ctx, DAY[Math.floor(m / 1440) % 7] + ', ' + two(Math.floor(m / 60) % 24) + ':' + two(Math.floor(m % 60 / 10) * 10), x, y, { size: small ? 17 : 22, weight: 680, align: 'right', color: C.ink }); K.text(ctx, late + (late === 1 ? ' hub late' : ' hubs late'), x, y + 22, { size: 14, weight: 640, align: 'right', color: C.redInk }); K.text(ctx, saved + ' took it up', x, y + 41, { size: 14, weight: 640, align: 'right', color: C.greenInk });
    },
    promise: function (ctx, W) {
      taken = []; var end = stops[stops.length - 1], open = stops.length <= MOST ? way[end] || [] : [];
      open.forEach(function (r) { line(ctx, spot[r[0]], spot[r[1]], 'rgba(100,116,229,.55)', 1.1, 1); });
      for (var i = 1; i < stops.length; i++) line(ctx, spot[stops[i - 1]], spot[stops[i]], C.redMark, 4, 1);
      starts.forEach(function (h) { K.dot(ctx, spot[h][0], spot[h][1], R(h), C.blueMark, '#fff', 1.4); }); open.forEach(function (r) { if (!way[r[1]]) K.dot(ctx, spot[r[1]][0], spot[r[1]][1], 3.6, '#fff', C.blueMark, 1.4); });
      road(stops[0], stops[1]).why[3].forEach(function (h) { if (stops.indexOf(h) < 0) K.dot(ctx, spot[h][0], spot[h][1], R(h) + 1.5, C.greenMark, '#fff', 1.6); });
      stops.forEach(function (h, n) { K.dot(ctx, spot[h][0], spot[h][1], 8.5, C.redMark, '#fff', 2); K.text(ctx, String(n + 1), spot[h][0], spot[h][1] + 0.5, { size: 11, weight: 700, align: 'center', base: 'middle', color: '#fff' }); });
      stops.forEach(function (h, n) { if (stops.indexOf(h) === n) tag(ctx, W, h, true); }); road(stops[0], stops[1]).why[3].slice(0, 4).forEach(function (h) { if (stops.indexOf(h) < 0) tag(ctx, W, h); });
    },
    repair: function (ctx, W) {
      taken = []; var got = repair(mine).gains; fixable.forEach(function (h) { if (mine.indexOf(h) < 0) K.dot(ctx, spot[h][0], spot[h][1], R(h), C.blue, C.blueMark, 1); });
      Object.keys(got).forEach(function (h) { if (got[h] >= 0.05) K.dot(ctx, spot[h][0], spot[h][1], 3 + 6 * Math.sqrt(got[h]), C.greenMark, '#fff', 1.4); });
      mine.forEach(function (h) { K.dot(ctx, spot[h][0], spot[h][1], R(h) + 1.5, C.redMark, '#fff', 2); }); mine.slice().sort(bySize).forEach(function (h) { tag(ctx, W, h, true); });
    }
  };
  var open = function () { return mode === 'walk' ? homes : mode === 'delay' ? holdable : mode === 'repair' ? fixable : starts.concat(stops.length <= MOST ? (way[stops[stops.length - 1]] || []).map(function (r) { return r[1]; }) : []); };
  function near(ev, reach) { var p = K.at(cv, ev), best = -1, d = reach * reach; open().forEach(function (i) { var e = Math.pow(spot[i][0] - p[0], 2) + Math.pow(spot[i][1] - p[1], 2); if (e < d) { d = e; best = i; } }); return best; }
  function about(i) {
    if (mode === 'walk') return i === trip.home ? 'The walk starts here' : 'Click to start the walk here';
    if (mode === 'repair') return P.fmt(D.hours[i]) + ' truck hours saved in the week if it is repaired';
    if (mode === 'promise') return stops.length <= MOST && road(stops[stops.length - 1], i) ? 'Go here next' : 'Start here';
    var e = event.rows.filter(function (e) { return e.hub === i; })[0]; return (i === pick.hub ? 'The delay begins here' : !e ? 'Out of reach within three days' : e.kind === 'late' ? 'Parcels arrive ' + hours(e.lost) + ' late' : e.kind === 'saved' ? 'The float took up the delay on the way' : 'Never in danger') + (i === pick.hub ? '' : '. Click to make it late');
  }
  cv.addEventListener('pointermove', function (ev) { if (ev.pointerType === 'touch') return; var i = near(ev, 16); cv.style.cursor = i >= 0 ? 'pointer' : ''; if (i === over) return; over = i; tip.classList.toggle('on', i >= 0); if (i >= 0) { tip.innerHTML = '<b>' + name(i) + '</b><br>' + about(i); tip.style.left = Math.max(95, Math.min(cv.clientWidth - 95, spot[i][0])) + 'px'; tip.style.top = spot[i][1] - R(i) + 'px'; } board.soon(); });
  function off() { over = -1; tip.classList.remove('on'); board.soon(); }
  cv.addEventListener('pointerleave', off);
  cv.addEventListener('click', function (ev) {
    var i = near(ev, 22); if (i < 0) return; off();
    if (mode === 'walk') { $('dl-home').value = i; start1(i); return; }
    if (mode === 'delay') { $('dl-hub').value = i; choose(i); return; } else if (mode === 'repair') toggle(i); else if (stops.length <= MOST && road(stops[stops.length - 1], i)) stops.push(i); else if (way[i]) stops = [i, busiest(i)];
    show();
  });
  var wait = 0; function later() { cancelAnimationFrame(wait); wait = requestAnimationFrame(show); }

  // ---------- 0. walk the network ----------
  var STEPS = 80, TIMES = [0.25, 0.5, 1, 2, 4], homes = D.late.filter(function (i) { return real(i) && V.on(i); }).sort(byName), trip = { home: homes.slice().sort(bySize)[0], step: 0, way: [] }, turn = 7, last = '';
  $('dl-home').innerHTML = homes.map(function (i) { return option(i, name(i), i === trip.home); }).join(''); $('dl-home').addEventListener('change', function (e) { start1(Number(e.target.value)); });
  var ways = P.slider('dl-p', function (k) { return String(TIMES[k]); }, later), out1 = P.slider('dl-q', function (k) { return String(TIMES[k]); }, later);
  function start1(i) { trip.home = i; last = ''; show(); }
  var walker = K.player(cv, $('dl-walk'), function (s) { if (mode !== 'walk') return; trip.step = Math.min(STEPS, trip.step + s * 11); board.soon(); if (trip.step >= STEPS) walker.set(false); }, { words: ['Walk again', 'Pause'], click: function (on) { if (!on && trip.step >= STEPS) { turn++; last = ''; show(); return false; } } });
  function km(a, b) { var r = Math.PI / 180, y = (D.hubs[3 * b + 1] - D.hubs[3 * a + 1]) / 100 * r, x = (D.hubs[3 * b] - D.hubs[3 * a]) / 100 * r, h = Math.pow(Math.sin(y / 2), 2) + Math.cos(D.hubs[3 * a + 1] / 100 * r) * Math.cos(D.hubs[3 * b + 1] / 100 * r) * Math.pow(Math.sin(x / 2), 2); return 12742 * Math.asin(Math.sqrt(h)); }
  function stroll() {
    var p = TIMES[ways()], q = TIMES[out1()], now = [trip.home, p, q, turn].join(); if (now !== last) { trip.way = V.walk(trip.home, STEPS, p, q, V.dice(turn)); if (K.calm) trip.step = STEPS; else { trip.step = 0; walker.set(true); } last = now; }
    var met = trip.way.filter(function (h, i, a) { return a.indexOf(h) === i; }), far = Math.max.apply(null, met.filter(real).map(function (h) { return km(trip.home, h); })), f = V.alike(trip.home).slice(0, 3).map(name);
    words.innerHTML = 'From <strong>' + name(trip.home) + '</strong> the walker takes ' + STEPS + ' steps along the roads that trucks use, meets ' + (met.length - 1) + ' other hubs, and gets as far as ' + P.fmt(10 * Math.round(far / 10)) + ' km from its start. ' + (p > 1 ? 'With p = ' + p + ' it seldom turns back' : p < 1 ? 'With p = ' + p + ' it often turns back' : 'With p = 1 turning back is as likely as any other road') + (q < 1 ? ', and with q = ' + q + ' it is drawn outwards. ' : q > 1 ? ', and with q = ' + q + ' it stays close to where it was. ' : ', and with q = 1 it has no preference for new places. ') + 'From many such walks Node2Vec learns that ' + name(trip.home) + ' is most alike to <strong>' + f[0] + '</strong>, ' + f[1] + ' and ' + f[2] + '.';
    var facts = D.audit[trip.home]; root.querySelectorAll('.dl-audit dd').forEach(function (n, i) { n.innerHTML = facts ? '<b>' + (facts[2 * i] / 100).toFixed(1) + '%</b> ' + nth(facts[2 * i + 1]) + ' of ' + P.fmt(D.audited) : 'Not measured'; });
    room.soon();
  }
  function nth(n) { var t = n % 100; return P.fmt(n) + (t > 10 && t < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'); }
  var cs = root.querySelector('.dl-space canvas'), tip1 = root.querySelector('.dl-space .tip'), seat = [], room = K.board(cs, function (ctx, W, H) {
    seat = V.space(W, H); var i, friends = V.alike(trip.home); ctx.globalAlpha = 0.78; for (i = 0; i < N; i++) if (seat[i]) K.dot(ctx, seat[i][0], seat[i][1], V.size(i), V.color(i)); ctx.globalAlpha = 1; V.names(ctx, seat, 1, 16);
    friends.forEach(function (h) { if (seat[h]) K.dot(ctx, seat[h][0], seat[h][1], 6, V.color(h), C.ink, 2); }); var s = seat[trip.home]; K.dot(ctx, s[0], s[1], 8, C.ink, '#fff', 2.2);
  });
  function seated(ev) { var p = K.at(cs, ev), best = -1, d = 400; homes.forEach(function (i) { var e = Math.pow(seat[i][0] - p[0], 2) + Math.pow(seat[i][1] - p[1], 2); if (e < d) { d = e; best = i; } }); return best; }
  cs.addEventListener('pointermove', function (ev) { if (ev.pointerType === 'touch') return; var i = seated(ev); cs.style.cursor = i >= 0 ? 'pointer' : ''; tip1.classList.toggle('on', i >= 0); if (i >= 0) { tip1.innerHTML = '<b>' + name(i) + '</b><br>' + about(i); tip1.style.left = Math.max(95, Math.min(cs.clientWidth - 95, seat[i][0])) + 'px'; tip1.style.top = seat[i][1] - 8 + 'px'; } });
  cs.addEventListener('pointerleave', function () { tip1.classList.remove('on'); }); cs.addEventListener('click', function (ev) { var i = seated(ev); if (i >= 0) { tip1.classList.remove('on'); $('dl-home').value = i; start1(i); } });

  // ---------- 1. make a hub late ----------
  var HELD = [15, 30, 60, 90, 120, 180, 240, 300, 360], holdable = D.late.slice().filter(real).sort(byName), pick = { hub: holdable.slice().sort(bySize)[0] }, event, before = '';
  $('dl-hub').innerHTML = holdable.map(function (i) { return option(i, name(i), i === pick.hub); }).join(''); $('dl-day').innerHTML = DAY.map(function (d, i) { return option(i, d, i === 3); }).join('');
  $('dl-hub').addEventListener('change', function (e) { choose(Number(e.target.value)); }); $('dl-day').addEventListener('change', show);
  var hour = P.slider('dl-from', function (h) { return two(h) + ':00'; }, later), held = P.slider('dl-held', function (k) { return span(HELD[k]); }, later);
  function choose(i) { // every hub has its own delicate hour, so the clock moves there
    var day = 1440 * (7 + Number($('dl-day').value)), best = [-1, 20]; for (var h = 0; h < 24; h++) { var n = hold(i, day + 60 * h, HELD[held()]).late; if (n > best[0]) best = [n, h]; } pick.hub = i; if (best[0]) $('dl-from').value = best[1]; $('dl-from').dispatchEvent(new Event('input'));
  }
  var clock = P.slider('dl-time', function (h) { return Math.floor(h) + ' h'; }, function () { player.set(false); T = clock(); board.soon(); });
  function to(t) { T = t; $('dl-time').value = t; root.querySelector('output[for="dl-time"]').textContent = Math.floor(t) + ' h'; board.soon(); }
  var player = K.player(cv, $('dl-play'), function (s) { if (mode !== 'delay') return; to(Math.min(72, T + s * (T < 24 ? 7 : 14))); if (T >= 72) player.set(false); }, { words: ['Play again', 'Pause'], click: function (on) { if (!on && T >= 72) to(0); } });
  function delay() {
    var min = HELD[held()], day = Number($('dl-day').value), now = [pick.hub, day, hour(), min].join(), h = name(pick.hub); start = 1440 * (7 + day) + 60 * hour();
    if (now !== before) { event = hold(pick.hub, start, min); event.worst = event.rows.filter(function (e) { return e.kind === 'late'; }).sort(function (a, b) { return bySize(a.hub, b.hub); }).slice(0, 7); if (K.calm) to(72); else { to(0); player.set(true); } before = now; }
    var e = event; words.innerHTML = 'On ' + DAY[day] + ', from ' + two(hour()) + ':00 to ' + two((hour() + 6) % 24) + ':00, every truck out of <strong>' + h + '</strong> leaves ' + span(min) + ' late. ' + (!e.reached ? 'No parcel was waiting for one, so nothing is delayed.' : e.late ? 'Its parcels go on to ' + e.reached + ' hubs, and <strong>' + e.late + (e.late === 1 ? ' gets' : ' of them get') + ' theirs late</strong>, typically by ' + hours(60 * e.typical) + '. ' + (e.missed ? 'That is what a missed truck costs, and ' + (e.missed === 1 ? 'one was' : e.missed + ' were') + ' missed. ' : '') + (e.saved ? 'At ' + e.saved + (e.saved === 1 ? ' hub' : ' others') + ' the float took up the whole delay.' : '') : 'Its parcels go on to ' + e.reached + ' hubs and <strong>none of them is late</strong>, since the float takes up the whole delay.');
    // how the damage grows
    var hrs = [0].concat(HELD), miss = hrs.map(function (m) { return m ? hold(pick.hub, start, m).missed : 0; }), top = Math.max(4, Math.max.apply(null, miss) * 1.12), box = $('dl-grow');
    var f = P.frame(box, { h: 168, x: [0, 6], y: [0, top], yn: 3, xTicks: [0, 1, 2, 3, 4, 5, 6], xLabel: 'Hours held', yLabel: 'Connections missed', m: { t: 26, l: 42, r: 12 }, label: 'Missed connections by the hours the trucks are held: ' + miss.join(', ') }), at = hrs.map(function (m, i) { return [f.sx(m / 60), f.sy(miss[i])]; });
    P.el('path', { d: P.path(at), fill: 'none', stroke: C.blueMark, 'stroke-width': 2.5, 'stroke-linejoin': 'round' }, f.g); at.forEach(function (p, i) { var on = hrs[i] === min; P.el('circle', { cx: p[0], cy: p[1], r: on ? 7 : 3.4, fill: on ? C.redMark : C.blueMark, stroke: '#fff', 'stroke-width': on ? 2 : 1 }, f.g); });
    P.hover(box, f, function (x) { var i = 0; hrs.forEach(function (m, k) { if (Math.abs(m / 60 - x) < Math.abs(hrs[i] / 60 - x)) i = k; }); return { x: at[i][0], y: at[i][1], html: '<b>' + (hrs[i] ? 'Held for ' + span(hrs[i]) : 'Not held') + '</b><br>' + miss[i] + ' connections missed' }; });
    // its effect in the spatial model
    var parts = D.echo[pick.hub], sum = parts ? parts.reduce(function (a, b) { return a + b; }, 0) / 100 : 0; $('dl-echo-h').textContent = parts ? 'One late minute here becomes ' + sum.toFixed(1) + ' in the network' : 'Its effect on the network';
    strip($('dl-echo'), parts);
  }
  var PART = [['here', '#56567a'], ['one truck away', '#4653c4'], ['two away', '#6474e5'], ['further', '#97a3f0'], ['next night', '#e06a50'], ['later', '#f0a893']];
  function strip(box, parts) {
    box.querySelectorAll('svg').forEach(function (s) { s.remove(); }); var w = Math.max(260, box.clientWidth || 420), svg = P.el('svg', { viewBox: '0 0 ' + w + ' 58', role: 'img', 'aria-label': parts ? 'One late minute: ' + parts.map(function (v, i) { return PART[i][0] + ' ' + (v / 100).toFixed(2); }).join(', ') : 'Not measured' }, null); box.insertBefore(svg, box.firstChild);
    if (!parts) { var t = P.el('text', { x: 0, y: 18, class: 'lab-t' }, svg); t.textContent = 'Its trucks don’t follow a regular timetable, so it can’t be measured.'; return; }
    var sum = parts.reduce(function (a, b) { return a + b; }, 0), x = 0; parts.forEach(function (v, i) { if (v < 1) return; var l = (w - 2 * (parts.length - 1)) * v / sum, g = P.el('g', {}, svg), t; P.el('rect', { x: x, y: 0, width: l, height: 30, fill: PART[i][1] }, g); P.el('title', {}, g).textContent = PART[i][0] + ': ' + (v / 100).toFixed(2); if (l > 34) { t = P.el('text', { x: x + 7, y: 20, class: 'onbar', 'font-size': 13 }, g); t.textContent = (v / 100).toFixed(2); } if (l > PART[i][0].length * 6.6) { t = P.el('text', { x: x + 1, y: 48, class: 'lab-t' }, g); t.textContent = PART[i][0]; } x += l + 2; });
  }

  // ---------- 2. promise a time ----------
  var MOST = 3, starts = Object.keys(way).map(Number).sort(byName), road = function (a, b) { return (way[a] || []).filter(function (r) { return r[1] === b; })[0]; }, busiest = function (a) { return way[a].slice().sort(function (x, y) { return y[3] - x[3]; })[0][1]; };
  Object.keys(way).forEach(function (k) { way[k].sort(function (a, b) { return byName(a[1], b[1]); }); });
  var stops = [starts.slice().sort(bySize)[0]]; stops.push(busiest(stops[0]));
  var scan = P.slider('dl-hour', function (h) { return two(h) + ':00'; }, later), sure = P.slider('dl-sure', function (p) { return p + '%'; }, later);
  function lists() {
    var box = root.querySelector('.dl-stops'), html = '<div class="ctl"><label for="dl-s0">From</label><select class="pick-one" id="dl-s0">' + starts.map(function (i) { return option(i, name(i), i === stops[0]); }).join('') + '</select></div>';
    for (var k = 1; k <= Math.min(stops.length, MOST); k++) { var next = way[stops[k - 1]]; if (!next) break; html += '<div class="ctl"><label for="dl-s' + k + '">' + (k === 1 ? 'To' : 'Then to') + '</label><select class="pick-one" id="dl-s' + k + '">' + (k > 1 ? option(-1, 'End of the trip', stops[k] === undefined) : '') + next.map(function (r) { return option(r[1], name(r[1]), r[1] === stops[k]); }).join('') + '</select></div>'; }
    var was = document.activeElement && document.activeElement.id; box.innerHTML = html; if (/^dl-s\d$/.test(was || '') && $(was)) $(was).focus();
    box.querySelectorAll('select').forEach(function (s, k) { s.addEventListener('change', function () { var v = Number(s.value); stops = stops.slice(0, k); if (v >= 0) stops.push(v); if (k === 0) stops.push(busiest(v)); show(); }); });
  }
  var arrival = function (m) { m = 5 * Math.round(m / 5); var d = Math.floor(m / 1440); return two(Math.floor(m / 60) % 24) + ':' + two(m % 60) + (d === 0 ? ' the same day' : d === 1 ? ' the next day' : ', ' + (['two', 'three', 'four', 'five'][d - 2] || d) + ' days later'); };
  function promise() {
    lists(); var list = stops.slice(1).map(function (b, k) { return road(stops[k], b); }), p = path(list, scan(), sure()), past = Math.min.apply(null, list.map(function (r) { return r[3]; }));
    words.innerHTML = 'The map says ' + hours(p.map) + '. <strong>Promise ' + hours(p.promise) + '</strong>, which is ' + arrival(scan() * 60 + p.promise) + '. ' + (sure() === 80 ? 'Four such promises in five should hold' : sure() + ' of 100 such promises should hold') + ', and in the week the model never saw, ' + (sure() === 80 ? 'four in five did' : 'they held about as often as asked') + '. It has watched ' + past + (list.length > 1 ? ' or more trucks on each road.' : ' trucks on this road.');
    var most = Math.max(p.promise, p.map, p.legs[p.legs.length - 1].begins + p.legs[p.legs.length - 1].b) / 60 * 1.03, high = 44 * p.legs.length, f = P.frame($('dl-pert'), { h: high + 84, x: [0, most], y: [0, 1], yTicks: [], xLabel: 'Hours since it was scanned in', m: { t: 34, l: 4, r: 12 }, label: p.legs.map(function (l, i) { return 'Road ' + (i + 1) + ': good day ' + hours(l.a) + ', usual day ' + hours(l.m) + ', bad day ' + hours(l.b); }).join('. ') + '. Promise ' + hours(p.promise) });
    var write = function (x, y, t, a, c) { var n = P.el('text', { x: x, y: y, 'text-anchor': a || 'middle', class: c || 'lab-t' }, f.g); n.textContent = t; };
    p.legs.forEach(function (l, i) { var y = 34 + 44 * i + 26, X = function (m) { return f.sx((l.begins + m) / 60); }; if (l.begins) P.el('line', { x1: X(0), x2: X(0), y1: y - 40, y2: y + 7, stroke: C.greyMark, 'stroke-dasharray': '2 3' }, f.g); P.el('rect', { x: X(l.a), y: y - 6, width: X(l.b) - X(l.a), height: 12, rx: 6, fill: C.blue }, f.g); P.el('circle', { cx: X(l.a), cy: y, r: 5, fill: '#fff', stroke: C.blueMark, 'stroke-width': 2.5 }, f.g); P.el('circle', { cx: X(l.b), cy: y, r: 5, fill: '#fff', stroke: C.blueMark, 'stroke-width': 2.5 }, f.g); P.el('circle', { cx: X(l.m), cy: y, r: 7, fill: C.blueMark, stroke: '#fff', 'stroke-width': 2 }, f.g); P.el('line', { x1: X(l.t), x2: X(l.t), y1: y - 9, y2: y + 9, stroke: C.ink, 'stroke-width': 2.5 }, f.g);
      if (X(l.m) - X(l.a) > 26 && X(l.b) - X(l.m) > 34) { write(X(l.a), y - 12, 'a', 'middle'); write(X(l.m), y - 12, 'm', 'middle'); write(X(l.b), y - 12, 'b', 'middle'); } if (X(l.t) - X(l.m) > 11) write(X(l.t) + 2, y - 12, 't', 'middle', 'ref-t'); });
    var X = f.sx(p.promise / 60), M = f.sx(p.map / 60); P.el('line', { x1: X, x2: X, y1: 18, y2: f.h - f.m.b, stroke: C.redMark, 'stroke-width': 2.5 }, f.g); write(X, 12, 'Promise', X > f.w - 40 ? 'end' : 'middle', 'ref-t'); P.el('line', { x1: M, x2: M, y1: 18, y2: f.h - f.m.b, class: 'ref' }, f.g); if (X - M > 74) write(Math.max(28, M), 12, 'The map', 'middle', 'ref-t');
    // LIME's reasons for the first road
    var y = list[0].why, adds = y[4], rows = adds.length / 2, w = Math.max(260, $('dl-why').clientWidth || 420), left = w < 420 ? 0 : 268, step = left ? 25 : 40, big = 1, svg, old = $('dl-why').querySelector('svg'); for (var k = 1; k < adds.length; k += 2) big = Math.max(big, Math.abs(adds[k]));
    $('dl-why-h').textContent = 'Why ' + (y[0] >= y[1] ? 'so long' : 'so quick') + ' out of ' + name(stops[0]) + '?'; if (old) old.remove(); svg = P.el('svg', { viewBox: '0 0 ' + w + ' ' + Math.max(1, rows * step), role: 'img', 'aria-label': adds.map(function (v, i) { return i % 2 ? (v > 0 ? '+' : '') + v + ' minutes' : D.traits[v]; }).join(', ') }); $('dl-why').insertBefore(svg, $('dl-why').firstChild);
    var room = w - left - 96, zero = left + 48 + room * (adds.some(function (v, i) { return i % 2 && v < 0; }) ? big && Math.max.apply(null, adds.filter(function (v, i) { return i % 2; }).map(function (v) { return Math.max(0, -v); })) / (Math.max.apply(null, adds.filter(function (v, i) { return i % 2; }).map(function (v) { return Math.max(0, -v); })) + big) : 0), unit = (left + 48 + room - zero) / big;
    for (k = 0; k < rows; k++) { var v = adds[2 * k + 1], Y = k * step + (left ? 0 : 16), t = P.el('text', { x: 0, y: left ? Y + 16 : Y - 3, class: 'lab-t' }, svg); t.textContent = D.traits[adds[2 * k]]; P.el('rect', { x: v > 0 ? zero : zero + v * unit, y: Y + 3, width: Math.max(1.5, Math.abs(v) * unit), height: 17, fill: v > 0 ? C.redMark : C.blueMark }, svg); t = P.el('text', { x: v > 0 ? zero + v * unit + 6 : zero + v * unit - 6, y: Y + 16.5, 'text-anchor': v > 0 ? 'start' : 'end', class: 'ref-t' }, svg); t.textContent = (v > 0 ? '+' : '−') + Math.abs(v); P.el('line', { x1: zero, x2: zero, y1: left ? Y : Y + 1, y2: left ? Y + step : Y + 22, stroke: C.ink, 'stroke-width': 1.2 }, svg); }
    root.querySelector('.dl-near').textContent = 'In minutes, against its look-alikes ' + y[3].slice(0, 3).map(name).join(', ') + '. For such a road they need ' + hours(y[1]) + ' at ' + two(list[0][4]) + ':00, and this hub ' + hours(y[0]) + '. Node2Vec finds the look-alikes, and LIME weighs the reasons.';
  }

  // ---------- 3. repair the hubs ----------
  var fixable = Object.keys(D.hours).map(Number).filter(real).sort(byName), mine = [], many = 5, full = '', price = P.slider('dl-price', function (c) { return '₹' + c; }, later);
  function toggle(i) { var at = mine.indexOf(i); full = ''; if (at >= 0) mine.splice(at, 1); else if (mine.length >= many) full = name(i); else mine.push(i); }
  function fix() {
    var best = D.plans[many], a = repair(mine), b = repair(best), same = mine.length === best.length && best.every(function (h) { return mine.indexOf(h) >= 0; }), lakh = a.late * 52 * price() / 1e5, left = many - mine.length;
    $('dl-add').innerHTML = option(-1, 'Choose a hub', true) + fixable.filter(function (i) { return mine.indexOf(i) < 0; }).map(function (i) { return option(i, name(i) + ' (' + P.fmt(D.hours[i]) + ' h a week)'); }).join('');
    words.innerHTML = full ? '<strong>' + full + '</strong> would be one repair too many. Take another hub away first.' : !mine.length ? 'Suppose you head the operations and can pay for <strong>' + many + ' repairs</strong>. A repair closes half of the gap between a hub and the best of its look-alikes. The last week had ' + P.fmt(D.trips.length) + ' late trips. Which hubs would you choose?' : (same ? 'This is the best plan, found by integer programming on the weeks before. ' : '') + (mine.length === 1 ? 'This repair' : 'These ' + mine.length + ' repairs') + ' would avoid <strong>' + one(a.trips) + '% of the late trips</strong> and save ' + P.fmt(a.hours) + ' truck hours in one week. At ₹' + price() + ' for a late minute, that is ₹' + (lakh < 10 ? one(lakh) : Math.round(lakh)) + ' lakh a year. ' + (a.home >= 1 && a.away >= 0.5 ? 'For every late hour avoided there, another <strong>' + Math.round(60 * a.away / a.home) + ' minutes</strong> are avoided at hubs without a repair.' : '') + (left && !same ? ' You have ' + left + ' left.' : '');
    root.querySelector('.dl-chosen').innerHTML = mine.length ? mine.map(function (h) { return '<button type="button" data-hub="' + h + '" aria-label="Take ' + name(h) + ' away">' + name(h) + ' <span aria-hidden="true">×</span></button>'; }).join('') : '<span class="small">None yet.</span>';
    var box = $('dl-gain'), w = Math.max(260, box.clientWidth || 420), rows = [['Late trips avoided', a.trips, b.trips, '%'], ['Late minutes avoided', a.minutes, b.minutes, '%'], ['Late hours avoided elsewhere', a.away, b.away, ' h']], old = box.querySelector('svg'), svg = P.el('svg', { viewBox: '0 0 ' + w + ' ' + (rows.length * 66), role: 'img', 'aria-label': rows.map(function (r) { return r[0] + ': yours ' + one(r[1]) + r[3] + ', best plan ' + one(r[2]) + r[3]; }).join('. ') }); if (old) old.remove(); box.insertBefore(svg, box.firstChild);
    rows.forEach(function (r, k) { var y = 66 * k, t = P.el('text', { x: 0, y: y + 13, class: 'lab-t' }, svg), most = Math.max(r[1], r[2], 0.1); t.textContent = r[0]; [[r[1], C.redMark, 'Yours'], [r[2], C.greyMark, 'Best plan']].forEach(function (q, j) { var Y = y + 20 + j * 19, l = Math.max(q[0] ? 2 : 0, (w - 140) * q[0] / most), s = P.el('text', { x: 0, y: Y + 12, class: 'lab-t' }, svg); s.textContent = q[2]; P.el('rect', { x: 76, y: Y, width: l, height: 15, fill: q[1] }, svg); s = P.el('text', { x: 76 + l + 6, y: Y + 12.5, class: 'ref-t' }, svg); s.textContent = one(q[0]) + r[3]; }); });
  }
  $('dl-add').addEventListener('change', function (e) { if (Number(e.target.value) >= 0) { toggle(Number(e.target.value)); show(); } });
  root.querySelector('.dl-chosen').addEventListener('click', function (e) { var b = e.target.closest('[data-hub]'); if (b) { toggle(Number(b.dataset.hub)); show(); } });
  root.querySelector('[data-do="plan"]').addEventListener('click', function () { full = ''; mine = D.plans[many].slice(); show(); }); root.querySelector('[data-do="clear"]').addEventListener('click', function () { full = ''; mine = []; show(); });
  P.segmented(root.querySelector('.budget'), function (v) { full = ''; many = Number(v); mine = mine.slice(0, many); show(); });

  P.segmented(root.querySelector('.kind'), function (v) { mode = v; off(); ['walk', 'delay', 'promise', 'repair'].forEach(function (m) { all('.for-' + m).forEach(function (n) { n.hidden = m !== v; }); }); if (v === 'delay') before = ''; show(); });
  function show() { (mode === 'walk' ? stroll : mode === 'delay' ? delay : mode === 'promise' ? promise : fix)(); board.soon(); root.dataset.ready = '1'; }
  P.fit(root, show);
})();
