"use client";
import { useEffect, useRef, useState } from "react";
import { startBookDownload } from "../services/book-download";
import styles from "../market.module.css";
export function BookDownloadButton({ fileId }: { fileId: string }) {
  const [pending, setPending] = useState(false),
    [error, setError] = useState("");
  const request = useRef<AbortController | null>(null),
    inFlight = useRef(false);
  useEffect(() => () => request.current?.abort(), []);
  async function download() {
    if (inFlight.current) return;
    inFlight.current = true;
    const controller = new AbortController();
    request.current = controller;
    setPending(true);
    setError("");
    try {
      await startBookDownload(fileId, controller.signal);
    } catch {
      if (!controller.signal.aborted)
        setError("Chưa bắt đầu tải được. Hãy thử lại.");
    } finally {
      inFlight.current = false;
      if (!controller.signal.aborted) setPending(false);
    }
  }
  return (
    <div className={styles.bookDownload}>
      <button
        type="button"
        className={styles.viewBookLink}
        disabled={pending}
        onClick={() => void download()}
      >
        {pending ? "Đang chuẩn bị…" : "Tải sách ↓"}
      </button>
      <small>Tải theo luồng · tối đa 2 MiB/giây</small>
      {error && <span role="alert">{error}</span>}
    </div>
  );
}
