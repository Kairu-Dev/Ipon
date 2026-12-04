export interface StatementPreset {
  id: string;
  name: string;
  fileType: "pdf" | "csv" | "image";
  yTolerance?: number;
  customRegex?: string;
  columnMapping?: {
    dateCol?: string;
    titleCol?: string;
    amountCol?: string;
    debitCol?: string;
    creditCol?: string;
  };
  isBuiltIn?: boolean;
  createdAt: number;
}

export const STATEMENT_PRESETS_STORAGE_KEY = "ipon_statement_presets_v1";

export const BUILT_IN_STATEMENT_PRESETS: StatementPreset[] = [
  {
    id: "preset-default",
    name: "Default Auto-Detect",
    fileType: "pdf",
    yTolerance: 4.5,
    isBuiltIn: true,
    createdAt: 0,
  },
  {
    id: "preset-gcash-pdf",
    name: "GCash PDF",
    fileType: "pdf",
    yTolerance: 4.5,
    customRegex:
      "^\\s*(?<date>\\d{4}-\\d{2}-\\d{2})(?:\\s+\\d{1,2}:\\d{2}(?:\\s*(?:AM|PM|am|pm))?)?\\s+(?<title>.+?)\\s+(?<ref>\\d{8,16})\\s+(?<amount>[0-9]{1,3}(?:,[0-9]{3})*\\.[0-9]{2}|[0-9]+\\.[0-9]{2})(?:\\s+(?<balance>[0-9]{1,3}(?:,[0-9]{3})*\\.[0-9]{2}|[0-9]+\\.[0-9]{2}))?\\s*$",
    isBuiltIn: true,
    createdAt: 0,
  },
  {
    id: "preset-bpi-statement",
    name: "BPI Statement",
    fileType: "pdf",
    yTolerance: 4.0,
    customRegex:
      "^\\s*(?<date>(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\\.?\\s+\\d{1,2},?\\s+20\\d{2}|\\d{4}-\\d{2}-\\d{2})\\s+(?<title>.+?)\\s+(?<amount>-?[0-9]{1,3}(?:,[0-9]{3})*\\.[0-9]{2}|-?[0-9]+\\.[0-9]{2})\\s*$",
    isBuiltIn: true,
    createdAt: 0,
  },
];

export function loadStatementPresets(): StatementPreset[] {
  if (typeof window === "undefined" || !window.localStorage) {
    return [...BUILT_IN_STATEMENT_PRESETS];
  }
  try {
    const raw = window.localStorage.getItem(STATEMENT_PRESETS_STORAGE_KEY);
    if (!raw) return [...BUILT_IN_STATEMENT_PRESETS];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [...BUILT_IN_STATEMENT_PRESETS];
    const custom = parsed.filter(
      (p): p is StatementPreset =>
        Boolean(p && typeof p.id === "string" && typeof p.name === "string")
    );
    return [...BUILT_IN_STATEMENT_PRESETS, ...custom];
  } catch {
    return [...BUILT_IN_STATEMENT_PRESETS];
  }
}

export function saveCustomStatementPreset(
  input: Omit<StatementPreset, "id" | "createdAt" | "isBuiltIn"> & { id?: string }
): StatementPreset {
  const existing = loadStatementPresets().filter((p) => !p.isBuiltIn);
  const preset: StatementPreset = {
    id: input.id ?? `preset-custom-${Date.now()}`,
    name: input.name.trim() || "Custom Preset",
    fileType: input.fileType,
    yTolerance: input.yTolerance ?? 4.5,
    customRegex: input.customRegex,
    columnMapping: input.columnMapping,
    isBuiltIn: false,
    createdAt: Date.now(),
  };

  const filtered = existing.filter((p) => p.id !== preset.id);
  const nextCustom = [...filtered, preset];

  if (typeof window !== "undefined" && window.localStorage) {
    window.localStorage.setItem(
      STATEMENT_PRESETS_STORAGE_KEY,
      JSON.stringify(nextCustom)
    );
  }

  return preset;
}

export function deleteCustomStatementPreset(id: string): void {
  const existing = loadStatementPresets().filter((p) => !p.isBuiltIn && p.id !== id);
  if (typeof window !== "undefined" && window.localStorage) {
    window.localStorage.setItem(
      STATEMENT_PRESETS_STORAGE_KEY,
      JSON.stringify(existing)
    );
  }
}
