'use client';

import { useEffect, useRef, useState } from 'react';
import { getProtectedApiClient } from '../../auth/services/auth-client';
import { createQuizUploadService } from '../services/quiz-upload.service';
import { quizUploadErrorMessage, validateQuizUpload } from '../schemas/quiz-upload.schema';
import type { QuizImportResult } from '../schemas/quiz-upload.schema';

export function useQuizUpload(onUploaded: () => void) {
  const [phase, setPhase] = useState<'idle' | 'creating' | 'uploading'>('idle');
  const [quizId, setQuizId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<QuizImportResult | null>(null);
  const mounted = useRef(true);
  const pending = useRef(false);
  const request = useRef<AbortController | null>(null);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; request.current?.abort(); };
  }, []);

  async function submit(title: string, file: File | null) {
    if (pending.current || result) return;
    const validationError = validateQuizUpload(title, file);
    if (validationError || !file) { setError(validationError); return; }
    pending.current = true;
    setError(null);
    const controller = new AbortController();
    request.current = controller;
    let operation: 'creating' | 'uploading' = quizId ? 'uploading' : 'creating';
    setPhase(operation);
    try {
      const service = createQuizUploadService(getProtectedApiClient());
      let id = quizId;
      if (!id) {
        const created = await service.createQuiz(title, controller.signal);
        if (!mounted.current) return;
        id = created.id;
        setQuizId(id);
      }
      operation = 'uploading';
      setPhase(operation);
      const imported = await service.importWords(id, file, controller.signal);
      if (!mounted.current) return;
      setResult(imported);
      onUploaded();
    } catch (cause) {
      if (mounted.current && !controller.signal.aborted) setError(quizUploadErrorMessage(cause, operation));
    } finally {
      pending.current = false;
      if (mounted.current) setPhase('idle');
    }
  }

  function reset() {
    if (pending.current) return;
    setQuizId(null); setResult(null); setError(null);
  }

  return { phase, busy: phase !== 'idle', quizId, error, result, submit, reset, clearError: () => setError(null) };
}
