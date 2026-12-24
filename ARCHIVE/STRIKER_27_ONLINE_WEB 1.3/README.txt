STRIKER 27 – 3D-PC-Fußballspiel
================================

START
  1. ZIP entpacken (Ordner STRIKER_27).
  2. index.html per Doppelklick im Browser öffnen (Chrome / Edge / Firefox, WebGL nötig).
     Es wird kein Server und keine Internetverbindung benötigt.

ORDNERSTRUKTUR
  index.html            Einstiegspunkt
  css/style.css         Neon-Design (#2cff05 / #00b4ff)
  assets/logo.png       Logo (Favicon, Ladebildschirm, Hauptmenü) – kann durch dein eigenes Bild
                        (PNG, quadratisch) ersetzt werden
  js/three.min.js       Three.js r149 (lokal, offline)
  js/database.js        Ligen, Vereine, Kader, Formationen, Stadien, Jubel
  js/audio.js           Web-Audio-Atmosphäre, Effekte, Live-Kommentator (Web Speech API)
  js/world.js           3D-Welt: Rasen, Stadien, Spieler, Menü-Szene, Vorschauen
  js/cutscenes.js       10 Torjubel, Intro, Einlauf, Wiederholungen, Transfer-Präsentation
  js/gameplay.js        Match-Engine, Torwart-KI, Steuerung, HUD, Pause-Menü
  js/career.js          Manager-/Spieler-Karriere, Speichern, Transfers, Jugend, Champions League
  js/ui-hub.js          Hauptmenü, Teamauswahl, Pre-Match-Hub, Einstellungen

STEUERUNG
  W A S D        Laufen            Shift (links)  Sprinten
  E / Linksklick Schießen/Klären   F / Rechtsklick Passen
  Q (halten)     Flanke (Kraftbalken)  C  Steilpass
  Y              Grätsche          M  Spieler wechseln
  - / +          Taktik defensiver / offensiver
  V              Cutscene / Jubel / Wiederholung überspringen
  ESC            Pause-Menü

HINWEISE
  - Spielstände liegen im localStorage des Browsers; zusätzlich JSON-Export/Import im Karriere-Menü.
  - Der Kommentator nutzt die Sprachausgabe des Browsers (Stimme im Audio-Menü wählbar).
  - Champions League: 36 Teams, Ligaphase mit 8 Spieltagen, K.o.-Runde in Einzelspielen.
