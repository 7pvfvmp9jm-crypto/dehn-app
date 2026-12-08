// Datenquelle: entweder erfundene Beispieldaten oder dein privates GitHub-Repo.
// Umschalten in den Einstellungen (Quelle + Ordner). Der Rest der App merkt davon nichts.
//
// Erwartete Dateien im Ordner: tage.csv, aktivitaeten.csv (Trennzeichen ;), optional stand.json.

const GH = "https://api.github.com";
const WORKFLOW = "garmin-export.yml";

export function parseCsv(text) {
  const zeilen = text.replace(/\r/g, "").split("\n").filter((z) => z.trim());
  if (!zeilen.length) return [];
  const kopf = zeilen[0].split(";");
  return zeilen.slice(1).map((z) => {
    const werte = z.split(";");
    const o = {};
    kopf.forEach((k, i) => {
      const v = werte[i] ?? "";
      o[k] = v === "" ? null : /^-?\d+(\.\d+)?$/.test(v) ? Number(v) : v;
    });
    return o;
  });
}

// Garmin-Aktivitätstyp -> Art in der App (siehe ARTEN in regeln.js)
export function artVonGarmin(typ = "") {
  const t = String(typ).toLowerCase();
  if (/run/.test(t)) return "laufen";
  if (/cycl|bik|ride|spin/.test(t)) return "rad";
  if (/strength/.test(t)) return "kraft";
  if (/tennis|squash|badminton|padel|pickleball|racquet/.test(t)) return "schlaeger";
  if (/soccer|football|basketball|volleyball|handball|hockey/.test(t)) return "ballsport";
  if (/hiit|crossfit|boot_camp/.test(t)) return "hiit";
  if (/swim/.test(t)) return "schwimmen";
  if (/hik/.test(t)) return "wandern";
  return "sonstiges";
}

async function ghFetch(quelle, pfad, opts = {}) {
  const res = await fetch(`${GH}/repos/${quelle.owner}/${quelle.repo}${pfad}`, {
    ...opts,
    headers: { Authorization: `Bearer ${quelle.token}`, "X-GitHub-Api-Version": "2022-11-28", ...(opts.headers || {}) },
    cache: "no-store",
  });
  if (!res.ok) {
    const grund = { 401: "Token ungültig oder abgelaufen", 403: "Token hat keine Berechtigung", 404: "Repo oder Datei nicht gefunden" }[res.status];
    throw new Error(grund ? `${grund} (HTTP ${res.status})` : `GitHub antwortet mit HTTP ${res.status}`);
  }
  return res;
}

async function ladeDatei(quelle, name) {
  if (quelle.art === "github") {
    const pfad = `${quelle.pfad.replace(/^\/|\/$/g, "")}/${name}`;
    const res = await ghFetch(quelle, `/contents/${pfad}`, { headers: { Accept: "application/vnd.github.raw" } });
    return res.text();
  }
  const res = await fetch(`./beispieldaten/${name}`, { cache: "no-store" });
  if (!res.ok) throw new Error(`Beispieldatei ${name} fehlt`);
  return res.text();
}

/** Lädt alle Daten. Gibt {tage, aktivitaeten, stand, quelle} zurück. Wirft bei Fehlern. */
export async function ladeDaten(quelle) {
  const [tage, akts, stand] = await Promise.all([
    ladeDatei(quelle, "tage.csv").then(parseCsv),
    ladeDatei(quelle, "aktivitaeten.csv").then(parseCsv),
    ladeDatei(quelle, "stand.json").then((t) => JSON.parse(t)).catch(() => null),
  ]);
  return { tage, aktivitaeten: akts, stand, quelle: quelle.art };
}

/** Letzter Lauf des Cloud-Exports (nur GitHub-Quelle). */
export async function letzterExport(quelle) {
  if (quelle.art !== "github") return null;
  const res = await ghFetch(quelle, `/actions/workflows/${WORKFLOW}/runs?per_page=1`);
  const run = (await res.json()).workflow_runs?.[0];
  return run ? { status: run.status, ergebnis: run.conclusion, zeit: run.updated_at, url: run.html_url } : null;
}

/** Export sofort starten (braucht Token-Berechtigung "Actions: Read and write"). */
export async function exportStarten(quelle) {
  await ghFetch(quelle, `/actions/workflows/${WORKFLOW}/dispatches`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ref: "main" }),
  });
}

// ----------------------------------------------------------------------------- Auswertung
const plusTage = (datum, n) => {
  const d = new Date(datum + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

/** Aktivitäten eines Tages als [{art, name, start}] */
export function aktivitaetenAm(aktivitaeten, datum) {
  return aktivitaeten
    .filter((a) => String(a.start || "").slice(0, 10) === datum)
    .map((a) => ({ art: artVonGarmin(a.typ), name: a.name, start: a.start, garminId: a.id }));
}

/** Erholungswerte für heute (bzw. den neuesten Tag) plus Schnitt der letzten 28 Tage. */
export function erholungAm(tage, datum) {
  const zeile = tage.find((t) => t.datum === datum);
  if (!zeile) return null;
  const ab = plusTage(datum, -28);
  const vorher = tage.filter((t) => t.datum >= ab && t.datum < datum && typeof t.ruhepuls === "number");
  const schnitt = vorher.length ? vorher.reduce((s, t) => s + t.ruhepuls, 0) / vorher.length : null;
  return {
    schlaf_h: zeile.schlaf_h, hrv: zeile.hrv_nacht_avg, hrv_7d: zeile.hrv_7d_avg,
    body_battery_max: zeile.body_battery_max, ruhepuls: zeile.ruhepuls,
    ruhepuls_schnitt: schnitt === null ? null : Math.round(schnitt * 10) / 10,
  };
}

export { plusTage };

/** "vor 12 Min.", "vor 3 Std.", "vor 2 Tagen" */
export function alterText(iso, jetzt = new Date()) {
  if (!iso) return "unbekannt";
  const min = Math.round((jetzt - new Date(iso)) / 60000);
  if (min < 1) return "gerade eben";
  if (min < 60) return `vor ${min} Min.`;
  const std = Math.round(min / 60);
  if (std < 24) return `vor ${std} Std.`;
  const tage = Math.round(std / 24);
  return tage === 1 ? "vor 1 Tag" : `vor ${tage} Tagen`;
}

/** Beispieldaten auf heute verschieben, damit sie immer aktuell wirken (nur für Quelle "beispiel"). */
export function beispielAufHeute(daten, heute) {
  const letzter = daten.tage.reduce((m, t) => (t.datum > m ? t.datum : m), "");
  const diff = Math.round((Date.parse(heute) - Date.parse(letzter)) / 86400000);
  const v = (s) => (s ? plusTage(String(s).slice(0, 10), diff) + String(s).slice(10) : s);
  return {
    ...daten,
    tage: daten.tage.map((t) => ({ ...t, datum: v(t.datum) })),
    aktivitaeten: daten.aktivitaeten.map((a) => ({ ...a, start: v(a.start) })),
    stand: daten.stand && { ...daten.stand, neuester_tag: heute, daten_geaendert_utc: new Date(Date.now() - 23 * 60000).toISOString() },
  };
}
