import assert from "node:assert/strict";
import test from "node:test";
import {
  contentWriteSchemas,
  initialContent,
} from "../src/features/admin/schemas/learning.schema.ts";
const wordId = "00000000-0000-4000-8000-000000000001";
test("all new curriculum topics and quizzes start as drafts", () => {
  for (const kind of [
    "quiz",
    "vocabularyTopic",
    "vocabularyStage",
    "grammarTopic",
    "grammarQuestion",
  ])
    assert.equal(initialContent(kind).status, "draft");
});
test("quiz drafts can be empty but published quizzes need valid content for their type", () => {
  const draft = { ...initialContent("quiz"), title: "Bộ quiz" };
  assert.equal(contentWriteSchemas.quiz.safeParse(draft).success, true);
  assert.equal(
    contentWriteSchemas.quiz.safeParse({ ...draft, status: "published" })
      .success,
    false,
  );
  assert.equal(
    contentWriteSchemas.quiz.safeParse({
      ...draft,
      quizType: "vocabulary",
      status: "published",
      wordIds: [wordId],
    }).success,
    true,
  );
});
test("A–D questions reject duplicate answer choices and invalid answer labels", () => {
  const q = {
    questionText: "学校 nghĩa là gì?",
    optionA: "Trường học",
    optionB: "Bệnh viện",
    optionC: "Nhà ga",
    optionD: "Cửa hàng",
    correctAnswer: "A",
    explanation: "",
  };
  const quiz = {
    ...initialContent("quiz"),
    title: "Quiz",
    status: "published",
    questions: [q],
  };
  assert.equal(contentWriteSchemas.quiz.safeParse(quiz).success, true);
  assert.equal(
    contentWriteSchemas.quiz.safeParse({
      ...quiz,
      questions: [{ ...q, optionB: " Trường học " }],
    }).success,
    false,
  );
  assert.equal(
    contentWriteSchemas.quiz.safeParse({
      ...quiz,
      questions: [{ ...q, correctAnswer: "Z" }],
    }).success,
    false,
  );
});
test("a published vocabulary stage needs unique library IDs", () => {
  const stage = {
    ...initialContent("vocabularyStage"),
    title: "Chặng 1",
    status: "published",
  };
  assert.equal(
    contentWriteSchemas.vocabularyStage.safeParse(stage).success,
    false,
  );
  assert.equal(
    contentWriteSchemas.vocabularyStage.safeParse({
      ...stage,
      wordIds: [wordId, wordId],
    }).success,
    false,
  );
  assert.equal(
    contentWriteSchemas.vocabularyStage.safeParse({
      ...stage,
      wordIds: [wordId],
    }).success,
    true,
  );
});
test("theory blocks require content for each selected type", () => {
  const base = { ...initialContent("grammarSection"), title: "Cấu trúc" };
  assert.equal(
    contentWriteSchemas.grammarSection.safeParse(base).success,
    false,
  );
  for (const block of [
    { type: "text", text: "Nội dung lý thuyết" },
    { type: "pattern", pattern: "N は N です" },
    {
      type: "example",
      japanese: "私は学生です。",
      reading: "わたしはがくせいです",
      meaning: "Tôi là học sinh.",
    },
  ])
    assert.equal(
      contentWriteSchemas.grammarSection.safeParse({
        ...base,
        theoryContent: [block],
      }).success,
      true,
    );
});
test("four grammar formats accept only their matching answer payload", () => {
  const base = { ...initialContent("grammarQuestion"), prompt: "Chọn đáp án" };
  for (const item of [
    { typeKey: "CHOOSE_PATTERN", options: ["A", "B"], items: [], answers: [] },
    { typeKey: "DIALOGUE_GAP", options: ["A", "B"], items: [], answers: [] },
    {
      typeKey: "REORDER_SENTENCE",
      options: [],
      items: ["私", "です"],
      answers: [],
    },
    {
      typeKey: "REWRITE_SENTENCE",
      options: [],
      items: [],
      answers: ["私は学生です。"],
    },
  ]) {
    assert.equal(
      contentWriteSchemas.grammarQuestion.safeParse({ ...base, ...item })
        .success,
      true,
    );
    assert.equal(
      contentWriteSchemas.grammarQuestion.safeParse({
        ...base,
        ...item,
        options: ["A", "B"],
        items: ["混在"],
      }).success,
      false,
    );
  }
});
test("initial editor state retains a record version and normalizes nullable text", () => {
  const row = {
    id: wordId,
    updatedAt: "2026-12-15T00:00:00.000Z",
    title: "Quiz",
    quizType: "custom",
    status: "draft",
    description: null,
    category: null,
    questions: [
      {
        questionText: "Q",
        optionA: "A",
        optionB: "B",
        optionC: "C",
        optionD: "D",
        correctAnswer: "A",
        explanation: null,
      },
    ],
  };
  const values = initialContent("quiz", row);
  assert.equal(values.expectedUpdatedAt, row.updatedAt);
  assert.equal(values.description, "");
  assert.equal(values.questions[0].explanation, "");
});
