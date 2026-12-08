// Oberfläche der App. Einfache Seiten über den Teil hinter # in der Adresse (#heute, #woche, …).
import { UEBUNGEN, UEBUNG, BEREICHE, SCHMERZ_ORTE } from "./uebungen.js";
import { erstelleRoutine, ARTEN, KRAFT, MODI, WARNZEICHEN, brauchtKraftBereich, wochenStatistik, EMPFEHLUNG } from "./regeln.js";
import { ladeDaten, letzterExport, exportStarten, aktivitaetenAm, erholungAm, alterText, plusTage, beispielAufHeute } from "./daten.js";
import { laden, speichern, sicherungErstellen, sicherungLesen } from "./speicher.js";
import { tonFreischalten, piep, wachHalten, phasen } from "./timer.js";

const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const WOCHENTAGE = ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"];
const lokalesDatum = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const wochentagIndex = (datum) => (new Date(datum + "T12:00:00").getDay() + 6) % 7;
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;

let z = laden();
let daten = null, datenFehler = null, exportInfo = null;
let sitzung = { modus: "normal", minuten: z.einstellungen.minuten, schmerzen: [] };
let ablauf = null; // laufende Routine

const speichereZ = () => speichern(z);
const heute = () => lokalesDatum();

// ----------------------------------------------------------------------------- Daten
async function datenLaden() {
  datenFehler = null;
  try {
    const q = z.einstellungen.quelle;
    if (q.art === "github" && !(q.owner && q.repo && q.token)) throw new Error("GitHub-Name, Repo und Token fehlen noch");
    const d = await ladeDaten(q);
    daten = q.art === "beispiel" ? beispielAufHeute(d, heute()) : d;
    exportInfo = q.art === "github" ? await letzterExport(q).catch(() => null) : null;
    if (q.art === "github") localStorage.setItem("dehnapp:daten", JSON.stringify(d)); // für offline
  } catch (e) {
    datenFehler = e.message;
    // Offline oder Fehler: letzten Stand vom Gerät nehmen
    const alt = z.einstellungen.quelle.art === "github" && localStorage.getItem("dehnapp:daten");
    if (alt) { daten = JSON.parse(alt); datenFehler = `${e.message}. Zeige gespeicherten Stand.`; }
  }
  render();
}

function planAm(datum) {
  const liste = z.planAenderungen[datum] ?? z.einstellungen.wochenplan[wochentagIndex(datum)] ?? [];
  return liste.map((a) => (a.art === "kraft" && !a.bereich && z.kraftBereich[datum] ? { ...a, bereich: z.kraftBereich[datum] } : a));
}

function gesternAktivitaeten(datum) {
  const g = plusTage(datum, -1);
  const echt = daten ? aktivitaetenAm(daten.aktivitaeten, g) : [];
  const hatDaten = daten?.tage.some((t) => t.datum >= g);
  const liste = hatDaten ? echt : planAm(g); // ohne aktuelle Daten: Plan von gestern
  return liste.map((a) => (a.art === "kraft" && !a.bereich && z.kraftBereich[g] ? { ...a, bereich: z.kraftBereich[g] } : a));
}

function eingaben(datum = heute()) {
  return {
    datum,
    minuten: sitzung.minuten,
    modus: sitzung.modus,
    gestern: gesternAktivitaeten(datum),
    heute: planAm(datum),
    morgen: planAm(plusTage(datum, 1)),
    erholung: daten ? erholungAm(daten.tage, datum) : null,
    verlauf: z.verlauf,
    schwachstellen: z.einstellungen.schwachstellen,
    schmerzen: sitzung.schmerzen,
  };
}

