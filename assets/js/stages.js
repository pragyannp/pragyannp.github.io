/* stages.js: the stages of a project, one at a time.
   They slide to the left by themselves, each after its own number of seconds and whatever the visitor does; only Pause stops them.
   The circle, the names and the dots follow, and each can be clicked.
   A drawing is played once when its stage arrives, and is finished before it leaves. It moves only the lines that are already in the page (engine/minis.js),
   never the words, and always ends as the picture that was sent. */
(function () {
  'use strict';
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var part = function (t, a, b) { t = (t - a) / (b - a); return t < 0 ? 0 : t > 1 ? 1 : t; }, ease = function (t) { return t * t * (3 - 2 * t); }, mix = function (a, b, t) { return a + (b - a) * t; };
  var list = function (n, q) { return [].slice.call(n.querySelectorAll(q)); };
  var put = function (n, name, v) { if (v === null) n.removeAttribute(name); else if (n.getAttribute(name) !== String(v)) n.setAttribute(name, v); };
  var read = function (n) { return n.getAttribute('d').slice(1).split('L').map(function (p) { return p.split(' ').map(Number); }); };
  var write = function (p) { return 'M' + p.map(function (q) { return q[0].toFixed(1) + ' ' + q[1].toFixed(1); }).join('L'); };

  // Thin lines arrive one by one, the first ones slowly, and the bold line is always the average of those that are there
  function crowd(svg, also) {
    var thin = list(svg, '.strand'), bold = svg.querySelector('.avg'), P = thin.map(read), full = Number(thin[0].getAttribute('opacity')), n = thin.length, T = 6.4;
    var due = thin.map(function (_, i) { return i ? T * Math.pow(i / (n - 1), 0.6) : -1; });
    return { len: T + 0.8, at: function (t) {
      var w = due.map(function (d, i) { var v = ease(part(t, d, d + 0.6)); put(thin[i], 'opacity', (v * full).toFixed(3)); return v; }), all = w.reduce(function (a, b) { return a + b; }, 0);
      var mean = P[0].map(function (q, k) { var y = 0; for (var i = 0; i < n; i++) if (w[i]) y += w[i] * P[i][k][1]; return [q[0], y / all]; });
      put(bold, 'd', write(mean)); if (also) also(mean);
    } };
  }

  var FILMS = {
    // One red line tries every road through the tree and stays on the best
    tree: function (svg) {
      var road = list(svg, '.road'), fork = 0.53, legs = [[4, 0, 1, 0.95], [4, 1, 0, 0.5], [3, 0, 1, 0.95], [3, 1, fork, 0.4], [2, fork, 1, 0.6], [2, 1, 0, 0.5], [1, 0, 1, 0.95], [1, 1, fork, 0.4], [0, fork, 1, 0.8]], rest = 0.22;
      return { len: legs.reduce(function (s, l) { return s + l[3] + rest; }, 0), at: function (t) {
        var i = 0; while (i < legs.length - 1 && t > legs[i][3] + rest) { t -= legs[i][3] + rest; i++; }
        var l = legs[i]; road.forEach(function (r, k) { put(r, 'visibility', k === l[0] ? null : 'hidden'); }); put(road[l[0]], 'stroke-dasharray', mix(l[1], l[2], ease(part(t, 0, l[3]))).toFixed(4) + ' 2');
      } };
    },
    choice: function (svg) { return crowd(svg); },
    // Taste first, dot by dot, because it is the problem; then the cost that solves it; then the effect
    dag: function (svg) {
      var a = list(svg, '.arrow').map(function (n) { var p = read(n), dots = n.hasAttribute('stroke-dasharray'); return { n: n, p: p, dots: dots && Math.ceil((Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]) - 1) / 10), head: n.getAttribute('marker-end') }; });
      var plan = [], t0 = 0.3; [a[2], a[3], a[0], a[1]].forEach(function (x) { var s = x.dots ? x.dots * 0.2 + 0.2 : 0.9; plan.push([x, t0, t0 + s]); t0 += s + 0.35; });
      return { len: t0 + 0.1, at: function (t) { plan.forEach(function (l) {
        var x = l[0], u = part(t, l[1], l[2]); put(x.n, 'visibility', u ? null : 'hidden');
        if (!x.dots) { u = ease(u); put(x.n, 'd', write([x.p[0], [mix(x.p[0][0], x.p[1][0], u), mix(x.p[0][1], x.p[1][1], u)]])); return; }
        var k = Math.floor(u * (x.dots + 1)); put(x.n, 'stroke-dasharray', '4 6 '.repeat(Math.min(k, x.dots)) + '0 999'); put(x.n, 'marker-end', k > x.dots ? x.head : 'none');
      }); } };
    },
    // The curve swings around the points until it fits, while its band narrows. Then more and more simulations fill ever finer bars.
    fit: function (box) {
      var curve = box.querySelector('.curve'), band = box.querySelector('.band'), bars = list(box, '.bars'), FLOOR = 122, HIGH = 94, BINS = [4, 8, 12, 16, 24, 32, 48]; // as drawn in minis.js
      var P = read(curve).map(function (q) { var p = (FLOOR - q[1]) / HIGH; return [q[0], Math.log(p / (1 - p))]; });
      var a = 41, u = function () { a = a * 48271 % 2147483647; return a / 2147483647; }, draws = []; while (draws.length < 3000) draws.push(0.5 + 0.15 * Math.sqrt(-2 * Math.log(u())) * Math.cos(6.2832 * u()));
      return { len: 8.6, at: function (t) {
        var fade = Math.exp(-1.15 * t), tilt = 1 - 0.95 * fade * Math.cos(3.4 * t), push = 1.25 * fade * Math.sin(3.4 * t + 0.9), z = 0.38 + 0.8 * fade;
        var line = function (more) { return P.map(function (q) { return [q[0], FLOOR - HIGH / (1 + Math.exp(-(q[1] * tilt + push + more)))]; }); };
        put(curve, 'd', write(line(0))); put(band, 'd', write(line(z).concat(line(-z).reverse())) + 'Z');
        var v = part(t, 2.4, 8), n = BINS[Math.min(BINS.length - 1, Math.floor(v * BINS.length))], many = v ? Math.round(14 * Math.pow(draws.length / 14, v)) : 0, h = new Array(n).fill(0), w = 246 / n, sure = ease(part(v, 0.86, 1)), d = ['', ''];
        for (var i = 0; i < many; i++) { var b = Math.floor(draws[i] * n); if (b >= 0 && b < n) h[b]++; }
        if (many) h.forEach(function (c, k) { var y = Math.min(98, mix(c / many * n * 0.376 * 86, 86 * Math.exp(-0.5 * Math.pow(((k + 0.5) / n - 0.5) / 0.15, 2)), sure)); if (y > 0.2) d[k < n / 4 ? 0 : 1] += 'M' + (8 + k * w).toFixed(1) + ' ' + FLOOR + 'v-' + y.toFixed(1) + 'h' + (w - 0.8).toFixed(1) + 'V' + FLOOR + 'z'; });
        bars.forEach(function (n, k) { put(n, 'd', d[k] || 'M0 0'); });
      } };
    },
    // The same as the choices, with the lowest point of the average marked
    loss: function (svg) {
      var low = svg.querySelector('.low'), drop = svg.querySelector('.drop');
      return crowd(svg, function (m) {
        var k = 1; m.forEach(function (q, i) { if (i && i < m.length - 1 && q[1] > m[k][1]) k = i; });
        var a = m[k - 1][1], b = m[k][1], c = m[k + 1][1], s = (a - c) / (2 * (a - 2 * b + c) || 1), x = (m[k][0] + s * (m[k + 1][0] - m[k][0])).toFixed(1), y = b.toFixed(1);
        put(low, 'cx', x); put(low, 'cy', y); put(drop, 'd', 'M' + x + ' ' + y + 'V242');
      });
    }
  };
  var MOVED = ['d', 'opacity', 'visibility', 'stroke-dasharray', 'marker-end', 'cx', 'cy'];

  list(document, '.show').forEach(function (show) {
    var box = show.querySelector('.stages'), button = show.querySelector('.redo'), now = 0, on = !calm, secs = 8, spent = 0, rest = 0, seen = false, from = null, film = null, loop = 0, steps = 0, last = 0, drawn = 0, arc = null, told = '';

    // ---------- the drawing ----------
    var finish = function () { if (film) film.was.forEach(function (w) { MOVED.forEach(function (a, i) { put(w[0], a, w[1][i]); }); }); film = null; };
    var play = function (stage, wait) {
      finish(); var node = stage.querySelector('[data-play]'), make = node && FILMS[node.dataset.play]; if (calm || !make) return;
      var was = list(node, 'path, circle').map(function (n) { return [n, MOVED.map(function (a) { return n.getAttribute(a); })]; });
      try { film = make(node); film.was = was; film.t = -wait; film.rate = on ? Math.max(1, film.len / Math.max(1, secs - wait - 1.2)) : 1; film.at(0); } catch (e) { film = { was: was }; finish(); } // a drawing this file doesn't know stays still
    };

    // ---------- the stages ----------
    var mark = function () {
      list(show, '[data-to]').forEach(function (n) { var me = Number(n.dataset.to) === now; n.classList.toggle('on', me); if (n.closest('ol, .nums')) put(n, 'aria-current', me ? 'step' : null); });
      list(show, '.arc.run').forEach(function (n, i) { n.style.strokeDashoffset = ''; if (i === now) arc = n; });
    };
    var tall = function () { var s = box.querySelector('.stage.on'); if (s) box.style.setProperty('--tall', s.offsetHeight + 'px'); };
    // way: 1 to the left, -1 to the right, 0 without moving
    var turn = function (i, way) {
      var all = list(box, '.stage'), out = box.querySelector('.stage.on'), into = all[(i + all.length) % all.length]; if (!into) return;
      now = all.indexOf(into); secs = Number(into.dataset.seconds) || 8; spent = 0; from = null; mark();
      if (into !== out) {
        list(box, '.stage').forEach(function (s) { if (s.getAnimations) s.getAnimations().forEach(function (a) { a.cancel(); }); s.classList.remove('off', 'on'); }); into.classList.add('on'); tall();
        if (way && !calm && into.animate && out) {
          var how = { duration: 850, easing: 'cubic-bezier(.65, 0, .2, 1)' }; out.classList.add('off');
          out.animate([{ transform: 'none' }, { transform: 'translateX(' + -way * 104 + '%)' }], how).onfinish = function () { out.classList.remove('off'); };
          into.animate([{ transform: 'translateX(' + way * 104 + '%)' }, { transform: 'none' }], how);
        }
        try { history.replaceState(Object.assign({}, history.state, { stage: now }), ''); } catch (e) { /* not allowed here */ } // the way back leads to this stage
      }
      play(into, way ? 0.75 : 0.3); hurry();
    };
    var choose = function (i, way) { // by hand
      rest = 0; turn(i, way || (i < now ? -1 : 1));
      var top = box.getBoundingClientRect().top; if (top < -0.3 * window.innerHeight || top > 0.75 * window.innerHeight) window.scrollBy({ top: top - 16, behavior: calm ? 'auto' : 'smooth' });
    };

    // ---------- the clock: it runs while the stage is in sight, whatever the visitor does ----------
    var tick = function (t) {
      loop = 0; var dt = Math.min(0.25, Math.max(0, t - last) / 1000); last = t;
      if (film) { film.t += film.t < 0 ? dt : dt * film.rate; if (film.t >= film.len) finish(); else if (film.t > 0 && t - drawn > 12) { drawn = t; film.at(film.t); } } // a fast screen need not draw every time
      if (on && performance.now() >= rest) { spent += dt / secs; if (spent >= 1) turn(now + 1, 1); else if (arc) arc.style.strokeDashoffset = (1 - spent).toFixed(2); }
      wake();
    };
    var hurry = function () { loop = 0; wake(); }; // a step that was already planned no longer counts
    var wake = function () {
      var say = [on, seen].join(); // only a change is written into the page
      if (say !== told) { told = say; show.classList.toggle('going', on && seen); put(box, 'aria-live', on ? 'off' : 'polite'); }
      if (loop || !seen || !(film || on)) return;
      var me = loop = ++steps, step = function (t) { if (me === loop) tick(t); };
      if (film) requestAnimationFrame(step); else setTimeout(function () { requestAnimationFrame(step); }, 90); // unhurried when only the clock runs
    };

    show.addEventListener('click', function (e) {
      var n = e.target.closest('[data-to]');
      if (e.target.closest('.redo')) { on = !on; button.textContent = on ? 'Pause' : 'Play'; if (on) { rest = spent = 0; play(box.querySelector('.stage.on'), 0); } else finish(); hurry(); }
      else if (n && !e.ctrlKey && !e.metaKey && !e.shiftKey) { e.preventDefault(); choose(Number(n.dataset.to)); }
    });
    show.querySelector('.nums').addEventListener('keydown', function (e) { var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return; e.preventDefault(); choose(now + d, d); var b = show.querySelector('.nums .on'); if (b) b.focus(); });
    // a finger that sweeps sideways turns the stage, unless it moves a wide equation
    box.addEventListener('touchstart', function (e) { var q = e.target.closest('.eq'); from = e.touches.length === 1 && !(q && q.scrollWidth > q.clientWidth + 2) ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, { passive: true });
    box.addEventListener('touchend', function (e) { if (!from) return; var x = e.changedTouches[0].clientX - from[0], y = e.changedTouches[0].clientY - from[1]; from = null; if (Math.abs(x) > 48 && Math.abs(x) > 1.6 * Math.abs(y)) choose(now + (x < 0 ? 1 : -1), x < 0 ? 1 : -1); }, { passive: true });
    show.addEventListener('hold', function (e) { rest = performance.now() + e.detail * 1000; wake(); }); // asked for by the editor while a stage is being written
    window.addEventListener('beforeprint', finish);
    if (window.ResizeObserver) { var size = new ResizeObserver(tall); list(box, '.stage').forEach(function (s) { size.observe(s); }); }

    button.hidden = false; button.textContent = on ? 'Pause' : 'Play';
    var hash = function () { var s = /^#stage-\d+$/.test(location.hash) && box.querySelector(location.hash); return s ? list(box, '.stage').indexOf(s) : -1; };
    window.addEventListener('hashchange', function () { if (hash() >= 0) choose(hash()); });
    turn(hash() >= 0 ? hash() : (history.state && history.state.stage) || 0, 0);
    // In sight means: some of the stage is between a fifth and seven tenths of the way down the screen. The browser says when, so until then nothing runs at all.
    // On a phone the stages differ in height, so there it stops once the next section fills more than a third of the screen, which would jump
    var phone = window.matchMedia('(max-width: 680px)'), eye = null, watch = function () {
      if (eye) eye.disconnect();
      eye = new IntersectionObserver(function (all) { seen = all[all.length - 1].isIntersecting; wake(); }, { rootMargin: (phone.matches ? -65 : -20) + '% 0px -30% 0px' }); eye.observe(box);
    };
    if (window.IntersectionObserver) { watch(); if (phone.addEventListener) phone.addEventListener('change', watch); } else { seen = true; wake(); }
  });
})();
