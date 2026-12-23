/* STRIKER 27 - world.js : Three.js Welt (Renderer, Rasen, Stadien, Spielermodelle, Menü-Szene, Vorschauen) */
(function () {
'use strict';
var S27 = window.S27 = window.S27 || {};
var W = S27.World = {};
var T = window.THREE;
T.ColorManagement.enabled = true;
W.HL = 52.5; W.HW = 34; W.GOALW = 7.32; W.GOALH = 2.44;

function std(c, rough, metal, extra) { return new T.MeshStandardMaterial(Object.assign({ color: c, roughness: rough == null ? .7 : rough, metalness: metal || 0 }, extra || {})); }
function canvasTex(w, h, draw, enc) {
  var c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d'); draw(g, w, h);
  var t = new T.CanvasTexture(c); t.encoding = enc === false ? T.LinearEncoding : T.sRGBEncoding; t.anisotropy = 8; return t;
}
W.canvasTex = canvasTex; W.std = std;
W.contrast = function (hex) { var c = new T.Color(hex); var l = .3 * c.r + .59 * c.g + .11 * c.b; return l > .35 ? '#111111' : '#ffffff'; };
var geoCache = {};
function capsule(r, l) { var k = 'c' + r + '_' + l; return geoCache[k] || (geoCache[k] = new T.CapsuleGeometry(r, l, 4, 10)); }
function cyl(rt, rb, h, seg) { var k = 'y' + rt + '_' + rb + '_' + h; return geoCache[k] || (geoCache[k] = new T.CylinderGeometry(rt, rb, h, seg || 12)); }
function box(w, h, d) { var k = 'b' + w + '_' + h + '_' + d; return geoCache[k] || (geoCache[k] = new T.BoxGeometry(w, h, d)); }
function sph(r, ws, hs) { var k = 's' + r + '_' + ws; return geoCache[k] || (geoCache[k] = new T.SphereGeometry(r, ws || 16, hs || 12)); }
W.geo = { capsule: capsule, cyl: cyl, box: box, sph: sph };

/* ---------------- Renderer & Hauptschleife ---------------- */
W.active = null; W.onTick = null;
W.init = function (canvas) {
  var r = new T.WebGLRenderer({ canvas: canvas, antialias: true, powerPreference: 'high-performance' });
  r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap;
  r.toneMapping = T.ACESFilmicToneMapping; r.outputEncoding = T.sRGBEncoding;
  r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  W.renderer = r; W.canvas = canvas; W.resize();
  window.addEventListener('resize', W.resize);
};
W.resize = function () {
  if (!W.renderer) return;
  var p = W.canvas.parentElement, w = p.clientWidth || window.innerWidth, h = p.clientHeight || window.innerHeight;
  W.renderer.setSize(w, h, false);
  if (W.active && W.active.camera) { W.active.camera.aspect = w / h; W.active.camera.updateProjectionMatrix(); }
};
W.setActive = function (a) { W.active = a; W.resize(); };
var last = 0, time = 0, avgFrame = .016, qualityTimer = 0, pixelScale = 1, baseRatio = Math.min(window.devicePixelRatio || 1, 1.5);
W.setQualityRatio = function (ratio) { baseRatio = ratio; if (W.renderer) { W.renderer.setPixelRatio(baseRatio * pixelScale); W.resize(); } };
function adaptQuality(dt) {
  if (!W.renderer || dt <= 0) return;
  avgFrame += (dt - avgFrame) * .04; qualityTimer += dt;
  if (qualityTimer < 3) return; qualityTimer = 0;
  var next = pixelScale;
  if (avgFrame > .025) next = Math.max(.65, pixelScale - .12);
  else if (avgFrame < .017) next = Math.min(1, pixelScale + .06);
  if (next !== pixelScale) {
    pixelScale = next;
    W.renderer.setPixelRatio(baseRatio * pixelScale);
    W.resize();
  }
}
function frame(ts) {
  requestAnimationFrame(frame);
  var raw = last ? Math.max(0, (ts - last) / 1000) : 0; last = ts;
  var dt = Math.min(.05, raw); time += dt;
  adaptQuality(Math.min(raw, .15));
  if (W.onTick) W.onTick(dt, time);
  var a = W.active;
  if (a) { if (a.update) a.update(dt, time); W.renderer.render(a.scene, a.camera); }
}
W.start = function () { requestAnimationFrame(frame); };
W.project = function (v3) {
  var cam = W.active.camera, p = v3.clone().project(cam);
  return { x: (p.x * .5 + .5) * W.canvas.clientWidth, y: (-p.y * .5 + .5) * W.canvas.clientHeight, z: p.z };
};
W.disposeScene = function (scene) {
  scene.traverse(function (o) { if (o.geometry && !o.userData.keep) { var shared = false; for (var k in geoCache) if (geoCache[k] === o.geometry) shared = true; if (!shared) o.geometry.dispose(); } });
};

/* ---------------- Rasen ---------------- */
var pitchTex = null;
W.pitchTexture = function () {
  if (pitchTex) return pitchTex;
  pitchTex = canvasTex(2400, 1560, function (g, w, h) {
    var sx = w / 120, sz = h / 78;
    function X(x) { return (x + 60) * sx; } function Z(z) { return (z + 39) * sz; }
    var n = 16; for (var i = 0; i < n; i++) { g.fillStyle = i % 2 ? '#247b32' : '#32913b'; g.fillRect(i * w / n, 0, w / n + 1, h); }
    for (i = 0; i < 70000; i++) { g.fillStyle = Math.random() < .5 ? 'rgba(0,40,0,.07)' : 'rgba(150,255,120,.05)'; g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 3, 2 + Math.random() * 6); }
    g.strokeStyle = 'rgba(255,255,255,.94)'; g.lineWidth = 3.2; g.lineCap = 'round';
    function rect(x1, z1, x2, z2) { g.strokeRect(X(x1), Z(z1), (x2 - x1) * sx, (z2 - z1) * sz); }
    rect(-52.5, -34, 52.5, 34);
    g.beginPath(); g.moveTo(X(0), Z(-34)); g.lineTo(X(0), Z(34)); g.stroke();
    g.beginPath(); g.ellipse(X(0), Z(0), 9.15 * sx, 9.15 * sz, 0, 0, 7); g.stroke();
    g.fillStyle = '#fff'; [[0, 0], [-41.5, 0], [41.5, 0]].forEach(function (p) { g.beginPath(); g.ellipse(X(p[0]), Z(p[1]), .24 * sx, .24 * sz, 0, 0, 7); g.fill(); });
    rect(-52.5, -20.16, -36, 20.16); rect(36, -20.16, 52.5, 20.16);
    rect(-52.5, -9.16, -47, 9.16); rect(47, -9.16, 52.5, 9.16);
    var a = Math.acos(5.5 / 9.15);
    g.beginPath(); g.ellipse(X(-41.5), Z(0), 9.15 * sx, 9.15 * sz, 0, -a, a); g.stroke();
    g.beginPath(); g.ellipse(X(41.5), Z(0), 9.15 * sx, 9.15 * sz, 0, Math.PI - a, Math.PI + a); g.stroke();
    [[-52.5, -34, 0], [-52.5, 34, -Math.PI / 2], [52.5, -34, Math.PI / 2], [52.5, 34, Math.PI]].forEach(function (c) { g.beginPath(); g.ellipse(X(c[0]), Z(c[1]), sx, sz, 0, c[2], c[2] + Math.PI / 2); g.stroke(); });
  });
  pitchTex.anisotropy = 16;
  return pitchTex;
};
W.makePitch = function () {
  var m = new T.Mesh(new T.PlaneGeometry(120, 78), std('#ffffff', .93, 0, { map: W.pitchTexture() }));
  m.rotation.x = -Math.PI / 2; m.receiveShadow = true; m.userData.keep = true; return m;
};
W.makeGoal = function (side) {
  var g = new T.Group(), pm = std('#ffffff', .35, .3), r = .06, gw = W.GOALW / 2, gh = W.GOALH;
  [-gw, gw].forEach(function (z) { var p = new T.Mesh(cyl(r, r, gh, 10), pm); p.position.set(0, gh / 2, z); p.castShadow = true; g.add(p); });
  var bar = new T.Mesh(cyl(r, r, W.GOALW + .12, 10), pm); bar.rotation.x = Math.PI / 2; bar.position.y = gh; bar.castShadow = true; g.add(bar);
  [-gw, gw].forEach(function (z) { var b = new T.Mesh(cyl(.03, .03, 2.2, 6), pm); b.rotation.z = Math.PI / 2; b.position.set(1.1, gh, z); g.add(b); var f = new T.Mesh(cyl(.03, .03, 2.2, 6), pm); f.rotation.z = Math.PI / 2; f.position.set(1.1, .02, z); g.add(f); });
  function netMat(rx, ry) { var t = canvasTex(32, 32, function (c, w, h) { c.clearRect(0, 0, w, h); c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 2; c.strokeRect(0, 0, w, h); }); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx, ry); return new T.MeshBasicMaterial({ map: t, transparent: true, side: T.DoubleSide, depthWrite: false }); }
  var back = new T.Mesh(new T.PlaneGeometry(W.GOALW, gh), netMat(W.GOALW * 5, gh * 5)); back.rotation.y = Math.PI / 2; back.position.set(2.2, gh / 2, 0); g.add(back);
  var top = new T.Mesh(new T.PlaneGeometry(2.2, W.GOALW), netMat(11, W.GOALW * 5)); top.rotation.x = -Math.PI / 2; top.position.set(1.1, gh, 0); g.add(top);
  [-gw, gw].forEach(function (z) { var s = new T.Mesh(new T.PlaneGeometry(2.2, gh), netMat(11, gh * 5)); s.position.set(1.1, gh / 2, z); g.add(s); });
  g.position.x = side * W.HL; if (side < 0) g.rotation.y = Math.PI; return g;
};
var modelFaceGeo, modelFaceMat, modelBallGeo, modelBallMat, faceFailed = false, faceLoaded = false, faceHeads = [];
function modelGeometry(d, normals) {
  var g = new T.BufferGeometry();
  g.setIndex(d.i);
  g.setAttribute('position', new T.Float32BufferAttribute([].concat.apply([], d.p), 3));
  if (normals && d.n) g.setAttribute('normal', new T.Float32BufferAttribute([].concat.apply([], d.n), 3));
  if (d.uv) g.setAttribute('uv', new T.Float32BufferAttribute([].concat.apply([], d.uv), 2));
  if (!normals) g.computeVertexNormals();
  g.userData.keep = true; return g;
}
function addModelFace(head) {
  var d = window.S27Models && window.S27Models.face; if (!d || faceFailed) return;
  if (!modelFaceGeo) {
    modelFaceGeo = modelGeometry(d, true);
    var tex = new T.TextureLoader().load(d.texture, function () { faceLoaded=true; faceHeads.length=0; }, null, function () {
      faceFailed = true;
      faceHeads.forEach(function (entry) {
        entry.mesh.visible = false;
        entry.children.forEach(function (v) { v.node.visible = v.visible; });
      });
      faceHeads.length = 0;
    }); tex.encoding = T.sRGBEncoding;
    modelFaceMat = new T.MeshStandardMaterial({map:tex, roughness:.78, side:T.DoubleSide});
  }
  var children = head.children.map(function (c) { return { node: c, visible: c.visible }; });
  children.forEach(function (v) { v.node.visible = false; });
  var mesh = new T.Mesh(modelFaceGeo, modelFaceMat); mesh.castShadow = true; mesh.userData.keep = true; head.add(mesh); if (!faceLoaded && !faceFailed) faceHeads.push({mesh:mesh, children:children});
}
W.makeBall = function () {
  if (window.S27Models && window.S27Models.ball) {
    if (!modelBallGeo) {
      modelBallGeo = modelGeometry(window.S27Models.ball, false);
      var p = modelBallGeo.attributes.position, uv = [];
      for (var i=0;i<p.count;i++) {
        var x=p.getX(i), y=p.getY(i), z=p.getZ(i), r=Math.hypot(x,y,z)||1;
        uv.push(.5+Math.atan2(z,x)/(2*Math.PI), .5-Math.asin(Math.max(-1,Math.min(1,y/r)))/Math.PI);
      }
      modelBallGeo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      var tex=canvasTex(512,256,function(g,w,h) {
        g.fillStyle='#f4f2e9';g.fillRect(0,0,w,h);g.fillStyle='#18202a';
        for(var j=0;j<4;j++) for(var i=0;i<8;i++) {
          var x=(i+(j%2)*.5)*w/8,y=(j+.5)*h/4;
          g.beginPath();for(var k=0;k<5;k++){var a=k*Math.PI*2/5;g.lineTo(x+Math.cos(a)*13,y+Math.sin(a)*13);}g.closePath();g.fill();
        }
      });
      modelBallMat=std('#ffffff',.42,0,{map:tex});
    }
    var ball=new T.Mesh(modelBallGeo,modelBallMat);ball.castShadow=true;ball.userData.keep=true;return ball;
  }
  var tex = canvasTex(256, 128, function (g, w, h) {
    g.fillStyle = '#f6f6f6'; g.fillRect(0, 0, w, h); g.fillStyle = '#17171c';
    for (var j = 0; j < 3; j++) for (var i = 0; i < 6; i++) { var cx = (i + (j % 2) * .5) * w / 6 + 20, cy = (j + .5) * h / 3; g.beginPath(); for (var k = 0; k < 5; k++) { var an = k / 5 * Math.PI * 2 - Math.PI / 2; g.lineTo(cx + Math.cos(an) * 14, cy + Math.sin(an) * 14); } g.closePath(); g.fill(); }
  });
  var b = new T.Mesh(new T.SphereGeometry(.11, 20, 16), std('#ffffff', .45, 0, { map: tex })); b.castShadow = true; return b;
};

