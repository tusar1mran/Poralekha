import { QuestionBankClient } from "@/components/QuestionBankClient";
import { getAllQuestions, getProgress } from "@/lib/data-store";

export const dynamic = "force-dynamic";

export default async function QuestionsPage() {
  const [aggregated, progress] = await Promise.all([
    getAllQuestions(true),
    getProgress(),
  ]);

  return (
    <QuestionBankClient
      initialQuestions={aggregated.questions}
      initialFacets={aggregated.facets}
      initialProgress={progress}
    />
  );
}
