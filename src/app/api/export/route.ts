import { NextResponse } from "next/server";
import { getProgress, getPromptTemplate, getStudyPlan, listAllWeeks } from "@/lib/data-store";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [studyPlan, weeks, progress, promptTemplate] = await Promise.all([
      getStudyPlan(),
      listAllWeeks(),
      getProgress(),
      getPromptTemplate(),
    ]);
    const payload = {
      exportedAt: new Date().toISOString(),
      studyPlan,
      promptTemplate,
      progress,
      weeks,
    };
    return new NextResponse(JSON.stringify(payload, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="poralekha-backup-${new Date()
          .toISOString()
          .slice(0, 10)}.json"`,
      },
    });
  } catch (error) {
    return NextResponse.json(
      { error: "ব্যাকআপ এক্সপোর্ট করা যায়নি।", details: String(error) },
      { status: 500 }
    );
  }
}
