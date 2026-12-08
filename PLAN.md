# PLAN.md

## Phase 2: Dehnroutine (in Arbeit)
- [x] Übungskatalog: 31 Übungen ohne Hilfsmittel, Knie-Belastung je Übung markiert
- [x] Regelwerk mit Tests: Aktivitäten gestern/heute/morgen, Erholung, Schwachstellen, zuletzt gedehnt, Schmerzen
- [x] Startseite, Gym-Frage, Schmerz-Abfrage, Arzt-Hinweis, Ablauf mit Timer und Ton, Wake Lock
- [x] Übungsliste und Detailseiten, Wochenplan mit „nur heute“, Wochenempfehlung
- [x] Einstellungen: Dauer, Schwachstellen, Datenquelle (Beispiel oder GitHub-Repo), Sicherung
- [x] PWA: Manifest, Icon, Service Worker (offline), heller und dunkler Modus
- [ ] Auf einem echten iPhone testen (Ton, Wake Lock, Home-Bildschirm)
- [ ] Bilder für Platzhalter-Übungen finden (nur mit geprüfter Lizenz)

## Phase 3: Rückblick (offen)
Diagramme zu Schlaf, HRV, Ruhepuls, Body Battery, Stress, Aktivitäten, Woche/Monat, Dehn-Statistik,
jeweils mit kurzem „Was heißt das?“ aus festen Regeln. Datenstand immer sichtbar.

## Entscheidungen
- Kein Build-Schritt, damit die App ohne Werkzeuge änderbar bleibt.
- Datenquelle austauschbar: Ordner im Repo ist eine Einstellung (Test: `daten/cloud`, später `daten`).
- Statt Bildern: selbst gezeichnete Animationen (js/figur.js, js/animationen.js), offline im Cache.
- Sicherung enthält kein Token.

## Änderungen 08.12. (Wünsche nach erstem Test)
- Animationen statt Bilder, iOS-Design, aufgeräumte Startseite, Reiter „Info“ (Garmin-Export-Stand, Werte, letzte Aktivitäten), Verbinden-Assistent mit vorausgefülltem GitHub-Token-Link.
