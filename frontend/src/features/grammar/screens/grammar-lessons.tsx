"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getGrammarTopic } from "../services/grammar.service";
import type { GrammarTopicDetail } from "../services/grammar.service";
import styles from "./grammar-lessons.module.css";

type Stage = GrammarTopicDetail["stages"][number];

export function GrammarLessons({
  slug,
  stageId,
}: {
  slug: string;
  stageId: string;
}) {
  const [topic, setTopic] = useState<GrammarTopicDetail | null>(null);
  const [stage, setStage] = useState<Stage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    getGrammarTopic(slug, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        const currentStage =
          result.stages.find((item) => item.id === stageId) ?? null;
        setTopic(result);
        setStage(currentStage);
        if (!currentStage) setError(true);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [slug, stageId, retry]);

  const backHref = `/grammar/${encodeURIComponent(slug)}`;
  const practiceHref = `/grammar/${encodeURIComponent(slug)}/stages/${encodeURIComponent(stageId)}`;

  if (loading)
    return (
      <main className={styles.page} id="main-content">
        <p role="status" className={styles.state}>
          Đang tải bài học…
        </p>
      </main>
    );
  if (error || !topic || !stage) {
    return (
      <main className={styles.page} id="main-content">
        <Link className={styles.back} href={backHref}>
          ← Về các chặng
        </Link>
        <section className={styles.state} role="alert">
          <h1>Chưa tải được danh sách bài</h1>
          <p>Kiểm tra kết nối hoặc đường dẫn rồi thử lại.</p>
          <button
            className={styles.primary}
            onClick={() => {
              setLoading(true);
              setError(false);
              setRetry((value) => value + 1);
            }}
            type="button"
          >
            Thử tải lại
          </button>
        </section>
      </main>
    );
  }

  return (
    <main className={styles.page} id="main-content">
      <nav className={styles.breadcrumb} aria-label="Đường dẫn">
        <Link href="/grammar">Ngữ pháp</Link>
        <span>/</span>
        <Link href={backHref}>{topic.title}</Link>
      </nav>
      <header className={styles.heading}>
        <div>
          <span className={styles.kicker}>
            {topic.jlptLevel} · CHẶNG{" "}
            {String(stage.stageNumber).padStart(2, "0")}
          </span>
          <h1>{stage.title}</h1>
        </div>
        <Link className={styles.secondary} href={practiceHref}>
          Luyện tập chặng <span aria-hidden="true">→</span>
        </Link>
      </header>
      <div className={styles.listHeading}>
        <div>
          <h2>Bài học</h2>
        </div>
      </div>
      {stage.points.length ? (
        <section className={styles.list} aria-label="Danh sách bài ngữ pháp">
          {stage.points.map((point, index) => (
            <Link
              className={styles.lesson}
              href={`${practiceHref}/lessons/${encodeURIComponent(point.id)}`}
              key={point.id}
            >
              <span className={styles.number}>
                {String(index + 1).padStart(2, "0")}
              </span>
              <span className={styles.lessonCopy}>
                <strong>{point.title}</strong>
                <span className={styles.pattern}>{point.pattern}</span>
              </span>
              <span className={styles.arrow} aria-hidden="true">
                →
              </span>
            </Link>
          ))}
        </section>
      ) : (
        <section className={styles.empty}>
          <h2>Chưa có bài học</h2>
          <Link href={practiceHref}>Mở phần luyện tập →</Link>
        </section>
      )}
    </main>
  );
}
