/* STRIKER 27 ONLINE - cutscenes-extended.js : Warm-up, Einlauf & TV-Aufstellung, Verhandlungen, Pokalübergabe, Pressekonferenzen, Transfer-News-Ticker */
(function () {
'use strict';
var S27 = window.S27 = window.S27 || {}, Ext = S27.Ext = S27.Ext || {}, Cut = S27.Cut, W = S27.World, DB = S27.DB, UI = S27.UI, G = S27.Game, C = S27.Career, Au = S27.Audio, T = window.THREE, h = S27.h;
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function ease(u) { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }
function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
var HL = 52.5;
/* ================= Generische 3D-Szene (Büro, Kabine, Training, Pokal …) ================= */
function suit(skin, hair, hc, col) { return { shirt: col || '#1b1f2a', shorts: col || '#1b1f2a', socks: '#111111', skin: skin || '#d9a577', hair: hair || 'short', hairColor: hc || '#2b1d12', beard: 'none', eyes: 0, brows: 0, expr: 0, number: 0, shoe: '#111111', h: 1.82 }; }
Ext.suit = suit;
Ext.scene = function (o) {
  var cv = h('canvas', { class: 'sc-canvas' }), sub = h('div', { class: 'sc-sub' }), fin = false, t = 0, li = 0, lt = 0;
  var ov = h('div', { class: 's27-overlay' }, cv, h('div', { class: 'sc-title' }, o.title), sub, h('button', { class: 'btn primary sc-skip', onclick: end }, 'Überspringen ▶'));
  document.body.appendChild(ov);
  var pv = W.createPreview(cv, { dist: o.dist || 5.6, ty: o.ty || 1.05, fov: 30, auto: false, pitch: .07, radius: o.radius || 3.4 }); pv.yaw = o.yaw || 0;
  var bg = new T.Mesh(new T.PlaneGeometry(18, 7), new T.MeshStandardMaterial({ color: o.bg || '#0b1d2a', emissive: o.glow || '#00b4ff', emissiveIntensity: .12, roughness: .8 })); bg.position.set(0, 3, -3.2); pv.scene.add(bg);
  var rigs = o.actors.map(function (a) { var r = W.makePlayer(a.look); pv.add(r, a.x || 0); r.group.position.z = a.z || 0; r.group.rotation.y = a.yaw || 0; return r; });
  if (o.props) o.props(pv, T, rigs);
  var total = o.lines.reduce(function (s, l) { return s + l.sec; }, 0) + (o.tail || 2.4);
  function kd(e) { if (e.key === 'v' || e.key === 'V' || e.key === 'Escape' || e.key === 'Enter') end(); }
  document.addEventListener('keydown', kd);
  pv.onTick = function (dt) {
    t += dt; lt += dt; var L = o.lines[li]; if (L && lt > L.sec) { lt = 0; li++; L = o.lines[li]; }
    sub.textContent = L ? (L.who != null ? '„' + L.text + '“' : L.text) : (o.endText || ''); var sp = L && L.who != null ? L.who : -1;
    rigs.forEach(function (r, i) { W.resetPose(r); r.group.position.x = o.actors[i].x || 0; r.group.rotation.y = o.actors[i].yaw || 0; r.group.position.y = 0; var talk = i === sp; W.setMouth(r, talk ? .3 + Math.abs(Math.sin(t * 10 + i)) * .8 : 0); r.shL.rotation.x = talk ? -.5 + Math.sin(t * 3) * .25 : -.1; r.elL.rotation.x = talk ? -1.3 : -.2; r.head.rotation.y = Math.sin(t * .8 + i) * .12; if (talk) r.torso.rotation.z = Math.sin(t * 2) * .04; });
    var tEnd = total - (o.tail || 2.4), u = clamp((t - tEnd) / 1.2, 0, 1);
    if (o.anim) o.anim(t, rigs, u, pv); if (t > total) end();
  };
  function end() { if (fin) return; fin = true; document.removeEventListener('keydown', kd); pv.dispose(); ov.remove(); if (o.onEnd) o.onEnd(); }
  return { end: end };
};
function props_office(pv) {
  var wood = new T.MeshStandardMaterial({ color: '#4a3220', roughness: .6 }), desk = new T.Mesh(new T.BoxGeometry(.9, .06, 2.1), wood); desk.position.set(0, .8, 0); pv.scene.add(desk);
  [-.4, .4].forEach(function (z) { var l = new T.Mesh(new T.BoxGeometry(.8, .78, .06), wood); l.position.set(0, .39, z * 2.3); pv.scene.add(l); });
  for (var i = 0; i < 3; i++) { var pa = new T.Mesh(new T.BoxGeometry(.28, .01, .2), new T.MeshStandardMaterial({ color: '#fff' })); pa.position.set(0, .84 + i * .01, -.5 + i * .5); pa.rotation.y = i * .3; pv.scene.add(pa); }
  var strip = new T.Mesh(new T.BoxGeometry(14, .06, .06), new T.MeshBasicMaterial({ color: '#2cff05' })); strip.position.set(0, 4.2, -3.1); pv.scene.add(strip);
}
function handshake(rigs, u, t) { [0, 1].forEach(function (i) { var r = rigs[i]; r.shR.rotation.set(-1.45 * u, 0, -.1); r.elR.rotation.x = -.25 - Math.sin(t * 11) * .08 * u; }); }
Ext.negotiation = function (o, done) {
  var pl = o.player, kit = DB.kitColors(o.club, 'home'), c = C.state, mine = c && c.type === 'player' && o.fee === 0 && pl.id === c.pid;
  var pLook = W.appearance(pl, { shirt: '#1b1f2a', shorts: '#1b1f2a', socks: '#111111' }, { h: pl.h || 1.82, number: 0 });
  var mgr = suit('#d9a577', 'short', '#222', '#10331a'), ag = suit('#c68e66', 'undercut', '#111', '#2a1b3a');
  var P0 = mine ? 'Vereinspräsident' : 'Du (Trainer)';
  var lines = mine ? [{ who: 2, text: 'Hier die Vertragsunterlagen – bitte prüfen Sie alles in Ruhe.', sec: 3.2 }, { who: 0, text: 'Wir freuen uns, dass Sie sich für ' + o.club.name + ' entschieden haben.', sec: 3.4 }, { who: 1, text: 'Ich bin bereit. Ich will hier Titel gewinnen!', sec: 3 }, { who: 1, text: '– Unterschrift –', sec: 2.4 }]
    : [{ who: 2, text: 'Wir haben alle Details mit dem Verein besprochen – Ablöse und Gehalt stehen.', sec: 3.6 }, { who: 0, text: 'Dann lasst uns das heute noch klarmachen. ' + pl.name + ' passt perfekt in mein System.', sec: 3.6 }, { who: 1, text: 'Ich freue mich riesig auf die Aufgabe bei ' + o.club.name + '!', sec: 3.2 }];
  Ext.scene({ title: mine ? 'VERTRAGSUNTERZEICHNUNG' : 'TRANSFERVERHANDLUNG – EINIGUNG', endText: '🤝 EINIGUNG!', tail: 2.8, dist: 5.2,
    actors: [{ look: mgr, x: -1.35, yaw: Math.PI / 2 }, { look: pLook, x: 1.35, yaw: -Math.PI / 2 }, { look: ag, x: 1.35, z: -1.3, yaw: -Math.PI / 2 + .5 }], props: props_office,
    anim: function (t, rigs, u) { rigs[0].group.position.x = -1.35 + .75 * ease(u); rigs[1].group.position.x = 1.35 - .75 * ease(u); if (u > 0) { handshake(rigs, ease(u), t); W.setMouth(rigs[1], .5); } if (mine && !u && t > 9.8) { rigs[1].torso.rotation.x = .3; rigs[1].shR.rotation.set(-.9 + Math.sin(t * 8) * .08, 0, -.1); rigs[1].elR.rotation.x = -.8; } },
    lines: lines, onEnd: done });
};
var ots = Cut.transferShowcase;
Cut.transferShowcase = function (o, onEnd) { try { Ext.negotiation(o, function () { ots(o, onEnd); }); } catch (e) { console.error(e); ots(o, onEnd); } };
/* ---------- Pokalübergabe ---------- */
Ext.trophy = function (club, done) {
  var kit = DB.kitColors(club, 'home'), p = DB.newPlayer({ id: 'cap' + club.id, pos: 'CB', ovr: 80, age: 29, nat: 'DE', num: 5 }), cup, conf = null, cpos;
  Ext.scene({ title: 'POKALÜBERGABE – ' + club.name, endText: '🏆 CHAMPION!', tail: 3.4, dist: 5.4, glow: '#ffd60a', bg: '#1a1408',
    actors: [{ look: suit('#ecc19c', 'short', '#222', '#10102a'), x: -1.6, yaw: Math.PI / 2 }, { look: W.appearance(p, kit, { h: 1.85, number: 5 }), x: 0, yaw: 0 }],
    lines: [{ text: 'Der Verbandspräsident überreicht den Pokal …', sec: 3 }, { who: 0, text: 'Herzlichen Glückwunsch, ' + club.name + '! Ein verdienter Titel!', sec: 3 }, { text: 'Der Kapitän hebt den Pokal in den Himmel!', sec: 3 }],
    props: function (pv) {
      var gold = new T.MeshStandardMaterial({ color: '#ffcc22', metalness: .9, roughness: .2, emissive: '#553300', emissiveIntensity: .3 }); cup = new T.Group();
      var b = new T.Mesh(new T.CylinderGeometry(.09, .12, .08, 16), gold), s = new T.Mesh(new T.CylinderGeometry(.03, .05, .22, 12), gold); s.position.y = .15; var bowl = new T.Mesh(new T.CylinderGeometry(.14, .05, .24, 16, 1, true), gold); bowl.position.y = .36; bowl.material.side = T.DoubleSide; cup.add(b, s, bowl); pv.scene.add(cup);
      var n = 220, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), cc = new T.Color(); for (var i = 0; i < n; i++) { pos.set([(Math.random() - .5) * 6, Math.random() * 5, (Math.random() - .5) * 3], i * 3); cc.setHSL(Math.random(), 1, .6); col.set([cc.r, cc.g, cc.b], i * 3); }
      var g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3)); conf = new T.Points(g, new T.PointsMaterial({ size: .07, vertexColors: true })); pv.scene.add(conf); cpos = pos;
    },
    anim: function (t, rigs, u) {
      var r = rigs[1], k = ease((t - 6) / 1.2); r.shL.rotation.set(-1.0 - 1.9 * k, 0, .35 * (1 - k) + .1); r.shR.rotation.set(-1.0 - 1.9 * k, 0, -.35 * (1 - k) - .1); r.elL.rotation.x = -.6 * (1 - k); r.elR.rotation.x = -.6 * (1 - k); W.setMouth(r, t > 6 ? 1.4 : .3);
      var by = t > 6 ? Math.abs(Math.sin(t * 4)) * .1 : 0; r.group.position.y = by; cup.position.set(t > 6 ? 0 : -.7 + .7 * ease((t - 3) / 3), (t > 6 ? 2.35 + k * .1 + by : 1.1), .15); r.head.rotation.x = t > 6 ? -.35 : 0;
      rigs[0].shR.rotation.x = t < 3 ? -1.0 : -.1; for (var i = 0; i < cpos.length; i += 3) { cpos[i + 1] -= .035; if (cpos[i + 1] < 0) cpos[i + 1] = 5; } conf.geometry.attributes.position.needsUpdate = true; conf.visible = t > 6;
    }, onEnd: done });
};
var oes = C && C.endSeason;
if (oes) C.endSeason = function (c) { var s = oes.call(C, c); try { if (c.type !== 'tournament' && (s.pos === 1 || (c.cl && c.cl.winner === c.clubId) || (c.cup && c.cup.winner === c.clubId))) setTimeout(function () { Ext.trophy(DB.club(c.clubId), function () { }); }, 700); } catch (e) {} return s; };
/* ================= Pre-Match: Aufwärmen → Einlauf & TV-Aufstellung ================= */
var owi = Cut.walkin;
Cut.walkin = function (m) {
  if (m.cfg.penaltyOnly || m.cfg.noPrematch) return owi(m);
  var phase = 0, t = 0, balls = [], items = [], ov = null, lbl = null, walk = null, bcount = 0, cam = m.camOverride = { pos: new T.Vector3(0, 14, 38), look: new T.Vector3(0, 0, 0), fov: 40, snap: true };
  var ctl = { t: 0, skippable: false };
  function mkOv() { ov = h('div', { class: 'pm-overlay' }, lbl = h('div', { class: 'pm-label' }), h('button', { class: 'btn primary pm-skip', onclick: function () { var mm = G.match(); if (mm) mm.skipReq = true; } }, 'Überspringen ▶ (V / Start)'), h('div', { class: 'pm-tv' })); document.getElementById('stage').appendChild(ov); }
  function setupWarm() {
    lbl.textContent = '🔥 AUFWÄRMEN'; m.players.forEach(function (p) { p.rig.group.visible = !p.off; }); items = [];
    m.teams.forEach(function (tm, ti) {
      var own = -tm.dir, fld = tm.ents.filter(function (e) { return !e.off && !e.gk; }), gk = tm.ents.filter(function (e) { return e.gk; })[0];
      fld.forEach(function (e, i) { var j = Math.floor(i / 2), s = i % 2, role = j % 5, it = { e: e, role: role, s: s, cx: own * (14 + (j % 2) * 11), cz: -22 + j * 11, ph: j }; if (role !== 2 && role !== 3 && !(role === 4 && s === 1)) { if (!s) { var b = W.makeBall(); m.scene.add(b); balls.push(b); it.ball = b; } } if (role === 4 && s === 1) { var b2 = W.makeBall(); m.scene.add(b2); balls.push(b2); it.shoot = b2; it.gk = gk; it.own = own; } items.push(it); });
      if (gk) items.push({ e: gk, role: 9, own: own });
    });
  }
  function warm(dt) {
    var I = items, byE = {}; I.forEach(function (it) { byE[it.e.idx] = it; });
    I.forEach(function (it) {
      var e = it.e, r = e.rig, x, z, face = 0; W.resetPose(r);
      if (it.role === 3) { var a = t * .9 + it.s * Math.PI + it.ph; x = it.cx + Math.cos(a) * 5; z = it.cz + Math.sin(a) * 5; face = Math.atan2(-Math.sin(a), Math.cos(a)); W.runPose(r, t * 8 + it.s * 3, .5, .6); }
      else if (it.role === 2) { x = it.cx; z = it.cz + (it.s ? 1.4 : -1.4); face = it.s ? Math.PI : 0; var st = Math.sin(t * 1.3 + it.s * 3); r.hipR.rotation.x = -.9 * Math.max(0, st); r.torso.rotation.x = .15 * Math.max(0, -st) + .1; r.shL.rotation.set(-1.4, 0, .3); r.shR.rotation.set(-1.4, 0, -.3); r.knL.rotation.x = .3 * Math.max(0, st); r.body.position.y = .92 - .06 * Math.max(0, -st); }
      else if (it.role === 9) { var cyc = (t % 3.2) / 3.2; x = it.own * (HL - .8); z = 0; face = -it.own * Math.PI / 2; r.shL.rotation.set(-1, 0, .6); r.shR.rotation.set(-1, 0, -.6); r.elL.rotation.x = r.elR.rotation.x = -1; r.body.position.y = .84; r.knL.rotation.x = r.knR.rotation.x = .6; var sh = I.filter(function (q) { return q.shoot && q.own === it.own; })[0]; if (sh) { var dv = clamp((cyc - .4) / .3, 0, 1); if (dv > 0 && dv < 1) { var side = (Math.floor(t / 3.2) % 2 ? -1 : 1); z = side * 2.4 * ease(dv); r.group.rotation.z = -side * 1.2 * ease(dv) * (face > 0 ? -1 : 1); r.shL.rotation.set(-2.7, 0, .3); r.shR.rotation.set(-2.7, 0, -.3); } } r.group.position.set(x, dv && dv < 1 ? .5 * Math.sin(Math.PI * dv) : 0, z); r.group.rotation.y = face; e.x = x; e.z = z; return; }
      else { var partner = it.s ? null : null, off = it.s ? 3 : -3; x = it.cx + (it.role === 4 && it.s === 1 ? 0 : 0); z = it.cz + off; face = it.s ? Math.PI : 0; var cyc2 = Math.sin(t * 2.2 + it.ph * 1.7); r.shL.rotation.z = .3; r.shR.rotation.z = -.3; if ((cyc2 > .85 && !it.s) || (cyc2 < -.85 && it.s)) { r.hipR.rotation.x = -.8; r.torso.rotation.x = .1; } r.body.position.y = .92 + Math.sin(t * 3 + it.s * 3) * .015; }
      if (it.shoot) { x = it.own * (HL - 20); z = -3 + Math.sin(t * .8) * 2; face = it.own * Math.PI / 2; var c3 = (t % 3.2) / 3.2, b = it.shoot; if (c3 < .4) { b.position.set(x + it.own * .7, .11, z); r.group.rotation.y = face; if (c3 > .3) { r.hipR.rotation.x = -.9 * ((c3 - .3) / .1); } } else if (c3 < .7) { var u = (c3 - .4) / .3, side = (Math.floor(t / 3.2) % 2 ? -1 : 1); b.position.set(x + (it.own * (HL - 0.2) - x) * u, .11 + 1.1 * Math.sin(Math.PI * u) * .5 + u * .8, z + (side * 2.8 - z) * u); r.hipR.rotation.x = -.9 * (1 - u); } else b.position.set(it.own * (HL + 1.2), .11, (Math.floor(t / 3.2) % 2 ? -1 : 1) * 2.8); b.rotation.x += dt * 10; }
      r.group.position.set(x, 0, z); r.group.rotation.y = face; e.x = x; e.z = z;
      if (it.ball) { var pa = it, pb = I.filter(function (q) { return q.cx === pa.cx && q.cz === pa.cz && q.s === 1; })[0]; if (pb) { var k = .5 + .5 * Math.sin(t * 2.2 + pa.ph * 1.7); it.ball.position.set(x, .11 + Math.abs(Math.sin(k * Math.PI)) * .18, z + (pb.e.z - z) * 0 + (6) * k); it.ball.position.z = z + 6 * k; it.ball.rotation.x += dt * 5; } }
    });
    cam.pos.set(Math.sin(t * .18) * 34, 15 + Math.sin(t * .3) * 2, 38 - t * .8); cam.look.set(0, 0, 0); cam.fov = 40;
  }
  function setupLine() {
    lbl.textContent = '📋 STARTAUFSTELLUNGEN'; balls.forEach(function (b) { m.scene.remove(b); }); balls = [];
    m.players.forEach(function (p) { if (p.off) { p.rig.group.visible = false; return; } var tm = m.teams[p.team], f = p.slotPos, dir = tm.dir, d = clamp(f[1], .04, .47); p.x = -dir * HL + dir * d * 105 - dir * 3; p.z = f[2] * dir * 26; W.resetPose(p.rig); p.rig.group.position.set(p.x, 0, p.z); p.rig.group.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2; p.rig.group.visible = true; p.rig.shL.rotation.z = .12; p.rig.shR.rotation.z = -.12; });
    var tv = ov.querySelector('.pm-tv'); tv.innerHTML = '';
    m.teams.forEach(function (tm, ti) { var col = h('div', { class: 'pm-col ' + (ti ? 'r' : 'l'), style: '--k:' + tm.kit.shirt }, h('div', { class: 'pm-head' }, h('b', null, tm.club.name), h('span', null, tm.formation)), tm.ents.map(function (e) { return h('div', { class: 'pm-p' }, h('i', null, e.data.num), h('span', null, e.data.name), h('em', null, e.data.pos), h('u', null, e.data.ovr)); })); tv.appendChild(col); });
    Au.sfx('whistle'); Au.roar(.6);
  }
  function lineCam() { var a = t * .12; cam.pos.set(Math.sin(a) * 18, 5.5, 34 - t * .4); cam.look.set(0, 1.2, 0); cam.fov = 38; }
  function next() {
    phase++; t = 0; if (phase === 1) setupLine();
    if (phase === 2) { if (ov) { ov.remove(); ov = null; } balls.forEach(function (b) { m.scene.remove(b); }); balls = []; walk = owi(m); }
  }
  mkOv(); setupWarm();
  ctl.update = function (dt) {
    ctl.t += dt; t += dt; if (m.skipReq && phase < 2) { m.skipReq = false; next(); }
    if (phase < 2) m.players.forEach(function (p) { p.rig.group.visible = !p.off; });
    if (phase === 0) { warm(dt); if (t > 11) next(); } else if (phase === 1) { lineCam(); if (t > 9) next(); } else if (walk) { m.camOverride = walk.cam || m.camOverride; return walk.update(dt); }
    return false;
  };
  ctl.end = function () { if (ov) ov.remove(); balls.forEach(function (b) { m.scene.remove(b); }); if (walk) walk.end(); else { m.players.forEach(function (p) { p.rig.group.visible = !p.off; W.resetPose(p.rig); }); m.camOverride = null; } };
  return ctl;
};
/* ================= Wechsel- und Foul-Einblendungen ================= */
var osay = Au.say;
function card(html, ms, cls) { var hud = document.getElementById('hud'); if (!hud) return; var old = hud.querySelector('.ev-card'); if (old) old.remove(); var c = h('div', { class: 'ev-card ' + (cls || ''), html: html + '<small>V = ausblenden</small>' }); hud.appendChild(c); var k = function (e) { if (e.key === 'v') c.remove(); }; document.addEventListener('keydown', k); setTimeout(function () { c.remove(); document.removeEventListener('keydown', k); }, ms || 3200); }
Au.say = function (type, d) { var r = osay.apply(Au, arguments); try { d = d || {}; if (type === 'sub') card('<b>🔄 WECHSEL · ' + d.t + '</b><span class="in">▲ ' + d.p + '</span><span class="out">▼ ' + d.q + '</span>', 3600, 'sub'); else if (type === 'foul' && d.q) card('<b>🚩 FOUL</b><span>' + (d.q || '') + '</span>', 2200, 'foul'); } catch (e) {} return r; };
/* ================= Pressekonferenz ================= */
function X(c) { return c.ext || (c.ext = { mor: 60, brd: 60, fame: 50, coach: 60 }); }
function eff(c, e) {
  var x = X(c), parts = []; [['mor', 'Moral'], ['brd', 'Vorstand'], ['fame', 'Bekanntheit'], ['coach', 'Trainer']].forEach(function (k) { if (e[k[0]]) { x[k[0]] = clamp(x[k[0]] + e[k[0]], 0, 100); parts.push(k[1] + (e[k[0]] > 0 ? ' +' : ' ') + e[k[0]]); } });
  if (c.type === 'manager' && x.brd <= 15) c.news.unshift({ w: c.ei, s: c.season, t: '⚠ Der Vorstand zweifelt an dir – die Zufriedenheit ist kritisch!' }); return parts.join(' · ');
}
Ext.pk = function (title, qs, c, done, opts) {
  opts = opts || {}; var i = 0;
  function show() {
    if (i >= qs.length) { if (done) done(); return; } var q = qs[i], fb = h('div', { class: 'msg', style: 'display:none' }), api;
    var body = h('div', { class: 'pk' }, h('div', { class: 'pk-q' }, '🎤 ' + q.q), q.a.map(function (a) { return h('button', { class: 'btn pk-a', onclick: function () { Au.sfx('click'); var txt = eff(c, a.e); fb.style.display = 'block'; fb.textContent = (txt ? txt : 'Keine Reaktion') + (a.r ? ' – ' + a.r : ''); [].forEach.call(body.querySelectorAll('.pk-a'), function (b) { b.disabled = true; }); setTimeout(function () { api.close(); i++; show(); }, 1700); } }, a.t); }), fb);
    api = UI.modal(title + ' (' + (i + 1) + '/' + qs.length + ')', body, [{ t: 'Keine Antwort (überspringen)', fn: function () { i++; show(); } }]);
  }
  show();
};
function mgrPre(c, info) {
  var opp = DB.club(info.mine[0] === c.clubId ? info.mine[1] : info.mine[0]);
  var qs = [{ q: 'Wie schätzen Sie ' + opp.name + ' vor dem Spiel ein?', a: [{ t: 'Ein starker Gegner – wir bereiten uns akribisch vor.', e: { mor: 3, brd: 2 } }, { t: 'Das wird ein Spaziergang für uns.', e: { mor: 4, brd: -4 }, r: 'Arrogant, sagt die Presse.' }, { t: 'Sie sind klar besser. Wir hoffen auf ein Wunder.', e: { mor: -6, brd: -3 } }] },
    { q: 'Wie ist die Stimmung in Ihrer Mannschaft?', a: [{ t: 'Bestens – alle brennen auf dieses Spiel!', e: { mor: 4, brd: 1 } }, { t: 'Es gibt Probleme, die lösen wir intern.', e: { mor: 0, brd: 2 } }, { t: 'Einige Spieler hängen durch.', e: { mor: -5, brd: -3 } }] }];
  if (info.ko) qs.push({ q: 'Es geht um alles – was erwarten Sie vom Spiel?', a: [{ t: 'Wir ziehen weiter. Punkt.', e: { mor: 3, brd: 3 } }, { t: 'Es ist nur ein Spiel.', e: { mor: -2, brd: -1 } }, { t: 'Wir spielen mit Herz und Leidenschaft.', e: { mor: 5, brd: 1 } }] });
  return qs;
}
function mgrPost(res) {
  var my = res.myG, op = res.opG;
  if (my > op) return [{ q: 'Glückwunsch zum Sieg! Was war der Schlüssel?', a: [{ t: 'Die Mannschaft – ich bin stolz auf jeden Einzelnen.', e: { mor: 6, brd: 2 } }, { t: 'Mein Matchplan ist voll aufgegangen.', e: { mor: -1, brd: 4 } }, { t: 'Wir hatten auch etwas Glück.', e: { mor: 1, brd: -1 } }] }];
  if (my < op) return [{ q: 'Enttäuschende Niederlage – wer trägt die Verantwortung?', a: [{ t: 'Die Verantwortung liegt allein bei mir.', e: { mor: 4, brd: 1 } }, { t: 'Die Spieler haben nicht geliefert.', e: { mor: -8, brd: 0 } }, { t: 'Der Schiedsrichter hat das Spiel entschieden.', e: { mor: -2, brd: -5 } }] }];
  return [{ q: 'Unentschieden – ein gewonnener oder zwei verlorene Punkte?', a: [{ t: 'Wir nehmen den Punkt und arbeiten weiter.', e: { mor: 2, brd: 1 } }, { t: 'Zwei verlorene Punkte, wir waren besser.', e: { mor: 1, brd: -1 } }] }];
}
function plPost(c, res) {
  var qs = [{ q: 'Sie standen heute im Mittelpunkt – wie fühlen Sie sich?', a: [{ t: 'Ich bin glücklich, aber das Team steht an erster Stelle.', e: { fame: 3, coach: 4, mor: 3 } }, { t: 'Ich wusste, dass ich es draufhabe!', e: { fame: 6, coach: -3, mor: -2 }, r: 'Selbstbewusst – manche sagen arrogant.' }, { t: 'Ach, es war nur ein ganz normales Spiel.', e: { fame: -2, coach: 1 } }] },
    { q: 'Wie sehen Sie Ihre Zukunft – wollen Sie wechseln?', a: [{ t: 'Ich bin glücklich hier und will Titel gewinnen.', e: { coach: 5, fame: 1 } }, { t: 'Ich schließe nichts aus – große Klubs schauen genau hin.', e: { coach: -5, fame: 5 } }, { t: 'Das entscheidet mein Berater.', e: { coach: -1, fame: 1 } }] }];
  return qs;
}
/* ================= Karriere-Hooks ================= */
var op = C.play;
C.play = function () {
  var c = C.state; if (!c || (c.type !== 'manager' && c.type !== 'player')) return op();
  var info = C.nextInfo(c); if (!info || !info.mine) return op();
  if (c.type === 'manager' && (info.ko || Math.random() < .35)) return Ext.pk('PRESSEKONFERENZ VOR DEM SPIEL', mgrPre(c, info), c, op);
  if (c.type === 'player' && Math.random() < .6) return Ext.personal(c, op, info);
  op();
};
Ext.personal = function (c, done, info) {
  var me = C.myPlayer(c), club = DB.club(c.clubId), kit = DB.kitColors(club, 'home'), look = W.appearance(me, kit, { number: me.num }), locker = Math.random() < .5, mate = W.appearance(DB.newPlayer({ id: 'mate' + Math.random(), pos: 'CM', ovr: 75, age: 27 }), kit, {}), coach = suit('#c68e66', 'short', '#999', '#1a2a3a');
  if (locker) Ext.scene({ title: 'KABINE – VOR DEM SPIEL', endText: 'Auf geht\'s!', tail: 1.8, dist: 5.8, bg: '#0a1a14', actors: [{ look: coach, x: -1.6, yaw: Math.PI / 2 - .3 }, { look: look, x: 0, yaw: 0 }, { look: mate, x: 1.6, yaw: -Math.PI / 2 + .3 }], lines: [{ who: 0, text: 'Konzentration, Jungs! Heute holen wir die drei Punkte.', sec: 3.2 }, { who: 1, text: 'Ich bin bereit. Gebt mir die Bälle!', sec: 2.8 }, { who: 2, text: 'Wir sind ein Team – alle für einen!', sec: 2.6 }], anim: function (t, r, u) { r[1].shR.rotation.x = -1.1 * u; r[2].shR.rotation.x = -1.1 * u; r[0].shR.rotation.x = -1.1 * u; }, onEnd: done });
  else Ext.scene({ title: 'TRAINING – ' + me.name, endText: 'Training beendet', tail: 1.5, dist: 5, bg: '#0b2a12', actors: [{ look: look, x: 0, yaw: .3 }, { look: coach, x: 1.8, yaw: -Math.PI / 2 }], lines: [{ who: 1, text: 'Noch ein Antritt! Du wirst von Woche zu Woche besser.', sec: 3.4 }, { who: 0, text: 'Mehr Tempo – heute will ich glänzen.', sec: 3 }], anim: function (t, r) { W.runPose(r[0], t * 9, .7, 1); r[0].group.position.z = Math.sin(t * .8) * .5; r[1].shR.rotation.x = -1.2; }, onEnd: done });
};
var oam = C.afterMatch;
C.afterMatch = function (c, res, cfg) {
  var r = oam.apply(C, arguments);
  try { var mine = r.mine, side = mine.userSide || 0, my = mine.score[side], opg = mine.score[1 - side], x = X(c);
    if (c.type === 'manager' && my > opg && x.mor >= 75 && x.brd >= 70) { c.budget = Math.round((c.budget + .8) * 10) / 10; c.news.unshift({ w: c.ei, s: c.season, t: '💶 Vorstandsprämie (0,8 Mio €) für den erfolgreichen Lauf.' }); }
    setTimeout(function () {
      if (c.type === 'manager' && (cfg.knockout || my < opg || Math.random() < .5)) Ext.pk('PRESSEKONFERENZ NACH DEM SPIEL', mgrPost({ myG: my, opG: opg }), c, function () { if (C.state === c) C.hubScreen('overview'); });
      else if (c.type === 'player' && res.player && (res.player.rating >= 7.6 || res.player.goals > 0 || cfg.knockout)) UI.modal('📨 PK-EINLADUNG', h('p', null, 'Nach deiner starken Leistung (Note ' + res.player.rating.toFixed(1) + ') laden dich die Medien zur Pressekonferenz ein. Willst du antreten?'), [{ t: 'Zur Pressekonferenz', primary: true, fn: function () { Ext.pk('PRESSEKONFERENZ – ' + C.myPlayer(c).name, plPost(c, res), c, function () { if (C.state === c) C.hubScreen('overview'); }); } }, { t: 'Absagen', fn: function () { eff(c, { fame: -2 }); } }]);
    }, 700); } catch (e) { console.error(e); }
  return r;
};
/* ================= Hub: Moral / Vorstand + Transfer-Gerüchte-Ticker ================= */
function rumors(c) {
  var e = X(c); if (e.rumEi === c.ei && e.rum) return e.rum; var out = [], cls = DB.CLUBS;
  for (var i = 0; i < 5; i++) { var cl = pick(cls), sq = c.world.squads[cl.id].slice(0, 14), p = pick(sq), buyer = pick(cls.filter(function (x) { return x.id !== cl.id; })); out.push(pick(['🗞 ' + buyer.name + ' beobachtet ' + p.name + ' (' + cl.short + ', OVR ' + p.ovr + ')', '🔥 Gerücht: ' + buyer.short + ' bereitet Angebot für ' + p.name + ' vor – Marktwert ' + DB.fmtMoney(p.value), '💬 ' + p.name + ' (' + cl.short + ') soll Wechselgedanken haben – ' + buyer.short + ' lauert'])); }
  if (c.type === 'manager') { var mine = c.world.squads[c.clubId].filter(function (p) { return p.ovr >= 74; }); if (mine.length) { var mp = pick(mine), by = pick(cls.filter(function (x) { return x.id !== c.clubId && x.ovr >= mp.ovr - 6; })); if (by) { out.unshift('📣 ' + by.name + ' will ' + mp.name + ' – ' + (Math.random() < .5 ? 'Berater bestätigt Interesse' : 'Vorstand dementiert')); if (Math.random() < .25 && !c.offers.some(function (o) { return o.pid === mp.id; })) { c.offers.push({ pid: mp.id, club: by.id, fee: Math.round(mp.value * (1 + Math.random() * .3) * 10) / 10, w: c.ei, kind: 'sale' }); out.unshift('💰 OFFIZIELL: ' + by.name + ' hat ein Angebot für ' + mp.name + ' abgegeben (Transfermarkt)!'); } } } }
  c.news.slice(0, 4).forEach(function (n) { out.push(n.t); }); e.rum = out; e.rumEi = c.ei; return out;
}
var ohs = C.hubScreen;
C.hubScreen = function (tab) {
  ohs.apply(C, arguments); var c = C.state; if (!c || c.type === 'tournament') return;
  try { var root = document.querySelector('.career-screen'); if (!root) return; var x = X(c), head = root.querySelector('.career-head');
    if (head) { var st = h('div', { class: 'ch-stats' }, h('span', null, '💪 Moral ', h('b', null, x.mor)), c.type === 'manager' ? h('span', null, '🏛 Vorstand ', h('b', null, x.brd)) : h('span', null, '⭐ Bekanntheit ', h('b', null, x.fame)), c.type === 'player' ? h('span', null, '👔 Trainer ', h('b', null, x.coach)) : null); head.insertBefore(st, head.querySelector('.ch-actions')); }
    var txt = rumors(c).join('     ·     '); root.appendChild(h('div', { class: 'news-ticker' }, h('b', null, 'TRANSFERMARKT LIVE'), h('div', { class: 'tk-wrap' }, h('div', { class: 'tk-in', style: 'animation-duration:' + Math.max(40, txt.length / 6) + 's' }, txt + '     ·     ' + txt))));
  } catch (e) { console.error(e); }
};

