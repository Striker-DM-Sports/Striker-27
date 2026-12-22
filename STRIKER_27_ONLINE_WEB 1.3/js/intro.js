/* DM Sports startup presentation */
(function () {
  'use strict';
  var S = window.S27, UI = S.UI, A = S.Audio, original = UI.mainMenu, shown = false;
  UI.mainMenu = function () {
    if (shown) return original.apply(UI, arguments);
    shown = true;
    var overlay = document.createElement('div'), stopped = false, stopAudio = null, timer;
    overlay.className = 's27-overlay dm-intro';
    overlay.innerHTML = '<div class="dm-picture"></div><div class="dm-shade"></div><div class="dm-brand"><strong>DM Sports</strong><span>WE LOVE THE GAME</span></div><button class="btn primary dm-next">Weiter / Überspringen ▶</button><small>Enter · Escape · Controller</small>';
    var style = document.createElement('style');
    style.textContent = '.dm-intro{position:fixed;inset:0;z-index:10000;overflow:hidden;background:#05100d;color:white;display:flex;align-items:center;justify-content:center;flex-direction:column}.dm-picture,.dm-shade{position:absolute;inset:0;pointer-events:none}.dm-picture{background:url("assets/dm-sports-intro.png") center/cover no-repeat;animation:dmZoom 7s ease-out both}.dm-shade{background:linear-gradient(0deg,#020a08cc,transparent 55%,#020a0844)}.dm-brand{position:relative;text-align:center;text-shadow:0 3px 20px #000;animation:dmReveal 1.2s ease-out both;display:flex;flex-direction:column}.dm-brand strong{font:italic 900 clamp(48px,10vw,150px)/1 Arial,sans-serif;letter-spacing:-.05em}.dm-brand span{font:800 clamp(16px,3vw,44px)/1.8 Arial,sans-serif;letter-spacing:.23em;color:#a6ff49}.dm-next,.dm-intro small{position:absolute;bottom:9%;z-index:1}.dm-intro small{bottom:4%;opacity:.8}.dm-next:focus{outline:3px solid white}@keyframes dmZoom{from{transform:scale(1.02)}to{transform:scale(1.12)}}@keyframes dmReveal{from{opacity:0;transform:translateY(22px)}to{opacity:1;transform:translateY(0)}}@media(prefers-reduced-motion:reduce){.dm-picture,.dm-brand{animation:none}}';
    document.head.appendChild(style); document.body.appendChild(overlay);
    function audio() { A.init(); if (!stopped && !stopAudio) stopAudio = A.introAmbience(); }
    function finish() {
      if (stopped) return; stopped = true; clearTimeout(timer);
      if (stopAudio) stopAudio();
      window.removeEventListener('keydown', key); window.removeEventListener('pointerdown', audio);
      overlay.remove(); style.remove(); original.call(UI);
    }
    function key(e) { audio(); if (e.key === 'Enter' || e.key === 'Escape' || e.key.toLowerCase() === 'v') { e.preventDefault(); finish(); } }
    overlay.querySelector('button').onclick = finish;
    window.addEventListener('keydown', key); window.addEventListener('pointerdown', audio);
    overlay.querySelector('button').focus(); audio(); timer = setTimeout(finish, 6500);
  };
})();
