/* emotion-worker.js: the three models of the emotion project, beside the page instead of inside it, so that the page never stutters.
   Pictures and sounds come in from the same page, and only numbers go back. Nothing is sent to anybody. */
'use strict';
importScripts('emotion.js', 'emotion-data.js');
var E = self.PNP_EMOTION.open(self.PNP_EMOTIONDATA), last = null;
self.postMessage({ ready: true, space: self.PNP_EMOTIONDATA.space });
self.onmessage = function (e) {
  var m = e.data, out = { id: m.id };
  if (m.job === 'face') {
    // first look near the last face, then everywhere
    var W = m.W, H = m.H, g = new Float32Array(W * H), d = m.data, i; for (i = 0; i < g.length; i++) g[i] = 0.299 * d[4 * i] + 0.587 * d[4 * i + 1] + 0.114 * d[4 * i + 2];
    var from = m.from || { x: 0, y: 0, w: W, h: H }, box = null;
    if (last && m.W === last.W) { var pad = last.size * 0.45, x0 = Math.max(from.x, Math.floor(last.x - pad)), y0 = Math.max(from.y, Math.floor(last.y - pad)), x1 = Math.min(from.x + from.w, Math.ceil(last.x + last.size + pad)), y1 = Math.min(from.y + from.h, Math.ceil(last.y + last.size + pad)); box = look(g, W, x0, y0, x1 - x0, y1 - y0, last.size * 0.7); }
    if (!box) box = look(g, W, from.x, from.y, from.w, from.h, m.least || 40);
    last = box && { x: box.x, y: box.y, size: box.size, W: W }; out.box = box; if (box) out.p = E.face(E.crop(g, W, H, box));
  } else if (m.job === 'calm') { var v = E.voice(E.picture(m.sound)); out.own = v && Array.from(v.own); out.long = v && v.long; }
  else if (m.job === 'tone') { out.p = E.tone(m.sound, m.calm); }
  else if (m.job === 'words') { var w = E.say(m.text); out.p = w.known.length ? w.p : null; out.known = w.known; }
  self.postMessage(out);
};
function look(g, W, x, y, w, h, least) {
  if (w < 30 || h < 30) return null; var cut = new Float32Array(w * h); for (var j = 0; j < h; j++) cut.set(g.subarray((y + j) * W + x, (y + j) * W + x + w), j * w);
  var b = E.find(cut, w, h, least)[0]; return b ? { x: b.x + x, y: b.y + y, size: b.size } : null;
}
