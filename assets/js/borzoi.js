/* borzoi.js: what the borzoi in the corner does. For now it says one sentence. A model that talks with visitors would be attached here */
(function () {
  'use strict';
  var dog = document.querySelector('.dog'); if (!dog) return;
  var ask = dog.querySelector('button'), picture = dog.querySelector('img'), narrow = window.matchMedia('(max-width: 1060px)'), finger = false, over = false, reading = false, was = window.scrollY;

  // Only the dog itself feels the mouse, not the empty air around it: its outline is read from the picture
  var outline = function () {
    var N = 64, c = document.createElement('canvas'), left = [], right = [], x, y; if (!picture.naturalWidth) return; c.width = c.height = N;
    try { var g = c.getContext('2d'); g.drawImage(picture, 0, 0, N, N); var d = g.getImageData(0, 0, N, N).data; } catch (e) { return; }
    for (y = 0; y < N; y++) { var a = N, b = -1; for (x = 0; x < N; x++) if (d[(y * N + x) * 4 + 3] > 8) { a = Math.min(a, x); b = x; } if (b < 0) continue; a = Math.max(0, a - 1) * 100 / N + '% '; b = Math.min(N, b + 2) * 100 / N + '% '; left.push(a + y * 100 / N + '%', a + (y + 1) * 100 / N + '%'); right.push(b + y * 100 / N + '%', b + (y + 1) * 100 / N + '%'); }
    picture.style.clipPath = left.length ? 'polygon(' + left.concat(right.reverse()).join(',') + ')' : '';
  };
  picture.addEventListener('load', outline); if (picture.complete) outline();

  // It speaks the moment a mouse rests on it, and also when a finger taps it or the keyboard reaches it
  var say = function (on) { dog.classList.toggle('says', on); }, byKeys = function () { return ask.matches(':focus-visible'); };
  dog.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') { over = true; say(true); } });
  dog.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') { over = false; say(byKeys()); } });
  ask.addEventListener('pointerdown', function (e) { finger = e.pointerType !== 'mouse'; });
  ask.addEventListener('click', function () { say(!finger || !dog.classList.contains('says')); finger = false; });
  ask.addEventListener('focus', function () { if (byKeys()) { dog.classList.remove('away'); say(true); } }); ask.addEventListener('blur', function () { say(over); });
  document.addEventListener('pointerdown', function (e) { if (!dog.contains(e.target)) say(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') say(false); });

  // It never sits on the buttons of the slides or on a box to fill in. Where there is no margin beside the text it steps aside while a visitor reads on, like the way back
  var look = function () {
    var y = window.scrollY, left = dog.offsetLeft, half = left + dog.offsetWidth / 2, top = dog.offsetTop; if (Math.abs(y - was) >= 6) { reading = y > was && y > 40; was = y; }
    var end = y + window.innerHeight > document.documentElement.scrollHeight - 160, covers = [].some.call(document.querySelectorAll('.nums button, input, select, textarea'), function (n) { var r = n.getBoundingClientRect(); return r.width && r.right > (n.closest('.nums') ? left : half) && r.bottom > top + 4 && r.top < window.innerHeight; });
    var away = covers || (narrow.matches && reading && !end); if (away && byKeys()) return; dog.classList.toggle('away', away); if (away) say(false);
  };
  look(); window.addEventListener('scroll', look, { passive: true }); ['resize', 'load'].forEach(function (n) { window.addEventListener(n, look); });
})();
