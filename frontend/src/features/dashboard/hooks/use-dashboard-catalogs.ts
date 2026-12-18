'use client';

import { useCallback, useEffect, useState } from 'react';
import { listDashboardLessons, listDashboardQuizzes } from '../services/dashboard.service';
import type { DashboardLesson } from '../services/dashboard.service';
import type { QuizItem } from '@/features/quiz/types/quiz.types';

export function useDashboardCatalogs() {
  const [lessons, setLessons] = useState<DashboardLesson[]>([]);
  const [quizzes, setQuizzes] = useState<QuizItem[]>([]);
  const [lessonsLoading, setLessonsLoading] = useState(true);
  const [quizzesLoading, setQuizzesLoading] = useState(true);
  const [lessonsError, setLessonsError] = useState(false);
  const [quizzesError, setQuizzesError] = useState(false);
  const [quizzesPartialError, setQuizzesPartialError] = useState(false);
  const [lessonsRequest, setLessonsRequest] = useState(0);
  const [quizzesRequest, setQuizzesRequest] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    listDashboardLessons(controller.signal)
      .then((result) => setLessons(result))
      .catch(() => {
        if (!controller.signal.aborted) setLessonsError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLessonsLoading(false);
      });

    return () => controller.abort();
  }, [lessonsRequest]);

  useEffect(() => {
    const controller = new AbortController();

    listDashboardQuizzes(controller.signal)
      .then((result) => {
        setQuizzes(result.items);
        setQuizzesPartialError(result.partialError);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setQuizzes([]);
          setQuizzesError(true);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setQuizzesLoading(false);
      });

    return () => controller.abort();
  }, [quizzesRequest]);

  const reloadLessons = useCallback(() => {
    setLessonsLoading(true);
    setLessonsError(false);
    setLessonsRequest((request) => request + 1);
  }, []);
  const reloadQuizzes = useCallback(() => {
    setQuizzesLoading(true);
    setQuizzesError(false);
    setQuizzesPartialError(false);
    setQuizzesRequest((request) => request + 1);
  }, []);

  return {
    lessons,
    quizzes,
    lessonsLoading,
    quizzesLoading,
    lessonsError,
    quizzesError,
    quizzesPartialError,
    reloadLessons,
    reloadQuizzes,
  };
}
