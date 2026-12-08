// Oberfläche der App. Einfache Seiten über den Teil hinter # in der Adresse (#heute, #uebungen, #info, …).
import { UEBUNGEN, UEBUNG, BEREICHE, SCHMERZ_ORTE } from "./uebungen.js";
import { ANIMATIONEN } from "./animationen.js";
import { animiere, standbild } from "./figur.js";
import { erstelleRoutine, ARTEN, KRAFT, MODI, WARNZEICHEN, brauchtKraftBereich, wochenStatistik, EMPFEHLUNG } from "./regeln.js";
import { ladeDaten, letzterExport, exportStarten, aktivitaetenAm, erholungAm, alterText, plusTage, beispielAufHeute, artVonGarmin } from "./daten.js";
import { laden, speichern, sicherungErstellen, sicherungLesen } from "./speicher.js";
import { tonFreischalten, piep, wachHalten, phasen } from "./timer.js";

const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const WOCHENTAGE = ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"];
const lokalesDatum = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const wochentagIndex = (datum) => (new Date(datum + "T12:00:00").getDay() + 6) % 7;
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;
const zahl = (v, stellen = 0) => Number(v).toLocaleString("de-DE", { maximumFractionDigits: stellen, minimumFractionDigits: stellen });

let z = laden();
let daten = null, datenFehler = null, exportInfo = null, laedt = false;
let sitzung = { modus: "normal", minuten: z.einstellungen.minuten, schmerzen: [] };
let ablauf = null; // laufende Routine

// GitHub-Name aus der Adresse ableiten (<name>.github.io), damit man ihn nicht eintippen muss
{
  const q = z.einstellungen.quelle;
  const m = location.hostname.match(/^([a-z0-9-]+)\.github\.io$/i);
  if (!q.owner && m) q.owner = m[1];
  if (!q.repo) q.repo = "garmin-daten";
  if (!q.pfad) q.pfad = "daten/cloud";
}

const speichereZ = () => speichern(z);
const heute = () => lokalesDatum();

