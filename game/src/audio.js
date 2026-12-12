// audio.js — every sound is synthesized with WebAudio; no audio files.
// A soft pentatonic chime set for pickups, a wooden knock for hedges,
// and a slow firefly pad underneath while you walk.

export class LanternAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.padNodes = null;
  }

  /** Create the context on the first user gesture (browser autoplay rules). */
  wake() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    this.startPad();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  /** One enveloped oscillator note. */
  tone(freq, { type = 'sine', dur = 0.25, gain = 0.2, delay = 0, slideTo = null } = {}) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    env.gain.setValueAtTime(0, t0);
    env.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(env).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  /** Filtered noise burst — footsteps on gravel, hedge rustles. */
  noise({ dur = 0.08, gain = 0.08, freq = 900, delay = 0 } = {}) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = 0.9;
    const env = this.ctx.createGain();
    env.gain.value = gain;
    src.connect(filter).connect(env).connect(this.master);
    src.start(t0);
  }

  step() { this.noise({ dur: 0.05, gain: 0.035, freq: 620 + Math.random() * 240 }); }
  bump() { this.tone(96, { type: 'triangle', dur: 0.12, gain: 0.16 }); this.noise({ dur: 0.09, gain: 0.06, freq: 420 }); }
  star() { this.tone(1318, { dur: 0.32, gain: 0.14 }); this.tone(1975, { dur: 0.4, gain: 0.08, delay: 0.05 }); }
  oil() { this.tone(523, { type: 'triangle', dur: 0.2, gain: 0.14, slideTo: 784 }); }
  key() {
    [880, 1174, 1568].forEach((f, i) => this.tone(f, { type: 'triangle', dur: 0.35, gain: 0.16, delay: i * 0.09 }));
  }
  unlock() {
    this.tone(392, { type: 'triangle', dur: 0.5, gain: 0.18 });
    this.tone(587, { type: 'triangle', dur: 0.6, gain: 0.18, delay: 0.14 });
    this.noise({ dur: 0.35, gain: 0.05, freq: 300, delay: 0.1 });
  }
  sting() { this.tone(220, { type: 'sawtooth', dur: 0.35, gain: 0.1, slideTo: 110 }); }
  hint() { this.tone(1046, { dur: 0.5, gain: 0.1 }); this.tone(1046, { dur: 0.5, gain: 0.07, delay: 0.22 }); }
  win() {
    [523, 659, 784, 1046, 1318].forEach((f, i) =>
      this.tone(f, { type: 'triangle', dur: 0.55, gain: 0.18, delay: i * 0.13 }));
  }
  lose() { [392, 330, 262].forEach((f, i) => this.tone(f, { type: 'triangle', dur: 0.5, gain: 0.15, delay: i * 0.2 })); }

  /** A barely-there two-note pad that breathes under the whole run. */
  startPad() {
    if (!this.ctx || this.padNodes) return;
    const gain = this.ctx.createGain();
    gain.gain.value = 0.028;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 520;
    const oscs = [196, 294].map((f) => {
      const o = this.ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.value = f;
      o.connect(filter);
      o.start();
      return o;
    });
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.value = 0.07;
    lfoGain.gain.value = 0.012;
    lfo.connect(lfoGain).connect(gain.gain);
    lfo.start();
    filter.connect(gain).connect(this.master);
    this.padNodes = { oscs, gain, lfo };
  }
}
