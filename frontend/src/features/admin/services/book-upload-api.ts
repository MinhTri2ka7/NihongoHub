"use client";
import axios from "axios";
import { getProtectedApiClient } from "@/features/auth/services/auth-client";
import {
  bookUploadSchema,
  bookReadySchema,
  bookPartUrlSchema,
  validateBookFile,
} from "../schemas/book-upload.schema";
import { uploadBookParts } from "./book-upload-transfer";
const path = "/admin/market/books/uploads";
export async function bookFingerprint(file: File) {
  const sample = new Blob([
    String(file.size),
    file.slice(0, 65536),
    file.slice(Math.max(0, file.size - 65536)),
  ]);
  const hash = await crypto.subtle.digest(
    "SHA-256",
    await sample.arrayBuffer(),
  );
  return [...new Uint8Array(hash)]
    .map((n) => n.toString(16).padStart(2, "0"))
    .join("");
}
export async function createBookUpload(
  file: File,
  fingerprint: string,
  signal: AbortSignal,
) {
  const contentType = validateBookFile(file);
  const { data } = await getProtectedApiClient().post(
    path,
    { fileName: file.name, contentType, sizeBytes: file.size, fingerprint },
    { signal },
  );
  return bookUploadSchema.parse(data);
}
export async function getBookUpload(id: string, signal: AbortSignal) {
  const { data } = await getProtectedApiClient().get(
    `${path}/${encodeURIComponent(id)}`,
    { signal },
  );
  const result = bookUploadSchema.parse(data);
  if (result.fileId !== id) throw Error("Phiên upload không khớp.");
  return result;
}
export async function finishBookUpload(
  id: string,
  signal: AbortSignal,
  action: "complete" | "abort" = "complete",
) {
  const { data } = await getProtectedApiClient().post(
    `${path}/${encodeURIComponent(id)}/${action}`,
    undefined,
    { signal, timeout: 150000 },
  );
  const result = (
    action === "complete" ? bookReadySchema : bookUploadSchema
  ).parse(data);
  if (result.fileId !== id) throw Error("Phiên upload không khớp.");
  return result;
}
export async function sendBookParts(
  session: Parameters<typeof uploadBookParts>[0],
  file: File,
  signal: AbortSignal,
  progress: (loaded: number) => void,
) {
  return uploadBookParts(session, file, {
    signal,
    progress,
    partUrl: async (partNumber, signal) => {
      const { data } = await getProtectedApiClient().post(
        `${path}/${session.fileId}/parts/${partNumber}/url`,
        undefined,
        { signal },
      );
      const result = bookPartUrlSchema.parse(data);
      if (result.partNumber !== partNumber) throw Error("Part không khớp.");
      return result.uploadUrl;
    },
    put: async (url, part, signal, progress) => {
      await axios.put(url, part, {
        signal,
        timeout: 0,
        headers: { "Content-Type": "application/octet-stream" },
        onUploadProgress: (event) => progress(event.loaded),
      });
    },
    retryDelay: (attempt, signal) =>
      new Promise((resolve, reject) => {
        const abort = () => {
          clearTimeout(timer);
          reject(new DOMException("Aborted", "AbortError"));
        };
        const timer = setTimeout(() => {
          signal.removeEventListener("abort", abort);
          resolve();
        }, attempt * 700);
        if (signal.aborted) abort();
        else signal.addEventListener("abort", abort, { once: true });
      }),
  });
}
