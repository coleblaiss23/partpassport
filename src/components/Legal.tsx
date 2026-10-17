import { PageShell } from "@/components/PageShell";

export type Section = { h: string; p: string[] };

export default function Legal({
  title,
  updated,
  sections,
}: {
  title: string;
  updated: string;
  sections: Section[];
}) {
  return (
    <PageShell eyebrow="Legal" title={title} subtitle={`Last updated ${updated}`} width="narrow">
      <div className="space-y-7">
        {sections.map((s, i) => (
          <section key={s.h}>
            <h2 className="text-lg font-medium text-white">
              {i + 1}. {s.h}
            </h2>
            {s.p.map((t) => (
              <p key={t} className="mt-2 text-sm leading-relaxed text-[#c8c2b8]">
                {t}
              </p>
            ))}
          </section>
        ))}
      </div>
    </PageShell>
  );
}
