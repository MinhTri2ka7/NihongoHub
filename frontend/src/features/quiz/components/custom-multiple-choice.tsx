import type { CustomQuizQuestion } from '../types/quiz.types';

export function CustomMultipleChoice({ question, selected, checked, onSelect }: { question: CustomQuizQuestion; selected: CustomQuizQuestion['correctAnswer'] | null; checked: boolean; onSelect: (answer: CustomQuizQuestion['correctAnswer']) => void }) {
  return (
    <div className="quiz-answer-options custom-answer-options">
      {question.options.map((option) => (
        <button key={option.id} type="button" className={`quiz-answer-option${selected === option.id ? ' is-selected' : ''}${checked && option.id === question.correctAnswer ? ' is-correct' : ''}${checked && selected === option.id && option.id !== question.correctAnswer ? ' is-wrong' : ''}`} onClick={() => !checked && onSelect(option.id)} aria-pressed={selected === option.id} disabled={checked}>
          <span>{option.id}</span>{option.text}
        </button>
      ))}
    </div>
  );
}
