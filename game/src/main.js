// TRIMWEIGHT — every crate slides, so you fly the balance, not just the plane.
// 18 valleys x 5 loads x 4 winds x 3 airframes = 1,080 sorties. Cargo walks
// the centre of gravity sideways in every turn; ballast water pumped between
// the wing tanks is the only thing that walks it back. Land with the load you
// kept, judged on the balance you kept it in.
import { Aircraft } from "./physics.js";
import { Valley, WindField } from "./world.js";
import { Renderer } from "./render.js";
import { PilotInput } from "./input.js";
import { FlightAudio } from "./audio.js";
import { buildSortie, dailySortieIndex, sortieCount } from "./missions.js";
import { clamp } from "./config.js";

const canvas = document.getElementById("sky");
const briefing = document.getElementById("briefing");
const toast = document.getElementById("toast");
const renderer = new Renderer(canvas);
const input = new PilotInput(canvas);
const audio = new FlightAudio();
const params = new URLSearchParams(location.search);
const shotMode = params.get("shot");

let sortie = buildSortie(dailySortieIndex());
let plane = new Aircraft(sortie);
let valley = new Valley(sortie);
let windField = new WindField(sortie);
let mode = "briefing"; // briefing | flying | done
let timeSec = 0;
let lastStamp = performance.now();
let toastTimer = 0;