// ----------------------------------------------------------------------------- Bausteine
function datenstand() {
  const q = z.einstellungen.quelle;
  if (datenFehler) return `<div class="stand fehler">Daten konnten nicht geladen werden: ${esc(datenFehler)} <a href="#einstellungen">Einstellungen</a></div>`;
  if (!daten) return `<div class="stand">Daten werden geladen …</div>`;
  const s = daten.stand || {};
  const teile = [q.art === "beispiel" ? "Beispieldaten" : "Garmin"];
  teile.push(`Stand ${alterText(s.daten_geaendert_utc)}`);
  if (exportInfo) teile.push(`letzter Export ${alterText(exportInfo.zeit)}${exportInfo.ergebnis === "failure" ? " (fehlgeschlagen)" : exportInfo.status !== "completed" ? " (läuft)" : ""}`);
  let warn = "";
  if (s.ok === false) warn += `<div class="stand fehler">Letzter Export fehlgeschlagen: ${esc(s.fehler)}</div>`;
  if (typeof s.key_tage_uebrig === "number" && s.key_tage_uebrig <= 14)
    warn += `<div class="stand warnung">Dein Garmin-Key läuft in ${s.key_tage_uebrig} Tagen ab. Neuen Key erstellen und in GitHub eintragen.</div>`;
  const knopf = q.art === "github" ? ` <button class="klein" data-aktion="aktualisieren">Jetzt aktualisieren</button>` : "";
  return `<div class="stand">${teile.map(esc).join(" · ")}${knopf}</div>${warn}`;
}

function aktListe(liste) {
  if (!liste.length) return "nichts";
  return liste.map((a) => esc(a.art === "kraft" ? `Krafttraining${a.bereich ? ` (${KRAFT[a.bereich].name})` : ""}` : ARTEN[a.art]?.name || a.art)).join(", ");
}

function bildHtml(u, klasse = "bild") {
  if (!u.bild) return `<div class="${klasse} platzhalter" role="img" aria-label="Kein geprüftes Bild"><span>Noch kein passendes Bild<br>(siehe Anleitung)</span></div>`;
  const imgs = u.bild.map((src, i) => `<img src="${esc(src)}" alt="${esc(u.name)}${u.bild.length > 1 ? (i ? " (Endposition)" : " (Startposition)") : ""}" loading="lazy" class="${i ? "b2" : "b1"}">`).join("");
  return `<div class="${klasse}${u.bild.length > 1 ? " animiert" : ""}">${imgs}</div>`;
}

function nav(aktiv) {
  const p = [["heute", "Heute"], ["uebungen", "Übungen"], ["woche", "Woche"], ["einstellungen", "Einstellungen"]];
  return `<nav class="tabs">${p.map(([id, t]) => `<a href="#${id}" class="${aktiv === id ? "aktiv" : ""}">${t}</a>`).join("")}</nav>`;
}

