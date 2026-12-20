// Synthesised sound: piston engine, slipstream wind, ring chimes, ski scrape.
// Everything is generated with WebAudio — the game ships no audio files.
export class PostAudio {
  constructor() { this.ctx = null; this.muted = false; }
  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain(); this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    // Engine: two detuned saws through a lowpass, pitch follows throttle.
    this.engineGain = this.ctx.createGain(); this.engineGain.gain.value = 0;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 620;
    this.oscA = this.ctx.createOscillator(); this.oscA.type = 'sawtooth';
    this.oscB = this.ctx.createOscillator(); this.oscB.type = 'square';
    this.oscA.connect(filter); this.oscB.connect(filter);
    filter.connect(this.engineGain); this.engineGain.connect(this.master);
    this.oscA.start(); this.oscB.start();
    // Wind: looped noise buffer through a bandpass, gain follows airspeed.
    const len = this.ctx.sampleRate * 2;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.04 * w) / 1.04; data[i] = last * 3.2; }
    const noise = this.ctx.createBufferSource(); noise.buffer = buf; noise.loop = true;
    const band = this.ctx.createBiquadFilter(); band.type = 'bandpass'; band.frequency.value = 900;
    this.windGain = this.ctx.createGain(); this.windGain.gain.value = 0;
    noise.connect(band); band.connect(this.windGain); this.windGain.connect(this.master);
    noise.start();
  }
  update(plane) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const rpm = 52 + plane.throttle * 88 + (plane.boost ? 26 : 0);
    this.oscA.frequency.setTargetAtTime(rpm, t, 0.08);
    this.oscB.frequency.setTargetAtTime(rpm * 0.5 + 2, t, 0.08);
    this.engineGain.gain.setTargetAtTime(this.muted ? 0 : 0.028 + plane.throttle * 0.075, t, 0.1);
    this.windGain.gain.setTargetAtTime(this.muted ? 0 : Math.min(0.16, plane.speed / 720), t, 0.15);
  }
  tone(freq, dur, type = 'sine', gain = 0.16, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator(), g = this.ctx.createGain();
    osc.type = type; osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g); g.connect(this.master); osc.start(t); osc.stop(t + dur);
  }
  chime(centred) { // a little two-note post horn when a ring is threaded
    this.tone(centred ? 1046 : 784, 0.5, 'sine', 0.18);
    this.tone(centred ? 1568 : 1046, 0.7, 'sine', 0.13, 0.11);
  }
  thud() { this.tone(72, 0.42, 'triangle', 0.3); this.tone(48, 0.6, 'sine', 0.26, 0.04); }
  fanfare() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.65, 'triangle', 0.16, i * 0.14)); }
  toggleMute() { this.muted = !this.muted; return this.muted; }
}
