'use client';

import axios from 'axios';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { FormMessage } from '@/components/shared/form-message';
import { AuthProfilePending } from '../components/auth-state';
import { useAuth } from '../hooks/use-auth';
import { useAuthRequest } from '../hooks/use-auth-request';
import { authErrorMessage } from '../services/auth-errors';
import { loadOAuthConsent, submitOAuthConsent } from '../services/oauth-consent.service';
import type { OAuthConsentDetails } from '../services/oauth-consent.service';

const scopeLabels = {
  'content:read': 'Đọc nội dung học tập',
  'content:write': 'Tạo và chỉnh sửa nội dung học tập',
  'market:read': 'Xem thống kê, sản phẩm và đơn hàng của chợ',
};

export function OAuthConsent({ requestId }: { requestId?: string }) {
  const { status, user, retryProfile, logout } = useAuth();
  const request = useAuthRequest();
  const router = useRouter();
  const [details, setDetails] = useState<OAuthConsentDetails | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!requestId) return;
    if (status === 'unauthenticated') {
      router.replace(`/login?oauthRequest=${requestId}`);
      return;
    }
    if (status !== 'authenticated' || user?.role !== 'admin') return;
    const controller = new AbortController();
    loadOAuthConsent(requestId, controller.signal).then(setDetails).catch((failure: unknown) => {
      if (controller.signal.aborted) return;
      setError(axios.isAxiosError(failure) && failure.response?.status === 400
        ? 'Yêu cầu đã hết hạn hoặc không hợp lệ. Vui lòng kết nối lại từ Codex.'
        : authErrorMessage(failure));
    });
    return () => controller.abort();
  }, [requestId, status, user?.role, router]);

  function decide(approved: boolean) {
    if (!requestId || !details) return;
    void request.run(async (signal) => {
      const destination = await submitOAuthConsent(requestId, approved, signal);
      window.location.assign(destination);
    });
  }

  return (
    <div className="auth-form-container">
      <div className="form-heading"><h1>Cấp quyền cho Codex</h1></div>
      {!requestId ? (
        <><FormMessage message="Thiếu mã yêu cầu hợp lệ. Vui lòng kết nối lại từ Codex." /><Link href="/">Về trang chủ</Link></>
      ) : status === 'profile-pending' ? (
        <AuthProfilePending error={request.error} pending={request.pending}
          onRetry={() => void request.run((signal) => retryProfile(signal))}
          onLogout={() => void request.run((signal) => logout(signal))} />
      ) : status !== 'authenticated' ? (
        <p role="status">Đang kiểm tra đăng nhập…</p>
      ) : user?.role !== 'admin' ? (
        <>
          <FormMessage message="Chỉ tài khoản quản trị viên được cấp quyền." />
          <Button pending={request.pending} onClick={() => void request.run((signal) => logout(signal))}>Đổi tài khoản</Button>
          <FormMessage message={request.error} />
        </>
      ) : error ? (
        <><FormMessage message={error} /><Link href="/">Về trang chủ</Link></>
      ) : !details ? (
        <p role="status">Đang tải quyền được yêu cầu…</p>
      ) : (
        <>
          <p><strong>{details.clientId}</strong> yêu cầu các quyền sau trên Nihongo.</p>
          <ul>{details.scopes.map((scope) => <li key={scope}>{scopeLabels[scope]}</li>)}</ul>
          <p>Ứng dụng nhận quyền<br /><span>{details.resource}</span></p>
          <FormMessage message={request.error} />
          <div className="auth-form">
            <Button pending={request.pending} onClick={() => decide(true)}>Cho phép</Button>
            <Button className="button-secondary" disabled={request.pending} onClick={() => decide(false)}>Từ chối</Button>
          </div>
        </>
      )}
    </div>
  );
}
