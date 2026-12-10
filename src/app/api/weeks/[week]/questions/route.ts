import { NextRequest, NextResponse } from "next/server";
import { addQuestion } from "@/lib/data-store";
import type { MCQQuestion, SubjectKey } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ week: string }> }
) {
  try {
    const { week } = await context.params;
    const weekNum = Number(week);
    const body = (await req.json()) as {
      target?: "section" | "modelTest";
      sectionKey?: SubjectKey;
      question: Omit<MCQQuestion, "id" | "week"> & { id?: string };
    };

    if (!body?.question?.question || !body?.question?.options || !body?.question?.correctAnswer) {
      return NextResponse.json(
        { error: "প্রশ্ন, চারটি অপশন এবং সঠিক উত্তর প্রদান করা আবশ্যক।" },
        { status: 400 }
      );
    }

    const target = body.target ?? "section";
    const sectionKey = body.sectionKey ?? body.question.subject ?? "bangla";
    const created = await addQuestion(weekNum, target, sectionKey, body.question);
    return NextResponse.json({ question: created }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: "নতুন প্রশ্ন যোগ করা যায়নি।", details: String(error) },
      { status: 500 }
    );
  }
}
