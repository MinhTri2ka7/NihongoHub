"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { LearningIcon } from "@/components/ui/learning-icon";
import { useAdminList } from "../hooks/use-admin-list";
import { productSchema } from "../schemas/admin.schema";
import type { AdminProduct } from "../schemas/admin.schema";
import { adminError, saveProduct } from "../services/admin-api";
import {
  categoryLabels,
  ListState,
  money,
  Pagination,
  StatusBadge,
} from "../components/admin-common";
import { ProductEditor } from "../components/product-editor";
import styles from "../admin.module.css";
import { AdminProductCover } from "../components/product-cover";
import { ProductStats } from "../components/product-stats";

export function AdminProducts() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [category, setCategory] = useState("");
  const [level, setLevel] = useState("");
  const [editor, setEditor] = useState<AdminProduct | null | undefined>();
  const [notice, setNotice] = useState("");
  const [mutationError, setMutationError] = useState("");
  const [busyId, setBusyId] = useState("");
  const [statsRevision, setStatsRevision] = useState(0);
  const list = useAdminList("/admin/market/products", productSchema, {
    page,
    pageSize: 20,
    search,
    ...(status ? { status } : {}),
    ...(category ? { category } : {}),
    ...(level ? { level } : {}),
  });
  async function archive(product: AdminProduct) {
    if (!window.confirm(`Ẩn “${product.title}” khỏi cửa hàng?`)) return;
    setBusyId(product.id);
    setMutationError("");
    setNotice("");
    try {
      await saveProduct(product.id, {
        slug: product.slug,
        title: product.title,
        japaneseTitle: product.japaneseTitle,
        category: product.category,
        level: product.level,
        pages: product.pages,
        priceVnd: product.priceVnd,
        stockQuantity: product.stockQuantity,
        description: product.description,
        contents: product.contents,
        bookUrl: product.bookUrl,
        bookSource: product.bookSource,
        bookFileId: product.bookFileId,
        status: "archived",
        expectedUpdatedAt: product.updatedAt,
      });
      setNotice("Đã ẩn sản phẩm.");
      list.reload();
      setStatsRevision((value) => value + 1);
    } catch (cause) {
      setMutationError(adminError(cause));
    } finally {
      setBusyId("");
    }
  }
  return (
    <>
      <div className={styles.heading}>
        <div>
          <h1>Sản phẩm</h1>
          <p>Quản lý sách, tài liệu và đề thi</p>
        </div>
        <Button
          onClick={() => {
            setNotice("");
            setEditor(null);
          }}
        >
          ＋ Thêm sản phẩm
        </Button>
      </div>
      {notice && (
        <p className={styles.success} role="status">
          {notice}
        </p>
      )}
      {mutationError && (
        <p role="alert" className={styles.error}>
          {mutationError}
        </p>
      )}
      <ProductStats revision={statsRevision} />
      <section className={styles.card} aria-label="Danh sách sản phẩm">
        <div
          className={styles.tabs}
          role="group"
          aria-label="Trạng thái sản phẩm"
        >
          {[
            ["", "Tất cả"],
            ["published", "Đang bán"],
            ["draft", "Bản nháp"],
            ["archived", "Đã ẩn"],
          ].map(([key, label]) => (
            <button
              type="button"
              key={key}
              aria-pressed={status === key}
              onClick={() => {
                setStatus(key);
                setPage(1);
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <div className={styles.toolbar}>
          <label className={styles.search}>
            <LearningIcon name="search" />
            <input
              type="search"
              aria-label="Tìm tên hoặc mã sản phẩm"
              placeholder="Tìm tên hoặc mã sản phẩm"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              maxLength={120}
            />
          </label>
          <select
            aria-label="Loại tài liệu"
            value={category}
            onChange={(event) => {
              setCategory(event.target.value);
              setPage(1);
            }}
          >
            <option value="">Loại tài liệu</option>
            {Object.entries(categoryLabels).map(([key, label]) => (
              <option value={key} key={key}>
                {label}
              </option>
            ))}
          </select>
          <select
            aria-label="Trình độ"
            value={level}
            onChange={(event) => {
              setLevel(event.target.value);
              setPage(1);
            }}
          >
            <option value="">Trình độ</option>
            {["N5", "N4", "N3", "N2", "N1"].map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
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
                    <th>Sản phẩm</th>
                    <th>Giá bán</th>
                    <th>Tồn kho</th>
                    <th>Trạng thái</th>
                    <th>
                      <span className={styles.srOnly}>Thao tác</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {list.data!.items.map((product) => (
                    <tr key={product.id}>
                      <td>
                        <div className={styles.productCell}>
                          <AdminProductCover product={product} />
                          <div>
                            <button
                              type="button"
                              className={styles.textButton}
                              onClick={() => setEditor(product)}
                            >
                              {product.title}
                            </button>
                            <small>
                              {categoryLabels[product.category]} ·{" "}
                              {product.level}
                            </small>
                          </div>
                        </div>
                      </td>
                      <td className={styles.noWrap}>
                        {money(product.priceVnd)}
                      </td>
                      <td>
                        <span
                          className={
                            product.stockQuantity < 10
                              ? styles.lowStock
                              : undefined
                          }
                        >
                          {product.stockQuantity}
                        </span>
                      </td>
                      <td>
                        <StatusBadge value={product.status} />
                      </td>
                      <td>
                        <div className={styles.rowActions}>
                          <button
                            type="button"
                            aria-label={`Sửa ${product.title}`}
                            onClick={() => setEditor(product)}
                          >
                            ✎
                          </button>
                          {product.status !== "archived" && (
                            <button
                              type="button"
                              disabled={Boolean(busyId)}
                              onClick={() => void archive(product)}
                              aria-label={`Ẩn ${product.title}`}
                            >
                              {busyId === product.id ? "…" : "Ẩn"}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination
              page={page}
              pageSize={list.data!.pageSize}
              total={list.data!.total}
              onChange={setPage}
            />
          </>
        )}
      </section>
      {editor !== undefined && (
        <ProductEditor
          key={editor?.id ?? "new"}
          product={editor}
          onClose={() => setEditor(undefined)}
          onSaved={() => {
            setEditor(undefined);
            setNotice("Đã lưu sản phẩm.");
            list.reload();
            setStatsRevision((value) => value + 1);
          }}
        />
      )}
    </>
  );
}
