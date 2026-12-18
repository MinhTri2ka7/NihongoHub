"use client";
import type { QuizQuestion } from "../schemas/learning.schema";
import styles from "../learning.module.css";
export function QuizQuestionsEditor({
  questions,
  change,
}: {
  questions: QuizQuestion[];
  change: (questions: QuizQuestion[]) => void;
}) {
  function update(index: number, key: keyof QuizQuestion, value: string) {
    change(questions.map((q, i) => (i === index ? { ...q, [key]: value } : q)));
  }
  function move(index: number, delta: number) {
    const copy = [...questions];
    [copy[index], copy[index + delta]] = [copy[index + delta], copy[index]];
    change(copy);
  }
  return (
    <section className={styles.subsection}>
      <h3>
        Câu hỏi A–D <span>{questions.length} câu</span>
      </h3>
      {questions.map((q, index) => (
        <section className={styles.questionCard} key={q.id ?? index}>
          <header>
            <strong>Câu {index + 1}</strong>
            <div>
              <button
                type="button"
                disabled={index === 0}
                aria-label={`Đưa câu ${index + 1} lên`}
                onClick={() => move(index, -1)}
              >
                ↑
              </button>
              <button
                type="button"
                disabled={index === questions.length - 1}
                aria-label={`Đưa câu ${index + 1} xuống`}
                onClick={() => move(index, 1)}
              >
                ↓
              </button>
              <button
                type="button"
                aria-label={`Bỏ câu ${index + 1}`}
                onClick={() => change(questions.filter((_, i) => i !== index))}
              >
                ×
              </button>
            </div>
          </header>
          <label>
            Đề bài
            <textarea
              required
              rows={2}
              maxLength={4000}
              value={q.questionText}
              onChange={(e) => update(index, "questionText", e.target.value)}
            />
          </label>
          <div className={styles.choiceGrid}>
            {(["A", "B", "C", "D"] as const).map((letter) => (
              <label key={letter}>
                Lựa chọn {letter}
                <input
                  required
                  maxLength={1000}
                  value={q[`option${letter}`]}
                  onChange={(e) =>
                    update(index, `option${letter}`, e.target.value)
                  }
                />
              </label>
            ))}
          </div>
          <label>
            Đáp án đúng
            <select
              value={q.correctAnswer}
              onChange={(e) => update(index, "correctAnswer", e.target.value)}
            >
              {["A", "B", "C", "D"].map((letter) => (
                <option key={letter}>{letter}</option>
              ))}
            </select>
          </label>
          <label>
            Giải thích
            <textarea
              rows={2}
              maxLength={4000}
              value={q.explanation ?? ""}
              onChange={(e) => update(index, "explanation", e.target.value)}
            />
          </label>
        </section>
      ))}
      <button
        type="button"
        className={styles.addButton}
        disabled={questions.length >= 200}
        onClick={() =>
          change([
            ...questions,
            {
              questionText: "",
              optionA: "",
              optionB: "",
              optionC: "",
              optionD: "",
              correctAnswer: "A",
              explanation: "",
            },
          ])
        }
      >
        ＋ Thêm câu hỏi
      </button>
    </section>
  );
}
