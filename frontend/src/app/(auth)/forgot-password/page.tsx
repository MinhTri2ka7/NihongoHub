import type { Metadata } from 'next';
import { ForgotPassword } from '@/features/auth/screens/forgot-password';
export const metadata: Metadata = { title: 'Quên mật khẩu' };
export default function Page() { return <ForgotPassword />; }
