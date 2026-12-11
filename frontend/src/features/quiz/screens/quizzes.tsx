"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LearningScene } from "@/components/shared/learning-scene";
import { QuizUploadPanel } from "../components/quiz-upload-panel";
import { QuizList } from "../components/quiz-list";
import { mapCustomQuizToItem, mapVocabularyQuizToItem } from "../quiz-mappers";
import type { QuizItem, QuizLevel } from "../types/quiz.types";
import { listVocabularyQuizzes } from "../services/vocabulary-quiz.service";
import { listCustomQuizzes } from "../services/custom-quiz.service";

type QuizFilter = "all" | QuizLevel;
const PAGE_SIZE = 30;
const filters: { id: QuizFilter; label: string }[] = [
  { id: "all", label: "Tất cả" },
  { id: "N1", label: "N1" },
  { id: "N2", label: "N2" },
  { id: "N3", label: "N3" },
  { id: "N4", label: "N4" },
  { id: "N5", label: "N5" },
];

export function Quizzes() {
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [filter, setFilter] = useState<QuizFilter>("all");
  const [vocabularyQuizzes, setVocabularyQuizzes] = useState<QuizItem[]>([]);
  const [databaseCustomQuizzes, setDatabaseCustomQuizzes] = useState<
    QuizItem[]
  >([]);
  const [vocabularyCursor, setVocabularyCursor] = useState<string | null>(null);
  const [customCursor, setCustomCursor] = useState<string | null>(null);
  const [vocabularyHasMore, setVocabularyHasMore] = useState(false);
  const [customHasMore, setCustomHasMore] = useState(false);
  const [lastBatchSize, setLastBatchSize] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState(false);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const loadMorePending = useRef(false);
  const loadMoreController = useRef<AbortController | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    loadMoreController.current?.abort();
    loadMorePending.current = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Reset list state as soon as server-side filters change.
    setLoading(true);
    setLoadingMore(false);
    setLoadError(false);
    setLoadMoreError(false);
    const level = filter === "all" ? undefined : filter;
    Promise.all([
      listVocabularyQuizzes(controller.signal, null, {
        search: debouncedQuery,
        level,
      }),
      filter === "all"
        ? listCustomQuizzes(controller.signal, null, debouncedQuery)
        : Promise.resolve({
            items: [],
            hasMore: false,
            nextCursor: null,
            limit: PAGE_SIZE,
          }),
    ])
      .then(([vocabularyPage, customPage]) => {
        if (active) {
          setVocabularyQuizzes(
            vocabularyPage.items.map(mapVocabularyQuizToItem),
          );
          setDatabaseCustomQuizzes(customPage.items.map(mapCustomQuizToItem));
          setVocabularyCursor(vocabularyPage.nextCursor);
          setCustomCursor(customPage.nextCursor);
          setVocabularyHasMore(vocabularyPage.hasMore);
          setCustomHasMore(customPage.hasMore);
          setLastBatchSize(
            vocabularyPage.items.length + customPage.items.length,
          );
        }
      })
      .catch(() => {
        if (active && !controller.signal.aborted) setLoadError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      controller.abort();
      loadMoreController.current?.abort();
    };
  }, [debouncedQuery, filter, refreshVersion]);

  const quizzes = useMemo(
    () => [...vocabularyQuizzes, ...databaseCustomQuizzes],
    [databaseCustomQuizzes, vocabularyQuizzes],
  );

  const hasMore = vocabularyHasMore || customHasMore;
  const loadMore = useCallback(async () => {
    if (!hasMore || loadingMore || loadMorePending.current) return;
    loadMorePending.current = true;
    setLoadingMore(true);
    setLoadMoreError(false);
    const controller = new AbortController();
    loadMoreController.current = controller;
    const level = filter === "all" ? undefined : filter;
    try {
      const [vocabularyPage, customPage] = await Promise.all([
        vocabularyHasMore
          ? listVocabularyQuizzes(controller.signal, vocabularyCursor, {
              search: debouncedQuery,
              level,
            })
          : Promise.resolve({
              items: [],
              hasMore: false,
              nextCursor: null,
              limit: PAGE_SIZE,
            }),
        filter === "all" && customHasMore
          ? listCustomQuizzes(controller.signal, customCursor, debouncedQuery)
          : Promise.resolve({
              items: [],
              hasMore: false,
              nextCursor: null,
              limit: PAGE_SIZE,
            }),
      ]);
      if (controller.signal.aborted) return;
      const vocabularyItems = vocabularyPage.items.map(mapVocabularyQuizToItem);
      const customItems = customPage.items.map(mapCustomQuizToItem);
      setVocabularyQuizzes((current) => [...current, ...vocabularyItems]);
      setDatabaseCustomQuizzes((current) => [...current, ...customItems]);
      setVocabularyCursor(vocabularyPage.nextCursor);
      setCustomCursor(customPage.nextCursor);
      setVocabularyHasMore(vocabularyPage.hasMore);
      setCustomHasMore(customPage.hasMore);
      setLastBatchSize(vocabularyItems.length + customItems.length);
    } catch {
      if (!controller.signal.aborted) setLoadMoreError(true);
    } finally {
      if (loadMoreController.current === controller) {
        loadMoreController.current = null;
        loadMorePending.current = false;
        setLoadingMore(false);
      }
    }
  }, [
    customCursor,
    customHasMore,
    debouncedQuery,
    filter,
    hasMore,
    loadingMore,
    vocabularyCursor,
    vocabularyHasMore,
  ]);

  return (
    <main className="vocabulary-content quiz-page-content" id="main-content">
      <div className="quiz-page-heading">
        <div>
          <h1>Quiz</h1>
        </div>
        <LearningScene compact />
      </div>

      <QuizUploadPanel
        onUploaded={() => {
          setLoadError(false);
          setLoading(true);
          setRefreshVersion((version) => version + 1);
        }}
      />

      <div className="quiz-toolbar">
        <label className="quiz-search" htmlFor="quiz-search-input">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="10.8" cy="10.8" r="6.8" />
            <path d="m16 16 5 5" />
          </svg>
          <input
            id="quiz-search-input"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Tìm quiz..."
          />
        </label>
        <div className="quiz-filters" role="group" aria-label="Lọc quiz">
          {filters.map((item) => (
            <button
              key={item.id}
              type="button"
              className={filter === item.id ? "is-active" : undefined}
              onClick={() => setFilter(item.id)}
              aria-pressed={filter === item.id}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <section className="quiz-results" aria-label="Kết quả quiz">
        <div className="quiz-results-heading">
          <h2>
            <strong>{loading ? "…" : quizzes.length}</strong> quiz đã tải
          </h2>
        </div>
        {loading ? (
          <p className="quiz-empty" role="status">
            Đang tải danh sách quiz…
          </p>
        ) : loadError ? (
          <div className="quiz-empty" role="alert">
            Không tải được quiz. Vui lòng tải lại trang.
          </div>
        ) : (
          <QuizList
            quizzes={quizzes}
            loadMoreIndex={Math.min(
              quizzes.length - 1,
              Math.max(0, quizzes.length - lastBatchSize) + 19,
            )}
            canLoadMore={hasMore && !loadingMore && !loadMoreError}
            onLoadMore={loadMore}
          />
        )}
        {(hasMore || loadingMore || loadMoreError) && (
          <div className="quiz-load-more">
            {loadingMore ? (
              <span role="status">Đang tải thêm quiz…</span>
            ) : loadMoreError ? (
              <button type="button" onClick={loadMore}>
                Tải lại
              </button>
            ) : (
              <button type="button" onClick={loadMore}>
                Tải thêm
              </button>
            )}
          </div>
        )}
      </section>
    </main>
  );
}
