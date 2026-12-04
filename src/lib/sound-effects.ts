// src/lib/sound-effects.ts
// Lightweight, zero-asset Web Audio API synthesizer providing strictly TWO tactile sound types:
// 1. "tick" — Micro-interaction hover/drag feedback.
// 2. "pop"  — Action confirmation, toggle, and drop feedback.
// Automatically adapts its timbre when the "charlotte" (Hoshinoumi Horizon) theme is active,
// shifting from crisp percussive ticks to soft felt-piano / Kimi no Moji acoustic fifth harmonics.

export type SoundEffectType = "tick" | "pop";

const STORAGE_KEY = "ipon_sound_muted";
const TICK_THROTTLE_MS = 55;

let sharedAudioCtx: AudioContext | null = null;
let lastTickTimestamp = 0;
let cachedMuted: boolean | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (sharedAudioCtx) return sharedAudioCtx;

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return null;

  try {
    sharedAudioCtx = new AudioCtx();
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

function isCharlotteThemeActive(): boolean {
  if (typeof document === "undefined") return false;
  return document.documentElement.getAttribute("data-theme") === "charlotte";
}

export function isSoundMuted(): boolean {
  if (cachedMuted !== null) return cachedMuted;
  if (typeof window === "undefined") return false;
  try {
    cachedMuted = window.localStorage.getItem(STORAGE_KEY) === "true";
    return cachedMuted;
  } catch {
    return false;
  }
}

export function setSoundMuted(muted: boolean): void {
  cachedMuted = muted;
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, String(muted));
  } catch {
    // ignore storage errors
  }
}

/**
 * Plays one of the 2 allowed UI sound effects ("tick" or "pop").
 * Safe in SSR/test environments and automatically throttles rapid hover ticks.
 */
export function playUiSound(type: SoundEffectType): boolean {
  if (isSoundMuted()) return false;

  const nowMs = Date.now();
  if (type === "tick") {
    if (nowMs - lastTickTimestamp < TICK_THROTTLE_MS) {
      return false;
    }
    lastTickTimestamp = nowMs;
  }

  const ctx = getAudioContext();
  if (!ctx) return false;

  try {
    if (ctx.state === "suspended") {
      void ctx.resume().catch(() => {});
    }

    const now = ctx.currentTime;
    const isCharlotte = isCharlotteThemeActive();

    if (isCharlotte) {
      if (type === "tick") {
        // Charlotte "Morning / Fallin'" crystalline harmonic whisper (D5 -> A5 gentle shimmer)
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(587.33, now);
        osc.frequency.exponentialRampToValueAtTime(880, now + 0.032);

        gain.gain.setValueAtTime(0.026, now);
        gain.gain.exponentialRampToValueAtTime(0.0006, now + 0.036);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.038);
      } else {
        // Charlotte "Kimi no Moji" warm acoustic fifth dyad (A4 440Hz + E5 659.25Hz)
        const rootOsc = ctx.createOscillator();
        const fifthOsc = ctx.createOscillator();
        const rootGain = ctx.createGain();
        const fifthGain = ctx.createGain();

        rootOsc.type = "triangle";
        rootOsc.frequency.setValueAtTime(440, now);
        rootOsc.frequency.exponentialRampToValueAtTime(440, now + 0.085);

        fifthOsc.type = "sine";
        fifthOsc.frequency.setValueAtTime(659.25, now);
        fifthOsc.frequency.exponentialRampToValueAtTime(659.25, now + 0.075);

        rootGain.gain.setValueAtTime(0.06, now);
        rootGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.09);

        fifthGain.gain.setValueAtTime(0.032, now);
        fifthGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.08);

        rootOsc.connect(rootGain);
        rootGain.connect(ctx.destination);
        fifthOsc.connect(fifthGain);
        fifthGain.connect(ctx.destination);

        rootOsc.start(now);
        fifthOsc.start(now);
        rootOsc.stop(now + 0.095);
        fifthOsc.stop(now + 0.085);
      }
      return true;
    }

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    if (type === "tick") {
      // Classic Type 1: Soft Apple-Watch crown micro-tick (short sine pitch drop)
      osc.type = "sine";
      osc.frequency.setValueAtTime(1150, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.022);

      gain.gain.setValueAtTime(0.035, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.022);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.024);
    } else {
      // Classic Type 2: Warm tactile pop for clicks, drag drops, and confirmations
      osc.type = "triangle";
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(640, now + 0.055);

      gain.gain.setValueAtTime(0.085, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.065);
    }

    return true;
  } catch {
    return false;
  }
}

/** Reset internal singleton state for unit tests. */
export function __resetSoundEngineForTests(): void {
  sharedAudioCtx = null;
  lastTickTimestamp = 0;
  cachedMuted = null;
}
