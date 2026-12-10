import { NextResponse } from "next/server";
import {
  getBankModelTests,
  getBankOverview,
  listBankModules,
} from "@/lib/bank-store";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [overview, modules, modelTests] = await Promise.all([
      getBankOverview(),
      listBankModules(),
      getBankModelTests(),
    ]);
    return NextResponse.json({ overview, modules, modelTests });
  } catch (error) {
    return NextResponse.json(
      { error: "ব্যাংক প্রস্তুতি ডেটা লোড করা যায়নি।", details: String(error) },
      { status: 500 }
    );
  }
}
