"use client";

import { z } from "zod";
import { getProtectedApiClient } from "../../auth/services/auth-client";

const questionTypeCountsSchema = z.object({
  CHOOSE_PATTERN: z.number().int().nonnegative(),
  REORDER_SENTENCE: z.number().int().nonnegative(),
  DIALOGUE_GAP: z.number().int().nonnegative(),
  REWRITE_SENTENCE: z.number().int().nonnegative(),
});
const pointSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  pattern: z.string(),
  explanation: z.string(),
  orderIndex: z.number().int(),
});
const stageSchema = z.object({
  id: z.string().uuid(),
  stageNumber: z.number().int(),
  title: z.string(),
  description: z.string().nullable(),
  questionCount: z.number().int().nonnegative(),
  questionTypeCounts: questionTypeCountsSchema,
  points: z.array(pointSchema),
});
const topicSchema = z.object({
  id: z.string().uuid(),
  slug: z.string(),
  title: z.string(),
  description: z.string().nullable(),
  category: z.string(),
  jlptLevel: z.string(),
  orderIndex: z.number().int(),
});
const topicPageSchema = z.object({
  items: z.array(topicSchema),
  categories: z.array(z.string()),
  limit: z.number().int().min(1).max(30),
  hasMore: z.boolean(),
  nextCursor: z.string().nullable(),
});
const topicDetailSchema = topicSchema
  .omit({ orderIndex: true })
  .extend({ stages: z.array(stageSchema) });
const choiceSchema = z.object({
  id: z.string().uuid(),
  questionId: z.string().uuid(),
  text: z.string(),
  isCorrect: z.boolean(),
  order: z.number().int(),
});
const reorderItemSchema = z.object({
  id: z.string().uuid(),
  questionId: z.string().uuid(),
  text: z.string(),
  position: z.number().int(),
});
const acceptedAnswerSchema = z.object({
  id: z.string().uuid(),
  questionId: z.string().uuid(),
  text: z.string(),
  matchMode: z.string(),
});
const questionSchema = z
  .object({
    id: z.string().uuid(),
    grammarPointId: z.string().uuid().nullable(),
    typeKey: z.enum([
      "CHOOSE_PATTERN",
      "REORDER_SENTENCE",
      "DIALOGUE_GAP",
      "REWRITE_SENTENCE",
    ]),
    prompt: z.string().min(1),
    context: z.string().nullable(),
    explanation: z.string().nullable(),
    questionOrder: z.number().int(),
    pointTitle: z.string().nullable(),
    pattern: z.string().nullable(),
    grammarExplanation: z.string().nullable(),
    options: z.array(choiceSchema),
    reorderItems: z.array(reorderItemSchema),
    acceptedAnswers: z.array(acceptedAnswerSchema),
  })
  .superRefine((question, context) => {
    if (
      question.typeKey === "CHOOSE_PATTERN" ||
      question.typeKey === "DIALOGUE_GAP"
    ) {
      const correct = question.options.filter(
        (option) => option.isCorrect,
      ).length;
      if (question.options.length < 2 || correct !== 1) {
        context.addIssue({
          code: "custom",
          message: "Question options are incomplete",
          path: ["options"],
        });
      }
    }
    if (
      question.typeKey === "REORDER_SENTENCE" &&
      question.reorderItems.length < 2
    ) {
      context.addIssue({
        code: "custom",
        message: "Sentence items are incomplete",
        path: ["reorderItems"],
      });
    }
    if (
      question.typeKey === "REWRITE_SENTENCE" &&
      question.acceptedAnswers.length === 0
    ) {
      context.addIssue({
        code: "custom",
        message: "Accepted answers are missing",
        path: ["acceptedAnswers"],
      });
    }
  });
const stageQuestionsSchema = z
  .object({
    topicSlug: z.string(),
    stageId: z.string().uuid(),
    stageNumber: z.number().int(),
    title: z.string(),
    questionCount: z.number().int().nonnegative(),
    items: z.array(questionSchema),
  })
  .superRefine((stage, context) => {
    if (
      stage.questionCount !== stage.items.length ||
      new Set(stage.items.map((item) => item.id)).size !== stage.items.length
    ) {
      context.addIssue({
        code: "custom",
        message: "Stage questions are inconsistent",
        path: ["items"],
      });
    }
  });
const theoryBlockSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("text"), text: z.string() }),
  z.object({
    type: z.literal("pattern"),
    pattern: z.string(),
    note: z.string().optional(),
  }),
  z.object({
    type: z.literal("example"),
    japanese: z.string(),
    reading: z.string(),
    meaning: z.string(),
  }),
]);
const pointLessonSchema = z.object({
  topicSlug: z.string(),
  topicTitle: z.string(),
  jlptLevel: z.string(),
  stageId: z.string().uuid(),
  stageNumber: z.number().int(),
  stageTitle: z.string(),
  point: pointSchema.extend({ id: z.string().uuid() }),
  sections: z.array(
    z.object({
      id: z.string().uuid(),
      title: z.string(),
      sectionOrder: z.number().int(),
      theoryContent: z.array(theoryBlockSchema),
    }),
  ),
});
export type GrammarStage = z.infer<typeof stageSchema>;
export type GrammarTopic = z.infer<typeof topicSchema>;
export type GrammarTopicDetail = z.infer<typeof topicDetailSchema>;
export type GrammarQuestion = z.infer<typeof questionSchema>;
export type GrammarTheoryBlock = z.infer<typeof theoryBlockSchema>;
export type GrammarPoint = z.infer<typeof pointSchema>;
export type GrammarPointLesson = z.infer<typeof pointLessonSchema>;

export async function listGrammarTopics(
  signal?: AbortSignal,
  cursor?: string | null,
  filters?: { category: string; search: string; level: string },
) {
  return topicPageSchema.parse(
    (
      await getProtectedApiClient().get("/grammar/topics", {
        signal,
        params: {
          ...(cursor ? { cursor } : {}),
          ...(filters?.category ? { category: filters.category } : {}),
          ...(filters?.search ? { search: filters.search } : {}),
          ...(filters?.level ? { level: filters.level } : {}),
        },
      })
    ).data,
  );
}

export async function getGrammarTopic(slug: string, signal?: AbortSignal) {
  return topicDetailSchema.parse(
    (
      await getProtectedApiClient().get(
        `/grammar/topics/${encodeURIComponent(slug)}`,
        { signal },
      )
    ).data,
  );
}

export async function getGrammarStageQuestions(
  slug: string,
  stageId: string,
  signal?: AbortSignal,
) {
  const data = stageQuestionsSchema.parse(
    (
      await getProtectedApiClient().get(
        `/grammar/topics/${encodeURIComponent(slug)}/stages/${encodeURIComponent(stageId)}/questions`,
        { signal },
      )
    ).data,
  );
  if (data.topicSlug !== slug || data.stageId !== stageId)
    throw new Error("Grammar stage response mismatch");
  return data;
}

export async function getGrammarPointLesson(
  slug: string,
  stageId: string,
  pointId: string,
  signal?: AbortSignal,
): Promise<GrammarPointLesson> {
  const data = pointLessonSchema.parse(
    (
      await getProtectedApiClient().get(
        `/grammar/topics/${encodeURIComponent(slug)}/stages/${encodeURIComponent(stageId)}/points/${encodeURIComponent(pointId)}`,
        { signal },
      )
    ).data,
  );
  if (
    data.topicSlug !== slug ||
    data.stageId !== stageId ||
    data.point.id !== pointId
  ) {
    throw new Error("Grammar lesson response mismatch");
  }
  return data;
}
