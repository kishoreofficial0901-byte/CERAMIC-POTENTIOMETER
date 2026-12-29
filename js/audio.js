/**
 * Lightweight procedural Web Audio synthesizer for kiln, crack, spotlight,
 * and race outcome sound effects. Initializes cleanly on first user gesture.
 */
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = false;
    this.lastCrackTime = 0;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    this.ctx = new AudioCtx();
    this.enabled = true;
  }

  _tone(freq, duration, type = "sine", gainVal = 0.08, endFreq = null) {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  playCrackHit() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    if (now - this.lastCrackTime < 0.35) return;
    this.lastCrackTime = now;
    this._tone(160, 0.14, "sawtooth", 0.06, 65);
  }

  playSpotlightCue() {
    this._tone(660, 0.08, "triangle", 0.025, 880);
  }

  playVictory() {
    this._tone(523.25, 0.18, "triangle", 0.08);
    setTimeout(() => this._tone(659.25, 0.18, "triangle", 0.08), 110);
    setTimeout(() => this._tone(783.99, 0.32, "triangle", 0.09), 220);
  }

  playFailure() {
    this._tone(280, 0.22, "sawtooth", 0.07, 180);
    setTimeout(() => this._tone(175, 0.38, "sawtooth", 0.08, 95), 180);
  }
}