// Complete a sale after the farewell so the player remains in the squad on screen.
var acceptSale = C.acceptOffer;
C.acceptOffer = function (c, offer) {
  var squad = c.world.squads[c.clubId], player = squad.filter(function (p) { return p.id === offer.pid; })[0];
  if (!player) return false;
  var club = DB.club(c.clubId), buyer = DB.club(offer.club);
  var kit = DB.kitColors(club, 'home');
  Ext.scene({
    title: 'TRANSFER-ABSCHIED · ' + club.short, endText: player.name + ' · Alles Gute!',
    dist: 6.8, bg: '#102d24', tail: 1.8,
    actors: [
      { look: W.appearance(player, kit, { number: player.num }), x: 0, yaw: .7 },
      { look: suit('#c68e66', 'short', '#333', '#183a53'), x: -1.6, yaw: .8 },
      { look: suit('#a86f4d', 'short', '#222', '#183a53'), x: 1.6, yaw: -.8 }
    ],
    lines: [
      { text: club.name + ' verabschiedet ' + player.name + ' vor dem Stadion.', sec: 2.8 },
      { who: 1, text: 'Danke für deinen Einsatz. Alles Gute beim neuen Verein!', sec: 3 },
      { who: 0, text: 'Danke an die Fans. Ich werde die Zeit hier nie vergessen.', sec: 3 },
      { text: 'Neues Kapitel · ' + buyer.name, sec: 2 }
    ],
    anim: function (t, rigs) {
      var u = clamp((t - 7) / 4, 0, 1);
      rigs[1].shR.rotation.x = -1.1 + Math.sin(t * 7) * .13;
      rigs[2].shR.rotation.x = -1.1 + Math.sin(t * 7 + 1) * .13;
      if (u > 0) { W.runPose(rigs[0], t * 8, .45, .55); rigs[0].group.position.x = u * 2.2; rigs[0].group.rotation.y = Math.PI / 2; }
    },
    onEnd: function () { acceptSale.call(C, c, offer); C.save(c.slot || 1); if (C.state === c) C.hubScreen('market'); }
  });
  return true;
};

