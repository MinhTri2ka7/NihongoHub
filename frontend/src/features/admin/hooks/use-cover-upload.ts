"use client";

import { useEffect, useRef, useState } from "react";
import { adminError, confirmCover, uploadCover } from "../services/admin-api";

export function useCoverUpload() {
  const controller = useRef<AbortController | null>(null);
  const previewRef = useRef("");
  const [preview, setPreview] = useState("");
  const [imageId, setImageId] = useState<string>();
  const [pendingId, setPendingId] = useState<string>();
  const [progress, setProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  useEffect(
    () => () => {
      controller.current?.abort();
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    },
    [],
  );
  async function upload(file: File) {
    if (
      !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
      file.size <= 0 ||
      file.size > 5242880
    ) {
      setError("Chọn JPG, PNG hoặc WEBP có dung lượng tối đa 5 MiB.");
      return;
    }
    controller.current?.abort();
    const active = new AbortController();
    controller.current = active;
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    previewRef.current = URL.createObjectURL(file);
    setPreview(previewRef.current);
    setImageId(undefined);
    setPendingId(undefined);
    setError("");
    setProgress(0);
    setUploading(true);
    try {
      const ready = await uploadCover(
        file,
        setProgress,
        setPendingId,
        active.signal,
      );
      if (!active.signal.aborted) setImageId(ready.imageId);
    } catch (cause) {
      if (!active.signal.aborted) setError(adminError(cause));
    } finally {
      if (!active.signal.aborted) setUploading(false);
    }
  }
  async function retryConfirm() {
    if (!pendingId) return;
    const active = new AbortController();
    controller.current?.abort();
    controller.current = active;
    setUploading(true);
    setError("");
    try {
      const ready = await confirmCover(pendingId, active.signal);
      if (!active.signal.aborted) {
        setImageId(ready.imageId);
        setProgress(100);
      }
    } catch (cause) {
      if (!active.signal.aborted) setError(adminError(cause));
    } finally {
      if (!active.signal.aborted) setUploading(false);
    }
  }
  return {
    preview,
    imageId,
    pendingId,
    progress,
    uploading,
    error,
    upload,
    retryConfirm,
  };
}
