import type { QuizItem } from '../types/quiz.types';
import Link from 'next/link';
import { LearningIcon } from '@/components/ui/learning-icon';

export function QuizList({ quizzes }: { quizzes: QuizItem[] }) {
  if (quizzes.length === 0) {
    return <p className="quiz-empty" role="status">Không tìm thấy quiz phù hợp.</p>;
  }

  return (
    <ul className="quiz-list" aria-label="Danh sách bài quiz">
      {quizzes.map((quiz) => (
        <li key={quiz.id}>
          <article className="quiz-list-card">
            <span className="quiz-list-symbol" aria-hidden="true"><LearningIcon name={quiz.quizType === 'vocabulary' ? 'vocabulary' : 'quizzes'} /></span>
            <div className="quiz-list-copy">
              <h2>{quiz.title}</h2>
              {quiz.description && <p>{quiz.description}</p>}
              <div className="quiz-list-meta">
                <span>{quiz.questionCount} {quiz.quizType === 'vocabulary' ? 'từ vựng' : 'câu hỏi'}</span>
                <span aria-hidden="true">·</span>
                <span>{quiz.levels?.length ? quiz.levels.join(' · ') : quiz.category ?? quiz.level}</span>
                <span aria-hidden="true">·</span>
                <span>{quiz.quizType === 'vocabulary' ? 'Từ vựng' : 'Trắc nghiệm A–D'}</span>
              </div>
            </div>
            <Link className="quiz-start-button" href={`/quiz/${quiz.id}`}>Bắt đầu</Link>
          </article>
        </li>
      ))}
    </ul>
  );
}
