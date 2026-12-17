/* surface.js: draws a utility surface U(x, y) in 3D.
   The surface floats above its own indifference map. A see-through wall stands on the
   budget line, and the best affordable choice is the highest point where the two meet.
   Utility is CES: U = (a x^r + (1-a) y^r)^(1/r), which becomes x^a y^(1-a) when r = 0. */
(function () {
  'use strict';
  var SPAN = 10, LIFT = 0.62, HIGH = 1.15;

  var COMMON = '#version 300 es\nprecision highp float;\n' +
    'uniform float a, r, uMax, px, py, m;\n' +
    'float U(vec2 q){ q = max(q, vec2(2e-3)); if (abs(r) < 1e-2) return pow(q.x, a) * pow(q.y, 1. - a);\n' +
    '  return pow(a * pow(q.x, r) + (1. - a) * pow(q.y, r), 1. / r); }\n';

  var SURF_V = COMMON + 'uniform mat4 M; uniform float flat_; in vec2 g; out vec2 q; out vec3 n; out vec3 w;\n' +
    'vec3 at(vec2 p){ return vec3(p.x / 5. - 1., ' + LIFT.toFixed(2) + ' + ' + HIGH.toFixed(2) + ' * U(p) / uMax, p.y / 5. - 1.); }\n' +
    'void main(){ q = g * 10.; vec3 p = flat_ > .5 ? vec3(q.x / 5. - 1., 0., q.y / 5. - 1.) : at(q); float e = .06;\n' +
    '  vec2 l = max(q - vec2(e, 0.), 0.), rr = q + vec2(e, 0.), d = max(q - vec2(0., e), 0.), uu = q + vec2(0., e);\n' +
    '  n = flat_ > .5 ? vec3(0., 1., 0.) : normalize(cross(at(uu) - at(d), at(rr) - at(l))); w = p; gl_Position = M * vec4(p, 1.); }';

  var SURF_F = COMMON + 'uniform vec3 ground, c0, c1, c2, c3, c4, eye, line, pale, hot; uniform float flat_, best, dim; in vec2 q; in vec3 n; in vec3 w; out vec4 o;\n' +
    'vec3 ramp(float t){ t = clamp(t, 0., 1.) * 4.; return t < 1. ? mix(c0, c1, t) : t < 2. ? mix(c1, c2, t - 1.) : t < 3. ? mix(c2, c3, t - 2.) : mix(c3, c4, t - 3.); }\n' +
    'float on(float f, float width){ return 1. - smoothstep(width - .6, width + .6, abs(f) / max(fwidth(f), 1e-6)); }\n' +
    'void main(){ float u = U(q), t = u / uMax, cost = px * q.x + py * q.y - m, f = t * 14.;\n' +
    '  float wf = max(fwidth(f), 1e-6), iso = (1. - smoothstep(.3, 1.3, abs(fract(f - .5) - .5) / wf)) * smoothstep(.5, .18, wf), can = smoothstep(.04, -.04, cost / m), hit = on(u - best, 1.4);\n' +
    '  if (flat_ > .5) { vec3 c = mix(ground, pale, .28 + .4 * can); c = mix(c, line, iso * .26); c = mix(c, line, on(cost, 1.)); c = mix(c, hot, hit * .9); o = vec4(c, 1.); return; }\n' +
    '  vec3 N = normalize(n); if (N.y < 0.) N = -N; vec3 L = normalize(vec3(-.5, .85, -.35)), V = normalize(eye - w);\n' +
    '  float lit = .84 + .2 * max(dot(N, L), 0.) + .1 * pow(max(dot(reflect(-L, N), V), 0.), 24.);\n' +
    '  vec3 c = ramp(pow(t, .85)) * lit; c = mix(c, line, iso * .3); c = mix(mix(c, mix(ground, pale, .45), dim), c, can);\n' +
    '  c = mix(c, hot, hit * .95); c = mix(c, line, on(cost, 1.7)); o = vec4(c, 1.); }';

  var WALL_V = COMMON + 'uniform mat4 M; in vec2 g; out vec2 s; void main(){ vec2 A = vec2(min(m / px, 10.), 0.), B = vec2(0., min(m / py, 10.));\n' +
    '  if (m / px > 10.) A.y = (m - px * 10.) / py; if (m / py > 10.) B.x = (m - py * 10.) / px; vec2 p = mix(A, B, g.x);\n' +
    '  float top = ' + LIFT.toFixed(2) + ' + ' + HIGH.toFixed(2) + ' * U(p) / uMax; s = g; gl_Position = M * vec4(p.x / 5. - 1., g.y * top, p.y / 5. - 1., 1.); }';
  var WALL_F = COMMON + 'uniform vec3 pale; in vec2 s; out vec4 o; void main(){ o = vec4(pale, .22 + .3 * s.y); }';

  function rgb(h) { return [1, 3, 5].map(function (i) { return parseInt(h.slice(i, i + 2), 16) / 255; }); }
  function mul(A, B) { var o = new Float32Array(16); for (var c = 0; c < 4; c++) for (var i = 0; i < 4; i++) { var s = 0; for (var k = 0; k < 4; k++) s += A[k * 4 + i] * B[c * 4 + k]; o[c * 4 + i] = s; } return o; }
  function utility(x, y, a, r) { x = Math.max(x, 2e-3); y = Math.max(y, 2e-3); return Math.abs(r) < 1e-2 ? Math.pow(x, a) * Math.pow(y, 1 - a) : Math.pow(a * Math.pow(x, r) + (1 - a) * Math.pow(y, r), 1 / r); }

  /* box: an element holding two stacked canvases (.gl and .ink). opts: colours, camera, labels. */
  function Surface(box, opts) {
    var self = this, o = Object.assign({ ground: getComputedStyle(box).getPropertyValue('--scene').trim() || PNP.C.blue, line: PNP.C.ink, ramp: ['#8f9df0', '#c0a8ea', '#f5b1c4', '#ffc49f', '#ffe9b0'], az: -0.62, el: 0.5, zoom: 1, dim: 0.62, shift: [0, 0], labels: true, drag: true }, opts || {});
    var gl = box.querySelector('.gl').getContext('webgl2', { antialias: true, alpha: false, preserveDrawingBuffer: false });
    var ink = box.querySelector('.ink').getContext('2d');
    this.state = { a: 0.45, r: 0, px: 1, py: 1, m: 8 };
    this.camera = { az: o.az, el: o.el };
    this.trail = []; this.points = []; this.ok = !!gl;
    if (!gl) { box.classList.add('no-gl'); return; }

    function program(v, f) {
      var p = gl.createProgram();
      [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].forEach(function (s) {
        var h = gl.createShader(s[0]); gl.shaderSource(h, s[1]); gl.compileShader(h);
        if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h));
        gl.attachShader(p, h);
      });
      gl.bindAttribLocation(p, 0, 'g'); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      var loc = {}; return { p: p, u: function (n) { return n in loc ? loc[n] : (loc[n] = gl.getUniformLocation(p, n)); } };
    }
    function mesh(nx, ny, bend) {
      var v = [], t = [], i, j;
      for (j = 0; j <= ny; j++) for (i = 0; i <= nx; i++) v.push(bend ? Math.pow(i / nx, 1.6) : i / nx, bend ? Math.pow(j / ny, 1.6) : j / ny);
      for (j = 0; j < ny; j++) for (i = 0; i < nx; i++) { var k = j * (nx + 1) + i; t.push(k, k + 1, k + nx + 1, k + 1, k + nx + 2, k + nx + 1); }
      var vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(t), gl.STATIC_DRAW);
      return { vao: vao, n: t.length };
    }
    var surf = program(SURF_V, SURF_F), wall = program(WALL_V, WALL_F), grid = mesh(150, 150, true), strip = mesh(140, 1, false);
    gl.enable(gl.DEPTH_TEST); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    var W = 0, H = 0, M = null, eye = [0, 0, 0];
    this.resize = function () {
      var b = box.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 2);
      W = b.width; H = b.height; if (!W || !H) return;
      [gl.canvas, ink.canvas].forEach(function (c) { c.width = Math.round(W * d); c.height = Math.round(H * d); });
      ink.setTransform(d, 0, 0, d, 0, 0); self.draw();
    };
    function view() {
      var az = self.camera.az, el = self.camera.el, asp = W / H, dist = 5.1 / o.zoom * Math.max(1, 1.08 / asp);
      var target = [0, 0.62, 0];
      eye = [target[0] + dist * Math.cos(el) * Math.sin(az), target[1] + dist * Math.sin(el), target[2] - dist * Math.cos(el) * Math.cos(az)];
      var f = [0, 1, 2].map(function (i) { return target[i] - eye[i]; }), fl = Math.hypot(f[0], f[1], f[2]); f = f.map(function (v) { return v / fl; });
      var s = [-f[2], 0, f[0]], sl = Math.hypot(s[0], s[2]); s = [s[0] / sl, 0, s[2] / sl];
      var u = [s[1] * f[2] - s[2] * f[1], s[2] * f[0] - s[0] * f[2], s[0] * f[1] - s[1] * f[0]];
      var dot = function (p, q) { return p[0] * q[0] + p[1] * q[1] + p[2] * q[2]; };
      var V = new Float32Array([s[0], u[0], -f[0], 0, s[1], u[1], -f[1], 0, s[2], u[2], -f[2], 0, -dot(s, eye), -dot(u, eye), dot(f, eye), 1]);
      var t = 1 / Math.tan(0.33), n = 0.5, fr = 30;
      var P = new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, o.shift[0], o.shift[1], (fr + n) / (n - fr), -1, 0, 0, 2 * fr * n / (n - fr), 0]);
      M = mul(P, V);
    }
    function set(pr) {
      var s = self.state, uMax = utility(SPAN, SPAN, s.a, s.r);
      gl.useProgram(pr.p); gl.uniformMatrix4fv(pr.u('M'), false, M);
      [['a', s.a], ['r', s.r], ['px', s.px], ['py', s.py], ['m', s.m], ['uMax', uMax]].forEach(function (k) { gl.uniform1f(pr.u(k[0]), k[1]); });
      gl.uniform3fv(pr.u('line'), rgb(o.line)); gl.uniform3fv(pr.u('pale'), [1, 1, 1]); gl.uniform3fv(pr.u('hot'), rgb(PNP.C.redMark));
    }
    /* Where a point of the choice space lands on the screen. h: 'floor', 'top' or a height. */
    this.project = function (x, y, h) {
      var s = self.state, z = h === 'floor' ? 0 : h === 'top' ? LIFT + HIGH * utility(x, y, s.a, s.r) / utility(SPAN, SPAN, s.a, s.r) : h;
      var p = [x / 5 - 1, z, y / 5 - 1, 1], c = [0, 1, 3].map(function (i) { return M[i] * p[0] + M[4 + i] * p[1] + M[8 + i] * p[2] + M[12 + i]; });
      return [(c[0] / c[2] * 0.5 + 0.5) * W, (0.5 - c[1] / c[2] * 0.5) * H];
    };
    this.draw = function () {
      if (!W || !H) return;
      view(); var s = self.state;
      gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
      var g = rgb(o.ground); gl.clearColor(g[0], g[1], g[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.BLEND); set(surf);
      gl.uniform3fv(surf.u('ground'), g); gl.uniform3fv(surf.u('eye'), eye); gl.uniform1f(surf.u('dim'), o.dim);
      o.ramp.forEach(function (c, i) { gl.uniform3fv(surf.u('c' + i), rgb(c)); });
      gl.uniform1f(surf.u('best'), self.best === undefined ? -1 : self.best);
      gl.bindVertexArray(grid.vao);
      gl.uniform1f(surf.u('flat_'), 1); gl.drawElements(gl.TRIANGLES, grid.n, gl.UNSIGNED_INT, 0);
      gl.uniform1f(surf.u('flat_'), 0); gl.drawElements(gl.TRIANGLES, grid.n, gl.UNSIGNED_INT, 0);
      gl.enable(gl.BLEND); gl.depthMask(false); set(wall); gl.bindVertexArray(strip.vao); gl.drawElements(gl.TRIANGLES, strip.n, gl.UNSIGNED_INT, 0); gl.depthMask(true);
      overlay(s);
    };
    function overlay(s) {
      ink.clearRect(0, 0, W, H); ink.lineCap = 'round';
      var P = self.project, small = W < 480, font = (small ? 13 : 15) + 'px Archivo, system-ui, sans-serif';
      function ln(p, q, w, alpha, dash) { ink.globalAlpha = alpha; ink.strokeStyle = o.line; ink.lineWidth = w; ink.setLineDash(dash || []); ink.beginPath(); ink.moveTo(p[0], p[1]); ink.lineTo(q[0], q[1]); ink.stroke(); ink.setLineDash([]); ink.globalAlpha = 1; }
      ln(P(0, 0, 'floor'), P(10, 0, 'floor'), 1.5, 0.9); ln(P(0, 0, 'floor'), P(0, 10, 'floor'), 1.5, 0.9); ln(P(0, 0, 'floor'), P(0, 0, LIFT + HIGH), 1.5, 0.9);
      if (self.trail.length > 1) {
        for (var i = 1; i < self.trail.length; i++) { var p = P(self.trail[i - 1][0], self.trail[i - 1][1], 'top'), q = P(self.trail[i][0], self.trail[i][1], 'top'); ln(p, q, 2.5, 0.7 * i / self.trail.length); }
      }
      self.points.forEach(function (pt) {
        var top = P(pt.x, pt.y, 'top'), low = P(pt.x, pt.y, 'floor');
        ln(low, top, 1.5, 0.85, [3, 5]);
        ink.fillStyle = o.line; ink.beginPath(); ink.arc(low[0], low[1], 3.5, 0, 7); ink.fill();
        ink.fillStyle = '#fff'; ink.beginPath(); ink.arc(top[0], top[1], pt.name ? 12 : 8, 0, 7); ink.fill();
        ink.fillStyle = pt.colour || PNP.C.redMark; ink.beginPath(); ink.arc(top[0], top[1], pt.name ? 10 : 5.5, 0, 7); ink.fill();
        if (pt.name) { ink.fillStyle = '#fff'; ink.font = '700 12.5px Archivo, system-ui, sans-serif'; ink.textAlign = 'center'; ink.textBaseline = 'middle'; ink.fillText(pt.name, top[0], top[1] + 0.5); }
      });
      if (o.labels) {
        ink.fillStyle = o.line; ink.font = font; ink.textBaseline = 'middle';
        var lab = function (t, at, dx, dy, al) { ink.textAlign = al; ink.fillText(t, at[0] + dx, at[1] + dy); };
        var ex = P(10, 0, 'floor'), ey = P(0, 10, 'floor'), o0 = P(0, 0, 'floor'), up = P(0, 0, LIFT + HIGH);
        lab('good x', ex, 0, ex[1] > o0[1] ? 16 : 18, ex[0] > o0[0] ? 'right' : 'left');
        lab('good y', ey, 0, 18, ey[0] > o0[0] ? 'right' : 'left');
        lab('utility', up, 0, -13, 'center');
      }
    }
    if (window.ResizeObserver) new ResizeObserver(self.resize).observe(box); else window.addEventListener('resize', self.resize);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { self.draw(); });

    self.touched = -1e9;
    if (o.drag) {
      var from = null;
      box.addEventListener('pointerdown', function (e) { from = [e.clientX, e.clientY, self.camera.az, self.camera.el]; box.setPointerCapture(e.pointerId); box.classList.add('dragging'); });
      box.addEventListener('pointermove', function (e) { if (!from) return; self.camera.az = from[2] + (e.clientX - from[0]) * 0.007; if (e.pointerType === 'mouse') self.camera.el = Math.max(0.12, Math.min(1.35, from[3] + (e.clientY - from[1]) * 0.006)); self.touched = performance.now(); self.draw(); });
      ['pointerup', 'pointercancel'].forEach(function (n) { box.addEventListener(n, function () { from = null; box.classList.remove('dragging'); }); });
    }
    self.resize();
  }

  /* Demand, compensated demand and spending for CES utility. s = elasticity of substitution. */
  Surface.demand = function (a, s, px, py, m) {
    if (Math.abs(s - 1) < 1e-3) return { x: a * m / px, y: (1 - a) * m / py };
    var A = Math.pow(a, s) * Math.pow(px, 1 - s), B = Math.pow(1 - a, s) * Math.pow(py, 1 - s), k = A / (A + B);
    return { x: k * m / px, y: (1 - k) * m / py };
  };
  Surface.utility = utility;
  Surface.power = function (s) { return Math.abs(s - 1) < 1e-3 ? 0 : (s - 1) / s; };
  /* The least money that reaches utility u at these prices */
  Surface.expenditure = function (a, s, px, py, u) { var d = Surface.demand(a, s, px, py, 1); return u / utility(d.x, d.y, a, Surface.power(s)); };
  window.Surface = Surface;
})();
