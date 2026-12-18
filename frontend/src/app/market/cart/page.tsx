import type { Metadata } from 'next';
import { MarketCart } from '@/features/market/screens/market-cart';
import { getMarketProducts } from '@/features/market/services/market-catalog';

export const metadata: Metadata = { title: 'Giỏ hàng' };

export default async function Page() {
  const products = await getMarketProducts().catch(() => null);
  return <MarketCart products={products ?? []} loadError={products === null} />;
}
