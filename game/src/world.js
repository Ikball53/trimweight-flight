// The valley: seeded ridges, a river, patchwork fields, survey rings, one strip.
import { COURSE, clamp } from "./config.js";
import { SeededField, makeNoise1d } from "./random.js";

export class Valley {
  constructor(sortie) {
    this.sortie = sortie;
    const rng = new SeededField(`valley-${sortie.index}`);
    this.ridgeFar = makeNoise1d(`far-${sortie.index}`);
    this.ridgeNear = makeNoise1d(`near-${sortie.index}`);
    this.riverBend = makeNoise1d(`river-${sortie.index}`);
    this.clouds = Array.from({ length: 26 }, () => ({
      x: rng.range(-1.3, 1.3), y: rng.range(0.04, 0.34), s: rng.range(0.5, 1.6), drift: rng.range(0.2, 0.8),
    }));
    this.trees = Array.from({ length: 220 }, () => ({
      atM: rng.range(0, COURSE.lengthM), sideM: rng.range(-900, 900), s: rng.range(0.6, 1.5),
    })).filter((t) => Math.abs(t.sideM) > 90);
    this.houses = Array.from({ length: 34 }, () => ({
      atM: rng.range(200, COURSE.lengthM - 400),
      sideM: (rng.chance(0.5) ? -1 : 1) * rng.range(160, 620),
      hue: rng.pick(["#e8dcc3", "#d9b48f", "#c96f4a", "#f2ede0", "#a8bf9a"]),
      roof: rng.pick(["#7a3b2e", "#4c5a68", "#8c4a32", "#5d6e4e"]),
    }));
    this.rings = [];
    for (let atM = COURSE.firstRingM; atM < COURSE.runwayStartM - 240; atM += COURSE.ringEveryM) {
      const wobble = Math.sin((atM + sortie.ringOffsetSeed) / 610);
      this.rings.push({
        atM,
        lateralM: wobble * 150,
        altitudeM: 185 + Math.cos((atM + sortie.ringOffsetSeed) / 470) * 78,
        radiusM: 34,
        state: "open",
      });
    }
    this.fieldTone = makeNoise1d(`fields-${sortie.index}`, 32);
  }
  riverLateralAt(distanceM) {
    return (this.riverBend(distanceM / 900) - 0.5) * 720 - 260;
  }
  // Rings judge the crossing: clean through the hoop, clipped on the rim, missed.
  judgeRings(plane, events) {
    for (const ring of this.rings) {
      if (ring.state !== "open" || plane.distanceM < ring.atM) continue;
      const dx = plane.lateralM - ring.lateralM;
      const dy = plane.altitudeM - ring.altitudeM;
      const miss = Math.hypot(dx, dy);
      if (miss < ring.radiusM * 0.72) {
        ring.state = "clean";
        plane.ringsHit += 1;
        events.push({ kind: "ring", clean: true });
      } else if (miss < ring.radiusM * 1.25) {
        ring.state = "clipped";
        plane.ringsClipped += 1;
        plane.damage += 6;
        events.push({ kind: "ring", clean: false });
      } else {
        ring.state = "missed";
        events.push({ kind: "ringMissed" });
      }
    }
  }
  nextRing(plane) {
    return this.rings.find((r) => r.state === "open" && r.atM > plane.distanceM - 40) || null;
  }
}

// Wind is a slow breathing crossflow plus gusts the cargo can feel.
export class WindField {
  constructor(sortie) {
    this.base = sortie.wind;
    this.phase = sortie.index * 1.7;
  }
  sample(timeSec, altitudeM) {
    const t = timeSec + this.phase;
    const gust = Math.sin(t * 0.9) * 0.6 + Math.sin(t * 2.37 + 1.3) * 0.4;
    const strength = this.base.gustKmh / 16;
    return {
      crossMps: (this.base.crossKmh / 3.6) * (0.7 + 0.3 * Math.sin(t * 0.23)),
      gust: gust * strength,
      liftMps: Math.sin(t * 0.61 + altitudeM / 140) * (this.base.id === "noon" ? 1.6 : 0.5),
    };
  }
}
export const runwayCentreM = () => COURSE.runwayStartM + COURSE.runwayLengthM / 2;
export const distanceToRunway = (plane) => clamp(COURSE.runwayStartM - plane.distanceM, -9999, 9999);
