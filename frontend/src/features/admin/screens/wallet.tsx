"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { useAdminList } from "../hooks/use-admin-list";
import {
  walletSchema,
  transactionSchema,
  topupSchema,
} from "../schemas/admin.schema";
import {
  dateTime,
  ListState,
  money,
  Pagination,
  StatusBadge,
} from "../components/admin-common";
import styles from "../admin.module.css";

function WalletList({
  tab,
  initialStatus,
}: {
  tab: string;
  initialStatus: string;
}) {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState(initialStatus);
  const query = {
    page,
    pageSize: 20,
    search,
    ...(filter ? { [tab === "transactions" ? "type" : "status"]: filter } : {}),
  };
  const wallets = useAdminList(
    "/admin/wallet/wallets",
    walletSchema,
    { page, pageSize: 20, search },
    tab === "wallets",
  );
  const transactions = useAdminList(
    "/admin/wallet/transactions",
    transactionSchema,
    query,
    tab === "transactions",
  );
  const topups = useAdminList(
    "/admin/wallet/top-ups",
    topupSchema,
    query,
    tab === "top-ups",
  );
  const list =
    tab === "wallets"
      ? wallets
      : tab === "transactions"
        ? transactions
        : topups;
  return (
    <section className={styles.card}>
      <div className={styles.toolbar}>
        <input
          type="search"
          aria-label="Tìm tài khoản hoặc mã nạp"
          placeholder={
            tab === "top-ups"
              ? "Tìm email hoặc mã nạp"
              : "Tìm theo email tài khoản"
          }
          maxLength={120}
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
        />
        {tab !== "wallets" && (
          <select
            aria-label="Lọc giao dịch"
            value={filter}
            onChange={(event) => {
              setFilter(event.target.value);
              setPage(1);
            }}
          >
            <option value="">Tất cả</option>
            {(tab === "transactions"
              ? [
                  ["CREDIT", "Nạp tiền"],
                  ["DEBIT", "Mua hàng"],
                ]
              : [
                  ["PENDING", "Chờ nạp"],
                  ["PAID", "Đã thanh toán"],
                  ["REVIEW_REQUIRED", "Cần đối soát"],
                ]
            ).map(([value, label]) => (
              <option value={value} key={value}>
                {label}
              </option>
            ))}
          </select>
        )}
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
            {tab === "wallets" && (
              <table>
                <thead>
                  <tr>
                    <th>Tài khoản</th>
                    <th>Số dư hiện tại</th>
                    <th>Cập nhật</th>
                  </tr>
                </thead>
                <tbody>
                  {wallets.data?.items.map((row) => (
                    <tr key={row.id}>
                      <td>{row.email}</td>
                      <td className={styles.amount}>{money(row.balanceVnd)}</td>
                      <td>{dateTime(row.updatedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {tab === "transactions" && (
              <table>
                <thead>
                  <tr>
                    <th>Tài khoản</th>
                    <th>Loại</th>
                    <th>Số tiền</th>
                    <th>Số dư sau giao dịch</th>
                    <th>Tham chiếu</th>
                    <th>Thời gian</th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.data?.items.map((row) => (
                    <tr key={row.id}>
                      <td>{row.email}</td>
                      <td>
                        <StatusBadge value={row.type} />
                      </td>
                      <td
                        className={
                          row.type === "CREDIT" ? styles.credit : styles.amount
                        }
                      >
                        {row.type === "CREDIT" ? "+" : "−"}
                        {money(row.amountVnd)}
                      </td>
                      <td className={styles.noWrap}>
                        {money(row.balanceAfterVnd)}
                      </td>
                      <td
                        className={styles.mono}
                        title={row.topupId ?? row.marketOrderId ?? ""}
                      >
                        {(row.topupId ?? row.marketOrderId)?.slice(0, 8)}
                      </td>
                      <td className={styles.noWrap}>
                        {dateTime(row.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {tab === "top-ups" && (
              <table>
                <thead>
                  <tr>
                    <th>Tài khoản</th>
                    <th>Mã nạp</th>
                    <th>Số tiền</th>
                    <th>Trạng thái</th>
                    <th>Tạo lúc</th>
                    <th>Thanh toán lúc</th>
                  </tr>
                </thead>
                <tbody>
                  {topups.data?.items.map((row) => (
                    <tr key={row.id}>
                      <td>{row.email}</td>
                      <td className={styles.mono}>{row.paymentCode}</td>
                      <td className={styles.amount}>{money(row.amountVnd)}</td>
                      <td>
                        <StatusBadge value={row.status} />
                      </td>
                      <td className={styles.noWrap}>
                        {dateTime(row.createdAt)}
                      </td>
                      <td className={styles.noWrap}>
                        {row.paidAt ? dateTime(row.paidAt) : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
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
  );
}
export function AdminWallet() {
  const params = useSearchParams();
  const initialTab = params.get("tab") === "top-ups" ? "top-ups" : "wallets";
  const [tab, setTab] = useState(initialTab);
  return (
    <>
      <div className={styles.heading}>
        <div>
          <h1>Ví & giao dịch</h1>
          <p>Tra cứu số dư, lịch sử và yêu cầu nạp tiền</p>
        </div>
      </div>
      <div
        className={styles.segmented}
        role="group"
        aria-label="Loại thông tin ví"
      >
        {[
          ["wallets", "Số dư tài khoản"],
          ["transactions", "Lịch sử giao dịch"],
          ["top-ups", "Yêu cầu nạp tiền"],
        ].map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={tab === value}
            onClick={() => setTab(value)}
          >
            {label}
          </button>
        ))}
      </div>
      <WalletList
        key={tab}
        tab={tab}
        initialStatus={
          tab === "top-ups" && params.get("status") === "REVIEW_REQUIRED"
            ? "REVIEW_REQUIRED"
            : ""
        }
      />
    </>
  );
}
