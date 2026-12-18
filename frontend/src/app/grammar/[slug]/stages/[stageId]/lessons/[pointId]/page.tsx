import { LearningHeader } from "@/components/layout/learning-header";
import { LogoutButton } from "@/features/auth/components/logout-controls";
import { GrammarLesson } from "@/features/grammar/screens/grammar-lesson";
import { DashboardGuard } from "@/app/dashboard-guard";

export default async function Page({
  params,
}: {
  params: Promise<{ slug: string; stageId: string; pointId: string }>;
}) {
  const { slug, stageId, pointId } = await params;
  return (
    <DashboardGuard>
      <div className="vocabulary-shell">
        <LearningHeader active="grammar" accountAction={<LogoutButton />} />
        <GrammarLesson
          key={`${slug}:${stageId}:${pointId}`}
          slug={slug}
          stageId={stageId}
          pointId={pointId}
        />
      </div>
    </DashboardGuard>
  );
}
