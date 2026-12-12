import { NextResponse } from "next/server";
import { listWeekSummaries } from "@/lib/data-store";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const weeks = await listWeekSummaries();
    return NextResponse.json({ weeks });
  } catch (error) {
    return NextResponse.json(
      { error: "সপ্তাহের তালিকা লোড করা যায়নি।", details: String(error) },
      { status: 500 }
    );
  }
}
