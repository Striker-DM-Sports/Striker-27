/* STRIKER 27 ONLINE - graphics.js : Grafik-Presets, Rasenstruktur, Trikotfalten, Flutlicht-Atmosphäre, FPS-Limit */
(function () {
'use strict';
var S27 = window.S27 = window.S27 || {}, G = S27.Gfx = {}, W = S27.World, T = window.THREE, h = S27.h;
var KEY = 'striker27_gfx';
G.PRESETS = {
  low: { shadow: 0, tex: 0, aa: 0, blur: 0, crowd: 0, fps: 60 },
  medium: { shadow: 2, tex: 1, aa: 1, blur: 0, crowd: 1, fps: 60 },
  high: { shadow: 3, tex: 2, aa: 1, blur: 1, crowd: 2, fps: 60 },
  ultra: { shadow: 3, tex: 2, aa: 3, blur: 2, crowd: 3, fps: 0 }
};
G.cfg = Object.assign({ preset: 'medium' }, G.PRESETS.medium);
try { var sv = JSON.parse(localStorage.getItem(KEY) || 'null'); if (sv) Object.assign(G.cfg, sv); } catch (e) {}
G.save = function () { try { localStorage.setItem(KEY, JSON.stringify(G.cfg)); } catch (e) {} };
function cv(w, hh, fn) { var c = document.createElement('canvas'); c.width = w; c.height = hh; fn(c.getContext('2d'), w, hh); return c; }
var grassBump = null, wrinkle = null;
function grassTex() {
  if (grassBump) return grassBump;
  var c = cv(1024, 666, function (g, w, hh) {
    g.fillStyle = '#808080'; g.fillRect(0, 0, w, hh);
    for (var i = 0; i < 16; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.07)'; g.fillRect(i * w / 16, 0, w / 16, hh); }
    for (i = 0; i < 90000; i++) { var v = 90 + Math.random() * 120; g.strokeStyle = 'rgba(' + v + ',' + v + ',' + v + ',.5)'; g.beginPath(); var x = Math.random() * w, y = Math.random() * hh; g.moveTo(x, y); g.lineTo(x + (Math.random() - .5) * 2, y + 2 + Math.random() * 3); g.stroke(); }
  });
  grassBump = new T.CanvasTexture(c); grassBump.anisotropy = 4; return grassBump;
}
function wrinkleTex() {
  if (wrinkle) return wrinkle;
  var c = cv(128, 128, function (g, w, hh) {
    g.fillStyle = '#808080'; g.fillRect(0, 0, w, hh); g.lineCap = 'round';
    for (var i = 0; i < 26; i++) { var y = Math.random() * hh, a = Math.random() * 6; g.strokeStyle = 'rgba(' + (Math.random() < .5 ? '255,255,255' : '0,0,0') + ',.35)'; g.lineWidth = 1 + Math.random() * 2.2; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * .3, y + Math.sin(a) * 14, w * .6, y - Math.cos(a) * 14, w, y + Math.sin(a) * 10); g.stroke(); }
  });
  wrinkle = new T.CanvasTexture(c); wrinkle.wrapS = wrinkle.wrapT = T.RepeatWrapping; wrinkle.repeat.set(2, 2); return wrinkle;
}
/* Trikotfalten */
var omp = W.makePlayer;
W.makePlayer = function (o) {
  var r = omp.call(W, o);
  if (G.cfg.tex >= 1) { [r.shirtMat, r.shortsMat].forEach(function (m) { m.bumpMap = wrinkleTex(); m.bumpScale = G.cfg.tex >= 2 ? 1.1 : .6; m.roughness = .72; m.needsUpdate = true; }); }
  return r;
};
/* Flutlicht-Atmosphäre: Kamerablitze im Publikum */
function addFlashes(m) {
  if (m._flash) return; var N = 120, pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
  for (var i = 0; i < N; i++) { var side = Math.random() < .6, x = side ? (Math.random() - .5) * 150 : (Math.random() < .5 ? -1 : 1) * (68 + Math.random() * 16), z = side ? (Math.random() < .5 ? -1 : 1) * (46 + Math.random() * 14) : (Math.random() - .5) * 70; pos.set([x, 4 + Math.random() * 11, z], i * 3); }
  var geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('color', new T.BufferAttribute(col, 3));
  var pts = new T.Points(geo, new T.PointsMaterial({ size: .9, vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false }));
  pts.frustumCulled = false; m.scene.add(pts); m._flash = { pts: pts, col: col, geo: geo, N: N };
  var ou = m.update; m.update = function (dt, t) { ou(dt, t); var f = m._flash; if (!f.pts.visible) return; for (var k = 0; k < f.N; k++) { var v = f.col[k * 3]; v = Math.max(0, v - dt * 6); if (Math.random() < dt * (.25 + m.excite * 1.6)) v = 1; f.col[k * 3] = f.col[k * 3 + 1] = f.col[k * 3 + 2] = v; } f.geo.attributes.color.needsUpdate = true; };
}
var lastShadowOn = null;
G.applyScene = function (m) {
  if (!m || !m.scene) return; var c = G.cfg, sz = [0, 1024, 2048, 4096][c.shadow], r = W.renderer;
  if (r) { r.shadowMap.enabled = c.shadow > 0; }
  if (m.sun) { m.sun.castShadow = c.shadow > 0; if (sz) { m.sun.shadow.mapSize.set(sz, sz); if (m.sun.shadow.map) { m.sun.shadow.map.dispose(); m.sun.shadow.map = null; } } }
  if (lastShadowOn !== (c.shadow > 0)) { lastShadowOn = c.shadow > 0; m.scene.traverse(function (o) { if (o.material) { (Array.isArray(o.material) ? o.material : [o.material]).forEach(function (x) { x.needsUpdate = true; }); } }); }
  if (m.pitch) { var mt = m.pitch.material; mt.bumpMap = c.tex >= 1 ? grassTex() : null; mt.bumpScale = c.tex >= 2 ? 1.4 : .7; mt.map.anisotropy = [2, 8, 16][c.tex]; mt.needsUpdate = true; }
  (m.spots || []).forEach(function (s, i) { var on = c.crowd >= 3 && c.shadow >= 3 && i < 2; s.castShadow = on; if (on) { s.shadow.mapSize.set(1024, 1024); s.shadow.bias = -.0005; } });
  (m.crowd || []).forEach(function (cr) { var b = cr.g.children[0], hd = cr.g.children[1]; if (!b) return; if (!b.userData.full) b.userData.full = b.count; if (hd && !hd.userData.full) hd.userData.full = hd.count; var f = c.crowd === 0 ? .4 : 1; b.count = Math.floor(b.userData.full * f); if (hd) { hd.count = Math.floor(hd.userData.full * f); hd.visible = c.crowd >= 1; } });
  if (c.crowd >= 2) { addFlashes(m); m._flash.pts.visible = m.tod !== 'day'; } else if (m._flash) m._flash.pts.visible = false;
  if (m.tod === 'night' && c.crowd >= 2) { m.hemi.intensity = Math.max(m.hemi.intensity, .42); m.spots.forEach(function (s) { s.intensity = Math.max(s.intensity, 2.8); }); }
};
var ob = W.buildMatch;
W.buildMatch = function (o) { var m = ob.call(W, o); G.applyScene(m); return m; };
G.apply = function () {
  var r = W.renderer, c = G.cfg, dpr = window.devicePixelRatio || 1;
  if (r) { r.setPixelRatio([1, Math.min(dpr, 1.25), Math.min(dpr * 1.25, 1.5), Math.min(dpr * 1.5, 1.75)][c.aa]); W.resize(); }
  if (W.match) G.applyScene(W.match);
  if (!c.blur && W.canvas) W.canvas.style.filter = '';
  G.save();
};
G.setPreset = function (p) { G.cfg = Object.assign(G.cfg, G.PRESETS[p], { preset: p }); G.apply(); };
/* FPS-Limit */
var raf = window.requestAnimationFrame.bind(window);
window.requestAnimationFrame = function (cb) {
  if (!G.cfg.fps) return raf(cb); var mine = 0;
  return raf(function w(ts) { var f = G.cfg.fps; if (f && ts - mine < 1000 / f - 2.5) { raf(w); return; } mine = ts; cb(ts); });
};
/* Motion Blur (leichte Weichzeichnung abhängig von Ballgeschwindigkeit) */
setInterval(function () {
  var c = G.cfg; if (!c.blur || !W.canvas) return; var m = S27.Game && S27.Game.match && S27.Game.match(); if (!m || m.paused) { W.canvas.style.filter = ''; return; }
  var sp = Math.hypot(m.ball.vel.x, m.ball.vel.z), b = c.blur * Math.min(1, sp / 28) * .45; W.canvas.style.filter = b > .06 ? 'blur(' + b.toFixed(2) + 'px)' : '';
}, 120);
window.addEventListener('load', function () { setTimeout(G.apply, 50); });
/* Einstellungs-Panel */
G.panel = function (rerender) {
  var c = G.cfg, root = h('div', { class: 'gfx-panel' });
  function row(label, key, items) { return h('div', null, h('h4', null, label), h('div', { class: 'chips' }, items.map(function (it) { return h('button', { class: 'chip' + (c[key] === it[0] ? ' on' : ''), onclick: function () { c[key] = it[0]; c.preset = 'custom'; G.apply(); rerender(); } }, it[1]); }))); }
  root.appendChild(h('h3', null, 'Grafik-Preset'));
  root.appendChild(h('div', { class: 'chips' }, [['low', 'Niedrig'], ['medium', 'Mittel (Standard)'], ['high', 'Hoch'], ['ultra', 'Ultra']].map(function (p) { return h('button', { class: 'chip' + (c.preset === p[0] ? ' on' : ''), onclick: function () { G.setPreset(p[0]); rerender(); } }, p[1]); })));
  root.appendChild(row('Schattenqualität', 'shadow', [[0, 'Aus'], [1, 'Niedrig'], [2, 'Mittel'], [3, 'Hoch']]));
  root.appendChild(row('Texturen (Rasen/Trikotfalten)', 'tex', [[0, 'Niedrig'], [1, 'Mittel'], [2, 'Hoch']]));
  root.appendChild(row('Anti-Aliasing', 'aa', [[0, 'Aus'], [1, 'MSAA'], [2, 'SSAA 1,5×'], [3, 'SSAA 2×']]));
  root.appendChild(row('Motion Blur', 'blur', [[0, 'Aus'], [1, 'Leicht'], [2, 'Stark']]));
  root.appendChild(row('Zuschauer-Details', 'crowd', [[0, 'Niedrig'], [1, 'Mittel'], [2, 'Hoch (+Blitzlicht)'], [3, 'Ultra (+Flutlichtschatten)']]));
  root.appendChild(row('FPS-Limit', 'fps', [[30, '30'], [60, '60'], [120, '120'], [0, 'Unbegrenzt']]));
  root.appendChild(h('p', { class: 'muted' }, 'Einstellungen werden dauerhaft gespeichert.'));
  return root;
};
})();
