'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { FormMessage } from '@/components/shared/form-message';
import { AuthField } from '../components/auth-field';
import { useAuth } from '../hooks/use-auth';
import { useAuthRequest } from '../hooks/use-auth-request';
import { useVerificationFlow } from '../hooks/use-verification-flow';
import { resetPasswordSchema } from '../schemas/auth.schema';

export function ResetPassword() {
  const auth = useAuth();
  const request = useAuthRequest();
  const flow = useVerificationFlow('reset');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [resetDone, setResetDone] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const result = resetPasswordSchema.safeParse(Object.fromEntries(new FormData(form)));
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
    await request.run(async (signal) => {
      await auth.resetPassword({ otp: result.data.otp, newPassword: result.data.newPassword }, signal);
      if (!signal.aborted) {
        form.reset();
        setResetDone(true);
      }
    });
  }

  return (
    <div className="auth-form-container">
      <div className="form-heading">
        <h1>{resetDone ? 'Mật khẩu đã được cập nhật.' : 'Mật khẩu mới'}</h1>
        <p>{resetDone ? 'Bạn có thể đăng nhập bằng mật khẩu mới.' : 'Nhập mã trong email và chọn mật khẩu mới.'}</p>
      </div>
      {resetDone ? (
        <div className="success-panel">
          <span className="success-mark" aria-hidden="true">✓</span>
          <Link className="button" href="/login">Về trang đăng nhập</Link>
        </div>
      ) : !flow.ready ? (
        <div className="empty-flow" role="status" aria-live="polite">Đang khôi phục phiên xác minh…</div>
      ) : !flow.valid ? (
        <div className="empty-flow">
          <FormMessage message="Phiên xác minh chưa có hoặc đã hết hạn. Vui lòng bắt đầu lại để nhận mã mới." />
          <Link className="button" href="/forgot-password">Yêu cầu phiên xác minh mới</Link>
        </div>
      ) : (
        <form method="post" onSubmit={submit} noValidate className="auth-form" aria-label="Đặt lại mật khẩu">
          <div className="email-delivery">
            <span>Kiểm tra hộp thư của bạn</span>
            <strong>{flow.email}</strong>
            <small>Mã có hiệu lực trong {Math.floor(flow.secondsLeft / 60)}:{String(flow.secondsLeft % 60).padStart(2, '0')}. Kiểm tra cả thư mục spam.</small>
          </div>
          <AuthField name="otp" label="Mã xác minh" pending={request.pending} error={errors.otp} />
          <AuthField name="newPassword" label="Mật khẩu mới" type="password" pending={request.pending} error={errors.newPassword} hint="Sử dụng từ 8 đến 128 ký tự." />
          <AuthField name="confirmPassword" label="Xác nhận mật khẩu" type="password" pending={request.pending} error={errors.confirmPassword} />
          <FormMessage message={request.error} />
          <Button type="submit" pending={request.pending}>Lưu mật khẩu</Button>
        </form>
      )}
      {!resetDone && <p className="form-switch"><Link href="/login">Quay lại đăng nhập</Link></p>}
    </div>
  );
}
