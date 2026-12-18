"use client";

import { useEffect, useState } from "react";
import type { z } from "zod";
import { adminError, readAdminPage } from "../services/admin-api";
import type { AdminPage } from "../schemas/admin.schema";

export function useAdminList<T extends z.ZodType>(
  path: string,
  schema: T,
  query: Record<string, string | number>,
  enabled = true,
) {
  const [result, setResult] = useState<{
    key: string;
    data: AdminPage<z.infer<T>> | null;
    error: string;
  } | null>(null);
  const [revision, setRevision] = useState(0);
  const queryKey = JSON.stringify(query);
  const requestKey = `${path}:${queryKey}:${revision}`;
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    void readAdminPage(path, schema, JSON.parse(queryKey), controller.signal)
      .then((value) => {
        if (!controller.signal.aborted)
          setResult({ key: requestKey, data: value, error: "" });
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted)
          setResult({ key: requestKey, data: null, error: adminError(cause) });
      });
    return () => controller.abort();
  }, [path, schema, queryKey, revision, enabled, requestKey]);
  const current = result?.key === requestKey ? result : null;
  return {
    data: current?.data ?? null,
    error: current?.error ?? "",
    loading: enabled && !current,
    reload: () => setRevision((value) => value + 1),
  };
}
