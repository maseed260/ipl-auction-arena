'use client';

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  freq: number,
  duration: number,
  type: OscillatorType = 'sine',
  volume = 0.14,
  delay = 0,
  endFreq?: number
) {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
  }
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(volume, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

/** Crisp upward chime when a bid is placed. */
export function playBidSound() {
  playTone(520, 0.09, 'triangle', 0.13, 0, 740);
  playTone(780, 0.11, 'sine', 0.08, 0.04, 880);
}

/** Subtle countdown tick in the final 3 seconds. */
export function playTickSound(isFinalSecond = false) {
  playTone(isFinalSecond ? 1100 : 820, 0.06, 'square', isFinalSecond ? 0.09 : 0.05);
}

/** Double gavel slam + celebratory chord on SOLD! */
export function playSoldSound() {
  // Double wood-like gavel thud
  playTone(170, 0.11, 'triangle', 0.24, 0, 62);
  playTone(150, 0.14, 'triangle', 0.22, 0.14, 55);
  // Short bright chime
  playTone(523.25, 0.18, 'sine', 0.11, 0.22);
  playTone(659.25, 0.22, 'sine', 0.11, 0.30);
  playTone(783.99, 0.28, 'sine', 0.12, 0.38);
}

/** Electric rising chime for RTM steal. */
export function playRtmSound() {
  playTone(440, 0.12, 'triangle', 0.14, 0, 880);
  playTone(659.25, 0.14, 'triangle', 0.14, 0.09, 987.77);
  playTone(880, 0.26, 'sine', 0.15, 0.18, 1174.66);
}

/** Soft low tone on UNSOLD. */
export function playUnsoldSound() {
  playTone(260, 0.18, 'sine', 0.11, 0, 175);
}

/** Soft muted click on PASS / SKIP. */
export function playPassSound() {
  playTone(300, 0.07, 'sine', 0.07, 0, 220);
}

/** Victory fanfare when Final Reveal unlocks. */
export function playFanfareSound() {
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((n, idx) => {
    playTone(n, idx === notes.length - 1 ? 0.5 : 0.18, 'triangle', 0.12, idx * 0.11);
  });
}