// ----------------------------------------------------------------------------- Seiten
function seiteHeute() {
  const d = heute();
  const e = eingaben(d);
  const offen = [...e.gestern.map((a) => [plusTage(d, -1), a, "gestern"]), ...e.heute.map((a) => [d, a, "heute"]), ...e.morgen.map((a) => [plusTage(d, 1), a, "morgen"])]
    .filter(([, a]) => brauchtKraftBereich(a));
  const gymFrage = offen.length ? offen.filter((x, i) => offen.findIndex((y) => y[0] === x[0]) === i).map(([datum, , wann]) => `
    <div class="karte frage"><b>Krafttraining ${wann}: was ${wann === "gestern" ? "hast du" : "wirst du"} trainiert?</b>
      <div class="chips">${Object.entries(KRAFT).map(([k, v]) => `<button data-aktion="kraft" data-datum="${datum}" data-wert="${k}">${v.name}</button>`).join("")}</div></div>`).join("") : "";
  const r = erstelleRoutine(e);
  const liste = r.uebungen.map((x) => {
    const u = UEBUNG[x.id];
    return `<li><a href="#uebung/${u.id}">${bildHtml(u, "mini")}<span><b>${esc(u.name)}</b><small>${x.saetze} × ${x.sek} s${x.seiten === 2 ? " pro Seite" : ""}${x.leichter ? " · leichter" : ""}</small></span></a></li>`;
  }).join("");
  return `
  <header><h1>Deine Routine für heute</h1>${datenstand()}</header>
  ${gymFrage}
  <div class="karte">
    <div class="zeile"><span>Gestern</span><b>${aktListe(e.gestern)}</b></div>
    <div class="zeile"><span>Heute geplant</span><b>${aktListe(e.heute)} <a href="#woche" class="klein">ändern</a></b></div>
    <div class="zeile"><span>Morgen</span><b>${aktListe(e.morgen)}</b></div>
  </div>
  <div class="karte">
    <label class="regler">Dauer: <b id="minWert">${sitzung.minuten} Min.</b>
      <input type="range" min="3" max="20" step="1" value="${sitzung.minuten}" data-aktion="minuten" aria-label="Dauer in Minuten"></label>
    <label class="schalter"><input type="checkbox" data-aktion="vorSport" ${sitzung.modus === "vorSport" ? "checked" : ""}> Gleich geht's zum Sport (dynamisch, kurz gehalten)</label>
  </div>
  <div class="karte warum"><b>Warum heute diese Übungen?</b><p>${esc(r.warum)}</p><small>Modus: ${esc(MODI[r.modus]?.name || "–")} · ${mmss(r.gesamtSek)} Min.</small></div>
  <ul class="liste">${liste}</ul>
  <button class="start" data-aktion="start" ${r.uebungen.length ? "" : "disabled"}>Start</button>
  <p class="hinweis">Nur bis zu leichtem bis mittlerem Ziehen dehnen, nie in den Schmerz. Die App ist keine Therapie.</p>
  ${nav("heute")}`;
}

function seiteSchmerz() {
  const gewaehlt = new Set(sitzung.schmerzen.map((s) => s.ort));
  const details = sitzung.schmerzen.map((s) => `
    <div class="karte"><b>${esc(SCHMERZ_ORTE[s.ort].name)}</b>
      <label class="regler">Stärke: <b>${s.staerke}</b> von 10
        <input type="range" min="0" max="10" value="${s.staerke}" data-aktion="staerke" data-ort="${s.ort}"></label>
      <div class="chips">${Object.entries(WARNZEICHEN).map(([k, t]) => `<label class="chip"><input type="checkbox" data-aktion="warn" data-ort="${s.ort}" data-wert="${k}" ${s.warnzeichen.includes(k) ? "checked" : ""}> ${t}</label>`).join("")}</div>
    </div>`).join("");
  return `
  <header><a href="#heute" class="zurueck">‹ Zurück</a><h1>Tut heute etwas weh?</h1></header>
  <div class="karte"><div class="chips">${Object.entries(SCHMERZ_ORTE).map(([k, o]) => `<button class="${gewaehlt.has(k) ? "an" : ""}" data-aktion="ort" data-wert="${k}">${esc(o.name)}</button>`).join("")}</div></div>
  ${details}
  <button class="start" data-aktion="schmerzWeiter">${sitzung.schmerzen.length ? "Weiter" : "Nein, alles gut"}</button>`;
}

function seiteArzt(r) {
  return `
  <header><h1>Bitte ärztlich abklären</h1></header>
  ${r.arzt.map((a) => `<div class="karte warnung"><b>${esc(a.name)}</b>: ${esc(a.gruende.join(", "))}.<br>
    Für diesen Bereich gibt es heute keine Übungen. Lass das bitte von einer Ärztin oder einem Arzt anschauen.</div>`).join("")}
  ${r.uebungen.length ? `<p>Die übrigen Bereiche kannst du schonend dehnen.</p><button class="start" data-aktion="los">Mit den übrigen Übungen starten</button>` : `<p>${esc(r.warum)}</p>`}
  <a href="#heute" class="knopf">Zurück zur Startseite</a>`;
}

