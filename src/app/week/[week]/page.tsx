import { notFound } from "next/navigation";
import { WeekViewerClient } from "@/components/WeekViewerClient";
import {
  getProgress,
  getPromptTemplate,
  getStudyPlan,
  getWeek,
} from "@/lib/data-store";

export const dynamic = "force-dynamic";

export default async function WeekPage({
  params,
}: {
  params: Promise<{ week: string }>;
}) {
  const { week } = await params;
  const weekNum = Number(week);
  const [weekData, progress, studyPlan, promptTemplate] = await Promise.all([
    getWeek(weekNum),
    getProgress(),
    getStudyPlan(),
    getPromptTemplate(),
  ]);

  if (!weekData) {
    notFound();
  }

  return (
    <WeekViewerClient
      initialWeek={weekData}
      initialProgress={progress}
      studyPlan={studyPlan}
      promptTemplate={promptTemplate}
    />
  );
}
