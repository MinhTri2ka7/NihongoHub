import type { Metadata } from 'next';
import { Register } from '@/features/auth/screens/register';
export const metadata: Metadata = { title: 'Đăng ký' };
export default function Page() { return <Register />; }
