/**
 * One-shot: rewrite hardcoded SerialAV palette hexes to theme tokens.
 * Run: node scripts/theme-migrate.mjs
 */
import { readdirSync, readFileSync, writeFileSync, statSync } from "fs";
import { join } from "path";

const ROOT = join(process.cwd(), "src");

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (p.endsWith(".tsx") || p.endsWith(".ts") || p.endsWith(".css")) out.push(p);
  }
  return out;
}

/** Longer / more specific patterns first. */
const REPLACEMENTS = [
  // Buttons / contrast fills before generic bg/text
  [/border-\[#f4f1ea\]/g, "border-pp-contrast"],
  [/bg-\[#f4f1ea\]/g, "bg-pp-contrast"],
  [/text-\[#0a0a0a\]/g, "text-pp-ink"],
  [/hover:bg-\[#c4893a\]/g, "hover:bg-pp-amber"],
  [/hover:border-\[#c4893a\]/g, "hover:border-pp-amber"],
  [/hover:text-\[#f4f1ea\]/g, "hover:text-pp-text"],
  [/hover:text-\[#c8c2b8\]/g, "hover:text-pp-secondary"],
  [/hover:border-\[#c8c2b8\]/g, "hover:border-pp-secondary"],
  [/hover:bg-\[#171717\]/g, "hover:bg-pp-surface-2"],
  [/hover:border-\[#3d3d3d\]/g, "hover:border-pp-border-strong"],
  [/decoration-\[#3d3d3d\]/g, "decoration-pp-border-strong"],
  [/decoration-\[#c4893a\]/g, "decoration-pp-amber"],
  [/placeholder:text-\[#8d877e\]/g, "placeholder:text-pp-muted"],
  [/focus:border-\[#c8c2b8\]/g, "focus:border-pp-secondary"],
  [/bg-\[#0a0a0a\]/g, "bg-pp-bg"],
  [/bg-\[#111111\]/g, "bg-pp-surface"],
  [/bg-\[#171717\]/g, "bg-pp-surface-2"],
  [/border-\[#2c2c2c\]/g, "border-pp-border"],
  [/border-\[#3d3d3d\]/g, "border-pp-border-strong"],
  [/border-\[#c4893a\]/g, "border-pp-amber"],
  [/border-\[#1[Ff]6[Bb]47\]/g, "border-pp-pass"],
  [/border-\[#9[Ff]1239\]/g, "border-pp-danger"],
  [/bg-\[#1[Ff]6[Bb]47\]/g, "bg-pp-pass"],
  [/bg-\[#185[Aa]3[Bb]\]/g, "bg-pp-pass-hover"],
  [/bg-\[#9[Ff]1239\]/g, "bg-pp-danger"],
  [/bg-\[#c4893a\]/g, "bg-pp-amber"],
  [/bg-\[#14281[Ff]\]/g, "bg-pp-pass-bg"],
  [/bg-\[#1[Cc]1408\]/g, "bg-pp-warn-bg"],
  [/bg-\[#1[Aa]0[Aa]10\]/g, "bg-pp-danger-bg"],
  [/text-\[#f4f1ea\]/g, "text-pp-text"],
  [/text-\[#c8c2b8\]/g, "text-pp-secondary"],
  [/text-\[#8d877e\]/g, "text-pp-muted"],
  [/text-\[#c4893a\]/g, "text-pp-amber"],
  [/text-\[#3d3d3d\]/g, "text-pp-border-strong"],
  [/text-\[#[Dd]8[Ff]3[Ee]7\]/g, "text-pp-pass-fg"],
  [/text-\[#[Ff][Ff][Ee][Dd][Dd]5\]/g, "text-pp-warn-fg"],
  [/text-\[#[Ff][Ff][Ee]4[Ee]6\]/g, "text-pp-danger-fg"],
  [/text-\[#1[Ff]6[Bb]47\]/g, "text-pp-pass"],
  [/text-\[#9[Ff]1239\]/g, "text-pp-danger"],
  [/text-\[#B45309\]/g, "text-pp-amber"],
  [/bg-\[#B45309\]/g, "bg-pp-amber"],
  [/shadow-\[inset_0_-1px_0_0_#c4893a\]/g, "shadow-[inset_0_-1px_0_0_var(--pp-amber)]"],
  // SVG / inline style hex in Logo etc. left alone if not in className — handled separately
];

let files = 0;
let hits = 0;
for (const abs of walk(ROOT)) {
  if (abs.endsWith("globals.css")) continue;
  let text = readFileSync(abs, "utf8");
  const before = text;
  for (const [re, to] of REPLACEMENTS) {
    const n = (text.match(re) || []).length;
    if (n) {
      hits += n;
      text = text.replace(re, to);
    }
  }
  if (text !== before) {
    writeFileSync(abs, text);
    files++;
  }
}
console.log(`theme-migrate: updated ${files} files (${hits} replacements)`);
