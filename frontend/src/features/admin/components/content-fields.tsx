"use client";
import type { ContentKind } from "../schemas/learning.schema";
import styles from "../learning.module.css";

type Field = {
  key: string;
  label: string;
  type?: "text" | "textarea" | "number" | "select";
  options?: [string, string][];
  optional?: boolean;
  maxLength?: number;
  min?: number;
};
const levels: [string, string][] = ["N5", "N4", "N3", "N2", "N1"].map((v) => [
  v,
  v,
]);
const state: Field = {
  key: "status",
  label: "Trạng thái",
  type: "select",
  options: [
    ["draft", "Bản nháp"],
    ["published", "Đã xuất bản"],
  ],
};
const title: Field = { key: "title", label: "Tên", maxLength: 200 };
const description: Field = {
  key: "description",
  label: "Mô tả",
  type: "textarea",
  optional: true,
  maxLength: 2000,
};
const order: Field = {
  key: "orderIndex",
  label: "Thứ tự hiển thị",
  type: "number",
  min: 0,
};
const stageNumber: Field = {
  key: "stageNumber",
  label: "Số thứ tự chặng",
  type: "number",
  min: 1,
};
export const contentLabels: Record<ContentKind, string> = {
  word: "Từ vựng",
  vocabularyTopic: "Chủ đề từ vựng",
  vocabularyStage: "Chặng từ vựng",
  quiz: "Quiz",
  grammarTopic: "Chủ đề ngữ pháp",
  grammarStage: "Chặng ngữ pháp",
  grammarPoint: "Mẫu ngữ pháp",
  grammarSection: "Phần lý thuyết",
  grammarQuestion: "Câu hỏi ngữ pháp",
};
const fields: Record<ContentKind, Field[]> = {
  word: [
    { key: "word", label: "Từ tiếng Nhật", maxLength: 200 },
    { key: "reading", label: "Cách đọc", maxLength: 200 },
    {
      key: "meaning",
      label: "Nghĩa tiếng Việt",
      type: "textarea",
      maxLength: 2000,
    },
    {
      key: "example",
      label: "Ví dụ",
      type: "textarea",
      maxLength: 4000,
      optional: true,
    },
    {
      key: "level",
      label: "JLPT",
      type: "select",
      optional: true,
      options: [["", "Chưa phân loại"], ...levels],
    },
    { key: "category", label: "Danh mục", optional: true, maxLength: 100 },
  ],
  vocabularyTopic: [
    { key: "name", label: "Tên chủ đề", maxLength: 200 },
    { key: "slug", label: "Slug", maxLength: 100 },
    description,
    order,
    state,
  ],
  vocabularyStage: [
    title,
    description,
    { key: "level", label: "JLPT", type: "select", options: levels },
    stageNumber,
    state,
  ],
  quiz: [
    { ...title, label: "Tên quiz" },
    description,
    { key: "category", label: "Danh mục", optional: true, maxLength: 100 },
    {
      key: "quizType",
      label: "Loại quiz",
      type: "select",
      options: [
        ["custom", "Câu hỏi A–D"],
        ["vocabulary", "Quiz từ vựng"],
      ],
    },
    state,
  ],
  grammarTopic: [
    { ...title, label: "Tên chủ đề" },
    { key: "slug", label: "Slug", maxLength: 100 },
    description,
    { key: "category", label: "Danh mục", maxLength: 100 },
    { key: "jlptLevel", label: "JLPT", type: "select", options: levels },
    order,
    state,
  ],
  grammarStage: [title, description, stageNumber],
  grammarPoint: [
    { ...title, label: "Tên mẫu ngữ pháp" },
    { key: "pattern", label: "Cấu trúc", type: "textarea", maxLength: 2000 },
    {
      key: "explanation",
      label: "Giải thích",
      type: "textarea",
      maxLength: 10000,
    },
    order,
  ],
  grammarSection: [
    { ...title, label: "Tiêu đề phần" },
    { key: "sectionOrder", label: "Thứ tự phần", type: "number", min: 1 },
  ],
  grammarQuestion: [
    { key: "prompt", label: "Đề bài", type: "textarea", maxLength: 4000 },
    {
      key: "context",
      label: "Ngữ cảnh / hội thoại",
      type: "textarea",
      optional: true,
      maxLength: 4000,
    },
    {
      key: "explanation",
      label: "Giải thích đáp án",
      type: "textarea",
      optional: true,
      maxLength: 10000,
    },
    { key: "questionOrder", label: "Thứ tự câu hỏi", type: "number", min: 1 },
    state,
  ],
};
export function ContentFields({
  kind,
  values,
  change,
  editing,
}: {
  kind: ContentKind;
  values: Record<string, unknown>;
  change: (key: string, value: unknown) => void;
  editing: boolean;
}) {
  return (
    <div className={styles.fields}>
      {fields[kind].map((field, index) => (
        <label key={field.key}>
          {field.label}
          {field.optional && <small>Không bắt buộc</small>}
          {field.type === "textarea" ? (
            <textarea
              rows={3}
              required={!field.optional}
              maxLength={field.maxLength}
              value={String(values[field.key] ?? "")}
              onChange={(e) => change(field.key, e.target.value)}
            />
          ) : field.type === "select" ? (
            <select
              value={String(values[field.key] ?? "")}
              disabled={field.key === "quizType" && editing}
              onChange={(e) =>
                change(
                  field.key,
                  field.key === "level" && e.target.value === ""
                    ? null
                    : e.target.value,
                )
              }
            >
              {field.options?.map(([value, label]) => (
                <option
                  key={value}
                  value={value}
                  disabled={
                    value === "published" &&
                    !editing &&
                    (kind === "vocabularyTopic" || kind === "grammarTopic")
                  }
                >
                  {label}
                </option>
              ))}
            </select>
          ) : (
            <input
              autoFocus={index === 0}
              type={field.type === "number" ? "number" : "text"}
              required={!field.optional}
              min={field.min}
              max={field.type === "number" ? 1000000 : undefined}
              maxLength={field.maxLength}
              value={String(values[field.key] ?? "")}
              onChange={(e) =>
                change(
                  field.key,
                  field.type === "number"
                    ? e.target.valueAsNumber
                    : e.target.value,
                )
              }
            />
          )}
        </label>
      ))}
    </div>
  );
}
