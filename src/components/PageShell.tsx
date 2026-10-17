import type { ReactNode } from "react";
import { PageHeader } from "@/components/ui";

const WIDTH = {
  wide: "mx-auto max-w-6xl px-6 py-12 md:px-12",
  form: "mx-auto max-w-md px-6 py-12 md:px-12",
  narrow: "mx-auto max-w-2xl px-6 py-12 md:px-12",
} as const;

export function PageShell({
  eyebrow,
  title,
  subtitle,
  actions,
  width = "wide",
  children,
}: {
  eyebrow: string;
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  width?: keyof typeof WIDTH;
  children?: ReactNode;
}) {
  return (
    <main className={`${WIDTH[width]} space-y-8`}>
      <div>
        <p className="pp-track text-[11px] uppercase tracking-[0.32em] text-[#c4893a]">{eyebrow}</p>
        <div className="mt-3">
          <PageHeader title={title} subtitle={subtitle} actions={actions} />
        </div>
      </div>
      {children}
    </main>
  );
}
