"use client";
import { useEffect } from "react";
import { useBookUpload } from "../hooks/use-book-upload";
import styles from "../admin.module.css";
export function BookUpload({
  scope,
  value,
  onReady,
  onBusy,
}: {
  scope: string;
  value: string | null;
  onReady: (id: string) => void;
  onBusy?: (busy: boolean) => void;
}) {
  const upload = useBookUpload(scope, onReady);
  useEffect(() => {
    onBusy?.(upload.busy);
    return () => onBusy?.(false);
  }, [upload.busy, onBusy]);
  const size = upload.session?.sizeBytes ?? upload.file?.size ?? 0;
  return (
    <section className={styles.bookUpload} aria-label="Upload file sách">
      <h3>File sách</h3>
      <p>PDF, EPUB, ZIP · tối đa 10 GiB · tiếp tục từ part lỗi</p>
      {value && <p role="status">✓ Đã có file sách sẵn sàng.</p>}
      {(!upload.session || upload.session.status !== "READY") && (
        <>
          <label>
            Chọn file hoặc chọn lại file gốc để tiếp tục
            <input
              type="file"
              accept=".pdf,.epub,.zip"
              disabled={upload.busy}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) upload.select(file);
                e.target.value = "";
              }}
            />
          </label>
          {upload.file && (
            <p>
              {upload.file.name} · {(upload.file.size / 1024 ** 2).toFixed(1)}{" "}
              MiB
            </p>
          )}
          {upload.resumeId && (
            <p>
              Có phiên upload đã lưu. Chỉ những part còn thiếu sẽ được gửi lại.
            </p>
          )}
          {size > 0 && (
            <>
              <progress
                aria-label="Tiến độ upload sách"
                value={upload.progress}
                max={size}
              />
              <p>{Math.floor((upload.progress / size) * 100)}%</p>
            </>
          )}
          <div className={styles.bookActions}>
            {upload.busy ? (
              <button
                type="button"
                className={styles.outline}
                onClick={upload.pause}
              >
                Tạm dừng
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className={styles.outline}
                  disabled={!upload.file && !upload.resumeId}
                  onClick={() => void upload.run()}
                >
                  {upload.resumeId
                    ? "Tiếp tục / xác nhận lại"
                    : "Upload file sách"}
                </button>
                {upload.resumeId && (
                  <button
                    type="button"
                    className={styles.outline}
                    onClick={() => void upload.cancel()}
                  >
                    Hủy phiên upload
                  </button>
                )}
              </>
            )}
          </div>
        </>
      )}
      {upload.session?.status === "READY" && (
        <p role="status">Đã upload và kiểm tra file thành công.</p>
      )}
      {upload.session?.status === "READY" && (
        <button
          type="button"
          className={styles.outline}
          onClick={upload.chooseAnother}
        >
          Tải file khác
        </button>
      )}
      {upload.error && (
        <p role="alert" className={styles.error}>
          {upload.error}
        </p>
      )}
    </section>
  );
}
