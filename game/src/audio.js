// Procedural sound: engine hum tied to throttle, wind, pump, straps, rings.
// No audio files; every voice is an oscillator or filtered noise made on the spot.
export class FlightAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engine = null;
    this.windGain = null;
  }
  ensure() {
    if (this.ctx || typeof AudioContext === "undefined") return;
    this.ctx = new AudioContext();
    const ctx = this.ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.5;
    this.master.connect(ctx.destination);
    // Engine: two detuned saws through a lowpass, pitch follows throttle.
    this.engineOsc = ctx.createOscillator();
    this.engineOsc.type = "sawtooth";
    this.engineOsc2 = ctx.createOscillator();
    this.engineOsc2.type = "square";
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = "lowpass";
    engineFilter.frequency.value = 420;
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0.0;
    this.engineOsc.connect(engineFilter);
    this.engineOsc2.connect(engineFilter);
    engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.master);
    this.engineOsc.start();
    this.engineOsc2.start();
    // Wind: looping noise buffer, loudness follows airspeed.
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = "bandpass";
    windFilter.frequency.value = 900;
    windFilter.Q.value = 0.6;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0;
    noise.connect(windFilter);
    windFilter.connect(this.windGain);
    this.windGain.connect(this.master);
    noise.start();
  }
  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.5;
  }
  update(plane, pumping) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const rpm = 52 + plane.throttle * 88;
    this.engineOsc.frequency.setTargetAtTime(rpm, t, 0.08);
    this.engineOsc2.frequency.setTargetAtTime(rpm * 1.5 + 3, t, 0.08);
    this.engineGain.gain.setTargetAtTime(plane.finished ? 0.015 : 0.05 + plane.throttle * 0.05, t, 0.1);
    this.windGain.gain.setTargetAtTime(Math.min(0.16, plane.speedKmh / 1600), t, 0.15);
    if (pumping && Math.random() < 0.12) this.blip(190, 0.05, "sine", 0.03);
  }
  blip(freq, dur = 0.18, type = "sine", gain = 0.12, slideTo = null) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start();
    osc.stop(ctx.currentTime + dur + 0.02);
  }
  onEvent(event) {
    if (!this.ctx) return;
    if (event.kind === "ring" && event.clean) { this.blip(880, 0.22, "sine", 0.14); this.blip(1318, 0.3, "sine", 0.1); }
    else if (event.kind === "ring") this.blip(220, 0.25, "square", 0.08, 140);
    else if (event.kind === "strap") this.blip(1500, 0.08, "square", 0.07, 700);
    else if (event.kind === "slam") this.blip(96, 0.28, "sine", 0.2, 55);
    else if (event.kind === "drop") this.blip(620, 0.4, "sine", 0.09, 240);
    else if (event.kind === "finish") {
      const good = event.result.kind === "smooth" || event.result.kind === "firm";
      this.blip(good ? 523 : 160, 0.5, "triangle", 0.14, good ? 784 : 80);
    }
  }
}
