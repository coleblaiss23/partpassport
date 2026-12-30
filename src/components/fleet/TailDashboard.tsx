"use client";

import { useState } from "react";
import Link from "next/link";
import { OverviewTab, type AircraftOverview } from "./tabs/OverviewTab";
import { ActiveADsTab, type AdStatusRow } from "./tabs/ActiveADsTab";
import { LifeLimitedTab, type LlpRow } from "./tabs/LifeLimitedTab";
import { ComplianceHistoryTab } from "./tabs/ComplianceHistoryTab";
import { InvoicesTab, type InvoiceRow } from "./tabs/InvoicesTab";
import { btnSecondary } from "@/components/ui";

type TabId = "overview" | "ads" | "llp" | "history" | "invoices";

const TABS: { id: TabId; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "ads", label: "Active ADs" },
  { id: "llp", label: "Life-Limited Parts" },
  { id: "history", label: "Compliance History" },
  { id: "invoices", label: "Invoices" },
];

export function TailDashboard({
  aircraft,
  adStatuses,
  lifeLimited,
  invoices,
}: {
  aircraft: AircraftOverview;
  adStatuses: AdStatusRow[];
  lifeLimited: LlpRow[];
  invoices: InvoiceRow[];
}) {
  const [tab, setTab] = useState<TabId>("overview");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs text-pp-muted">
            <Link href="/dashboard/fleet" className="hover:text-pp-text">
              Fleet
            </Link>
            {" / "}
            Tail
          </p>
          <h1 className="pp-track mt-1 text-3xl font-semibold tracking-tight text-pp-text">
            {aircraft.tailNumber}
          </h1>
          <p className="mt-1 text-sm text-pp-secondary">
            {aircraft.make} {aircraft.model}
            {aircraft.year != null ? ` · ${aircraft.year}` : ""}
          </p>
        </div>
        <Link href="/dashboard/uploads" className={btnSecondary}>
          Upload logbook / invoice
        </Link>
      </div>

      <div
        className="inline-flex flex-wrap gap-1 border border-pp-border bg-pp-surface p-1"
        role="tablist"
      >
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`px-3 py-1.5 text-sm ${
 tab === t.id ?"bg-pp-surface-2 text-pp-text" :"text-pp-secondary hover:text-pp-text"
 }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div role="tabpanel">
        {tab === "overview" && <OverviewTab aircraft={aircraft} />}
        {tab === "ads" && <ActiveADsTab items={adStatuses} />}
        {tab === "llp" && <LifeLimitedTab items={lifeLimited} />}
        {tab === "history" && <ComplianceHistoryTab items={adStatuses} />}
        {tab === "invoices" && <InvoicesTab items={invoices} />}
      </div>
    </div>
  );
}
