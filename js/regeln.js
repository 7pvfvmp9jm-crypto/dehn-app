// Feste, nachvollziehbare Regeln für die Routine (keine KI, kein Zufall).
// Gleiche Eingaben ergeben immer die gleiche Routine. Getestet in tests/regeln.test.mjs.
//
// Grundlage für Dauer und Häufigkeit: Warneke et al. 2025, J Sport Health Sci 14:101067
//  - Beweglichkeit langfristig: statisch, 2–3 Sätze à 30–120 s pro Muskel, möglichst täglich
//  - Vor Kraft-, Sprint- oder Sprungleistung: dynamisch oder kurz statisch, nicht über 60 s pro Muskel
//  - Dehnen ist kein Verletzungsschutz und beschleunigt die Erholung nicht

import { BEREICHE, SCHMERZ_ORTE, UEBUNGEN } from "./uebungen.js";

export const ARTEN = {
  laufen: { name: "Laufen", bereiche: ["waden", "hamstrings", "quadrizeps", "hueftbeuger", "gesaess"] },
  rad: { name: "Radfahren", bereiche: ["quadrizeps", "hueftbeuger", "gesaess", "ruecken"] },
  kraft: { name: "Krafttraining", bereiche: null }, // hängt vom Bereich ab, siehe KRAFT
  schlaeger: { name: "Tennis/Squash/Badminton", bereiche: ["waden", "hamstrings", "quadrizeps", "hueftbeuger", "adduktoren", "schultern", "arme", "ruecken"] },
  ballsport: { name: "Fußball/Ballsport", bereiche: ["waden", "hamstrings", "quadrizeps", "hueftbeuger", "adduktoren", "gesaess"] },
  hiit: { name: "HIIT/CrossFit", bereiche: ["waden", "hamstrings", "quadrizeps", "hueftbeuger", "gesaess", "schultern", "ruecken"] },
  schwimmen: { name: "Schwimmen", bereiche: ["schultern", "brust", "ruecken", "arme"] },
  wandern: { name: "Wandern", bereiche: ["waden", "hamstrings", "quadrizeps", "gesaess"] },
  sonstiges: { name: "Sonstiges", bereiche: [] },
};

export const KRAFT = {
  beine: { name: "Beine", bereiche: ["quadrizeps", "hamstrings", "gesaess", "adduktoren", "waden", "hueftbeuger"] },
  oberkoerper: { name: "Oberkörper", bereiche: ["brust", "schultern", "ruecken", "arme", "nacken"] },
  ganz: { name: "Ganzkörper", bereiche: ["quadrizeps", "hamstrings", "gesaess", "brust", "schultern", "ruecken"] },
};

export const MODI = {
  vorSport: { name: "Vor dem Sport", statisch: { saetze: 2, sek: 15 }, dynamisch: { saetze: 1, sek: 30 } },
  normal: { name: "Normal", statisch: { saetze: 2, sek: 30 }, dynamisch: { saetze: 1, sek: 30 } },
  ruhig: { name: "Ruhig", statisch: { saetze: 2, sek: 45 }, dynamisch: { saetze: 1, sek: 30 } },
};

export const WARNZEICHEN = {
  stark: "starke Schmerzen",
  neu: "neu und ohne klaren Grund",
  anhaltend: "seit mehreren Tagen",
  schwellung: "Schwellung",
  taubheit: "Taubheit oder Kribbeln",
  fieber: "Fieber",
};

const RUEST_SEK = 10; // Zeit zum Einnehmen der Position
const WECHSEL_SEK = 5; // Pause zwischen Sätzen/Seiten
const MIN_SEK = { vorSport: 15, normal: 30, ruhig: 30 }; // kürzeste Haltezeit, wenn die Zeit knapp wird

/** Welche Bereiche belastet eine Aktivität? art aus ARTEN, bei kraft zusätzlich bereich aus KRAFT. */
export function bereicheVon(akt) {
  if (!akt) return [];
  if (akt.art === "kraft") return (KRAFT[akt.bereich] || KRAFT.ganz).bereiche;
  return ARTEN[akt.art]?.bereiche || [];
}

/** Braucht diese Aktivität noch die Angabe, welcher Bereich trainiert wird? */
export const brauchtKraftBereich = (akt) => akt?.art === "kraft" && !KRAFT[akt.bereich];

