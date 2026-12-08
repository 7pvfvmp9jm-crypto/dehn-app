// Selbst gezeichnete Strichfigur-Animationen (wie ein GIF, aber als SVG, frei von Lizenzfragen und offline).
//
// Winkel in Grad, absolut: 0 = nach unten, 90 = nach rechts, 180 = nach oben, -90 = nach links.
// Seitenansicht: Figur schaut nach rechts. Index 0 = nahes Bein/Arm (dunkel), 1 = fernes (hell).
// Vorderansicht: Index 0 = links im Bild, 1 = rechts im Bild.

const L = { rumpf: 50, hals: 7, kopf: 8.5, oa: 27, ua: 25, os: 40, us: 38, fuss: 11 };
// lo/lu/lr: Längenfaktor für Oberschenkel/Unterschenkel/Rumpf (Verkürzung, wenn ein Teil zur Kamera zeigt)
// kruemmung: Rücken rund (positiv = Buckel nach oben/hinten) oder hohl (negativ)
const NEUTRAL = { x: 0, rumpf: 180, kopf: 180, oa: [0, 0], ua: [0, 0], os: [0, 0], us: [0, 0], fuss: [90, 90],
  lo: [1, 1], lu: [1, 1], lr: 1, kruemmung: 0, drehung: 0 };
const WINKEL = new Set(["rumpf", "kopf", "oa", "ua", "os", "us", "fuss", "drehung"]);

const rad = (g) => (g * Math.PI) / 180;
const weiter = (p, winkel, laenge) => [p[0] + Math.sin(rad(winkel)) * laenge, p[1] + Math.cos(rad(winkel)) * laenge];

/** Gelenkpunkte einer Pose berechnen (Hüfte bei y = 0). */
export function gelenke(pose, ansicht = "seite") {
  const p = { ...NEUTRAL, ...pose };
  const front = ansicht === "front";
  const dreh = p.drehung || 0;
  const w = (a) => a + dreh;
  const huefte = [p.x, 0];
  const schulterMitte = weiter(huefte, w(p.rumpf), L.rumpf * p.lr);
  const nacken = weiter(schulterMitte, w(p.kopf), L.hals);
  const kopf = weiter(nacken, w(p.kopf), L.kopf);
  const quer = (pt, d) => weiter(pt, w(p.rumpf) + 90, d); // seitlich versetzt (nur Vorderansicht)
  const glieder = [0, 1].map((i) => {
    const off = front ? (i === 0 ? -1 : 1) : 0;
    const h = quer(huefte, off * -7), s = quer(schulterMitte, off * -12);
    const knie = weiter(h, w(p.os[i]), L.os * p.lo[i]), knoechel = weiter(knie, w(p.us[i]), L.us * p.lu[i]), zehen = weiter(knoechel, w(p.fuss[i]), L.fuss);
    const ell = weiter(s, w(p.oa[i]), L.oa), hand = weiter(ell, w(p.ua[i]), L.ua);
    return { h, s, knie, knoechel, zehen, ell, hand };
  });
  // Kontrollpunkt für den gekrümmten Rücken (senkrecht zur Linie Hüfte–Schulter)
  const mitte = [(huefte[0] + schulterMitte[0]) / 2, (huefte[1] + schulterMitte[1]) / 2];
  const ruecken = weiter(mitte, w(p.rumpf) + 90, (p.kruemmung || 0));
  return { huefte, schulterMitte, nacken, kopf, glieder, ruecken };
}

const mischen = (a, b, t) => {
  const o = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const va = a[k] ?? NEUTRAL[k] ?? 0, vb = b[k] ?? NEUTRAL[k] ?? 0;
    // Winkel über den kürzeren Weg mischen (wichtig für Kreisbewegungen)
    const m = (x, y) => {
      let d = y - x;
      if (WINKEL.has(k)) d = ((((d + 180) % 360) + 360) % 360) - 180;
      return x + d * t;
    };
    o[k] = Array.isArray(va) ? va.map((v, i) => m(v, vb[i])) : m(va, vb);
  }
  return o;
};
const weich = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

/** Pose zum Zeitpunkt t (Sekunden) einer Animation {posen, halten[], wechsel}. */
export function poseZu(anim, t) {
  const n = anim.posen.length;
  const halten = anim.halten || anim.posen.map(() => 1);
  const wechsel = anim.wechsel ?? 1;
  const gesamt = halten.reduce((a, b) => a + b, 0) + n * wechsel;
  let r = t % gesamt;
  for (let i = 0; i < n; i++) {
    if (r < halten[i]) return { ...NEUTRAL, ...anim.posen[i] };
    r -= halten[i];
    if (r < wechsel) return mischen({ ...NEUTRAL, ...anim.posen[i] }, { ...NEUTRAL, ...anim.posen[(i + 1) % n] }, weich(r / wechsel));
    r -= wechsel;
  }
  return { ...NEUTRAL, ...anim.posen[0] };
}

function punkte(g) {
  const pts = [g.kopf, g.huefte, g.schulterMitte];
  g.glieder.forEach((x) => pts.push(x.knie, x.knoechel, x.zehen, x.ell, x.hand));
  return pts;
}

