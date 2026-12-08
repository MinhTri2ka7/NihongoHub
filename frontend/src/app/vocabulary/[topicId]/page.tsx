import { LogoutButton } from '@/features/auth/components/logout-controls';
import { LearningHeader } from '@/components/layout/learning-header';
import { VocabularyTopicPage } from '@/features/vocabulary/screens/vocabulary-topic';
import { DashboardGuard } from '../../dashboard-guard';

export default async function Page({ params }: { params: Promise<{ topicId: string }> }) {
  const { topicId } = await params;
  return (
    <DashboardGuard>
      <div className="vocabulary-shell">
        <LearningHeader active="vocabulary" accountAction={<LogoutButton />} />
        <VocabularyTopicPage slug={topicId} />
      </div>
    </DashboardGuard>
  );
}
