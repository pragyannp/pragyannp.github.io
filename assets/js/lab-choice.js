/* lab-choice.js: multinomial logit of credit-card choice. */
(function () {
  'use strict';
  var P = window.PNP;
  var COL = { A: PNP.C.blueMark, B: PNP.C.redMark, C: PNP.C.greenMark, N: PNP.C.greyMark };

  var cards = [
    { id: 'A', name: 'Everyday card', fee: 0, cash: 1.0, apr: 24, lounge: 0 },
    { id: 'B', name: 'Rewards card', fee: 95, cash: 2.0, apr: 22, lounge: 0 },
    { id: 'C', name: 'Travel card', fee: 250, cash: 1.0, apr: 21, lounge: 1 }
  ];
  var SEGMENTS = {
    students: { fee: -1.6, cash: 0.9, apr: -0.05, lounge: 0.2 },
    revolvers: { fee: -0.7, cash: 0.4, apr: -0.35, lounge: 0.2 },
    flyers: { fee: -0.35, cash: 0.6, apr: -0.03, lounge: 1.8 }
  };

  function money(v) { return (v < 0 ? '−$' : '$') + P.fmt(Math.abs(v)); }
  var bFee = P.slider('b-fee', function (v) { return v.toFixed(2); }, draw);
  var bCash = P.slider('b-cash', function (v) { return v.toFixed(2); }, draw);
  var bApr = P.slider('b-apr', function (v) { return v.toFixed(2); }, draw);
  var bLounge = P.slider('b-lounge', function (v) { return v.toFixed(2); }, draw);
  var feeB = P.slider('fee-b', function (v) { return '$' + v; }, draw);

  P.segmented(document.getElementById('segment'), function (name) {
    var s = SEGMENTS[name];
    [['b-fee', s.fee], ['b-cash', s.cash], ['b-apr', s.apr], ['b-lounge', s.lounge]].forEach(function (p) {
      var inp = document.getElementById(p[0]);
      inp.value = p[1];
      inp.dispatchEvent(new Event('input'));
    });
  });

  function V(c, fee) {
    return bFee() * fee / 100 + bCash() * c.cash + bApr() * (c.apr - 20) + bLounge() * c.lounge;
  }
  // returns shares [A, B, C, none] and the logsum, for a given fee on card B
  function shares(feeOnB) {
    var v = cards.map(function (c) { return V(c, c.id === 'B' ? feeOnB : c.fee); });
    v.push(0); // keep current card
    var mx = Math.max.apply(null, v);
    var e = v.map(function (x) { return Math.exp(x - mx); });
    var s = e.reduce(function (a, b) { return a + b; }, 0);
    return { p: e.map(function (x) { return x / s; }), logsum: mx + Math.log(s) };
  }

  function barPath(x0, y, w, h, r) {
    r = Math.min(r, w);
    return 'M' + x0 + ' ' + y + 'H' + (x0 + w - r) + 'Q' + (x0 + w) + ' ' + y + ' ' + (x0 + w) + ' ' + (y + r) +
      'V' + (y + h - r) + 'Q' + (x0 + w) + ' ' + (y + h) + ' ' + (x0 + w - r) + ' ' + (y + h) + 'H' + x0 + 'Z';
  }

  function drawShares(res) {
    var box = document.getElementById('c-share');
    var f = P.frame(box, { w: 640, h: 200, m: { t: 8, r: 50, b: 30, l: 150 }, x: [0, 100], y: [0, 4], yTicks: [],
      xTicks: [0, 25, 50, 75, 100], xFmt: function (v) { return v + '%'; }, label: 'Bar chart of predicted choice shares' });
    var names = cards.map(function (c) { return c.name; }).concat(['Keep current card']);
    var cols = [COL.A, COL.B, COL.C, COL.N];
    var cls = ['c-blue', 'c-red', 'c-green', 'c-ghost'];
    var band = (f.h - f.m.t - f.m.b) / 4;
    var rows = [];
    for (var i = 0; i < 4; i++) {
      var y = f.m.t + i * band + (band - 22) / 2;
      var w = f.sx(res.p[i] * 100) - f.sx(0);
      P.el('path', { d: barPath(f.sx(0), y, Math.max(w, 0.5), 22, 4), fill: cols[i] }, f.g);
      var lab = P.el('text', { x: f.m.l - 10, y: y + 15, 'text-anchor': 'end', fill: PNP.C.ink }, f.g);
      lab.textContent = names[i];
      var val = P.el('text', { x: f.sx(0) + w + 6, y: y + 15, fill: PNP.C.ink, 'font-weight': 600 }, f.g);
      val.textContent = (res.p[i] * 100).toFixed(1) + '%';
      rows.push({ y: y, name: names[i], p: res.p[i], cls: cls[i] });
    }
    P.hover(box, f, function (xv, ev) {
      var r = f.svg.getBoundingClientRect();
      var vy = (ev.clientY - r.top) * f.h / r.height;
      var k = Math.floor((vy - f.m.t) / band);
      if (k < 0 || k > 3) return null;
      var row = rows[k];
      return { html: '<i class="' + row.cls + '"></i>' + row.name + ': <b>' + (row.p * 100).toFixed(1) + '%</b>',
        x: f.sx(row.p * 100), y: row.y, cross: false };
    });
  }

  function curve(container, yMax, yFmt, ys, color, refs, label, yLabel) {
    var f = P.frame(container, { w: 640, h: 230, m: { t: 18, r: 20, b: 34, l: 52 }, x: [0, 400], y: [0, yMax],
      xFmt: function (v) { return '$' + v; }, yFmt: yFmt, xLabel: 'annual fee', label: label });
    var pts = ys.map(function (d) { return [f.sx(d[0]), f.sy(d[1])]; });
    P.el('path', { d: P.path(pts) + 'L' + f.sx(400) + ' ' + f.sy(0) + 'L' + f.sx(0) + ' ' + f.sy(0) + 'Z', fill: color, opacity: 0.08 }, f.g);
    P.el('path', { d: P.path(pts), fill: 'none', stroke: color, 'stroke-width': 2, 'stroke-linejoin': 'round' }, f.g);
    (refs || []).forEach(function (r) { P.refX(f, r.x, r.name, r.x > 300 ? 'left' : 'right'); });
    return f;
  }

  function draw() {
    var fee = feeB();
    var res = shares(fee);
    drawShares(res);

    // table view
    var t = document.getElementById('t-share');
    t.innerHTML = '<tr><th>Option</th><th>Fee</th><th>Cashback</th><th>APR</th><th>Lounge</th><th>Share</th></tr>' +
      cards.map(function (c, i) {
        var fe = c.id === 'B' ? fee : c.fee;
        return '<tr><td>' + c.name + '</td><td>$' + fe + '</td><td>' + c.cash.toFixed(1) + '%</td><td>' + c.apr + '%</td><td>' + (c.lounge ? 'yes' : 'no') + '</td><td>' + (res.p[i] * 100).toFixed(1) + '%</td></tr>';
      }).join('') + '<tr><td>Keep current card</td><td>-</td><td>-</td><td>-</td><td>-</td><td>' + (res.p[3] * 100).toFixed(1) + '%</td></tr>';

    // demand and revenue over the fee grid
    var dem = [], rev = [], best = { fee: 0, rev: -1 };
    for (var x = 0; x <= 400; x += 2) {
      var s = shares(x).p[1];
      dem.push([x, s * 100]);
      var r = s * x * 1000;
      rev.push([x, r]);
      if (r > best.rev) best = { fee: x, rev: r };
    }
    var dMax = Math.max(10, Math.ceil(Math.max.apply(null, dem.map(function (d) { return d[1]; })) / 10) * 10);
    var fd = curve(document.getElementById('c-demand'), dMax, function (v) { return v + '%'; }, dem, COL.B, [], 'Demand curve for the Rewards card');
    var cur = shares(fee).p[1];
    P.el('circle', { cx: fd.sx(fee), cy: fd.sy(cur * 100), r: 6, fill: COL.B, stroke: '#fff', 'stroke-width': 2 }, fd.g);
    P.hover(document.getElementById('c-demand'), fd, function (xv) {
      if (xv < 0 || xv > 400) return null;
      var xx = Math.round(xv / 5) * 5, sv = shares(xx).p[1] * 100;
      return { html: 'Fee $' + xx + ': <b>' + sv.toFixed(1) + '%</b> choose it', x: fd.sx(xx), y: fd.sy(sv) };
    });

    var rMax = Math.max.apply(null, rev.map(function (d) { return d[1]; }));
    var step = rMax > 40000 ? 20000 : rMax > 20000 ? 10000 : rMax > 8000 ? 4000 : 2000;
    var rTop = Math.max(step, Math.ceil(rMax / step) * step);
    var fr = curve(document.getElementById('c-rev'), rTop, function (v) { return v >= 1000 ? '$' + (v / 1000) + 'K' : '$' + v; }, rev, COL.B,
      [{ x: best.fee, name: 'Best fee $' + best.fee }], 'Fee revenue for the Rewards card');
    P.el('circle', { cx: fr.sx(fee), cy: fr.sy(cur * fee * 1000), r: 6, fill: COL.B, stroke: '#fff', 'stroke-width': 2 }, fr.g);
    P.hover(document.getElementById('c-rev'), fr, function (xv) {
      if (xv < 0 || xv > 400) return null;
      var xx = Math.round(xv / 5) * 5, rv = shares(xx).p[1] * xx * 1000;
      return { html: 'Fee $' + xx + ': <b>$' + P.fmt(rv) + '</b> per 1,000 customers', x: fr.sx(xx), y: fr.sy(rv) };
    });

    // money metrics
    var bf = bFee() / 100; // utility per dollar
    document.getElementById('wtp-cash').textContent = money(-bCash() / bf);
    document.getElementById('wtp-lounge').textContent = money(-bLounge() / bf);
    var dcs = (res.logsum - shares(95).logsum) / (-bf);
    document.getElementById('dcs').textContent = Math.abs(dcs) < 0.5 ? '$0' : (dcs > 0 ? '+' : '') + money(dcs);
  }

  P.fit(document.querySelector('[data-live="choice"]'), draw);
})();