// ----------------------------------------------------------------------------- Daten
async function datenLaden() {
  datenFehler = null;
  laedt = true;
  try {
    const q = z.einstellungen.quelle;
    if (q.art === "github" && !(q.owner && q.repo && q.token)) throw new Error("Noch nicht verbunden");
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
  laedt = false;
  if (!ablauf) render();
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
const ICONS = {
  heute: '<circle cx="12" cy="4.6" r="2.1"/><path d="M4.5 9.5 12 11l7.5-1.5M12 11v4.2l-4.2 5.6M12 15.2l4.2 5.6"/>',
  uebungen: '<path d="M9 6.5h11M9 12h11M9 17.5h11"/><circle cx="4.6" cy="6.5" r="1.1"/><circle cx="4.6" cy="12" r="1.1"/><circle cx="4.6" cy="17.5" r="1.1"/>',
  woche: '<rect x="3.5" y="5" width="17" height="15.5" rx="3.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  info: '<path d="M2.5 12.5h4l2.2-5.5 4.3 10.5 2.3-5h6.2"/>',
  einstellungen: '<path d="M4 7h9M18 7h2M4 17h3M12 17h8"/><circle cx="15.5" cy="7" r="2.4"/><circle cx="9.5" cy="17" r="2.4"/>',
};
const icon = (n) => `<svg viewBox="0 0 24 24" class="icon" aria-hidden="true">${ICONS[n]}</svg>`;

function nav(aktiv) {
  const p = [["heute", "Heute"], ["uebungen", "Übungen"], ["woche", "Woche"], ["info", "Info"], ["einstellungen", "Einstellungen"]];
  return `<nav class="tabs" aria-label="Bereiche">${p.map(([id, t]) =>
    `<a href="#${id}" class="${aktiv === id ? "aktiv" : ""}" ${aktiv === id ? 'aria-current="page"' : ""}>${icon(id)}<span>${t}</span></a>`).join("")}</nav>`;
}

/** Abschnitt im iOS-Stil: Überschrift, weiße Karte mit Zeilen, Fußnote. */
const gruppe = (titel, inhalt, fuss = "") =>
  `<section class="gruppe">${titel ? `<h2>${titel}</h2>` : ""}<div class="zellen">${inhalt}</div>${fuss ? `<p class="fuss">${fuss}</p>` : ""}</section>`;
const zelle = (links, rechts = "", href = "") => href
  ? `<a class="zelle pfeil" href="${href}"><span class="links">${links}</span><span class="rechts">${rechts}</span></a>`
  : `<div class="zelle"><span class="links">${links}</span><span class="rechts">${rechts}</span></div>`;
const kopf = (titel, zurueck = "") =>
  `<header class="kopf">${zurueck ? `<a href="${zurueck}" class="zurueck">‹ Zurück</a>` : ""}<h1>${titel}</h1></header>`;

// Animation (läuft) oder Vorschaubild (steht) für eine Übung
const figur = (id, klasse = "figurbox") => `<div class="${klasse}" data-anim="${id}" role="img" aria-label="Animation: ${esc(UEBUNG[id]?.name)}"></div>`;
const mini = (id) => `<div class="mini">${ANIMATIONEN[id] ? standbild(ANIMATIONEN[id]) : ""}</div>`;

let stopper = [];
function animationenStarten() {
  stopper.forEach((s) => s());
  stopper = [];
  document.querySelectorAll("[data-anim]").forEach((el) => {
    const a = ANIMATIONEN[el.dataset.anim];
    if (a) stopper.push(animiere(el, a));
  });
}

function aktName(a) {
  return a.art === "kraft" ? `Krafttraining${a.bereich ? ` (${KRAFT[a.bereich].name})` : ""}` : ARTEN[a.art]?.name || a.art;
}
const aktListe = (liste) => (liste.length ? liste.map((a) => esc(aktName(a))).join(", ") : "nichts");

function datenZeile() {
  const q = z.einstellungen.quelle;
  if (datenFehler && !daten) return `<span class="rot">Daten nicht geladen</span>`;
  if (!daten) return "lädt …";
  const s = daten.stand || {};
  return `${q.art === "beispiel" ? "Beispieldaten" : "Garmin"} · ${esc(alterText(s.daten_geaendert_utc))}`;
}

// ----------------------------------------------------------------------------- Seite: Heute
function seiteHeute() {
  const d = heute();
  const e = eingaben(d);
  const offen = [...e.gestern.map((a) => [plusTage(d, -1), a, "gestern"]), ...e.heute.map((a) => [d, a, "heute"]), ...e.morgen.map((a) => [plusTage(d, 1), a, "morgen"])]
    .filter(([, a]) => brauchtKraftBereich(a));
  const gymFrage = offen.filter((x, i) => offen.findIndex((y) => y[0] === x[0]) === i).map(([datum, , wann]) =>
    gruppe("", `<div class="zelle block"><b>Krafttraining ${wann}: was ${wann === "gestern" ? "hast du" : "wirst du"} trainiert?</b>
      <div class="chips">${Object.entries(KRAFT).map(([k, v]) => `<button data-aktion="kraft" data-datum="${datum}" data-wert="${k}">${v.name}</button>`).join("")}</div></div>`)).join("");
  const r = erstelleRoutine(e);
  const liste = r.uebungen.map((x) => {
    const u = UEBUNG[x.id];
    return `<a class="zelle pfeil uebung" href="#uebung/${u.id}">${mini(u.id)}<span class="links"><b>${esc(u.name)}</b><small>${x.saetze} × ${x.sek} s${x.seiten === 2 ? " pro Seite" : ""}${x.leichter ? " · leichter" : ""}</small></span></a>`;
  }).join("");
  const datum = new Date().toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long" });
  const hinweis = z.einstellungen.quelle.art === "beispiel"
    ? `<a class="banner" href="#einstellungen/verbinden">Du siehst Beispieldaten. <b>Mit deinen Garmin-Daten verbinden ›</b></a>` : "";
  return `
  <header class="kopf"><p class="oberzeile">${esc(datum)}</p><h1>Deine Routine für heute</h1></header>
  ${hinweis}
  ${gymFrage}
  <section class="held">
    ${r.uebungen.length ? figur(r.uebungen[0].id, "figurbox gross") : ""}
    <div class="held-zahlen"><div><b>${mmss(r.gesamtSek)}</b><small>Minuten</small></div><div><b>${r.uebungen.length}</b><small>Übungen</small></div><div><b>${esc(MODI[r.modus]?.name || "–")}</b><small>Modus</small></div></div>
    <p class="warum">${esc(r.warum)}</p>
    <button class="start" data-aktion="start" ${r.uebungen.length ? "" : "disabled"}>Start</button>
  </section>
  ${gruppe("Übungen", liste || `<div class="zelle">Heute keine Übungen.</div>`)}
  ${gruppe("Anpassen", `
    <label class="zelle block regler"><span class="links">Dauer</span><b id="minWert">${sitzung.minuten} Min.</b>
      <input type="range" min="3" max="20" step="1" value="${sitzung.minuten}" data-aktion="minuten" aria-label="Dauer in Minuten"></label>
    <label class="zelle"><span class="links">Gleich geht's zum Sport<small>dynamisch, kurz gehalten</small></span><input type="checkbox" class="toggle" data-aktion="vorSport" ${sitzung.modus === "vorSport" ? "checked" : ""}></label>`)}
  ${gruppe("Worauf das beruht", `
    ${zelle("Gestern", aktListe(e.gestern))}
    ${zelle("Heute geplant", aktListe(e.heute), "#woche")}
    ${zelle("Morgen", aktListe(e.morgen), "#woche")}
    ${zelle("Daten", datenZeile(), "#info")}`,
    "Nur bis zu leichtem bis mittlerem Ziehen dehnen, nie in den Schmerz. Die App ist keine Therapie.")}
  ${nav("heute")}`;
}

// ----------------------------------------------------------------------------- Routine: Schmerzfrage, Arzt-Hinweis, Ablauf, Fertig
function seiteSchmerz() {
  const gewaehlt = new Set(sitzung.schmerzen.map((s) => s.ort));
  const details = sitzung.schmerzen.map((s) => gruppe(esc(SCHMERZ_ORTE[s.ort].name), `
    <label class="zelle block regler"><span class="links">Stärke</span><b>${s.staerke} von 10</b>
      <input type="range" min="0" max="10" value="${s.staerke}" data-aktion="staerke" data-ort="${s.ort}"></label>
    ${Object.entries(WARNZEICHEN).map(([k, t]) => `<label class="zelle"><span class="links">${esc(t)}</span><input type="checkbox" class="toggle" data-aktion="warn" data-ort="${s.ort}" data-wert="${k}" ${s.warnzeichen.includes(k) ? "checked" : ""}></label>`).join("")}`)).join("");
  return `
  ${kopf("Tut heute etwas weh?", "#heute")}
  ${gruppe("", `<div class="zelle block"><div class="chips">${Object.entries(SCHMERZ_ORTE).map(([k, o]) =>
    `<button class="${gewaehlt.has(k) ? "an" : ""}" data-aktion="ort" data-wert="${k}">${esc(o.name)}</button>`).join("")}</div></div>`, "Tippe an, was weh tut. Wenn nichts weh tut, einfach weiter.")}
  ${details}
  <div class="unten"><button class="start" data-aktion="schmerzWeiter">${sitzung.schmerzen.length ? "Weiter" : "Nein, alles gut"}</button></div>`;
}

function seiteArzt(r) {
  return `
  ${kopf("Bitte ärztlich abklären")}
  ${r.arzt.map((a) => `<div class="hinweisbox warnung"><b>${esc(a.name)}</b>: ${esc(a.gruende.join(", "))}.<br>
    Für diesen Bereich gibt es heute keine Übungen. Lass das bitte von einer Ärztin oder einem Arzt anschauen.</div>`).join("")}
  <div class="unten">
  ${r.uebungen.length ? `<p>Die übrigen Bereiche kannst du schonend dehnen.</p><button class="start" data-aktion="los">Mit den übrigen Übungen starten</button>` : `<p>${esc(r.warum)}</p>`}
  <a href="#heute" class="knopf grau">Zurück zur Startseite</a></div>`;
}

function seiteAblauf() {
  const a = ablauf;
  const p = a.phasen[a.i];
  const u = UEBUNG[p.id];
  const nr = a.routine.uebungen.findIndex((x) => x.id === p.id) + 1;
  const titel = p.art === "vorbereiten" ? "Gleich geht's los" : p.art === "pause" ? p.text : p.art === "bewegen" ? "Bewegen" : "Halten";
  const info = p.satz ? `Satz ${p.satz}/${p.saetze}${p.seite ? ` · ${p.seite}` : ""}` : p.text || "";
  const leichter = a.routine.uebungen.find((x) => x.id === p.id)?.leichter;
  const anteil = Math.min(100, Math.max(0, 100 * (1 - a.rest / p.sek)));
  return `
  <div class="ablauf ${p.art}">
    <div class="oben"><span>Übung ${nr} von ${a.routine.uebungen.length}</span><button class="textknopf" data-aktion="beenden">Beenden</button></div>
    ${figur(u.id, "figurbox gross")}
    <h2>${esc(u.name)}</h2>
    ${leichter ? `<p class="leise">Leichtere Variante: ${esc(u.leichter)}</p>` : ""}
    <div class="phase">${esc(titel)}<small>${esc(info)}</small></div>
    <div class="zeit" id="zeit">${Math.ceil(a.rest)}</div>
    <div class="balken"><div id="balken" style="width:${anteil}%"></div></div>
    ${a.pausiert ? `<p class="leise">Pausiert${a.grund ? ` (${esc(a.grund)})` : ""}</p>` : ""}
    <div class="knoepfe">
      <button class="rund" data-aktion="pause">${a.pausiert ? "Weiter" : "Pause"}</button>
      <button class="rund" data-aktion="weiter">Überspringen</button>
    </div>
    <details class="gruppe-details"><summary>Anleitung</summary>${uebungText(u)}</details>
  </div>`;
}

function seiteFertig() {
  const s = wochenStatistik(z.verlauf, heute());
  return `
  ${kopf("Geschafft!")}
  ${gruppe("Diese Woche", `${zelle("Tage gedehnt", s.tage)}${zelle("Minuten", s.minuten)}`, esc(EMPFEHLUNG))}
  <div class="unten"><a href="#heute" class="start">Fertig</a></div>`;
}

// ----------------------------------------------------------------------------- Übungen
function uebungText(u) {
  return `
  <ol>${u.anleitung.map((s) => `<li>${esc(s)}</li>`).join("")}</ol>
  <h3>Was bringt das?</h3><p>${esc(u.bringt)}</p>
  <h3>Wo spüren?</h3><p>${esc(u.spueren)}</p>
  <h3>Häufige Fehler</h3><ul>${u.fehler.map((f) => `<li>${esc(f)}</li>`).join("")}</ul>
  <h3>Leichtere Variante</h3><p>${esc(u.leichter)}</p>
  <p class="leise">Nur bis zu leichtem bis mittlerem Ziehen. Bei Schmerz sofort lösen.</p>`;
}

function seiteUebung(id) {
  const u = UEBUNG[id];
  if (!u) return seiteUebungen();
  const dosis = MODI.normal[u.typ];
  return `
  ${kopf(esc(u.name), "#uebungen")}
  ${figur(u.id, "figurbox gross")}
  ${gruppe("", `${zelle("Art", u.typ === "statisch" ? "Halten" : "Bewegen")}
    ${zelle("Dauer", `${dosis.saetze} × ${dosis.sek} s${u.seiten === 2 ? " pro Seite" : ""}`)}
    ${zelle("Bereich", u.bereiche.map((b) => BEREICHE[b]).join(", "))}
    ${zelle("Knie", { frei: "keine Last", leicht: "leicht gebeugt", knien: "im Knien", beugung: "stark gebeugt" }[u.knie])}`)}
  ${gruppe("Anleitung", `<div class="zelle block text">${uebungText(u)}</div>`)}`;
}

function seiteUebungen() {
  const g = (typ, titel) => gruppe(titel, UEBUNGEN.filter((u) => u.typ === typ).map((u) =>
    `<a class="zelle pfeil uebung" href="#uebung/${u.id}">${mini(u.id)}<span class="links"><b>${esc(u.name)}</b><small>${u.bereiche.map((b) => BEREICHE[b]).join(", ")}</small></span></a>`).join(""));
  return `${kopf("Übungen")}${g("statisch", "Halten (statisch)")}${g("dynamisch", "Bewegen (vor dem Sport)")}${nav("uebungen")}`;
}

// ----------------------------------------------------------------------------- Woche
function aktEditor(liste, ziel) {
  const items = liste.map((a, i) => `<span class="chip an">${esc(aktName(a))}
    <button class="x" data-aktion="aktWeg" data-ziel="${ziel}" data-i="${i}" aria-label="entfernen">×</button></span>`).join("");
  const optionen = Object.entries(ARTEN).map(([k, v]) => `<option value="${k}">${esc(v.name)}</option>`).join("")
    + Object.entries(KRAFT).map(([k, v]) => `<option value="kraft:${k}">Krafttraining (${v.name})</option>`).join("");
  return `<div class="chips">${items}<select data-aktion="aktNeu" data-ziel="${ziel}"><option value="">＋ Hinzufügen</option>${optionen}</select></div>`;
}

function seiteWoche() {
  const d = heute();
  const s = wochenStatistik(z.verlauf, d);
  const bereiche = Object.entries(s.proBereich).sort((a, b) => b[1] - a[1]).map(([b, n]) => `${BEREICHE[b]}: ${n}×`).join(", ") || "noch nichts";
  const geaendert = d in z.planAenderungen;
  return `
  ${kopf("Woche")}
  ${gruppe("Diese Woche", `${zelle("Tage gedehnt", s.tage)}${zelle("Minuten", s.minuten)}<div class="zelle block"><small>${esc(bereiche)}</small></div>`,
    `${esc(EMPFEHLUNG)} Quelle: Warneke et al. 2025, J Sport Health Sci 14:101067.`)}
  ${gruppe(`Nur heute (${WOCHENTAGE[wochentagIndex(d)]})`, `<div class="zelle block">${aktEditor(planAm(d), "heute")}
    ${geaendert ? `<button class="textknopf" data-aktion="heuteZurueck">Wie im Wochenplan</button>` : ""}</div>`)}
  ${gruppe("Wochenplan", WOCHENTAGE.map((t, i) => `<div class="zelle block"><b>${t}</b>${aktEditor(z.einstellungen.wochenplan[i], "w" + i)}</div>`).join(""),
    "Was du an welchem Tag normalerweise machst. Die Routine richtet sich danach.")}
  ${nav("woche")}`;
}

// ----------------------------------------------------------------------------- Info: Garmin-Export
const MESSWERTE = [
  { k: "schlaf_h", name: "Schlaf", f: (v) => `${Math.floor(v)} h ${String(Math.round((v % 1) * 60)).padStart(2, "0")} min` },
  { k: "schlafscore", name: "Schlafwert", f: (v) => zahl(v) },
  { k: "hrv_nacht_avg", name: "HRV (Nacht)", f: (v) => `${zahl(v)} ms` },
  { k: "body_battery_max", name: "Body Battery (max.)", f: (v) => zahl(v) },
  { k: "ruhepuls", name: "Ruhepuls", f: (v) => `${zahl(v)} /min` },
  { k: "stress_avg", name: "Stress (Schnitt)", f: (v) => zahl(v) },
  { k: "schritte", name: "Schritte", f: (v) => zahl(v) },
  { k: "last_7t", name: "Trainingslast 7 Tage", f: (v) => zahl(v) },
  { k: "last_28t", name: "Trainingslast 28 Tage", f: (v) => zahl(v) },
  { k: "vo2max_lauf", name: "VO2max (Laufen)", f: (v) => zahl(v, 1) },
];

function tagText(datum) {
  const d = heute();
  if (datum === d) return "heute";
  if (datum === plusTage(d, -1)) return "gestern";
  return new Date(datum + "T12:00:00").toLocaleDateString("de-DE", { weekday: "short", day: "2-digit", month: "2-digit" });
}

/** Kleiner Verlauf der letzten 14 Tage als Linie. */
function sparkline(werte) {
  const pts = werte.map((v, i) => [i, v]).filter(([, v]) => typeof v === "number");
  if (pts.length < 2) return "";
  const min = Math.min(...pts.map((p) => p[1])), max = Math.max(...pts.map((p) => p[1]));
  const y = (v) => (max === min ? 10 : 18 - ((v - min) / (max - min)) * 16);
  const x = (i) => (i / (werte.length - 1)) * 58 + 1;
  const letzter = pts[pts.length - 1];
  return `<svg viewBox="0 0 60 20" class="spark" aria-hidden="true"><polyline points="${pts.map(([i, v]) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ")}"/><circle cx="${x(letzter[0]).toFixed(1)}" cy="${y(letzter[1]).toFixed(1)}" r="2"/></svg>`;
}

