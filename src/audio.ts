export type SoundKind = 'fill' | 'cross' | 'erase' | 'mistake' | 'win';

/**
 * Tiny WebAudio synth (no audio files). Muted whenever the tab is hidden or an ad
 * is playing — a Yandex moderation requirement — and when the player turns sound off.
 */
export class Sound {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private hidden = typeof document !== 'undefined' && document.hidden;
  private adPaused = false;

  constructor(private enabled: boolean) {}

  get isEnabled(): boolean {
    return this.enabled;
  }

  /** True when a sound played now would actually be heard. */
  get audible(): boolean {
    return this.enabled && !this.hidden && !this.adPaused;
  }

  /** Browsers only allow audio after a user gesture. Call from a pointer handler. */
  unlock(): void {
    if (this.ctx) return;
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    this.ctx = new Ctx();
    this.master = this.ctx.createGain();
    this.master.connect(this.ctx.destination);
    this.apply();
  }

  setEnabled(v: boolean): void {
    this.enabled = v;
    this.apply();
  }
  setHidden(v: boolean): void {
    this.hidden = v;
    this.apply();
  }
  setAdPaused(v: boolean): void {
    this.adPaused = v;
    this.apply();
  }

  private apply(): void {
    if (!this.ctx || !this.master) return;
    this.master.gain.value = this.audible ? 0.25 : 0;
    if (this.audible) void this.ctx.resume();
    else void this.ctx.suspend();
  }

  play(kind: SoundKind): void {
    if (!this.audible || !this.ctx || !this.master) return;
    const notes: Record<SoundKind, [number, number][]> = {
      fill: [[520, 0.06]],
      cross: [[330, 0.05]],
      erase: [[260, 0.04]],
      mistake: [[180, 0.12]],
      win: [
        [523, 0.12],
        [659, 0.12],
        [784, 0.2],
      ],
    };
    let t = this.ctx.currentTime;
    for (const [freq, dur] of notes[kind]) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = kind === 'mistake' ? 'square' : 'sine';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(1, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(g).connect(this.master);
      osc.start(t);
      osc.stop(t + dur + 0.02);
      t += dur * 0.9;
    }
  }
}
