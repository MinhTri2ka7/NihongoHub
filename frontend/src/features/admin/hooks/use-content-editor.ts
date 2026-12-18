"use client";
import { useEffect, useRef, useState } from "react";
import {
  contentWriteSchemas,
  initialContent,
} from "../schemas/learning.schema";
import type { ContentKind, ContentRecord } from "../schemas/learning.schema";
import { saveContent } from "../services/learning-api";
import { adminError } from "../services/admin-api";

export function useContentEditor(
  kind: ContentKind,
  path: string,
  record: ContentRecord | undefined,
  onSaved: (record: ContentRecord) => void,
) {
  const [values, setValues] = useState(() => initialContent(kind, record));
  const [dirty, setDirty] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const request = useRef<AbortController | null>(null);
  const inFlight = useRef(false);
  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  function change(key: string, value: unknown) {
    setDirty(true);
    setValues((old) => ({ ...old, [key]: value }));
  }
  function patch(changes: Record<string, unknown>) {
    setDirty(true);
    setValues((old) => ({ ...old, ...changes }));
  }
  async function submit() {
    const parsed = contentWriteSchemas[kind].safeParse(values);
    if (!parsed.success) {
      setError(
        parsed.error.issues
          .slice(0, 5)
          .map((issue) => issue.message)
          .join(" · "),
      );
      return;
    }
    if (inFlight.current) return;
    inFlight.current = true;
    const controller = new AbortController();
    request.current = controller;
    setPending(true);
    setError("");
    try {
      const result = await saveContent(
        kind,
        path,
        record?.id,
        values,
        controller.signal,
      );
      if (!controller.signal.aborted) {
        setDirty(false);
        onSaved(result);
      }
    } catch (cause) {
      if (!controller.signal.aborted) setError(adminError(cause));
    } finally {
      inFlight.current = false;
      if (!controller.signal.aborted) setPending(false);
    }
  }
  return { values, change, patch, dirty, pending, error, submit };
}