// Short manager scenes around important fixtures.
var playCareer = C.play;
C.play = function () {
  var c = C.state, info = c && C.nextInfo(c);
  if (!c || c.type !== 'manager' || !info || !info.mine || (!info.ko && Math.random() > .3)) return playCareer();
  var club = DB.club(c.clubId), squad = c.world.squads[c.clubId], kit = DB.kitColors(club, 'home');
  var leaders = squad.slice(0, 2);
  if (leaders.length < 2) return playCareer();
  var themes = [
    { title: 'KABINE · TEAM-ANSAGE', lines: ['Bleibt kompakt und helft euch gegenseitig.', 'Wir sind bereit. Gemeinsam holen wir das!', 'Auf geht’s, Team!'] },
    { title: 'SPIELERTUNNEL · VOR DEM ANPFIFF', lines: ['Die Fans warten auf euch. Bleibt konzentriert.', 'Wir gehen zusammen raus.', 'Los geht’s!'] },
    { title: 'KABINE · WICHTIGES SPIEL', lines: ['Heute zählt jede Entscheidung. Glaubt an euren Plan.', 'Wir geben bis zur letzten Minute alles.', 'Auf geht’s!'] }
  ];
  var scene = pick(themes);
  Ext.scene({ title: scene.title, bg: '#10251e', dist: 6,
    actors: [{ look: suit('#c68e66', 'short', '#333', '#183a53'), x: -1.6, yaw: .6 },
      { look: W.appearance(leaders[0], kit, { number: leaders[0].num }), x: 0 },
      { look: W.appearance(leaders[1], kit, { number: leaders[1].num }), x: 1.6, yaw: -.6 }],
    lines: scene.lines.map(function (text, i) { return { who: i, text: text, sec: 2.5 }; }),
    anim: function (t, rigs, u) { rigs[1].shR.rotation.x = -u * 1.3; rigs[2].shR.rotation.x = -u * 1.3; },
    onEnd: playCareer
  });
};
})();