function seiteAblauf() {
  const a = ablauf;
  const p = a.phasen[a.i];
  const u = UEBUNG[p.id];
  const nr = a.routine.uebungen.findIndex((x) => x.id === p.id) + 1;
  const titel = p.art === "vorbereiten" ? "Gleich geht's los" : p.art === "pause" ? p.text : p.art === "bewegen" ? "Bewegen" : "Halten";
  const info = p.satz ? `Satz ${p.satz}/${p.saetze}${p.seite ? ` · ${p.seite}` : ""}` : p.text || "";
  const leichter = a.routine.uebungen.find((x) => x.id === p.id)?.leichter;
  return `
  <div class="ablauf ${p.art}">
    <div class="oben"><span>Übung ${nr}/${a.routine.uebungen.length}</span><button class="klein" data-aktion="beenden">Beenden</button></div>
    ${bildHtml(u)}
    <h2>${esc(u.name)}</h2>
    ${leichter ? `<p class="hinweis">Leichtere Variante: ${esc(u.leichter)}</p>` : ""}
    <div class="phase">${titel}<small>${esc(info)}</small></div>
    <div class="zeit" id="zeit">${Math.ceil(a.rest)}</div>
    ${a.pausiert ? `<p class="hinweis">Pausiert${a.grund ? ` (${esc(a.grund)})` : ""}</p>` : ""}
    <div class="knoepfe">
      <button data-aktion="pause">${a.pausiert ? "Weiter" : "Pause"}</button>
      <button data-aktion="weiter">Überspringen</button>
    </div>
    <details><summary>Anleitung</summary>${uebungText(u)}</details>
  </div>`;
}

function seiteFertig() {
  const s = wochenStatistik(z.verlauf, heute());
  return `
  <header><h1>Geschafft!</h1></header>
  <div class="karte"><p>Diese Woche: <b>${s.tage}</b> ${s.tage === 1 ? "Tag" : "Tage"} gedehnt, <b>${s.minuten}</b> Minuten.</p></div>
  <div class="karte"><b>Empfehlung</b><p>${esc(EMPFEHLUNG)}</p></div>
  <a href="#heute" class="start">Zur Startseite</a>`;
}

function uebungText(u) {
  return `
  <ol>${u.anleitung.map((s) => `<li>${esc(s)}</li>`).join("")}</ol>
  <h3>Was bringt das?</h3><p>${esc(u.bringt)}</p>
  <h3>Wo spüren?</h3><p>${esc(u.spueren)}</p>
  <h3>Häufige Fehler</h3><ul>${u.fehler.map((f) => `<li>${esc(f)}</li>`).join("")}</ul>
  <h3>Leichtere Variante</h3><p>${esc(u.leichter)}</p>
  <p class="hinweis">Nur bis zu leichtem bis mittlerem Ziehen. Bei Schmerz sofort lösen.</p>`;
}

function seiteUebung(id) {
  const u = UEBUNG[id];
  if (!u) return seiteUebungen();
  const dosis = MODI.normal[u.typ];
  return `
  <header><a href="javascript:history.back()" class="zurueck">‹ Zurück</a><h1>${esc(u.name)}</h1></header>
  ${bildHtml(u)}
  <div class="karte"><div class="zeile"><span>Art</span><b>${u.typ === "statisch" ? "Halten" : "Bewegen"}</b></div>
    <div class="zeile"><span>Dauer</span><b>${dosis.saetze} × ${dosis.sek} s${u.seiten === 2 ? " pro Seite" : ""}</b></div>
    <div class="zeile"><span>Bereich</span><b>${u.bereiche.map((b) => BEREICHE[b]).join(", ")}</b></div>
    <div class="zeile"><span>Knie</span><b>${{ frei: "keine Last", leicht: "leicht gebeugt", knien: "im Knien", beugung: "stark gebeugt" }[u.knie]}</b></div></div>
  <div class="karte">${uebungText(u)}</div>`;
}

function seiteUebungen() {
  const gruppe = (typ, titel) => `<h2>${titel}</h2><ul class="liste">${UEBUNGEN.filter((u) => u.typ === typ).map((u) =>
    `<li><a href="#uebung/${u.id}">${bildHtml(u, "mini")}<span><b>${esc(u.name)}</b><small>${u.bereiche.map((b) => BEREICHE[b]).join(", ")}</small></span></a></li>`).join("")}</ul>`;
  return `<header><h1>Übungen</h1></header>${gruppe("statisch", "Halten (statisch)")}${gruppe("dynamisch", "Bewegen (dynamisch, vor dem Sport)")}${nav("uebungen")}`;
}

