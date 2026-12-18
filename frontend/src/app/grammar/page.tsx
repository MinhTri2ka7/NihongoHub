import { LogoutButton } from '@/features/auth/components/logout-controls';
import { LearningHeader } from '@/components/layout/learning-header';
import { Grammar } from '@/features/grammar/screens/grammar';
import { DashboardGuard } from '../dashboard-guard';

export default function Page() {
  return <DashboardGuard><div className="vocabulary-shell"><LearningHeader active="grammar" accountAction={<LogoutButton />} /><Grammar /></div></DashboardGuard>;
}
