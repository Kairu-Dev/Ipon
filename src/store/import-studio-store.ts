// src/store/import-studio-store.ts
// In-memory handoff between the import review sheet and the Statement Rule Studio page.
// Nothing here is persisted: files and rows live only until the user returns to the review.
import { create } from "zustand";
import type { ParsedStatementRow } from "@/lib/import/parse-statement-csv";
import type { RawStatementLineInfo } from "@/lib/import/local-document-parser";

export interface StudioSession {
  rows: ParsedStatementRow[];
  rawLines: RawStatementLineInfo[];
  /** PDF files keyed by RawStatementLineInfo.sourceId, kept in memory for the live preview. */
  files: Record<string, File>;
  categories: readonly { value: string; label: string }[];
  defaultPaymentMethod: string;
}

export interface StudioResult {
  rows: ParsedStatementRow[];
  rawLines: RawStatementLineInfo[];
}

interface ImportStudioState {
  session: StudioSession | null;
  result: StudioResult | null;
  setSession: (session: StudioSession | null) => void;
  setResult: (result: StudioResult | null) => void;
  clearAll: () => void;
}

export const useImportStudioStore = create<ImportStudioState>((set) => ({
  session: null,
  result: null,
  setSession: (session) => set({ session }),
  setResult: (result) => set({ result }),
  clearAll: () => set({ session: null, result: null }),
}));
