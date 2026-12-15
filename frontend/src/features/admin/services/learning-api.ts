"use client";
import { z } from "zod";
import { getProtectedApiClient } from "@/features/auth/services/auth-client";
import {
  contentSchemas,
  contentWriteSchemas,
} from "../schemas/learning.schema";
import type { ContentKind, ContentRecord } from "../schemas/learning.schema";

export async function readContent(
  kind: ContentKind,
  path: string,
  signal?: AbortSignal,
): Promise<ContentRecord> {
  const { data } = await getProtectedApiClient().get(path, { signal });
  return contentSchemas[kind].parse(data);
}
export async function saveContent(
  kind: ContentKind,
  path: string,
  id: string | undefined,
  input: Record<string, unknown>,
  signal?: AbortSignal,
): Promise<ContentRecord> {
  const payload = contentWriteSchemas[kind].parse(input);
  const client = getProtectedApiClient();
  const { data } = id
    ? await client.put(`${path}/${encodeURIComponent(id)}`, payload, { signal })
    : await client.post(path, payload, { signal });
  return contentSchemas[kind].parse(data);
}
export async function importLibraryCsv(file: File, signal: AbortSignal) {
  if (
    !file.name.toLowerCase().endsWith(".csv") ||
    file.size === 0 ||
    file.size > 1048576
  )
    throw new Error("Chọn file CSV tối đa 1 MiB.");
  const form = new FormData();
  form.append("file", file);
  const { data } = await getProtectedApiClient().post(
    "/admin/vocabulary/words/import",
    form,
    { signal },
  );
  return z.object({ importedCount: z.number().int().positive() }).parse(data);
}
