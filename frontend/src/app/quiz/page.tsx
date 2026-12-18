import { LogoutButton } from '@/features/auth/components/logout-controls';
import { LearningHeader } from '@/components/layout/learning-header';
import { Quizzes } from '@/features/quiz/screens/quizzes';
import { DashboardGuard } from '../dashboard-guard';

export default function Page() {
  return (
    <DashboardGuard>
      <div className="vocabulary-shell">
        <LearningHeader active="quizzes" accountAction={<LogoutButton />} />
        <Quizzes />
      </div>
    </DashboardGuard>
  );
}
