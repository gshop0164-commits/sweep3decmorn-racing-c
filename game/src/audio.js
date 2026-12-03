// audio.js — all sound is synthesised with WebAudio: a two-oscillator
// engine hum that follows speed, and short blips for pickups, boosts,
// countdown beeps and the finish fanfare. No audio files, no network.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.engineOsc = null;
    this.engineGain = null;
    this.muted = false;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.engineOsc = this.ctx.createOscillator();
      const sub = this.ctx.createOscillator();
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      this.engineOsc.type = 'sawtooth';
      sub.type = 'square';
      const subGain = this.ctx.createGain();
      subGain.gain.value = 0.4;
      this.engineOsc.connect(this.engineGain);
      sub.connect(subGain);
      subGain.connect(this.engineGain);
      this.engineGain.connect(this.ctx.destination);
      this.engineOsc.frequency.value = 60;
      sub.frequency.value = 30;
      this.engineOsc.start();
      sub.start();
      this.subOsc = sub;
    } catch {
      this.ctx = null;
    }
  }

  setEngine(running, speedNorm) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    this.engineGain.gain.setTargetAtTime(running ? 0.05 + speedNorm * 0.05 : 0, t, 0.1);
    this.engineOsc.frequency.setTargetAtTime(55 + speedNorm * 140, t, 0.08);
    this.subOsc.frequency.setTargetAtTime(28 + speedNorm * 70, t, 0.08);
  }

  blip(freq, dur, type, vol, slideTo) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type || 'square';
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    gain.gain.setValueAtTime(vol || 0.12, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + dur);
  }

  pickup() { this.blip(660, 0.12, 'sine', 0.14, 990); }
  boost() { this.blip(220, 0.5, 'sawtooth', 0.1, 880); }
  oil() { this.blip(300, 0.2, 'sine', 0.12, 120); }
  shield() { this.blip(520, 0.25, 'triangle', 0.14, 780); }
  count(final) {
    if (final) { this.blip(880, 0.45, 'square', 0.16); }
    else this.blip(440, 0.18, 'square', 0.14);
  }
  finish() {
    [523, 659, 784, 1047].forEach((f, i) => {
      setTimeout(() => this.blip(f, 0.3, 'triangle', 0.15), i * 130);
    });
  }
}
