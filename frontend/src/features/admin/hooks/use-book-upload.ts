"use client";
import { useEffect, useRef, useState } from "react";
import { useAuthStore } from "@/stores/auth.store";
import type { BookUpload } from "../schemas/book-upload.schema";
import { validateBookFile } from "../schemas/book-upload.schema";
import {
  bookFingerprint,
  createBookUpload,
  finishBookUpload,
  getBookUpload,
  sendBookParts,
} from "../services/book-upload-api";
import { adminError } from "../services/admin-api";

export function useBookUpload(
  scope: string,
  onReady: (fileId: string) => void,
) {
  const userId = useAuthStore((state) => state.user?.id);
  const key = `nihongo.book-upload:${userId ?? "none"}:${scope}`;
  const [session, setSession] = useState<BookUpload>();
  const [stored, setStored] = useState<{ key: string; id: string }>();
  const [file, setFile] = useState<File>();
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const request = useRef<AbortController | null>(null),
    inFlight = useRef(false);
  useEffect(() => {
    try {
      const id = localStorage.getItem(key);
      if (id && /^[a-f0-9-]{36}$/i.test(id))
        queueMicrotask(() => setStored({ key, id }));
    } catch {}
    return () => request.current?.abort();
  }, [key]);
  function remember(value: BookUpload) {
    setSession(value);
    setStored({ key, id: value.fileId });
    try {
      localStorage.setItem(key, value.fileId);
    } catch {}
  }
  const resumeId =
    session?.fileId ?? (stored?.key === key ? stored.id : undefined);
  async function run(selected?: File) {
    if (inFlight.current || !userId) return;
    inFlight.current = true;
    setBusy(true);
    setError("");
    const controller = new AbortController();
    request.current = controller;
    try {
      const candidate = selected ?? file;
      let current: BookUpload;
      if (resumeId) {
        try {
          current = await getBookUpload(resumeId, controller.signal);
        } catch (cause) {
          if (!controller.signal.aborted) {
            try {
              const recovered = await finishBookUpload(
                resumeId,
                controller.signal,
              );
              if (
                candidate &&
                (candidate.name !== recovered.fileName ||
                  candidate.size !== recovered.sizeBytes ||
                  (await bookFingerprint(candidate)) !== recovered.fingerprint)
              )
                throw Error("File đã chọn không khớp phiên vừa khôi phục.");
              remember(recovered);
              onReady(recovered.fileId);
              setProgress(recovered.sizeBytes);
              return;
            } catch {}
          }
          throw cause;
        }
      } else {
        if (!candidate) throw Error("Chọn file để upload.");
        validateBookFile(candidate);
        current = await createBookUpload(
          candidate,
          await bookFingerprint(candidate),
          controller.signal,
        );
        remember(current);
      }
      if (current.status === "READY") {
        remember(current);
        if (
          candidate &&
          (candidate.name !== current.fileName ||
            candidate.size !== current.sizeBytes ||
            (await bookFingerprint(candidate)) !== current.fingerprint)
        )
          throw Error(
            "Phiên đã hoàn tất cho file khác. Bấm Tải file khác để tạo phiên mới.",
          );
        setProgress(current.sizeBytes);
        onReady(current.fileId);
        return;
      }
      if (current.status === "COMPLETING") {
        const ready = await finishBookUpload(current.fileId, controller.signal);
        remember(ready);
        onReady(ready.fileId);
        return;
      }
      if (current.status !== "PENDING")
        throw Error("Phiên đã đóng. Hủy phiên cũ để chọn file mới.");
      remember(current);
      if (!candidate)
        throw Error("Chọn lại đúng file để tiếp tục phiên upload.");
      validateBookFile(candidate);
      if (
        candidate.size !== current.sizeBytes ||
        candidate.name !== current.fileName ||
        (await bookFingerprint(candidate)) !== current.fingerprint
      )
        throw Error(
          "File đã chọn không khớp phiên đang upload. Hãy chọn lại file gốc.",
        );
      await sendBookParts(current, candidate, controller.signal, setProgress);
      const ready = await finishBookUpload(current.fileId, controller.signal);
      remember(ready);
      setProgress(ready.sizeBytes);
      onReady(ready.fileId);
    } catch (cause) {
      if (!controller.signal.aborted)
        setError(
          cause instanceof Error && !("isAxiosError" in cause)
            ? cause.message
            : adminError(cause),
        );
    } finally {
      inFlight.current = false;
      if (!controller.signal.aborted) setBusy(false);
    }
  }
  function pause() {
    request.current?.abort();
    setBusy(false);
    setError("Đã tạm dừng. Có thể tiếp tục từ part chưa hoàn tất.");
  }
  async function cancel() {
    if (!resumeId || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError("");
    const controller = new AbortController();
    request.current = controller;
    try {
      await finishBookUpload(resumeId, controller.signal, "abort");
      setSession(undefined);
      setStored(undefined);
      setFile(undefined);
      setProgress(0);
      try {
        localStorage.removeItem(key);
      } catch {}
    } catch (cause) {
      if (!controller.signal.aborted) setError(adminError(cause));
    } finally {
      inFlight.current = false;
      if (!controller.signal.aborted) setBusy(false);
    }
  }
  function select(selected: File) {
    try {
      validateBookFile(selected);
      setFile(selected);
      setError("");
    } catch (cause) {
      setFile(undefined);
      setError((cause as Error).message);
    }
  }
  function chooseAnother() {
    if (inFlight.current) return;
    setSession(undefined);
    setStored(undefined);
    setFile(undefined);
    setProgress(0);
    setError("");
    try {
      localStorage.removeItem(key);
    } catch {}
  }
  return {
    session,
    resumeId,
    file,
    busy,
    progress,
    error,
    select,
    run,
    pause,
    cancel,
    chooseAnother,
  };
}
