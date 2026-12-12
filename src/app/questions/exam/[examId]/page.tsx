import { ExamPageClient } from "@/components/ExamPageClient";

export default async function ExamPage({ params }: { params: Promise<{ examId: string }> }) {
  const { examId } = await params;
  return <ExamPageClient examId={decodeURIComponent(examId)} />;
}
