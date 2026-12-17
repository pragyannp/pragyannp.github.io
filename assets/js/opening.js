/* opening.js: the moving surface at the top of the home page. Tastes drift, the surface
   bends, and the best affordable choice moves with it, leaving its path behind. */
(function () {
  'use strict';
  document.querySelectorAll('.scene[data-scene="opening"]').forEach(function (box) {
    var s = new Surface(box, { zoom: 1.06, az: -0.7, el: 0.46, dim: 0.5, shift: [-0.05, 0.03] });
    if (!s.ok) return;
    var t = 0, lastMark = 0;
    function world(time) {
      s.state.a = 0.5 + 0.2 * Math.sin(time * 0.37) + 0.06 * Math.sin(time * 0.93 + 1);
      s.state.px = 1 + 0.3 * Math.sin(time * 0.23 + 2);
      s.state.m = 8.4 + 0.9 * Math.sin(time * 0.31 + 0.6);
      var d = Surface.demand(s.state.a, 1, s.state.px, 1, s.state.m);
      s.best = Surface.utility(d.x, d.y, s.state.a, 0);
      s.points = [{ x: d.x, y: d.y }];
      return d;
    }
    for (t = 0; t < 6; t += 0.1) { var d0 = world(t); s.trail.push([d0.x, d0.y]); }
    lastMark = t;
    s.draw();
    PNP.animate(box, function (dt, now) {
      t += dt;
      var d = world(t);
      if (t - lastMark > 0.1) { s.trail.push([d.x, d.y]); if (s.trail.length > 70) s.trail.shift(); lastMark = t; }
      if (now - s.touched > 2500) s.camera.az += (-0.7 + 0.22 * Math.sin(t * 0.16) - s.camera.az) * Math.min(1, dt * 0.8);
      s.draw();
    });
  });
})();