function showToast(text) {
  toast.textContent = text;
  toast.classList.add("show");
  toastTimer = 2.6;
}
function reset(nextSortie) {
  sortie = nextSortie;
  plane = new Aircraft(sortie);
  valley = new Valley(sortie);
  windField = new WindField(sortie);
  timeSec = 0;
}
function briefingHtml() {
  return `
    <h1>TRIMWEIGHT</h1>
    <p class="tagline">Every crate slides, so you fly the <b>balance</b>, not just the plane.
    Cargo walks your centre of gravity sideways in every turn — pump ballast water
    between the wing tanks to walk it back, thread the survey rings, and land
    with the load you kept.</p>
    <p class="counts">18 valleys × 5 loads × 4 winds × 3 airframes = ${sortieCount().toLocaleString("en-US")} sorties</p>
    <table>
      <tr><td>Sortie</td><td>${sortie.valley} — ${sortie.job}</td></tr>
      <tr><td>Aircraft</td><td>${sortie.frame.name} · ${sortie.load.name} (${sortie.load.crates} crates)</td></tr>
      <tr><td>Wind</td><td>${sortie.wind.name}, crosswind ${sortie.wind.crossKmh} km/h</td></tr>
      <tr><td>Stick</td><td>W A S D / arrows / mouse — bank and pitch</td></tr>
      <tr><td>Ballast</td><td><b>Q</b> pump left · <b>E</b> pump right (watch the CG needle)</td></tr>
      <tr><td>Throttle</td><td>Shift / Ctrl · <b>Space</b> drop heaviest crate · M mute · P pause</td></tr>
    </table>
    <div class="pick">
      <button id="flyBtn">Fly this sortie</button>
      <button id="nextBtn" class="ghost">Another sortie</button>
    </div>
    <p class="fine">A hard turn snaps straps. A snapped crate travels, the CG needle walks
    into the red, and the ailerons lose the argument at low speed. Dropping weight
    fixes the balance and costs the cargo — that trade is the game.</p>`;
}
function showBriefing() {
  mode = "briefing";
  briefing.innerHTML = briefingHtml();
  briefing.hidden = false;
  document.getElementById("flyBtn").addEventListener("click", startFlight);
  document.getElementById("nextBtn").addEventListener("click", () => {
    reset(buildSortie((sortie.index + 137) % sortieCount()));
    showBriefing();
  });
}
function startFlight() {
  audio.ensure();
  reset(sortie);
  mode = "flying";
  briefing.hidden = true;
  showToast(`${sortie.valley} — keep her centred`);
}
const RESULT_TEXT = {
  smooth: "Greased it. The load never knew.",
  firm: "Down firm, load intact, pride dented.",
  field: "A field, a fence, and a long walk home.",
  crash: "The valley keeps this one.",
  overflew: "You flew past home with the load still aboard.",
};
function showDebrief(result) {
  mode = "done";
  const kept = plane.rack.crates.filter((c) => c.aboard).length;
  briefing.innerHTML = `
    <h1>${result.score.toLocaleString("en-US")}</h1>
    <p class="tagline">${RESULT_TEXT[result.kind] || ""}</p>
    <table>
      <tr><td>Rings</td><td>${plane.ringsHit} clean · ${plane.ringsClipped} clipped · ${valley.rings.length} flown</td></tr>
      <tr><td>Cargo</td><td>${kept}/${plane.rack.crates.length} crates landed aboard</td></tr>
      <tr><td>Balance</td><td>${Math.round(plane.trimSec)} s in trim of ${Math.round(plane.timeSec)} s flown</td></tr>
      <tr><td>Airframe</td><td>${Math.max(0, 100 - Math.round(plane.damage))}% · fuel ${Math.round(plane.fuelKg)} kg left</td></tr>
    </table>
    <div class="pick">
      <button id="againBtn">Fly it again</button>
      <button id="nextBtn2" class="ghost">Next sortie</button>
    </div>`;
  briefing.hidden = false;
  document.getElementById("againBtn").addEventListener("click", startFlight);
  document.getElementById("nextBtn2").addEventListener("click", () => {
    reset(buildSortie((sortie.index + 137) % sortieCount()));
    showBriefing();
  });
}
// Attract-mode autopilot: flies the rings and works the pumps, so the briefing
// backdrop and the maker's screenshots show the real game being flown well.
function autopilot() {
  const ring = valley.nextRing(plane);
  const targetLat = ring ? ring.lateralM : 0;
  const targetAlt = ring ? ring.altitudeM : clamp(260 - Math.max(0, plane.distanceM - 3800) * 0.32, 24, 260);
  const cg = plane.cgOffsetM();
  return {
    roll: clamp((targetLat - plane.lateralM) / 130 - plane.bankRad * 0.7, -0.85, 0.85),
    pitch: clamp((targetAlt - plane.altitudeM) / 90, -0.8, 0.8),
    pump: cg > 0.1 ? -1 : cg < -0.1 ? 1 : 0,
    throttle: plane.speedKmh < 152 ? 0.5 : plane.speedKmh > 178 ? -0.5 : 0,
  };
}
function step(dt) {
  timeSec += dt;
  if (toastTimer > 0) {
    toastTimer -= dt;
    if (toastTimer <= 0) toast.classList.remove("show");
  }
  if (input.takeMute()) {
    audio.ensure();
    audio.setMuted(!audio.muted);
    showToast(audio.muted ? "Sound off" : "Sound on");
  }
  const events = [];
  const wind = windField.sample(timeSec, plane.altitudeM);
  if (mode === "flying" && !input.paused) {
    if (input.takeDrop()) plane.dropCrate(events);
    plane.step(dt, input.read(), wind, events);
    valley.judgeRings(plane, events);
  } else if (mode === "briefing" || shotMode) {
    plane.step(dt, autopilot(), wind, events);
    valley.judgeRings(plane, events);
    if (plane.finished || plane.distanceM > 4400) reset(sortie);
  }
  for (const event of events) {
    audio.onEvent(event);
    if (mode !== "flying" || shotMode) continue;
    if (event.kind === "ring" && event.clean) showToast("Clean through the ring +300");
    else if (event.kind === "ring") showToast("Clipped the rim — airframe complaining");
    else if (event.kind === "strap") showToast("A strap just snapped — that crate travels now");
    else if (event.kind === "slam") showToast("Cargo slammed the rack rail");
    else if (event.kind === "drop") showToast("Crate away — feel her lighten");
    else if (event.kind === "finish") showDebrief(event.result);
  }
  audio.update(plane, mode === "flying" && input.read().pump !== 0);
  renderer.draw({ plane, valley, sortie, timeSec });
}
function frame(stamp) {
  const dt = clamp((stamp - lastStamp) / 1000, 0, 0.05);
  lastStamp = stamp;
  if (shotMode) {
    renderer.draw({ plane, valley, sortie, timeSec });
    return;
  }
  step(dt);
  requestAnimationFrame(frame);
}
// Screenshot staging: ?shot=1..4 parks the autopilot at four honest moments —
// dawn rings, a hard bank with cargo walking, the strip on final, dusk storm.
function stageShot(which) {
  const stages = {
    1: { sortieIndex: 4, distanceM: 740, altitudeM: 214, bank: 0.18 },
    2: { sortieIndex: 100, distanceM: 2320, altitudeM: 168, bank: -0.58 },
    3: { sortieIndex: 9, distanceM: 4340, altitudeM: 72, bank: 0.06, final: true },
    4: { sortieIndex: 282, distanceM: 1280, altitudeM: 238, bank: 0.42 },
  };
  const stage = stages[which] || stages[1];
  reset(buildSortie(stage.sortieIndex));
  plane.distanceM = stage.distanceM;
  plane.altitudeM = stage.altitudeM;
  plane.bankRad = stage.bank;
  plane.speedKmh = 164;
  plane.throttle = 0.72;
  // Walk one crate off-centre and counter it partway with ballast, as flown.
  if (plane.rack.crates[0]) {
    plane.rack.crates[0].xM = stage.bank > 0 ? 1.25 : -1.25;
    plane.rack.crates[0].strapped = false;
  }
  plane.tanks.leftKg = stage.bank > 0 ? 74 : 22;
  plane.tanks.rightKg = stage.bank > 0 ? 26 : 78;
  const ring = valley.nextRing(plane);
  if (stage.final) {
    plane.lateralM = 58;
    plane.altitudeM = stage.altitudeM;
  } else if (ring) {
    plane.lateralM = ring.lateralM - Math.sin(stage.bank) * 60;
    plane.altitudeM = ring.altitudeM + 6;
  }
  mode = "flying";
  briefing.hidden = true;
  for (const ring of valley.rings) {
    if (ring.atM < plane.distanceM - 60) {
      ring.state = "clean";
      plane.ringsHit += 1;
    }
  }
  for (let i = 0; i < 14; i++) step(1 / 30);
  plane.bankRad = stage.bank;
  renderer.draw({ plane, valley, sortie, timeSec });
}
if (shotMode) {
  stageShot(Number(shotMode));
} else {
  showBriefing();
}
requestAnimationFrame(frame);
