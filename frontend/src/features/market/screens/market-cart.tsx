"use client";
import { BookDownloadButton } from "../components/book-download-button";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { LearningIcon } from "@/components/ui/learning-icon";
import { ProductCover } from "../components/product-cover";
import { categoryLabels, formatMarketPrice } from "../data/products";
import { useMarketCart } from "../hooks/use-market-cart";
import { MAX_CART_QUANTITY } from "../services/market-cart";
import { marketCheckoutError } from "../services/market-checkout-error";
import type { CheckoutError } from "../services/market-checkout-error";
import {
  clearMarketCheckoutIdempotencyKey,
  createMarketOrder,
  getMarketCheckoutIdempotencyKey,
} from "../services/market-orders";
import type { MarketOrder, MarketProduct } from "../types/market";
import styles from "../market.module.css";

export function MarketCart({
  products: catalog,
  loadError = false,
}: {
  products: readonly MarketProduct[];
  loadError?: boolean;
}) {
  const cart = useMarketCart();
  const router = useRouter();
  const checkoutInFlight = useRef(false);
  const [creatingOrder, setCreatingOrder] = useState(false);
  const [checkoutError, setCheckoutError] = useState<CheckoutError | null>(
    null,
  );
  const [completedOrder, setCompletedOrder] = useState<MarketOrder | null>(
    null,
  );
  const products = cart.items.map((item) => ({
    ...item,
    product: catalog.find((product) => product.id === item.productId),
  }));
  const total = products.reduce(
    (sum, { product, quantity }) => sum + (product?.priceVnd ?? 0) * quantity,
    0,
  );
  const itemCount = cart.items.reduce((sum, item) => sum + item.quantity, 0);
  const exceedsStock = products.some(
    ({ product, quantity }) =>
      product !== undefined && quantity > product.stockQuantity,
  );

  // Submit once per tab; the server key also covers retries across requests.
  async function submitCheckout() {
    if (checkoutInFlight.current) return;
    checkoutInFlight.current = true;
    setCreatingOrder(true);
    setCheckoutError(null);
    try {
      const submittedItems = cart.items.map(({ productId, quantity }) => ({
        productId,
        quantity,
      }));
      const orderInput = {
        items: submittedItems,
      };
      const idempotencyKey = getMarketCheckoutIdempotencyKey(orderInput);
      const order = await createMarketOrder(orderInput, idempotencyKey);
      clearMarketCheckoutIdempotencyKey(idempotencyKey);
      setCompletedOrder(order);
      submittedItems.forEach(({ productId }) => cart.remove(productId));
    } catch (error) {
      const failure = marketCheckoutError(error);
      setCheckoutError(failure);
      if (failure.refreshCatalog) router.refresh();
    } finally {
      checkoutInFlight.current = false;
      setCreatingOrder(false);
    }
  }

  return (
    <section className={styles.cartPage} aria-labelledby="market-cart-title">
      <div className={styles.cartHeading}>
        <h2 id="market-cart-title">Giỏ hàng của bạn</h2>
        <Link href="/market" className={styles.continueLink}>
          ← Tiếp tục chọn sách
        </Link>
      </div>
      {loadError && (
        <p className={styles.storageWarning} role="alert">
          Không tải được danh mục hiện tại. Giá và thông tin sản phẩm chưa thể
          xác nhận.
        </p>
      )}
      {completedOrder ? (
        <div className={styles.purchaseSuccess} role="status">
          <span className={styles.successMark} aria-hidden="true">
            ✓
          </span>
          <h3>
            {completedOrder.totalAmountVnd === 0
              ? "Đã nhận sách miễn phí"
              : "Thanh toán thành công"}
          </h3>
          <p>
            {completedOrder.totalAmountVnd === 0
              ? "Sách đã được thêm vào tủ sách. Số dư ví được giữ nguyên."
              : `Đơn hàng ${completedOrder.id.slice(0, 8).toUpperCase()} đã được trả bằng ví.`}
          </p>
          <dl>
            <div>
              <dt>Đã thanh toán</dt>
              <dd>{formatMarketPrice(completedOrder.totalAmountVnd)}</dd>
            </div>
            <div>
              <dt>Số dư còn lại</dt>
              <dd>{formatMarketPrice(completedOrder.balanceAfterVnd ?? 0)}</dd>
            </div>
          </dl>
          <div className={styles.successBookItems}>
            {completedOrder.items.map((item) => (
              <div className={styles.successBookItem} key={item.productId}>
                <span>{item.productTitle}</span>
                {item.bookFileId ? (
                  <BookDownloadButton fileId={item.bookFileId} />
                ) : item.bookUrl ? (
                  <a
                    href={item.bookUrl}
                    rel="noopener noreferrer"
                    target="_blank"
                  >
                    Xem sách ↗
                  </a>
                ) : (
                  <span>Chưa có đường dẫn sách</span>
                )}
              </div>
            ))}
          </div>
          <div className={styles.successActions}>
            <Link className="button" href="/market/purchases">
              Xem tủ sách
            </Link>
            <Link className="button button-secondary" href="/market">
              Tiếp tục mua
            </Link>
          </div>
        </div>
      ) : !cart.hydrated ? (
        <p role="status">Đang tải giỏ hàng…</p>
      ) : products.length ? (
        <div className={styles.cartLayout}>
          <div className={styles.cartItems}>
            {products.map(({ productId, product, quantity }) => (
              <article key={productId} className={styles.cartItem}>
                {product ? (
                  <Link
                    href={`/market/${product.slug}`}
                    aria-label={`Xem ${product.title}`}
                    className={styles.cartCover}
                  >
                    <ProductCover product={product} />
                  </Link>
                ) : (
                  <div className={styles.missingCover} aria-hidden="true">
                    <LearningIcon name="lessons" />
                  </div>
                )}
                <div className={styles.cartItemCopy}>
                  <h3>
                    {product ? (
                      <Link href={`/market/${product.slug}`}>
                        {product.title}
                      </Link>
                    ) : (
                      "Tài liệu không còn trong danh mục"
                    )}
                  </h3>
                  <p className={styles.meta}>
                    {product
                      ? `${categoryLabels[product.category]} · ${product.level}`
                      : "Hãy xóa tài liệu này và chọn sản phẩm khác."}
                  </p>
                  {product && (
                    <p className={styles.unitPrice}>
                      Đơn giá <span>{formatMarketPrice(product.priceVnd)}</span>
                    </p>
                  )}
                  <div className={styles.cartItemActions}>
                    {product && (
                      <div
                        className={styles.quantity}
                        role="group"
                        aria-label={`Số lượng ${product.title}`}
                      >
                        <button
                          type="button"
                          disabled={creatingOrder || quantity <= 1}
                          aria-label={`Giảm số lượng ${product.title}`}
                          onClick={() =>
                            cart.setQuantity(productId, quantity - 1)
                          }
                        >
                          −
                        </button>
                        <output
                          aria-label={`Số lượng ${product.title}`}
                          aria-live="polite"
                        >
                          {quantity}
                        </output>
                        <button
                          type="button"
                          disabled={
                            creatingOrder ||
                            quantity >= MAX_CART_QUANTITY ||
                            (product !== undefined &&
                              quantity >= product.stockQuantity)
                          }
                          aria-label={`Tăng số lượng ${product.title}`}
                          onClick={() =>
                            cart.setQuantity(productId, quantity + 1)
                          }
                        >
                          +
                        </button>
                      </div>
                    )}
                    {product && (
                      <strong className={styles.lineTotal}>
                        {formatMarketPrice(product.priceVnd * quantity)}
                      </strong>
                    )}
                  </div>
                  <button
                    type="button"
                    className={styles.removeButton}
                    aria-label={`Xóa ${product?.title ?? "tài liệu không còn trong danh mục"} khỏi giỏ`}
                    disabled={creatingOrder}
                    onClick={() => cart.remove(productId)}
                  >
                    Xóa khỏi giỏ
                  </button>
                </div>
              </article>
            ))}
          </div>
          <aside
            className={styles.summary}
            aria-labelledby="cart-summary-title"
          >
            <h3 id="cart-summary-title">Tóm tắt đơn hàng</h3>
            <div className={styles.summaryRow}>
              <span>Số lượng</span>
              <span>{itemCount}</span>
            </div>
            <div className={styles.total} aria-live="polite" aria-atomic="true">
              <span>Tạm tính</span>
              <strong className={styles.price}>
                {formatMarketPrice(total)}
              </strong>
            </div>
            {checkoutError && (
              <div className={styles.checkoutError} role="alert">
                <p>{checkoutError.message}</p>
                {checkoutError.action === "top-up" && (
                  <Link href="/market/wallet">Nạp tiền vào ví</Link>
                )}
                {checkoutError.action === "login" && (
                  <Link href="/login">Đăng nhập lại</Link>
                )}
                {checkoutError.action === "purchases" && (
                  <Link href="/market/purchases">Kiểm tra tủ sách</Link>
                )}
              </div>
            )}
            {exceedsStock && !checkoutError && (
              <p className={styles.checkoutError} role="alert">
                Số lượng trong giỏ vượt tồn kho hiện tại. Hãy giảm số lượng
                trước khi thanh toán.
              </p>
            )}
            <Button
              type="button"
              pending={creatingOrder}
              disabled={
                creatingOrder ||
                loadError ||
                exceedsStock ||
                products.some(({ product }) => !product)
              }
              onClick={submitCheckout}
              aria-describedby="market-checkout-note"
            >
              {total === 0 ? "Nhận miễn phí" : "Thanh toán"}{" "}
              <span aria-hidden="true">→</span>
            </Button>
            <p className={styles.note} id="market-checkout-note">
              {total === 0
                ? "Nhận sách miễn phí, không trừ số dư ví."
                : "Giá hiện tại được xác nhận và trừ từ ví trong một giao dịch an toàn."}
            </p>
          </aside>
        </div>
      ) : (
        <div className={styles.empty} role="status">
          <LearningIcon name="cart" />
          <h3>Giỏ hàng đang trống</h3>
          <p>Chọn một tài liệu cho hành trình học tiếng Nhật của bạn.</p>
          <Link className="button" href="/market">
            Chọn tài liệu
          </Link>
        </div>
      )}
    </section>
  );
}