function aktEditor(liste, ziel) {
  const items = liste.map((a, i) => `<span class="chip an">${esc(a.art === "kraft" ? `Krafttraining${a.bereich ? ` (${KRAFT[a.bereich].name})` : ""}` : ARTEN[a.art].name)}
    <button class="x" data-aktion="aktWeg" data-ziel="${ziel}" data-i="${i}" aria-label="entfernen">×</button></span>`).join("");
  const optionen = Object.entries(ARTEN).map(([k, v]) => `<option value="${k}">${esc(v.name)}</option>`).join("")
    + Object.entries(KRAFT).map(([k, v]) => `<option value="kraft:${k}">Krafttraining (${v.name})</option>`).join("");
  return `<div class="chips">${items}<select data-aktion="aktNeu" data-ziel="${ziel}"><option value="">+ hinzufügen</option>${optionen}</select></div>`;
}

function seiteWoche() {
  const d = heute();
  const s = wochenStatistik(z.verlauf, d);
  const bereiche = Object.entries(s.proBereich).sort((a, b) => b[1] - a[1]).map(([b, n]) => `${BEREICHE[b]}: ${n}×`).join(", ") || "noch nichts";
  const geaendert = d in z.planAenderungen;
  return `
  <header><h1>Woche</h1></header>
  <div class="karte"><b>Diese Woche</b><p>${s.tage} ${s.tage === 1 ? "Tag" : "Tage"} gedehnt, ${s.minuten} Minuten.<br><small>${esc(bereiche)}</small></p></div>
  <div class="karte"><b>Empfehlung</b><p>${esc(EMPFEHLUNG)}</p><small>Quelle: Warneke et al. 2025, J Sport Health Sci 14:101067</small></div>
  <div class="karte"><b>Nur heute (${WOCHENTAGE[wochentagIndex(d)]})</b>${geaendert ? ` <button class="klein" data-aktion="heuteZurueck">wie Wochenplan</button>` : ""}
    ${aktEditor(planAm(d), "heute")}</div>
  <h2>Wochenplan</h2>
  ${WOCHENTAGE.map((t, i) => `<div class="karte"><b>${t}</b>${aktEditor(z.einstellungen.wochenplan[i], "w" + i)}</div>`).join("")}
  ${nav("woche")}`;
}

