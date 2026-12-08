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
- Bilder werden zur Laufzeit von RepDB geladen und vom Service Worker zwischengespeichert.
- Sicherung enthält kein Token.
