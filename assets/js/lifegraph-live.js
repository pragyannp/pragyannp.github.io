/* lifegraph-live.js: how eighteen features of a woman's life arrange themselves. Three steps, and one feature to look at.
   Nothing is estimated here. lifegraph-data.js holds the Shapley values, their critical values and the least gain over 65,536 coalitions. */
(function () {
  'use strict';
  var D = window.PNP_LIFEGRAPH, root = document.querySelector('[data-live="lifegraph"]'); if (!D || !root) return;
  var P = window.PNP, K = window.PNP_K, NS = 'http://www.w3.org/2000/svg', one = function (q) { return root.querySelector(q); };
  var box = one('.lf-box'), svg = one('svg'), words = one('.c-words'), N = D.nodes, count = N.length, step = 'arrows', chosen = N.findIndex(function (n) { return n.id === 'violence'; }), picked = false, touched = false, slim = false;
  var share = {}; D.arrows.forEach(function (a) { share[a[0] + '-' + a[1]] = a; });
  var pct = function (v) { var p = 100 * v; return (p >= 9.95 ? p.toFixed(1) : p >= 0.995 ? p.toFixed(1) : p >= 0.0995 ? p.toFixed(2) : p >= 0.00095 ? p.toFixed(3) : '< 0.001') + '%'; };
  var list = function (a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }, big = function (s) { return s.charAt(0).toUpperCase() + s.slice(1); };
  var NUMBER = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen'];
  var relevant = D.pairs.filter(function (p) { return p[6]; }).length, standing = D.pairs.filter(function (p) { return p[9]; }).length;

  // the features, as buttons on top of the drawing
  one('.lf-nodes').innerHTML = N.map(function (n, k) { return '<button type="button" data-k="' + k + '" aria-pressed="false">' + n.short.join('<br>') + '</button>'; }).join('');
  one('.lf-stages').innerHTML = D.stages.map(function (s) { return '<span>' + s + '</span>'; }).join('');
  var nodes = [].slice.call(root.querySelectorAll('.lf-nodes button')), stages = [].slice.call(root.querySelectorAll('.lf-stages span'));
  var make = function (tag, cls) { var e = document.createElementNS(NS, tag); if (cls) e.setAttribute('class', cls); svg.appendChild(e); return e; };
  var L = D.pairs.map(function (p) { return { p: p, line: make('path', 'lf-line'), tip: p[9] === 1 || p[9] === 2 ? make('path', 'lf-tip') : null, says: p[9] === 1 || p[9] === 2 ? make('text', 'lf-says') : null }; });

  // a soft curve for every pair, bent just enough to pass by the other features
  function lay() {
    var W = box.clientWidth, H, half, at; slim = W < 700; box.classList.toggle('slim', slim); H = box.clientHeight; svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    at = N.map(function (n) { var s = slim ? n.phone : n.spot; return [s[0] * W, s[1] * H]; });
    nodes.forEach(function (b, k) { b.style.left = at[k][0] + 'px'; b.style.top = at[k][1] + 'px'; }); half = nodes.map(function (b) { return [b.offsetWidth / 2 + 3, b.offsetHeight / 2 + 3]; });
    var middle = [0.075, 0.225, 0.375, 0.53, 0.735, 0.935]; stages.forEach(function (s, k) { s.style.left = middle[k] * W + 'px'; });
    var edge = function (c, h, to) { var dx = to[0] - c[0], dy = to[1] - c[1], t = Math.min(dx ? h[0] / Math.abs(dx) : 9, dy ? h[1] / Math.abs(dy) : 9); return [c[0] + t * dx, c[1] + t * dy]; };
    L.forEach(function (l) {
      var i = l.p[9] === 2 ? l.p[1] : l.p[0], j = l.p[9] === 2 ? l.p[0] : l.p[1], a = at[i], b = at[j], dx = b[0] - a[0], dy = b[1] - a[1], far = Math.hypot(dx, dy) || 1, best = null;
      for (var m = 0; m < 33; m++) {
        var bend = (m % 2 ? 1 : -1) * Math.ceil(m / 2) * 0.022 * Math.min(W, 1.6 * H), q = [(a[0] + b[0]) / 2 - bend * dy / far, (a[1] + b[1]) / 2 + bend * dx / far], s = edge(a, half[i], q), e = edge(b, half[j], q), cost = Math.abs(bend) / H;
        for (var t = 0.04; t < 1; t += 0.04) {
          var u = 1 - t, x = u * u * s[0] + 2 * u * t * q[0] + t * t * e[0], y = u * u * s[1] + 2 * u * t * q[1] + t * t * e[1]; if (y > H - 4 || y < 30 || x < 4 || x > W - 4) cost += 0.12;
          for (var k = 0; k < count; k++) if (k !== i && k !== j && Math.abs(x - at[k][0]) < half[k][0] * 1.1 && Math.abs(y - at[k][1]) < half[k][1] * 1.15) cost += 0.32;
        }
        if (!best || cost < best[0] - 1e-9) best = [cost, s, q, e];
      }
      var S = best[1], Q = best[2], E = best[3], n = function (v) { return v.toFixed(1); }; l.line.setAttribute('d', 'M' + n(S[0]) + ' ' + n(S[1]) + 'Q' + n(Q[0]) + ' ' + n(Q[1]) + ' ' + n(E[0]) + ' ' + n(E[1]));
      if (!l.tip) return; var g = Math.atan2(E[1] - Q[1], E[0] - Q[0]), z = slim ? 9 : 12, w = 0.42; l.tip.setAttribute('d', 'M' + n(E[0]) + ' ' + n(E[1]) + 'L' + n(E[0] - z * Math.cos(g - w)) + ' ' + n(E[1] - z * Math.sin(g - w)) + 'L' + n(E[0] - z * Math.cos(g + w)) + ' ' + n(E[1] - z * Math.sin(g + w)) + 'Z');
      l.says.setAttribute('x', n(0.25 * S[0] + 0.5 * Q[0] + 0.25 * E[0])); l.says.setAttribute('y', n(0.25 * S[1] + 0.5 * Q[1] + 0.25 * E[1] + 5));
    });
  }

  function paint() {
    var near = {}; near[chosen] = 1; var look = step === 'arrows' || picked;
    L.forEach(function (l) {
      var p = l.p, way = p[9], mine = look && (p[0] === chosen || p[1] === chosen), from = way === 2 ? p[1] : p[0], to = way === 2 ? p[0] : p[1], a = share[from + '-' + to], here = step === 'value' ? p[6] : step === 'lattice' ? p[6] || way : way;
      var kind = !here ? 'gone' : step === 'value' ? 'some' : step === 'lattice' ? (way ? 'kept' : 'falls') : way === 3 ? 'open' : mine ? (to === chosen ? 'in' : 'out') : 'kept'; if (mine && kind !== 'gone' && kind !== 'falls') near[p[0]] = near[p[1]] = 1;
      l.line.setAttribute('class', 'lf-line ' + kind + (mine ? ' mine' : look ? ' pale' : '')); l.line.style.strokeWidth = (step === 'arrows' && a ? 1 + (mine ? 11 : 5) * Math.sqrt(a[2]) : way === 3 && step === 'arrows' ? (mine ? 2.4 : 1.4) : 0.8 + 6 * Math.sqrt(Math.max(p[2], p[4]))) + 'px';
      if (l.tip) { l.tip.setAttribute('class', 'lf-tip ' + (step === 'arrows' ? kind : 'gone') + (mine ? ' mine' : ' pale')); l.says.setAttribute('class', 'lf-says ' + kind + (step === 'arrows' && mine && !slim ? '' : ' gone')); l.says.textContent = a ? pct(a[2]) : ''; }
      if (mine) { svg.appendChild(l.line); if (l.tip) { svg.appendChild(l.tip); svg.appendChild(l.says); } }
    });
    nodes.forEach(function (b, k) { b.setAttribute('aria-pressed', k === chosen && look ? 'true' : 'false'); b.classList.toggle('near', !!near[k] || !look); });
  }

  function tell() {
    var n = N[chosen], who = '<strong>' + n.say + '</strong>', into = [], out = [], open = [], rows = [];
    D.pairs.forEach(function (p) {
      if (p[0] !== chosen && p[1] !== chosen) return; var first = p[1] === chosen, k = first ? p[0] : p[1], way = p[9], role = !way ? 0 : way === 3 ? 3 : (way === 1) === first ? 1 : 2;
      (role === 1 ? into : role === 2 ? out : role === 3 ? open : []).push(k); rows.push([k, first ? p[2] : p[4], first ? p[3] : p[5], first ? p[7] : p[8], role]);
    });
    var names = function (a) { return list(a.map(function (k) { return N[k].say; })); }, t;
    var fallen = rows.filter(function (r) { return !r[4] && r[1] > r[2]; }).sort(function (a, b) { return b[1] - a[1]; })[0];
    if (step === 'value') t = 'The Shapley value is the first look. In ' + relevant + ' of ' + D.pairs.length + ' pairs it is larger than what a useless feature reaches by chance, so that nearly everything in a life seems to be connected with everything else. It tells that two features belong together somehow, and not yet that one leads to the other.';
    else if (step === 'lattice') t = 'Each pair is then examined in every one of the 65,536 coalitions of the other features, and a single coalition in which nothing is gained removes the line. ' + standing + ' lines remain.' + (fallen ? ' ' + big(N[fallen[0]].say) + ', for example, ' + (N[fallen[0]].many ? 'have' : 'has') + ' a relevant Shapley value for ' + n.say + ', and still no line of ' + (N[fallen[0]].many ? 'their' : 'its') + ' own.' : '');
    else {
      t = into.length ? big(NUMBER[into.length]) + (into.length > 1 ? ' features lead to ' : ' feature leads to ') + who + ', namely ' + names(into) + '. ' + (into.length > 1 ? 'Together they explain ' : 'It explains ') + pct(n.explained) + ' of the differences between women. ' : 'Nothing in this graph comes before ' + who + '. ';
      t += out.length ? 'From here ' + (out.length > 1 ? 'arrows lead' : 'one arrow leads') + ' to ' + names(out) + '.' : 'No arrow begins here.'; if (open.length) t += ' With ' + names(open) + ' the direction stays open, because the survey asked about both on the same day.';
    }
    words.innerHTML = t;
    // the account of the chosen feature
    one('.lf-title').textContent = into.length ? 'What explains ' + n.say : 'Nothing earlier explains ' + n.say;
    var bars = into.map(function (k) { return share[k + '-' + chosen]; }).sort(function (a, b) { return b[2] - a[2]; }), top = bars.length ? bars[0][2] : 1;
    one('.lf-account').innerHTML = bars.map(function (a) { return '<div class="lf-bar"><span>' + big(N[a[0]].say) + '</span><i style="width:' + Math.max(0.6, 62 * a[2] / top).toFixed(1) + '%"></i><b>' + pct(a[2]) + '</b> <small>± ' + pct(1.96 * a[3]) + '</small></div>'; }).join('');
    one('.lf-note').innerHTML = bars.length ? 'The causes share out what they explain together, each with its Shapley value and a 95% range. The table lets all seventeen other features take part, and therefore its values are different. In the equation <i>v</i> is the share of the variance of feature <i>j</i> that the coalition <i>S</i> explains, and <i>w</i> how often this coalition comes before <i>i</i> in a random order.' : 'In the equation <i>v</i> is the share of the variance of feature <i>j</i> that the coalition <i>S</i> explains, and <i>w</i> how often this coalition comes before <i>i</i> in a random order.';
    // the test
    one('.lf-head').textContent = 'The test for ' + n.say; var ROLE = ['none', 'leads to it', 'comes from it', 'no direction'];
    rows.sort(function (a, b) { return (b[4] ? 1 : 0) - (a[4] ? 1 : 0) || b[1] - a[1]; });
    one('.lf-test').innerHTML = '<thead><tr><th scope="col">Feature</th><th scope="col">Shapley value</th><th scope="col">Critical value</th><th scope="col">Weakest coalition</th><th scope="col">Line</th></tr></thead><tbody>' + rows.map(function (r) { return '<tr' + (r[4] ? '' : ' class="no"') + '><th scope="row">' + N[r[0]].short.join(' ') + '</th><td>' + pct(r[1]) + '</td><td>' + pct(r[2]) + '</td><td>' + pct(r[3]) + '</td><td>' + ROLE[r[4]] + '</td></tr>'; }).join('') + '</tbody>';
  }
  var buttons = [].slice.call(root.querySelectorAll('.kind button'));
  function go(v) { step = v; one('.key').classList.toggle('off', v !== 'arrows'); buttons.forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.value === v ? 'true' : 'false'); }); paint(); tell(); }

  nodes.forEach(function (b, k) { b.addEventListener('click', function () { touched = picked = true; chosen = k; paint(); tell(); }); });
  P.segmented(one('.kind'), function (v) { touched = true; go(v); });
  P.fit(box, function () { lay(); if (!root.dataset.ready) { go(step); root.dataset.ready = '1'; } });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(lay);
  // the first time it comes into view, the three steps follow each other
  if (!K.calm && window.IntersectionObserver) {
    go('value'); var eye = new IntersectionObserver(function (e) { if (!e[e.length - 1].isIntersecting) return; eye.disconnect(); setTimeout(function () { if (!touched) go('lattice'); }, 3200); setTimeout(function () { if (!touched) go('arrows'); }, 7000); }, { threshold: 0.45 }); eye.observe(box);
  }
})();
