import { SettingsClient } from "@/components/SettingsClient";
import { getProgress } from "@/lib/data-store";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const progress = await getProgress();
  return <SettingsClient initialProgress={progress} />;
}
