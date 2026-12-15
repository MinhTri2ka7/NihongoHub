import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { getMarketProduct } from '@/features/market/services/market-catalog';
import { ProductDetail } from '@/features/market/screens/product-detail';
import type { MarketProduct } from '@/features/market/types/market';
import styles from '@/features/market/market.module.css';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const product = await getMarketProduct(slug).catch(() => null);
  return { title: product?.title ?? 'Không tìm thấy tài liệu' };
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  let product: MarketProduct | null;
  try {
    product = await getMarketProduct(slug);
  } catch {
    return <section className={styles.empty} role="alert"><h2>Chưa tải được tài liệu</h2><p>Không kết nối được danh mục. Hãy thử lại sau.</p><Link href="/market" className="button button-secondary">Về Chợ Nihongo</Link></section>;
  }
  if (!product) notFound();
  return <ProductDetail product={product} />;
}
