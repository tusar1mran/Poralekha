import { NextResponse } from "next/server";
import {
  getProgress,
  getPromptTemplate,
  getStudyPlan,
  listWeekSummaries,
} from "@/lib/data-store";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [studyPlan, weekSummaries, progress, promptTemplate] = await Promise.all([
      getStudyPlan(),
      listWeekSummaries(),
      getProgress(),
      getPromptTemplate(),
    ]);
    return NextResponse.json({
      studyPlan,
      weekSummaries,
      progress,
      promptTemplate,
    });
  } catch (error) {
    return NextResponse.json(
      { error: "স্টাডি প্ল্যান লোড করা যায়নি।", details: String(error) },
      { status: 500 }
    );
  }
}
