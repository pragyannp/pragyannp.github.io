/* intro.js: how the first screen arrives, and the projects further down (at the end of this file). A "_" writes the heading and the text, the keys below them
   rise into place, and the picture comes in from the right. The whole page is there from the start
   and keeps its size; this only decides when each piece can be seen. It is chosen in the editor,
   in the opening section: data-words, data-seconds and data-enter. */
(function () {
  'use strict';
  var CALM = window.matchMedia('(prefers-reduced-motion: reduce)').matches, FRAMED = window.top !== window; // FRAMED: the editor's preview, where it plays only on request
  var way = performance.getEntriesByType && performance.getEntriesByType('navigation')[0], RETURN = !!way && way.type === 'back_forward';
  var WRITING = 2.5, WAIT = 0.45, BREATH = 0.1, STRIPS = 5; // seconds for the writing, the "_" alone before it, and between heading and text
  var after = function (ms, f) { return window.setTimeout(f, ms); };
  var ended = function (n, f) { n.addEventListener('animationend', function (e) { if (e.target === n) f(); }); after(4000, f); }; // or after 4 seconds, should the movement never have begun
  var soon = function (promise, ms) { return Promise.race([promise, new Promise(function (r) { after(ms, r); })]); };

  // Every run of text is cut in two: what is written already, and what is still to come. An equation comes in one piece.
  function cut(el) {
    var out = [], walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), found = [], n;
    while ((n = walk.nextNode())) if (n.data.trim()) found.push(n);
    found.forEach(function (t) {
      var maths = t.parentElement.closest('.katex');
      if (maths) { if (out.length && out[out.length - 1].whole === maths) return; maths.classList.add('to-come'); out.push({ whole: maths, text: ' ' }); return; }
      var rest = document.createElement('span'); rest.className = 'to-come'; rest.textContent = t.data; t.after(rest);
      out.push({ node: t, rest: rest, text: t.data }); t.data = '';
    });
    return out;
  }
  // When each letter comes, as a share of the whole: letters fast, a very short rest after a word, a little more after a comma or a full stop
  function beat(runs) {
    var at = [], sum = 0;
    runs.forEach(function (r) { for (var i = 0; i < r.text.length; i++) { var c = r.text[i]; at.push(sum); sum += c === ' ' ? 5 : /[,;:]/.test(c) ? 3 : /[.!?]/.test(c) ? 6 : 1; } });
    return at.map(function (x) { return x / sum; });
  }
  function put(run, k) {
    if (run.whole) { run.whole.classList.toggle('to-come', !k); return; }
    run.node.data = run.text.slice(0, k); if (k < run.text.length) run.rest.textContent = run.text.slice(k); else run.rest.remove();
  }

  function words(box) {
    var home = box.querySelector('.opening-words'), blocks = [].filter.call(home.children, function (n) { return n.matches('h1, h2, .prose'); });
    var keys = [].slice.call(home.querySelectorAll('.skills > li, .buttons > *')), over = false, frame = 0, eye = null, pen = document.createElement('i');
    pen.className = 'pen'; pen.setAttribute('aria-hidden', 'true');
    var all = Number(box.dataset.seconds) || WRITING, start = WAIT;
    var acts = blocks.map(function (el, i) { var runs = cut(el), take = all * (blocks.length < 2 ? 0.7 : i ? 0.52 : 0.48), a = { runs: runs, beat: beat(runs), from: start, take: take, done: 0 }; start += take + BREATH; return a; }).filter(function (a) { return a.runs.length; });
    keys.forEach(function (k, i) { k.classList.add('ghost'); k.style.setProperty('--i', i); });
    var stand = function (run) { (run.whole || run.node).after(pen); };
    var write = function (a, share) { // the letters of one block, up to this moment
      var k = a.done; while (k < a.beat.length && a.beat[k] <= share) k++;
      if (k === a.done && a.done) return; a.done = k;
      var left = k, last = a.runs[0];
      a.runs.forEach(function (r) { var n = Math.min(left, r.text.length); if (n !== r.now) { put(r, n); r.now = n; } if (n) last = r; left -= n; });
      stand(last);
    };
    var rise = function () { keys.forEach(function (k) { k.classList.add('up'); }); if (eye) eye.disconnect(); eye = null; ended(keys[keys.length - 1], tidy); };
    var tidy = function () { keys.forEach(function (k) { k.classList.remove('ghost', 'up'); k.style.removeProperty('--i'); if (!k.getAttribute('style')) k.removeAttribute('style'); if (!k.className) k.removeAttribute('class'); }); };
    // Below the edge of a phone's screen the keys wait until the visitor reaches them
    var call = function () { if (!keys.length) return; eye = new IntersectionObserver(function (seen) { if (seen.some(function (e) { return e.isIntersecting; })) rise(); }, { rootMargin: '0px 0px -6% 0px' }); keys.forEach(function (k) { eye.observe(k); }); };
    var end = function () { // everything written; at once when the visitor doesn't want to wait
      if (over) return; over = true; cancelAnimationFrame(frame); acts.forEach(function (a) { a.runs.forEach(function (r) { put(r, r.text.length); }); });
    };
    var hurry = function () { end(); pen.remove(); if (eye) eye.disconnect(); tidy(); };
    var clock = 0, last = 0, called = false, finish = acts.length ? acts[acts.length - 1].from + acts[acts.length - 1].take : 0;
    var tick = function (now) {
      clock += Math.min(0.05, last ? (now - last) / 1000 : 0); last = now; // a hidden tab stands still, it doesn't skip
      acts.forEach(function (a, i) { if (clock >= a.from || !i) write(a, clock < a.from ? -1 : (clock - a.from) / a.take); });
      if (!called && clock > finish - 0.5) { called = true; call(); }
      if (clock < finish) { frame = requestAnimationFrame(tick); return; }
      end(); pen.classList.add('rests'); ended(pen, function () { pen.remove(); });
    };
    if (acts.length) { stand(acts[0].runs[0]); pen.classList.add('waits'); after(WAIT * 1000, function () { pen.classList.remove('waits'); }); }
    box.addEventListener('click', hurry, { once: true }); box.addEventListener('focusin', hurry, { once: true });
    return { go: function () { frame = requestAnimationFrame(tick); }, stop: hurry };
  }

  // The picture as a folding screen: each strip comes out from behind the one to its right, until the picture has its full size
  function unfold(art, img) {
    var r = art.getBoundingClientRect(), x = [], i, screen = document.createElement('div'), into = screen, pics = [];
    for (i = 0; i <= STRIPS; i++) x.push(i === STRIPS ? Math.ceil(r.width) : Math.round(i * r.width / STRIPS));
    screen.className = 'folds'; screen.setAttribute('aria-hidden', 'true');
    for (i = STRIPS - 1; i >= 0; i--) {
      var strip = document.createElement('div'), face = document.createElement('div'), pic = img.cloneNode(), w = x[i + 1] - x[i];
      strip.className = 'fold'; strip.style.cssText = 'width:' + w + 'px;left:' + (into === screen ? x[i] : -w) + 'px;--i:' + (STRIPS - 1 - i);
      pic.alt = ''; pic.removeAttribute('fetchpriority'); pic.style.width = r.width + 'px'; pic.style.height = r.height + 'px'; pic.style.left = -x[i] + 'px'; pics.push(pic);
      face.className = 'face'; face.append(pic); strip.append(face); into.append(strip); into = strip;
    }
    return { screen: screen, last: into, ready: function () { return Promise.all(pics.map(function (p) { return p.decode(); })); } };
  }
  function picture(box) {
    var art = box.querySelector('.opening-art'), img = art && art.querySelector('img'), over = false, fold = null; if (!img) return null;
    var end = function () { if (over) return; over = true; if (fold) fold.screen.remove(); art.classList.remove('hidden', 'slides'); window.removeEventListener('resize', end); };
    art.classList.add('hidden'); window.addEventListener('resize', end);
    return { stop: end, go: function () {
      img.decode().then(function () {
        if (over) return null;
        if (box.dataset.enter === 'slide') { art.classList.add('slides'); art.classList.remove('hidden'); ended(img, end); return null; }
        fold = unfold(art, img);
        return fold.ready().then(function () { if (over) return; art.append(fold.screen); ended(fold.last, end); });
      }).catch(end); // a picture that can't be shown leaves its description
    } };
  }

  document.querySelectorAll('.opening[data-words], .opening[data-enter]').forEach(function (box) {
    var now = []; var play = function () {
      now.forEach(function (x) { x.stop(); }); now = [box.dataset.words ? words(box) : null, box.dataset.enter ? picture(box) : null].filter(Boolean);
      box.classList.add('ready'); if (now.length) soon(document.fonts.ready, 900).then(function () { now.forEach(function (x) { x.go(); }); });
    };
    box.addEventListener('enter', play);
    // On a very slow connection the words have shown themselves already (intro.css). They are not taken away again.
    var shown = [].some.call(box.querySelectorAll('.opening-words > *, .opening-art'), function (n) { return n.getAnimations && n.getAnimations().some(function (a) { return a.animationName === 'there' && a.playState === 'finished'; }); });
    if (shown || CALM || FRAMED || RETURN || box.getBoundingClientRect().bottom < 60) box.classList.add('ready'); else play();
  });

  // The projects: each card waits a little below its place and rises softly, once, when the visitor reaches it.
  // Cards that come into view together follow one another, from left to right. A card brings its picture with it.
  var STEP = 0.13, RISE = 1.3; // seconds between two cards, and for the rise of one (intro.css)
  function softly(wall) {
    var cards = [].filter.call(wall.querySelectorAll('.work'), function (n) { return n.getBoundingClientRect().top > window.innerHeight * 0.92 || FRAMED; }), next = 0, line = Promise.resolve(), eye;
    var done = function (n) { eye.unobserve(n); n.classList.remove('faint', 'come'); n.style.removeProperty('--wait'); if (!n.getAttribute('style')) n.removeAttribute('style'); };
    var come = function (n) {
      eye.unobserve(n); var img = n.querySelector('img'), go = function () {
        if (!n.classList.contains('faint') || n.classList.contains('come')) return;
        var now = performance.now() / 1000; next = Math.max(now, next + STEP); n.style.setProperty('--wait', (next - now).toFixed(2) + 's'); n.classList.add('come'); after((next - now + RISE) * 1000 + 120, function () { done(n); });
      };
      line = Promise.all([line, soon(img ? img.decode().catch(function () { /* its place stays empty, as before */ }) : Promise.resolve(), 900)]).then(go);
    };
    eye = new IntersectionObserver(function (seen) {
      seen.filter(function (e) { return e.isIntersecting; }).sort(function (a, b) { var x = a.boundingClientRect, y = b.boundingClientRect; return Math.abs(x.top - y.top) > 60 ? x.top - y.top : x.left - y.left; }).forEach(function (e) { come(e.target); });
    }, { rootMargin: '0px 0px -8% 0px' });
    cards.forEach(function (n) { n.classList.add('faint'); eye.observe(n); });
    wall.addEventListener('focusin', function (e) { var n = e.target.closest('.faint'); if (n) done(n); });
  }
  document.querySelectorAll('.wall[data-enter]').forEach(function (wall) {
    wall.addEventListener('enter', function () { if (wall.dataset.enter) softly(wall); });
    if (!CALM && !FRAMED && !RETURN && window.IntersectionObserver) softly(wall);
  });
})();
