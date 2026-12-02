import { LearningHeader } from '@/components/layout/learning-header';
import { Quizzes } from '@/features/quiz/screens/quizzes';
import { DashboardGuard } from '../dashboard-guard';

export default function Page() {
  return (
    <DashboardGuard>
      <div className="vocabulary-shell">
        <LearningHeader active="quizzes" />
        <Quizzes />
      </div>
    </DashboardGuard>
  );
}
