import { z } from "zod";

export const vocabularyLevelSchema = z.enum(["N1", "N2", "N3", "N4", "N5"]);
export const vocabularyPracticeStatusSchema = z.enum([
  "completed",
  "active",
  "locked",
]);

export const vocabularyCurrentStageSchema = z.object({
  id: z.string().uuid(),
  title: z.string().min(1),
  stageNumber: z.number().int().positive(),
});

export const vocabularyTopicSchema = z.object({
  id: z.string().uuid(),
  slug: z.string().min(1),
  name: z.string().min(1),
  description: z.string().nullable(),
  levels: z.array(vocabularyLevelSchema),
  practiceStageCount: z.number().int().nonnegative(),
  wordCount: z.number().int().nonnegative(),
  masteredWords: z.number().int().nonnegative(),
  isEnrolled: z.boolean(),
  currentStage: vocabularyCurrentStageSchema.nullable(),
});

export const vocabularyPracticeStageSchema = z.object({
  id: z.string().uuid(),
  title: z.string().min(1),
  description: z.string().nullable(),
  level: vocabularyLevelSchema,
  stageNumber: z.number().int().positive(),
  wordCount: z.number().int().min(0),
  masteredWords: z.number().int().min(0),
  status: vocabularyPracticeStatusSchema,
});

export const vocabularyPageMetadataSchema = z.object({
  limit: z.number().int().min(1).max(30),
  hasMore: z.boolean(),
  nextCursor: z.string().nullable(),
});

export const vocabularyPageSchema = <T extends z.ZodType>(itemSchema: T) =>
  z
    .object({ items: z.array(itemSchema) })
    .extend(vocabularyPageMetadataSchema.shape);

export const vocabularyTopicListSchema = vocabularyPageSchema(
  vocabularyTopicSchema,
);

export const vocabularyTopicDetailSchema = vocabularyTopicSchema.extend({
  stages: vocabularyPageSchema(vocabularyPracticeStageSchema),
});

export const vocabularyTopicEnrollmentSchema = z.object({
  slug: z.string().min(1),
  isEnrolled: z.literal(true),
  currentStage: vocabularyTopicSchema.shape.currentStage,
});

export type VocabularyLevel = z.infer<typeof vocabularyLevelSchema>;
export type VocabularyPracticeStatus = z.infer<
  typeof vocabularyPracticeStatusSchema
>;
export type VocabularyCurrentStage = z.infer<
  typeof vocabularyCurrentStageSchema
>;
export type VocabularyPracticeStage = z.infer<
  typeof vocabularyPracticeStageSchema
>;
export type VocabularyTopic = z.infer<typeof vocabularyTopicSchema>;
export type VocabularyPage<T> = { items: T[] } & z.infer<
  typeof vocabularyPageMetadataSchema
>;
export type VocabularyTopicPage = z.infer<typeof vocabularyTopicListSchema>;
export type VocabularyTopicDetail = z.infer<typeof vocabularyTopicDetailSchema>;
export type VocabularyTopicEnrollment = z.infer<
  typeof vocabularyTopicEnrollmentSchema
>;

export type VocabularyTopicResponse = VocabularyTopic;
export type VocabularyTopicDetailResponse = VocabularyTopicDetail;