function seiteEinstellungen() {
  const e = z.einstellungen, q = e.quelle;
  return `
  <header><h1>Einstellungen</h1></header>
  <div class="karte"><label class="regler">Standard-Dauer: <b>${e.minuten} Min.</b>
    <input type="range" min="3" max="20" value="${e.minuten}" data-aktion="stdMinuten"></label>
    <label class="schalter"><input type="checkbox" data-aktion="ton" ${e.ton ? "checked" : ""}> Ton beim Wechsel</label></div>
  <div class="karte"><b>Meine Schwachstellen</b><p><small>Diese Bereiche kommen öfter dran.</small></p>
    <div class="chips">${Object.entries(BEREICHE).map(([k, v]) => `<button class="${e.schwachstellen.includes(k) ? "an" : ""}" data-aktion="schwach" data-wert="${k}">${esc(v)}</button>`).join("")}</div></div>
  <div class="karte"><b>Datenquelle</b>
    <label class="schalter"><input type="radio" name="quelle" value="beispiel" data-aktion="quelle" ${q.art === "beispiel" ? "checked" : ""}> Erfundene Beispieldaten</label>
    <label class="schalter"><input type="radio" name="quelle" value="github" data-aktion="quelle" ${q.art === "github" ? "checked" : ""}> Mein privates GitHub-Repo</label>
    ${q.art === "github" ? `
    <label>GitHub-Name<input data-feld="owner" value="${esc(q.owner)}" autocapitalize="off" autocomplete="off"></label>
    <label>Repo<input data-feld="repo" value="${esc(q.repo)}" autocapitalize="off" autocomplete="off"></label>
    <label>Ordner<input data-feld="pfad" value="${esc(q.pfad)}" autocapitalize="off" autocomplete="off"><small>Während des Tests <code>daten/cloud</code>, nach dem Umschalten <code>daten</code>.</small></label>
    <label>Token<input data-feld="token" type="password" value="${esc(q.token)}" autocomplete="off"><small>Fine-grained Token nur für dieses Repo: Contents „Read-only“, Actions „Read and write“. Bleibt nur auf diesem Gerät.</small></label>
    <button data-aktion="quelleTesten">Speichern und testen</button>` : ""}
  </div>
  <div class="karte"><b>Sicherung</b><p><small>Einstellungen und Verlauf als Datei. Das Token ist nicht enthalten.</small></p>
    <button data-aktion="export">Sicherung exportieren</button>
    <label class="knopf">Sicherung importieren<input type="file" accept="application/json,.json" data-aktion="import" hidden></label></div>
  <div class="karte"><b>Über die App</b>
    <p><small>Keine Therapie und kein Ersatz für ärztlichen Rat. Dehnen verbessert die Beweglichkeit. Vor Verletzungen schützt es nicht nachweislich, und gegen Muskelkater hilft es nicht.</small></p>
    <p><small>Dosierung nach Warneke et al. 2025, J Sport Health Sci 14:101067.<br>
    Übungsbilder: <a href="https://repdb.co" rel="nofollow" target="_blank">Exercise data by RepDB (repdb.co)</a>. Übungen ohne geprüft passendes Bild zeigen einen Platzhalter.</small></p></div>
  ${nav("einstellungen")}`;
}

// ----------------------------------------------------------------------------- Ablauf der Routine
function starteAblauf(routine) {
  ablauf = { routine, phasen: phasen(routine, UEBUNG), i: 0, rest: 0, ende: 0, pausiert: false, start: Date.now(), gehalten: 0 };
  ablauf.rest = ablauf.phasen[0].sek;
  ablauf.ende = Date.now() + ablauf.rest * 1000;
  wachHalten(true);
  location.hash = "#ablauf";
  tick();
}

function naechstePhase() {
  const a = ablauf;
  a.i++;
  if (a.i >= a.phasen.length) return fertig();
  const p = a.phasen[a.i];
  a.rest = p.sek;
  a.ende = Date.now() + p.sek * 1000;
  if (z.einstellungen.ton) (p.art === "halten" || p.art === "bewegen") ? piep(0.25, 0.35, 988) : piep(0.15, 0.25, 660);
  render();
}

let tickTimer = null;
function tick() {
  clearInterval(tickTimer);
  tickTimer = setInterval(() => {
    const a = ablauf;
    if (!a || a.pausiert) return;
    const vorher = Math.ceil(a.rest);
    a.rest = Math.max(0, (a.ende - Date.now()) / 1000);
    const p = a.phasen[a.i];
    if (p.art === "halten" || p.art === "bewegen") a.gehalten += 0.25;
    const jetzt = Math.ceil(a.rest);
    if (jetzt !== vorher && jetzt <= 3 && jetzt > 0 && z.einstellungen.ton) piep(0.06, 0.15, 520);
    const el = $("#zeit");
    if (el) el.textContent = jetzt;
    if (a.rest <= 0) naechstePhase();
  }, 250);
}

function pausieren(grund) {
  if (!ablauf || ablauf.pausiert) return;
  ablauf.pausiert = true;
  ablauf.grund = grund;
  render();
}

function fortsetzen() {
  if (!ablauf) return;
  ablauf.pausiert = false;
  ablauf.grund = "";
  ablauf.ende = Date.now() + ablauf.rest * 1000;
  wachHalten(true);
  render();
}

