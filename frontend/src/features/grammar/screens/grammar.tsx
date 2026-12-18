"use client";

import Link from "next/link";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { ScrollLoadTrigger } from "@/components/shared/scroll-load-trigger";
import {
  getGrammarTopic,
  listGrammarTopics,
} from "../services/grammar.service";
import type {
  GrammarTopic,
  GrammarTopicDetail,
} from "../services/grammar.service";
import styles from "./grammar.module.css";

export function Grammar({ slug }: { slug?: string }) {
  const [topics, setTopics] = useState<GrammarTopic[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [category, setCategory] = useState("");
  const [level, setLevel] = useState("");
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [limit, setLimit] = useState(30);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState(false);
  const [selected, setSelected] = useState<GrammarTopicDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const loadMorePending = useRef(false);
  const loadMoreController = useRef<AbortController | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    const controller = new AbortController();
    loadMoreController.current?.abort();
    loadMorePending.current = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Reset request-scoped state when server-side search/filters change.
    setLoading(true);
    setError(false);
    setLoadingMore(false);
    setLoadMoreError(false);
    const request = slug
      ? getGrammarTopic(slug, controller.signal).then(setSelected)
      : listGrammarTopics(controller.signal, undefined, {
          category,
          search: debouncedQuery,
          level,
        }).then((page) => {
          setSelected(null);
          setTopics(page.items);
          setCategories(page.categories);
          setNextCursor(page.nextCursor);
          setHasMore(page.hasMore);
          setLimit(page.limit);
        });
    request
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => {
      controller.abort();
      loadMoreController.current?.abort();
    };
  }, [slug, retry, category, debouncedQuery, level]);

  const loadMoreTopics = useCallback(async () => {
    if (!nextCursor || !hasMore || loadMorePending.current || slug) return;
    loadMorePending.current = true;
    setLoadingMore(true);
    setLoadMoreError(false);
    const controller = new AbortController();
    loadMoreController.current = controller;
    try {
      const page = await listGrammarTopics(controller.signal, nextCursor, {
        category,
        search: debouncedQuery,
        level,
      });
      if (controller.signal.aborted) return;
      setTopics((current) => {
        const existing = new Set(current.map((topic) => topic.id));
        return [
          ...current,
          ...page.items.filter((topic) => !existing.has(topic.id)),
        ];
      });
      setNextCursor(page.nextCursor);
      setHasMore(page.hasMore);
    } catch {
      if (!controller.signal.aborted) setLoadMoreError(true);
    } finally {
      if (loadMoreController.current === controller) {
        loadMoreController.current = null;
        loadMorePending.current = false;
        setLoadingMore(false);
      }
    }
  }, [category, debouncedQuery, hasMore, level, nextCursor, slug]);

  const title = selected?.title ?? "Ngữ pháp tiếng Nhật";

  return (
    <main className={styles.page} id="main-content">
      <header className={styles.heading}>
        <div>
          <span className={styles.kicker}>NIHONGOHUB · 文法</span>
          <h1>{title}</h1>
          {!selected && <p>Nắm chắc cấu trúc câu qua từng bài học ngắn.</p>}
        </div>
        {selected && <span className={styles.level}>{selected.jlptLevel}</span>}
      </header>

      {!selected && (
        <div className={styles.listFilters}>
          <label className={styles.searchFilter}>
            <span className={styles.visuallyHidden}>Tìm ngữ pháp</span>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Tìm chủ đề ngữ pháp..."
            />
          </label>
          <label className={styles.categoryFilter}>
            <span>Trình độ</span>
            <select
              value={level}
              onChange={(event) => setLevel(event.target.value)}
            >
              <option value="">Tất cả</option>
              {["N5", "N4", "N3", "N2", "N1"].map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
          <label className={styles.categoryFilter}>
            <span>Danh mục</span>
            <select
              value={category}
              onChange={(event) => setCategory(event.target.value)}
            >
              <option value="">Tất cả</option>
              {categories.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}

      {loading ? (
        <p role="status" className={styles.state}>
          Đang tải danh sách ngữ pháp…
        </p>
      ) : error ? (
        <section className={styles.state} role="alert">
          <h2>Chưa tải được nội dung</h2>
          <p>Kiểm tra kết nối rồi thử lại.</p>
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
      ) : selected ? (
        <>
          <div className={styles.sectionHeading}>
            <h2>Các chặng ngữ pháp</h2>
          </div>
          {selected.stages.length ? (
            <section className={styles.grid} aria-label="Các chặng ngữ pháp">
              {selected.stages.map((stage) => (
                <article className={styles.stage} key={stage.id}>
                  <span className={styles.number}>
                    {String(stage.stageNumber).padStart(2, "0")}
                  </span>
                  <div className={styles.stageDetails}>
                    <h3>{stage.title}</h3>
                    <p>
                      {stage.description ??
                        "Học mẫu câu và luyện tập theo chặng."}
                    </p>
                    <div className={styles.meta}>
                      <span>{stage.points.length} bài học</span>
                      <span>{stage.questionCount} câu luyện tập</span>
                    </div>
                    <div className={styles.actions}>
                      <Link
                        className={styles.primary}
                        href={`/grammar/${encodeURIComponent(slug ?? "")}/stages/${encodeURIComponent(stage.id)}/lessons`}
                      >
                        Xem bài học <span aria-hidden="true">→</span>
                      </Link>
                      <Link
                        className={styles.secondary}
                        href={`/grammar/${encodeURIComponent(slug ?? "")}/stages/${encodeURIComponent(stage.id)}`}
                      >
                        Luyện tập
                      </Link>
                    </div>
                  </div>
                </article>
              ))}
            </section>
          ) : (
            <p className={styles.state}>Chủ đề này chưa có chặng học.</p>
          )}
        </>
      ) : topics.length ? (
        <>
          <div className={styles.sectionHeading}>
            <div>
              <h2>Bắt đầu từ nền tảng</h2>
            </div>
          </div>
          <section className={styles.grid} aria-label="Chủ đề ngữ pháp">
            {topics.map((topic, index) => (
              <Fragment key={topic.id}>
                <Link
                  href={`/grammar/${encodeURIComponent(topic.slug)}`}
                  className={styles.topic}
                >
                  <div className={styles.topicBadges}>
                    <span className={styles.topicLevel}>{topic.jlptLevel}</span>
                    <span className={styles.topicCategory}>
                      {topic.category}
                    </span>
                  </div>
                  <h3>{topic.title}</h3>
                  <p>{topic.description ?? "Mở để xem lộ trình và bài học."}</p>
                  <span className={styles.topicArrow} aria-hidden="true">
                    →
                  </span>
                </Link>
                {index ===
                  Math.min(
                    topics.length - 1,
                    Math.max(0, topics.length - limit) + 19,
                  ) &&
                  hasMore && (
                    <ScrollLoadTrigger
                      enabled={!loadingMore && !loadMoreError}
                      onLoad={loadMoreTopics}
                    />
                  )}
              </Fragment>
            ))}
          </section>
          {(hasMore || loadingMore || loadMoreError) && (
            <div className={styles.loadMore}>
              {loadingMore ? (
                <span role="status">Đang tải thêm chủ đề…</span>
              ) : loadMoreError ? (
                <button
                  className={styles.secondary}
                  type="button"
                  onClick={loadMoreTopics}
                >
                  Tải lại
                </button>
              ) : (
                <button
                  className={styles.secondary}
                  type="button"
                  onClick={loadMoreTopics}
                >
                  Tải thêm
                </button>
              )}
            </div>
          )}
        </>
      ) : (
        <p className={styles.state}>Chưa có chủ đề ngữ pháp.</p>
      )}
    </main>
  );
}
