/* STRIKER 27 ONLINE - gameplay-ext.js : Match-Regeln, Effet/Spin, Trägheit, Duelle, Abseits, Nachspielzeit, Verlängerung, Skill-Moves, Kommentator */
(function () {
'use strict';
var S27 = window.S27 = window.S27 || {}, Ext = S27.Ext = S27.Ext || {}, G = S27.Game, W = S27.World, DB = S27.DB, Au = S27.Audio, T = window.THREE, h = S27.h;
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
/* ---------- Tastenstatus (für Elfmeter etc.) ---------- */
var K = S27.Keys = {};
window.addEventListener('keydown', function (e) { K[e.key.length === 1 ? e.key.toLowerCase() : e.key] = true; });
window.addEventListener('keyup', function (e) { K[e.key.length === 1 ? e.key.toLowerCase() : e.key] = false; });
window.addEventListener('blur', function () { for (var k in K) K[k] = false; });
/* ---------- Match-Regeln ---------- */
var Rules = S27.Rules = { cfg: { save: false, et: false, pens: false } }, RK = 'striker27_rules';
try { var rs = JSON.parse(localStorage.getItem(RK) || 'null'); if (rs) Object.assign(Rules.cfg, rs); } catch (e) {}
Rules.persist = function () { try { localStorage.setItem(RK, JSON.stringify(Rules.cfg)); } catch (e) {} };
Rules.defaults = function () { return Rules.cfg.save ? { et: !!Rules.cfg.et, pens: !!Rules.cfg.pens } : { et: false, pens: false }; };
/* ---------- Toast / Banner ---------- */
Ext.toast = function (text, color) { var c = document.getElementById('hud-toast'); if (!c) return; var e = h('div', { class: 'toast', style: 'border-color:' + (color || '#2cff05') + ';color:' + (color || '#2cff05') }, text); c.appendChild(e); setTimeout(function () { e.classList.add('out'); }, 2400); setTimeout(function () { e.remove(); }, 2900); };
Ext.banner = function (html, ms) { var b = document.getElementById('hud-banner'); if (!b) return; b.className = 'hud-banner show'; b.innerHTML = html; setTimeout(function () { if (b.innerHTML === html) { b.className = 'hud-banner'; b.innerHTML = ''; } }, ms || 2400); };
/* ---------- Start-Wrapper ---------- */
var og = G.start;
G.start = function (cfg) {
  cfg = cfg || {}; cfg.rules = Object.assign({}, cfg.rules || Rules.defaults());
  var ext = { pen: null, et: 0, pensDone: false, os: { ltT: null }, per: 0, goalsSeen: 0, stop: {}, spin: 0, sT: null, busy: false, duelCD: 0 };
  if (cfg.knockout) { cfg.rules.pens = true; cfg.knockout = false; }
  var oe = cfg.onEnd; cfg.onEnd = function (res) { if (ext.pen) res.pen = ext.pen; if (oe) oe(res); };
  og.call(G, cfg); var m = G.match(); if (!m) return; m.ext = ext; ext.per = m.halfSec;
  var t0 = W.onTick;
  W.onTick = function (dt, t) {
    if (G.match() !== m) { if (t0) t0(dt, t); return; }
    try { pre(m, dt); } catch (e) { console.error('pre', e); } t0(dt, t);
    if (G.match() === m) { try { post(m, dt); } catch (e) { console.error('post', e); } }
  };
  if (S27.MP && S27.MP.onMatchStart) S27.MP.onMatchStart(m);
};
function rsx() { var P = S27.Pad; var v = P && P.rs ? P.rs.x : 0; if (!v) v = (K.ArrowRight ? 1 : 0) - (K.ArrowLeft ? 1 : 0); return v; }
function pre(m, dt) {
  if (m.paused || m.cfg.penaltyOnly) return; var e = m.ext, b = m.ball;
  if (m.state === 'RESTART' && m.restart) { e.lastRestart = { type: m.restart.type, t: m.time }; if (e.indirect && m.restart.type === 'freekick') { m.restart.type = 'indirect'; e.indirect = false; Ext.toast('INDIREKTER FREISTOSS (ABSEITS)', '#ffd60a'); } }
  if (S27.MP && S27.MP.hostPre) S27.MP.hostPre(m, dt);
  if (m.cutscene) return;
  /* Effet / Magnus-Effekt */
  if (b.lastTouchT !== e.sT) { e.sT = b.lastTouchT; e.spin = 0;
    if (!b.owner && b.lastTouch) { var sp = Math.hypot(b.vel.x, b.vel.z); if (sp > 7) { var p = b.lastTouch; e.spin = m.setSpin != null ? m.setSpin : (p === m.ctrl && p.team === 0) ? rsx() : (Math.random() - .5) * (sp > 20 ? .5 : .2) * (1.3 - (p.data.ovr - 50) / 100); m.setSpin = null; e.spin = clamp(e.spin, -1, 1); } } }
  if (!b.owner && Math.abs(e.spin) > .01) { var v = b.vel, s2 = Math.hypot(v.x, v.z); if (s2 > 3) { var a = e.spin * .24 * s2 * (b.pos.y > .14 ? 1 : .3) * dt; var px = -v.z / s2, pz = v.x / s2; v.x += px * a; v.z += pz * a; } e.spin *= Math.max(0, 1 - .55 * dt); }
  if (!b.owner && b.pos.y <= .12 && m.world) { var wx = m.world.weather; if (wx === 'snow') { var f = Math.max(0, 1 - .9 * dt); b.vel.x *= f; b.vel.z *= f; } else if (wx === 'rain') { b.vel.x *= 1 + .12 * dt; b.vel.z *= 1 + .12 * dt; } }
  offsidePre(m); stoppage(m); flow(m);
  m.players.forEach(function (p) { p.pvx = p.vx; p.pvz = p.vz; });
}
/* ---------- Nachspielzeit & Verlängerung ---------- */
function stoppage(m) {
  var e = m.ext; if (m.state !== 'PLAY') return; var key = m.half + '_' + e.et; if (e.stop[key]) return;
  if (m.clock >= e.per - .3) { e.stop[key] = 1; var n = clamp(1 + Math.round((m.cards.length + m.goals.length + m.subLog.length) / 3 + Math.random() * 1.6 - (m.half === 1 ? 1 : 0)), 1, 5), unit = e.et ? 15 : 45; m.halfSec = e.per + n * (e.per / unit); Ext.banner('NACHSPIELZEIT<small>+' + n + ' MINUTE' + (n > 1 ? 'N' : '') + '</small>', 2600); Ext.toast('Nachspielzeit: +' + n, '#ffd60a'); }
}
function flow(m) {
  var e = m.ext, R = m.cfg.rules || {}; if (m.state !== 'FULLTIME' || m.over || m.stateT < 1.2 || e.busy) return;
  var tie = m.teams[0].score === m.teams[1].score;
  if (R.et && e.et < 2 && (e.et === 1 || tie)) {
    e.et++; var sec = Math.round(m.cfg.halfMin * 60 / 3); e.per = sec; m.halfSec = sec; m.half = 1; m.state = 'HALFTIME'; m.stateT = 6.4;
    Ext.banner(e.et === 1 ? 'VERLÄNGERUNG<small>2 × 15 Minuten</small>' : 'VERLÄNGERUNG<small>2. Halbzeit</small>', 3000); Au.sfx('whistle'); return;
  }
  if (tie && R.pens && !e.pensDone) {
    e.pensDone = true; e.busy = true; var po = (m.cfg.online && S27.MP && S27.MP.penOpts) ? S27.MP.penOpts(m) : { humans: [true, false] };
    po.mode = 'match'; po.onDone = function (r) { e.pen = [r.score[0], r.score[1]]; m.state = 'FULLTIME'; m.stateT = 3; e.busy = false; };
    Ext.banner('ELFMETERSCHIESSEN', 2500); m.cutscene = S27.Pens.cutscene(m, po);
  }
}
function dispMin(m) {
  var e = m.ext, unit = e.et ? 15 : 45, base = e.et ? 90 + (e.et - 1) * 15 : (m.half === 1 ? 0 : 45), raw = Math.floor(m.clock / e.per * unit);
  return { txt: raw > unit ? (base + unit) + '+' + (raw - unit) : '' + (base + raw), num: base + Math.min(raw, unit) };
}
/* ---------- Abseits ---------- */
function offsidePre(m) {
  var e = m.ext, os = e.os, b = m.ball; if (m.state !== 'PLAY') return;
  if (b.lastTouchT === os.ltT) return; os.ltT = b.lastTouchT;
  if (b.owner) {
    var s = os.snap; os.snap = null;
    if (s && b.owner.team === s.team && b.owner !== s.kicker && s.off.indexOf(b.owner.idx) >= 0 && m.time - s.t < 5) callOffside(m, b.owner, s);
    return;
  }
  var k = b.lastTouch; os.snap = null; if (!k || Math.hypot(b.vel.x, b.vel.z) < 5) return;
  var lr = e.lastRestart; if (lr && m.time - lr.t < .8 && ['throwin', 'goalkick', 'corner'].indexOf(lr.type) >= 0) return;
  var d = m.teams[k.team].dir, opp = m.teams[1 - k.team].ents.filter(function (o) { return !o.off; }).map(function (o) { return o.x * d; }).sort(function (a, c) { return c - a; });
  if (opp.length < 2) return; var line = Math.max(opp[1], b.pos.x * d) + .15, off = [];
  m.teams[k.team].ents.forEach(function (q) { if (q === k || q.off || q.gk) return; if (q.x * d > line && q.x * d > 0) off.push(q.idx); });
  if (off.length) os.snap = { team: k.team, kicker: k, t: m.time, off: off, lineX: opp[1] * d, d: d };
}
function callOffside(m, p, s) {
  var e = m.ext, b = m.ball; e.offX = [s.lineX, p.x]; e.offActive = true; e.indirect = true;
  Au.sfx('whistle'); Au.say && Au.say('foul', { p: '', q: p.data.name, t: m.teams[1 - s.team].club.name });
  Ext.banner('ABSEITS!<small>' + p.data.name + ' · indirekter Freistoß für ' + m.teams[1 - s.team].club.short + '</small>', 2600);
  if (S27.Pad) S27.Pad.rumble(.4, .7, 300);
  linesman(m, p.x, p.z); b.owner = null; b.vel.set(0, 0, 0);
  var X = clamp(p.x, -51, 51), Z = clamp(p.z, -33, 33);
  m.pendingRestart = { type: 'freekick', team: 1 - s.team, x: X, z: Z }; m.state = 'FOUL'; m.stateT = 0; m.recStop = .9;
}
function linesman(m, x, z) {
  var e = m.ext; if (e.lm) m.scene.remove(e.lm.rig.group);
  var rig = W.makePlayer({ shirt: '#ffd60a', shorts: '#111111', socks: '#111111', skin: '#d9a577', hair: 'short', hairColor: '#222222', number: 0, h: 1.8, shoe: '#111111' });
  var flag = new T.Mesh(new T.BoxGeometry(.38, .3, .02), new T.MeshBasicMaterial({ color: '#ff2d2d', side: T.DoubleSide })); flag.position.set(0, -.27, .02); rig.handR.hand.add(flag);
  var sz = (z >= 0 ? 1 : -1) * 35.4; rig.group.position.set(clamp(x, -50, 50), 0, sz); rig.group.rotation.y = z >= 0 ? Math.PI : 0; m.scene.add(rig.group); e.lm = { rig: rig, t: 0 };
}
function lines(m) {
  var e = m.ext; if (!e.lines) { e.lines = new T.Group(); [0, 1].forEach(function (i) { var mt = new T.Mesh(new T.PlaneGeometry(.35, 69), new T.MeshBasicMaterial({ color: i ? '#ff3b30' : '#00e5ff', transparent: true, opacity: .8, depthWrite: false })); mt.rotation.x = -Math.PI / 2; mt.position.y = .07; e.lines.add(mt); }); m.scene.add(e.lines); }
  return e.lines;
}
/* ---------- Skill-Moves (rechter Stick) ---------- */
Ext.skill = function (ax, az) {
  var m = G.match(); if (!m || m.paused || m.cutscene || !m.ctrl || m.state !== 'PLAY') return; var p = m.ctrl, b = m.ball; if (b.owner !== p) return;
  var l = Math.hypot(ax, az) || 1; p.vx += ax / l * 4.8; p.vz += az / l * 4.8; p.skillT = .5; p.skillDir = ax >= 0 ? 1 : -1; p.tackleCD = Math.max(p.tackleCD, .3);
  m.players.forEach(function (o) { if (o.team !== p.team && Math.hypot(o.x - p.x, o.z - p.z) < 2.4) { o.noPick = .5; o.tackleCD = Math.max(o.tackleCD || 0, .6); } });
  Ext.toast('SKILL MOVE!', '#00b4ff'); Au.sfx('pass');
};
/* ---------- Nach dem Tick ---------- */
function post(m, dt) {
  if (m.paused || m.cfg.penaltyOnly) return; var e = m.ext, b = m.ball;
  /* Anzeige: Minute (Nachspielzeit / Verlängerung) */
  var dm = dispMin(m), te = document.getElementById('hs-time'); if (te) te.textContent = dm.txt + "'";
  while (e.goalsSeen < m.goals.length) { m.goals[e.goalsSeen].min = dm.num; e.goalsSeen++; }
  if (m.cutscene) { if (e.lines) e.lines.visible = false; if (S27.MP && S27.MP.hostPost) S27.MP.hostPost(m, dt); return; }
  /* Trägheit */
  if (m.state === 'PLAY') m.players.forEach(function (p) { if (p.off || p.gk || p.celeb || p.slide || p.pvx == null) return; p.vx = p.pvx + (p.vx - p.pvx) * .64; p.vz = p.pvz + (p.vz - p.pvz) * .64; });
  /* Zweikampf-Schulterduell */
  e.duelCD -= dt;
  if (m.state === 'PLAY' && b.owner && e.duelCD <= 0) {
    var o = b.owner; if (!o.gk) m.teams[1 - o.team].ents.forEach(function (q) {
      if (q.off || q.gk || q.slide || e.duelCD > 0) return; if (Math.hypot(q.x - o.x, q.z - o.z) > .85) return;
      var adv = (q.data.ovr - o.data.ovr) / 55 + (Math.hypot(q.vx, q.vz) - Math.hypot(o.vx, o.vz)) * .03;
      if (Math.random() < dt * (.55 + adv) && adv > -.2) { e.duelCD = 1.4; b.owner = null; var dx = o.x - q.x, dz = o.z - q.z, l = Math.hypot(dx, dz) || 1; b.vel.set(dx / l * 3.5 + (Math.random() - .5) * 2, .8, dz / l * 3.5 + (Math.random() - .5) * 2); o.noPick = .45; q.noPick = .05; b.lastTouch = q; b.lastTeam = q.team; b.lastTouchT = m.time; Au.sfx('tackle'); if (S27.Pad && o === m.ctrl) S27.Pad.rumble(.5, .2, 150); }
    });
  }
  /* Skill-Animation */
  m.players.forEach(function (p) { if (p.skillT > 0) { p.skillT -= dt; var r = p.rig, u = p.skillT * 14; r.hipL.rotation.z = Math.sin(u) * .9 * p.skillDir; r.hipR.rotation.z = -Math.sin(u + 1) * .6 * p.skillDir; r.torso.rotation.y = Math.sin(u) * .5; r.knR.rotation.x += .4; r.group.rotation.y = p.yaw + Math.sin(u * .6) * .5 * p.skillDir; } });
  /* Linienrichter & Abseitslinie */
  if (e.lm) { e.lm.t += dt; var rig = e.lm.rig; W.resetPose(rig); var k = clamp(e.lm.t / .35, 0, 1); rig.shR.rotation.set(-3.05 * k + Math.sin(e.lm.t * 7) * .06, 0, -.15); rig.elR.rotation.x = -.1; rig.shL.rotation.z = .1; if (e.lm.t > 5) { m.scene.remove(rig.group); e.lm = null; } }
  if (m.state === 'RESTART' || (m.state === 'PLAY')) e.offActive = false;
  if (e.offActive && e.offX && (m.state === 'FOUL' || m.state === 'REPLAY')) { var L = lines(m); L.visible = true; L.children[0].position.x = e.offX[0]; L.children[1].position.x = e.offX[1]; } else if (e.lines) e.lines.visible = false;
  if (m.over && e.pen && !e.penShown) { var el = document.querySelector('.result .muted.center'); if (el) { el.textContent = '(n.E. ' + e.pen[0] + ':' + e.pen[1] + ')'; e.penShown = true; } }
  if (S27.MP && S27.MP.hostPost) S27.MP.hostPost(m, dt);
}
/* ---------- Kommentator: natürlichste deutsche Stimme + situative Zeilen ---------- */
var ogv = Au.getVoices;
function vscore(v) { var n = (v.name + ' ' + v.lang).toLowerCase(), s = 0; if (/neural|natural|online/.test(n)) s += 5; if (/google/.test(n)) s += 2; if (/de[-_]de/.test(n)) s += 2; if (/katja|conrad|amala|killian|seraphina|florian|hedda|stefan|yannick|petra|vicki|anna|markus/.test(n)) s += 2; if (v.localService === false) s += 1; return s; }
Au.getVoices = function () { return ogv.call(Au).slice().sort(function (a, c) { return vscore(c) - vscore(a); }); };
function speak(line, imp) {
  if (Au.onSubtitle) Au.onSubtitle(line, imp); var st = Au.settings, com = Au.COMMENTATORS.filter(function (c) { return c.id === st.commentator; })[0] || Au.COMMENTATORS[1];
  if (com.id === 'off' || !window.speechSynthesis || st.comm <= .01) return;
  try { if (imp) speechSynthesis.cancel(); var u = new SpeechSynthesisUtterance(line.replace(/TOO+R/g, 'Tor')); u.lang = 'de-DE'; var vs = Au.getVoices(), ch = st.voice ? vs.filter(function (v) { return v.name === st.voice; })[0] : vs[0]; if (ch) u.voice = ch;
    u.pitch = clamp(com.pitch * (imp ? 1.1 : 1), .5, 2); u.rate = clamp(com.rate * st.rate * (imp ? 1.1 : 1), .5, 2); u.volume = st.comm * st.master; speechSynthesis.speak(u); } catch (e) {}
}
Ext.speak = speak;
var osay = Au.say, lastCtx = 0;
function pickl(a) { return a[Math.floor(Math.random() * a.length)]; }
function ctxLine(type, d, m) {
  if (!m || !m.ext || Date.now() - lastCtx < 1200) return false;
  var mn = dispMin(m).num, ti = m.teams[0].club.name === d.t ? 0 : 1, s = m.teams[ti].score, o = m.teams[1 - ti].score, tot = m.teams[0].score + m.teams[1].score, L = null, imp = true;
  if (type === 'goal' || type === 'goalAssist') {
    if (Math.random() < .3) return false;
    if (mn >= 85 && s - o === 1 && o === s - 1) L = pickl(['TOOOOR in der Schlussphase! ' + d.p + ' trifft für ' + d.t + '! Was für ein Drama, ' + s + ' zu ' + o + '!', 'Jetzt der Dosenöffner! ' + d.p + ' in der ' + mn + '. Minute – das Stadion bebt!']);
    else if (s === o) L = pickl(['Der Ausgleich! ' + d.p + ' trifft in der ' + mn + '. Minute! ' + s + ' zu ' + o + '!', 'Und es ist wieder alles offen! ' + d.p + ' schlägt zurück!']);
    else if (tot === 1) L = pickl(['Die Führung! ' + d.p + ' bringt ' + d.t + ' in der ' + mn + '. Minute nach vorne!', 'Das 1 zu 0 durch ' + d.p + '! Die Anspannung fällt ab!']);
    else if (s - o >= 3) L = 'Das ist die Vorentscheidung! ' + d.p + ' erhöht auf ' + s + ' zu ' + o + '. Das Spiel ist gelaufen!';
    else L = pickl(['TOOOOOR! ' + d.p + '! Unfassbar, was für ein Treffer! ' + s + ' zu ' + o + '!', 'Da ist das Ding! ' + d.p + ' trifft in der ' + mn + '. Minute!']);
  } else if (type === 'post' && Math.random() < .6) L = mn >= 80 ? 'Pfosten in der ' + mn + '. Minute! Das wäre fast die Entscheidung gewesen!' : pickl(['Aluminium! Der Pfosten rettet für den Gegner!', 'Latte! Ein Zentimeter hat gefehlt!']);
  else if (type === 'save' && Math.random() < .5 && Math.abs(m.teams[0].score - m.teams[1].score) <= 1 && mn > 70) L = 'Was für eine Parade in der Schlussphase von ' + d.q + '! Er hält sein Team im Spiel!';
  else if (type === 'full') { var a = m.teams[0].score, c = m.teams[1].score; L = a === c ? 'Abpfiff! Ein gerechtes ' + a + ' zu ' + c + ' – beide Teams haben alles gegeben.' : 'Abpfiff! ' + (a > c ? m.teams[0].club.name : m.teams[1].club.name) + ' gewinnt mit ' + Math.max(a, c) + ' zu ' + Math.min(a, c) + '. Verdient!'; }
  else if (type === 'half' && Math.random() < .6) L = 'Halbzeit. Spannung pur! Es steht ' + m.teams[0].score + ' zu ' + m.teams[1].score + ' – da ist noch alles drin.';
  if (!L) return false; lastCtx = Date.now(); speak(L, imp); return true;
}
Au.say = function (type, d) {
  d = d || {}; var m = G.match(); try { if (m && ctxLine(type, d, m)) return; } catch (e) {}
  var sv = Au.settings.voice, vs = null; if (!sv) { vs = Au.getVoices(); if (vs[0]) Au.settings.voice = vs[0].name; }
  try { return osay.call(Au, type, d); } finally { Au.settings.voice = sv; }
};
})();
