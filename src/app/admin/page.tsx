import { AdminClient } from "@/components/AdminClient";
import { getProgress } from "@/lib/data-store";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const progress = await getProgress();
  return <AdminClient initialSettings={progress.settings} />;
}
