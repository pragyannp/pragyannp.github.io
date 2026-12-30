/* emotion.js: the three small models of the emotion project, in plain JavaScript. It runs in the visitor's own browser, inside a worker,
   so that no picture and no sound leaves the computer.
   find      the Haar cascade of Viola and Jones (OpenCV's frontal face): where is a face?
   face      the convolutional network that reads a face, 48 by 48
   tone      a sound becomes 30 MFCCs, 31 times a second (as librosa counts them), and the second network compares that picture with a calm voice
   words     a bag of words and a logistic regression
   What they have learnt is in emotion-data.js, which the project wrote with scripts/export_for_website.py. */
(function (all) {
  'use strict';
  var D, E = {}, N = 7;

  // ---------- the numbers, packed as text ----------
  function bytes(s) { var b = atob(s), n = b.length, a = new Uint8Array(n); for (var i = 0; i < n; i++) a[i] = b.charCodeAt(i); return a; }
  var SIX = {}; 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'.split('').forEach(function (c, i) { SIX[c.charCodeAt(0)] = i - 31; });
  function layer(l) { // whole numbers from -127 to 127 (or a single letter for -31 to 31), and one step size for each column
    var q = l.six || new Int8Array(bytes(l.q).buffer), n = l.step.length, w = new Float32Array(q.length); for (var i = 0; i < q.length; i++) w[i] = (l.six ? SIX[q.charCodeAt(i)] : q[i]) * l.step[i % n];
    return { w: w, b: Float32Array.from(l.b), n: n };
  }
  E.open = function (data) {
    D = data; E.D = D;
    E.net = { face: D.face.layers.map(layer), tone: D.tone.layers.map(layer) };
    var list = D.words.words.split(' '), w = new Int8Array(bytes(D.words.q).buffer), L = D.words.labels.length; E.words = Object.create(null);
    list.forEach(function (t, j) { E.words[t] = Array.from({ length: L }, function (_, k) { return w[k * list.length + j] * D.words.step[k]; }); });
    var c = new Int8Array(bytes(D.cascade.rects).buffer); E.cascade = { rects: c, stages: D.cascade.stages, limit: Float32Array.from(D.cascade.limit), left: Float32Array.from(D.cascade.left), right: Float32Array.from(D.cascade.right) };
    return E;
  };

  // ---------- pieces of a network. Pictures are kept as height, width, channel ----------
  function conv(x, H, W, C, l, k1, k2, s1, s2) {
    var F = l.n, h = Math.floor((H - k1) / s1) + 1, w = Math.floor((W - k2) / s2) + 1, y = new Float32Array(h * w * F), K = l.w, row = new Float32Array(F);
    for (var i = 0; i < h; i++) for (var j = 0; j < w; j++) {
      row.set(l.b);
      for (var a = 0; a < k1; a++) for (var b = 0; b < k2; b++) { var p = ((i * s1 + a) * W + j * s2 + b) * C, q = (a * k2 + b) * C * F; for (var c = 0; c < C; c++) { var v = x[p + c]; if (v !== 0) for (var f = 0, r = q + c * F; f < F; f++) row[f] += v * K[r + f]; } }
      var o = (i * w + j) * F; for (f = 0; f < F; f++) y[o + f] = row[f] > 0 ? row[f] : 0;
    }
    return { x: y, H: h, W: w, C: F };
  }
  function pad(x, H, W, C, a, b) { var w = W + a + b, y = new Float32Array((H + a + b) * w * C); for (var i = 0; i < H; i++) y.set(x.subarray(i * W * C, (i + 1) * W * C), ((i + a) * w + a) * C); return y; }
  function pool(t) { var h = t.H >> 1, w = t.W >> 1, C = t.C, y = new Float32Array(h * w * C); for (var i = 0; i < h; i++) for (var j = 0; j < w; j++) for (var c = 0; c < C; c++) { var a = (2 * i * t.W + 2 * j) * C + c, b = a + C, d = a + t.W * C, e = d + C; y[(i * w + j) * C + c] = Math.max(t.x[a], t.x[b], t.x[d], t.x[e]); } return { x: y, H: h, W: w, C: C }; }
  function norm(t, l) { var C = t.C; for (var i = 0; i < t.x.length; i++) t.x[i] = t.x[i] * l.w[i % C] + l.b[i % C]; return t; } // batch normalisation, already folded into one factor and one shift
  function dense(x, l, relu) { var F = l.n, y = Float32Array.from(l.b); for (var i = 0; i < x.length; i++) { var v = x[i]; if (v !== 0) for (var f = 0, r = i * F; f < F; f++) y[f] += v * l.w[r + f]; } if (relu) for (f = 0; f < F; f++) if (y[f] < 0) y[f] = 0; return y; }
  function softmax(u, T) { var top = -1e9, s = 0, i, p = new Array(u.length); for (i = 0; i < u.length; i++) top = Math.max(top, u[i] / (T || 1)); for (i = 0; i < u.length; i++) s += p[i] = Math.exp(u[i] / (T || 1) - top); return p.map(function (v) { return v / s; }); }

  E.face = function (grey) { // 48 x 48 numbers from 0 to 255
    var x = new Float32Array(2304), l = E.net.face, t, i; for (i = 0; i < 2304; i++) x[i] = grey[i] / 255;
    t = pool(conv(conv(x, 48, 48, 1, l[0], 3, 3, 1, 1).x, 46, 46, 32, l[1], 3, 3, 1, 1)); t = pool(conv(t.x, t.H, t.W, t.C, l[2], 3, 3, 1, 1)); t = pool(conv(t.x, t.H, t.W, t.C, l[3], 3, 3, 1, 1));
    return softmax(dense(dense(t.x, l[4], true), l[5]), D.space.temperature.face);
  };

  // ---------- sound ----------
  var FFT = 2048, HOP = 512, MELS = 128, KEEP = 30, FRAMES = 120, cosine = new Float64Array(FFT / 2), sine = new Float64Array(FFT / 2), hann = new Float64Array(FFT), mels, dct;
  (function () {
    var i, m, k; for (i = 0; i < FFT / 2; i++) { cosine[i] = Math.cos(2 * Math.PI * i / FFT); sine[i] = Math.sin(2 * Math.PI * i / FFT); } for (i = 0; i < FFT; i++) hann[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / FFT);
    var up = function (f) { return f < 1000 ? f * 3 / 200 : 15 + 27 * Math.log(f / 1000) / Math.log(6.4); }, down = function (z) { return z < 15 ? z * 200 / 3 : 1000 * Math.pow(6.4, (z - 15) / 27); }, a = up(50), b = up(8000), edge = []; // Slaney's mel scale
    for (i = 0; i < MELS + 2; i++) edge.push(down(a + (b - a) * i / (MELS + 1)));
    mels = []; for (m = 0; m < MELS; m++) { var row = []; for (k = 0; k <= FFT / 2; k++) { var f = k * 16000 / FFT, v = Math.min((f - edge[m]) / (edge[m + 1] - edge[m]), (edge[m + 2] - f) / (edge[m + 2] - edge[m + 1])); if (v > 0) row.push([k, v * 2 / (edge[m + 2] - edge[m])]); } mels.push(row); }
    dct = []; for (k = 0; k < KEEP; k++) { row = new Float64Array(MELS); for (m = 0; m < MELS; m++) row[m] = Math.sqrt((k ? 2 : 1) / MELS) * Math.cos(Math.PI * k * (2 * m + 1) / (2 * MELS)); dct.push(row); }
  })();
  function fft(re, im) {
    for (var i = 1, j = 0; i < FFT; i++) { var bit = FFT >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { var t = re[i]; re[i] = re[j]; re[j] = t; } } // the input is real, so im starts empty
    for (var len = 2; len <= FFT; len <<= 1) { var half = len >> 1, step = FFT / len; for (i = 0; i < FFT; i += len) for (j = 0; j < half; j++) { var c = cosine[j * step], s = -sine[j * step], a = i + j, b = a + half, x = re[b] * c - im[b] * s, y = re[b] * s + im[b] * c; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y; } }
  }
  E.picture = function (sound) { // 16,000 numbers a second in, 30 numbers for each of its columns out
    var n = 1 + Math.floor(sound.length / HOP), db = [], top = -1e9, re = new Float64Array(FFT), im = new Float64Array(FFT), power = new Float64Array(FFT / 2 + 1);
    for (var t = 0; t < n; t++) {
      im.fill(0); for (var i = 0; i < FFT; i++) { var p = t * HOP - FFT / 2 + i; re[i] = p >= 0 && p < sound.length ? sound[p] * hann[i] : 0; } fft(re, im); for (i = 0; i <= FFT / 2; i++) power[i] = re[i] * re[i] + im[i] * im[i];
      var row = new Float64Array(MELS); for (var m = 0; m < MELS; m++) { var s = 0, l = mels[m]; for (i = 0; i < l.length; i++) s += power[l[i][0]] * l[i][1]; row[m] = 10 * Math.log10(Math.max(1e-10, s)); if (row[m] > top) top = row[m]; } db.push(row);
    }
    var out = new Float32Array(KEEP * n); db.forEach(function (row, t) { for (var k = 0; k < KEEP; k++) { var s = 0; for (var m = 0; m < MELS; m++) s += dct[k][m] * Math.max(row[m], top - 80); out[k * n + t] = s; } }); return { x: out, n: n };
  };
  E.voice = function (m) { // where somebody speaks, and the average of the columns that are loud enough
    var n = m.n, level = [], top = -1e9, t, k; for (t = 0; t < n; t++) { var some = 0; for (k = 0; k < KEEP; k++) some += Math.abs(m.x[k * n + t]); level.push(some > 0 ? m.x[t] : -Infinity); top = Math.max(top, level[t]); }
    var loud = []; level.forEach(function (v, t) { if (v > top - D.tone.quiet) loud.push(t); }); if (!loud.length) return null;
    var own = new Float32Array(KEEP); for (k = 0; k < KEEP; k++) { var s = 0; loud.forEach(function (t) { s += m.x[k * n + t]; }); own[k] = s / loud.length; }
    return { from: loud[0], long: Math.min(FRAMES, loud[loud.length - 1] + 1 - loud[0]), own: own, m: m };
  };
  E.tone = function (sound, calm) { // calm: the average of an ordinary sentence of the same person (E.voice(...).own), or nothing
    var v = E.voice(E.picture(sound)); if (!v) return null; var l = E.net.tone, usual = calm || v.own, x = new Float32Array(KEEP * FRAMES), t, k;
    for (k = 0; k < KEEP; k++) for (t = 0; t < v.long; t++) x[k * FRAMES + t] = (v.m.x[k * v.m.n + v.from + t] - usual[k]) / D.tone.spread[k];
    var h = conv(pad(x, KEEP, FRAMES, 1, 1, 2), KEEP + 3, FRAMES + 3, 1, l[0], 5, 5, 2, 2); h = pool(norm(h, l[1])); h = conv(pad(h.x, h.H, h.W, h.C, 1, 2), h.H + 3, h.W + 3, h.C, l[2], 4, 4, 1, 1); h = pool(norm(h, l[3]));
    var F = h.H * h.C, y = new Float32Array(2 * F).fill(-1e9, F); for (var i = 0; i < h.H; i++) for (t = 0; t < h.W; t++) for (var c = 0; c < h.C; c++) { var q = h.x[(i * h.W + t) * h.C + c], f = i * h.C + c; y[f] += q / h.W; if (q > y[F + f]) y[F + f] = q; } // average and maximum over time
    return softmax(dense(dense(y, l[4], true), l[5]), D.space.temperature.tone);
  };

  // ---------- words ----------
  E.clean = function (text) {
    var t = String(text).toLowerCase().replace(/’/g, "'").replace(/https?:\/\/\S+|www\.\S+|@\w+/g, ' '); D.words.short.forEach(function (s) { t = t.split(s[0]).join(s[1]); });
    return (t.match(/[a-z]+(?:'[a-z]+)?/g) || []).map(function (w) { return w.split("'s").join(''); });
  };
  E.say = function (text) { // the scores, and what each known word pulls towards
    var seen = Object.create(null), u = D.words.level.slice(), known = [], T = D.space.temperature.words; E.clean(text).forEach(function (w) { var v = E.words[w]; if (!v || seen[w]) return; seen[w] = 1; known.push(w); v.forEach(function (x, k) { u[k] += x; }); });
    var p = new Array(N).fill(0); softmax(u).forEach(function (v, k) { p[D.words.shared[k]] += v; }); return { p: softmax(p.map(function (v) { return v > 0 ? Math.log(v) : -1e9; }), T), known: known };
  };

  // ---------- where is a face? ----------
  function shrink(g, W, H, w, h) { // each new point is the average of the points it covers, or a blend when it covers less than one
    if (w === W && h === H) return g; var out = new Float32Array(w * h), sx = W / w, sy = H / h;
    for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) { var y = Math.max(0, Math.min(H - 1.001, (j + 0.5) * sy - 0.5)), x = Math.max(0, Math.min(W - 1.001, (i + 0.5) * sx - 0.5)), a = y | 0, b = x | 0, u = y - a, v = x - b, k = a * W + b; out[j * w + i] = (1 - u) * ((1 - v) * g[k] + v * g[k + 1]) + u * ((1 - v) * g[k + W] + v * g[k + W + 1]); }
    return out;
  }
  E.find = function (grey, W, H, least) {
    var C = E.cascade, R = C.rects, hits = [];
    for (var size = Math.max(24, least || 40); size <= Math.min(W, H); size *= 1.2) {
      var z = size / 24, w = Math.round(W / z), h = Math.round(H / z), g = shrink(grey, W, H, w, h), S = w + 1, sum = new Float64Array(S * (h + 1)), sq = new Float64Array(S * (h + 1)); if (w < 25 || h < 25) break;
      for (var y = 0; y < h; y++) { var r = 0, q = 0; for (var x = 0; x < w; x++) { var v = Math.round(g[y * w + x]); r += v; q += v * v; sum[(y + 1) * S + x + 1] = sum[y * S + x + 1] + r; sq[(y + 1) * S + x + 1] = sq[y * S + x + 1] + q; } }
      var step = z > 2 ? 1 : 2; for (y = 0; y + 24 <= h; y += step) for (x = 0; x + 24 <= w; x += step) {
        var a = (y + 1) * S + x + 1, b = a + 22, c = a + 22 * S, d = c + 22, m = sum[d] - sum[b] - sum[c] + sum[a], nf = 484 * (sq[d] - sq[b] - sq[c] + sq[a]) - m * m; nf = nf > 0 ? Math.sqrt(nf) : 1;
        var k = 0, yes = true, o = y * S + x; for (var s = 0; s < C.stages.length && yes; s++) { var t = 0, end = k + C.stages[s][0]; for (; k < end; k++) { var f = 0, i = k * 15; for (var e = 0; e < 3; e++, i += 5) { var we = R[i + 4]; if (!we) break; var p = o + R[i + 1] * S + R[i], down = R[i + 3] * S; f += we * (sum[p + down + R[i + 2]] - sum[p + down] - sum[p + R[i + 2]] + sum[p]); } t += f < C.limit[k] * nf ? C.left[k] : C.right[k]; } if (t < C.stages[s][1]) yes = false; }
        if (yes) hits.push([x * z, y * z, size]);
      }
    }
    var groups = []; hits.forEach(function (b) { var g = groups.find(function (g) { var d = 0.2 * Math.min(b[2], g.b[2]); return Math.abs(b[0] - g.b[0]) <= d && Math.abs(b[1] - g.b[1]) <= d && Math.abs(b[0] + b[2] - g.b[0] - g.b[2]) <= d && Math.abs(b[1] + b[2] - g.b[1] - g.b[2]) <= d; }); if (g) { g.n++; for (var i = 0; i < 3; i++) g.s[i] += b[i]; g.b = g.s.map(function (v) { return v / g.n; }); } else groups.push({ n: 1, s: b.slice(), b: b }); });
    return groups.filter(function (g) { return g.n >= 5; }).map(function (g) { return { x: g.b[0], y: g.b[1], size: g.b[2], n: g.n }; }).sort(function (a, b) { return b.size - a.size; });
  };
  E.crop = function (grey, W, H, box) { // the square around a face, 48 x 48, each point the average of what it covers
    var out = new Float32Array(2304), s = box.size / 48; for (var j = 0; j < 48; j++) for (var i = 0; i < 48; i++) { var y0 = Math.max(0, box.y + j * s), x0 = Math.max(0, box.x + i * s), y1 = Math.min(H, y0 + s), x1 = Math.min(W, x0 + s), t = 0, n = 0; for (var y = Math.floor(y0); y < y1; y++) { var u = Math.min(y + 1, y1) - Math.max(y, y0); for (var x = Math.floor(x0); x < x1; x++) { var v = u * (Math.min(x + 1, x1) - Math.max(x, x0)); t += v * grey[y * W + x]; n += v; } } out[j * 48 + i] = n ? Math.round(t / n) : 0; } return out;
  };

  // ---------- the map and the room ----------
  E.place = function (p) { var x = 0, y = 0; D.space.homes.forEach(function (h, k) { x += p[k] * h[0]; y += p[k] * h[1]; }); return [x, y]; };
  E.mix = function (scores) { // the scores are multiplied, each with the power of its weight. The words have no score for disgust, and there they abstain
    var alone = ['face', 'tone', 'words'].filter(function (m) { return scores[m]; }); if (alone.length === 1) return Array.prototype.slice.call(scores[alone[0]]); // who speaks alone is taken at their word
    var u = new Array(N).fill(0), some = false; Object.keys(scores).forEach(function (m) { var p = scores[m]; if (!p) return; some = true; p.forEach(function (v, k) { u[k] += D.space.weights[m] * Math.log(m === 'words' && D.space.silent === k ? 1 / 6 : Math.max(v, 1e-9)); }); }); return some ? softmax(u) : null;
  };
  E.mood = function (m, p) { var k = D.space.moods[m], u = k.level.map(function (l, j) { return p.reduce(function (s, v, i) { return s + Math.log(Math.max(v, 1e-4)) * k.weight[i][j]; }, l); }); return softmax(u); }; // glad, flat, upset
  E.axis = function (m, p) { var q = E.mood(m, p); return q[0] - q[2]; };
  E.region = function (p) { var q = E.place(p), R = D.space.regions; if (Math.hypot(q[0], q[1]) < R.middle) return p.indexOf(Math.max.apply(null, p)) === D.space.names.indexOf('neutral') ? 'neutral' : 'torn'; return R.names[(Math.floor(Math.atan2(q[1], q[0]) * 6 / Math.PI + 0.5) + 12) % 12]; };
  all.PNP_EMOTION = E;
})(typeof self !== 'undefined' ? self : globalThis);
