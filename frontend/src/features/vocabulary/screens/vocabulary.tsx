"use client";

import { useEffect, useState } from "react";
import { LearningScene } from "@/components/shared/learning-scene";
import { VocabularyFilters } from "../components/vocabulary-filters";
import { VocabularySearch } from "../components/vocabulary-search";
import { VocabularyTopicList } from "../components/vocabulary-topic-list";
import { VocabularyRequestState } from "../components/vocabulary-request-state";
import { VocabularyLoadMore } from "../components/vocabulary-load-more";
import { useVocabularyTopics } from "../hooks/use-vocabulary-topics";
import type { VocabularyFilter } from "../vocabulary.types";

export function Vocabulary() {
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [filter, setFilter] = useState<VocabularyFilter>("all");
  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [query]);
  const {
    topics,
    limit,
    loading,
    error,
    retry,
    markEnrolled,
    hasMore,
    loadingMore,
    loadMoreError,
    loadMore,
    retryLoadMore,
  } = useVocabularyTopics(debouncedQuery, filter);

  return (
    <main className="vocabulary-content" id="main-content">
      <div className="vocabulary-heading page-title-row">
        <h1>Từ vựng</h1>
        <LearningScene compact />
      </div>
      <VocabularySearch
        query={query}
        onQueryChange={setQuery}
        onSearch={() => setQuery((value) => value.trim())}
      />
      {loading ? (
        <VocabularyRequestState
          status="loading"
          variant="topics"
          label="Đang tải danh sách chủ đề từ vựng"
        />
      ) : error ? (
        <VocabularyRequestState
          status="error"
          variant="topics"
          message={error}
          onRetry={retry}
        />
      ) : (
        <>
          <div className="vocabulary-list-heading">
            <VocabularyFilters value={filter} onChange={setFilter} />
            <span className="vocabulary-count" aria-live="polite">
              {topics.length} chủ đề
            </span>
          </div>
          {topics.length === 0 ? (
            <p className="vocabulary-empty" role="status">
              {debouncedQuery || filter !== "all"
                ? "Không tìm thấy chủ đề phù hợp. Thử từ khóa hoặc bộ lọc khác nhé."
                : "Chưa có chủ đề từ vựng nào."}
            </p>
          ) : (
            <VocabularyTopicList
              topics={topics}
              onEnrolled={markEnrolled}
              loadMoreIndex={Math.min(
                topics.length - 1,
                Math.max(0, topics.length - limit) + 19,
              )}
              canLoadMore={hasMore && !loadingMore && !loadMoreError}
              onLoadMore={loadMore}
            />
          )}
          <VocabularyLoadMore
            hasMore={hasMore}
            loading={loadingMore}
            error={loadMoreError}
            onLoadMore={loadMore}
            onRetry={retryLoadMore}
            label="chủ đề"
          />
        </>
      )}
    </main>
  );
}
