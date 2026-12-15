"use client";

import { useCallback, useRef, useState } from "react";
import { recordProgressSession } from "../services/progress.service";
import type { ProgressActivityType } from "../schemas/progress.schema";

export type ProgressSaveState = "idle" | "saving" | "saved" | "error";

type SessionStats = { answeredCount: number; correctCount: number };
type TrackedSession = {
  id: string;
  startedAt: number;
  saveState: ProgressSaveState;
};

function newTrackedSession(): TrackedSession {
  return {
    id: globalThis.crypto.randomUUID(),
    startedAt: globalThis.performance.now(),
    saveState: "idle",
  };
}

export function useLearningSession(activityType: ProgressActivityType) {
  const session = useRef<TrackedSession>(newTrackedSession());
  const lastStats = useRef<SessionStats | null>(null);
  const [saveState, setSaveState] = useState<ProgressSaveState>("idle");

  const send = useCallback(async () => {
    const current = session.current;
    const stats = lastStats.current;
    if (
      !stats ||
      current.saveState === "saving" ||
      current.saveState === "saved"
    )
      return;
    current.saveState = "saving";
    setSaveState("saving");
    try {
      await recordProgressSession({
        clientSessionId: current.id,
        activityType,
        durationSeconds: Math.min(
          86400,
          Math.max(
            0,
            Math.floor(
              (globalThis.performance.now() - current.startedAt) / 1000,
            ),
          ),
        ),
        ...stats,
      });
      if (session.current.id !== current.id) return;
      current.saveState = "saved";
      setSaveState("saved");
    } catch {
      if (session.current.id !== current.id) return;
      current.saveState = "error";
      setSaveState("error");
    }
  }, [activityType]);

  const complete = useCallback(
    (stats: SessionStats) => {
      if (session.current.saveState !== "idle") return;
      lastStats.current = stats;
      void send();
    },
    [send],
  );

  const retry = useCallback(() => {
    if (session.current.saveState === "error") void send();
  }, [send]);

  const startNewSession = useCallback(() => {
    session.current = newTrackedSession();
    lastStats.current = null;
    setSaveState("idle");
  }, []);

  return { saveState, complete, retry, startNewSession };
}
