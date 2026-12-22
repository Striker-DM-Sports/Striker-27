/* STRIKER 27 ONLINE - gamepad.js : Gamepad-API, Layouts (PS/Xbox/Switch), Custom-Binding, Menü-Navigation, Haptik, Skip */
(function () {
'use strict';
var S27 = window.S27 = window.S27 || {}, Ext = S27.Ext = S27.Ext || {}, Pad = S27.Pad = {}, h = S27.h;
var KEY = 'striker27_pad';
Pad.ACTIONS = [['pass', 'Passen'], ['through', 'Steilpass'], ['cross', 'Flanke / Langer Ball / Grätsche'], ['shoot', 'Schuss / Zweikampf-Pressing'], ['sprint', 'Sprinten'], ['switch', 'Spielerwechsel'], ['tacticUp', 'Taktik offensiver'], ['tacticDown', 'Taktik defensiver'], ['menu', 'Skip (Cutscene) / Pause']];
Pad.DEF_MAP = { pass: 0, through: 3, cross: 2, shoot: 1, sprint: 7, switch: 4, tacticUp: 5, tacticDown: 6, menu: 9 };
Pad.ENGINE = { pass: 'f', through: 'c', cross: 'q', shoot: 'e', sprint: 'Shift', switch: 'm', tacticUp: '+', tacticDown: '-' };
Pad.KB_ACTIONS = [['pass', 'Passen'], ['through', 'Steilpass'], ['cross', 'Flanke'], ['shoot', 'Schuss'], ['slide', 'Grätsche'], ['sprint', 'Sprinten'], ['switch', 'Spielerwechsel'], ['skip', 'Skip'], ['pause', 'Pause']];
Pad.KB_DEF = { pass: 'f', through: 'c', cross: 'q', shoot: 'e', slide: 'y', sprint: 'Shift', switch: 'm', skip: 'v', pause: 'Escape' };
Pad.cfg = { layout: 'auto', axes: [0,1,2,3], swapNintendo: false, map: {}, kb: {}, dead: .22, rumble: true };
try { var sv = JSON.parse(localStorage.getItem(KEY) || 'null'); if (sv) for (var k in sv) Pad.cfg[k] = sv[k]; } catch (e) {}
Pad.save = function () { try { localStorage.setItem(KEY, JSON.stringify(Pad.cfg)); } catch (e) {} };
function logical(i) { return Pad.layout() === 'nintendo' && Pad.cfg.swapNintendo && i < 4 ? [1, 0, 3, 2][i] : i; }
function bmap(a) { return Pad.cfg.map[a] != null ? Pad.cfg.map[a] : logical(Pad.DEF_MAP[a]); }
Pad.gp = null; Pad.detected = 'xbox'; Pad.ls = { x: 0, y: 0 }; Pad.rs = { x: 0, y: 0 }; Pad.down = {}; Pad.pressedNow = [];
var LAB = {
  ps: ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'Share', 'Options', 'L3', 'R3', 'D↑', 'D↓', 'D←', 'D→'],
  xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menü', 'LS', 'RS', 'D↑', 'D↓', 'D←', 'D→'],
  nintendo: ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', '−', '+', 'LS', 'RS', 'D↑', 'D↓', 'D←', 'D→']
};
Pad.layout = function () { return Pad.cfg.layout === 'auto' ? Pad.detected : Pad.cfg.layout; };
Pad.label = function (i) { return (LAB[Pad.layout()] || LAB.xbox)[i] || ('Taste ' + i); };
function detect(id) { id = (id || '').toLowerCase(); if (/054c|dualsense|dualshock|playstation|ps4|ps5|wireless controller/.test(id)) return 'ps'; if (/nintendo|057e|switch|joy-con|spectra|nsw/.test(id)) return 'nintendo'; return 'xbox'; }
/* ---------- Haptik ---------- */
Pad.rumble = function (strong, weak, ms) {
  if (!Pad.cfg.rumble || !Pad.gp) return;
  try { var g = navigator.getGamepads()[Pad.gp.index]; var a = g && (g.vibrationActuator || (g.hapticActuators && g.hapticActuators[0])); if (!a) return;
    if (a.playEffect) a.playEffect('dual-rumble', { startDelay: 0, duration: ms || 200, weakMagnitude: weak || 0, strongMagnitude: strong || 0 }); else if (a.pulse) a.pulse(strong || .5, ms || 200); } catch (e) {}
};
function hookAudio() {
  var A = S27.Audio; if (!A || A._padHook) return; A._padHook = true; var os = A.sfx;
  A.sfx = function (n) { try { var m = S27.Game && S27.Game.match(); if (m || n === 'ok') { if (n === 'post') Pad.rumble(1, .6, 380); else if (n === 'foul') Pad.rumble(.5, .9, 320); else if (n === 'goal') Pad.rumble(.9, 1, 900); else if (n === 'net') Pad.rumble(.5, .3, 300); else if (n === 'tackle') Pad.rumble(.45, .2, 160); else if (n === 'save') Pad.rumble(.3, .6, 200); else if (n === 'whistle3') Pad.rumble(.4, .4, 400); } } catch (e) {} return os.apply(A, arguments); };
}
/* ---------- Tastatur-Umbelegung (Capture-Phase) ---------- */
var kbBlock = {}, kbRev = {};
function nk(e) { return e.key.length === 1 ? e.key.toLowerCase() : e.key; }
function rebuildKb() {
  kbRev = {}; kbBlock = {};
  Pad.KB_ACTIONS.forEach(function (a) { var id = a[0], def = Pad.KB_DEF[id], cur = Pad.cfg.kb[id] || def; if (cur !== def) { kbRev[cur] = def; } });
  Pad.KB_ACTIONS.forEach(function (a) { var id = a[0], def = Pad.KB_DEF[id], cur = Pad.cfg.kb[id] || def; if (cur !== def && !kbRev[def]) kbBlock[def] = true; });
}
function kbHandler(type) { return function (e) {
  if (!e.isTrusted || !S27.Game || !S27.Game.match()) return; var k = nk(e);
  if (Pad.capturing) return;
  if (kbRev[k]) { e.stopImmediatePropagation(); e.preventDefault(); document.body.dispatchEvent(new KeyboardEvent(type, { key: kbRev[k], bubbles: true, cancelable: true })); }
  else if (kbBlock[k]) { e.stopImmediatePropagation(); }
}; }
window.addEventListener('keydown', kbHandler('keydown'), true); window.addEventListener('keyup', kbHandler('keyup'), true);
rebuildKb();
/* ---------- Emission ---------- */
var held = {}, ref = {};
function emit(type, key) { document.body.dispatchEvent(new KeyboardEvent(type, { key: key, bubbles: true, cancelable: true })); }
function keyDown(k) { ref[k] = (ref[k] || 0) + 1; if (ref[k] === 1) emit('keydown', k); }
function keyUp(k) { if (!ref[k]) return; ref[k]--; if (ref[k] === 0) emit('keyup', k); }
function tap(k) { emit('keydown', k); setTimeout(function () { emit('keyup', k); }, 40); }
var dirKeys = { w: 0, a: 0, s: 0, d: 0 }, acc = { x: 0, z: 0 };
var C8 = []; for (var i = 0; i < 8; i++) { var an = i * Math.PI / 4; C8.push({ x: Math.round(Math.sin(an) * 1000) / 1000, z: -Math.round(Math.cos(an) * 1000) / 1000 }); }
function setDir(c) { var want = { w: c.z < -.3, s: c.z > .3, a: c.x < -.3, d: c.x > .3 }; for (var k in want) { if (want[k] && !dirKeys[k]) { dirKeys[k] = 1; keyDown(k); } else if (!want[k] && dirKeys[k]) { dirKeys[k] = 0; keyUp(k); } } }
function moveStick(x, z, active) {
  if (!active) { acc.x = acc.z = 0; setDir({ x: 0, z: 0 }); return; }
  var l = Math.sqrt(x * x + z * z) || 1, ex = x / l, ez = z / l; acc.x += ex; acc.z += ez;
  var best = null, bd = 1e9; C8.forEach(function (c) { var d = (acc.x - c.x) * (acc.x - c.x) + (acc.z - c.z) * (acc.z - c.z); if (d < bd) { bd = d; best = c; } });
  acc.x -= best.x; acc.z -= best.z; setDir(best);
}
/* ---------- Kontext ---------- */
function gm() { return S27.Game && S27.Game.match && S27.Game.match(); }
function offense() { var m = gm(); if (!m) return true; var o = m.ball.owner; if (o) return o.team === 0; var c = m.ctrl; return !!(c && Math.hypot(c.x - m.ball.pos.x, c.z - m.ball.pos.z) < 1.6); }
function cutsceneLike() { if (Pad.forceCS) return true; var m = gm(); return !!(m && (m.cutscene || ['REPLAY', 'GOAL', 'HALFTIME', 'FOUL'].indexOf(m.state) >= 0)); }
function root() {
  var ml = document.getElementById('modal-layer'); if (ml && ml.children.length) return ml.lastElementChild;
  var o = document.querySelector('.s27-overlay,.transfer-overlay'); if (o) return o;
  var hp = document.getElementById('hud-pause'); if (hp && hp.style.display === 'flex') return hp;
  return document.getElementById('ui');
}
function mode() { if (Pad.forceGame) return 'game'; var m = gm(); if (!m) return 'menu'; var r = root(); if (m.paused || (r && r.id !== 'ui' && r.offsetParent !== null && r.id !== 'hud-pause' ? true : false)) return 'menu'; var hp = document.getElementById('hud-pause'); if (hp && hp.style.display === 'flex') return 'menu'; return 'game'; }
/* ---------- Menü-Navigation ---------- */
function vis(e) { var r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2 && getComputedStyle(e).visibility !== 'hidden' && !e.disabled; }
function cands(rt) { return [].slice.call(rt.querySelectorAll('button,input,select,.chip,a[href]')).filter(vis); }
var focusEl = null;
function setFocus(e) { if (focusEl) focusEl.classList.remove('gp-focus'); focusEl = e; if (e) { e.classList.add('gp-focus'); try { e.focus({ preventScroll: true }); e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (x) {} } }
function navigate(dx, dy) {
  var rt = root(); if (!rt) return; var list = cands(rt); if (!list.length) return;
  if (!focusEl || list.indexOf(focusEl) < 0) { var pre = list.filter(function (e) { return e.classList.contains('primary') || e.classList.contains('on'); })[0]; setFocus(pre || list[0]); return; }
  var f = focusEl;
  if (dy === 0 && f.tagName === 'INPUT' && f.type === 'range') { var st = +f.step || 1, v = +f.value + dx * st * (f.max - f.min > 20 ? 5 : 1); f.value = Math.max(+f.min, Math.min(+f.max, v)); f.dispatchEvent(new Event('input', { bubbles: true })); f.dispatchEvent(new Event('change', { bubbles: true })); return; }
  if (dy === 0 && f.tagName === 'SELECT') { f.selectedIndex = Math.max(0, Math.min(f.options.length - 1, f.selectedIndex + dx)); f.dispatchEvent(new Event('change', { bubbles: true })); return; }
  var a = f.getBoundingClientRect(), cx = a.left + a.width / 2, cy = a.top + a.height / 2, best = null, bs = 1e9;
  list.forEach(function (c) { if (c === f) return; var r = c.getBoundingClientRect(), x = r.left + r.width / 2 - cx, y = r.top + r.height / 2 - cy, along = x * dx + y * dy; if (along < 3) return; var perp = Math.abs(x * dy - y * dx); var sc = along + perp * 2.4; if (sc < bs) { bs = sc; best = c; } });
  if (best) { setFocus(best); S27.Audio && S27.Audio.sfx('click'); }
}
function confirm() {
  var f = focusEl; if (!f || !document.body.contains(f)) return navigate(0, 0);
  if (f.tagName === 'SELECT') { f.selectedIndex = (f.selectedIndex + 1) % f.options.length; f.dispatchEvent(new Event('change', { bubbles: true })); return; }
  if (f.tagName === 'INPUT' && (f.type === 'text' || f.type === 'number')) { f.focus(); return; }
  f.click(); setTimeout(function () { if (!document.body.contains(focusEl)) focusEl = null; }, 30);
}
function back() {
  var rt = root(); if (!rt) return; var bs = [].slice.call(rt.querySelectorAll('button')).filter(vis);
  var b = bs.filter(function (x) { return /^\s*←|zurück|abbrechen|schließen|^nein/i.test(x.textContent); })[0];
  if (b) { b.click(); focusEl = null; return; } if (gm()) tap('Escape');
}
function tabShift(d) { var tabs = [].slice.call(document.querySelectorAll('.tab,.hub-tab')).filter(vis); if (tabs.length < 2) return; var i = tabs.findIndex(function (t) { return t.classList.contains('on'); }); var t = tabs[(i + d + tabs.length) % tabs.length]; if (t) { t.click(); focusEl = null; } }
/* ---------- Polling ---------- */
var prevB = [], rep = { t: 0, dir: '' }, holdA = 0, flick = { on: false }, lastMode = 'menu', skipEl = null;
function rawIndex(g, i) {
  if (g.mapping === 'standard' || Pad.layout() !== 'nintendo') return i;
  var raw = [1,0,3,2,4,5,6,7,8,9,10,11,12,13,14,15,16];
  return raw[i] == null ? i : raw[i];
}
function btn(g, i) { var b = g.buttons[rawIndex(g, i)]; return b ? (b.pressed || b.value > .45) : false; }
function dz(v) { var d = Pad.cfg.dead; return Math.abs(v) < d ? 0 : (v - Math.sign(v) * d) / (1 - d); }
function poll() {
  var gps = navigator.getGamepads ? navigator.getGamepads() : [], g = null;
  for (var i = 0; i < gps.length; i++) if (gps[i] && gps[i].connected) { g = gps[i]; break; }
  if (!g) { if (Pad.gp) { releaseAll(); Pad.gp = null; Pad.ls.x = Pad.ls.y = Pad.rs.x = Pad.rs.y = 0; Pad.down = []; prevB = []; } return; }
  if (!Pad.gp || Pad.gp.index !== g.index) { releaseAll(); prevB = []; Pad.gp = g; Pad.detected = detect(g.id); try { S27.UI && S27.UI.notify('🎮 Controller verbunden: ' + g.id.split('(')[0].trim().slice(0, 40) + ' (' + Pad.label(0) + '/' + Pad.label(1) + ')'); } catch (e) {} }
  Pad.gp = g; var ax = g.axes, ai = Pad.cfg.axes || [0,1,2,3], lx = dz(ax[ai[0]] || 0), ly = dz(ax[ai[1]] || 0), rx = dz(ax[ai[2]] || 0), ry = dz(ax[ai[3]] || 0);
  Pad.ls.x = lx; Pad.ls.y = ly; Pad.rs.x = rx; Pad.rs.y = ry;
  var cur = []; for (var b = 0; b < 17; b++) cur[b] = btn(g, b); Pad.down = cur;
  var edge = function (b) { return cur[b] && !prevB[b]; }, rel = function (b) { return !cur[b] && prevB[b]; };
  if (Pad.capturing) { for (var q = 0; q < 17; q++) if (edge(q)) { var cb = Pad.capturing; Pad.capturing = null; cb(q); } prevB = cur; return; }
  var md = mode(); if (md !== lastMode) { if (md === 'game') { setFocus(null); } else { releaseAll(); } lastMode = md; }
  var any = cur.some(function (x) { return x; }) || lx || ly; if (any && md === 'game') hideFocus();
  if (md === 'menu') {
    var dx = (cur[15] ? 1 : 0) - (cur[14] ? 1 : 0) || (Math.abs(lx) > .55 ? Math.sign(lx) : 0), dy = (cur[13] ? 1 : 0) - (cur[12] ? 1 : 0) || (Math.abs(ly) > .55 ? Math.sign(ly) : 0);
    var dk = dx + ',' + dy, now = performance.now();
    if ((dx || dy) && (dk !== rep.dir || now > rep.t)) { navigate(dx, dy); rep.t = now + (dk !== rep.dir ? 380 : 120); rep.dir = dk; } else if (!dx && !dy) rep.dir = '';
    if (edge(logical(0))) confirm(); if (edge(logical(1))) back(); if (edge(4)) tabShift(-1); if (edge(5)) tabShift(1);
    if (edge(9) && gm()) tap('Escape'); if (edge(9) && !gm()) { var rt = root(), pb = rt && rt.querySelector('.btn.primary'); if (pb && vis(pb)) pb.click(); }
    var rt2 = root(); if (rt2 && rt2.scrollBy && Math.abs(ry) > .3) { var sc = rt2.querySelector('.hub-panel,.scroll') || rt2; sc.scrollTop += ry * 18; }
  } else {
    var ml = gm(), act = Math.abs(lx) + Math.abs(ly) > 0, cs = cutsceneLike();
    /* Analog movement is read directly by the match engine. */
    if (!act) setDir({ x: 0, z: 0 });
    Pad.ACTIONS.forEach(function (a) {
      var id = a[0], bi = bmap(id), name = id;
      if (edge(bi)) {
        if (id === 'menu') { if (cs) tap('v'); else tap('Escape'); return; }
        var key = Pad.ENGINE[id];
        if (id === 'cross') key = offense() ? 'q' : 'y'; if (id === 'shoot') key = offense() ? 'e' : 'Shift';
        held[id] = key; if (key === 'y') tap('y'); else keyDown(key);
      } else if (rel(bi) && held[id]) { var k2 = held[id]; held[id] = null; if (k2 !== 'y') keyUp(k2); }
    });
    if (cs && cur[bmap('pass')]) { holdA += 1; if (holdA === 60) { tap('v'); showSkip(0); } else showSkip(holdA / 60); } else { holdA = 0; showSkip(0); }
    var mag = Math.sqrt(rx * rx + ry * ry);
    if (mag > .85 && !flick.on) { flick.on = true; if (Ext.skill) Ext.skill(rx, ry); } else if (mag < .5) flick.on = false;
  }
  prevB = cur;
}
function releaseAll() { for (var k in ref) { while (ref[k] > 0) keyUp(k); } held = {}; dirKeys = { w: 0, a: 0, s: 0, d: 0 }; }
function hideFocus() { if (focusEl) { focusEl.classList.remove('gp-focus'); } }
function showSkip(p) { if (!skipEl) { skipEl = h('div', { class: 'gp-skip' }, h('i')); document.body.appendChild(skipEl); } skipEl.style.display = p > 0 ? 'block' : 'none'; skipEl.firstChild.style.width = Math.min(100, p * 100) + '%'; }
window.addEventListener('gamepadconnected', function () { poll(); });
setInterval(poll, 8);
document.addEventListener('mousemove', function () { if (focusEl) focusEl.classList.remove('gp-focus'); });
hookAudio(); window.addEventListener('load', hookAudio);
/* ---------- Einstellungs-UI ---------- */
Pad.capture = function (cb) { Pad.capturing = cb; };
function kbCapture(cb) { Pad.capturing = true; function kd(e) { e.preventDefault(); e.stopImmediatePropagation(); window.removeEventListener('keydown', kd, true); Pad.capturing = null; cb(nk(e)); } window.addEventListener('keydown', kd, true); }
Pad.panel = function (rerender) {
  var c = Pad.cfg, root = h('div', { class: 'pad-panel' });
  function chips(items, cur, fn) { return h('div', { class: 'chips' }, items.map(function (it) { return h('button', { class: 'chip' + (it[0] === cur ? ' on' : ''), onclick: function () { fn(it[0]); Pad.save(); rerender(); } }, it[1]); })); }
  root.appendChild(h('div', { class: 'msg' }, Pad.gp ? '🎮 Verbunden: ' + Pad.gp.id.slice(0, 60) + ' · erkannt als ' + ({ ps: 'PlayStation', xbox: 'Xbox', nintendo: 'Nintendo' }[Pad.detected]) : '🎮 Kein Controller erkannt – schließe einen an und drücke eine Taste (Plug & Play).'));
  root.appendChild(h('h3', null, 'Button-Layout'));
  root.appendChild(chips([['auto', 'Automatisch'], ['ps', 'PlayStation (✕ ○ □ △)'], ['xbox', 'Xbox (A B X Y)'], ['nintendo', 'Nintendo']], c.layout, function (v) { c.layout = v; }));
  root.appendChild(h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: !!c.swapNintendo, onchange: function (e) { c.swapNintendo = e.target.checked; Pad.save(); rerender(); } }), ' Nintendo A/B und X/Y tauschen'));
  if (Pad.gp) {
    root.appendChild(h('h3', null, 'Stick-Achsen'));
    ['Links horizontal', 'Links vertikal', 'Rechts horizontal', 'Rechts vertikal'].forEach(function (name, i) {
      var select = h('select', { onchange: function (e) {
        c.axes = c.axes || [0,1,2,3]; c.axes[i] = +e.target.value; Pad.save();
      } });
      for (var j = 0; j < Pad.gp.axes.length; j++) {
        var opt = h('option', { value: j }, 'Achse ' + (j + 1));
        opt.selected = (c.axes || [0,1,2,3])[i] === j; select.appendChild(opt);
      }
      root.appendChild(h('label', { class: 'chk' }, name + ' ', select));
    });
  }
  root.appendChild(h('h3', null, 'Controller-Tasten umbelegen'));
  var tb = h('table', { class: 'keys' });
  Pad.ACTIONS.forEach(function (a) { var btnEl = h('button', { class: 'btn mini', onclick: function () { btnEl.textContent = '… Taste am Controller drücken …'; Pad.capture(function (i) { c.map[a[0]] = i; Pad.save(); rerender(); }); } }, Pad.label(bmap(a[0]))); tb.appendChild(h('tr', null, h('td', null, a[1]), h('td', null, btnEl))); });
  root.appendChild(tb);
  root.appendChild(h('h3', null, 'Tastatur umbelegen'));
  var tk = h('table', { class: 'keys' });
  Pad.KB_ACTIONS.forEach(function (a) { var cur = c.kb[a[0]] || Pad.KB_DEF[a[0]]; var b = h('button', { class: 'btn mini', onclick: function () { b.textContent = '… Taste drücken …'; kbCapture(function (k) { if (k === 'Escape' && a[0] !== 'pause') { rerender(); return; } c.kb[a[0]] = k; Pad.save(); rebuildKb(); rerender(); }); } }, cur === ' ' ? 'Leertaste' : cur); tk.appendChild(h('tr', null, h('td', null, a[1]), h('td', null, b))); });
  root.appendChild(tk);
  root.appendChild(h('h3', null, 'Stick-Totzone ' + Math.round(c.dead * 100) + '%'));
  root.appendChild(h('input', { type: 'range', min: .05, max: .5, step: .01, value: c.dead, oninput: function (e) { c.dead = +e.target.value; Pad.save(); } }));
  root.appendChild(h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: c.rumble, onchange: function (e) { c.rumble = e.target.checked; Pad.save(); } }), ' Vibration (Pfosten, Fouls, Tore)'));
  root.appendChild(h('div', { class: 'row' }, h('button', { class: 'btn', onclick: function () { Pad.rumble(1, 1, 500); } }, '📳 Vibration testen'), h('button', { class: 'btn danger', onclick: function () { c.map = {}; c.kb = {}; c.axes = [0,1,2,3]; c.swapNintendo = false; Pad.save(); rebuildKb(); rerender(); } }, 'Standard wiederherstellen')));
  return root;
};
Pad.defaultTable = function () {
  var rows = [['Passen', 0], ['Steilpass', 3], ['Flanke / Langer Ball / Grätsche (def.)', 2], ['Schuss / Zweikampf-Pressing (def.)', 1], ['Sprinten', 7], ['Spielerwechsel', 4]];
  return h('table', { class: 'keys' }, rows.map(function (r) { return h('tr', null, h('td', null, h('kbd', null, Pad.label(r[1]))), h('td', null, r[0])); }), h('tr', null, h('td', null, h('kbd', null, 'L-Stick')), h('td', null, '360°-Bewegung & Dribbeln')), h('tr', null, h('td', null, h('kbd', null, 'R-Stick')), h('td', null, 'Skill-Moves · Elfmeter: Effet / Torwart')), h('tr', null, h('td', null, h('kbd', null, Pad.label(9))), h('td', null, 'Skip / Pause')));
};
window.addEventListener('load', function () { var o = S27.controlsTable; if (o && !o._pad) { S27.controlsTable = function () { return h('div', null, o(), h('h3', null, '🎮 Controller (' + Pad.layout().toUpperCase() + ')'), Pad.defaultTable()); }; S27.controlsTable._pad = true; } });
})();
