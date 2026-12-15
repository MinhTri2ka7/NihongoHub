"use client";

import { useEffect, useState } from "react";
import { readMarketOverview } from "../services/admin-api";
import styles from "../admin.module.css";

export function ProductStats({ revision }: { revision: number }) {
  const [result, setResult] = useState<{
    revision: number;
    data: Awaited<ReturnType<typeof readMarketOverview>> | null;
  } | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    void readMarketOverview(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setResult({ revision, data });
      })
      .catch(() => {
        if (!controller.signal.aborted) setResult({ revision, data: null });
      });
    return () => controller.abort();
  }, [revision]);
  const current = result?.revision === revision ? result : null;
  return (
    <div
      className={styles.productStats}
      aria-label="Thống kê sản phẩm"
      aria-busy={!current}
    >
      {[
        ["Tất cả sản phẩm", current?.data?.products],
        ["Đang bán", current?.data?.published],
        ["Bản nháp", current?.data?.draft],
      ].map(([label, value]) => (
        <div key={String(label)} className={styles.metric}>
          <span>{label}</span>
          <strong>{value ?? "—"}</strong>
        </div>
      ))}
      {current && !current.data && (
        <p role="status">
          Chưa tải được thống kê. Danh sách bên dưới vẫn có thể sử dụng.
        </p>
      )}
    </div>
  );
}
