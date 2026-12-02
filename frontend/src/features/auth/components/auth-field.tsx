import type { InputHTMLAttributes } from 'react';
import { FormField } from '@/components/ui/form-field';
import { PasswordInput } from '@/components/ui/password-input';

type AuthFieldProps = {
  name: string;
  label: string;
  pending: boolean;
  error?: string;
  hint?: string;
  type?: InputHTMLAttributes<HTMLInputElement>['type'];
  autoComplete?: InputHTMLAttributes<HTMLInputElement>['autoComplete'];
};

export function AuthField({
  name,
  label,
  pending,
  error,
  hint,
  type = 'text',
  autoComplete,
}: AuthFieldProps) {
  const isPassword = type === 'password';
  const placeholder = name === 'email'
    ? 'ban@example.com'
    : name === 'otp'
      ? '000000'
      : name === 'confirmPassword'
        ? 'Nhập lại mật khẩu'
        : 'Nhập mật khẩu của bạn';
  const inputProps: InputHTMLAttributes<HTMLInputElement> = {
    id: name,
    name,
    required: true,
    disabled: pending,
    autoComplete: autoComplete ?? (name === 'email' ? 'email' : name === 'otp' ? 'one-time-code' : 'new-password'),
    placeholder,
    maxLength: name === 'otp' ? 6 : name === 'email' ? 254 : 128,
    'aria-invalid': Boolean(error),
    'aria-describedby': [error && `${name}-error`, hint && `${name}-hint`]
      .filter(Boolean)
      .join(' ') || undefined,
  };

  return (
    <FormField id={name} label={label} error={error} hint={hint}>
      {isPassword ? (
        <PasswordInput {...inputProps} />
      ) : (
        <input
          {...inputProps}
          type={type}
          inputMode={name === 'otp' ? 'numeric' : name === 'email' ? 'email' : undefined}
          className={name === 'otp' ? 'otp-input' : ''}
        />
      )}
    </FormField>
  );
}
