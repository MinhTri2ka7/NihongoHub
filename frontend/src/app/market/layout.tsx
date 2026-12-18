import type { ReactNode } from 'react';
import { LearningHeader } from '@/components/layout/learning-header';
import { LogoutButton } from '@/features/auth/components/logout-controls';
import { MarketShell } from '@/features/market/components/market-shell';
import { DashboardGuard } from '../dashboard-guard';

export default function MarketLayout({ children }: { children: ReactNode }) {
  return <DashboardGuard><div className="vocabulary-shell"><LearningHeader active="market" accountAction={<LogoutButton />} /><MarketShell>{children}</MarketShell></div></DashboardGuard>;
}
