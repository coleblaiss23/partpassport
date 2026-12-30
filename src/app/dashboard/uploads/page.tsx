import { redirect } from "next/navigation";
import { getSessionOrg } from "@/lib/sessionOrg";
import { prisma } from "@/lib/prisma";
import { PageHeader, Card, Badge } from "@/components/ui";
import { DocumentDropzone } from "@/components/uploads/DocumentDropzone";
import { canUseFeature } from "@/lib/planLimits";
import Link from "next/link";

export const dynamic = "force-dynamic";
export const metadata = { title: "Uploads | SerialAV" };

export default async function UploadsPage() {
  const org = await getSessionOrg();
  if (!org) redirect("/connect");

  const allowed = canUseFeature(org, "ocrUploads");
  const uploads = await prisma.documentUpload.findMany({
    where: { organizationId: org.id },
    orderBy: { createdAt: "desc" },
    take: 40,
  });

  return (
    <main className="mx-auto max-w-3xl space-y-8 px-4 py-10">
      <PageHeader
        title="Logbook & invoice uploads"
        subtitle="Drop scanned PDFs or images for AI/OCR extraction into the Tail Number Dashboard."
      />

      {!allowed && (
        <Card>
          <p className="text-sm text-pp-secondary">
            OCR scanning is included on Professional and Enterprise. You can still explore the
            dropzone below — uploads require an{" "}
            <Link href="/pricing" className="text-pp-pass hover:underline">
              upgraded plan
            </Link>
            .
          </p>
        </Card>
      )}

      <DocumentDropzone kind="LOGBOOK" />

      <section className="space-y-3">
        <h2 className="text-sm font-medium text-pp-text">Recent uploads</h2>
        {uploads.length === 0 ? (
          <div className="border border-pp-border bg-pp-bg p-5">
            <p className="text-sm text-pp-secondary">No uploads yet.</p>
          </div>
        ) : (
          <div className="pp-table-shell overflow-x-auto">
            <table className="pp-table">
              <thead>
                <tr>
                  <th>File</th>
                  <th>Kind</th>
                  <th>Status</th>
                  <th>When</th>
                </tr>
              </thead>
              <tbody>
                {uploads.map((u) => (
                  <tr key={u.id}>
                    <td className="font-medium text-pp-text">{u.fileName}</td>
                    <td className="text-pp-secondary">{u.kind}</td>
                    <td>
                      <Badge
                        tone={
                          u.status === "FAILED"
                            ? "red"
                            : u.status === "EXTRACTED"
                              ? "green"
                              : "slate"
                        }
                      >
                        {u.status}
                      </Badge>
                    </td>
                    <td className="pp-num">{u.createdAt.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
