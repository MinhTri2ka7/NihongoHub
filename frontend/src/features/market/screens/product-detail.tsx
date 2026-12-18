import Link from "next/link";
import { AddToCartButton } from "../components/add-to-cart-button";
import { ProductCover } from "../components/product-cover";
import { categoryLabels, formatMarketPrice } from "../data/products";
import type { MarketProduct } from "../types/market";
import styles from "../market.module.css";

export function ProductDetail({ product }: { product: MarketProduct }) {
  return (
    <>
      <Link href="/market" className={styles.backLink}>
        ← Về chợ
      </Link>
      <div className={styles.detailLayout}>
        <ProductCover product={product} large />
        <div className={styles.detailCopy}>
          <div className={styles.tags}>
            <span>{categoryLabels[product.category]}</span>
            <span>JLPT {product.level}</span>
          </div>
          <h2>{product.title}</h2>
          <p>{product.description}</p>
          <dl className={styles.specs}>
            <div>
              <dt>Số trang</dt>
              <dd>{product.pages}</dd>
            </div>
            <div>
              <dt>Định dạng</dt>
              <dd>PDF</dd>
            </div>
            <div>
              <dt>Ngôn ngữ</dt>
              <dd>Việt / Nhật</dd>
            </div>
          </dl>
          <strong className={styles.detailPrice}>
            {formatMarketPrice(product.priceVnd)}
          </strong>
          <p className={styles.stockLabel}>
            {product.stockQuantity > 0
              ? `Còn ${product.stockQuantity} sản phẩm`
              : "Hết hàng"}
          </p>
          <div className={styles.detailActions}>
            <AddToCartButton
              productId={product.id}
              stockQuantity={product.stockQuantity}
            />
            <Link href="/market/cart" className="button button-secondary">
              Xem giỏ hàng
            </Link>
          </div>
          <p className={styles.note}>
            Sản phẩm minh họa, hiện chưa mở thanh toán hoặc tải tài liệu.
          </p>
        </div>
      </div>
      <section
        className={styles.description}
        aria-labelledby="book-contents-title"
      >
        <h2 id="book-contents-title">Bên trong cuốn sách</h2>
        <ul>
          {product.contents.map((content) => (
            <li key={content}>{content}</li>
          ))}
        </ul>
      </section>
    </>
  );
}
