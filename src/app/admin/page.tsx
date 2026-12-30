import AdminConsole from "./AdminConsole";

export const dynamic = "force-dynamic";
export const metadata = {
 title: "Admin | SerialAV",
 robots: { index: false, follow: false },
};

export default function AdminPage() {
 return <AdminConsole />;
}
