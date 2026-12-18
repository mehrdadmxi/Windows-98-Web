export type SoundEvent =
  | 'startup'
  | 'shutdown'
  | 'error'
  | 'warning'
  | 'info'
  | 'asterisk'
  | 'menu'
  | 'open'
  | 'close'
  | 'click'
  | 'recycle'
  | 'mine-click'
  | 'mine-flag'
  | 'mine-boom'
  | 'mine-win'
  | 'card-flip'
  | 'card-win'
  | 'pinball-flip'
  | 'pinball-bumper'
  | 'pinball-launch'
  | 'pinball-drain';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private muted = false;
  private volume = 0.65;
  private scheme: 'windows-standard' | 'silent' | 'retro-beeps' = 'windows-standard';

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public configure(opts: {
    enabled?: boolean;
    muted?: boolean;
    volume?: number;
    scheme?: 'windows-standard' | 'silent' | 'retro-beeps';
  }) {
    if (opts.enabled !== undefined) this.enabled = opts.enabled;
    if (opts.muted !== undefined) this.muted = opts.muted;
    if (opts.volume !== undefined) this.volume = Math.max(0, Math.min(1, opts.volume));
    if (opts.scheme !== undefined) this.scheme = opts.scheme;
  }

  public play(event: SoundEvent) {
    if (!this.enabled || this.muted || this.scheme === 'silent' || this.volume <= 0.001) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(this.volume * 0.25, now);
    masterGain.connect(ctx.destination);

    const tone = (
      freq: number,
      start: number,
      duration: number,
      type: OscillatorType = 'sine',
      gainVal = 0.5,
      slideTo?: number
    ) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = this.scheme === 'retro-beeps' ? 'square' : type;
      osc.frequency.setValueAtTime(freq, now + start);
      if (slideTo !== undefined) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + start + duration);
      }
      g.gain.setValueAtTime(0.0001, now + start);
      g.gain.linearRampToValueAtTime(gainVal, now + start + Math.min(0.02, duration * 0.2));
      g.gain.exponentialRampToValueAtTime(0.0001, now + start + duration);
      osc.connect(g);
      g.connect(masterGain);
      osc.start(now + start);
      osc.stop(now + start + duration + 0.02);
    };

    switch (event) {
      case 'startup': {
        // Original nostalgic ascending warm chord chime (original composition)
        const notes = [261.63, 329.63, 392.0, 523.25, 659.25];
        notes.forEach((f, i) => {
          tone(f, i * 0.14, 1.45 - i * 0.1, 'triangle', 0.28);
          tone(f * 2, i * 0.14 + 0.02, 0.9, 'sine', 0.09);
        });
        tone(196.0, 0.1, 1.8, 'sine', 0.2);
        tone(523.25, 0.72, 1.5, 'sine', 0.22);
        tone(783.99, 0.8, 1.4, 'triangle', 0.16);
        break;
      }
      case 'shutdown': {
        const notes = [659.25, 587.33, 493.88, 392.0, 329.63];
        notes.forEach((f, i) => {
          tone(f, i * 0.18, 0.85, 'triangle', 0.24);
        });
        tone(196.0, 0.54, 1.2, 'sine', 0.22);
        break;
      }
      case 'error':
        tone(330, 0, 0.18, 'sawtooth', 0.28, 280);
        tone(240, 0.08, 0.3, 'triangle', 0.35, 190);
        break;
      case 'warning':
        tone(523.25, 0, 0.12, 'triangle', 0.3);
        tone(392.0, 0.11, 0.22, 'triangle', 0.32);
        break;
      case 'info':
      case 'asterisk':
        tone(587.33, 0, 0.18, 'sine', 0.3);
        tone(880, 0.06, 0.24, 'triangle', 0.22);
        break;
      case 'menu':
        tone(680, 0, 0.035, 'triangle', 0.15, 920);
        break;
      case 'open':
        tone(440, 0, 0.055, 'sine', 0.12, 620);
        break;
      case 'close':
        tone(480, 0, 0.05, 'sine', 0.1, 310);
        break;
      case 'click':
        tone(900, 0, 0.02, 'triangle', 0.12, 500);
        break;
      case 'recycle':
        tone(520, 0, 0.06, 'sawtooth', 0.12, 220);
        tone(310, 0.05, 0.08, 'triangle', 0.14, 160);
        break;
      case 'mine-click':
        tone(760, 0, 0.025, 'square', 0.08, 520);
        break;
      case 'mine-flag':
        tone(660, 0, 0.05, 'triangle', 0.16, 880);
        break;
      case 'mine-boom':
        tone(140, 0, 0.45, 'sawtooth', 0.45, 35);
        tone(90, 0.04, 0.5, 'square', 0.3, 28);
        break;
      case 'mine-win':
      case 'card-win':
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
          tone(f, i * 0.09, 0.25, 'triangle', 0.26);
        });
        break;
      case 'card-flip':
        tone(420, 0, 0.04, 'triangle', 0.12, 680);
        break;
      case 'pinball-flip':
        tone(220, 0, 0.05, 'triangle', 0.22, 420);
        break;
      case 'pinball-bumper':
        tone(560 + Math.random() * 260, 0, 0.09, 'square', 0.16, 880);
        break;
      case 'pinball-launch':
        tone(180, 0, 0.2, 'sawtooth', 0.2, 620);
        break;
      case 'pinball-drain':
        tone(320, 0, 0.35, 'sawtooth', 0.25, 85);
        break;
    }
  }

  public getAudioContext(): AudioContext | null {
    return this.ensureContext();
  }
}

export const soundEngine = new SoundEngine();
