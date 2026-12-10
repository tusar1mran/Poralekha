import { NextRequest, NextResponse } from "next/server";
import { getWeek, saveWeek } from "@/lib/data-store";
import type { WeekData } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ week: string }> }
) {
  const { week } = await context.params;
  const weekNum = Number(week);
  const data = await getWeek(weekNum);
  if (!data) {
    return NextResponse.json({ error: `সপ্তাহ ${week} পাওয়া যায়নি।` }, { status: 404 });
  }
  return NextResponse.json({ week: data });
}

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ week: string }> }
) {
  try {
    const { week } = await context.params;
    const weekNum = Number(week);
    if (!Number.isInteger(weekNum) || weekNum < 1) {
      return NextResponse.json({ error: "সঠিক সপ্তাহ নম্বর দিন।" }, { status: 400 });
    }
    const body = (await req.json()) as WeekData;
    if (!body || !Array.isArray(body.sections) || !body.modelTest) {
      return NextResponse.json({ error: "অবৈধ Week JSON ডেটা।" }, { status: 400 });
    }
    const saved = await saveWeek(weekNum, body);
    return NextResponse.json({ week: saved, message: "JSON সফলভাবে আপডেট হয়েছে।" });
  } catch (error) {
    return NextResponse.json(
      { error: "সপ্তাহ আপডেট করা যায়নি।", details: String(error) },
      { status: 500 }
    );
  }
}