/* ---------------- Spielermodell ---------------- */
var numCache = {};
function numTex(n, color) { var k = n + color; if (numCache[k]) return numCache[k]; return numCache[k] = canvasTex(128, 128, function (g) { g.fillStyle = color; g.font = 'bold 104px Arial Black, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), 64, 70); }); }
function mix(a, b, t) { return new T.Color(a).lerp(new T.Color(b), t); }
var JN = ['torso', 'head', 'shL', 'elL', 'shR', 'elR', 'hipL', 'knL', 'hipR', 'knR'];
W.SNAP_LEN = 38;

W.makePlayer = function (o) {
  var sc = (o.h || 1.82) / 1.83;
  var group = new T.Group(), body = new T.Group(); body.position.y = .92; group.add(body);
  var skin = o.skin || '#d9a577', hc = o.hairColor || '#2b1d12';
  var mShirt = std(o.shirt || '#cc0000', .8), mShorts = std(o.shorts || '#ffffff', .8), mSock = std(o.socks || '#cc0000', .85);
  var mSkin = std(skin, .6), mHair = std(hc, .9), mShoe = std(o.shoe || '#111111', .45, .1);
  var mSleeve = o.gk ? mShirt : mShirt, mGlove = std(o.gk ? '#ffd60a' : skin, .7);
  function M(geo, mat, p, cast) { var m = new T.Mesh(geo, mat); if (p) m.position.set(p[0], p[1], p[2]); m.castShadow = !!cast; return m; }
  var pelvis = M(box(.36, .2, .23), mShorts, [0, -.03, 0], true); body.add(pelvis);
  var torso = new T.Group(); torso.position.y = .06; body.add(torso);
  var tm = M(capsule(.16, .34), mShirt, [0, .29, 0], true); tm.scale.set(1.3, 1, .78); torso.add(tm);
  var np = new T.Mesh(new T.PlaneGeometry(.27, .27), new T.MeshStandardMaterial({ map: numTex(o.number || 9, W.contrast(o.shirt || '#cc0000')), transparent: true, roughness: .9 }));
  np.position.set(0, .34, -.128); np.rotation.y = Math.PI; torso.add(np);
  var nf = new T.Mesh(new T.PlaneGeometry(.09, .09), new T.MeshStandardMaterial({ map: numTex(o.number || 9, W.contrast(o.shirt || '#cc0000')), transparent: true, roughness: .9 })); nf.position.set(.1, .42, .128); torso.add(nf);
  torso.add(M(cyl(.05, .06, .1, 10), mSkin, [0, .65, 0]));
  /* Kopf */
  var head = new T.Group(); head.position.set(0, .68, 0); torso.add(head);
  var hm = M(sph(.115, 24, 18), mSkin, [0, .13, 0], true); hm.scale.set(1, 1.12, 1.02); head.add(hm);
  [-1, 1].forEach(function (s) { head.add(M(sph(.027, 8, 6), mSkin, [s * .113, .125, -.005])); });
  head.add(M(new T.ConeGeometry(.017, .04, 6), mix(skin, '#000000', .1).getStyle ? std(mix(skin, '#000000', .12), .6) : mSkin, [0, .115, .118]));
  head.children[head.children.length - 1].rotation.x = Math.PI / 2 - .25;
  var eyeShape = o.eyes || 0, browS = o.brows || 0, expr = o.expr || 0;
  [-1, 1].forEach(function (s) {
    var ew = M(sph(.022, 10, 8), std('#ffffff', .4), [s * .042, .15, .098]);
    var es = [[1, 1], [1.15, .55], [1.3, 1.3], [1.1, .8]][eyeShape]; ew.scale.set(es[0], es[1], .55); if (eyeShape === 3) ew.rotation.z = -s * .28; head.add(ew);
    var pu = M(sph(.012, 8, 6), std('#1b130c', .3), [s * .042, .15, .113]); pu.scale.set(1, Math.min(1, es[1] + .2), .5); head.add(pu);
    var bh = [.007, .007, .015, .004][browS], ang = [0, .28, .08, .12][browS] + (expr === 3 ? .22 : 0) + (expr === 2 ? .08 : 0);
    var br = M(box(.05, bh, .012), mHair.clone(), [s * .045, .188 - (expr === 3 ? .004 : 0), .098]); br.rotation.z = s * ang; br.rotation.y = -s * .35; br.material.color.set(hc); head.add(br);
  });
  var mouthMat = std('#3a0a0c', .5);
  var mouth = M(sph(.03, 12, 8), mouthMat, [0, .068, .114]); mouth.scale.set(1.15, .14, .5); head.add(mouth);
  var teeth = M(box(.04, .01, .01), std('#ffffff', .4), [0, .078, .128]); teeth.visible = false; head.add(teeth);
  var smile = new T.Mesh(new T.TorusGeometry(.03, .004, 5, 12, Math.PI), std('#4a1a14', .6)); smile.position.set(0, .092, .12); smile.rotation.z = Math.PI; smile.scale.set(1, .5, .6); smile.userData.on = expr === 1; smile.visible = expr === 1; head.add(smile);
  /* Haare */
  function cap(r, th, tiltX, color, sy) { var c = new T.Mesh(new T.SphereGeometry(r, 20, 12, 0, Math.PI * 2, 0, th), color || mHair); c.position.set(0, .13, 0); c.scale.y = sy || 1.12; c.rotation.x = tiltX; c.castShadow = true; return c; }
  var hs = o.hair || 'short';
  if (hs === 'short') head.add(cap(.123, Math.PI * .52, -.42));
  else if (hs === 'undercut') { head.add(cap(.121, Math.PI * .5, -.4, std(mix(skin, hc, .55), .9))); var tuft = M(box(.13, .06, .17), mHair, [0, .262, -.01], true); tuft.rotation.x = -.15; head.add(tuft); }
  else if (hs === 'afro') { var af = M(sph(.165, 16, 12), mHair, [0, .2, -.06], true); head.add(af); }
  else if (hs === 'ponytail') { head.add(cap(.123, Math.PI * .5, -.45)); var pt = M(capsule(.028, .13), mHair, [0, .12, -.15], true); pt.rotation.x = -.5; head.add(pt); head.add(M(sph(.035, 8, 6), mHair, [0, .17, -.12])); }
  else if (hs === 'curls') {
    head.add(cap(.118, Math.PI * .48, -.45));
    var rr = DB_rand(o.number || 7);
    for (var i = 0; i < 26; i++) { var th = rr() * 1.15, ph = rr() * Math.PI * 2; if (Math.sin(th) * Math.cos(ph) > .85 && false) continue; var rad = .125; var px = rad * Math.sin(th) * Math.sin(ph), py = .13 + rad * 1.12 * Math.cos(th), pz = rad * Math.sin(th) * Math.cos(ph) - .02; if (pz > .06 && py < .22) continue; head.add(M(sph(.038, 6, 5), mHair, [px, py, pz])); }
  }
  /* Bart */
  var bd = o.beard || 'none';
  if (bd !== 'none') {
    var bm = bd === 'stubble' ? std(mix(skin, '#000000', .55), 1, 0, { transparent: true, opacity: .55 }) : mHair;
    var bc = new T.Mesh(new T.SphereGeometry(bd === 'full' ? .124 : .118, 20, 10, 0, Math.PI * 2, Math.PI * .6, Math.PI * .4), bm);
    bc.position.set(0, .13, bd === 'full' ? .004 : 0); bc.scale.set(1.01, 1.12, 1.03); head.add(bc);
    if (bd === 'full') { var mu = M(box(.07, .016, .012), mHair, [0, .092, .122]); head.add(mu); var ch = M(sph(.04, 8, 6), mHair, [0, .0, .075]); ch.scale.set(1.2, 1, .8); head.add(ch); }
  }
  /* Arme */
  function arm(s) {
    var sh = new T.Group(); sh.position.set(s * .235, .5, 0); torso.add(sh);
    sh.add(M(capsule(.052, .2), o.gk ? mShirt : mSkin, [0, -.16, 0], true));
    if (!o.gk) sh.add(M(cyl(.064, .06, .15, 10), mShirt, [0, -.07, 0], true));
    var el = new T.Group(); el.position.y = -.31; sh.add(el);
    el.add(M(capsule(.043, .17), o.gk ? mShirt : mSkin, [0, -.13, 0], true));
    var hand = new T.Group(); hand.position.y = -.28; el.add(hand);
    hand.add(M(sph(.05, 10, 8), mGlove, [0, -.03, 0]));
    var th = M(box(.018, .055, .018), mGlove, [s * -.035, -.01, .02]); th.rotation.z = s * .5; hand.add(th);
    var pk = M(box(.014, .05, .014), mGlove, [s * .035, -.045, .005]); hand.add(pk);
    return { sh: sh, el: el, hand: hand, thumb: th, pinky: pk };
  }
  var aL = arm(1), aR = arm(-1);
  /* Beine */
  function leg(s) {
    var hip = new T.Group(); hip.position.set(s * .1, -.05, 0); body.add(hip);
    hip.add(M(capsule(.072, .3), mSkin, [0, -.2, 0], true));
    hip.add(M(cyl(.094, .1, .27, 10), mShorts, [0, -.1, 0], true));
    var kn = new T.Group(); kn.position.y = -.43; hip.add(kn);
    kn.add(M(capsule(.052, .3), mSkin, [0, -.19, 0], true));
    kn.add(M(cyl(.062, .056, .36, 10), mSock, [0, -.19, 0], true));
    var boot = M(box(.095, .075, .27), mShoe, [0, -.375, .055], true); kn.add(boot);
    return { hip: hip, kn: kn };
  }
  var lL = leg(1), lR = leg(-1);
  group.scale.setScalar(sc); if (o.build) { group.scale.x *= o.build; group.scale.z *= o.build; }
  if (o.modelFace) addModelFace(head);
  var rig = { modelFace: !!o.modelFace, group: group, body: body, torso: torso, head: head, mouth: mouth, teeth: teeth, smile: smile, shL: aL.sh, elL: aL.el, shR: aR.sh, elR: aR.el, handL: aL, handR: aR, hipL: lL.hip, knL: lL.kn, hipR: lR.hip, knR: lR.kn, sc: sc, gk: !!o.gk, shirtMat: mShirt, shortsMat: mShorts, sockMat: mSock };
  rig.joints = JN.map(function (n) { return rig[n]; });
  W.resetPose(rig);
  return rig;
};
function DB_rand(seed) { return S27.DB.rng(seed * 7919); }

W.setKit = function (rig, k) { rig.shirtMat.color.set(k.shirt); rig.shortsMat.color.set(k.shorts); rig.sockMat.color.set(k.socks); };
W.setMouth = function (r, v) {
  if (r.modelFace) { r.mouthOpen = v; return; }
  r.mouthOpen = v; r.mouth.scale.y = .14 + v * 1.25; r.mouth.scale.x = 1.15 - Math.min(.3, v * .15);
  r.mouth.position.y = .068 - v * .014; r.teeth.visible = v > .5; r.teeth.position.y = .068 + v * .003 + .008; r.smile.visible = v < .2 && !!r.smile.userData.on;
};
W.resetPose = function (r) {
  r.joints.forEach(function (j) { j.rotation.set(0, 0, 0); });
  r.shL.rotation.z = .08; r.shR.rotation.z = -.08; r.elL.rotation.x = -.15; r.elR.rotation.x = -.15;
  r.body.position.set(0, .92, 0); r.body.rotation.set(0, 0, 0); r.group.rotation.x = 0; r.group.rotation.z = 0; r.group.position.y = 0;
  r.handL.thumb.rotation.z = .5; r.handR.thumb.rotation.z = -.5;
  W.setMouth(r, 0);
};
W.runPose = function (r, ph, amt, lean) {
  W.resetPose(r);
  var s = Math.sin(ph), s2 = Math.sin(ph + Math.PI);
  r.hipL.rotation.x = s * .95 * amt; r.hipR.rotation.x = s2 * .95 * amt;
  r.knL.rotation.x = Math.max(0, -Math.cos(ph)) * 1.5 * amt + .08;
  r.knR.rotation.x = Math.max(0, -Math.cos(ph + Math.PI)) * 1.5 * amt + .08;
  r.shL.rotation.x = s2 * .9 * amt; r.shR.rotation.x = s * .9 * amt;
  r.elL.rotation.x = -.35 - amt * .9; r.elR.rotation.x = -.35 - amt * .9;
  r.torso.rotation.x = (lean || 0) * amt * .35; r.torso.rotation.y = s * .12 * amt;
  r.body.position.y = .92 - amt * .03 + Math.abs(Math.cos(ph)) * .05 * amt;
};
W.snapshot = function (r, a, o) {
  var g = r.group, b = r.body; a[o] = g.position.x; a[o + 1] = g.position.y; a[o + 2] = g.position.z; a[o + 3] = g.rotation.y;
  a[o + 4] = b.position.y; a[o + 5] = b.rotation.x; a[o + 6] = b.rotation.z;
  var k = o + 7; for (var i = 0; i < 10; i++) { var j = r.joints[i].rotation; a[k++] = j.x; a[k++] = j.y; a[k++] = j.z; }
  a[k] = r.mouthOpen || 0;
};
W.applySnapshot = function (r, a, o) {
  var g = r.group, b = r.body; g.position.set(a[o], a[o + 1], a[o + 2]); g.rotation.y = a[o + 3];
  b.position.y = a[o + 4]; b.rotation.x = a[o + 5]; b.rotation.z = a[o + 6];
  var k = o + 7; for (var i = 0; i < 10; i++) { r.joints[i].rotation.set(a[k], a[k + 1], a[k + 2]); k += 3; }
  W.setMouth(r, a[k]);
};

/* ---------------- Himmel, Licht, Wetter ---------------- */
var TOD = {
  day: { top: '#3c8de0', hor: '#bfe3ff', sun: [40, 80, 30], sunI: 2.7, sunC: '#fff2dc', hemiI: 1.0, hemiS: '#cfe6ff', hemiG: '#4a7a3a', spot: 0, exp: 1.0, lamp: 0 },
  evening: { top: '#2d2a5e', hor: '#ff9a5a', sun: [85, 26, -30], sunI: 2.1, sunC: '#ff9d5c', hemiI: .6, hemiS: '#ff9f7a', hemiG: '#2a3a2a', spot: 1.0, exp: 1.05, lamp: .6 },
  night: { top: '#02040c', hor: '#0b1530', sun: [25, 90, 35], sunI: 1.2, sunC: '#e6eeff', hemiI: .38, hemiS: '#6f86c0', hemiG: '#1d2a1d', spot: 2.6, exp: 1.2, lamp: 1.6 }
};
function mixc(a, b, t) { return '#' + new T.Color(a).lerp(new T.Color(b), t).getHexString(); }
function skyTex(top, hor) { return canvasTex(8, 256, function (g, w, h) { var gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, top); gr.addColorStop(.5, hor); gr.addColorStop(1, hor); g.fillStyle = gr; g.fillRect(0, 0, w, h); }); }

function applyEnv(m) {
  var c = TOD[m.tod] || TOD.day, wx = m.weather, k = m.tod === 'night' ? .25 : 1;
  var sunI = c.sunI, hemiI = c.hemiI, top = c.top, hor = c.hor, fog = null;
  if (wx === 'cloud') { sunI *= .55; hemiI *= 1.15; top = mixc(top, '#7d8791', .6 * k); hor = mixc(hor, '#aeb6be', .6 * k); }
  if (wx === 'rain') { sunI *= .4; hemiI *= 1.1; top = mixc(top, '#4b535c', .75 * k); hor = mixc(hor, '#6c747c', .75 * k); fog = [70, 480, hor]; }
  if (wx === 'snow') { sunI *= .6; top = mixc(top, '#aab4be', .6 * k); hor = mixc(hor, '#dde3e8', .7 * k); fog = [50, 360, hor]; }
  if (wx === 'fog') { sunI *= .5; top = mixc(top, hor, .7); hor = mixc(hor, '#b5bcc2', .5 * k); fog = [14, 190, hor]; }
  m.sky.material.map = skyTex(top, hor); m.sky.material.needsUpdate = true;
  m.scene.fog = fog ? new T.Fog(fog[2], fog[0], fog[1]) : null;
  m.scene.background = new T.Color(hor);
  m.sun.intensity = sunI; m.sun.color.set(c.sunC); m.sun.position.set(c.sun[0], c.sun[1], c.sun[2]);
  m.hemi.intensity = hemiI; m.hemi.color.set(c.hemiS); m.hemi.groundColor.set(c.hemiG);
  m.spots.forEach(function (s) { s.intensity = c.spot * (wx === 'fog' ? 1.2 : 1); });
  m.lampMats.forEach(function (l) { l.emissiveIntensity = c.lamp * 2.2 + .05; });
  m.cones.forEach(function (cn) { cn.visible = c.spot > 0; cn.material.opacity = (m.tod === 'night' ? .055 : .03) * (wx === 'fog' || wx === 'rain' ? 2 : 1); });
  m.facadeMats.forEach(function (f) { f.emissiveIntensity = m.tod === 'night' ? 1.3 : m.tod === 'evening' ? .8 : .3; });
  m.pitch.material.roughness = wx === 'rain' ? .55 : .93;
  m.exposure = c.exp;
  if (m.rain) m.rain.visible = wx === 'rain'; if (m.snow) m.snow.visible = wx === 'snow';
}

/* ---------------- Tribünen ---------------- */
var matCache = {};
function mat(c, r, mt) { var k = c + r + mt; return matCache[k] || (matCache[k] = std(c, r == null ? .85 : r, mt || 0)); }
var dummy = new T.Object3D();
var crowdBody = new T.BoxGeometry(.4, .62, .3), crowdHead = new T.SphereGeometry(.11, 6, 5);
var SKINTONES = ['#f2cfb0', '#e0b08a', '#c68e66', '#8d5a3b', '#5a3a28'], HAIRS = ['#1a1209', '#3a2614', '#8a5a2a', '#c9a45a', '#555555'];
function pickFrom(a, r) { return a[Math.floor(r() * a.length)]; }

function stand(root, o) {
  var g = new T.Group(); g.position.set(o.x, 0, o.z); g.rotation.y = o.rot; root.g.add(g);
  var rd = o.rowD || .85, rh = o.rowH || .6, len = o.len, tiers = o.tiers || [{ rows: o.rows || 26 }];
  var z = 0, y = 0, rows = [], idx = 0, r = DBrng(o.seed || 5);
  var wall = mat(o.wall || '#3a3d44', .9);
  tiers.forEach(function (t, ti) {
    for (var i = 0; i < t.rows; i++) {
      y += rh; var b = new T.Mesh(new T.BoxGeometry(len, y, rd), mat(o.seat(idx, ti), .8)); b.position.set(0, y / 2, z + rd / 2); g.add(b);
      rows.push({ z: z + rd * .5, y: y }); z += rd; idx++;
    }
    if (t.gap) { z += t.gap; y += t.gapH || 1.3; var wb = new T.Mesh(new T.BoxGeometry(len, y, t.gap), wall); wb.position.set(0, y / 2, z - t.gap / 2); g.add(wb); }
  });
  var bw = new T.Mesh(new T.BoxGeometry(len, y + 7, .8), wall); bw.position.set(0, (y + 7) / 2, z + .4); g.add(bw);
  var sp = o.spacing || .62, per = Math.floor(len / sp), cnt = rows.length * per;
  var bodies = new T.InstancedMesh(crowdBody, std('#ffffff', .9), cnt), heads = new T.InstancedMesh(crowdHead, std('#ffffff', .8), cnt), k = 0, c1 = new T.Color();
  rows.forEach(function (rw, ri) {
    for (var j = 0; j < per; j++) {
      if (r() > (o.fill || .88)) continue;
      var x = -len / 2 + (j + .5) * sp + (ri % 2) * sp * .3;
      dummy.position.set(x, rw.y + .32, rw.z + .1); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, .9 + r() * .2, 1); dummy.updateMatrix(); bodies.setMatrixAt(k, dummy.matrix);
      c1.set(o.crowd(ri, r)); bodies.setColorAt(k, c1);
      dummy.position.y = rw.y + .72; dummy.scale.set(1, 1, 1); dummy.updateMatrix(); heads.setMatrixAt(k, dummy.matrix);
      c1.set(r() < .8 ? pickFrom(SKINTONES, r) : pickFrom(HAIRS, r)); heads.setColorAt(k, c1); k++;
    }
  });
  bodies.count = k; heads.count = k; bodies.instanceMatrix.needsUpdate = true; heads.instanceMatrix.needsUpdate = true;
  if (bodies.instanceColor) bodies.instanceColor.needsUpdate = true; if (heads.instanceColor) heads.instanceColor.needsUpdate = true;
  var cg = new T.Group(); cg.add(bodies); cg.add(heads); g.add(cg); root.crowd.push({ g: cg, ph: r() * 6 });
  if (o.roof) {
    var rf = o.roof, depth = rf.depth || Math.max(14, z * .55), ry = y + (rf.h || 4);
    var slab = new T.Mesh(new T.BoxGeometry(len + 2, rf.th || .7, depth), std(rf.color, rf.metal ? .3 : .6, rf.metal ? .75 : 0, rf.emissive ? { emissive: rf.emissive, emissiveIntensity: .25 } : {}));
    slab.position.set(0, ry, z - depth / 2 + 5); slab.rotation.x = -.05; g.add(slab);
    if (rf.edge) { var ed = new T.Mesh(new T.BoxGeometry(len + 2, .5, .5), std(rf.edge, .4, 0, { emissive: rf.edge, emissiveIntensity: .8 })); ed.position.set(0, ry, z - depth + 5); g.add(ed); }
    [-len / 2, len / 2].forEach(function (xx) { var cl = new T.Mesh(new T.BoxGeometry(1, ry, 1), mat(rf.col || '#555a62', .6, .3)); cl.position.set(xx, ry / 2, z + .2); g.add(cl); });
  }
  return { g: g, top: y, end: z };
}
function DBrng(s) { return S27.DB.rng(s); }
function pal(a) { return function (i, r) { return a[Math.floor(r() * a.length)]; }; }

function facade(root, o) {
  var N = o.n || 96, a = o.a || 98, b = o.b || 77, nn = 6, pts = [];
  for (var i = 0; i <= N; i++) { var t = i / N * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); pts.push([a * Math.sign(c) * Math.pow(Math.abs(c), 2 / nn), b * Math.sign(s) * Math.pow(Math.abs(s), 2 / nn)]); }
  for (i = 0; i < N; i++) {
    var p = pts[i], q = pts[i + 1], dx = q[0] - p[0], dz = q[1] - p[1], len = Math.sqrt(dx * dx + dz * dz);
    var w = new T.Mesh(new T.BoxGeometry(len * 1.02, o.h, .9), o.mat); w.position.set((p[0] + q[0]) / 2, o.h / 2, (p[1] + q[1]) / 2); w.rotation.y = Math.atan2(-dz, dx); root.g.add(w);
    if (o.top) { var tp = new T.Mesh(new T.BoxGeometry(len * 1.02, o.topH || .9, 1.3), o.top); tp.position.set(w.position.x, o.h + (o.topH || .9) / 2, w.position.z); tp.rotation.y = w.rotation.y; root.g.add(tp); }
    if (o.col && i % 2 === 0) { var cl = new T.Mesh(new T.BoxGeometry(1.4, o.h, 1.4), o.col); cl.position.set(w.position.x + Math.sin(w.rotation.y) * 0, o.h / 2, w.position.z); cl.position.x = w.position.x; cl.rotation.y = w.rotation.y; cl.translateZ(.6); root.g.add(cl); }
  }
}
var rhombus = null;
function rhombusTex() { return rhombus || (rhombus = canvasTex(256, 256, function (g, w, h) { g.fillStyle = '#222'; g.fillRect(0, 0, w, h); for (var j = -1; j < 5; j++) for (var i = -1; i < 5; i++) { var cx = i * 64 + (j % 2 ? 32 : 0), cy = j * 64; g.fillStyle = (i + j) % 3 === 0 ? '#ffffff' : '#e8e8e8'; g.beginPath(); g.moveTo(cx, cy - 30); g.lineTo(cx + 30, cy); g.lineTo(cx, cy + 30); g.lineTo(cx - 30, cy); g.closePath(); g.fill(); } })); }
var louvre = null;
function louvreTex() { return louvre || (louvre = canvasTex(128, 128, function (g, w, h) { g.fillStyle = '#c9d0d8'; g.fillRect(0, 0, w, h); for (var i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#aeb7c1' : '#e6ebf0'; g.fillRect(i * 8, 0, 4, h); } })); }

function mast(root, x, z, h, bands) {
  var g = new T.Group(); g.position.set(x, 0, z);
  var n = bands ? 10 : 1, sh = h / n;
  for (var i = 0; i < n; i++) { var seg = new T.Mesh(new T.BoxGeometry(2, sh, 2), bands ? mat(i % 2 ? '#fde100' : '#151515', .5, .2) : mat('#8a9099', .5, .5)); seg.position.y = sh * (i + .5); g.add(seg); }
  root.g.add(g);
  var lamp = new T.Group(); lamp.position.set(x, h, z); root.g.add(lamp);
  var lm = std('#222', .5, 0, { emissive: '#fff4d6', emissiveIntensity: 1 }); root.lampMats.push(lm);
  var bank = new T.Mesh(new T.BoxGeometry(9, 5, .8), lm); bank.position.copy(lamp.position); bank.lookAt(new T.Vector3(0, 0, 0)); root.g.add(bank);
  var frame = new T.Mesh(new T.BoxGeometry(9.6, 5.6, .6), mat('#333', .6, .4)); frame.position.copy(bank.position); frame.quaternion.copy(bank.quaternion); frame.translateZ(-.6); root.g.add(frame);
  return lamp.position.clone();
}

var BUILD = {};
function sideCfg(extra) { return Object.assign({ len: 174, rowD: .85, rowH: .6 }, extra); }
function ringStands(root, s, ga, gb) {
  stand(root, Object.assign({ x: 0, z: 42.5, rot: 0, seed: 1 }, sideCfg(s)));
  stand(root, Object.assign({ x: 0, z: -42.5, rot: Math.PI, seed: 2 }, sideCfg(s)));
  stand(root, Object.assign({ x: -63, z: 0, rot: -Math.PI / 2, len: 86, rowD: .8, rowH: .6, seed: 3 }, ga || s));
  stand(root, Object.assign({ x: 63, z: 0, rot: Math.PI / 2, len: 86, rowD: .8, rowH: .6, seed: 4 }, gb || s));
}
BUILD.dortmund = function (root) {
  var Y = '#fde100', K = '#151515';
  var side = { rows: 26, seat: function (i) { return i % 6 < 3 ? '#232323' : '#c9b500'; }, crowd: pal([Y, Y, Y, Y, K, '#ffffff', Y]), roof: { color: '#2a2d33', th: .8, h: 4, edge: Y, metal: true } };
  var wand = { rows: 42, rowD: .72, rowH: .63, seat: function (i) { return i % 4 < 2 ? '#d8bf00' : '#1c1c1c'; }, crowd: pal([Y, Y, Y, Y, Y, Y, Y, K]), fill: .98, spacing: .56, roof: { color: '#2a2d33', th: .8, h: 4, edge: Y, metal: true } };
  var east = { rows: 28, seat: function (i) { return i % 5 < 2 ? '#d8bf00' : '#262626'; }, crowd: pal([Y, Y, K, '#ffffff', Y]), roof: { color: '#2a2d33', th: .8, h: 4, edge: Y, metal: true } };
  ringStands(root, side, wand, east);
  facade(root, { h: 34, mat: std('#2f3238', .6, .4), top: mat(Y, .4, .2), col: mat('#151515', .5, .3) });
  [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(function (c) { root.lights.push(mast(root, c[0] * 88, c[1] * 69, 62, true)); });
};
BUILD.allianz = function (root, o) {
  var fc = o.facade || 'red', fcol = { red: '#ff1530', blue: '#1a5bff', white: '#ffffff' }[fc];
  var crowdc = { red: ['#e0102a', '#e0102a', '#ffffff', '#e0102a', '#222222'], blue: ['#2a6bff', '#ffffff', '#2a6bff', '#2a6bff', '#222222'], white: ['#ffffff', '#e0102a', '#ffffff', '#2a6bff', '#ffffff'] }[fc];
  var s = { rows: 28, rowH: .62, seat: function (i) { return i % 7 < 4 ? '#b8102a' : '#e8e8e8'; }, crowd: pal(crowdc), roof: { color: '#f2f5f8', th: .9, h: 3.5, emissive: '#bcd', edge: fcol } };
  ringStands(root, s);
  var fm = std('#ffffff', .35, .1, { map: rhombusTex(), emissive: fcol, emissiveMap: rhombusTex(), emissiveIntensity: 1 }); root.facadeMats.push(fm);
  facade(root, { h: 36, mat: fm, top: std('#f4f6f8', .4, .1, { emissive: '#ffffff', emissiveIntensity: .25 }), topH: 1.4 });
  [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(function (c) { root.lights.push(mast(root, c[0] * 88, c[1] * 69, 50, false)); });
};
BUILD.campnou = function (root) {
  var B = '#004d98', R = '#a50044', tiers = [{ rows: 9, gap: 3, gapH: 1.6 }, { rows: 9, gap: 3, gapH: 1.6 }, { rows: 11 }];
  var s = { tiers: tiers, rowH: .56, seat: function (i, t) { return ((i >> 2) + t) % 2 ? B : R; }, crowd: pal([B, R, B, R, '#f2c500', '#ffffff']), roof: { color: '#d9dde2', th: .5, h: 2.5, depth: 20 }, spacing: .6 };
  ringStands(root, s);
  facade(root, { h: 30, mat: std('#b9b2a8', .9), top: mat(R, .5), topH: 2.2, col: mat('#d8d3c8', .9), n: 120 });
  var bandM = std('#004d98', .6); var band = new T.Mesh(new T.BoxGeometry(2, 1, 2), bandM);
  [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(function (c) { root.lights.push(mast(root, c[0] * 88, c[1] * 69, 44, false)); });
};
BUILD.bernabeu = function (root) {
  var s = { rows: 30, rowH: .6, rowD: .8, seat: function (i) { return i % 6 < 3 ? '#e4e8ec' : '#9aa4ae'; }, crowd: pal(['#ffffff', '#ffffff', '#e8e8e8', '#ffffff', '#7a2cc7', '#222222']), roof: { color: '#cfd6dd', th: 1.1, h: 3.5, metal: true, edge: '#ffffff', depth: 30, col: '#aeb6bf' } };
  ringStands(root, s);
  var fm = std('#ffffff', .3, .7, { map: louvreTex(), emissive: '#8fb8ff', emissiveMap: louvreTex(), emissiveIntensity: .3 }); root.facadeMats.push(fm);
  facade(root, { h: 38, mat: fm, top: std('#ffffff', .3, 0, { emissive: '#ffffff', emissiveIntensity: 1.2 }), topH: .7 });
  [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(function (c) { root.lights.push(mast(root, c[0] * 88, c[1] * 69, 50, false)); });
};

function adTexture() {
  var t = canvasTex(1024, 64, function (g, w, h) {
    var items = [['STRIKER 27', '#0b0b0b', '#2cff05'], ['ULTRA BLUE', '#0b0b0b', '#00b4ff'], ['NEON ARENA', '#101010', '#2cff05'], ['PLAY HARD', '#0b0b0b', '#00b4ff']];
    items.forEach(function (it, i) { g.fillStyle = it[1]; g.fillRect(i * 256, 0, 256, h); g.fillStyle = it[2]; g.font = 'italic bold 38px Arial Black, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(it[0], i * 256 + 128, 34); g.fillRect(i * 256, 0, 4, h); });
  });
  t.wrapS = t.wrapT = T.RepeatWrapping; return t;
}

/* ---------------- Match-Szene ---------------- */
W.buildMatch = function (o) {
  if (W.match) { W.disposeScene(W.match.scene); }
  var scene = new T.Scene(), cam = new T.PerspectiveCamera(36, 16 / 9, .5, 1600);
  var m = { scene: scene, camera: cam, crowd: [], excite: 0, tod: o.tod || 'day', weather: o.weather || 'clear', lampMats: [], facadeMats: [], lights: [], spots: [], cones: [], g: new T.Group(), stadium: o.stadium || 'allianz' };
  scene.add(m.g);
  m.sky = new T.Mesh(new T.SphereGeometry(1000, 16, 12), new T.MeshBasicMaterial({ map: skyTex('#000', '#000'), side: T.BackSide, fog: false, depthWrite: false })); scene.add(m.sky);
  m.hemi = new T.HemisphereLight('#ffffff', '#444444', 1); scene.add(m.hemi);
  var sun = m.sun = new T.DirectionalLight('#ffffff', 2); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  var sc = sun.shadow.camera; sc.left = -72; sc.right = 72; sc.top = 52; sc.bottom = -52; sc.near = 1; sc.far = 260; sun.shadow.bias = -.0004; sun.shadow.normalBias = .03; scene.add(sun); scene.add(sun.target);
  var apron = new T.Mesh(new T.PlaneGeometry(1500, 1500), std('#2b2f36', .95)); apron.rotation.x = -Math.PI / 2; apron.position.y = -.08; scene.add(apron);
  var surround = new T.Mesh(new T.PlaneGeometry(150, 102), std('#0b6a12', .95)); surround.rotation.x = -Math.PI / 2; surround.position.y = -.03; surround.receiveShadow = true; scene.add(surround);
  m.pitch = W.makePitch(); scene.add(m.pitch);
  m.goals = [W.makeGoal(1), W.makeGoal(-1)]; m.goals.forEach(function (g) { scene.add(g); });
  [[-52.5, -34], [-52.5, 34], [52.5, -34], [52.5, 34]].forEach(function (c) {
    var pole = new T.Mesh(new T.CylinderGeometry(.02, .02, 1.6, 6), std('#ffffff', .5)); pole.position.set(c[0], .8, c[1]); scene.add(pole);
    var fl = new T.Mesh(new T.PlaneGeometry(.4, .3), new T.MeshBasicMaterial({ color: '#ffd60a', side: T.DoubleSide })); fl.position.set(c[0] + .2, 1.45, c[1]); scene.add(fl);
  });
  var at = adTexture();
  [[0, 39.6, 120, 0], [0, -39.6, 120, 0], [60.6, 0, 80, Math.PI / 2], [-60.6, 0, 80, Math.PI / 2]].forEach(function (b) {
    var t = at.clone(); t.needsUpdate = true; t.repeat.set(b[2] / 16, 1);
    var bm = new T.Mesh(new T.BoxGeometry(b[2], .9, .2), new T.MeshBasicMaterial({ map: t })); bm.position.set(b[0], .45, b[1]); bm.rotation.y = b[3]; scene.add(bm);
  });
  (BUILD[m.stadium] || BUILD.allianz)(m, o);
  var aim = new T.Vector3(0, 0, 0);
  m.lights.forEach(function (lp) {
    var sp = new T.SpotLight('#fff1d8', 1, 320, .55, .6, 1); sp.position.copy(lp); sp.target.position.set(lp.x * -.15, 0, lp.z * -.15); scene.add(sp); scene.add(sp.target); m.spots.push(sp);
    var H = 90, cone = new T.Mesh(new T.ConeGeometry(16, H, 24, 1, true), new T.MeshBasicMaterial({ color: '#fff3d0', transparent: true, opacity: .05, blending: T.AdditiveBlending, side: T.DoubleSide, depthWrite: false, fog: false }));
    cone.geometry.rotateX(-Math.PI / 2); var dir = sp.target.position.clone().sub(lp).normalize(); cone.position.copy(lp).addScaledVector(dir, H / 2); cone.lookAt(sp.target.position); scene.add(cone); m.cones.push(cone);
  });
  /* Regen & Schnee */
  var N = 3500, rp = new Float32Array(N * 6), i;
  for (i = 0; i < N; i++) { var x = (Math.random() - .5) * 120, y = Math.random() * 50, z = (Math.random() - .5) * 120; rp.set([x, y, z, x + .1, y - 1.3, z], i * 6); }
  var rg = new T.BufferGeometry(); rg.setAttribute('position', new T.BufferAttribute(rp, 3));
  m.rain = new T.LineSegments(rg, new T.LineBasicMaterial({ color: '#b8c8e0', transparent: true, opacity: .45, fog: false })); m.rain.frustumCulled = false; m.rain.visible = false; scene.add(m.rain);
  var sp2 = new Float32Array(3000 * 3); for (i = 0; i < 3000; i++) sp2.set([(Math.random() - .5) * 120, Math.random() * 40, (Math.random() - .5) * 120], i * 3);
  var sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(sp2, 3));
  m.snow = new T.Points(sg, new T.PointsMaterial({ color: '#ffffff', size: .22, transparent: true, opacity: .9, fog: false })); m.snow.frustumCulled = false; m.snow.visible = false; scene.add(m.snow);
  applyEnv(m);
  m.update = function (dt, t) {
    m.excite = Math.max(0, m.excite - dt * .22);
    var amp = .02 + m.excite * .22;
    m.crowd.forEach(function (c) { c.g.position.y = Math.abs(Math.sin(t * (4 + m.excite * 5) + c.ph)) * amp; });
    var cp = cam.position;
    if (m.rain.visible) { m.rain.position.set(cp.x, 0, cp.z); var a = rg.attributes.position.array; for (var k = 0; k < N; k++) { var d = 40 * dt; a[k * 6 + 1] -= d; a[k * 6 + 4] -= d; if (a[k * 6 + 4] < 0) { a[k * 6 + 1] += 50; a[k * 6 + 4] += 50; } } rg.attributes.position.needsUpdate = true; }
    if (m.snow.visible) { m.snow.position.set(cp.x, 0, cp.z); var b = sg.attributes.position.array; for (var q = 0; q < 3000; q++) { b[q * 3 + 1] -= 1.8 * dt; b[q * 3] += Math.sin(t + q) * .3 * dt; if (b[q * 3 + 1] < 0) b[q * 3 + 1] += 40; } sg.attributes.position.needsUpdate = true; }
    m.sun.target.position.set(0, 0, 0);
  };
  W.match = m; if (W.renderer) W.renderer.toneMappingExposure = m.exposure;
  return m;
};
W.setEnv = function (tod, weather) { var m = W.match; if (!m) return; m.tod = tod; m.weather = weather; applyEnv(m); if (W.renderer) W.renderer.toneMappingExposure = m.exposure; };

/* ---------------- Hauptmenü-Szene ---------------- */
function glowTex() { return canvasTex(64, 64, function (g, w, h) { var gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.3, 'rgba(255,255,255,.4)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }); }
W.buildMenu = function () {
  var scene = new T.Scene(), cam = new T.PerspectiveCamera(34, 16 / 9, .1, 600);
  scene.background = new T.Color('#03121a'); scene.fog = new T.Fog('#04202a', 25, 190);
  var root = { g: new T.Group(), crowd: [] }; scene.add(root.g);
  var pg = new T.Group(); pg.rotation.y = Math.PI / 2; pg.position.set(-31, 0, -44); var pitch = W.makePitch(); pitch.material = std('#ffffff', .85, 0, { map: W.pitchTexture(), color: '#8cffa0' }); pg.add(pitch);
  var goal = W.makeGoal(1); pg.add(goal); scene.add(pg);
  stand(root, { x: 9, z: -44, rot: Math.PI / 2, len: 140, rows: 22, rowH: .6, seat: function (i) { return i % 6 < 3 ? '#0c2a33' : '#123f4a'; }, crowd: pal(['#2cff05', '#00b4ff', '#ffffff', '#15222a', '#2cff05']), seed: 9 });
  stand(root, { x: -31, z: -116, rot: Math.PI, len: 120, rows: 24, rowH: .6, seat: function (i) { return i % 6 < 3 ? '#0c2a33' : '#123f4a'; }, crowd: pal(['#2cff05', '#00b4ff', '#ffffff', '#15222a']), seed: 10, roof: { color: '#20303a', th: .8, h: 4, metal: true, edge: '#00b4ff' } });
  var gt = glowTex();
  for (var i = 0; i < 14; i++) { var sp = new T.Sprite(new T.SpriteMaterial({ map: gt, color: i % 2 ? '#bfe6ff' : '#fff1c9', blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: .9 })); sp.scale.set(26, 26, 1); sp.position.set(-80 + i * 10, 38, -118); scene.add(sp); }
  var boards = new T.Mesh(new T.BoxGeometry(.3, .9, 105), new T.MeshBasicMaterial({ map: (function () { var t = adTexture(); t.repeat.set(105 / 16, 1); return t; })() })); boards.position.set(4.1, .45, -44); scene.add(boards);
  scene.add(new T.HemisphereLight('#6fb6c8', '#0a3a14', .75));
  var key = new T.DirectionalLight('#fff0dc', 2.4); key.position.set(-3, 5, 7); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
  var kc = key.shadow.camera; kc.left = -6; kc.right = 6; kc.top = 6; kc.bottom = -6; kc.near = 1; kc.far = 30; key.target.position.set(1.8, 1, 0); scene.add(key); scene.add(key.target);
  var rimG = new T.DirectionalLight('#2cff05', 3.2); rimG.position.set(-2, 3, -6); rimG.target.position.set(1.8, 1.5, 0); scene.add(rimG); scene.add(rimG.target);
  var rimB = new T.DirectionalLight('#00b4ff', 3.6); rimB.position.set(7, 2.5, -5); rimB.target.position.set(1.8, 1.5, 0); scene.add(rimB); scene.add(rimB.target);
  var rig = W.makePlayer({ shirt: '#0b1d4a', shorts: '#0b1d4a', socks: '#2cff05', skin: '#c99a72', hair: 'curls', hairColor: '#2b1d12', beard: 'full', eyes: 2, brows: 3, expr: 3, number: 10, shoe: '#2cff05', h: 2.25 });
  rig.group.position.set(1.95, 0, .2); rig.group.rotation.y = -Math.PI / 2 + .55; scene.add(rig.group);
  var pn = 320, pp = new Float32Array(pn * 3), pc = new Float32Array(pn * 3), cc = new T.Color();
  for (i = 0; i < pn; i++) { pp.set([(Math.random() - .3) * 14, Math.random() * 6, -Math.random() * 14 + 3], i * 3); cc.set(Math.random() < .5 ? '#2cff05' : '#00b4ff'); pc.set([cc.r, cc.g, cc.b], i * 3); }
  var pgm = new T.BufferGeometry(); pgm.setAttribute('position', new T.BufferAttribute(pp, 3)); pgm.setAttribute('color', new T.BufferAttribute(pc, 3));
  var pts = new T.Points(pgm, new T.PointsMaterial({ size: .06, vertexColors: true, transparent: true, opacity: .9, blending: T.AdditiveBlending, depthWrite: false })); pts.frustumCulled = false; scene.add(pts);
  var M = { scene: scene, camera: cam, rig: rig, crowd: root.crowd, exposure: 1.1 };
  M.update = function (dt, t) {
    cam.position.set(.55 + Math.sin(t * .25) * .22, 2.05 + Math.sin(t * .31) * .05, 4.1); cam.lookAt(.95, 1.85, 0);
    W.resetPose(rig);
    var sh = Math.sin(t * 8), open = 1.55 + Math.sin(t * 6.3) * .3;
    W.setMouth(rig, open);
    rig.head.rotation.x = -.36 + sh * .02; rig.head.rotation.y = .12; rig.torso.rotation.x = -.16 + Math.sin(t * 2) * .02; rig.torso.rotation.y = .1;
    rig.shL.rotation.x = -2.35 + sh * .06; rig.shR.rotation.x = -2.5 - sh * .06; rig.shL.rotation.z = .28; rig.shR.rotation.z = -.28;
    rig.elL.rotation.x = -1.0; rig.elR.rotation.x = -1.0;
    rig.hipL.rotation.x = -.15; rig.hipR.rotation.x = .1; rig.knL.rotation.x = .25; rig.knR.rotation.x = .2;
    rig.body.position.y = .92 - .06 + Math.abs(Math.sin(t * 4)) * .05;
    var a = pgm.attributes.position.array; for (var k = 0; k < pn; k++) { a[k * 3 + 1] += dt * (.2 + (k % 5) * .08); if (a[k * 3 + 1] > 6) a[k * 3 + 1] = 0; } pgm.attributes.position.needsUpdate = true;
    root.crowd.forEach(function (c) { c.g.position.y = Math.abs(Math.sin(t * 5 + c.ph)) * .06; });
  };
  W.menu = M; return M;
};

/* ---------------- Vorschau-Renderer (Kits, Charakter-Editor, Transfer) ---------------- */
W.createPreview = function (canvas, o) {
  o = o || {};
  var r = new T.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true });
  r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.toneMapping = T.ACESFilmicToneMapping; r.outputEncoding = T.sRGBEncoding; r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  var scene = new T.Scene(), cam = new T.PerspectiveCamera(o.fov || 28, 1, .1, 100);
  scene.add(new T.HemisphereLight('#bfe4ff', '#164a1c', .9));
  var key = new T.DirectionalLight('#fff2e0', 2.4); key.position.set(3, 5, 4); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); var kc = key.shadow.camera; kc.left = -4; kc.right = 4; kc.top = 4; kc.bottom = -4; scene.add(key);
  var g = new T.DirectionalLight('#2cff05', 2.4); g.position.set(-4, 2, -3); scene.add(g);
  var b = new T.DirectionalLight('#00b4ff', 2.6); b.position.set(4, 2, -4); scene.add(b);
  var rad = o.radius || 2.2;
  var gr = new T.Mesh(new T.CircleGeometry(rad, 48), std('#0b7d14', .9)); gr.rotation.x = -Math.PI / 2; gr.receiveShadow = true; scene.add(gr);
  var ring = new T.Mesh(new T.RingGeometry(rad - .05, rad, 64), new T.MeshBasicMaterial({ color: '#2cff05' })); ring.rotation.x = -Math.PI / 2; ring.position.y = .01; scene.add(ring);
  var pv = { scene: scene, camera: cam, renderer: r, yaw: o.yaw || 0, pitch: o.pitch || .12, dist: o.dist || 6, target: new T.Vector3(0, o.ty || 1, 0), players: [], running: true, auto: o.auto !== false, onTick: null };
  function size() { var w = canvas.clientWidth || 300, h = canvas.clientHeight || 300; r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  size(); pv.size = size;
  var drag = false, lx = 0;
  canvas.addEventListener('pointerdown', function (e) { drag = true; lx = e.clientX; pv.auto = false; try { canvas.setPointerCapture(e.pointerId); } catch (x) {} });
  canvas.addEventListener('pointermove', function (e) { if (drag) { pv.yaw -= (e.clientX - lx) * .012; lx = e.clientX; } });
  canvas.addEventListener('pointerup', function () { drag = false; });
  canvas.addEventListener('wheel', function (e) { pv.dist = Math.max(2.5, Math.min(12, pv.dist + e.deltaY * .004)); e.preventDefault(); }, { passive: false });
  pv.add = function (rig, x) { rig.group.position.x = x || 0; scene.add(rig.group); pv.players.push(rig); return rig; };
  pv.remove = function (rig) { scene.remove(rig.group); pv.players = pv.players.filter(function (p) { return p !== rig; }); };
  pv.clear = function () { pv.players.forEach(function (p) { scene.remove(p.group); }); pv.players = []; };
  var lt = 0, tt = 0;
  function loop(ts) {
    if (!pv.running) return; requestAnimationFrame(loop);
    var dt = Math.min(.05, (ts - lt) / 1000 || 0); lt = ts; tt += dt;
    if (canvas.clientWidth && Math.abs(canvas.clientWidth / canvas.clientHeight - cam.aspect) > .01) size();
    if (pv.auto) pv.yaw += dt * .5;
    if (pv.onTick) pv.onTick(dt, tt);
    cam.position.set(pv.target.x + Math.sin(pv.yaw) * pv.dist * Math.cos(pv.pitch), pv.target.y + Math.sin(pv.pitch) * pv.dist, pv.target.z + Math.cos(pv.yaw) * pv.dist * Math.cos(pv.pitch));
    cam.lookAt(pv.target); r.render(scene, cam);
  }
  requestAnimationFrame(loop);
  pv.dispose = function () { pv.running = false; try { r.dispose(); r.forceContextLoss(); } catch (e) {} };
  return pv;
};
function faceSeed(p) {
  if (Number.isFinite(p.seed)) return Math.abs(Math.floor(p.seed));
  var id = String(p.id || p.name || 'player'), h = 2166136261;
  for (var i=0;i<id.length;i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return h >>> 0;
}
W.appearance = function (p, kit, extra) {
  var f = S27.DB.faceOf(p);
  return Object.assign({ modelFace: (faceSeed(p) % 5 === 0), shirt: kit.shirt, shorts: kit.shorts, socks: kit.socks, skin: f.skin, hair: f.hair, hairColor: f.hairColor, beard: f.beard, eyes: f.eyes, brows: f.brows, expr: f.expr, number: p.num, shoe: p.shoe, h: p.h, build: p.build, gk: p.pos === 'GK' }, extra || {});
};
})();
