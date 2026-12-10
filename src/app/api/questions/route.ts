import { NextRequest, NextResponse } from "next/server";
import { getAllQuestions, getProgress } from "@/lib/data-store";
import { toBanglaDigits, toEnglishDigits } from "@/lib/format";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const includeModelTest = searchParams.get("includeModelTest") !== "false";
    const subject = searchParams.get("subject")?.trim() || "";
    const topic = searchParams.get("topic")?.trim() || "";
    const yearParam = searchParams.get("year")?.trim() || "";
    const examCategory = searchParams.get("examCategory")?.trim() || "";
    const examOrg = searchParams.get("examOrg")?.trim() || "";
    const weekParam = searchParams.get("week")?.trim() || "";
    const bookmarkedOnly = searchParams.get("bookmarkedOnly") === "true";
    const q = searchParams.get("q")?.trim().toLowerCase() || "";

    const [allData, progress] = await Promise.all([
      getAllQuestions(includeModelTest),
      getProgress(),
    ]);

    const bookmarkSet = new Set(progress.bookmarks);

    let filtered = allData.questions;

    if (subject) {
      filtered = filtered.filter((item) => item.subject === subject);
    }
    if (topic) {
      filtered = filtered.filter((item) => item.topic === topic);
    }
    if (yearParam) {
      const yearNum = Number(toEnglishDigits(yearParam));
      if (!Number.isNaN(yearNum)) {
        filtered = filtered.filter((item) => Number(item.year) === yearNum);
      }
    }
    if (examCategory) {
      filtered = filtered.filter((item) => item.examCategory === examCategory);
    }
    if (examOrg) {
      filtered = filtered.filter((item) => item.examOrg === examOrg);
    }
    if (weekParam) {
      const weekNum = Number(toEnglishDigits(weekParam));
      if (!Number.isNaN(weekNum)) {
        filtered = filtered.filter((item) => item.week === weekNum);
      }
    }
    if (bookmarkedOnly) {
      filtered = filtered.filter((item) => bookmarkSet.has(item.id));
    }
    if (q) {
      const qEn = toEnglishDigits(q);
      const qBn = toBanglaDigits(q);
      filtered = filtered.filter((item) => {
        const hay = [
          item.question,
          item.topic,
          item.examOrg,
          item.examCategory,
          item.explanation,
          item.options.ক,
          item.options.খ,
          item.options.গ,
          item.options.ঘ,
          String(item.year),
          toBanglaDigits(item.year),
        ]
          .join(" ")
          .toLowerCase();
        return hay.includes(q) || hay.includes(qEn) || hay.includes(qBn);
      });
    }

    return NextResponse.json({
      questions: filtered,
      total: filtered.length,
      facets: allData.facets,
    });
  } catch (error) {
    return NextResponse.json(
      { error: "প্রশ্নব্যাংক লোড করা যায়নি।", details: String(error) },
      { status: 500 }
    );
  }
}
