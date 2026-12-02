import { DashboardGuard } from './dashboard-guard';
import { Dashboard } from '@/features/dashboard/screens/dashboard';

export default function Home() {
  return <DashboardGuard><Dashboard /></DashboardGuard>;
}
