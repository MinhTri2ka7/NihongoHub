import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { FormMessage } from '@/components/shared/form-message';

export function AuthProfilePending({
  error,
  pending,
  onRetry,
  onLogout,
}: {
  error: string;
  pending: boolean;
  onRetry: () => void;
  onLogout: () => void;
}) {
  return (
    <div className="success-panel">
      <FormMessage message={error} />
      <Button pending={pending} onClick={onRetry}>Thử tải lại hồ sơ</Button>
      <Button className="button-secondary" pending={pending} onClick={onLogout}>Đăng xuất</Button>
    </div>
  );
}

export function AuthSuccess({
  pending,
  onLogout,
}: {
  pending: boolean;
  onLogout: () => void;
}) {
  return (
    <div className="success-panel">
      <span className="success-mark" aria-hidden="true">✓</span>
      <h3>Rất vui được gặp bạn!</h3>
      <p>Tài khoản đã được xác thực với máy chủ.</p>
      <Link className="button" href="/">Về trang chủ</Link>
      <Button className="button-secondary" pending={pending} onClick={onLogout}>Đăng xuất</Button>
    </div>
  );
}
