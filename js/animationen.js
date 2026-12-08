// Animationen pro Übung (siehe figur.js für die Winkel).
// posen: Abfolge, halten: Sekunden pro Pose, wechsel: Sekunden für den Übergang. ziel: Index der Zielpose (Vorschaubild).
// Statische Übungen: hinein, halten, zurück. Dynamische: gleichmäßig hin und her.

const HAENDE_HUEFTE = { oa: [-30, -30], ua: [60, 60] };
const STATISCH = { halten: [1, 2.6], wechsel: 1.3 };
const DYNAMISCH = { halten: [0.15, 0.15], wechsel: 0.9 };

export const ANIMATIONEN = {
  "wade-wand": {
    ...STATISCH, deko: [{ art: "wand", x: 69 }],
    posen: [
      { x: 18, oa: [100, 100], ua: [95, 95] },
      { x: 0, rumpf: 160, kopf: 155, oa: [105, 105], ua: [100, 100], os: [-20, 25], us: [-20, -10] },
    ],
  },
  "hamstring-wand": {
    ...STATISCH, deko: [{ art: "wand", x: 3, ab: -200, bis: -16 }],
    posen: [
      { x: -14, rumpf: -90, kopf: -90, oa: [90, 90], ua: [90, 90], os: [160, 90], us: [175, 90], fuss: [-95, 180] },
      { x: 0, rumpf: -90, kopf: -90, oa: [90, 90], ua: [90, 90], os: [180, 90], us: [180, 90], fuss: [-90, 180] },
    ],
  },
  "vorbeuge-stehend": {
    ...STATISCH,
    posen: [
      { },
      { rumpf: 35, kopf: 15, kruemmung: 7, oa: [0, 0], ua: [0, 0], os: [8, 8], us: [0, 0] },
    ],
  },

  pyramide: {
    ...STATISCH,
    posen: [
      { ...HAENDE_HUEFTE, os: [-22, 22], us: [-22, 22], fuss: [70, 90] },
      { rumpf: 75, kopf: 80, oa: [-10, -10], ua: [-60, -60], os: [-22, 22], us: [-22, 22], fuss: [70, 90] },
    ],
  },
  "quad-stehend": {
    ...STATISCH, deko: [{ art: "wand", x: 52 }],
    posen: [
      { oa: [-10, 90], ua: [-20, 90], os: [0, 0], us: [-70, 0], fuss: [10, 90] },
      { oa: [-15, 90], ua: [-20, 90], os: [-10, 0], us: [-165, 0], fuss: [-170, 90] },
    ],
  },

  "quad-seitlich": {
    ...STATISCH, boden: false,
    posen: [
      { drehung: 90, oa: [-10, 180], ua: [-30, 180], os: [5, 0], us: [-60, 0], fuss: [30, 90] },
      { drehung: 90, oa: [-10, 180], ua: [-10, 180], os: [0, 0], us: [-170, 0], fuss: [-100, 90] },
    ],
  },
  "hueftbeuger-stehend": {
    ...STATISCH, deko: [{ art: "stuhl", x: 62, spiegel: true }],
    posen: [
      { oa: [40, 40], ua: [30, 30], os: [-25, 25], us: [-25, 20], fuss: [70, 90] },
      { x: 4, rumpf: 185, oa: [35, 35], ua: [40, 40], os: [-35, 45], us: [-40, -5], fuss: [60, 90] },
    ],
  },
  "hueftbeuger-kniend": {
    ...STATISCH,
    posen: [
      { ...HAENDE_HUEFTE, os: [-10, 88], us: [-90, -5], fuss: [-90, 90] },
      { ...HAENDE_HUEFTE, x: 8, rumpf: 182, os: [-30, 95], us: [-90, -15], fuss: [-90, 90] },
    ],
  },
  "knie-zur-brust": {
    ...STATISCH,
    posen: [
      { rumpf: -90, kopf: -90, oa: [90, 90], ua: [90, 90], os: [90, 90], us: [90, 90], fuss: [180, 180] },
      { rumpf: -90, kopf: -90, oa: [150, 150], ua: [100, 100], os: [-145, 90], us: [100, 90], fuss: [190, 180] },
    ],
  },
  "vierer-stuhl": {
    ...STATISCH, deko: [{ art: "stuhl", x: 14, spiegel: true }],
    posen: [
      { oa: [30, 30], ua: [80, 80], os: [90, 90], us: [0, 0], fuss: [90, 90] },
      { rumpf: 145, kopf: 135, oa: [30, 30], ua: [70, 70], os: [100, 90], us: [90, 0], lo: [0.35, 1], lu: [0.75, 1], fuss: [180, 90] },
    ],
  },
  "drehung-liegend": {
    ...STATISCH, ansicht: "front", boden: false,
    posen: [
      { oa: [-90, 90], ua: [-90, 90], os: [0, 0], us: [0, 0], fuss: [180, 180] },
      { oa: [-90, 90], ua: [-90, 90], os: [50, 0], us: [-20, 0], lo: [0.8, 1], fuss: [90, 180] },
    ],
  },
  schmetterling: {
    halten: [0.6, 1.2], wechsel: 1, ansicht: "front",
    posen: [
      { oa: [10, -10], ua: [30, -30], os: [-115, 115], us: [75, -75], fuss: [180, 180] },
      { oa: [15, -15], ua: [35, -35], os: [-98, 98], us: [80, -80], fuss: [180, 180] },
    ],
  },
  "seit-ausfallschritt": {
    ...STATISCH, ansicht: "front",
    posen: [
      { ...HAENDE_HUEFTE, oa: [-20, 20], ua: [30, -30], os: [-25, 25], us: [-25, 25], fuss: [-90, 90] },
      { x: -14, oa: [-5, 10], ua: [20, -10], os: [-40, 29], us: [10, 29], fuss: [-90, 90] },
    ],
  },
  "graetsche-sitzend": {
    ...STATISCH,
    posen: [
      { rumpf: 175, oa: [60, 60], ua: [80, 80], os: [90, 90], us: [90, 90], fuss: [180, 180] },
      { rumpf: 125, kopf: 115, oa: [85, 85], ua: [90, 90], os: [90, 90], us: [90, 90], fuss: [180, 180] },
    ],
  },
  eidechse: {
    ...STATISCH,
    posen: [
      { rumpf: 120, kopf: 110, oa: [5, 5], ua: [0, 0], os: [100, -40], us: [0, -90], fuss: [90, -90] },
      { rumpf: 85, kopf: 90, oa: [0, 0], ua: [90, 90], os: [100, -40], us: [0, -90], fuss: [90, -90] },
    ],
  },

  "neunzig-neunzig": {
    ...STATISCH,
    posen: [
      { oa: [20, 20], ua: [60, 60], os: [92, 10], us: [0, -90], lo: [1, 0.2], lu: [0.2, 1], fuss: [90, -90] },
      { rumpf: 140, kopf: 130, oa: [60, 60], ua: [80, 80], os: [92, 10], us: [0, -90], lo: [1, 0.2], lu: [0.2, 1], fuss: [90, -90] },
    ],
  },

  "beine-wand": {
    ...STATISCH, deko: [{ art: "wand", x: 4 }],
    posen: [
      { x: -14, rumpf: -90, kopf: -90, oa: [90, 90], ua: [90, 90], os: [155, 155], us: [175, 175], fuss: [-95, -95] },
      { x: 0, rumpf: -90, kopf: -90, oa: [90, 90], ua: [90, 90], os: [180, 180], us: [180, 180], fuss: [-90, -90] },
    ],
  },
  hund: {
    ...STATISCH,
    posen: [
      { rumpf: 90, kopf: 95, oa: [0, 0], ua: [0, 0], os: [0, 0], us: [-90, -90], fuss: [-90, -90] },
      { rumpf: 45, kopf: 35, oa: [45, 45], ua: [45, 45], os: [-27, -27], us: [-27, -27], fuss: [90, 90] },
    ],
  },

  sphinx: {
    ...STATISCH,
    posen: [
      { rumpf: 95, kopf: 100, oa: [60, 60], ua: [90, 90], os: [-90, -90], us: [-90, -90], fuss: [-150, -150] },
      { rumpf: 118, kopf: 110, kruemmung: -4, oa: [0, 0], ua: [90, 90], os: [-90, -90], us: [-90, -90], fuss: [-150, -150] },
    ],
  },
  nadeloehr: {
    ...STATISCH,
    posen: [
      { rumpf: 90, kopf: 95, oa: [0, 0], ua: [0, 0], os: [0, 0], us: [-90, -90], fuss: [-90, -90] },
      { rumpf: 60, kopf: 60, oa: [-80, 20], ua: [-95, -20], os: [0, 0], us: [-90, -90], fuss: [-90, -90] },
    ],
  },

  "brust-wand": {
    ...STATISCH, ansicht: "front", deko: [{ art: "wand", x: -50 }],
    posen: [
      { oa: [-90, 10], ua: [180, 0], os: [-5, 5], us: [-5, 5], fuss: [-90, 90] },
      { x: 8, oa: [-100, 10], ua: [175, 0], os: [-5, 5], us: [-5, 5], fuss: [-90, 90] },
    ],
  },
  "schulter-quer": {
    ...STATISCH, ansicht: "front",
    posen: [
      { oa: [-10, 10], ua: [-5, 5], os: [-5, 5], us: [-5, 5], fuss: [-90, 90] },
      { oa: [35, -85], ua: [115, -90], os: [-5, 5], us: [-5, 5], fuss: [-90, 90] },
    ],
  },
  trizeps: {
    ...STATISCH, ansicht: "front",
    posen: [
      { oa: [-10, 10], ua: [-5, 5], os: [-5, 5], us: [-5, 5], fuss: [-90, 90] },
      { oa: [170, -175], ua: [20, -90], os: [-5, 5], us: [-5, 5], fuss: [-90, 90] },
    ],
  },

  unterarm: {
    ...STATISCH,
    posen: [
      { oa: [5, 5], ua: [10, 10] },
      { oa: [90, 60], ua: [90, 95] },
    ],
  },
  nacken: {
    ...STATISCH, ansicht: "front",
    posen: [
      { oa: [-8, 8], ua: [-3, 3], os: [-5, 5], us: [-5, 5], fuss: [-90, 90] },
      { kopf: 150, oa: [-4, 8], ua: [-1, 3], os: [-5, 5], us: [-5, 5], fuss: [-90, 90] },
    ],
  },
  "beinschwingen-vor": {
    ...DYNAMISCH, deko: [{ art: "wand", x: 42 }],
    posen: [
      { oa: [-30, 90], ua: [-20, 90], os: [-35, 0], us: [-40, 0], fuss: [60, 90] },
      { oa: [30, 90], ua: [20, 90], os: [65, 0], us: [55, 0], fuss: [140, 90] },
    ],
  },
  "beinschwingen-seit": {
    ...DYNAMISCH, ansicht: "front",
    posen: [
      { oa: [-25, 25], ua: [-15, 15], os: [-3, 38], us: [-3, 38], fuss: [-90, 90] },
      { oa: [-25, 25], ua: [-15, 15], os: [-3, -25], us: [-3, -25], fuss: [-90, 90] },
    ],
  },
  "worlds-greatest": {
    halten: [0.4, 0.8], wechsel: 1,
    posen: [
      { rumpf: 100, kopf: 90, oa: [0, 0], ua: [0, 0], os: [-45, 85], us: [-75, 0], fuss: [60, 90] },
      { rumpf: 100, kopf: 150, oa: [180, 0], ua: [180, 0], os: [-45, 85], us: [-75, 0], fuss: [60, 90] },
    ],
  },
  "katze-kuh": {
    halten: [0.5, 0.5], wechsel: 1.2,
    posen: [
      { rumpf: 105, kopf: 30, kruemmung: 9, oa: [0, 0], ua: [0, 0], os: [0, 0], us: [-90, -90], fuss: [-90, -90] },
      { rumpf: 105, kopf: 140, kruemmung: -7, oa: [0, 0], ua: [0, 0], os: [0, 0], us: [-90, -90], fuss: [-90, -90] },
    ],
  },
  "hund-wippen": {
    ...DYNAMISCH,
    posen: [
      { rumpf: 50, kopf: 45, oa: [45, 45], ua: [45, 45], os: [-12, -27], us: [-50, -27], fuss: [55, 90] },
      { rumpf: 50, kopf: 45, oa: [45, 45], ua: [45, 45], os: [-27, -12], us: [-27, -50], fuss: [90, 55] },
    ],
  },
  "hueftbeuger-wippen": {
    halten: [0.3, 0.6], wechsel: 0.8,
    posen: [
      { ...HAENDE_HUEFTE, os: [-10, 88], us: [-90, -5], fuss: [-90, 90] },
      { ...HAENDE_HUEFTE, x: 8, rumpf: 182, os: [-30, 95], us: [-90, -15], fuss: [-90, 90] },
    ],
  },
  armkreisen: {
    halten: [0, 0, 0, 0], wechsel: 0.45, ziel: 1,
    posen: [
      { oa: [0, 10], ua: [0, 10] },
      { oa: [90, 100], ua: [90, 100] },
      { oa: [180, 190], ua: [180, 190] },
      { oa: [270, 280], ua: [270, 280] },
    ],
  },

  rumpfdrehung: {
    ...DYNAMISCH, ansicht: "front",
    posen: [
      { kopf: 175, oa: [-70, -15], ua: [-90, -70], os: [-6, 6], us: [-6, 6], fuss: [-90, 90] },
      { kopf: 185, oa: [15, 70], ua: [70, 90], os: [-6, 6], us: [-6, 6], fuss: [-90, 90] },
    ],
  },
};
