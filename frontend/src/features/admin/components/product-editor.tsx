"use client";

import { Button } from "@/components/ui/button";
import Image from "next/image";
import { useState } from "react";
import { BookUpload } from "./book-upload";
import type { AdminProduct } from "../schemas/admin.schema";
import { useProductEditor } from "../hooks/use-product-editor";
import { useCoverUpload } from "../hooks/use-cover-upload";
import { categoryLabels, Drawer } from "./admin-common";
import styles from "../admin.module.css";
import { AdminProductCover } from "./product-cover";

export function ProductEditor({
  product,
  onClose,
  onSaved,
}: {
  product: AdminProduct | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const editor = useProductEditor(product, onSaved);
  const upload = useCoverUpload();
  const [bookBusy, setBookBusy] = useState(false);
  const { values, change } = editor;
  function close() {
    if (editor.pending || upload.uploading || bookBusy) return;
    if (!editor.dirty || window.confirm("Đóng và bỏ các thay đổi chưa lưu?"))
      onClose();
  }
  return (
    <Drawer
      title={product ? "Chỉnh sửa sản phẩm" : "Thêm sản phẩm"}
      onClose={close}
    >
      <form
        className={styles.form}
        onSubmit={(event) => {
          event.preventDefault();
          if (bookBusy || upload.uploading) return;
          void editor.submit(upload.imageId);
        }}
      >
        <fieldset disabled={editor.pending}>
          <label className={styles.upload}>
            <span>
              {upload.preview ? (
                <Image
                  unoptimized
                  width={100}
                  height={120}
                  src={upload.preview}
                  alt="Ảnh bìa đã chọn"
                />
              ) : product?.coverImageId ? (
                <AdminProductCover product={product} />
              ) : (
                <span className={styles.uploadIcon}>▤</span>
              )}
            </span>
            <span>
              <strong>
                {upload.preview || product?.coverImageId
                  ? "Đổi ảnh bìa"
                  : "Tải ảnh bìa"}
              </strong>
              <small>JPG, PNG, WEBP · tối đa 5 MiB</small>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={upload.uploading}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) {
                    editor.setDirty(true);
                    void upload.upload(file);
                  }
                  event.target.value = "";
                }}
              />
            </span>
          </label>
          {upload.uploading && (
            <p role="status">
              {upload.progress < 95
                ? `Đang tải ảnh: ${upload.progress}%`
                : "Đang xác nhận ảnh trên máy chủ…"}
            </p>
          )}
          {upload.imageId && (
            <p className={styles.success} role="status">
              ✓ Ảnh đã tải lên và được xác nhận.
            </p>
          )}
          {upload.error && (
            <div className={styles.error} role="alert">
              <p>{upload.error}</p>
              {upload.pendingId && (
                <button
                  type="button"
                  onClick={() => void upload.retryConfirm()}
                  disabled={upload.uploading}
                >
                  Xác nhận lại ảnh
                </button>
              )}
            </div>
          )}
          <label>
            Tên sản phẩm
            <input
              autoFocus
              required
              maxLength={200}
              value={values.title}
              onChange={(event) => change("title", event.target.value)}
              placeholder="Nhập tên sản phẩm"
            />
          </label>
          <label>
            Slug
            <input
              required
              maxLength={100}
              pattern="[a-z0-9]+(-[a-z0-9]+)*"
              value={values.slug}
              onChange={(event) => change("slug", event.target.value)}
              placeholder="tu-vung-jlpt-n5"
            />
          </label>
          <label>
            Tên tiếng Nhật
            <input
              maxLength={200}
              value={values.japaneseTitle}
              onChange={(event) => change("japaneseTitle", event.target.value)}
            />
          </label>
          <div className={styles.formRow}>
            <label>
              Loại tài liệu
              <select
                value={values.category}
                onChange={(event) =>
                  change(
                    "category",
                    event.target.value as typeof values.category,
                  )
                }
              >
                {Object.entries(categoryLabels).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Trình độ
              <select
                value={values.level}
                onChange={(event) =>
                  change("level", event.target.value as typeof values.level)
                }
              >
                {["N5", "N4", "N3", "N2", "N1"].map((level) => (
                  <option key={level}>{level}</option>
                ))}
              </select>
            </label>
          </div>
          <div className={styles.formRow}>
            <label>
              Giá bán (đ)
              <input
                type="number"
                min={0}
                max={2147483647}
                required
                value={values.priceVnd}
                onChange={(event) =>
                  change("priceVnd", event.target.valueAsNumber)
                }
              />
            </label>
            <label>
              Tồn kho
              <input
                type="number"
                min={0}
                max={2147483647}
                required
                value={values.stockQuantity}
                onChange={(event) =>
                  change("stockQuantity", event.target.valueAsNumber)
                }
              />
            </label>
          </div>
          <label>
            Số trang
            <input
              type="number"
              min={1}
              max={100000}
              required
              value={values.pages}
              onChange={(event) => change("pages", event.target.valueAsNumber)}
            />
          </label>
          <label>
            Mô tả
            <textarea
              rows={4}
              maxLength={20000}
              value={values.description}
              onChange={(event) => change("description", event.target.value)}
            />
          </label>
          <label>
            Mục lục <small>Mỗi dòng một mục</small>
            <textarea
              rows={4}
              value={values.contents.join("\n")}
              onChange={(event) =>
                change("contents", event.target.value.split("\n"))
              }
            />
          </label>
          <label>
            Nguồn sách
            <select
              value={values.bookSource}
              disabled={bookBusy}
              onChange={(e) => {
                const source = e.target.value as "url" | "file";
                change("bookSource", source);
                if (source === "url") change("bookFileId", null);
                else change("bookUrl", null);
              }}
            >
              <option value="url">1. URL sách</option>
              <option value="file">2. Upload file sách</option>
            </select>
          </label>
          {values.bookSource === "url" ? (
            <label>
              URL sách sau khi mua <small>Chỉ dùng đường dẫn HTTPS</small>
              <input
                type="url"
                maxLength={2048}
                value={values.bookUrl ?? ""}
                onChange={(event) => change("bookUrl", event.target.value)}
                placeholder="https://example.com/ebook"
              />
            </label>
          ) : (
            <BookUpload
              scope={product?.id ?? "new"}
              value={values.bookFileId}
              onReady={(id) => change("bookFileId", id)}
              onBusy={setBookBusy}
            />
          )}
          <label>
            Trạng thái
            <select
              value={values.status}
              onChange={(event) =>
                change("status", event.target.value as typeof values.status)
              }
            >
              <option value="draft">Bản nháp</option>
              <option value="published">Đang bán</option>
              <option value="archived">Đã ẩn</option>
            </select>
          </label>
        </fieldset>
        {editor.error && (
          <p className={styles.error} role="alert">
            {editor.error}
          </p>
        )}
        <footer className={styles.formFooter}>
          <button
            className={styles.outline}
            type="button"
            disabled={editor.pending || upload.uploading || bookBusy}
            onClick={close}
          >
            Hủy
          </button>
          <Button
            type="submit"
            pending={editor.pending}
            disabled={
              upload.uploading ||
              bookBusy ||
              (values.bookSource === "file" && !values.bookFileId) ||
              Boolean(upload.preview && !upload.imageId)
            }
          >
            {product ? "Lưu thay đổi" : "Lưu sản phẩm"}
          </Button>
        </footer>
      </form>
    </Drawer>
  );
}
