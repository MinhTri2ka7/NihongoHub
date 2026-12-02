const DEFAULT_STAGE_SIZE = 10;
const DEFAULT_MASTERY_THRESHOLD = 80;
const DEFAULT_ADVANCE_COUNT = 10;

function readInteger(name: string, raw: string | undefined, fallback: number, minimum: number, maximum: number) {
  if (raw === undefined || raw.trim() === '') return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < minimum || value > maximum) {
    throw new Error(`${name} must be an integer between ${minimum} and ${maximum}`);
  }
  return value;
}

export const learningPolicy = {
  wordsPerStage: readInteger('NEXT_PUBLIC_LEARNING_WORDS_PER_STAGE', process.env.NEXT_PUBLIC_LEARNING_WORDS_PER_STAGE, DEFAULT_STAGE_SIZE, 1, 100),
  masteryThreshold: readInteger('NEXT_PUBLIC_LEARNING_MASTERY_THRESHOLD', process.env.NEXT_PUBLIC_LEARNING_MASTERY_THRESHOLD, DEFAULT_MASTERY_THRESHOLD, 1, 100),
  masteredWordsToAdvance: readInteger('NEXT_PUBLIC_LEARNING_MASTERED_WORDS_TO_ADVANCE', process.env.NEXT_PUBLIC_LEARNING_MASTERED_WORDS_TO_ADVANCE, DEFAULT_ADVANCE_COUNT, 1, 100),
  initialQuestionsPerWord: 2,
};

export type LearningStatus = 'LEARNING' | 'MASTERED';
export type WordLearningState = { score: number; status: LearningStatus; consecutiveWrong: number };

export function applyAnswer(previous: WordLearningState, correct: boolean): WordLearningState {
  const score = Math.max(0, Math.min(100, previous.score + (correct ? 15 : previous.consecutiveWrong === 0 ? -20 : -25)));
  return {
    score,
    status: score >= learningPolicy.masteryThreshold ? 'MASTERED' : 'LEARNING',
    consecutiveWrong: correct ? 0 : previous.consecutiveWrong + 1,
  };
}

export function makeMultipleChoiceOptions(meanings: string[], answer: string, seed: number) {
  const distractors = [...new Set(meanings.filter((meaning) => meaning !== answer))];
  const rotated = distractors.length ? distractors.slice(seed % distractors.length).concat(distractors.slice(0, seed % distractors.length)) : [];
  const options = [answer, ...rotated.slice(0, 3)];
  if (options.length > 1) {
    const shift = (seed % options.length) + 1;
    return options.map((_, index) => options[(index + shift) % options.length]);
  }
  return options;
}
