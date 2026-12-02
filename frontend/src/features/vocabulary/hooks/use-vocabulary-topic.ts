'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { getProtectedApiClient } from '../../auth/services/auth-client.ts';
import { createVocabularyService } from '../services/vocabulary.service.ts';
import {
  isVocabularyNotFound,
  vocabularyErrorMessage,
} from '../services/vocabulary-errors.ts';
import type { VocabularyTopicDetail } from '../vocabulary.types.ts';

type TopicState = {
  slug: string;
  attempt: number;
  topic: VocabularyTopicDetail | null;
  loading: boolean;
  error: string;
  notFound: boolean;
};

export function useVocabularyTopic(slug: string) {
  const [state, setState] = useState<TopicState>({
    slug: '',
    attempt: -1,
    topic: null,
    loading: true,
    error: '',
    notFound: false,
  });
  const [attempt, setAttempt] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState('');
  const loadingMoreRef = useRef(false);
  const loadMoreControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    loadMoreControllerRef.current?.abort();
    loadingMoreRef.current = false;
    const service = createVocabularyService(getProtectedApiClient());
    service
      .getTopic(slug, controller.signal)
      .then((topic) => {
        if (!controller.signal.aborted) {
          setState({ slug, attempt, topic, loading: false, error: '', notFound: false });
          setLoadingMore(false);
          setLoadMoreError('');
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setState({
            slug,
            attempt,
            topic: null,
            loading: false,
            error: vocabularyErrorMessage(error),
            notFound: isVocabularyNotFound(error),
          });
        }
      });

    return () => controller.abort();
  }, [slug, attempt]);

  useEffect(() => () => loadMoreControllerRef.current?.abort(), []);

  const retry = useCallback(() => setAttempt((value) => value + 1), []);
  const current = state.slug === slug && state.attempt === attempt;
  const loadMoreStages = useCallback(async () => {
    if (!current || !state.topic?.stages.hasMore || loadingMoreRef.current) return;
    const cursor = state.topic.stages.nextCursor;
    if (!cursor) return;
    loadingMoreRef.current = true;
    setLoadingMore(true);
    setLoadMoreError('');
    const controller = new AbortController();
    loadMoreControllerRef.current = controller;
    try {
      const page = await createVocabularyService(getProtectedApiClient()).getTopic(
        slug,
        controller.signal,
        cursor,
      );
      if (controller.signal.aborted) return;
      setState((latest) => {
        if (latest.slug !== slug || !latest.topic) return latest;
        const knownIds = new Set(latest.topic.stages.items.map((stage) => stage.id));
        return {
          ...latest,
          topic: {
            ...latest.topic,
            stages: {
              ...page.stages,
              items: [
                ...latest.topic.stages.items,
                ...page.stages.items.filter((stage) => !knownIds.has(stage.id)),
              ],
            },
          },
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
  }, [current, slug, state.topic]);

  const retryLoadMore = useCallback(() => void loadMoreStages(), [loadMoreStages]);
  return {
    topic: current ? state.topic : null,
    loading: !current || state.loading,
    error: current ? state.error : '',
    notFound: current && state.notFound,
    retry,
    loadMoreStages,
    retryLoadMore,
    loadingMore,
    loadMoreError,
  };
}
