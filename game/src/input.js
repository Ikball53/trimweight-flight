// Keyboard + mouse: stick on arrows/WASD or pointer, Q/E pump ballast,
// Shift/Ctrl throttle, Space drops the heaviest crate, M mutes, P pauses.
export class PilotInput {
  constructor(canvas) {
    this.keys = new Set();
    this.pointer = null;
    this.paused = false;
    this.muteToggled = false;
    this.dropQueued = false;
    window.addEventListener("keydown", (e) => {
      const key = e.key.toLowerCase();
      if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) e.preventDefault();
      if (key === " " && !e.repeat) this.dropQueued = true;
      if (key === "m" && !e.repeat) this.muteToggled = true;
      if (key === "p" && !e.repeat) this.paused = !this.paused;
      this.keys.add(key);
    });
    window.addEventListener("keyup", (e) => this.keys.delete(e.key.toLowerCase()));
    canvas.addEventListener("pointermove", (e) => {
      const rect = canvas.getBoundingClientRect();
      this.pointer = {
        x: ((e.clientX - rect.left) / rect.width) * 2 - 1,
        y: ((e.clientY - rect.top) / rect.height) * 2 - 1,
      };
    });
    canvas.addEventListener("pointerleave", () => { this.pointer = null; });
    canvas.addEventListener("pointerdown", () => { this.dropQueued = true; });
  }
  read() {
    const k = this.keys;
    let roll = (k.has("d") || k.has("arrowright") ? 1 : 0) - (k.has("a") || k.has("arrowleft") ? 1 : 0);
    let pitch = (k.has("w") || k.has("arrowup") ? 1 : 0) - (k.has("s") || k.has("arrowdown") ? 1 : 0);
    if (this.pointer && roll === 0 && pitch === 0) {
      roll = Math.max(-1, Math.min(1, this.pointer.x * 1.4));
      pitch = Math.max(-1, Math.min(1, -this.pointer.y * 1.2));
    }
    const pump = (k.has("e") ? 1 : 0) - (k.has("q") ? 1 : 0);
    const throttle = (k.has("shift") ? 1 : 0) - (k.has("control") ? 1 : 0);
    return { roll, pitch, pump, throttle };
  }
  takeDrop() {
    const was = this.dropQueued;
    this.dropQueued = false;
    return was;
  }
  takeMute() {
    const was = this.muteToggled;
    this.muteToggled = false;
    return was;
  }
}
