// Deterministic seeded randomness: a sortie number always rebuilds the same valley.
export function hashSeed(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export class SeededField {
  constructor(label) {
    this.next = mulberry32(hashSeed(label));
  }
  range(lo, hi) {
    return lo + this.next() * (hi - lo);
  }
  int(lo, hi) {
    return Math.floor(this.range(lo, hi + 1));
  }
  pick(list) {
    return list[Math.floor(this.next() * list.length) % list.length];
  }
  chance(p) {
    return this.next() < p;
  }
}
// Smooth 1-D value noise for ridgelines and the river bend.
export function makeNoise1d(label, points = 64) {
  const rng = new SeededField(label);
  const table = Array.from({ length: points }, () => rng.next());
  return (x) => {
    const wrapped = ((x % points) + points) % points;
    const i = Math.floor(wrapped);
    const f = wrapped - i;
    const smooth = f * f * (3 - 2 * f);
    const a = table[i];
    const b = table[(i + 1) % points];
    return a + (b - a) * smooth;
  };
}
