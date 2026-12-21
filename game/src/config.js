// TRIMWEIGHT tuning constants: one place for every number the simulation trusts.
export const VIEW = { width: 1280, height: 800, horizon: 0.46, focal: 760 };
export const GRAVITY = 9.81;
export const AIR_DENSITY_SEA = 1.225;
export const COURSE = { lengthM: 5200, ringEveryM: 520, firstRingM: 620, runwayStartM: 4520, runwayLengthM: 680 };
export const LIMITS = {
  maxBankRad: 1.05,
  maxPitchRad: 0.52,
  stallSpeedKmh: 74,
  neverExceedKmh: 265,
  ceilingM: 620,
  groundM: 0,
};
export const BALLAST = {
  tankCapacityKg: 90,
  pumpRateKgPerSec: 26,
  wingArmM: 2.6,
  warningCgM: 0.34,
  criticalCgM: 0.58,
};
export const CARGO = {
  rackHalfWidthM: 1.55,
  slideFriction: 0.55,
  strapBreakAccel: 7.4,
  dropCooldownSec: 0.8,
};
export const SCORING = {
  ringClean: 300,
  ringClipped: 120,
  crateKept: 180,
  crateDroppedOnTarget: 240,
  smoothLanding: 500,
  firmLanding: 260,
  trimBonusPerSec: 6,
};
export const PALETTE = {
  dawnTop: "#274b73",
  dawnMid: "#7fb0c9",
  dawnLow: "#f6c98b",
  noonTop: "#2f6fb4",
  noonMid: "#8fd0e8",
  noonLow: "#e8f3e2",
  duskTop: "#2c2a55",
  duskMid: "#9a5f7d",
  duskLow: "#ff9e64",
  stormTop: "#33424f",
  stormMid: "#6d828c",
  stormLow: "#c9c2a3",
};
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const wrapDeg = (d) => ((d % 360) + 360) % 360;
export const radToDeg = (r) => (r * 180) / Math.PI;
