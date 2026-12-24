/** Dźwięki syntetyzowane w locie: zero plików, zero pobierania. */
export class GameAudio {
  constructor(muted) {
    this.muted = muted;
    this.ctx = null;
    const unlock = () => this.unlock();
    for (const type of ['pointerup', 'keydown', 'touchend']) addEventListener(type, unlock, { passive: true });
  }

  unlock() {
    if (!this.ctx) {
      const Ctx = window.AudioContext ?? window.webkitAudioContext;
      if (!Ctx) return;
      this.ctx = new Ctx();
      this.out = this.ctx.createGain();
      this.out.gain.value = this.muted ? 0 : 0.5;
      const limiter = this.ctx.createDynamicsCompressor();
      this.out.connect(limiter).connect(this.ctx.destination);
      const len = this.ctx.sampleRate;
      this.noiseBuffer = this.ctx.createBuffer(1, len, len);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.out) this.out.gain.setTargetAtTime(muted ? 0 : 0.5, this.ctx.currentTime, 0.02);
  }

  get ready() { return this.ctx?.state === 'running' && !this.muted; }

  /** Ton z opcjonalnym zjazdem częstotliwości. pan: -1 lewo, 1 prawo. */
  tone({ freq, to = freq, dur = 0.15, type = 'sine', gain = 0.3, delay = 0, attack = 0.004, pan = 0 }) {
    if (!this.ready) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    osc.connect(this.envelope(t, dur, gain, attack, pan));
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  noise({ dur = 0.1, freq = 1200, q = 0.8, gain = 0.2, type = 'bandpass', delay = 0, attack = 0.002, pan = 0 }) {
    if (!this.ready) return;
    const t = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    filter.Q.value = q;
    src.connect(filter).connect(this.envelope(t, dur, gain, attack, pan));
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.05);
  }

  envelope(t, dur, gain, attack, pan) {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    if (this.ctx.createStereoPanner) {
      const p = this.ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, pan)) * 0.6;
      g.connect(p).connect(this.out);
    } else {
      g.connect(this.out);
    }
    return g;
  }

  /** Dzwonek: podstawowy instrument na święta. */
  bell(freq, delay = 0, gain = 0.16, dur = 0.7) {
    for (const [mul, vol] of [[1, 1], [2.76, 0.35], [5.4, 0.12]]) this.tone({ freq: freq * mul, dur: dur / Math.sqrt(mul), gain: gain * vol, delay });
  }

  ui() { this.tone({ freq: 660, to: 880, dur: 0.07, type: 'triangle', gain: 0.1 }); }
  tick(last) { this.bell(last ? 1046 : 698, 0, 0.18, last ? 0.8 : 0.35); }
}

/** Cisza o tym samym interfejsie, np. dla pokazu w menu. */
export const silentAudio = { tone() {}, noise() {}, bell() {}, ui() {}, tick() {} };
