// Chase-view renderer: layered ridges, a river valley, patchwork fields,
// survey rings, the home strip, and the aircraft with its sliding load in frame.
import { COURSE, PALETTE, VIEW, clamp, lerp, wrapDeg } from "./config.js";
import { drawCockpit } from "./cockpit.js";

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.puffs = [];
  }
  project(plane, atM, lateralM, altitudeM) {
    const dz = atM - plane.distanceM;
    if (dz < 6) return null;
    const scale = 920 / (dz + 130);
    const horizonY = VIEW.height * VIEW.horizon - plane.pitchRad * 260 + clamp(plane.altitudeM - 210, -160, 260) * 0.22;
    return {
      x: VIEW.width / 2 + (lateralM - plane.lateralM) * scale - Math.sin(plane.bankRad) * 60,
      y: horizonY + (plane.altitudeM - altitudeM) * scale * 0.92,
      scale,
      dz,
    };
  }
  draw(state) {
    const { plane, valley, sortie, timeSec } = state;
    const ctx = this.ctx;
    const W = VIEW.width;
    const H = VIEW.height;
    const sky = sortie.wind.sky;
    const horizonY = H * VIEW.horizon - plane.pitchRad * 260 + clamp(plane.altitudeM - 210, -160, 260) * 0.22;
    ctx.save();
    // Bank the whole world a little; the camera never fights the pilot.
    ctx.translate(W / 2, H * 0.52);
    ctx.rotate(-plane.bankRad * 0.32);
    ctx.translate(-W / 2, -H * 0.52);
    this.drawSky(ctx, sky, horizonY, plane, timeSec);
    this.drawRidges(ctx, valley, plane, horizonY, sky);
    this.drawGround(ctx, valley, plane, horizonY, sky);
    this.drawCourse(ctx, valley, plane, sortie, timeSec);
    ctx.restore();
    this.drawAircraft(ctx, plane, timeSec);
    drawCockpit(ctx, plane, VIEW);
    this.drawHud(ctx, state);
    // Vignette to seat the eye.
    const vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
    vig.addColorStop(0, "rgba(0,0,0,0)");
    vig.addColorStop(1, "rgba(6,10,16,0.34)");
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);
  }
  drawSky(ctx, sky, horizonY, plane, timeSec) {
    const W = VIEW.width;
    const grad = ctx.createLinearGradient(0, -160, 0, horizonY + 40);
    grad.addColorStop(0, PALETTE[`${sky}Top`]);
    grad.addColorStop(0.62, PALETTE[`${sky}Mid`]);
    grad.addColorStop(1, PALETTE[`${sky}Low`]);
    ctx.fillStyle = grad;
    ctx.fillRect(-260, -260, W + 520, horizonY + 300);
    // Sun low over the ridge, with a warm halo.
    const sunX = W * (sky === "dawn" ? 0.78 : sky === "dusk" ? 0.2 : 0.68);
    const sunY = horizonY - (sky === "noon" ? 300 : 120);
    const halo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 260);
    halo.addColorStop(0, "rgba(255,236,190,0.95)");
    halo.addColorStop(0.18, "rgba(255,205,130,0.55)");
    halo.addColorStop(1, "rgba(255,205,130,0)");
    ctx.fillStyle = halo;
    ctx.fillRect(sunX - 280, sunY - 280, 560, 560);
    ctx.beginPath();
    ctx.arc(sunX, sunY, sky === "storm" ? 26 : 38, 0, Math.PI * 2);
    ctx.fillStyle = sky === "storm" ? "#e8e2cc" : "#fff3d0";
    ctx.fill();
    // Clouds drift with the crosswind.
    ctx.fillStyle = sky === "storm" ? "rgba(70,84,94,0.6)" : "rgba(255,250,240,0.62)";
    for (let i = 0; i < 13; i++) {
      const drift = ((i * 173 + timeSec * (4 + i)) % (W + 420)) - 210;
      const y = 30 + ((i * 53) % 150);
      const s = 20 + (i % 5) * 10;
      ctx.beginPath();
      ctx.ellipse(drift, y, s * 1.9, s * 0.42, 0, 0, Math.PI * 2);
      ctx.ellipse(drift - s * 0.7, y + s * 0.16, s * 1.1, s * 0.34, 0, 0, Math.PI * 2);
      ctx.ellipse(drift + s * 0.8, y + s * 0.12, s * 1.2, s * 0.36, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Birds riding the same wind.
    ctx.strokeStyle = "rgba(30,40,52,0.65)";
    ctx.lineWidth = 2;
    for (let i = 0; i < 7; i++) {
      const bx = ((i * 211 + timeSec * 26) % (W + 160)) - 80;
      const by = 120 + Math.sin(timeSec * 1.4 + i * 2.1) * 14 + i * 9;
      const flap = Math.sin(timeSec * 9 + i * 1.7) * 5;
      ctx.beginPath();
      ctx.moveTo(bx - 11, by - flap);
      ctx.quadraticCurveTo(bx, by + 4, bx + 11, by - flap);
      ctx.stroke();
    }
    void plane;
  }
  drawRidges(ctx, valley, plane, horizonY, sky) {
    const W = VIEW.width;
    const layers = [
      { noise: valley.ridgeFar, amp: 150, base: horizonY + 6, colour: sky === "storm" ? "#54656e" : "#5d7d99", par: 0.012, snow: true },
      { noise: valley.ridgeNear, amp: 104, base: horizonY + 26, colour: sky === "storm" ? "#3e5148" : "#3f6a58", par: 0.03, snow: false },
    ];
    for (const layer of layers) {
      ctx.beginPath();
      ctx.moveTo(-280, layer.base + 60);
      const peaks = [];
      for (let x = -280; x <= W + 280; x += 28) {
        const n = layer.noise(x / 190 + plane.lateralM * layer.par + plane.distanceM * 0.0004);
        const y = layer.base - 26 - n * layer.amp;
        peaks.push([x, y, n]);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(W + 280, layer.base + 60);
      ctx.closePath();
      ctx.fillStyle = layer.colour;
      ctx.fill();
      if (layer.snow) {
        ctx.fillStyle = "rgba(248,250,252,0.9)";
        for (const [x, y, n] of peaks) {
          if (n > 0.72) {
            ctx.beginPath();
            ctx.moveTo(x - 17, y + 15);
            ctx.lineTo(x, y - 2);
            ctx.lineTo(x + 17, y + 15);
            ctx.lineTo(x + 6, y + 9);
            ctx.lineTo(x - 4, y + 13);
            ctx.closePath();
            ctx.fill();
          }
        }
      }
    }
  }
  drawGround(ctx, valley, plane, horizonY, sky) {
    const W = VIEW.width;
    const H = VIEW.height;
    const grad = ctx.createLinearGradient(0, horizonY, 0, H);
    grad.addColorStop(0, sky === "dusk" ? "#6d7a4a" : "#7fa653");
    grad.addColorStop(0.5, "#5d8a44");
    grad.addColorStop(1, "#3c6631");
    ctx.fillStyle = grad;
    ctx.fillRect(-280, horizonY + 8, W + 560, H - horizonY + 280);
    // Patchwork fields: quads between distance bands, toned by seeded noise.
    const tones = ["#86b35c", "#c9b458", "#6da24e", "#a8bf6a", "#7d9b4a", "#d8c47a"];
    for (let band = 0; band < 15; band++) {
      const nearM = plane.distanceM + 60 + band * band * 26 + band * 90;
      const farM = plane.distanceM + 60 + (band + 1) * (band + 1) * 26 + (band + 1) * 90;
      for (let col = -4; col < 4; col++) {
        const latA = col * 340 + Math.sin(nearM / 1400) * 60;
        const latB = latA + 340;
        const p1 = this.project(plane, nearM, latA, 0);
        const p2 = this.project(plane, nearM, latB, 0);
        const p3 = this.project(plane, farM, latB, 0);
        const p4 = this.project(plane, farM, latA, 0);
        if (!p1 || !p2 || !p3 || !p4) continue;
        const tone = tones[Math.floor(valley.fieldTone(band * 3.7 + col * 1.3 + Math.floor(plane.distanceM / 900)) * tones.length) % tones.length];
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.lineTo(p3.x, p3.y);
        ctx.lineTo(p4.x, p4.y);
        ctx.closePath();
        ctx.fillStyle = tone;
        ctx.globalAlpha = 0.5;
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
    // The river, catching the sky.
    ctx.beginPath();
    let started = false;
    for (let ahead = 2400; ahead >= 60; ahead -= 90) {
      const atM = plane.distanceM + ahead;
      const p = this.project(plane, atM, valley.riverLateralAt(atM), 0);
      if (!p) continue;
      if (!started) { ctx.moveTo(p.x, p.y); started = true; }
      else ctx.lineTo(p.x, p.y);
    }
    ctx.strokeStyle = "rgba(126,196,222,0.9)";
    ctx.lineWidth = 15;
    ctx.lineCap = "round";
    ctx.stroke();
    ctx.strokeStyle = "rgba(230,248,255,0.75)";
    ctx.lineWidth = 4;
    ctx.stroke();
    // Houses and trees, far to near.
    const items = [];
    for (const h of valley.houses) if (h.atM > plane.distanceM + 40 && h.atM < plane.distanceM + 2600) items.push({ ...h, house: true });
    for (const t of valley.trees) if (t.atM > plane.distanceM + 40 && t.atM < plane.distanceM + 2200) items.push({ ...t, house: false });
    items.sort((a, b) => b.atM - a.atM);
    for (const item of items.slice(0, 90)) {
      const p = this.project(plane, item.atM, item.sideM, 0);
      if (!p || p.y > H + 40) continue;
      const s = clamp(p.scale, 0.08, 2.6);
      if (item.house) {
        ctx.fillStyle = item.hue;
        ctx.fillRect(p.x - 13 * s, p.y - 15 * s, 26 * s, 15 * s);
        ctx.beginPath();
        ctx.moveTo(p.x - 16 * s, p.y - 15 * s);
        ctx.lineTo(p.x, p.y - 27 * s);
        ctx.lineTo(p.x + 16 * s, p.y - 15 * s);
        ctx.closePath();
        ctx.fillStyle = item.roof;
        ctx.fill();
        ctx.fillStyle = "rgba(255,214,130,0.95)";
        ctx.fillRect(p.x - 3 * s, p.y - 10 * s, 6 * s, 6 * s);
      } else {
        ctx.fillStyle = "#4a3826";
        ctx.fillRect(p.x - 1.6 * s, p.y - 12 * s, 3.2 * s, 12 * s);
        ctx.beginPath();
        ctx.arc(p.x, p.y - 20 * s, 11 * s * item.s, 0, Math.PI * 2);
        ctx.fillStyle = "#2f6b3a";
        ctx.fill();
        ctx.beginPath();
        ctx.arc(p.x - 6 * s, p.y - 14 * s, 8 * s * item.s, 0, Math.PI * 2);
        ctx.fillStyle = "#3c8147";
        ctx.fill();
      }
    }
  }
  drawCourse(ctx, valley, plane, sortie, timeSec) {
    // Drop target: a painted circle in a field.
    const target = this.project(plane, sortie.targetAtM, 60, 0);
    if (target && target.dz < 2600) {
      const r = 95 * target.scale;
      ctx.save();
      ctx.translate(target.x, target.y);
      ctx.scale(1, 0.32);
      for (const [rad, colour] of [[1, "#e8e2d0"], [0.72, "#c9503c"], [0.42, "#e8e2d0"], [0.18, "#c9503c"]]) {
        ctx.beginPath();
        ctx.arc(0, 0, r * rad, 0, Math.PI * 2);
        ctx.fillStyle = colour;
        ctx.fill();
      }
      ctx.restore();
    }
    // Survey rings, far to near, gold and lit.
    const rings = [...valley.rings].sort((a, b) => b.atM - a.atM);
    for (const ring of rings) {
      const p = this.project(plane, ring.atM, ring.lateralM, ring.altitudeM);
      if (!p || p.dz > 3000) continue;
      const r = ring.radiusM * p.scale;
      const next = valley.nextRing(plane) === ring;
      const pulse = next ? 1 + Math.sin(timeSec * 5) * 0.05 : 1;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.beginPath();
      ctx.arc(0, 0, r * pulse, 0, Math.PI * 2);
      ctx.strokeStyle = ring.state === "clean" ? "rgba(87,217,197,0.55)"
        : ring.state === "missed" ? "rgba(160,160,160,0.35)"
        : ring.state === "clipped" ? "rgba(224,85,69,0.7)" : "#ffb454";
      ctx.globalAlpha = clamp(1.15 - p.dz / 2600, 0.25, 1);
      ctx.lineWidth = clamp(6 * p.scale, 1.6, 10);
      ctx.shadowColor = "rgba(255,180,84,0.8)";
      ctx.shadowBlur = next ? 22 : 8;
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.86 * pulse, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(255,240,200,0.75)";
      ctx.lineWidth = clamp(2.4 * p.scale, 1, 4);
      ctx.stroke();
      // Chevrons point the way through.
      if (ring.state === "open" && p.dz < 1400) {
        ctx.fillStyle = "rgba(255,220,150,0.95)";
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(side * r * 1.14, -r * 0.16);
          ctx.lineTo(side * r * 1.34, 0);
          ctx.lineTo(side * r * 1.14, r * 0.16);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.restore();
    }
    this.drawRunway(ctx, plane, timeSec);
  }
  drawRunway(ctx, plane, timeSec) {
    const start = COURSE.runwayStartM;
    const end = start + COURSE.runwayLengthM;
    const corners = [
      this.project(plane, start, -26, 0), this.project(plane, start, 26, 0),
      this.project(plane, end, 26, 0), this.project(plane, end, -26, 0),
    ];
    if (corners.some((c) => !c)) return;
    const [a, b, c, d] = corners;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineTo(c.x, c.y);
    ctx.lineTo(d.x, d.y);
    ctx.closePath();
    ctx.fillStyle = "#3a4149";
    ctx.fill();
    ctx.strokeStyle = "#e8e2d0";
    ctx.lineWidth = 3;
    ctx.stroke();
    // Centreline dashes and threshold piano keys.
    ctx.fillStyle = "#f4ecd8";
    for (let i = 0; i < 9; i++) {
      const atM = start + 70 + i * 68;
      const p1 = this.project(plane, atM, -1.6, 0);
      const p2 = this.project(plane, atM, 1.6, 0);
      const p3 = this.project(plane, atM + 34, 1.6, 0);
      const p4 = this.project(plane, atM + 34, -1.6, 0);
      if (!p1 || !p2 || !p3 || !p4) continue;
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.lineTo(p3.x, p3.y); ctx.lineTo(p4.x, p4.y);
      ctx.closePath();
      ctx.fill();
    }
    for (let i = -3; i <= 3; i++) {
      if (i === 0) continue;
      const p1 = this.project(plane, start + 14, i * 6.4 - 1.8, 0);
      const p2 = this.project(plane, start + 14, i * 6.4 + 1.8, 0);
      const p3 = this.project(plane, start + 52, i * 6.4 + 1.8, 0);
      const p4 = this.project(plane, start + 52, i * 6.4 - 1.8, 0);
      if (!p1 || !p2 || !p3 || !p4) continue;
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.lineTo(p3.x, p3.y); ctx.lineTo(p4.x, p4.y);
      ctx.closePath();
      ctx.fill();
    }
    // Edge lights and PAPI, blinking in sequence toward the threshold.
    for (let i = 0; i <= 12; i++) {
      const atM = start + (i / 12) * COURSE.runwayLengthM;
      for (const side of [-30, 30]) {
        const p = this.project(plane, atM, side, 0);
        if (!p) continue;
        const lit = Math.floor(timeSec * 3 + i) % 4 !== 0;
        ctx.beginPath();
        ctx.arc(p.x, p.y - 3 * p.scale, clamp(3.4 * p.scale, 1.4, 6), 0, Math.PI * 2);
        ctx.fillStyle = lit ? "#ffe9a8" : "#b8a878";
        ctx.shadowColor = "#ffdf8a";
        ctx.shadowBlur = lit ? 12 : 0;
        ctx.fill();
        ctx.shadowBlur = 0;
      }
    }
    // Windsock beside the threshold.
    const sock = this.project(plane, start + 40, -58, 0);
    if (sock) {
      const s = clamp(sock.scale, 0.2, 2.4);
      ctx.strokeStyle = "#e8e2d0";
      ctx.lineWidth = 3 * s;
      ctx.beginPath();
      ctx.moveTo(sock.x, sock.y);
      ctx.lineTo(sock.x, sock.y - 34 * s);
      ctx.stroke();
      const wave = Math.sin(timeSec * 6) * 4 * s;
      ctx.beginPath();
      ctx.moveTo(sock.x, sock.y - 34 * s);
      ctx.lineTo(sock.x + 34 * s, sock.y - 30 * s + wave);
      ctx.lineTo(sock.x, sock.y - 24 * s);
      ctx.closePath();
      ctx.fillStyle = "#e8713a";
      ctx.fill();
    }
  }
  drawAircraft(ctx, plane, timeSec) {
    const frame = plane.sortie.frame;
    const cx = VIEW.width / 2 + Math.sin(plane.bankRad) * 46;
    const cy = 492 - plane.pitchRad * 90 + Math.sin(timeSec * 2.1) * 3;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(plane.bankRad * 0.86);
    const span = 560;
    // Propeller disc, seen from behind the nose.
    ctx.beginPath();
    ctx.ellipse(0, -64, 88, 88, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(240,240,235,0.07)";
    ctx.fill();
    ctx.strokeStyle = "rgba(240,240,235,0.2)";
    ctx.lineWidth = 4;
    ctx.stroke();
    const propA = timeSec * (14 + plane.throttle * 46);
    ctx.strokeStyle = "rgba(40,36,30,0.55)";
    ctx.lineWidth = 9;
    ctx.lineCap = "round";
    for (let i = 0; i < 3; i++) {
      const a = propA + (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.moveTo(0, -64);
      ctx.lineTo(Math.cos(a) * 84, -64 + Math.sin(a) * 84);
      ctx.stroke();
    }
    // Main wing with painted tips and aileron lines.
    const wingGrad = ctx.createLinearGradient(-span / 2, 0, span / 2, 0);
    wingGrad.addColorStop(0, frame.paint);
    wingGrad.addColorStop(0.5, frame.trim);
    wingGrad.addColorStop(1, frame.paint);
    ctx.beginPath();
    ctx.moveTo(-span / 2, 6);
    ctx.quadraticCurveTo(-span * 0.28, -34, -52, -40);
    ctx.lineTo(52, -40);
    ctx.quadraticCurveTo(span * 0.28, -34, span / 2, 6);
    ctx.quadraticCurveTo(span * 0.3, 26, 60, 22);
    ctx.lineTo(-60, 22);
    ctx.quadraticCurveTo(-span * 0.3, 26, -span / 2, 6);
    ctx.closePath();
    ctx.fillStyle = wingGrad;
    ctx.fill();
    ctx.strokeStyle = "rgba(20,26,34,0.55)";
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.strokeStyle = "rgba(20,26,34,0.35)";
    ctx.lineWidth = 1.6;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 150, -30);
      ctx.lineTo(side * 150, 20);
      ctx.moveTo(side * 236, -16);
      ctx.lineTo(side * 236, 16);
      ctx.stroke();
    }
    // Wing ballast tanks: the water level IS the trim control, drawn honestly.
    for (const side of [-1, 1]) {
      const kg = side < 0 ? plane.tanks.leftKg : plane.tanks.rightKg;
      const tx = side * 196;
      ctx.save();
      ctx.translate(tx, 34);
      ctx.beginPath();
      ctx.ellipse(0, 0, 58, 21, 0, 0, Math.PI * 2);
      ctx.fillStyle = "#dfe6ea";
      ctx.fill();
      ctx.clip();
      const frac = kg / 90;
      ctx.fillStyle = "#2e86ab";
      ctx.fillRect(-58, 21 - frac * 42, 116, frac * 42);
      ctx.fillStyle = "rgba(87,217,197,0.8)";
      ctx.fillRect(-58, 21 - frac * 42, 116, 3);
      ctx.restore();
      ctx.beginPath();
      ctx.ellipse(tx, 34, 58, 21, 0, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(20,26,34,0.6)";
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.fillStyle = "#27313d";
      ctx.font = "800 13px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`${Math.round(kg)}`, tx, 39);
    }
    // Fuselage, canopy, tail.
    const body = ctx.createLinearGradient(-46, 0, 46, 0);
    body.addColorStop(0, frame.paint);
    body.addColorStop(0.5, "#ffffff");
    body.addColorStop(1, frame.paint);
    ctx.beginPath();
    ctx.moveTo(-40, 66);
    ctx.quadraticCurveTo(-48, -30, -26, -96);
    ctx.quadraticCurveTo(0, -118, 26, -96);
    ctx.quadraticCurveTo(48, -30, 40, 66);
    ctx.quadraticCurveTo(0, 88, -40, 66);
    ctx.closePath();
    ctx.fillStyle = body;
    ctx.fill();
    ctx.strokeStyle = "rgba(20,26,34,0.55)";
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, -62, 25, 34, 0, 0, Math.PI * 2);
    const glass = ctx.createLinearGradient(-24, -96, 24, -30);
    glass.addColorStop(0, "#bfe6f2");
    glass.addColorStop(0.55, "#4d7d99");
    glass.addColorStop(1, "#22384a");
    ctx.fillStyle = glass;
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.75)";
    ctx.lineWidth = 2;
    ctx.stroke();
    // Pilot silhouette, head turning into the bank.
    ctx.beginPath();
    ctx.arc(clamp(plane.bankRad * 16, -12, 12), -70, 11, 0, Math.PI * 2);
    ctx.fillStyle = "#2b2118";
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0, -44, 15, 13, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#7a4a2b";
    ctx.fill();
    // Open cargo rack behind the canopy: crates visibly walk sideways.
    ctx.fillStyle = "#5a4632";
    ctx.fillRect(-86, 30, 172, 9);
    ctx.strokeStyle = "rgba(30,22,14,0.8)";
    ctx.lineWidth = 2;
    ctx.strokeRect(-86, 30, 172, 9);
    for (const crate of plane.rack.crates) {
      if (!crate.aboard) continue;
      const x = crate.xM * 46;
      const w = 40 + crate.kg * 0.22;
      const h = 34 + crate.kg * 0.16;
      ctx.fillStyle = crate.strapped ? "#b07f45" : "#c96f4a";
      ctx.fillRect(x - w / 2, 30 - h, w, h);
      ctx.strokeStyle = "#6e4c26";
      ctx.lineWidth = 2.2;
      ctx.strokeRect(x - w / 2, 30 - h, w, h);
      ctx.beginPath();
      ctx.moveTo(x - w / 2, 30 - h);
      ctx.lineTo(x + w / 2, 30);
      ctx.moveTo(x + w / 2, 30 - h);
      ctx.lineTo(x - w / 2, 30);
      ctx.stroke();
      if (crate.strapped) {
        ctx.strokeStyle = "#33424f";
        ctx.lineWidth = 3.4;
        ctx.beginPath();
        ctx.moveTo(x, 30 - h - 3);
        ctx.lineTo(x, 33);
        ctx.stroke();
      }
    }
    // Tailplane and fin.
    ctx.beginPath();
    ctx.moveTo(-128, 84);
    ctx.quadraticCurveTo(0, 58, 128, 84);
    ctx.quadraticCurveTo(0, 104, -128, 84);
    ctx.closePath();
    ctx.fillStyle = frame.paint;
    ctx.fill();
    ctx.strokeStyle = "rgba(20,26,34,0.5)";
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-7, 88);
    ctx.quadraticCurveTo(-4, 26, 16, 8);
    ctx.quadraticCurveTo(30, 44, 24, 88);
    ctx.closePath();
    ctx.fillStyle = frame.paint;
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = frame.trim;
    ctx.font = "900 17px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("TW", 10, 66);
    // Gear legs and wheels.
    ctx.strokeStyle = "#27313d";
    ctx.lineWidth = 6;
    ctx.lineCap = "round";
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 34, 52);
      ctx.lineTo(side * 72, 104);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(side * 76, 112, 17, 21, 0, 0, Math.PI * 2);
      ctx.fillStyle = "#1c222a";
      ctx.fill();
      ctx.beginPath();
      ctx.arc(side * 76, 112, 7, 0, Math.PI * 2);
      ctx.fillStyle = "#cfd6da";
      ctx.fill();
    }
    // Navigation lights: red left, green right, strobe on the tail.
    const blink = Math.floor(timeSec * 2) % 2 === 0;
    const light = (x, y, colour, r) => {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = colour;
      ctx.shadowColor = colour;
      ctx.shadowBlur = 16;
      ctx.fill();
      ctx.shadowBlur = 0;
    };
    light(-span / 2 + 4, 4, "#ff4b3e", 6);
    light(span / 2 - 4, 4, "#3ee08a", 6);
    if (blink) light(0, 92, "#ffffff", 5);
    ctx.restore();
    // Exhaust puffs trail the throttle.
    if (plane.throttle > 0.25 && Math.random() < 0.5) {
      this.puffs.push({ x: cx + (Math.random() - 0.5) * 30, y: cy + 84, r: 6, life: 1 });
    }
    this.puffs = this.puffs.filter((p) => p.life > 0);
    for (const puff of this.puffs) {
      puff.y += 2.6;
      puff.r += 0.9;
      puff.life -= 0.03;
      ctx.beginPath();
      ctx.arc(puff.x, puff.y, puff.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(235,238,240,${0.16 * puff.life})`;
      ctx.fill();
    }
  }
  drawHud(ctx, state) {
    const { plane, valley, sortie } = state;
    ctx.save();
    ctx.font = "700 15px system-ui, sans-serif";
    ctx.textAlign = "left";
    const chip = (x, y, text, align = "left") => {
      ctx.textAlign = align;
      const w = ctx.measureText(text).width + 22;
      const left = align === "right" ? x - w : x;
      ctx.fillStyle = "rgba(10,16,24,0.55)";
      ctx.beginPath();
      ctx.roundRect(left, y - 19, w, 28, 8);
      ctx.fill();
      ctx.fillStyle = "#f4ecd8";
      ctx.fillText(text, align === "right" ? x - 11 : x + 11, y);
    };
    chip(16, 34, `ALT ${Math.round(plane.altitudeM)} m · ${Math.round(plane.speedKmh)} km/h · HDG ${String(Math.round(wrapDeg(plane.headingDeg))).padStart(3, "0")}°`);
    const ring = valley.nextRing(plane);
    const goal = ring
      ? `Ring ${plane.ringsHit + plane.ringsClipped + 1}/${valley.rings.length} · ${Math.max(0, Math.round(ring.atM - plane.distanceM))} m`
      : plane.distanceM < COURSE.runwayStartM
        ? `Strip ${Math.round(COURSE.runwayStartM - plane.distanceM)} m ahead`
        : "Land her gently";
    chip(VIEW.width - 16, 34, `${goal} · Score ${plane.score(0)}`, "right");
    chip(16, 70, `${sortie.valley} · ${sortie.load.name} · ${sortie.wind.name}`);
    const kept = plane.rack.crates.filter((c) => c.aboard).length;
    chip(VIEW.width - 16, 70, `Crates aboard ${kept}/${plane.rack.crates.length} · CG ${plane.cgOffsetM() >= 0 ? "+" : ""}${plane.cgOffsetM().toFixed(2)} m`, "right");
    if (plane.speedKmh < plane.stallSpeedKmh() + 8 && plane.altitudeM > 30) {
      ctx.fillStyle = Math.floor(state.timeSec * 3) % 2 ? "#e05545" : "#ffb454";
      ctx.font = "900 21px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("STALL — NOSE DOWN, POWER ON", VIEW.width / 2, 108);
    }
    ctx.restore();
    void lerp;
  }
}
