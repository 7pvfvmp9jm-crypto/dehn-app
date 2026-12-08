// Alles Persönliche bleibt auf dem Handy (localStorage). Sicherung als JSON-Datei zum Exportieren/Importieren.

const KEY = "dehnapp:v1";

export const STANDARD = {
  einstellungen: {
    minuten: 5,
    schwachstellen: [],
    // Wochenplan: 0 = Montag … 6 = Sonntag, je Liste von {art, bereich?}
    wochenplan: { 0: [], 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] },
    ton: true,
    quelle: { art: "beispiel", owner: "", repo: "garmin-daten", pfad: "daten/cloud", token: "" },
  },
  planAenderungen: {}, // "YYYY-MM-DD": [{art, bereich?}] überschreibt den Wochenplan für diesen Tag
  kraftBereich: {}, // "YYYY-MM-DD": "beine" | "oberkoerper" | "ganz" (Antwort auf die Gym-Frage)
  verlauf: [], // {datum, zeit, sekunden, modus, uebungen[], bereiche[]}
};

function tief(standard, wert) {
  if (Array.isArray(standard) || typeof standard !== "object" || standard === null) return wert ?? standard;
  const o = { ...standard };
  for (const k of Object.keys(wert || {})) o[k] = k in standard ? tief(standard[k], wert[k]) : wert[k];
  return o;
}

export function laden() {
  try {
    return tief(STANDARD, JSON.parse(localStorage.getItem(KEY) || "{}"));
  } catch {
    return structuredClone(STANDARD);
  }
}

export function speichern(zustand) {
  localStorage.setItem(KEY, JSON.stringify(zustand));
}

/** Sicherung ohne Token (das Token gehört nicht in eine Datei, die man herumschickt). */
export function sicherungErstellen(zustand) {
  const kopie = structuredClone(zustand);
  kopie.einstellungen.quelle.token = "";
  return JSON.stringify({ app: "dehn-app", version: 1, erstellt: new Date().toISOString(), daten: kopie }, null, 1);
}

export function sicherungLesen(text, aktuell) {
  const j = JSON.parse(text);
  if (j.app !== "dehn-app" || !j.daten) throw new Error("Das ist keine Sicherung dieser App.");
  const neu = tief(STANDARD, j.daten);
  neu.einstellungen.quelle.token = aktuell.einstellungen.quelle.token; // Token bleibt erhalten
  return neu;
}
