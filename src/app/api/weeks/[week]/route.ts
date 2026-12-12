import { NextRequest, NextResponse } from "next/server";
import { getWeek } from "@/lib/data-store";

export const dynamic = "force-dynamic";

// Read-only. Content is edited by admins directly in Firestore (see /admin).
export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ week: string }> }
) {
  const { week } = await context.params;
  const weekNum = Number(week);
  const data = await getWeek(weekNum);
  if (!data) {
    return NextResponse.json({ error: `সপ্তাহ ${week} পাওয়া যায়নি।` }, { status: 404 });
  }
  return NextResponse.json({ week: data });
}
