import { ManageClient } from "@/components/ManageClient";
import {
  getProgress,
  getPromptTemplate,
  getStudyPlan,
  getWeek,
} from "@/lib/data-store";

export const dynamic = "force-dynamic";

export default async function ManagePage() {
  const [studyPlan, promptTemplate, progress, week3] = await Promise.all([
    getStudyPlan(),
    getPromptTemplate(),
    getProgress(),
    getWeek(3),
  ]);

  return (
    <ManageClient
      studyPlan={studyPlan}
      promptTemplate={promptTemplate}
      initialProgress={progress}
      initialWeek1={week3}
    />
  );
}
