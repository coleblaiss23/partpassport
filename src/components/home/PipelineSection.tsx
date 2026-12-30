"use client";

import { useEffect, useRef, useState } from "react";
import LandingCertPreview from "@/components/LandingCertPreview";

const CHAPTERS = [
  {
    title: "Read the form on arrival",
    detail:
      "Part number, serial, status, issuer, and signatures pulled from the 8130-3 so receiving can clear the PDF without another scarce inspector hour.",
  },
  {
    title: "Check the vendor list",
    detail:
      "The issuer is matched to your Approved Vendor List. A name that is not on the list does not get a soft warning — it fails before put-away.",
  },
  {
    title: "Watch for unapproved parts",
    detail:
      "The part number is checked against FAA Unapproved Parts Notices so a public hit shows up before the serial moves further into the hangar.",
  },
  {
    title: "Keep the custody trail",
    detail:
      "Inspections, repairs, and transfers are signed by your organization and linked per serial. Change one event and verification fails at that point.",
  },
];

export default function PipelineSection() {
  const [active, setActive] = useState(0);
  const refs = useRef<(HTMLElement | null)[]>([]);

  useEffect(() => {
    const nodes = refs.current.filter((n): n is HTMLElement => n != null);
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (!visible) return;
        const index = Number((visible.target as HTMLElement).dataset.index);
        if (!Number.isNaN(index)) setActive(index);
      },
      { rootMargin: "-35% 0px -45% 0px", threshold: [0.15, 0.4, 0.7] },
    );
    nodes.forEach((n) => io.observe(n));
    return () => io.disconnect();
  }, []);

  return (
    <section className="border-t border-pp-border">
      <div className="grid lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
        <div className="order-2 lg:order-1">
          {CHAPTERS.map((chapter, i) => {
            const on = i === active;
            return (
              <article
                key={chapter.title}
                data-index={i}
                ref={(node) => {
                  refs.current[i] = node;
                }}
                className="flex min-h-[78vh] flex-col justify-center border-b border-pp-border px-6 py-16 md:px-12 lg:px-16"
              >
                <p
                  className={`text-sm font-semibold transition-colors ${
                    on ? "text-pp-amber" : "text-pp-muted"
                  }`}
                >
                  Step {i + 1} of 4
                </p>
                <h2
                  className={`mt-5 max-w-xl text-4xl font-semibold leading-[0.95] tracking-[-0.04em] transition-colors sm:text-5xl md:text-6xl ${
                    on ? "text-pp-text" : "text-pp-border-strong"
                  }`}
                >
                  {chapter.title}
                </h2>
                <p className="mt-6 max-w-md text-base leading-relaxed text-pp-secondary">{chapter.detail}</p>
              </article>
            );
          })}
        </div>

        <div className="order-1 border-pp-border lg:order-2 lg:border-l">
          <div className="px-6 py-10 lg:sticky lg:top-20 lg:px-10 lg:py-16">
            <div className="mb-4 flex items-baseline justify-between gap-4">
              <p className="text-sm font-medium text-pp-secondary">Sample cleared certificate</p>
              <p className="text-sm font-semibold text-pp-amber">Step {active + 1}</p>
            </div>
            <LandingCertPreview />
            <p className="mt-4 text-sm leading-relaxed text-pp-muted">
              Same fields a receiving inspector reads on an 8130-3 — held as a plate, not a
              dashboard widget.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
