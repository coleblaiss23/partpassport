import Link from "next/link";
import { PageShell } from "@/components/PageShell";
import { Card, btnPrimary, btnSecondary } from "@/components/ui";
import { PRODUCT_NAME, PRODUCT_TAGLINE, documentsCheckedLine } from "@/lib/brand";

export const metadata = {
  title: `Developers | ${PRODUCT_NAME}`,
  description: `Connect ${PRODUCT_NAME} to your shop systems with API keys.`,
};

export default function DevelopersPage() {
  return (
    <PageShell
      eyebrow="Developers"
      title={PRODUCT_NAME}
      subtitle={`${PRODUCT_TAGLINE} Connect with a scoped API key — private signing keys never leave your side.`}
      actions={
        <>
          <Link href="/dashboard/settings/api-keys" className={btnPrimary}>
            Manage API keys
          </Link>
          <a href="/docs/API.md" className={btnSecondary}>
            Full API reference
          </a>
        </>
      }
    >
      <Card className="space-y-3">
        <h2 className="font-medium text-pp-text">Authentication</h2>
        <p className="text-sm leading-relaxed text-pp-secondary">
          Create a key under Settings → API keys, then send it on every request:
        </p>
        <pre className="overflow-x-auto border border-pp-border bg-pp-bg p-4 text-xs text-pp-text pp-track">
{`Authorization: Bearer pp_live_<48-hex-chars>`}
        </pre>
        <p className="text-sm text-pp-secondary">
          Keys are per organization. Responses from integration routes include{" "}
          <span className="pp-track text-pp-text">X-API-Version: 1</span>. Breaking changes require a
          new version and notice. Private signing keys stay in your browser vault — never POST them
          to the server.
        </p>
      </Card>

      <Card className="space-y-3">
        <h2 className="font-medium text-pp-text">Example: list organizations</h2>
        <pre className="overflow-x-auto border border-pp-border bg-pp-bg p-4 text-xs text-pp-text pp-track whitespace-pre-wrap">
{`curl -sS https://YOUR_HOST/api/organizations \\
  -H "Authorization: Bearer pp_live_…"

# → { "organizations": [{ "id": "…", "name": "…" }] }
# Header: X-API-Version: 1`}
        </pre>
      </Card>

      <Card className="space-y-3">
        <h2 className="font-medium text-pp-text">Example: prepare a part registration</h2>
        <pre className="overflow-x-auto border border-pp-border bg-pp-bg p-4 text-xs text-pp-text pp-track whitespace-pre-wrap">
{`curl -sS -X POST https://YOUR_HOST/api/parts/prepare \\
  -H "Authorization: Bearer pp_live_…" \\
  -H "Content-Type: application/json" \\
  -d '{"partNumber":"PN-1","serialNumber":"S1","description":"Bolt"}'

# Sign the returned draft offline, then POST /api/parts with { draft, signature }.`}
        </pre>
        <p className="text-xs text-pp-muted">{documentsCheckedLine()}</p>
      </Card>

      <Card className="space-y-2">
        <h2 className="font-medium text-pp-text">Docs</h2>
        <ul className="list-disc space-y-1 pl-5 text-sm text-pp-secondary">
          <li>
            <Link href="/docs/API.md" className="text-pp-amber hover:underline">
              docs/API.md
            </Link>{" "}
            — human reference, rate limits, planned changes
          </li>
          <li>
            <span className="pp-track text-pp-text">docs/openapi.yaml</span> — OpenAPI 3 contract
          </li>
          <li>
            Customer outbound webhooks are <strong className="font-medium text-pp-text">planned</strong>{" "}
            — not available yet
          </li>
        </ul>
      </Card>
    </PageShell>
  );
}
