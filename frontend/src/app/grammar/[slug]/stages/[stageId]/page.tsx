import { LearningHeader } from '@/components/layout/learning-header';
import { LogoutButton } from '@/features/auth/components/logout-controls';
import { GrammarPractice } from '@/features/grammar/screens/grammar-practice';
import { DashboardGuard } from '@/app/dashboard-guard';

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
        <GrammarPractice slug={slug} stageId={stageId} />
      </div>
    </DashboardGuard>
  );
}
