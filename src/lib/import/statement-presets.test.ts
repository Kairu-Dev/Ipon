import { describe, it, expect, beforeEach } from "vitest";
import {
  loadStatementPresets,
  saveCustomStatementPreset,
  deleteCustomStatementPreset,
  STATEMENT_PRESETS_STORAGE_KEY,
} from "./statement-presets";

describe("statement-presets", () => {
  beforeEach(() => {
    window.localStorage.removeItem(STATEMENT_PRESETS_STORAGE_KEY);
  });

  it("loads default built-in presets including GCash PDF and BPI Statement", () => {
    const presets = loadStatementPresets();
    expect(presets.length).toBeGreaterThanOrEqual(3);
    expect(presets.some((p) => p.name === "GCash PDF")).toBe(true);
    expect(presets.some((p) => p.name === "BPI Statement")).toBe(true);
  });

  it("saves and persists a custom preset in localStorage", () => {
    const saved = saveCustomStatementPreset({
      name: "Maya Export",
      fileType: "pdf",
      yTolerance: 5.0,
      customRegex: "^(?<date>\\d{4}-\\d{2}-\\d{2})\\s+(?<title>.+?)\\s+(?<amount>\\d+\\.\\d{2})$",
    });

    expect(saved.name).toBe("Maya Export");
    expect(saved.isBuiltIn).toBe(false);

    const all = loadStatementPresets();
    expect(all.some((p) => p.id === saved.id && p.name === "Maya Export")).toBe(true);
  });

  it("deletes a custom preset while preserving built-in presets", () => {
    const saved = saveCustomStatementPreset({
      name: "Temp Bank",
      fileType: "csv",
    });

    deleteCustomStatementPreset(saved.id);
    const remaining = loadStatementPresets();
    expect(remaining.some((p) => p.id === saved.id)).toBe(false);
    expect(remaining.some((p) => p.name === "GCash PDF")).toBe(true);
  });
});
