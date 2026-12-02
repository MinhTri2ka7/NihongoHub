import assert from 'node:assert/strict';
import test from 'node:test';
import { createVocabularyService } from '../src/features/vocabulary/services/vocabulary.service.ts';
import { vocabularyTopicListSchema } from '../src/features/vocabulary/schemas/vocabulary.schema.ts';

const topic = {
  id: '760c20b6-42ab-46d9-85b1-f3dcae09fb87',
  slug: 'greetings',
  name: 'Chào hỏi',
  description: null,
  levels: ['N5'],
  practiceStageCount: 1,
  wordCount: 0,
  masteredWords: 0,
  isEnrolled: false,
  currentStage: null,
};

test('vocabulary service requests cursor-paged topics with abort signal and validates response', async () => {
  const controller = new AbortController();
  const calls = [];
  const client = {
    get: async (...args) => {
      calls.push(args);
      return { data: { items: [topic], limit: 20, hasMore: true, nextCursor: 'next-page' } };
    },
  };
  const service = createVocabularyService(client);

  assert.deepEqual(await service.listTopics(controller.signal), {
    items: [topic], limit: 20, hasMore: true, nextCursor: 'next-page',
  });
  assert.equal(calls[0][0], '/vocabulary/topics');
  assert.equal(calls[0][1].signal, controller.signal);
  await service.listTopics(controller.signal, 'next-page');
  assert.deepEqual(calls[1][1].params, { cursor: 'next-page' });
});

test('vocabulary service encodes topic slug and rejects invalid API data', async () => {
  const calls = [];
  const client = {
    get: async (...args) => {
      calls.push(args);
      return { data: { items: [{ ...topic, wordCount: -1 }], limit: 20, hasMore: false, nextCursor: null } };
    },
  };
  const service = createVocabularyService(client);

  await assert.rejects(service.getTopic('hello world'));
  assert.equal(calls[0][0], '/vocabulary/topics/hello%20world');
  assert.equal(vocabularyTopicListSchema.safeParse({ items: [{ ...topic, levels: ['N0'] }], limit: 20, hasMore: false, nextCursor: null }).success, false);
});
