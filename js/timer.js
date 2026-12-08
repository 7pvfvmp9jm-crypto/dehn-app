// Ton, Bildschirm wach halten, Ablauf der Routine.
// iPhone-Grenzen: keine Vibration, Ton erst nach Antippen, Timer laufen bei gesperrtem Bildschirm nicht weiter.

let audio = null;

/** Muss direkt in einem Tipp-Ereignis aufgerufen werden (iOS erlaubt Ton erst danach). */
export function tonFreischalten() {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === "suspended") audio.resume();
    piep(0.001, 0); // stummer Ton zum Entsperren
  } catch {
    audio = null;
  }
}

export function piep(dauer = 0.15, lautstaerke = 0.3, frequenz = 880) {
  if (!audio) return;
  const o = audio.createOscillator(), g = audio.createGain();
  o.frequency.value = frequenz;
  g.gain.value = lautstaerke;
  o.connect(g).connect(audio.destination);
  o.start();
  o.stop(audio.currentTime + dauer);
}

let sperre = null;
export async function wachHalten(an) {
  try {
    if (an && "wakeLock" in navigator) {
      sperre = await navigator.wakeLock.request("screen");
    } else if (!an && sperre) {
      await sperre.release();
      sperre = null;
    }
  } catch {
    /* nicht unterstützt oder abgelehnt: dann eben ohne */
  }
}

/** Baut aus der Routine die Abfolge der Phasen: Vorbereiten, Halten (pro Satz und Seite), kurze Pausen. */
export function phasen(routine, uebung) {
  const out = [];
  for (const r of routine.uebungen) {
    const u = uebung[r.id];
    out.push({ art: "vorbereiten", id: r.id, sek: 10, text: "Position einnehmen" });
    for (let s = 1; s <= r.saetze; s++) {
      for (let seite = 1; seite <= r.seiten; seite++) {
        const seitenText = r.seiten === 2 ? (seite === 1 ? "links" : "rechts") : "";
        out.push({ art: u.typ === "dynamisch" ? "bewegen" : "halten", id: r.id, sek: r.sek, satz: s, saetze: r.saetze, seite: seitenText });
        const letzte = s === r.saetze && seite === r.seiten;
        if (!letzte) out.push({ art: "pause", id: r.id, sek: 5, text: r.seiten === 2 && seite === 1 ? "Seite wechseln" : "Kurz lösen" });
      }
    }
  }
  return out;
}
