"use client";

import { useEffect, useRef } from "react";
import type { ReactNode } from "react";
import styles from "../admin.module.css";

export const money = (value: number | string) =>
  new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(typeof value === "string" ? BigInt(value) : value);
export const dateTime = (value: string) =>
  new Intl.DateTimeFormat("vi-VN", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "Asia/Bangkok",
  }).format(new Date(value));
export const categoryLabels = {
  ebook: "Sách điện tử",
  document: "Tài liệu",
  exam: "Đề thi",
};
const statusLabels: Record<string, string> = {
  draft: "Bản nháp",
  published: "Đang bán",
  archived: "Đã ẩn",
  PAID: "Đã thanh toán",
  PENDING_PAYMENT: "Chờ thanh toán",
  EXPIRED: "Hết hạn",
  CANCELLED: "Đã hủy",
  PENDING: "Chờ nạp",
  REVIEW_REQUIRED: "Cần đối soát",
  CREDIT: "Nạp tiền",
  DEBIT: "Mua hàng",
};
export function StatusBadge({
  value,
  label,
}: {
  value: string;
  label?: string;
}) {
  return (
    <span className={styles.badge} data-status={value}>
      {label ?? statusLabels[value] ?? value}
    </span>
  );
}
export function ListState({
  loading,
  error,
  empty,
  retry,
}: {
  loading: boolean;
  error: string;
  empty: boolean;
  retry: () => void;
}) {
  if (loading)
    return (
      <div className={styles.listState} role="status">
        Đang tải dữ liệu…
      </div>
    );
  if (error)
    return (
      <div className={styles.listState} role="alert">
        <p>{error}</p>
        <button type="button" className={styles.outline} onClick={retry}>
          Thử lại
        </button>
      </div>
    );
  if (empty)
    return (
      <div className={styles.listState}>
        <strong>Chưa có kết quả</strong>
        <p>Thử thay đổi từ khóa hoặc bộ lọc.</p>
      </div>
    );
  return null;
}
export function Pagination({
  page,
  pageSize,
  total,
  onChange,
}: {
  page: number;
  pageSize: number;
  total: number;
  onChange: (value: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  return (
    <div className={styles.pagination}>
      <span>
        {total
          ? `Hiển thị ${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, total)} / ${total}`
          : "0 kết quả"}
      </span>
      <div>
        <button
          type="button"
          aria-label="Trang trước"
          disabled={page <= 1}
          onClick={() => onChange(page - 1)}
        >
          ‹
        </button>
        <span>
          Trang {page} / {pages}
        </span>
        <button
          type="button"
          aria-label="Trang sau"
          disabled={page >= pages}
          onClick={() => onChange(page + 1)}
        >
          ›
        </button>
      </div>
    </div>
  );
}
export function Drawer({
  title,
  children,
  onClose,
  wide = false,
}: {
  wide?: boolean;
  title: string;
  children: ReactNode;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const previous =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog.current?.showModal();
    return () => {
      document.body.style.overflow = overflow;
      previous?.focus();
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      className={styles.dialog}
      aria-labelledby="admin-drawer-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section className={`${styles.drawer} ${wide ? styles.wideDrawer : ""}`}>
        <header>
          <h2 id="admin-drawer-title">{title}</h2>
          <button
            type="button"
            aria-label="Đóng bảng chi tiết"
            onClick={onClose}
          >
            ×
          </button>
        </header>
        {children}
      </section>
    </dialog>
  );
}
