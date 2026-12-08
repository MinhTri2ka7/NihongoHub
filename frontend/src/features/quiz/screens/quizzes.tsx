'use client';

import { useEffect, useMemo, useState } from 'react';
import { LearningScene } from '@/components/shared/learning-scene';
import { QuizUploadPanel } from '../components/quiz-upload-panel';
import { QuizList } from '../components/quiz-list';
import { QuizPagination } from '../components/quiz-pagination';
import { mapCustomQuizToItem, mapVocabularyQuizToItem } from '../quiz-mappers';
import type { QuizItem, QuizLevel } from '../types/quiz.types';
import { listVocabularyQuizzes } from '../services/vocabulary-quiz.service';
import { listCustomQuizzes } from '../services/custom-quiz.service';

type QuizFilter = 'all' | QuizLevel;
const PAGE_SIZE = 5;
const filters: { id: QuizFilter; label: string }[] = [
  { id: 'all', label: 'Tất cả' },
  { id: 'N1', label: 'N1' },
  { id: 'N2', label: 'N2' },
  { id: 'N3', label: 'N3' },
  { id: 'N5', label: 'N5' },
  { id: 'N4', label: 'N4' },
];

function normalize(value: string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase();
}

export function Quizzes() {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<QuizFilter>('all');
  const [page, setPage] = useState(1);
  const [vocabularyQuizzes, setVocabularyQuizzes] = useState<QuizItem[]>([]);
  const [databaseCustomQuizzes, setDatabaseCustomQuizzes] = useState<QuizItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [refreshVersion, setRefreshVersion] = useState(0);

  useEffect(() => {
    let active = true;
    Promise.all([listVocabularyQuizzes(), listCustomQuizzes()])
      .then(([vocabularyItems, customItems]) => {
        if (active) {
          setVocabularyQuizzes(vocabularyItems.map(mapVocabularyQuizToItem));
          setDatabaseCustomQuizzes(customItems.map(mapCustomQuizToItem));
        }
      })
      .catch(() => { if (active) setLoadError(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [refreshVersion]);

  const quizzes = useMemo(() => [...vocabularyQuizzes, ...databaseCustomQuizzes], [databaseCustomQuizzes, vocabularyQuizzes]);

  const filteredQuizzes = useMemo(() => {
    const normalizedQuery = normalize(query.trim());
    return quizzes.filter((quiz) => {
      const levelLabel = quiz.levels?.length ? quiz.levels.join(' ') : quiz.level;
      const matchesQuery = !normalizedQuery || normalize(`${quiz.title} ${quiz.description} ${quiz.category ?? ''} ${levelLabel}`).includes(normalizedQuery);
      const matchesFilter = filter === 'all' || (quiz.levels?.includes(filter) ?? quiz.level === filter);
      return matchesQuery && matchesFilter;
    });
  }, [filter, query, quizzes]);

  const pageCount = Math.ceil(filteredQuizzes.length / PAGE_SIZE);
  const safePage = Math.min(page, Math.max(pageCount, 1));
  const visibleQuizzes = filteredQuizzes.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const firstResult = filteredQuizzes.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
  const lastResult = Math.min(safePage * PAGE_SIZE, filteredQuizzes.length);

  function updateQuery(value: string) {
    setQuery(value);
    setPage(1);
  }

  function updateFilter(value: QuizFilter) {
    setFilter(value);
    setPage(1);
  }

  return (
    <main className="vocabulary-content quiz-page-content" id="main-content">
      <div className="quiz-page-heading">
        <div>
          <h1>Quiz</h1>
        </div>
        <LearningScene compact />
      </div>

      <QuizUploadPanel onUploaded={() => {
        setLoadError(false);
        setLoading(true);
        setRefreshVersion((version) => version + 1);
      }} />

      <div className="quiz-toolbar">
        <label className="quiz-search" htmlFor="quiz-search-input">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 5 5" /></svg>
          <input
            id="quiz-search-input"
            type="search"
            value={query}
            onChange={(event) => updateQuery(event.target.value)}
            placeholder="Tìm quiz..."
          />
        </label>
        <div className="quiz-filters" role="group" aria-label="Lọc quiz">
          {filters.map((item) => (
            <button
              key={item.id}
              type="button"
              className={filter === item.id ? 'is-active' : undefined}
              onClick={() => updateFilter(item.id)}
              aria-pressed={filter === item.id}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <section className="quiz-results" aria-label="Kết quả quiz">
        <div className="quiz-results-heading">
          <h2><strong>{loading ? '…' : filteredQuizzes.length}</strong> bài quiz</h2>
        </div>
        {loading ? <p className="quiz-empty" role="status">Đang tải danh sách quiz…</p>
          : loadError ? <div className="quiz-empty" role="alert">Không tải được quiz. Vui lòng tải lại trang.</div>
            : <QuizList quizzes={visibleQuizzes} />}
        <div className="quiz-pagination-summary" aria-live="polite">
          <span>Hiển thị {firstResult}–{lastResult} trên {filteredQuizzes.length} bài</span>
          <QuizPagination page={safePage} pageCount={pageCount} onPageChange={setPage} />
        </div>
      </section>
    </main>
  );
}
