# Legal review TODO (counsel)

Draft copy lives in `/terms`, `/privacy`, and `/legal`. Public pages show a **Draft** banner until counsel signs off. SerialAV checks record consistency; it does **not** determine airworthiness.

## Already drafted in product copy (for counsel to edit)

1. Terms of Service — acceptance, acceptable use, suspension, billing/trials, public registry, liability, governing-law placeholder.
2. Privacy Policy — data categories, retention, AI/Anthropic subprocessors, uploads, international-transfer note, choices.
3. Public registry disclosure — part number + serial history is public by design.
4. AI-processing disclosure — Anthropic (or successor); certificate PDFs not retained after check.
5. Document upload retention — until customer or org deletion.
6. No-airworthiness disclaimer — product does not approve parts for installation.
7. Limitation of liability — caps and aviation-adjacent loss language (counsel must harden).
8. Company identity — `NEXT_PUBLIC_COMPANY_NAME` and `NEXT_PUBLIC_CONTACT_EMAIL` must match the contracting entity.

## Counsel must still do before charging

- [ ] Sign off or rewrite `/terms` and `/privacy` (remove Draft banner in `Legal.tsx` only after sign-off).
- [ ] Confirm governing law and venue (replace placeholder in Terms § Governing law).
- [ ] Confirm international transfer mechanisms for your customer geography.
- [ ] Confirm limitation of liability and aviation-specific risk language with insurance counsel if needed.
- [ ] Verify company name / contact email in production env match the contracting entity.
- [ ] Delete this file (or mark complete) when counsel signs off.

<!-- Draft, pending counsel review — do not remove this file until counsel signs off. -->