/** Bereich aller Posen (für feste Bildgröße, damit nichts springt). */
function rahmen(anim) {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const p of anim.posen) {
    const g = gelenke(p, anim.ansicht);
    const pts = punkte(g);
    const boden = anim.boden === false ? 0 : Math.max(...pts.map((q) => q[1]));
    for (const [x, y] of pts) {
      minX = Math.min(minX, x); maxX = Math.max(maxX, x);
      minY = Math.min(minY, y - boden); maxY = Math.max(maxY, y - boden);
    }
  }
  for (const d of anim.deko || []) {
    if (d.x !== undefined) { minX = Math.min(minX, d.x); maxX = Math.max(maxX, d.x); }
  }
  return { minX, maxX, minY, maxY };
}

const linie = (a, b, cls) => `<line x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}" class="${cls}"/>`;
const pfad = (pts, cls) => `<polyline points="${pts.map((p) => p.map((v) => v.toFixed(1)).join(",")).join(" ")}" class="${cls}"/>`;

/** SVG-Inhalt für eine Pose zeichnen. */
export function zeichnePose(anim, pose, r) {
  const g = gelenke(pose, anim.ansicht);
  const boden = anim.boden === false ? 0 : Math.max(...punkte(g).map((q) => q[1]));
  const v = (p) => [p[0], p[1] - boden];
  let s = "";
  // Hilfsmittel: Boden, Wand, Stuhl
  if (anim.boden !== false) s += `<line x1="${r.minX - 30}" y1="0" x2="${r.maxX + 30}" y2="0" class="boden"/>`;
  for (const d of anim.deko || []) {
    if (d.art === "wand") s += `<rect x="${d.x}" y="${(d.ab ?? -200)}" width="8" height="${-(d.ab ?? -200) + (d.bis ?? 0)}" class="wand"/>`;
    if (d.art === "stuhl") {
      const x = d.x, f = d.spiegel ? -1 : 1;
      s += `<path d="M${x} 0 V-42 H${x + 32 * f} V0 M${x + 32 * f} -42 V-80" class="stuhl"/>`;
    }
  }
  const [nah, fern] = anim.ansicht === "front" ? [g.glieder[0], g.glieder[1]] : [g.glieder[0], g.glieder[1]];
  const glied = (x, cls) =>
    pfad([v(x.h), v(x.knie), v(x.knoechel), v(x.zehen)], `bein ${cls}`) + pfad([v(x.s), v(x.ell), v(x.hand)], `arm ${cls}`);
  s += glied(fern, "fern");
  if (anim.ansicht === "front") {
    s += pfad([v(g.glieder[0].h), v(g.glieder[1].h)], "koerper") + pfad([v(g.glieder[0].s), v(g.glieder[1].s)], "koerper");
  }
  const [h0, r0, s0] = [v(g.huefte), v(g.ruecken), v(g.schulterMitte)];
  s += `<path d="M${h0[0].toFixed(1)} ${h0[1].toFixed(1)} Q${(2 * r0[0] - (h0[0] + s0[0]) / 2).toFixed(1)} ${(2 * r0[1] - (h0[1] + s0[1]) / 2).toFixed(1)} ${s0[0].toFixed(1)} ${s0[1].toFixed(1)}" class="koerper"/>`;
  s += linie(v(g.schulterMitte), v(g.nacken), "koerper");
  s += `<circle cx="${v(g.kopf)[0].toFixed(1)}" cy="${v(g.kopf)[1].toFixed(1)}" r="${L.kopf}" class="kopf"/>`;
  s += glied(nah, "nah");
  return s;
}

/** Startet die Animation in einem Element. Gibt eine Stopp-Funktion zurück. */
export function animiere(el, anim) {
  const r = rahmen(anim);
  const pad = 14;
  const breite = r.maxX - r.minX + 2 * pad, hoehe = r.maxY - r.minY + 2 * pad;
  const groesse = Math.max(breite, hoehe);
  const vx = r.minX - pad - (groesse - breite) / 2, vy = r.minY - pad - (groesse - hoehe) / 2;
  el.innerHTML = `<svg viewBox="${vx.toFixed(0)} ${vy.toFixed(0)} ${groesse.toFixed(0)} ${groesse.toFixed(0)}" class="figur" role="img" aria-label="Animation der Übung"><g></g></svg>`;
  const gEl = el.querySelector("g");
  const start = performance.now();
  let id = 0, aktiv = true;
  const schritt = (jetzt) => {
    if (!aktiv) return;
    if (!el.isConnected) { aktiv = false; return; }
    gEl.innerHTML = zeichnePose(anim, poseZu(anim, (jetzt - start) / 1000), r);
    id = requestAnimationFrame(schritt);
  };
  id = requestAnimationFrame(schritt);
  return () => { aktiv = false; cancelAnimationFrame(id); };
}

/** Standbild (z. B. für kleine Vorschaubilder): Zielpose. */
export function standbild(anim) {
  const r = rahmen(anim);
  const pad = 14;
  const breite = r.maxX - r.minX + 2 * pad, hoehe = r.maxY - r.minY + 2 * pad;
  const groesse = Math.max(breite, hoehe);
  const vx = r.minX - pad - (groesse - breite) / 2, vy = r.minY - pad - (groesse - hoehe) / 2;
  const ziel = anim.posen[anim.ziel ?? 1] || anim.posen[0];
  return `<svg viewBox="${vx.toFixed(0)} ${vy.toFixed(0)} ${groesse.toFixed(0)} ${groesse.toFixed(0)}" class="figur" role="img" aria-hidden="true"><g>${zeichnePose(anim, { ...NEUTRAL, ...ziel }, r)}</g></svg>`;
}
