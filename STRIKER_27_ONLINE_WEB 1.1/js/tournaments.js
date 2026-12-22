/* STRIKER 27 ONLINE - tournaments.js : WM (32 Teams) & EM (24 Teams) mit Nationalmannschaften, Gruppenphase + K.o.-Runde */
(function () {
'use strict';
var S27 = window.S27 = window.S27 || {}, Nat = S27.Nat = {}, DB = S27.DB, UI = S27.UI, G = S27.Game, C = S27.Career, h = S27.h, Au = S27.Audio, T3 = window.THREE;
var KEY = 'striker27_nat';
/* id, Name, Kürzel, Stärke, Trikot, Hose, Namensstil, Stars (aus der Vereins-Datenbank) */
var EU = [
  ['de', 'Deutschland', 'GER', 85, '#f5f5f5', '#111111', 'DE', 'Manuel Neuer,Jamal Musiala,Florian Wirtz,Joshua Kimmich,Julian Brandt,Nico Schlotterbeck'],
  ['fr', 'Frankreich', 'FRA', 88, '#0a2a8a', '#ffffff', 'FR', 'Kylian Mbappé,Dayot Upamecano,Ousmane Dembélé,Aurélien Tchouaméni,Bradley Barcola,Jules Koundé'],
  ['es', 'Spanien', 'ESP', 87, '#d4141c', '#1a2a6a', 'ES', 'Lamine Yamal,Pedri,Rodri,Nico Williams,Dani Carvajal,Unai Simón'],
  ['en', 'England', 'ENG', 87, '#f5f5f5', '#132257', 'EN', 'Harry Kane,Jude Bellingham,Bukayo Saka,Declan Rice,Phil Foden,Cole Palmer'],
  ['pt', 'Portugal', 'POR', 86, '#c8102e', '#00623a', 'ES', 'Bruno Fernandes,Bernardo Silva,Rúben Dias,Vitinha,Diogo Costa'],
  ['nl', 'Niederlande', 'NED', 85, '#ff7a00', '#ff7a00', 'DE', 'Virgil van Dijk,Frenkie de Jong,Brian Brobbey'],
  ['it', 'Italien', 'ITA', 83, '#0a3d91', '#ffffff', 'IT', 'Nicolò Barella,Alessandro Bastoni,Federico Dimarco,Gianluigi Donnarumma'],
  ['be', 'Belgien', 'BEL', 83, '#c8102e', '#111111', 'FR', 'Kevin De Bruyne'],
  ['hr', 'Kroatien', 'CRO', 82, '#f5f5f5', '#c8102e', 'DE', ''], ['ch', 'Schweiz', 'SUI', 79, '#d4141c', '#ffffff', 'DE', 'Granit Xhaka,Gregor Kobel,Yann Sommer'],
  ['dk', 'Dänemark', 'DEN', 79, '#c8102e', '#ffffff', 'EN', ''], ['at', 'Österreich', 'AUT', 78, '#d4141c', '#ffffff', 'DE', ''],
  ['pl', 'Polen', 'POL', 76, '#f5f5f5', '#d4141c', 'DE', 'Robert Lewandowski'], ['rs', 'Serbien', 'SRB', 75, '#c8102e', '#0c2a6a', 'DE', 'Dušan Vlahović'],
  ['tr', 'Türkei', 'TUR', 78, '#d4141c', '#ffffff', 'DE', ''], ['sc', 'Schottland', 'SCO', 73, '#0a2a6a', '#ffffff', 'EN', ''],
  ['cz', 'Tschechien', 'CZE', 74, '#c8102e', '#1a2a6a', 'DE', ''], ['no', 'Norwegen', 'NOR', 76, '#c8102e', '#1a2a6a', 'EN', 'Martin Ødegaard,Erling Haaland'],
  ['se', 'Schweden', 'SWE', 75, '#ffd500', '#0a4ea2', 'EN', 'Alexander Isak,Dejan Kulusevski'], ['ua', 'Ukraine', 'UKR', 75, '#ffd500', '#0a4ea2', 'DE', ''],
  ['hu', 'Ungarn', 'HUN', 72, '#c8102e', '#ffffff', 'DE', ''], ['sk', 'Slowakei', 'SVK', 70, '#1a4aa0', '#ffffff', 'DE', ''],
  ['ro', 'Rumänien', 'ROU', 70, '#ffd500', '#0a4ea2', 'IT', ''], ['gr', 'Griechenland', 'GRE', 70, '#1a4aa0', '#ffffff', 'IT', '']
];
var WORLD = [
  ['br', 'Brasilien', 'BRA', 87, '#ffd500', '#0a4ea2', 'BR', 'Vinícius Júnior,Rodrygo,Alisson,Éder Militão,Raphinha'], ['ar', 'Argentinien', 'ARG', 88, '#8ecbf0', '#111111', 'ES', 'Julián Álvarez,Lautaro Martínez,Rodrigo De Paul,Alexis Mac Allister'],
  ['uy', 'Uruguay', 'URU', 82, '#8ecbf0', '#111111', 'ES', 'Federico Valverde,Darwin Núñez'], ['co', 'Kolumbien', 'COL', 80, '#ffd500', '#0a2a8a', 'ES', ''],
  ['ma', 'Marokko', 'MAR', 80, '#c8102e', '#0a6a3a', 'FR', 'Achraf Hakimi'], ['jp', 'Japan', 'JPN', 77, '#0a2a8a', '#ffffff', 'EN', 'Takefusa Kubo'],
  ['kr', 'Südkorea', 'KOR', 77, '#c8102e', '#111111', 'EN', 'Son Heung-min'], ['us', 'USA', 'USA', 77, '#f5f5f5', '#0a2a6a', 'EN', 'Christian Pulisic']
];
var TPL = ['GK', 'RB', 'CB', 'CB', 'LB', 'CM', 'CM', 'CAM', 'LW', 'RW', 'ST', 'GK', 'CB', 'RB', 'LB', 'CDM', 'CM', 'LW', 'RW', 'ST', 'CB', 'CM', 'ST', 'CAM', 'LW', 'RB'], NUMS = [1, 2, 4, 5, 3, 8, 6, 10, 11, 7, 9, 12, 15, 22, 23, 14, 16, 17, 18, 19, 13, 20, 21, 24, 25, 26], STAD = ['allianz', 'bernabeu', 'campnou', 'dortmund'];
var CL = {}, SQ = {}, idx = null;
function lum(c) { var x = new T3.Color(c); return .3 * x.r + .59 * x.g + .11 * x.b; }
function club(id) {
  if (CL[id]) return CL[id]; var n = EU.concat(WORLD).filter(function (x) { return 'nat_' + x[0] === id; })[0]; if (!n) return null;
  var dark = lum(n[4]) > .55, sh = n[5];
  CL[id] = { id: id, name: n[1], short: n[2], league: 'INT', ovr: n[3], stadium: STAD[DB.hash(n[0]) % 4], nat: true, kits: { home: { shirt: n[4], shorts: sh, socks: sh }, away: { shirt: dark ? '#10204a' : '#f5f5f5', shorts: dark ? '#10204a' : n[4], socks: dark ? '#10204a' : n[4] }, third: { shirt: '#111111', shorts: '#111111', socks: '#111111' } }, raw: n };
  return CL[id];
}
function squad(id) {
  if (SQ[id]) return SQ[id]; var n = club(id).raw, r = DB.rng(DB.hash('nat' + n[0])), sq = [];
  if (!idx) { idx = {}; for (var c in DB.baseWorld.squads) DB.baseWorld.squads[c].forEach(function (p) { idx[p.name] = p; }); }
  for (var i = 0; i < 26; i++) { var tier = i < 11 ? 0 : i < 20 ? 1 : 2, ovr = n[3] - (tier === 0 ? 8 : tier === 1 ? 13 : 17) + Math.round(r() * (tier === 0 ? 9 : 8));
    var p = DB.newPlayer({ id: 'nat' + n[0] + '_' + i, pos: TPL[i], ovr: Math.max(52, ovr), age: 20 + Math.floor(r() * 15), nat: n[6], name: DB.randomName(n[6], r) }); p.num = NUMS[i]; p.cheer = (i + DB.hash(n[0])) % 10 + 1; sq.push(p); }
  n[7].split(',').filter(Boolean).forEach(function (nm) {
    var src = idx[nm]; if (!src) return; var j = -1, k;
    for (k = 0; k < 26; k++) if (!sq[k].star && sq[k].pos === src.pos) { j = k; break; }
    if (j < 0) for (k = 0; k < 26; k++) if (!sq[k].star && DB.POS[sq[k].pos][0] === DB.POS[src.pos][0]) { j = k; break; }
    if (j < 0) return; var cl = Object.assign({}, src, { id: 'nat' + n[0] + '_s' + j, st: { app: 0, g: 0, a: 0, y: 0, r: 0, cs: 0 }, num: sq[j].num, star: true }); sq[j] = cl;
  });
  DB.autoLineup(sq, '4-3-3'); return (SQ[id] = sq);
}
/* ---------- Logik ---------- */
function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
function poisson(l) { var L = Math.exp(-l), k = 0, p = 1; do { k++; p *= Math.random(); } while (p > L); return k - 1; }
function rr4(ids) { var arr = ids.slice(), rounds = []; for (var r = 0; r < 3; r++) { var p = []; for (var i = 0; i < 2; i++) p.push((r + i) % 2 ? [arr[3 - i], arr[i]] : [arr[i], arr[3 - i]]); rounds.push(p); arr.splice(1, 0, arr.pop()); } return rounds; }
function sim(a, b) { var oa = club(a).ovr, ob = club(b).ovr; return [poisson(1.3 * Math.exp((oa - ob) / 22)), poisson(1.3 * Math.exp((ob - oa) / 22))]; }
function rec(t, id) { return t.table[id] || (t.table[id] = { p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 }); }
function add(t, a, b, sa, sb) { [[a, sa, sb], [b, sb, sa]].forEach(function (x) { var r = rec(t, x[0]); r.p++; r.gf += x[1]; r.ga += x[2]; if (x[1] > x[2]) { r.w++; r.pts += 3; } else if (x[1] === x[2]) { r.d++; r.pts++; } else r.l++; }); }
function rank(t, ids) { return ids.slice().sort(function (a, b) { var x = rec(t, a), y = rec(t, b); return y.pts - x.pts || (y.gf - y.ga) - (x.gf - x.ga) || y.gf - x.gf; }); }
Nat.create = function (kind, user) {
  var list = kind === 'wm' ? EU.concat(WORLD) : EU, ids = list.map(function (x) { return 'nat_' + x[0]; }); if (ids.indexOf(user) < 0) ids[ids.length - 1] = user;
  ids.sort(function (a, b) { return club(b).ovr - club(a).ovr; }); var ng = ids.length / 4, groups = []; for (var g = 0; g < ng; g++) groups.push([]);
  for (var p = 0; p < 4; p++) shuffle(ids.slice(p * ng, p * ng + ng)).forEach(function (id, g2) { groups[g2].push(id); });
  var t = { kind: kind, ids: ids, groups: groups, fx: groups.map(function (gr) { return rr4(shuffle(gr)); }), table: {}, md: 0, stage: 'group', ko: { alive: [], pairs: [] }, user: user, champ: null, hist: [], out: false };
  ids.forEach(function (id) { rec(t, id); }); return t;
};
function koName(n) { return { 16: 'Achtelfinale', 8: 'Viertelfinale', 4: 'Halbfinale', 2: 'FINALE' }[n] || 'K.o.-Runde'; }
Nat.pairs = function (t) { if (t.stage === 'group') { var out = []; t.fx.forEach(function (f) { f[t.md].forEach(function (p) { out.push(p); }); }); return out; } return t.ko.pairs; };
Nat.title = function (t) { return (t.kind === 'wm' ? 'WM' : 'EM') + ' – ' + (t.stage === 'group' ? 'Gruppenphase, Spieltag ' + (t.md + 1) + '/3' : koName(t.ko.alive.length)); };
function buildKO(t) {
  var winners = [], second = [], third = [];
  t.groups.forEach(function (g) { var r = rank(t, g); winners.push(r[0]); second.push(r[1]); third.push(r[2]); });
  var adv = winners.map(function (id) { return { id: id, k: 0 }; }).concat(second.map(function (id) { return { id: id, k: 1 }; }));
  if (t.kind === 'em') rank(t, third).slice(0, 4).forEach(function (id) { adv.push({ id: id, k: 2 }); });
  adv.sort(function (a, b) { var x = rec(t, a.id), y = rec(t, b.id); return a.k - b.k || y.pts - x.pts || (y.gf - y.ga) - (x.gf - x.ga) || y.gf - x.gf; });
  var N = adv.length, pairs = []; for (var i = 0; i < N / 2; i++) pairs.push([adv[i].id, adv[N - 1 - i].id]);
  t.ko.alive = adv.map(function (a) { return a.id; }); t.ko.pairs = pairs; t.stage = 'ko';
}
/* Event abschließen; ur = Ergebnis des Nutzerspiels {a,b,s:[x,y],pen} */
Nat.finish = function (t, ur) {
  var pairs = Nat.pairs(t), res = [];
  pairs.forEach(function (p) {
    var r; if (ur && p[0] === ur.a && p[1] === ur.b) r = ur; else { var s = sim(p[0], p[1]), pen = null; if (t.stage === 'ko' && s[0] === s[1]) pen = Math.random() < .5 + (club(p[0]).ovr - club(p[1]).ovr) * .01 ? [5, 4] : [4, 5]; r = { a: p[0], b: p[1], s: s, pen: pen }; }
    res.push(r); if (t.stage === 'group') add(t, r.a, r.b, r.s[0], r.s[1]);
  });
  t.last = res;
  if (t.stage === 'group') { t.md++; if (t.md >= 3) { buildKO(t); if (t.ko.alive.indexOf(t.user) < 0) t.out = true; } }
  else { var win = res.map(function (r) { return r.s[0] !== r.s[1] ? (r.s[0] > r.s[1] ? r.a : r.b) : (r.pen[0] > r.pen[1] ? r.a : r.b); }); t.ko.alive = win; if (win.indexOf(t.user) < 0) t.out = true; if (win.length === 1) { t.champ = win[0]; t.stage = 'done'; } else { var np = []; for (var i = 0; i < win.length; i += 2) np.push([win[i], win[i + 1]]); t.ko.pairs = np; } }
  Nat.save(t); return res;
};
Nat.save = function (t) { try { localStorage.setItem(KEY, JSON.stringify(t)); } catch (e) {} };
Nat.load = function () { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } };
/* ---------- UI ---------- */
function badge(id) { return C.badge(club(id)); }
function btn(t, fn, cls) { return h('button', { class: 'btn ' + (cls || ''), onclick: function () { Au.sfx('click'); fn(); } }, t); }
function resLine(t, r) { var me = r.a === t.user || r.b === t.user; return h('div', { class: 'res' + (me ? ' mine' : '') }, h('span', { class: 'rh' }, club(r.a).short), h('b', null, r.s[0] + ' : ' + r.s[1] + (r.pen ? ' (' + r.pen[0] + ':' + r.pen[1] + ' n.E.)' : '')), h('span', null, club(r.b).short)); }
Nat.hub = function (t) {
  UI.bg('menu'); var pairs = Nat.pairs(t), mine = null; pairs.forEach(function (p) { if (p[0] === t.user || p[1] === t.user) mine = p; });
  var card = h('div', { class: 'card' });
  if (t.stage === 'done') {
    var win = t.champ === t.user; card.appendChild(h('h3', null, (t.kind === 'wm' ? 'WELTMEISTER' : 'EUROPAMEISTER') + ': ' + club(t.champ).name)); card.appendChild(h('div', { class: 'ev-name' }, win ? '🏆 DU BIST CHAMPION!' : 'Turnier beendet'));
    card.appendChild(btn(win ? '🏆 POKALÜBERGABE' : 'Zum Hauptmenü', function () { if (win && S27.Ext && S27.Ext.trophy) S27.Ext.trophy(club(t.user), function () { localStorage.removeItem(KEY); UI.mainMenu(); }); else { localStorage.removeItem(KEY); UI.mainMenu(); } }, 'primary big'));
  } else {
    card.appendChild(h('h3', null, 'NÄCHSTER TERMIN')); card.appendChild(h('div', { class: 'ev-name' }, Nat.title(t)));
    if (mine && !t.out) {
      var oc = mine[0] === t.user ? mine[1] : mine[0]; card.appendChild(h('div', { class: 'vs' }, badge(t.user), h('b', null, club(t.user).name), h('span', null, 'vs'), h('b', null, club(oc).name), badge(oc)));
      card.appendChild(h('div', { class: 'muted' }, t.stage === 'ko' ? 'K.o.-Spiel – ggf. Verlängerung & Elfmeterschießen' : 'Gruppenspiel'));
      card.appendChild(h('div', { class: 'row' }, btn('▶ SPIELEN', function () { Nat.play(t, oc); }, 'primary big'), btn('⏩ Simulieren', function () { Nat.finish(t); Nat.hub(t); })));
    } else { card.appendChild(h('div', { class: 'warn' }, t.out ? 'Deine Mannschaft ist ausgeschieden.' : 'Dein Team hat in dieser Runde kein Spiel.')); card.appendChild(btn('⏩ TERMIN SIMULIEREN', function () { Nat.finish(t); Nat.hub(t); }, 'primary big')); if (t.out) card.appendChild(btn('Gesamtes Turnier simulieren', function () { var n = 0; while (t.stage !== 'done' && n++ < 12) Nat.finish(t); Nat.hub(t); })); }
  }
  var left = h('div', null, card, h('div', { class: 'card' }, h('h3', null, 'LETZTE ERGEBNISSE'), (t.last || []).slice(0, 16).map(function (r) { return resLine(t, r); }), t.last ? null : h('div', { class: 'muted' }, 'Noch keine Spiele.')));
  var right = h('div');
  if (t.stage === 'group') t.groups.forEach(function (g, i) { right.appendChild(h('div', { class: 'card' }, h('h3', null, 'GRUPPE ' + String.fromCharCode(65 + i)), h('table', { class: 'tbl' }, h('thead', null, h('tr', null, ['#', 'Team', 'Sp', 'Tore', 'Pkt'].map(function (c) { return h('th', null, c); }))), h('tbody', null, rank(t, g).map(function (id, j) { var r = rec(t, id); return h('tr', { class: (id === t.user ? 'me ' : '') + (j < 2 ? 'q1' : j === 2 && t.kind === 'em' ? 'q2' : '') }, h('td', null, j + 1), h('td', null, h('span', { class: 'tn' }, badge(id), club(id).name)), h('td', null, r.p), h('td', null, r.gf + ':' + r.ga), h('td', null, h('b', null, r.pts))); }))))); });
  else right.appendChild(h('div', { class: 'card' }, h('h3', null, 'K.O.-RUNDE – ' + koName(t.ko.alive.length)), t.stage === 'done' ? h('div', null, '🏆 ' + club(t.champ).name) : t.ko.pairs.map(function (p) { return h('div', { class: 'res' + (p.indexOf(t.user) >= 0 ? ' mine' : '') }, h('span', { class: 'rh' }, club(p[0]).name), h('b', null, 'vs'), h('span', null, club(p[1]).name)); })));
  var root = h('div', { class: 'screen career-screen' }, h('div', { class: 'career-head' }, badge(t.user), h('div', { class: 'ch-title' }, h('b', null, (t.kind === 'wm' ? 'FUSSBALL-WELTMEISTERSCHAFT' : 'FUSSBALL-EUROPAMEISTERSCHAFT')), h('small', null, 'Dein Team: ' + club(t.user).name)), h('div', { class: 'ch-actions' }, btn('Turnier abbrechen', function () { localStorage.removeItem(KEY); UI.mainMenu(); }, 'danger'), btn('Hauptmenü', function () { Nat.save(t); UI.mainMenu(); }, 'ghost'))), h('div', { class: 'career-body grid2', style: 'margin-top:1em' }, left, right));
  UI.screen(root);
};
Nat.play = function (t, oc) {
  var st = S27.settings, uc = club(t.user), oclub = club(oc), ko = t.stage === 'ko';
  DB.autoLineup(squad(t.user), '4-3-3'); DB.autoLineup(squad(oc), '4-3-3');
  var cfg = { home: { club: uc, squad: squad(t.user), formation: '4-3-3', mentality: 2, kit: 'home' }, away: { club: oclub, squad: squad(oc), formation: ['4-3-3', '4-4-2', '4-2-3-1'][Math.floor(Math.random() * 3)], mentality: 2, kit: 'away' }, stadium: uc.stadium, tod: 'night', weather: 'clear', difficulty: st.difficulty, halfMin: st.halfMin, zoom: st.zoom, userIsHome: true, knockout: ko, title: Nat.title(t) };
  UI.prematch(cfg, function (final) {
    final.onEnd = function (res) { Nat.finish(t, { a: t.user, b: oc, s: res.score, pen: res.pen }); Nat.hub(t); }; final.onQuit = function () { Nat.hub(t); }; G.start(final);
  }, { back: function () { Nat.hub(t); } });
};
Nat.menu = function (onBack) {
  var saved = Nat.load(), pick = 'wm';
  function start(kind) { UI.teamSelect({ title: (kind === 'wm' ? 'WM' : 'EM') + ' – Wähle deine Nationalmannschaft', league: 'INT', filter: function () { return true; } }, function (id) { var t = Nat.create(kind, id); Nat.save(t); Nat.hub(t); }, function () { Nat.menu(onBack); }); }
  var root = h('div', { class: 'screen center-screen' }, h('div', { class: 'panel wide' }, h('h2', null, 'WM & EM – NATIONALMANNSCHAFTEN'),
    saved ? h('div', { class: 'slot' }, h('b', null, 'Laufend'), h('span', null, (saved.kind === 'wm' ? 'WM' : 'EM') + ' · ' + club(saved.user).name), btn('Weiter', function () { Nat.hub(saved); }, 'primary'), btn('Löschen', function () { localStorage.removeItem(KEY); Nat.menu(onBack); }, 'danger mini')) : null,
    h('div', { class: 'cols2' }, h('div', { class: 'card' }, h('h3', null, '🌍 WELTMEISTERSCHAFT'), h('p', { class: 'muted' }, '32 Nationen · 8 Gruppen · Achtelfinale bis Finale'), btn('WM starten', function () { startNat('wm'); }, 'primary')),
      h('div', { class: 'card' }, h('h3', null, '🇪🇺 EUROPAMEISTERSCHAFT'), h('p', { class: 'muted' }, '24 Nationen · 6 Gruppen · beste Gruppendritte kommen weiter'), btn('EM starten', function () { startNat('em'); }, 'primary'))), btn('← Zurück', onBack, 'ghost')));
  function startNat(kind) { UI.screen(null); natSelect(kind, onBack, function (id) { var t = Nat.create(kind, id); Nat.save(t); Nat.hub(t); }); }
  UI.screen(root);
};
function natSelect(kind, onBack, onPick) {
  var list = (kind === 'wm' ? EU.concat(WORLD) : EU).map(function (x) { return club('nat_' + x[0]); }), sel = null, root = h('div', { class: 'screen select-screen' });
  function render() { root.innerHTML = ''; var grid = h('div', { class: 'club-grid' }, list.map(function (c) { return h('button', { class: 'club-card' + (sel === c ? ' on' : ''), onclick: function () { Au.sfx('click'); sel = c; render(); }, ondblclick: function () { onPick(c.id); } }, C.badge(c, true), h('div', { class: 'cc-name' }, c.name), h('div', { class: 'cc-meta' }, C.ovrTag(c.ovr))); }));
    var det = h('div', { class: 'club-detail panel' }, sel ? [h('h3', null, sel.name), h('div', { class: 'muted' }, 'Stärke ' + sel.ovr), h('h4', null, 'Stars'), squad(sel.id).slice().sort(function (a, b) { return b.ovr - a.ovr; }).slice(0, 6).map(function (p) { return h('div', { class: 'prow static' }, h('span', { class: 'pp' }, p.pos), h('span', { class: 'pname' }, p.name), h('span', { class: 'po' }, p.ovr)); }), h('button', { class: 'btn primary big', onclick: function () { onPick(sel.id); } }, 'AUSWÄHLEN ▶')] : h('div', { class: 'muted' }, 'Wähle eine Nation.'));
    root.appendChild(h('div', { class: 'select-head' }, h('h2', null, (kind === 'wm' ? 'WM' : 'EM') + ' – Nationalmannschaft wählen'), h('button', { class: 'btn ghost', onclick: function () { Nat.menu(onBack); } }, '← Zurück'))); root.appendChild(h('div', { class: 'select-body' }, grid, det)); }
  render(); UI.screen(root);
}
})();