function messwertZeilen() {
  const tage = [...daten.tage].sort((a, b) => (a.datum < b.datum ? -1 : 1));
  const ende = tage.length ? tage[tage.length - 1].datum : heute();
  const tage14 = Array.from({ length: 14 }, (_, i) => plusTage(ende, i - 13));
  const proTag = Object.fromEntries(tage.map((t) => [t.datum, t]));
  return MESSWERTE.map((m) => {
    const mit = tage.filter((t) => typeof t[m.k] === "number");
    if (!mit.length) return "";
    const neu = mit[mit.length - 1];
    if (m.k.startsWith("last_") && neu[m.k] === 0 && !mit.some((t) => t[m.k] > 0)) return "";
    const ab = plusTage(neu.datum, -28);
    const vorher = mit.filter((t) => t.datum >= ab && t.datum < neu.datum).map((t) => t[m.k]);
    const schnitt = vorher.length >= 3 ? vorher.reduce((a, b) => a + b, 0) / vorher.length : null;
    return `<div class="zelle messwert"><span class="links">${m.name}<small>${tagText(neu.datum)}${schnitt !== null ? ` · Schnitt 28 Tage ${m.f(schnitt)}` : ""}</small></span>
      ${sparkline(tage14.map((d) => proTag[d]?.[m.k]))}<b>${m.f(neu[m.k])}</b></div>`;
  }).join("");
}

