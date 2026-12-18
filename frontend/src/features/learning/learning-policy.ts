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
