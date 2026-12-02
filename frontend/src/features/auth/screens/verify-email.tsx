'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { FormMessage } from '@/components/shared/form-message';
import { AuthField } from '../components/auth-field';
import { AuthProfilePending, AuthSuccess } from '../components/auth-state';
import { useAuth } from '../hooks/use-auth';
import { useAuthRequest } from '../hooks/use-auth-request';
import { useVerificationFlow } from '../hooks/use-verification-flow';
import { authErrorMessage } from '../services/auth-errors';
import { otpSchema } from '../schemas/auth.schema';

export function VerifyEmail() {
  const auth = useAuth();
  const request = useAuthRequest();
  const flow = useVerificationFlow('register');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [delivery, setDelivery] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [deliveryError, setDeliveryError] = useState('');
  const sendStarted = useRef(false);
  const authenticated = auth.status === 'authenticated';
  const profilePending = auth.status === 'profile-pending';

  const sendRegistrationCode = useCallback(async () => {
    setDelivery('sending');
    setDeliveryError('');
    try {
      await auth.sendRegistrationCode();
      setDelivery('sent');
    } catch (error) {
      setDelivery('error');
      setDeliveryError(authErrorMessage(error));
    }
  }, [auth]);

  useEffect(() => {
    if (!flow.valid || sendStarted.current) return;
    sendStarted.current = true;
    void sendRegistrationCode();
  }, [flow.valid, sendRegistrationCode]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const result = otpSchema.safeParse(Object.fromEntries(new FormData(form)));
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
    await request.run((signal) => auth.verifyRegister(result.data.otp, signal));
  }

  return (
    <div className="auth-form-container">
      <div className="form-heading">
        <h2>{profilePending ? 'Tải hồ sơ' : authenticated ? 'Đăng nhập thành công' : 'Xác minh email'}</h2>
        <p>{profilePending ? 'Phiên đã được xác thực. Đang chờ thông tin tài khoản.' : authenticated ? `Chào ${auth.user?.displayName || auth.user?.email}.` : 'Nhập mã 6 chữ số trong email.'}</p>
      </div>
      {profilePending ? (
        <AuthProfilePending
          error={request.error}
          pending={request.pending}
          onRetry={() => void request.run((signal) => auth.retryProfile(signal))}
          onLogout={() => void request.run((signal) => auth.logout(signal))}
        />
      ) : authenticated ? (
        <AuthSuccess
          pending={request.pending}
          onLogout={() => void request.run((signal) => auth.logout(signal))}
        />
      ) : !flow.ready ? (
        <div className="empty-flow" role="status" aria-live="polite">Đang khôi phục phiên xác minh…</div>
      ) : !flow.valid ? (
        <div className="empty-flow">
          <FormMessage message="Phiên xác minh chưa có hoặc đã hết hạn. Vui lòng bắt đầu lại để nhận mã mới." />
          <Link className="button" href="/register">Yêu cầu phiên xác minh mới</Link>
        </div>
      ) : (
        <form method="post" onSubmit={submit} noValidate className="auth-form" aria-label="Xác minh email">
          <div className="email-delivery">
            <span>{delivery === 'sending' ? 'Đang gửi mã xác minh…' : delivery === 'sent' ? 'Mã xác minh đã được gửi' : 'Kiểm tra hộp thư của bạn'}</span>
            <strong>{flow.email}</strong>
            <small>Mã có hiệu lực trong {Math.floor(flow.secondsLeft / 60)}:{String(flow.secondsLeft % 60).padStart(2, '0')}. Kiểm tra cả thư mục spam.</small>
            {delivery === 'error' && <><FormMessage message={deliveryError} /><Button type="button" className="button-secondary" onClick={() => void sendRegistrationCode()}>Gửi lại mã</Button></>}
          </div>
          <AuthField name="otp" label="Mã xác minh" pending={request.pending} error={errors.otp} />
          <FormMessage message={request.error} />
          <Button type="submit" pending={request.pending}>Xác minh</Button>
        </form>
      )}
      {!profilePending && !authenticated && flow.valid && <p className="form-switch">Chưa nhận được mã? <Link href="/register">Bắt đầu lại</Link></p>}
      {!profilePending && !authenticated && <p className="form-switch"><Link href="/login">Quay lại đăng nhập</Link></p>}
    </div>
  );
}
