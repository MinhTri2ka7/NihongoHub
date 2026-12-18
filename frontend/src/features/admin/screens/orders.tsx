"use client";

import { useEffect, useState } from "react";
import { useAdminList } from "../hooks/use-admin-list";
import { orderSchema } from "../schemas/admin.schema";
import type { AdminOrderDetail } from "../schemas/admin.schema";
import { adminError, readOrder } from "../services/admin-api";
import {
  dateTime,
  Drawer,
  ListState,
  money,
  Pagination,
  StatusBadge,
} from "../components/admin-common";
import styles from "../admin.module.css";

function OrderDetail({ id, close }: { id: string; close: () => void }) {
  const [data, setData] = useState<AdminOrderDetail | null>(null);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    void readOrder(id, controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) setData(value);
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) setError(adminError(cause));
      });
    return () => controller.abort();
  }, [id, revision]);
  return (
    <Drawer title="Chi tiết đơn hàng" onClose={close}>
      <div className={styles.detail}>
        <ListState
          loading={!data && !error}
          error={error}
          empty={false}
          retry={() => {
            setError("");
            setRevision((value) => value + 1);
          }}
        />
        {data && (
          <>
            <p className={styles.mono}>{data.id}</p>
            <StatusBadge value={data.status} />
            <dl>
              <dt>Người mua</dt>
              <dd>{data.buyerEmail}</dd>
              <dt>Tạo lúc</dt>
              <dd>{dateTime(data.createdAt)}</dd>
              <dt>Thanh toán</dt>
              <dd>
                {data.paymentMethod === "WALLET"
                  ? "Ví Nihongo"
                  : "Chuyển khoản"}
              </dd>
              {data.paidAt && (
                <>
                  <dt>Đã trả lúc</dt>
                  <dd>{dateTime(data.paidAt)}</dd>
                </>
              )}
            </dl>
            <h3>Mặt hàng đã mua</h3>
            <ul className={styles.orderItems}>
              {data.items.map((item, index) => (
                <li key={`${item.productId}-${index}`}>
                  <strong>{item.productTitle}</strong>
                  <span>
                    {item.quantity} × {money(item.unitPriceVnd)}
                  </span>
                  <b>{money(item.lineTotalVnd)}</b>
                </li>
              ))}
            </ul>
            <div className={styles.total}>
              <span>Tổng thanh toán</span>
              <strong>{money(data.totalAmountVnd)}</strong>
            </div>
          </>
        )}
      </div>
    </Drawer>
  );
}
export function AdminOrders() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [selected, setSelected] = useState("");
  const list = useAdminList("/admin/market/orders", orderSchema, {
    page,
    pageSize: 20,
    search,
    ...(status ? { status } : {}),
  });
  return (
    <>
      <div className={styles.heading}>
        <div>
          <h1>Đơn hàng</h1>
          <p>Tra cứu đơn mua và thông tin thanh toán</p>
        </div>
      </div>
      <section className={styles.card}>
        <div className={styles.toolbar}>
          <input
            type="search"
            aria-label="Tìm email hoặc mã đơn"
            placeholder="Tìm email hoặc mã đơn"
            maxLength={120}
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
          />
          <select
            aria-label="Trạng thái đơn"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
          >
            <option value="">Tất cả trạng thái</option>
            <option value="PAID">Đã thanh toán</option>
            <option value="PENDING_PAYMENT">Chờ thanh toán</option>
            <option value="EXPIRED">Hết hạn</option>
            <option value="CANCELLED">Đã hủy</option>
          </select>
        </div>
        <ListState
          {...list}
          empty={!list.data?.items.length}
          retry={list.reload}
        />
        {!list.loading && !list.error && Boolean(list.data?.items.length) && (
          <>
            <div className={styles.tableScroll}>
              <table>
                <thead>
                  <tr>
                    <th>Mã đơn</th>
                    <th>Người mua</th>
                    <th>Tổng tiền</th>
                    <th>Trạng thái</th>
                    <th>Ngày tạo</th>
                  </tr>
                </thead>
                <tbody>
                  {list.data!.items.map((order) => (
                    <tr key={order.id}>
                      <td>
                        <button
                          type="button"
                          className={styles.textButton}
                          onClick={() => setSelected(order.id)}
                          title={order.id}
                        >
                          #{order.id.slice(0, 8)}
                        </button>
                      </td>
                      <td>{order.buyerEmail}</td>
                      <td className={styles.noWrap}>
                        {money(order.totalAmountVnd)}
                      </td>
                      <td>
                        <StatusBadge value={order.status} />
                      </td>
                      <td className={styles.noWrap}>
                        {dateTime(order.createdAt)}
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
      {selected && (
        <OrderDetail
          key={selected}
          id={selected}
          close={() => setSelected("")}
        />
      )}
    </>
  );
}
