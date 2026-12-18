'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LearningIcon } from '@/components/ui/learning-icon';
import { useMarketCart } from '../hooks/use-market-cart';
import styles from '../market.module.css';

export function MarketShell({ children }: { children: ReactNode }) {
  const cart = useMarketCart();
  const pathname = usePathname();
  const itemCount = cart.items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <main className={styles.main} id="main-content">
      <div className={styles.heading}>
        <div>
          <span className={styles.eyebrow}>NIHONGO MARKET</span>
          <h1>{pathname === '/market' ? 'Chợ Nihongo' : <Link href="/market">Chợ Nihongo</Link>}</h1>
        </div>
        <nav className={styles.headerActions} aria-label="Điều hướng Chợ Nihongo">
          <Link href="/market/wallet" className={styles.toolbarLink} aria-current={pathname === '/market/wallet' ? 'page' : undefined}>
            <LearningIcon name="wallet" /> Ví của tôi
          </Link>
          <Link href="/market/purchases" className={styles.toolbarLink} aria-current={pathname === '/market/purchases' ? 'page' : undefined}>
            <LearningIcon name="lessons" /> Tủ sách
          </Link>
          <Link href="/market/cart" className={styles.toolbarLink} aria-current={pathname === '/market/cart' ? 'page' : undefined}>
            <LearningIcon name="cart" /> Giỏ hàng
            <span className={styles.cartCount} aria-live="polite" aria-atomic="true" aria-label={`${itemCount} sản phẩm trong giỏ`}>{itemCount}</span>
          </Link>
        </nav>
      </div>
      {cart.storageError && <p className={styles.storageWarning} role="alert">Không lưu được giỏ hàng trên trình duyệt. Các thay đổi hiện chỉ được giữ trong phiên này.</p>}
      {children}
      <footer className={styles.footer}>Thanh toán sản phẩm bằng số dư ví Nihongo</footer>
    </main>
  );
}
