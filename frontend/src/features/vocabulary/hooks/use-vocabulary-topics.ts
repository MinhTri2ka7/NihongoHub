'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { getProtectedApiClient } from '../../auth/services/auth-client.ts';
import { createVocabularyService } from '../services/vocabulary.service.ts';
import { vocabularyErrorMessage } from '../services/vocabulary-errors.ts';
import type {
  VocabularyTopicPage,
  VocabularyTopic,
  VocabularyTopicEnrollment,
} from '../vocabulary.types.ts';

type TopicsState = {
  attempt: number;
  topics: VocabularyTopic[];
  nextCursor: string | null;
  hasMore: boolean;
  loading: boolean;
  error: string;
};

export function useVocabularyTopics() {
  const [state, setState] = useState<TopicsState>({
    attempt: -1,
    topics: [],
    nextCursor: null,
    hasMore: false,
    loading: true,
    error: '',
  });
  const [attempt, setAttempt] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState('');
  const loadingMoreRef = useRef(false);
  const loadMoreControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    loadMoreControllerRef.current?.abort();
    loadingMoreRef.current = false;
    const controller = new AbortController();
    const service = createVocabularyService(getProtectedApiClient());
    service
      .listTopics(controller.signal)
      .then((page) => {
        if (!controller.signal.aborted) {
          setState({ attempt, ...page, topics: page.items, loading: false, error: '' });
          setLoadingMore(false);
          setLoadMoreError('');
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setState({
            attempt,
            topics: [],
            nextCursor: null,
            hasMore: false,
            loading: false,
            error: vocabularyErrorMessage(error),
          });
        }
      });

    return () => {
      controller.abort();
      const loadMoreController = loadMoreControllerRef.current;
      loadMoreControllerRef.current = null;
      loadMoreController?.abort();
    };
  }, [attempt]);

  const retry = useCallback(() => setAttempt((value) => value + 1), []);
  const loadMore = useCallback(async () => {
    const cursor = state.nextCursor;
    if (!cursor || !state.hasMore || loadingMoreRef.current) return;
    loadingMoreRef.current = true;
    setLoadingMore(true);
    setLoadMoreError('');
    const controller = new AbortController();
    loadMoreControllerRef.current = controller;
    try {
      const page: VocabularyTopicPage = await createVocabularyService(
        getProtectedApiClient(),
      ).listTopics(controller.signal, cursor);
      setState((current) => {
        const seen = new Set(current.topics.map((topic) => topic.id));
        return {
          ...current,
          topics: [...current.topics, ...page.items.filter((topic) => !seen.has(topic.id))],
          nextCursor: page.nextCursor,
          hasMore: page.hasMore,
        };
      });
    } catch (error: unknown) {
      if (!controller.signal.aborted) setLoadMoreError(vocabularyErrorMessage(error));
    } finally {
      if (loadMoreControllerRef.current === controller) {
        loadMoreControllerRef.current = null;
        loadingMoreRef.current = false;
        setLoadingMore(false);
      }
    }
  }, [state.hasMore, state.nextCursor]);

  const retryLoadMore = useCallback(() => {
    void loadMore();
  }, [loadMore]);
  const markEnrolled = useCallback(
    (slug: string, enrollment: VocabularyTopicEnrollment) => {
      setState((current) => ({
        ...current,
        topics: current.topics.map((topic) =>
          topic.slug === slug
            ? {
                ...topic,
                isEnrolled: enrollment.isEnrolled,
                currentStage: enrollment.currentStage,
              }
            : topic,
        ),
      }));
    },
    [],
  );

  return {
    ...state,
    loading: state.attempt !== attempt || state.loading,
    retry,
    loadMore,
    retryLoadMore,
    loadingMore,
    loadMoreError,
    markEnrolled,
  };
}
