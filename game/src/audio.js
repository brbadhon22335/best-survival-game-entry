// Ember Isle — sound, synthesized with the Web Audio API. No audio files, no network:
// short blips and thuds built from oscillators, created lazily on the first user gesture.
export function createAudio() {
  const audio = {
    ctx: null,
    enabled: true,
    ensure() {
      if (!this.ctx) {
        try {
          this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        } catch {
          this.ctx = null;
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
      return this.ctx;
    },
    tone(freq, dur, type, vol, slideTo) {
      const ctx = this.ensure();
      if (!ctx || !this.enabled) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
      gain.gain.setValueAtTime(vol, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + dur + 0.02);
    },
    noise(dur, vol) {
      const ctx = this.ensure();
      if (!ctx || !this.enabled) return;
      const len = Math.floor(ctx.sampleRate * dur);
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vol, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      src.connect(gain);
      gain.connect(ctx.destination);
      src.start();
    },
    play(name) {
      switch (name) {
        case 'chop':
          this.noise(0.09, 0.25);
          this.tone(140, 0.1, 'triangle', 0.18, 70);
          break;
        case 'pick':
          this.tone(660, 0.08, 'sine', 0.16, 880);
          break;
        case 'swing':
          this.noise(0.07, 0.08);
          break;
        case 'hit':
          this.noise(0.12, 0.3);
          this.tone(220, 0.12, 'square', 0.12, 90);
          break;
        case 'hurt':
          this.tone(180, 0.25, 'sawtooth', 0.2, 60);
          break;
        case 'craft':
          this.tone(523, 0.09, 'sine', 0.16);
          setTimeout(() => this.tone(784, 0.12, 'sine', 0.16), 90);
          break;
        case 'cook':
          this.tone(392, 0.1, 'sine', 0.15, 523);
          break;
        case 'eat':
          this.tone(440, 0.07, 'sine', 0.14);
          setTimeout(() => this.tone(554, 0.09, 'sine', 0.14), 80);
          break;
        case 'wolves':
          this.tone(98, 0.7, 'sawtooth', 0.12, 65);
          break;
        case 'gameover':
          this.tone(330, 0.4, 'triangle', 0.18, 110);
          setTimeout(() => this.tone(220, 0.6, 'triangle', 0.18, 82), 350);
          break;
        case 'dawn':
          this.tone(523, 0.15, 'sine', 0.14);
          setTimeout(() => this.tone(659, 0.2, 'sine', 0.14), 140);
          break;
        default:
          break;
      }
    },
  };
  return audio;
}
