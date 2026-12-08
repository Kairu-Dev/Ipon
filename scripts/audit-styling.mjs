import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const SRC_DIR = path.join(ROOT, "src");

const CUSTOM_TYPE_CLASSES = [
  "text-label-xs",
  "text-h1",
  "text-currency",
  "text-body-sm",
  "text-display",
  "text-body-base",
  "text-h2",
  "text-label-md",
  "text-h3",
];

const CUSTOM_TYPE_RE = new RegExp(`\\b(${CUSTOM_TYPE_CLASSES.join("|")})\\b`, "g");
const RAW_PALETTE_RE =
  /\b(?:bg|text|border|ring|from|to|via)-(?:white|black|slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)(?:-\d{2,3})?(?:\/\d{1,3})?\b/g;
const RAW_HEX_CLASS_RE = /\b(?:bg|text|border|ring|fill|stroke)-\[#[0-9a-fA-F]{3,8}\]/g;
const LEGACY_IDS = [
  "chat-page",
  "budget-page",
  "empty-states-page",
  "empty-state-card",
];

function walkTsx(dir, acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith(".") || entry.name === "node_modules") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkTsx(full, acc);
    } else if (entry.name.endsWith(".tsx") && !entry.name.endsWith(".test.tsx")) {
      acc.push(full);
    }
  }
  return acc;
}

