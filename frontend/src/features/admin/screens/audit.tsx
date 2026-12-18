"use client";

import { useState } from "react";
import { useAdminList } from "../hooks/use-admin-list";
import { auditSchema } from "../schemas/admin.schema";
import { dateTime, ListState, Pagination } from "../components/admin-common";
import styles from "../admin.module.css";

export function AdminAudit() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const list = useAdminList("/admin/market/audit-logs", auditSchema, {
    page,
    pageSize: 20,
    search,
  });
  return (
    <>
      <div className={styles.heading}>
        <div>
          <h1>Nhật ký quản trị</h1>
          <p>Lịch sử thay đổi sản phẩm trong Chợ Nihongo</p>
        </div>
      </div>
      <section className={styles.card}>
        <div className={styles.toolbar}>
          <input
            aria-label="Tìm sản phẩm hoặc người thực hiện"
            type="search"
            placeholder="Tìm sản phẩm hoặc email người thực hiện"
            maxLength={120}
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
          />
        </div>
        <ListState
          loading={list.loading}
          error={list.error}
          empty={!list.data?.items.length}
          retry={list.reload}
        />
        {!list.loading && !list.error && Boolean(list.data?.items.length) && (
          <>
            <div className={styles.tableScroll}>
              <table>
                <thead>
                  <tr>
                    <th>Người thực hiện</th>
                    <th>Thao tác</th>
                    <th>Sản phẩm</th>
                    <th>Thời gian</th>
                  </tr>
                </thead>
                <tbody>
                  {list.data!.items.map((row) => (
                    <tr key={row.id}>
                      <td>{row.actorEmail}</td>
                      <td>
                        {row.action === "PRODUCT_CREATED"
                          ? "Tạo sản phẩm"
                          : "Cập nhật sản phẩm"}
                      </td>
                      <td>
                        {row.productTitle}
                        <small className={styles.mono}>{row.productId}</small>
                      </td>
                      <td className={styles.noWrap}>
                        {dateTime(row.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination
              page={page}
              pageSize={20}
              total={list.data!.total}
              onChange={setPage}
            />
          </>
        )}
      </section>
    </>
  );
}
