import { NextRequest, NextResponse } from "next/server";
import { getProgress, saveProgress } from "@/lib/data-store";
import { applyProgressPatch, type ProgressPatchAction } from "@/lib/progress-utils";

export const dynamic = "force-dynamic";

const VALID_ACTIONS = new Set([
  "setTopicStatus",
  "setWeekStatus",
  "toggleBookmark",
  "saveModelTestAttempt",
  "logTyping",
  "updateSettings",
  "setBankModuleStatus",
  "toggleBankChecklist",
  "saveBankTestAttempt",
  "saveCustomTestAttempt",
  "toggleAnalysisTopic",
  "deleteTestAttempt",
  "clearTestAttempts",
]);

export async function GET() {
  try {
    const progress = await getProgress();
    return NextResponse.json({ progress });
  } catch (error) {
    return NextResponse.json(
      { error: "প্রগ্রেস ডেটা লোড করা যায়নি।", details: String(error) },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = (await req.json()) as ProgressPatchAction;
    if (!body || !VALID_ACTIONS.has(body.action)) {
      return NextResponse.json({ error: "অজানা অ্যাকশন।" }, { status: 400 });
    }

    const progress = await getProgress();
    const updated = applyProgressPatch(progress, body);
    const saved = await saveProgress(updated);
    return NextResponse.json({ progress: saved });
  } catch (error) {
    return NextResponse.json(
      { error: "প্রগ্রেস আপডেট করা যায়নি।", details: String(error) },
      { status: 500 }
    );
  }
}
