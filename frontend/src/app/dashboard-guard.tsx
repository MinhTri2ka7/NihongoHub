'use client';

import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { BrandLoadingState } from '@/components/shared/brand-loading-state';
import { Button } from '@/components/ui/button';
import { FormMessage } from '@/components/shared/form-message';
import { useAuth } from '@/features/auth/hooks/use-auth';
import { useAuthRequest } from '@/features/auth/hooks/use-auth-request';

function DelayedProfileRecovery({
  fallback,
  children,
}: {
  fallback: ReactNode;
  children: ReactNode;
}) {
  const [showRecovery, setShowRecovery] = useState(false);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => setShowRecovery(true), 5000);
    return () => window.clearTimeout(timeoutId);
  }, []);

  return showRecovery ? children : fallback;
}

export function DashboardGuard({ children }: { children: ReactNode }) {
  const auth = useAuth();
  const request = useAuthRequest();
  const router = useRouter();

  useEffect(() => {
    if (auth.status === 'unauthenticated') router.replace('/login');
  }, [auth.status, router]);

  if (auth.status === 'authenticated') return children;

  if (auth.status === 'profile-pending') {
    return (
      <DelayedProfileRecovery
        fallback={(
          <main className="dashboard-access-state" id="main-content">
            <BrandLoadingState label="Đang tải hồ sơ…" />
          </main>
        )}
      >
        <main className="dashboard-access-state" id="main-content" aria-labelledby="dashboard-access-title">
          <section className="dashboard-access-card">
            <h1 id="dashboard-access-title">Đang tải hồ sơ</h1>
            <p>Phiên đã được xác thực. Thử tải hồ sơ để mở trang chủ.</p>
            <FormMessage message={request.error} />
            <div className="dashboard-access-actions">
              <Button pending={request.pending} onClick={() => void request.run((signal) => auth.retryProfile(signal))}>Thử tải lại hồ sơ</Button>
              <Button className="button-secondary" pending={request.pending} onClick={() => void request.run((signal) => auth.logout(signal))}>Đăng xuất</Button>
            </div>
          </section>
        </main>
      </DelayedProfileRecovery>
    );
  }

  return (
    <main className="dashboard-access-state" id="main-content">
      <BrandLoadingState label={auth.status === 'unauthenticated' ? 'Đang chuyển đến đăng nhập…' : 'Đang kiểm tra phiên đăng nhập…'} />
    </main>
  );
}
