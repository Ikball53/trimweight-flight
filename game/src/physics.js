// Flight model with a living centre of gravity.
// Cargo crates slide on an open rack under lateral acceleration; ballast water
// pumps between wing tanks to counter them. The offset between the two is a
// real rolling moment the pilot must fly against, not a cosmetic gauge.
import { BALLAST, CARGO, COURSE, GRAVITY, LIMITS, clamp } from "./config.js";
import { SeededField } from "./random.js";

export class CargoRack {
  constructor(load) {
    const rng = new SeededField(`rack-${load.id}`);
    this.crates = Array.from({ length: load.crates }, (_, i) => ({
      id: i,
      kg: load.crateKg * rng.range(0.85, 1.2),
      xM: (i - (load.crates - 1) / 2) * 0.62,
      vx: 0,
      strapped: true,
      aboard: true,
      droppedAtM: null,
    }));
    this.fragile = load.fragile;
  }
  aboardKg() {
    return this.crates.filter((c) => c.aboard).reduce((s, c) => s + c.kg, 0);
  }
  momentKgM() {
    return this.crates.filter((c) => c.aboard).reduce((s, c) => s + c.kg * c.xM, 0);
  }
  // Lateral acceleration (bank + turn) drags every unstrapped crate sideways;
  // a hard enough shove snaps a strap and that crate starts to travel.
  step(dt, lateralAccel, events) {
    for (const crate of this.crates) {
      if (!crate.aboard) continue;
      if (crate.strapped && Math.abs(lateralAccel) > CARGO.strapBreakAccel) {
        crate.strapped = false;
        events.push({ kind: "strap", crate: crate.id });
      }
      const grip = crate.strapped ? 0.12 : 1;
      crate.vx += lateralAccel * grip * dt;
      crate.vx *= Math.exp(-CARGO.slideFriction * dt * (crate.strapped ? 6 : 1));
      crate.xM += crate.vx * dt;
      if (Math.abs(crate.xM) > CARGO.rackHalfWidthM) {
        crate.xM = clamp(crate.xM, -CARGO.rackHalfWidthM, CARGO.rackHalfWidthM);
        if (Math.abs(crate.vx) > 1.6) events.push({ kind: "slam", crate: crate.id, speed: Math.abs(crate.vx) });
        crate.vx *= -0.25;
      }
    }
  }
  releaseHeaviest(distanceM) {
    const aboard = this.crates.filter((c) => c.aboard).sort((a, b) => b.kg - a.kg);
    if (!aboard.length) return null;
    const crate = aboard[0];
    crate.aboard = false;
    crate.droppedAtM = distanceM;
    return crate;
  }
}

export class BallastTanks {
  constructor() {
    this.leftKg = BALLAST.tankCapacityKg * 0.5;
    this.rightKg = BALLAST.tankCapacityKg * 0.5;
    this.pump = 0; // -1 fills left, +1 fills right
  }
  totalKg() {
    return this.leftKg + this.rightKg;
  }
  momentKgM() {
    return (this.rightKg - this.leftKg) * BALLAST.wingArmM;
  }
  step(dt) {
    if (this.pump === 0) return;
    const move = BALLAST.pumpRateKgPerSec * dt;
    if (this.pump > 0) {
      const take = Math.min(move, this.leftKg, BALLAST.tankCapacityKg - this.rightKg);
      this.leftKg -= take;
      this.rightKg += take;
    } else {
      const take = Math.min(move, this.rightKg, BALLAST.tankCapacityKg - this.leftKg);
      this.rightKg -= take;
      this.leftKg += take;
    }
  }
}

