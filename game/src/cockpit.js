// Lit instrument panel: round gauges, ballast tank bars, the CG needle.
// Everything the pilot needs is flown, not just printed: needles sweep,
// lamps change with trim state, tank fills rise and fall as water moves.
import { BALLAST, clamp, wrapDeg } from "./config.js";

function gauge(ctx, x, y, r, label, valueText, frac, dangerFrac = null) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r + 5, 0, Math.PI * 2);
  ctx.fillStyle = "#2b3440";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  const face = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.2, x, y, r);
  face.addColorStop(0, "#fdf6df");
  face.addColorStop(1, "#e3d3a8");
  ctx.fillStyle = face;
  ctx.fill();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    const inner = i % 5 === 0 ? r * 0.72 : r * 0.82;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * inner, y + Math.sin(a) * inner);
    ctx.lineTo(x + Math.cos(a) * r * 0.94, y + Math.sin(a) * r * 0.94);
    ctx.strokeStyle = dangerFrac !== null && i / 10 >= dangerFrac ? "#c0392b" : "#4a4232";
    ctx.lineWidth = i % 5 === 0 ? 2.4 : 1.2;
    ctx.stroke();
  }
  const needleA = Math.PI * 0.75 + clamp(frac, 0, 1) * Math.PI * 1.5;
  ctx.beginPath();
  ctx.moveTo(x - Math.cos(needleA) * r * 0.18, y - Math.sin(needleA) * r * 0.18);
  ctx.lineTo(x + Math.cos(needleA) * r * 0.8, y + Math.sin(needleA) * r * 0.8);
  ctx.strokeStyle = "#b33a2b";
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = "#27313d";
  ctx.fill();
  ctx.fillStyle = "#4a4232";
  ctx.font = `700 ${Math.round(r * 0.3)}px system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.fillText(label, x, y + r * 0.52);
  ctx.font = `800 ${Math.round(r * 0.34)}px system-ui, sans-serif`;
  ctx.fillText(valueText, x, y - r * 0.34);
  ctx.restore();
}

function tankBar(ctx, x, y, w, h, kg, label) {
  const frac = clamp(kg / BALLAST.tankCapacityKg, 0, 1);
  ctx.save();
  ctx.fillStyle = "rgba(255,255,255,0.12)";
  ctx.fillRect(x, y, w, h);
  const water = ctx.createLinearGradient(x, y, x + w, y);
  water.addColorStop(0, "#2e86ab");
  water.addColorStop(1, "#57d9c5");
  ctx.fillStyle = water;
  ctx.fillRect(x, y + h * (1 - frac), w, h * frac);
  ctx.strokeStyle = "rgba(244,236,216,0.65)";
  ctx.lineWidth = 1.4;
  ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = "#f4ecd8";
  ctx.font = "700 12px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(label, x + w / 2, y - 6);
  ctx.fillText(`${Math.round(kg)}kg`, x + w / 2, y + h + 15);
  ctx.restore();
}

export function drawCockpit(ctx, plane, view) {
  const { width: W, height: H } = view;
  const panelH = 148;
  const top = H - panelH;
  ctx.save();
  const panel = ctx.createLinearGradient(0, top, 0, H);
  panel.addColorStop(0, "#232d38");
  panel.addColorStop(0.12, "#171f28");
  panel.addColorStop(1, "#0d131b");
  ctx.fillStyle = panel;
  ctx.beginPath();
  ctx.moveTo(0, H);
  ctx.lineTo(0, top + 26);
  ctx.quadraticCurveTo(W * 0.5, top - 34, W, top + 26);
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(255,180,84,0.5)";
  ctx.lineWidth = 2;
  ctx.stroke();
  // Rivets along the coaming.
  ctx.fillStyle = "rgba(244,236,216,0.35)";
  for (let x = 36; x < W; x += 72) {
    ctx.beginPath();
    ctx.arc(x, top + 22 - Math.sin((x / W) * Math.PI) * 26, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  const gy = top + 78;
  gauge(ctx, 128, gy, 52, "ALT m", String(Math.round(plane.altitudeM)), plane.altitudeM / 620);
  gauge(ctx, 268, gy, 52, "km/h", String(Math.round(plane.speedKmh)), plane.speedKmh / 280, 0.9);
  gauge(ctx, 408, gy, 52, "HDG", `${String(Math.round(wrapDeg(plane.headingDeg))).padStart(3, "0")}°`, wrapDeg(plane.headingDeg) / 360);
  // Centre: the CG needle the whole game is about.
  const cx = W / 2;
  ctx.fillStyle = "#f4ecd8";
  ctx.font = "800 13px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("CENTRE OF GRAVITY", cx, top + 34);
  const arcR = 86;
  for (let i = -10; i <= 10; i++) {
    const a = -Math.PI / 2 + (i / 10) * 0.95;
    const danger = Math.abs(i) >= 7;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (arcR - (i % 5 === 0 ? 16 : 9)), gy + 34 + Math.sin(a) * (arcR - (i % 5 === 0 ? 16 : 9)));
    ctx.lineTo(cx + Math.cos(a) * arcR, gy + 34 + Math.sin(a) * arcR);
    ctx.strokeStyle = danger ? "#e05545" : i === 0 ? "#57d9c5" : "rgba(244,236,216,0.6)";
    ctx.lineWidth = i === 0 ? 3.4 : 2;
    ctx.stroke();
  }
  const cg = clamp(plane.cgOffsetM(), -0.85, 0.85);
  const needleA = -Math.PI / 2 + (cg / 0.85) * 0.95;
  ctx.beginPath();
  ctx.moveTo(cx, gy + 34);
  ctx.lineTo(cx + Math.cos(needleA) * (arcR - 6), gy + 34 + Math.sin(needleA) * (arcR - 6));
  ctx.strokeStyle = plane.trimState() === "centred" ? "#57d9c5" : plane.trimState() === "critical" ? "#e05545" : "#ffb454";
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, gy + 34, 7, 0, Math.PI * 2);
  ctx.fillStyle = "#f4ecd8";
  ctx.fill();
  const lampText = { centred: "IN TRIM", leaning: "LEANING", fighting: "FIGHTING HER", critical: "CG CRITICAL" }[plane.trimState()];
  ctx.fillStyle = plane.trimState() === "centred" ? "#57d9c5" : plane.trimState() === "critical" ? "#e05545" : "#ffb454";
  ctx.font = "800 15px system-ui, sans-serif";
  ctx.fillText(lampText, cx, gy + 52);
  ctx.fillStyle = "rgba(244,236,216,0.75)";
  ctx.font = "600 12px system-ui, sans-serif";
  ctx.fillText("Q pump left · E pump right", cx, gy + 68);
  // Right: ballast tanks, throttle, fuel.
  tankBar(ctx, W - 392, top + 44, 54, 74, plane.tanks.leftKg, "BALLAST L");
  tankBar(ctx, W - 312, top + 44, 54, 74, plane.tanks.rightKg, "BALLAST R");
  const bar = (x, y, w, frac, colour, label, value) => {
    ctx.fillStyle = "rgba(255,255,255,0.12)";
    ctx.fillRect(x, y, w, 13);
    ctx.fillStyle = colour;
    ctx.fillRect(x, y, w * clamp(frac, 0, 1), 13);
    ctx.fillStyle = "#f4ecd8";
    ctx.font = "700 12px system-ui, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(label, x, y - 6);
    ctx.textAlign = "right";
    ctx.fillText(value, x + w, y - 6);
  };
  bar(W - 228, top + 52, 168, plane.throttle, "#ffb454", "THROTTLE", `${Math.round(plane.throttle * 100)}%`);
  bar(W - 228, top + 92, 168, plane.fuelKg / 95, "#57d9c5", "FUEL", `${Math.round(plane.fuelKg)}kg`);
  bar(W - 228, top + 128, 168, 1 - plane.damage / 100, "#e05545", "AIRFRAME", `${Math.max(0, 100 - Math.round(plane.damage))}%`);
  ctx.restore();
}
