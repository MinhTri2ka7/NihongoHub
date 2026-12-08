'use client';

import { useState } from 'react';
import { LearningScene } from '@/components/shared/learning-scene';
import { VocabularyFilters } from '../components/vocabulary-filters';
import { VocabularySearch } from '../components/vocabulary-search';
import { VocabularyTopicList } from '../components/vocabulary-topic-list';
import { VocabularyRequestState } from '../components/vocabulary-request-state';
import { VocabularyLoadMore } from '../components/vocabulary-load-more';
import { useVocabularyTopics } from '../hooks/use-vocabulary-topics';
import type { VocabularyFilter } from '../vocabulary.types';

function normalizeSearch(value: string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase();
}

export function Vocabulary() {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<VocabularyFilter>('all');
  const {
    topics,
    loading,
    error,
    retry,
    markEnrolled,
    hasMore,
    loadingMore,
    loadMoreError,
    loadMore,
    retryLoadMore,
  } = useVocabularyTopics();
  const normalizedQuery = normalizeSearch(query.trim());
  const visibleTopics = topics.filter((topic) => {
    const matchesQuery = !normalizedQuery ||
      normalizeSearch(`${topic.name} ${topic.description ?? ''} ${topic.levels.join(' ')}`).includes(normalizedQuery);
    const matchesFilter = filter === 'all' ||
      (filter === 'studying' ? topic.masteredWords > 0 : topic.levels.includes(filter));
    return matchesQuery && matchesFilter;
  });

  return (
    <main className="vocabulary-content" id="main-content">
      <div className="vocabulary-heading page-title-row">
        <h1>Từ vựng</h1>
        <LearningScene compact />
      </div>
      <VocabularySearch query={query} onQueryChange={setQuery} onSearch={() => setQuery((value) => value.trim())} />
      {loading ? <VocabularyRequestState status="loading" variant="topics" label="Đang tải danh sách chủ đề từ vựng" /> : error ? (
        <VocabularyRequestState status="error" variant="topics" message={error} onRetry={retry} />
      ) : (
        <>
          <div className="vocabulary-list-heading">
            <VocabularyFilters value={filter} onChange={setFilter} />
            <span className="vocabulary-count" aria-live="polite">{visibleTopics.length} chủ đề</span>
          </div>
          {topics.length === 0 ? <p className="vocabulary-empty" role="status">Chưa có chủ đề từ vựng nào.</p> : <VocabularyTopicList topics={visibleTopics} onEnrolled={markEnrolled} />}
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
