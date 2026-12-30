/* leaving.js: a small copy of the customer project's model, which runs in the visitor's own browser.
   hazard     Cox's hazard with two clocks, a straight part, and a machine that remembers 120 averages of customers and compares
   worth      what one contact saves, against what it costs
   year       the margin that a whole portfolio loses, in good and in bad years
   The live figure (leaving-live.js) uses it. Everything it has learnt is in leaving-data.js, which the project wrote with
   scripts/export_for_website.py. Nothing a visitor types leaves the page. */
(function () {
  'use strict';
  var D = window.PNP_LEAVINGDATA; if (!D) return; var M = D.copy, S = D.settings, Q = M.asked.length;
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var tick = function (clock, month) { var i = 0; while (i < clock[0].length - 1 && clock[0][i + 1] <= month) i++; return clock[1][i]; };

  // who: { contract, handset (months), bill ($), minutes (a month), now (1 = as always), help (calls a month) }
  function eta(who) {
    var raw = [Math.log(clamp(who.contract, 6, 60)), Math.log1p(clamp(who.handset, 0, 40)), Math.log(clamp(who.bill, 10, 250)), Math.log1p(clamp(who.minutes, 0, 3000)), clamp(who.now, 0, 2.5), Math.log1p(clamp(who.help, 0, 20))], z = new Float64Array(Q), out = M.level + tick(M.contract, who.contract) + tick(M.handset, who.handset);
    for (var k = 0; k < Q; k++) { z[k] = (raw[k] - M.middle[k]) / M.spread[k]; out += z[k] * M.line[k]; z[k] *= M.scale[k]; }
    for (var j = 0; j < M.centres.length; j++) { var c = M.centres[j], d = 0; for (k = 0; k < Q; k++) d += Math.abs(z[k] - c[k]); out += M.beta[j] * Math.exp(-d); }
    return out;
  }
  function path(who, months) { // the hazard of each month that comes, if nothing changes but the calendar
    return Array.from({ length: months }, function (_, k) { return eta(Object.assign({}, who, { contract: who.contract + k, handset: who.handset + k })); });
  }
  var place = function (e) { var n = 0; M.everybody.forEach(function (v) { if (v < e) n++; }); return n / M.everybody.length; }; // which share of all customers is less likely to leave
  function call(e, bill, psi, cost) { var stay = Math.exp(-Math.exp(e)), keep = Math.pow(stay, psi) - stay, value = S.margin * bill * S.annuity; return { chance: 1 - stay, saves: keep, value: value, worth: keep * value - cost }; }

  // ---------- a whole year ----------
  var phi = function (x) { // the bell curve's area, by Abramowitz and Stegun 7.1.26
    var t = 1 / (1 + 0.3275911 * Math.abs(x) / Math.SQRT2), y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x / 2); return x < 0 ? (1 - y) / 2 : (1 + y) / 2;
  };
  function at(z, col) { var R = D.year.years, i = 0; z = clamp(z, R[0][0], R[R.length - 1][0]); while (i < R.length - 2 && R[i + 1][0] < z) i++; var u = Math.log(z / R[i][0]) / Math.log(R[i + 1][0] / R[i][0]); return R[i][col] + (R[i + 1][col] - R[i][col]) * u; }
  function year(people, churn, weather, level) { // luck gives each kind of year a bell curve, and the weather and the model's doubt decide which kind it is
    var s = Math.sqrt(weather * weather + D.year.doubt * D.year.doubt), n = 801, kinds = [], total = 0;
    for (var i = 0; i < n; i++) { var u = -4 + 8 * i / (n - 1), z = churn / D.year.churn * Math.exp(s * u - s * s / 2), w = Math.exp(-u * u / 2); total += w; kinds.push([w, people * at(z, 1), Math.sqrt(people * at(z, 2)), people * at(z, 3)]); }
    kinds.forEach(function (k) { k[0] /= total; });
    var mean = 0, left = 0; kinds.forEach(function (k) { mean += k[0] * k[1]; left += k[0] * k[3]; });
    var below = function (x) { return kinds.reduce(function (a, k) { return a + k[0] * phi((x - k[1]) / k[2]); }, 0); }, a = 0, b = Math.max.apply(null, kinds.map(function (k) { return k[1] + 6 * k[2]; })), top = b;
    var find = function (p) { a = 0; b = top; for (var i = 0; i < 48; i++) { var m = (a + b) / 2; if (below(m) < p) a = m; else b = m; } return (a + b) / 2; }, v = find(level), tail = 0;
    kinds.forEach(function (k) { var x = (v - k[1]) / k[2]; tail += k[0] * (k[1] * (1 - phi(x)) + k[2] * Math.exp(-x * x / 2) / Math.sqrt(2 * Math.PI)); });
    return { mean: mean, left: left, risk: v, tail: tail / (1 - level), all: people * D.year.margin, low: find(0.002), high: find(0.998), density: function (x) { return kinds.reduce(function (a, k) { var u = (x - k[1]) / k[2]; return a + k[0] / k[2] * Math.exp(-u * u / 2); }, 0) / Math.sqrt(2 * Math.PI); } };
  }
  window.PNP_LEAVING = { D: D, eta: eta, path: path, place: place, call: call, year: year };
})();
