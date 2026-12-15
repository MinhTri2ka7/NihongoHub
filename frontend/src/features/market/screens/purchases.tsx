"use client";

import Link from "next/link";
import { LearningIcon } from "@/components/ui/learning-icon";
import { usePurchases } from "../hooks/use-purchases";
import styles from "../market.module.css";
import { BookDownloadButton } from "../components/book-download-button";

export function Purchases() {
  const { items, loading, error, reload } = usePurchases();
  return (
    <>
      <Link className={styles.backLink} href="/market">
        ← Về chợ
      </Link>
      <h2 className={styles.sectionTitle}>Tủ sách của tôi</h2>
      {loading ? (
        <p role="status">Đang tải tủ sách…</p>
      ) : error ? (
        <div className={styles.empty} role="alert">
          <h3>Chưa tải được tủ sách</h3>
          <p>Kiểm tra kết nối rồi thử lại.</p>
          <button
            className="button button-secondary"
            onClick={reload}
            type="button"
          >
            Thử tải lại
          </button>
        </div>
      ) : items.length ? (
        <ul className={styles.purchasesList}>
          {items.map((item) => (
            <li className={styles.purchaseCard} key={item.productId}>
              <LearningIcon name="lessons" />
              <div className={styles.purchaseCopy}>
                <h3>{item.productTitle}</h3>
                {item.purchasedAt && (
                  <time dateTime={item.purchasedAt}>
                    Đã mua{" "}
                    {new Date(item.purchasedAt).toLocaleDateString("vi-VN")}
                  </time>
                )}
              </div>
              {item.bookFileId ? (
                <BookDownloadButton fileId={item.bookFileId} />
              ) : item.bookUrl ? (
                <a
                  className={styles.viewBookLink}
                  href={item.bookUrl}
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  Xem sách <span aria-hidden="true">↗</span>
                </a>
              ) : (
                <span className={styles.purchaseUnavailable}>
                  Chưa có đường dẫn sách
                </span>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <div className={styles.empty}>
          <LearningIcon name="lessons" />
          <h3>Tủ sách chưa có tài liệu</h3>
          <p>Sách đã mua sẽ xuất hiện ở đây khi có đường dẫn đọc.</p>
          <Link className="button button-secondary" href="/market">
            Xem sách
          </Link>
        </div>
      )}
    </>
  );
}
