import type { PublishedCustomQuiz } from './services/custom-quiz.service';
import type { PublishedVocabularyQuiz } from './services/vocabulary-quiz.service';
import type { QuizItem } from './types/quiz.types';

export function mapVocabularyQuizToItem(quiz: PublishedVocabularyQuiz): QuizItem {
  return {
    id: quiz.id,
    title: quiz.title,
    description: quiz.description ?? 'Luyện từ vựng tiếng Nhật.',
    level: quiz.levels[0] ?? 'Chưa phân loại',
    levels: quiz.levels,
    questionCount: quiz.wordCount,
    symbol: quiz.title.slice(0, 1) || 'あ',
    quizType: 'vocabulary',
  };
}

export function mapCustomQuizToItem(quiz: PublishedCustomQuiz): QuizItem {
  return {
    id: quiz.id,
    title: quiz.title,
    description: quiz.description ?? 'Bài tập trắc nghiệm A–D.',
    level: 'Chưa phân loại',
    category: quiz.category,
    questionCount: quiz.questionCount,
    symbol: quiz.title.slice(0, 1) || '問',
    quizType: 'custom',
  };
}
