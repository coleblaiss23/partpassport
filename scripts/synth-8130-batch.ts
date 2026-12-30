/**
 * Generate synthetic 8130-like PDFs (text layer) and run them through
 * POST /api/certificates/analyze with AI_MODE=local on the server.
 *
 *   AI_MODE=local DISABLE_RATE_LIMIT=1 npm run dev   # terminal 1
 *   npx tsx --env-file=.env scripts/synth-8130-batch.ts
 */
import { mkdirSync, writeFileSync, readFileSync, existsSync } from "fs";
import { join } from "path";

const BASE = (process.env.BASE_URL ?? process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(
  /\/$/,
  ""
);
const OUT = join(process.cwd(), "test-data", "synth-8130");
const N = Number(process.env.SYNTH_COUNT ?? 50);

/** Uncompressed PDF so local text-layer scrape (no inflate) can read Block fields. */
function pdfFromLines(lines: string[]): Uint8Array {
  const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
  const content = [
    "BT",
    "/F1 11 Tf",
    "40 760 Td",
    "14 TL",
    ...lines.flatMap((l, i) => (i === 0 ? [`(${esc(l)}) Tj`] : ["T*", `(${esc(l)}) Tj`])),
    "ET",
  ].join("\n");
  const objs: string[] = [];
  objs.push("1 0 obj<< /Type /Catalog /Pages 2 0 R >>endobj\n");
  objs.push("2 0 obj<< /Type /Pages /Kids [3 0 R] /Count 1 >>endobj\n");
  objs.push(
    "3 0 obj<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources<< /Font<< /F1 5 0 R >> >> >>endobj\n"
  );
  objs.push(`4 0 obj<< /Length ${content.length} >>stream\n${content}\nendstream\nendobj\n`);
  objs.push("5 0 obj<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>endobj\n");

  let body = "%PDF-1.4\n%\xE2\xE3\xCF\xD3\n";
  const offsets = [0];
  for (const o of objs) {
    offsets.push(Buffer.byteLength(body, "latin1"));
    body += o;
  }
  const xrefStart = Buffer.byteLength(body, "latin1");
  body += `xref\n0 ${objs.length + 1}\n`;
  body += "0000000000 65535 f \n";
  for (let i = 1; i <= objs.length; i++) {
    body += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  body += `trailer<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;
  return Buffer.from(body, "latin1");
}

type Defect =
  | "none"
  | "missing_pn"
  | "missing_sn"
  | "missing_approval"
  | "missing_date"
  | "future_date"
  | "bad_date"
  | "qty_serial_mismatch"
  | "no_release_block"
  | "overhaul_no_b19"
  | "nonapproved_empty_remarks"
  | "serial_remarks_mismatch"
  | "blankish";

type Spec = {
  id: number;
  file: string;
  defect: Defect;
  expectClear: boolean;
};

function defectFor(i: number): Defect {
  // First half mostly clean; second half planted defects (cycling).
  if (i < Math.floor(N / 2)) return "none";
  const bad: Defect[] = [
    "missing_pn",
    "missing_sn",
    "missing_approval",
    "missing_date",
    "future_date",
    "bad_date",
    "qty_serial_mismatch",
    "no_release_block",
    "overhaul_no_b19",
    "nonapproved_empty_remarks",
    "serial_remarks_mismatch",
    "blankish",
  ];
  return bad[(i - Math.floor(N / 2)) % bad.length];
}

function buildPdf(spec: Spec): Uint8Array {
  if (spec.defect === "blankish") {
    return pdfFromLines(["FAA Form 8130-3 (synthetic blankish)", "No usable block fields."]);
  }

  const pn = spec.defect === "missing_pn" ? "" : `SYN-PN-${String(spec.id).padStart(4, "0")}`;
  const sn = spec.defect === "missing_sn" ? "" : `SN-${spec.id}-A`;
  const approval = spec.defect === "missing_approval" ? "" : `CRS${1000 + spec.id}R`;
  const date =
    spec.defect === "missing_date"
      ? ""
      : spec.defect === "future_date"
        ? "01/01/2099"
        : spec.defect === "bad_date"
          ? "99/99/9999"
          : "03/15/2024";
  const qty = spec.defect === "qty_serial_mismatch" ? "3" : "1";
  // Whole-word match in localFlags: use REPAIR/TESTED, not REPAIRED/OVERHAULED.
  const status =
    spec.defect === "overhaul_no_b19" || (spec.defect === "none" && spec.id % 2 === 1) ? "REPAIR" : "NEW";
  const remarks =
    spec.defect === "serial_remarks_mismatch"
      ? `S/N OTHER-${spec.id}-Z inspected`
      : spec.defect === "nonapproved_empty_remarks"
        ? ""
        : "Synthetic batch test certificate. Not for installation.";

  const forceB14Only = spec.defect === "overhaul_no_b19";
  const nonApproved = spec.defect === "nonapproved_empty_remarks";
  const noRelease = spec.defect === "no_release_block";

  // Strict "Block N: value" — putting words after the block number makes the
  // local scraper capture the label ("Part", "Serial") as the value.
  // Do not embed defect names in PDF text — words like "pn" / "remarks" poison extractors.
  const lines: string[] = [
    "FAA Form 8130-3 Authorized Release Certificate (SYNTHETIC)",
    `Fixture id ${spec.id}`,
    `Block 3: TRK-${spec.id}`,
    "Block 4: Apex Aero Repair Demo Station",
    `Block 5: WO-SYN-${spec.id}`,
    "Block 6: 1",
    "Block 7: Hydraulic actuator assembly",
  ];
  if (pn) lines.push(`Block 8: ${pn}`);
  lines.push("Block 9: AIRFRAME");
  lines.push(`Block 10: ${qty}`);
  if (sn) lines.push(`Block 11: ${sn}`);
  lines.push(`Block 12: ${status}`);
  if (remarks) lines.push(`Block 13: ${remarks}`);

  if (noRelease) {
    lines.push("Release section blank");
  } else if (nonApproved) {
    lines.push("Non-approved design data [X] checked");
  } else if (status === "NEW" || forceB14Only) {
    lines.push("Approved design data [X] checked");
  } else {
    lines.push("Release section uses Block 19 only");
  }

  lines.push("Authorized signature: signed Jane Inspector");
  if (approval) lines.push(`Block 16: ${approval}`);
  lines.push("Block 17: Jane Inspector");
  if (date) lines.push(`Block 18: ${date}`);

  if (!noRelease && !forceB14Only && !nonApproved && status === "REPAIR") {
    lines.push("14 CFR 43.9 Return to Service [X] checked");
  } else {
    lines.push("Return section blank");
  }

  lines.push("Authorized signature present Block 20 signed");
  if (spec.defect !== "missing_approval") {
    lines.push(`Block 21: CERT${spec.id}`);
  }
  lines.push("Block 22: QA Lead");
  if (date) lines.push(`Block 23: ${date}`);

  return pdfFromLines(lines);
}

/** Deterministic findings only — ignore OCR/AVL advisory noise for pass criteria. */
function materialFlags(flags: string[]): string[] {
  return flags.filter(
    (f) =>
      !/local OCR|Tesseract|Handwriting may/i.test(f) &&
      !/^AVL ENFORCEMENT/i.test(f)
  );
}

function apiKey(): string {
  const fromEnv = process.env.SYNTH_API_KEY?.trim();
  if (fromEnv) return fromEnv;
  const credPath = join(process.cwd(), "demo-credentials.json");
  if (!existsSync(credPath)) throw new Error("demo-credentials.json missing — run npm run seed:demo");
  const j = JSON.parse(readFileSync(credPath, "utf8")) as {
    creds?: { mro?: { apiKey?: string } };
  };
  const key = j.creds?.mro?.apiKey;
  if (!key) throw new Error("No mro apiKey in demo-credentials.json");
  return key;
}

async function analyze(filePath: string, key: string) {
  const buf = readFileSync(filePath);
  const fd = new FormData();
  fd.append("file", new Blob([buf], { type: "application/pdf" }), filePath.split("/").pop()!);
  const r = await fetch(`${BASE}/api/certificates/analyze`, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}` },
    body: fd,
  });
  const j = (await r.json().catch(() => ({}))) as {
    error?: string;
    mode?: string;
    redFlags?: string[];
    extracted?: Record<string, unknown>;
  };
  return { status: r.status, ...j };
}

