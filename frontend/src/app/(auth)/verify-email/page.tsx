import type { Metadata } from 'next';
import { VerifyEmail } from '@/features/auth/screens/verify-email';
export const metadata: Metadata = { title: 'Xác minh email' };
export default function Page() { return <VerifyEmail />; }
