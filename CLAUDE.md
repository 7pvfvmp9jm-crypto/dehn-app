# CLAUDE.md – Hinweise für die Arbeit an dieser App

Öffentliches Repo, veröffentlicht mit GitHub Pages.

## Wichtigste Regel: nichts Persönliches
Hier landen **nie** persönliche Daten, Gesundheitsangaben, Trainingspläne echter Personen, Schlüssel oder Tokens,
auch nicht in Beispieldaten, Tests, Commits oder dieser Datei. Persönliches wird nur in der App eingegeben und bleibt
im `localStorage` des Geräts. Beispieldaten in `beispieldaten/` sind erfunden.

## Aufbau
- Reines HTML/CSS/JavaScript (ES-Module), kein Build-Schritt. `index.html` lädt `js/app.js`.
- `js/uebungen.js`: Übungskatalog (selbst geschriebene Texte)
- `js/figur.js` + `js/animationen.js`: selbst gezeichnete Strichfigur-Animationen (SVG), eine pro Übung (Test prüft das)
- `js/regeln.js`: Regelwerk für die Routine, ohne KI und ohne Zufall. Jede Änderung braucht Tests.
- `js/daten.js`: Datenquelle (Beispieldaten oder privates GitHub-Repo über die GitHub-API). Ordner einstellbar.
- `js/speicher.js`: Einstellungen, Verlauf, Sicherung (ohne Token)
- `js/timer.js`: Ton (erst nach Antippen), Wake Lock, Ablauf der Phasen
- `sw.js`: Offline-Cache. Bei Änderungen an App-Dateien `VERSION` erhöhen.

## Testen
- `node --test tests/*.test.mjs`
- Lokal starten: `python3 -m http.server` im Ordner, dann im Browser in iPhone-Größe prüfen (hell und dunkel).

## Inhaltliche Leitplanken
- Dosierung nach Warneke et al. 2025 (J Sport Health Sci 14:101067). Dehnen nicht als Verletzungsschutz,
  Erholungshilfe oder Mittel gegen Muskelkater darstellen.
- Nur bis leichtes bis mittleres Ziehen. Warnzeichen (starke, neue, anhaltende Schmerzen, Schwellung, Taubheit, Fieber)
  führen zu einem Arzt-Hinweis statt Übungen. Keine Diagnosen.
- iPhone: keine Vibration, Ton erst nach Antippen, Bildschirm per Wake Lock wach halten, keine Timer im Sperrbildschirm.
- Bilder: nur die eigenen Animationen. Neue Übung = neue Animation, im Raster in iPhone-Größe prüfen.
- Design im iOS-Stil: große Titel, gruppierte Listen (.gruppe/.zelle), schwebende Tab-Leiste (Heute, Übungen, Woche, Info, Einstellungen).
