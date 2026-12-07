// audio.js — every sound is synthesized with WebAudio: no audio files, no
// network, nothing to load. A kick is a short filtered thump, the whistle is
// two square-wave blasts, and the crowd is filtered noise that swells.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  // Must be called from a user gesture at least once; browsers block audio
  // before that. Safe to call repeatedly — it builds the context once.
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
    } catch (err) {
      this.ctx = null;
    }
  }

  _tone(freq, dur, type, gain, when = 0) {
    if (!this.ctx || !this.enabled) return;
    const t0 = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  _noise(dur, gain, filterFreq, when = 0) {
    if (!this.ctx || !this.enabled) return;
    const t0 = this.ctx.currentTime + when;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.8;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.15);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.ctx.destination);
    src.start(t0);
    src.stop(t0 + dur + 0.05);
  }

  // A boot meeting the ball: low thump, louder for a shot.
  kick(power = 0.5) {
    this._tone(150 + power * 60, 0.12, 'sine', 0.25 + power * 0.35);
    this._noise(0.08, 0.08 + power * 0.1, 900);
  }

  // A soft bounce when the ball kisses the turf after a rising shot.
  bounce() {
    this._tone(220, 0.06, 'sine', 0.08);
  }

  // Referee's whistle: one blast, or three for full time.
  whistle(blasts = 1) {
    for (let i = 0; i < blasts; i++) {
      this._tone(2350, 0.28, 'square', 0.06, i * 0.38);
      this._tone(2420, 0.28, 'square', 0.04, i * 0.38);
    }
  }

  // The crowd erupts: a swell of noise with a happy little triad over it.
  cheer() {
    this._noise(1.6, 0.22, 1100);
    this._tone(523, 0.5, 'triangle', 0.05, 0.05);
    this._tone(659, 0.5, 'triangle', 0.05, 0.12);
    this._tone(784, 0.7, 'triangle', 0.06, 0.2);
  }

  click() {
    this._tone(880, 0.05, 'triangle', 0.06);
  }
}
