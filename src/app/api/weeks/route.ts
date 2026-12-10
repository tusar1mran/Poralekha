import { NextRequest, NextResponse } from "next/server";
import { listWeekSummaries, saveWeek } from "@/lib/data-store";
import type { WeekData } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const weeks = await listWeekSummaries();
    return NextResponse.json({ weeks });
  } catch (error) {
    return NextResponse.json(
      { error: "সপ্তাহের তালিকা লোড করা যায়নি।", details: String(error) },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as WeekData;
    if (
      !body ||
      typeof body.week !== "number" ||
      !Array.isArray(body.sections) ||
      !body.modelTest ||
      !Array.isArray(body.modelTest.questions)
    ) {
      return NextResponse.json(
        { error: "অবৈধ Week JSON ফরম্যাট। week, sections এবং modelTest থাকা আবশ্যক।" },
        { status: 400 }
      );
    }

    const saved = await saveWeek(body.week, body);
    return NextResponse.json({ week: saved, message: "সপ্তাহের JSON সফলভাবে সংরক্ষিত হয়েছে।" });
  } catch (error) {
    return NextResponse.json(
      { error: "সপ্তাহের JSON সেভ করা যায়নি।", details: String(error) },
      { status: 500 }
    );
  }
}
