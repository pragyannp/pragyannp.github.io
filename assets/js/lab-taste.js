/* lab-taste.js: an encoder and a decoder learn a map of taste from baskets alone.
   World:   24 things, each with a hidden place on a map of two tastes, and 1,600 shoppers with a place of their own.
            A shopper buys 4 to 8 different things, each with chance proportional to exp(b_j + 2.1 t'f_j).
   Encoder: z = tanh(sum of e_k over the basket / sqrt(size) + c), m numbers for a whole basket.
   Decoder: P(j | z) = exp(a_j + z'd_j) / sum, a multinomial logit whose attributes d_j are learned.
   Trained by hiding some of the basket and predicting it (Adam, small batches). m can be 1 to 8.
   Prices:  a cut of x% on thing j adds B x to its utility. B is set by hand, because the baskets hold no price. */
(function () {
  'use strict';
  var P = window.PNP;
  var THINGS = [['Seed packets', -0.8, -0.5], ['Bread flour', -0.95, -0.25], ['Knitting wool', -0.9, -0.75], ['Paint set', -0.6, -0.35], ['Novel', -0.7, 0.0], ['Chess set', -0.55, -0.85], ['Board game', -0.3, -0.6], ['Cookbook', -0.85, 0.2],
    ['Espresso machine', -0.6, 0.65], ['Silk scarf', -0.25, 0.9], ['Perfume', -0.1, 0.75], ['Wine tasting', 0.05, 0.95], ['Vinyl record', -0.45, 0.4], ['Opera ticket', 0.2, 0.8], ['Spa day', -0.3, 0.6], ['Ski trip', 0.8, 0.75],
    ['Sailing lesson', 0.7, 0.9], ['Telescope', 0.15, -0.15], ['Camera', 0.4, 0.3], ['Tent', 0.85, -0.6], ['Trail shoes', 0.95, -0.35], ['Bicycle', 0.75, -0.15], ['Football boots', 0.6, -0.85], ['Climbing rope', 0.9, -0.1]];
  var J = THINGS.length, PULL = 2.1, SENSE = 4;
  var POP = THINGS.map(function (_, j) { return 0.35 * Math.sin(5.1 * j + 1); });

  function softmax(u, out) { var top = -1e9, s = 0, j; for (j = 0; j < J; j++) if (u[j] > top) top = u[j]; for (j = 0; j < J; j++) { out[j] = Math.exp(u[j] - top); s += out[j]; } for (j = 0; j < J; j++) out[j] /= s; return out; }
  function world(n, seed) {
    var u = P.rng(seed), list = [], p = new Float64Array(J), q = new Float64Array(J); for (var i = 0; i < n; i++) {
      var t = [1.15 * (2 * u() - 1), 1.15 * (2 * u() - 1)], size = 4 + Math.floor(5 * u()), got = []; for (var j = 0; j < J; j++) q[j] = POP[j] + PULL * (t[0] * THINGS[j][1] + t[1] * THINGS[j][2]); softmax(q, p);
      while (got.length < size) { var r = u(), s = 0, k = 0; for (; k < J - 1; k++) { s += p[k]; if (r < s) break; } if (got.indexOf(k) < 0) got.push(k); }
      list.push({ t: t, got: got, p: Float64Array.from(p) });
    } return list;
  }
  /* The model with m numbers in the middle. Weights: e (J x m), c (m), d (J x m), a (J) */
  function Model(m, seed) {
    var u = P.rng(seed), n = 2 * J * m + m + J, w = new Float64Array(n), E = 0, Cc = J * m, De = Cc + m, A = De + J * m, me = { m: m, w: w, n: n, steps: 0 }, M1 = new Float64Array(n), M2 = new Float64Array(n), g = new Float64Array(n), z = new Float64Array(m), v = new Float64Array(J), p = new Float64Array(J), h = new Float64Array(m);
    for (var i = 0; i < n; i++) w[i] = i < Cc || (i >= De && i < A) ? 0.12 * u.normal() : 0;
    me.encode = function (got, out, W) { W = W || w; out = out || new Float64Array(m); var s = got.length ? 1 / Math.sqrt(got.length) : 0; for (var k = 0; k < m; k++) { var r = W[Cc + k]; for (var i = 0; i < got.length; i++) r += s * W[got[i] * m + k]; out[k] = Math.tanh(r); } return out; };
    me.decode = function (z, out, extra, W) { W = W || w; for (var j = 0; j < J; j++) { var r = W[A + j] + (extra ? extra[j] : 0); for (var k = 0; k < m; k++) r += z[k] * W[De + j * m + k]; v[j] = r; } return softmax(v, out || new Float64Array(J)); };
    me.place = function (j, W) { W = W || w; return Array.from(W.slice(De + j * m, De + j * m + m)); };
    /* one shopper: show part of the basket, score what was hidden, add to the slopes */
    me.one = function (seen, hid, G) {
      me.encode(seen, z); me.decode(z, p); var loss = 0, j, k, i, share = 1 / hid.length; h.fill(0); for (i = 0; i < hid.length; i++) loss -= share * Math.log(Math.max(1e-12, p[hid[i]]));
      for (j = 0; j < J; j++) { var e = p[j]; for (i = 0; i < hid.length; i++) if (hid[i] === j) e -= share; G[A + j] += e; for (k = 0; k < m; k++) { G[De + j * m + k] += e * z[k]; h[k] += e * w[De + j * m + k]; } }
      var s = seen.length ? 1 / Math.sqrt(seen.length) : 0; for (k = 0; k < m; k++) { var d = h[k] * (1 - z[k] * z[k]); G[Cc + k] += d; for (i = 0; i < seen.length; i++) G[seen[i] * m + k] += d * s; } return loss;
    };
    me.epoch = function (data, u) { // each basket once, 20 at a time
      var loss = 0, B = 20; for (var from = 0; from < data.length; from += B) {
        g.fill(0); var to = Math.min(data.length, from + B), i, q; for (q = from; q < to; q++) { var b = data[q].got, seen = [], hid = []; for (i = 0; i < b.length; i++) (u() < 0.5 ? seen : hid).push(b[i]); if (!hid.length) hid.push(seen.pop()); loss += me.one(seen, hid, g); }
        me.steps++; var c1 = 1 - Math.pow(0.9, me.steps), c2 = 1 - Math.pow(0.999, me.steps), k = 1 / (to - from); for (i = 0; i < n; i++) { var x = g[i] * k + 2e-4 * w[i]; M1[i] = 0.9 * M1[i] + 0.1 * x; M2[i] = 0.999 * M2[i] + 0.001 * x * x; w[i] -= 0.012 * (M1[i] / c1) / (Math.sqrt(M2[i] / c2) + 1e-8); }
      } return loss / data.length;
    };
    return me;
  }
  /* New shoppers: hide the last thing in each basket. How often is it among the five we would recommend? */
  function judge(list, score) { var hit = 0, loss = 0; list.forEach(function (s) { var seen = s.got.slice(0, -1), want = s.got[s.got.length - 1], p = score(seen, s), better = 0, left = 0; for (var j = 0; j < J; j++) if (seen.indexOf(j) < 0) { left += p[j]; if (p[j] > p[want]) better++; } if (better < 5) hit++; loss -= Math.log(p[want] / left); }); return { hit: hit / list.length, loss: loss / list.length }; }
  window.PNP_TASTE = { THINGS: THINGS, J: J, world: world, Model: Model, judge: judge, softmax: softmax, SENSE: SENSE };

  // ---------- the figure ----------
  var root = document.querySelector('[data-live="taste"]'); if (!root) return;
  var K = window.PNP_K, C = P.C, $ = function (i) { return document.getElementById(i); }, EPOCHS = 40, SIZES = [1, 2, 3, 4, 6, 8];
  var shop = world(1600, 21), fresh = world(1500, 900), runs = {}, basket = [19, 22], held = null, view = null, now = [0, 0], goal = [0, 0], flow = 0, sale = 15, age = 0;
  var mids = P.slider('ts-m', function (v) { return SIZES[v] === 1 ? '1 number' : SIZES[v] + ' numbers'; }, function () { held = null; ready(); }), epoch = P.slider('ts-t', function (v) { return v >= EPOCHS ? 'all ' + EPOCHS + ' rounds' : v + (v === 1 ? ' round' : ' rounds'); }, function () { play.set(false); age = epoch(); view = null; aim(); show(); }), cut = P.slider('ts-p', function (v) { return v + '%'; }, function () { price(); });
  $('ts-what').innerHTML = THINGS.map(function (t, j) { return '<option value="' + j + '">' + t[0] + '</option>'; }).join(''); $('ts-what').value = sale; $('ts-what').addEventListener('change', function () { sale = +this.value; price(); });
  root.querySelectorAll('.people button').forEach(function (b) { b.addEventListener('click', function () { basket = b.dataset.value ? b.dataset.value.split(',').map(Number) : []; held = null; aim(); show(); }); });
  $('ts-in').innerHTML = THINGS.map(function (t, j) { return '<button type="button" data-j="' + j + '" aria-pressed="false">' + t[0] + '</button>'; }).join('');
  $('ts-in').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; var j = +b.dataset.j, i = basket.indexOf(j); if (i >= 0) basket.splice(i, 1); else basket.push(j); held = null; flow = 0; aim(); show(); });

  function run(m) { // trains in slices and keeps a copy after every round
    if (runs[m]) return runs[m]; var R = runs[m] = { model: Model(m, 4), keep: [], loss: [], done: false }, u = P.rng(8); R.keep.push(Float64Array.from(R.model.w));
    (function slice() { var end = performance.now() + 14; while (R.keep.length <= EPOCHS && performance.now() < end) { R.loss.push(R.model.epoch(shop, u)); R.keep.push(Float64Array.from(R.model.w)); } R.done = R.keep.length > EPOCHS; if (R === current() && !play.on()) { age = Math.min(epoch(), R.keep.length - 1); } if (!R.done) { setTimeout(slice, 4); return; } R.test = judge(fresh, function (b) { return R.model.decode(R.model.encode(b)); }); R.people = shop.slice(0, 500).map(function (s) { return R.model.encode(s.got); }); if (R === current()) { view = null; aim(); show(); price(); } var next = SIZES.find(function (q) { return !runs[q]; }); if (next) setTimeout(function () { run(next); }, 150); else curve(); })();
    return R;
  }
  function current() { return runs[SIZES[mids()]]; }
  function weights() { var R = current(); return R.keep[Math.min(R.keep.length - 1, Math.round(age))]; }
  function ready() { run(SIZES[mids()]); view = null; aim(); show(); price(); curve(); }

  /* The map. Two numbers are drawn as they are, more are seen along the two directions in which the things differ most.
     It is turned to lie like the finished one, so it doesn't spin while it learns. */
  function look() {
    var R = current(), m = R.model.m, W = weights(), X = THINGS.map(function (_, j) { return R.model.place(j, W); }), ax;
    if (m === 1) ax = [[1], [0]]; else if (m === 2) ax = [[1, 0], [0, 1]]; else { var last = R.keep[R.keep.length - 1], Y = THINGS.map(function (_, j) { return R.model.place(j, last); }); ax = []; var mean = Y[0].map(function (_, k) { return Y.reduce(function (a, y) { return a + y[k]; }, 0) / J; }); for (var q = 0; q < 2; q++) { var v = mean.map(function (_, k) { return Math.cos(3 * k + q); }); for (var it = 0; it < 80; it++) { var s = v.map(function () { return 0; }); Y.forEach(function (y) { var c = y.map(function (a, k) { return a - mean[k]; }); ax.forEach(function (b) { var d = c.reduce(function (a, x, k) { return a + x * b[k]; }, 0); c = c.map(function (x, k) { return x - d * b[k]; }); }); var d = c.reduce(function (a, x, k) { return a + x * v[k]; }, 0); c.forEach(function (x, k) { s[k] += d * x; }); }); var L = Math.hypot.apply(null, s) || 1; v = s.map(function (x) { return x / L; }); } ax.push(v); } }
    // turn and mirror it so that home and outdoors, thrifty and lavish, lie where the hidden map has them
    var end = THINGS.map(function (_, j) { var p = R.model.place(j, R.keep[R.keep.length - 1]); return ax.map(function (b) { return p.reduce(function (a, x, k) { return a + x * b[k]; }, 0); }); }), a = 0, b = 0, c = 0, d = 0; end.forEach(function (e, j) { a += e[0] * THINGS[j][1]; b += e[0] * THINGS[j][2]; c += e[1] * THINGS[j][1]; d += e[1] * THINGS[j][2]; });
    var best = null; if (m === 1) best = [[a < 0 ? -1 : 1, 0], [0, 1]]; else [1, -1].forEach(function (f) { var t = Math.atan2(b - f * c, a + f * d), fit = Math.cos(t) * (a + f * d) + Math.sin(t) * (b - f * c); if (!best || fit > best.fit) best = { fit: fit, 0: [Math.cos(t), -f * Math.sin(t)], 1: [Math.sin(t), f * Math.cos(t)] }; });
    var size = Math.max.apply(null, end.map(function (e) { return Math.hypot(e[0], e[1]); })) || 1; var to = function (p) { var e = ax.map(function (b) { return p.reduce(function (a, x, k) { return a + x * b[k]; }, 0); }); return [best[0][0] * e[0] + best[0][1] * e[1], best[1][0] * e[0] + best[1][1] * e[1]]; };
    view = { m: m, W: W, put: to, size: size, back: function (x, y) { if (m !== 2) return null; return [best[0][0] * x + best[1][0] * y, best[0][1] * x + best[1][1] * y]; } }; view.things = X.map(function (x) { var q = to(x); return [q[0] / size, q[1] / size]; });
    if (m === 1) view.things = view.things.map(function (q, j) { return [q[0], ((j * 7) % J / J - 0.5) * 1.5]; // spread up and down only so the names can be read
    });
  }
  var code = function () { return held || Array.from(current().model.encode(basket, null, weights())); };
  function aim() { if (!view) look(); var q = view.put(code()); goal = [q[0], view.m === 1 ? 0 : q[1]]; if (K.calm || !play.on()) now = goal.slice(); }

  // ---------- pictures ----------
  var FAR = 1.02, map = K.board($('ts-map'), function (ctx, W, H) {
    if (!view) look(); var pad = 12, X = function (x) { return W / 2 + x / FAR * (W / 2 - 62); }, Y = function (y) { return H / 2 - y / FAR * (H / 2 - pad - 18); }, p = current().model.decode(code(), null, null, view.W), top = Math.max.apply(null, p), i, boxes = [];
    ctx.fillStyle = C.pink; ctx.fillRect(0, 0, W, H); var R = current(); if (R.people && Math.round(age) >= EPOCHS) R.people.forEach(function (z) { var q = view.put(z); K.dot(ctx, X(q[0]), Y(view.m === 1 ? 0 : q[1]), 1.6, 'rgba(36,36,74,0.22)'); });
    if (view.m !== 1) { ctx.strokeStyle = '#24244a22'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(X(0), pad); ctx.lineTo(X(0), H - pad); ctx.moveTo(pad, Y(0)); ctx.lineTo(W - pad, Y(0)); ctx.stroke(); }
    var you = [X(now[0]), Y(now[1])];
    basket.forEach(function (j) { var q = view.things[j]; ctx.beginPath(); ctx.moveTo(X(q[0]), Y(q[1])); ctx.lineTo(you[0], you[1]); ctx.strokeStyle = C.ink; ctx.lineWidth = 1.4; ctx.setLineDash([2, 5]); ctx.stroke(); ctx.setLineDash([]); });
    view.things.forEach(function (q, j) { var inside = basket.indexOf(j) >= 0, r = 4 + 15 * Math.sqrt(p[j] / top) * (inside ? 0.5 : 1); K.dot(ctx, X(q[0]), Y(q[1]), r, inside ? C.ink : 'rgba(224,106,80,' + (0.28 + 0.6 * p[j] / top) + ')'); });
    var order = THINGS.map(function (_, j) { return j; }).sort(function (a, b) { return (basket.indexOf(b) >= 0) - (basket.indexOf(a) >= 0) || p[b] - p[a]; }), small = W < 460 ? 11.5 : 12.5; ctx.font = K.font(small, 500);
    order.forEach(function (j) { var q = view.things[j], w = ctx.measureText(THINGS[j][0]).width, x = X(q[0]), y = Y(q[1]), r = 4 + 15 * Math.sqrt(p[j] / top) * (basket.indexOf(j) >= 0 ? 0.5 : 1); var spots = [[x - w / 2, y - r - 5], [x - w / 2, y + r + small], [x + r + 4, y + 4], [x - r - 4 - w, y + 4]]; for (i = 0; i < 4; i++) { var b = [spots[i][0] - 2, spots[i][1] - small, w + 4, small + 4]; if (b[0] < 2 || b[0] + b[2] > W - 2 || b[1] < 2 || b[1] + b[3] > H - 2) continue; if (boxes.some(function (o) { return b[0] < o[0] + o[2] && b[0] + b[2] > o[0] && b[1] < o[1] + o[3] && b[1] + b[3] > o[1]; })) continue; boxes.push(b); K.text(ctx, THINGS[j][0], spots[i][0], spots[i][1], { size: small, weight: basket.indexOf(j) >= 0 ? 680 : 500, color: C.ink }); break; } });
    K.dot(ctx, you[0], you[1], 11, C.sun, C.ink, 2.6); K.text(ctx, held ? 'here' : 'you', you[0], you[1] + 4, { align: 'center', size: 11, weight: 700, color: C.ink });
    if (view.m === 1) K.text(ctx, 'one number: only left to right means anything', W / 2, H - 14, { align: 'center', size: 12 }); else if (view.m > 2) K.text(ctx, 'the two main directions of ' + view.m, W - 12, H - 12, { align: 'right', size: 12 });
  });
  /* drag yourself over the map: the decoder answers for any place, also one nobody has shopped from */
  var drag = false; function move(e) { if (!view || view.m > 2) return; var q = K.at($('ts-map'), e), W = map.W, H = map.H, x = (q[0] - W / 2) / (W / 2 - 62) * FAR, y = (H / 2 - q[1]) / (H / 2 - 30) * FAR, z = view.m === 1 ? [x * (view.put([1])[0] < 0 ? -1 : 1)] : view.back(x, y); held = z.map(function (a) { return K.clamp(a, -1, 1); }); var r = view.put(held); now = goal = [r[0], view.m === 1 ? 0 : r[1]]; show(); }
  $('ts-map').style.touchAction = 'pan-y'; $('ts-map').addEventListener('pointerdown', function (e) { if (view && view.m > 2) return; drag = true; this.setPointerCapture(e.pointerId); move(e); }); $('ts-map').addEventListener('pointermove', function (e) { if (drag) move(e); }); ['pointerup', 'pointercancel'].forEach(function (n) { $('ts-map').addEventListener(n, function () { drag = false; }); });

  /* The narrow middle: things on the left, the few numbers, things on the right */
  var glass = K.board($('ts-glass'), function (ctx, W, H) {
    if (!view) look(); var z = code(), m = z.length, p = current().model.decode(z, null, null, view.W), top = Math.max.apply(null, p), L = 8, R = W - 8, gap = H / J, y = function (j) { return gap * (j + 0.5); }, my = function (k) { return H / 2 + (k - (m - 1) / 2) * Math.min(44, (H - 60) / m); }, mid = W / 2, j, k, big = 0, W0 = view.W;
    for (j = 0; j < J * m; j++) big = Math.max(big, Math.abs(W0[j])); var bigD = 0; for (j = J * m + m; j < 2 * J * m + m; j++) bigD = Math.max(bigD, Math.abs(W0[j]));
    var link = function (x0, y0, x1, y1, v, t, alive) { ctx.beginPath(); ctx.moveTo(x0, y0); ctx.bezierCurveTo((x0 + x1) / 2, y0, (x0 + x1) / 2, y1, x1, y1); ctx.lineWidth = 0.4 + 3 * Math.abs(v); ctx.strokeStyle = v > 0 ? 'rgba(224,106,80,' + (alive ? 0.75 : 0.1) + ')' : 'rgba(100,116,229,' + (alive ? 0.75 : 0.1) + ')'; ctx.stroke(); if (alive && t > 0 && t < 1) { var s = 1 - t, c = (x0 + x1) / 2, px = s * s * s * x0 + 3 * s * s * t * c + 3 * s * t * t * c + t * t * t * x1, py = (s * s * s + 3 * s * s * t) * y0 + (3 * s * t * t + t * t * t) * y1; K.dot(ctx, px, py, 2 + 3 * Math.abs(v), C.ink); } };
    var t1 = K.calm ? -1 : flow * 2.2, t2 = K.calm ? -1 : flow * 2.2 - 1.1, ranked = THINGS.map(function (_, j) { return j; }).filter(function (j) { return basket.indexOf(j) < 0; }).sort(function (a, b) { return p[b] - p[a]; }).slice(0, 5);
    for (j = 0; j < J; j++) for (k = 0; k < m; k++) { link(L + 10, y(j), mid - 17, my(k), W0[j * m + k] / big, t1, !held && basket.indexOf(j) >= 0); link(mid + 17, my(k), R - 10, y(j), W0[J * m + m + j * m + k] * z[k] / bigD, t2, ranked.indexOf(j) >= 0); }
    for (j = 0; j < J; j++) { var on = !held && basket.indexOf(j) >= 0; ctx.fillStyle = on ? C.ink : '#fff'; ctx.strokeStyle = C.ink; ctx.lineWidth = 1.2; ctx.fillRect(L, y(j) - 4, 8, 8); ctx.strokeRect(L, y(j) - 4, 8, 8); K.dot(ctx, R - 5, y(j), 1.5 + 4 * Math.sqrt(p[j] / top), ranked.indexOf(j) >= 0 ? C.redMark : '#e06a5066'); }
    for (k = 0; k < m; k++) { K.dot(ctx, mid, my(k), 17, K.css(K.mix([255, 255, 255], P.rgb(z[k] > 0 ? '#f7b7a4' : '#b9c4fb'), Math.min(1, Math.abs(z[k]) * 1.1))), C.ink, 1.8); K.text(ctx, (z[k] < 0 ? '−' : '') + Math.abs(z[k]).toFixed(m > 6 ? 1 : 2), mid, my(k) + 4, { align: 'center', size: 11.5, weight: 640, color: C.ink }); }
  });

  function bars() {
    var M = current().model, p = M.decode(code(), null, null, weights()), left = 0, j, list = []; for (j = 0; j < J; j++) if (held || basket.indexOf(j) < 0) { left += p[j]; list.push(j); } list.sort(function (a, b) { return p[b] - p[a]; }); if (!bars.rows) { $('ts-out').innerHTML = THINGS.map(function (t) { return '<li><i></i><b></b><span>' + t[0] + '</span></li>'; }).join(''); bars.rows = $('ts-out').children; }
    for (j = 0; j < J; j++) { var row = bars.rows[j], rank = list.indexOf(j), v = rank < 0 ? 0 : p[j] / left; row.className = rank < 0 ? 'have' : rank < 5 ? 'likely' : ''; row.children[0].style.width = (46 * v / (p[list[0]] / left)).toFixed(1) + '%'; row.children[1].textContent = rank < 0 ? 'has it' : (100 * v).toFixed(v < 0.0995 ? 1 : 0) + '%'; } return list;
  }
  function price() { // who loses when one thing gets cheaper, over all shoppers, each with their own place
    var R = current(); if (!R.done) { $('ts-sub').textContent = ''; return; } var M = R.model, off = new Float64Array(J), a = new Float64Array(J), b = new Float64Array(J), x = new Float64Array(J), y = new Float64Array(J), n = 500, i, j; off[sale] = SENSE * cut() / 100; for (i = 0; i < n; i++) { var z = M.encode(shop[i].got); M.decode(z, x); M.decode(z, y, off); for (j = 0; j < J; j++) { a[j] += x[j] / n; b[j] += y[j] / n; } }
    var gain = b[sale] - a[sale], list = THINGS.map(function (_, j) { return j; }).filter(function (j) { return j !== sale; }).sort(function (p, q) { return (a[q] - b[q]) - (a[p] - b[p]); }).slice(0, 7), same = function (j) { return a[j] / (1 - a[sale]); }, box = $('ts-sub'), big = Math.max.apply(null, list.map(function (j) { return Math.max((a[j] - b[j]) / gain, same(j)); })) * 1.18;
    var rows = list.length, f = P.frame(box, { h: 46 + 30 * rows, x: [0, Math.max(0.05, big)], y: [0, rows], yTicks: [], xFmt: function (v) { return Math.round(100 * v) + '%'; }, xn: 4, xLabel: 'share of the extra buyers', m: { t: 4, l: 126, r: 10 }, label: 'Where the extra buyers of ' + THINGS[sale][0] + ' come from' }); f.svg.querySelectorAll('.grid').forEach(function (g) { g.remove(); });
    list.forEach(function (j, i) { var y0 = f.sy(rows - i) + 6, h = f.sy(0) - f.sy(1) - 12, v = (a[j] - b[j]) / gain, t = P.el('text', { x: f.m.l - 9, y: y0 + h / 2 + 4, 'text-anchor': 'end', fill: C.ink }, f.g); t.textContent = THINGS[j][0]; P.el('rect', { x: f.sx(0), y: y0, width: Math.max(1, f.sx(v) - f.sx(0)), height: h, fill: C.redMark }, f.g); P.el('line', { x1: f.sx(same(j)), x2: f.sx(same(j)), y1: y0 - 3, y2: y0 + h + 3, stroke: C.ink, 'stroke-width': 2.5 }, f.g); });
    $('ts-subw').innerHTML = cut() + '% off the ' + THINGS[sale][0].toLowerCase() + ' lifts its share from ' + (100 * a[sale]).toFixed(1) + '% to <b>' + (100 * b[sale]).toFixed(1) + '%</b>. It takes most from what lies close to it on the map, first the ' + list.slice(0, 2).map(function (j) { return THINGS[j][0].toLowerCase(); }).join(' and the ') + '.';
  }
  var base = null; function curve() {
    var done = SIZES.filter(function (m) { return runs[m] && runs[m].done; }), box = $('ts-curve'); if (!base) { var count = new Float64Array(J); shop.forEach(function (s) { s.got.forEach(function (j) { count[j]++; }); }); base = { pop: judge(fresh, function () { return count; }).hit, best: judge(fresh, function (_, s) { return s.p; }).hit }; }
    var f = P.frame(box, { h: 250, x: [0.6, 8.4], y: [0.2, Math.max(0.7, base.best + 0.06)], xTicks: SIZES, yn: 5, yFmt: function (v) { return Math.round(100 * v) + '%'; }, xLabel: 'numbers in the middle', m: { l: 44, t: 12 }, label: 'How often the next purchase is among five recommendations, by the number of numbers in the middle' }), flat = function (v, name, o) { P.el('line', Object.assign({ x1: f.m.l, x2: f.w - f.m.r, y1: f.sy(v), y2: f.sy(v), stroke: C.ink, 'stroke-width': 1.8 }, o), f.g); var t = P.el('text', { x: f.w - f.m.r, y: f.sy(v) - 7, 'text-anchor': 'end', class: 'ref-t' }, f.g); t.textContent = name; };
    flat(base.pop, 'the same five for everyone', { 'stroke-dasharray': '6 5' }); flat(base.best, 'knowing each person’s true taste', { 'stroke-dasharray': '1.5 5', 'stroke-linecap': 'round' });
    if (done.length > 1) P.el('path', { d: P.path(done.map(function (m) { return [f.sx(m), f.sy(runs[m].test.hit)]; })), fill: 'none', stroke: C.redMark, 'stroke-width': 2.6 }, f.g); done.forEach(function (m) { var on = m === SIZES[mids()]; P.el('circle', { cx: f.sx(m), cy: f.sy(runs[m].test.hit), r: on ? 7 : 4.5, fill: on ? C.sun : C.redMark, stroke: on ? C.ink : '#fff', 'stroke-width': 2 }, f.g); });
    P.hover(box, f, function (v) { if (!done.length) return null; var m = done.reduce(function (a, q) { return Math.abs(q - v) < Math.abs(a - v) ? q : a; }); return { html: '<b>' + m + (m === 1 ? ' number' : ' numbers') + '</b><br>right in ' + Math.round(100 * runs[m].test.hit) + '% of cases', x: f.sx(m), y: f.sy(runs[m].test.hit) }; });
  }
  function show() {
    if (!current()) return; map.draw(); glass.draw(); var list = bars(), z = code(), name = function (j) { return '<strong>' + THINGS[j][0].toLowerCase() + '</strong>'; }, R = current(); $('ts-t').value = Math.round(age); root.querySelector('output[for="ts-t"]').textContent = Math.round(age) >= EPOCHS ? 'all ' + EPOCHS + ' rounds' : Math.round(age) + (Math.round(age) === 1 ? ' round' : ' rounds');
    $('ts-in').querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', !held && basket.indexOf(+b.dataset.j) >= 0 ? 'true' : 'false'); });
    root.querySelector('.c-words').innerHTML = Math.round(age) < 2 ? 'Before any practice the map is noise, and the guesses are the same for everyone.' : (held ? 'You’re standing on a spot of the map, with no basket at all. Someone who lives here would next choose the ' + name(list[0]) + ', the ' + name(list[1]) + ' or the ' + name(list[2]) + '.' : list.length < 3 ? 'Nearly everything in the shop is in the basket already. There is little left to recommend.' : !basket.length ? 'An empty basket. The best guess is what most people like: the ' + name(list[0]) + ' or the ' + name(list[1]) + '. Add something.' : basket.length + (basket.length === 1 ? ' thing' : ' things') + ' in the basket, squeezed into ' + (z.length === 1 ? 'one number' : z.length + ' numbers') + '. From those alone the decoder expects the ' + name(list[0]) + ', the ' + name(list[1]) + ' or the ' + name(list[2]) + ' next.') + (Math.round(age) < EPOCHS ? ' Still learning: watch things that are bought together drift together.' : ''); root.dataset.ready = '1';
  }
  var play = K.player(root, $('ts-play'), function (dt) {
    flow = (flow + dt / 2.4) % 1; var R = current(), last = R.keep.length - 1; if (age < EPOCHS) { var was = Math.round(age); age = Math.min(last, age + dt * (1.5 + age * 0.28)); if (Math.round(age) !== was) { view = null; if (!held) { var q = (look(), view.put(code())); goal = [q[0], view.m === 1 ? 0 : q[1]]; } show(); } }
    now = [now[0] + (goal[0] - now[0]) * Math.min(1, dt * 5), now[1] + (goal[1] - now[1]) * Math.min(1, dt * 5)]; map.draw(); glass.draw();
  }, { words: ['Watch it learn', 'Pause'], click: function (on) { if (!on && age >= EPOCHS) { age = 0; view = null; } } });
  if (K.calm) { age = EPOCHS; $('ts-t').value = EPOCHS; } run(SIZES[mids()]); aim(); show(); P.fit(root, function () { curve(); price(); });
})();