function aktivitaetZeilen() {
  const liste = [...daten.aktivitaeten].sort((a, b) => (String(a.start) < String(b.start) ? 1 : -1)).slice(0, 6);
  if (!liste.length) return `<div class="zelle">Keine Aktivitäten.</div>`;
  return liste.map((a) => {
    const teile = [];
    if (a.dauer_min) teile.push(`${zahl(a.dauer_min)} min`);
    if (a.distanz_km) teile.push(`${zahl(a.distanz_km, 1)} km`);
    if (a.puls_avg) teile.push(`Ø ${zahl(a.puls_avg)} /min`);
    if (a.trainingslast) teile.push(`Last ${zahl(a.trainingslast)}`);
    const datum = String(a.start || "").slice(0, 10);
    return `<div class="zelle"><span class="links"><b>${esc(a.name || ARTEN[artVonGarmin(a.typ)]?.name)}</b><small>${esc(teile.join(" · "))}</small></span>
      <span class="rechts">${esc(tagText(datum))}<small>${esc(String(a.start || "").slice(11, 16))}</small></span></div>`;
  }).join("");
}

function seiteInfo() {
  const q = z.einstellungen.quelle;
  const beispiel = q.art === "beispiel";
  let oben = "";
  if (beispiel) oben = `<a class="banner" href="#einstellungen/verbinden">Du siehst erfundene Beispieldaten. <b>Mit deinen Garmin-Daten verbinden ›</b></a>`;
  if (datenFehler) oben += `<div class="hinweisbox fehler">${esc(datenFehler)}${q.art === "github" ? ` <a href="#einstellungen/verbinden">Verbindung prüfen</a>` : ""}</div>`;
  if (!daten) return `${kopf("Info")}${oben}<p class="leise mitte">${laedt ? "Daten werden geladen …" : "Keine Daten."}</p>${nav("info")}`;
  const s = daten.stand || {};
  const ok = s.ok !== false;
  const laufText = exportInfo
    ? `${alterText(exportInfo.zeit)}${exportInfo.ergebnis === "failure" ? ` <span class="rot">fehlgeschlagen</span>` : exportInfo.status !== "completed" ? " (läuft gerade)" : ""}`
    : "";
  const keyRest = typeof s.key_tage_uebrig === "number" ? s.key_tage_uebrig : null;
  const keyDatum = s.key_ablauf ? new Date(s.key_ablauf + "T12:00:00").toLocaleDateString("de-DE") : "";
  const exportZellen = `
    ${zelle("Status", ok ? `<span class="punkt gruen"></span>Läuft` : `<span class="punkt rot"></span>Fehler`)}
    ${!ok ? `<div class="zelle block"><small class="rot">${esc(s.fehler)}</small></div>` : ""}
    ${zelle("Daten zuletzt geändert", esc(alterText(s.daten_geaendert_utc)))}
    ${s.letzter_erfolg_utc ? zelle("Letzter erfolgreicher Export", esc(alterText(s.letzter_erfolg_utc))) : ""}
    ${laufText ? (exportInfo.url ? zelle("Letzter Lauf", laufText, exportInfo.url) : zelle("Letzter Lauf", laufText)) : ""}
    ${s.neuester_tag ? zelle("Neuester Tag", esc(tagText(s.neuester_tag))) : ""}
    ${keyDatum ? zelle("Garmin-Key gültig bis", `${esc(keyDatum)}${keyRest !== null ? `<small class="${keyRest <= 14 ? "rot" : ""}">noch ${keyRest} Tage</small>` : ""}`) : ""}
    ${q.art === "github" ? `<button class="zelle knopfzelle" data-aktion="aktualisieren">Export jetzt starten</button>` : ""}`;
  return `
  ${kopf("Info")}
  ${oben}
  ${keyRest !== null && keyRest <= 14 ? `<div class="hinweisbox warnung">Dein Garmin-Key läuft in ${keyRest} Tagen ab. Neuen Key bei Garmin erstellen und in GitHub unter Settings › Secrets eintragen.</div>` : ""}
  ${gruppe("Garmin-Export", exportZellen, beispiel ? "" : `Quelle: ${esc(q.owner)}/${esc(q.repo)}, Ordner ${esc(q.pfad)}. Der Export läuft automatisch alle 30 Minuten (nachts alle 2 Stunden).`)}
  ${gruppe("Körper und Erholung", messwertZeilen(), "Linie: letzte 14 Tage. Trainingslast selbst gerechnet aus den Aktivitäten.")}
  ${gruppe("Letzte Aktivitäten", aktivitaetZeilen())}
  <p class="fuss mitte">Ausführliche Diagramme kommen mit dem Rückblick.<br>Trainingsbereitschaft und Trainingsstatus liefert die offizielle Garmin-Schnittstelle nicht.</p>
  ${nav("info")}`;
}

