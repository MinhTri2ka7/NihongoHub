import { LogoutButton } from '@/features/auth/components/logout-controls';
import { LearningHeader } from '@/components/layout/learning-header';
import { StageGamesPage } from '@/features/vocabulary-games/screens/stage-games';
import { DashboardGuard } from '../../../../dashboard-guard';

export default async function Page({ params }: { params: Promise<{ topicId: string; stageId: string }> }) {
  const { topicId, stageId } = await params;
  return <DashboardGuard><div className="vocabulary-shell"><LearningHeader active="vocabulary" accountAction={<LogoutButton />} /><StageGamesPage slug={topicId} stageId={stageId} /></div></DashboardGuard>;
}
