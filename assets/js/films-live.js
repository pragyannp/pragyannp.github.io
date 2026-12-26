/* films-live.js: the film recommendation project, to try out. Three questions on one map of films.
   Find my ten films     the encoder-decoder, ALS, the rules and the segments decide together (films.js)
   Explore the network   association rules, and what is left of them once chance is taken out
   Meet the segments     the eight bells that were learnt together with the encoder-decoder */
(function () {
  'use strict';
  var F = window.PNP_FILM, D = window.PNP_FILMDATA, root = document.querySelector('[data-live="films"]'); if (!F || !root) return;
  var P = window.PNP, K = window.PNP_K, C = P.C, N = F.N, $ = function (i) { return document.getElementById(i); }, words = root.querySelector('.c-words'), all = function (q) { return [].slice.call(root.querySelectorAll(q)); };
  var safe = function (t) { return t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); }, name = function (i) { return safe(F.title(i)); }, label = function (i) { return F.title(i) + (F.year(i) ? ' (' + F.year(i) + ')' : ''); };
  var mode = 'pick', yes = D.example.slice(0, 3).map(F.find).filter(function (i) { return i >= 0; }), no = [], said = null, one = yes[0], seg = 0, over = -1, spot = [], pos = null, was = null, moved = 1;
  var byLabel = {}; $('fl-all').innerHTML = D.films.map(function (_, i) { byLabel[label(i).toLowerCase()] = i; return i; }).sort(function (a, b) { return F.title(a).localeCompare(F.title(b)); }).map(function (i) { return '<option value="' + safe(label(i)) + '">'; }).join('');
  function typed(box) { var t = box.value.trim().toLowerCase(), i = byLabel[t]; if (i === undefined) i = F.find(t); if (i < 0 && t.length > 2) { var hit = D.films.map(function (f, i) { return i; }).filter(function (i) { return F.title(i).toLowerCase().indexOf(t) >= 0; }); if (hit.length === 1) i = hit[0]; } return i; }
  var percent = function (v, d) { return (100 * v).toFixed(d || 0) + '%'; }, joined = function (l) { return l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1]; };

  // ---------- the map ----------
  var cv = root.querySelector('.fl-map canvas'), tip = root.querySelector('.fl-map .tip'), under = document.createElement('canvas'), size = '', size1 = 0, board = K.board(cv, paint);
  var R = function (i) { return 2 + Math.sqrt(F.loved[i] / 100) * 0.3; };
  function ground(W, H) { // the links and the pale films don't change, so they are drawn once
    var d = Math.min(2, window.devicePixelRatio || 1), c = under.getContext('2d'), low = mode === 'net' ? Math.log(FAIR[fair()]) : Math.log(2); under.width = W * d; under.height = H * d; c.setTransform(d, 0, 0, d, 0, 0); size1 = 0;
    c.strokeStyle = C.ink; c.lineWidth = 0.7; c.globalAlpha = mode === 'net' ? 0.17 : 0.09; c.beginPath(); for (var i = 0; i < N; i++) for (var j = 0; j < 8; j++) { var o = F.partner[i * F.near + j]; if (F.M.pull.a[i * F.near + j] >= low - 0.01 && F.M.pull.a[i * F.near + j] > 0) { size1++; c.moveTo(spot[i][0], spot[i][1]); c.lineTo(spot[o][0], spot[o][1]); } } c.stroke();
    c.globalAlpha = 1; for (i = 0; i < N; i++) K.dot(c, spot[i][0], spot[i][1], R(i), '#c6c9dc', '#fff', 0.6);
  }
  var taken = [];
  function tag(ctx, W, H, i, must) { // a title beside its film, where there is room
    ctx.font = K.font(13, 640); var t = F.title(i); if (t.length > 30) t = t.slice(0, 28).trim() + '…'; var w = ctx.measureText(t).width, x = spot[i][0], y = spot[i][1], sides = [[x + 11, y], [x - 11 - w, y], [x + 6, y - 16], [x + 6, y + 16], [x - 6 - w, y - 16], [x - 6 - w, y + 16], [x - w / 2, y - 22], [x - w / 2, y + 22]];
    var ok = sides.filter(function (s) { return s[0] > 2 && s[0] + w < W - 2 && s[1] > 10 && s[1] < H - 10 && !taken.some(function (q) { return s[0] < q[2] + 5 && s[0] + w + 5 > q[0] && Math.abs(s[1] - q[1]) < 18; }); })[0] || (must && sides[x + 11 + w > W ? 1 : 0]); if (!ok) return;
    taken.push([ok[0], ok[1], ok[0] + w]); ctx.fillStyle = 'rgba(255,255,255,.88)'; ctx.fillRect(ok[0] - 3, ok[1] - 9, w + 6, 18); K.text(ctx, t, ok[0], ok[1] + 0.5, { size: 13, weight: 640, base: 'middle', color: C.ink });
  }
  function link(ctx, a, b, color, w) { ctx.strokeStyle = color; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(spot[a][0], spot[a][1]); ctx.lineTo(spot[b][0], spot[b][1]); ctx.stroke(); }
  function paint(ctx, W, H) {
    var now = [W, H, mode === 'net' ? fair() : mode === 'pick' ? 'p' : 's'].join(); if (now !== size) { spot = F.place(W, H, 12); size = now; ground(W, H); } ctx.drawImage(under, 0, 0, W, H); taken = []; var small = W < 480;
    if (mode === 'pick' && said) {
      if (!yes.length && !no.length) F.names(ctx, spot, W, H, 1, small ? 7 : 13, small ? 11.5 : 13);
      said.list.forEach(function (f) { if (f.from >= 0) link(ctx, f.from, f.film, 'rgba(224,106,80,.5)', 1 + f.pull); });
      no.forEach(function (i) { K.dot(ctx, spot[i][0], spot[i][1], 6, '#fff', C.ink, 2); }); said.list.forEach(function (f) { K.dot(ctx, spot[f.film][0], spot[f.film][1], 7, C.redMark, '#fff', 1.8); }); yes.forEach(function (i) { K.dot(ctx, spot[i][0], spot[i][1], 7.5, C.blueMark, '#fff', 2); });
      yes.forEach(function (i) { tag(ctx, W, H, i, true); }); said.list.slice(0, small ? 5 : 10).forEach(function (f) { tag(ctx, W, H, f.film); });
    } else if (mode === 'net') {
      var mine = pairs(one); mine.forEach(function (r) { link(ctx, one, r.film, 'rgba(224,106,80,.62)', 1 + r.fair * 0.3); }); mine.forEach(function (r) { K.dot(ctx, spot[r.film][0], spot[r.film][1], 6.5, C.redMark, '#fff', 1.6); }); K.dot(ctx, spot[one][0], spot[one][1], 9, C.blueMark, '#fff', 2.2);
      tag(ctx, W, H, one, true); mine.slice(0, small ? 4 : 8).forEach(function (r) { tag(ctx, W, H, r.film); });
    } else if (mode === 'seg') {
      var list = typical(seg); list.slice().reverse().forEach(function (f) { K.dot(ctx, spot[f[0]][0], spot[f[0]][1], R(f[0]) + 2.5 * Math.min(1.6, f[1]), F.TONE[seg % 8], '#fff', 1.3); }); list.slice(0, small ? 5 : 9).forEach(function (f) { tag(ctx, W, H, f[0]); });
    }
    if (over >= 0) K.dot(ctx, spot[over][0], spot[over][1], R(over) + 5, null, C.ink, 2);
  }
  function close(ev, reach) { var p = K.at(cv, ev), best = -1, d = reach * reach; spot.forEach(function (s, i) { var e = Math.pow(s[0] - p[0], 2) + Math.pow(s[1] - p[1], 2); if (e < d) { d = e; best = i; } }); return best; }
  function off() { over = -1; tip.classList.remove('on'); board.soon(); }
  cv.addEventListener('pointermove', function (ev) {
    if (ev.pointerType === 'touch') return; var i = close(ev, 14); cv.style.cursor = i >= 0 ? 'pointer' : ''; if (i === over) return; over = i; tip.classList.toggle('on', i >= 0);
    if (i >= 0) { tip.innerHTML = '<b>' + safe(label(i)) + '</b><br>' + (mode === 'pick' ? (yes.indexOf(i) >= 0 ? 'Click to take it back' : 'Click if you love it') : 'Loved by ' + P.fmt(Math.round(F.loved[i] / 100)) + ',000 members'); var half = tip.offsetWidth / 2; tip.style.left = Math.max(half, Math.min(cv.clientWidth - half, spot[i][0])) + 'px'; tip.style.top = spot[i][1] - 4 + 'px'; } board.soon();
  });
  cv.addEventListener('pointerleave', off); cv.addEventListener('click', function (ev) { var i = close(ev, 20); if (i < 0) return; off(); if (mode === 'pick') love(i); else { one = i; $('fl-one').value = label(i); if (mode === 'seg') choose('net'); else show(); } });

  // ---------- 1. my ten films ----------
  var LIMITS = [null].concat(D.limits), limit = P.slider('fl-limit', function (k) { return k ? 'one list in ' + Math.round(1 / LIMITS[k]) : 'any number of lists'; }, later); $('fl-limit').max = D.limits.length;
  function take(l, i) { var k = l.indexOf(i); if (k >= 0) l.splice(k, 1); return k >= 0; }
  function love(i) { take(no, i); if (!take(yes, i)) yes.push(i); show(); }
  function drop(i) { take(yes, i); if (!take(no, i)) no.push(i); show(); }
  $('fl-add').addEventListener('change', function () { var i = typed(this); if (i >= 0) { this.value = ''; take(no, i); if (yes.indexOf(i) < 0) yes.push(i); show(); } }); $('fl-add').addEventListener('input', function () { if (byLabel[this.value.trim().toLowerCase()] !== undefined) this.dispatchEvent(new Event('change')); });
  function why(f, because) { // the loved film without which it would lose most, and otherwise the strongest opinion about it
    if (because.film >= 0 && because.adds > 0.2) return 'because of ' + name(because.film); var c = D.communities.filter(function (c) { return c.id === F.community[f.film]; })[0];
    return f.adds[5] > 0.35 ? 'loved by many these days' : f.adds[3] > 0.12 && c ? 'from ' + safe(c.name) : f.stars >= 4.2 ? 'you would rate it highly' : 'close to your position';
  }
  function pick() {
    said = F.ask(yes, no, limit() - 1, 10); var because = F.reasons(yes, no, said), s = D.segments[said.segment], any = yes.length + no.length;
    words.innerHTML = any ? 'The encoder turns ' + (yes.length ? 'your love for ' + joined(yes.slice(-3).map(function (i) { return '<strong>' + name(i) + '</strong>'; })) : 'what you don’t like') + ' into a position. It lies closest to the segment <strong>' + safe(s.name) + '</strong>' + (said.shares[said.segment] < 0.95 ? ', to which you belong by ' + percent(said.shares[said.segment]) + '. ' : '. ') + 'From this position the decoder foretells what you will love next, and ALS adds how many stars you would give it' + (limit() ? '. The most demanded films have to earn their place against a price.' : '.') : 'The model knows nothing about you yet, so it shows what most members would reach for. Click a film on the map, or type the title of one you love.';
    root.querySelector('.fl-chips').innerHTML = (yes.length || no.length ? yes.map(function (i) { return '<button type="button" data-yes="' + i + '" aria-label="Take ' + name(i) + ' away">' + name(i) + ' <span aria-hidden="true">×</span></button>'; }).join('') + no.map(function (i) { return '<button type="button" class="no" data-no="' + i + '" aria-label="' + name(i) + ' is not for you. Take this back">' + name(i) + ' <span aria-hidden="true">×</span></button>'; }).join('') + '<button type="button" class="clear" data-clear>Start again</button>' : '');
    root.querySelector('.fl-list').innerHTML = said.list.map(function (f, n) { return '<li><i>' + (n + 1) + '</i><span class="t"><b>' + name(f.film) + '</b> <small>' + why(f, because[n]) + '</small></span><span class="s">' + K.clamp(f.stars, 1, 5).toFixed(1) + '</span><button type="button" data-love="' + f.film + '" aria-label="I love ' + name(f.film) + '" title="I love it">♥</button><button type="button" data-drop="' + f.film + '" aria-label="' + name(f.film) + ' is not for me" title="Not for me">×</button></li>'; }).join('');
    var to = said.flat; if (!pos || K.calm) { pos = was = to; moved = 1; } else { was = now(); pos = to; moved = 0; requestAnimationFrame(glide); } room.soon();
  }
  root.querySelector('.fl-chips').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; if ('clear' in b.dataset) { yes = []; no = []; } else { take(yes, Number(b.dataset.yes)); take(no, Number(b.dataset.no)); } show(); });
  root.querySelector('.fl-list').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; if (b.dataset.love) love(Number(b.dataset.love)); else drop(Number(b.dataset.drop)); });
  var now = function () { var u = K.ease(moved); return [was[0] + (pos[0] - was[0]) * u, was[1] + (pos[1] - was[1]) * u]; }, last = 0;
  function glide(t) { moved = Math.min(1, moved + (last && t - last < 60 ? t - last : 16) / 700); last = t; room.draw(); if (moved < 1) requestAnimationFrame(glide); else last = 0; }

  // ---------- the segments as bells ----------
  var cs = root.querySelector('.dl-space canvas'), B = null, room = K.board(cs, function (ctx, W, H) {
    B = F.bells(W, H, 8); var mine = mode === 'pick'; F.draw(ctx, B, W, { strong: D.pi.map(function (_, k) { return mine ? (said ? said.shares[k] : 0) : k === seg ? 1 : 0; }), size: W < 420 ? 11.5 : 13.5 }); if (mine && pos) { var m = B.to(now()); K.dot(ctx, m[0], m[1], 8, C.ink, '#fff', 2.2); }
  });
  cs.addEventListener('click', function (ev) { if (mode !== 'seg' || !B) return; var p = K.at(cs, ev), best = 0, d = Infinity; B.at.forEach(function (c, k) { var e = Math.pow((p[0] - c[0]) / c[2], 2) + Math.pow((p[1] - c[1]) / c[3], 2); if (e < d) { d = e; best = k; } }); seg = best; $('fl-seg').value = best; show(); });

  // ---------- 2. the network ----------
  var FAIR = [1.5, 2, 2.5, 3, 4, 6, 10], fair = P.slider('fl-fair', function (k) { return FAIR[k].toFixed(1); }, later);
  function pairs(i) { var out = []; for (var j = 0; j < F.near; j++) { var k = i * F.near + j; if (F.M.pull.a[k] > 0) out.push({ film: F.partner[k], fair: Math.exp(F.M.pull.a[k]), lift: Math.exp(F.M.lift.a[k]), sure: F.M.conf.a[k] }); } return out.slice(0, 8); }
  $('fl-one').addEventListener('change', function () { var i = typed(this); if (i >= 0) one = i; this.value = label(one); show(); }); $('fl-one').addEventListener('focus', function () { this.select(); }); $('fl-one').addEventListener('input', function () { if (byLabel[this.value.trim().toLowerCase()] !== undefined) this.dispatchEvent(new Event('change')); });
  function net() {
    $('fl-one').value = label(one); var list = pairs(one), c = D.communities.filter(function (c) { return c.id === F.community[one]; })[0], best = list[0], count = 0; for (var i = 0; i < N; i++) if (F.community[i] === F.community[one]) count++;
    words.innerHTML = '<strong>' + name(one) + '</strong> is loved by ' + P.fmt(Math.round(F.loved[one] / 100)) + ',000 members. ' + (best ? 'Of them, ' + percent(best.sure) + ' also love <strong>' + name(best.film) + '</strong>. The usual lift of this pair is ' + best.lift.toFixed(1) + ', yet a member who loves a thousand films lifts every pair. Once this is taken out, the two are still loved together <strong>' + best.fair.toFixed(1) + ' times as often as chance would have it</strong>. ' : 'No other of the 800 films is loved together with it clearly more often than chance would have it. ') + (c ? 'It belongs to the community <strong>' + safe(c.name) + '</strong>.' : 'It belongs to no community.');
    root.querySelector('.fl-rules tbody').innerHTML = list.map(function (r) { return '<tr><td><button type="button" data-film="' + r.film + '">' + name(r.film) + '</button></td><td>' + percent(r.sure) + '</td><td>' + r.lift.toFixed(1) + '</td><td>' + r.fair.toFixed(1) + '</td></tr>'; }).join('') || '<tr><td colspan="4">No rule is strong enough</td></tr>';
  }
  root.querySelector('.fl-rules').addEventListener('click', function (e) { var b = e.target.closest('[data-film]'); if (b) { one = Number(b.dataset.film); show(); } });

  // ---------- 3. the segments ----------
  $('fl-seg').innerHTML = D.segments.map(function (s, k) { return '<option value="' + k + '">' + safe(s.name) + '</option>'; }).join(''); $('fl-seg').addEventListener('change', function () { seg = Number(this.value); show(); });
  function typical(k) { var out = []; for (var i = 0; i < N; i++) { var v = F.M.campaign.a[i * F.M.campaign.n + k]; if (v > 0.45) out.push([i, v]); } return out.sort(function (a, b) { return b[1] - a[1]; }).slice(0, 60); }
  function meet() {
    var s = D.segments[seg], mean = D.segments.reduce(function (a, b) { return a + b.share * b.active * b.quiet; }, 0) / D.segments.reduce(function (a, b) { return a + b.share * b.active; }, 0), mean1 = D.segments.reduce(function (a, b) { return a + b.share * b.pace; }, 0), facts = root.querySelectorAll('.dl-audit dd'), top = s.typical.slice(0, 6), big = top[0][1];
    words.innerHTML = '<strong>' + safe(s.name) + '</strong> holds ' + percent(s.share) + ' of the members, who rate ' + s.pace.toFixed(1) + ' films a month, against ' + mean1.toFixed(1) + ' over all segments. They give ' + s.stars.toFixed(1) + ' stars on average, and ' + percent(s.quiet, 1) + ' of the active ones went quiet, against ' + percent(mean, 1) + ' of all.';
    facts[0].innerHTML = '<b>' + percent(s.share) + '</b>'; facts[1].innerHTML = '<b>' + s.pace.toFixed(1) + '</b>'; facts[2].innerHTML = '<b>' + percent(s.quiet, 1) + '</b>'; root.querySelector('.fl-tone').style.background = F.TONE[seg % 8];
    root.querySelector('.fl-typical').innerHTML = top.map(function (t) { return '<div class="bar-row"><span>' + safe(t[0]) + '</span><div><i style="width:' + (78 * t[1] / big).toFixed(1) + '%;background:' + F.TONE[seg % 8] + '"></i><b>' + t[1].toFixed(1) + ' times</b></div></div>'; }).join(''); room.soon();
  }

  function choose(v) { mode = v; off(); ['pick', 'net', 'seg'].forEach(function (m) { all('.for-' + m).forEach(function (n) { n.hidden = !n.classList.contains('for-' + v); }); }); cs.style.cursor = v === 'seg' ? 'pointer' : ''; root.querySelector('.fl-where').textContent = v === 'seg' ? 'The eight segments' : 'Your position among the segments'; all('.kind button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.value === v ? 'true' : 'false'); }); show(); }
  P.segmented(root.querySelector('.kind'), choose);
  var wait = 0; function later() { cancelAnimationFrame(wait); wait = requestAnimationFrame(show); }
  function show() { (mode === 'pick' ? pick : mode === 'net' ? net : meet)(); board.soon(); root.dataset.ready = '1'; }
  P.fit(root, show);
})();
