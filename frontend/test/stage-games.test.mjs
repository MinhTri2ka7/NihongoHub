import test from 'node:test';
import assert from 'node:assert/strict';
import { initialWordState, applyWordAnswer, makeChoiceOptions, retryCount, spaceRetries } from '../src/features/learning/word-mastery.ts';
import { activities, buildReviewQueue, updateReviewDebt, createStageWordsService, stageWordsSchema, orderCards, createGameChoices } from '../src/features/vocabulary-games/stage-games.ts';
import { applyAnswer } from '../src/features/quiz/learning-policy.ts';
import { vocabularyPracticeStageSchema } from '../src/features/vocabulary/schemas/vocabulary.schema.ts';

const stageId = '00000000-0000-4000-8000-000000000001';
const words = Array.from({ length: 42 }, (_, index) => ({ id: `00000000-0000-4000-8001-${String(index).padStart(12, '0')}`, word: `語${index}`, reading: `ご${index}`, meaning: `Từ ${index}`, example: null }));

test('shared mastery scores match Quiz and clamp to 0..100', () => {
  let state = initialWordState();
  for (const correct of [true, false, false, true, true, true, true, true, true]) {
    assert.deepEqual(applyWordAnswer(state, correct, 80), applyAnswer(state, correct));
    state = applyWordAnswer(state, correct, 80);
  }
  assert.equal(applyWordAnswer({ ...initialWordState(), score: 95 }, true).score, 100);
  assert.equal(applyWordAnswer({ ...initialWordState(), score: 5 }, false).score, 0);
  assert.equal(applyWordAnswer({ ...initialWordState(), score: 65 }, true).status, 'MASTERED');
  assert.equal(applyWordAnswer(initialWordState(), false).score, 30);
  assert.equal(applyWordAnswer(applyWordAnswer(initialWordState(), false), false).score, 5);
});

test('wrong answers require two or three reviews and correct answers repay debt', () => {
  const initial = initialWordState();
  assert.equal(retryCount(initial), 2);
  assert.equal(retryCount(applyWordAnswer(initial, false)), 3);
  assert.equal(updateReviewDebt(initial, 0, false), 2);
  assert.equal(updateReviewDebt(applyWordAnswer(initial, false), 1, false), 3);
  assert.equal(updateReviewDebt(initial, 2, true), 1);
  assert.deepEqual(spaceRetries('a', 2, ['a', 'b']), ['b', 'a', 'b', 'a']);
  assert.deepEqual(spaceRetries('a', 2, ['a']), ['a', 'a']);
});

test('review queue covers every weak word including words after the tenth and separates repeats', () => {
  const queue = buildReviewQueue(words, {}, {});
  assert.equal(queue.length, 84);
  for (const word of words) assert.equal(queue.filter(id => id === word.id).length, 2);
  const progress = Object.fromEntries(words.map(word => [word.id, { score: 100, status: 'MASTERED', consecutiveWrong: 0 }]));
  assert.deepEqual(buildReviewQueue(words, progress, {}), []);
  const due = buildReviewQueue(words, progress, { [words[41].id]: 3 });
  assert.equal(due.filter(id => id === words[41].id).length, 3);
  assert.ok(due.every((id, index) => index === 0 || due[index - 1] !== id));
});

test('choice options are unique, include the answer and support small/duplicate sets', () => {
  for (let seed = 0; seed < 8; seed++) {
    const options = makeChoiceOptions(['a', 'a', 'b', 'c', 'd', 'e'], 'a', seed);
    assert.equal(options.length, 4); assert.equal(new Set(options).size, 4); assert.ok(options.includes('a'));
  }
  assert.deepEqual(makeChoiceOptions(['a', 'a'], 'a', 4), ['a']);
});

test('stage response and topic cards accept 42 words without truncation', async () => {
  const response = { stageId, title: 'Stage', wordCount: 42, items: words };
  let call;
  const service = createStageWordsService({ get: async (...args) => { call = args; return { data: response }; } });
  const signal = new AbortController().signal;
  assert.deepEqual(await service.getWords('chao hoi', stageId, signal), response);
  assert.equal(call[0], `/vocabulary/topics/chao%20hoi/stages/${stageId}/words`);
  assert.equal(call[1].signal, signal);
  assert.equal(vocabularyPracticeStageSchema.safeParse({ id: stageId, title: 'Stage', description: null, level: 'N5', stageNumber: 1, wordCount: 42, masteredWords: 41, status: 'active' }).success, true);
});

test('stage client rejects mismatched, duplicate or inconsistent responses', async () => {
  const response = { stageId, title: 'Stage', wordCount: 42, items: words };
  assert.equal(stageWordsSchema.safeParse({ ...response, wordCount: 10 }).success, false);
  assert.equal(stageWordsSchema.safeParse({ ...response, items: [words[0], words[0]], wordCount: 2 }).success, false);
  const service = createStageWordsService({ get: async () => ({ data: response }) });
  await assert.rejects(service.getWords('topic', words[0].id));
  assert.equal(stageWordsSchema.safeParse({ ...response, wordCount: 0, items: [] }).success, true);
});

test('five activities and card shuffling preserve all vocabulary', () => {
  assert.deepEqual(activities.map(item => item.id), ['meaning', 'listening', 'matching', 'drag', 'memory']);
  const shuffled = orderCards(words);
  assert.equal(shuffled.length, 42); assert.deepEqual(new Set(shuffled), new Set(words));
  assert.deepEqual(words[0], shuffled.find(item => item.id === words[0].id));
});

test('listening excludes all homophone meanings including normalized kana and duplicate meanings', () => {
  const fixture = [
    { ...words[0], word: '橋', reading: 'はし', meaning: 'cầu' },
    { ...words[1], word: '箸', reading: ' ハシ ', meaning: 'đũa' },
    { ...words[2], word: '端', reading: 'ﾊｼ', meaning: 'mép' },
    { ...words[3], word: '別', reading: 'べつ', meaning: 'đũa' },
    { ...words[4], word: '猫', reading: 'ねこ', meaning: 'mèo' },
  ];
  const choices = createGameChoices(fixture, fixture[0], 'listening', () => 0.5);
  assert.deepEqual(new Set(choices), new Set(['cầu', 'mèo']));
  assert.equal(createGameChoices(fixture, fixture[0], 'meaning', () => 0.5).length, 4);
  assert.equal(createGameChoices(fixture, fixture[0], 'drag', () => 0.5).length, 4);
});

test('homophone-only listening keeps the correct answer without inventing distractors', () => {
  const fixture = [{ ...words[0], reading: 'はし', meaning: 'cầu' }, { ...words[1], reading: 'はし', meaning: 'đũa' }];
  assert.deepEqual(createGameChoices(fixture, fixture[0], 'listening'), ['cầu']);
  assert.deepEqual(createGameChoices([], undefined, 'meaning'), []);
});

test('game answer can occupy every position and choices do not mutate stage data', () => {
  const fixture = words.slice(0, 4);
  const before = structuredClone(fixture);
  const positions = [0, 0.3, 0.4, 0.99].map(value => {
    const choices = createGameChoices(fixture, fixture[0], 'meaning', () => value);
    assert.equal(choices.length, 4);
    assert.equal(new Set(choices).size, 4);
    return choices.indexOf(fixture[0].meaning);
  });
  assert.deepEqual(new Set(positions), new Set([0, 1, 2, 3]));
  assert.deepEqual(fixture, before);
});
