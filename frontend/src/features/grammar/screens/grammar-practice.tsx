"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { GrammarQuestionView } from "../components/grammar-question";
import { useGrammarPractice } from "../hooks/use-grammar-practice";
import { useLearningSession } from "@/features/progress/hooks/use-learning-session";
import { ProgressSaveStatus } from "@/features/progress/components/progress-save-status";
import styles from "./grammar-practice.module.css";

const typeNames = {
  CHOOSE_PATTERN: "Chọn cấu trúc",
  REORDER_SENTENCE: "Sắp xếp câu",
  DIALOGUE_GAP: "Điền hội thoại",
  REWRITE_SENTENCE: "Viết lại câu",
} as const;

export function GrammarPractice({
  slug,
  stageId,
}: {
  slug: string;
  stageId: string;
}) {
  const practice = useGrammarPractice(slug, stageId);
  const sessionReport = useLearningSession("grammar_stage");
  const { complete, saveState, startNewSession } = sessionReport;
  const reportStarted = useRef(false);
  useEffect(() => {
    if (practice.data && !reportStarted.current) {
      startNewSession();
      reportStarted.current = true;
    }
  }, [practice.data, startNewSession]);
  useEffect(() => {
    if (practice.finished) {
      complete({
        answeredCount: practice.answeredCount,
        correctCount: practice.correctCount,
      });
    }
  }, [
    practice.finished,
    practice.answeredCount,
    practice.correctCount,
    complete,
  ]);
  const topicHref = `/grammar/${encodeURIComponent(slug)}`;
  const total = practice.data?.questions.length ?? 0;
  const percent = total ? (practice.mastered / total) * 100 : 0;

  if (practice.loading) {
    return (
      <main className={styles.page} id="main-content">
        <p className={styles.state} role="status">
          Đang mở chặng luyện tập…
        </p>
      </main>
    );
  }

  if (practice.error || !practice.data) {
    return (
      <main className={styles.page} id="main-content">
        <Link className={styles.back} href={topicHref}>
          ← Về các chặng
        </Link>
        <section className={styles.state} role="alert">
          <h1>Chưa mở được chặng này</h1>
          <p>Kiểm tra kết nối rồi thử tải câu hỏi lại.</p>
          <button
            className={styles.secondary}
            onClick={practice.retry}
            type="button"
          >
            Thử lại
          </button>
        </section>
      </main>
    );
  }

  const { data } = practice;
  if (!data.questions.length) {
    return (
      <main className={styles.page} id="main-content">
        <Link className={styles.back} href={topicHref}>
          ← Về các chặng
        </Link>
        <section className={styles.state}>
          <h1>{data.stage.title}</h1>
          <p>Chặng này chưa có câu hỏi.</p>
        </section>
      </main>
    );
  }

  return (
    <main className={styles.page} id="main-content">
      <Link className={styles.back} href={topicHref}>
        ← {data.topic.title}
      </Link>
      <header className={styles.hero}>
        <div className={styles.heroCopy}>
          <span className={styles.eyebrow}>
            {data.topic.jlptLevel} <span aria-hidden="true">·</span> CHẶNG{" "}
            {String(data.stage.stageNumber).padStart(2, "0")}
          </span>
          <h1>{data.stage.title}</h1>
          <p>
            {data.stage.description ??
              "Luyện tập ngữ pháp qua nhiều dạng câu hỏi."}
          </p>
        </div>
        <div
          className={styles.mastery}
          aria-label={`${practice.mastered} trên ${total} câu đã thành thạo`}
        >
          <strong>
            {practice.mastered}
            <span>/{total}</span>
          </strong>
          <span>Câu đã thuộc</span>
        </div>
        <div
          className={styles.progressTrack}
          role="progressbar"
          aria-label="Câu đã thành thạo"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={practice.mastered}
        >
          <span style={{ width: `${percent}%` }} />
        </div>
      </header>

      {practice.finished ? (
        <section className={styles.finished} aria-live="polite">
          <span className={styles.finishedIcon} aria-hidden="true">
            ✓
          </span>
          <h2>Bạn đã nắm vững chặng này!</h2>
          <p>
            Tất cả {total} câu đều đạt ngưỡng thành thạo {practice.threshold}{" "}
            điểm.
          </p>
          <ProgressSaveStatus state={saveState} />
          <div className={styles.actions}>
            <button
              className={styles.primary}
              onClick={() => {
                startNewSession();
                practice.restart();
              }}
              type="button"
            >
              Luyện lại chặng
            </button>
            <Link className={styles.secondary} href={topicHref}>
              Về các chặng
            </Link>
          </div>
        </section>
      ) : (
        <div className={styles.layout}>
          <aside className={styles.sidebar} aria-label="Tiến độ câu hỏi">
            <div className={styles.roundHeading}>
              <span>
                {practice.round === 1
                  ? "Lượt làm quen"
                  : `Vòng ôn tập ${practice.round - 1}`}
              </span>
              <strong>
                {practice.questionNumber}
                <small>/{practice.roundQuestionCount}</small>
              </strong>
            </div>
            <ol className={styles.questionList}>
              {data.questions.map((question, index) => {
                const status = practice.progress[question.id]?.status;
                const current = question.id === practice.currentQuestion?.id;
                return (
                  <li
                    className={`${styles.questionItem} ${current ? styles.current : ""} ${status === "MASTERED" ? styles.mastered : ""}`}
                    key={question.id}
                    aria-current={current ? "step" : undefined}
                  >
                    <span className={styles.questionNumber}>
                      {status === "MASTERED"
                        ? "✓"
                        : String(index + 1).padStart(2, "0")}
                    </span>
                    <span className={styles.questionCopy}>
                      <strong>{typeNames[question.typeKey]}</strong>
                      <small>{question.pointTitle ?? "Mẫu ngữ pháp"}</small>
                    </span>
                    <span className={styles.questionScore}>
                      {status === "MASTERED"
                        ? "Đã thuộc"
                        : `${practice.progress[question.id]?.score ?? practice.initialScore}đ`}
                    </span>
                  </li>
                );
              })}
            </ol>
            <p className={styles.thresholdNote}>
              Đạt từ {practice.threshold} điểm để thuộc câu.
            </p>
          </aside>

          <section
            className={styles.practiceArea}
            aria-label="Câu hỏi hiện tại"
          >
            <div className={styles.practiceTopline}>
              <span>{practice.round === 1 ? "Lượt đầu" : "Ôn tập"}</span>
              <span>
                Câu {practice.questionNumber} / {practice.roundQuestionCount}
              </span>
            </div>
            {practice.currentQuestion && (
              <GrammarQuestionView
                key={practice.currentQuestion.id}
                question={practice.currentQuestion}
                onAnswer={(correct) =>
                  practice.answer(practice.currentQuestion!.id, correct)
                }
                onNext={practice.next}
              />
            )}
          </section>
        </div>
      )}
      <p className={styles.sessionNote}>
        Tiến độ luyện tập chỉ được giữ trong phiên này.
      </p>
    </main>
  );
}
