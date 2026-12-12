import type {
  BankMCQQuestion,
  BankModelTest,
  BankModule,
  BankModuleSummary,
  BankOverviewData,
} from "./types";
import { COLLECTIONS, CONTENT_DOCS } from "./firestore-codec";
import { readCollection, readDocument } from "./firestore-server";

async function requireContent<T>(id: string): Promise<T> {
  const data = await readDocument<T>(COLLECTIONS.content, id);
  if (!data) {
    throw new Error(
      `Firestore-এ content/${id} পাওয়া যায়নি। অ্যাডমিন ড্যাশবোর্ড থেকে ডেটা সিড করুন।`
    );
  }
  return data;
}

export async function getBankOverview(): Promise<BankOverviewData> {
  return requireContent<BankOverviewData>(CONTENT_DOCS.bankOverview);
}

export async function listBankModules(): Promise<BankModule[]> {
  const modules = await readCollection<BankModule>(COLLECTIONS.bankModules);
  return modules.sort((a, b) => a.order - b.order);
}

export async function listBankModuleSummaries(): Promise<BankModuleSummary[]> {
  const modules = await listBankModules();
  return modules.map((m) => ({
    slug: m.slug,
    order: m.order,
    title: m.title,
    shortTitle: m.shortTitle,
    subtitle: m.subtitle,
    examWeight: m.examWeight,
    iconName: m.iconName,
    summary: m.summary,
    mcqCount: m.mcqs?.length ?? 0,
    writtenItemCount: m.writtenItems?.length ?? 0,
  }));
}

export async function getBankModule(slug: string): Promise<BankModule | null> {
  const modules = await listBankModules();
  return modules.find((m) => m.slug === slug) ?? null;
}

export async function getBankModelTests(): Promise<BankModelTest[]> {
  const data = await readDocument<{ modelTests: BankModelTest[] }>(
    COLLECTIONS.content,
    CONTENT_DOCS.bankModelTests
  );
  return data?.modelTests ?? [];
}

export async function getAllBankQuestions(): Promise<BankMCQQuestion[]> {
  const [modules, modelTests] = await Promise.all([
    listBankModules(),
    getBankModelTests(),
  ]);
  const seen = new Set<string>();
  const all: BankMCQQuestion[] = [];

  for (const mod of modules) {
    for (const q of mod.mcqs ?? []) {
      if (!seen.has(q.id)) {
        seen.add(q.id);
        all.push({ ...q, moduleSlug: q.moduleSlug ?? mod.slug });
      }
    }
  }

  for (const test of modelTests) {
    for (const q of test.questions ?? []) {
      if (!seen.has(q.id)) {
        seen.add(q.id);
        all.push({ ...q, isModelTest: true });
      }
    }
  }

  return all;
}
