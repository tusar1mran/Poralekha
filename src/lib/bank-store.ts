import fs from "node:fs/promises";
import path from "node:path";
import type {
  BankMCQQuestion,
  BankModelTest,
  BankModule,
  BankModuleSummary,
  BankOverviewData,
} from "./types";

const BANK_DIR = path.join(process.cwd(), "data", "bank");
const MODULES_DIR = path.join(BANK_DIR, "modules");
const OVERVIEW_PATH = path.join(BANK_DIR, "overview.json");
const MODEL_TESTS_PATH = path.join(BANK_DIR, "model-tests.json");

async function readJsonFile<T>(filePath: string): Promise<T> {
  const raw = await fs.readFile(filePath, "utf8");
  return JSON.parse(raw) as T;
}

export async function getBankOverview(): Promise<BankOverviewData> {
  return readJsonFile<BankOverviewData>(OVERVIEW_PATH);
}

export async function listBankModules(): Promise<BankModule[]> {
  let entries: string[] = [];
  try {
    entries = await fs.readdir(MODULES_DIR);
  } catch {
    return [];
  }
  const jsonFiles = entries.filter((f) => /\.json$/i.test(f)).sort();
  const modules = await Promise.all(
    jsonFiles.map((f) => readJsonFile<BankModule>(path.join(MODULES_DIR, f)))
  );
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
  try {
    const data = await readJsonFile<{ modelTests: BankModelTest[] }>(MODEL_TESTS_PATH);
    return data.modelTests ?? [];
  } catch {
    return [];
  }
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
