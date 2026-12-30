/**
 * npm run ui:audit — fails on design-system drift.
 */
import { readdirSync, readFileSync, statSync } from "fs";
import { join, relative } from "path";

const ROOT = join(process.cwd(), "src");
const ALLOW_WHITE = new Set([
  "src/app/sample-report/SampleReportClient.tsx",
  "src/app/dashboard/check/page.tsx",
]);
const ALLOW_SHADOW = [
  /shadow-\[inset_0_-1px_0_0_#c4893a\]/,
  /shadow-\[inset_0_-1px_0_0_var\(--pp-amber\)\]/,
  /shadow-\[inset_0_-2px_0_0_var\(--pp-amber\)\]/,
];

const PALETTE =
  /\b(bg|text|border|ring|from|to|via)-(red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|slate|gray|zinc|neutral|stone)-\d{2,3}\b/g;

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (p.endsWith(".tsx")) out.push(p);
  }
  return out;
}

const hits = [];

for (const abs of walk(ROOT)) {
  const file = relative(process.cwd(), abs).replace(/\\/g, "/");
  const lines = readFileSync(abs, "utf8").split(/\n/);
  lines.forEach((text, i) => {
    const line = i + 1;
    if (/\brounded(?:-\[[^\]]+\]|-(?!none\b)[a-z0-9[\]./-]+)?\b/.test(text)) {
      // Design-system radius token `rounded-pp` is required; flag other rounded-* utilities.
      const withoutAllowed = text.replace(/\brounded-(?:pp|none|full)\b/g, "");
      if (/\brounded(?:-\[[^\]]+\]|-[a-z0-9[\]./-]+)?\b/.test(withoutAllowed)) {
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
    console.error(`${h.file}:${h.line}  [${h.rule}]  ${h.text.slice(0, 140)}`);
  }
  process.exit(1);
}

console.log("ui:audit ok");
