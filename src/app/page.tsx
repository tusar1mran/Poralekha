import { DashboardClient } from "@/components/DashboardClient";
import { getProgress, getStudyPlan, listWeekSummaries } from "@/lib/data-store";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [studyPlan, weekSummaries, progress] = await Promise.all([
    getStudyPlan(),
    listWeekSummaries(),
    getProgress(),
  ]);

  return (
    <DashboardClient
      studyPlan={studyPlan}
      weekSummaries={weekSummaries}
      initialProgress={progress}
    />
  );
}
