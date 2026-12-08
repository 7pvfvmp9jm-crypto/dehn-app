// Tests für das Regelwerk. Start: node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { erstelleRoutine, bewerteSchmerzen, niedrigeErholung, bereicheVon, brauchtKraftBereich, wochenStatistik, MODI } from "../js/regeln.js";
import { UEBUNGEN, UEBUNG, BEREICHE } from "../js/uebungen.js";
import { ANIMATIONEN } from "../js/animationen.js";

const basis = { datum: "2030-03-12", minuten: 5, erholung: { schlaf_h: 8, body_battery_max: 90, hrv: 70, hrv_7d: 70 } };
const ids = (r) => r.uebungen.map((u) => u.id);
const bereiche = (r) => new Set(r.uebungen.flatMap((u) => UEBUNG[u.id].bereiche));

test("Katalog: rund 30 Übungen, alle Felder da, Bereiche gültig, jede Übung hat eine Animation", () => {
  assert.ok(UEBUNGEN.length >= 28 && UEBUNGEN.length <= 35);
  for (const u of UEBUNGEN) {
    for (const f of ["id", "name", "typ", "bereiche", "seiten", "knie", "anleitung", "bringt", "spueren", "fehler", "leichter"]) assert.ok(u[f] !== undefined, `${u.id}.${f}`);
    u.bereiche.forEach((b) => assert.ok(b in BEREICHE, `${u.id}: ${b}`));
    assert.ok(["statisch", "dynamisch"].includes(u.typ));
    assert.ok(ANIMATIONEN[u.id]?.posen.length >= 2, `${u.id}: Animation fehlt`);
  }
  assert.equal(new Set(UEBUNGEN.map((u) => u.id)).size, UEBUNGEN.length);
});

test("Gleiche Eingaben ergeben immer die gleiche Routine", () => {
  const e = { ...basis, gestern: [{ art: "laufen" }] };
  assert.deepEqual(erstelleRoutine(e), erstelleRoutine(e));
});

test("Routine passt in die gewählte Zeit und nutzt sie sinnvoll", () => {
  for (const minuten of [3, 5, 10, 20]) {
    const r = erstelleRoutine({ ...basis, minuten, gestern: [{ art: "schlaeger" }] });
    assert.ok(r.gesamtSek <= minuten * 60, `${minuten} min: ${r.gesamtSek}`);
    assert.ok(r.gesamtSek >= minuten * 60 * 0.6, `${minuten} min zu leer: ${r.gesamtSek}`);
    assert.ok(r.uebungen.length >= 1);
  }
});

test("Minuten werden auf 3–20 begrenzt", () => {
  assert.ok(erstelleRoutine({ ...basis, minuten: 60 }).gesamtSek <= 1200);
  assert.ok(erstelleRoutine({ ...basis, minuten: 1 }).gesamtSek <= 180);
});

test("Nach dem Laufen gestern: Fokus Beine, statisch", () => {
  const r = erstelleRoutine({ ...basis, gestern: [{ art: "laufen" }], heute: [{ art: "sonstiges" }] });
  assert.equal(r.modus, "normal");
  assert.ok(r.uebungen.every((u) => UEBUNG[u.id].typ === "statisch"));
  const b = bereiche(r);
  assert.ok(["waden", "hamstrings", "quadrizeps", "hueftbeuger", "gesaess"].some((x) => b.has(x)));
  assert.match(r.warum, /^Gestern Laufen, heute Sonstiges: Fokus/);
});

test("Vor dem Sport: dynamisch zuerst, statisch höchstens 15 s pro Satz", () => {
  const r = erstelleRoutine({ ...basis, modus: "vorSport", heute: [{ art: "laufen" }] });
  assert.equal(r.modus, "vorSport");
  assert.equal(UEBUNG[r.uebungen[0].id].typ, "dynamisch");
  for (const u of r.uebungen) if (UEBUNG[u.id].typ === "statisch") assert.ok(u.sek * u.saetze <= 60);
  assert.match(r.warum, /vor dem Sport/);
});

test("Ruhiger Tag und schlechte Erholung: länger statisch", () => {
  const ruhetag = erstelleRoutine({ ...basis });
  assert.equal(ruhetag.modus, "ruhig");
  assert.equal(ruhetag.uebungen[0].sek, MODI.ruhig.statisch.sek);
  const muede = erstelleRoutine({ ...basis, gestern: [{ art: "laufen" }], erholung: { schlaf_h: 5.5 } });
  assert.equal(muede.modus, "ruhig");
  assert.match(muede.warum, /wegen kurzem Schlaf/);
});

test("Erholung: Schwellen", () => {
  assert.equal(niedrigeErholung({ schlaf_h: 7 }), null);
  assert.equal(niedrigeErholung({ body_battery_max: 40 }), "niedriger Body Battery");
  assert.equal(niedrigeErholung({ hrv: 60, hrv_7d: 70 }), "niedriger HRV");
  assert.equal(niedrigeErholung({ ruhepuls: 60, ruhepuls_schnitt: 54 }), "erhöhtem Ruhepuls");
  assert.equal(niedrigeErholung(null), null);
});