function getArea(relPath) {
  const norm = relPath.replace(/\\/g, "/");
  const appMatch = norm.match(/^src\/app\/(?:\([^)]+\)\/)?([^/]+)\//);
  if (appMatch) return `app/${appMatch[1]}`;
  const compMatch = norm.match(/^src\/components\/([^/]+)\//);
  if (compMatch) return `components/${compMatch[1]}`;
  if (norm.startsWith("src/components/")) return "components/root";
  return "other";
}

function normalizeClasses(str) {
  return str.replace(/\s+/g, " ").trim();
}

const files = walkTsx(SRC_DIR);

const exactClassCounts = new Map();
const areaStats = new Map();
const rawPaletteCounts = new Map();
const rawHexHits = [];
const focusGapHits = [];
const cnCollisionHits = [];
const legacyIdUsage = new Map(LEGACY_IDS.map((id) => [id, []]));
const archetypePatterns = {
  surfaceCard: /bg-surface-container-lowest[^"'`]*rounded-(?:xl|2xl)/,
  fieldInput: /(?:bg-surface-bright|bg-surface-container-low|bg-surface)[^"'`]*border[^"'`]*rounded-(?:lg|xl)[^"'`]*(?:focus:|outline-none)/,
  primaryButton: /bg-primary\b[^"'`]*text-on-primary\b/,
  statusPill: /rounded-full[^"'`]*(?:text-label-xs|text-xs)[^"'`]*(?:px-2|px-2\.5|px-3)/,
};
const archetypeHits = {
  surfaceCard: 0,
  fieldInput: 0,
  primaryButton: 0,
  statusPill: 0,
};

for (const file of files) {
  const rel = path.relative(ROOT, file).replace(/\\/g, "/");
  const area = getArea(rel);
  const content = fs.readFileSync(file, "utf8");
  const lines = content.split(/\r?\n/);

  if (!areaStats.has(area)) {
    areaStats.set(area, {
      files: 0,
      longClassNames: 0,
      classChars: 0,
      rawPalette: 0,
      focusGaps: 0,
      cnCollisions: 0,
    });
  }
  const stat = areaStats.get(area);
  stat.files += 1;

  for (const id of LEGACY_IDS) {
    if (content.includes(id)) legacyIdUsage.get(id).push(rel);
  }

  // Extract static className="..." and className={`...`}
  const classMatches = content.matchAll(/className\s*=\s*(?:"([^"]+)"|'([^']+)'|\{\s*`([^`$]+)`\s*\})/g);
  for (const m of classMatches) {
    const raw = m[1] ?? m[2] ?? m[3] ?? "";
    const norm = normalizeClasses(raw);
    if (!norm) continue;
    const tokens = norm.split(" ");
    stat.classChars += norm.length;
    if (tokens.length >= 6) {
      stat.longClassNames += 1;
      const entry = exactClassCounts.get(norm) ?? { count: 0, files: new Set(), tokens: tokens.length };
      entry.count += 1;
      entry.files.add(rel);
      exactClassCounts.set(norm, entry);
    }
    for (const [k, re] of Object.entries(archetypePatterns)) {
      if (re.test(norm)) archetypeHits[k] += 1;
    }
  }

  // Line-by-line checks for raw colors, focus gaps, and cn() collisions
  lines.forEach((line, idx) => {
    const lineNo = idx + 1;

    const paletteMatches = line.match(RAW_PALETTE_RE);
    if (paletteMatches) {
      stat.rawPalette += paletteMatches.length;
      for (const tok of paletteMatches) {
        rawPaletteCounts.set(tok, (rawPaletteCounts.get(tok) ?? 0) + 1);
      }
    }

    const hexMatches = line.match(RAW_HEX_CLASS_RE);
    if (hexMatches) {
      rawHexHits.push(`${rel}:${lineNo} -> ${hexMatches.join(", ")}`);
    }

    if (
      /\b(?:focus:outline-none|outline-none)\b/.test(line) &&
      !/\b(?:focus-visible:ring|focus:ring|focus-visible:border|focus:border|focus-visible:outline)/.test(line)
    ) {
      stat.focusGaps += 1;
      focusGapHits.push(`${rel}:${lineNo}`);
    }

    if (/\bcn\(/.test(line) && CUSTOM_TYPE_RE.test(line)) {
      stat.cnCollisions += 1;
      cnCollisionHits.push(`${rel}:${lineNo} -> ${line.trim().slice(0, 110)}`);
    }
    CUSTOM_TYPE_RE.lastIndex = 0;
  });
}

// Multi-line cn(...) collision scan
for (const file of files) {
  const rel = path.relative(ROOT, file).replace(/\\/g, "/");
  const content = fs.readFileSync(file, "utf8");
  const cnBlocks = content.matchAll(/\bcn\(([^)]{0,600})\)/g);
  for (const m of cnBlocks) {
    const body = m[1];
    const hasCustomType = CUSTOM_TYPE_RE.test(body);
    CUSTOM_TYPE_RE.lastIndex = 0;
    const hasTextColor = /\btext-(?:on-|primary|secondary|tertiary|error|warning|sage|muted|foreground|destructive|white|black)/.test(body);
    if (hasCustomType && hasTextColor) {
      const prefix = content.slice(0, m.index);
      const lineNo = prefix.split(/\r?\n/).length;
      const key = `${rel}:${lineNo}`;
      if (!cnCollisionHits.some((h) => h.startsWith(key))) {
        cnCollisionHits.push(`${key} (multi-line cn with custom text-* + color)`);
      }
    }
  }
}

console.log("=== IPON STYLING AUDIT (read-only) ===");
console.log(`Scanned ${files.length} non-test .tsx files under ipon/src/\n`);

console.log("1. ARCHETYPE OCCURRENCES (static className strings)");
for (const [k, v] of Object.entries(archetypeHits)) {
  console.log(`  - ${k}: ${v}`);
}

console.log("\n2. ROUTE / AREA RANKING (by long className count & char volume)");
const sortedAreas = [...areaStats.entries()].sort((a, b) => b[1].classChars - a[1].classChars);
for (const [area, s] of sortedAreas) {
  console.log(
    `  - ${area.padEnd(26)} files=${String(s.files).padStart(2)}  longClasses=${String(s.longClassNames).padStart(3)}  classChars=${String(s.classChars).padStart(5)}  rawColors=${String(s.rawPalette).padStart(3)}  focusGaps=${String(s.focusGaps).padStart(2)}`
  );
}

console.log("\n3. TOP DUPLICATED LONG className STRINGS (>= 2 occurrences, >= 6 tokens)");
const topDupes = [...exactClassCounts.entries()]
  .filter(([, v]) => v.count >= 2)
  .sort((a, b) => b[1].count * b[0].length - a[1].count * a[0].length)
  .slice(0, 20);
for (const [cls, info] of topDupes) {
  console.log(`  [${info.count}x across ${info.files.size} files] ${cls.slice(0, 120)}${cls.length > 120 ? "..." : ""}`);
}

console.log("\n4. TOP RAW TAILWIND PALETTE CLASSES (non-semantic tokens)");
const topRaw = [...rawPaletteCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 15);
for (const [tok, count] of topRaw) {
  console.log(`  - ${tok.padEnd(24)} ${count}x`);
}
console.log(`  Arbitrary hex Tailwind classes: ${rawHexHits.length}`);
for (const hit of rawHexHits.slice(0, 10)) console.log(`    ${hit}`);

console.log(`\n5. FOCUS-RING GAPS (outline-none without ring/border): ${focusGapHits.length}`);
for (const hit of focusGapHits.slice(0, 15)) console.log(`  - ${hit}`);

console.log(`\n6. twMerge / cn() CUSTOM TYPOGRAPHY COLLISIONS: ${cnCollisionHits.length}`);
for (const hit of cnCollisionHits.slice(0, 15)) console.log(`  - ${hit}`);

console.log("\n7. LEGACY globals.css @layer components USAGE");
for (const [id, usedIn] of legacyIdUsage.entries()) {
  console.log(`  - ${id.padEnd(20)} ${usedIn.length === 0 ? "UNUSED" : usedIn.join(", ")}`);
}
