import { Suspense } from 'react';
import { AdminWallet } from '@/features/admin/screens/wallet';
export default function Page() { return <Suspense fallback={<p>Đang tải thông tin ví…</p>}><AdminWallet /></Suspense>; }
