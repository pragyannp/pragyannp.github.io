/* site.js: the menu with the drawers of the lab and the projects, the project filters, the ring that follows the stages, the way back, and the CV button */
(function () {
  'use strict';
  var bar = function () { document.documentElement.style.setProperty('--bar', (window.innerWidth - document.documentElement.clientWidth) + 'px'); };
  bar(); window.addEventListener('resize', bar);

  // The way back. The browser keeps the place on every page a visitor leaves; this offers it on the page
  // itself, and keeps the chosen filter too. "here" travels with each step in the browser's history.
  var here = null, KEY = 'last-page', framed = window.top !== window;
  var keep = function () { try { history.replaceState(Object.assign({}, history.state, { trail: here }), ''); } catch (e) { /* not allowed here */ } };
  var remember = function (more) { if (!here) return; Object.assign(here, more); keep(); };
  var samePage = function (a, b) { return a.split('#')[0] === b.split('#')[0]; };
  var goBack = function (e) {
    if (e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || !here || !here.from) return;
    e.preventDefault(); history.go(here.from.step - here.step);
  };
  if (!framed) (function () {
    try {
      var last = JSON.parse(sessionStorage.getItem(KEY) || 'null'), old = history.state && history.state.trail, ref = document.referrer;
      if (old) here = old;
      else {
        var came = last && ref && new URL(ref).origin === location.origin && samePage(new URL(ref).pathname, last.url);
        var from = came && !samePage(last.url, location.pathname) ? { step: last.step, url: last.url, name: last.name } : came ? last.from : null;
        here = { step: last ? last.step + 1 : 0, from: from }; keep();
      }
      var leave = function () { sessionStorage.setItem(KEY, JSON.stringify({ step: here.step, url: location.pathname, name: location.pathname === '/' ? 'Home' : document.title.split(' | ')[0], from: here.from })); };
      leave(); window.addEventListener('pagehide', leave); window.addEventListener('pageshow', leave);
      // A jump inside the page is a step of its own
      window.addEventListener('popstate', function (e) { if (e.state && e.state.trail) here = e.state.trail; else { here = { step: here.step + 1, from: here.from, topic: here.topic }; keep(); } leave(); });
    } catch (e) { here = null; } // storage is switched off in this browser
  })();
  if (here && here.from) {
    var back = document.createElement('a'); back.className = 'way-back'; back.href = here.from.url; back.title = 'Return to the place you left';
    back.innerHTML = '<svg viewBox="0 0 16 12" aria-hidden="true"><path d="M15 6H2M7 1 2 6l5 5"/></svg><span></span>'; back.lastChild.textContent = 'Back to ' + here.from.name.replace(/^The /, 'the ');
    back.addEventListener('click', goBack); document.querySelector('.top').after(back);
    // "Lab / Networks" above a heading leads to where the visitor was in the lab, not to its top
    document.querySelectorAll('.crumb a').forEach(function (a) { if (samePage(a.pathname, here.from.url)) a.addEventListener('click', goBack); });
    var was = window.scrollY, hide = function () { var y = window.scrollY; if (Math.abs(y - was) < 6) return; back.classList.toggle('away', y > was && y > 240 && y + window.innerHeight < document.documentElement.scrollHeight - 500); was = y; };
    window.addEventListener('scroll', hide, { passive: true }); back.addEventListener('focus', function () { back.classList.remove('away'); });
  }

  // The CV button has three places on the home page, and it is one and the same button that glides between them: beside the
  // picture at the top, at the bottom of the window in the middle while a visitor reads, and beside the last lines at the very end
  var cv = document.querySelector('.get-cv'), dog = document.querySelector('.dog');
  if (cv) (function () {
    var media = function (q) { return window.matchMedia(q); }, calm = media('(prefers-reduced-motion: reduce)'), narrow = media('(max-width: 680px)'), stacked = media('(max-width: 820px)');
    var end = cv.parentNode, words = document.querySelector('main > .part-opening:first-child .opening-words'), dots = [].slice.call(document.querySelectorAll('.show .nums button')), start = null, at = '', was = window.scrollY, reading = false;
    if (words) {
      var row = words.querySelector('.buttons'); if (!row) { row = document.createElement('p'); row.className = 'buttons'; words.append(row); }
      start = document.createElement('span'); start.className = 'cv-start'; row.append(start);
    }
    var move = function (frames, ms) { if (cv.animate && !calm.matches) cv.animate(frames, { duration: ms, easing: 'cubic-bezier(.3, 0, .2, 1)' }); };
    // Both places stay open while the button is away, so nothing on the page moves
    var room = function () { var r = cv.getBoundingClientRect(); [start, end].forEach(function (p) { if (p) { p.style.width = r.width + 'px'; p.style.height = r.height + 'px'; } }); };
    // The dots of the stages stand in the middle too. While they are down there, the button floats beside them. This says how far
    // from the middle, or -1 where there is no room for both
    var beside = function (width, height) {
      var half = cv.offsetWidth / 2 + 12, top = height - (narrow.matches ? 132 : 80), far = 0, hit = false;
      dots.forEach(function (n) {
        var r = n.getBoundingClientRect(); if (!r.width || r.bottom < top || r.top > height) return;
        if (r.right > width / 2 - half && r.left < width / 2 + half) hit = true; far = Math.max(far, r.right);
      });
      if (!hit) return 0; var by = far + 28 + cv.offsetWidth / 2 - width / 2; return width / 2 + by + cv.offsetWidth / 2 > width - 20 - (dog ? dog.offsetWidth : 0) ? -1 : by;
    };
    var look = function () {
      var y = window.scrollY, width = document.documentElement.clientWidth, height = document.documentElement.clientHeight, by = 0, to = 'middle';
      if (Math.abs(y - was) >= 6) { reading = narrow.matches && y > was && y > 240; was = y; } // on a phone it covers words, so it steps aside while a visitor reads on, like the way back
      if (end.getBoundingClientRect().bottom <= height - 6) to = 'end';
      // Beside the picture it leaves with the first turn of the wheel. Below the picture, on a phone, it waits there until the visitor has passed it
      else if (start && (y <= 40 || (stacked.matches && start.getBoundingClientRect().bottom > 0))) to = 'start';
      else { by = beside(width, height); if (by < 0) to = 'gone'; else if (by) to = 'beside ' + Math.round(by); }
      var floats = to !== 'start' && to !== 'end', hide = floats && (to === 'gone' || reading);
      if (to === at) { cv.classList.toggle('away', hide); return; }
      var from = cv.getBoundingClientRect(), unseen = !at || cv.classList.contains('away') || from.bottom < 0 || (at === 'start' && start.matches('.ghost:not(.up)')), had = document.activeElement === cv; at = to;
      if (cv.getAnimations) cv.getAnimations().forEach(function (a) { a.cancel(); });
      var place = to === 'start' ? start : end; if (cv.parentNode !== place) { place.append(cv); if (had) cv.focus({ preventScroll: true }); }
      cv.style.left = floats && by > 0 ? 2 * by + 'px' : ''; cv.classList.toggle('floats', floats); cv.classList.toggle('away', hide); if (hide) return;
      if (unseen) { if (floats) move([{ opacity: 0 }, { opacity: 1 }], 600); return; }
      var now = cv.getBoundingClientRect(), dx = from.left - now.left, dy = Math.min(from.top, window.innerHeight) - now.top;
      move([{ transform: 'translate(' + dx + 'px,' + dy + 'px)' }, { transform: 'none' }], Math.max(420, Math.min(700, Math.hypot(dx, dy) * 0.75)));
    };
    room(); look(); window.addEventListener('scroll', look, { passive: true }); ['resize', 'load'].forEach(function (n) { window.addEventListener(n, function () { room(); look(); }); });
    cv.addEventListener('focus', function () { cv.classList.remove('away'); });
  })();

  var menu = document.querySelector('.menu'), nav = document.getElementById('menu');
  if (menu) menu.addEventListener('click', function () { menu.setAttribute('aria-expanded', String(nav.classList.toggle('open'))); });

  // The drawers of the lab and the projects open when a mouse rests on them; the small arrow opens them for fingers and keyboards. Only one is open at a time
  var drawers = [];
  document.querySelectorAll('.has-sub').forEach(function (sub) {
    var arrow = sub.querySelector('.sub');
    var set = function (on) { if (on) drawers.forEach(function (d) { if (d !== set) d(false); }); sub.classList.toggle('open', on); arrow.setAttribute('aria-expanded', String(on)); };
    drawers.push(set);
    arrow.addEventListener('click', function () { set(!sub.classList.contains('open')); });
    document.addEventListener('keydown', function (e) { if (e.key !== 'Escape') return; if (sub.classList.contains('open')) arrow.focus(); set(false); sub.classList.remove('over'); });
    // Asking the pointer itself, because some computers wrongly report that they can't hover
    sub.addEventListener('pointerenter', function (e) { if (e.pointerType !== 'mouse') return; if (window.innerWidth > 820) drawers.forEach(function (d) { if (d !== set) d(false); }); sub.classList.add('over'); });
    sub.addEventListener('pointerleave', function () { sub.classList.remove('over'); });
    sub.addEventListener('click', function (e) { if (e.target.closest('.mega a')) { set(false); sub.classList.remove('over'); } });
    document.addEventListener('click', function (e) { if (!sub.contains(e.target) && window.innerWidth > 820) set(false); });
    sub.addEventListener('focusout', function (e) { if (e.relatedTarget && !sub.contains(e.relatedTarget) && window.innerWidth > 820) set(false); });
  });

  document.querySelectorAll('.filters').forEach(function (group) {
    var wall = group.parentNode.querySelector('.wall'), none = group.parentNode.querySelector('.nobody'), lanes = [].slice.call(wall.querySelectorAll('.lane')), cards = [].slice.call(wall.querySelectorAll('.work')), home = cards.map(function (w) { return w.parentNode; });
    // A card is only taken out of the page when it has to go elsewhere, because a film stops when it is moved
    var put = function (lane, list) { list.forEach(function (w, i) { if (lane.children[i] !== w) lane.insertBefore(w, lane.children[i] || null); }); };
    var choose = function (key) {
      var b = [].filter.call(group.querySelectorAll('button'), function (x) { return x.dataset.group === key; })[0]; if (!b) return false;
      group.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      var mine = cards.filter(function (w) { return !key || w.dataset.groups.split(' ').indexOf(key) >= 0; });
      cards.forEach(function (w) { w.hidden = mine.indexOf(w) < 0; }); if (none) none.hidden = mine.length > 0;
      if (!key) lanes.forEach(function (l) { put(l, cards.filter(function (w, i) { return home[i] === l; })); });
      else { // the chosen ones are dealt out again, each to the shortest column, so that no column stays empty
        var tall = lanes.map(function () { return 0; }), hands = lanes.map(function () { return []; }), size = new Map(mine.map(function (w) { return [w, w.offsetHeight]; }));
        mine.sort(function (a, b) { return a.style.getPropertyValue('--n') - b.style.getPropertyValue('--n'); }).forEach(function (w) { var i = tall.indexOf(Math.min.apply(null, tall)); hands[i].push(w); tall[i] += size.get(w) || 1; });
        lanes.forEach(function (l, i) { put(l, hands[i]); });
      }
      return true;
    };
    group.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b && choose(b.dataset.group)) remember({ topic: b.dataset.group }); });
    // The menu leads to /projects/#hackathons. Whoever comes back finds the heading chosen last
    var asked = function () { var key = ''; try { key = decodeURIComponent(location.hash.slice(1)); } catch (e) { /* not an address of ours */ } return key && choose(key) ? key : null; };
    if (here && here.topic !== undefined) choose(here.topic); else { var first = asked(); if (first !== null) remember({ topic: first }); }
    window.addEventListener('hashchange', function () { var key = asked(); if (key !== null) remember({ topic: key }); else if (!location.hash) choose((here && here.topic) || ''); });
    document.addEventListener('click', function (e) { var a = e.target.closest('a[href*="#"]'); if (a && samePage(a.pathname, location.pathname) && a.hash === location.hash) { var key = asked(); if (key !== null) remember({ topic: key }); } }); // the same heading a second time
  });

  // A link to a folded experience opens it
  var unfold = function () {
    var n = null; try { n = location.hash.length > 1 && document.getElementById(decodeURIComponent(location.hash.slice(1))); } catch (e) { /* not an address of ours */ } if (!n) return;
    var any = false; for (var d = n.closest('details'); d; d = d.parentElement && d.parentElement.closest('details')) if (!d.open) { d.open = true; any = true; } if (any) n.scrollIntoView();
  };
  unfold(); window.addEventListener('hashchange', unfold);
  document.addEventListener('click', function (e) { var a = e.target.closest('a[href^="#c-"]'); if (a && a.getAttribute('href') === location.hash) unfold(); }); // the same link a second time

  // What I'm built on: choosing a skill lights up its thread
  document.querySelectorAll('.layers-box').forEach(function (box) {
    var say = box.parentNode.querySelector('.layers-say'), calm = say.textContent, held = null;
    var light = function (b) { box.querySelectorAll('[data-skill]').forEach(function (n) { n.classList.toggle('lit', !!b && n.dataset.skill === b.dataset.skill); }); box.classList.toggle('chosen', !!b); say.textContent = b ? b.dataset.say : calm; };
    var of = function (e) { var n = e.target.closest('[data-skill]'); return n && box.querySelector('button[data-skill="' + n.dataset.skill + '"]'); };
    box.addEventListener('pointerover', function (e) { if (e.pointerType === 'mouse') light(of(e) || held); }); box.addEventListener('pointerleave', function () { light(held); });
    box.addEventListener('click', function (e) { var b = of(e); if (!b) return; held = held === b ? null : b; box.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === held)); }); light(held); });
  });

  // Equations wider than the screen fade at the edge until they are scrolled to the end
  var eqs = [].slice.call(document.querySelectorAll('.eq'));
  var edge = function (e) { e.classList.toggle('more-right', e.scrollWidth - e.clientWidth - e.scrollLeft > 6); };
  eqs.forEach(function (e) { e.addEventListener('scroll', function () { edge(e); }, { passive: true }); });
  var edges = function () { eqs.forEach(edge); };
  edges(); window.addEventListener('load', edges); window.addEventListener('resize', edges);

  var stages = document.querySelectorAll('.stage');
  if (stages.length && window.IntersectionObserver) {
    var show = function (i) { document.querySelectorAll('.ring [data-i]').forEach(function (n) { n.classList.toggle('on', n.dataset.i === i); }); };
    show('0');
    var seen = new IntersectionObserver(function (all) { all.forEach(function (e) { if (e.isIntersecting) show(e.target.dataset.i); }); }, { rootMargin: '-35% 0px -55% 0px' });
    stages.forEach(function (s) { seen.observe(s); });
  }

  // A drawing on the picture of a project's card: it plays once when most of the picture is in view, and again when a mouse rests on it
  document.querySelectorAll('[data-card]').forEach(function (n) {
    if (!window.IntersectionObserver || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var home = n.closest('.work'), busy = false, play = function () { if (busy) return; busy = true; n.classList.remove('waits', 'plays'); void n.getBoundingClientRect(); n.classList.add('plays'); setTimeout(function () { busy = false; n.classList.remove('plays'); }, 8800); };
    n.classList.add('waits'); var eye = new IntersectionObserver(function (seen) { if (!seen.some(function (e) { return e.isIntersecting; })) return; eye.disconnect(); setTimeout(play, home.classList.contains('faint') ? 1100 : 500); }, { threshold: 0.55 }); eye.observe(n);
    home.addEventListener('mouseenter', function () { if (!n.classList.contains('waits')) play(); });
  });

  // An old film in place of a project's picture: it runs while it is in view, until the visitor stops it. Who asked for less movement or less data sees one picture of it first
  document.querySelectorAll('[data-film]').forEach(function (v) {
    var button = v.closest('.reel').querySelector('.hold'), seen = !window.IntersectionObserver, runs = !window.matchMedia('(prefers-reduced-motion: reduce)').matches && !(navigator.connection && navigator.connection.saveData);
    var tell = function () { button.classList.toggle('off', !runs); button.setAttribute('aria-label', runs ? 'Pause the film' : 'Play the film'); };
    var turn = function () {
      if (!runs || !seen || document.hidden) return v.pause();
      v.muted = true; var began = v.play(); // some phones refuse to start a film by themselves, for example to save the battery
      if (began) began.catch(function (e) { if (e.name === 'NotAllowedError') { runs = false; tell(); } });
    };
    button.addEventListener('click', function () { runs = !runs; tell(); turn(); }); document.addEventListener('visibilitychange', turn);
    if (window.IntersectionObserver) new IntersectionObserver(function (all) { seen = all[all.length - 1].intersectionRatio > .3; turn(); }, { threshold: [0, .3, .35] }).observe(v);
    button.hidden = false; tell(); turn();
  });
})();
