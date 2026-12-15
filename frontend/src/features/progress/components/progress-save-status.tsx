"use client";

import type { ProgressSaveState } from "../hooks/use-learning-session";

export function ProgressSaveStatus({
  state,
}: {
  state: ProgressSaveState;
}) {
  if (state === "idle") return null;
  if (state === "saving") {
    return <p role="status">Đang lưu thống kê phiên học…</p>;
  }
  if (state === "error") return null;
  return <p role="status">Đã lưu thống kê phiên học.</p>;
}