function fertig(abgebrochen = false) {
  clearInterval(tickTimer);
  wachHalten(false);
  const a = ablauf;
  ablauf = null;
  const ids = abgebrochen ? [...new Set(a.phasen.slice(0, a.i + 1).filter((p) => p.art !== "vorbereiten").map((p) => p.id))] : a.routine.uebungen.map((u) => u.id);
  if (ids.length) {
    z.verlauf.push({ datum: heute(), zeit: new Date().toISOString(), sekunden: Math.round(a.gehalten), modus: a.routine.modus,
      uebungen: ids, bereiche: [...new Set(ids.flatMap((id) => UEBUNG[id].bereiche))] });
    z.verlauf = z.verlauf.slice(-1000);
    speichereZ();
  }
  if (z.einstellungen.ton && !abgebrochen) { piep(0.2, 0.3, 784); setTimeout(() => piep(0.3, 0.3, 1046), 220); }
  location.hash = abgebrochen ? "#heute" : "#fertig";
}

document.addEventListener("visibilitychange", () => {
  // iPhone: Bei gesperrtem Bildschirm laufen keine Timer -> lieber anhalten als falsch weiterzählen
  if (document.hidden) pausieren("Bildschirm war aus");
});

// ----------------------------------------------------------------------------- Ereignisse
document.addEventListener("click", async (ev) => {
  const t = ev.target.closest("[data-aktion]");
  if (!t || t.tagName === "INPUT" || t.tagName === "SELECT") return;
  const a = t.dataset.aktion;
  if (a === "start") { tonFreischalten(); sitzung.schmerzen = []; location.hash = "#schmerz"; }
  if (a === "ort") {
    const ort = t.dataset.wert;
    const i = sitzung.schmerzen.findIndex((s) => s.ort === ort);
    i >= 0 ? sitzung.schmerzen.splice(i, 1) : sitzung.schmerzen.push({ ort, staerke: 3, warnzeichen: [] });
    render();
  }
  if (a === "schmerzWeiter") {
    tonFreischalten();
    const r = erstelleRoutine(eingaben());
    if (r.arzt.length || !r.uebungen.length) { location.hash = "#arzt"; return; }
    starteAblauf(r);
  }
  if (a === "los") { tonFreischalten(); starteAblauf(erstelleRoutine(eingaben())); }
  if (a === "pause") { tonFreischalten(); ablauf?.pausiert ? fortsetzen() : pausieren(""); }
  if (a === "weiter") { if (ablauf?.pausiert) fortsetzen(); naechstePhase(); }
  if (a === "beenden") fertig(true);
  if (a === "kraft") { z.kraftBereich[t.dataset.datum] = t.dataset.wert; speichereZ(); render(); }
  if (a === "schwach") {
    const s = z.einstellungen.schwachstellen, k = t.dataset.wert;
    z.einstellungen.schwachstellen = s.includes(k) ? s.filter((x) => x !== k) : [...s, k];
    speichereZ(); render();
  }
  if (a === "aktWeg") { liste(t.dataset.ziel, (l) => l.splice(+t.dataset.i, 1)); }
  if (a === "heuteZurueck") { delete z.planAenderungen[heute()]; speichereZ(); render(); }
  if (a === "quelleTesten") {
    document.querySelectorAll("[data-feld]").forEach((i) => { z.einstellungen.quelle[i.dataset.feld] = i.value.trim(); });
    speichereZ(); daten = null; render(); await datenLaden();
    alertText(datenFehler ? `Fehler: ${datenFehler}` : `Verbunden: ${daten.tage.length} Tage, ${daten.aktivitaeten.length} Aktivitäten.`);
  }
  if (a === "aktualisieren") {
    try { await exportStarten(z.einstellungen.quelle); alertText("Export gestartet. In etwa einer Minute neu laden."); setTimeout(datenLaden, 60000); }
    catch (e) { alertText(`Start nicht möglich: ${e.message}`); }
  }
  if (a === "export") {
    const blob = new Blob([sicherungErstellen(z)], { type: "application/json" });
    const link = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: `dehn-app-sicherung-${heute()}.json` });
    link.click();
  }
});

