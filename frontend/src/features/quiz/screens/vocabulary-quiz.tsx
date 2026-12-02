'use client';

import Link from 'next/link';
import type { QuizItem } from '../types/quiz.types';
import { useVocabularyQuiz } from '../hooks/use-vocabulary-quiz';
import { VocabularyFreeResponse } from '../components/vocabulary-free-response';
import { VocabularyMultipleChoice } from '../components/vocabulary-multiple-choice';
import type { VocabularyQuizWord } from '../services/vocabulary-quiz.service';

export function VocabularyQuiz({ quiz, words }: { quiz: QuizItem; words: VocabularyQuizWord[] }) {
  const state = useVocabularyQuiz(words);
  if (words.length === 0) {
    return <main className="vocabulary-content quiz-session-page"><Link className="quiz-back-link" href="/quiz">← Danh sách Quiz</Link><section className="quiz-finish-card"><h1>Quiz chưa có từ vựng</h1><p>Bộ quiz này chưa được gắn từ nào trong database.</p></section></main>;
  }
  if (state.finished) {
    return (
      <main className="vocabulary-content quiz-session-page">
        <Link className="quiz-back-link" href="/quiz">← Danh sách Quiz</Link>
        <section className="quiz-finish-card" aria-live="polite">
          <span className="quiz-finish-mark" aria-hidden="true">✓</span>
          <p className="quiz-session-eyebrow">HOÀN THÀNH BÀI TẬP</p>
          <h1>Làm tốt lắm!</h1>
          <p>Bạn đã thành thạo <strong>{state.masteredCount}/{state.total}</strong> từ vựng.</p>
          <div className="quiz-session-actions"><button className="quiz-primary-button" onClick={state.restart}>Làm lại</button><Link className="quiz-secondary-button" href="/quiz">Về danh sách Quiz</Link></div>
        </section>
      </main>
    );
  }

  const word = state.current;
  if (!word) return null;
  const isCorrect = state.isCorrect;

  return (
    <main className="vocabulary-content quiz-session-page">
      <Link className="quiz-back-link" href="/quiz">← Danh sách Quiz</Link>
      <div className="quiz-session-heading">
        <div><span className="quiz-session-eyebrow">QUIZ TỪ VỰNG · {quiz.levels?.length ? quiz.levels.join(' · ') : quiz.level}</span><h1>{quiz.title}</h1><p>Chặng {state.activeStage} · Tiến độ thành thạo {state.percentage}%</p></div>
      </div>
      <section className="quiz-session-card" aria-label="Câu hỏi từ vựng">
        <div className="quiz-session-progress-heading"><span>Từ đã thuộc</span><span>{state.masteredCount}/{state.total} · {state.status} {state.score}%</span></div>
        <div className="quiz-session-progress" role="progressbar" aria-label="Tiến độ từ đã thành thạo" aria-valuemin={0} aria-valuemax={100} aria-valuenow={state.percentage}><span style={{ width: `${state.percentage}%` }} /></div>
        <div className="quiz-word-prompt"><span className="quiz-question-mode">{state.mode === 'multiple-choice' ? 'TRẮC NGHIỆM' : 'TỰ LUẬN'}</span><span className="quiz-prompt-label">Từ tiếng Nhật</span><h2 lang="ja">{word.word}</h2><p>{word.reading}</p></div>
        {state.mode === 'multiple-choice'
          ? <VocabularyMultipleChoice word={word} options={state.options} selected={state.selected} checked={state.checked} isCorrect={isCorrect} onSelect={state.setSelected} />
          : <VocabularyFreeResponse value={state.response} checked={state.checked} isCorrect={isCorrect} onChange={state.setResponse} />}
        {state.checked && <div className={`quiz-feedback-block ${isCorrect ? 'is-correct' : 'is-wrong'}`} role="status"><strong>{isCorrect ? 'Chính xác!' : 'Đáp án'}</strong><span>{word.meaning}</span>{word.example && <small lang="ja">{word.example}</small>}</div>}
        <div className="quiz-session-footer"><span>{state.checked ? (isCorrect ? 'Từ này đã được cập nhật mức thành thạo.' : 'Từ này sẽ xuất hiện lại để ôn tập.') : state.mode === 'multiple-choice' ? 'Chọn nghĩa đúng để tiếp tục.' : 'Nhập nghĩa tiếng Việt để tiếp tục.'}</span>{state.checked ? <button className="quiz-primary-button" onClick={state.next}>Câu tiếp theo</button> : <button className="quiz-primary-button" onClick={state.checkAnswer} disabled={state.mode === 'multiple-choice' ? !state.selected : !state.response.trim()}>Kiểm tra</button>}</div>
      </section>
    </main>
  );
}
