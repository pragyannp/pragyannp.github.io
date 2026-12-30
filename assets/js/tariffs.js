/* tariffs.js: the pricing agent and its practice city in the browser. The same mathematics as twin.py and agent.py of the project,
   compared with them on two dozen cases. run() lives through two average days and counts the second one. */
(function () {
  'use strict';
  var R = window.PNP_EV_DATA; if (!R) return;
  var n = R.n, W = R.shape[0], ROUNDS = R.shape[1], L = R.law, LEVELS = 201, A = {}, h, z, k;
  var bytes = function (t) { var s = atob(t), b = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b.buffer; };
  var f32 = function (t) { return Float64Array.from(new Float32Array(bytes(t))); }, i16 = function (p) { var a = new Int16Array(bytes(p[1])), by = f32(p[0]), o = new Float64Array(a.length); for (var i = 0; i < a.length; i++) o[i] = a[i] * by[i % n]; return o; };
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  ['kw', 'usual', 'bill', 'facts'].forEach(function (c) { A[c] = f32(R[c]); }); ['need', 'idle', 'today', 'ordinary', 'plan'].forEach(function (c) { A[c] = i16(R[c]); }); // hour * n + zone
  var net = {}; Object.keys(R.net).forEach(function (c) { net[c] = f32(R.net[c]); });
  var piles = R.piles, tariff = R.tariff, high = tariff.map(function (v) { return Math.min(v + L.fee, L.most); }), D = { react: R.drivers[0], late: R.drivers[1], wait: R.drivers[2], back: R.drivers[3], next: R.drivers[4] };

  // how long one waits at each place, by how full it is (Erlang 1917)
  var waitAt = new Float64Array(LEVELS * n), seen = {};
  function erlang(c, load) { load = clamp(load, 1e-6, 0.999); var a = c * load, b = 1; for (var i = 1; i <= c; i++) b = a * b / (i + a * b); var long = 1 / (c * (1 - load)); return b / (1 - load * (1 - b)) * long * -Math.expm1(-1 / long); }
  for (z = 0; z < n; z++) { var c = Math.max(1, R.station[z]); if (!seen[c]) seen[c] = Array.from({ length: LEVELS }, function (_, i) { return erlang(c, i / (LEVELS - 1)); }); for (k = 0; k < LEVELS; k++) waitAt[k * n + z] = seen[c][k]; }
  function waits(load, z) { var at = clamp(load, 0, 1) * (LEVELS - 1), low = Math.min(LEVELS - 2, Math.floor(at)), a = waitAt[low * n + z]; return a + (waitAt[(low + 1) * n + z] - a) * (at - low); }

  // ordinary use from each hour to midnight, and the usual load later on
  var left = new Float64Array(25 * n), day = new Float64Array(24 * n), far = new Float64Array(24 * n * 4), top = new Float64Array(n);
  for (h = 23; h >= 0; h--) for (z = 0; z < n; z++) { left[h * n + z] = left[(h + 1) * n + z] + A.ordinary[h * n + z]; var d = day[h * n + z] = (A.ordinary[h * n + z] / A.kw[z] + A.idle[h * n + z]) / piles[z]; if (d > top[z]) top[z] = d; }
  for (h = 0; h < 24; h++) for (z = 0; z < n; z++) { for (k = 0; k < 3; k++) { var sum = 0; for (var j = 0; j < 6; j++) sum += day[(h + 7 + 6 * k + j) % 24 * n + z]; far[(h * n + z) * 4 + k] = sum / 6; } far[(h * n + z) * 4 + 3] = top[z]; }

  // one hour of the city
  function step(need, s, price, idle, who) {
    var out = { charging: new Float64Array(n), load: new Float64Array(n) }, put = new Float64Array(n), to = R.flows.to, of = R.flows.of, w = R.flows.w, z, i, next = { fresh: new Float64Array(n), ready: new Float64Array(n), price: price };
    for (z = 0; z < n; z++) { var want = Math.max(0, need[z] + who.back * s.ready[z]), felt = (1 - who.late) * price[z] + who.late * s.price[z], stay = Math.exp(-who.react * (felt - A.usual[z])); put[z] = want * (1 - stay); out.charging[z] = want * stay; }
    for (i = 0; i < to.length; i++) out.charging[to[i]] += who.next * w[i] * put[of[i]];
    for (z = 0; z < n; z++) { var c = Math.max(0, out.charging[z]), room = Math.max(0, piles[z] - idle[z]), away = Math.max(0, c - room); c -= away; out.charging[z] = c; out.load[z] = Math.min(1, (c + idle[z]) / piles[z]); next.ready[z] = (1 - who.back) * s.ready[z] + s.fresh[z]; next.fresh[z] = who.wait * put[z] + away; }
    out.next = next; return out;
  }
  function lawful(wish, h, budget, z) { var use = Math.max(1e-6, A.ordinary[h * n + z]), rest = (left[h * n + z] - A.ordinary[h * n + z]) * L.least, most = Math.max(L.least, (budget - rest) / use); return Math.min(Math.max(wish, L.least), most, high[h]); }

  // the network: read, talk to the neighbours, act
  var GELU = new Float64Array(4098), STEP = 1 / 128; // from -16 to 16
  (function () { function erf(x) { var s = 0, m = 400, u = Math.abs(x); if (u > 6) return x > 0 ? 1 : -1; for (var i = 0; i < m; i++) { var a = u * i / m, b = u * (i + 1) / m, c = (a + b) / 2; s += (b - a) / 6 * (Math.exp(-a * a) + 4 * Math.exp(-c * c) + Math.exp(-b * b)); } return (x < 0 ? -1 : 1) * s * 2 / Math.sqrt(Math.PI); } for (var i = 0; i < 4098; i++) { var x = i * STEP - 16; GELU[i] = x * 0.5 * (1 + erf(x / Math.SQRT2)); } })();
  function gelu(x) { if (x <= -15.9) return 0; if (x >= 15.9) return x; var a = (x + 16) / STEP, i = a | 0; return GELU[i] + (GELU[i + 1] - GELU[i]) * (a - i); }
  function linear(X, wide, name, out) { // four answers at a time, which is much faster than one after the other
    var w = net[name + '.weight'], b = net[name + '.bias'], m = b.length, m4 = m - m % 4, z, o, i, x, from, a0, a1, a2, a3, s0, s1, s2, s3;
    for (z = 0, from = 0; z < n; z++, from += wide) {
      for (o = 0; o < m4; o += 4) {
        a0 = o * wide; a1 = a0 + wide; a2 = a1 + wide; a3 = a2 + wide; s0 = b[o]; s1 = b[o + 1]; s2 = b[o + 2]; s3 = b[o + 3];
        for (i = 0; i < wide; i++) { x = X[from + i]; s0 += w[a0 + i] * x; s1 += w[a1 + i] * x; s2 += w[a2 + i] * x; s3 += w[a3 + i] * x; }
        out[z * m + o] = s0; out[z * m + o + 1] = s1; out[z * m + o + 2] = s2; out[z * m + o + 3] = s3;
      }
      for (; o < m; o++) { s0 = b[o]; a0 = o * wide; for (i = 0; i < wide; i++) s0 += w[a0 + i] * X[from + i]; out[z * m + o] = s0; }
    }
    return out;
  }
  function think(X) {
    var H = linear(X, 37, 'read', new Float64Array(n * W)), to = R.roads.to, of = R.roads.of, rw = R.roads.w, i, z, r; for (i = 0; i < H.length; i++) H[i] = gelu(H[i]);
    for (r = 0; r < ROUNDS; r++) {
      var M = new Float64Array(n * W); for (i = 0; i < to.length; i++) for (z = 0; z < W; z++) M[to[i] * W + z] += rw[i] * H[of[i] * W + z];
      var own = linear(H, W, 'talks.' + r + '.own', new Float64Array(n * W)), near = linear(M, W, 'talks.' + r + '.near', new Float64Array(n * W)), g = net['talks.' + r + '.norm.weight'], b = net['talks.' + r + '.norm.bias'];
      for (z = 0; z < n; z++) { var mean = 0, v = 0, at = z * W; for (i = 0; i < W; i++) { H[at + i] += gelu(own[at + i] + near[at + i]); mean += H[at + i]; } mean /= W; for (i = 0; i < W; i++) v += (H[at + i] - mean) * (H[at + i] - mean); v = Math.sqrt(v / W + 1e-5); for (i = 0; i < W; i++) H[at + i] = (H[at + i] - mean) / v * g[i] + b[i]; }
    }
    return linear(H, W, 'act', new Float64Array(n));
  }
  function look(h, budget, want, idle, s, load, o) { // what it sees, in the order of SEES in agent.py
    var X = new Float64Array(n * 37), a = 2 * Math.PI * h / 24;
    for (var z = 0; z < n; z++) {
      var at = z * 37, q = h * n + z, P = piles[z], l = Math.max(1e-6, left[q]), allowed = budget[z] / l, put = function (v) { X[at++] = v; };
      put(Math.sin(a)); put(Math.cos(a)); [0, 1, 2, 3, 6].forEach(function (k) { put(tariff[(h + k) % 24] - 0.7); }); put(high[h] - 1.4); for (var k = 0; k < 3; k++) put(4 * A.plan[(h + k) % 24 * n + z]);
      put(2 * (allowed - 0.9)); put(A.ordinary[q] / l); put(left[q] / left[z]); for (k = 0; k < 6; k++) put(2 * want[(h + k) % 24 * n + z] / P);
      put(o.patience - 1); put(o.temper - 1); put(4 * idle[z] / P); put(10 * s.ready[z] / P); put(10 * s.fresh[z] / P); put(2 * (s.price[z] - 0.9)); put(2 * load[z]); for (k = 0; k < 4; k++) put(2 * far[q * 4 + k]); for (k = 0; k < 6; k++) put(A.facts[z * 6 + k]);
    }
    return X;
  }

  /* run(o): two average days. o.by is 'agent', 'plan' (the best timetable), 'today', or a function (hour, zone, budget) that wishes a price.
     o.cars, o.promise, o.patience, o.temper as in the project. Gives the second day: prices, charging, load by hour * n + zone, and the sums.
     With done, it works in small bites so that the page stays alive, and calls done(result) at the end. Setting off on what it returns stops it. */
  A.run = function (o, done) {
    o = Object.assign({ by: 'agent', cars: 1, promise: 1, patience: 1, temper: 1 }, o); var who = Object.assign({}, D, { react: D.react * o.temper }), zero = new Float64Array(n), s = { fresh: zero, ready: zero, price: A.usual }, need = A.need.map(function (v) { return v * o.cars; }), idle = A.idle.map(function (v, i) { return Math.min(v * o.cars, piles[i % n]); });
    var out = { prices: new Float64Array(24 * n), charging: new Float64Array(24 * n), load: new Float64Array(24 * n), wait: new Float64Array(24 * n), margin: 0, queue: 0, kwh: 0, crowded: 0, bill: new Float64Array(n) }, load = new Float64Array(n), budget, z, t = 0;
    for (z = 0; z < n; z++) load[z] = (need[z] + idle[z]) / piles[z];
    function hour(t) {
      var h = t % 24, now = idle.subarray(h * n, h * n + n), price = new Float64Array(n), wish = null; if (!h) budget = A.bill.map(function (v) { return v * o.promise; });
      if (o.by === 'agent') wish = think(look(h, budget, need, now, s, load, o));
      for (var z = 0; z < n; z++) { var q = h * n + z; price[z] = o.by === 'today' ? A.today[q] : lawful(typeof o.by === 'function' ? o.by(h, z) : budget[z] / Math.max(1e-6, left[q]) + A.plan[q] + (wish ? wish[z] : 0), h, budget[z], z); budget[z] -= price[z] * A.ordinary[q]; }
      var r = step(need.subarray(h * n, h * n + n), s, price, now, who); s = r.next; load = r.load;
      if (t >= 24) for (z = 0; z < n; z++) { var i = h * n + z, e = r.charging[z], w = waits(load[z], z); out.prices[i] = price[z]; out.charging[i] = e; out.load[i] = load[z]; out.wait[i] = w; out.margin += e * A.kw[z] * (price[z] - tariff[h]); out.queue += e * w; out.kwh += e * A.kw[z]; if (load[z] > L.crowded) out.crowded++; out.bill[z] += price[z] * A.ordinary[i]; }
    }
    if (!done) { while (t < 48) hour(t++); return out; } // queue is in hours of waiting: times 40 it is money
    var job = { off: false }; (function bite() { if (job.off) return; var end = Date.now() + 14; do hour(t++); while (t < 48 && Date.now() < end); if (t < 48) setTimeout(bite, 0); else done(out); })(); return job;
  };
  // the rule of a half: old and new use, times the change of the price, divided by two
  A.gain = function (now, before) { var g = 0; for (var i = 0; i < 24 * n; i++) g += 0.5 * (now.charging[i] + before.charging[i]) * A.kw[i % n] * (before.prices[i] - now.prices[i]); return g; };
  // what one more car costs the others at this moment, per kWh
  A.crowding = function (charging, load, z) { var e = 0.005, l = clamp(load, 0, 1 - e); return charging / piles[z] * (waits(l + e, z) - waits(l, z)) / e * L.hour / A.kw[z]; };
  A.waits = waits; A.erlang = erlang; A.piles = piles; A.tariff = tariff; A.high = high; A.n = n; A.R = R; A.D = D; A.L = L;
  window.PNP_EV = A;
})();
