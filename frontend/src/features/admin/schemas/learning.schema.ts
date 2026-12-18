import { z } from "zod";

const id = z.string().uuid();
const version = { id, updatedAt: z.string() };
const status = z.enum(["draft", "published"]);
const level = z.enum(["N1", "N2", "N3", "N4", "N5"]);
const text = z.string();
const optionalText = z.string().nullable();
export const pickedWordSchema = z.object({
  id,
  word: text,
  reading: text,
  meaning: text,
});
export type PickedWord = z.infer<typeof pickedWordSchema>;
export const libraryWordSchema = z.object({
  ...version,
  word: text,
  reading: text,
  meaning: text,
  example: optionalText,
  level: level.nullable(),
  category: optionalText,
  stageCount: z.number().optional(),
  quizCount: z.number().optional(),
});
const vocabularyTopicSchema = z.object({
  ...version,
  slug: text,
  name: text,
  description: optionalText,
  orderIndex: z.number(),
  status,
  stageCount: z.number().optional(),
});
const vocabularyStageSchema = z.object({
  ...version,
  topicId: id,
  title: text,
  description: optionalText,
  level,
  stageNumber: z.number(),
  status,
  wordCount: z.number().optional(),
  wordIds: z.array(id).optional(),
  words: z.array(pickedWordSchema).optional(),
});
export const quizQuestionSchema = z.object({
  id: id.optional(),
  questionText: text,
  optionA: text,
  optionB: text,
  optionC: text,
  optionD: text,
  correctAnswer: z.enum(["A", "B", "C", "D"]),
  explanation: optionalText,
});
export type QuizQuestion = z.infer<typeof quizQuestionSchema>;
const quizSchema = z.object({
  ...version,
  title: text,
  description: optionalText,
  category: optionalText,
  quizType: z.enum(["custom", "vocabulary"]),
  status,
  questionCount: z.number().optional(),
  wordCount: z.number().optional(),
  questions: z.array(quizQuestionSchema).optional(),
  wordIds: z.array(id).optional(),
  words: z.array(pickedWordSchema).optional(),
});
const grammarTopicSchema = z.object({
  ...version,
  slug: text,
  title: text,
  description: optionalText,
  category: text,
  jlptLevel: level,
  orderIndex: z.number(),
  status,
  stageCount: z.number().optional(),
});
const grammarStageSchema = z.object({
  ...version,
  topicId: id,
  title: text,
  description: optionalText,
  stageNumber: z.number(),
  pointCount: z.number().optional(),
  questionCount: z.number().optional(),
});
const grammarPointSchema = z.object({
  ...version,
  stageId: id,
  title: text,
  pattern: text,
  explanation: text,
  orderIndex: z.number(),
});
export const theoryBlockSchema = z.discriminatedUnion("type", [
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
export type TheoryBlock = z.infer<typeof theoryBlockSchema>;
const grammarSectionSchema = z.object({
  ...version,
  grammarPointId: id,
  title: text,
  sectionOrder: z.number(),
  theoryContent: z.array(theoryBlockSchema),
});
export const grammarTypes = [
  "CHOOSE_PATTERN",
  "DIALOGUE_GAP",
  "REORDER_SENTENCE",
  "REWRITE_SENTENCE",
] as const;
const grammarQuestionSchema = z.object({
  ...version,
  stageId: id,
  grammarPointId: id.nullable(),
  sectionId: id.nullable(),
  typeKey: z.enum(grammarTypes),
  prompt: text,
  context: optionalText,
  explanation: optionalText,
  questionOrder: z.number(),
  status,
  options: z.array(text).optional(),
  correctOption: z.number().optional(),
  items: z.array(text).optional(),
  answers: z.array(text).optional(),
});
export const contentSchemas = {
  word: libraryWordSchema,
  vocabularyTopic: vocabularyTopicSchema,
  vocabularyStage: vocabularyStageSchema,
  quiz: quizSchema,
  grammarTopic: grammarTopicSchema,
  grammarStage: grammarStageSchema,
  grammarPoint: grammarPointSchema,
  grammarSection: grammarSectionSchema,
  grammarQuestion: grammarQuestionSchema,
};
export type ContentKind = keyof typeof contentSchemas;
export type ContentRecord = z.infer<(typeof contentSchemas)[ContentKind]>;
const required = (max: number) =>
  z.string().trim().min(1, "Nhập nội dung.").max(max);
const order = z.number().int().min(0).max(1000000);
const positiveOrder = order.min(1);
const expectedUpdatedAt = z.string().optional();
const slug = z
  .string()
  .max(100)
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    "Slug gồm chữ thường, số và dấu gạch ngang.",
  );
const wordIds = z
  .array(id)
  .max(1000)
  .refine((ids) => new Set(ids).size === ids.length, "Danh sách có từ trùng.");
const writeQuestion = quizQuestionSchema.extend({
  questionText: required(4000),
  optionA: required(1000),
  optionB: required(1000),
  optionC: required(1000),
  optionD: required(1000),
  explanation: z.string().max(4000),
});
export const contentWriteSchemas = {
  word: z.object({
    word: required(200),
    reading: required(200),
    meaning: required(2000),
    example: z.string().max(4000).nullable(),
    level: level.nullable(),
    category: z.string().max(100).nullable(),
    expectedUpdatedAt,
  }),
  vocabularyTopic: z.object({
    slug,
    name: required(200),
    description: z.string().max(2000),
    orderIndex: order,
    status,
    expectedUpdatedAt,
  }),
  vocabularyStage: z
    .object({
      title: required(200),
      description: z.string().max(2000),
      level,
      stageNumber: positiveOrder,
      status,
      wordIds,
      expectedUpdatedAt,
    })
    .refine(
      (v) => v.status !== "published" || v.wordIds.length > 0,
      "Chọn ít nhất một từ trước khi xuất bản chặng.",
    ),
  quiz: z
    .object({
      title: required(200),
      description: z.string().max(2000),
      category: z.string().max(100),
      quizType: z.enum(["custom", "vocabulary"]),
      status,
      questions: z.array(writeQuestion).max(200),
      wordIds,
      expectedUpdatedAt,
    })
    .superRefine((v, ctx) => {
      if (
        (v.quizType === "custom" && v.wordIds.length) ||
        (v.quizType === "vocabulary" && v.questions.length)
      )
        ctx.addIssue({
          code: "custom",
          message: "Nội dung không đúng loại quiz.",
        });
      if (
        v.status === "published" &&
        !(v.quizType === "custom" ? v.questions.length : v.wordIds.length)
      )
        ctx.addIssue({
          code: "custom",
          message: "Thêm ít nhất một câu hoặc từ trước khi xuất bản.",
        });
      for (const q of v.questions)
        if (
          new Set(
            [q.optionA, q.optionB, q.optionC, q.optionD].map((o) =>
              o.normalize("NFC").trim(),
            ),
          ).size !== 4
        )
          ctx.addIssue({
            code: "custom",
            message: "Bốn lựa chọn của mỗi câu phải khác nhau.",
          });
    }),
  grammarTopic: z.object({
    slug,
    title: required(200),
    description: z.string().max(2000),
    category: required(100),
    jlptLevel: level,
    orderIndex: order,
    status,
    expectedUpdatedAt,
  }),
  grammarStage: z.object({
    title: required(200),
    description: z.string().max(2000),
    stageNumber: positiveOrder,
    expectedUpdatedAt,
  }),
  grammarPoint: z.object({
    title: required(200),
    pattern: required(2000),
    explanation: required(10000),
    orderIndex: order,
    expectedUpdatedAt,
  }),
  grammarSection: z
    .object({
      title: required(200),
      sectionOrder: positiveOrder,
      theoryContent: z.array(theoryBlockSchema).min(1).max(100),
      expectedUpdatedAt,
    })
    .superRefine((v, ctx) => {
      for (const b of v.theoryContent) {
        if (
          (b.type === "text" && !b.text.trim()) ||
          (b.type === "pattern" && !b.pattern.trim()) ||
          (b.type === "example" && (!b.japanese.trim() || !b.meaning.trim()))
        )
          ctx.addIssue({
            code: "custom",
            message: "Điền đủ nội dung cho mỗi khối lý thuyết.",
          });
      }
    }),
  grammarQuestion: z
    .object({
      grammarPointId: id.nullable(),
      sectionId: id.nullable(),
      typeKey: z.enum(grammarTypes),
      prompt: required(4000),
      context: z.string().max(4000),
      explanation: z.string().max(10000),
      questionOrder: positiveOrder,
      status,
      options: z.array(required(1000)).max(6),
      correctOption: z.number().int().min(0).max(5),
      items: z.array(required(500)).max(30),
      answers: z.array(required(2000)).max(20),
      expectedUpdatedAt,
    })
    .superRefine((v, ctx) => {
      const choose =
        v.typeKey === "CHOOSE_PATTERN" || v.typeKey === "DIALOGUE_GAP";
      if (
        (choose &&
          (v.options.length < 2 ||
            v.correctOption >= v.options.length ||
            new Set(v.options.map((o) => o.normalize("NFC"))).size !==
              v.options.length)) ||
        (v.typeKey === "REORDER_SENTENCE" && v.items.length < 2) ||
        (v.typeKey === "REWRITE_SENTENCE" && !v.answers.length)
      )
        ctx.addIssue({
          code: "custom",
          message: "Kiểm tra lựa chọn, thứ tự hoặc đáp án của dạng câu hỏi.",
        });
      if (
        (choose && (v.items.length || v.answers.length)) ||
        (v.typeKey === "REORDER_SENTENCE" &&
          (v.options.length || v.answers.length)) ||
        (v.typeKey === "REWRITE_SENTENCE" &&
          (v.options.length || v.items.length))
      )
        ctx.addIssue({
          code: "custom",
          message: "Payload không đúng dạng câu hỏi.",
        });
    }),
};

export function initialContent(
  kind: ContentKind,
  record?: ContentRecord,
): Record<string, unknown> {
  const defaults: Record<ContentKind, Record<string, unknown>> = {
    word: {
      word: "",
      reading: "",
      meaning: "",
      example: "",
      level: null,
      category: "",
    },
    vocabularyTopic: {
      slug: "",
      name: "",
      description: "",
      orderIndex: 0,
      status: "draft",
    },
    vocabularyStage: {
      title: "",
      description: "",
      level: "N5",
      stageNumber: 1,
      status: "draft",
      wordIds: [],
    },
    quiz: {
      title: "",
      description: "",
      category: "",
      quizType: "custom",
      status: "draft",
      questions: [],
      wordIds: [],
    },
    grammarTopic: {
      slug: "",
      title: "",
      description: "",
      category: "Chưa phân loại",
      jlptLevel: "N5",
      orderIndex: 0,
      status: "draft",
    },
    grammarStage: { title: "", description: "", stageNumber: 1 },
    grammarPoint: { title: "", pattern: "", explanation: "", orderIndex: 0 },
    grammarSection: {
      title: "",
      sectionOrder: 1,
      theoryContent: [{ type: "text", text: "" }],
    },
    grammarQuestion: {
      grammarPointId: null,
      sectionId: null,
      typeKey: "CHOOSE_PATTERN",
      prompt: "",
      context: "",
      explanation: "",
      questionOrder: 1,
      status: "draft",
      options: ["", "", "", ""],
      correctOption: 0,
      items: [],
      answers: [],
    },
  };
  const values = { ...defaults[kind] };
  if (record) {
    const row = record as Record<string, unknown>;
    for (const key of Object.keys(values))
      values[key] = row[key] ?? values[key];
    values.expectedUpdatedAt = record.updatedAt;
    if (kind === "quiz" && Array.isArray(values.questions))
      values.questions = values.questions.map((q) => ({
        ...q,
        explanation: q.explanation ?? "",
      }));
  }
  return values;
}
