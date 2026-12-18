import { LogoutButton } from '@/features/auth/components/logout-controls';
import { LearningHeader } from '@/components/layout/learning-header';
import { Grammar } from '@/features/grammar/screens/grammar';
import { DashboardGuard } from '../../dashboard-guard';

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <DashboardGuard><div className="vocabulary-shell"><LearningHeader active="grammar" accountAction={<LogoutButton />} /><Grammar key={slug} slug={slug} /></div></DashboardGuard>;
}
