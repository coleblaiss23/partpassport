"use client";

interface AvlWarningBadgeProps {
  isOnAvl: boolean;
  warning: string | null;
  matchedSupplierName?: string | null;
  severity?: "clear" | "amber" | "red";
  className?: string;
  size?: "sm" | "md";
}

/**
 * Explicit visual pass/fail for Block 4 AVL cross-reference.
 * Quiet left-rule callout — no nested status chips.
 */
export function AvlWarningBadge({
  isOnAvl,
  warning,
  matchedSupplierName,
  severity,
  className = "",
  size = "md",
}: AvlWarningBadgeProps) {
  const sizeCls = size === "sm" ? "text-xs py-2 pl-3 pr-3" : "text-sm py-2.5 pl-4 pr-4";
  const tone = severity ?? (isOnAvl ? "clear" : "red");

  if (tone === "clear" || isOnAvl) {
    return (
      <div
        className={`w-full border-l-2 border-l-pp-pass bg-pp-surface ${sizeCls} ${className}`}
        role="status"
        aria-label="AVL Pass"
      >
        <p className="text-xs font-medium text-pp-pass">AVL pass</p>
        <p className="mt-0.5 font-medium text-pp-text">
          On Approved Vendor List
          {matchedSupplierName ? ` — ${matchedSupplierName}` : ""}
        </p>
      </div>
    );
  }

  const isAmber = tone === "amber";
  const rule = isAmber ? "border-l-pp-warn" : "border-l-pp-danger";
  const label = isAmber ? "text-pp-warn" : "text-pp-danger";
  const body = isAmber ? "text-pp-warn-fg" : "text-pp-danger-fg";

  return (
    <div
      className={`w-full border-l-2 bg-pp-surface ${rule} ${sizeCls} ${body} ${className}`}
      role="alert"
      aria-label={isAmber ? "AVL Warning" : "AVL Fail"}
      title={warning ?? "Vendor not found on current Approved Vendor List"}
    >
      <p className={`text-xs font-medium ${label}`}>
        {isAmber ? "AVL warning" : "AVL fail"}
      </p>
      <p className="mt-0.5 font-medium leading-snug">
        {warning ?? "Warning: Vendor not active on current AVL"}
      </p>
    </div>
  );
}
