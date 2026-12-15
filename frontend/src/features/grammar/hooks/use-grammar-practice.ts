"use client";

import { useEffect, useRef, useState } from "react";
import {
  applyWordAnswer,
  initialWordState,
  retryCount,
  type WordLearningState,
} from "../../learning/word-mastery";
import { learningPolicy } from "../../learning/learning-policy";
import {
  getGrammarStageQuestions,
  getGrammarTopic,
} from "../services/grammar.service";
import type { GrammarQuestion } from "../services/grammar.service";

type TopicDetails = Awaited<ReturnType<typeof getGrammarTopic>>;
type PracticeData = {
  topic: TopicDetails;
  stage: TopicDetails["stages"][number];
  questions: GrammarQuestion[];
};
type Session = {
  progress: Record<string, WordLearningState>;
  debts: Record<string, number>;
  answeredCount: number;
  correctCount: number;
  queue: string[];
  cursor: number;
  round: number;
};

function initialGrammarQuestionState(): WordLearningState {
  return {
    ...initialWordState(),
    score: Math.max(0, learningPolicy.masteryThreshold - 15),
  };
}

function buildReviewQueue(
  questions: GrammarQuestion[],
  progress: Record<string, WordLearningState>,
  debts: Record<string, number>,
  round: number,
) {
  const learning = questions.filter(
    (question) =>
      (progress[question.id] ?? initialGrammarQuestionState()).status ===
      "LEARNING",
  );
  if (!learning.length) return [];
  const rotation = (round - 1) % learning.length;
  const ordered = learning.slice(rotation).concat(learning.slice(0, rotation));
  const counts = ordered.map((question) => ({
    id: question.id,
    count: Math.max(debts[question.id] ?? 0, 2),
  }));
  const queue: string[] = [];
  for (
    let attempt = 0;
    attempt < Math.max(...counts.map((item) => item.count));
    attempt++
  ) {
    for (const item of counts) {
      if (attempt >= item.count) continue;
      if (queue.at(-1) === item.id) {
        const separator = counts.find((candidate) => candidate.id !== item.id);
        if (separator) queue.push(separator.id);
      }
      queue.push(item.id);
    }
  }
  return queue;
}

function newSession(questions: GrammarQuestion[]): Session {
  return {
    progress: {},
    debts: {},
    answeredCount: 0,
    correctCount: 0,
    queue: questions.map((question) => question.id),
    cursor: 0,
    round: 1,
  };
}

export function useGrammarPractice(slug: string, stageId: string) {
  const [retryKey, setRetryKey] = useState(0);
  const requestKey = `${slug}/${stageId}/${retryKey}`;
  const [request, setRequest] = useState<{
    key: string;
    data: PracticeData | null;
    error: boolean;
  }>({ key: "", data: null, error: false });
  const [session, setSession] = useState<Session>(() => newSession([]));
  const sessionRef = useRef(session);

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      try {
        const [topic, response] = await Promise.all([
          getGrammarTopic(slug, controller.signal),
          getGrammarStageQuestions(slug, stageId, controller.signal),
        ]);
        const stage = topic.stages.find((item) => item.id === stageId);
        if (
          !stage ||
          stage.stageNumber !== response.stageNumber ||
          stage.title !== response.title
        ) {
          throw new Error("Grammar stage metadata mismatch");
        }
        const nextSession = newSession(response.items);
        if (!controller.signal.aborted) {
          setRequest({
            key: requestKey,
            data: { topic, stage, questions: response.items },
            error: false,
          });
          sessionRef.current = nextSession;
          setSession(nextSession);
        }
      } catch {
        if (!controller.signal.aborted)
          setRequest({ key: requestKey, data: null, error: true });
      }
    };
    void load();
    return () => controller.abort();
  }, [slug, stageId, requestKey]);

  const data = request.key === requestKey ? request.data : null;
  const loading = request.key !== requestKey;
  const error = request.key === requestKey && request.error;

  function answer(questionId: string, correct: boolean) {
    const current = sessionRef.current;
    const previous =
      current.progress[questionId] ?? initialGrammarQuestionState();
    const next = applyWordAnswer(
      previous,
      correct,
      learningPolicy.masteryThreshold,
    );
    const debt = current.debts[questionId] ?? 0;
    const nextSession: Session = {
      ...current,
      progress: { ...current.progress, [questionId]: next },
      answeredCount: current.answeredCount + 1,
      correctCount: current.correctCount + (correct ? 1 : 0),
      debts: {
        ...current.debts,
        [questionId]: correct
          ? Math.max(0, debt - 1)
          : Math.max(debt, retryCount(previous)),
      },
    };
    sessionRef.current = nextSession;
    setSession(nextSession);
  }

  function next() {
    const current = sessionRef.current;
    let cursor = current.cursor + 1;
    while (
      cursor < current.queue.length &&
      current.progress[current.queue[cursor]]?.status === "MASTERED"
    )
      cursor += 1;

    if (cursor < current.queue.length) {
      const nextSession = { ...current, cursor };
      sessionRef.current = nextSession;
      setSession(nextSession);
      return;
    }

    if (!data) return;
    if (
      data.questions.every(
        (question) => current.progress[question.id]?.status === "MASTERED",
      )
    ) {
      const completed = { ...current, cursor: current.queue.length };
      sessionRef.current = completed;
      setSession(completed);
      return;
    }
    const round = current.round + 1;
    const queue = buildReviewQueue(
      data.questions,
      current.progress,
      current.debts,
      round,
    );
    const nextSession = { ...current, queue, cursor: 0, round };
    sessionRef.current = nextSession;
    setSession(nextSession);
  }

  function restart() {
    if (!data) return;
    const nextSession = newSession(data.questions);
    sessionRef.current = nextSession;
    setSession(nextSession);
  }

  const activeQuestionId = session.queue[session.cursor];
  const currentQuestion =
    data?.questions.find((question) => question.id === activeQuestionId) ??
    null;
  const mastered =
    data?.questions.filter(
      (question) => session.progress[question.id]?.status === "MASTERED",
    ).length ?? 0;
  const finished = Boolean(
    data?.questions.length &&
    mastered === data.questions.length &&
    !currentQuestion,
  );

  return {
    data,
    loading,
    error,
    retry: () => setRetryKey((value) => value + 1),
    currentQuestion,
    progress: session.progress,
    answeredCount: session.answeredCount,
    correctCount: session.correctCount,
    mastered,
    threshold: learningPolicy.masteryThreshold,
    initialScore: initialGrammarQuestionState().score,
    round: session.round,
    questionNumber: session.cursor + 1,
    roundQuestionCount: session.queue.length,
    finished,
    answer,
    next,
    restart,
  };
}
