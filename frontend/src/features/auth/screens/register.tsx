'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { FormMessage } from '@/components/shared/form-message';
import { AuthField } from '../components/auth-field';
import { useAuth } from '../hooks/use-auth';
import { useAuthRequest } from '../hooks/use-auth-request';
import { registerSchema } from '../schemas/auth.schema';

export function Register() {
  const auth = useAuth();
  const request = useAuthRequest();
  const router = useRouter();
  const [errors, setErrors] = useState<Record<string, string>>({});

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const result = registerSchema.safeParse(Object.fromEntries(new FormData(form)));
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
      await auth.register({ email: result.data.email, password: result.data.password }, signal);
      if (!signal.aborted) router.push('/verify-email');
    });
  }

  return (
    <div className="auth-form-container">
      <div className="form-heading">
        <h1>Tạo tài khoản</h1>
        <p>Tạo tài khoản để bắt đầu học tiếng Nhật theo cách của bạn.</p>
      </div>
      <form method="post" onSubmit={submit} noValidate className="auth-form" aria-label="Tạo tài khoản">
        <AuthField name="email" label="Địa chỉ email" type="email" pending={request.pending} error={errors.email} />
        <AuthField name="password" label="Mật khẩu" type="password" pending={request.pending} error={errors.password} hint="Sử dụng từ 8 đến 128 ký tự." />
        <AuthField name="confirmPassword" label="Xác nhận mật khẩu" type="password" pending={request.pending} error={errors.confirmPassword} />
        <FormMessage message={request.error} />
        <Button type="submit" pending={request.pending}>Tạo tài khoản</Button>
      </form>
      <p className="form-switch">Đã có tài khoản? <Link href="/login">Đăng nhập</Link></p>
    </div>
  );
}
