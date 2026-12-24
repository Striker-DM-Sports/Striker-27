/* STRIKER 27 - career.js : Karrieren, Speichersystem, Transfermarkt, Jugend, Wettbewerbe (inkl. Champions League im Schweizer Modell) */
(function () {
'use strict';
var S27 = window.S27 = window.S27 || {};
var C = S27.Career = { state: null };
var DB = S27.DB, Au = S27.Audio, h = S27.h;
var KEY = 'striker27_';
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function rnd(a, b) { return a + Math.random() * (b - a); }
function ri(a, b) { return Math.floor(rnd(a, b + 1)); }
function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
function money(x) { return DB.fmtMoney(x); }
C.money = money;
DB.baseWorld = DB.world;

/* ---------------- Speichern / Laden ---------------- */
function packP(p) { return [p.id, p.name, p.pos, p.age, p.ovr, p.pot, p.nat, p.seed, p.years, p.num, p.cheer, p.h, p.shoe, p.st.g, p.st.a, p.st.app, p.st.y, p.st.r, p.st.cs, p.face || 0, p.wage, p.build || 0, p.loan || 0, p.star ? 1 : 0]; }
function unpackP(a) {
  var p = { id: a[0], name: a[1], pos: a[2], age: a[3], ovr: a[4], pot: a[5], nat: a[6], seed: a[7], years: a[8], num: a[9], cheer: a[10], h: a[11], shoe: a[12], st: { g: a[13], a: a[14], app: a[15], y: a[16], r: a[17], cs: a[18] }, wage: a[20] };
  if (a[19]) p.face = a[19]; if (a[21]) p.build = a[21]; if (a[22]) p.loan = a[22]; if (a[23]) p.star = true;
  p.value = DB.valueOf(p.ovr, p.age); return p;
}
function serialize(c) {
  var o = {}; for (var k in c) o[k] = c[k];
  o.world = { squads: {}, freeAgents: c.world.freeAgents.map(packP) };
  for (var id in c.world.squads) o.world.squads[id] = c.world.squads[id].map(packP);
  o.youth = c.youth.map(packP); o.scout = c.scout.map(packP); o.idc = DB.idCounter; o.packed = true;
  return JSON.stringify(o);
}
function deserialize(s) {
  var c = JSON.parse(s);
  if (c.packed) {
    var w = { squads: {}, freeAgents: c.world.freeAgents.map(unpackP) };
    for (var id in c.world.squads) w.squads[id] = c.world.squads[id].map(unpackP);
    c.world = w; c.youth = c.youth.map(unpackP); c.scout = c.scout.map(unpackP); DB.idCounter = Math.max(DB.idCounter, c.idc || 0); c.packed = false;
  }
  return c;
}
C.slotKey = function (type, n) { return KEY + 'slot_' + type + '_' + n; };
C.listSlots = function (type) {
  var out = []; for (var n = 1; n <= 5; n++) {
    var raw = null; try { raw = localStorage.getItem(C.slotKey(type, n) + '_meta'); } catch (e) {}
    out.push({ slot: n, meta: raw ? JSON.parse(raw) : null });
  } return out;
};
C.save = function (slot) {
  var c = C.state; if (!c) return false;
  slot = slot || c.slot || 1; c.slot = slot;
  var meta = { name: c.name, type: c.type, club: DB.club(c.clubId).name, season: c.season, date: new Date().toLocaleString('de-DE'), ev: c.ei + '/' + c.cal.length };
  try { localStorage.setItem(C.slotKey(c.type, slot), serialize(c)); localStorage.setItem(C.slotKey(c.type, slot) + '_meta', JSON.stringify(meta)); localStorage.setItem(KEY + 'last', C.slotKey(c.type, slot)); return true; }
  catch (e) { alert('Speichern fehlgeschlagen (Speicher voll?). Nutze „Exportieren“ für eine JSON-Datei.'); return false; }
};
C.load = function (type, slot) {
  var raw = localStorage.getItem(C.slotKey(type, slot)); if (!raw) return false;
  var c = deserialize(raw); c.slot = slot; C.state = c; DB.world = c.world; return true;
};
C.continueLast = function () {
  var k = localStorage.getItem(KEY + 'last'); if (!k) return false;
  var mm = /slot_(\w+)_(\d+)$/.exec(k); if (!mm) return false;
  return C.load(mm[1], +mm[2]);
};
C.deleteSlot = function (type, slot) { localStorage.removeItem(C.slotKey(type, slot)); localStorage.removeItem(C.slotKey(type, slot) + '_meta'); if (localStorage.getItem(KEY + 'last') === C.slotKey(type, slot)) localStorage.removeItem(KEY + 'last'); };
C.exportJSON = function () {
  var c = C.state; if (!c) return; var blob = new Blob([serialize(c)], { type: 'application/json' }), a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = 'STRIKER27_' + c.type + '_' + c.name.replace(/\W+/g, '_') + '_S' + c.season + '.json'; document.body.appendChild(a); a.click(); a.remove();
};
C.importJSON = function (text) {
  var c = deserialize(text); if (!c || !c.type || !c.world) throw new Error('Ungültige Datei');
  var slots = C.listSlots(c.type), free = slots.filter(function (s) { return !s.meta; })[0]; var n = free ? free.slot : 1;
  C.state = c; DB.world = c.world; C.save(n); return n;
};
C.exit = function () { C.state = null; DB.world = DB.baseWorld; };

/* ---------------- Hilfsfunktionen ---------------- */
function clubName(id) { return DB.club(id).name; }
function sq(c, id) { return c.world.squads[id]; }
function strength(c, id) {
  var s = c.world.squads[id], isUser = id === c.clubId && c.type !== 'player';
  var arr = (isUser ? s.slice(0, 11) : s.slice().sort(function (a, b) { return b.ovr - a.ovr; }).slice(0, 11));
  return arr.reduce(function (a, p) { return a + p.ovr; }, 0) / arr.length;
}
function poisson(l) { var L = Math.exp(-l), k = 0, p = 1; do { k++; p *= Math.random(); } while (p > L); return k - 1; }
var SCW = { ST: 7, LW: 4.5, RW: 4.5, CAM: 4, CM: 2, CDM: 1, LB: 1, RB: 1, CB: .9, GK: 0 };
function pickWeighted(arr, wf) { var tot = 0, ws = arr.map(function (p) { var w = wf(p); tot += w; return w; }), r = Math.random() * tot; for (var i = 0; i < arr.length; i++) { r -= ws[i]; if (r <= 0) return arr[i]; } return arr[0]; }
function clubBudget(club) { return Math.round(20 + Math.max(0, club.ovr - 70) * 9); }
function addNews(c, t) { c.news.unshift({ w: c.ei, s: c.season, t: t }); if (c.news.length > 60) c.news.length = 60; }

/* Tabellen */
function tblAdd(t, id, gf, ga) { var r = t[id] || (t[id] = { p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 }); r.p++; r.gf += gf; r.ga += ga; if (gf > ga) { r.w++; r.pts += 3; } else if (gf === ga) { r.d++; r.pts++; } else r.l++; }
C.sorted = function (t) { return Object.keys(t).map(function (id) { var r = t[id]; return { id: id, p: r.p, w: r.w, d: r.d, l: r.l, gf: r.gf, ga: r.ga, gd: r.gf - r.ga, pts: r.pts }; }).sort(function (a, b) { return b.pts - a.pts || b.gd - a.gd || b.gf - a.gf; }); };

function roundRobin(ids) {
  var n = ids.length, arr = ids.slice(), rounds = [];
  for (var r = 0; r < n - 1; r++) { var pairs = []; for (var i = 0; i < n / 2; i++) { var a = arr[i], b = arr[n - 1 - i]; pairs.push((r + i) % 2 ? [b, a] : [a, b]); } rounds.push(pairs); arr.splice(1, 0, arr.pop()); }
  return rounds;
}
C.cupNames = { 16: 'Achtelfinale', 8: 'Viertelfinale', 4: 'Halbfinale', 2: 'Finale' };

/* ---------------- Simulation ---------------- */
function simMatch(c, hid, aid, ko) {
  var sh = strength(c, hid) + 2.5, sa = strength(c, aid);
  var gh = poisson(1.4 * Math.exp((sh - sa) / 20)), ga = poisson(1.1 * Math.exp((sa - sh) / 20));
  var res = { home: hid, away: aid, score: [gh, ga], pen: null, goals: [], sim: true };
  [[hid, gh, 0], [aid, ga, 1]].forEach(function (x) {
    var s = sq(c, x[0]), xi = x[0] === c.clubId && c.type === 'manager' && c.lineup ? c.lineup.map(function (id) { return s.filter(function (p) { return p.id === id; })[0]; }).filter(Boolean) : s.slice(0, 11); if (xi.length !== 11) xi = s.slice(0, 11); if (x[0] !== c.clubId) xi = s.slice().sort(function (a, b) { return b.ovr - a.ovr; }).slice(0, 11);
    xi.forEach(function (p) { p.st.app++; });
    for (var i = 0; i < x[1]; i++) {
      var sc = pickWeighted(xi, function (p) { return (SCW[p.pos] || 1) * Math.pow(p.ovr / 70, 4); }); sc.st.g++;
      var as = Math.random() < .72 ? pickWeighted(xi.filter(function (p) { return p !== sc; }), function (p) { return (SCW[p.pos] || 1) + 1; }) : null; if (as) as.st.a++;
      res.goals.push({ team: x[2], min: ri(1, 90), scorer: sc.name, scorerId: sc.id, assist: as ? as.name : null, assistId: as ? as.id : null });
    }
    var other = x[1] === 0 ? 0 : 1; if ((x[2] ? gh : ga) === 0) { var gk = xi.filter(function (p) { return p.pos === 'GK'; })[0]; if (gk) gk.st.cs++; }
    if (Math.random() < .3) { var pp = pick(xi); pp.st.y++; }
  });
  if (ko && gh === ga) res.pen = Math.random() < .5 + (sh - sa) * .01 ? [5, 4] : [4, 5];
  return res;
}
function winnerOf(r) { if (r.score[0] !== r.score[1]) return r.score[0] > r.score[1] ? r.home : r.away; return r.pen && r.pen[0] > r.pen[1] ? r.home : r.away; }

/* ---------------- Wettbewerbe ---------------- */
function swissPairs(ids) {
  var n = ids.length, arr = ids.slice(), all = [];
  for (var r = 0; r < n - 1; r++) { var pairs = []; for (var i = 0; i < n / 2; i++) { var a = arr[i], b = arr[n - 1 - i]; pairs.push((r + i) % 2 ? [b, a] : [a, b]); } all.push(pairs); arr.splice(1, 0, arr.pop()); }
  var idx = shuffle(all.map(function (x, i) { return i; })).slice(0, 8); return idx.map(function (i) { return all[i]; });
}
function setupCL(c) {
  var ids = DB.CLUBS.map(function (cl) { return cl.id; }).sort(function (a, b) { return strength(c, b) - strength(c, a); }).slice(0, 36);
  if (c.type === 'tournament' && c.tkind === 'cl' && ids.indexOf(c.clubId) < 0) ids[35] = c.clubId;
  var pots = [[], [], [], []]; ids.forEach(function (id, i) { pots[Math.floor(i / 9)].push(id); });
  var order = []; for (var i = 0; i < 9; i++) for (var p = 0; p < 4; p++) order.push(pots[p][i]);
  c.cl = { teams: ids, fx: swissPairs(order), table: {}, ko: { stage: 0, direct: [], winners: [] }, done: false, winner: null };
  ids.forEach(function (id) { c.cl.table[id] = { p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 }; });
}
function setupCup(c, lg) {
  var teams = (lg === 'ALL' ? DB.CLUBS : DB.clubsOf(lg)).map(function (x) { return x.id; });
  var k = 1; while (k < teams.length) k *= 2;
  c.cup = { league: lg, name: lg === 'ALL' ? 'Striker-Pokal' : DB.LEAGUES[lg].cup, alive: teams, round: 0, size: k, done: false, winner: null, byes: k - teams.length };
}
function setupLeague(c) {
  var ids = DB.clubsOf(c.leagueId).map(function (x) { return x.id; }), rr = roundRobin(shuffle(ids));
  var back = rr.map(function (r) { return r.map(function (p) { return [p[1], p[0]]; }); });
  c.lg = { teams: ids, fx: rr.concat(back), table: {} }; ids.forEach(function (id) { c.lg.table[id] = { p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 }; });
}
function buildCalendar(c) {
  var ev = [];
  if (c.type === 'tournament') {
    if (c.tkind === 'cl') { for (var i = 0; i < 8; i++) ev.push({ k: 'C', i: i }); for (i = 0; i < 5; i++) ev.push({ k: 'K', i: i }); }
    else { var n = Math.round(Math.log(c.cup.size) / Math.LN2); for (i = 0; i < n; i++) ev.push({ k: 'P', i: i }); }
    return ev;
  }
  var all = [], L = c.lg.fx.length;
  for (var l = 0; l < L; l++) all.push({ pos: (l + .5) / L, e: { k: 'L', i: l } });
  if (c.cl) { for (var q = 0; q < 8; q++) all.push({ pos: .06 + q * .055 + .001, e: { k: 'C', i: q } }); for (q = 0; q < 5; q++) all.push({ pos: .52 + q * .1 + .002, e: { k: 'K', i: q } }); }
  var cr = Math.round(Math.log(c.cup.size) / Math.LN2); for (var r = 0; r < cr; r++) all.push({ pos: .14 + r * .2 + .003, e: { k: 'P', i: r } });
  all.sort(function (a, b) { return a.pos - b.pos; }); return all.map(function (x) { return x.e; });
}
C.evName = function (c, e) {
  if (e.k === 'L') return DB.LEAGUES[c.leagueId].name + ' – Spieltag ' + (e.i + 1);
  if (e.k === 'C') return 'Champions League – Ligaphase, Spieltag ' + (e.i + 1) + '/8';
  if (e.k === 'K') return 'Champions League – ' + ['K.o.-Runde Play-offs', 'Achtelfinale', 'Viertelfinale', 'Halbfinale', 'FINALE'][e.i];
  var left = c.cup.size / Math.pow(2, e.i); return c.cup.name + ' – ' + (C.cupNames[left] || 'Runde ' + (e.i + 1));
};
C.isKO = function (e) { return e.k === 'K' || e.k === 'P'; };
function setupSeason(c) {
  setupLeague(c);
  c.cl = null;
  if (c.type === 'tournament') { if (c.tkind === 'cl') setupCL(c); else setupCup(c, c.cupLeague); }
  else { setupCup(c, c.leagueId); var rank = DB.CLUBS.map(function (x) { return x.id; }).sort(function (a, b) { return strength(c, b) - strength(c, a); }).indexOf(c.clubId); if (rank < 36) setupCL(c); }
  c.cal = buildCalendar(c); c.ei = 0; c.curPairs = null; c.sellList = c.sellList || [];
  DB.CLUBS.forEach(function (cl) { if (!(c.type === 'manager' && cl.id === c.clubId && c.lineup)) DB.autoLineup(c.world.squads[cl.id], '4-3-3'); });
  if (c.type !== 'player') { if (c.lineup) reconcileLineup(c, c.world.squads[c.clubId]); else DB.autoLineup(c.world.squads[c.clubId], c.formation); }
  else keepPlayerInXI(c);
}
function keepPlayerInXI(c) {
  var s = c.world.squads[c.clubId], me = s.filter(function (p) { return p.id === c.pid; })[0]; if (!me) return;
  DB.autoLineup(s, c.formation || '4-3-3'); var i = s.indexOf(me);
  if (i > 10) { var j = -1, best = 1e9; for (var k = 1; k < 11; k++) { var q = s[k]; var d = Math.abs(DB.POS[q.pos][0] - DB.POS[me.pos][0]) * 20 + q.ovr * .3; if (q.pos !== 'GK' && d < best) { best = d; j = k; } } if (me.pos !== 'GK' && j >= 0) { s[i] = s[j]; s[j] = me; } }
}

/* Paarungen des aktuellen Termins */
function koPairs(c) {
  var ko = c.cl.ko, st = ko.stage, pairs = [];
  if (st === 0) { var rk = C.sorted(c.cl.table).map(function (x) { return x.id; }); ko.direct = rk.slice(0, 8); var po = rk.slice(8, 24); for (var i = 0; i < 8; i++) pairs.push([po[i], po[15 - i]]); }
  else if (st === 1) { var w = shuffle(ko.winners); for (var j = 0; j < 8; j++) pairs.push([ko.direct[j], w[j]]); }
  else { var w2 = shuffle(ko.winners); for (var k = 0; k < w2.length; k += 2) pairs.push([w2[k], w2[k + 1]]); }
  return pairs;
}
function cupPairs(c) {
  var cp = c.cup, alive = cp.alive.slice().sort(function (a, b) { return strength(c, b) - strength(c, a); }), pairs = [], byes = [];
  if (cp.round === 0 && cp.byes > 0) { byes = alive.slice(0, cp.byes); alive = alive.slice(cp.byes); }
  cp.byeTeams = byes; alive = shuffle(alive); for (var i = 0; i + 1 < alive.length; i += 2) pairs.push([alive[i], alive[i + 1]]);
  return pairs;
}
C.pairsFor = function (c, e) {
  if (c.curPairs && c.curPairs.ei === c.ei) return c.curPairs.pairs;
  var pairs;
  if (e.k === 'L') pairs = c.lg.fx[e.i]; else if (e.k === 'C') pairs = c.cl.fx[e.i]; else if (e.k === 'K') pairs = koPairs(c); else pairs = cupPairs(c);
  c.curPairs = { ei: c.ei, pairs: pairs }; return pairs;
};
C.nextInfo = function (c) {
  if (c.ei >= c.cal.length) return null;
  var e = c.cal[c.ei], pairs = C.pairsFor(c, e), mine = null;
  if (!c.free) pairs.forEach(function (p) { if (p[0] === c.clubId || p[1] === c.clubId) mine = p; });
  return { e: e, name: C.evName(c, e), pairs: pairs, mine: mine, ko: C.isKO(e) };
};

/* Termin abschließen: user = Ergebnis des eigenen Spiels (oder null → simulieren) */
C.finishEvent = function (c, user) {
  var info = C.nextInfo(c); if (!info) return []; var e = info.e, results = [];
  info.pairs.forEach(function (p) {
    if (user && p[0] === user.home && p[1] === user.away) results.push(user);
    else results.push(simMatch(c, p[0], p[1], info.ko));
  });
  results.forEach(function (r) { r.comp = e.k; });
  if (e.k === 'L') results.forEach(function (r) { tblAdd(c.lg.table, r.home, r.score[0], r.score[1]); tblAdd(c.lg.table, r.away, r.score[1], r.score[0]); });
  if (e.k === 'C') results.forEach(function (r) { tblAdd(c.cl.table, r.home, r.score[0], r.score[1]); tblAdd(c.cl.table, r.away, r.score[1], r.score[0]); });
  if (e.k === 'K') { var ko = c.cl.ko; ko.winners = results.map(winnerOf); ko.stage++; if (e.i === 4) { c.cl.done = true; c.cl.winner = ko.winners[0]; addNews(c, '🏆 ' + clubName(c.cl.winner) + ' gewinnt die Champions League!'); } }
  if (e.k === 'P') { var cp = c.cup, win = results.map(winnerOf); cp.alive = win.concat(cp.byeTeams || []); cp.byeTeams = []; cp.round++; if (cp.alive.length === 1) { cp.done = true; cp.winner = cp.alive[0]; addNews(c, '🏆 ' + clubName(cp.winner) + ' gewinnt den ' + cp.name + '!'); } }
  /* Nachrichten zu Ergebnissen */
  results.forEach(function (r) { if (r.home === c.clubId || r.away === c.clubId) { c.matchLog.push({ s: c.season, ev: C.evName(c, e), h: r.home, a: r.away, sc: r.score, pen: r.pen, stats: r.stats || null }); } });
  c.lastResults = results; c.ei++; c.curPairs = null;
  weekly(c, results);
  return results;
};
function weekly(c, results) {
  if (c.type === 'tournament') return;
  /* KI-Transfers */
  if (Math.random() < .55) aiTransfers(c, ri(1, 3));
  /* Jugend-Entwicklung */
  c.youth.forEach(function (y) { if (Math.random() < .35 && y.ovr < y.pot) y.ovr++; });
  /* Spieler-Karriere: Entwicklung */
  if (c.type === 'player') {
    var me = myPlayer(c);
    if (me && !c.free) { c.xp = (c.xp || 0) + 1; var last = results.filter(function (r) { return r.home === c.clubId || r.away === c.clubId; })[0]; if (last && last.player) c.xp += last.player.goals * 2 + last.player.assists; if (c.xp >= 8 && me.ovr < me.pot) { c.xp = 0; me.ovr++; me.value = DB.valueOf(me.ovr, me.age); addNews(c, '📈 Du hast dich verbessert: OVR ' + me.ovr); } }
  }
  /* Verkaufsangebote */
  c.offers = (c.offers || []).filter(function (o) { return o.w >= c.ei - 3; });
  c.sellList.forEach(function (pid) { if (Math.random() < .55) { var p = findInSquad(c, c.clubId, pid); if (!p) return; var buyer = pick(DB.CLUBS.filter(function (x) { return x.id !== c.clubId && x.ovr > p.ovr - 6; })); if (!buyer) return; c.offers.push({ pid: pid, club: buyer.id, fee: Math.round(p.value * rnd(.85, 1.3) * 10) / 10, w: c.ei, kind: 'sale' }); } });
  if (c.type === 'player' && c.pendingOffers && c.pendingOffers.length) c.pendingOffers = c.pendingOffers.filter(function (o) { return o.w >= c.ei - 6; });
}
function findInSquad(c, id, pid) { return c.world.squads[id].filter(function (p) { return p.id === pid; })[0]; }
function myPlayer(c) { return c.pid ? findInSquad(c, c.clubId, c.pid) || null : null; }
C.myPlayer = myPlayer;
function replaceWithYouth(c, clubId, idx, pos) {
  var club = DB.club(clubId), p = DB.newPlayer({ pos: pos, ovr: club.ovr - 12 + ri(-3, 3), age: ri(18, 22) }); p.num = c.world.squads[clubId][idx].num; return p;
}
function aiTransfers(c, n) {
  for (var k = 0; k < n; k++) {
    var buyer = pick(DB.CLUBS), seller = pick(DB.CLUBS.filter(function (x) { return x.id !== buyer.id; }));
    if (buyer.id === c.clubId || seller.id === c.clubId) continue;
    var ss = c.world.squads[seller.id], cand = ss.slice(0, 20).filter(function (p) { return p.ovr >= buyer.ovr - 8 && p.ovr <= buyer.ovr + 6 && !p.loan && p.id !== c.pid; });
    if (!cand.length) continue; var p = pick(cand), i = ss.indexOf(p), bs = c.world.squads[buyer.id];
    var wi = bs.length - 1; for (var j = bs.length - 1; j > 15; j--) { if (bs[j].ovr < bs[wi].ovr) wi = j; } if (wi < 20) wi = bs.length - 1; if (bs[wi].id === c.pid) continue;
    var out = bs[wi]; c.world.freeAgents.push(out); if (c.world.freeAgents.length > 40) c.world.freeAgents.shift();
    var oldNum = p.num; p.num = out.num; bs[wi] = p; ss[i] = replaceWithYouth(c, seller.id, i, p.pos); ss[i].num = oldNum; DB.autoLineup(bs, '4-3-3'); DB.autoLineup(ss, '4-3-3');
    addNews(c, '🔁 Transfer: ' + p.name + ' (' + p.pos + ', ' + p.ovr + ') wechselt von ' + seller.short + ' zu ' + buyer.short + ' für ' + money(Math.round(p.value * 1.1 * 10) / 10));
  }
}

/* ---------------- Neue Karrieren ---------------- */
function baseCareer(type, clubId, name) {
  var c = { v: 1, type: type, name: name, clubId: clubId, leagueId: DB.club(clubId).league, season: 1, ei: 0, cal: [], budget: clubBudget(DB.club(clubId)), world: DB.makeWorld(), news: [], offers: [], youth: [], scout: [], loans: [], history: [], matchLog: [], formation: '4-3-3', mentality: 2, sellList: [], free: false, pid: null, xp: 0, created: Date.now() };
  DB.world = c.world; return c;
}
C.newManager = function (clubId, name) {
  var c = baseCareer('manager', clubId, name || 'Manager'); C.state = c; c.manager = name;
  for (var i = 0; i < 4; i++) { var y = DB.newPlayer({ pos: pick(['CM', 'ST', 'CB', 'LW', 'RW', 'GK', 'CAM', 'LB']), ovr: ri(46, 60), age: ri(14, 17), pot: ri(70, 90) }); c.youth.push(y); }
  setupSeason(c); addNews(c, 'Willkommen bei ' + clubName(clubId) + '! Die Saison beginnt.'); return c;
};
C.newPlayerCareer = function (clubId, p) {
  var c = baseCareer('player', clubId, p.name); C.state = c; c.pid = p.id;
  var s = c.world.squads[clubId], idx = 0, best = 1e9; for (var i = 1; i < 11; i++) { var d = Math.abs(DB.POS[s[i].pos][0] - DB.POS[p.pos][0]) * 20 + s[i].ovr * .1; if (s[i].pos !== 'GK' && d < best) { best = d; idx = i; } }
  if (p.pos === 'GK') idx = 0; p.years = 4; p.wage = DB.wageOf(p.ovr); p.value = DB.valueOf(p.ovr, p.age);
  var old = s[idx]; s[idx] = p; c.world.freeAgents.push(old);
  setupSeason(c); addNews(c, 'Dein Weg beginnt bei ' + clubName(clubId) + '. Zeig, was du kannst!'); return c;
};
C.newTournament = function (kind, clubId, lg) {
  var club = DB.club(clubId), c = baseCareer('tournament', clubId, kind === 'cl' ? 'Champions League' : DB.LEAGUES[lg].cup);
  c.tkind = kind; c.cupLeague = lg; C.state = c; setupSeason(c); return c;
};

/* ---------------- Match-Konfiguration ---------------- */
C.buildMatchCfg = function (c, info) {
  var pair = info.mine, userHome = pair[0] === c.clubId, hid = pair[0], aid = pair[1];
  var tods = ['day', 'day', 'evening', 'night', 'night'], wx = ['clear', 'clear', 'clear', 'cloud', 'rain', 'clear', 'fog', 'snow'];
  function side(id, user) {
    var s = c.world.squads[id], f = '4-3-3';
    if (user && c.type !== 'player') f = c.formation; else { f = pick(['4-3-3', '4-4-2', '4-2-3-1']); }
    if (!user || c.type === 'player') { DB.autoLineup(s, f); if (user && c.type === 'player') { keepPlayerInXI(c); } }
    return { club: DB.club(id), squad: s, lineup: user && c.type === 'manager' ? c.lineup : null, formation: f, mentality: user ? c.mentality : pick([1, 2, 2, 3]), kit: userHome === user ? 'home' : 'away', user: user };
  }
  var home = side(hid, userHome), away = side(aid, !userHome);
  if (!userHome) { home.kit = 'home'; away.kit = 'away'; } else { home.kit = 'home'; away.kit = 'away'; }
  var cfg = { home: home, away: away, stadium: DB.stadiumFor(DB.club(hid)), tod: pick(tods), weather: pick(wx), difficulty: c.difficulty || 5, halfMin: c.halfMin || 4, zoom: c.zoom || 1, knockout: info.ko, userIsHome: userHome, career: true, lockTactics: c.type === 'player', title: info.name };
  if (c.type === 'player') cfg.controlled = c.pid;
  return cfg;
};
/* Das Hub kann Home/Away-Rollen vertauschen: userTeam ist immer Team 0 in der Engine → wir lassen den User stets als "Team 0" spielen */
C.engineCfg = function (cfg) {
  var userHome = cfg.userIsHome, c = Object.assign({}, cfg);
  if (!userHome) { c.home = cfg.away; c.away = cfg.home; c.swapped = true; }
  return c;
};
C.afterMatch = function (c, res, cfg) {
  var userId = c.clubId, r;
  if (cfg.swapped) { r = { home: res.away, away: res.home, score: [res.score[1], res.score[0]], pen: res.pen ? [res.pen[1], res.pen[0]] : null, goals: res.goals.map(function (g) { var x = Object.assign({}, g); x.team = 1 - g.team; return x; }), cards: res.cards, stats: [res.stats[1], res.stats[0]], player: res.player }; }
  else r = { home: res.home, away: res.away, score: res.score, pen: res.pen, goals: res.goals, cards: res.cards, stats: res.stats, player: res.player };
  /* Bei vertauschten Rollen ist res.home = Engine-Team 0 = User; für C.finishEvent brauchen wir Liga-Orientierung */
  if (cfg.swapped) { r.home = res.away; r.away = res.home; }
  r.userSide = cfg.swapped ? 1 : 0;
  var info = C.nextInfo(c); var results = C.finishEvent(c, r);
  if (c.type === 'player' && res.player) { var me = myPlayer(c); if (me) { me.st.g += 0; } }
  return { results: results, mine: r };
};
C.simulateNext = function (c) { return C.finishEvent(c, null); };
C.seasonDone = function (c) { return c.ei >= c.cal.length; };

/* ---------------- Saisonende ---------------- */
C.endSeason = function (c) {
  var sum = { season: c.season, club: clubName(c.clubId), league: null, pos: null, cl: null, cup: null, top: null, wages: 0, revenue: 0, lines: [] };
  if (c.type !== 'tournament') {
    var tb = C.sorted(c.lg.table); sum.pos = tb.map(function (x) { return x.id; }).indexOf(c.clubId) + 1; sum.league = DB.LEAGUES[c.leagueId].name; sum.champ = tb[0].id;
    sum.lines.push(DB.LEAGUES[c.leagueId].name + ': Platz ' + sum.pos + ' (Meister: ' + clubName(tb[0].id) + ')');
    if (c.cl) sum.lines.push('Champions League: ' + (c.cl.winner ? 'Sieger ' + clubName(c.cl.winner) : '—'));
    if (c.cup) sum.lines.push(c.cup.name + ': ' + (c.cup.winner ? 'Sieger ' + clubName(c.cup.winner) : '—') + (c.cup.alive.indexOf(c.clubId) < 0 ? ' (ausgeschieden)' : ''));
    var all = []; for (var id in c.world.squads) c.world.squads[id].forEach(function (p) { all.push({ p: p, club: id }); });
    all.sort(function (a, b) { return b.p.st.g - a.p.st.g; }); sum.top = all[0] && all[0].p.st.g ? all[0].p.name + ' (' + all[0].p.st.g + ' Tore)' : '—'; sum.lines.push('Torschützenkönig: ' + sum.top);
    if (c.type === 'manager') {
      var wages = c.world.squads[c.clubId].reduce(function (a, p) { return a + p.wage * 52 / 1000; }, 0), rev = 45 + (DB.club(c.clubId).ovr - 70) * 5 + Math.max(0, 14 - sum.pos) * 2.2 + (c.cl ? 20 : 0);
      c.budget = Math.round((c.budget + rev - wages) * 10) / 10; sum.wages = Math.round(wages); sum.revenue = Math.round(rev); sum.lines.push('Einnahmen ' + money(sum.revenue) + ' · Gehälter ' + money(sum.wages) + ' → Budget ' + money(c.budget));
    }
    c.history.push({ season: c.season, pos: sum.pos, champ: clubName(tb[0].id), cl: c.cl && c.cl.winner ? clubName(c.cl.winner) : null, cup: c.cup && c.cup.winner ? clubName(c.cup.winner) : null, top: sum.top });
  }
  c.summary = sum;
  return sum;
};
C.startNextSeason = function (c) {
  /* Leihen zurück */
  c.loans.forEach(function (l) { if (l.dir === 'p-out') { var q = c.world.squads[l.to], me = q.filter(function (x) { return x.id === l.pid; })[0]; if (me) { q[q.indexOf(me)] = replaceWithYouth(c, l.to, q.indexOf(me), me.pos); me.loan = 0; c.world.squads[l.from].push(me); c.clubId = l.from; c.leagueId = DB.club(l.from).league; } return; } var tsq = c.world.squads[l.to], p = tsq.filter(function (x) { return x.id === l.pid; })[0]; if (p) { var i = tsq.indexOf(p); tsq[i] = replaceWithYouth(c, l.to, i, p.pos); p.loan = 0; var home = c.world.squads[l.from]; if (l.from === c.clubId && l.dir === 'out') home.push(p); } });
  c.loans.forEach(function (l) { if (l.dir === 'p-out') return; if (l.dir === 'in') { var usq = c.world.squads[c.clubId], p = usq.filter(function (x) { return x.id === l.pid; })[0]; if (p) { usq.splice(usq.indexOf(p), 1); p.loan = 0; var oq = c.world.squads[l.from]; oq.push(p); } } });
  c.loans = [];
  /* Alterung / Entwicklung */
  for (var id in c.world.squads) {
    var s = c.world.squads[id];
    for (var i = 0; i < s.length; i++) {
      var p = s[i]; p.age++;
      var d = p.age <= 21 ? ri(1, 4) : p.age <= 25 ? ri(0, 2) : p.age <= 29 ? ri(-1, 1) : p.age <= 33 ? -ri(0, 2) : -ri(1, 3);
      if (p.id === c.pid) d = p.age <= 24 ? ri(1, 4) : ri(0, 2);
      p.ovr = clamp(p.ovr + d, 40, 95); if (p.ovr > p.pot) p.pot = p.ovr; p.value = DB.valueOf(p.ovr, p.age); p.wage = Math.max(p.wage, DB.wageOf(p.ovr - 4)); p.years--; p.st = { g: 0, a: 0, app: 0, y: 0, r: 0, cs: 0 };
      var user = id === c.clubId;
      if (p.age >= 37 && p.id !== c.pid) { if (user && c.type === 'manager') addNews(c, '🎩 ' + p.name + ' beendet seine Karriere.'); s[i] = replaceWithYouth(c, id, i, p.pos); continue; }
      if (p.years <= 0) {
        if (user && c.type === 'manager') { addNews(c, '📄 Vertrag ausgelaufen: ' + p.name + ' verlässt den Verein.'); c.world.freeAgents.push(p); s[i] = replaceWithYouth(c, id, i, p.pos); }
        else if (user && c.type === 'player' && p.id === c.pid) { /* Spieler-Karriere: wird unten behandelt */ }
        else p.years = ri(2, 4);
      }
    }
  }
  c.world.freeAgents.forEach(function (p) { p.years = 1; p.st = { g: 0, a: 0, app: 0, y: 0, r: 0, cs: 0 }; });
  c.youth.forEach(function (y) { y.age++; y.ovr = clamp(y.ovr + ri(1, 5), 40, y.pot); y.value = DB.valueOf(y.ovr, y.age); });
  c.season++; c.offers = []; c.sellList = [];
  if (c.type === 'player') {
    var me = myPlayer(c);
    if (me && me.years <= 0) { C.terminate(c, true); addNews(c, '📄 Dein Vertrag ist ausgelaufen – du bist ablösefrei.'); }
    else if (me && c.pendingClub) { var pc = c.pendingClub; c.pendingClub = null; C.moveTo(c, pc.clubId, pc.wage, pc.years); }
  }
  setupSeason(c);
  addNews(c, 'Saison ' + c.season + ' beginnt.');
};

/* ---------------- Verträge / Transfers (Manager) ---------------- */
C.wageAsk = function (p) { return Math.round(DB.wageOf(p.ovr) * (1.06 + Math.max(0, p.pot - p.ovr) * .004)); };
C.askingPrice = function (c, entry) {
  if (!entry.club) return 0; var s = c.world.squads[entry.club], top = s.slice().sort(function (a, b) { return b.ovr - a.ovr; }).indexOf(entry.p) < 3;
  return Math.round(entry.p.value * (1.12 + (top ? .35 : 0) + (entry.p.age < 23 ? .1 : 0)) * 10) / 10;
};
C.market = function (c, f) {
  f = f || {}; var out = [];
  for (var id in c.world.squads) { if (id === c.clubId) continue; if (f.league && DB.club(id).league !== f.league) continue; c.world.squads[id].forEach(function (p) { if (p.loan) return; out.push({ p: p, club: id }); }); }
  c.world.freeAgents.forEach(function (p) { out.push({ p: p, club: null }); });
  out = out.filter(function (e) { var p = e.p; return (!f.pos || p.pos === f.pos) && (!f.name || p.name.toLowerCase().indexOf(f.name.toLowerCase()) >= 0) && (!f.free || !e.club) && (!f.maxAge || p.age <= f.maxAge) && (!f.minOvr || p.ovr >= f.minOvr); });
  return out.sort(function (a, b) { return b.p.ovr - a.p.ovr; }).slice(0, 60);
};
C.feeResponse = function (c, entry, offer) {
  var ask = C.askingPrice(c, entry); if (!entry.club) return { res: 'accept', ask: 0 };
  var ratio = offer / Math.max(.1, ask);
  if (ratio >= 1) return { res: 'accept', ask: ask };
  if (ratio >= .86) return { res: 'counter', ask: ask, counter: Math.round(ask * (.96 + Math.random() * .04) * 10) / 10 };
  return { res: 'reject', ask: ask };
};
C.wageResponse = function (p, wage, years) {
  var ask = C.wageAsk(p), r = wage / ask; if (years < 1 || years > 5) return { res: 'reject', ask: ask };
  if (r >= .97) return { res: 'accept', ask: ask }; if (r >= .82) return { res: 'counter', ask: ask, counter: Math.round(ask * .98) }; return { res: 'reject', ask: ask };
};
function freeNum(s) { for (var n = 2; n < 99; n++) if (!s.some(function (p) { return p.num === n; })) return n; return 99; }
C.completeBuy = function (c, entry, fee, wage, years, loan) {
  var p = entry.p, us = c.world.squads[c.clubId];
  if (entry.club) { var ss = c.world.squads[entry.club], i = ss.indexOf(p); ss[i] = replaceWithYouth(c, entry.club, i, p.pos); DB.autoLineup(ss, '4-3-3'); }
  else c.world.freeAgents.splice(c.world.freeAgents.indexOf(p), 1);
  p.num = freeNum(us); p.wage = wage; p.years = years; us.push(p); c.budget = Math.round((c.budget - fee) * 10) / 10;
  if (loan) { p.loan = 1; c.loans.push({ pid: p.id, from: entry.club, to: c.clubId, dir: 'in' }); }
  addNews(c, '✅ Neuzugang: ' + p.name + ' (' + p.pos + ', ' + p.ovr + ') ' + (loan ? 'auf Leihbasis' : 'für ' + money(fee)));
  return p;
};
function reconcileLineup(c, squad) {
  if (!c.lineup) { DB.autoLineup(squad, c.formation); return; }
  var chosen = c.lineup.map(function (id) { return squad.filter(function (p) { return p.id === id; })[0]; });
  var rest = squad.filter(function (p) { return chosen.indexOf(p) < 0; }).sort(function (a, b) { return b.ovr - a.ovr; });
  chosen = chosen.map(function (p) { return p || rest.shift(); });
  if (chosen.some(function (p) { return !p; })) { c.lineup = null; DB.autoLineup(squad, c.formation); return; }
  var ordered = chosen.concat(squad.filter(function (p) { return chosen.indexOf(p) < 0; }));
  squad.splice.apply(squad, [0, squad.length].concat(ordered));
  c.lineup = chosen.map(function (p) { return p.id; });
}
C.acceptOffer = function (c, o) {
  var us = c.world.squads[c.clubId], p = us.filter(function (x) { return x.id === o.pid; })[0]; if (!p) return false;
  us.splice(us.indexOf(p), 1); c.budget = Math.round((c.budget + o.fee) * 10) / 10;
  var bs = c.world.squads[o.club]; p.num = freeNum(bs); bs.push(p); if (bs.length > 28) { var wi = bs.length - 2; bs.splice(wi, 1); }
  c.sellList = c.sellList.filter(function (x) { return x !== o.pid; }); c.offers = c.offers.filter(function (x) { return x !== o; });
  reconcileLineup(c, us); addNews(c, '💰 Verkauf: ' + p.name + ' wechselt zu ' + clubName(o.club) + ' für ' + money(o.fee)); return true;
};
C.loanOut = function (c, p) {
  var buyer = pick(DB.CLUBS.filter(function (x) { return x.id !== c.clubId && x.ovr < DB.club(c.clubId).ovr + 2; })), us = c.world.squads[c.clubId];
  us.splice(us.indexOf(p), 1); var bs = c.world.squads[buyer.id]; p.loan = 1; bs.push(p); c.loans.push({ pid: p.id, from: c.clubId, to: buyer.id, dir: 'out' });
  c.budget = Math.round((c.budget + p.value * .05) * 10) / 10; addNews(c, '↗ ' + p.name + ' wird an ' + buyer.name + ' verliehen.'); return buyer;
};
C.extend = function (c, p, wage, years) { p.wage = wage; p.years = years; addNews(c, '✍ ' + p.name + ' verlängert bis +' + years + ' Jahre (' + wage + ' Tsd €/Woche).'); };

/* Jugend */
C.scout = function (c) {
  if (c.budget < 1.5) return false; c.budget = Math.round((c.budget - 1.5) * 10) / 10;
  c.scout = []; for (var i = 0; i < 3; i++) c.scout.push(DB.newPlayer({ pos: pick(['GK', 'CB', 'RB', 'LB', 'CDM', 'CM', 'CAM', 'LW', 'RW', 'ST']), ovr: ri(42, 62), age: ri(14, 17), pot: ri(68, 92), salt: 'y' + Math.random() }));
  return true;
};
C.promote = function (c, y) {
  if (y.age < 16) return { ok: false, msg: 'Regel: Jugendspieler dürfen erst ab 16 Jahren in den Profikader! ' + y.name + ' ist erst ' + y.age + '.' };
  c.youth.splice(c.youth.indexOf(y), 1); var us = c.world.squads[c.clubId]; y.num = freeNum(us); y.years = 3; y.wage = DB.wageOf(y.ovr); us.push(y);
  addNews(c, '🌱 ' + y.name + ' wurde in den Profikader befördert.'); return { ok: true, msg: y.name + ' gehört jetzt zum Profikader.' };
};

/* ---------------- Spieler-Karriere: Verträge & Angebote ---------------- */
C.genOffers = function (c, why) {
  var me = myPlayer(c), ovr = me ? me.ovr : c.freeP.ovr, p = me || c.freeP, offers = [];
  var cands = shuffle(DB.CLUBS.filter(function (x) { return x.id !== c.clubId && x.ovr >= ovr - 4 && x.ovr <= ovr + 14; })).slice(0, why === 'loan' ? 3 : 4);
  if (why === 'free') cands = shuffle(DB.CLUBS.filter(function (x) { return x.ovr >= ovr - 6 && x.ovr <= ovr + 12; })).slice(0, 5);
  cands.forEach(function (cl) {
    var role = cl.ovr > ovr + 8 ? 'Joker' : cl.ovr > ovr + 3 ? 'Rotation' : 'Stammspieler';
    offers.push({ clubId: cl.id, wage: Math.round(DB.wageOf(ovr) * rnd(.9, 1.5) * (why === 'loan' ? .6 : 1)), years: why === 'loan' ? 1 : ri(2, 5), role: role, kind: why, w: c.ei });
  });
  return offers;
};
C.terminate = function (c, expired) {
  var s = c.world.squads[c.clubId], me = myPlayer(c); if (!me) return;
  var i = s.indexOf(me); s[i] = replaceWithYouth(c, c.clubId, i, me.pos); c.freeP = me; c.free = true; c.world.freeAgents.push(me);
  c.pendingOffers = C.genOffers(c, 'free'); addNews(c, '🆓 Du bist ablösefrei. ' + c.pendingOffers.length + ' Vereine haben Interesse.');
};
C.moveTo = function (c, clubId, wage, years, loan) {
  var me = myPlayer(c) || c.freeP, oldLeague = c.leagueId;
  if (!c.free) { var s = c.world.squads[c.clubId], i = s.indexOf(me); if (i >= 0) s[i] = replaceWithYouth(c, c.clubId, i, me.pos); }
  else { var fi = c.world.freeAgents.indexOf(me); if (fi >= 0) c.world.freeAgents.splice(fi, 1); }
  var ns = c.world.squads[clubId], idx = 0, best = 1e9;
  for (var k = 1; k < 11; k++) { var d = Math.abs(DB.POS[ns[k].pos][0] - DB.POS[me.pos][0]) * 20 + ns[k].ovr * .1; if (ns[k].pos !== 'GK' && d < best) { best = d; idx = k; } } if (me.pos === 'GK') idx = 0;
  var out = ns[idx]; me.num = out.num; me.wage = wage; me.years = years; ns[idx] = me; c.world.freeAgents.push(out);
  if (loan) { me.loan = 1; c.loans.push({ pid: me.id, from: c.clubId, to: clubId, dir: 'p-out' }); }
  c.clubId = clubId; c.leagueId = DB.club(clubId).league; c.free = false; c.freeP = null; c.pendingOffers = [];
  addNews(c, '🔁 Neuer Verein: ' + clubName(clubId) + (loan ? ' (Leihe)' : ''));
  if (c.leagueId !== oldLeague || !c.lg) setupSeason(c); else { keepPlayerInXI(c); c.curPairs = null; }
};

/* ====================== Teil B: Karriere-Oberfläche ====================== */
var UI = function () { return S27.UI; };
function badge(club, big) { var k = club.kits.home; return h('i', { class: 'badge' + (big ? ' big' : ''), style: 'background:' + k.shirt + ';color:' + S27.World.contrast(k.shirt) + ';border-color:' + k.shorts }, club.short.slice(0, 3)); }
function table(cols, rows, cls) { return h('table', { class: 'tbl ' + (cls || '') }, h('thead', null, h('tr', null, cols.map(function (c) { return h('th', null, c); }))), h('tbody', null, rows)); }
function tr(cells, cls, click) { return h('tr', { class: cls || '', onclick: click }, cells.map(function (c) { return h('td', null, c); })); }
function btn(t, fn, cls) { return h('button', { class: 'btn ' + (cls || ''), onclick: function () { Au.sfx('click'); fn(); } }, t); }
function ovrTag(o) { return h('span', { class: 'ovr', style: 'background:' + (o >= 85 ? '#2cff05' : o >= 78 ? '#9be000' : o >= 70 ? '#ffd60a' : '#ff9a3c') }, o); }
C.ovrTag = ovrTag; C.badge = badge;

/* --------------- Dashboard --------------- */
C.hubScreen = function (tab) {
  var c = C.state; if (!c) return UI().mainMenu();
  UI().bg('menu');
  var isP = c.type === 'player', isT = c.type === 'tournament';
  tab = tab || c.tab || 'overview'; if (isP && tab === 'squad') tab = 'overview'; c.tab = tab;
  var tabs = isT ? [['overview', 'ÜBERSICHT'], ['tables', 'TABELLEN']] : isP ? [['overview', 'ÜBERSICHT'], ['me', 'MEIN SPIELER'], ['tables', 'TABELLEN'], ['contract', 'VERTRAG & WECHSEL'], ['stats', 'STATISTIK']] : [['overview', 'ÜBERSICHT'], ['squad', 'TEAM-MANAGEMENT / AUFSTELLUNG'], ['tables', 'TABELLEN'], ['market', 'TRANSFERMARKT'], ['youth', 'JUGEND'], ['contracts', 'VERTRÄGE'], ['stats', 'STATISTIK']];
  var club = DB.club(c.clubId), body = h('div', { class: 'career-body' });
  var views = { overview: vOverview, squad: vSquad, tables: vTables, market: vMarket, youth: vYouth, contracts: vContracts, stats: vStats, me: vMe, contract: vContract };
  body.appendChild(views[tab === 'contract' ? 'contract' : tab](c));
  var root = h('div', { class: 'screen career-screen' },
    h('div', { class: 'career-head' }, badge(club, true), h('div', { class: 'ch-title' }, h('b', null, isT ? c.name : c.name + (isP ? '' : ' · ' + club.name)), h('small', null, (isP ? 'Spieler-Karriere · ' + club.name : isT ? 'Turnier · ' + club.name : 'Manager-Karriere') + ' · Saison ' + c.season + ' · Termin ' + Math.min(c.ei + 1, c.cal.length) + '/' + c.cal.length)),
      c.type === 'manager' ? h('div', { class: 'ch-budget' }, 'Budget ', h('b', null, money(c.budget))) : null,
      h('div', { class: 'ch-actions' }, !isT ? btn('💾 Speichern', function () { UI().notify(C.save(c.slot || firstFree(c.type)) ? 'Spielstand gespeichert (Slot ' + c.slot + ')' : 'Fehler'); }) : btn('💾 Speichern', function () { C.save(c.slot || 1); UI().notify('Gespeichert'); }), btn('⬇ Export', function () { C.exportJSON(); }), btn('Karriere beenden', C.endCareer, 'danger'), btn('Hauptmenü', function () { C.save(c.slot || firstFree(c.type)); C.exit(); UI().mainMenu(); }, 'ghost'))),
    h('div', { class: 'tabs' }, tabs.map(function (t) { return h('button', { class: 'tab' + (t[0] === tab ? ' on' : ''), onclick: function () { Au.sfx('click'); C.hubScreen(t[0]); } }, t[1]); })), body);
  UI().screen(root);
  if (c.previewCleanup) { c.previewCleanup(); c.previewCleanup = null; }
  if (tab === 'me') setupPlayerPreview(c, root);
};
function firstFree(type) { var s = C.listSlots(type).filter(function (x) { return !x.meta; })[0]; return s ? s.slot : 1; }

function resultLine(r, c) {
  var hc = DB.club(r.home), ac = DB.club(r.away), mine = r.home === c.clubId || r.away === c.clubId;
  return h('div', { class: 'res' + (mine ? ' mine' : '') }, h('span', { class: 'rh' }, hc.short), h('b', null, r.score[0] + ' : ' + r.score[1] + (r.pen ? ' (n.E.)' : '')), h('span', { class: 'ra' }, ac.short));
}
function vOverview(c) {
  var info = C.nextInfo(c), isP = c.type === 'player', left = h('div', { class: 'card' });
  if (!info) {
    left.appendChild(h('h3', null, 'SAISON BEENDET'));
    left.appendChild(btn(c.type === 'tournament' ? 'TURNIER ABSCHLIESSEN' : 'SAISONABSCHLUSS ANZEIGEN', function () { seasonEndScreen(); }, 'primary big'));
  } else {
    left.appendChild(h('h3', null, 'NÄCHSTER TERMIN')); left.appendChild(h('div', { class: 'ev-name' }, info.name));
    if (info.mine) {
      var hc = DB.club(info.mine[0]), ac = DB.club(info.mine[1]);
      left.appendChild(h('div', { class: 'vs' }, badge(hc, true), h('b', null, hc.name), h('span', null, 'vs'), h('b', null, ac.name), badge(ac, true)));
      left.appendChild(h('div', { class: 'muted' }, info.ko ? 'K.o.-Spiel – bei Unentschieden Elfmeterschießen' : 'Heimvorteil: ' + (info.mine[0] === c.clubId ? 'Du' : ac.name)));
      left.appendChild(h('div', { class: 'row' }, btn(isP ? '▶ SPIELEN (dein Spieler)' : '▶ SPIELEN', function () { C.play(); }, 'primary big'), btn('⏩ Simulieren', function () { simulateAndShow(); })));
    } else {
      left.appendChild(h('div', { class: 'muted' }, c.free ? 'Du bist vereinslos – die Woche wird simuliert.' : info.ko ? 'Dein Verein ist in diesem Wettbewerb nicht mehr dabei bzw. hat ein Freilos.' : 'Dein Verein hat in diesem Termin kein Spiel.'));
      left.appendChild(btn('⏩ TERMIN SIMULIEREN', function () { simulateAndShow(); }, 'primary big'));
    }
  }
  var tt = c.type === 'tournament' && c.cl ? c.cl.table : c.lg.table, table1 = C.sorted(tt).slice(0, 8);
  var right = h('div', { class: 'card' }, h('h3', null, c.type === 'tournament' ? (c.cl ? 'CHAMPIONS LEAGUE – Top 8' : c.cup.name + ' – verbleibende Teams: ' + c.cup.alive.length) : DB.LEAGUES[c.leagueId].name), c.type === 'tournament' && !c.cl ? h('div', { class: 'chips' }, c.cup.alive.map(function (id) { return h('span', { class: 'chip' + (id === c.clubId ? ' on' : '') }, DB.club(id).short); })) : table(['#', 'Verein', 'Sp', 'Diff', 'Pkt'], table1.map(function (r, i) { return tr([i + 1, DB.club(r.id).short, r.p, r.gd, h('b', null, r.pts)], r.id === c.clubId ? 'me' : ''); })));
  var res = h('div', { class: 'card' }, h('h3', null, 'LETZTE ERGEBNISSE'), (c.lastResults || []).slice(0, 8).map(function (r) { return resultLine(r, c); }), (c.lastResults || []).length ? null : h('div', { class: 'muted' }, 'Noch keine Spiele.'));
  var news = h('div', { class: 'card' }, h('h3', null, 'NEUIGKEITEN'), c.news.slice(0, 7).map(function (n) { return h('div', { class: 'news' }, n.t); }));
  var warn = [];
  if (c.type === 'manager') { var ex = c.world.squads[c.clubId].filter(function (p) { return p.years <= 1; }).length; if (ex) warn.push(h('div', { class: 'warn' }, '⚠ ' + ex + ' Verträge laufen am Saisonende aus (Tab VERTRÄGE).')); if (c.offers.length) warn.push(h('div', { class: 'warn' }, '💰 ' + c.offers.length + ' Verkaufsangebot(e) im Transfermarkt.')); }
  if (isP && c.free) warn.push(h('div', { class: 'warn' }, '🆓 Du bist ablösefrei – wähle ein Angebot im Tab VERTRAG & WECHSEL.'));
  if (isP && c.pendingOffers && c.pendingOffers.length && !c.free) warn.push(h('div', { class: 'warn' }, '📨 Du hast offene Vereinsangebote.'));
  return h('div', { class: 'grid2' }, h('div', null, warn, left, res), h('div', null, right, news));
}
function simulateAndShow() {
  var c = C.state, info = C.nextInfo(c), res = C.simulateNext(c);
  var rows = res.map(function (r) { return resultLine(r, c); });
  var m = UI().modal(info.name + ' – Ergebnisse', h('div', { class: 'res-list' }, rows), [{ t: 'Weiter', primary: true, fn: function () { C.save(c.slot || firstFree(c.type)); C.hubScreen('overview'); } }]);
}

/* --------------- Kader --------------- */
function vSquad(c) {
  var s = c.world.squads[c.clubId], rows = s.map(function (p, i) {
    var act = [];
    if (i >= 0) { act.push(btn('Verkaufen', function () { if (c.sellList.indexOf(p.id) < 0) c.sellList.push(p.id); UI().notify(p.name + ' steht zum Verkauf – Angebote folgen in den nächsten Wochen.'); }, 'mini')); act.push(btn('Verleihen', function () { if (s.length <= 20) return UI().notify('Kader zu klein (min. 20 Spieler).'); var b = C.loanOut(c, p); reconcileLineup(c, s); UI().notify(p.name + ' ist an ' + b.name + ' verliehen.'); C.hubScreen('squad'); }, 'mini')); }
    return tr([p.num, p.pos, p.name + (p.loan ? ' (Leihe)' : '') + (c.sellList.indexOf(p.id) >= 0 ? ' 💰' : ''), p.age, ovrTag(p.ovr), p.pot, money(p.value), p.wage + 'k', p.years + 'J', p.st.g + '/' + p.st.a, h('div', { class: 'acts' }, act)], i < 11 ? 'xi' : i < 20 ? 'bench' : '');
  });
  var box = { squad: s, lineup: c.lineup || DB.arrange(s.slice(0, 11), c.formation).map(function (p) { return p.id; }), formation: c.formation, mentality: c.mentality, club: DB.club(c.clubId) };
  return h('div', null, h('div', { class: 'row' }, btn('⚙ Aufstellung & Taktik bearbeiten', function () { UI().modal('Aufstellung & Taktik', S27.teamPanel(box, { allowReserve: true, onChange: function () { c.formation = box.formation; c.mentality = box.mentality; c.lineup = box.lineup.slice(); } }), [{ t: 'Fertig', primary: true, fn: function () { c.formation = box.formation; c.mentality = box.mentality; c.lineup = box.lineup.slice(); C.save(c.slot || firstFree(c.type)); C.hubScreen('squad'); } }], true); }, 'primary'), h('span', { class: 'muted' }, 'Formation ' + c.formation + ' · Mentalität ' + DB.MENTALITY[c.mentality].name + ' · Startelf (grün) / Bank / Reserve')),
    table(['Nr', 'Pos', 'Name', 'Alter', 'OVR', 'POT', 'Wert', 'Gehalt', 'Vertrag', 'T/V', ''], rows, 'squad'));
}

/* --------------- Tabellen --------------- */
function tableRows(c, t, hi, marks) {
  return C.sorted(t).map(function (r, i) { return tr([i + 1, h('span', { class: 'tn' }, badge(DB.club(r.id)), DB.club(r.id).name), r.p, r.w, r.d, r.l, r.gf + ':' + r.ga, r.gd, h('b', null, r.pts)], (r.id === c.clubId ? 'me ' : '') + (marks ? marks(i) : '')); });
}
function vTables(c) {
  var out = h('div', { class: 'grid2' });
  if (c.type !== 'tournament') out.appendChild(h('div', { class: 'card' }, h('h3', null, DB.LEAGUES[c.leagueId].name), table(['#', 'Verein', 'Sp', 'S', 'U', 'N', 'Tore', 'Diff', 'Pkt'], tableRows(c, c.lg.table))));
  var right = h('div');
  if (c.cl) {
    right.appendChild(h('div', { class: 'card' }, h('h3', null, 'CHAMPIONS LEAGUE – Ligaphase (36 Teams · Schweizer Modell · 8 Spieltage)'), h('div', { class: 'muted' }, 'Platz 1–8: Achtelfinale · 9–24: K.o.-Play-offs · ab 25: ausgeschieden'),
      h('div', { class: 'scroll' }, table(['#', 'Verein', 'Sp', 'S', 'U', 'N', 'Tore', 'Diff', 'Pkt'], tableRows(c, c.cl.table, function (i) { return i < 8 ? 'q1' : i < 24 ? 'q2' : 'q3'; }))),
      c.cl.winner ? h('div', { class: 'news' }, '🏆 Sieger: ' + clubName(c.cl.winner)) : (c.cl.ko.stage > 0 ? h('div', { class: 'news' }, 'K.o.-Runde läuft (Einzelspiele). Verbleibende Teams: ' + (c.cl.ko.winners.length + (c.cl.ko.stage === 1 ? 8 : 0))) : null)));
  }
  var cp = c.cup; if (!cp) { out.appendChild(right); return out; }
  var ccard = h('div', { class: 'card' }, h('h3', null, cp.name), h('div', { class: 'muted' }, 'K.o.-System, ' + cp.alive.length + ' Teams im Wettbewerb' + (cp.byes ? ' (Freilose für die Top-' + cp.byes + ')' : '')),
    cp.winner ? h('div', { class: 'news' }, '🏆 Sieger: ' + clubName(cp.winner)) : h('div', { class: 'chips' }, cp.alive.map(function (id) { return h('span', { class: 'chip' + (id === c.clubId ? ' on' : '') }, DB.club(id).short); })));
  right.appendChild(ccard); out.appendChild(right); return out;
}

/* --------------- Transfermarkt --------------- */
var mf = { pos: '', name: '', league: '', free: false, maxAge: 0, minOvr: 0 };
function vMarket(c) {
  var wrap = h('div'), offers = c.offers || [];
  if (offers.length) wrap.appendChild(h('div', { class: 'card' }, h('h3', null, '💰 VERKAUFSANGEBOTE'), offers.map(function (o) {
    var p = findInSquad(c, c.clubId, o.pid); if (!p) return null;
    return h('div', { class: 'offer' }, h('span', null, badge(DB.club(o.club)), ' ', DB.club(o.club).name, ' bietet ', h('b', null, money(o.fee)), ' für ', h('b', null, p.name), ' (', ovrTag(p.ovr), ', Wert ' + money(p.value) + ')'),
      btn('Annehmen', function () { if (c.world.squads[c.clubId].length <= 19) return UI().notify('Kader zu klein!'); C.acceptOffer(c, o); C.hubScreen('market'); }, 'mini primary'), btn('Ablehnen', function () { c.offers.splice(c.offers.indexOf(o), 1); C.hubScreen('market'); }, 'mini'));
  })));
  var f = mf, sel = function (opts, val, fn) { return h('select', { onchange: function (e) { fn(e.target.value); } }, opts.map(function (o) { return h('option', { value: o[0], selected: o[0] === val }, o[1]); })); };
  wrap.appendChild(h('div', { class: 'card filters' }, h('h3', null, 'SPIELER SUCHEN'), h('div', { class: 'row wrap' },
    h('input', { type: 'text', placeholder: 'Name…', value: f.name, oninput: function (e) { f.name = e.target.value; } }),
    sel([['', 'Alle Positionen']].concat(['GK', 'CB', 'RB', 'LB', 'CDM', 'CM', 'CAM', 'LW', 'RW', 'ST'].map(function (x) { return [x, x]; })), f.pos, function (v) { f.pos = v; }),
    sel([['', 'Alle Ligen']].concat(DB.LEAGUE_ORDER.map(function (l) { return [l, DB.LEAGUES[l].name]; })), f.league, function (v) { f.league = v; }),
    sel([[0, 'Jedes Alter'], [21, 'bis 21'], [25, 'bis 25'], [30, 'bis 30']], f.maxAge, function (v) { f.maxAge = +v; }),
    sel([[0, 'Alle OVR'], [70, 'ab 70'], [78, 'ab 78'], [84, 'ab 84']], f.minOvr, function (v) { f.minOvr = +v; }),
    h('label', { class: 'chk' }, h('input', { type: 'checkbox', checked: f.free, onchange: function (e) { f.free = e.target.checked; } }), ' nur Vereinslose'),
    btn('Suchen', function () { C.hubScreen('market'); }, 'primary'))));
  var list = C.market(c, { pos: f.pos, name: f.name, league: f.league, free: f.free, maxAge: f.maxAge, minOvr: f.minOvr });
  wrap.appendChild(h('div', { class: 'card' }, table(['Pos', 'Name', 'Verein', 'Alter', 'OVR', 'POT', 'Marktwert', 'Forderung', ''], list.map(function (e) {
    return tr([e.p.pos, e.p.name, e.club ? DB.club(e.club).short : 'vereinslos', e.p.age, ovrTag(e.p.ovr), e.p.pot, money(e.p.value), e.club ? money(C.askingPrice(c, e)) : 'ablösefrei', h('div', { class: 'acts' }, btn('Kaufen', function () { buyFlow(e, false); }, 'mini primary'), e.club ? btn('Leihe', function () { buyFlow(e, true); }, 'mini') : null)]);
  }), 'market')));
  return wrap;
}
function numInput(val, step, w) { return h('input', { type: 'number', value: val, step: step || .1, min: 0, style: 'width:' + (w || 120) + 'px' }); }
function buyFlow(entry, loan) {
  var c = C.state, p = entry.p, us = c.world.squads[c.clubId];
  if (us.length >= 32) return UI().notify('Kader voll (max. 32). Verkaufe zuerst Spieler.');
  var ask = loan ? Math.round(p.value * .1 * 10) / 10 : C.askingPrice(c, entry), inp = numInput(ask, .1), msg = h('div', { class: 'neg-msg' }), m1;
  function toWage(fee) {
    m1.close(); var w0 = C.wageAsk(p), wi = numInput(w0, 1, 100), yi = numInput(3, 1, 70), msg2 = h('div', { class: 'neg-msg' }), m2;
    function submit() {
      var wg = +wi.value, yrs = +yi.value, r = C.wageResponse(p, wg, yrs);
      if (r.res === 'accept') { m2.close(); finish(fee, wg, yrs); }
      else if (r.res === 'counter') { msg2.innerHTML = ''; msg2.appendChild(h('div', null, p.name + ' fordert ' + r.counter + 'k €/Woche. ', btn('Annehmen', function () { m2.close(); finish(fee, r.counter, yrs); }, 'mini primary'))); }
      else msg2.textContent = p.name + ' lehnt ab. Er fordert ca. ' + r.ask + 'k €/Woche und 1–5 Jahre Vertrag.';
    }
    m2 = UI().modal('Vertragsverhandlung – ' + p.name, h('div', null, h('p', null, 'Gehalt (Tsd € pro Woche) – Marktüblich ca. ' + w0 + 'k'), wi, h('p', null, 'Laufzeit (Jahre)'), yi, msg2), [{ t: 'Angebot abgeben', primary: true, fn: submit, keep: true }, { t: 'Abbrechen', fn: function () { } }]);
  }
  function finish(fee, wage, years) {
    if (fee > c.budget) return UI().notify('Budget reicht nicht aus (' + money(c.budget) + ').');
    var np = C.completeBuy(c, entry, fee, wage, years, loan); reconcileLineup(c, us);
    S27.Cut.transferShowcase({ player: np, club: DB.club(c.clubId), fee: fee, loan: loan }, function () { C.save(c.slot || firstFree(c.type)); C.hubScreen('market'); });
  }
  function submit() {
    var fee = +inp.value; if (fee > c.budget + .001) { msg.textContent = 'Dein Budget (' + money(c.budget) + ') reicht dafür nicht.'; return; }
    if (!entry.club) return toWage(0);
    var r = C.feeResponse(c, entry, fee);
    if (loan) { var top = c.world.squads[entry.club].slice().sort(function (a, b) { return b.ovr - a.ovr; }).indexOf(p) < 3; r = (top || fee < ask * .9) ? { res: 'reject', ask: ask } : { res: 'accept' }; }
    if (r.res === 'accept') toWage(fee);
    else if (r.res === 'counter') { msg.innerHTML = ''; msg.appendChild(h('div', null, DB.club(entry.club).name + ' verlangt mindestens ' + money(r.counter) + '. ', btn('Annehmen', function () { if (r.counter > c.budget) { msg.textContent = 'Budget reicht nicht.'; return; } toWage(r.counter); }, 'mini primary'))); }
    else msg.textContent = DB.club(entry.club).name + ' lehnt das Angebot ab. ' + (loan ? 'Der Spieler ist unverzichtbar oder die Leihgebühr zu niedrig.' : 'Sie fordern ca. ' + money(r.ask) + '.');
  }
  m1 = UI().modal((loan ? 'Leihanfrage – ' : 'Kaufangebot – ') + p.name, h('div', null, h('p', null, p.pos + ' · ' + p.age + ' J. · OVR ' + p.ovr + ' · POT ' + p.pot + ' · Marktwert ' + money(p.value)), h('p', null, entry.club ? (loan ? 'Leihgebühr (Mio €)' : 'Ablöse (Mio €)') + ' – Budget: ' + money(c.budget) : 'Vereinslos – keine Ablöse nötig.'), entry.club ? inp : null, msg), [{ t: entry.club ? 'Angebot abgeben' : 'Weiter zum Vertrag', primary: true, fn: submit, keep: true }, { t: 'Abbrechen', fn: function () { } }]);
}

/* --------------- Jugend --------------- */
function vYouth(c) {
  var info = h('div', { class: 'msg', id: 'youth-msg' }, 'Regel: Jugendspieler dürfen erst ab 16 Jahren in den Profikader befördert werden.');
  function ylist(arr, scout) { return table(['Pos', 'Name', 'Alter', 'OVR', 'POT', ''], arr.map(function (y) { return tr([y.pos, y.name, y.age, ovrTag(y.ovr), h('b', { style: 'color:#2cff05' }, y.pot), h('div', { class: 'acts' }, scout ? btn('In Akademie aufnehmen', function () { if (c.youth.length >= 10) return UI().notify('Akademie voll (max. 10).'); c.scout.splice(c.scout.indexOf(y), 1); c.youth.push(y); C.hubScreen('youth'); }, 'mini primary') : [btn('Zum Profi befördern', function () { var r = C.promote(c, y); UI().notify(r.msg); if (r.ok) C.hubScreen('youth'); else { var e = document.getElementById('youth-msg'); if (e) { e.textContent = r.msg; e.classList.add('err'); } } }, 'mini primary'), btn('Entlassen', function () { c.youth.splice(c.youth.indexOf(y), 1); C.hubScreen('youth'); }, 'mini')])]); })); }
  return h('div', { class: 'grid2' }, h('div', { class: 'card' }, h('h3', null, 'JUGENDAKADEMIE ("Young Spieler") ' + c.youth.length + '/10'), info, c.youth.length ? ylist(c.youth, false) : h('div', { class: 'muted' }, 'Keine Talente in der Akademie.')),
    h('div', { class: 'card' }, h('h3', null, 'TALENT-SCOUTING (14–17 Jahre)'), btn('🔍 Talente scouten (1,5 Mio €)', function () { if (!C.scout(c)) return UI().notify('Nicht genug Budget.'); C.hubScreen('youth'); }, 'primary'), c.scout.length ? ylist(c.scout, true) : h('div', { class: 'muted' }, 'Starte eine Scouting-Reise, um 3 Talente zu finden.')));
}

/* --------------- Verträge --------------- */
function vContracts(c) {
  var s = c.world.squads[c.clubId].slice().sort(function (a, b) { return a.years - b.years; });
  return h('div', { class: 'card' }, h('h3', null, 'VERTRÄGE & GEHÄLTER'), h('div', { class: 'muted' }, 'Spieler mit 1 Jahr Restlaufzeit verlassen den Verein am Saisonende, wenn du nicht verlängerst.'),
    table(['Name', 'Pos', 'OVR', 'Alter', 'Gehalt', 'Restlaufzeit', ''], s.map(function (p) { return tr([p.name, p.pos, ovrTag(p.ovr), p.age, p.wage + 'k €/Wo', p.years + ' J.', btn('Verhandeln', function () { extendFlow(p); }, 'mini' + (p.years <= 1 ? ' primary' : ''))], p.years <= 1 ? 'warnrow' : ''); })));
}
function extendFlow(p) {
  var c = C.state, w0 = C.wageAsk(p), wi = numInput(w0, 1, 100), yi = numInput(3, 1, 70), msg = h('div', { class: 'neg-msg' }), m;
  m = UI().modal('Vertrag verlängern – ' + p.name, h('div', null, h('p', null, 'Aktuell: ' + p.wage + 'k €/Woche · ' + p.years + ' Jahr(e). Forderung ca. ' + w0 + 'k.'), wi, h('p', null, 'Neue Laufzeit (Jahre)'), yi, msg), [{ t: 'Anbieten', primary: true, keep: true, fn: function () {
    var wg = +wi.value, yr = +yi.value, r = C.wageResponse(p, wg, yr);
    if (r.res === 'accept') { C.extend(c, p, wg, yr); m.close(); C.hubScreen('contracts'); }
    else if (r.res === 'counter') { msg.innerHTML = ''; msg.appendChild(h('div', null, 'Gegenangebot: ' + r.counter + 'k €/Woche ', btn('Annehmen', function () { C.extend(c, p, r.counter, yr); m.close(); C.hubScreen('contracts'); }, 'mini primary'))); }
    else msg.textContent = p.name + ' lehnt ab (Forderung ca. ' + r.ask + 'k).';
  } }, { t: 'Abbrechen', fn: function () { } }]);
}

/* --------------- Statistik --------------- */
function vStats(c) {
  var all = []; if (c.type === 'tournament') return h('div');
  DB.clubsOf(c.leagueId).forEach(function (cl) { c.world.squads[cl.id].forEach(function (p) { all.push({ p: p, club: cl }); }); });
  var scorers = all.slice().sort(function (a, b) { return b.p.st.g - a.p.st.g || b.p.st.a - a.p.st.a; }).slice(0, 10);
  var assists = all.slice().sort(function (a, b) { return b.p.st.a - a.p.st.a; }).slice(0, 5);
  var gks = all.filter(function (e) { return e.p.pos === 'GK'; }).sort(function (a, b) { return b.p.st.cs - a.p.st.cs; }).slice(0, 5);
  var mine = c.world.squads[c.clubId], log = c.matchLog.filter(function (l) { return l.s === c.season && l.stats; });
  function avg(k, side) { return log.length ? Math.round(log.reduce(function (a, l) { var mineHome = l.h === c.clubId; return a + l.stats[mineHome ? 0 : 1][k]; }, 0) / log.length) : 0; }
  var team = h('div', { class: 'card' }, h('h3', null, 'TEAM-STATISTIK (' + log.length + ' selbst gespielte Partien)'), [['Ballbesitz ø', 'poss', '%'], ['Schüsse ø', 'shots', ''], ['Aufs Tor ø', 'sot', ''], ['Pässe ø', 'passes', ''], ['Fouls ø', 'fouls', ''], ['Ecken ø', 'corners', '']].map(function (x) { var v = avg(x[1]); return h('div', { class: 'statbar' }, h('span', null, x[0]), h('div', { class: 'sbar one' }, h('i', { style: 'width:' + Math.min(100, x[1] === 'poss' ? v : v * (x[1] === 'passes' ? .8 : 4)) + '%' })), h('b', null, v + x[2])); }));
  var rec = c.matchLog.filter(function (l) { return l.s === c.season; }), w = 0, d = 0, l2 = 0;
  rec.forEach(function (r) { var my = r.h === c.clubId ? r.sc[0] : r.sc[1], op = r.h === c.clubId ? r.sc[1] : r.sc[0]; if (my > op) w++; else if (my === op) d++; else l2++; });
  return h('div', { class: 'grid2' }, h('div', null, team, h('div', { class: 'card' }, h('h3', null, 'BILANZ SAISON ' + c.season), h('div', { class: 'big-stat' }, h('b', null, w), ' S  ', h('b', null, d), ' U  ', h('b', null, l2), ' N'))),
    h('div', null, h('div', { class: 'card' }, h('h3', null, 'TORJÄGER-LISTE'), table(['#', 'Spieler', 'Verein', 'Tore', 'Vorl.'], scorers.map(function (e, i) { return tr([i + 1, e.p.name, e.club.short, h('b', null, e.p.st.g), e.p.st.a], e.club.id === c.clubId ? 'me' : ''); }))),
      h('div', { class: 'card' }, h('h3', null, 'VORLAGEN & WEISSE WESTEN'), table(['Spieler', 'Verein', 'Vorl.'], assists.map(function (e) { return tr([e.p.name, e.club.short, e.p.st.a]); })), table(['Torwart', 'Verein', 'Weiße Westen'], gks.map(function (e) { return tr([e.p.name, e.club.short, e.p.st.cs]); }))),
      c.type === 'manager' ? h('div', { class: 'card' }, h('h3', null, 'MEIN KADER – STATISTIK'), table(['Spieler', 'Sp', 'Tore', 'Vorl.', 'Weiße W.', 'Gelb', 'Rot'], mine.slice().sort(function (a, b) { return b.st.g - a.st.g; }).slice(0, 14).map(function (p) { return tr([p.name, p.st.app, p.st.g, p.st.a, p.st.cs, p.st.y, p.st.r]); }))) : null));
}

/* --------------- Spieler-Karriere --------------- */
function vMe(c) {
  var p = myPlayer(c) || c.freeP; if (!p) return h('div', { class: 'card' }, 'Kein Spieler.');
  return h('div', { class: 'grid2' }, h('div', { class: 'card' }, h('canvas', { id: 'me-canvas', class: 'preview-canvas' }), h('div', { class: 'muted center' }, 'Ziehe mit der Maus zum Drehen')),
    h('div', { class: 'card' }, h('h3', null, p.name + ' #' + p.num), h('div', { class: 'big-stat' }, 'OVR ', ovrTag(p.ovr), '  POT ', h('b', null, p.pot)),
      h('div', null, 'Position: ', h('b', null, p.pos), ' · Alter: ', h('b', null, p.age), ' · Größe: ', h('b', null, p.h + ' m')), h('div', null, 'Marktwert: ', h('b', null, money(p.value)), ' · Gehalt: ', h('b', null, p.wage + 'k €/Woche'), ' · Vertrag: ', h('b', null, p.years + ' J.')),
      h('div', null, 'Signature-Jubel: ', h('b', null, S27.Cut.celebName(p.cheer))),
      h('h3', null, 'SAISON ' + c.season), h('div', { class: 'big-stat' }, h('b', null, p.st.app), ' Spiele  ', h('b', null, p.st.g), ' Tore  ', h('b', null, p.st.a), ' Vorlagen'),
      h('div', { class: 'muted' }, 'Steuerung im Match: Du kontrolliert nur diesen einen Spieler. Dein Trainer legt Aufstellung & Taktik fest.'), h('div', { class: 'xpbar' }, h('i', { style: 'width:' + Math.min(100, (c.xp || 0) / 8 * 100) + '%' }), h('span', null, 'Entwicklung ' + (c.xp || 0) + '/8'))));
}
function setupPlayerPreview(c, root) {
  var cv = root.querySelector('#me-canvas'); if (!cv) return; var p = myPlayer(c) || c.freeP; if (!p) return;
  var W_ = S27.World, kit = c.free ? { shirt: '#0b1d4a', shorts: '#0b1d4a', socks: '#0b1d4a' } : DB.kitColors(DB.club(c.clubId), 'home');
  setTimeout(function () {
    var pv = W_.createPreview(cv, { dist: 4.4, ty: 1.0, fov: 28 }), rig = W_.makePlayer(W_.appearance(p, kit)); pv.add(rig, 0);
    var run = S27.Cut.previewCeleb(rig, p.cheer || 1), t = 0; pv.onTick = function (dt) { t += dt; if (t > 3) run(dt); else { W_.resetPose(rig); rig.group.rotation.y = pv.yaw; W_.setMouth(rig, 0); } };
    c.previewCleanup = function () { pv.dispose(); };
  }, 30);
}
function offerRow(c, o, kind) {
  var club = DB.club(o.clubId);
  return h('div', { class: 'offer' }, h('span', null, badge(club), ' ', h('b', null, club.name), ' (' + DB.LEAGUES[club.league].name + ') · ', ovrTag(club.ovr), ' · ' + o.wage + 'k €/Woche · ' + o.years + ' J. · Rolle: ', h('b', null, o.role)),
    btn('Annehmen', function () {
      var cross = club.league !== c.leagueId, loan = o.kind === 'loan';
      UI().modal('Angebot annehmen?', h('div', null, h('p', null, (loan ? 'Leihe zu ' : 'Wechsel zu ') + club.name + '.'), cross ? h('p', { class: 'warn' }, 'Achtung: Der Verein spielt in einer anderen Liga. Die Saison startet dort neu.') : null), [{ t: 'Ja, unterschreiben', primary: true, fn: function () { var me = myPlayer(c) || c.freeP; C.moveTo(c, o.clubId, o.wage, o.years, loan); S27.Cut.transferShowcase({ player: me, club: club, fee: 0, loan: loan }, function () { C.save(c.slot || firstFree(c.type)); C.hubScreen('contract'); }); } }, { t: 'Abbrechen', fn: function () { } }]);
    }, 'mini primary'));
}
function vContract(c) {
  var p = myPlayer(c) || c.freeP, wrap = h('div', { class: 'grid2' }), club = DB.club(c.clubId);
  var left = h('div', { class: 'card' }, h('h3', null, c.free ? 'VEREINSLOS (ABLÖSEFREI)' : 'MEIN VERTRAG'));
  if (!c.free) {
    left.appendChild(h('div', null, 'Verein: ', h('b', null, club.name), ' · Gehalt ', h('b', null, p.wage + 'k €/Woche'), ' · Laufzeit ', h('b', null, p.years + ' Jahre')));
    left.appendChild(h('div', { class: 'row wrap' },
      btn('📨 Wechselwunsch / Transferanfrage', function () { c.pendingOffers = C.genOffers(c, 'transfer'); addNews(c, '📨 Du hast einen Wechselwunsch geäußert.'); C.hubScreen('contract'); }),
      btn('🔁 Leihanfrage (mehr Spielzeit)', function () { c.pendingOffers = C.genOffers(c, 'loan'); C.hubScreen('contract'); }),
      btn('✂ Vertrag auflösen (ablösefrei)', function () { UI().modal('Vertrag auflösen?', h('p', null, 'Du wirst vereinslos und kannst Angebote neuer Vereine einholen. Bis du unterschreibst, spielst du keine Matches.'), [{ t: 'Ja, auflösen', primary: true, fn: function () { C.terminate(c); C.hubScreen('contract'); } }, { t: 'Abbrechen', fn: function () { } }]); }, 'danger')));
  } else {
    left.appendChild(h('div', { class: 'muted' }, 'Du bist ablösefrei. Wähle ein Angebot, um wieder Matches zu spielen.'));
    left.appendChild(btn('Neue Angebote einholen', function () { c.pendingOffers = C.genOffers(c, 'free'); C.hubScreen('contract'); }, 'primary'));
  }
  var right = h('div', { class: 'card' }, h('h3', null, 'ANGEBOTE'), (c.pendingOffers && c.pendingOffers.length) ? c.pendingOffers.map(function (o) { return offerRow(c, o); }) : h('div', { class: 'muted' }, 'Aktuell liegen keine Angebote vor.'));
  wrap.appendChild(left); wrap.appendChild(right); return wrap;
}

/* --------------- Spielen ---------------- */
C.play = function () {
  var c = C.state, info = C.nextInfo(c); if (!info || !info.mine) return;
  var cfg = C.buildMatchCfg(c, info), st = S27.settings || {};
  cfg.difficulty = st.difficulty || 5; cfg.halfMin = st.halfMin || 4; cfg.zoom = st.zoom || 1;
  UI().prematch(cfg, function (final) {
    var ec = C.engineCfg(final); ec.difficulty = final.difficulty; ec.halfMin = final.halfMin; ec.zoom = final.zoom;
    ec.onEnd = function (res) {
      C.afterMatch(c, res, ec); C.save(c.slot || firstFree(c.type));
      var mine = c.lastResults.filter(function (r) { return r.home === c.clubId || r.away === c.clubId; })[0];
      UI().screen(null); C.hubScreen('overview');
    };
    ec.onQuit = function () { C.hubScreen('overview'); };
    S27.Game.start(ec);
  }, { back: function () { C.hubScreen('overview'); }, career: c });
};

/* --------------- Saisonende / Karriere beenden --------------- */
function accumulate(c) {
  c.tot = c.tot || { g: 0, a: 0, app: 0 };
  if (c.type === 'player') { var me = myPlayer(c) || c.freeP; if (me) { c.tot.g += me.st.g; c.tot.a += me.st.a; c.tot.app += me.st.app; } }
}
function seasonEndScreen() {
  var c = C.state;
  if (c.type === 'tournament') {
    var win = c.tkind === 'cl' ? c.cl.winner : c.cup.winner;
    var body = h('div', { class: 'panel' }, h('h2', null, win === c.clubId ? '🏆 TURNIERSIEGER!' : 'TURNIER BEENDET'), h('p', null, 'Sieger: ' + (win ? clubName(win) : '—')), btn('Zurück zum Menü', function () { C.deleteSlot('tournament', 1); C.exit(); UI().mainMenu(); }, 'primary big'));
    return UI().screen(h('div', { class: 'screen center-screen' }, body));
  }
  var sum = C.endSeason(c); accumulate(c);
  var body2 = h('div', { class: 'panel wide' }, h('h2', null, 'SAISONABSCHLUSS ' + c.season), h('div', { class: 'big-stat' }, 'Platz ', h('b', null, sum.pos), ' – ', sum.club), sum.lines.map(function (l) { return h('div', { class: 'ev' }, l); }),
    c.type === 'player' && myPlayer(c) ? h('div', { class: 'ev hl' }, 'Deine Saison: ' + myPlayer(c).st.g + ' Tore, ' + myPlayer(c).st.a + ' Vorlagen in ' + myPlayer(c).st.app + ' Spielen') : null,
    btn('▶ NÄCHSTE SAISON STARTEN', function () { C.startNextSeason(c); C.save(c.slot || firstFree(c.type)); C.hubScreen('overview'); }, 'primary big'));
  UI().screen(h('div', { class: 'screen center-screen' }, body2));
}
C.endCareer = function () {
  var c = C.state; if (!c) return; accumulate(c);
  var titles = c.history.filter(function (x) { return x.champ === DB.club(c.clubId).name; }).length, hist = c.history;
  var w = 0, d = 0, l = 0; c.matchLog.forEach(function (r) { var my = r.h === c.clubId ? r.sc[0] : r.sc[1], op = r.h === c.clubId ? r.sc[1] : r.sc[0]; if (my > op) w++; else if (my === op) d++; else l++; });
  var me = myPlayer(c) || c.freeP;
  var body = h('div', null, h('div', { class: 'big-stat' }, h('b', null, c.season), ' Saison(en) · ', h('b', null, titles), ' Meistertitel'), h('div', null, 'Bilanz (selbst gespielte Matches): ', h('b', null, w + ' S / ' + d + ' U / ' + l + ' N')),
    c.type === 'player' && me ? h('div', null, 'Karriere-Statistik: ', h('b', null, (c.tot.g + me.st.g) + ' Tore, ' + (c.tot.a + me.st.a) + ' Vorlagen, ' + (c.tot.app + me.st.app) + ' Spiele'), ' · Endwert OVR ', ovrTag(me.ovr)) : null,
    hist.length ? table(['Saison', 'Platz', 'Meister', 'CL-Sieger', 'Pokal-Sieger'], hist.map(function (x) { return tr([x.season, x.pos, x.champ, x.cl || '—', x.cup || '—']); })) : h('div', { class: 'muted' }, 'Noch keine abgeschlossene Saison.'));
  UI().modal('KARRIERE BEENDEN – ABSCHLUSS-STATISTIK', body, [{ t: 'Spielstand löschen & beenden', danger: true, fn: function () { if (c.slot) C.deleteSlot(c.type, c.slot); C.exit(); UI().mainMenu(); } }, { t: 'Behalten & Hauptmenü', primary: true, fn: function () { C.save(c.slot || firstFree(c.type)); C.exit(); UI().mainMenu(); } }, { t: 'Zurück zur Karriere', fn: function () { } }], true);
};

/* --------------- Laden-Menü ---------------- */
C.loadScreen = function (type, onBack) {
  var title = type === 'manager' ? 'MANAGER-KARRIERE' : type === 'player' ? 'SPIELER-KARRIERE' : 'TURNIER';
  var slots = C.listSlots(type), file = h('input', { type: 'file', accept: '.json', style: 'display:none', onchange: function (e) { var f = e.target.files[0]; if (!f) return; var r = new FileReader(); r.onload = function () { try { var n = C.importJSON(r.result); UI().notify('Importiert in Slot ' + n); C.hubScreen('overview'); } catch (x) { UI().notify('Import fehlgeschlagen: ' + x.message); } }; r.readAsText(f); } });
  var root = h('div', { class: 'screen center-screen' }, h('div', { class: 'panel wide' }, h('h2', null, title + ' – LADEN'),
    slots.map(function (s) {
      return h('div', { class: 'slot' + (s.meta ? '' : ' empty') }, h('b', null, 'Slot ' + s.slot), s.meta ? h('span', null, s.meta.name + ' · ' + s.meta.club + ' · Saison ' + s.meta.season + ' · ' + s.meta.date) : h('span', { class: 'muted' }, 'Leer'),
        s.meta ? [btn('Laden', function () { C.load(type, s.slot); C.hubScreen('overview'); }, 'primary'), btn('Löschen', function () { C.deleteSlot(type, s.slot); C.loadScreen(type, onBack); }, 'danger mini')] : null);
    }), h('div', { class: 'row' }, btn('⬆ JSON importieren', function () { file.click(); }), file, btn('← Zurück', onBack, 'ghost'))));
  UI().screen(root);
};
C.savePick = function () { return firstFree(C.state.type); };

/* --------------- Turniere --------------- */
C.tournamentMenu = function (onBack) {
  var slots = C.listSlots('tournament'), saved = slots[0].meta;
  var lg = 'BL', root = h('div', { class: 'screen center-screen' }, h('div', { class: 'panel wide' }, h('h2', null, 'TURNIERE & POKALE'),
    saved ? h('div', { class: 'slot' }, h('b', null, 'Laufendes Turnier'), h('span', null, saved.name + ' · ' + saved.club), btn('Weiter', function () { C.load('tournament', 1); C.hubScreen('overview'); }, 'primary'), btn('Löschen', function () { C.deleteSlot('tournament', 1); C.tournamentMenu(onBack); }, 'danger mini')) : null,
    h('div', { class: 'cols2' },
      h('div', { class: 'card' }, h('h3', null, 'UEFA CHAMPIONS LEAGUE'), h('p', { class: 'muted' }, '36 Teams · Schweizer Modell · Ligaphase mit 8 Spieltagen · K.o.-Runde'), btn('Turnier starten', function () { UI().teamSelect({ title: 'Champions League – Wähle dein Team', filter: function (cl) { return true; } }, function (id) { C.newTournament('cl', id); C.save(1); C.hubScreen('overview'); }, function () { C.tournamentMenu(onBack); }); }, 'primary')),
      h('div', { class: 'card' }, h('h3', null, 'NATIONALE POKALE'), h('div', { class: 'chips' }, ['BL', 'PL', 'LL', 'L1', 'SA', 'INT'].map(function (l) { return h('button', { class: 'chip', onclick: function (e) { lg = l; Array.prototype.forEach.call(e.target.parentNode.children, function (x) { x.classList.remove('on'); }); e.target.classList.add('on'); } }, DB.LEAGUES[l].cup); })), btn('Pokal starten', function () { UI().teamSelect({ title: 'Pokal – Wähle dein Team', league: lg }, function (id) { C.newTournament('cup', id, lg); C.save(1); C.hubScreen('overview'); }, function () { C.tournamentMenu(onBack); }); }, 'primary'))),
    btn('← Zurück', onBack, 'ghost')));
  UI().screen(root);
};

/* --------------- Neue Karrieren ---------------- */
C.newManagerFlow = function (onBack) {
  UI().teamSelect({ title: 'Manager-Karriere – Wähle deinen Verein' }, function (id) {
    var inp = h('input', { type: 'text', value: 'Trainer Mustermann', maxlength: 24 });
    UI().modal('Dein Name', h('div', null, h('p', null, 'Wie heißt du als Manager von ' + clubName(id) + '?'), inp), [{ t: 'Karriere starten', primary: true, fn: function () { C.newManager(id, inp.value || 'Manager'); C.save(firstFree('manager')); C.hubScreen('overview'); } }]);
  }, onBack);
};
C.newPlayerFlow = function (onBack) { C.creator(function (spec) { UI().teamSelect({ title: 'Wähle deinen Startverein', talent: spec.talent }, function (id) { var p = specToPlayer(spec); C.newPlayerCareer(id, p); C.save(firstFree('player')); C.hubScreen('overview'); }, function () { C.newPlayerFlow(onBack); }); }, onBack); };
function specToPlayer(s) {
  var ovr = { normal: 60, high: 65, wonder: 69 }[s.talent || 'normal'], pot = { normal: 82, high: 88, wonder: 94 }[s.talent || 'normal'];
  var p = DB.newPlayer({ pos: s.pos, ovr: ovr, age: 17, pot: pot, name: s.name, num: s.num, cheer: s.cheer }); p.h = s.h; p.build = s.build; p.shoe = s.shoe; p.face = JSON.parse(JSON.stringify(s.face)); p.created = true; p.star = false; return p;
}

/* --------------- 3D Charakter-Editor ---------------- */
C.creator = function (onDone, onBack) {
  var W_ = S27.World, spec = { name: 'Dein Name', pos: 'ST', num: 10, h: 1.82, build: 1, shoe: '#2cff05', cheer: 1, talent: 'normal', face: { skin: DB.SKINS[1], hair: 'short', hairColor: DB.HAIR_COLORS[1], beard: 'none', eyes: 0, brows: 0, expr: 3 } };
  var canvas = h('canvas', { class: 'preview-canvas big' }), pv = null, rig = null, celebRun = null;
  function rebuild() {
    if (!pv) return; if (rig) pv.remove(rig); celebRun = null;
    rig = W_.makePlayer({ shirt: '#0b1d4a', shorts: '#0b1d4a', socks: '#0b1d4a', skin: spec.face.skin, hair: spec.face.hair, hairColor: spec.face.hairColor, beard: spec.face.beard, eyes: spec.face.eyes, brows: spec.face.brows, expr: spec.face.expr, number: spec.num, shoe: spec.shoe, h: spec.h, build: spec.build, gk: spec.pos === 'GK' });
    pv.add(rig, 0);
  }
  function chips(items, cur, fn) { return h('div', { class: 'chips' }, items.map(function (it) { return h('button', { class: 'chip' + (it[0] === cur ? ' on' : ''), onclick: function () { Au.sfx('click'); fn(it[0]); render(); } }, it[1]); })); }
  function swatches(cols, cur, fn) { return h('div', { class: 'swatches' }, cols.map(function (cc) { return h('button', { class: 'sw' + (cc === cur ? ' on' : ''), style: 'background:' + cc, onclick: function () { Au.sfx('click'); fn(cc); render(); } }); })); }
  var panel = h('div', { class: 'creator-form' });
  function render() {
    panel.innerHTML = '';
    function sec(t, n) { panel.appendChild(h('h4', null, t)); panel.appendChild(n); }
    sec('Name', h('input', { type: 'text', value: spec.name, maxlength: 22, oninput: function (e) { spec.name = e.target.value; } }));
    sec('Position', chips(['GK', 'CB', 'RB', 'LB', 'CDM', 'CM', 'CAM', 'LW', 'RW', 'ST'].map(function (x) { return [x, x]; }), spec.pos, function (v) { spec.pos = v; rebuild(); }));
    sec('Trikotnummer', h('input', { type: 'number', min: 1, max: 99, value: spec.num, style: 'width:80px', oninput: function (e) { spec.num = clamp(+e.target.value || 1, 1, 99); rebuild(); } }));
    sec('Körpergröße: ' + spec.h.toFixed(2) + ' m', h('input', { type: 'range', min: 1.6, max: 2.05, step: .01, value: spec.h, oninput: function (e) { spec.h = +e.target.value; e.target.parentNode.previousSibling.textContent = 'Körpergröße: ' + spec.h.toFixed(2) + ' m'; rebuild(); } }));
    sec('Statur', chips([[.92, 'Schmal'], [1, 'Normal'], [1.1, 'Kräftig']], spec.build, function (v) { spec.build = v; rebuild(); }));
    sec('Hautton', swatches(DB.SKINS, spec.face.skin, function (v) { spec.face.skin = v; rebuild(); }));
    sec('Haarstyle', chips(DB.HAIR_STYLES.map(function (x) { return [x, DB.HAIR_NAMES[x]]; }), spec.face.hair, function (v) { spec.face.hair = v; rebuild(); }));
    sec('Haarfarbe', swatches(DB.HAIR_COLORS.concat(['#ff2dd0', '#2cff05', '#00b4ff']), spec.face.hairColor, function (v) { spec.face.hairColor = v; rebuild(); }));
    sec('Bart', chips(DB.BEARDS.map(function (x) { return [x, DB.BEARD_NAMES[x]]; }), spec.face.beard, function (v) { spec.face.beard = v; rebuild(); }));
    sec('Augenform', chips(DB.EYE_NAMES.map(function (x, i) { return [i, x]; }), spec.face.eyes, function (v) { spec.face.eyes = v; rebuild(); }));
    sec('Augenbrauen', chips(DB.BROW_NAMES.map(function (x, i) { return [i, x]; }), spec.face.brows, function (v) { spec.face.brows = v; rebuild(); }));
    sec('Gesichtsausdruck', chips(DB.EXPR_NAMES.map(function (x, i) { return [i, x]; }), spec.face.expr, function (v) { spec.face.expr = v; rebuild(); }));
    sec('Schuhfarbe', swatches(DB.SHOE_COLORS, spec.shoe, function (v) { spec.shoe = v; rebuild(); }));
    sec('Talent', chips([['normal', 'Normal (OVR 60)'], ['high', 'Hoch (OVR 65)'], ['wonder', 'Wunderkind (OVR 69)']], spec.talent, function (v) { spec.talent = v; }));
    sec('Wunsch-Jubel (Signature)', h('div', null, chips(S27.DB.CHEERS.map(function (x) { return [x.id, x.id + ' · ' + x.name]; }), spec.cheer, function (v) { spec.cheer = v; rebuild(); celebRun = S27.Cut.previewCeleb(rig, v); }), btn('▶ Jubel testen', function () { rebuild(); celebRun = S27.Cut.previewCeleb(rig, spec.cheer); }, 'primary')));
  }
  var root = h('div', { class: 'screen creator-screen' }, h('div', { class: 'creator-left' }, h('h2', null, 'SPIELER ERSTELLEN'), panel), h('div', { class: 'creator-right' }, canvas, h('div', { class: 'row' }, btn('← Zurück', onBack, 'ghost'), btn('Weiter: Verein wählen →', function () { if (pv) pv.dispose(); onDone(spec); }, 'primary big'))));
  UI().screen(root); render();
  setTimeout(function () {
    pv = W_.createPreview(canvas, { dist: 4.6, ty: 1.0, fov: 28, radius: 2.4 }); rebuild();
    pv.onTick = function (dt) { if (celebRun) { celebRun(dt); } else if (rig) { W_.resetPose(rig); rig.group.rotation.y = 0; W_.setMouth(rig, 0); } };
    UI().onLeave = function () { if (pv) { pv.dispose(); pv = null; } };
  }, 40);
};
})();
