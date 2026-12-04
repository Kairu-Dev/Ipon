import type { RawStatementLineInfo } from "./local-document-parser";

/**
 * Marks raw lines as matched after a rule captured them, linking each line to
 * its own new row (startIdx + position), never the same row for every line.
 */
export function mapMatchedLines(
  rawLines: RawStatementLineInfo[],
  matchedLineNumbers: number[],
  startIdx: number
): RawStatementLineInfo[] {
  const lineToRowIndex = new Map<number, number>(
    matchedLineNumbers.map((lineNum, idx) => [lineNum, startIdx + idx])
  );
  return rawLines.map((l) => {
    const matchedIdx = lineToRowIndex.get(l.lineNumber);
    return matchedIdx !== undefined
      ? { ...l, status: "matched" as const, matchedRowIndex: matchedIdx }
      : l;
  });
}
