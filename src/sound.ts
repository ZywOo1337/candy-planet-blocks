const MUTE_KEY = 'block-detective-sound-muted-v2';
let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined' || isSoundMuted()) return null;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) audioCtx = new Ctor();
  if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => undefined);
  return audioCtx;
}

export function isSoundMuted(): boolean {
  try {
    return window.localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setSoundMuted(muted: boolean) {
  try {
    window.localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
  } catch {
    // Ignore.
  }
}

function tone(freq: number, dur: number, type: OscillatorType = 'sine', gain = 0.075, delay = 0, slideTo?: number) {
  try {
    const ctx = getCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.linearRampToValueAtTime(gain, now + 0.015);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  } catch {
    // Some browsers expose Web Audio but cannot play it in the current context.
  }
}

export const sound = {
  tap() { tone(540, 0.07, 'triangle', 0.06, 0, 680); },
  move() { tone(340, 0.075, 'triangle', 0.055, 0, 420); },
  jump() { tone(360, 0.14, 'triangle', 0.07, 0, 720); },
  turn() { tone(440, 0.06, 'sine', 0.045, 0, 500); },
  light() { tone(660, 0.13, 'sine', 0.08, 0); tone(920, 0.17, 'sine', 0.06, 0.05); },
  star() { tone(740, 0.1, 'sine', 0.08, 0); tone(988, 0.12, 'sine', 0.08, 0.06); tone(1318, 0.17, 'sine', 0.07, 0.12); },
  key() { tone(880, 0.09, 'triangle', 0.08, 0); tone(1174, 0.11, 'triangle', 0.08, 0.06); tone(1568, 0.16, 'sine', 0.07, 0.12); },
  portal() { tone(420, 0.22, 'sine', 0.08, 0, 1180); tone(640, 0.22, 'triangle', 0.06, 0.06, 1480); },
  bump() { tone(210, 0.18, 'sawtooth', 0.06, 0, 105); },
  magic() { tone(587, 0.1, 'sine', 0.07, 0); tone(784, 0.11, 'sine', 0.07, 0.07); tone(1046, 0.16, 'sine', 0.07, 0.14); },
  win() {
    tone(523.25, 0.12, 'triangle', 0.09, 0);
    tone(659.25, 0.12, 'triangle', 0.09, 0.09);
    tone(783.99, 0.14, 'triangle', 0.09, 0.18);
    tone(1046.5, 0.34, 'triangle', 0.11, 0.27);
  },
};
