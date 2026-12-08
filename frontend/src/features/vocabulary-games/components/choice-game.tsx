'use client';

import { useRef, useState } from 'react';
import { initialWordState, retryCount, spaceRetries, type WordLearningState } from '../../learning/word-mastery';
import { useJapaneseSpeech } from '../hooks/use-japanese-speech';
import { createGameChoices, type StageWord } from '../stage-games';
import styles from '../stage-games.module.css';

type Props = {
  words: StageWord[];
  mode: 'meaning' | 'listening' | 'drag';
  initialQueue?: string[];
  onAnswer: (id: string, correct: boolean) => { previous: WordLearningState; next: WordLearningState };
  onComplete: (skip?: boolean) => void;
};

export function ChoiceGame({ words, mode, initialQueue, onAnswer, onComplete }: Props) {
  const [queue, setQueue] = useState(() => initialQueue ?? words.map(word => word.id));
  const [options, setOptions] = useState(() => createGameChoices(words, initialQueue ? words.find(word => word.id === initialQueue[0]) : words[0], mode));
  const [answered, setAnswered] = useState(0);
  const [feedback, setFeedback] = useState<{ choice: string; correct: boolean; repeats: number; score: number } | null>(null);
  const locked = useRef(false);
  const speech = useJapaneseSpeech();
  const word = words.find(item => item.id === queue[0]);
  if (!word) return <button className={styles.primary} onClick={() => onComplete()}>Xong hoạt động</button>;
  function select(choice: string) {
    if (locked.current || !word) return;
    locked.current = true;
    const correct = choice === word.meaning;
    const result = onAnswer(word.id, correct);
    setFeedback({ choice, correct, score: result.next.score, repeats: correct ? 0 : retryCount(result.previous ?? initialWordState()) });
  }
  function next() {
    if (!feedback || !word) return;
    speech.stop();
    const remaining = queue.slice(1);
    if (!feedback.correct) remaining.push(...spaceRetries(word.id, feedback.repeats, words.map(item => item.id)));
    setAnswered(value => value + 1);
    setFeedback(null);
    locked.current = false;
    if (remaining.length === 0) onComplete();
    else {
      setQueue(remaining);
      setOptions(createGameChoices(words, words.find(item => item.id === remaining[0]), mode));
    }
  }
  function skipListening() {
    speech.stop();
    onComplete(true);
  }
  if (mode === 'listening' && !speech.available) return <div className={styles.unavailable} role="status">
    <span className={styles.bigIcon}>♪</span><h3>Chưa có giọng đọc tiếng Nhật</h3>
    <p>Bật giọng tiếng Nhật trên thiết bị hoặc bỏ qua bài nghe.</p>
    <button className={styles.primary} onClick={skipListening}>Bỏ qua bài nghe</button>
  </div>;
  return <div>
    <div className={styles.questionMeta}><span>Đã trả lời {answered} · Còn {queue.length} lượt</span></div>
    <div className={styles.prompt}>
      {mode === 'listening' ? <>
        <button className={styles.speaker} aria-label="Phát cách đọc tiếng Nhật" onClick={() => speech.play(word.reading)}>{speech.speaking ? '♪ Đang phát…' : '♪ Nghe cách đọc'}</button>
        {speech.error && <p role="alert">{speech.error} <button onClick={skipListening}>Bỏ qua bài nghe</button></p>}
        {feedback && <strong lang="ja">{word.word} · {word.reading}</strong>}
      </> : <>
        {mode === 'drag' && <span className={styles.promptLabel}>Kéo từ vào nghĩa đúng</span>}
        <div className={mode === 'drag' ? styles.draggable : styles.japanese} lang="ja" draggable={mode === 'drag' && !feedback} onDragStart={event => { event.dataTransfer.setData('text/plain', word.id); event.dataTransfer.effectAllowed = 'move'; }}>
          <strong>{word.word}</strong><span>{word.reading}</span>
        </div>
        {mode === 'drag' && <p>Hoặc chọn một ô nghĩa.</p>}
      </>}
    </div>
    {options.length === 1 && <p className={styles.note}>Chưa đủ nghĩa phân biệt để tạo thêm đáp án nhiễu cho câu này.</p>}
    <div className={styles.options}>
      {options.map((option, index) => <button key={option} disabled={!!feedback}
        className={`${styles.option} ${feedback && option === word.meaning ? styles.correct : ''} ${feedback && option === feedback.choice && !feedback.correct ? styles.incorrect : ''}`}
        onClick={() => select(option)} onDragOver={event => { if (mode === 'drag') event.preventDefault(); }}
        onDrop={event => { event.preventDefault(); if (mode === 'drag' && event.dataTransfer.getData('text/plain') === word.id) select(option); }}>
        <span className={styles.optionLetter}>{String.fromCharCode(65 + index)}</span><span>{option}</span>
      </button>)}
    </div>
    <div className={feedback ? styles.feedback : undefined} aria-live="polite">
      {feedback ? <><div><strong>{feedback.correct ? 'Chính xác!' : `Đáp án đúng: ${word.meaning}`}</strong><p>{feedback.correct ? `Điểm từ: ${feedback.score}/100` : `Điểm từ: ${feedback.score}/100 · Sẽ ôn lại ${feedback.repeats} lượt.`}</p>{word.example && <p lang="ja">{word.example}</p>}</div><button className={styles.primary} onClick={next}>Tiếp tục →</button></> : null}
    </div>
  </div>;
}
