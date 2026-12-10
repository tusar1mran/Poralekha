import { NextRequest, NextResponse } from "next/server";
import { deleteQuestion, updateQuestion } from "@/lib/data-store";
import type { MCQQuestion } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ week: string; questionId: string }> }
) {
  try {
    const { week, questionId } = await context.params;
    const weekNum = Number(week);
    const updates = (await req.json()) as Partial<MCQQuestion>;

    const updated = await updateQuestion(weekNum, questionId, updates);
    if (!updated) {
      return NextResponse.json({ error: "প্রশ্নটি পাওয়া যায়নি।" }, { status: 404 });
    }
    return NextResponse.json({ question: updated, message: "প্রশ্ন সফলভাবে সংশোধন করা হয়েছে।" });
  } catch (error) {
    return NextResponse.json(
      { error: "প্রশ্ন আপডেট করতে সমস্যা হয়েছে।", details: String(error) },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ week: string; questionId: string }> }
) {
  try {
    const { week, questionId } = await context.params;
    const weekNum = Number(week);
    const removed = await deleteQuestion(weekNum, questionId);
    if (!removed) {
      return NextResponse.json({ error: "প্রশ্নটি পাওয়া যায়নি।" }, { status: 404 });
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json(
      { error: "প্রশ্ন মুছে ফেলা যায়নি।", details: String(error) },
      { status: 500 }
    );
  }
}
