import { z } from "zod";

export const progressActivityTypeSchema = z.enum([
  "vocabulary_games",
  "vocabulary_quiz",
  "custom_quiz",
  "grammar_stage",
]);

const progressDaySchema = z.object({
  date: z.iso.date(),
  durationSeconds: z.number().int().nonnegative(),
  sessionCount: z.number().int().nonnegative(),
});

export const progressOverviewSchema = z.object({
  today: progressDaySchema,
  days: z.array(progressDaySchema).length(7),
  weekDurationSeconds: z.number().int().nonnegative(),
  weekSessionCount: z.number().int().nonnegative(),
  weekAnsweredCount: z.number().int().nonnegative(),
  weekCorrectCount: z.number().int().nonnegative(),
  activeDaysThisWeek: z.number().int().min(0).max(7),
  currentStreakDays: z.number().int().nonnegative(),
  recentActivities: z.array(
    z.object({
      id: z.string().uuid(),
      activityType: progressActivityTypeSchema,
      durationSeconds: z.number().int().nonnegative(),
      answeredCount: z.number().int().nonnegative(),
      correctCount: z.number().int().nonnegative(),
      completedAt: z.iso.datetime({ offset: true }),
    }),
  ),
});

export const recordedProgressSessionSchema = z.object({
  clientSessionId: z.string().uuid(),
  recorded: z.boolean(),
  completedAt: z.iso.datetime({ offset: true }),
});

export type ProgressOverview = z.infer<typeof progressOverviewSchema>;
export type ProgressActivityType = z.infer<typeof progressActivityTypeSchema>;
