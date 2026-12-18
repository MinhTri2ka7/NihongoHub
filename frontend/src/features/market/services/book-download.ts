"use client";
import { z } from "zod";
import { getProtectedApiClient } from "@/features/auth/services/auth-client";
import { getBrowserApiUrl } from "@/config/api";
export async function startBookDownload(fileId: string, signal: AbortSignal) {
  if (!z.string().uuid().safeParse(fileId).success)
    throw Error("File sách không hợp lệ.");
  const { data } = await getProtectedApiClient().post(
    `/market/books/${fileId}/download-session`,
    undefined,
    { signal, withCredentials: true },
  );
  const result = z
    .object({
      downloadPath: z.literal(`/market/books/${fileId}/download`),
      fileName: z.string(),
      sizeBytes: z.number().int().positive(),
      bytesPerSecond: z.number().positive(),
    })
    .parse(data);
  if (signal.aborted) return;
  const link = document.createElement("a");
  link.href = getBrowserApiUrl() + result.downloadPath;
  document.body.appendChild(link);
  link.click();
  link.remove();
}