export class Aircraft {
  constructor(sortie) {
    this.sortie = sortie;
    this.rack = new CargoRack(sortie.load);
    this.tanks = new BallastTanks();
    this.distanceM = 0;
    this.lateralM = 0;
    this.altitudeM = 210;
    this.speedKmh = 148;
    this.headingDeg = sortie.headingDeg;
    this.pitchRad = 0;
    this.bankRad = 0;
    this.throttle = 0.62;
    this.fuelKg = 95;
    this.damage = 0;
    this.verticalMps = 0;
    this.timeSec = 0;
    this.trimSec = 0;
    this.ringsHit = 0;
    this.ringsClipped = 0;
    this.finished = null;
    this.dropCooldown = 0;
  }
  massKg() {
    return this.sortie.frame.emptyKg + this.rack.aboardKg() + this.tanks.totalKg() + this.fuelKg;
  }
  // The whole game in one number: how far the load has walked the CG sideways.
  cgOffsetM() {
    return (this.rack.momentKgM() + this.tanks.momentKgM()) / Math.max(1, this.massKg());
  }
  trimState() {
    const cg = Math.abs(this.cgOffsetM());
    if (cg < 0.12) return "centred";
    if (cg < BALLAST.warningCgM) return "leaning";
    if (cg < BALLAST.criticalCgM) return "fighting";
    return "critical";
  }
  stallSpeedKmh() {
    const wingLoading = this.massKg() / this.sortie.frame.wingM2;
    return LIMITS.stallSpeedKmh * Math.sqrt(wingLoading / 52) * (1 + Math.abs(this.bankRad) * 0.35);
  }
  step(dt, input, wind, events) {
    if (this.finished) return;
    this.timeSec += dt;
    this.dropCooldown = Math.max(0, this.dropCooldown - dt);
    const frame = this.sortie.frame;
    // Ballast first: the pump is slow, so trimming is a decision made early.
    this.tanks.pump = input.pump;
    this.tanks.step(dt);
    // Roll: ailerons fight the CG moment; at low speed the ailerons lose.
    const authority = clamp(this.speedKmh / 150, 0.35, 1.15);
    const cgTorque = this.cgOffsetM() * 2.35;
    const gustTorque = wind.gust * 0.16;
    this.bankRad += (input.roll * 1.55 * authority + cgTorque + gustTorque - this.bankRad * 1.9) * dt;
    this.bankRad = clamp(this.bankRad, -LIMITS.maxBankRad, LIMITS.maxBankRad);
    // Pitch and energy: climb costs speed, dive buys it back.
    this.pitchRad += (input.pitch * 0.85 - this.pitchRad * 2.4) * dt;
    this.pitchRad = clamp(this.pitchRad, -LIMITS.maxPitchRad, LIMITS.maxPitchRad);
    this.throttle = clamp(this.throttle + input.throttle * dt * 0.55, 0, 1);
    const thrust = this.throttle * frame.powerKw * 3.1;
    const drag = frame.drag * this.speedKmh * this.speedKmh * 0.028 + Math.abs(this.bankRad) * 26;
    const gravityAlong = Math.sin(this.pitchRad) * GRAVITY * 9.5;
    this.speedKmh += ((thrust - drag) / Math.max(1, this.massKg() / 55) - gravityAlong) * dt;
    this.speedKmh = clamp(this.speedKmh, 42, LIMITS.neverExceedKmh);
    this.fuelKg = Math.max(0, this.fuelKg - this.throttle * dt * 0.16);
    if (this.fuelKg <= 0) this.throttle = Math.min(this.throttle, 0.08);
    // Kinematics over the valley.
    const speedMps = this.speedKmh / 3.6;
    const turnRate = (GRAVITY * Math.tan(this.bankRad)) / Math.max(18, speedMps);
    this.headingDeg = (this.headingDeg + (turnRate * 180 / Math.PI) * dt + 360) % 360;
    this.distanceM += speedMps * Math.cos(this.pitchRad) * dt;
    this.lateralM += (Math.sin(this.bankRad) * speedMps * 0.42 + wind.crossMps) * dt;
    const liftSink = this.speedKmh < this.stallSpeedKmh() ? -7.5 : 0;
    this.verticalMps = Math.sin(this.pitchRad) * speedMps * 0.62 + liftSink + wind.liftMps;
    this.altitudeM += this.verticalMps * dt;
    this.altitudeM = Math.min(this.altitudeM, LIMITS.ceilingM);
    // Cargo answers the turn a heartbeat later.
    const lateralAccel = GRAVITY * Math.sin(this.bankRad) * 1.35 + wind.gust * 2.2;
    this.rack.step(dt, lateralAccel, events);
    if (this.trimState() === "centred" && this.altitudeM > 40) this.trimSec += dt;
    if (this.altitudeM <= 2) this.touchDown(events);
    if (this.distanceM > COURSE.lengthM + 500 && !this.finished) {
      this.finished = { kind: "overflew", score: this.score(0) };
      events.push({ kind: "finish", result: this.finished });
    }
  }
  dropCrate(events) {
    if (this.dropCooldown > 0 || this.finished) return null;
    const crate = this.rack.releaseHeaviest(this.distanceM);
    if (crate) {
      this.dropCooldown = CARGO.dropCooldownSec;
      events.push({ kind: "drop", crate: crate.id, atM: this.distanceM });
    }
    return crate;
  }
  touchDown(events) {
    const onRunway =
      this.distanceM >= COURSE.runwayStartM &&
      this.distanceM <= COURSE.runwayStartM + COURSE.runwayLengthM &&
      Math.abs(this.lateralM) < 46;
    const gentle = this.verticalMps > -3.2 && Math.abs(this.bankRad) < 0.22 && this.speedKmh < 165;
    const firm = this.verticalMps > -6.5 && Math.abs(this.bankRad) < 0.45;
    let kind = "crash";
    let landingPoints = 0;
    if (onRunway && gentle) { kind = "smooth"; landingPoints = 500; }
    else if (onRunway && firm) { kind = "firm"; landingPoints = 260; }
    else if (!onRunway && firm && this.speedKmh < 150) { kind = "field"; landingPoints = 90; }
    this.altitudeM = Math.max(0, this.altitudeM);
    this.finished = { kind, landingPoints, score: this.score(landingPoints) };
    events.push({ kind: "finish", result: this.finished });
  }
  score(landingPoints = 0) {
    const kept = this.rack.crates.filter((c) => c.aboard).length;
    const onTarget = this.rack.crates.filter(
      (c) => c.droppedAtM !== null && Math.abs(c.droppedAtM - this.sortie.targetAtM) < 130,
    ).length;
    return Math.round(
      this.ringsHit * 300 + this.ringsClipped * 120 + kept * 180 +
      onTarget * 240 + this.trimSec * 6 + landingPoints - this.damage * 4,
    );
  }
}
