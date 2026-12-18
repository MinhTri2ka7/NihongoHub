"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getGrammarPointLesson } from "../services/grammar.service";
import type {
  GrammarPointLesson,
  GrammarTheoryBlock,
} from "../services/grammar.service";
import styles from "./grammar-lesson.module.css";

function TheoryBlock({ block }: { block: GrammarTheoryBlock }) {
  if (block.type === "text")
    return <p className={styles.bodyText}>{block.text}</p>;
  if (block.type === "pattern") {
    return (
      <div className={styles.pattern}>
        <strong>{block.pattern}</strong>
        {block.note && <span>{block.note}</span>}
      </div>
    );
  }
  return (
    <div className={styles.example}>
      <span className={styles.exampleLabel}>Ví dụ</span>
      <p className={styles.japanese} lang="ja">
        {block.japanese}
      </p>
      {block.reading && (
        <p className={styles.reading} lang="ja">
          {block.reading}
        </p>
      )}
      <p className={styles.meaning}>{block.meaning}</p>
    </div>
  );
}

export function GrammarLesson({
  slug,
  stageId,
  pointId,
}: {
  slug: string;
  stageId: string;
  pointId: string;
}) {
  const [lesson, setLesson] = useState<GrammarPointLesson | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    getGrammarPointLesson(slug, stageId, pointId, controller.signal)
      .then((data) => setLesson(data))
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [slug, stageId, pointId, retry]);

  const lessonsHref = `/grammar/${encodeURIComponent(slug)}/stages/${encodeURIComponent(stageId)}/lessons`;
  const practiceHref = `/grammar/${encodeURIComponent(slug)}/stages/${encodeURIComponent(stageId)}`;

  if (loading)
    return (
      <main className={styles.page} id="main-content">
        <p role="status" className={styles.state}>
          Đang tải nội dung bài học…
        </p>
      </main>
    );
  if (error || !lesson) {
    return (
      <main className={styles.page} id="main-content">
        <Link className={styles.back} href={lessonsHref}>
          ← Danh sách bài học
        </Link>
        <section className={styles.state} role="alert">
          <h1>Chưa mở được bài học</h1>
          <p>Kiểm tra kết nối hoặc thử tải lại nội dung.</p>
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

  const { topicTitle, jlptLevel, stageNumber, stageTitle, point, sections } =
    lesson;
  return (
    <main className={styles.page} id="main-content">
      <nav className={styles.breadcrumb} aria-label="Đường dẫn">
        <Link href="/grammar">Ngữ pháp</Link>
        <span>/</span>
        <Link href={`/grammar/${encodeURIComponent(slug)}`}>{topicTitle}</Link>
        <span>/</span>
        <Link href={lessonsHref}>{stageTitle}</Link>
      </nav>
      <header className={styles.heading}>
        <div>
          <span className={styles.kicker}>
            {jlptLevel} <span aria-hidden="true">·</span> CHẶNG{" "}
            {String(stageNumber).padStart(2, "0")}
          </span>
          <h1>{point.title}</h1>
          <p>{topicTitle}</p>
        </div>
        <span className={styles.badge}>文法</span>
      </header>

      <div className={styles.layout}>
        <article className={styles.article}>
          {sections.length ? (
            sections.map((section) => (
              <section
                className={styles.section}
                id={`section-${section.id}`}
                key={section.id}
              >
                <h2>
                  <span>{String(section.sectionOrder).padStart(2, "0")}</span>
                  {section.title}
                </h2>
                <div className={styles.sectionContent}>
                  {section.theoryContent.map((block, index) => (
                    <TheoryBlock key={`${section.id}-${index}`} block={block} />
                  ))}
                </div>
              </section>
            ))
          ) : (
            <>
              <section className={styles.section} id="overview">
                <h2>
                  <span>01</span>Ý nghĩa
                </h2>
                <p className={styles.bodyText}>{point.explanation}</p>
              </section>
              <section className={styles.section} id="pattern">
                <h2>
                  <span>02</span>Cấu trúc
                </h2>
                <div className={styles.pattern}>
                  <strong>{point.pattern}</strong>
                </div>
              </section>
              <p className={styles.notice}>
                Nội dung ví dụ và ghi chú chi tiết đang được cập nhật.
              </p>
            </>
          )}
          <footer className={styles.articleFooter}>
            <Link className={styles.secondary} href={lessonsHref}>
              ← Danh sách bài
            </Link>
            <Link className={styles.primary} href={practiceHref}>
              Luyện tập chặng <span aria-hidden="true">→</span>
            </Link>
          </footer>
        </article>

        <aside className={styles.sidebar} aria-label="Mục lục bài học">
          <h2>Trong bài này</h2>
          <nav>
            {sections.length ? (
              <ol>
                {sections.map((section) => (
                  <li key={section.id}>
                    <a href={`#section-${section.id}`}>
                      <span>
                        {String(section.sectionOrder).padStart(2, "0")}
                      </span>
                      {section.title}
                    </a>
                  </li>
                ))}
              </ol>
            ) : (
              <ol>
                <li>
                  <a href="#overview">
                    <span>01</span>Ý nghĩa
                  </a>
                </li>
                <li>
                  <a href="#pattern">
                    <span>02</span>Cấu trúc
                  </a>
                </li>
              </ol>
            )}
          </nav>
          <div className={styles.sidebarAction}>
            <span>{sections.length || 2} phần nội dung</span>
            <Link className={styles.primary} href={practiceHref}>
              Luyện tập ngay
            </Link>
          </div>
        </aside>
      </div>
    </main>
  );
}
