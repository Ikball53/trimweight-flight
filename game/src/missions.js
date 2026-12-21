// Sortie generator: 18 routes x 5 loads x 4 winds x 3 airframes = 1,080 flights.
import { SeededField } from "./random.js";

export const AIRFRAMES = [
  { id: "sparrow", name: "Sparrow STOL", emptyKg: 640, wingM2: 14.2, powerKw: 118, drag: 0.041, paint: "#d9534f", trim: "#f6e3c5" },
  { id: "heron", name: "Heron Freighter", emptyKg: 980, wingM2: 19.6, powerKw: 172, drag: 0.047, paint: "#2e7f86", trim: "#eaf6f2" },
  { id: "kestrel", name: "Kestrel Racer", emptyKg: 520, wingM2: 11.4, powerKw: 205, drag: 0.033, paint: "#e8a13a", trim: "#27313d" },
];
export const LOADS = [
  { id: "mail", name: "Mail sacks", crates: 3, crateKg: 22, fragile: 0.2 },
  { id: "glass", name: "Glass panes", crates: 4, crateKg: 17, fragile: 0.9 },
  { id: "ore", name: "Ore samples", crates: 5, crateKg: 31, fragile: 0.05 },
  { id: "bees", name: "Bee hives", crates: 4, crateKg: 14, fragile: 0.65 },
  { id: "anvil", name: "One anvil, somehow", crates: 2, crateKg: 58, fragile: 0 },
];
export const WINDS = [
  { id: "dawn", name: "Dawn calm", crossKmh: 3, gustKmh: 2, sky: "dawn" },
  { id: "noon", name: "Noon thermal", crossKmh: 8, gustKmh: 7, sky: "noon" },
  { id: "dusk", name: "Dusk shear", crossKmh: 13, gustKmh: 10, sky: "dusk" },
  { id: "storm", name: "Storm edge", crossKmh: 19, gustKmh: 16, sky: "storm" },
];
const VALLEYS = [
  "Kestrel Vale", "Amber Ford", "Twin Falls", "Saltmarsh Reach", "Cinder Pass",
  "Willow Bend", "Granite Shelf", "Low Cloud Farm", "Ember Coast", "Pine Hollow",
  "Copper Flats", "Mistral Gap", "Heron Marsh", "Basalt Steps", "Orchard Row",
  "Frostline", "Gullwing Bay", "Last Light Strip",
];
const JOBS = [
  "thread the survey rings, then put her down with the load you kept",
  "carry it over the ridge without letting it walk you into a bank",
  "drop one crate on the painted target, land the rest",
  "keep the needle centred: every second in trim pays",
  "the straps are old. Gentle turns, honest landing",
  "crosswind all the way home; ballast is your second rudder",
];

export function sortieCount() {
  return VALLEYS.length * LOADS.length * WINDS.length * AIRFRAMES.length;
}
export function buildSortie(index) {
  const valley = VALLEYS[index % VALLEYS.length];
  const load = LOADS[Math.floor(index / VALLEYS.length) % LOADS.length];
  const wind = WINDS[Math.floor(index / (VALLEYS.length * LOADS.length)) % WINDS.length];
  const frame = AIRFRAMES[Math.floor(index / (VALLEYS.length * LOADS.length * WINDS.length)) % AIRFRAMES.length];
  const rng = new SeededField(`trimweight-${index}-${valley}`);
  return {
    index,
    valley,
    load,
    wind,
    frame,
    job: JOBS[index % JOBS.length],
    headingDeg: Math.round(rng.range(18, 342)),
    ringOffsetSeed: rng.range(0, 1000),
    targetAtM: Math.round(rng.range(2100, 3300)),
    parSec: Math.round(rng.range(95, 150)),
  };
}
export function dailySortieIndex(date = new Date()) {
  const day = Math.floor(date.getTime() / 86400000);
  return ((day * 37) % sortieCount() + sortieCount()) % sortieCount();
}
