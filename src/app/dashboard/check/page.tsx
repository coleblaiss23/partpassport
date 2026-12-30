"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useVault } from "@/components/VaultProvider";
import { Badge, Card, Field, PageHeader, btnPrimary, btnSecondary, inputCls } from "@/components/ui";
import { AvlWarningBadge } from "@/components/certificates/AvlWarningBadge";
import { RtsDraftGenerator } from "@/components/certificates/RtsDraftGenerator";
import type { AvlCheckResult } from "@/lib/avl";
import type { Extracted } from "@/lib/certChecks";

type Result = {
 id: string;
 mode: string;
 certificateHash: string;
 extracted: Record<string, unknown>;
 redFlags: string[];
 avl?: AvlCheckResult | null;
};

type Item = {
 id: string;
 file: File;
 url: string;
 status: "queued" | "running" | "done" | "error";
 result?: Result;
 error?: string;
 avl?: AvlCheckResult | null;
 /** Local edits before confirm — applied to org record; opt-in table only when consent is on. */
 edits?: Record<string, string>;
 reviewed?: boolean;
 saving?: boolean;
 saveError?: string;
};

const FIELDS: [string, string][] = [
 ["trackingNumber", "Tracking no. (Block 3)"],
 ["organization", "Organization (Block 4)"],
 ["description", "Description (Block 7)"],
 ["partNumber", "Part number (Block 8)"],
 ["eligibility", "Eligibility (Block 9)"],
 ["quantity", "Quantity (Block 10)"],
 ["serial", "Serial / batch (Block 11)"],
 ["status", "Status / work (Block 12)"],
 ["remarks", "Remarks (Block 13)"],
 ["approvalNumber", "Approval no."],
 ["date", "Date"],
 ["hasSignature", "Signature present"],
];

const show = (v: unknown) =>
 v == null || v === "" ? "not found" : v === true ? "Yes" : v === false ? "No" : String(v);

const tone = (i: Item) =>
 i.status === "error"
 ? "red"
 : i.status === "done"
 ? i.result?.redFlags.length
 ? "amber"
 : "green"
 : "slate";

const text = (i: Item) =>
 i.status === "done"
 ? i.result?.redFlags.length
 ? `${i.result.redFlags.length} findings`
 : "Clear"
 : i.status === "error"
 ? "Error"
 : i.status === "running"
 ? "Running pipeline…"
 : "Queued";

