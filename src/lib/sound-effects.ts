// src/lib/sound-effects.ts
// Lightweight, zero-asset Web Audio API synthesizer providing strictly TWO tactile sound types:
// 1. "tick" — Subtle, soft high-frequency micro-tick for hovers, slice inspection, and drag pickup.
// 2. "pop"  — Warm, resonant tactile pop for clicks, drops, toggles, and action confirmations.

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
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    if (type === "tick") {
      // Type 1: Soft Apple-Watch crown micro-tick (short sine pitch drop)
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
      // Type 2: Warm tactile pop for clicks, drag drops, and confirmations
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
