import { CustomExamClient } from "@/components/CustomExamClient";
import { getAllBankQuestions } from "@/lib/bank-store";
import { getAllQuestions } from "@/lib/data-store";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "কাস্টম মডেল টেস্ট | পড়ালেখা",
};

export default async function ExamPage() {
  const [aggregated, bankQuestions] = await Promise.all([getAllQuestions(true), getAllBankQuestions()]);

  return <CustomExamClient govtQuestions={aggregated.questions} bankQuestions={bankQuestions} />;
}