export default function ScannerPage() {
 const v = useVault();
 const [items, setItems] = useState<Item[]>([]);
 const [sel, setSel] = useState<string | null>(null);
 const [ai, setAi] = useState<{ mode: string; message: string } | null>(null);
 const [drag, setDrag] = useState(false);
 const ref = useRef<Item[]>([]);

 useEffect(() => {
 ref.current = items;
 }, [items]);

 useEffect(() => {
 fetch("/api/ai-status")
 .then((r) => r.json())
 .then(setAi)
 .catch(() => {});
 }, []);

 useEffect(() => () => ref.current.forEach((i) => URL.revokeObjectURL(i.url)), []);

 const patch = (id: string, p: Partial<Item>) =>
 setItems((all) => all.map((i) => (i.id === id ? { ...i, ...p } : i)));

 async function analyze(it: Item) {
 patch(it.id, { status: "running", avl: null });
 try {
 const fd = new FormData();
 fd.append("file", it.file);
 const r = await fetch("/api/certificates/analyze", { method: "POST", body: fd });
 const j = await r.json();
 if (!r.ok) throw new Error(j.error ?? "Analysis failed");

 const avlResult: AvlCheckResult | null = j.avl ?? null;
 const edits: Record<string, string> = {};
 for (const [k] of FIELDS) {
 if (k === "hasSignature") continue;
 const v = j.extracted?.[k];
 edits[k] = v == null || v === "" ? "" : String(v);
 }
 patch(it.id, {
 status: "done",
 result: j,
 avl: avlResult,
 edits,
 reviewed: false,
 saveError: undefined,
 });
 } catch (e) {
 patch(it.id, { status: "error", error: (e as Error).message });
 }
 }

 async function saveCorrections(it: Item) {
 if (!it.result || !it.edits) return;
 patch(it.id, { saving: true, saveError: undefined });
 try {
 const corrections = Object.entries(it.edits).map(([fieldName, correctedValue]) => ({
 fieldName,
 correctedValue: correctedValue.trim() === "" ? null : correctedValue,
 }));
 const r = await fetch(`/api/certificates/${it.result.id}/corrections`, {
 method: "POST",
 headers: { "content-type": "application/json" },
 body: JSON.stringify({ corrections, documentType: "certificate" }),
 });
 const j = await r.json();
 if (!r.ok) throw new Error(j.error ?? "Could not save corrections");
 patch(it.id, {
 saving: false,
 reviewed: true,
 result: {
 ...it.result,
 extracted: j.extracted ?? {
 ...it.result.extracted,
 ...Object.fromEntries(corrections.map((c) => [c.fieldName, c.correctedValue])),
 },
 },
 });
 } catch (e) {
 patch(it.id, { saving: false, saveError: (e as Error).message });
 }
 }

 async function addFiles(list: FileList | File[]) {
 const pdfs = Array.from(list)
 .filter((f) => f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf"))
 .slice(0, 20);

 const fresh: Item[] = pdfs.map((file) => ({
 id: crypto.randomUUID(),
 file,
 url: URL.createObjectURL(file),
 status: "queued",
 }));

 if (!fresh.length) return;
 setItems((p) => [...p, ...fresh]);
 setSel((s) => s ?? fresh[0].id);

 for (const it of fresh) await analyze(it);
 }

 const cur = items.find((i) => i.id === sel);

 const banner = ai && (
 <div
 className={`border-l-2 bg-pp-surface py-3 pl-4 pr-3 text-sm ${
 ai.mode === "anthropic" || ai.mode === "local"
 ? "border-l-pp-pass text-pp-secondary"
 : "border-l-pp-danger text-pp-danger-fg"
 }`}
 >
 {ai.message}
 </div>
 );

 if (v.ready && !v.org)
 return (
 <main className="mx-auto max-w-2xl space-y-6 px-4 py-8">
 <PageHeader title="Certificate intake" />
 <Card className="space-y-3">
 <p className="text-pp-secondary">Connect your organization to run the deterministic OCR pipeline.</p>
 <Link href="/connect" className={btnPrimary}>
 Connect organization
 </Link>
 </Card>
 </main>
 );

 return (
 <main className="mx-auto max-w-6xl space-y-5 px-4 py-8">
 <PageHeader
 title="Certificate intake"
 subtitle="8130-3 / Form 1 PDF → Deterministic OCR Pipeline → AVL enforcement → Automated FAA UPN cross-reference."
 />

 {banner}

 <div className="grid gap-5 lg:grid-cols-2">
 <div className="space-y-4">
 <label
 onDragOver={(e) => {
 e.preventDefault();
 setDrag(true);
 }}
 onDragLeave={() => setDrag(false)}
 onDrop={(e) => {
 e.preventDefault();
 setDrag(false);
 addFiles(e.dataTransfer.files);
 }}
 className={`flex cursor-pointer flex-col items-center justify-center gap-1 border border-dashed p-8 text-center transition ${
 drag ? "border-pp-pass bg-pp-surface" : "border-pp-border hover:border-pp-secondary"
 }`}
 >
 <span className="font-medium text-pp-text">Drop PDFs here or click to browse</span>
 <span className="text-xs text-pp-muted">Up to 20 files, 10 MB each</span>
 <input
 type="file"
 accept="application/pdf"
 multiple
 className="hidden"
 onChange={(e) => {
 if (e.target.files) addFiles(e.target.files);
 e.target.value = "";
 }}
 />
 </label>

 {items.length > 0 && (
 <Card className="space-y-1 p-2">
 {items.map((i) => (
 <button
 key={i.id}
 onClick={() => setSel(i.id)}
 className={`flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm ${
 i.id === sel ?"bg-pp-surface-2" :"hover:bg-pp-bg"
 }`}
 >
 <span className="truncate text-pp-text">{i.file.name}</span>
 <Badge tone={tone(i)}>{text(i)}</Badge>
 </button>
 ))}
 </Card>
 )}

 {cur && (
 <iframe
 title="Certificate preview"
 src={cur.url}
 className="h-[65vh] w-full border border-pp-border bg-white"
 />
 )}
 </div>

 <div className="space-y-4">
 {!cur && (
 <Card>
 <p className="text-sm text-pp-secondary">Pipeline results appear here.</p>
 </Card>
 )}

 {cur?.status === "running" && (
 <Card>
 <p className="pp-track text-sm text-pp-secondary">
 Running deterministic OCR pipeline on {cur.file.name}…
 </p>
 </Card>
 )}

 {cur?.status === "error" && (
 <p className="border border-pp-danger bg-pp-danger-bg p-3 text-sm text-pp-danger-fg">
 Error: {cur.error}
 </p>
 )}

 {cur?.result &&
 (() => {
 const r = cur.result;
 const edits = cur.edits ?? {};
 const display = (k: string) =>
 k in edits ? edits[k] : show(r.extracted[k]);
 const needsReview = (k: string) => {
 if (k === "hasSignature") return false;
 const v = k in edits ? edits[k] : r.extracted[k];
 return v == null || v === "";
 };
 const reg = `/dashboard/parts/new?${new URLSearchParams({
 pn: String(edits.partNumber ?? r.extracted.partNumber ?? ""),
 sn: String(edits.serial ?? r.extracted.serial ?? ""),
 desc: String(edits.description ?? r.extracted.description ?? ""),
 cert: r.certificateHash,
 })}`;
 const clear =
 !r.redFlags.some((f) => f.startsWith("AVL ENFORCEMENT") && f.includes("not on the Approved"));

 return (
 <>
 {cur.avl && (
 <AvlWarningBadge
 isOnAvl={cur.avl.isOnAvl}
 warning={cur.avl.warning}
 matchedSupplierName={cur.avl.matchedSupplierName}
 severity={cur.avl.severity}
 />
 )}

 <section
 className={`border-l-2 bg-pp-surface py-3 pl-4 pr-4 ${
 r.redFlags.length ? "border-l-pp-warn" : "border-l-pp-pass"
 }`}
 >
 <h2 className="font-medium text-pp-text">
 {r.redFlags.length
 ? `Review required: ${r.redFlags.length} finding${
 r.redFlags.length > 1 ? "s" : ""
 }`
 : "No issues detected in the document"}
 </h2>
 {r.redFlags.length > 0 && (
 <ul className="ml-5 mt-2 list-disc space-y-1 text-sm text-pp-secondary">
 {r.redFlags.map((f) => (
 <li key={f}>{f}</li>
 ))}
 </ul>
 )}
 </section>

 <Card className="space-y-3">
 <div className="flex flex-wrap items-center justify-between gap-2">
 <h2 className="font-medium text-pp-text">Review extracted fields</h2>
 {cur.reviewed ? (
 <Badge tone="green">Confirmed</Badge>
 ) : (
 <Badge tone="amber">Needs review</Badge>
 )}
 </div>
 <p className="text-xs text-pp-muted">
 Fix any wrong values before registering a part. Corrections update this check only —
 signed history is never changed. Empty fields are marked needs review.
 </p>
 <div className="space-y-3">
 {FIELDS.map(([k, l]) =>
 k === "hasSignature" ? (
 <div key={k} className="flex items-center justify-between border-b border-pp-border py-2 text-sm">
 <span className="text-pp-secondary">{l}</span>
 <span className="text-pp-text">{show(r.extracted[k])}</span>
 </div>
 ) : (
 <Field
 key={k}
 label={l}
 hint={needsReview(k) ? "Needs review — missing or empty" : undefined}
 >
 <div className="flex items-center gap-2">
 <input
 className={`${inputCls} ${needsReview(k) ? "border-pp-amber" : ""} ${
 k === "partNumber" || k === "serial" || k === "trackingNumber" || k === "approvalNumber"
 ? "pp-track"
 : ""
 }`}
 value={typeof display(k) === "string" ? (k in edits ? edits[k] : String(r.extracted[k] ?? "")) : ""}
 onChange={(e) =>
 patch(cur.id, {
 edits: { ...edits, [k]: e.target.value },
 reviewed: false,
 })
 }
 />
 {needsReview(k) ? <Badge tone="amber">Needs review</Badge> : null}
 </div>
 </Field>
 )
 )}
 </div>
 {cur.saveError ? (
 <p className="text-sm text-pp-danger-fg">{cur.saveError}</p>
 ) : null}
 <button
 type="button"
 className={btnPrimary}
 disabled={cur.saving}
 onClick={() => void saveCorrections(cur)}
 >
 {cur.saving ? "Saving…" : cur.reviewed ? "Re-save corrections" : "Confirm field corrections"}
 </button>
 </Card>

 <p className="break-all text-xs text-pp-muted">
 File SHA-256: <span className="pp-track">{r.certificateHash}</span>
 </p>

 {(clear || r.extracted.block19Cfr43_9 || r.extracted.status) && (
 <RtsDraftGenerator extracted={{ ...r.extracted, ...edits } as Extracted} />
 )}

 <div className="flex flex-wrap gap-2">
 <Link href={`/report/${r.id}`} className={btnPrimary}>
 Open shareable report
 </Link>
 <Link
 href={reg}
 className={btnSecondary}
 aria-disabled={!cur.reviewed}
 onClick={(e) => {
 if (!cur.reviewed) {
 e.preventDefault();
 }
 }}
 >
 {cur.reviewed ? "Register this part" : "Confirm fields to register"}
 </Link>
 </div>

 <p className="text-xs text-pp-muted">
 Documents checked by SerialAV on {new Date().toISOString().slice(0, 10)}. Record
 consistency only; not an airworthiness determination.
 </p>
 </>
 );
 })()}
 </div>
 </div>
 </main>
 );
}
