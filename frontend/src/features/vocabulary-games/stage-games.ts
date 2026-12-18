import { z } from 'zod';
import type { AxiosInstance } from 'axios';
import { initialWordState, retryCount, type WordLearningState } from '../learning/word-mastery.ts';

export const activities = [
  { id: 'meaning', title: 'Chọn nghĩa', icon: 'あ', description: 'Nhìn từ Nhật, chọn nghĩa tiếng Việt.' },
  { id: 'listening', title: 'Nghe & chọn', icon: '♪', description: 'Lắng nghe cách đọc và chọn nghĩa đúng.' },
  { id: 'matching', title: 'Ghép nối', icon: '↔', description: 'Nối từ tiếng Nhật với nghĩa tương ứng.' },
  { id: 'drag', title: 'Kéo vào nghĩa', icon: '↗', description: 'Kéo thẻ từ vào ô nghĩa, hoặc nhấn ô để chọn.' },
  { id: 'memory', title: 'Tìm cặp trí nhớ', icon: '▦', description: 'Lật thẻ và tìm cặp từ — nghĩa.' },
] as const;
export type ActivityId = typeof activities[number]['id'];
export const stageWordSchema = z.object({
  id: z.string().uuid(), word: z.string().min(1), reading: z.string().min(1),
  meaning: z.string().min(1), example: z.string().nullable(),
});
export const stageWordsSchema = z.object({
  stageId: z.string().uuid(), title: z.string().min(1),
  wordCount: z.number().int().nonnegative(), items: z.array(stageWordSchema),
}).superRefine((stage, context) => {
  if (stage.wordCount !== stage.items.length || new Set(stage.items.map(word => word.id)).size !== stage.items.length) {
    context.addIssue({ code: 'custom', message: 'Inconsistent stage words', path: ['items'] });
  }
});
export type StageWord = z.infer<typeof stageWordSchema>;
export type StageWords = z.infer<typeof stageWordsSchema>;

function normalizeReading(reading: string) {
  return reading.normalize('NFKC').replace(/\s/g, '').replace(/[ァ-ヶ]/g, character => String.fromCharCode(character.charCodeAt(0) - 0x60));
}

function shuffleMeanings(meanings: string[], random: () => number) {
  const result = [...meanings];
  for (let index = result.length - 1; index > 0; index--) {
    const target = Math.floor(random() * (index + 1));
    [result[index], result[target]] = [result[target], result[index]];
  }
  return result;
}

export function createGameChoices(words: StageWord[], word: StageWord | undefined, mode: 'meaning' | 'listening' | 'drag', random: () => number = Math.random) {
  if (!word) return [];
  const reading = normalizeReading(word.reading);
  const homophoneMeanings = new Set(mode === 'listening'
    ? words.filter(item => normalizeReading(item.reading) === reading && item.meaning !== word.meaning).map(item => item.meaning)
    : []);
  const distractors = [...new Set(words.map(item => item.meaning))].filter(meaning => meaning !== word.meaning && !homophoneMeanings.has(meaning));
  return shuffleMeanings([word.meaning, ...shuffleMeanings(distractors, random).slice(0, 3)], random);
}

export function createStageWordsService(client: AxiosInstance) {
  return { async getWords(slug: string, stageId: string, signal?: AbortSignal) {
    const { data } = await client.get(`/vocabulary/topics/${encodeURIComponent(slug)}/stages/${encodeURIComponent(stageId)}/words`, { signal });
    const stage = stageWordsSchema.parse(data);
    if (stage.stageId !== stageId) throw new Error('Stage response mismatch');
    return stage;
  } };
}

export function buildReviewQueue(words: StageWord[], progress: Record<string, WordLearningState>, debts: Record<string, number>) {
  const rounds = words.map(word => ({ id: word.id, count: Math.max(debts[word.id] ?? 0, (progress[word.id] ?? initialWordState()).status === 'MASTERED' ? 0 : 2) }));
  const queue: string[] = [];
  for (let round = 0; round < Math.max(0, ...rounds.map(item => item.count)); round++) {
    for (const item of rounds) if (round < item.count) {
      if (queue.at(-1) === item.id) {
        const separator = words.find(word => word.id !== item.id);
        if (separator) queue.push(separator.id);
      }
      queue.push(item.id);
    }
  }
  return queue;
}

export function updateReviewDebt(previous: WordLearningState, debt: number, correct: boolean) {
  return correct ? Math.max(0, debt - 1) : Math.max(debt, retryCount(previous));
}

export function orderCards<T>(cards: T[], seed = 17): T[] {
  const result = [...cards];
  let value = seed;
  for (let index = result.length - 1; index > 0; index--) {
    value = (value * 1664525 + 1013904223) >>> 0;
    const target = value % (index + 1);
    [result[index], result[target]] = [result[target], result[index]];
  }
  return result;
}
