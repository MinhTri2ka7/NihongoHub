export type QuizAnswerLabel = 'A' | 'B' | 'C' | 'D';

export type QuizLevel = 'N1' | 'N2' | 'N3' | 'N4' | 'N5';
export type QuizType = 'vocabulary' | 'custom';

export type QuizItem = {
  id: string;
  title: string;
  description: string;
  level: QuizLevel | 'Chưa phân loại';
  levels?: QuizLevel[];
  category?: string | null;
  questionCount: number;
  symbol: string;
  quizType: QuizType;
};

export type CustomQuizQuestion = {
  id: string;
  prompt: string;
  options: { id: QuizAnswerLabel; text: string }[];
  correctAnswer: QuizAnswerLabel;
  explanation: string;
};
