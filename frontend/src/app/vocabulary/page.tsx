import { LogoutButton } from '@/features/auth/components/logout-controls';
import { DashboardGuard } from '../dashboard-guard';
import { LearningHeader } from '@/components/layout/learning-header';
import { Vocabulary } from '@/features/vocabulary/screens/vocabulary';

export default function Page() {
  return (
    <DashboardGuard>
      <div className="vocabulary-shell">
        <LearningHeader active="vocabulary" accountAction={<LogoutButton />} />
        <Vocabulary />
      </div>
    </DashboardGuard>
  );
}
