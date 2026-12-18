'use client';

import { useState } from 'react';
import { orderCards, type StageWord } from '../stage-games';
import styles from '../stage-games.module.css';

type Card = { key: string; side: 'word' | 'meaning'; word: StageWord };
export function PairGame({ words, memory, onAnswer, onComplete }: {
  words: StageWord[]; memory: boolean; onAnswer: (id: string, correct: boolean) => unknown; onComplete: () => void;
}) {
  const [round, setRound] = useState(0);
  const [selected, setSelected] = useState<Card[]>([]);
  const [matched, setMatched] = useState<string[]>([]);
  const [feedback, setFeedback] = useState('');
  const group = words.slice(round * 5, round * 5 + 5);
  const cards = group.flatMap(word => [{ key: `word:${word.id}`, side: 'word' as const, word }, { key: `meaning:${word.id}`, side: 'meaning' as const, word }]);
  const ordered = memory ? orderCards(cards, round + 17) : [
    ...group.map(word => ({ key: `word:${word.id}`, side: 'word' as const, word })),
    ...orderCards(group, round + 41).map(word => ({ key: `meaning:${word.id}`, side: 'meaning' as const, word })),
  ];
  const complete = matched.length === cards.length;
  const wrong = selected.length === 2;
  function flip(card: Card) {
    if (wrong || matched.includes(card.key) || selected.some(item => item.key === card.key)) return;
    if (selected.length === 0) { setSelected([card]); setFeedback(''); return; }
    const first = selected[0];
    if (first.side === card.side) {
      setSelected([card]);
      setFeedback('Chọn một thẻ từ Nhật và một thẻ nghĩa.');
      return;
    }
    const japanese = first.side === 'word' ? first : card;
    const correct = first.word.meaning === card.word.meaning;
    onAnswer(japanese.word.id, correct);
    if (correct) {
      setMatched(previous => [...previous, first.key, card.key]);
      setSelected([]);
      setFeedback(`Đúng! ${japanese.word.word} — ${japanese.word.meaning}`);
    } else {
      setSelected([first, card]);
      setFeedback(`Chưa đúng. ${japanese.word.word} có nghĩa là ${japanese.word.meaning}.`);
    }
  }
  function nextGroup() {
    if ((round + 1) * 5 >= words.length) { onComplete(); return; }
    setRound(value => value + 1); setSelected([]); setMatched([]); setFeedback('');
  }
  return <div>
    <div className={styles.questionMeta}><span>{memory ? 'GHI NHỚ VỊ TRÍ CÁC THẺ' : 'CHỌN TỪ NHẬT RỒI CHỌN NGHĨA'}</span><span>Nhóm {round + 1}/{Math.ceil(words.length / 5)} · {matched.length / 2}/{group.length} cặp</span></div>
    <div className={memory ? styles.memoryGrid : styles.matchGrid} style={memory ? undefined : { gridTemplateRows: `repeat(${group.length}, auto)` }}>
      {ordered.map((card, index) => {
        const isMatched = matched.includes(card.key);
        const isSelected = selected.some(item => item.key === card.key);
        const visible = !memory || isMatched || isSelected;
        return <button key={card.key} disabled={isMatched || (wrong && !isSelected)} onClick={() => flip(card)}
          aria-label={visible ? `${card.side === 'word' ? 'Từ Nhật' : 'Nghĩa'}: ${card.side === 'word' ? card.word.word : card.word.meaning}${isMatched ? ', đã ghép' : ''}` : `Lật thẻ ${index + 1}, ${card.side === 'word' ? 'từ Nhật' : 'nghĩa'}`}
          aria-pressed={isSelected} className={`${styles.pairCard} ${isMatched ? styles.correct : ''} ${isSelected ? styles.selected : ''} ${!visible ? styles.cardBack : ''}`}
          lang={card.side === 'word' && visible ? 'ja' : undefined}>
          {visible ? <><strong>{card.side === 'word' ? card.word.word : card.word.meaning}</strong>{card.side === 'word' && <small>{card.word.reading}</small>}{isMatched && <span aria-hidden="true">✓</span>}</> : <><span className={styles.cardMark}>日</span><small>{card.side === 'word' ? 'TỪ NHẬT' : 'NGHĨA'}</small></>}
        </button>;
      })}
    </div>
    <div className={styles.feedback} aria-live="polite">{feedback && <p>{feedback}</p>}
      {wrong && <button className={styles.primary} onClick={() => { setSelected([]); setFeedback('Hãy thử một cặp khác.'); }}>Thử lại</button>}
      {complete && <button className={styles.primary} onClick={nextGroup}>{(round + 1) * 5 >= words.length ? 'Xong hoạt động →' : 'Nhóm tiếp theo →'}</button>}
    </div>
  </div>;
}