document.addEventListener("input", (ev) => {
  const t = ev.target, a = t.dataset.aktion;
  // Beim Ziehen nur die Zahl ändern, neu aufbauen erst beim Loslassen (sonst bricht das Ziehen ab)
  if (a === "minuten" || a === "stdMinuten") t.closest("label").querySelector("b").textContent = `${t.value} Min.`;
  if (a === "staerke") { sitzung.schmerzen.find((s) => s.ort === t.dataset.ort).staerke = +t.value; t.closest("label").querySelector("b").textContent = t.value; }
});

document.addEventListener("change", async (ev) => {
  const t = ev.target, a = t.dataset.aktion;
  if (a === "minuten") { sitzung.minuten = +t.value; render(); }
  if (a === "stdMinuten") { z.einstellungen.minuten = sitzung.minuten = +t.value; speichereZ(); render(); }
  if (a === "vorSport") { sitzung.modus = t.checked ? "vorSport" : "normal"; render(); }
  if (a === "ton") { z.einstellungen.ton = t.checked; speichereZ(); }
  if (a === "warn") {
    const s = sitzung.schmerzen.find((x) => x.ort === t.dataset.ort);
    s.warnzeichen = t.checked ? [...s.warnzeichen, t.dataset.wert] : s.warnzeichen.filter((w) => w !== t.dataset.wert);
  }
  if (a === "quelle") { z.einstellungen.quelle.art = t.value; speichereZ(); daten = null; render(); datenLaden(); }
  if (a === "aktNeu" && t.value) {
    const [art, bereich] = t.value.split(":");
    liste(t.dataset.ziel, (l) => l.push(bereich ? { art, bereich } : { art }));
  }
  if (a === "import" && t.files[0]) {
    try { z = sicherungLesen(await t.files[0].text(), z); speichereZ(); alertText("Sicherung importiert."); render(); }
    catch (e) { alertText(e.message); }
  }
});

function liste(ziel, fn) {
  if (ziel === "heute") {
    const d = heute();
    const l = structuredClone(planAm(d));
    fn(l);
    z.planAenderungen[d] = l;
  } else {
    fn(z.einstellungen.wochenplan[+ziel.slice(1)]);
  }
  speichereZ();
  render();
}

function alertText(text) {
  const el = Object.assign(document.createElement("div"), { className: "toast", textContent: text });
  document.body.append(el);
  setTimeout(() => el.remove(), 4000);
}

// ----------------------------------------------------------------------------- Rendern
function render() {
  const [seite, param] = location.hash.slice(1).split("/");
  const app = $("#app");
  if (seite !== "ablauf" && ablauf) { fertig(true); return; }
  let html;
  if (seite === "schmerz") html = seiteSchmerz();
  else if (seite === "arzt") html = seiteArzt(erstelleRoutine(eingaben()));
  else if (seite === "ablauf" && ablauf) html = seiteAblauf();
  else if (seite === "fertig") html = seiteFertig();
  else if (seite === "uebung") html = seiteUebung(param);
  else if (seite === "uebungen") html = seiteUebungen();
  else if (seite === "woche") html = seiteWoche();
  else if (seite === "einstellungen") html = seiteEinstellungen();
  else html = seiteHeute();
  const scroll = window.scrollY;
  app.innerHTML = html;
  if (render.letzte === location.hash) window.scrollTo(0, scroll);
  render.letzte = location.hash;
}

// Bild lädt nicht (z. B. offline beim ersten Start): Platzhalter statt kaputtem Bild
document.addEventListener("error", (ev) => {
  const img = ev.target;
  if (img.tagName !== "IMG") return;
  const box = img.parentElement;
  box.classList.add("platzhalter");
  box.classList.remove("animiert");
  box.innerHTML = box.classList.contains("mini") ? "" : "<span>Bild nicht geladen</span>";
}, true);

window.addEventListener("hashchange", () => { window.scrollTo(0, 0); render(); });
render();
datenLaden();

if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js").catch(() => {});
