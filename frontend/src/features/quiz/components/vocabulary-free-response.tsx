export function VocabularyFreeResponse({ value, checked, isCorrect, onChange }: { value: string; checked: boolean; isCorrect: boolean; onChange: (value: string) => void }) {
  return (
    <div className="quiz-answer-panel">
      <label className="quiz-prompt-label" htmlFor="vocabulary-answer">Nhập nghĩa tiếng Việt</label>
      <input id="vocabulary-answer" className="quiz-free-response" value={value} onChange={(event) => onChange(event.target.value)} disabled={checked} placeholder="Viết câu trả lời của bạn..." autoComplete="off" />
      {checked && <p className={`quiz-feedback ${isCorrect ? 'is-correct' : 'is-wrong'}`}>{isCorrect ? 'Chính xác!' : 'Chưa chính xác. Xem đáp án bên dưới.'}</p>}
    </div>
  );
}
