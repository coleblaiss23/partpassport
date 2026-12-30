/**
 * npm run ui:audit — fails on design-system drift (rounded corners, rogue shadows,
 * Tailwind palette colors, bg-white outside allowlisted document chrome, glass blur).
 */
import { readdirSync, readFileSync, statSync } from "fs";
import { join, relative } from "path";

const ROOT = join(process.cwd(), "src");
const ALLOW_WHITE = new Set([
  "src/app/sample-report/SampleReportClient.tsx",
  "src/app/dashboard/check/page.tsx",
]);
const ALLOW_ROUNDED_FULL = true; // spinner / avatar dots if ever needed
const ALLOW_SHADOW = [
  /shadow-\[inset_0_-1px_0_0_#c4893a\]/,
  /shadow-\[inset_0_-1px_0_0_var\(--pp-amber\)\]/,
];

const PALETTE =
  /\b(bg|text|border|ring|from|to|via)-(red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|slate|gray|zinc|neutral|stone)-\d{2,3}\b/g;

type Hit = { file: string; line: number; text: string; rule: string };

function walk(dir: string, out: string[] = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (p.endsWith(".tsx")) out.push(p);
  }
  return out;
}

const hits: Hit[] = [];

for (const abs of walk(ROOT)) {
  const file = relative(process.cwd(), abs).replace(/\\/g, "/");
  const lines = readFileSync(abs, "utf8").split(/\n/);
  lines.forEach((text, i) => {
    const line = i + 1;
    if (/\brounded(?:-\[[^\]]+\]|-(?!none\b)[a-z0-9[\]./-]+)?\b/.test(text)) {
      if (ALLOW_ROUNDED_FULL && /\brounded-full\b/.test(text) && !/\brounded-(?!full\b)/.test(text.replace(/rounded-full/g, ""))) {
        // only rounded-full on the line — allow
      } else if (/\brounded-none\b/.test(text) && !/\brounded-(?!none\b)/.test(text.replace(/rounded-none/g, ""))) {
        // ok
      } else if (/\brounded\b/.test(text)) {
        hits.push({ file, line, text: text.trim(), rule: "rounded" });
      }
    }
    if (/\bshadow-/.test(text) && !ALLOW_SHADOW.some((r) => r.test(text))) {
      hits.push({ file, line, text: text.trim(), rule: "shadow" });
    }
    const palette = text.match(PALETTE);
    if (palette) {
      hits.push({ file, line, text: text.trim(), rule: `palette:${palette.join(",")}` });
    }
    if (/\bbg-white\b/.test(text) && !ALLOW_WHITE.has(file)) {
      hits.push({ file, line, text: text.trim(), rule: "bg-white" });
    }
    if (/\bbackdrop-blur(?:-\w+)?\b/.test(text)) {
      hits.push({ file, line, text: text.trim(), rule: "backdrop-blur" });
    }
  });
}

if (hits.length) {
  console.error(`ui:audit failed — ${hits.length} hit(s):\n`);
  for (const h of hits) {
    console.error(`${h.file}:${h.line}  [${h.rule}]  ${h.text.slice(0, 120)}`);
  }
  process.exit(1);
}

console.log("ui:audit ok");
