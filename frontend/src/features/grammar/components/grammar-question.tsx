'use client';

import { useState } from 'react';
import type { GrammarQuestion } from '../services/grammar.service';
import styles from '../screens/grammar-practice.module.css';

const typeLabels = {
  CHOOSE_PATTERN: 'Chọn cấu trúc',
  REORDER_SENTENCE: 'Sắp xếp câu',
  DIALOGUE_GAP: 'Điền hội thoại',
  REWRITE_SENTENCE: 'Viết lại câu',
} as const;

function normalizeAnswer(value: string, mode: string) {
  const normalized = value.normalize('NFKC').trim();
  return mode === 'exact' ? normalized : normalized.replace(/\s+/g, '');
}

export function GrammarQuestionView({
  question,
  onAnswer,
  onNext,
}: {
  question: GrammarQuestion;
  onAnswer: (correct: boolean) => void;
  onNext: () => void;
}) {
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [selectedItems, setSelectedItems] = useState<string[]>([]);
  const [writtenAnswer, setWrittenAnswer] = useState('');
  const [result, setResult] = useState<boolean | null>(null);

  const checkAnswer = () => {
    if (result !== null) return;
    let correct = false;
    if (question.typeKey === 'CHOOSE_PATTERN' || question.typeKey === 'DIALOGUE_GAP') {
      correct = question.options.find((option) => option.id === selectedOption)?.isCorrect ?? false;
    } else if (question.typeKey === 'REORDER_SENTENCE') {
      const expected = [...question.reorderItems].sort((left, right) => left.position - right.position).map((item) => item.id);
      correct = selectedItems.length === expected.length && selectedItems.every((id, index) => id === expected[index]);
    } else {
      correct = question.acceptedAnswers.some((answer) =>
        normalizeAnswer(answer.text, answer.matchMode) === normalizeAnswer(writtenAnswer, answer.matchMode),
      );
    }
    setResult(correct);
    onAnswer(correct);
  };

  const canCheck = result === null && (
    question.typeKey === 'CHOOSE_PATTERN' || question.typeKey === 'DIALOGUE_GAP'
      ? selectedOption !== null
      : question.typeKey === 'REORDER_SENTENCE'
        ? selectedItems.length === question.reorderItems.length
        : writtenAnswer.trim().length > 0
  );
  const expectedAnswer = question.typeKey === 'CHOOSE_PATTERN' || question.typeKey === 'DIALOGUE_GAP'
    ? question.options.find((option) => option.isCorrect)?.text
    : question.typeKey === 'REORDER_SENTENCE'
      ? [...question.reorderItems].sort((left, right) => left.position - right.position).map((item) => item.text).join(' ')
      : question.acceptedAnswers.map((answer) => answer.text).join(' / ');
  const explanation = question.explanation ?? question.grammarExplanation;

  return (
    <article className={styles.questionCard} aria-labelledby="grammar-question-prompt">
      <div className={styles.questionMeta}>
        <span>{typeLabels[question.typeKey]}</span>
        {question.pointTitle && <span>{question.pointTitle}</span>}
      </div>
      {question.pattern && <p className={styles.pattern}>{question.pattern}</p>}
      {question.context && <div className={styles.context} lang="ja">{question.context}</div>}
      <h2 className={styles.prompt} id="grammar-question-prompt">{question.prompt}</h2>

      {(question.typeKey === 'CHOOSE_PATTERN' || question.typeKey === 'DIALOGUE_GAP') && (
        <div className={styles.options} role="group" aria-label="Các phương án trả lời">
          {[...question.options].sort((left, right) => left.order - right.order).map((option, index) => (
            <button
              aria-pressed={selectedOption === option.id}
              className={`${styles.option} ${selectedOption === option.id ? styles.selected : ''} ${result !== null && option.isCorrect ? styles.correct : ''} ${result === false && selectedOption === option.id ? styles.incorrect : ''}`}
              disabled={result !== null}
              key={option.id}
              onClick={() => setSelectedOption(option.id)}
              type="button"
            >
              <span className={styles.optionLetter}>{String.fromCharCode(65 + index)}</span>
              <span lang="ja">{option.text}</span>
            </button>
          ))}
        </div>
      )}

      {question.typeKey === 'REORDER_SENTENCE' && (
        <div className={styles.reorder}>
          <p className={styles.fieldLabel}>Chạm vào các mảnh câu theo đúng thứ tự</p>
          <div className={styles.answerTray} aria-label="Các mảnh đã chọn" aria-live="polite">
            {selectedItems.length ? selectedItems.map((id) => {
              const item = question.reorderItems.find((candidate) => candidate.id === id);
              return item ? <button className={styles.answerChip} disabled={result !== null} key={id} onClick={() => setSelectedItems((current) => current.filter((value) => value !== id))} type="button">{item.text} <span aria-hidden="true">×</span></button> : null;
            }) : <span className={styles.trayPlaceholder}>Câu trả lời của bạn sẽ hiện ở đây</span>}
          </div>
          <div className={styles.tokens}>
            {[...question.reorderItems].sort((left, right) => right.position - left.position).map((item) => (
              <button
                aria-pressed={selectedItems.includes(item.id)}
                className={`${styles.token} ${selectedItems.includes(item.id) ? styles.tokenUsed : ''}`}
                disabled={selectedItems.includes(item.id) || result !== null}
                key={item.id}
                onClick={() => setSelectedItems((current) => [...current, item.id])}
                type="button"
              >{item.text}</button>
            ))}
          </div>
        </div>
      )}

      {question.typeKey === 'REWRITE_SENTENCE' && (
        <label className={styles.answerField}>
          <span className={styles.fieldLabel}>Câu trả lời bằng tiếng Nhật</span>
          <input
            autoComplete="off"
            disabled={result !== null}
            lang="ja"
            onChange={(event) => setWrittenAnswer(event.target.value)}
            placeholder="Nhập câu của bạn"
            type="text"
            value={writtenAnswer}
          />
        </label>
      )}

      {result !== null && (
        <div className={`${styles.feedback} ${result ? styles.feedbackCorrect : styles.feedbackIncorrect}`} aria-live="polite">
          <strong>{result ? 'Chính xác!' : 'Chưa đúng, mình sẽ ôn lại câu này.'}</strong>
          {!result && expectedAnswer && <p className={styles.expectedAnswer} lang="ja">Đáp án: {expectedAnswer}</p>}
          {explanation && <p>{explanation}</p>}
        </div>
      )}

      <div className={styles.actions}>
        {result === null
          ? <button className={styles.primary} disabled={!canCheck} onClick={checkAnswer} type="button">Kiểm tra</button>
          : <button className={styles.primary} onClick={onNext} type="button">Câu tiếp theo →</button>}
      </div>
    </article>
  );
}
