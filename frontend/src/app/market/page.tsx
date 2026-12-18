import type { Metadata } from 'next';
import { Market } from '@/features/market/screens/market';
import { getMarketProducts } from '@/features/market/services/market-catalog';

export const metadata: Metadata = { title: 'Chợ Nihongo' };

export default async function Page() {
  const products = await getMarketProducts().catch(() => null);
  return products ? <Market products={products} /> : <Market products={[]} loadError />;
}
