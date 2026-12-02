import type { Metadata } from 'next';
import { Login } from '@/features/auth/screens/login';
export const metadata: Metadata = { title: 'Đăng nhập' };
export default function Page() { return <Login />; }
