/* STRIKER 27 - ui-hub.js : Hauptmenü (3D-Live-Hintergrund), Teamauswahl, Pre-Match-Hub, Einstellungen, Start */
(function () {
'use strict';
var S27 = window.S27 = window.S27 || {};
var UI = S27.UI = {};
var h = S27.h, DB = S27.DB, W = S27.World, Au = S27.Audio, C = S27.Career, G = S27.Game;
function $(id) { return document.getElementById(id); }

/* ---------- Einstellungen ---------- */
S27.settings = { difficulty: 5, halfMin: 4, zoom: 1 };
try { var ss = JSON.parse(localStorage.getItem('striker27_settings') || 'null'); if (ss) for (var k in ss) S27.settings[k] = ss[k]; } catch (e) {}
UI.saveSettings = function () { try { localStorage.setItem('striker27_settings', JSON.stringify(S27.settings)); } catch (e) {} };

/* ---------- Grundbausteine ---------- */
UI.onLeave = null;
UI.screen = function (node) {
  if (UI.onLeave) { try { UI.onLeave(); } catch (e) {} UI.onLeave = null; }
  var r = $('ui'); r.innerHTML = ''; r.style.display = node ? 'block' : 'none'; if (node) r.appendChild(node);
};
UI.modal = function (title, body, buttons, wide) {
  var layer = $('modal-layer'), box = h('div', { class: 'modal-bg' }), api = {};
  api.close = function () { box.remove(); };
  var foot = h('div', { class: 'modal-foot' }, (buttons || []).map(function (b) {
    return h('button', { class: 'btn ' + (b.primary ? 'primary' : '') + (b.danger ? ' danger' : ''), onclick: function () { Au.sfx('click'); if (!b.keep) api.close(); if (b.fn) b.fn(); } }, b.t);
  }));
  box.appendChild(h('div', { class: 'panel modal' + (wide ? ' wide' : '') }, h('h2', null, title), h('div', { class: 'modal-body' }, body), foot));
  layer.appendChild(box); return api;
};
UI.notify = function (t) { var n = h('div', { class: 'notify' }, t); $('notify').appendChild(n); setTimeout(function () { n.classList.add('out'); }, 2600); setTimeout(function () { n.remove(); }, 3200); };
UI.loading = function (on, text) { var l = $('loader'); l.querySelector('.ld-text').textContent = text || 'Lade…'; l.classList.toggle('show', !!on); l.classList.remove('boot'); };
function facadeFor(club) { var c = new THREE.Color(club.kits.home.shirt); if (c.r > c.g * 1.3 && c.r > c.b * 1.3) return 'red'; if (c.b > c.r * 1.3 && c.b > c.g) return 'blue'; return 'white'; }

/* ---------- 3D-Hintergründe ---------- */
var hubSig = null;
UI.bg = function (kind) {
  if (kind === 'menu') { hubSig = null; W.setActive(W.menu || W.buildMenu()); W.renderer.toneMappingExposure = 1.1; Au.setCrowd(.2); }
};
function hubBg(cfg) {
  var sig = cfg.stadium + facadeFor(cfg.home.club);
  if (hubSig !== sig || !W.match) { W.buildMatch({ stadium: cfg.stadium, tod: cfg.tod, weather: cfg.weather, facade: facadeFor(cfg.home.club) }); hubSig = sig; }
  var m = W.match; W.setEnv(cfg.tod, cfg.weather);
  W.setActive({ scene: m.scene, camera: m.camera, update: function (dt, t) { var a = t * .09, R = 74; m.camera.position.set(Math.sin(a) * R, 26 + Math.sin(t * .2) * 3, Math.cos(a) * R); m.camera.lookAt(0, 6, 0); m.camera.fov = 44; m.camera.updateProjectionMatrix(); m.update(dt, t); } });
  W.renderer.toneMappingExposure = m.exposure;
}

/* ---------- Hauptmenü ---------- */
UI.mainMenu = function () {
  C.exit(); G.stop(true); UI.bg('menu');
  var open = null, list = h('div', { class: 'menu-list' });
  function item(label, sub, fn, subs) {
    var subRow = h('div', { class: 'menu-sub' });
    var el = h('div', { class: 'menu-item-wrap' }, h('button', { class: 'menu-item', onclick: function () { Au.init(); Au.startCrowd(); Au.sfx('click'); if (subs) { var was = el.classList.contains('open'); Array.prototype.forEach.call(list.children, function (x) { x.classList.remove('open'); }); if (!was) el.classList.add('open'); } else fn(); } }, h('span', { class: 'mi-label' }, label), h('small', null, sub)), subRow);
    if (subs) subs.forEach(function (s) { subRow.appendChild(h('button', { class: 'menu-subbtn', onclick: function () { Au.sfx('click'); s[1](); } }, s[0])); });
    list.appendChild(el);
  }
  var last = null; try { var lk = localStorage.getItem('striker27_last'); if (lk) { var mm = JSON.parse(localStorage.getItem(lk + '_meta') || 'null'); if (mm) last = mm; } } catch (e) {}
  item('EINFACHES SPIEL', 'Schnelles Spiel', UI.quickGame);
  item('KARRIERE FORTSETZEN', last ? last.club + ' · Saison ' + last.season : 'Letzten Spielstand laden', function () { if (!C.continueLast()) return UI.notify('Kein Spielstand vorhanden.'); C.hubScreen('overview'); });
  item('MANAGER-KARRIERE', 'Neu / Laden', null, [['NEUE KARRIERE', function () { C.newManagerFlow(UI.mainMenu); }], ['LADEN', function () { C.loadScreen('manager', UI.mainMenu); }]]);
  item('SPIELER-KARRIERE', 'Neu / Laden', null, [['NEUER SPIELER', function () { C.newPlayerFlow(UI.mainMenu); }], ['LADEN', function () { C.loadScreen('player', UI.mainMenu); }]]);
  item('TURNIERE & POKALE', 'Champions League · Nationale Pokale', function () { C.tournamentMenu(UI.mainMenu); });
  item('EINSTELLUNGEN', 'Schwierigkeit · Audio · Steuerung', UI.settingsScreen);
  var root = h('div', { class: 'screen menu-screen' }, h('div', { class: 'menu-left' }, h('div', { class: 'menu-brand' }, h('img', { class: 'menu-logo', src: 'assets/logo.png', alt: 'STRIKER 27' }), h('div', { class: 'menu-title' }, h('b', null, 'STRIKER'), h('em', null, '27'))), list),
    h('div', { class: 'menu-foot' }, 'PC-Fußballsimulation · 3D · 5 Ligen · Champions League · ', h('kbd', null, 'ESC'), ' im Spiel = Pause'),
    h('button', { class: 'fs-btn', onclick: function () { var s = $('stage'); if (document.fullscreenElement) document.exitFullscreen(); else if (s.requestFullscreen) s.requestFullscreen(); } }, '⛶ Vollbild'));
  UI.screen(root);
};

UI.settingsScreen = function () {
  var st = S27.settings;
  function chips(items, cur, fn) { return h('div', { class: 'chips' }, items.map(function (it) { return h('button', { class: 'chip' + (it[0] === cur ? ' on' : ''), onclick: function () { Au.sfx('click'); fn(it[0]); UI.settingsScreen(); } }, it[1]); })); }
  var root = h('div', { class: 'screen center-screen' }, h('div', { class: 'panel wide' }, h('h2', null, 'EINSTELLUNGEN'),
    h('div', { class: 'cols2' }, h('div', null, h('h3', null, 'Schwierigkeitsgrad (1–10)'), chips(DB.DIFFICULTY.map(function (d) { return [d.level, d.level + ' · ' + d.name]; }), st.difficulty, function (v) { st.difficulty = v; UI.saveSettings(); }),
      h('h3', null, 'Halbzeitlänge (echte Minuten)'), chips([2, 3, 4, 5, 6, 8, 10].map(function (x) { return [x, x + ' Min']; }), st.halfMin, function (v) { st.halfMin = v; UI.saveSettings(); }),
      h('h3', null, 'Kamera-Zoom'), h('input', { type: 'range', min: .6, max: 1.4, step: .05, value: st.zoom, oninput: function (e) { st.zoom = +e.target.value; UI.saveSettings(); } }),
      h('h3', null, 'Audio'), S27.audioPanel()),
      h('div', null, h('h3', null, 'Steuerung'), S27.controlsTable())),
    h('button', { class: 'btn ghost', onclick: UI.mainMenu }, '← Zurück')));
  UI.screen(root);
};

/* ---------- Teamauswahl ---------- */
UI.teamSelect = function (o, onPick, onBack) {
  var lg = o.league || 'BL', sel = null, root = h('div', { class: 'screen select-screen' });
  function render() {
    root.innerHTML = '';
    var clubs = DB.clubsOf(lg).filter(function (c) { return (!o.exclude || c.id !== o.exclude) && (!o.filter || o.filter(c)); });
    if (o.filter && o.league == null && !DB.clubsOf(lg).length) clubs = [];
    var tabs = h('div', { class: 'tabs lg-tabs' }, DB.LEAGUE_ORDER.filter(function (l) { return !o.league || l === o.league; }).map(function (l) { return h('button', { class: 'tab' + (l === lg ? ' on' : ''), onclick: function () { Au.sfx('click'); lg = l; sel = null; render(); } }, DB.LEAGUES[l].name); }));
    var grid = h('div', { class: 'club-grid' }, clubs.map(function (c) {
      return h('button', { class: 'club-card' + (sel === c ? ' on' : ''), onclick: function () { Au.sfx('click'); sel = c; render(); }, ondblclick: function () { onPick(c.id); } }, C.badge(c, true), h('div', { class: 'cc-name' }, c.name), h('div', { class: 'cc-meta' }, C.ovrTag(c.ovr), h('small', null, DB.STADIUMS.filter(function (s) { return s.id === c.stadium; })[0].name)));
    }));
    var det = h('div', { class: 'club-detail panel' });
    if (sel) {
      var sqd = (DB.world.squads[sel.id] || []).slice().sort(function (a, b) { return b.ovr - a.ovr; }).slice(0, 6);
      det.appendChild(h('h3', null, sel.name)); det.appendChild(h('div', { class: 'kits' }, ['home', 'away', 'third'].map(function (k) { var kc = sel.kits[k]; return h('div', { class: 'kit-sw' }, h('i', { style: 'background:' + kc.shirt }), h('i', { style: 'background:' + kc.shorts }), h('small', null, { home: 'Heim', away: 'Auswärts', third: 'Ausweich' }[k])); })));
      det.appendChild(h('div', { class: 'muted' }, 'Stärke ' + sel.ovr + ' · ' + DB.LEAGUES[sel.league].name));
      det.appendChild(h('h4', null, 'Stars')); sqd.forEach(function (p) { det.appendChild(h('div', { class: 'prow static' }, h('span', { class: 'pp' }, p.pos), h('span', { class: 'pname' }, p.name), h('span', { class: 'po' }, p.ovr))); });
      det.appendChild(h('button', { class: 'btn primary big', onclick: function () { Au.sfx('ok'); onPick(sel.id); } }, 'AUSWÄHLEN ▶'));
    } else det.appendChild(h('div', { class: 'muted' }, 'Wähle einen Verein (Doppelklick = direkt bestätigen).'));
    root.appendChild(h('div', { class: 'select-head' }, h('h2', null, o.title || 'Team wählen'), h('button', { class: 'btn ghost', onclick: function () { onBack ? onBack() : UI.mainMenu(); } }, '← Zurück')));
    root.appendChild(tabs); root.appendChild(h('div', { class: 'select-body' }, grid, det));
  }
  render(); UI.screen(root);
};

/* ---------- Schnelles Spiel ---------- */
UI.quickGame = function () {
  UI.teamSelect({ title: 'EINFACHES SPIEL – Dein Team' }, function (hid) {
    UI.teamSelect({ title: 'EINFACHES SPIEL – Gegner', exclude: hid }, function (aid) {
      var hc = DB.club(hid), ac = DB.club(aid), st = S27.settings;
      DB.autoLineup(DB.squad(hid), '4-3-3'); DB.autoLineup(DB.squad(aid), '4-3-3');
      var cfg = { home: { club: hc, squad: DB.squad(hid), formation: '4-3-3', mentality: 2, kit: 'home' }, away: { club: ac, squad: DB.squad(aid), formation: '4-3-3', mentality: 2, kit: 'away' }, stadium: DB.stadiumFor(hc), tod: 'evening', weather: 'clear', difficulty: st.difficulty, halfMin: st.halfMin, zoom: st.zoom, userIsHome: true, title: 'Freundschaftsspiel' };
      UI.prematch(cfg, function (final) {
        final.onEnd = function () { UI.mainMenu(); }; final.onQuit = function () { UI.mainMenu(); };
        G.start(final);
      }, { back: UI.mainMenu });
    }, UI.quickGame);
  }, UI.mainMenu);
};

/* ---------- Pre-Match-Hub ---------- */
UI.prematch = function (cfg, startFn, opts) {
  opts = opts || {};
  var tab = 'tactic', edit = 0, pv = null, root = h('div', { class: 'screen hub-screen' }), panel = h('div', { class: 'hub-panel' });
  var st = S27.settings; cfg.difficulty = st.difficulty; cfg.halfMin = st.halfMin; cfg.zoom = st.zoom;
  hubBg(cfg); Au.setCrowd(.25);
  var NAV = [['audio', 'AUDIO'], ['stadium', 'STADIEN'], ['tactic', 'TAKTIK'], ['kits', 'TRIKOTS'], ['settings', 'EINSTELLUNGEN']];
  function disposePv() { if (pv) { pv.dispose(); pv = null; } }
  UI.onLeave = disposePv;
  function chips(items, cur, fn) { return h('div', { class: 'chips' }, items.map(function (it) { return h('button', { class: 'chip' + (it[0] === cur ? ' on' : ''), onclick: function () { Au.sfx('click'); fn(it[0]); } }, it[1]); })); }
  function userSide() { return cfg.userIsHome === false ? 1 : 0; }

  function tTactic() {
    var sides = [cfg.home, cfg.away], us = userSide();
    var head = h('div', { class: 'row' }, h('h3', null, 'TAKTIK & AUFSTELLUNG'), cfg.lockTactics ? null : chips([[0, sides[0].club.name], [1, sides[1].club.name]], edit, function (v) { if (opts.career && v !== us) return UI.notify('Die Aufstellung des Gegners legt die KI fest.'); edit = v; render(); }));
    if (cfg.lockTactics) return h('div', null, head, h('div', { class: 'msg' }, 'In der Spieler-Karriere stellt dein Trainer auf. Du steuerst im Match nur deinen eigenen Spieler (#' + (S27.Career.state && S27.Career.myPlayer(S27.Career.state) ? S27.Career.myPlayer(S27.Career.state).num : '') + ').'), S27.teamPanel(Object.assign({}, sides[us], { }), { allowReserve: false, maxSubs: 0, subsUsed: function () { return 99; } }));
    var side = sides[edit]; if (opts.career && edit !== us) edit = us, side = sides[us];
    return h('div', null, head, S27.teamPanel(side, { allowReserve: true, onChange: function () { if (opts.career && opts.career.type === 'manager') { opts.career.formation = side.formation; opts.career.mentality = side.mentality; } } }));
  }
  function tStadium() {
    var cards = h('div', { class: 'stad-grid' }, DB.STADIUMS.map(function (s) { return h('button', { class: 'stad-card' + (cfg.stadium === s.id ? ' on' : ''), style: '--c:' + s.accent, onclick: function () { Au.sfx('click'); cfg.stadium = s.id; hubBg(cfg); render(); } }, h('b', null, s.name), h('small', null, s.city + ' · ' + s.cap.toLocaleString('de-DE') + ' Plätze'), h('span', null, s.desc)); }));
    return h('div', null, h('h3', null, 'STADION (live im 3D-Hintergrund)'), cards, h('h3', null, 'Tageszeit'), chips(DB.TIMES.map(function (t) { return [t.id, t.name]; }), cfg.tod, function (v) { cfg.tod = v; hubBg(cfg); render(); }), h('h3', null, 'Wetter'), chips(DB.WEATHERS.map(function (t) { return [t.id, t.name]; }), cfg.weather, function (v) { cfg.weather = v; hubBg(cfg); render(); }));
  }
  function tKits() {
    var cv = h('canvas', { class: 'preview-canvas wide' });
    function kitRow(side, label) {
      var st2 = ['home', 'away', 'third'], nm = { home: 'Heim', away: 'Auswärts', third: 'Ausweich' };
      return h('div', { class: 'kit-row' }, h('h4', null, label + ': ' + side.club.name), h('div', { class: 'chips' }, st2.map(function (k) { var kc = side.club.kits[k]; return h('button', { class: 'chip kitchip' + (side.kit === k ? ' on' : ''), onclick: function () { Au.sfx('click'); side.kit = k; render(); } }, h('i', { style: 'background:' + kc.shirt }), h('i', { style: 'background:' + kc.shorts }), nm[k]); })));
    }
    var node = h('div', { class: 'kits-tab' }, h('div', null, h('h3', null, 'TRIKOTS'), kitRow(cfg.home, 'Heim-Team'), kitRow(cfg.away, 'Gast-Team'), h('div', { class: 'muted' }, 'Bei zu ähnlichen Farben wechselt die Engine automatisch auf ein anderes Trikot des Gegners.')), cv);
    setTimeout(function () {
      disposePv(); pv = W.createPreview(cv, { dist: 5.2, ty: 1.0, fov: 28, radius: 3 });
      [cfg.home, cfg.away].forEach(function (sd, i) { var p = sd.squad.slice(0, 11).filter(function (x) { return x.pos === 'ST'; })[0] || sd.squad[10]; var r = W.makePlayer(W.appearance(p, DB.kitColors(sd.club, sd.kit))); pv.add(r, i ? 1 : -1); r.group.rotation.y = 0; });
      pv.onTick = function (dt, t) { pv.players.forEach(function (r, i) { W.resetPose(r); r.group.rotation.y = pv.yaw * 0 + (i ? -.3 : .3); r.torso.rotation.y = Math.sin(t) * .1; }); };
      pv.auto = false; pv.yaw = 0;
    }, 30);
    return node;
  }
  function tSettings() {
    return h('div', { class: 'cols2' }, h('div', null, h('h3', null, 'Schwierigkeitsgrad'), chips(DB.DIFFICULTY.map(function (d) { return [d.level, d.level + ' · ' + d.name]; }), cfg.difficulty, function (v) { cfg.difficulty = v; st.difficulty = v; UI.saveSettings(); render(); }),
      h('h3', null, 'Halbzeitlänge'), chips([2, 3, 4, 5, 6, 8, 10].map(function (x) { return [x, x + ' Min']; }), cfg.halfMin, function (v) { cfg.halfMin = v; st.halfMin = v; UI.saveSettings(); render(); }),
      h('h3', null, 'Kamera-Zoom'), h('input', { type: 'range', min: .6, max: 1.4, step: .05, value: cfg.zoom, oninput: function (e) { cfg.zoom = +e.target.value; st.zoom = cfg.zoom; UI.saveSettings(); } })),
      h('div', null, h('h3', null, 'Steuerungs-Hilfe'), S27.controlsTable()));
  }
  function render() {
    disposePv(); root.innerHTML = '';
    var nav = h('div', { class: 'hub-nav' }, NAV.map(function (n) { return h('button', { class: 'hub-tab' + (n[0] === tab ? ' on' : '') + (n[0] === 'tactic' ? ' mid' : ''), onclick: function () { Au.sfx('click'); tab = n[0]; render(); } }, n[1]); }));
    var content = tab === 'audio' ? h('div', null, h('h3', null, 'AUDIO & KOMMENTATOR'), S27.audioPanel()) : tab === 'stadium' ? tStadium() : tab === 'tactic' ? tTactic() : tab === 'kits' ? tKits() : tSettings();
    var kit = function (sd) { return h('span', { class: 'vs-chip' }, C.badge(sd.club), sd.club.name); };
    root.appendChild(h('div', { class: 'hub-top' }, nav, h('div', { class: 'hub-title' }, kit(cfg.home), h('b', null, ' VS '), kit(cfg.away), h('small', null, cfg.title || ''))));
    root.appendChild(h('div', { class: 'hub-panel panel' }, content));
    root.appendChild(h('div', { class: 'hub-bottom' }, h('button', { class: 'btn ghost', onclick: function () { disposePv(); opts.back ? opts.back() : UI.mainMenu(); } }, '← Zurück'), h('button', { class: 'btn primary huge', onclick: start }, 'SPIEL STARTEN ▶')));
  }
  function start() {
    Au.init(); Au.sfx('ok'); disposePv(); UI.onLeave = null; UI.loading(true, 'Stadion wird geladen…');
    setTimeout(function () { UI.screen(null); hubSig = null; try { startFn(cfg); } catch (e) { console.error(e); UI.notify('Fehler beim Start: ' + e.message); UI.mainMenu(); } setTimeout(function () { UI.loading(false); }, 400); }, 80);
  }
  UI.screen(root); UI.onLeave = disposePv; render(); UI.onLeave = disposePv;
};

/* ---------- Start ---------- */
function fit() {
  var s = $('stage'), vw = window.innerWidth, vh = window.innerHeight, w = Math.min(vw, vh * 16 / 9), hh = w * 9 / 16;
  s.style.width = w + 'px'; s.style.height = hh + 'px'; s.style.fontSize = (w / 100) + 'px'; W.resize();
}
window.addEventListener('resize', fit);
document.addEventListener('contextmenu', function (e) { e.preventDefault(); });
document.addEventListener('pointerdown', function () { Au.init(); }, { once: true });
window.addEventListener('load', function () {
  fit(); var bar = document.querySelector('#loader .ld-bar i'), steps = ['Datenbank…', 'Vereine & Kader…', '3D-Welt…', 'Audio…'], i = 0;
  W.init($('gl')); fit();
  W.buildMenu(); W.start();
  var iv = setInterval(function () { i++; if (bar) bar.style.width = (i / 5 * 100) + '%'; var t = document.querySelector('#loader .ld-text'); if (t && steps[i - 1]) t.textContent = steps[i - 1]; if (i >= 5) { clearInterval(iv); UI.mainMenu(); $('loader').classList.remove('boot'); $('loader').classList.remove('show'); } }, 280);
});
})();
