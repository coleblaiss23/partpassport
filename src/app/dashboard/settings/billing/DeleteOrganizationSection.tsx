"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Card } from "@/components/ui";

export function DeleteOrganizationSection({ orgName }: { orgName: string }) {
 const router = useRouter();
 const [confirmName, setConfirmName] = useState("");
 const [busy, setBusy] = useState(false);
 const [err, setErr] = useState("");

 async function handleDelete(e: React.FormEvent) {
 e.preventDefault();
 if (confirmName !== orgName) {
 setErr("Name does not match.");
 return;
 }
 setBusy(true);
 const r = await fetch("/api/organization/delete", {
 method: "POST",
 headers: { "Content-Type": "application/json" },
 body: JSON.stringify({ confirm: confirmName }),
 });
 if (r.ok) {
 router.push("/");
 router.refresh();
 } else {
 const j = await r.json().catch(() => ({}));
 setErr(j.error ?? "Failed");
 setBusy(false);
 }
 }

 return (
 <Card className="border-pp-danger bg-pp-danger-bg space-y-4">
 <h2 className="text-base font-semibold text-pp-danger-fg">Danger Zone</h2>
 <p className="text-sm text-pp-secondary">Permanently delete organization and all data.</p>
 <form onSubmit={handleDelete} className="space-y-3 max-w-md">
 <input
 type="text"
 value={confirmName}
 onChange={(e) => setConfirmName(e.target.value)}
 className="w-full border border-pp-border-strong bg-pp-surface px-3 py-2 text-sm text-pp-text"
 placeholder={orgName}
 />
 {err && <p className="text-xs text-pp-danger-fg">{err}</p>}
 <button type="submit" disabled={busy || confirmName !== orgName} className="bg-pp-danger px-4 py-2 text-sm text-white hover:bg-pp-danger disabled:opacity-50">
 {busy ? "Deleting..." : "Delete Organization"}
 </button>
 </form>
 </Card>
 );
}
