import type { VocabularyQuizWord } from '../services/vocabulary-quiz.service';

export function VocabularyMultipleChoice({ word, options, selected, checked, isCorrect, onSelect }: { word: VocabularyQuizWord; options: string[]; selected: string | null; checked: boolean; isCorrect: boolean; onSelect: (answer: string) => void }) {
  return (
    <div className="quiz-answer-panel">
      <p className="quiz-prompt-label">Chọn nghĩa đúng</p>
      <div className="quiz-answer-options">
        {options.map((option, index) => (
          <button key={option} type="button" className={`quiz-answer-option${selected === option ? ' is-selected' : ''}${checked && option === word.meaning ? ' is-correct' : ''}${checked && selected === option && !isCorrect ? ' is-wrong' : ''}`} onClick={() => !checked && onSelect(option)} aria-pressed={selected === option} disabled={checked}>
            <span>{String.fromCharCode(65 + index)}</span>{option}
          </button>
        ))}
      </div>
    </div>
  );
}
