'use client';

import { useEffect, useState } from 'react';
import { getProtectedApiClient } from '../../auth/services/auth-client';
import { vocabularyErrorMessage, isVocabularyNotFound } from '../../vocabulary/services/vocabulary-errors';
import { createStageWordsService, type StageWords } from '../stage-games';

export function useStageWords(slug: string, stageId: string) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ key: string; data: StageWords | null; error: string }>({ key: '', data: null, error: '' });
  const key = `${slug}/${stageId}/${attempt}`;
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const data = await createStageWordsService(getProtectedApiClient()).getWords(slug, stageId, controller.signal);
        if (!controller.signal.aborted) setResult({ key, data, error: '' });
      } catch (error: unknown) {
        if (!controller.signal.aborted) setResult({ key, data: null, error: isVocabularyNotFound(error) ? 'Không tìm thấy chặng trong chủ đề này.' : vocabularyErrorMessage(error) });
      }
    }
    void load();
    return () => controller.abort();
  }, [slug, stageId, key]);
  return { data: result.key === key ? result.data : null, loading: result.key !== key, error: result.key === key ? result.error : '', retry: () => setAttempt(value => value + 1) };
}
