import { TopicAnalysisClient } from "@/components/TopicAnalysisClient";
import { getProgress, getTopicAnalysis } from "@/lib/data-store";

export const dynamic = "force-dynamic";

export default async function AnalysisPage() {
  const [analysisData, progress] = await Promise.all([
    getTopicAnalysis(),
    getProgress(),
  ]);

  return <TopicAnalysisClient data={analysisData} initialProgress={progress} />;
}
