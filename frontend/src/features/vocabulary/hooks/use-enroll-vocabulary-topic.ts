'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { getProtectedApiClient } from '../../auth/services/auth-client.ts';
import { createVocabularyService } from '../services/vocabulary.service.ts';
import { vocabularyErrorMessage } from '../services/vocabulary-errors.ts';
import type { VocabularyTopicEnrollment } from '../vocabulary.types.ts';

export function useEnrollVocabularyTopic(slug: string) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const controllerRef = useRef<AbortController | null>(null);

  useEffect(() => () => controllerRef.current?.abort(), []);

  const enroll = useCallback(async (): Promise<VocabularyTopicEnrollment | null> => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setPending(true);
    setError('');

    try {
      const service = createVocabularyService(getProtectedApiClient());
      return await service.enrollInTopic(slug, controller.signal);
    } catch (requestError: unknown) {
      if (!controller.signal.aborted) {
        setError(vocabularyErrorMessage(requestError));
      }
      return null;
    } finally {
      if (controllerRef.current === controller) {
        controllerRef.current = null;
        setPending(false);
      }
    }
  }, [slug]);

  return { enroll, pending, error };
}
