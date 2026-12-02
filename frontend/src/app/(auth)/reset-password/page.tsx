import type { Metadata } from 'next';
import { ResetPassword } from '@/features/auth/screens/reset-password';
export const metadata: Metadata = { title: 'Đặt lại mật khẩu' };
export default function Page() { return <ResetPassword />; }
