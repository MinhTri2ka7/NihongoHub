"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { FormMessage } from "@/components/shared/form-message";
import { AuthField } from "../components/auth-field";
import { useAuth } from "../hooks/use-auth";
import { useAuthRequest } from "../hooks/use-auth-request";
import { forgotPasswordSchema } from "../schemas/auth.schema";

export function ForgotPassword() {
  const auth = useAuth();
  const request = useAuthRequest();
  const router = useRouter();
  const [errors, setErrors] = useState<Record<string, string>>({});

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const result = forgotPasswordSchema.safeParse(
      Object.fromEntries(new FormData(form)),
    );
    if (!result.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of result.error.issues) {
        nextErrors[String(issue.path[0])] ??= issue.message;
      }
      setErrors(nextErrors);
      form
        .querySelector<HTMLInputElement>(
          `[name="${Object.keys(nextErrors)[0]}"]`,
        )
        ?.focus();
      return;
    }

    setErrors({});
    await request.run(async (signal) => {
      await auth.requestPasswordReset(result.data.email, signal);
      if (!signal.aborted) router.push("/reset-password");
    });
  }

  return (
    <div className="auth-form-container">
      <div className="form-heading">
        <h1>Quên mật khẩu?</h1>
        <p>Nhập email để bắt đầu khôi phục mật khẩu.</p>
      </div>
      <form
        method="post"
        onSubmit={submit}
        noValidate
        className="auth-form"
        aria-label="Quên mật khẩu"
      >
        <AuthField
          name="email"
          label="Địa chỉ email"
          type="email"
          pending={request.pending}
          error={errors.email}
        />
        <FormMessage message={request.error} />
        <Button type="submit" pending={request.pending}>
          Gửi mã khôi phục
        </Button>
        <p className="privacy-note">
          Nếu email có tài khoản, hướng dẫn khôi phục sẽ được gửi tới hộp thư.
        </p>
      </form>
      <p className="form-switch">
        <Link href="/login">Quay lại đăng nhập</Link>
      </p>
    </div>
  );
}
