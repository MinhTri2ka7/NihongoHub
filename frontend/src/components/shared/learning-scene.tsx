import { Mascot } from './mascot';
import { LearningIcon } from '../ui/learning-icon';

export function LearningScene({ compact = false, preload = false }: { compact?: boolean; preload?: boolean }) {
  return (
    <div className={`learning-scene${compact ? ' is-compact' : ''}`} aria-hidden="true">
      <svg className="learning-scene-landscape" viewBox="0 0 420 320" fill="none">
        <circle cx="210" cy="158" r="133" fill="#BEEFFF" />
        <path d="M30 125c-3-16 17-26 29-15 6-27 42-26 48-1 24-7 35 23 14 27H42c-7 0-12-4-12-11ZM298 74c0-13 16-19 25-11 5-22 34-20 38 0 19-6 29 18 12 22h-65c-6 0-10-5-10-11Z" fill="white" />
        <ellipse cx="210" cy="284" rx="135" ry="20" fill="#86D7F3" />
        <ellipse cx="210" cy="277" rx="134" ry="17" fill="#DAF6FF" />
        <path d="m74 220 5-10 5 10 11 2-8 8 2 11-10-5-10 5 2-11-8-8ZM342 157l4-8 4 8 9 1-6 7 1 9-8-4-8 4 2-9-7-7Z" fill="#FFCD62" />
      </svg>
      <span className="scene-tile scene-tile-kana">あ</span>
      <span className="scene-tile scene-tile-sound"><LearningIcon name="listening" /></span>
      <Mascot size={320} preload={preload} />
    </div>
  );
}
