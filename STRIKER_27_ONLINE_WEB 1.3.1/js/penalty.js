/* STRIKER 27 ONLINE - penalty.js : PENALTY ELEVEN – Elfmeterschießen (5 Schützen + Sudden Death), Zielen, Effet, Kraft, Torwart-Steuerung, Online-Sync */
(function () {
'use strict';
var S27 = window.S27 = window.S27 || {}, Pens = S27.Pens = { cur: null }, W = S27.World, DB = S27.DB, Au = S27.Audio, Cut = S27.Cut, G = S27.Game, T = window.THREE, h = S27.h, K = S27.Keys;
var HL = 52.5, SPOT = HL - 11;
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function ease(u) { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }
function sgn(v) { return v < 0 ? -1 : 1; }
function padBtn(a) { var P = S27.Pad; if (!P || !P.down) return false; var i = P.cfg.map[a] != null ? P.cfg.map[a] : P.DEF_MAP[a]; return !!P.down[i]; }
function stickL() { var P = S27.Pad, x = (P && P.ls.x) || 0, y = (P && P.ls.y) || 0; x += (K.d ? 1 : 0) - (K.a ? 1 : 0); y += (K.s ? 1 : 0) - (K.w ? 1 : 0); return { x: clamp(x, -1, 1), y: clamp(y, -1, 1) }; }
function stickR() { var P = S27.Pad, x = (P && P.rs.x) || 0, y = (P && P.rs.y) || 0; x += (K.ArrowRight ? 1 : 0) - (K.ArrowLeft ? 1 : 0); y += (K.ArrowDown ? 1 : 0) - (K.ArrowUp ? 1 : 0); return { x: clamp(x, -1, 1), y: clamp(y, -1, 1) }; }
function shootHeld() { return !!(K.e || K[' '] || padBtn('shoot')); }
Pens.cutscene = function (m, o) {
  o = o || {}; var rng = DB.rng((o.seed || Date.now() % 99991) + 13), net = o.net || null, local = o.local == null ? 0 : o.local, humans = o.humans || [true, false], first = o.first || 0;
  var teams = [0, 1].map(function (i) { var en = m.teams[i].ents.filter(function (e) { return !e.off || true; }), gk = en.filter(function (e) { return e.gk; })[0] || en[0]; var out = en.filter(function (e) { return e !== gk; }).sort(function (a, b) { return b.data.ovr - a.data.ovr; }); return { gk: gk, order: out.concat([gk]), score: 0, res: [], taken: 0 }; });
  var n = 0, phase = 'intro', pt = 0, k = null, pend = {}, over = false, done = false, ctl = { skippable: false }, tt = 0, ball = m.ball, cam = m.camOverride = { pos: new T.Vector3(SPOT - 14, 3, 9), look: new T.Vector3(HL, 1.2, 0), fov: 36 };
  /* Bühne */
  m.players.forEach(function (p) { p.celeb = null; p.dive = null; p.slide = null; p.hold = false; p.rig.group.visible = true; W.resetPose(p.rig); });
  var by = [0, 0]; m.players.forEach(function (p) { var s = p.team; p.px = (s ? 2.4 : -2.4); p.pz = -9 + (by[s]++) * 1.55 + s * .75; p.x = p.px; p.z = p.pz; p.face = Math.PI / 2; p.yaw = p.face; });
  /* HUD */
  var hud = h('div', { class: 'pen-hud' }), cross = h('div', { class: 'pen-cross' }), pw = h('div', { class: 'pen-power' }, h('i')), sp = h('div', { class: 'pen-spin' }, h('i')), msg = h('div', { class: 'pen-msg' }), prompt = h('div', { class: 'pen-prompt' }), sc = h('div', { class: 'pen-sc' });
  var tn = [0, 1].map(function (i) { return h('div', { class: 'pen-team' }, h('b', null, m.teams[i].club.short), h('span', { class: 'dots' })); });
  hud.appendChild(h('div', { class: 'pen-score' }, tn[0], sc, tn[1])); [cross, pw, sp, msg, prompt].forEach(function (e) { hud.appendChild(e); });
  document.getElementById('stage').appendChild(hud);
  function drawHud() {
    sc.textContent = teams[0].score + ' : ' + teams[1].score;
    [0, 1].forEach(function (i) { var d = tn[i].querySelector('.dots'); d.innerHTML = ''; var cnt = Math.max(5, teams[i].res.length); for (var j = 0; j < cnt; j++) { var r = teams[i].res[j]; d.appendChild(h('i', { class: r === 1 ? 'g' : r === 0 ? 'x' : '' })); } });
  }
  function say(t, c) { msg.textContent = t; msg.style.color = c || '#fff'; msg.classList.remove('pop'); void msg.offsetWidth; msg.classList.add('pop'); msg.style.opacity = t ? 1 : 0; }
  /* Kick-Setup */
  function team() { return n % 2 === 0 ? first : 1 - first; }
  function newKick() {
    var t = team(), no = Math.floor(n / 2);
    k = { t: t, kicker: teams[t].order[no % teams[t].order.length], keeper: teams[1 - t].gk, ax: 0, ay: .45, ch: 0, charging: false, shot: pend[n] && pend[n].shot || null, dive: pend[n] && pend[n].dive || null, dt: 0, rt: 0, ft: 0, flightDur: .7, res: null, aiDelay: .9 + rng() * .7, lockT: 0 };
    k.lk = humans[t] && (!net || local === t); k.lg = humans[1 - t] && (!net || local === 1 - t); k.rk = net && humans[t] && local !== t; k.rg = net && humans[1 - t] && local !== 1 - t;
    ball.owner = null; ball.vel.set(0, 0, 0); ball.pos.set(SPOT, .11, 0); ball.mesh.position.copy(ball.pos); ball.mesh.visible = true;
    k.kicker.x = SPOT - 5.2; k.kicker.z = -1.6 * sgn(rng() - .5); k.kicker.face = Math.PI / 2;
    k.keeper.x = HL - .45; k.keeper.z = 0; k.keeper.face = -Math.PI / 2; k.keeper.yaw = k.keeper.face; k.kicker.yaw = k.kicker.face;
    phase = 'aim'; pt = 0; cross.style.display = 'none';
    say(m.teams[t].club.name + ' – Schütze ' + (Math.floor(n / 2) + 1) + ': ' + k.kicker.data.name, '#2cff05');
    prompt.textContent = k.lk ? 'Zielen: L-Stick / WASD · Kraft: ' + S27.Pad.label(1) + ' / E halten & loslassen · Effet: R-Stick / ← →' : k.lg ? 'Torwart: R-Stick / Pfeiltasten / WASD zum Hechten – der Gegner schießt gleich' : 'Warte auf Schuss …';
    sp.style.display = pw.style.display = k.lk ? 'block' : 'none'; drawHud();
  }
  function commitShot(s) { k.shot = s; pend[n] = pend[n] || {}; pend[n].shot = s; if (net && k.lk) net.send({ t: 'pen', k: 'shot', n: n, ax: s.ax, ay: s.ay, pw: s.pw, sp: s.sp }); phase = 'runup'; pt = 0; cross.style.display = 'none'; pw.style.display = sp.style.display = 'none'; prompt.textContent = k.lg ? 'HECHTEN! R-Stick / Pfeiltasten (hoch = hohe Ecke)' : ''; Au.sfx('whistle'); }
  function lockDive() {
    var d;
    if (k.lg) { var a = stickR(), b = stickL(), x = Math.abs(a.x) > Math.abs(b.x) ? a.x : b.x, y = Math.abs(a.y) > Math.abs(b.y) ? a.y : b.y; d = { dz: Math.abs(x) < .25 ? 0 : clamp(x * 1.3, -1, 1), dh: y < -.4 ? 1 : y > .4 ? -1 : 0 }; if (net) net.send({ t: 'pen', k: 'dive', n: n, dz: d.dz, dh: d.dh }); }
    else if (!k.rg) {
      // The keeper commits independently of the shot, usually before contact.
      var r = rng(), late = rng() < .32;
      d = { dz: r < .16 ? 0 : r < .58 ? -1 : 1, dh: rng() < .25 ? 1 : rng() < .55 ? 0 : -1, late: late };
    }
    if (d) { k.dive = d; pend[n] = pend[n] || {}; pend[n].dive = d; }
  }
  function resolve() {
    var s = k.shot, d = k.dive || {dz:0,dh:0,late:true}, skill = clamp(.5 + (k.kicker.data.ovr - 50) / 100, .4, .98), pwr = s.pw, err = (1 - skill) * .5 + Math.max(0, pwr - .88) * 1.6;
    var tz = s.ax * 3.75 + s.sp * .5 + (rng() - .5) * err * 2.4, ty = .12 + s.ay * 2.45 + (rng() - .5) * err * 1.4; if (pwr < .3) ty = Math.min(ty, 1);
    var wide = Math.abs(tz) > 3.68, high = ty > 2.46, post = !wide && !high && (Math.abs(Math.abs(tz) - 3.66) < .13 || Math.abs(ty - 2.44) < .13), type;
    var dz = d.dz * 2.5, dy = [.35, .85, 1.8][d.dh + 1], dist = Math.hypot((tz - dz) / 1.5, (ty - dy) / 1.15), reach = (1 + (k.keeper.data.ovr - 72) * .005) * (1.02 - pwr * .25) * (d.late ? .68 : 1);
    if (wide || high) type = 'miss'; else if (post) type = rng() < .55 ? 'post' : 'goal'; else type = dist < reach ? 'save' : 'goal';
    k.res = { type: type, tz: tz, ty: ty, dz: dz, dy: dy, catchIt: rng() < .6, side: sgn(tz) }; k.flightDur = .95 - .5 * pwr; k.ft = 0; k.arc = .5 + (1 - pwr) * 1.3; k.lastU = 0; phase = 'flight';
    Au.sfx('shot'); prompt.textContent = '';
  }
  function finishKick() {
    var r = k.res, t = k.t, tm = teams[t], goal = r.type === 'goal'; tm.res.push(goal ? 1 : 0); tm.taken++; if (goal) tm.score++;
    var pl = k.kicker.data, txt, col;
    if (goal) { txt = 'TOOOR!'; col = '#2cff05'; Au.sfx('net'); Au.sfx('goal'); Au.setCrowd(.95); m.world.excite = 1; Au.say('goal', { p: pl.name, t: m.teams[t].club.name, s: 'Im Elfmeterschießen steht es ' + teams[0].score + ' zu ' + teams[1].score + '.' }); }
    else if (r.type === 'save') { txt = 'GEHALTEN!'; col = '#00b4ff'; Au.sfx('save'); Au.roar(.6); Au.say('save', { q: k.keeper.data.name, t: m.teams[1 - t].club.name }); }
    else if (r.type === 'post') { txt = 'PFOSTEN!'; col = '#ffd60a'; Au.sfx('post'); Au.roar(.5); Au.say('post', {}); }
    else { txt = 'DANEBEN!'; col = '#ff3b30'; Au.sfx('ooh'); Au.say('miss', { p: pl.name }); }
    if (S27.Pad) { if (r.type === 'post') S27.Pad.rumble(1, .6, 380); else if (goal) S27.Pad.rumble(.8, 1, 700); else S27.Pad.rumble(.4, .5, 250); }
    say(txt, col); drawHud(); k.celeb = { id: pl.cheer || 1, t: 0 }; k.cel = { rig: k.kicker.rig, x: k.kicker.x, z: k.kicker.z, face: 0, yOff: 0, idx: 0, slideDir: 0, celeb: k.celeb, team: t };
    phase = 'result'; pt = 0;
  }
  function decided() {
    var a = teams[0], b = teams[1], ra = Math.max(0, 5 - a.taken), rb = Math.max(0, 5 - b.taken);
    if (a.taken <= 5 && b.taken <= 5) { if (a.score > b.score + rb) return 0; if (b.score > a.score + ra) return 1; if (a.taken === 5 && b.taken === 5 && a.score !== b.score) return a.score > b.score ? 0 : 1; return -1; }
    if (a.taken === b.taken && a.score !== b.score) return a.score > b.score ? 0 : 1; return -1;
  }
  ctl.handle = function (d) { if (d.t !== 'pen') return; pend[d.n] = pend[d.n] || {}; if (d.k === 'shot') pend[d.n].shot = { ax: d.ax, ay: d.ay, pw: d.pw, sp: d.sp }; if (d.k === 'dive') pend[d.n].dive = { dz: d.dz, dh: d.dh }; if (d.n === n && k) { if (!k.shot) k.shot = pend[n].shot || null; if (!k.dive) k.dive = pend[n].dive || null; } };
  Pens.cur = ctl;
  /* Update */
  ctl.update = function (dt) {
    tt += dt; pt += dt; var mm = m; mm.players.forEach(function (p) { if (p.off) return; p.rig.group.visible = true; });
    if (phase === 'intro') {
      var u = pt / 3; cam.pos.set(SPOT - 15 + u * 5, 3.6 - u * 2, 11 - u * 9); cam.look.set(HL - 3, 1.3, 0); cam.fov = 38; if (pt < .1) { say('PENALTY ELEVEN', '#2cff05'); Au.sfx('whistle'); Au.setCrowd(.85); Au.roar(.8); }
      prompt.textContent = 'ELFMETERSCHIESSEN – ' + m.teams[0].club.name + ' vs ' + m.teams[1].club.name; if (pt > 3 || m.skipReq) { m.skipReq = false; say(''); newKick(); }
    } else if (k) stepKick(dt);
    animate(dt); drawHud2();
    return phase === 'end' && pt > 3.6;
  };
  function stepKick(dt) {
    var kr = k.kicker, kp = k.keeper;
    if (phase === 'aim') {
      if (k.lk) {
        var L = stickL(), R = stickR(); k.ax = clamp(k.ax + L.x * dt * 1.25, -1.15, 1.15); k.ay = clamp(k.ay - L.y * dt * 1.1, 0, 1.1); k.spin = clamp(R.x, -1, 1);
        var held = shootHeld(); if (held) { k.charging = true; k.ch = Math.min(1, k.ch + dt / 1.1); } else if (k.charging) { if (k.ch > .06) { commitShot({ ax: k.ax, ay: k.ay, pw: k.ch, sp: k.spin || 0 }); return; } k.charging = false; k.ch = 0; }
        if (pt > 14) commitShot({ ax: k.ax, ay: k.ay, pw: Math.max(.5, k.ch), sp: k.spin || 0 });
        cross.style.display = 'block'; pw.firstChild.style.width = (k.ch * 100) + '%'; sp.firstChild.style.left = (50 + (k.spin || 0) * 45) + '%';
        var pr = W.project(new T.Vector3(HL, .12 + k.ay * 2.45, k.ax * 3.75)); cross.style.left = pr.x + 'px'; cross.style.top = pr.y + 'px';
      } else if (!humans[k.t]) { if (pt > k.aiDelay) { var side = rng() < .5 ? -1 : 1; commitShot({ ax: side * (.4 + rng() * .55), ay: rng() < .5 ? .08 + rng() * .25 : .7 + rng() * .25, pw: .7 + rng() * .28, sp: (rng() - .5) * .7 }); } }
      else if (k.shot) { phase = 'runup'; pt = 0; prompt.textContent = k.lg ? 'HECHTEN! R-Stick / Pfeiltasten' : ''; }
    } else if (phase === 'runup') {
      var u2 = clamp(pt / .85, 0, 1); kr.x = SPOT - 5.2 + 4.3 * ease(u2); kr.z = (kr.z) * (1 - dt * 3); kr.face = Math.atan2(SPOT - kr.x, -kr.z * .2);
      if (pt > .85 + (k.lg || k.rg ? .12 : 0)) { if (!k.dive) lockDive(); if (k.dive) { resolve(); } else if (pt > 5) { k.dive = { dz: 0, dh: 0 }; resolve(); } else prompt.textContent = 'Warte auf Torwart …'; }
    } else if (phase === 'flight') {
      k.ft += dt; var u3 = k.ft / k.flightDur, r = k.res, st = k.shot;
      if (u3 < 1) { var x = SPOT + (HL - SPOT) * u3, z = r.tz * u3 - st.sp * .9 * Math.sin(Math.PI * u3) * (1 - u3 * .4), y = .11 + (r.ty - .11) * u3 + k.arc * Math.sin(Math.PI * u3); ball.pos.set(x, Math.max(.11, y), z); k.bv = new T.Vector3((HL - SPOT) / k.flightDur, (r.ty - .11) / k.flightDur - 2, r.tz / k.flightDur * .3); if (u3 > .7 && !k.cameraSide) k.cameraSide = true; }
      else {
        if (!k.after) { k.after = true; var v = ball.vel; v.copy(k.bv);
          if (r.type === 'goal') { v.x *= .45; Au.sfx('net'); }
          else if (r.type === 'save') { if (r.catchIt) { v.set(0, 0, 0); k.held = true; } else v.set(-4, 3, r.side * 4.5); Au.sfx('save'); }
          else if (r.type === 'post') { v.set(-v.x * .35, 2.2, r.side * 3.2); Au.sfx('post'); }
          else { v.x *= .7; v.y = Math.max(v.y, 1); }
          k.endT = 0; }
        k.endT += dt; if (k.held) { var hp = kp.rig.handL.hand.getWorldPosition(new T.Vector3()); ball.pos.copy(hp); } else {
          ball.vel.y -= 9.8 * dt; ball.pos.addScaledVector(ball.vel, dt); if (ball.pos.y < .11) { ball.pos.y = .11; ball.vel.y = Math.abs(ball.vel.y) * .4; ball.vel.x *= .8; ball.vel.z *= .8; }
          if (r.type === 'goal') { if (ball.pos.x > HL + 2.1) { ball.pos.x = HL + 2.1; ball.vel.x *= -.1; } ball.pos.z = clamp(ball.pos.z, -3.5, 3.5); } }
        if (k.endT > .15 && !k.fin) { k.fin = true; finishKick(); }
      }
      ball.mesh.position.copy(ball.pos); ball.mesh.rotation.x += dt * 18; ball.mesh.rotation.z += dt * 6;
    } else if (phase === 'result') {
      if (k.res.type !== 'goal' || true) { ball.vel.y -= 9.8 * dt; if (!k.held) { ball.pos.addScaledVector(ball.vel, dt); if (ball.pos.y < .11) { ball.pos.y = .11; ball.vel.y = Math.abs(ball.vel.y) * .35; ball.vel.x *= .85; ball.vel.z *= .85; } if (k.res.type === 'goal') { if (ball.pos.x > HL + 2.1) { ball.pos.x = HL + 2.1; ball.vel.x *= -.1; } ball.pos.z = clamp(ball.pos.z, -3.5, 3.5); } ball.mesh.position.copy(ball.pos); } }
      if (pt > 2.9 || (m.skipReq && pt > .6)) { m.skipReq = false; say(''); var dd = decided(); n++; if (dd >= 0) { over = true; phase = 'end'; pt = 0; say(m.teams[dd].club.name + ' gewinnt!', '#2cff05'); prompt.textContent = 'Elfmeterschießen entschieden: ' + teams[0].score + ' : ' + teams[1].score; Au.sfx('whistle3'); Au.roar(1); ctl.winner = dd; } else newKick(); }
    }
  }
  function drawHud2() { }
  function animate(dt) {
    var kk = k, t = tt;
    m.players.forEach(function (p) {
      if (p.off) return; var r = p.rig; if (kk && (p === kk.kicker || p === kk.keeper)) return;
      W.resetPose(r); r.body.position.y = .92 + Math.sin(t * 1.4 + p.idx) * .012; r.shL.rotation.set(-.2, 0, .5); r.shR.rotation.set(-.2, 0, -.5); r.elL.rotation.x = -1.2; r.elR.rotation.x = -1.2;
      if (kk && phase === 'result' && kk.res) { var win = kk.res.type === 'goal'; if (win && p.team === kk.t) { W.resetPose(r); Cut.cheer(p, pt); } else if (!win && p.team === kk.t) { W.resetPose(r); Cut.dejected(p, pt); } }
      if (phase === 'end' && ctl.winner != null) { W.resetPose(r); if (p.team === ctl.winner) Cut.cheer(p, pt); else Cut.dejected(p, pt); }
      r.group.position.set(p.px, 0, p.pz); r.group.rotation.set(0, Math.PI / 2, 0);
    });
    if (!kk) { cam.fov = cam.fov; return; }
    var kr = kk.kicker, kp = kk.keeper, rg = kr.rig, kg = kp.rig;
    /* Schütze */
    W.resetPose(rg);
    if (phase === 'aim') { rg.body.position.y = .92 - .02 + Math.sin(t * 2) * .01; rg.group.position.set(kr.x, 0, kr.z); rg.group.rotation.set(0, kr.face, 0); rg.shL.rotation.z = .2; rg.shR.rotation.z = -.2; }
    else if (phase === 'runup') { var u = clamp(pt / .85, 0, 1); W.runPose(rg, pt * 11, .75, 1); rg.group.position.set(kr.x, 0, kr.z); rg.group.rotation.set(0, kr.face, 0); }
    else if (phase === 'flight' || (phase === 'result' && !kk.celeb)) { var s = clamp(kk.ft / .3, 0, 1); rg.hipR.rotation.x = .9 - 2.4 * ease(Math.min(1, s * 2.5)) + .5 * s; rg.knR.rotation.x = 1.3 - 1.2 * ease(s); rg.torso.rotation.x = .22; rg.shL.rotation.z = 1; rg.shR.rotation.z = -.6; rg.group.position.set(SPOT - .7, 0, kr.z * .1); rg.group.rotation.set(0, Math.PI / 2, 0); }
    if (phase === 'result' && kk.cel) { var cp = kk.cel; cp.x = SPOT - .7 + (cp.x - (SPOT - .7)) * 0; cp.z = 0; if (kk.res.type === 'goal') { Cut.celebrate(cp, dt, {}); } else { W.resetPose(rg); Cut.dejected({ rig: rg }, pt); rg.group.position.set(SPOT - .7, 0, 0); rg.group.rotation.set(0, Math.PI / 2, 0); } }
    /* Torwart */
    W.resetPose(kg); kg.shL.rotation.set(-1.0, 0, .6); kg.shR.rotation.set(-1.0, 0, -.6); kg.elL.rotation.x = -1.0; kg.elR.rotation.x = -1.0; kg.hipL.rotation.x = -.35; kg.hipR.rotation.x = -.35; kg.knL.rotation.x = .7; kg.knR.rotation.x = .7; kg.body.position.y = .84;
    var gx = HL - .45, gz = 0, gy = 0, rz = 0;
    if ((phase === 'flight' || phase === 'result') && kk.dive) { var uu = phase === 'flight' ? clamp(kk.ft / kk.flightDur, 0, 1) : 1, e = ease(Math.min(1, uu * 1.15)), d = kk.dive; gz = d.dz * 2.7 * e; gy = (d.dh >= 0 ? (d.dh ? 1.0 : .25) : 0) * Math.sin(Math.PI * Math.min(1, uu * 1.1)); if (phase === 'result') gy = 0; rz = -sgn(d.dz) * (Math.abs(d.dz) > .15 ? 1.3 : 0) * e; kg.shL.rotation.set(-2.8, 0, .3); kg.shR.rotation.set(-2.8, 0, -.3); kg.elL.rotation.x = -.1; kg.elR.rotation.x = -.1; if (phase === 'result') { gz = d.dz * 2.7; if (kk.res.type === 'goal') { Cut.dejected({ rig: kg }, pt); rz = -sgn(d.dz) * (Math.abs(d.dz) > .15 ? 1.3 : 0) * .6; } else if (kk.res.type === 'save') { Cut.cheer({ rig: kg, idx: 0 }, pt); } } }
    kg.group.position.set(gx, gy, gz); kg.group.rotation.set(0, -Math.PI / 2, rz);
    /* Kamera */
    var tp = 0;
    if (phase === 'aim' || phase === 'runup') {
      if (kk.lg && !kk.lk) { cam.pos.set(HL + 4.6, 2.2, Math.sin(t * .5) * .4); cam.look.set(SPOT - 2, 1.1, 0); cam.fov = 40; }
      else { var br = Math.sin(t * .8) * .06; cam.pos.set(SPOT - 8.6 + pt * (phase === 'runup' ? 1.4 : .03), 1.55 + br, kk.kicker.z * .25); cam.look.set(HL, 1.15, 0); cam.fov = 33 - (phase === 'runup' ? clamp(pt, 0, .85) * 3 : 0); }
    } else if (phase === 'flight') {
      if (kk.lg && !kk.lk) { cam.pos.set(HL + 4.6, 2.2, 0); cam.look.copy(ball.pos); cam.fov = 40; }
      else { cam.pos.set(HL - 13, 1.7, 5.2 * sgn(kk.res.tz || 1) * -1); cam.look.set(ball.pos.x + 3, ball.pos.y * .8 + .6, ball.pos.z * .6); cam.fov = 38; }
    } else if (phase === 'result') { var g = kk.res.type === 'goal'; cam.pos.set(SPOT - (g ? 6 : 8), 1.8, g ? 4.6 : 6); cam.look.set(g ? SPOT + 2 : HL - 3, 1.3, 0); cam.fov = 40; }
    else if (phase === 'end') { var a = pt * .35; cam.pos.set(SPOT - 10 + Math.sin(a) * 4, 2.4, 8 * Math.cos(a)); cam.look.set(SPOT, 1.3, 0); cam.fov = 40; }
  }
  ctl.end = function () {
    if (done) return; done = true; hud.remove(); Pens.cur = null; m.players.forEach(function (p) { W.resetPose(p.rig); p.rig.group.rotation.set(0, p.yaw || 0, 0); p.yOff = 0; });
    m.camOverride = null; var r = { score: [teams[0].score, teams[1].score], winner: ctl.winner == null ? (teams[0].score >= teams[1].score ? 0 : 1) : ctl.winner, teams: teams.map(function (x) { return x.res; }) }; if (o.onDone) o.onDone(r);
  };
  m.state = 'PEN'; return ctl;
};
/* ---------- Eigenständiger Modus ---------- */
Pens.resultPanel = function (m, r, opts) {
  var p = document.getElementById('hud-pause'); if (!p) return; p.style.display = 'flex'; p.innerHTML = '';
  var win = m.teams[r.winner].club;
  p.appendChild(h('div', { class: 'panel result' }, h('h2', null, 'PENALTY ELEVEN – ENDE'), h('div', { class: 'big-score' }, h('span', null, m.teams[0].club.name), h('b', null, r.score[0] + ' : ' + r.score[1]), h('span', null, m.teams[1].club.name)),
    h('p', { class: 'center' }, '🏆 ' + win.name + (opts.me != null ? (r.winner === opts.me ? ' – DU GEWINNST!' : ' – leider verloren.') : ' gewinnt!')),
    h('div', { class: 'row' }, opts.onRematch ? h('button', { class: 'btn big primary', onclick: opts.onRematch }, opts.rematchLabel || '↻ REMATCH') : null, h('button', { class: 'btn big', onclick: opts.onExit || function () { G.stop(); S27.UI.mainMenu(); } }, opts.exitLabel || 'HAUPTMENÜ'))));
};
Pens.startMode = function (cfg, opts) {
  opts = opts || {}; cfg.tod = 'night'; cfg.weather = cfg.weather || 'clear'; cfg.penaltyOnly = true; cfg.rules = {}; cfg.knockout = false;
  if (!cfg.onEnd) cfg.onEnd = function () { S27.UI.mainMenu(); }; if (!cfg.onQuit) cfg.onQuit = opts.onExit || function () { S27.UI.mainMenu(); };
  G.start(cfg); var m = G.match(); if (!m) return;
  var po = Object.assign({ mode: 'solo', humans: [true, false] }, opts);
  po.onDone = function (r) { m.over = true; if (opts.onResult) opts.onResult(r); Pens.resultPanel(m, r, { me: opts.net ? (opts.local || 0) : 0, onRematch: opts.onRematch || function () { G.stop(); Pens.startMode(cfg, opts); }, rematchLabel: opts.rematchLabel, onExit: opts.onExit, exitLabel: opts.exitLabel }); };
  m.cutscene = Pens.cutscene(m, po);
};
})();
