/* STRIKER 27 - cutscenes.js : 10 Torjubel, Intro, Einlauf, Wiederholungen (Slow-Motion), Transfer-Präsentation */
(function () {
'use strict';
var S27 = window.S27 = window.S27 || {};
var Cut = S27.Cut = {};
var W = function () { return S27.World; };
var T = window.THREE;
function ease(u) { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); }
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function arc(u) { return u > 0 && u < 1 ? Math.sin(Math.PI * u) : 0; }

/* gemeinsame Posen */
function spread(r, a, el) { r.shL.rotation.z = a; r.shR.rotation.z = -a; r.elL.rotation.x = -(el || .2); r.elR.rotation.x = -(el || .2); }
function crouchPose(r, c) { r.body.position.y = .92 - c * .24; r.hipL.rotation.x = -c * .75; r.hipR.rotation.x = -c * .75; r.knL.rotation.x = c * 1.4; r.knR.rotation.x = c * 1.4; r.torso.rotation.x = c * .3; }
function heartFx(r) {
  if (r.fxHeart) return r.fxHeart;
  var s = new T.Shape(); s.moveTo(0, -.5); s.bezierCurveTo(-1.1, .2, -.5, 1, 0, .45); s.bezierCurveTo(.5, 1, 1.1, .2, 0, -.5);
  var m = new T.Mesh(new T.ExtrudeGeometry(s, { depth: .3, bevelEnabled: false }), new T.MeshStandardMaterial({ color: '#ff2d7a', emissive: '#ff2d7a', emissiveIntensity: .6, roughness: .4 }));
  m.scale.set(.14, .14, .14); m.position.set(0, .5, .42); r.torso.add(m); r.fxHeart = m; return m;
}

Cut.CELEBS = [
  { id: 1, name: 'Siuuu – Sprungdrehung', dur: 4.4, update: function (p, t) {
    var r = p.rig, crouch = 0, y = 0, spin = 0;
    [.7, 2.6].forEach(function (t0) {
      var u = (t - t0) / .85;
      if (t > t0 - .4 && t < t0) crouch = Math.max(crouch, ease((t - t0 + .4) / .4));
      if (u >= 0 && u <= 1) { y = Math.max(y, Math.sin(Math.PI * u) * 1.05); spin = u * Math.PI * 2; }
      else if (u > 1 && u < 1.4) crouch = Math.max(crouch, 1 - (u - 1) / .4);
    });
    crouchPose(r, crouch); p.yOff = y; p.face = spin;
    var air = y > 0.02;
    var open = (t > 1.5 && t < 2.5) || t > 3.5 ? 1 : 0;
    if (air) { spread(r, 1.0, .3); r.hipL.rotation.x = -.5; r.knL.rotation.x = .9; r.knR.rotation.x = 1.0; }
    else if (t > 1.5 && t < 2.3 || t > 3.5) { spread(r, 1.45, .1); r.torso.rotation.x = -.2; r.head.rotation.x = -.3; }
    else { r.shL.rotation.x = -.3; r.shR.rotation.x = -.3; }
    S27.World.setMouth(r, open ? 1.5 : air ? 1.2 : .2);
  } },
  { id: 2, name: 'Knierutscher', dur: 4, update: function (p, t, dt) {
    var r = p.rig, v = Math.max(0, 6.5 * (1 - t / 1.3));
    var d = (p.slideDir == null ? 0 : p.slideDir); p.x += Math.sin(d) * v * dt; p.z += Math.cos(d) * v * dt; p.face = d;
    var e = ease(t / .25);
    r.body.position.y = .92 - e * .4; r.torso.rotation.x = -.35 * e; r.head.rotation.x = -.35 * e;
    r.hipL.rotation.x = -1.25 * e; r.knL.rotation.x = 1.3 * e; r.hipR.rotation.x = .45 * e; r.knR.rotation.x = 2.1 * e;
    var pump = t > 1.3 ? Math.sin((t - 1.3) * 9) * .35 : 0;
    r.shL.rotation.z = 1.2; r.shR.rotation.z = -1.2; r.elL.rotation.x = -1.4 + pump; r.elR.rotation.x = -1.4 - pump;
    S27.World.setMouth(r, 1.5);
  } },
  { id: 3, name: 'Flugzeug', dur: 4.2, update: function (p, t, dt, ctx) {
    var r = p.rig, ph = t * 10;
    S27.World.runPose(r, ph, .75, 1);
    p.face += 1.9 * dt; var sp = 4.6; p.x += Math.sin(p.face) * sp * dt; p.z += Math.cos(p.face) * sp * dt;
    r.shL.rotation.set(0, 0, 1.5); r.shR.rotation.set(0, 0, -1.5); r.elL.rotation.x = -.05; r.elR.rotation.x = -.05;
    r.body.rotation.z = -.35 + Math.sin(t * 3) * .08; r.torso.rotation.x = .45; r.head.rotation.x = -.35;
    S27.World.setMouth(r, 1.1);
  } },
  { id: 4, name: 'Herz-Zeichen', dur: 4, update: function (p, t) {
    var r = p.rig, b = Math.abs(Math.sin(t * 3.2)) * .05;
    r.body.position.y = .92 - .04 + b; p.face = Math.sin(t * 1.2) * .25;
    r.shL.rotation.set(-1.05, 0, -.45); r.shR.rotation.set(-1.05, 0, .45); r.elL.rotation.x = -1.9; r.elR.rotation.x = -1.9;
    r.handL.hand.rotation.z = .9; r.handR.hand.rotation.z = -.9;
    r.head.rotation.z = Math.sin(t * 2) * .12; r.head.rotation.x = .08;
    S27.World.setMouth(r, .25);
    var h = heartFx(r); h.visible = true; var s = .14 + Math.sin(t * 6) * .012; h.scale.set(s, s, s); h.position.set(0, .56, .4); h.rotation.y = Math.sin(t * 2) * .4;
  } },
  { id: 5, name: 'Salto', dur: 4.2, update: function (p, t) {
    var r = p.rig, crouch = 0, y = 0, rot = 0;
    [.5, 2.3].forEach(function (t0) {
      var u = (t - t0) / .9;
      if (t > t0 - .35 && t < t0) crouch = Math.max(crouch, ease((t - t0 + .35) / .35));
      if (u >= 0 && u <= 1) { y = Math.max(y, Math.sin(Math.PI * u) * 1.5); rot = -u * Math.PI * 2; var tuck = Math.sin(Math.PI * u); crouch = Math.max(crouch, tuck * 1.1); r.shL.rotation.x = -2.0 * tuck; r.shR.rotation.x = -2.0 * tuck; }
    });
    crouchPose(r, crouch); p.yOff = y; r.body.rotation.x = rot;
    if (y < .02 && t > 1.3 && t < 2.3 || t > 3.3) { spread(r, 2.6, .2); r.head.rotation.x = -.3; S27.World.setMouth(r, 1.4); }
    else S27.World.setMouth(r, .6);
  } },
  { id: 6, name: 'Telefon (Call me)', dur: 4.2, update: function (p, t) {
    var r = p.rig;
    r.body.rotation.z = Math.sin(t * 3) * .07; r.body.position.y = .92 - .05 + Math.abs(Math.sin(t * 3)) * .025; p.face = Math.sin(t * 1.4) * .3;
    r.shR.rotation.set(-.5, 0, -.65); r.elR.rotation.x = -2.35 + Math.sin(t * 9) * .12;
    r.handR.hand.rotation.set(0, 0, .3);
    r.handR.thumb.rotation.z = -1.2; r.handR.pinky.rotation.z = 1.0; r.handR.pinky.position.set(-.035, -.06, .0);
    r.shL.rotation.set(-.2, 0, .7); r.elL.rotation.x = -1.7;
    r.head.rotation.z = -.15; r.head.rotation.x = -.06;
    r.hipL.rotation.z = .1; r.hipR.rotation.z = -.1;
    S27.World.setMouth(r, .15);
  } },
  { id: 7, name: 'Faust & Schrei', dur: 4, update: function (p, t) {
    var r = p.rig, pump = Math.sin(t * 7), j = Math.abs(Math.sin(t * 3.5)) * .45;
    p.yOff = j; crouchPose(r, .25 + (1 - j) * .1); p.face = 0;
    r.shR.rotation.set(-2.9 + pump * .15, 0, -.2); r.elR.rotation.x = -.25;
    r.shL.rotation.set(-1.0, 0, .6); r.elL.rotation.x = -2.1 + pump * .1;
    r.torso.rotation.x = -.3; r.head.rotation.x = -.4;
    S27.World.setMouth(r, 1.9);
  } },
  { id: 8, name: 'Salzstreuer', dur: 4.2, update: function (p, t) {
    var r = p.rig, sp = Math.sin(t * 15) * .18;
    p.face = .35; r.torso.rotation.x = .12; r.torso.rotation.y = -.3;
    r.shR.rotation.set(-1.9, 0, -.25); r.elR.rotation.x = 1.25 + sp;
    r.handR.hand.rotation.x = sp * 2;
    r.shL.rotation.set(-.6, 0, -.25); r.elL.rotation.x = -1.6;
    r.head.rotation.x = .3; r.head.rotation.y = .3;
    r.hipL.rotation.x = -.1; r.knL.rotation.x = .2;
    S27.World.setMouth(r, .1);
  } },
  { id: 9, name: 'Meditation', dur: 4.4, update: function (p, t) {
    var r = p.rig, f = ease(t / .7);
    p.face = 0; p.yOff = 0;
    r.body.position.y = .92 - f * .66 + Math.sin(t * 1.6) * .012;
    r.hipL.rotation.set(-1.45 * f, 0, .55 * f); r.hipR.rotation.set(-1.45 * f, 0, -.55 * f);
    r.knL.rotation.x = 2.45 * f; r.knR.rotation.x = 2.45 * f;
    r.shL.rotation.set(-.55 * f, 0, .5 * f); r.shR.rotation.set(-.55 * f, 0, -.5 * f); r.elL.rotation.x = -.35; r.elR.rotation.x = -.35;
    r.torso.rotation.x = .05; r.head.rotation.x = .2 * f;
    S27.World.setMouth(r, 0);
  } },
  { id: 10, name: 'Team-Gruppenumarmung', dur: 4.4, group: true, update: function (p, t) {
    var r = p.rig, b = Math.abs(Math.sin(t * 5)) * .06;
    p.face = 0; r.body.position.y = .92 - .08 + b;
    r.shL.rotation.set(-1.35, 0, .65); r.shR.rotation.set(-1.35, 0, -.65); r.elL.rotation.x = -.5 - Math.sin(t * 5) * .1; r.elR.rotation.x = -.5 - Math.sin(t * 5) * .1;
    r.torso.rotation.x = .1; S27.World.setMouth(r, 1.0);
  } }
];
Cut.celebName = function (id) { return Cut.CELEBS[(id || 1) - 1].name; };

/* Hilfs-Posen für Mitspieler / Gegner nach einem Tor */
Cut.huddle = function (p, t) {
  var r = p.rig, b = Math.abs(Math.sin(t * 5 + p.idx)) * .08;
  r.body.position.y = .92 - .06 + b; p.yOff = b * 2;
  r.shL.rotation.set(-1.1, 0, .9); r.shR.rotation.set(-1.1, 0, -.9); r.elL.rotation.x = -.4; r.elR.rotation.x = -.4;
  r.hipL.rotation.x = -.2; r.knL.rotation.x = .35; r.torso.rotation.x = .12; S27.World.setMouth(r, 1.0);
};
Cut.cheer = function (p, t) {
  var r = p.rig, pump = Math.sin(t * 8 + p.idx);
  r.body.position.y = .92 - .05; r.shR.rotation.set(-2.7 + pump * .2, 0, -.25); r.shL.rotation.set(-2.5 - pump * .2, 0, .25); r.elL.rotation.x = -.6; r.elR.rotation.x = -.6;
  r.head.rotation.x = -.2; S27.World.setMouth(r, 1.2);
};
Cut.dejected = function (p, t) {
  var r = p.rig; r.head.rotation.x = .45; r.torso.rotation.x = .2; r.body.position.y = .92 - .04;
  r.shL.rotation.set(-.4, 0, .65); r.shR.rotation.set(-.4, 0, -.65); r.elL.rotation.x = -1.7; r.elR.rotation.x = -1.7; S27.World.setMouth(r, 0);
};

/* Führt den Jubel eines Spielers aus (aus Gameplay oder Vorschau) */
Cut.celebrate = function (p, dt, ctx) {
  var r = p.rig; if (!p.celeb) return;
  var c = Cut.CELEBS[p.celeb.id - 1]; p.celeb.t += dt;
  S27.World.resetPose(r); p.yOff = 0; r.handR.pinky.position.set(.035 * -1, -.045, .005);
  if (r.fxHeart) r.fxHeart.visible = false;
  c.update(p, p.celeb.t, dt, ctx || {});
  p.x = clamp(p.x, -51, 51); p.z = clamp(p.z, -33, 33);
  r.group.position.set(p.x, p.yOff, p.z); r.group.rotation.y = p.face;
};
/* Vorschau (Charakter-Editor / Menü): spielt Jubel in Schleife ab */
Cut.previewCeleb = function (rig, id) {
  var p = { rig: rig, x: 0, z: 0, face: 0, yOff: 0, idx: 0, slideDir: 0, celeb: { id: id, t: 0 } };
  return function (dt) {
    var c = Cut.CELEBS[id - 1];
    if (p.celeb.t > c.dur + .6) { p.celeb.t = 0; p.x = 0; p.z = c.id === 2 ? -1.8 : 0; p.face = 0; p.slideDir = 0; }
    Cut.celebrate(p, dt, { preview: true });
    if (c.id === 10) { }
  };
};

/* ---------------- Wiederholungen ---------------- */
var R = Cut.Replay = {}, CAP = 540, NP = 22, SL = 38, FL = NP * SL + 3;
R.init = function () { R.buf = new Float32Array(CAP * FL); R.ts = new Float64Array(CAP); R.n = 0; R.head = 0; R.clock = 0; R.active = false; };
R.record = function (m, dt) {
  if (!R.buf) R.init();
  R.clock += dt; var o = R.head * FL, W_ = S27.World;
  for (var i = 0; i < NP; i++) W_.snapshot(m.players[i].rig, R.buf, o + i * SL);
  var bp = m.ball.pos; R.buf[o + NP * SL] = bp.x; R.buf[o + NP * SL + 1] = bp.y; R.buf[o + NP * SL + 2] = bp.z;
  R.ts[R.head] = R.clock; R.head = (R.head + 1) % CAP; R.n = Math.min(R.n + 1, CAP);
};
R.clear = function () { R.n = 0; };
R.begin = function (m, secs, opts) {
  opts = opts || {};
  if (!R.buf || R.n < 20) return false;
  var last = (R.head - 1 + CAP) % CAP, lastT = R.ts[last], frames = [];
  for (var k = 0; k < R.n; k++) { var idx = (R.head - R.n + k + CAP) % CAP; if (R.ts[idx] >= lastT - secs) frames.push(idx); }
  if (frames.length < 10) return false;
  R.frames = frames; R.ptr = 0; R.t0 = R.ts[frames[0]]; R.t1 = lastT; R.t = R.t0; R.speed = opts.speed || .5; R.goalDir = opts.goalDir || 0; R.kind = opts.kind || 'goal'; R.active = true;
  return true;
};
R.step = function (m, dt) {
  var f = R.frames; R.t += dt * R.speed;
  while (R.ptr < f.length - 1 && R.ts[f[R.ptr + 1]] <= R.t) R.ptr++;
  var o = f[R.ptr] * FL, W_ = S27.World;
  for (var i = 0; i < NP; i++) W_.applySnapshot(m.players[i].rig, R.buf, o + i * SL);
  var bx = R.buf[o + NP * SL], by = R.buf[o + NP * SL + 1], bz = R.buf[o + NP * SL + 2];
  m.ball.mesh.position.set(bx, by, bz);
  var u = (R.t - R.t0) / Math.max(.01, R.t1 - R.t0), cam = m.camOverride || (m.camOverride = { pos: new T.Vector3(), look: new T.Vector3(), fov: 36 });
  var tt = R.t * .9;
  if (u < .4) { cam.pos.set(bx * .85, 10, bz + 26); cam.fov = 34; }
  else if (u < .78) {
    if (R.goalDir) cam.pos.set(R.goalDir * 66, 4.5, clamp(bz * .5, -12, 12) + 6);
    else cam.pos.set(bx + 7, 2.4, bz + 13);
    cam.fov = 38;
  } else { cam.pos.set(bx + Math.sin(tt) * 10, 4.5, bz + Math.cos(tt) * 10); cam.fov = 40; }
  cam.look.set(bx, .8, bz);
  return u >= 1 || R.ptr >= f.length - 1 && R.t > R.t1 + .3;
};
R.end = function (m) { R.active = false; m.camOverride = null; };

/* ---------------- Intro: Kamera am Ball, Schuss in den Winkel ---------------- */
Cut.intro = function (m) {
  var ball = m.ball, ents = m.players, dir = m.teams[0].dir, gx = dir * 52.5;
  var shooter = null, gk = null;
  ents.forEach(function (p) { if (p.team === 0 && (!shooter || p.slotPos[0] > shooter.slotPos[0] || (p.slotPos[0] === shooter.slotPos[0] && p.data.ovr > shooter.data.ovr))) shooter = p; if (p.team === 1 && p.data.pos === 'GK') gk = p; });
  if (!gk) gk = ents.filter(function (p) { return p.team === 1; })[0];
  ents.forEach(function (p) { p.rig.group.visible = (p === shooter || p === gk); });
  var bx = dir * 27, bz = -5, sx = bx - dir * 10, tz = 3.0, ty = 2.2, T0 = 1.75, D = .85, t = 0, fired = false, netted = false, vel = new T.Vector3();
  var cam = m.camOverride = { pos: new T.Vector3(), look: new T.Vector3(), fov: 28, snap: true };
  var ctl = { t: 0, done: false, skippable: true };
  S27.Audio && S27.Audio.say('intro');
  ctl.update = function (dt) {
    t += dt; ctl.t = t; var W_ = S27.World;
    /* Schütze */
    var lim = 1.55, u = clamp(t / lim, 0, 1), px = sx + (bx - dir * .62 - sx) * u, pz = (bz + .55) + (1 - u) * 0.0;
    shooter.x = px; shooter.z = pz; shooter.face = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    var r = shooter.rig;
    if (t < lim) { W_.runPose(r, t * 12, .85, 1); }
    else { W_.runPose(r, 0, .1, 0); var k = clamp((t - lim) / .25, 0, 1), k2 = clamp((t - lim - .25) / .3, 0, 1);
      r.hipR.rotation.x = .9 - 2.5 * ease(k) + .6 * k2; r.knR.rotation.x = 1.4 - 1.3 * ease(k); r.hipL.rotation.x = -.1; r.torso.rotation.x = .25; r.shL.rotation.z = 1; r.shR.rotation.z = -.6; }
    r.group.position.set(shooter.x, 0, shooter.z); r.group.rotation.y = shooter.face;
    /* Ball */
    if (t < T0) { ball.pos.set(bx, .11, bz); }
    else if (t < T0 + D) {
      if (!fired) { fired = true; S27.Audio.sfx('shot'); }
      var q = (t - T0) / D;
      ball.pos.set(bx + (gx - bx) * q, .11 + (ty - .11) * q + 2.4 * Math.sin(Math.PI * q) * (1 - q * .3), bz + (tz - bz) * q + Math.sin(Math.PI * q) * -1.6);
      vel.set(dir * 6, 0, 1);
    } else {
      if (!netted) { netted = true; S27.Audio.sfx('net'); S27.Audio.roar(1); S27.Audio.say('goal', { p: shooter.data.name, t: m.teams[0].club.name, s: '' }); m.world.excite = 1; }
      vel.y -= 9.8 * dt; ball.pos.addScaledVector(vel, dt); vel.x *= .94; vel.z *= .94;
      if (ball.pos.y < .11) { ball.pos.y = .11; vel.y = Math.abs(vel.y) * .35; }
      if (Math.abs(ball.pos.x) > 54.5) { ball.pos.x = Math.sign(ball.pos.x) * 54.5; vel.x = 0; }
    }
    ball.mesh.position.copy(ball.pos); ball.mesh.rotation.x += dt * 14; ball.mesh.rotation.z += dt * 5;
    /* Torwart */
    var g = gk.rig; W_.resetPose(g);
    var gz0 = 0, gxp = gx - dir * .8; var dv = clamp((t - T0 - .3) / .55, 0, 1), e = ease(dv);
    gk.x = gxp; gk.z = tz * .86 * e; gk.face = dir > 0 ? -Math.PI / 2 : Math.PI / 2;
    g.shL.rotation.set(-1.0 * (1 - e), 0, .5 + e * 2.3); g.shR.rotation.set(-1.0 * (1 - e), 0, -.5 + e * 2.3);
    g.shL.rotation.x = -2.7 * e - .6 * (1 - e); g.shR.rotation.x = -2.7 * e - .6 * (1 - e); g.shL.rotation.z = .3; g.shR.rotation.z = -.3;
    g.body.position.y = .92 - .15 * (1 - e) * (t < T0 + .3 ? 1 : 0);
    g.group.position.set(gk.x, 1.25 * Math.sin(Math.PI * e * .85), gk.z); g.group.rotation.y = gk.face; g.group.rotation.z = dir * -1.25 * e * (tz > 0 ? 1 : -1);
    /* Kamera */
    if (t < T0 - .1) { cam.pos.set(bx - dir * 1.0 + (t * .04), .26, bz + .95); cam.look.set(bx, .14, bz); cam.fov = 30 - t * 2; }
    else if (t < T0 + .35) { cam.pos.set(ball.pos.x - dir * 2.3, .55 + (t - T0) * 1.5, ball.pos.z + 1.7); cam.look.copy(ball.pos); cam.fov = 38; }
    else if (t < T0 + D + .35) { cam.pos.set(gx - dir * 12, 1.7, -3.3 * Math.sign(tz)); cam.look.set(gx - dir * 1, 1.6, tz * .5); cam.fov = 42; }
    else { var a = (t - T0 - D - .35) * .6; cam.pos.set(gx - dir * (9 + a * 3), 2.2 + a, 6 * Math.sin(a)); cam.look.set(gx, 1.2, 0); cam.fov = 40; }
    cam.snap = t < T0 + .4 && t > 0.05 ? true : cam.snap;
    return t > T0 + D + 2.0;
  };
  ctl.end = function () {
    ents.forEach(function (p) { p.rig.group.visible = true; p.rig.group.rotation.z = 0; p.yOff = 0; S27.World.resetPose(p.rig); });
    m.camOverride = null;
  };
  return ctl;
};

/* ---------------- Einlauf ---------------- */
Cut.walkin = function (m) {
  var ents = m.players, W_ = S27.World, t = 0, tun = { x: -6, z: -38 };
  var cam = m.camOverride = { pos: new T.Vector3(0, 6, 34), look: new T.Vector3(0, 1.4, 0), fov: 34, snap: true };
  var order = [[], []]; ents.forEach(function (p) { order[p.team].push(p); });
  order.forEach(function (arr, ti) { arr.sort(function (a, b) { return (a.data.pos === 'GK' ? -1 : 0) - (b.data.pos === 'GK' ? -1 : 0) || a.slotPos[2] - b.slotPos[2]; }); });
  order.forEach(function (arr, ti) { arr.forEach(function (p, i) { p.wi = { sx: tun.x + (ti ? 1.5 : -1.5), sz: tun.z - i * 1.6, tx: (ti ? 2.4 : -2.4) + (ti ? 1 : -1) * i * 2.0, tz: 0, delay: i * .12 + ti * .02, started: false }; p.rig.group.visible = false; }); });
  S27.Audio.roar(.9); S27.Audio.sfx('whistle');
  var ctl = { t: 0, skippable: true };
  ctl.update = function (dt) {
    t += dt; var done = true;
    ents.forEach(function (p) {
      var w = p.wi, r = p.rig, u = clamp((t - w.delay) / 5.0, 0, 1);
      if (t < w.delay) return; r.group.visible = true;
      var ee = ease(u); var x = w.sx + (w.tx - w.sx) * ee, z = w.sz + (w.tz - w.sz) * ee;
      var moving = u < .98; if (moving) done = false;
      p.x = x; p.z = z;
      if (moving) { var dx = w.tx - w.sx, dz = w.tz - w.sz; p.face = Math.atan2(dx, dz); W_.runPose(r, t * 7 + p.idx, .45, .5); } else { p.face = 0; W_.runPose(r, 0, 0, 0); r.shL.rotation.z = .1; r.shR.rotation.z = -.1; if (p.idx % 3 === 0) { r.shR.rotation.x = -.4 * Math.abs(Math.sin(t * 2)); r.shR.rotation.z = -.9; } }
      r.group.position.set(x, 0, z); r.group.rotation.y = p.face;
    });
    var k = clamp(t / 7, 0, 1);
    cam.pos.set(Math.sin(t * .15) * 6, 5 - k * 2.3, 36 - k * 16); cam.look.set(0, 1.2, -2);
    return t > 7.2 || (t > 1 && done && t > 6);
  };
  ctl.end = function () { ents.forEach(function (p) { p.rig.group.visible = true; W_.resetPose(p.rig); }); m.camOverride = null; };
  return ctl;
};

/* ---------------- Transfer-Präsentation ---------------- */
Cut.transferShowcase = function (o, onEnd) {
  var DB = S27.DB, W_ = S27.World, ov = document.createElement('div'); ov.className = 'transfer-overlay';
  var club = o.club, kit = DB.kitColors(club, 'home');
  ov.innerHTML = '<canvas class="tr-canvas"></canvas><div class="tr-text"><div class="tr-tag">OFFIZIELL</div><div class="tr-name">' + o.player.name + '</div><div class="tr-club">wechselt zu <b>' + club.name + '</b></div><div class="tr-fee">' + (o.fee > 0 ? 'Ablöse: ' + DB.fmtMoney(o.fee) : o.loan ? 'Leihe' : 'Ablösefrei') + ' · OVR ' + o.player.ovr + ' · ' + o.player.pos + '</div></div><div class="tr-skip">Klick oder V zum Überspringen</div>';
  document.body.appendChild(ov);
  var cv = ov.querySelector('canvas'), pv = W_.createPreview(cv, { dist: 4.2, ty: 1.0, fov: 30, auto: true, pitch: .1 });
  var rig = W_.makeAppearance ? null : null;
  rig = W_.makePlayer(W_.appearance(o.player, kit)); pv.add(rig, 0);
  var run = Cut.previewCeleb(rig, o.player.cheer || 1), tt = 0, finished = false;
  pv.onTick = function (dt) { tt += dt; if (tt < 2) { W_.resetPose(rig); rig.shL.rotation.set(-.5, 0, .6); rig.shR.rotation.set(-.5, 0, -.6); rig.elL.rotation.x = -1.2; rig.elR.rotation.x = -1.2; W_.setMouth(rig, .3); rig.group.rotation.y = pv.yaw; } else { run(dt); } };
  S27.Audio.sfx('ok'); S27.Audio.roar(.5);
  function fin() { if (finished) return; finished = true; document.removeEventListener('keydown', kd); pv.dispose(); ov.remove(); if (onEnd) onEnd(); }
  function kd(e) { if (e.key === 'v' || e.key === 'V' || e.key === 'Escape') fin(); }
  document.addEventListener('keydown', kd); ov.addEventListener('click', fin); setTimeout(fin, 9000);
};
})();
