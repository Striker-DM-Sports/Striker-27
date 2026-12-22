/* STRIKER 27 ONLINE - menu-ext.js : Hauptmenü-Erweiterung (PENALTY ELEVEN, Online, WM/EM), Erweiterte Einstellungen, Regel-Haken im Pre-Match */
(function () {
'use strict';
var S27 = window.S27 = window.S27 || {}, UI = S27.UI, DB = S27.DB, Au = S27.Audio, h = S27.h, C = S27.Career, Rules = S27.Rules, Pad = S27.Pad, Gfx = S27.Gfx, Pens = S27.Pens, MP = S27.MP, Nat = S27.Nat;
document.title = 'STRIKER 27 ONLINE – 3D Fußballspiel';
/* ---------- Hauptmenü ---------- */
var omm = UI.mainMenu;
UI.mainMenu = function () {
  omm.apply(UI, arguments); var list = document.querySelector('.menu-list'); if (!list) return;
  var em = document.querySelector('.menu-title em'); if (em) { em.textContent = '27 ONLINE'; em.classList.add('online'); }
  function item(label, sub, fn, cls) { return h('div', { class: 'menu-item-wrap' }, h('button', { class: 'menu-item ' + (cls || ''), onclick: function () { Au.init(); Au.startCrowd(); Au.sfx('click'); fn(); } }, h('span', { class: 'mi-label' }, label), h('small', null, sub)), h('div', { class: 'menu-sub' })); }
  list.insertBefore(item('PENALTY ELEVEN', 'Elfmeterschießen · 5 Schützen + Sudden Death', penaltyFlow, 'pe'), list.children[1]);
  list.insertBefore(item('ONLINE-MULTIPLAYER', 'Lobby erstellen / beitreten · ohne Server', MP.menu, 'online'), list.children[2]);
  var tn = [].slice.call(list.children).filter(function (e) { return /TURNIERE/.test(e.textContent); })[0];
  var wm = item('WM & EM', 'Nationalmannschaften · Weltmeisterschaft · Europameisterschaft', function () { Nat.menu(UI.mainMenu); });
  if (tn && tn.nextSibling) list.insertBefore(wm, tn.nextSibling); else list.appendChild(wm);
  list.appendChild(item('ERWEITERTE EINSTELLUNGEN', 'Controller · Grafik · Match-Regeln', function () { UI.advanced('pad'); }));
};
function penaltyFlow() {
  UI.teamSelect({ title: 'PENALTY ELEVEN – Dein Team' }, function (hid) {
    UI.teamSelect({ title: 'PENALTY ELEVEN – Gegner', exclude: hid }, function (aid) {
      var hc = DB.club(hid), ac = DB.club(aid), st = S27.settings; DB.autoLineup(DB.squad(hid), '4-3-3'); DB.autoLineup(DB.squad(aid), '4-3-3');
      var cfg = { home: { club: hc, squad: DB.squad(hid), formation: '4-3-3', mentality: 2, kit: 'home' }, away: { club: ac, squad: DB.squad(aid), formation: '4-3-3', mentality: 2, kit: 'away' }, stadium: DB.stadiumFor(hc), difficulty: st.difficulty, halfMin: st.halfMin, zoom: st.zoom, userIsHome: true, title: 'PENALTY ELEVEN' };
      Au.init(); UI.screen(null); UI.loading(true, 'Elfmeter-Arena wird aufgebaut…');
      setTimeout(function () { try { Pens.startMode(cfg, { humans: [true, false], rematchLabel: '↻ NOCHMAL' }); } catch (e) { console.error(e); UI.notify('Fehler: ' + e.message); UI.mainMenu(); } setTimeout(function () { UI.loading(false); }, 400); }, 80);
    }, penaltyFlow);
  }, UI.mainMenu);
}
/* ---------- Erweiterte Einstellungen ---------- */
UI.advanced = function (tab) {
  tab = tab || 'pad'; var re = function () { UI.advanced(tab); };
  function rulesPanel() {
    var rc = Rules.cfg, root = h('div', null, h('div', { class: 'msg' }, '✔ Standard: „Einfaches Spiel (90 Min. + Nachspielzeit)“ ist immer aktiv. Verlängerung und Elfmeterschießen kannst du vor jedem Anstoß per Haken zuschalten.'),
      h('label', { class: 'chk big-chk' }, h('input', { type: 'checkbox', checked: rc.save, onchange: function (e) { rc.save = e.target.checked; Rules.persist(); re(); } }), ' Standard-Matchregeln speichern (Haken bleiben für alle künftigen Spiele erhalten)'));
    if (rc.save) { root.appendChild(h('h3', null, 'Gespeicherte Standard-Regeln')); root.appendChild(h('div', null, h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: rc.et, onchange: function (e) { rc.et = e.target.checked; Rules.persist(); } }), ' Verlängerung bei Unentschieden'))); root.appendChild(h('div', null, h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: rc.pens, onchange: function (e) { rc.pens = e.target.checked; Rules.persist(); } }), ' Elfmeterschießen bei Unentschieden'))); }
    return root;
  }
  var tabs = [['pad', '🎮 CONTROLLER'], ['gfx', '🖥 GRAFIK'], ['rules', '📜 MATCH-REGELN'], ['gen', '⚙ ALLGEMEIN']];
  var body = tab === 'pad' ? Pad.panel(re) : tab === 'gfx' ? Gfx.panel(re) : tab === 'rules' ? rulesPanel() : h('div', null, h('p', { class: 'muted' }, 'Schwierigkeit, Halbzeitlänge, Zoom und Audio findest du in den klassischen Einstellungen.'), h('button', { class: 'btn primary', onclick: UI.settingsScreen }, 'Klassische Einstellungen öffnen'));
  UI.screen(h('div', { class: 'screen center-screen' }, h('div', { class: 'panel wide' }, h('h2', null, 'ERWEITERTE EINSTELLUNGEN'), h('div', { class: 'tabs' }, tabs.map(function (t) { return h('button', { class: 'tab' + (t[0] === tab ? ' on' : ''), onclick: function () { Au.sfx('click'); UI.advanced(t[0]); } }, t[1]); })), body, h('button', { class: 'btn ghost', style: 'margin-top:1em', onclick: UI.mainMenu }, '← Zurück'))));
};
var oss = UI.settingsScreen;
UI.settingsScreen = function () { oss.apply(UI, arguments); var p = document.querySelector('.panel.wide'); if (p) p.insertBefore(h('button', { class: 'btn primary', style: 'margin-bottom:1em', onclick: function () { UI.advanced('pad'); } }, '🎮 Controller · 🖥 Grafik · 📜 Match-Regeln →'), p.children[1]); };
/* ---------- Pre-Match: Regel-Haken ---------- */
var opm = UI.prematch;
UI.prematch = function (cfg, startFn, opts) {
  cfg.rules = Object.assign({}, Rules.defaults(), cfg.rules || {}); if (cfg.knockout) cfg.rules.pens = true;
  opm.call(UI, cfg, startFn, opts);
  var root = document.querySelector('.hub-screen'); if (!root) return;
  function bar() {
    function chk(label, key, locked) { return h('label', { class: 'chk rb' + (locked ? ' locked' : '') }, h('input', { type: 'checkbox', checked: !!cfg.rules[key], disabled: !!locked, onchange: function (e) { cfg.rules[key] = e.target.checked; if (Rules.cfg.save) { Rules.cfg[key] = e.target.checked; Rules.persist(); } } }), ' ' + label); }
    return h('div', { class: 'rules-bar' }, h('span', { class: 'rb-mode' }, '✔ Einfaches Spiel (90 Min. + Nachspielzeit)'), chk('Verlängerung bei Unentschieden', 'et'), chk('Elfmeterschießen bei Unentschieden' + (cfg.knockout ? ' (K.o.-Spiel)' : ''), 'pens', cfg.knockout), h('span', { class: 'rb-save' }, Rules.cfg.save ? '💾 gespeichert' : ''));
  }
  function ensure() { var hb = root.querySelector('.hub-bottom'); if (hb && !hb.querySelector('.rules-bar')) hb.insertBefore(bar(), hb.children[1]); }
  var mo = new MutationObserver(function () { if (!document.body.contains(root)) { mo.disconnect(); return; } mo.disconnect(); ensure(); mo.observe(root, { childList: true }); });
  mo.observe(root, { childList: true }); ensure();
};
})();
