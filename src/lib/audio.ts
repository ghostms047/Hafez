/** Small local sound generator — no audio files, no network. */

let context: AudioContext | null = null;

const getContext = (): AudioContext | null => {
  if (typeof window === 'undefined') return null;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!context) context = new Ctor();
  if (context.state === 'suspended') void context.resume();
  return context;
};

const tone = (frequency: number, start: number, duration: number, gainValue = 0.07): void => {
  const ctx = getContext();
  if (!ctx) return;
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  oscillator.type = 'sine';
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(0.0001, ctx.currentTime + start);
  gain.gain.exponentialRampToValueAtTime(gainValue, ctx.currentTime + start + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + duration);
  oscillator.connect(gain);
  gain.connect(ctx.destination);
  oscillator.start(ctx.currentTime + start);
  oscillator.stop(ctx.currentTime + start + duration + 0.02);
};

export const playChime = (kind: 'start' | 'end' | 'break' | 'reminder' = 'end'): void => {
  switch (kind) {
    case 'start':
      tone(523.25, 0, 0.18);
      tone(783.99, 0.16, 0.25);
      break;
    case 'break':
      tone(659.25, 0, 0.2);
      tone(523.25, 0.2, 0.3);
      break;
    case 'reminder':
      tone(880, 0, 0.12, 0.06);
      tone(880, 0.22, 0.12, 0.06);
      tone(880, 0.44, 0.18, 0.06);
      break;
    default:
      tone(783.99, 0, 0.18);
      tone(659.25, 0.18, 0.18);
      tone(523.25, 0.36, 0.4);
      break;
  }
};
