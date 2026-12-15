"use client";
import type { TheoryBlock } from "../schemas/learning.schema";
import styles from "../learning.module.css";
export function TheoryEditor({
  blocks,
  change,
}: {
  blocks: TheoryBlock[];
  change: (blocks: TheoryBlock[]) => void;
}) {
  function update(index: number, key: string, value: string) {
    change(
      blocks.map((block, i) =>
        i === index ? { ...block, [key]: value } : block,
      ),
    );
  }
  function move(index: number, delta: number) {
    const copy = [...blocks];
    [copy[index], copy[index + delta]] = [copy[index + delta], copy[index]];
    change(copy);
  }
  return (
    <section className={styles.subsection}>
      <h3>Nội dung lý thuyết</h3>
      {blocks.map((block, index) => (
        <section className={styles.questionCard} key={index}>
          <header>
            <strong>
              {index + 1}.{" "}
              {block.type === "text"
                ? "Đoạn văn"
                : block.type === "pattern"
                  ? "Cấu trúc"
                  : "Ví dụ"}
            </strong>
            <div>
              <button
                type="button"
                disabled={index === 0}
                aria-label={`Đưa khối ${index + 1} lên`}
                onClick={() => move(index, -1)}
              >
                ↑
              </button>
              <button
                type="button"
                disabled={index === blocks.length - 1}
                aria-label={`Đưa khối ${index + 1} xuống`}
                onClick={() => move(index, 1)}
              >
                ↓
              </button>
              <button
                type="button"
                aria-label={`Bỏ khối ${index + 1}`}
                onClick={() => change(blocks.filter((_, i) => i !== index))}
              >
                ×
              </button>
            </div>
          </header>
          {block.type === "text" ? (
            <label>
              Nội dung
              <textarea
                rows={5}
                required
                maxLength={10000}
                value={block.text}
                onChange={(e) => update(index, "text", e.target.value)}
              />
            </label>
          ) : block.type === "pattern" ? (
            <>
              <label>
                Cấu trúc
                <textarea
                  required
                  maxLength={2000}
                  value={block.pattern}
                  onChange={(e) => update(index, "pattern", e.target.value)}
                />
              </label>
              <label>
                Ghi chú
                <textarea
                  maxLength={2000}
                  value={block.note ?? ""}
                  onChange={(e) => update(index, "note", e.target.value)}
                />
              </label>
            </>
          ) : (
            <>
              <label>
                Câu tiếng Nhật
                <textarea
                  required
                  maxLength={2000}
                  value={block.japanese}
                  onChange={(e) => update(index, "japanese", e.target.value)}
                />
              </label>
              <label>
                Cách đọc
                <input
                  maxLength={2000}
                  value={block.reading}
                  onChange={(e) => update(index, "reading", e.target.value)}
                />
              </label>
              <label>
                Nghĩa tiếng Việt
                <textarea
                  required
                  maxLength={2000}
                  value={block.meaning}
                  onChange={(e) => update(index, "meaning", e.target.value)}
                />
              </label>
            </>
          )}
        </section>
      ))}
      <div className={styles.actions}>
        <button
          type="button"
          className={styles.addButton}
          disabled={blocks.length >= 100}
          onClick={() => change([...blocks, { type: "text", text: "" }])}
        >
          ＋ Đoạn văn
        </button>
        <button
          type="button"
          className={styles.addButton}
          disabled={blocks.length >= 100}
          onClick={() =>
            change([...blocks, { type: "pattern", pattern: "", note: "" }])
          }
        >
          ＋ Cấu trúc
        </button>
        <button
          type="button"
          className={styles.addButton}
          disabled={blocks.length >= 100}
          onClick={() =>
            change([
              ...blocks,
              { type: "example", japanese: "", reading: "", meaning: "" },
            ])
          }
        >
          ＋ Ví dụ
        </button>
      </div>
    </section>
  );
}
