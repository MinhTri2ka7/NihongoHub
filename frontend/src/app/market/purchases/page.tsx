import type { Metadata } from 'next';
import { Purchases } from '@/features/market/screens/purchases';

export const metadata: Metadata = { title: 'Tủ sách' };

export default function Page() {
  return <Purchases />;
}
