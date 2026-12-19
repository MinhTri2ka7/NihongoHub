'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { BrandLoadingState } from '@/components/shared/brand-loading-state';
import { Button } from '@/components/ui/button';
import { FormMessage } from '@/components/shared/form-message';
import { AuthField } from '../components/auth-field';
import { LogoutFeedback } from '../components/logout-controls';
import { AuthProfilePending } from '../components/auth-state';
import { useAuth } from '../hooks/use-auth';
import { useAuthRequest } from '../hooks/use-auth-request';
import { loginSchema } from '../schemas/auth.schema';

export function Login({ oauthRequestId }: { oauthRequestId?: string }) {
  const auth = useAuth();
  const request = useAuthRequest();
  const router = useRouter();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const authenticated = auth.status === 'authenticated';
  const profilePending = auth.status === 'profile-pending';

  useEffect(() => {
    if (authenticated) {
      router.replace(oauthRequestId ? `/oauth/consent?requestId=${oauthRequestId}` : '/');
    }
  }, [authenticated, oauthRequestId, router]);

  if (authenticated) {
    return (
      <div className="auth-form-container">
        <BrandLoadingState label="Đang mở trang chủ…" />
      </div>
    );
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const result = loginSchema.safeParse(Object.fromEntries(new FormData(form)));
    if (!result.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of result.error.issues) {
        nextErrors[String(issue.path[0])] ??= issue.message;
      }
      setErrors(nextErrors);
      form.querySelector<HTMLInputElement>(`[name="${Object.keys(nextErrors)[0]}"]`)?.focus();
      return;
    }

    setErrors({});
    await request.run((signal) => auth.login(result.data, signal));
  }

  return (
    <div className="auth-form-container">
      <div className="form-heading">
        <h1>{profilePending ? 'Tải hồ sơ' : 'Đăng nhập'}</h1>
        <p>{profilePending ? 'Đã xác thực. Chưa tải được hồ sơ.' : 'Chào mừng bạn trở lại. Cùng tiếp tục học tiếng Nhật nhé!'}</p>
      </div>
      <LogoutFeedback />
      {profilePending ? (
        <AuthProfilePending
          error={request.error}
          pending={request.pending}
          onRetry={() => void request.run((signal) => auth.retryProfile(signal))}
          onLogout={() => void request.run((signal) => auth.logout(signal))}
        />
      ) : (
        <form method="post" onSubmit={submit} noValidate className="auth-form" aria-label="Đăng nhập">
          <AuthField name="email" label="Địa chỉ email" type="email" pending={request.pending} error={errors.email} />
          <AuthField name="password" label="Mật khẩu" type="password" autoComplete="current-password" pending={request.pending} error={errors.password} />
          <div className="form-options"><Link href="/forgot-password">Quên mật khẩu?</Link></div>
          <FormMessage message={request.error} />
          <Button type="submit" pending={request.pending}>Đăng nhập</Button>
        </form>
      )}
      {!profilePending && <p className="form-switch">Chưa có tài khoản? <Link href="/register">Đăng ký</Link></p>}
    </div>
  );
}
