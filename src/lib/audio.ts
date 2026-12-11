type Ctx = AudioContext | null;
let ctx: Ctx = null;
let masterVolume = 0.7;
let enabled = true;

function ac(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
    } catch {
      return null;
    }
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

export function configureAudio(opts: { enabled: boolean; volume: number }) {
  enabled = opts.enabled;
  masterVolume = Math.max(0, Math.min(1, opts.volume));
}

interface ToneOpts {
  freq: number;
  to?: number;
  type?: OscillatorType;
  start: number;
  duration: number;
  gain?: number;
}

function tone(o: ToneOpts) {
  const c = ac();
  if (!c) return;
  const t0 = c.currentTime + o.start;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = o.type ?? 'sine';
  osc.frequency.setValueAtTime(o.freq, t0);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t0 + o.duration);
  const peak = (o.gain ?? 0.2) * masterVolume;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.duration);
  osc.connect(g);
  g.connect(c.destination);
  osc.start(t0);
  osc.stop(t0 + o.duration + 0.02);
}

export function playAdd() {
  if (!enabled) return;
  tone({ freq: 440, to: 880, type: 'sine', start: 0, duration: 0.16, gain: 0.18 });
  tone({ freq: 660, to: 1180, type: 'triangle', start: 0.06, duration: 0.14, gain: 0.1 });
}

export function playDelete() {
  if (!enabled) return;
  tone({ freq: 200, to: 70, type: 'sine', start: 0, duration: 0.22, gain: 0.24 });
  tone({ freq: 120, to: 50, type: 'triangle', start: 0.02, duration: 0.18, gain: 0.12 });
}

export function playCopy() {
  if (!enabled) return;
  tone({ freq: 880, type: 'triangle', start: 0, duration: 0.1, gain: 0.14 });
  tone({ freq: 1320, type: 'triangle', start: 0.09, duration: 0.16, gain: 0.12 });
}

export function playRestore() {
  if (!enabled) return;
  [523.25, 659.25, 783.99].forEach((f, i) => {
    tone({ freq: f, type: 'sine', start: i * 0.07, duration: 0.22, gain: 0.11 });
  });
}

export function playError() {
  if (!enabled) return;
  tone({ freq: 320, to: 220, type: 'square', start: 0, duration: 0.12, gain: 0.07 });
}
