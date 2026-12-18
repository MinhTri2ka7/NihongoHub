"use client";
import { useState } from "react";
import type { z } from "zod";
import { useAdminList } from "../hooks/use-admin-list";
import { useContentDetail } from "../hooks/use-content-detail";
import { contentSchemas, grammarTypes } from "../schemas/learning.schema";
import type { ContentRecord } from "../schemas/learning.schema";
import { ListState, Pagination } from "./admin-common";
import styles from "../learning.module.css";

export const grammarTypeLabels: Record<string, string> = {
  CHOOSE_PATTERN: "Chọn cấu trúc",
  DIALOGUE_GAP: "Điền hội thoại",
  REORDER_SENTENCE: "Sắp xếp câu",
  REWRITE_SENTENCE: "Viết lại câu",
};
function ReferencePicker({
  kind,
  path,
  value,
  onChange,
  label,
}: {
  kind: "grammarPoint" | "grammarSection";
  path: string;
  value: string | null;
  onChange: (value: string | null) => void;
  label: string;
}) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const schema: z.ZodType<ContentRecord> = contentSchemas[kind];
  const list = useAdminList(path, schema, { page, pageSize: 20, search });
  const selected = useContentDetail(kind, path, value ?? undefined);
  const items = list.data?.items ?? [];
  return (
    <div className={styles.referencePicker}>
      <label>
        {label}
        <input
          type="search"
          placeholder="Tìm theo tên…"
          aria-label={`Tìm ${label.toLowerCase()}`}
          maxLength={100}
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
        />
        <select
          aria-label={label}
          value={value ?? ""}
          onChange={(e) => onChange(e.target.value || null)}
        >
          <option value="">Chưa gắn</option>
          {value && !items.some((item) => item.id === value) && (
            <option value={value}>
              {selected.data && "title" in selected.data
                ? selected.data.title
                : "Đang chọn nội dung…"}
            </option>
          )}
          {items.map((item) => (
            <option key={item.id} value={item.id}>
              {"title" in item ? item.title : item.id}
            </option>
          ))}
        </select>
      </label>
      {list.error && (
        <ListState
          loading={false}
          error={list.error}
          empty={false}
          retry={list.reload}
        />
      )}
      <Pagination
        page={page}
        pageSize={20}
        total={list.data?.total ?? 0}
        onChange={setPage}
      />
    </div>
  );
}
export function GrammarQuestionEditor({
  stageId,
  values,
  change,
  patch,
}: {
  stageId: string;
  values: Record<string, unknown>;
  change: (key: string, value: unknown) => void;
  patch: (values: Record<string, unknown>) => void;
}) {
  const type = String(values.typeKey);
  const options = values.options as string[];
  const items = values.items as string[];
  const answers = values.answers as string[];
  const pointId = values.grammarPointId as string | null;
  function switchType(next: string) {
    if (next === type) return;
    if (
      (options.some(Boolean) || items.length || answers.length) &&
      !window.confirm("Đổi dạng câu sẽ thay phần đáp án đang soạn. Tiếp tục?")
    )
      return;
    patch({
      typeKey: next,
      options:
        next === "CHOOSE_PATTERN" || next === "DIALOGUE_GAP"
          ? ["", "", "", ""]
          : [],
      correctOption: 0,
      items: next === "REORDER_SENTENCE" ? ["", ""] : [],
      answers: next === "REWRITE_SENTENCE" ? [""] : [],
    });
  }
  function moveItem(index: number, delta: number) {
    const copy = [...items];
    [copy[index], copy[index + delta]] = [copy[index + delta], copy[index]];
    change("items", copy);
  }
  return (
    <section className={styles.subsection}>
      <h3>Dạng bài và đáp án</h3>
      <label>
        Dạng câu hỏi
        <select value={type} onChange={(e) => switchType(e.target.value)}>
          {grammarTypes.map((key) => (
            <option value={key} key={key}>
              {grammarTypeLabels[key]}
            </option>
          ))}
        </select>
      </label>
      <ReferencePicker
        kind="grammarPoint"
        path={`/admin/grammar/stages/${stageId}/points`}
        value={pointId}
        label="Mẫu ngữ pháp liên quan"
        onChange={(value) => patch({ grammarPointId: value, sectionId: null })}
      />
      {pointId && (
        <ReferencePicker
          key={pointId}
          kind="grammarSection"
          path={`/admin/grammar/points/${pointId}/sections`}
          value={values.sectionId as string | null}
          label="Phần lý thuyết liên quan"
          onChange={(value) => change("sectionId", value)}
        />
      )}
      {(type === "CHOOSE_PATTERN" || type === "DIALOGUE_GAP") && (
        <>
          <p className={styles.hint}>
            Nhập 2–6 lựa chọn và đánh dấu một đáp án đúng.
          </p>
          <div className={styles.optionRows}>
            {options.map((option, index) => (
              <div key={index}>
                <input
                  type="radio"
                  name="grammar-correct"
                  aria-label={`Lựa chọn ${index + 1} là đáp án đúng`}
                  checked={values.correctOption === index}
                  onChange={() => change("correctOption", index)}
                />
                <label>
                  Lựa chọn {index + 1}
                  <input
                    required
                    maxLength={1000}
                    value={option}
                    onChange={(e) =>
                      change(
                        "options",
                        options.map((v, i) =>
                          i === index ? e.target.value : v,
                        ),
                      )
                    }
                  />
                </label>
                <button
                  type="button"
                  aria-label={`Bỏ lựa chọn ${index + 1}`}
                  disabled={options.length <= 2}
                  onClick={() => {
                    change(
                      "options",
                      options.filter((_, i) => i !== index),
                    );
                    change("correctOption", 0);
                  }}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
          <button
            type="button"
            className={styles.addButton}
            disabled={options.length >= 6}
            onClick={() => change("options", [...options, ""])}
          >
            ＋ Thêm lựa chọn
          </button>
        </>
      )}
      {type === "REORDER_SENTENCE" && (
        <>
          <p className={styles.hint}>
            Nhập các mảnh theo thứ tự câu đúng. Trang luyện tập sẽ xáo trộn để
            người học sắp xếp.
          </p>
          <div className={styles.orderedInputs}>
            {items.map((item, index) => (
              <div key={index}>
                <label>
                  Mảnh {index + 1}
                  <input
                    required
                    maxLength={500}
                    value={item}
                    onChange={(e) =>
                      change(
                        "items",
                        items.map((v, i) => (i === index ? e.target.value : v)),
                      )
                    }
                  />
                </label>
                <button
                  type="button"
                  disabled={index === 0}
                  aria-label={`Đưa mảnh ${index + 1} lên`}
                  onClick={() => moveItem(index, -1)}
                >
                  ↑
                </button>
                <button
                  type="button"
                  disabled={index === items.length - 1}
                  aria-label={`Đưa mảnh ${index + 1} xuống`}
                  onClick={() => moveItem(index, 1)}
                >
                  ↓
                </button>
                <button
                  type="button"
                  disabled={items.length <= 2}
                  aria-label={`Bỏ mảnh ${index + 1}`}
                  onClick={() =>
                    change(
                      "items",
                      items.filter((_, i) => i !== index),
                    )
                  }
                >
                  ×
                </button>
              </div>
            ))}
          </div>
          <button
            type="button"
            className={styles.addButton}
            disabled={items.length >= 30}
            onClick={() => change("items", [...items, ""])}
          >
            ＋ Thêm mảnh câu
          </button>
        </>
      )}
      {type === "REWRITE_SENTENCE" && (
        <>
          <p className={styles.hint}>
            Thêm các đáp án được chấp nhận. Đáp án được chuẩn hóa khoảng trắng
            như trang luyện tập hiện tại.
          </p>
          {answers.map((answer, index) => (
            <div className={styles.orderedInputs} key={index}>
              <label>
                Đáp án {index + 1}
                <textarea
                  required
                  maxLength={2000}
                  value={answer}
                  onChange={(e) =>
                    change(
                      "answers",
                      answers.map((v, i) => (i === index ? e.target.value : v)),
                    )
                  }
                />
              </label>
              <button
                type="button"
                disabled={answers.length <= 1}
                aria-label={`Bỏ đáp án ${index + 1}`}
                onClick={() =>
                  change(
                    "answers",
                    answers.filter((_, i) => i !== index),
                  )
                }
              >
                ×
              </button>
            </div>
          ))}
          <button
            type="button"
            className={styles.addButton}
            disabled={answers.length >= 20}
            onClick={() => change("answers", [...answers, ""])}
          >
            ＋ Thêm đáp án
          </button>
        </>
      )}
    </section>
  );
}