export function dauerSek(u, dosis) {
  const wiederholungen = dosis.saetze * u.seiten;
  return RUEST_SEK + wiederholungen * dosis.sek + (wiederholungen - 1) * WECHSEL_SEK;
}

/** Ist die Erholung heute niedrig? Gibt den Grund (passend nach „wegen“) zurück oder null. */
export function niedrigeErholung(e) {
  if (!e) return null;
  if (typeof e.schlaf_h === "number" && e.schlaf_h < 6.5) return "kurzem Schlaf";
  if (typeof e.body_battery_max === "number" && e.body_battery_max < 50) return "niedriger Body Battery";
  if (typeof e.hrv === "number" && typeof e.hrv_7d === "number" && e.hrv < 0.9 * e.hrv_7d) return "niedriger HRV";
  if (typeof e.ruhepuls === "number" && typeof e.ruhepuls_schnitt === "number" && e.ruhepuls >= e.ruhepuls_schnitt + 5)
    return "erhöhtem Ruhepuls";
  return null;
}

function tageZwischen(a, b) {
  return Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
}

/** Schmerzen auswerten: welche Bereiche weglassen/abschwächen, Arzt-Hinweise, Knie-Grenze. */
export function bewerteSchmerzen(schmerzen = []) {
  const r = { weglassen: new Set(), abschwaechen: new Set(), arzt: [], knieErlaubt: ["frei", "leicht", "knien", "beugung"], keineRoutine: false };
  for (const s of schmerzen) {
    const ort = SCHMERZ_ORTE[s.ort];
    if (!ort || !(s.staerke > 0 || s.warnzeichen?.length)) continue;
    const warn = [...(s.warnzeichen || [])];
    if (s.staerke >= 7 && !warn.includes("stark")) warn.push("stark");
    if (warn.includes("fieber")) r.keineRoutine = true;
    if (warn.length) {
      r.arzt.push({ ort: s.ort, name: ort.name, gruende: warn.map((w) => WARNZEICHEN[w] || w) });
      ort.bereiche.forEach((b) => r.weglassen.add(b));
      if (ort.knie) r.knieErlaubt = ["frei"];
    } else if (s.staerke >= 4) {
      ort.bereiche.forEach((b) => r.weglassen.add(b));
      if (ort.knie) r.knieErlaubt = ["frei"];
    } else {
      ort.bereiche.forEach((b) => r.abschwaechen.add(b));
      if (ort.knie) r.knieErlaubt = r.knieErlaubt.filter((k) => k === "frei" || k === "leicht");
    }
  }
  return r;
}

/**
 * Erstellt die Routine für heute.
 * @param {object} e
 *  datum "YYYY-MM-DD", minuten (3–20), modus "vorSport" | "normal" (Standard) ,
 *  gestern/heute/morgen: Aktivitäten [{art, bereich?}], erholung, verlauf [{datum, bereiche[], uebungen[]}],
 *  schwachstellen [bereich], schmerzen [{ort, staerke, warnzeichen[]}]
 */