test("Krafttraining: Bereich entscheidet, ohne Bereich wird gefragt", () => {
  assert.ok(brauchtKraftBereich({ art: "kraft" }));
  assert.ok(!brauchtKraftBereich({ art: "kraft", bereich: "beine" }));
  assert.ok(bereicheVon({ art: "kraft", bereich: "oberkoerper" }).includes("brust"));
  const r = erstelleRoutine({ ...basis, gestern: [{ art: "kraft", bereich: "oberkoerper" }], heute: [{ art: "sonstiges" }] });
  const b = bereiche(r);
  assert.ok(["brust", "schultern", "ruecken", "arme"].some((x) => b.has(x)), [...b].join());
});

test("Schwachstellen bekommen mehr Gewicht", () => {
  const r = erstelleRoutine({ ...basis, schwachstellen: ["nacken"], heute: [{ art: "sonstiges" }] });
  assert.ok(bereiche(r).has("nacken"));
});

test("Abwechslung: zuletzt gedehnte Bereiche treten zurück", () => {
  const ohne = erstelleRoutine({ ...basis, heute: [{ art: "sonstiges" }] });
  const verlauf = [{ datum: "2030-03-11", bereiche: [...bereiche(ohne)], uebungen: ids(ohne) }];
  const mit = erstelleRoutine({ ...basis, heute: [{ art: "sonstiges" }], verlauf });
  assert.notDeepEqual(ids(mit), ids(ohne));
});

test("Knieschmerzen leicht: keine Übungen im Knien oder mit starker Beugung", () => {
  const r = erstelleRoutine({ ...basis, minuten: 20, gestern: [{ art: "laufen" }], schmerzen: [{ ort: "knie", staerke: 2 }] });
  assert.ok(r.uebungen.every((u) => ["frei", "leicht"].includes(UEBUNG[u.id].knie)));
  assert.ok(r.hinweise.some((h) => /Knie/.test(h)));
});

test("Knieschmerzen mittel: nur kniefreie Übungen", () => {
  const r = erstelleRoutine({ ...basis, minuten: 20, schmerzen: [{ ort: "knie", staerke: 5 }] });
  assert.ok(r.uebungen.every((u) => UEBUNG[u.id].knie === "frei"));
});

test("Leichte Schmerzen an einem Bereich: abgeschwächt, kürzer gehalten", () => {
  const r = erstelleRoutine({ ...basis, gestern: [{ art: "laufen" }], schwachstellen: ["waden"], schmerzen: [{ ort: "wade", staerke: 2 }] });
  const wade = r.uebungen.find((u) => UEBUNG[u.id].bereiche.includes("waden"));
  assert.ok(wade, "Wade sollte trotzdem dabei sein");
  assert.ok(wade.leichter);
  assert.ok(wade.sek < MODI[r.modus].statisch.sek);
});

test("Mittlere Schmerzen: Bereich wird weggelassen", () => {
  const r = erstelleRoutine({ ...basis, schwachstellen: ["schultern"], schmerzen: [{ ort: "schulter", staerke: 5 }] });
  const b = bereiche(r);
  assert.ok(!b.has("schultern") && !b.has("brust"));
  assert.equal(r.arzt.length, 0);
});

test("Warnzeichen oder Stärke ≥ 7: Bereich raus und Arzt-Hinweis", () => {
  const r = erstelleRoutine({ ...basis, schmerzen: [{ ort: "oberschenkel_hinten", staerke: 3, warnzeichen: ["schwellung"] }] });
  assert.ok(!bereiche(r).has("hamstrings"));
  assert.equal(r.arzt[0].ort, "oberschenkel_hinten");
  const stark = bewerteSchmerzen([{ ort: "nacken", staerke: 8 }]);
  assert.equal(stark.arzt[0].gruende[0], "starke Schmerzen");
});

test("Fieber: keine Routine", () => {
  const r = erstelleRoutine({ ...basis, schmerzen: [{ ort: "nacken", staerke: 1, warnzeichen: ["fieber"] }] });
  assert.equal(r.uebungen.length, 0);
  assert.match(r.warum, /Fieber/);
});

test("Schmerz 0 ohne Warnzeichen ändert nichts", () => {
  assert.deepEqual(erstelleRoutine({ ...basis, schmerzen: [{ ort: "knie", staerke: 0 }] }), erstelleRoutine(basis));
});

test("Warum-Satz ist ein Satz und nennt Anlass und Fokus", () => {
  const r = erstelleRoutine({ ...basis, gestern: [{ art: "schlaeger" }], heute: [{ art: "kraft", bereich: "beine" }] });
  assert.match(r.warum, /^Gestern Tennis\/Squash\/Badminton, heute Krafttraining \(Beine\): Fokus auf .+\.$/);
});

test("Wochenstatistik ab Montag", () => {
  const v = [{ datum: "2030-03-10", sekunden: 300, bereiche: ["waden"] }, // Sonntag Vorwoche
    { datum: "2030-03-11", sekunden: 300, bereiche: ["waden"] }, { datum: "2030-03-12", sekunden: 600, bereiche: ["waden", "nacken"] }];
  const s = wochenStatistik(v, "2030-03-12");
  assert.deepEqual(s, { tage: 2, minuten: 15, proBereich: { waden: 2, nacken: 1 } });
});
