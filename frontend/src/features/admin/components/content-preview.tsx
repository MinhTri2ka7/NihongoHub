"use client";
import type {
  ContentKind,
  QuizQuestion,
  TheoryBlock,
} from "../schemas/learning.schema";
import { grammarTypeLabels } from "./grammar-question-editor";
import styles from "../learning.module.css";
export function ContentPreview({
  kind,
  values,
}: {
  kind: ContentKind;
  values: Record<string, unknown>;
}) {
  const questions = (values.questions ?? []) as QuizQuestion[];
  const blocks = (values.theoryContent ?? []) as TheoryBlock[];
  return (
    <section className={styles.preview} aria-label="Xem trước nội dung">
      <span className={styles.eyebrow}>XEM TRƯỚC</span>
      <h2>
        {String(values.title ?? values.name ?? values.word ?? "Nội dung")}
      </h2>
      {Boolean(values.description) && <p>{String(values.description)}</p>}
      {kind === "word" && (
        <>
          <p lang="ja">{String(values.reading)}</p>
          <strong>{String(values.meaning)}</strong>
          <p>{String(values.example ?? "")}</p>
        </>
      )}
      {kind === "grammarPoint" && (
        <>
          <div className={styles.pattern}>{String(values.pattern)}</div>
          <p className={styles.preLine}>{String(values.explanation)}</p>
        </>
      )}
      {kind === "grammarSection" &&
        blocks.map((block, index) => (
          <article key={index}>
            {block.type === "text" ? (
              <p className={styles.preLine}>{block.text}</p>
            ) : block.type === "pattern" ? (
              <>
                <div className={styles.pattern}>{block.pattern}</div>
                <p>{block.note}</p>
              </>
            ) : (
              <div className={styles.example}>
                <strong lang="ja">{block.japanese}</strong>
                <span lang="ja">{block.reading}</span>
                <span>{block.meaning}</span>
              </div>
            )}
          </article>
        ))}
      {kind === "quiz" &&
        (values.quizType === "custom" ? (
          questions.length ? (
            questions.map((q, index) => (
              <article className={styles.previewQuestion} key={q.id ?? index}>
                <h3>
                  {index + 1}. {q.questionText}
                </h3>
                <ol type="A">
                  {(["A", "B", "C", "D"] as const).map((letter) => (
                    <li key={letter} data-correct={q.correctAnswer === letter}>
                      {q[`option${letter}`]} {q.correctAnswer === letter && "✓"}
                    </li>
                  ))}
                </ol>
                <p>{q.explanation}</p>
              </article>
            ))
          ) : (
            <p>Chưa có câu hỏi.</p>
          )
        ) : (
          <p>
            {(values.wordIds as string[]).length} từ đã chọn. Thứ tự được hiển
            thị trong danh sách chọn từ.
          </p>
        ))}
      {kind === "grammarQuestion" && (
        <>
          <span className={styles.eyebrow}>
            {grammarTypeLabels[String(values.typeKey)]}
          </span>
          {Boolean(values.context) && (
            <p className={styles.preLine} lang="ja">
              {String(values.context)}
            </p>
          )}
          <h3>{String(values.prompt)}</h3>
          {values.typeKey === "CHOOSE_PATTERN" ||
          values.typeKey === "DIALOGUE_GAP" ? (
            <ol type="A">
              {(values.options as string[]).map((option, index) => (
                <li key={index} data-correct={index === values.correctOption}>
                  {option} {index === values.correctOption && "✓"}
                </li>
              ))}
            </ol>
          ) : values.typeKey === "REORDER_SENTENCE" ? (
            <div className={styles.pattern}>
              {(values.items as string[]).join(" ")}
            </div>
          ) : (
            <ul>
              {(values.answers as string[]).map((answer, index) => (
                <li key={index}>{answer}</li>
              ))}
            </ul>
          )}
          <p>{String(values.explanation)}</p>
        </>
      )}
      {(kind === "vocabularyTopic" || kind === "grammarTopic") && (
        <p>Chặng và bài học được quản lý trong danh sách của chủ đề.</p>
      )}
      {kind === "vocabularyStage" && (
        <p>{(values.wordIds as string[]).length} từ trong chặng.</p>
      )}
    </section>
  );
}