export function erstelleRoutine(e) {
  const minuten = Math.min(20, Math.max(3, Math.round(e.minuten || 5)));
  const budget = minuten * 60;
  const gestern = e.gestern || [], heute = e.heute || [], morgen = e.morgen || [];
  const sch = bewerteSchmerzen(e.schmerzen);
  const hinweise = [];

  if (sch.keineRoutine) {
    return { modus: "keine", uebungen: [], gesamtSek: 0, arzt: sch.arzt, hinweise: [],
      warum: "Mit Fieber heute bitte gar nicht dehnen und keinen Sport machen. Ruh dich aus." };
  }

  // ---- Modus
  const erholungGrund = niedrigeErholung(e.erholung);
  const ruhetag = !gestern.length && !heute.length;
  let modus = e.modus === "vorSport" ? "vorSport" : "normal";
  if (modus === "normal" && (erholungGrund || ruhetag)) modus = "ruhig";
  const dosis = MODI[modus];

  // ---- Punkte pro Bereich
  const punkte = Object.fromEntries(Object.keys(BEREICHE).map((b) => [b, 0.5]));
  const add = (bs, p) => bs.forEach((b) => { if (b in punkte) punkte[b] += p; });
  if (modus === "vorSport") {
    heute.forEach((a) => add(bereicheVon(a), 3));
  } else {
    gestern.forEach((a) => add(bereicheVon(a), 2));
    heute.forEach((a) => add(bereicheVon(a), 1.5));
    morgen.forEach((a) => add(bereicheVon(a), 0.75));
  }
  add(e.schwachstellen || [], 2);
  // Lange nicht gedehnt -> mehr Punkte (max. 7 Tage)
  const zuletzt = {};
  for (const v of e.verlauf || []) for (const b of v.bereiche || []) if (!zuletzt[b] || v.datum > zuletzt[b]) zuletzt[b] = v.datum;
  for (const b of Object.keys(punkte)) {
    const tage = zuletzt[b] ? Math.min(7, Math.max(0, tageZwischen(zuletzt[b], e.datum))) : 7;
    punkte[b] += 0.3 * tage;
  }
  sch.weglassen.forEach((b) => delete punkte[b]);

  const gesternUebungen = new Set((e.verlauf || []).filter((v) => tageZwischen(v.datum, e.datum) === 1).flatMap((v) => v.uebungen || []));

  // ---- Übungen auswählen
  const erlaubt = UEBUNGEN.filter((u) =>
    sch.knieErlaubt.includes(u.knie) && u.bereiche.every((b) => b in punkte));
  const gewaehlt = [];
  let rest = budget;
  const offen = { ...punkte };

  const dosisFuer = (u) => {
    const d = { ...dosis[u.typ] };
    if (u.bereiche.some((b) => sch.abschwaechen.has(b))) d.sek = Math.max(10, Math.round(d.sek * 2 / 3));
    return d;
  };
  const wert = (u) => {
    // Wichtigster Bereich zählt voll, weitere Bereiche nur zu einem Viertel
    const p = u.bereiche.map((b) => offen[b] || 0);
    const max = Math.max(...p);
    let w = max + 0.25 * (p.reduce((a, b) => a + b, 0) - max);
    if (gesternUebungen.has(u.id)) w -= 0.5; // etwas Abwechslung
    if (modus === "ruhig" && u.ruhig) w += 0.5;
    return w;
  };
  const waehle = (typ) => {
    for (;;) {
      const kand = erlaubt
        .filter((u) => u.typ === typ && !gewaehlt.some((g) => g.id === u.id))
        .map((u) => ({ u, d: dosisFuer(u) }))
        .map((x) => {
          // Passt die volle Dosis nicht mehr, Haltezeit kürzen (aber nicht unter das Minimum)
          const wdh = x.d.saetze * x.u.seiten;
          const maxSek = Math.floor((rest - RUEST_SEK - (wdh - 1) * WECHSEL_SEK) / wdh);
          if (dauerSek(x.u, x.d) > rest && maxSek >= MIN_SEK[modus]) x.d = { ...x.d, sek: Math.min(x.d.sek, maxSek - (maxSek % 5)) };
          return x;
        })
        .map((x) => ({ ...x, sek: dauerSek(x.u, x.d), w: wert(x.u) }))
        .filter((x) => x.sek <= rest && x.w > 0.5)
        .sort((a, b) => b.w - a.w || a.u.id.localeCompare(b.u.id));
      if (!kand.length) return;
      const { u, d, sek } = kand[0];
      gewaehlt.push({ id: u.id, saetze: d.saetze, sek: d.sek, seiten: u.seiten, dauerSek: sek,
        leichter: u.bereiche.some((b) => sch.abschwaechen.has(b)) });
      rest -= sek;
      u.bereiche.forEach((b) => { if (b in offen) offen[b] = Math.max(0, offen[b] - 3); });
    }
  };

  // Mehrere Durchgänge: bei viel Zeit kommen nach den wichtigsten Bereichen weitere dazu
  for (let durchgang = 0; durchgang < 3 && rest >= 45; durchgang++) {
    if (durchgang > 0) for (const b of Object.keys(offen)) offen[b] = punkte[b] / (durchgang + 1);
    if (modus === "vorSport") {
      // Erst dynamisch (höchstens 2/3 der Zeit), dann kurz statisch
      const statischRest = Math.round(rest / 3);
      rest -= statischRest;
      waehle("dynamisch");
      rest += statischRest;
      waehle("statisch");
    } else {
      waehle("statisch");
    }
  }

  // ---- Hinweise
  if (sch.knieErlaubt.length < 4) hinweise.push("Wegen der Knie nur Übungen ohne Kniebelastung.");
  if (sch.abschwaechen.size) hinweise.push("Bei leichten Schmerzen: kürzer halten und die leichtere Variante nehmen.");
  if (sch.weglassen.size) hinweise.push(`Heute ausgelassen: ${[...sch.weglassen].map((b) => BEREICHE[b]).join(", ")}.`);

  return {
    modus, uebungen: gewaehlt, gesamtSek: budget - rest, arzt: sch.arzt, hinweise,
    warum: warumSatz({ modus, gestern, heute, morgen, erholungGrund, ruhetag, gewaehlt, schwach: e.schwachstellen || [] }),
  };
}

