import { NextResponse } from "next/server";
import { listBankModules } from "@/lib/bank-store";
import { getStudyPlan } from "@/lib/data-store";

export const dynamic = "force-dynamic";

// Lists the pages the service worker should keep available offline.
export async function GET() {
  try {
    const [plan, modules] = await Promise.all([getStudyPlan(), listBankModules()]);
    const urls = [
      "/",
      "/bank",
      "/questions",
      "/exam",
      "/analysis",
      "/settings",
      "/login",
      ...Array.from({ length: plan.total_weeks }, (_, i) => `/week/${i + 1}`),
      ...modules.map((m) => `/bank/${m.slug}`),
    ];
    return NextResponse.json({ urls });
  } catch (error) {
    return NextResponse.json(
      { error: "অফলাইন পেজের তালিকা তৈরি করা যায়নি।", details: String(error) },
      { status: 500 }
    );
  }
}
