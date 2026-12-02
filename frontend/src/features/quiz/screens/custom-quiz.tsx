'use client';

import Link from 'next/link';
import type { CustomQuizQuestion, QuizItem } from '../types/quiz.types';
import { useCustomQuiz } from '../hooks/use-custom-quiz';
import { CustomMultipleChoice } from '../components/custom-multiple-choice';

export function CustomQuiz({ quiz, questions }: { quiz: QuizItem; questions: CustomQuizQuestion[] }) {
  const state = useCustomQuiz(questions);
  if (questions.length === 0) {
    return <main className="vocabulary-content quiz-session-page"><Link className="quiz-back-link" href="/quiz">← Danh sách Quiz</Link><section className="quiz-finish-card"><h1>Quiz chưa có câu hỏi</h1><p>Bộ quiz này chưa có câu hỏi trong database.</p></section></main>;
  }
  if (state.finished) {
    return (
      <main className="vocabulary-content quiz-session-page">
        <Link className="quiz-back-link" href="/quiz">← Danh sách Quiz</Link>
        <section className="quiz-finish-card" aria-live="polite">
          <span className="quiz-finish-mark" aria-hidden="true">✓</span>
          <p className="quiz-session-eyebrow">HOÀN THÀNH BÀI TẬP</p>
          <h1>Kết quả của bạn</h1>
          <p>Đã thành thạo <strong>{state.masteredCount}/{state.total}</strong> câu hỏi.</p>
          <div className="quiz-session-actions"><button className="quiz-primary-button" onClick={state.restart}>Làm lại</button><Link className="quiz-secondary-button" href="/quiz">Về danh sách Quiz</Link></div>
        </section>
      </main>
    );
  }

  const question = state.current;
  if (!question) return null;
  return (
    <main className="vocabulary-content quiz-session-page">
      <Link className="quiz-back-link" href="/quiz">← Danh sách Quiz</Link>
      <div className="quiz-session-heading">
        <div><span className="quiz-session-eyebrow">TRẮC NGHIỆM · {quiz.category ?? quiz.level}</span><h1>{quiz.title}</h1><p>Chặng {state.activeStage} · Đã thành thạo {state.percentage}%</p></div>
        <span className="quiz-session-type">A · B · C · D</span>
      </div>
      <section className="quiz-session-card" aria-label="Câu hỏi trắc nghiệm">
        <div className="quiz-session-progress-heading"><span>Câu đã thuộc</span><span>{state.masteredCount}/{state.total} · {state.status} {state.score}%</span></div>
        <div className="quiz-session-progress" role="progressbar" aria-label="Tiến độ câu đã thành thạo" aria-valuemin={0} aria-valuemax={100} aria-valuenow={state.percentage}><span style={{ width: `${state.percentage}%` }} /></div>
        <div className="quiz-word-prompt custom-question-prompt"><span className="quiz-prompt-label">CÂU HỎI</span><h2 lang="ja">{question.prompt}</h2></div>
        <CustomMultipleChoice question={question} selected={state.selected} checked={state.checked} onSelect={state.setSelected} />
        {state.checked && <div className={`quiz-feedback-block ${state.isCorrect ? 'is-correct' : 'is-wrong'}`} role="status"><strong>{state.isCorrect ? 'Chính xác!' : 'Chưa chính xác'}</strong><span>Đáp án đúng: {question.options.find((option) => option.id === question.correctAnswer)?.text}</span>{question.explanation && <small>{question.explanation}</small>}</div>}
        <div className="quiz-session-footer"><span>{state.checked ? (state.isCorrect ? 'Đã cập nhật mức thành thạo câu này.' : 'Câu này sẽ được xếp vào hàng ôn tập.') : 'Chọn đáp án A, B, C hoặc D.'}</span>{state.checked ? <button className="quiz-primary-button" onClick={state.next}>{state.willFinish ? 'Xem kết quả' : 'Câu tiếp theo'}</button> : <button className="quiz-primary-button" onClick={state.checkAnswer} disabled={!state.selected}>Kiểm tra</button>}</div>
      </section>
    </main>
  );
}
