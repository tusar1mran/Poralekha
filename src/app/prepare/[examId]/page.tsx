import { PrepareOrgClient } from "@/components/PrepareOrgClient";

export default async function PrepareOrgPage({ params }: { params: Promise<{ examId: string }> }) {
  const { examId } = await params;
  return <PrepareOrgClient examId={decodeURIComponent(examId)} />;
}
