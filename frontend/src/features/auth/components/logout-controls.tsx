'use client';

import { Button } from '@/components/ui/button';
import { FormMessage } from '@/components/shared/form-message';
import { useAuthStore } from '@/stores/auth.store';
import { useAuth } from '../hooks/use-auth';
import { useAuthRequest } from '../hooks/use-auth-request';
import Link from 'next/link';

export function LogoutButton({ retry = false, showAdminLink = true }: { retry?: boolean; showAdminLink?: boolean }) {
  const auth = useAuth();
  const request = useAuthRequest();

  async function logout() {
    await request.run(async () => {
      try {
        await auth.logout();
        useAuthStore.getState().setLogoutUnconfirmed(false);
      } catch {
        useAuthStore.getState().setLogoutUnconfirmed(true);
      }
    });
  }

  return (
    <>
      {!retry && showAdminLink && (auth.user?.role === 'admin' ? (
        <details className="profile-menu">
          <summary className="dashboard-profile" aria-label="Mở menu quản trị" title="Quản trị">T</summary>
          <div className="profile-menu-panel">
            <Link href="/admin" className="button button-secondary admin-link">Quản trị</Link>
          </div>
        </details>
      ) : (
        <Link className="dashboard-profile" href="/login" aria-label="Tài khoản">T</Link>
      ))}
      <Button type="button" className={retry ? 'button-secondary' : 'button-secondary logout-button'} pending={request.pending} onClick={() => void logout()}>
      {!retry && <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M10 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5M9 12h12m-4-4 4 4-4 4" /></svg>}
      {retry ? 'Thử đăng xuất lại' : 'Đăng xuất'}
      </Button>
    </>
  );
}

export function LogoutFeedback() {
  const unconfirmed = useAuthStore(state => state.logoutUnconfirmed);
  if (!unconfirmed) return null;
  return (
    <div className="logout-feedback">
      <FormMessage message="Đã xóa phiên trên thiết bị, nhưng máy chủ chưa xác nhận thu hồi. Vui lòng thử đăng xuất lại." />
      <LogoutButton retry />
    </div>
  );
}
