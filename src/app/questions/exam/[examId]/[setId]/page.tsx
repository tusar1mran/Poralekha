import { ExamSetClient } from "@/components/ExamSetClient";

export default async function ExamSetPage({
  params,
}: {
  params: Promise<{ examId: string; setId: string }>;
}) {
  const { examId, setId } = await params;
  return <ExamSetClient examId={decodeURIComponent(examId)} setId={decodeURIComponent(setId)} />;
}
