import type { Metadata } from "next";
import { TestHistoryClient } from "@/components/TestHistoryClient";

export const metadata: Metadata = {
  title: "পরীক্ষার ফলাফল ও ইতিহাস | পড়ালেখা",
};

export default function ResultsPage() {
  return <TestHistoryClient />;
}
