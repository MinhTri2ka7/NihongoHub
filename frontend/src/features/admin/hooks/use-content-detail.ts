"use client";
import { useEffect, useState } from "react";
import type { ContentKind, ContentRecord } from "../schemas/learning.schema";
import { readContent } from "../services/learning-api";
import { adminError } from "../services/admin-api";
export function useContentDetail(kind: ContentKind, path: string, id?: string) {
  const [result, setResult] = useState<{
    key: string;
    data?: ContentRecord;
    error: string;
  } | null>(null);
  const [revision, setRevision] = useState(0);
  const key = `${kind}:${path}:${id}:${revision}`;
  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    void readContent(
      kind,
      `${path}/${encodeURIComponent(id)}`,
      controller.signal,
    )
      .then((data) => {
        if (!controller.signal.aborted) setResult({ key, data, error: "" });
      })
      .catch((cause) => {
        if (!controller.signal.aborted)
          setResult({ key, error: adminError(cause) });
      });
    return () => controller.abort();
  }, [kind, path, id, key]);
  const current = result?.key === key ? result : null;
  return {
    data: current?.data,
    error: current?.error ?? "",
    loading: Boolean(id && !current),
    retry: () => setRevision((v) => v + 1),
  };
}
