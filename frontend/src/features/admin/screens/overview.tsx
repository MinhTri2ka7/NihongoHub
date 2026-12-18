"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { adminError, readOverview } from "../services/admin-api";
import { ListState, money } from "../components/admin-common";
import styles from "../admin.module.css";

export function AdminOverview() {
  const [data, setData] = useState<Awaited<
    ReturnType<typeof readOverview>
  > | null>(null);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    void readOverview(controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) setData(value);
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) setError(adminError(cause));
      });
    return () => controller.abort();
  }, [revision]);
  return (
    <>
      <div className={styles.heading}>
        <div>
          <h1>Tổng quan</h1>
          <p>Hoạt động Chợ Nihongo</p>
        </div>
        <Link className={styles.outline} href="/admin/products">
          Quản lý sản phẩm ↗
        </Link>
      </div>
      <ListState
        loading={!data && !error}
        error={error}
        empty={false}
        retry={() => {
          setError("");
          setData(null);
          setRevision((value) => value + 1);
        }}
      />
      {data && (
        <>
          <div className={styles.metrics}>
            {[
              ["Tất cả sản phẩm", data.products, "/admin/products"],
              ["Đang bán", data.published, "/admin/products"],
              ["Bản nháp", data.draft, "/admin/products"],
              ["Đơn đã thanh toán", data.paidOrders, "/admin/orders"],
              ["Doanh thu bán hàng", money(data.revenueVnd), "/admin/orders"],
              [
                "Nạp tiền cần đối soát",
                data.reviewRequired,
                "/admin/wallet?tab=top-ups&status=REVIEW_REQUIRED",
              ],
            ].map(([label, value, href]) => (
              <Link href={String(href)} key={label} className={styles.metric}>
                <span>{label}</span>
                <strong>{value}</strong>
                <small>Xem chi tiết ↗</small>
              </Link>
            ))}
          </div>
          <section className={styles.quickStart}>
            <span className={styles.quickIcon}>▤</span>
            <div>
              <h2>Quản lý kho tài liệu</h2>
              <p>
                Thêm sách, cập nhật giá và tồn kho, chuẩn bị nội dung trước khi
                đăng bán.
              </p>
              <Link href="/admin/products">Mở danh sách sản phẩm →</Link>
            </div>
          </section>
        </>
      )}
    </>
  );
}
