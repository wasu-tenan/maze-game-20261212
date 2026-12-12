// Old Mother Glow hums: every sound is a few WebAudio oscillators, made on
// the spot. No audio files, no network — just a lantern, a bell, and stone.

export class LanternAudio {
  constructor() {
    this.context = null;
    this.muted = false;
  }

  wake() {
    if (this.context) {
      if (this.context.state === "suspended") this.context.resume();
      return;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    this.context = new AudioCtor();
    this.master = this.context.createGain();
    this.master.gain.value = 0.16;
    this.master.connect(this.context.destination);
  }

  tone(frequency, seconds, type, volume, slideTo) {
    if (!this.context || this.muted) return;
    const now = this.context.currentTime;
    const osc = this.context.createOscillator();
    const gain = this.context.createGain();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(frequency, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + seconds);
    gain.gain.setValueAtTime(volume || 0.5, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + seconds + 0.02);
  }

  step() { this.tone(140 + Math.random() * 40, 0.06, "triangle", 0.10); }
  shard() { this.tone(880, 0.16, "sine", 0.35, 1320); this.tone(1760, 0.22, "sine", 0.14); }
  key() { this.tone(659, 0.12, "triangle", 0.4); setTimeout(() => this.tone(988, 0.2, "triangle", 0.4), 90); }
  door() { this.tone(98, 0.5, "sawtooth", 0.16, 65); this.tone(196, 0.4, "triangle", 0.2, 147); }
  snare() { this.tone(220, 0.25, "square", 0.18, 110); }
  hurt() { this.tone(330, 0.35, "sawtooth", 0.3, 82); }
  flare() { this.tone(523, 0.4, "sine", 0.3, 1046); }
  chalk() { this.tone(1200, 0.05, "triangle", 0.12, 900); }
  locked() { this.tone(185, 0.18, "square", 0.16); setTimeout(() => this.tone(185, 0.18, "square", 0.16), 160); }
  gate() {
    [523, 659, 784, 1046].forEach((note, i) => {
      setTimeout(() => this.tone(note, 0.55, "sine", 0.34), i * 130);
    });
  }
  bell() { this.tone(392, 1.1, "sine", 0.3); this.tone(587, 0.9, "sine", 0.12); }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }
}
