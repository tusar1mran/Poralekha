import { notFound } from "next/navigation";
import { BankModuleViewerClient } from "@/components/BankModuleViewerClient";
import { getBankModule, listBankModuleSummaries } from "@/lib/bank-store";
import { getProgress } from "@/lib/data-store";

export const dynamic = "force-dynamic";

export default async function BankModulePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [module, allModules, progress] = await Promise.all([
    getBankModule(slug),
    listBankModuleSummaries(),
    getProgress(),
  ]);

  if (!module) {
    notFound();
  }

  return (
    <BankModuleViewerClient
      module={module}
      allModules={allModules}
      initialProgress={progress}
    />
  );
}
