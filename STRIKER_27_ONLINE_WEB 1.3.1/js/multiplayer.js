/* STRIKER 27 ONLINE - multiplayer.js : Serverloser P2P-Modus via PeerJS/WebRTC – Raum-Code 00001–100000, 3 Modi, unendliche Rematches */
(function () {
'use strict';
var S27 = window.S27 = window.S27 || {}, MP = S27.MP = {}, h = S27.h, UI = S27.UI, DB = S27.DB, G = S27.Game, W = S27.World, Au = S27.Audio, C = S27.Career, Pens = S27.Pens, Pad = S27.Pad, T = window.THREE, K = S27.Keys;
var s = MP.s = { peer: null, conn: null, role: null, code: null, mode: 'simple', myClub: null, oppClub: null, last: null, in: null, c2: null, evq: [], sfx: [], snapT: 0, snapN: 0 };
var MODES = [['simple', 'EINFACHES SPIEL', '90 Min. + Nachspielzeit'], ['long', 'LONG GAME', '90 Min. + Verlängerung + Elfmeterschießen'], ['penalty', 'PENALTY ELEVEN', 'Direktes Online-Elfmeterschießen']];
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function send(d) { try { if (s.conn && s.conn.open) { if (d.t === 'snap' && s.conn.dataChannel && s.conn.dataChannel.bufferedAmount > 64000) return; s.conn.send(d); } } catch (e) {} }
function net() { return { send: send }; }
function genCode() { return String(1 + Math.floor(Math.random() * 100000)).padStart(5, '0'); }
/* ---------- Verbindung ---------- */
function reset() { try { if (s.conn) s.conn.close(); } catch (e) {} try { if (s.peer) s.peer.destroy(); } catch (e) {} s.peer = s.conn = s.role = s.code = null; s.oppClub = null; s.last = null; s.inLobby = false; }
MP.leave = function () { viewerStop(); if (G.match()) G.stop(true); reset(); UI.mainMenu(); };
var peerLoading = false, peerWaiters = [];
function needPeer(retry) {
  if (typeof Peer !== 'undefined') return true;
  peerWaiters.push(retry);
  if (peerLoading) return false;
  peerLoading = true; UI.loading(true, 'Online-Modul wird geladen...');
  var script = document.createElement('script');
  script.src = 'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js';
  script.onload = function () {
    peerLoading = false; UI.loading(false);
    var list = peerWaiters.splice(0);
    if (typeof Peer !== 'undefined' && list.length) list[list.length - 1]();
    else UI.notify('Online-Modul konnte nicht geladen werden.');
  };
  script.onerror = function () {
    peerLoading = false; peerWaiters = []; UI.loading(false);
    UI.notify('Online-Modul nicht erreichbar. Bitte Internetverbindung pruefen.');
    script.remove();
  };
  document.head.appendChild(script); return false;
}
MP.host = function () {
  if (!needPeer(MP.host)) return; reset(); var tries = 0; UI.loading(true, 'Lobby wird erstellt…');
  (function open() {
    var code = genCode(), p = new Peer('striker27-' + code, { debug: 0 });
    p.on('open', function () { UI.loading(false); s.peer = p; s.code = code; s.role = 'host'; MP.lobby(); });
    p.on('error', function (e) { if (e.type === 'unavailable-id' && tries++ < 10) { try { p.destroy(); } catch (x) {} open(); } else { UI.loading(false); UI.notify('Verbindungsfehler: ' + e.type); } });
    p.on('connection', function (c) { if (s.conn && s.conn.open) { c.on('open', function () { c.send({ t: 'full' }); setTimeout(function () { c.close(); }, 300); }); return; } s.conn = c; wire(c); });
  })();
};
MP.join = function (code) {
  if (!needPeer(function () { MP.join(code); })) return; code = String(code || '').replace(/\D/g, ''); if (!code) return UI.notify('Bitte Raum-Code eingeben.'); code = code.padStart(5, '0'); reset(); UI.loading(true, 'Verbinde mit Raum ' + code + '…');
  var p = new Peer({ debug: 0 }), to = setTimeout(function () { UI.loading(false); UI.notify('Zeitüberschreitung – Raum nicht gefunden.'); try { p.destroy(); } catch (e) {} }, 12000);
  p.on('open', function () { s.peer = p; var c = p.connect('striker27-' + code, { reliable: true, serialization: 'json' }); s.conn = c; s.code = code; s.role = 'guest'; wire(c); c.on('open', function () { clearTimeout(to); UI.loading(false); }); });
  p.on('error', function (e) { clearTimeout(to); UI.loading(false); UI.notify(e.type === 'peer-unavailable' ? 'Raum ' + code + ' existiert nicht.' : 'Fehler: ' + e.type); });
};
function wire(c) {
  c.on('open', function () { if (s.role === 'host') send({ t: 'lobby', mode: s.mode, club: s.myClub }); else { if (s.myClub) send({ t: 'club', id: s.myClub }); MP.lobby(); } if (s.role === 'host') { UI.notify('Mitspieler ist beigetreten!'); MP.lobby(); } });
  c.on('data', onData); c.on('close', function () { if (s.conn !== c) return; UI.notify('Verbindung getrennt.'); viewerStop(); if (G.match()) G.stop(true); reset(); UI.mainMenu(); });
}
function onData(d) {
  if (!d || !d.t) return;
  switch (d.t) {
    case 'full': UI.notify('Raum ist bereits voll.'); reset(); UI.mainMenu(); break;
    case 'club': s.oppClub = d.id; if (s.inLobby) MP.lobby(); break;
    case 'lobby': s.mode = d.mode; s.oppClub = d.club; if (s.inLobby) MP.lobby(); break;
    case 'start': G.match() && G.stop(true); viewerStop(); launch(d); break;
    case 'init': viewerStart(d); break;
    case 'snap': viewerSnap(d); break;
    case 'sub': S27.Ext.speak(d.l, d.i); break;
    case 'pen': if (Pens.cur) Pens.cur.handle(d); else (s.penBuf = s.penBuf || []).push(d); break;
    case 'pens_start': G.match() && G.stop(true); viewerStop(); startPens({ home: d.home, away: d.away, seed: d.seed, hm: d.hm, mode: 'long' }, 1); break;
    case 'in': s.in = d; (d.ev || []).forEach(function (e) { s.evq.push(e); }); break;
    case 'end': viewerStop(); if (G.match() && !G.match().cfg.penaltyOnly) G.stop(true); s.last = d.res; if (!G.match()) MP.lobby(); break;
    case 'quit': viewerStop(); if (G.match()) G.stop(true); UI.notify('Der Gegner hat das Spiel beendet.'); MP.lobby(); break;
  }
}
/* ---------- UI ---------- */
MP.menu = function () {
  UI.bg('menu'); var inp = h('input', { type: 'text', maxlength: 6, placeholder: 'Code 00001–100000', style: 'width:12em;font-size:1.3em;text-align:center' });
  var root = h('div', { class: 'screen center-screen' }, h('div', { class: 'panel wide' }, h('h2', null, '🌐 ONLINE-MULTIPLAYER'), h('p', { class: 'muted' }, 'Serverlos per WebRTC (PeerJS) – ohne Registrierung. Einer erstellt eine Lobby, der andere tritt mit dem Raum-Code bei. Rematches sind unbegrenzt möglich.'),
    h('div', { class: 'cols2' }, h('div', { class: 'card' }, h('h3', null, 'Lobby erstellen'), h('p', { class: 'muted' }, 'Du erhältst einen zufälligen Raum-Code.'), h('button', { class: 'btn primary big', onclick: MP.host }, 'ONLINE-LOBBY ERSTELLEN')),
      h('div', { class: 'card' }, h('h3', null, 'Lobby beitreten'), inp, h('div', { class: 'row' }, h('button', { class: 'btn primary big', onclick: function () { MP.join(inp.value); } }, 'LOBBY BEITRETEN')))),
    h('button', { class: 'btn ghost', onclick: UI.mainMenu }, '← Zurück')));
  UI.screen(root);
};
MP.lobby = function (res) {
  s.inLobby = true; UI.bg('menu'); var host = s.role === 'host', mine = s.myClub && DB.club(s.myClub), opp = s.oppClub && DB.club(s.oppClub), conn = s.conn && s.conn.open;
  function pickClub() { UI.teamSelect({ title: 'Online – Dein Verein' }, function (id) { s.myClub = id; send(host ? { t: 'lobby', mode: s.mode, club: id } : { t: 'club', id: id }); MP.lobby(); }, function () { MP.lobby(); }); }
  var last = s.last || res; var lastBox = last ? h('div', { class: 'card' }, h('h3', null, 'Letztes Ergebnis'), h('div', { class: 'ev-name' }, last.score ? last.score[0] + ' : ' + last.score[1] + (last.pen ? ' (n.E. ' + last.pen[0] + ':' + last.pen[1] + ')' : '') : '')) : null;
  var root = h('div', { class: 'screen center-screen' }, h('div', { class: 'panel wide' }, h('h2', null, 'ONLINE-LOBBY'),
    h('div', { class: 'code-box' }, h('span', null, 'RAUM-CODE'), h('b', null, s.code), h('button', { class: 'btn mini', onclick: function () { try { navigator.clipboard.writeText(s.code); UI.notify('Code kopiert'); } catch (e) {} } }, '⧉ kopieren')),
    h('div', { class: 'cols2' }, h('div', { class: 'card' }, h('h3', null, host ? 'Du (Host)' : 'Du (Gast)'), mine ? h('div', { class: 'tn' }, C.badge(mine, true), mine.name) : h('div', { class: 'muted' }, 'Noch kein Verein'), h('button', { class: 'btn', onclick: pickClub }, mine ? 'Verein ändern' : 'Verein wählen')),
      h('div', { class: 'card' }, h('h3', null, host ? 'Gast' : 'Host'), conn ? (opp ? h('div', { class: 'tn' }, C.badge(opp, true), opp.name) : h('div', { class: 'muted' }, 'verbunden – wählt Verein …')) : h('div', { class: 'muted' }, '⏳ Warte auf Mitspieler – gib ihm den Code!'))),
    h('h3', null, 'Spielmodus'), host ? h('div', { class: 'chips' }, MODES.map(function (m) { return h('button', { class: 'chip' + (s.mode === m[0] ? ' on' : ''), onclick: function () { s.mode = m[0]; send({ t: 'lobby', mode: s.mode, club: s.myClub }); MP.lobby(); } }, m[1] + ' – ' + m[2]); })) : h('div', { class: 'msg' }, MODES.filter(function (m) { return m[0] === s.mode; }).map(function (m) { return m[1] + ' – ' + m[2]; })),
    lastBox, h('div', { class: 'row' }, host ? h('button', { class: 'btn primary huge', onclick: MP.start, disabled: !(conn && mine && opp) }, last ? '↻ REMATCH STARTEN' : 'SPIEL STARTEN ▶') : h('div', { class: 'muted' }, 'Der Host startet das Spiel …'), h('button', { class: 'btn danger', onclick: MP.leave }, 'Lobby verlassen'))));
  UI.screen(root);
};
/* ---------- Start ---------- */
function cfgFrom(msg) {
  var hc = DB.club(msg.home), ac = DB.club(msg.away), st = S27.settings; DB.autoLineup(DB.squad(hc.id), '4-3-3'); DB.autoLineup(DB.squad(ac.id), '4-3-3');
  return { home: { club: hc, squad: DB.squad(hc.id), formation: '4-3-3', mentality: 2, kit: 'home' }, away: { club: ac, squad: DB.squad(ac.id), formation: '4-3-3', mentality: 2, kit: 'away' }, stadium: DB.stadiumFor(hc), tod: 'night', weather: 'clear', difficulty: st.difficulty, halfMin: msg.hm || st.halfMin, zoom: st.zoom, userIsHome: true, title: 'Online' };
}
MP.start = function () {
  if (s.role !== 'host' || !s.conn || !s.conn.open || !s.myClub || !s.oppClub) return; var msg = { t: 'start', mode: s.mode, home: s.myClub, away: s.oppClub, seed: Math.floor(Math.random() * 90000) + 7, hm: S27.settings.halfMin };
  send(msg); launch(msg);
};
function launch(msg) {
  s.inLobby = false; s.last = null; var host = s.role === 'host';
  if (msg.mode === 'penalty') return startPens(msg, host ? 0 : 1);
  if (!host) { UI.loading(true, 'Warte auf Spielstart …'); setTimeout(function () { UI.loading(false); }, 1500); UI.screen(null); return; }
  var cfg = cfgFrom(msg); cfg.online = 'host'; cfg.rules = msg.mode === 'long' ? { et: true, pens: true } : { et: false, pens: false }; s.net = { c2: null, manual: false }; s.in = null; s.evq = [];
  cfg.onEnd = function (res) { s.last = { score: res.score, pen: res.pen }; send({ t: 'end', res: s.last }); MP.lobby(); }; cfg.onQuit = function () { send({ t: 'quit' }); MP.lobby(); };
  UI.screen(null); UI.loading(true, 'Stadion wird geladen…'); setTimeout(function () { G.start(cfg); UI.loading(false); }, 80);
}
function startPens(msg, local) {
  UI.screen(null); var cfg = cfgFrom(msg), host = s.role === 'host'; cfg.online = 'pens'; s.penBuf = s.penBuf || [];
  cfg.onEnd = function () { MP.lobby(); }; cfg.onQuit = function () { send({ t: 'quit' }); MP.lobby(); };
  Pens.startMode(cfg, { humans: [true, true], net: net(), local: local, seed: msg.seed, rematchLabel: host ? '↻ REMATCH' : '⏳ Host startet Rematch …', exitLabel: '← LOBBY', onRematch: function () { if (host) { G.stop(true); MP.start(); } else UI.notify('Der Host startet das Rematch.'); }, onExit: function () { G.stop(true); MP.lobby(); }, onResult: function (r) { s.last = { score: r.score, pen: r.score }; } });
  if (Pens.cur) { s.penBuf.forEach(function (d) { Pens.cur.handle(d); }); s.penBuf = []; }
}
MP.penOpts = function (m) { var seed = Math.floor(Math.random() * 90000) + 11; send({ t: 'pens_start', home: m.cfg.home.club.id, away: m.cfg.away.club.id, seed: seed, hm: m.cfg.halfMin }); return { humans: [true, true], net: net(), local: 0, seed: seed }; };
/* ---------- Host: Eingaben des Gastes anwenden & Zustand senden ---------- */
function hat() { var b = S27.Game.match().ball; return b; }
MP.hostPre = function (m, dt) {
  if (m.cfg.online !== 'host' || !s.conn) return; var n = s.net; if (!n) return;
  var evs = s.evq.splice(0); if (m.cutscene || m.state === 'PEN') { if (evs.some(function (e) { return e.k === 'skip'; })) m.skipReq = true; return; }
  var b = m.ball, t1 = m.teams[1], c2 = n.c2;
  if (b.owner && b.owner.team === 1 && !b.owner.gk) c2 = b.owner;
  else if (!c2 || c2.off || c2.gk || (!n.manual || m.time > n.until)) { n.manual = false; var best = null, bd = 1e9; t1.ents.forEach(function (p) { if (p.off || p.gk) return; var d = Math.hypot(p.x - b.pos.x, p.z - b.pos.z); if (d < bd) { bd = d; best = p; } }); c2 = best; }
  n.c2 = c2; if (c2) c2.think = 9;
  evs.forEach(function (e) { act(m, e); });
};
function dv() { var i = s.in || {}, l = Math.hypot(i.mx || 0, i.mz || 0); return l > .2 ? { x: i.mx / l, z: i.mz / l, len: 1 } : { x: 0, z: 0, len: 0 }; }
function kick(m, p, vx, vy, vz) { var b = m.ball; b.owner = null; b.vel.set(vx, vy, vz); if (b.pos.y < .12) b.pos.y = .13; b.lastTouch = p; b.lastTeam = p.team; b.lastTouchT = m.time; p.noPick = .45; p.kick = .32; p.hold = false; p.face = Math.atan2(vx, vz); Au.sfx(Math.hypot(vx, vz) > 19 ? 'shot' : 'kick'); }
function act(m, e) {
  var n = s.net, c = n.c2, b = m.ball; if (!c || e.k === 'skip') return; var kind = e.k, t = m.teams[1], dir = t.dir, gx = dir * 52.5, d = dv();
  if (m.state === 'RESTART' && m.restart && m.restart.taker === c) { m.restart.t = 99; m.restart.userKind = kind === 'slide' || kind === 'switch' ? 'pass' : kind; m.restart.userPow = e.pw || 1; return; }
  if (m.state === 'KICKOFF' && b.owner === c) { m.stateT = 9; return; } if (m.state !== 'PLAY') return;
  if (kind === 'switch') { var bd = 1e9, bp = null; t.ents.forEach(function (p) { if (p.off || p.gk || p === c) return; var dd = Math.hypot(p.x - b.pos.x, p.z - b.pos.z); if (dd < bd) { bd = dd; bp = p; } }); if (bp) { n.c2 = bp; n.manual = true; n.until = m.time + 2.5; } return; }
  if (kind === 'slide') { if (!c.slide && c.tackleCD <= 0) { var dx = d.len ? d.x : Math.sin(c.face), dz = d.len ? d.z : Math.cos(c.face); c.slide = { t: 0, dx: dx, dz: dz, hit: false }; c.tackleCD = 1.2; c.face = Math.atan2(dx, dz); Au.sfx('tackle'); } return; }
  var reach = b.owner === c || (!b.owner && Math.hypot(c.x - b.pos.x, c.z - b.pos.z) < 1.6 && b.pos.y < 1.6);
  if (!reach) { if (b.owner && b.owner.team === 0 && Math.hypot(c.x - b.owner.x, c.z - b.owner.z) < 1.1 && kind === 'shoot' && c.tackleCD <= 0) { c.tackleCD = 1.3; if (Math.random() < .5) { b.owner.noPick = .6; b.owner = null; b.vel.set(Math.sin(c.face) * 3, 1, Math.cos(c.face) * 3); Au.sfx('tackle'); } } return; }
  b.owner = null;
  if (kind === 'shoot') {
    var q = clamp(.45 + (c.data.ovr - 50) / 80, .35, 1), az = d.len ? clamp(d.z * 3.2, -3.3, 3.3) : -Math.sign(c.z || 1) * (1.2 + Math.random() * 1.8), yt = .4 + Math.random() * 1.6, sp = 20 + q * 11;
    var dx2 = gx - b.pos.x, dz2 = az - b.pos.z, dd = Math.hypot(dx2, dz2), Tt = dd / sp, vy = (yt - b.pos.y + 4.9 * Tt * Tt) / Tt; kick(m, c, dx2 / Tt, vy, dz2 / Tt); b.shotBy = c; b.shotOn = true; b.shotT = 0; t.stats.shots++; t.stats.sot++; m.shotCD = m.shotCD || [0, 0]; m.shotCD[1] = 3.5; Au.say('shot', { p: c.data.name, t: t.club.name });
  } else if (kind === 'pass' || kind === 'through' || kind === 'cross') {
    var best = null, bs = -1e9, dvv = d.len ? d : { x: Math.sin(c.face), z: Math.cos(c.face) };
    t.ents.forEach(function (p) { if (p === c || p.off || p.gk) return; var ex = p.x - c.x, ez = p.z - c.z, dist = Math.hypot(ex, ez); if (dist < 3 || dist > 45) return; var cs = (ex * dvv.x + ez * dvv.z) / dist; if (cs < .45) return; var sc = cs * 5 - dist * .04 + (kind === 'through' ? dir * ex * .05 : 0); if (sc > bs) { bs = sc; best = p; } });
    var tx, tz, spd; if (best) { var lead = kind === 'through' ? .95 : .3; tx = best.x + best.vx * lead + (kind === 'through' ? dir * 5 : 0); tz = best.z + best.vz * lead; } else { tx = c.x + dvv.x * 14; tz = c.z + dvv.z * 14; }
    tx = clamp(tx, -51, 51); tz = clamp(tz, -33, 33); var ex2 = tx - b.pos.x, ez2 = tz - b.pos.z, d2 = Math.hypot(ex2, ez2) || 1; spd = clamp(d2 * .85 + 8, 9, kind === 'through' ? 27 : 24); var vyy = 0;
    if (kind === 'cross' || d2 > 30) { var Tt2 = d2 / (spd * .9); vyy = 4.9 * Tt2 * (.95 + (e.pw || .5) * .15); spd *= .9; }
    kick(m, c, ex2 / d2 * spd, vyy, ez2 / d2 * spd); m.passTarget = best; t.stats.passes++; Au.say('pass', { p: c.data.name, q: best ? best.data.name : '', t: t.club.name });
  }
}
function packPose(a) {
  var q = new Int16Array(a), bytes = new Uint8Array(q.buffer), str = '';
  for (var i=0;i<bytes.length;i++) str += String.fromCharCode(bytes[i]);
  return btoa(str);
}
function unpackPose(str) {
  var raw=atob(str), bytes=new Uint8Array(raw.length), out=new Float32Array(raw.length/2);
  for(var i=0;i<raw.length;i++) bytes[i]=raw.charCodeAt(i);
  var q=new Int16Array(bytes.buffer);
  for(var j=0;j<q.length;j++) out[j]=q[j]/100;
  return out;
}
MP.hostPost = function (m, dt) {
  if (m.cfg.online !== 'host' || !s.conn || !s.conn.open) return; var n = s.net, c = n && n.c2, i = s.in;
  if (c && i && !m.cutscene && !c.off && !c.hold && !c.slide && !c.celeb && m.state === 'PLAY') {
    var l = Math.hypot(i.mx || 0, i.mz || 0);
    if (l > .15) { var spd = (6.1 + (c.data.ovr - 60) * .052) * (i.sp ? 1 : .66) * (.82 + .18 * c.stamina) * Math.min(1, l), mx = i.mx / l, mz = i.mz / l, wx = mx * spd, wz = mz * spd; c.x += (wx - c.vx) * dt * .7; c.z += (wz - c.vz) * dt * .7; c.vx = wx; c.vz = wz; c.face = Math.atan2(mx, mz); if (i.sp) c.stamina = Math.max(0, c.stamina - dt * .055); }
    else { c.vx *= .75; c.vz *= .75; }
  }
  s.snapT += dt; if (s.snapT < .066) return; s.snapT = 0; s.snapN++;
  var a = new Array(22 * 38), rz = [], vis = '', i2; for (i2 = 0; i2 < 22; i2++) { var p = m.players[i2]; W.snapshot(p.rig, a, i2 * 38); rz.push(Math.round(p.rig.group.rotation.z * 100) / 100); vis += p.rig.group.visible ? '1' : '0'; }
  for (i2 = 0; i2 < a.length; i2++) a[i2] = Math.max(-32768,Math.min(32767,Math.round(a[i2] * 100))); var cam = m.camera, bp = m.ball.mesh.position;
  var d = { t: 'snap', ts: performance.now(), a: packPose(a), rz: rz, v: vis, b: [bp.x, bp.y, bp.z, m.ball.mesh.visible ? 1 : 0].map(function (x) { return Math.round(x * 1000) / 1000; }), c: [cam.position.x, cam.position.y, cam.position.z, cam.quaternion.x, cam.quaternion.y, cam.quaternion.z, cam.quaternion.w, cam.fov].map(function (x) { return Math.round(x * 1000) / 1000; }), sx: s.sfx.splice(0, 6) };
  if (s.snapN % 4 === 0) { var g = function (id) { var e = document.getElementById(id); return e ? e.textContent : ''; }, ban = document.getElementById('hud-banner'), tq = [].map.call(document.querySelectorAll('#hud-toast .toast'), function (e) { return [e.textContent, e.style.color]; }); d.hud = { sc: g('hs-sc'), tm: g('hs-time'), ban: ban && ban.className.indexOf('show') >= 0 ? ban.innerHTML : '', toasts: tq, h: g('hs-h'), aw: g('hs-a'), hc: m.teams[0].kit.shirt, ac: m.teams[1].kit.shirt }; }
  send(d);
};
var osfx = Au.sfx; Au.sfx = function (n) { if (s.role === 'host' && s.net && G.match() && G.match().cfg.online === 'host') { if (['kick', 'pass', 'shot', 'tackle', 'net', 'post', 'save', 'whistle', 'whistle3', 'foul', 'goal', 'bounce', 'card', 'ooh'].indexOf(n) >= 0) s.sfx.push(n); } return osfx.apply(Au, arguments); };
MP.onMatchStart = function (m) {
  if (m.cfg.online !== 'host' || !s.conn) return; s.net = { c2: null, manual: false }; s.snapT = 0; s.snapN = 0; s.sfx = [];
  var ents = m.players.map(function (p) { var d = p.data; return { team: p.team, gk: p.gk, d: { id: d.id, name: d.name, pos: d.pos, num: d.num, nat: d.nat, seed: d.seed, h: d.h, shoe: d.shoe, face: d.face || null, build: d.build || 0 } }; });
  send({ t: 'init', stadium: m.cfg.stadium, tod: m.cfg.tod, weather: m.cfg.weather, ents: ents, teams: m.teams.map(function (t) { return { name: t.club.name, short: t.club.short, kit: t.kit, gk: t.gkKit }; }), home: m.cfg.home.club.id });
  var os = Au.onSubtitle; if (!Au._mpSubtitleHook) { Au._mpSubtitleHook = true; Au.onSubtitle = function (l, i) { if (os) os(l, i); if (G.match() && G.match().cfg.online === 'host') send({ t: 'sub', l: l, i: i }); }; }
};
/* ---------- Gast: Zuschauer-/Steuerungs-Client ---------- */
var V = { on: false, buf: [], tmp: new Float32Array(22 * 38), q0: null, q1: null };
function facadeFor(club) { var c = new T.Color(club.kits.home.shirt); if (c.r > c.g * 1.3 && c.r > c.b * 1.3) return 'red'; if (c.b > c.r * 1.3 && c.b > c.g) return 'blue'; return 'white'; }
function viewerStart(init) {
  viewerStop(); UI.loading(false); UI.screen(null); var m = W.buildMatch({ stadium: init.stadium, tod: init.tod, weather: init.weather, facade: facadeFor(DB.club(init.home)) }); V.m = m; V.on = true; V.buf = []; V.offset = null; V.playTime = null; V.q0 = new T.Quaternion(); V.q1 = new T.Quaternion(); V.fov = 36;
  V.rigs = init.ents.map(function (e) { var kit = e.gk ? init.teams[e.team].gk : init.teams[e.team].kit, rig = W.makePlayer(W.appearance(e.d, kit, { gk: e.gk })); m.scene.add(rig.group); return rig; });
  V.ball = W.makeBall(); m.scene.add(V.ball);
  V.hud = h('div', { id: 'ol-hud' }, h('div', { class: 'hud-score' }, h('i', { class: 'hs-chip', id: 'ol-hc' }), h('span', { class: 'hs-team', id: 'ol-h' }), h('span', { class: 'hs-sc', id: 'ol-sc' }, '0 : 0'), h('span', { class: 'hs-team', id: 'ol-a' }), h('i', { class: 'hs-chip', id: 'ol-ac' }), h('span', { class: 'hs-time', id: 'ol-tm' })), h('div', { class: 'hud-toast', id: 'ol-toast' }), h('div', { class: 'hud-sub', id: 'ol-sub' }), h('div', { class: 'hud-banner', id: 'ol-ban' }), h('div', { class: 'hud-hint', style: 'display:block' }, 'ONLINE-GAST · Steuerung wie gewohnt · V = Cutscene überspringen'));
  document.getElementById('stage').appendChild(V.hud);
  W.onTick = null; W.setActive({ scene: m.scene, camera: m.camera, update: vupdate }); W.renderer.toneMappingExposure = m.exposure; Au.startCrowd(); Au.setCrowd(.5);
  var osub = Au.onSubtitle; Au.onSubtitle = function (l, i) { var e = document.getElementById('ol-sub'); if (!e) return; e.textContent = l; e.className = 'hud-sub show' + (i ? ' imp' : ''); setTimeout(function () { e.className = 'hud-sub'; }, 4200); };
  if (Pad) { Pad.forceGame = true; Pad.forceCS = true; }
  V.kd = function (e) { if (e.repeat) return; var k = e.key.length === 1 ? e.key.toLowerCase() : e.key; if (k === 'q') V.qt = performance.now(); var map = { e: 'shoot', f: 'pass', c: 'through', y: 'slide', m: 'switch', v: 'skip' }; if (map[k]) s.evq.push({ k: map[k] }); if (e.key === 'Escape') { if (confirm('Online-Spiel verlassen?')) MP.leave(); } };
  V.ku = function (e) { var k = e.key.length === 1 ? e.key.toLowerCase() : e.key; if (k === 'q') { s.evq.push({ k: 'cross', pw: clamp((performance.now() - (V.qt || 0)) / 1100, .25, 1) }); } };
  window.addEventListener('keydown', V.kd); window.addEventListener('keyup', V.ku);
  V.iv = setInterval(function () { var P = Pad, mx = (P && P.ls.x) || ((K.d ? 1 : 0) - (K.a ? 1 : 0)), mz = (P && P.ls.y) || ((K.s ? 1 : 0) - (K.w ? 1 : 0)); send({ t: 'in', mx: Math.round(mx * 100) / 100, mz: Math.round(mz * 100) / 100, sp: !!K.Shift, ev: s.evq.splice(0) }); }, 33);
  V.init = init;
}
function viewerStop() {
  if (!V.on) return; V.on = false; clearInterval(V.iv); window.removeEventListener('keydown', V.kd); window.removeEventListener('keyup', V.ku); if (V.hud) V.hud.remove(); if (Pad) { Pad.forceGame = false; Pad.forceCS = false; }
  if (V.m) W.disposeScene(V.m.scene); Au.onSubtitle = null; Au.stopSpeech(); W.setActive(W.menu || W.buildMenu());
}
function viewerSnap(d) {
  if (!V.on) return;
  if (typeof d.a === 'string') { try { d.a=unpackPose(d.a); } catch(e) { return; } }
  if (!d.a || d.a.length !== 22*38) return;
  var now=performance.now(), stamp=Number.isFinite(d.ts) ? d.ts : now;
  var observed=now-stamp;
  if (V.offset == null) V.offset=observed;
  else if (observed < V.offset) V.offset=observed;
  V.buf.push({ t: stamp, d: d }); if (V.buf.length > 12) V.buf.shift();
  (d.sx || []).forEach(function (n) { Au.sfx(n); });
  if (d.hud) { var H = d.hud, q = function (id) { return document.getElementById(id); }; if (q('ol-sc')) { q('ol-sc').textContent = H.sc; q('ol-tm').textContent = H.tm; q('ol-h').textContent = H.h; q('ol-a').textContent = H.aw; q('ol-hc').style.background = H.hc; q('ol-ac').style.background = H.ac; var b = q('ol-ban'); b.className = 'hud-banner' + (H.ban ? ' show' : ''); b.innerHTML = H.ban; var tc = q('ol-toast'); tc.innerHTML = ''; (H.toasts || []).forEach(function (t) { tc.appendChild(h('div', { class: 'toast', style: 'border-color:' + t[1] + ';color:' + t[1] }, t[0])); }); } }
}
function vupdate(dt, tm) {
  if (!V.on) return; V.m.update(dt, tm); var buf = V.buf; if (!buf.length) return; var latest=buf[buf.length-1].t, target=performance.now()-(V.offset || 0)-150;
  if (V.playTime == null || Math.abs(target-V.playTime)>500) V.playTime=Math.min(target,latest);
  else V.playTime=Math.min(latest,V.playTime+Math.max(0,dt*1000)*Math.max(.9,Math.min(1.1,1+(target-V.playTime)*.001)));
  var rt=V.playTime, i0=buf[0], i1=buf[buf.length-1];
  for (var i = 0; i < buf.length - 1; i++) if (buf[i].t <= rt && buf[i + 1].t >= rt) { i0 = buf[i]; i1 = buf[i + 1]; break; } if (rt >= buf[buf.length - 1].t) { i0 = i1 = buf[buf.length - 1]; }
  var al = i1 === i0 ? 1 : clamp((rt - i0.t) / (i1.t - i0.t), 0, 1), A = i0.d.a, B = i1.d.a, o = V.tmp, k, pl;
  for (pl = 0; pl < 22; pl++) { for (k = 0; k < 38; k++) { var ix = pl * 38 + k, va = A[ix], vb = B[ix]; if (k === 3) { var df = vb - va; while (df > Math.PI) df -= Math.PI * 2; while (df < -Math.PI) df += Math.PI * 2; o[ix] = va + df * al; } else o[ix] = va + (vb - va) * al; } W.applySnapshot(V.rigs[pl], o, pl * 38); V.rigs[pl].group.rotation.z = i1.d.rz[pl]; V.rigs[pl].group.visible = i1.d.v.charAt(pl) === '1'; }
  var ba = i0.d.b, bb = i1.d.b; V.ball.position.set(ba[0] + (bb[0] - ba[0]) * al, ba[1] + (bb[1] - ba[1]) * al, ba[2] + (bb[2] - ba[2]) * al); V.ball.visible = bb[3] === 1;
  // Predict briefly during a missing snapshot; cap velocity and horizon.
  var extra=Math.min(80,Math.max(0,target-latest)), prev=buf[buf.length-2], end=buf[buf.length-1];
  if (extra>0 && prev && end.t>prev.t && end.d.b[3] && prev.d.b[3]) {
    var ratio=Math.min(1,extra/(end.t-prev.t));
    var dx=end.d.b[0]-prev.d.b[0], dy=end.d.b[1]-prev.d.b[1], dz=end.d.b[2]-prev.d.b[2];
    if (Math.hypot(dx,dy,dz)<6) {
      V.ball.position.x+=dx*ratio; V.ball.position.z+=dz*ratio;
      V.ball.position.y=Math.max(.11,V.ball.position.y+dy*ratio-4.9*Math.pow(extra/1000,2));
    }
  }
  V.ball.rotation.x += dt * 6;
  var ca = i0.d.c, cb = i1.d.c, cam = V.m.camera; cam.position.set(ca[0] + (cb[0] - ca[0]) * al, ca[1] + (cb[1] - ca[1]) * al, ca[2] + (cb[2] - ca[2]) * al); V.q0.set(ca[3], ca[4], ca[5], ca[6]); V.q1.set(cb[3], cb[4], cb[5], cb[6]); cam.quaternion.copy(V.q0).slerp(V.q1, al);
  var fov = ca[7] + (cb[7] - ca[7]) * al; if (Math.abs(fov - cam.fov) > .01) { cam.fov = fov; cam.updateProjectionMatrix(); }
}
})();
