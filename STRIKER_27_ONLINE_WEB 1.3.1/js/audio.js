/* STRIKER 27 - audio.js : Web-Audio Stadionatmosphäre, Effekte, Live-Kommentator (Web Speech API) */
(function () {
'use strict';
var S27 = window.S27 = window.S27 || {};
var A = S27.Audio = {};
var KEY = 'striker27_audio';
A.settings = { master: .8, crowd: .7, sfx: .8, comm: .9, commentator: 'c2', voice: '', rate: 1 };
try { var sv = JSON.parse(localStorage.getItem(KEY) || 'null'); if (sv) for (var k in sv) A.settings[k] = sv[k]; } catch (e) {}
A.save = function () { try { localStorage.setItem(KEY, JSON.stringify(A.settings)); } catch (e) {} };

A.COMMENTATORS = [
  { id: 'c1', name: 'Reporter Max – sachlich', pitch: .9, rate: 1.0, excite: 0 },
  { id: 'c2', name: 'Kommentator Tom – emotional', pitch: 1.05, rate: 1.08, excite: 1 },
  { id: 'c3', name: 'Stadionsprecher Rico – euphorisch', pitch: 1.2, rate: 1.18, excite: 2 },
  { id: 'off', name: 'Kommentator aus (nur Untertitel)', pitch: 1, rate: 1, excite: 0 }
];

var ctx = null, master, crowdGain, sfxGain, crowdSrc, crowdFilter, crowdLevel = .3, noiseBuf = null;

A.init = function () {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ctx = new AC();
  master = ctx.createGain(); master.connect(ctx.destination);
  crowdGain = ctx.createGain(); crowdGain.connect(master);
  sfxGain = ctx.createGain(); sfxGain.connect(master);
  var len = ctx.sampleRate * 4; noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
  var d = noiseBuf.getChannelData(0), last = 0;
  for (var i = 0; i < len; i++) { var w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
  A.apply();
};
A.apply = function () {
  if (!ctx) return;
  var s = A.settings;
  master.gain.value = s.master; sfxGain.gain.value = s.sfx;
  crowdGain.gain.value = s.crowd * (0.25 + crowdLevel * 0.75);
  if (window.speechSynthesis && s.comm === 0) window.speechSynthesis.cancel();
};
A.startCrowd = function () {
  A.init(); if (!ctx || crowdSrc) return;
  crowdSrc = ctx.createBufferSource(); crowdSrc.buffer = noiseBuf; crowdSrc.loop = true;
  crowdFilter = ctx.createBiquadFilter(); crowdFilter.type = 'bandpass'; crowdFilter.frequency.value = 600; crowdFilter.Q.value = .5;
  var lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = .23; lg.gain.value = 180;
  lfo.connect(lg); lg.connect(crowdFilter.frequency); lfo.start();
  crowdSrc.connect(crowdFilter); crowdFilter.connect(crowdGain); crowdSrc.start();
  A.apply();
};
A.stopCrowd = function () { if (crowdSrc) { try { crowdSrc.stop(); } catch (e) {} crowdSrc = null; } };
A.setCrowd = function (l) {
  crowdLevel = Math.max(0, Math.min(1, l));
  if (!ctx || !crowdGain) return;
  crowdGain.gain.setTargetAtTime(A.settings.crowd * (0.25 + crowdLevel * 0.75), ctx.currentTime, .3);
  if (crowdFilter) crowdFilter.frequency.setTargetAtTime(450 + crowdLevel * 700, ctx.currentTime, .4);
};
function noiseBurst(dur, type, freq, vol, q) {
  if (!ctx) return;
  var s = ctx.createBufferSource(); s.buffer = noiseBuf; s.playbackRate.value = 1 + Math.random() * .3;
  var f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; if (q) f.Q.value = q;
  var g = ctx.createGain(); g.gain.setValueAtTime(vol, ctx.currentTime); g.gain.exponentialRampToValueAtTime(.001, ctx.currentTime + dur);
  s.connect(f); f.connect(g); g.connect(sfxGain); s.start(ctx.currentTime, Math.random() * 2); s.stop(ctx.currentTime + dur + .05);
}
function tone(freq, dur, vol, type, slide) {
  if (!ctx) return;
  var o = ctx.createOscillator(), g = ctx.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(freq, ctx.currentTime);
  if (slide) o.frequency.exponentialRampToValueAtTime(slide, ctx.currentTime + dur);
  g.gain.setValueAtTime(vol, ctx.currentTime); g.gain.exponentialRampToValueAtTime(.001, ctx.currentTime + dur);
  o.connect(g); g.connect(sfxGain); o.start(); o.stop(ctx.currentTime + dur + .05);
}
function whistle(dur, count) {
  if (!ctx) return;
  for (var i = 0; i < count; i++) {
    var t0 = ctx.currentTime + i * (dur + .12);
    var o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
    o.type = 'sine'; o2.type = 'sine'; o.frequency.value = 2900; o2.frequency.value = 3080; lfo.frequency.value = 32; lg.gain.value = .25;
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(.35, t0 + .03); g.gain.setValueAtTime(.35, t0 + dur - .05); g.gain.linearRampToValueAtTime(0, t0 + dur);
    lfo.connect(lg); lg.connect(g.gain); o.connect(g); o2.connect(g); g.connect(sfxGain);
    o.start(t0); o2.start(t0); lfo.start(t0); o.stop(t0 + dur + .05); o2.stop(t0 + dur + .05); lfo.stop(t0 + dur + .05);
  }
}
// Procedural stadium chant. The returned function releases its audio nodes.
A.introAmbience = function () {
  A.init(); A.startCrowd(); A.setCrowd(.85); A.roar(1);
  if (!ctx) return function () {};
  var nodes = [], timer;
  function phrase() {
    if (!ctx || ctx.state === 'closed') return;
    [196, 220, 247, 220, 196, 165].forEach(function (freq, i) {
      var t = ctx.currentTime + i * .29;
      [0, 1, 2].forEach(function (j) {
        var o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
        o.type = 'triangle'; o.frequency.value = freq * (1 + (j - 1) * .008);
        f.type = 'bandpass'; f.frequency.value = 650 + j * 170; f.Q.value = 2;
        g.gain.setValueAtTime(.001, t); g.gain.linearRampToValueAtTime(.07, t + .06);
        g.gain.exponentialRampToValueAtTime(.001, t + .27);
        o.connect(f); f.connect(g); g.connect(sfxGain); o.start(t); o.stop(t + .28);
        nodes.push(o); o.onended = function () { o.disconnect(); f.disconnect(); g.disconnect(); var n = nodes.indexOf(o); if (n >= 0) nodes.splice(n, 1); };
      });
    });
  }
  phrase(); timer = setInterval(phrase, 2050);
  return function () { clearInterval(timer); nodes.slice().forEach(function (o) { try { o.stop(); } catch (e) {} }); A.setCrowd(.25); };
};
A.sfx = function (n) {
  if (!ctx) return;
  switch (n) {
    case 'kick': noiseBurst(.12, 'lowpass', 500, .9); tone(130, .12, .6, 'sine', 60); break;
    case 'pass': noiseBurst(.08, 'lowpass', 380, .5); tone(150, .08, .3, 'sine', 80); break;
    case 'shot': noiseBurst(.18, 'lowpass', 700, 1); tone(110, .2, .9, 'sine', 45); break;
    case 'tackle': noiseBurst(.25, 'lowpass', 260, .8); break;
    case 'net': noiseBurst(.5, 'highpass', 2500, .35); break;
    case 'post': tone(880, .6, .5, 'triangle', 760); tone(1320, .4, .25, 'sine'); break;
    case 'save': noiseBurst(.1, 'bandpass', 1500, .8, 1); break;
    case 'whistle': whistle(.45, 1); break;
    case 'whistle3': whistle(.55, 3); break;
    case 'foul': whistle(.7, 1); break;
    case 'bounce': tone(200, .1, .3, 'sine', 120); break;
    case 'click': tone(900, .06, .25, 'square', 700); break;
    case 'ok': tone(600, .08, .25, 'sine'); setTimeout(function () { tone(900, .12, .25, 'sine'); }, 70); break;
    case 'card': noiseBurst(.1, 'highpass', 3000, .5); break;
    case 'goal': A.roar(1); break;
    case 'ooh': A.roar(.5); break;
  }
};
A.roar = function (amt) {
  if (!ctx || !crowdGain) return;
  var t = ctx.currentTime, base = A.settings.crowd * (0.25 + crowdLevel * 0.75);
  crowdGain.gain.cancelScheduledValues(t); crowdGain.gain.setValueAtTime(crowdGain.gain.value, t);
  crowdGain.gain.linearRampToValueAtTime(Math.min(2.2, base + A.settings.crowd * 1.4 * amt), t + .35);
  crowdGain.gain.linearRampToValueAtTime(base, t + 4 + amt * 4);
  if (crowdFilter) { crowdFilter.frequency.cancelScheduledValues(t); crowdFilter.frequency.setValueAtTime(crowdFilter.frequency.value, t); crowdFilter.frequency.linearRampToValueAtTime(1500, t + .4); crowdFilter.frequency.linearRampToValueAtTime(450 + crowdLevel * 700, t + 6 * amt + 2); }
  if (amt >= 1) { noiseBurst(1.8, 'bandpass', 1200, .5, .6); }
};

/* ------------- Kommentator ------------- */
var P = {
  kickoff: ['Der Ball rollt! Anstoß in einem prall gefüllten Stadion!', 'Und los geht es – {t} stößt an!', 'Das Spiel läuft! Beide Mannschaften hochkonzentriert.'],
  pass: ['{p} spielt ab auf {q}.', 'Schöner Pass von {p}.', '{p} verteilt den Ball ruhig.', 'Kurzpass, {q} nimmt ihn mit.', 'Ballstafette von {t}.'],
  longpass: ['Langer Ball von {p}!', '{p} schlägt den Ball weit nach vorne!', 'Diagonalball von {p} – gefährlich!'],
  through: ['Steilpass von {p}! {q} läuft durch!', 'Der Pass in die Tiefe von {p}!', 'Was für ein Steckpass von {p}!'],
  cross: ['Flanke von {p} in den Strafraum!', '{p} schlägt den Ball hoch hinein!', 'Hohe Hereingabe von {p}!'],
  shot: ['{p} zieht ab!', 'Schuss von {p}!', '{p} probiert es aus der Distanz!', 'Und {p} schießt!'],
  save: ['Parade! {q} hält den Ball sensationell!', 'Glanzparade von {q}!', '{q} ist zur Stelle und pariert!', 'Gehalten! Der Torwart rettet!'],
  post: ['Aluminium! Der Pfosten rettet!', 'Latte! Das war knapp!', 'Pfosten! Unfassbar, da fehlten Zentimeter!'],
  miss: ['Drüber! {p} hat das Ziel verfehlt.', 'Knapp vorbei von {p}!', 'Der Ball geht am Tor vorbei.', 'Das war nichts, {p} schießt vorbei.'],
  foul: ['Foul von {p}! Der Schiedsrichter pfeift.', 'Das war ein hartes Einsteigen von {p}.', 'Freistoß nach Foul an {q}.'],
  tackle: ['Starke Grätsche von {p}!', '{p} gewinnt den Zweikampf!', 'Sauberes Tackling von {p}.'],
  yellow: ['Gelbe Karte für {p}.', 'Der Unparteiische zeigt {p} die Gelbe Karte.'],
  red: ['Rot! {p} muss vom Platz!', 'Platzverweis für {p}! Das wird schwer für {t}.'],
  corner: ['Eckstoß für {t}.', 'Ecke! Gefährliche Standardsituation für {t}.'],
  throwin: ['Einwurf für {t}.', 'Der Ball ist im Seitenaus – Einwurf {t}.'],
  goalkick: ['Abstoß für {t}.', 'Der Torwart nimmt den Ball zum Abstoß.'],
  penalty: ['Elfmeter! Das gibt Strafstoß für {t}!', 'Der Schiedsrichter zeigt auf den Punkt!'],
  freekick: ['Freistoß für {t}. {p} legt sich den Ball zurecht.', 'Ruhender Ball – {p} steht bereit.'],
  goal: ['TOOOOR! {p} trifft! {s}', 'Tor, Tor, Tor! {p} schießt {t} in Führung! {s}', 'Das ist drin! {p} netzt ein! {s}', 'Unfassbar! Was für ein Treffer von {p}! {s}'],
  goalAssist: ['TOOOOR! {p} nach Vorlage von {q}! {s}', 'Tor durch {p}! {q} hat ihn wunderbar bedient! {s}'],
  dribble: ['{p} geht ins Dribbling!', '{p} lässt den Gegenspieler stehen!', 'Starker Antritt von {p}.'],
  half: ['Halbzeitpfiff! Zeit zum Durchatmen. {s}', 'Pause im Stadion. Es steht {s}.'],
  full: ['Das Spiel ist aus! Endstand {s}.', 'Abpfiff! Das Endergebnis lautet {s}.'],
  tacticUp: ['Taktikwechsel: {t} spielt jetzt {m}!', 'Mehr Risiko – die Mentalität wechselt auf {m}.'],
  tacticDown: ['Taktikwechsel: {t} stellt auf {m} um.', 'Die Mannschaft zieht sich zurück – {m}.'],
  sub: ['Wechsel bei {t}: {p} kommt für {q}.', 'Auswechslung: {p} ersetzt {q}.'],
  replay: ['Und jetzt noch einmal in Zeitlupe.', 'Die Wiederholung bitte!'],
  intro: ['Herzlich willkommen zum Spiel des Tages!', 'Ein Traumspiel im Stadion – gleich geht es los!'],
  celebrate: ['Und {p} feiert mit seinem Jubel!', 'Die Fans toben, {p} lässt sich feiern!']
};
var EXC = ['', '', '']; var lastSpeak = 0, lastType = {}, voiceCache = null;
A.getVoices = function () {
  if (!window.speechSynthesis) return [];
  var v = window.speechSynthesis.getVoices() || [];
  voiceCache = v.filter(function (x) { return /^de/i.test(x.lang); });
  if (!voiceCache.length) voiceCache = v;
  return voiceCache;
};
A.onSubtitle = null;
var COOL = { pass: 9000, longpass: 6000, dribble: 9000, tackle: 6000, shot: 2500, miss: 3000, throwin: 5000, goalkick: 6000, celebrate: 5000 };
A.say = function (type, d) {
  d = d || {}; var bank = P[type]; if (!bank) return;
  var now = Date.now(), pr = (type === 'goal' || type === 'goalAssist' || type === 'red' || type === 'full' || type === 'half' || type === 'penalty' || type === 'save' || type === 'post');
  if (COOL[type] && lastType[type] && now - lastType[type] < COOL[type]) return;
  if (!pr && now - lastSpeak < 2600) return;
  if (type === 'pass' && Math.random() < .6) return;
  lastType[type] = now; lastSpeak = now;
  var line = bank[Math.floor(Math.random() * bank.length)].replace(/\{(\w)\}/g, function (m, k) { return d[k] != null ? d[k] : ''; });
  var com = A.COMMENTATORS.filter(function (c) { return c.id === A.settings.commentator; })[0] || A.COMMENTATORS[1];
  if (com.excite >= 1 && (type === 'goal' || type === 'goalAssist')) line = line.replace('TOOOOR!', 'TOOOOOOOOR!');
  if (A.onSubtitle) A.onSubtitle(line, pr);
  if (com.id === 'off' || !window.speechSynthesis || A.settings.comm <= 0.01) return;
  try {
    if (pr) window.speechSynthesis.cancel();
    var u = new SpeechSynthesisUtterance(line.replace(/TOO+R/g, 'Tor'));
    var vs = A.getVoices(); u.lang = 'de-DE';
    var chosen = null;
    if (A.settings.voice) chosen = vs.filter(function (v) { return v.name === A.settings.voice; })[0];
    if (!chosen && vs.length) chosen = vs[(com.excite) % vs.length];
    if (chosen) u.voice = chosen;
    u.pitch = com.pitch * (pr && com.excite ? 1.1 : 1); u.rate = Math.min(2, com.rate * A.settings.rate * (pr && com.excite ? 1.05 : 1)); u.volume = A.settings.comm * A.settings.master;
    window.speechSynthesis.speak(u);
  } catch (e) {}
};
A.stopSpeech = function () { try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (e) {} };
A.test = function () { A.init(); lastSpeak = 0; lastType = {}; A.say('goal', { p: 'Jamal Musiala', t: 'FC Bayern', s: 'Es steht 1 zu 0.' }); A.sfx('goal'); };
if (window.speechSynthesis) { try { window.speechSynthesis.onvoiceschanged = function () { A.getVoices(); }; } catch (e) {} }
})();
