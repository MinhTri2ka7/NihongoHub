import Image from 'next/image';
import type { MarketProduct } from '../types/market';
import styles from '../market.module.css';

export function ProductCover({ product, large = false }: { product: MarketProduct; large?: boolean }) {
  return (
    <div className={`${styles.coverStage} ${large ? styles.largeCover : ''}`}>
      {product.coverImagePath ? (
        <Image
          src={product.coverImagePath}
          alt={`Bìa ${product.title}`}
          width={640}
          height={900}
          sizes={large ? '(max-width: 800px) 100vw, 42vw' : '(max-width: 640px) 100vw, 33vw'}
          unoptimized
          className={styles.coverImage}
        />
      ) : (
        <div className={styles.coverFallback} aria-label={`Bìa ${product.title}`}>
          <span>NIHONGO LIBRARY</span>
          <strong lang="ja">{product.japaneseTitle}</strong>
        </div>
      )}
    </div>
  );
}
