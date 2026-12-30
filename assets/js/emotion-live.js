/* emotion-live.js: the emotion project, to try out. A film from 1928 or the visitor's own camera, a voice, some words,
   and where the three of them land on the map and in the room. The models run in emotion-worker.js, on this computer only. */
(function () {
  'use strict';
  var root = document.querySelector('[data-live="emotion"]'), P = window.PNP, K = window.PNP_K; if (!root || !P || !K || !window.Worker) return;
  var one = function (q) { return root.querySelector(q); }, C = P.C, film = one('[data-film]'), you = one('.em-you'), words = one('.c-words'), count = one('.em-count'), text = one('#em-text'), note = one('.em-note');
  var S = null, NAMES = [], MODELS = ['face', 'tone', 'words'], SAY = { face: 'Face', tone: 'Tone', words: 'Words', together: 'Together' };
  var now = { face: null, tone: null, words: null }, held = null, box = null, calm = null, stream = null, busy = false, shown = {}, trail = [], camera = K.camera({ az: -0.62, el: 0.42, zoom: 0.63, dy: -0.045 });
  var pc = function (v) { return Math.round(100 * v) + '%'; }, top = function (p) { return p.indexOf(Math.max.apply(null, p)); };

  // ---------- the worker ----------
  var worker = null, wait = {}, number = 0;
  function ask(job, more, move) { return new Promise(function (ok) { var id = ++number; wait[id] = ok; worker.postMessage(Object.assign({ id: id, job: job }, more), move || []); }); }
  function start() {
    if (worker) return; worker = new Worker('/assets/js/emotion-worker.js');
    worker.onerror = function () { words.textContent = 'The three models couldn’t be loaded. Please try the page again in a moment.'; };
    worker.onmessage = function (e) { if (e.data.ready) { S = e.data.space; NAMES = S.names; ground = null; table(); read(); say(); look(); return; } var f = wait[e.data.id]; delete wait[e.data.id]; if (f) f(e.data); };
  }
  words.textContent = 'Three small models are on their way (about 2 MB). In the meantime, watch Buster Keaton try on hats.';
  if (window.IntersectionObserver) new IntersectionObserver(function (e) { if (e[e.length - 1].isIntersecting) start(); }, { rootMargin: '300px' }).observe(root); else start();

  // ---------- the map and the room, computed here from the scores ----------
  var place = function (p) { var x = 0, y = 0; S.homes.forEach(function (h, k) { x += p[k] * h[0]; y += p[k] * h[1]; }); return [x, y]; };
  // seven scores become three, glad, flat and upset, by a small formula for each model
  var mood = function (m, p) { var k = S.moods[m], u = k.level.map(function (l, j) { return Math.exp(p.reduce(function (s, v, i) { return s + Math.log(Math.max(v, 1e-4)) * k.weight[i][j]; }, l)); }), all = u[0] + u[1] + u[2]; return u.map(function (v) { return v / all; }); };
  // the scores are multiplied, each with the power of its weight. The words have no score for disgust, and there they abstain
  var mix = function (s) { var one = MODELS.filter(function (m) { return s[m]; }); if (one.length === 1) return s[one[0]].slice(); var u = NAMES.map(function () { return 0; }), some = false; MODELS.forEach(function (m) { var p = s[m]; if (!p) return; some = true; p.forEach(function (v, k) { u[k] += S.weights[m] * Math.log(m === 'words' && S.silent === k ? 1 / 6 : Math.max(v, 1e-9)); }); }); if (!some) return null; var e = Math.max.apply(null, u), q = u.map(function (v) { return Math.exp(v - e); }), all = q.reduce(function (a, b) { return a + b; }, 0); return q.map(function (v) { return v / all; }); };
  var region = function (p) { var q = place(p), R = S.regions; if (Math.hypot(q[0], q[1]) < R.middle) return NAMES[top(p)] === 'neutral' ? 'neutral' : 'torn'; return R.names[(Math.floor(Math.atan2(q[1], q[0]) * 6 / Math.PI + 0.5) + 12) % 12]; };
  var corner = function (s) { return S.corners[MODELS.map(function (m) { return s[m] ? 1 - top(mood(m, s[m])) : 0; }).join(',')]; };
  var scores = function () { return { face: held ? held : now.face, tone: now.tone, words: now.words }; };
  var spot = function (s) { return MODELS.map(function (m) { if (!s[m]) return 0; var q = mood(m, s[m]); return q[0] - q[2]; }); };

  // ---------- what it says ----------
  function say() {
    if (!S) return; var s = scores(), all = mix(s), there = MODELS.filter(function (m) { return s[m]; }); if (!all) { words.textContent = 'I can’t see a face yet. A little more light helps, and looking straight into the camera.'; return; }
    var who = stream ? 'your' : 'his', parts = there.map(function (m) { var k = top(s[m]); return (m === 'words' ? 'the words' : who + ' ' + m) + ' say' + (m === 'words' ? '' : 's') + ' <strong>' + NAMES[k] + '</strong> (' + pc(s[m][k]) + ')'; }), line = parts.length > 1 ? parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1] : parts[0];
    words.innerHTML = line.charAt(0).toUpperCase() + line.slice(1) + '. ' + (there.length > 1 ? 'Together they land in <strong>' + region(all) + '</strong> on the map, and in the room that’s called <strong>' + corner(s) + '</strong>.' : region(all) === NAMES[top(all)] ? '' : region(all) === 'torn' ? 'It isn’t very sure, so on the map that stays near the middle.' : 'On the map that leans towards <strong>' + region(all) + '</strong>.');
  }
  function table() {
    if (!S) return; var s = scores(), rows = MODELS.concat('together').map(function (m) { var p = m === 'together' ? mix(s) : s[m]; return '<div role="row" class="em-row' + (m === 'together' ? ' all' : '') + '"><span role="rowheader">' + SAY[m] + '</span>' + NAMES.map(function (n, k) { return '<span role="cell" style="' + (p ? 'background:' + K.css(P.rgb(S.colours[k]), 0.08 + 0.75 * p[k]) : '') + '"' + (p && top(p) === k ? ' class="best"' : '') + '>' + (p ? Math.round(100 * p[k]) : '–') + '</span>'; }).join('') + '</div>'; });
    one('.em-table').innerHTML = '<div role="row" class="em-row head"><span role="columnheader"></span>' + NAMES.map(function (n) { return '<span role="columnheader">' + n + '</span>'; }).join('') + '</div>' + rows.join('') + '<button type="button" class="em-keep">Save these scores</button>';
  }
  root.addEventListener('click', function (e) {
    if (!e.target.closest('.em-keep') || !S) return; var s = scores(), all = mix(s), lines = [['model', 'verdict', 'score'].concat(NAMES, ['x', 'y', 'region', 'corner']).join(',')];
    MODELS.concat('together').forEach(function (m) { var p = m === 'together' ? all : s[m]; if (p) lines.push([m, NAMES[top(p)], p[top(p)].toFixed(4)].concat(p.map(function (v) { return v.toFixed(4); }), place(p).map(function (v) { return v.toFixed(4); }), [region(p), m === 'together' ? '"' + corner(s) + '"' : '']).join(',')); });
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([lines.join('\n') + '\n'], { type: 'text/csv' })); a.download = 'emotion-scores.csv'; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
  });
  function tell(all) { if (all) say(); table(); if (K.calm) { settle(); map.soon(); room.soon(); } else go(); }

  // ---------- the face: about six looks a second ----------
  var small = document.createElement('canvas'), pen = small.getContext('2d', { willReadFrequently: true }), seen = false, spoke = 0, sum = null, sums = 0;
  function look() {
    if (!S) return; var v = stream ? you : film, W = 320, H = v.videoWidth ? Math.round(320 * v.videoHeight / v.videoWidth) : 240, again = function (ms) { setTimeout(look, ms); };
    if (!seen || document.hidden || !v.videoWidth || v.readyState < 2) return again(300);
    small.width = W; small.height = H; pen.drawImage(v, 0, 0, W, H); var d = pen.getImageData(0, 0, W, H).data, mine = stream;
    // in the film only the young man is looked at, and not his father beside him
    ask('face', { data: d, W: W, H: H, least: mine ? 50 : 46, from: mine ? null : { x: 120, y: 45, w: 170, h: 135 } }, [d.buffer]).then(function (r) {
      if (mine !== stream) return again(50);
      if (r.box) { var a = now.face ? 0.35 : 1; now.face = r.p.map(function (q, k) { return now.face ? now.face[k] + a * (q - now.face[k]) : q; }); box = { x: r.box.x / W, y: r.box.y / H, w: r.box.size / W, h: r.box.size / H, p: r.p, at: performance.now() }; if (sum) { r.p.forEach(function (q, k) { sum[k] += q; }); sums++; } }
      else if (box && performance.now() - box.at > 1500) { box = null; if (stream) now.face = null; }
      square.soon(); var t = performance.now(); tell(t - spoke > 900 && !held ? (spoke = t) : 0); again(v.paused ? 700 : 110);
    });
  }
  if (window.IntersectionObserver) new IntersectionObserver(function (e) { seen = e[e.length - 1].isIntersecting; }).observe(one('.em-stage')); else seen = true;
  var square = K.board(one('.em-box'), function (ctx, W, H) {
    if (!box || !S) return; var p = now.face || box.p, k = top(p), color = S.colours[k], x = (stream ? 1 - box.x - box.w : box.x) * W, y = box.y * H, w = box.w * W, h = box.h * H, label = NAMES[k] + ' ' + pc(p[k]);
    ctx.lineWidth = 4; ctx.strokeStyle = '#fff'; K.round(ctx, x, y, w, h, 7); ctx.stroke(); ctx.lineWidth = 2.5; ctx.strokeStyle = color; ctx.stroke();
    ctx.font = K.font(16, 650); var tw = ctx.measureText(label).width; ctx.fillStyle = color; K.round(ctx, x - 1, y + h + 6, tw + 20, 28, 6); ctx.fill(); K.text(ctx, label, x + 9, y + h + 25.5, { size: 16, weight: 650, color: '#fff' });
  });

  // ---------- the voice and the words ----------
  // Three recordings of actors from the exam, as the tone model has read them (ones that it reads correctly). The film is silent, so they lend him a voice.
  var TRY = { deadpan: ['I love this hat', null], sarcasm: ['I love this hat', 'angry'], teasing: ['I hate you', 'happy'], upset: ['I am so sad', 'sad'] };
  one('.em-tries').addEventListener('click', function (e) { var b = e.target.closest('button'), t = b && TRY[b.dataset.try]; if (!t || !S) return; text.value = t[0]; now.tone = t[1] ? S.voices[t[1]].slice() : null; held = null; read(); });
  function read() { if (!S) return Promise.resolve(); return ask('words', { text: text.value }).then(function (r) { now.words = r.p; note.textContent = !text.value.trim() ? '' : r.known.length ? stream ? 'Pictures, sound and words stay in your browser. Nothing is sent to me or kept.' : 'His face is read live by my network of 2023. The film is silent, so the voice comes from an actor’s recording that the tone model had never heard.' : 'The words model has never met any of these words, so it keeps quiet.'; spoke = performance.now(); tell(true); }); }
  text.addEventListener('input', K.later(read, 250));

  var Listen = window.SpeechRecognition || window.webkitSpeechRecognition; one('.em-open').addEventListener('click', open); one('.em-shut').addEventListener('click', close);
  function open() {
    if (!S) return; if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { words.textContent = 'This browser doesn’t let a page ask for the camera. You can still type, and Buster stays.'; return; }
    var want = { video: { width: { ideal: 640 }, facingMode: 'user' }, audio: true };
    navigator.mediaDevices.getUserMedia(want).catch(function (e) { if (e.name === 'NotFoundError') return navigator.mediaDevices.getUserMedia({ video: want.video }); throw e; }).then(function (s) {
      stream = s; now.face = now.tone = box = held = calm = null; you.srcObject = s; you.hidden = false; you.play(); root.classList.add('live'); film.pause(); text.value = ''; now.words = null; var heard = s.getAudioTracks().length > 0 && window.MediaRecorder;
      show(['em-shut'], true); show(['em-calm'], heard); show(['em-open', 'em-tries'], false); if (Listen && heard) one('.em-write').hidden = false; note.textContent = 'Pictures, sound and words stay in your browser. Nothing is sent to me or kept.'; trail = []; square.soon(); tell(true);
    }).catch(function (e) { words.textContent = e.name === 'NotAllowedError' ? 'No camera, no problem. Buster stays, and you can still type something.' : 'I couldn’t find a camera that is free. Perhaps another program is using it?'; });
  }
  function show(list, yes) { list.forEach(function (n) { one('.' + n).hidden = !yes; }); }
  function close() { if (!stream) return; stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; you.srcObject = null; you.hidden = true; root.classList.remove('live'); now.face = now.tone = box = held = calm = null; show(['em-shut', 'em-calm', 'em-say', 'em-write'], false); one('.em-calm').textContent = '1. Say something ordinary'; one('.em-calm').classList.remove('done'); show(['em-open', 'em-tries'], true); text.value = 'I love this hat'; trail = []; var p = film.play(); if (p) p.catch(function () {}); square.soon(); read(); }
  window.addEventListener('pagehide', close);

  // a few seconds of sound, as 16,000 numbers a second
  function record(seconds) {
    return new Promise(function (ok, no) {
      var r = new MediaRecorder(new MediaStream(stream.getAudioTracks())), got = [], left = seconds; count.hidden = false; count.textContent = 'I’m listening… ' + left;
      var clock = setInterval(function () { left--; if (left > 0) count.textContent = 'I’m listening… ' + left; else { clearInterval(clock); if (r.state !== 'inactive') r.stop(); } }, 1000);
      r.ondataavailable = function (e) { got.push(e.data); }; r.onerror = no;
      r.onstop = function () { clearInterval(clock); count.hidden = true; new Blob(got).arrayBuffer().then(function (b) { return new OfflineAudioContext(1, 16000, 16000).decodeAudioData(b); }).then(function (a) { var x = new Float32Array(a.length), n = a.numberOfChannels; for (var c = 0; c < n; c++) a.getChannelData(c).forEach(function (v, i) { x[i] += v / n; }); ok(x.subarray(1600)); }).catch(no); }; // the first tenth of a second is the click of the button
      r.start();
    });
  }
  var loud = function (x) { var m = 0; for (var i = 0; i < x.length; i++) m = Math.max(m, Math.abs(x[i])); return m > 0.02; };
  function take(f) { return function () { if (busy || !stream) return; busy = true; [].forEach.call(root.querySelectorAll('.em-calm, .em-say'), function (b) { b.disabled = true; }); f().catch(function () { count.hidden = true; words.textContent = 'That recording didn’t work. Please try once more.'; }).then(function () { busy = false; [].forEach.call(root.querySelectorAll('.em-calm, .em-say'), function (b) { b.disabled = false; }); }); }; }
  one('.em-calm').addEventListener('click', take(function () {
    return record(4).then(function (x) { if (!stream) return; if (!loud(x)) { words.textContent = 'I heard nothing. Is the microphone on?'; return; } return ask('calm', { sound: x }).then(function (r) { if (!stream) return; calm = r.own; one('.em-calm').textContent = '1. Ordinary, once more'; one('.em-calm').classList.add('done'); one('.em-say').hidden = false; words.innerHTML = 'Thank you! That’s your calm voice, and from now on I compare you with <strong>yourself</strong>. Now say something with feeling. Try “what a lovely surprise” in your most annoyed voice.'; spoke = performance.now() + 9000; }); });
  }));
  one('.em-say').addEventListener('click', take(function () {
    held = null; sum = NAMES.map(function () { return 0; }); sums = 0; var ear = null; if (Listen && one('#em-write').checked) { ear = new Listen(); ear.lang = 'en-US'; ear.interimResults = true; ear.onresult = function (e) { text.value = [].map.call(e.results, function (r) { return r[0].transcript; }).join(' ').trim(); read(); }; try { ear.start(); } catch (e) { ear = null; } }
    return record(4).then(function (x) {
      if (ear) try { ear.stop(); } catch (e) { /* it has stopped by itself */ } var face = sums ? sum.map(function (v) { return v / sums; }) : null; sum = null; if (!stream) return; if (!loud(x)) { words.textContent = 'I heard nothing. Is the microphone on?'; return; }
      return ask('tone', { sound: x, calm: calm }).then(function (r) { if (!stream) return; now.tone = r.p; held = face; spoke = performance.now(); tell(true); if (!text.value.trim()) { note.textContent = 'Now type what you have said, and the words join in.'; text.focus(); } });
    });
  }));

  // ---------- the map ----------
  var ground = null, going = false;
  function paint(n) { // the coloured ground: every point takes the colours of the two seats it lies between, and it's paler near the middle
    var c = document.createElement('canvas'), g; c.width = c.height = n; g = c.getContext('2d'); var im = g.createImageData(n, n), seats = S.regions.names.filter(function (_, i) { return i % 2 === 0; }).map(function (s) { return P.rgb(S.colours[NAMES.indexOf(s)]); });
    for (var j = 0; j < n; j++) for (var i = 0; i < n; i++) { var x = 2 * (i + 0.5) / n - 1, y = 1 - 2 * (j + 0.5) / n, r = Math.hypot(x, y), o = 4 * (j * n + i); if (r > 1) continue; var a = (Math.atan2(y, x) * 3 / Math.PI + 6) % 6, k = Math.floor(a) % 6, t = K.clamp((a % 1 - 0.25) * 2, 0, 1), q = K.mix(seats[k], seats[(k + 1) % 6], t), s = Math.min(0.7, 0.14 + 0.6 * r); if (r < S.regions.middle) { q = [160, 160, 180]; s = 0.16; } for (var c3 = 0; c3 < 3; c3++) im.data[o + c3] = 255 - s * (255 - q[c3]); im.data[o + 3] = 255 * K.clamp((1 - r) * n / 2, 0, 1); }
    g.putImageData(im, 0, 0); return c;
  }
  var map = K.board(one('.em-map'), function (ctx, W, H) {
    if (!S) return; var R = Math.min(W / 2 - 74, H / 2 - 26), X = W / 2, Y = H / 2; if (R < 40) return; if (!ground) ground = paint(520); ctx.drawImage(ground, X - R, Y - R, 2 * R, 2 * R);
    var s = scores(), all = mix(s), here = all ? region(all) : ''; S.regions.names.forEach(function (n, i) { var a = i * Math.PI / 6, seat = i % 2 === 0, c = Math.cos(a), on = n === here; (W < 480 ? n.split(' ') : [n]).forEach(function (part, l) { K.text(ctx, part, X + (R + 9) * c, Y - (R + (Math.abs(c) < 0.3 ? 14 : 9)) * Math.sin(a) + 4.5 + 15 * l, { align: Math.abs(c) < 0.3 ? 'center' : c > 0 ? 'left' : 'right', size: seat ? 15 : 13, weight: on ? 750 : seat ? 620 : 400, color: seat || on ? C.ink : C.ink2 }); }); });
    K.text(ctx, here === 'torn' ? 'torn' : 'neutral', X, Y + S.regions.middle * R + 15, { align: 'center', size: 13, color: C.ink2 });
    var at = function (q) { return [X + R * q[0], Y - R * q[1]]; }; trail.forEach(function (q, i) { var p = at(q); K.dot(ctx, p[0], p[1], 2.2, K.css(P.rgb(C.ink), 0.3 * i / trail.length)); });
    var b = shown.together && at(shown.together); MODELS.forEach(function (m) { if (!shown[m] || !s[m]) return; var p = at(shown[m]); ctx.strokeStyle = K.css(P.rgb(C.ink), 0.35); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); });
    if (!b) return; var dots = [{ at: b, r: 13, name: 'Together' }].concat(MODELS.filter(function (m) { return shown[m] && s[m]; }).map(function (m) { return { at: at(shown[m]), r: 10, name: SAY[m], color: S.colours[top(s[m])] }; })), taken = dots.map(function (d) { return [d.at[0] - d.r, d.at[1] - d.r, d.at[0] + d.r, d.at[1] + d.r]; }).concat([[X - 24, Y + S.regions.middle * R + 3, X + 24, Y + S.regions.middle * R + 19]]);
    dots.forEach(function (d, i) { if (i) K.dot(ctx, d.at[0], d.at[1], 8, d.color, '#fff', 2.2); else K.dot(ctx, b[0], b[1], 11, C.ink, '#fff', 3); });
    ctx.font = K.font(13, 650); dots.slice(1).concat(dots[0]).forEach(function (d) { // above, below, right or left: the first place where the name covers nothing
      var w = ctx.measureText(d.name).width / 2 + 5, x = d.at[0], y = d.at[1], r = d.r, hit = function (q) { return taken.reduce(function (sum, t) { return sum + Math.max(0, Math.min(q[2], t[2]) - Math.max(q[0], t[0])) * Math.max(0, Math.min(q[3], t[3]) - Math.max(q[1], t[1])); }, 0); };
      var best = [[x, y - r - 12], [x, y + r + 12], [x + r + w + 2, y], [x - r - w - 2, y], [x + r + w, y - r - 8], [x - r - w, y - r - 8], [x + r + w, y + r + 8], [x - r - w, y + r + 8]].map(function (q) { var f = [q[0] - w, q[1] - 9, q[0] + w, q[1] + 9]; return { q: q, f: f, hit: hit(f) }; }).reduce(function (a, c) { return c.hit < a.hit - 1 ? c : a; });
      taken.push(best.f); tag(ctx, d.name, best.q[0], best.q[1] + 3);
    });
  });
  function tag(ctx, t, x, y) { ctx.font = K.font(13, 650); var w = ctx.measureText(t).width; ctx.fillStyle = 'rgba(255,255,255,.86)'; K.round(ctx, x - w / 2 - 5, y - 12, w + 10, 17, 4); ctx.fill(); K.text(ctx, t, x, y + 1, { align: 'center', size: 13, weight: 650, color: C.ink }); }

  // ---------- the room ----------
  var room = K.board(one('.em-room'), function (ctx, W, H) {
    if (!S) return; var see = K.view(camera, W, H), s = scores(), v = shown.room || [0, 0, 0], here = corner(s), corners = []; [-1, 1].forEach(function (a) { [-1, 1].forEach(function (b) { [-1, 1].forEach(function (c) { corners.push([a, b, c]); }); }); });
    var stroke = function (a, b, color, w, dash) { var p = see.apply(null, a), q = see.apply(null, b); ctx.strokeStyle = color; ctx.lineWidth = w; ctx.setLineDash(dash || []); ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); ctx.setLineDash([]); };
    var floor = [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1]].map(function (p) { return see.apply(null, p); }); ctx.fillStyle = 'rgba(100,116,229,.09)'; ctx.beginPath(); floor.forEach(function (p, i) { ctx[i ? 'lineTo' : 'moveTo'](p[0], p[1]); }); ctx.closePath(); ctx.fill();
    corners.forEach(function (a) { [0, 1, 2].forEach(function (i) { if (a[i] < 0) { var b = a.slice(); b[i] = 1; stroke(a, b, 'rgba(36,36,74,.22)', 1); } }); });
    [[0, 'face'], [1, 'tone'], [2, 'words']].forEach(function (x) { var a = [0, 0, 0], b = [0, 0, 0]; a[x[0]] = -1; b[x[0]] = 1; stroke(a, b, C.ink, 1.4); var e = see.apply(null, b); K.head(ctx, e[0], e[1], Math.atan2(e[1] - see(0, 0, 0)[1], e[0] - see(0, 0, 0)[0]), 9, C.ink); tag(ctx, x[1] + ' +', e[0], e[1] - 9); });
    corners.map(function (c) { return [see.apply(null, c), c]; }).sort(function (a, b) { return b[0][2] - a[0][2]; }).forEach(function (q) { var p = q[0], n = S.corners[q[1].join(',')], on = n === here, near = K.clamp((6.4 - p[2]) / 2.4, 0, 1), up = q[1][2] > 0; K.dot(ctx, p[0], p[1], on ? 7 : 4, on ? C.sun : K.css(P.rgb(C.blueMark), 0.35 + 0.6 * near), on ? C.ink : null, 1.5); K.text(ctx, n, K.clamp(p[0], 62, W - 62), p[1] + (up ? -11 : 20), { align: 'center', size: on ? 14.5 : 12.5, weight: on ? 750 : 420, color: K.css(P.rgb(C.ink), on ? 1 : 0.45 + 0.5 * near) }); });
    if (!mix(s)) return; var o = see(v[0], v[1], v[2]); stroke(v, [v[0], v[1], -1], C.ink, 1.3, [4, 5]); var f = see(v[0], v[1], -1); K.dot(ctx, f[0], f[1], 4, 'rgba(36,36,74,.35)'); K.dot(ctx, o[0], o[1], 11, C.ink, '#fff', 3); if (corners.every(function (c) { return S.corners[c.join(',')] !== here; })) tag(ctx, here, o[0], o[1] - 20);
  });
  K.turn(one('.em-room'), camera, function () { room.soon(); });

  // everything glides to its place
  function goal() { var s = scores(), all = mix(s), g = { room: spot(s) }; MODELS.forEach(function (m) { if (s[m]) g[m] = place(s[m]); }); if (all) g.together = place(all); return g; }
  function settle() { shown = goal(); }
  function go() { if (going || !S) return; going = true; requestAnimationFrame(step); }
  function step() {
    var g = goal(), far = 0; Object.keys(shown).forEach(function (k) { if (!g[k]) delete shown[k]; }); Object.keys(g).forEach(function (k) { if (!shown[k]) { shown[k] = g[k].slice(); far = 1; return; } shown[k] = shown[k].map(function (v, i) { var d = g[k][i] - v; far = Math.max(far, Math.abs(d)); return v + 0.12 * d; }); });
    if (shown.together) { var l = trail[trail.length - 1]; if (!l || Math.hypot(l[0] - shown.together[0], l[1] - shown.together[1]) > 0.02) { trail.push(shown.together.slice()); if (trail.length > 60) trail.shift(); } }
    map.draw(); room.draw(); if (far > 0.002 && seenAll) requestAnimationFrame(step); else going = false;
  }
  var seenAll = true; if (window.IntersectionObserver) new IntersectionObserver(function (e) { seenAll = e[e.length - 1].isIntersecting; if (seenAll) go(); }).observe(root);
})();
