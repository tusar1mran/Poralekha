import { BankHubClient } from "@/components/BankHubClient";
import {
  getAllBankQuestions,
  getBankModelTests,
  getBankOverview,
  listBankModuleSummaries,
} from "@/lib/bank-store";
import { getProgress } from "@/lib/data-store";

export const dynamic = "force-dynamic";

export default async function BankPage() {
  const [overview, modules, modelTests, allQuestions, progress] = await Promise.all([
    getBankOverview(),
    listBankModuleSummaries(),
    getBankModelTests(),
    getAllBankQuestions(),
    getProgress(),
  ]);

  return (
    <BankHubClient
      overview={overview}
      modules={modules}
      modelTests={modelTests}
      allQuestions={allQuestions}
      initialProgress={progress}
    />
  );
}
