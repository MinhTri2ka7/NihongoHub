"use client";

import axios from "axios";
import type { z } from "zod";
import { getProtectedApiClient } from "@/features/auth/services/auth-client";
import {
  imageReadySchema,
  imageUploadSchema,
  orderDetailSchema,
  overviewSchema,
  pageSchema,
  productSchema,
  saveProductSchema,
  walletOverviewSchema,
} from "../schemas/admin.schema";
import type { SaveProduct } from "../schemas/admin.schema";

export async function readAdminPage<T extends z.ZodType>(
  path: string,
  schema: T,
  query: Record<string, string | number>,
  signal?: AbortSignal,
) {
  const { data } = await getProtectedApiClient().get(path, {
    params: query,
    signal,
  });
  return pageSchema(schema).parse(data);
}
export async function readOverview(signal?: AbortSignal) {
  const client = getProtectedApiClient();
  const [market, wallet] = await Promise.all([
    client.get("/admin/market/overview", { signal }),
    client.get("/admin/wallet/overview", { signal }),
  ]);
  return {
    ...overviewSchema.parse(market.data),
    ...walletOverviewSchema.parse(wallet.data),
  };
}
export async function readMarketOverview(signal?: AbortSignal) {
  const { data } = await getProtectedApiClient().get("/admin/market/overview", {
    signal,
  });
  return overviewSchema.parse(data);
}
export async function saveProduct(
  id: string | undefined,
  input: SaveProduct,
  signal?: AbortSignal,
) {
  const payload = saveProductSchema.parse(input);
  const client = getProtectedApiClient();
  const { data } = id
    ? await client.put(
        `/admin/market/products/${encodeURIComponent(id)}`,
        payload,
        { signal },
      )
    : await client.post("/admin/market/products", payload, { signal });
  return productSchema.parse(data);
}
export async function readOrder(id: string, signal?: AbortSignal) {
  const { data } = await getProtectedApiClient().get(
    `/admin/market/orders/${encodeURIComponent(id)}`,
    { signal },
  );
  return orderDetailSchema.parse(data);
}
export async function readAdminImage(
  path: string,
  signal?: AbortSignal,
): Promise<Blob> {
  const { data } = await getProtectedApiClient().get<Blob>(path, {
    responseType: "blob",
    signal,
  });
  return data;
}
export async function uploadCover(
  file: File,
  onProgress: (progress: number) => void,
  onImageId: (id: string) => void,
  signal: AbortSignal,
) {
  const client = getProtectedApiClient();
  const { data } = await client.post(
    "/admin/market/images/upload-url",
    { fileName: file.name, contentType: file.type, sizeBytes: file.size },
    { signal },
  );
  const pending = imageUploadSchema.parse(data);
  onImageId(pending.imageId);
  // Standalone request deliberately excludes application auth interceptors and cookies.
  await axios.put(pending.uploadUrl, file, {
    headers: pending.headers,
    withCredentials: false,
    signal,
    timeout: 120000,
    onUploadProgress: (event) =>
      onProgress(
        Math.min(
          95,
          Math.round((event.loaded / (event.total || file.size)) * 95),
        ),
      ),
  });
  const ready = await confirmCover(pending.imageId, signal);
  onProgress(100);
  return ready;
}
export async function confirmCover(id: string, signal?: AbortSignal) {
  const { data } = await getProtectedApiClient().post(
    `/admin/market/images/${encodeURIComponent(id)}/confirm`,
    undefined,
    { signal },
  );
  return imageReadySchema.parse(data);
}
export function adminError(error: unknown) {
  if (axios.isAxiosError(error)) {
    if (error.response?.status === 403)
      return "Bạn không có quyền admin trong phiên hiện tại. Hãy đăng nhập lại nếu vừa được cấp quyền.";
    if (error.response?.status === 401)
      return "Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.";
    const message = error.response?.data?.message;
    if (typeof message === "string" && message.length < 250) return message;
  }
  return "Chưa thực hiện được thao tác. Vui lòng thử lại.";
}
