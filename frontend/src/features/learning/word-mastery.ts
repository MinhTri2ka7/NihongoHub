export type LearningStatus = 'LEARNING' | 'MASTERED';
export type WordLearningState = { score: number; status: LearningStatus; consecutiveWrong: number };
export const initialWordState = (): WordLearningState => ({ score: 50, status: 'LEARNING', consecutiveWrong: 0 });

export function applyWordAnswer(previous: WordLearningState, correct: boolean, threshold = 80): WordLearningState {
  const score = Math.max(0, Math.min(100, previous.score + (correct ? 15 : previous.consecutiveWrong === 0 ? -20 : -25)));
  return { score, status: score >= threshold ? 'MASTERED' : 'LEARNING', consecutiveWrong: correct ? 0 : previous.consecutiveWrong + 1 };
}
export function retryCount(previous: WordLearningState) { return previous.consecutiveWrong === 0 ? 2 : 3; }

export function makeChoiceOptions(meanings: string[], answer: string, seed: number) {
  const distractors = [...new Set(meanings.filter((meaning) => meaning !== answer))];
  const rotated = distractors.length ? distractors.slice(seed % distractors.length).concat(distractors.slice(0, seed % distractors.length)) : [];
  const options = [answer, ...rotated.slice(0, 3)];
  if (options.length > 1) {
    const shift = (seed % options.length) + 1;
    return options.map((_, index) => options[(index + shift) % options.length]);
  }
  return options;
}
export function spaceRetries(id: string, count: number, alternatives: string[]): string[] {
  const separator = alternatives.find((candidate) => candidate !== id);
  return Array.from({ length: count }, () => separator ? [separator, id] : [id]).flat();
}
