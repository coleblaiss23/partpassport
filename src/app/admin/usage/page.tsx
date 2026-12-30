import UsageClient from "./UsageClient";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Usage | SerialAV Admin",
  robots: { index: false, follow: false },
};

export default function AdminUsagePage() {
  return <UsageClient />;
}