// ----------------------------------------------------------------------------- Einstellungen
function tokenLink(owner) {
  const p = new URLSearchParams({
    name: "Dehn-App", description: "Liest garmin-daten fuer die Dehn-App", expires_in: "366",
    contents: "read", actions: "write",
  });
  if (owner) p.set("target_name", owner);
  return `https://github.com/settings/personal-access-tokens/new?${p}`;
}

function verbindenBlock() {
  const q = z.einstellungen.quelle;
  const verbunden = q.art === "github" && q.token;
  if (verbunden) {
    const status = datenFehler && !daten ? `<span class="rot">Fehler</span>` : daten ? `<span class="punkt gruen"></span>Verbunden` : "prüfe …";
    return gruppe("Garmin-Daten", `
      ${zelle("Status", status)}
      ${zelle("Repo", `${esc(q.owner)}/${esc(q.repo)}`)}
      ${daten ? zelle("Geladen", `${daten.tage.length} Tage, ${daten.aktivitaeten.length} Aktivitäten`) : ""}
      ${datenFehler ? `<div class="zelle block"><small class="rot">${esc(datenFehler)}</small></div>` : ""}
      <button class="zelle knopfzelle" data-aktion="quelleTesten">Verbindung prüfen</button>
      <button class="zelle knopfzelle" data-aktion="tokenNeu">Token ersetzen</button>
      <button class="zelle knopfzelle rot" data-aktion="trennen">Trennen (zurück zu Beispieldaten)</button>`,
      "Das Token bleibt nur auf diesem iPhone und steckt nicht in der Sicherung.");
  }
  return `<section class="gruppe" id="verbinden"><h2>Mit deinen Garmin-Daten verbinden</h2>
    <div class="zellen">
      <div class="zelle block schritt"><span class="nr">1</span><div><b>Schlüssel bei GitHub erstellen</b>
        <p>Tippe auf den Knopf. GitHub öffnet sich mit fast allem schon ausgefüllt. Dort:</p>
        <ol><li>Bei <b>Repository access</b> auf <b>Only select repositories</b> tippen und <b>${esc(q.repo || "garmin-daten")}</b> auswählen.</li>
        <li>Die Rechte sind schon eingetragen (Contents: Read-only, Actions: Read and write). Nichts ändern.</li>
        <li>Ganz unten <b>Generate token</b> tippen, nochmal bestätigen.</li>
        <li>Den Schlüssel (beginnt mit <code>github_pat_</code>) mit dem Kopier-Symbol kopieren.</li></ol>
        <a class="knopf blau" href="${esc(tokenLink(q.owner))}" target="_blank" rel="noopener">Schlüssel bei GitHub erstellen</a></div></div>
      <div class="zelle block schritt"><span class="nr">2</span><div><b>Hier einfügen</b>
        <p>Zurück in die App, ins Feld tippen und <b>Einsetzen</b> wählen.</p>
        <input data-feld="token" type="password" placeholder="github_pat_…" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Token">
        <button class="knopf blau" data-aktion="verbinden">Verbinden</button></div></div>
    </div>
    <p class="fuss">Der Schlüssel bleibt nur auf diesem iPhone. Er darf nur dein Repo ${esc(q.repo || "garmin-daten")} lesen und den Export starten.</p>
    <details class="gruppe-details"><summary>Erweitert</summary>
      <label>GitHub-Name<input data-feld="owner" value="${esc(q.owner)}" autocapitalize="off" autocomplete="off" spellcheck="false"></label>
      <label>Repo<input data-feld="repo" value="${esc(q.repo)}" autocapitalize="off" autocomplete="off" spellcheck="false"></label>
      <label>Ordner<input data-feld="pfad" value="${esc(q.pfad)}" autocapitalize="off" autocomplete="off" spellcheck="false"><small>Während des Tests <code>daten/cloud</code>, nach dem Umschalten <code>daten</code>.</small></label>
    </details></section>`;
}

