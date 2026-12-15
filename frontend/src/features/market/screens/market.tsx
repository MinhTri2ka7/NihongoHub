"use client";

import { useState } from "react";
import Link from "next/link";
import { LearningIcon } from "@/components/ui/learning-icon";
import { AddToCartButton } from "../components/add-to-cart-button";
import { ProductCover } from "../components/product-cover";
import { categoryLabels, formatMarketPrice } from "../data/products";
import type { MarketCategory, MarketProduct } from "../types/market";
import styles from "../market.module.css";

const filters = ["all", "ebook", "document", "exam"] as const;

export function Market({
  products,
  loadError = false,
}: {
  products: readonly MarketProduct[];
  loadError?: boolean;
}) {
  const [category, setCategory] = useState<MarketCategory | "all">("all");
  const [search, setSearch] = useState("");
  const query = search.trim().normalize("NFC").toLocaleLowerCase("vi");
  const visibleProducts = products.filter(
    (product) =>
      (category === "all" || product.category === category) &&
      `${product.title} ${product.level}`
        .normalize("NFC")
        .toLocaleLowerCase("vi")
        .includes(query),
  );

  return (
    <>
      <div className={styles.toolbar}>
        <div className={styles.filters} role="group" aria-label="Loại tài liệu">
          {filters.map((value) => (
            <button
              key={value}
              type="button"
              className={styles.filter}
              aria-pressed={category === value}
              onClick={() => setCategory(value)}
            >
              {value === "all" ? "Tất cả" : categoryLabels[value]}
            </button>
          ))}
        </div>
        <label className={styles.search}>
          <LearningIcon name="search" />
          <input
            type="search"
            aria-label="Tìm sách, tài liệu"
            placeholder="Tìm sách, tài liệu…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
      </div>
      {loadError ? (
        <div className={styles.empty} role="alert">
          <h2>Chưa tải được danh mục</h2>
          <p>Không kết nối được dữ liệu cửa hàng. Vui lòng tải lại trang.</p>
          <button
            type="button"
            className="button button-secondary"
            onClick={() => window.location.reload()}
          >
            Tải lại trang
          </button>
        </div>
      ) : visibleProducts.length ? (
        <div className={styles.products}>
          {visibleProducts.map((product) => (
            <article key={product.id} className={styles.product}>
              <Link
                href={`/market/${product.slug}`}
                aria-label={`Xem ${product.title}`}
                className={styles.coverLink}
              >
                <ProductCover product={product} />
              </Link>
              <div className={styles.productCopy}>
                <p className={styles.meta}>
                  {categoryLabels[product.category]} · {product.level} ·{" "}
                  {product.pages} trang
                </p>
                <h2>
                  <Link href={`/market/${product.slug}`}>{product.title}</Link>
                </h2>
                <strong className={styles.price}>
                  {formatMarketPrice(product.priceVnd)}
                </strong>
                <p className={styles.stockLabel}>
                  {product.stockQuantity > 0
                    ? `Còn ${product.stockQuantity} sản phẩm`
                    : "Hết hàng"}
                </p>
                <div className={styles.cardActions}>
                  <AddToCartButton
                    productId={product.id}
                    stockQuantity={product.stockQuantity}
                  />
                  <Link
                    className={styles.viewLink}
                    href={`/market/${product.slug}`}
                  >
                    Xem sách <span aria-hidden="true">↗</span>
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className={styles.empty} role="status">
          <LearningIcon name="search" />
          <h2>Chưa tìm thấy tài liệu</h2>
          <p>Thử từ khóa khác hoặc chọn lại loại tài liệu.</p>
          <button
            type="button"
            className="button button-secondary"
            onClick={() => {
              setSearch("");
              setCategory("all");
            }}
          >
            Xóa bộ lọc
          </button>
        </div>
      )}
    </>
  );
}
