import { applyWordAnswer, makeChoiceOptions } from '../learning/word-mastery.ts';
import type { WordLearningState } from '../learning/word-mastery.ts';
import { learningPolicy } from '../learning/learning-policy.ts';
export { learningPolicy } from '../learning/learning-policy.ts';

export type { LearningStatus, WordLearningState } from '../learning/word-mastery.ts';

export function applyAnswer(previous: WordLearningState, correct: boolean): WordLearningState {
  return applyWordAnswer(previous, correct, learningPolicy.masteryThreshold);
}
export const makeMultipleChoiceOptions = makeChoiceOptions;
