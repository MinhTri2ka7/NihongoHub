import { LearningHeader } from "@/components/layout/learning-header";
import { LogoutButton } from "@/features/auth/components/logout-controls";
import { GrammarLessons } from "@/features/grammar/screens/grammar-lessons";
import { DashboardGuard } from "@/app/dashboard-guard";

export default async function Page({
  params,
}: {
  params: Promise<{ slug: string; stageId: string }>;
}) {
  const { slug, stageId } = await params;
  return (
    <DashboardGuard>
      <div className="vocabulary-shell">
        <LearningHeader active="grammar" accountAction={<LogoutButton />} />
        <GrammarLessons
          key={`${slug}:${stageId}`}
          slug={slug}
          stageId={stageId}
        />
      </div>
    </DashboardGuard>
  );
}
