import { PageShell } from "@/components/PageShell";
import { bannerWarn } from "@/components/ui";

export type Section = { h: string; p: string[] };

export default function Legal({
  title,
  updated,
  sections,
  draft = true,
}: {
  title: string;
  updated: string;
  sections: Section[];
  /** Until counsel signs off — keep true in production copy. */
  draft?: boolean;
}) {
  return (
    <PageShell eyebrow="Legal" title={title} subtitle={`Last updated ${updated}`} width="narrow">
      {draft ? (
        <div className={bannerWarn}>
          <p className="text-xs font-medium text-pp-warn">Draft</p>
          <p className="mt-2 text-sm leading-relaxed">
            Pending counsel review. Do not treat this page as final contracting language until your
            attorney signs off. Set{" "}
            <span className="pp-track text-pp-text">NEXT_PUBLIC_COMPANY_NAME</span> and{" "}
            <span className="pp-track text-pp-text">NEXT_PUBLIC_CONTACT_EMAIL</span> to the real
            contracting entity before charging customers.
          </p>
        </div>
      ) : null}
      <div className="space-y-8">
        {sections.map((s, i) => (
          <section key={s.h} className="border-t border-pp-border pt-6 first:border-t-0 first:pt-0">
            <h2 className="text-2xl leading-tight text-pp-text">
              <span className="pp-track mr-2 text-[11px] tracking-[0.22em] text-pp-amber">
                {String(i + 1).padStart(2, "0")}
              </span>
              {s.h}
            </h2>
            {s.p.map((t) => (
              <p key={t} className="mt-3 text-sm leading-relaxed text-pp-secondary">
                {t}
              </p>
            ))}
          </section>
        ))}
      </div>
    </PageShell>
  );
}