(async () => {
  mkdirSync(OUT, { recursive: true });
  const key = apiKey();
  const specs: Spec[] = [];

  console.log(`Generating ${N} synthetic 8130 PDFs → ${OUT}`);
  for (let i = 1; i <= N; i++) {
    const defect = defectFor(i);
    const file = `synth-${String(i).padStart(3, "0")}-${defect}.pdf`;
    const spec: Spec = { id: i, file, defect, expectClear: defect === "none" };
    specs.push(spec);
    writeFileSync(join(OUT, file), buildPdf(spec));
  }

  // Probe AI mode
  const ai = await fetch(`${BASE}/api/ai-status`).then((r) => r.json()).catch(() => null);
  console.log(`Server ${BASE} ai-status:`, ai);
  if (ai && ai.mode !== "local") {
    console.warn(
      "WARNING: server AI mode is not local. Restart with AI_MODE=local for this batch.\n"
    );
  }

  let pass = 0;
  let fail = 0;
  const rows: string[] = [];

  console.log(`\nRunning analyze on ${specs.length} files…\n`);
  for (const spec of specs) {
    const path = join(OUT, spec.file);
    const res = await analyze(path, key);
    const flags = materialFlags(res.redFlags ?? []);
    const clear = flags.length === 0;
    const apiOk = res.status === 200 && !res.error;
    const outcomeOk = apiOk && (spec.expectClear ? clear : !clear);
    if (outcomeOk) pass++;
    else fail++;

    const mark = outcomeOk ? "PASS" : "FAIL";
    const detail = !apiOk
      ? `api=${res.status} err=${res.error ?? "?"}`
      : `mode=${res.mode ?? "?"} flags=${flags.length}${flags[0] ? ` (${flags[0].slice(0, 60)})` : ""}`;
    console.log(`${mark}  ${spec.file.padEnd(42)} expect=${spec.expectClear ? "clear" : "flags"}  ${detail}`);
    rows.push(
      JSON.stringify({
        file: spec.file,
        defect: spec.defect,
        expectClear: spec.expectClear,
        ok: outcomeOk,
        status: res.status,
        mode: res.mode,
        redFlags: flags,
      })
    );
  }

  const reportPath = join(OUT, "report.jsonl");
  writeFileSync(reportPath, rows.join("\n") + "\n");
  writeFileSync(
    join(OUT, "summary.json"),
    JSON.stringify(
      {
        total: specs.length,
        pass,
        fail,
        base: BASE,
        aiStatus: ai,
        report: reportPath,
      },
      null,
      2
    )
  );

  console.log(`\n=== Summary ===`);
  console.log(`PASS ${pass} / ${specs.length}`);
  console.log(`FAIL ${fail} / ${specs.length}`);
  console.log(`Report: ${reportPath}`);
  process.exit(fail ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
