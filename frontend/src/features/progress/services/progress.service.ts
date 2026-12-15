import { getProtectedApiClient } from "../../auth/services/auth-client";
import {
  progressOverviewSchema,
  recordedProgressSessionSchema,
} from "../schemas/progress.schema";
import type { ProgressActivityType } from "../schemas/progress.schema";

export async function recordProgressSession(input: {
  clientSessionId: string;
  activityType: ProgressActivityType;
  durationSeconds: number;
  answeredCount: number;
  correctCount: number;
}) {
  const { data } = await getProtectedApiClient().post(
    "/progress/sessions",
    input,
  );
  return recordedProgressSessionSchema.parse(data);
}

export async function getProgressOverview(
  timeZone: string,
  signal?: AbortSignal,
) {
  const { data } = await getProtectedApiClient().get("/progress/overview", {
    params: { timeZone },
    signal,
  });
  return progressOverviewSchema.parse(data);
}
