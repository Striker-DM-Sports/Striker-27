/* STRIKER 27 - gameplay.js : Match-Engine (Physik, KI, Torwart-KI, Steuerung, HUD, Pause-Menü) */
(function () {
'use strict';
var S27 = window.S27 = window.S27 || {};
var G = S27.Game = {};
var W = S27.World, DB = S27.DB, Au = S27.Audio, Cut = S27.Cut, T = window.THREE;
var HL = 52.5, HW = 34;

/* ---------- kleines DOM-Helferlein (global für alle Module) ---------- */
function addKid(e, c) { if (c == null || c === false) return; if (Array.isArray(c)) c.forEach(function (x) { addKid(e, x); }); else e.appendChild(c.nodeType ? c : document.createTextNode(c)); }
S27.h = function (tag, a) {
  var e = document.createElement(tag);
  if (a) for (var k in a) { var v = a[k]; if (v == null || v === false) continue; if (k === 'class') e.className = v; else if (k === 'style') e.style.cssText = v; else if (k === 'html') e.innerHTML = v; else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : v); }
  for (var i = 2; i < arguments.length; i++) addKid(e, arguments[i]);
  return e;
};
var h = S27.h;
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function rnd(a, b) { return a + Math.random() * (b - a); }
function dist(ax, az, bx, bz) { return Math.sqrt((ax - bx) * (ax - bx) + (az - bz) * (az - bz)); }
function angDiff(a, b) { var d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; }
var m = null, KEYS = {}, MOUSE = { l: false, r: false };
G.match = function () { return m; };

/* ---------- Eingabe ---------- */
window.addEventListener('keydown', function (e) {
  if (!m) return;
  var k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (['w', 'a', 's', 'd', 'e', 'q', 'f', 'c', 'y', 'm', 'v', '-', '+', 'Shift', 'Escape', ' '].indexOf(k) >= 0 || k === 'z') e.preventDefault();
  if (k === 'z') k = 'y';
  if (KEYS[k]) return; KEYS[k] = true; if (e.key === 'Shift') KEYS.shift = true;
  onKeyDown(k, e);
});
window.addEventListener('keyup', function (e) { var k = e.key.length === 1 ? e.key.toLowerCase() : e.key; if (k === 'z') k = 'y'; KEYS[k] = false; if (e.key === 'Shift') KEYS.shift = false; if (m) onKeyUp(k); });
window.addEventListener('blur', function () { KEYS = {}; });
window.addEventListener('contextmenu', function (e) { if (m) e.preventDefault(); });
window.addEventListener('mousedown', function (e) { if (!m || m.paused) return; if (e.target.closest && e.target.closest('.hud-ui')) return; if (e.button === 0) { MOUSE.l = true; onKeyDown('mouseL'); } if (e.button === 2) { MOUSE.r = true; onKeyDown('mouseR'); } });
window.addEventListener('mouseup', function (e) { if (e.button === 0) MOUSE.l = false; if (e.button === 2) MOUSE.r = false; });

/* ---------- Aufbau ---------- */
function colorDist(a, b) { var A = new T.Color(a), B = new T.Color(b); return Math.sqrt(Math.pow(A.r - B.r, 2) + Math.pow(A.g - B.g, 2) + Math.pow(A.b - B.b, 2)); }
function gkKit(team, other) {
  var opts = ['#e8ff1a', '#ff7a00', '#19d3ff', '#ff4fd8', '#33ff88'];
  for (var i = 0; i < opts.length; i++) if (colorDist(opts[i], team.kit.shirt) > .6 && colorDist(opts[i], other.kit.shirt) > .5) return { shirt: opts[i], shorts: '#111111', socks: opts[i] };
  return { shirt: '#111111', shorts: '#111111', socks: '#111111' };
}
function facadeFor(club) { var c = new T.Color(club.kits.home.shirt); if (c.r > c.g * 1.3 && c.r > c.b * 1.3) return 'red'; if (c.b > c.r * 1.3 && c.b > c.g) return 'blue'; return 'white'; }
function makeRig(ent) {
  var t = m.teams[ent.team], gk = ent.data.pos === 'GK';
  var kit = gk ? t.gkKit : t.kit;
  var rig = W.makePlayer(W.appearance(ent.data, kit, { gk: gk }));
  rig.group.traverse(function (o) { if (o.isMesh) o.frustumCulled = true; });
  m.scene.add(rig.group); return rig;
}
function rebuildRig(ent) { if (ent.rig) m.scene.remove(ent.rig.group); ent.rig = makeRig(ent); ent.gk = ent.data.pos === 'GK'; ent.rig.group.position.set(ent.x, 0, ent.z); }

G.start = function (cfg) {
  G.stop(true);
  var dif = DB.DIFFICULTY[clamp((cfg.difficulty || 5) - 1, 0, 9)];
  var hc = cfg.home.club, ac = cfg.away.club;
  var world = W.buildMatch({ stadium: cfg.stadium, tod: cfg.tod, weather: cfg.weather, facade: facadeFor(hc) });
  m = { cfg: cfg, world: world, scene: world.scene, camera: world.camera, teams: [], players: [], state: 'LOAD', clock: 0, half: 1, halfSec: (cfg.halfMin || 4) * 60, dif: dif,
    paused: false, over: false, camOverride: null, cutscene: null, toasts: [], time: 0, goals: [], cards: [], passTarget: null, restart: null, stateT: 0, recStop: 0, charge: 0, charging: false,
    ctrl: null, career: !!cfg.controlled, camPos: new T.Vector3(0, 26, 50), camLook: new T.Vector3(), possT: [0, 0], lastBallX: 0, subLog: [] };
  var kits = [cfg.home.kit || 'home', cfg.away.kit || 'away'];
  [cfg.home, cfg.away].forEach(function (side, ti) {
    var club = side.club, sq = side.squad;
    var team = { idx: ti, club: club, squad: sq, formation: side.formation || '4-3-3', mentality: side.mentality == null ? 2 : side.mentality, lineup: side.lineup, dir: ti === 0 ? 1 : -1, score: 0, ents: [], subs: 0,
      kit: DB.kitColors(club, kits[ti]), stats: { shots: 0, sot: 0, fouls: 0, yellow: 0, red: 0, corners: 0, passes: 0, saves: 0 } };
    m.teams.push(team);
  });
  if (colorDist(m.teams[0].kit.shirt, m.teams[1].kit.shirt) < .42) m.teams[1].kit = DB.kitColors(ac, kits[1] === 'away' ? 'third' : 'away');
  if (colorDist(m.teams[0].kit.shirt, m.teams[1].kit.shirt) < .42) m.teams[1].kit = DB.kitColors(ac, 'home');
  m.teams.forEach(function (t, ti) { t.gkKit = gkKit(t, m.teams[1 - ti]); });
  m.teams.forEach(function (team, ti) {
    var arranged = team.lineup && team.lineup.length === 11 ? team.lineup.map(function (id) { return team.squad.filter(function (p) { return p.id === id; })[0]; }) : null;
    if (!arranged || arranged.some(function (p) { return !p; })) arranged = DB.arrange(team.squad.slice(0, 11), team.formation);
    var f = DB.FORMATIONS[team.formation];
    arranged.forEach(function (data, s) {
      var ent = { team: ti, slot: s, idx: ti * 11 + s, data: data, slotPos: f.slots[s], x: 0, z: 0, vx: 0, vz: 0, face: ti === 0 ? Math.PI / 2 : -Math.PI / 2, yaw: 0, phase: Math.random() * 6, gk: data.pos === 'GK', noPick: 0, think: Math.random(), stamina: 1, yOff: 0, kick: 0, off: false, yellow: 0, tackleCD: 0 };
      ent.yaw = ent.face; ent.rig = makeRig(ent); team.ents.push(ent); m.players.push(ent);
    });
  });
  var bm = W.makeBall(); m.scene.add(bm);
  m.ball = { pos: new T.Vector3(0, .11, 0), vel: new T.Vector3(), owner: null, lastTouch: null, lastTeam: -1, mesh: bm, goalFlag: false };
  /* Steuerung: Spieler-Karriere = nur der erstellte Spieler, sonst Wechsel erlaubt */
  if (cfg.controlled) { var ce = m.players.filter(function (p) { return p.team === 0 && p.data.id === cfg.controlled; })[0]; m.ctrl = ce || null; m.lockCtrl = !!ce; }
  if (!m.ctrl) m.ctrl = m.teams[0].ents[9] || m.teams[0].ents[10];
  Cut.Replay.init();
  buildHud();
  W.setActive({ scene: m.scene, camera: m.camera, update: world.update });
  W.renderer.toneMappingExposure = world.exposure;
  W.onTick = tick;
  Au.startCrowd(); Au.setCrowd(.35); Au.onSubtitle = showSub;
  kickoffSetup(0, true);
  m.state = 'INTRO'; m.stateT = 0;
  m.cutscene = Cut.intro(m);
  banner('', true);
};

G.stop = function (silent) {
  if (!m) return;
  Au.stopSpeech(); Au.setCrowd(.25); Au.onSubtitle = null;
  var hud = document.getElementById('hud'); if (hud) hud.remove();
  if (m.scene) W.disposeScene(m.scene);
  W.onTick = null; m = null; KEYS = {};
};

/* ---------- Positionen ---------- */
function formTarget(p, out) {
  var t = m.teams[p.team], f = p.slotPos, dir = t.dir, b = m.ball, ment = DB.MENTALITY[t.mentality];
  var depth = f[1] + ment.push, bd = (b.pos.x * dir + HL) / 105;
  var own = b.owner && b.owner.team === p.team;
  if (f[0] !== 'GK') depth += (bd - .5) * .34;
  if (own) depth += .07 * Math.min(1, f[1] * 1.6); else if (b.owner) depth -= .03;
  depth = clamp(depth, f[0] === 'GK' ? .02 : .05, .95);
  out.x = -dir * HL + dir * depth * 105;
  out.z = clamp(f[2] * dir * 30 * (own ? 1.05 : .86) + b.pos.z * .16, -32, 32);
}
function placeKickoff(team, ti, kicking) {
  team.ents.forEach(function (p) {
    var f = p.slotPos, d = Math.min(f[1] + DB.MENTALITY[team.mentality].push * .4, .47);
    p.x = -team.dir * HL + team.dir * d * 105; p.z = f[2] * team.dir * 26; p.vx = p.vz = 0; p.face = team.dir > 0 ? Math.PI / 2 : -Math.PI / 2; p.yaw = p.face;
    p.dive = null; p.slide = null; p.celeb = null; p.hold = false; p.yOff = 0; p.noPick = 0;
  });
  if (kicking) {
    var k = team.ents.filter(function (p) { return !p.off && !p.gk; }).sort(function (a, b) { return b.slotPos[1] - a.slotPos[1]; })[0];
    k.x = -team.dir * 1.2; k.z = 0; return k;
  }
}
function kickoffSetup(kickTeam, first) {
  var k = null;
  m.teams.forEach(function (t, ti) { var r = placeKickoff(t, ti, ti === kickTeam); if (r) k = r; });
  var b = m.ball; b.pos.set(0, .11, 0); b.vel.set(0, 0, 0); b.owner = k; b.lastTeam = kickTeam; b.lastTouch = k; m.passTarget = null; m.restart = null;
  m.kickTeam = kickTeam; m.kicker = k; k.hold = true; k.face = m.teams[kickTeam].dir > 0 ? Math.PI / 2 : -Math.PI / 2; k.yaw = k.face;
  if (m.ctrl && m.ctrl.team === 0 && !m.lockCtrl && kickTeam === 0) m.ctrl = k;
  m.players.forEach(function (p) { if (p.off) p.rig.group.visible = false; });
}

/* ---------- Ball-Aktionen ---------- */
function nameOf(p) { return p ? p.data.name : ''; }
function teamName(i) { return m.teams[i].club.name; }
function kickBall(p, dx, dz, speed, vy, sound) {
  var b = m.ball, l = Math.sqrt(dx * dx + dz * dz) || 1;
  b.owner = null; b.vel.set(dx / l * speed, vy, dz / l * speed); if (b.pos.y < .12) b.pos.y = .13;
  b.lastTouch = p; b.lastTeam = p.team; b.lastTouchT = m.time; p.noPick = .45; p.kick = .32; p.hold = false; p.face = Math.atan2(dx, dz);
  if (sound !== false) Au.sfx(speed > 19 ? 'shot' : 'kick');
}
function passSkill(p) { return clamp(.55 + (p.data.ovr - 50) / 90, .4, .98); }
function doPass(p, tg, mode) {
  var b = m.ball, dx = tg.x - p.x, dz = tg.z - p.z, d = Math.sqrt(dx * dx + dz * dz) || 1, dirT = m.teams[p.team].dir;
  var leadT = mode === 'through' ? .95 : .3 + d * .01, lx = tg.x + tg.vx * leadT, lz = tg.z + tg.vz * leadT;
  if (mode === 'through') { lx += dirT * 5; }
  lx = clamp(lx, -HL + .5, HL - .5); lz = clamp(lz, -HW + .5, HW - .5);
  var ex = lx - b.pos.x, ez = lz - b.pos.z, dd = Math.sqrt(ex * ex + ez * ez) || 1;
  var speed = clamp(dd * .85 + 8, 9, mode === 'through' ? 27 : 24), vy = 0;
  var err = (1 - passSkill(p)) * .12 * (Math.random() * 2 - 1), c = Math.cos(err), s = Math.sin(err);
  var nx = ex * c - ez * s, nz = ex * s + ez * c;
  if (mode === 'lob' || dd > 30) { var Tt = dd / (speed * .9); vy = 4.9 * Tt * .95; speed *= .9; }
  kickBall(p, nx, nz, speed, vy, false); Au.sfx('pass');
  m.passTarget = tg; m.teams[p.team].stats.passes++;
  if (p.team === 0 && !m.lockCtrl && tg.team === 0) m.ctrl = tg;
  Au.say(mode === 'through' ? 'through' : dd > 28 ? 'longpass' : 'pass', { p: nameOf(p), q: nameOf(tg), t: teamName(p.team) });
}
function shotTarget(p, aimZ) {
  var dir = m.teams[p.team].dir, gx = dir * HL;
  return { x: gx, z: aimZ, y: rnd(.35, 2.05) };
}
function doShoot(p, aimZ, power, bigY) {
  var b = m.ball, t = m.teams[p.team], dir = t.dir, tg = shotTarget(p, aimZ);
  if (bigY != null) tg.y = bigY;
  var dx = tg.x - b.pos.x, dz = tg.z - b.pos.z, d = Math.sqrt(dx * dx + dz * dz);
  var q = clamp(.45 + (p.data.ovr - 50) / 80, .35, 1.0), aim = p.team === 1 ? m.dif.aiAim : 1;
  var err = (1 - q * (p.team === 1 ? aim : 1)) * (.12 + d * .006) * (Math.random() * 2 - 1);
  var errY = (1 - q) * .8 * (Math.random() * 2 - 1);
  var speed = (20 + q * 11) * (power || 1), Tt = d / speed;
  var zt = tg.z + Math.tan(err) * d, yt = clamp(tg.y + errY, .1, 3.5);
  var vy = (yt - b.pos.y + 4.9 * Tt * Tt) / Tt;
  var vzx = dx / Tt, vzz = (zt - b.pos.z) / Tt;
  var on = Math.abs(zt) < 3.66 && yt < 2.44 && yt > 0;
  kickBall(p, vzx, vzz, Math.sqrt(vzx * vzx + vzz * vzz), vy, false); b.vel.set(vzx, clamp(vy, -2, 12), vzz);
  m.shotCD = m.shotCD || [0, 0]; m.shotCD[p.team] = 3.5;
  Au.sfx('shot'); t.stats.shots++; if (on) t.stats.sot++; b.shotBy = p; b.shotOn = on; b.shotT = 0;
  p.data.shots = (p.data.shots || 0) + 1;
  Au.say('shot', { p: nameOf(p), t: teamName(p.team) });
  if (!on) b.willMiss = true; else b.willMiss = false;
}
function doCross(p, power) {
  var b = m.ball, t = m.teams[p.team], dir = t.dir, gx = dir * HL;
  var best = null, bs = -1e9;
  t.ents.forEach(function (q) { if (q === p || q.off || q.gk) return; var dd = dist(q.x, q.z, gx - dir * 9, 0); if (Math.abs(q.x - gx) < 22 && Math.abs(q.z) < 18) { var sc = -dd; if (sc > bs) { bs = sc; best = q; } } });
  var tx = best ? best.x + best.vx * .6 : gx - dir * 9, tz = best ? best.z + best.vz * .6 : -Math.sign(p.z || 1) * 3;
  var dx = tx - b.pos.x, dz = tz - b.pos.z, d = Math.sqrt(dx * dx + dz * dz);
  var Tt = clamp(d / (13 + 12 * power), .8, 2.2), vy = 4.9 * Tt * (.95 + power * .15);
  var err = (1 - passSkill(p)) * .1 * (Math.random() * 2 - 1);
  var vx = dx / Tt, vz = dz / Tt, c = Math.cos(err), s = Math.sin(err);
  kickBall(p, vx * c - vz * s, vx * s + vz * c, Math.sqrt(vx * vx + vz * vz), vy, false); Au.sfx('kick');
  m.passTarget = best; t.stats.passes++;
  if (best && p.team === 0 && !m.lockCtrl) m.ctrl = best;
  Au.say('cross', { p: nameOf(p), t: teamName(p.team) });
}
function bestPass(p, risk, dirVec) {
  var t = m.teams[p.team], dir = t.dir, best = null, bs = -1e9, opp = m.teams[1 - p.team].ents;
  t.ents.forEach(function (q) {
    if (q === p || q.off) return;
    var dx = q.x - p.x, dz = q.z - p.z, d = Math.sqrt(dx * dx + dz * dz);
    if (d < 4 || d > 42) return;
    var score = dir * dx * (.03 + risk * .06) - d * .03;
    var near = 99; opp.forEach(function (o) { if (!o.off) near = Math.min(near, dist(o.x, o.z, q.x, q.z)); });
    score += Math.min(near, 8) * .32;
    if (q.gk) score -= 3;
    if (dirVec) { var cs = (dx * dirVec.x + dz * dirVec.z) / d; if (cs < .45) return; score += cs * 5; }
    else if (dir * dx < -10) score -= 2;
    if (score > bs) { bs = score; best = q; }
  });
  return best;
}

/* ---------- Fouls, Karten, Tackling ---------- */
function startSlide(p, dx, dz) { if (p.slide || p.tackleCD > 0 || p.dive) return; var l = Math.sqrt(dx * dx + dz * dz) || 1; p.slide = { t: 0, dx: dx / l, dz: dz / l, hit: false }; p.tackleCD = 1.2; p.face = Math.atan2(dx, dz); Au.sfx('tackle'); }
function resolveTackle(p, v) { /* p grätscht/kämpft gegen Ballführenden v */
  var b = m.ball, dxs = v.x - p.x, dzs = v.z - p.z;
  var behind = (dxs * Math.sin(v.face) + dzs * Math.cos(v.face)) > 0 ? 0 : 1;   /* p steht hinter v? */
  var rel = (p.x - v.x) * Math.sin(v.face) + (p.z - v.z) * Math.cos(v.face); behind = rel < -.3 ? 1 : 0;
  var skill = clamp(.4 + (p.data.ovr - v.data.ovr) / 80, .2, .8);
  var win = Math.random() < skill * (behind ? .75 : 1);
  var foulP = (win ? .03 : .17) + behind * .2;
  if (Math.random() < foulP) { doFoul(p, v); return; }
  if (win) { b.owner = null; b.vel.set(Math.sin(p.face) * rnd(2, 5), 1, Math.cos(p.face) * rnd(2, 5)); v.noPick = .7; p.noPick = .1; b.lastTouch = p; b.lastTeam = p.team; Au.say('tackle', { p: nameOf(p) }); m.teams[p.team].stats.tackles = (m.teams[p.team].stats.tackles || 0) + 1; }
}
function inBox(team, x, z) { var dir = m.teams[team].dir; var gx = -dir * HL; return Math.abs(z) < 20.16 && Math.abs(x - gx) < 16.5; }
function doFoul(p, v) {
  var b = m.ball, t = m.teams[p.team]; t.stats.fouls++;
  Au.sfx('foul'); b.owner = null; b.vel.set(0, 0, 0);
  var fx = v.x, fz = v.z;
  var back = Math.random() < .5, yel = Math.random() < (back ? .55 : .3), red = Math.random() < (back ? .07 : .03);
  Au.say('foul', { p: nameOf(p), q: nameOf(v), t: teamName(v.team) });
  var card = null;
  if (red) card = 'red'; else if (yel) { p.yellow++; card = p.yellow >= 2 ? 'red2' : 'yellow'; }
  if (card) { Au.sfx('card'); toast((card === 'yellow' ? '🟨 Gelbe Karte: ' : '🟥 Rote Karte: ') + p.data.name, card === 'yellow' ? '#ffd60a' : '#ff3b30');
    m.cards.push({ team: p.team, who: p.data, card: card, min: minute() }); if (card === 'yellow') { t.stats.yellow++; p.data.st.y++; Au.say('yellow', { p: nameOf(p) }); } else { t.stats.red++; p.data.st.r++; sendOff(p); Au.say('red', { p: nameOf(p), t: teamName(p.team) }); } }
  var pen = inBox(p.team, fx, fz);
  m.foulInfo = { x: fx, z: fz };
  m.pendingRestart = pen ? { type: 'penalty', team: v.team, x: m.teams[v.team].dir * (HL - 11), z: 0 } : { type: 'freekick', team: v.team, x: clamp(fx, -HL + 1, HL - 1), z: clamp(fz, -HW + 1, HW - 1) };
  m.state = 'FOUL'; m.stateT = 0; m.recStop = .9;
  if (pen) Au.say('penalty', { t: teamName(v.team) });
}
function sendOff(p) { p.off = true; p.rig.group.visible = false; p.x = 300; p.z = 300; }

/* ---------- Standardsituationen ---------- */
function setRestart(type, team, x, z) {
  var b = m.ball, t = m.teams[team], taker = null, bd = 1e9;
  if (type === 'goalkick') taker = t.ents.filter(function (p) { return p.gk && !p.off; })[0];
  else if (type === 'penalty') { taker = t.ents.filter(function (p) { return !p.off && !p.gk; }).sort(function (a, c) { return c.data.ovr - a.data.ovr; })[0]; }
  else t.ents.forEach(function (p) { if (p.off || p.gk) return; var d = dist(p.x, p.z, x, z) + (type === 'freekick' && Math.abs(x - t.dir * HL) < 30 ? -p.data.ovr * .1 : 0); if (d < bd) { bd = d; taker = p; } });
  if (!taker) taker = t.ents[5];
  b.pos.set(x, .11, z); b.vel.set(0, 0, 0); b.owner = taker; b.lastTeam = team; b.lastTouch = taker;
  taker.x = x - t.dir * .8; taker.z = z + (type === 'corner' ? -Math.sign(z) * .8 : 0); if (type === 'throwin') { taker.x = x; taker.z = z + Math.sign(z) * .6; }
  taker.vx = taker.vz = 0; taker.hold = true; taker.face = Math.atan2(t.dir * 1, -Math.sign(z) * (type === 'throwin' ? 1 : 0));
  if (type === 'penalty') { taker.x = x - t.dir * 2; taker.face = t.dir > 0 ? Math.PI / 2 : -Math.PI / 2; var opp = m.teams[1 - team]; opp.ents.forEach(function (p) { if (!p.gk) { var side = -t.dir; if (dist(p.x, p.z, x, z) < 14) { p.x = x + t.dir * (-14 - Math.random() * 4); } } }); t.ents.forEach(function (p) { if (p !== taker && !p.gk && dist(p.x, p.z, x, z) < 12) p.x = x - t.dir * (14 + Math.random() * 4); }); }
  m.restart = { type: type, team: team, taker: taker, t: 0, x: x, z: z };
  m.state = 'RESTART'; m.stateT = 0; m.passTarget = null;
  if (team === 0 && !m.lockCtrl) m.ctrl = taker;
  var nm = { throwin: 'EINWURF', goalkick: 'ABSTOSS', corner: 'ECKSTOSS', freekick: 'FREISTOSS', penalty: 'ELFMETER' }[type];
  toast(nm + ' ' + t.club.short, '#00b4ff');
  if (type === 'corner') { t.stats.corners++; Au.say('corner', { t: teamName(team) }); }
  else if (type === 'throwin') Au.say('throwin', { t: teamName(team) });
  else if (type === 'goalkick') Au.say('goalkick', { t: teamName(team) });
  else if (type === 'freekick') Au.say('freekick', { t: teamName(team), p: nameOf(taker) });
  Au.sfx('whistle');
}
function execRestart() {
  var r = m.restart; if (m.ball.owner !== r.taker) { m.state = 'PLAY'; m.restart = null; return; }
  var p = r.taker, t = m.teams[r.team], dir = t.dir, gx = dir * HL, b = m.ball;
  m.state = 'PLAY'; var rs = r; m.restart = null; p.hold = false;
  var dv = m.ctrl === p && !m.lockCtrl ? inputDir() : null;
  if (rs.type === 'penalty') { var az = rnd(-3, 3); if (dv) az = clamp(dv.z * 3.1, -3.2, 3.2); else az = (Math.random() < .5 ? -1 : 1) * rnd(1.6, 3.2); doShoot(p, az, 1, rnd(.3, 1.8)); return; }
  if (rs.type === 'corner') { doCross(p, .75); return; }
  if (rs.type === 'goalkick') {
    var tg = bestPass(p, .9, null), sub = tg ? tg : t.ents[8];
    var dx = sub.x - p.x, dz = sub.z - p.z, d = Math.sqrt(dx * dx + dz * dz); kickBall(p, dx, dz, clamp(d * .9, 14, 30), clamp(d * .22, 4, 10)); m.passTarget = sub; return;
  }
  if (rs.type === 'freekick' && Math.abs(gx - p.x) < 30 && Math.abs(p.z) < 24 && (dv ? false : Math.random() < .6)) { doShoot(p, rnd(-3, 3), 1.05, rnd(.6, 2.1)); return; }
  var tg2 = bestPass(p, .4, dv && (dv.x || dv.z) ? dv : null) || bestPass(p, .4, null);
  if (tg2) doPass(p, tg2, rs.type === 'freekick' && dist(p.x, p.z, tg2.x, tg2.z) > 28 ? 'lob' : 'ground');
}

/* ---------- Torwart-KI ---------- */
function updateGK(p, dt) {
  var t = m.teams[p.team], dir = t.dir, b = m.ball, ownX = -dir * HL, ment = DB.MENTALITY[t.mentality];
  if (p.dive) { updateDive(p, dt); return; }
  var tx, tz, speed = 5.2;
  var shotT = shotThreat(p);
  if (shotT) {
    if (p.gkShotSeen === b.lastTouchT) { tx=p.x; tz=p.z; }
    else if (p.reactT == null) p.reactT = m.dif.gkReact * (.75 + Math.random() * .5);
    if (p.reactT != null) p.reactT -= dt;
    tx = p.x; tz = p.z;
    if (p.reactT != null && p.reactT <= 0 && !p.dive) {
      p.gkShotSeen=b.lastTouchT;
      p.reactT = null;
      var dzz = clamp(shotT.z - p.z, -5, 5), up = clamp(shotT.y, 0, 2.3);
      var need = Math.abs(dzz), canReach = need < 1.4 + 6.2 * Math.max(.12, shotT.t - .05);
      p.dive = { t: 0, dur: clamp(shotT.t + .1, .35, .8), dz: dzz, dx: 0, up: up, from: { x: p.x, z: p.z }, tArr: shotT.t, reach: canReach };
      return;
    }
  } else {
    p.reactT = null;
    var gc = { x: ownX, z: 0 }, dBall = dist(b.pos.x, b.pos.z, ownX, 0);
    var dx = b.pos.x - ownX, dz = b.pos.z, l = Math.sqrt(dx * dx + dz * dz) || 1;
    var off = clamp(1.8 + dBall * .07 + ment.push * 18 * (m.teams[1 - p.team].ents.length ? 1 : 0), 1.6, 12);
    if (b.owner && b.owner.team !== p.team && dBall < 20) off = clamp(l * .22, 2, 6);
    tx = ownX + dx / l * off; tz = clamp(dz / l * off, -7, 7);
    if (b.owner === p) { holdGK(p, dt); return; }
    /* Flanken: herauslaufen */
    if (!b.owner && b.pos.y > .8 && Math.abs(b.pos.x - ownX) < 17 && Math.abs(b.pos.z) < 20 && b.lastTeam !== p.team) {
      var land = landing(b), dl = dist(land.x, land.z, p.x, p.z);
      var closest = true; t.ents.forEach(function (q) { if (q !== p && !q.off && dist(q.x, q.z, land.x, land.z) < dl - 1.5) closest = false; });
      if (closest && dl < 11 && Math.abs(land.x - ownX) < 13) { tx = land.x; tz = land.z; speed = 6.3; }
    }
    /* 1-gegen-1 */
    if (b.owner && b.owner.team !== p.team && inBox(p.team, b.owner.x, b.owner.z) && dist(b.owner.x, b.owner.z, p.x, p.z) < 12) { tx = b.owner.x - dir * -.0 + (ownX - b.owner.x) * .12; tz = b.owner.z * .9; speed = 5.6; if (dist(b.owner.x, b.owner.z, p.x, p.z) < 1.6 && Math.random() < dt * 1.6 * m.dif.gkSkill) { b.owner = null; b.vel.set(rnd(-2, 2), 2, rnd(-2, 2)); b.owner = p; Au.sfx('save'); toast('Torwart fängt den Ball ab!', '#2cff05'); } }
  }
  var ddx = tx - p.x, ddz = tz - p.z, dd = Math.sqrt(ddx * ddx + ddz * ddz);
  if (dd > .12) { var sp = Math.min(speed, dd * 5); p.vx += (ddx / dd * sp - p.vx) * Math.min(1, dt * 7); p.vz += (ddz / dd * sp - p.vz) * Math.min(1, dt * 7); } else { p.vx *= .8; p.vz *= .8; }
  if (!b.owner || b.owner !== p) { var fx = b.pos.x - p.x, fz = b.pos.z - p.z; p.face = Math.atan2(fx, fz); }
  /* Ball in Reichweite → Fangen / Abwehren (auch ohne Hechtsprung) */
  gkTouch(p, 1.15, false);
}
function landing(b) { var tt = (b.vel.y + Math.sqrt(Math.max(0, b.vel.y * b.vel.y + 2 * 9.8 * (b.pos.y - .11)))) / 9.8; return { x: b.pos.x + b.vel.x * tt, z: b.pos.z + b.vel.z * tt, t: tt }; }
function shotThreat(p) {
  var b = m.ball, dir = m.teams[p.team].dir, ownX = -dir * HL; if (b.owner || b.lastTeam === p.team) return null;
  var vx = b.vel.x * -dir; if (vx < 7) return null;   /* Richtung eigenes Tor */
  var tt = (ownX - b.pos.x) / b.vel.x; if (tt < 0 || tt > 1.6) return null;
  var y = b.pos.y + b.vel.y * tt - 4.9 * tt * tt, z = b.pos.z + b.vel.z * tt;
  if (Math.abs(z) > 5.6 || y > 3.0 || y < -.3) return null;
  return { t: tt, y: Math.max(0, y), z: z };
}
function updateDive(p, dt) {
  var d = p.dive; d.t += dt; var u = clamp(d.t / d.dur, 0, 1), e = Math.sin(u * Math.PI / 2);
  p.x = d.from.x; p.z = d.from.z + d.dz * e * (d.reach ? 1 : .8); p.vx = 0; p.vz = (d.dz / d.dur) * .5;
  p.yOff = Math.min(2.0, d.up * .75 + .2) * Math.sin(Math.PI * Math.min(1, u * 1.1));
  gkTouch(p, 1.0 + (d.reach ? .55 : .3), true);
  if (d.t > d.dur + .55) { p.dive = null; p.yOff = 0; }
}
function gkTouch(p, reach, diving) {
  var b = m.ball; if (b.owner && b.owner !== p) return; if (b.owner === p) return;
  if (p.noPick > 0) return;
  var hy = diving ? p.yOff + 1.0 : 1.2;
  var dx = b.pos.x - p.x, dz = b.pos.z - p.z, dy = b.pos.y - hy, d = Math.sqrt(dx * dx + dz * dz + dy * dy * .5);
  if (d > reach + .15) { p.gkContact = null; return; }
  if (d > reach || b.pos.y > 2.8) return;
  var contact = b.lastTouchT == null ? b.lastTouch : b.lastTouchT;
  if (p.gkContact === contact) return;
  p.gkContact = contact;
  var sp = b.vel.length(), isShot = b.shotBy && b.shotBy.team !== p.team && b.lastTeam !== p.team;
  var skill = m.dif.gkSkill * (p.team === 0 ? 1.1 : 1) * clamp(1.4 - sp / 45, .55, 1.15) * (diving ? 1 : .85) + (p.data.ovr - 70) * .004;
  if (!isShot && b.lastTeam === p.team) { takeBall(p); return; }   /* Rückpass: aufnehmen */
  if (Math.random() < clamp(skill, .1, .95)) {
    m.teams[p.team].stats.saves++;
    if (sp > 15 && Math.random() < .55) { /* abgewehrt */
      if (Math.random() < .35) b.vel.set(Math.sign(p.x) * rnd(3, 5), rnd(3, 5), (dz > 0 ? 1 : -1) * rnd(3, 6)); else b.vel.set(-b.vel.x * .3 + rnd(-3, 3), rnd(2, 5), b.vel.z * .2 + (dz > 0 ? 1 : -1) * rnd(2, 6)); b.lastTouch = p; b.lastTeam = p.team; p.noPick = .5; Au.sfx('save');
      Au.say('save', { q: nameOf(p), t: teamName(p.team) }); toast('PARADE! ' + p.data.name, '#00b4ff'); Au.roar(.4); m.world.excite = Math.max(m.world.excite, .5);
    } else { takeBall(p); Au.sfx('save'); Au.say('save', { q: nameOf(p), t: teamName(p.team) }); toast('GEHALTEN! ' + p.data.name, '#00b4ff'); if (isShot) Au.roar(.3); }
    b.shotBy = null; p.dive = p.dive ? p.dive : null;
  } else if (diving === true && p.dive && p.dive.reach) {
    /* Fingerspitzen: Ball wird abgefälscht */
    if (Math.random() < .5) { b.vel.multiplyScalar(.6); b.vel.y += 1.5; b.lastTouch = p; Au.sfx('save'); }
  }
}
function holdGK(p, dt) {
  if (p.hold) { p.vx *= .8; p.vz *= .8; return; }
  p.hold2 = (p.hold2 || 0) + dt; p.vx *= .8; p.vz *= .8;
  if (p.hold2 > 1.6) {
    p.hold2 = 0; var t = m.teams[p.team], tg = bestPass(p, .7, null) || t.ents[3];
    var dx = tg.x - p.x, dz = tg.z - p.z, d = Math.sqrt(dx * dx + dz * dz);
    kickBall(p, dx, dz, clamp(d * .9, 12, 28), d > 22 ? clamp(d * .2, 3, 9) : 0); m.passTarget = tg; Au.say(d > 28 ? 'longpass' : 'pass', { p: nameOf(p), q: nameOf(tg), t: teamName(p.team) });
    if (p.team === 0 && !m.lockCtrl) m.ctrl = tg;
  }
}

/* ====================== Teil 2: KI, Steuerung, Zustände, HUD ====================== */
function minute() { var base = m.half === 1 ? 0 : 45, mx = m.half === 1 ? 45 : 90; return Math.min(mx, base + Math.floor(m.clock / m.halfSec * 45)); }
function takeBall(p) {
  var b = m.ball;
  p.passer = (b.lastTouch && b.lastTouch.team === p.team && b.lastTouch !== p && m.time - (b.lastTouchT || 0) < 3.5) ? b.lastTouch : null;
  b.owner = p; b.vel.set(0, 0, 0); b.lastTouch = p; b.lastTeam = p.team; b.lastTouchT = m.time; p.think = .15 + Math.random() * .25; p.hold2 = 0; b.shotBy = null; m.passTarget = null;
  if (p.team === 0 && !m.lockCtrl) m.ctrl = p;
}
function inputDir() {
  var x = (KEYS.d ? 1 : 0) - (KEYS.a ? 1 : 0), z = (KEYS.s ? 1 : 0) - (KEYS.w ? 1 : 0), l = Math.sqrt(x * x + z * z);
  if (S27.Pad && S27.Pad.gp && (S27.Pad.ls.x || S27.Pad.ls.y)) { x = S27.Pad.ls.x; z = S27.Pad.ls.y; l = Math.hypot(x, z); }
  return l > 0 ? { x: x / l, z: z / l, len: Math.min(1, l) } : { x: 0, z: 0, len: 0 };
}
function maxSpeed(p) { return (6.1 + (p.data.ovr - 60) * .052) * (p.team === 1 ? m.dif.aiSpeed : (p === m.ctrl ? 1 : .96)) * (.82 + .18 * p.stamina); }
function moveTo(p, tx, tz, spd, dt) {
  var dx = tx - p.x, dz = tz - p.z, d = Math.sqrt(dx * dx + dz * dz), v = d < .3 ? 0 : Math.min(spd, d * 3.2);
  var k = Math.min(1, dt * 6); p.vx += (d > .01 ? dx / d * v - p.vx : -p.vx) * k; p.vz += (d > .01 ? dz / d * v - p.vz : -p.vz) * k;
  if (v > .8) p.face = Math.atan2(p.vx, p.vz);
}
function ranks() {
  var b = m.ball, bp = b.pos;
  m.teams.forEach(function (t) {
    t.chase = t.ents.filter(function (p) { return !p.off && !p.gk && !p.slide; }).sort(function (a, c) { return dist(a.x, a.z, bp.x, bp.z) - dist(c.x, c.z, bp.x, bp.z); }).slice(0, 3);
  });
}
var tgt = { x: 0, z: 0 };
function aiOff(p, dt) {
  if (m.state === 'KICKOFF') { p.vx *= .8; p.vz *= .8; return; }
  var t = m.teams[p.team], b = m.ball, ment = DB.MENTALITY[t.mentality], dir = t.dir, f = p.slotPos;
  formTarget(p, tgt);
  var tx = tgt.x, tz = tgt.z, sprint = false, rank = t.chase.indexOf(p);
  var ownerTeam = b.owner ? b.owner.team : -1;
  if (m.state === 'RESTART' || m.state === 'KICKOFF') { rank = rank > 0 ? rank : -1; if (m.restart && m.restart.type === 'penalty') rank = -1; }
  if (ownerTeam !== p.team) {
    var maxCh = b.owner ? 1 + (ment.press > .75 ? 1 : 0) : 2;
    if (rank >= 0 && rank < maxCh && !(m.state === 'KICKOFF')) {
      if (b.owner) { tx = b.owner.x + b.owner.vx * .25; tz = b.owner.z + b.owner.vz * .25; } else { tx = b.pos.x + b.vel.x * .3; tz = b.pos.z + b.vel.z * .3; }
      sprint = true;
      if (b.owner && p.tackleCD <= 0 && dist(p.x, p.z, b.owner.x, b.owner.z) < 1.15 && m.state === 'PLAY') {
        var rate = p.team === 1 ? m.dif.aiTackle : .45;
        if (Math.random() < dt * rate * 1.2) { p.tackleCD = 1.6; resolveTackle(p, b.owner); }
        else if (Math.random() < dt * rate * .35 && p.team === 1) startSlide(p, b.owner.x - p.x, b.owner.z - p.z);
      }
    }
  } else if (b.owner !== p) {
    var carrier = b.owner;
    if (f[1] > .55 && p.slotPos[0] !== 'GK') { tx += dir * (6 + ment.risk * 8); tz += (carrier ? Math.sign(p.z - carrier.z) * 5 : 0); if (Math.abs(tx) > HL - 4) tx = Math.sign(tx) * (HL - 4); sprint = true; }
    else if (rank === 1 || rank === 2) { tx = carrier.x + dir * 8; tz = carrier.z + (p.z > carrier.z ? 9 : -9); }
  }
  if (m.passTarget === p && !b.owner) { tx = b.pos.x + b.vel.x * .45; tz = b.pos.z + b.vel.z * .45; sprint = true; }
  if (m.state === 'RESTART' && m.restart && m.restart.team !== p.team && m.restart.type !== 'goalkick') {
    var dd = dist(p.x, p.z, m.restart.x, m.restart.z); if (dd < 8) { var ax = p.x - m.restart.x, az = p.z - m.restart.z, l = Math.sqrt(ax * ax + az * az) || 1; tx = m.restart.x + ax / l * 9; tz = m.restart.z + az / l * 9; sprint = true; }
  }
  moveTo(p, clamp(tx, -HL - 1, HL + 1), clamp(tz, -HW - 1, HW + 1), maxSpeed(p) * (sprint ? 1 : .72), dt);
}
function aiCarrier(p, dt) {
  var t = m.teams[p.team], dir = t.dir, gx = dir * HL, ment = DB.MENTALITY[t.mentality], opp = m.teams[1 - p.team].ents, b = m.ball;
  if (m.lockCtrl && p.team === 0 && m.callBall && m.time < m.callBall.until && m.callBall.from !== p) {
    var receiver = m.callBall.from, range = dist(p.x,p.z,receiver.x,receiver.z);
    if (range < 38 && range > 2 && p.think <= 0) {
      p.think = .45;
      var pressure = opp.reduce(function(best,q){return q.off ? best : Math.min(best,dist(q.x,q.z,receiver.x,receiver.z));},99);
      var dx=receiver.x-p.x, dz=receiver.z-p.z, len2=dx*dx+dz*dz, lane=99;
      opp.forEach(function(q) {
        if (q.off) return;
        var u=clamp(((q.x-p.x)*dx+(q.z-p.z)*dz)/len2,0,1);
        lane=Math.min(lane,dist(q.x,q.z,p.x+u*dx,p.z+u*dz));
      });
      var forward=dir*(receiver.x-p.x);
      var defenders=opp.filter(function(q){return !q.off;}).map(function(q){return dir*q.x;}).sort(function(a,b){return b-a;});
      var offside=dir*receiver.x>0 && dir*receiver.x>Math.max(dir*p.x,defenders[1] == null ? 52.5 : defenders[1])+.15;
      var chance=clamp(.65-range*.008+Math.min(pressure,8)*.025+(p.data.ovr-70)*.003
        - Math.max(0,2.4-lane)*.19 + clamp(forward/50,-.15,.12),.05,.92);
      if (!offside && Math.random()<chance) { m.callBall=null; doPass(p,receiver,'ground'); return; }
      m.callBall = null;
    }
  }
  p.think -= dt;
  var dGoal = dist(p.x, p.z, gx, 0), near = 99, nearO = null;
  opp.forEach(function (o) { if (o.off) return; var d = dist(o.x, o.z, p.x, p.z); if (d < near) { near = d; nearO = o; } });
  if (p.think <= 0) {
    p.think = .3 + Math.random() * .35;
    var inRange = dGoal < 21 + ment.risk * 5 && Math.abs(p.z) < 23 && (p.x - gx) * dir < 0 && (!m.shotCD || m.shotCD[p.team] <= 0);
    if (inRange && (Math.random() < (dGoal < 14 ? .5 : .12 + ment.risk * .18))) {
      var side = -Math.sign(p.z || 1), az = side * rnd(.9, 2.9); doShoot(p, az, 1, rnd(.3, 1.9)); return;
    }
    if (near < 2.4 || Math.random() < .22 - (p.data.ovr - 60) * .002) {
      var tg = bestPass(p, ment.risk, null);
      if (tg) { var dd = dist(p.x, p.z, tg.x, tg.z); doPass(p, tg, dir * (tg.x - p.x) > 12 && Math.random() < .3 ? 'through' : dd > 30 ? 'lob' : 'ground'); return; }
    }
  }
  var tx = gx, tz = clamp(p.z * .5, -12, 12);
  if (dGoal < 30) tz = Math.sign(p.z || 1) * -2;
  if (nearO && near < 5) { var ax = p.x - nearO.x, az2 = p.z - nearO.z, l = Math.sqrt(ax * ax + az2 * az2) || 1; tx = p.x + dir * 6 + ax / l * 3; tz = p.z + az2 / l * 8; }
  moveTo(p, tx, clamp(tz, -HW + 1, HW - 1), maxSpeed(p) * .93, dt);
}
function userControl(p, dt) {
  var dv = inputDir(), ph = p.hold;
  if (p.slide) return;
  var mx = maxSpeed(p), sp = (KEYS.shift && p.stamina > .04) ? mx : mx * .66;
  if (ph) { p.vx *= .7; p.vz *= .7; }
  else {
    var k = Math.min(1, dt * 9); p.vx += (dv.x * sp * dv.len - p.vx) * k; p.vz += (dv.z * sp * dv.len - p.vz) * k;
    if (dv.len) p.face = Math.atan2(dv.x, dv.z);
  }
  if (KEYS.shift && dv.len && !ph) p.stamina = Math.max(0, p.stamina - dt * .055); else p.stamina = Math.min(1, p.stamina + dt * .035);
  if (m.charging) m.charge = Math.min(1, m.charge + dt / 1.1);
  /* Auto-Zweikampf, wenn der Gegner den Ball hat */
  var b = m.ball;
  if (b.owner && b.owner.team !== p.team && p.tackleCD <= 0 && dist(p.x, p.z, b.owner.x, b.owner.z) < 1.0 && KEYS.shift) { p.tackleCD = 1.3; if (Math.random() < .5) resolveTackle(p, b.owner); }
}
function canAct(p) {
  if (!p || p.off || p.slide || m.cutscene) return false;
  var b = m.ball; if (m.state === 'KICKOFF') return b.owner === p;
  if (m.state === 'RESTART') return m.restart && m.restart.taker === p;
  return m.state === 'PLAY';
}
function ballReach(p) { var b = m.ball; return b.owner === p || (dist(p.x, p.z, b.pos.x, b.pos.z) < 1.6 && b.pos.y < 1.6 && (!b.owner || b.owner.team !== p.team)); }
function userAct(kind, power) {
  var p = m.ctrl; if (!canAct(p)) return;
  var dv = inputDir(), t = m.teams[p.team], gx = t.dir * HL;
  if (!ballReach(p)) return;
  if (m.state === 'RESTART' || m.state === 'KICKOFF') {
    if (m.state === 'KICKOFF') { var tg0 = bestPass(p, .2, null); if (tg0) doPass(p, tg0, 'ground'); m.state = 'PLAY'; return; }
    var r = m.restart; if (!r) return; m.restart.t = 99; m.restart.userKind = kind; m.restart.userPow = power; return;
  }
  var b = m.ball; if (b.owner && b.owner !== p) { b.owner = null; }
  if (kind === 'shoot') {
    var toGoal = Math.atan2(gx - p.x, -p.z); var fac = Math.abs(angDiff(p.face, toGoal)) < 1.9;
    if (fac && dist(p.x, p.z, gx, 0) < 48) { var az = dv.len ? clamp(dv.z * 3.2, -3.3, 3.3) : (-Math.sign(p.z || 1) * rnd(1.2, 3.1)); doShoot(p, az, 1, rnd(.4, 2.0)); }
    else kickBall(p, Math.sin(p.face), Math.cos(p.face), 26, 3, true);
  } else if (kind === 'pass' || kind === 'through') {
    var d2 = dv.len ? dv : { x: Math.sin(p.face), z: Math.cos(p.face) };
    var tg = bestPass(p, kind === 'through' ? .9 : .4, d2);
    if (tg) doPass(p, tg, kind === 'through' ? 'through' : 'ground'); else kickBall(p, d2.x, d2.z, 14, 0);
  } else if (kind === 'cross') {
    if (Math.abs(p.x - gx) < 32) doCross(p, Math.max(.25, power)); else { var tg3 = bestPass(p, .8, dv.len ? dv : null); if (tg3) doPass(p, tg3, 'lob'); else kickBall(p, Math.sin(p.face), Math.cos(p.face), 14 + power * 14, 4 + power * 6); }
  }
}
function onKeyDown(k) {
  if (k === 'Escape') { togglePause(); return; }
  if (m.paused) return;
  if (k === 'v') { m.skipReq = true; return; }
  if (m.cfg.lockTactics && (k === '-' || k === 'Subtract' || k === '+' || k === '=' || k === 'Add')) return;
  if (k === '-' || k === 'Subtract') { changeMent(-1); return; }
  if (k === '+' || k === '=' || k === 'Add') { changeMent(1); return; }
  if (m.lockCtrl && (k === 'r' || k === 'm') && m.state === 'PLAY' && m.ctrl && !m.ctrl.off) {
    if (!m.nextCall || m.time >= m.nextCall) {
      m.nextCall=m.time+3; m.callBall={from:m.ctrl,until:m.time+1.4};
      toast('BALL ANGEFORDERT', '#2cff05'); Au.sfx('click');
    }
    return;
  }
  if (k === 'm' && !m.lockCtrl) { switchPlayer(); return; }
  if (k === 'e' || k === 'mouseL') userAct('shoot', 1);
  else if (k === 'f' || k === 'mouseR') userAct('pass', 1);
  else if (k === 'c') userAct('through', 1);
  else if (k === 'q') { if (m.ctrl && ballReach(m.ctrl)) { m.charging = true; m.charge = 0; } }
  else if (k === 'y') { var p = m.ctrl; if (p && m.state === 'PLAY' && !m.ball.owner || (p && m.ball.owner && m.ball.owner.team !== p.team && m.state === 'PLAY')) { var dv = inputDir(); startSlide(p, dv.len ? dv.x : Math.sin(p.face), dv.len ? dv.z : Math.cos(p.face)); } }
}
function onKeyUp(k) { if (k === 'q' && m.charging) { m.charging = false; var pw = m.charge; m.charge = 0; if (!m.paused) userAct('cross', pw); } }
function changeMent(d) {
  var t = m.teams[0], n = clamp(t.mentality + d, 0, 4); if (n === t.mentality) { toast(d > 0 ? 'Bereits ULTRA OFFENSIV' : 'Bereits ULTRA DEFENSIV', '#aaa'); return; }
  t.mentality = n; var mt = DB.MENTALITY[n]; toast('TAKTIK: ' + mt.name, mt.color); Au.say(d > 0 ? 'tacticUp' : 'tacticDown', { t: t.club.name, m: mt.name }); Au.sfx('click');
}
function switchPlayer() {
  var t = m.teams[0], b = m.ball; if (m.state !== 'PLAY') return;
  var c = t.ents.filter(function (p) { return !p.off && !p.gk && p !== m.ctrl; }).sort(function (a, c2) { return dist(a.x, a.z, b.pos.x, b.pos.z) - dist(c2.x, c2.z, b.pos.x, b.pos.z); })[0];
  if (c) { m.ctrl = c; m.manualT = 2.5; Au.sfx('click'); }
}

/* ---------- Ball-Physik, Tore, Aus ---------- */
function updateBall(dt) {
  var b = m.ball, p = b.pos, v = b.vel;
  if (b.owner) {
    var o = b.owner;
    if (o.hold && m.restart) { p.set(m.restart.x, .11, m.restart.z); }
    else if (o.hold && m.state === 'KICKOFF') p.set(0, .11, 0);
    else if (o.gk && !o.dive) { p.set(o.x + Math.sin(o.face) * .3, 1.0, o.z + Math.cos(o.face) * .3); }
    else { var sp = Math.sqrt(o.vx * o.vx + o.vz * o.vz); p.set(o.x + Math.sin(o.face) * (.55 + sp * .03), .11 + Math.abs(Math.sin(m.time * sp * 1.6)) * .06 * (sp > 2 ? 1 : 0), o.z + Math.cos(o.face) * (.55 + sp * .03)); }
    v.set(o.vx, 0, o.vz); b.mesh.position.copy(p); b.mesh.rotation.x += Math.sqrt(o.vx * o.vx + o.vz * o.vz) * dt * 3; return;
  }
  v.y -= 9.8 * dt; p.addScaledVector(v, dt);
  if (p.y < .11) { p.y = .11; if (v.y < -1.2) { v.y = -v.y * .55; v.x *= .92; v.z *= .92; if (v.y > 1.5) Au.sfx('bounce'); } else v.y = 0; }
  if (p.y <= .12) { var f = Math.max(0, 1 - 1.15 * dt); v.x *= f; v.z *= f; } else { var f2 = Math.max(0, 1 - .08 * dt); v.x *= f2; v.z *= f2; }
  var sp2 = Math.sqrt(v.x * v.x + v.z * v.z); b.mesh.rotation.x += v.z * dt * 4; b.mesh.rotation.z -= v.x * dt * 4;
  /* Pfosten & Latte */
  if (!b.goalFlag) {
    [1, -1].forEach(function (s) {
      var gx = s * HL;
      if (Math.abs(p.x - gx) < .2) {
        [-3.66, 3.66].forEach(function (zp) { if (Math.abs(p.z - zp) < .17 && p.y < 2.5) { v.x *= -.55; v.z += (p.z > zp ? 1 : -1) * 2; p.x = gx - s * .2; Au.sfx('post'); Au.say('post', {}); toast('PFOSTEN!', '#ffd60a'); Au.roar(.4); b.shotBy = null; } });
        if (Math.abs(p.y - 2.44) < .17 && Math.abs(p.z) < 3.8) { v.y = -Math.abs(v.y) * .6; v.x *= -.5; p.y = 2.44 - .18; p.x = gx - s * .2; Au.sfx('post'); Au.say('post', {}); toast('LATTE!', '#ffd60a'); Au.roar(.4); b.shotBy = null; }
      }
    });
  }
  b.mesh.position.copy(p);
  if (b.shotBy) { b.shotT += dt; if (sp2 < 3 || b.shotT > 3) b.shotBy = null; }
  if (m.state !== 'PLAY' && m.state !== 'GOAL') return;
  if (m.state === 'GOAL') { /* im Netz */
    if (Math.abs(p.x) > 54.8) { p.x = Math.sign(p.x) * 54.8; v.x *= -.2; } if (Math.abs(p.z) > 3.5) { p.z = Math.sign(p.z) * 3.5; v.z *= -.3; } return;
  }
  /* Tor */
  if (Math.abs(p.x) > HL + .11 && Math.abs(p.z) < 3.66 && p.y < 2.44) { scoreGoal(Math.sign(p.x)); return; }
  if (Math.abs(p.z) > HW + .15) { var tm = 1 - b.lastTeam; if (b.lastTeam < 0) tm = 0; setRestart('throwin', tm, clamp(p.x, -HL + 2, HL - 2), Math.sign(p.z) * HW); return; }
  if (Math.abs(p.x) > HL + .15) {
    var side = Math.sign(p.x), defT = m.teams[0].dir === -side ? 0 : 1;
    if (b.lastTeam === defT) setRestart('corner', 1 - defT, side * (HL - .3), (p.z >= 0 ? 1 : -1) * (HW - .3));
    else { if (b.shotBy && b.lastTeam !== defT) Au.say('miss', { p: nameOf(b.shotBy) }); setRestart('goalkick', defT, side * (HL - 5.5), 0); }
  }
}
function scoreGoal(side) {
  var b = m.ball, att = m.teams[0].dir === side ? 0 : 1, t = m.teams[att], def = m.teams[1 - att];
  var sc = b.lastTouch, own = !sc || sc.team !== att;
  if (own) { sc = t.ents.filter(function (p) { return !p.off && !p.gk; }).sort(function (a, c) { return dist(a.x, a.z, b.pos.x, b.pos.z) - dist(c.x, c.z, b.pos.x, b.pos.z); })[0]; if (b.lastTouch && b.lastTouch.team !== att) own = true; }
  var assist = !own && sc && sc.passer && sc.passer.team === att ? sc.passer : null;
  t.score++; m.goals.push({ team: att, min: minute(), scorer: own ? b.lastTouch.data : sc.data, assist: assist ? assist.data : null, own: own && b.lastTouch && b.lastTouch.team !== att });
  if (!own || !b.lastTouch) { sc.data.st.g++; if (assist) assist.data.st.a++; }
  b.owner = null; b.goalFlag = true; b.vel.multiplyScalar(.35); b.shotBy = null;
  m.state = 'GOAL'; m.goalT = 0; m.recStop = 1.3; m.scorer = sc; m.scoreTeam = att;
  Au.sfx('net'); Au.sfx('goal'); Au.setCrowd(.9); m.world.excite = 1;
  var s = t.score + ' zu ' + (def.score) , sc2 = m.teams[0].score + ':' + m.teams[1].score;
  Au.say(assist ? 'goalAssist' : 'goal', { p: sc.data.name, q: assist ? assist.data.name : '', t: t.club.name, s: 'Es steht ' + m.teams[0].score + ' zu ' + m.teams[1].score + '.' });
  toast('⚽ TOOOR! ' + sc.data.name + ' (' + t.club.short + ')', t.kit.shirt === '#ffffff' ? '#2cff05' : '#2cff05');
  m.players.forEach(function (p) { p.slide = null; p.hold = false; });
  sc.celeb = { id: sc.data.cheer || 1, t: 0 }; sc.celebStarted = false; sc.slideDir = 0; sc.celebArrive = false;
  Au.say('celebrate', { p: sc.data.name });
  m.cornerTgt = { x: att === 0 ? side * (HL - 8) : side * (HL - 8), z: HW - 7 };
}
function startKickoffAfter(team) { kickoffSetup(team); m.state = 'KICKOFF'; m.stateT = 0; m.recStop = 0; m.ball.goalFlag = false; Cut.Replay.clear(); Au.setCrowd(.45); toast('ANSTOSS', '#2cff05'); Au.sfx('whistle'); }

/* ---------- Spielzustände ---------- */
function integrate(dt) {
  m.players.forEach(function (p) {
    if (p.off) return;
    p.noPick -= dt; p.tackleCD -= dt; p.kick = Math.max(0, p.kick - dt);
    if (p.slide) {
      var s = p.slide; s.t += dt; var sp = 9.5 * Math.max(0, 1 - s.t / .75); p.vx = s.dx * sp; p.vz = s.dz * sp;
      var b = m.ball;
      m.players.forEach(function (o) {
        if (o.team === p.team || o.off || s.hit) return;
        if (dist(o.x + 0, o.z, p.x, p.z) < 1.0) {
          if (b.owner === o) { s.hit = true; resolveTackle(p, o); }
          else if (!b.owner && dist(b.pos.x, b.pos.z, p.x, p.z) > 1.5 && Math.random() < .5) { s.hit = true; doFoul(p, o); }
        }
      });
      if (!s.hit && dist(b.pos.x, b.pos.z, p.x, p.z) < 1.0 && (!b.owner || b.owner.team !== p.team)) { s.hit = true; b.owner = null; b.vel.set(s.dx * 9, 1.5, s.dz * 9); b.lastTouch = p; b.lastTeam = p.team; Au.sfx('tackle'); Au.say('tackle', { p: nameOf(p) }); }
      if (s.t > .75) p.slide = null;
    }
    p.x += p.vx * dt; p.z += p.vz * dt;
    var lim = (m.state === 'GOAL' || m.state === 'FOUL') ? 4 : 2.5; p.x = clamp(p.x, -HL - lim, HL + lim); p.z = clamp(p.z, -HW - lim, HW + lim);
  });
  for (var i = 0; i < 22; i++) { var a = m.players[i]; if (a.off) continue; for (var j = i + 1; j < 22; j++) { var c = m.players[j]; if (c.off) continue; var dx = a.x - c.x, dz = a.z - c.z, d2 = dx * dx + dz * dz; if (d2 < .64 && d2 > .0001) { var d = Math.sqrt(d2), pu = (.8 - d) * .5; if (a.celeb || c.celeb) continue; a.x += dx / d * pu; a.z += dz / d * pu; c.x -= dx / d * pu; c.z -= dz / d * pu; } } }
}
function pickups() {
  var b = m.ball; if (b.owner || b.pos.y > 1.7) return;
  var best = null, bd = 1e9, sp = Math.sqrt(b.vel.x * b.vel.x + b.vel.z * b.vel.z);
  m.players.forEach(function (p) {
    if (p.off || p.noPick > 0 || p.slide || p.celeb) return; if (p.gk) return;
    var d = dist(p.x, p.z, b.pos.x, b.pos.z), rad = .8 - (sp > 18 ? .3 : 0) - (p.slide ? .2 : 0);
    if (p.team === 1) rad *= .9 + m.dif.aiTackle * .12;
    if (d < rad && d < bd) { bd = d; best = p; }
  });
  if (best) { var ctrl = best.team === 0 ? 1 : (.55 + m.dif.aiAim * .4); if (sp > 12 && Math.random() > ctrl) { best.noPick = .25; b.vel.multiplyScalar(.6); return; } var prevT = b.lastTeam; takeBall(best); if (prevT !== best.team && prevT >= 0) { Au.sfx('pass'); } }
}
function animate(p, dt) {
  var r = p.rig, g = r.group;
  if (p.off) return;
  if (p.celeb && p.celebStarted) { return; }
  var sp = Math.sqrt(p.vx * p.vx + p.vz * p.vz);
  p.yaw += angDiff(p.yaw, p.face) * Math.min(1, dt * 11);
  if (p.slide) {
    W.resetPose(r); r.body.position.y = .38; r.body.rotation.x = -1.2; r.hipL.rotation.x = -1.0; r.knL.rotation.x = .3; r.hipR.rotation.x = .3; r.knR.rotation.x = 1.4; r.shL.rotation.z = 1.2; r.shR.rotation.z = -1.2; p.yOff = 0;
  } else if (p.dive) {
    W.resetPose(r); var u = clamp(p.dive.t / p.dive.dur, 0, 1); r.shL.rotation.set(-2.8, 0, .3); r.shR.rotation.set(-2.8, 0, -.3); r.elL.rotation.x = -.1; r.elR.rotation.x = -.1; r.body.position.y = .92;
    var sgn = Math.sign(p.dive.dz * -Math.sin(p.face)) || 1; g.rotation.z = -sgn * 1.3 * Math.min(1, u * 2.2); r.hipL.rotation.x = -.3; r.knL.rotation.x = .6;
    g.rotation.y = p.yaw; g.position.set(p.x, p.yOff, p.z); return;
  } else {
    p.phase += dt * (sp * 1.5 + 1.5);
    W.runPose(r, p.phase, clamp(sp / 7.2, 0, 1), 1);
    if (p.gk) { r.shL.rotation.z = .55; r.shR.rotation.z = -.55; r.elL.rotation.x = -.9; r.elR.rotation.x = -.9; if (m.ball.owner === p) { r.shL.rotation.set(-1.0, 0, .2); r.shR.rotation.set(-1.0, 0, -.2); r.elL.rotation.x = -1.2; r.elR.rotation.x = -1.2; } }
    if (p.kick > 0) { var k = p.kick / .32; r.hipR.rotation.x = -1.3 * Math.sin(k * Math.PI) ; r.knR.rotation.x = .3; r.torso.rotation.x = .15; }
    if (p.hold && m.restart && m.restart.type === 'throwin' && m.ball.owner === p) { r.shL.rotation.set(-2.9, 0, .1); r.shR.rotation.set(-2.9, 0, -.1); r.elL.rotation.x = -.3; r.elR.rotation.x = -.3; }
    p.yOff = 0; g.rotation.z = 0; r.body.rotation.x = 0;
  }
  g.rotation.y = p.yaw; g.position.set(p.x, p.yOff, p.z);
}

function autoSwitch(dt) {
  if (m.lockCtrl) return; m.manualT = (m.manualT || 0) - dt;
  var b = m.ball, t = m.teams[0];
  if (m.state === 'PLAY' && m.manualT <= 0 && (!b.owner || b.owner.team !== 0)) {
    var c = t.chase && t.chase[0]; if (c && c !== m.ctrl && dist(c.x, c.z, b.pos.x, b.pos.z) + 1.2 < dist(m.ctrl.x, m.ctrl.z, b.pos.x, b.pos.z)) m.ctrl = c;
  }
  if (m.ctrl.off) m.ctrl = t.ents.filter(function (p) { return !p.off && !p.gk; })[0];
}
function updateAll(dt, ai) {
  ranks(); if (ai) { autoSwitch(dt); }
  m.players.forEach(function (p) {
    if (p.off || p.celeb) return;
    if (!ai) { p.vx *= .85; p.vz *= .85; return; }
    if (p.gk) { updateGK(p, dt); return; }
    if (p === m.ctrl && (m.state === 'PLAY' || m.state === 'RESTART' || m.state === 'KICKOFF') && !(m.state === 'RESTART' && m.restart && m.restart.team !== 0)) { userControl(p, dt); return; }
    if (p.slide) return;
    if (m.ball.owner === p) { if (p.hold) { p.vx *= .8; p.vz *= .8; } else aiCarrier(p, dt); return; }
    aiOff(p, dt);
  });
  integrate(dt);
  updateBall(dt);
  if (m.state === 'PLAY' || m.state === 'RESTART') pickups();
}
function stepPlay(dt) {
  m.clock += dt; var b = m.ball; if (m.shotCD) { m.shotCD[0] -= dt; m.shotCD[1] -= dt; }
  if (b.owner) m.possT[b.owner.team] += dt;
  updateAll(dt, true);
  var cr = .3 + Math.min(.6, Math.hypot(b.vel.x, b.vel.z) / 40 + (Math.abs(b.pos.x) > 38 ? .3 : 0)); Au.setCrowd(cr);
  if (m.clock >= m.halfSec && m.state === 'PLAY' && !(b.shotBy)) endHalf();
}
function stepKickoff(dt) {
  m.stateT += dt; updateAll(dt, true);
  var k = m.kicker, userK = (m.kickTeam === 0 && m.ctrl === k && !m.lockCtrl), moved = inputDir().len > 0;
  if (!k.hold) { m.state = 'PLAY'; return; }
  if ((userK && m.stateT > 5) || (!userK && m.stateT > 1.1)) { var tg = bestPass(k, .2, null); k.hold = false; if (tg) doPass(k, tg, 'ground'); else kickBall(k, m.teams[m.kickTeam].dir, 0, 8, 0); m.state = 'PLAY'; return; }
  if (userK && moved && m.stateT > .5) { k.hold = false; m.state = 'PLAY'; }
}
var aimSvg = null, aimHint = null, lastAimDraw = 0;
function aimValues(r, dt) {
  if (!r.aim) r.aim = { angle: Math.atan2(-r.z, Math.max(8, Math.abs(m.teams[r.team].dir * HL - r.x) - (r.type === 'corner' ? 8 : 0))), height: .45, spin: 0 };
  var a = r.aim, pad = S27.Pad, ls = pad && pad.ls || { x: 0, y: 0 }, rs = pad && pad.rs || { x: 0, y: 0 };
  a.angle = clamp(a.angle + ((KEYS.ArrowRight ? 1 : 0) - (KEYS.ArrowLeft ? 1 : 0) + ls.x) * dt * .7, -1.35, 1.35);
  a.height = clamp(a.height + ((KEYS.ArrowUp ? 1 : 0) - (KEYS.ArrowDown ? 1 : 0) - rs.y) * dt * .65, .05, 1);
  a.spin = clamp(a.spin + (rs.x + (KEYS[']'] ? 1 : 0) - (KEYS['['] ? 1 : 0)) * dt * 1.8, -1, 1);
  return a;
}
function drawAim(r, a) {
  var now=performance.now(); if (now-lastAimDraw<32) return; lastAimDraw=now;
  if (!aimSvg) {
    aimSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    aimSvg.setAttribute('viewBox', '0 0 1000 1000'); aimSvg.setAttribute('preserveAspectRatio', 'none');
    aimSvg.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:5';
    aimSvg.innerHTML = '<polyline fill="none" stroke="#52ffb2" stroke-width="4" stroke-dasharray="9 7" vector-effect="non-scaling-stroke"/>';
    document.getElementById('stage').appendChild(aimSvg);
  }
  aimSvg.style.display = 'block';
  if (!aimHint) {
    aimHint = document.createElement('div');
    aimHint.style.cssText = 'position:absolute;bottom:15%;left:50%;transform:translateX(-50%);z-index:6;background:#071b19dd;color:white;padding:.5em 1em;border-radius:.5em;pointer-events:none;white-space:nowrap';
    document.getElementById('stage').appendChild(aimHint);
  }
  aimHint.style.display = 'block';
  aimHint.textContent = 'Zielen: Pfeile / Sticks | Effet: [ ] / rechter Stick | Schuss: E / Controller';
  var dir = m.teams[r.team].dir, pts = [], vx = dir * Math.cos(a.angle) * 28, vz = Math.sin(a.angle) * 28;
  var vy = 2 + a.height * 9, stage = document.getElementById('stage');
  for (var i = 0; i <= 24; i++) {
    var t = i / 24 * Math.min(1.7, vy / 4.9), bend = a.spin * 2.5 * t * t;
    var v = new T.Vector3(r.x + vx * t - Math.sin(a.angle) * bend,
      .13 + vy * t - 4.9 * t * t, r.z + vz * t + dir * Math.cos(a.angle) * bend);
    var q = W.project(v);
    pts.push((q.x / stage.clientWidth * 1000) + ',' + (q.y / stage.clientHeight * 1000));
  }
  aimSvg.firstChild.setAttribute('points', pts.join(' '));
}
function hideAim() { if (aimSvg) aimSvg.style.display = 'none'; if (aimHint) aimHint.style.display = 'none'; }
function stepRestart(dt) {
  var r = m.restart; if (!r) { m.state = 'PLAY'; return; }
  r.t += dt; m.stateT += dt; m.clock += dt * .0; updateAll(dt, true);
  var userT = r.team === 0 && m.ctrl === r.taker;
  if (userT && ['corner','freekick','goalkick','penalty'].indexOf(r.type) >= 0) { aimValues(r, dt); drawAim(r, r.aim); } else hideAim();
  var wait = r.type === 'penalty' ? 2.4 : r.type === 'goalkick' ? 1.8 : 1.5;
  if (r.userKind || r.t > (userT ? 20 : wait)) {
    hideAim();
    if (r.userKind) { var kind = r.userKind, pw = r.userPow || 1, rs = r; m.state = 'PLAY'; var tk = rs.taker; m.restart = null; tk.hold = false; execUser(tk, rs, kind, pw); return; }
    execRestart();
  }
}
function execUser(p, rs, kind, pw) {
  var dv = inputDir(), t = m.teams[p.team], gx = t.dir * HL;
  if (rs.aim) {
    var a = rs.aim, speed = 16 + Math.max(.25, pw || 1) * 12;
    kickBall(p, t.dir * Math.cos(a.angle), Math.sin(a.angle), speed, 2 + a.height * 9);
    m.setSpin = a.spin;
    if (kind === 'shoot' && (rs.type === 'freekick' || rs.type === 'penalty')) {
      var ball = m.ball; ball.shotBy = p; ball.shotT = 0;
      var targetZ = rs.z + Math.tan(a.angle) * Math.abs(gx - rs.x);
      ball.shotOn = Math.abs(targetZ) < 3.66; ball.willMiss = !ball.shotOn;
      t.stats.shots++; if (ball.shotOn) t.stats.sot++;
    }
    return;
  }
  if (kind === 'shoot' && (rs.type === 'penalty' || rs.type === 'freekick')) { doShoot(p, dv.len ? clamp(dv.z * 3.2, -3.4, 3.4) : rnd(-3, 3), 1.05, rnd(.5, 2.1)); }
  else if (kind === 'cross' || (kind === 'shoot' && rs.type === 'corner')) doCross(p, Math.max(.4, pw));
  else { var tg = bestPass(p, .4, dv.len ? dv : null) || bestPass(p, .4, null); if (tg) doPass(p, tg, kind === 'through' ? 'through' : 'ground'); else kickBall(p, t.dir, 0, 14, 2); }
}
function endHalf() {
  Au.sfx('whistle3'); Au.say('half', { s: m.teams[0].score + ' zu ' + m.teams[1].score });
  if (m.half === 1) { m.state = 'HALFTIME'; m.stateT = 0; banner('HALBZEIT  ' + m.teams[0].score + ' : ' + m.teams[1].score + '<small>V = weiter · ESC = Team-Management</small>'); m.world.excite = .3; Au.setCrowd(.2); }
  else { m.state = 'FULLTIME'; m.stateT = 0; Au.say('full', { s: m.teams[0].score + ' zu ' + m.teams[1].score }); Au.sfx('whistle3'); banner('ABPFIFF  ' + m.teams[0].score + ' : ' + m.teams[1].score); }
}
function stepGoal(dt) {
  m.goalT += dt; var sc = m.scorer, t = m.teams[m.scoreTeam], c = Cut.CELEBS[sc.celeb.id - 1];
  integrate(dt); updateBall(dt);
  var tgp = m.cornerTgt, dir = t.dir;
  if (!sc.celebArrive) {
    sc.face = Math.atan2(tgp.x - sc.x, tgp.z - sc.z); var d = dist(sc.x, sc.z, tgp.x, tgp.z); var spd = 7.2; sc.vx = Math.sin(sc.face) * spd; sc.vz = Math.cos(sc.face) * spd; animateRun(sc, dt);
    if (d < 1.2 || m.goalT > 4.2) { sc.celebArrive = true; sc.celebStarted = true; sc.celeb.t = 0; sc.vx = sc.vz = 0; sc.face = 0; sc.slideDir = 0; sc.celebStart = m.goalT; }
  } else {
    Cut.celebrate(sc, dt, { mates: t.ents });
    if (c.group) { sc.face = 0; }
  }
  var arrived = sc.celebArrive, k = 0;
  m.players.forEach(function (p) {
    if (p === sc || p.off) return;
    var d = dist(p.x, p.z, sc.x, sc.z);
    if (p.team === sc.team && !p.gk) {
      if (c.group && arrived) { k++; var an = (p.idx % 11) / 10 * Math.PI * 2, tx = sc.x + Math.cos(an) * 1.5, tz = sc.z + Math.sin(an) * 1.5; if (dist(p.x, p.z, tx, tz) > .4) { moveTo(p, tx, tz, 7.5, dt); p.celeb = null; animateRun(p, dt); } else { p.vx = p.vz = 0; p.face = Math.atan2(sc.x - p.x, sc.z - p.z); p.yaw = p.face; W.resetPose(p.rig); Cut.huddle(p, m.goalT); p.rig.group.position.set(p.x, p.yOff, p.z); p.rig.group.rotation.y = p.yaw; } }
      else if (arrived && d < 5) { p.vx = p.vz = 0; W.resetPose(p.rig); p.face = Math.atan2(sc.x - p.x, sc.z - p.z); p.yaw = p.face; Cut.cheer(p, m.goalT); p.rig.group.position.set(p.x, 0, p.z); p.rig.group.rotation.y = p.yaw; }
      else { moveTo(p, sc.x - Math.sign(sc.x - p.x) * 3 + Math.sin(p.idx) * 3, sc.z + Math.cos(p.idx) * 3, 6.6, dt); animateRun(p, dt); }
    } else if (p.team !== sc.team) {
      if (!p.gk && !p.dejectSet) { p.vx *= .9; p.vz *= .9; }
      p.vx *= .93; p.vz *= .93; W.resetPose(p.rig); Cut.dejected(p, m.goalT); p.rig.group.position.set(p.x, 0, p.z);
    } else animateRun(p, dt);
  });
  var end = (sc.celebStarted ? (sc.celebStart + c.dur + .4) : 5);
  if (m.goalT > end || (m.skipReq && m.goalT > .5)) { m.skipReq = false; endGoalSequence(); }
}
function animateRun(p, dt) { var sp = Math.sqrt(p.vx * p.vx + p.vz * p.vz); p.yaw += angDiff(p.yaw, p.face) * Math.min(1, dt * 10); p.phase += dt * (sp * 1.5 + 1.5); W.runPose(p.rig, p.phase, clamp(sp / 7.2, 0, 1), 1); p.rig.group.position.set(p.x, 0, p.z); p.rig.group.rotation.y = p.yaw; p.rig.group.rotation.z = 0; }
function endGoalSequence() {
  var sc = m.scorer; sc.celeb = null; sc.celebStarted = false;
  m.players.forEach(function (p) { p.celeb = null; p.dive = null; p.slide = null; p.yOff = 0; W.resetPose(p.rig); p.rig.group.rotation.z = 0; });
  var goalDir = m.teams[m.scoreTeam].dir;
  Au.say('replay', {});
  if (Cut.Replay.begin(m, 6.0, { goalDir: goalDir, kind: 'goal', speed: .5 })) { m.state = 'REPLAY'; m.stateT = 0; m.replayAfter = 'kickoff'; banner('WIEDERHOLUNG<small>V = Überspringen</small>'); }
  else afterReplay();
}
function afterReplay() {
  Cut.Replay.end(m); m.camOverride = null; banner('', true);
  m.ball.mesh.visible = true;
  if (m.replayAfter === 'restart' && m.pendingRestart) { var pr = m.pendingRestart; m.pendingRestart = null; m.state = 'PLAY'; m.ball.goalFlag = false; setRestart(pr.type, pr.team, pr.x, pr.z); m.replayAfter = null; }
  else { startKickoffAfter(1 - m.scoreTeam); }
}
function stepFoul(dt) {
  m.stateT += dt; m.players.forEach(function (p) { p.vx *= .85; p.vz *= .85; p.slide = null; });
  integrate(dt); updateBall(dt);
  if (m.stateT > 1.3 || (m.skipReq && m.stateT > .4)) {
    m.skipReq = false;
    if (Cut.Replay.begin(m, 3.6, { kind: 'foul', speed: .5 })) { m.state = 'REPLAY'; m.replayAfter = 'restart'; banner('WIEDERHOLUNG<small>V = Überspringen</small>'); Au.say('replay', {}); }
    else { var pr = m.pendingRestart; m.pendingRestart = null; m.state = 'PLAY'; setRestart(pr.type, pr.team, pr.x, pr.z); }
  }
}
function stepReplay(dt) {
  var done = Cut.Replay.step(m, dt) || m.skipReq; m.skipReq = false; if (done) afterReplay();
}
function nextHalf() {
  m.half = 2; m.clock = 0; m.teams.forEach(function (t) { t.dir *= -1; }); m.ball.goalFlag = false; banner('', true);
  kickoffSetup(1); m.state = 'KICKOFF'; m.stateT = 0; Cut.Replay.clear(); toast('2. HALBZEIT', '#2cff05'); Au.sfx('whistle'); Au.setCrowd(.45);
}
function endCutscene() {
  var c = m.cutscene; if (!c) return; c.end(); m.cutscene = null; m.camOverride = null;
  if (m.state === 'INTRO') { kickoffSetup(0, true); m.state = 'WALKIN'; m.cutscene = Cut.walkin(m); m.players.forEach(function (p) { p.rig.group.visible = false; }); }
  else if (m.state === 'WALKIN') { kickoffSetup(0); m.state = 'KICKOFF'; m.stateT = 0; Au.say('kickoff', { t: m.teams[0].club.name }); Au.sfx('whistle'); toast('ANSTOSS', '#2cff05'); Au.setCrowd(.45); m.players.forEach(function (p) { p.rig.group.visible = !p.off; }); }
}

/* ---------- Haupt-Tick ---------- */
function tick(dt) {
  if (!m || m.state !== 'RESTART') hideAim();
  if (!m) return;
  if (m.paused) return;
  m.time += dt;
  if (m.cutscene) {
    var done = m.cutscene.update(dt) || (m.skipReq && m.cutscene.skippable); m.skipReq = false; if (done) endCutscene();
    camApply(dt); hudUpdate(dt); return;
  }
  var sub = dt > .026 ? 2 : 1, sd = dt / sub;
  for (var i = 0; i < sub; i++) {
    switch (m.state) {
      case 'KICKOFF': stepKickoff(sd); break;
      case 'PLAY': stepPlay(sd); break;
      case 'RESTART': stepRestart(sd); break;
      case 'GOAL': stepGoal(sd); break;
      case 'FOUL': stepFoul(sd); break;
      case 'REPLAY': stepReplay(sd); break;
      case 'HALFTIME': m.stateT += sd; updateAll(sd, false); if (m.stateT > 7 || m.skipReq) { m.skipReq = false; nextHalf(); } break;
      case 'FULLTIME': m.stateT += sd; updateAll(sd, false); if (m.stateT > 3 && !m.over) { m.over = true; finishMatch(); } break;
    }
  }
  if (m.state !== 'GOAL' && m.state !== 'REPLAY') m.players.forEach(function (p) { if (!p.celeb) animate(p, dt); });
  if (m.state === 'GOAL') m.players.forEach(function (p) { if (p.slide || p.dive) animate(p, dt); });
  if (m.state === 'PLAY' || m.state === 'RESTART' || m.state === 'KICKOFF' || m.state === 'FOUL' || (m.state === 'GOAL' && m.recStop > 0)) Cut.Replay.record(m, dt);
  if (m.recStop > 0) m.recStop -= dt;
  camApply(dt); hudUpdate(dt);
}
var lastFov = 0;
function camApply(dt) {
  var cam = m.camera, b = m.ball, zoom = m.cfg.zoom || 1, fov = 36 * zoom;
  if (m.camOverride) { cam.position.copy(m.camOverride.pos); cam.lookAt(m.camOverride.look); fov = m.camOverride.fov || 36; m.camPos.copy(cam.position); m.camLook.copy(m.camOverride.look); }
  else {
    var tx, tz, ty = 26, cz = 50, lx, lz;
    if (m.lockCtrl && m.ctrl && !m.ctrl.off) { var p = m.ctrl; tx = clamp(p.x - m.teams[0].dir * 8, -58, 58); cz = clamp(p.z + 13, -47, 47); ty = 6; lx = p.x + m.teams[0].dir * 4; lz = p.z; fov = 43; }
    else if (m.state === 'RESTART' && m.restart && m.restart.team === 0) { var r = m.restart, dir = m.teams[0].dir; tx = r.x - dir * 8; cz = r.z + (r.z > 0 ? -5 : 5); ty = 3.2; lx = r.x + dir * 12; lz = r.z * .65; fov = 43; }
    else if (m.state === 'GOAL' && m.scorer) { var s = m.scorer; tx = s.x * .9; cz = s.z + 15; ty = 5.5; lx = s.x; lz = s.z; fov = 38; }
    else { var fx = b.pos.x + b.vel.x * .25; tx = clamp(fx * .78, -46, 46); lx = clamp(fx * .9, -50, 50); lz = clamp(b.pos.z * .45, -18, 18); cz = 50 + Math.abs(b.pos.z) * .05; }
    var k = Math.min(1, dt * (m.state === 'GOAL' ? 3 : 4.2));
    m.camPos.x += (tx - m.camPos.x) * k; m.camPos.y += (ty - m.camPos.y) * k; m.camPos.z += (cz - m.camPos.z) * k;
    m.camLook.x += (lx - m.camLook.x) * k; m.camLook.z += (lz - m.camLook.z) * k; m.camLook.y += ((m.state === 'GOAL' ? 1.3 : m.lockCtrl && m.ctrl ? 1.45 : 0) - m.camLook.y) * k;
    cam.position.copy(m.camPos); cam.lookAt(m.camLook);
  }
  if (Math.abs(fov - lastFov) > .01) { cam.fov = fov; cam.updateProjectionMatrix(); lastFov = fov; }
}

/* ---------- HUD ---------- */
function buildHud() {
  var old = document.getElementById('hud'); if (old) old.remove();
  var hud = h('div', { id: 'hud' },
    h('div', { class: 'hud-score' }, h('i', { id: 'hs-hc', class: 'hs-chip' }), h('span', { class: 'hs-team', id: 'hs-h' }), h('span', { class: 'hs-sc', id: 'hs-sc' }), h('span', { class: 'hs-team', id: 'hs-a' }), h('i', { id: 'hs-ac', class: 'hs-chip' }), h('span', { class: 'hs-time', id: 'hs-time' })),
    h('div', { class: 'hud-ment', id: 'hud-ment' }),
    h('div', { class: 'hud-toast', id: 'hud-toast' }), h('div', { class: 'hud-sub', id: 'hud-sub' }), h('div', { class: 'hud-banner', id: 'hud-banner' }),
    h('canvas', { class: 'hud-radar', id: 'hud-radar', width: 200, height: 130 }),
    h('div', { class: 'hud-pbar', id: 'hud-pbar' }, h('i')), h('div', { class: 'hud-mark', id: 'hud-mark' }),
    h('div', { class: 'hud-hint', id: 'hud-hint' }, 'V = Überspringen'),
    h('div', { class: 'hud-ui', id: 'hud-pause' }));
  document.getElementById('stage').appendChild(hud);
  document.getElementById('hs-h').textContent = m.teams[0].club.short; document.getElementById('hs-a').textContent = m.teams[1].club.short;
  document.getElementById('hs-hc').style.background = m.teams[0].kit.shirt; document.getElementById('hs-ac').style.background = m.teams[1].kit.shirt;
}
var hudEls = null;
function toast(text, color) { var c = document.getElementById('hud-toast'); if (!c) return; var e = h('div', { class: 'toast', style: 'border-color:' + (color || '#2cff05') + ';color:' + (color || '#2cff05') }, text); c.appendChild(e); setTimeout(function () { e.classList.add('out'); }, 2200); setTimeout(function () { e.remove(); }, 2700); while (c.children.length > 3) c.firstChild.remove(); }
var subTimer = null;
function showSub(line, imp) { var s = document.getElementById('hud-sub'); if (!s) return; s.textContent = line; s.className = 'hud-sub show' + (imp ? ' imp' : ''); clearTimeout(subTimer); subTimer = setTimeout(function () { s.className = 'hud-sub'; }, 4200); }
function banner(html, hide) { var b = document.getElementById('hud-banner'); if (!b) return; if (hide || !html) { b.className = 'hud-banner'; b.innerHTML = ''; } else { b.className = 'hud-banner show'; b.innerHTML = html; } }
function hudUpdate(dt) {
  var sc = document.getElementById('hs-sc'); if (!sc) return;
  sc.textContent = m.teams[0].score + ' : ' + m.teams[1].score;
  var mn = minute(); document.getElementById('hs-time').textContent = (m.half === 1 && mn >= 45 && m.clock >= m.halfSec ? '45+' : mn) + "'";
  var mt = DB.MENTALITY[m.teams[0].mentality]; var me = document.getElementById('hud-ment'); me.innerHTML = '<span>TAKTIK</span> <b style="color:' + mt.color + '">' + mt.name + '</b> <em>[-] / [+]</em>'; 
  document.getElementById('hud-hint').style.display = (m.cutscene || m.state === 'REPLAY' || m.state === 'GOAL' || m.state === 'HALFTIME') ? 'block' : 'none';
  var show = !m.cutscene && m.state !== 'REPLAY';
  document.getElementById('hud-radar').style.display = show ? 'block' : 'none';
  document.querySelector('.hud-score').style.display = m.cutscene ? 'none' : 'flex'; me.style.display = m.cutscene || m.state === 'REPLAY' ? 'none' : 'block';
  var pb = document.getElementById('hud-pbar'), mk = document.getElementById('hud-mark'), p = m.ctrl;
  if (show && p && !p.off && m.state !== 'GOAL' && m.state !== 'FULLTIME') {
    var s2 = W.project(new T.Vector3(p.x, 0, p.z)), s3 = W.project(new T.Vector3(p.x, 2.35, p.z));
    mk.style.display = 'block'; mk.style.left = s3.x + 'px'; mk.style.top = (s3.y - 20) + 'px'; mk.innerHTML = '<b>▼</b><span>' + p.data.name + '</span>';
    mk.style.color = p.team === 0 ? '#2cff05' : '#00b4ff';
    if (m.charging) { pb.style.display = 'block'; pb.style.left = (s2.x - 40) + 'px'; pb.style.top = (s2.y + 10) + 'px'; pb.firstChild.style.width = (m.charge * 100) + '%'; } else pb.style.display = 'none';
  } else { mk.style.display = 'none'; pb.style.display = 'none'; }
  if (show) drawRadar();
}
function drawRadar() {
  var c = document.getElementById('hud-radar'), g = c.getContext('2d'), w = c.width, hh = c.height;
  g.clearRect(0, 0, w, hh); g.fillStyle = 'rgba(0,30,10,.55)'; g.fillRect(0, 0, w, hh); g.strokeStyle = 'rgba(255,255,255,.55)'; g.strokeRect(6, 6, w - 12, hh - 12); g.beginPath(); g.moveTo(w / 2, 6); g.lineTo(w / 2, hh - 6); g.stroke();
  function X(x) { return 6 + (x + HL) / 105 * (w - 12); } function Z(z) { return 6 + (z + HW) / 68 * (hh - 12); }
  m.players.forEach(function (p) { if (p.off) return; g.fillStyle = m.teams[p.team].kit.shirt; g.strokeStyle = '#000'; g.beginPath(); g.arc(X(p.x), Z(p.z), p === m.ctrl ? 4.5 : 3, 0, 7); g.fill(); g.stroke(); if (p === m.ctrl) { g.strokeStyle = '#2cff05'; g.lineWidth = 2; g.stroke(); g.lineWidth = 1; } });
  g.fillStyle = '#fff'; g.beginPath(); g.arc(X(m.ball.pos.x), Z(m.ball.pos.z), 2.5, 0, 7); g.fill();
}

/* ---------- Pause-Menü ---------- */
function togglePause() {
  if (m.over) return;
  if (m.paused) { resumeGame(); return; }
  m.paused = true; Au.stopSpeech(); pauseMain();
}
function resumeGame() { m.paused = false; KEYS = {}; MOUSE.l = MOUSE.r = false; var p = document.getElementById('hud-pause'); if (p) { p.innerHTML = ''; p.style.display = 'none'; } }
function pauseShell(title, body, back) {
  var p = document.getElementById('hud-pause'); p.style.display = 'flex'; p.innerHTML = '';
  var panel = h('div', { class: 'panel pause-panel' }, h('h2', null, title), body, back ? h('button', { class: 'btn ghost', onclick: function () { Au.sfx('click'); pauseMain(); } }, '← Zurück') : null);
  p.appendChild(panel);
}
function pauseMain() {
  var b = function (t, fn, cls) { return h('button', { class: 'btn big ' + (cls || ''), onclick: function () { Au.sfx('click'); fn(); } }, t); };
  pauseShell('PAUSE', h('div', { class: 'menu-col' }, b('1  WEITERSPIELEN', resumeGame, 'primary'), m.cfg.lockTactics ? null : b('2  TEAM-MANAGEMENT', pauseTeam), b('3  AUDIO & LAUTSTÄRKE', pauseAudio), b('4  EINSTELLUNGEN / STEUERUNG', pauseSettings), b('5  SPIEL ABBRECHEN', pauseQuit, 'danger')));
}
function pauseTeam() {
  var t = m.teams[0], ctr = h('div'); 
  var locked = {}; t.ents.forEach(function (p) { if (p.off) locked[p.data.id] = true; });
  function render() {
    ctr.innerHTML = '';
    ctr.appendChild(S27.teamPanel(t, { allowReserve: false, maxSubs: 5, subsUsed: function () { return t.subs; }, locked: locked, lockedIds: m.cfg.controlled ? [m.cfg.controlled] : [], onChange: function (kind, a, bb) { applyTeamChange(t, kind, a, bb); render(); } }));
  }
  render(); pauseShell('TEAM-MANAGEMENT', ctr, true);
}
function applyTeamChange(t, kind) {
  var arranged = t.lineup ? t.lineup.map(function (id) { return t.squad.filter(function (p) { return p.id === id; })[0]; }) : null;
  if (!arranged || arranged.some(function (p) { return !p; })) arranged = DB.arrange(t.squad.slice(0, 11), t.formation);
  var f = DB.FORMATIONS[t.formation];
  t.ents.forEach(function (ent, s) {
    ent.slotPos = f.slots[s];
    if (ent.off) return;
    if (ent.data !== arranged[s]) {
      var old = ent.data; ent.data = arranged[s]; rebuildRig(ent); ent.rig.group.visible = true;
      if (kind === 'sub') { m.subLog.push({ out: old, inn: ent.data, min: minute() }); Au.say('sub', { t: t.club.name, p: ent.data.name, q: old.name }); }
      if (m.cfg.controlled && ent.data.id === m.cfg.controlled) { m.ctrl = ent; m.lockCtrl = true; }
    }
  });
  if (kind === 'ment') { var mt = DB.MENTALITY[t.mentality]; toast('TAKTIK: ' + mt.name, mt.color); Au.say('tacticUp', { t: t.club.name, m: mt.name }); }
  if (kind === 'sub') t.subs++;
}
function pauseAudio() { pauseShell('AUDIO & LAUTSTÄRKE', S27.audioPanel(true), true); }
function pauseSettings() {
  var body = h('div', { class: 'cols2' },
    h('div', null, h('h3', null, 'Schwierigkeit'), h('div', { class: 'chips' }, DB.DIFFICULTY.map(function (d) { return h('button', { class: 'chip' + (d.level === m.cfg.difficulty ? ' on' : ''), onclick: function (e) { m.cfg.difficulty = d.level; m.dif = d; Au.sfx('click'); pauseSettings(); } }, d.level + ' · ' + d.name); })),
      h('h3', null, 'Kamera-Zoom'), h('input', { type: 'range', min: .6, max: 1.4, step: .05, value: m.cfg.zoom || 1, oninput: function (e) { m.cfg.zoom = parseFloat(e.target.value); } })),
    h('div', null, h('h3', null, 'Steuerung'), S27.controlsTable()));
  pauseShell('EINSTELLUNGEN / STEUERUNG', body, true);
}
function pauseQuit() {
  pauseShell('SPIEL ABBRECHEN?', h('div', { class: 'menu-col' }, h('p', { class: 'muted' }, 'Das laufende Match wird beendet und nicht gewertet. Wirklich zurück ins Menü?'),
    h('button', { class: 'btn big danger', onclick: function () { var cb = m.cfg.onQuit; G.stop(); if (cb) cb(); } }, 'JA, SPIEL ABBRECHEN'), h('button', { class: 'btn big primary', onclick: pauseMain }, 'NEIN, WEITERSPIELEN')));
}
S27.controlsTable = function () {
  var rows = [['W A S D', 'Laufen'], ['Shift (links) + WASD', 'Sprinten'], ['E / Linksklick', 'Schießen / Klären'], ['Q (halten)', 'Flanke (Kraftbalken)'], ['F / Rechtsklick', 'Passen'], ['C', 'Steilpass'], ['Y', 'Grätsche / Tackling'], ['M', 'Spieler wechseln'], ['- / +', 'Taktik defensiver / offensiver'], ['V', 'Cutscene / Jubel / Wiederholung überspringen'], ['ESC', 'Pause-Menü']];
  return h('table', { class: 'keys' }, rows.map(function (r) { return h('tr', null, h('td', null, h('kbd', null, r[0])), h('td', null, r[1])); }));
};
S27.audioPanel = function () {
  var s = Au.settings;
  function sl(label, key) { return h('label', { class: 'slider' }, h('span', null, label), h('input', { type: 'range', min: 0, max: 1, step: .01, value: s[key], oninput: function (e) { s[key] = parseFloat(e.target.value); Au.init(); Au.apply(); Au.save(); } })); }
  var voices = Au.getVoices();
  var sel = h('select', { onchange: function (e) { s.voice = e.target.value; Au.save(); } }, h('option', { value: '' }, 'Automatisch (Deutsch)'), voices.map(function (v) { return h('option', { value: v.name, selected: v.name === s.voice }, v.name + ' (' + v.lang + ')'); }));
  var comm = h('select', { onchange: function (e) { s.commentator = e.target.value; Au.save(); } }, Au.COMMENTATORS.map(function (c) { return h('option', { value: c.id, selected: c.id === s.commentator }, c.name); }));
  return h('div', { class: 'audio-panel' }, sl('Gesamtlautstärke', 'master'), sl('Stadion-Atmosphäre', 'crowd'), sl('Soundeffekte', 'sfx'), sl('Kommentator', 'comm'),
    h('label', { class: 'slider' }, h('span', null, 'Sprechtempo'), h('input', { type: 'range', min: .7, max: 1.5, step: .05, value: s.rate, oninput: function (e) { s.rate = parseFloat(e.target.value); Au.save(); } })),
    h('label', { class: 'field' }, h('span', null, 'Live-Kommentator'), comm), h('label', { class: 'field' }, h('span', null, 'Stimme (Web Speech)'), sel),
    h('button', { class: 'btn', onclick: function () { Au.init(); Au.test(); } }, '▶ Kommentator & Stadion testen'),
    h('p', { class: 'muted' }, 'Der Kommentator kommentiert Pässe, Schüsse, Paraden, Fouls, Spielernamen, Taktikwechsel und Tore dynamisch.'));
};

/* ---------- Team-Panel (Formation, Mentalität, Aufstellung) – von Hub & Pause genutzt ---------- */
S27.teamPanel = function (team, o) {
  o = o || {};
  if (!team.lineup) team.lineup = DB.arrange(team.squad.slice(0, 11), team.formation).map(function (p) { return p.id; });
  var root = h('div', { class: 'team-panel' });
  var sel = null;
  function idxRange(i) { return i < 11 ? 'xi' : i < 20 ? 'bench' : 'res'; }
  function changeSwap(a, b) {
    var ra = idxRange(a), rb = idxRange(b);
    if (!o.allowReserve && (ra === 'res' || rb === 'res')) return 'Reservespieler können im Spiel nicht eingewechselt werden.';
    if (!o.allowReserve && ra === rb) return 'Im Spiel sind nur Wechsel Startelf ↔ Bank möglich.';
    var pa = team.squad[a], pb = team.squad[b];
    if (o.locked && (o.locked[pa.id] || o.locked[pb.id])) return 'Dieser Spieler wurde vom Platz gestellt.';
    if (o.lockedIds && (o.lockedIds.indexOf(pa.id) >= 0 || o.lockedIds.indexOf(pb.id) >= 0)) return 'Dein Karriere-Spieler bleibt auf dem Platz.';
    if (!o.allowReserve && o.maxSubs != null && o.subsUsed() >= o.maxSubs) return 'Maximal ' + o.maxSubs + ' Wechsel erlaubt.';
    team.squad[a] = pb; team.squad[b] = pa;
    if (team.lineup) team.lineup = team.lineup.map(function (id) { return id === pa.id ? pb.id : id === pb.id ? pa.id : id; });
    return null;
  }
  function render() {
    root.innerHTML = '';
    var arranged = team.lineup ? team.lineup.map(function (id) { return team.squad.filter(function (p) { return p.id === id; })[0]; }) : null;
    if (!arranged || arranged.length !== 11 || arranged.some(function (p) { return !p; })) arranged = DB.arrange(team.squad.slice(0, 11), team.formation);
    var f = DB.FORMATIONS[team.formation];
    var pitch = h('div', { class: 'mini-pitch' }, h('div', { class: 'mp-line' }), h('div', { class: 'mp-circle' }), h('div', { class: 'mp-box l' }), h('div', { class: 'mp-box r' }));
    f.slots.forEach(function (s, i) {
      var p = arranged[i], si = team.squad.indexOf(p);
      pitch.appendChild(h('button', { class: 'mp-dot' + (sel === si ? ' sel' : ''), style: 'left:' + (s[1] * 94 + 2) + '%;top:' + ((s[2] + 1) / 2 * 84 + 8) + '%', title: p.name + ' · ' + p.pos + ' · ' + p.ovr, onclick: function () { pick(si); } }, h('b', null, p.num), h('small', null, p.name.split(' ').pop())));
    });
    var forms = h('div', { class: 'chips' }, DB.FORMATION_KEYS.map(function (k) { return h('button', { class: 'chip' + (k === team.formation ? ' on' : ''), onclick: function () { team.formation = k; team.lineup = DB.arrange(team.squad.slice(0, 11), k).map(function (p) { return p.id; }); Au.sfx('click'); o.onChange && o.onChange('formation'); render(); } }, k); }));
    var ments = h('div', { class: 'chips ment' }, DB.MENTALITY.map(function (mt) { return h('button', { class: 'chip' + (mt.id === team.mentality ? ' on' : ''), style: '--c:' + mt.color, onclick: function () { team.mentality = mt.id; Au.sfx('click'); o.onChange && o.onChange('ment'); render(); } }, mt.name + ' (' + mt.tag + ')'); }));
    function list(title, a, b, cls) {
      return h('div', { class: 'plist ' + cls }, h('h4', null, title), team.squad.slice(a, b).map(function (p, k) {
        var i = a + k, gone = o.locked && o.locked[p.id];
        return h('button', { class: 'prow' + (sel === i ? ' sel' : '') + (gone ? ' gone' : ''), onclick: function () { pick(i); } }, h('span', { class: 'pn' }, p.num), h('span', { class: 'pp' }, p.pos), h('span', { class: 'pname' }, p.name), h('span', { class: 'po' }, p.ovr));
      }));
    }
    var msg = h('div', { class: 'tp-msg', id: 'tp-msg' }, sel != null ? 'Wähle den Tauschpartner für ' + team.squad[sel].name : 'Klicke zwei Spieler an, um sie zu tauschen.' + (o.maxSubs != null ? ' Wechsel: ' + o.subsUsed() + '/' + o.maxSubs : ''));
    root.appendChild(h('div', { class: 'tp-top' }, h('div', null, h('h4', null, 'Formation'), forms, h('h4', null, 'Mentalität / Spielweise'), ments, msg), pitch));
    root.appendChild(h('div', { class: 'tp-lists' }, list('STARTELF (11)', 0, 11, 'xi'), list('ERSATZBANK (9)', 11, 20, 'bench'), o.allowReserve !== false ? list('RESERVE', 20, team.squad.length, 'res') : null));
  }
  function pick(i) {
    if (sel == null) { sel = i; Au.sfx('click'); render(); return; }
    if (sel === i) { sel = null; render(); return; }
    var err = changeSwap(sel, i); var a = sel; sel = null;
    if (err) { render(); var mm = root.querySelector('#tp-msg'); if (mm) { mm.textContent = err; mm.classList.add('err'); } return; }
    Au.sfx('ok'); o.onChange && o.onChange(idxRange(a) !== 'res' && idxRange(i) !== 'res' && idxRange(a) !== idxRange(i) ? 'sub' : 'swap', a, i); render();
  }
  render(); return root;
};

/* ---------- Spielende ---------- */
function shootout() {
  var a = m.teams[0].club.ovr, b = m.teams[1].club.ovr, pa = 0, pb = 0, i;
  for (i = 0; i < 5; i++) { if (Math.random() < .76 + (a - b) * .003) pa++; if (Math.random() < .76 + (b - a) * .003) pb++; }
  while (pa === pb) { if (Math.random() < .76) pa++; if (Math.random() < .76) pb++; }
  return [pa, pb];
}
function finishMatch() {
  var s0 = m.teams[0].score, s1 = m.teams[1].score, pen = null;
  if (m.cfg.knockout && s0 === s1) pen = shootout();
  var tp = m.possT[0] + m.possT[1] || 1;
  var res = { home: m.teams[0].club.id, away: m.teams[1].club.id, score: [s0, s1], pen: pen, goals: m.goals.map(function (g) { return { team: g.team, min: g.min, scorer: g.scorer.name, scorerId: g.scorer.id, assist: g.assist ? g.assist.name : null, assistId: g.assist ? g.assist.id : null, own: g.own }; }),
    cards: m.cards.map(function (c) { return { team: c.team, who: c.who.name, id: c.who.id, card: c.card, min: c.min }; }),
    stats: m.teams.map(function (t, i) { return { shots: t.stats.shots, sot: t.stats.sot, fouls: t.stats.fouls, yellow: t.stats.yellow, red: t.stats.red, corners: t.stats.corners, passes: t.stats.passes, saves: t.stats.saves, poss: Math.round(m.possT[i] / tp * 100) }; }) };
  m.teams.forEach(function (t, i) { t.ents.forEach(function (e) { e.data.st.app++; if (e.gk && m.teams[1 - i].score === 0) e.data.st.cs++; }); });
  var ce = m.cfg.controlled && m.players.filter(function (p) { return p.data.id === m.cfg.controlled; })[0];
  if (ce) { var gl = res.goals.filter(function (g) { return g.scorerId === ce.data.id && !g.own; }).length, as = res.goals.filter(function (g) { return g.assistId === ce.data.id; }).length; res.player = { goals: gl, assists: as, rating: clamp(6 + gl * 1.2 + as * .7 + (s0 > s1 ? .5 : s0 < s1 ? -.4 : 0) + Math.random() * .8, 4, 10) }; }
  showResult(res);
}
function showResult(res) {
  var p = document.getElementById('hud-pause'); p.style.display = 'flex'; p.innerHTML = '';
  var t0 = m.teams[0], t1 = m.teams[1], st = res.stats;
  function bar(label, a, b, pct) { var tot = (a + b) || 1; return h('div', { class: 'srow' }, h('b', null, a + (pct ? '%' : '')), h('div', { class: 'sbar' }, h('i', { style: 'width:' + (a / tot * 100) + '%' }), h('u', { style: 'width:' + (b / tot * 100) + '%' })), h('b', null, b + (pct ? '%' : '')), h('span', null, label)); }
  var pn = res.pen ? ' (n.E. ' + res.pen[0] + ':' + res.pen[1] + ')' : '';
  var panel = h('div', { class: 'panel result' }, h('h2', null, 'SPIELENDE'),
    h('div', { class: 'big-score' }, h('span', null, t0.club.name), h('b', null, res.score[0] + ' : ' + res.score[1]), h('span', null, t1.club.name)), h('div', { class: 'muted center' }, pn),
    h('div', { class: 'cols2' }, h('div', null, h('h3', null, 'Tore'), res.goals.length ? res.goals.map(function (g) { return h('div', { class: 'ev' }, g.min + "' ⚽ " + g.scorer + (g.own ? ' (Eigentor)' : '') + (g.assist ? ' (Vorl. ' + g.assist + ')' : '') + ' – ' + m.teams[g.team].club.short); }) : h('div', { class: 'muted' }, 'Keine Tore'),
      res.cards.length ? [h('h3', null, 'Karten'), res.cards.map(function (c) { return h('div', { class: 'ev' }, c.min + "' " + (c.card === 'yellow' ? '🟨 ' : '🟥 ') + c.who); })] : null,
      res.player ? h('div', { class: 'ev hl' }, 'Deine Leistung: ' + res.player.goals + ' Tore, ' + res.player.assists + ' Vorlagen · Note ' + res.player.rating.toFixed(1)) : null),
      h('div', null, h('h3', null, 'Statistik'), bar('Ballbesitz', st[0].poss, st[1].poss, true), bar('Schüsse', st[0].shots, st[1].shots), bar('Aufs Tor', st[0].sot, st[1].sot), bar('Pässe', st[0].passes, st[1].passes), bar('Fouls', st[0].fouls, st[1].fouls), bar('Ecken', st[0].corners, st[1].corners), bar('Gelbe Karten', st[0].yellow, st[1].yellow), bar('Rote Karten', st[0].red, st[1].red))),
    h('button', { class: 'btn big primary', onclick: function () { var cb = m.cfg.onEnd; G.stop(); if (cb) cb(res); } }, 'WEITER'));
  p.appendChild(panel);
}
})();
