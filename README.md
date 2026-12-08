# Dehnen – tägliche Dehnroutine als Web-App

Eine Web-App fürs Handy („Zum Home-Bildschirm“), die jeden Tag eine kurze Dehnroutine vorschlägt.
Sie richtet sich nach dem Training von gestern, heute und morgen, nach Schlaf und Erholung (z. B. aus Garmin-Daten),
nach den zuletzt gedehnten Bereichen und nach selbst gewählten Schwachstellen. Feste Regeln, keine KI.

- Läuft komplett im Browser, offline nutzbar. Einstellungen und Verlauf bleiben auf dem Gerät.
- Ohne eigene Daten zeigt die App erfundene Beispieldaten.
- Mit eigenen Daten: privates GitHub-Repo mit `tage.csv` und `aktivitaeten.csv` (Trennzeichen `;`) und ein
  fine-grained Token, das nur dieses Repo lesen darf. Das Token wird nur auf dem Gerät gespeichert.

**Keine Therapie und kein Ersatz für ärztlichen Rat.** Nur bis zu leichtem bis mittlerem Ziehen dehnen.

## Quellen
- Dosierung: Warneke K. et al. (2025). Practical recommendations on stretching exercise: A Delphi consensus statement
  of international research experts. *J Sport Health Sci* 14:101067.
- Übungsbilder: [Exercise data by RepDB (repdb.co)](https://repdb.co), Free Tier, Nutzung in Apps mit Namensnennung.

## Entwicklung
```
node --test tests/*.test.mjs     # Tests
python3 -m http.server           # lokal starten, dann http://localhost:8000
```
