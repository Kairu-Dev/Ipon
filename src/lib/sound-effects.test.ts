import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  playUiSound,
  isSoundMuted,
  setSoundMuted,
  __resetSoundEngineForTests,
} from "./sound-effects";

describe("2-Tone UI Sound Effects Engine (tick & pop)", () => {
  const mockStart = vi.fn();
  const mockStop = vi.fn();
  const mockSetValueAtTime = vi.fn();
  const mockExpRamp = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    __resetSoundEngineForTests();

    class MockAudioContext {
      state = "running";
      currentTime = 0;
      destination = {};
      resume = vi.fn().mockResolvedValue(undefined);
      createOscillator = () => ({
        type: "sine",
        frequency: {
          setValueAtTime: mockSetValueAtTime,
          exponentialRampToValueAtTime: mockExpRamp,
        },
        connect: vi.fn(),
        start: mockStart,
        stop: mockStop,
      });
      createGain = () => ({
        gain: {
          setValueAtTime: vi.fn(),
          exponentialRampToValueAtTime: vi.fn(),
        },
        connect: vi.fn(),
      });
    }

    (window as unknown as { AudioContext: unknown }).AudioContext =
      MockAudioContext;
  });

  afterEach(() => {
    __resetSoundEngineForTests();
  });

  it("synthesizes the 2 distinct sound types: 'tick' (hover/drag) and 'pop' (action/drop)", () => {
    expect(playUiSound("tick")).toBe(true);
    expect(mockSetValueAtTime).toHaveBeenCalledWith(1150, 0);

    expect(playUiSound("pop")).toBe(true);
    expect(mockSetValueAtTime).toHaveBeenCalledWith(340, 0);
    expect(mockStart).toHaveBeenCalledTimes(2);
    expect(mockStop).toHaveBeenCalledTimes(2);
  });

  it("throttles rapid consecutive 'tick' hover sounds but never throttles 'pop' action sounds", () => {
    expect(playUiSound("tick")).toBe(true);
    // Immediate second tick within 55ms is throttled
    expect(playUiSound("tick")).toBe(false);
    // Pop always plays immediately
    expect(playUiSound("pop")).toBe(true);
  });

  it("respects the mute toggle persisted in localStorage", () => {
    expect(isSoundMuted()).toBe(false);
    setSoundMuted(true);
    expect(isSoundMuted()).toBe(true);
    expect(playUiSound("pop")).toBe(false);
    expect(playUiSound("tick")).toBe(false);
    expect(mockStart).not.toHaveBeenCalled();
  });

  it("switches to warm harmonic intervals (D5->A5 tick & A4+E5 fifth chord pop) when data-theme='charlotte' is active", () => {
    document.documentElement.setAttribute("data-theme", "charlotte");

    expect(playUiSound("tick")).toBe(true);
    expect(mockSetValueAtTime).toHaveBeenCalledWith(587.33, 0);

    mockSetValueAtTime.mockClear();
    expect(playUiSound("pop")).toBe(true);
    // Kimi no Moji warm acoustic fifth chord: A4 (440 Hz) + E5 (659.25 Hz)
    expect(mockSetValueAtTime).toHaveBeenCalledWith(440, 0);
    expect(mockSetValueAtTime).toHaveBeenCalledWith(659.25, 0);

    document.documentElement.removeAttribute("data-theme");
  });
});
