import { LogoutButton } from '@/features/auth/components/logout-controls';
import { LearningHeader } from '@/components/layout/learning-header';
import { QuizRoute } from '@/features/quiz/screens/quiz-route';
import { DashboardGuard } from '../../dashboard-guard';

export default async function Page({ params }: PageProps<'/quiz/[quizId]'>) {
  const { quizId } = await params;

  return (
    <DashboardGuard>
      <div className="vocabulary-shell">
        <LearningHeader active="quizzes" accountAction={<LogoutButton />} />
        <QuizRoute quizId={quizId} />
      </div>
    </DashboardGuard>
  );
}