function aktText(liste) {
  return liste.map((a) => a.art === "kraft" && KRAFT[a.bereich] ? `Krafttraining (${KRAFT[a.bereich].name})` : ARTEN[a.art]?.name || a.art).join(" und ");
}

function aufzaehlen(xs) {
  return xs.length <= 1 ? xs.join("") : xs.slice(0, -1).join(", ") + " und " + xs[xs.length - 1];
}

/** Ein Satz: Warum heute diese Übungen? */
export function warumSatz({ modus, gestern, heute, morgen, erholungGrund, ruhetag, gewaehlt, schwach }) {
  if (!gewaehlt.length) return "Heute passt keine Übung zu deinen Angaben. Gönn dir eine Pause.";
  const anlass = [];
  if (gestern.length && modus !== "vorSport") anlass.push(`Gestern ${aktText(gestern)}`);
  if (heute.length) anlass.push(`${anlass.length ? "heute" : "Heute"} ${aktText(heute)}`);
  if (morgen.length && modus !== "vorSport" && anlass.length < 2) anlass.push(`${anlass.length ? "morgen" : "Morgen"} ${aktText(morgen)}`);
  const ziel = [...new Set(gewaehlt.flatMap((g) => UEBUNGEN.find((u) => u.id === g.id).bereiche))].slice(0, 3).map((b) => BEREICHE[b]);
  const schwachDabei = schwach.some((b) => gewaehlt.some((g) => UEBUNGEN.find((u) => u.id === g.id).bereiche.includes(b)));
  let satz = (anlass.length ? anlass.join(", ") : "Am längsten nicht gedehnt") + `: Fokus auf ${aufzaehlen(ziel)}`;
  if (schwachDabei) satz += " (inkl. deiner Schwachstellen)";
  if (modus === "vorSport") satz += "; vor dem Sport dynamisch und nur kurz gehalten.";
  else if (erholungGrund) satz += `; wegen ${erholungGrund} ruhig und länger gehalten.`;
  else if (ruhetag) satz += "; ruhiger Tag, darum länger gehalten.";
  else satz += ".";
  return satz;
}

/** Wochenstatistik und Empfehlung (Warneke et al. 2025). verlauf: [{datum, sekunden, bereiche[]}] */
export function wochenStatistik(verlauf, datum) {
  const d = new Date(datum + "T12:00:00");
  const montag = new Date(d);
  montag.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  const ab = montag.toISOString().slice(0, 10);
  const woche = (verlauf || []).filter((v) => v.datum >= ab && v.datum <= datum);
  const tage = new Set(woche.map((v) => v.datum)).size;
  const minuten = Math.round(woche.reduce((s, v) => s + (v.sekunden || 0), 0) / 60);
  const proBereich = {};
  woche.forEach((v) => (v.bereiche || []).forEach((b) => { proBereich[b] = (proBereich[b] || 0) + 1; }));
  return { tage, minuten, proBereich };
}

export const EMPFEHLUNG =
  "Für mehr Beweglichkeit: möglichst jeden Tag dehnen, pro Bereich 2–3 Sätze à 30–120 Sekunden. " +
  "Mit 5 Minuten am Tag schaffst du 2–3 Bereiche, die App wechselt sie durch. Wer mehr will, stellt mehr Minuten ein. " +
  "Dehnen verbessert die Beweglichkeit. Vor Verletzungen schützt es nicht nachweislich, und gegen Muskelkater hilft es nicht.";