function seiteEinstellungen() {
  const e = z.einstellungen;
  return `
  ${kopf("Einstellungen")}
  ${verbindenBlock()}
  ${gruppe("Routine", `
    <label class="zelle block regler"><span class="links">Standard-Dauer</span><b>${e.minuten} Min.</b>
      <input type="range" min="3" max="20" value="${e.minuten}" data-aktion="stdMinuten"></label>
    <label class="zelle"><span class="links">Ton beim Wechsel</span><input type="checkbox" class="toggle" data-aktion="ton" ${e.ton ? "checked" : ""}></label>`)}
  ${gruppe("Meine Schwachstellen", `<div class="zelle block"><div class="chips">${Object.entries(BEREICHE).map(([k, v]) =>
    `<button class="${e.schwachstellen.includes(k) ? "an" : ""}" data-aktion="schwach" data-wert="${k}">${esc(v)}</button>`).join("")}</div></div>`,
    "Diese Bereiche kommen öfter dran.")}
  ${gruppe("Sicherung", `
    <button class="zelle knopfzelle" data-aktion="export">Sicherung exportieren</button>
    <label class="zelle knopfzelle">Sicherung importieren<input type="file" accept="application/json,.json" data-aktion="import" hidden></label>`,
    "Einstellungen und Verlauf als Datei. Das Token ist nicht enthalten.")}
  ${gruppe("Über die App", `<div class="zelle block text"><p>Keine Therapie und kein Ersatz für ärztlichen Rat. Dehnen verbessert die Beweglichkeit. Vor Verletzungen schützt es nicht nachweislich, und gegen Muskelkater hilft es nicht.</p>
    <p>Dosierung nach Warneke et al. 2025, J Sport Health Sci 14:101067. Animationen selbst gezeichnet.</p></div>`)}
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
  const neueUebung = p.id !== a.phasen[a.i - 1].id;
  a.rest = p.sek;
  a.ende = Date.now() + p.sek * 1000;
  if (z.einstellungen.ton) (p.art === "halten" || p.art === "bewegen") ? piep(0.25, 0.35, 988) : piep(0.15, 0.25, 660);
  render(!neueUebung);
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
    const b = $("#balken");
    if (b) b.style.width = `${Math.min(100, 100 * (1 - a.rest / p.sek))}%`;
    if (a.rest <= 0) naechstePhase();
  }, 250);
}

function pausieren(grund) {
  if (!ablauf || ablauf.pausiert) return;
  ablauf.pausiert = true;
  ablauf.grund = grund;
  render(true);
}

function fortsetzen() {
  if (!ablauf) return;
  ablauf.pausiert = false;
  ablauf.grund = "";
  ablauf.ende = Date.now() + ablauf.rest * 1000;
  wachHalten(true);
  render(true);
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
function quelleAusFeldern() {
  document.querySelectorAll("[data-feld]").forEach((i) => {
    const v = i.value.trim();
    if (i.dataset.feld !== "token" || v) z.einstellungen.quelle[i.dataset.feld] = v;
  });
}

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
  if (a === "verbinden") {
    const feld = $('[data-feld="token"]');
    const token = feld.value.trim();
    if (!/^(github_pat_|ghp_)[A-Za-z0-9_]{20,}$/.test(token)) {
      meldung(token ? "Das sieht nicht wie ein GitHub-Token aus. Es beginnt mit github_pat_." : "Bitte zuerst das Token einfügen.");
      return;
    }
    quelleAusFeldern();
    z.einstellungen.quelle.art = "github";
    speichereZ(); daten = null; exportInfo = null; render();
    await datenLaden();
    meldung(datenFehler ? `Hat nicht geklappt: ${datenFehler}` : `Verbunden: ${daten.tage.length} Tage, ${daten.aktivitaeten.length} Aktivitäten.`);
  }
  if (a === "quelleTesten") {
    daten = null; render(); await datenLaden();
    meldung(datenFehler ? `Fehler: ${datenFehler}` : `Verbunden: ${daten.tage.length} Tage, ${daten.aktivitaeten.length} Aktivitäten.`);
  }
  if (a === "tokenNeu") { z.einstellungen.quelle.token = ""; speichereZ(); render(); }
  if (a === "trennen") {
    Object.assign(z.einstellungen.quelle, { art: "beispiel", token: "" });
    localStorage.removeItem("dehnapp:daten");
    speichereZ(); daten = null; exportInfo = null; render(); datenLaden();
  }
  if (a === "aktualisieren") {
    try { await exportStarten(z.einstellungen.quelle); meldung("Export gestartet. Die App lädt in etwa einer Minute neu."); setTimeout(datenLaden, 60000); }
    catch (e) { meldung(`Start nicht möglich: ${e.message}`); }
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
  if (a === "staerke") { sitzung.schmerzen.find((s) => s.ort === t.dataset.ort).staerke = +t.value; t.closest("label").querySelector("b").textContent = `${t.value} von 10`; }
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
  if (t.dataset.feld && t.dataset.feld !== "token") { quelleAusFeldern(); speichereZ(); }
  if (a === "aktNeu" && t.value) {
    const [art, bereich] = t.value.split(":");
    liste(t.dataset.ziel, (l) => l.push(bereich ? { art, bereich } : { art }));
  }
  if (a === "import" && t.files[0]) {
    try { z = sicherungLesen(await t.files[0].text(), z); speichereZ(); meldung("Sicherung importiert."); render(); }
    catch (e) { meldung(e.message); }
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

function meldung(text) {
  const el = Object.assign(document.createElement("div"), { className: "toast", textContent: text, role: "status" });
  document.body.append(el);
  setTimeout(() => el.remove(), 4500);
}

// ----------------------------------------------------------------------------- Rendern
function render(animationBehalten = false) {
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
  else if (seite === "info") html = seiteInfo();
  else if (seite === "einstellungen") html = seiteEinstellungen();
  else html = seiteHeute();
  const scroll = window.scrollY;
  // Während einer Übung die laufende Animation nicht neu starten (sonst springt sie bei jedem Satz)
  const alteFigur = animationBehalten ? $("#app [data-anim]") : null;
  app.innerHTML = html;
  const neueFigur = $("#app [data-anim]");
  if (alteFigur && neueFigur && alteFigur.dataset.anim === neueFigur.dataset.anim) neueFigur.replaceWith(alteFigur);
  else animationenStarten();
  document.body.classList.toggle("ohne-tabs", !app.querySelector(".tabs"));
  if (render.letzte === location.hash) window.scrollTo(0, scroll);
  else if (param === "verbinden") $("#verbinden")?.scrollIntoView();
  render.letzte = location.hash;
}

window.addEventListener("hashchange", () => { window.scrollTo(0, 0); render(); });
render();
datenLaden();

if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js").catch(() => {});
