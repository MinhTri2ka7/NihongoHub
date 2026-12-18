"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  findVocabularyQuizById,
  getVocabularyQuizWords,
} from "../services/vocabulary-quiz.service";
import {
  findCustomQuizById,
  getCustomQuizQuestions,
  type PublishedCustomQuiz,
} from "../services/custom-quiz.service";
import type {
  PublishedVocabularyQuiz,
  VocabularyQuizWord,
} from "../services/vocabulary-quiz.service";
import { mapCustomQuizToItem, mapVocabularyQuizToItem } from "../quiz-mappers";
import type { CustomQuizQuestion } from "../types/quiz.types";
import { CustomQuiz } from "./custom-quiz";
import { VocabularyQuiz } from "./vocabulary-quiz";

type RouteState =
  | { quizId: string; status: "loading" | "error" }
  | {
      quizId: string;
      status: "vocabulary";
      quiz: PublishedVocabularyQuiz;
      words: VocabularyQuizWord[];
    }
  | {
      quizId: string;
      status: "custom";
      quiz: PublishedCustomQuiz;
      questions: CustomQuizQuestion[];
    };

export function QuizRoute({ quizId }: { quizId: string }) {
  const [result, setResult] = useState<RouteState>({
    quizId,
    status: "loading",
  });

  useEffect(() => {
    let active = true;
    async function loadQuiz() {
      try {
        const [vocabularyQuiz, customQuiz] = await Promise.all([
          findVocabularyQuizById(quizId),
          findCustomQuizById(quizId),
        ]);
        if (vocabularyQuiz) {
          const words = await getVocabularyQuizWords(quizId);
          if (active)
            setResult({
              quizId,
              status: "vocabulary",
              quiz: vocabularyQuiz,
              words,
            });
          return;
        }
        if (!customQuiz) throw new Error("QUIZ_NOT_FOUND");
        const questions = await getCustomQuizQuestions(quizId);
        if (active)
          setResult({ quizId, status: "custom", quiz: customQuiz, questions });
      } catch {
        if (active) setResult({ quizId, status: "error" });
      }
    }
    void loadQuiz();
    return () => {
      active = false;
    };
  }, [quizId]);

  if (result.quizId !== quizId) {
    return (
      <main className="vocabulary-content quiz-session-page">
        <p role="status">Đang tải câu hỏi…</p>
      </main>
    );
  }
  switch (result.status) {
    case "loading":
      return (
        <main className="vocabulary-content quiz-session-page">
          <p role="status">Đang tải câu hỏi…</p>
        </main>
      );
    case "error":
      return (
        <main className="vocabulary-content quiz-session-page">
          <p role="alert">Không tải được quiz hoặc quiz không tồn tại.</p>
          <Link className="quiz-back-link" href="/quiz">
            ← Danh sách Quiz
          </Link>
        </main>
      );
    case "vocabulary":
      return (
        <VocabularyQuiz
          key={result.quiz.id}
          quiz={mapVocabularyQuizToItem(result.quiz)}
          words={result.words}
        />
      );
    case "custom":
      return (
        <CustomQuiz
          key={result.quiz.id}
          quiz={mapCustomQuizToItem(result.quiz)}
          questions={result.questions}
        />
      );
  }
}
