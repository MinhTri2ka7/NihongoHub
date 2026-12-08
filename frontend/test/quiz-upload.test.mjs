import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import axios from 'axios';
import { createQuizUploadService } from '../src/features/quiz/services/quiz-upload.service.ts';
import { validateQuizUpload, quizUploadErrorMessage, QUIZ_CSV_SAMPLE, MAX_QUIZ_CSV_BYTES } from '../src/features/quiz/schemas/quiz-upload.schema.ts';

const quizId = '00000000-0000-4000-8000-000000000001';
const file = new File([QUIZ_CSV_SAMPLE], 'words.csv', { type: 'text/csv' });
const created = { id: quizId, title: 'Từ của tôi', status: 'draft', visibility: 'private' };
const apiError = (status, message) => new axios.AxiosError('Request failed', undefined, undefined, undefined, { status, data: { message }, headers: {}, statusText: 'Error', config: {} });

test('validates title, file presence, CSV extension and file size before creating a quiz', () => {
  assert.equal(validateQuizUpload(' Từ của tôi ', file), null);
  assert.equal(validateQuizUpload('quiz', { name: 'WORDS.CSV', size: MAX_QUIZ_CSV_BYTES }), null);
  for (const [title, candidate] of [
    ['   ', file], ['a'.repeat(201), file], ['quiz', null],
    ['quiz', { name: 'words.xlsx', size: 20 }], ['quiz', { name: 'empty.csv', size: 0 }],
    ['quiz', { name: 'large.csv', size: MAX_QUIZ_CSV_BYTES + 1 }],
  ]) assert.equal(typeof validateQuizUpload(title, candidate), 'string');
});

test('creates private quiz with only a trimmed title and forwards cancellation', async () => {
  const calls = [];
  const service = createQuizUploadService({ post: async (...args) => { calls.push(args); return { data: created }; } });
  const signal = new AbortController().signal;
  assert.deepEqual(await service.createQuiz(' Từ của tôi ', signal), created);
  assert.deepEqual(calls, [['/vocabulary/quizzes', { title: 'Từ của tôi' }, { signal }]]);
});

test('uploads original File as multipart without manually setting Content-Type or owner', async () => {
  const calls = [];
  const service = createQuizUploadService({ post: async (...args) => { calls.push(args); return { data: { quizId, importedCount: 2 } }; } });
  const signal = new AbortController().signal;
  assert.deepEqual(await service.importWords(quizId, file, signal), { quizId, importedCount: 2 });
  const [url, form, config] = calls[0];
  assert.equal(url, `/vocabulary/quizzes/${quizId}/import`);
  assert.ok(form instanceof FormData);
  assert.deepEqual([...form.keys()], ['file']);
  assert.equal(await form.get('file').text(), QUIZ_CSV_SAMPLE);
  assert.equal(form.get('file').name, 'words.csv');
  assert.deepEqual(config, { signal });
});

test('preserves Axios errors and never automatically retries failed writes', async () => {
  let calls = 0;
  const error = apiError(400, 'CSV record 3: expected 5 fields');
  const service = createQuizUploadService({ post: async () => { calls++; throw error; } });
  await assert.rejects(service.importWords(quizId, file), (received) => received === error);
  assert.equal(calls, 1);
});

test('rejects malformed, unrelated or unsafe API response data', async () => {
  const service = createQuizUploadService({ post: async () => ({ data: { ...created, visibility: 'public' } }) });
  await assert.rejects(service.createQuiz('title'));
  for (const result of [{ quizId, importedCount: 0 }, { quizId, importedCount: 501 }, { quizId: '00000000-0000-4000-8000-000000000002', importedCount: 1 }]) {
    await assert.rejects(createQuizUploadService({ post: async () => ({ data: result }) }).importWords(quizId, file));
  }
});

test('shows translated safe CSV errors and never echoes arbitrary server details', () => {
  assert.match(quizUploadErrorMessage(apiError(400, 'CSV record 3: expected 5 fields'), 'uploading'), /Bản ghi CSV 3.*5 cột/);
  assert.match(quizUploadErrorMessage(apiError(400, 'Maximum 5000 words per quiz'), 'uploading'), /5000/);
  for (const status of [400, 500]) assert.ok(!quizUploadErrorMessage(apiError(status, 'SQL private-password'), 'uploading').includes('private-password'));
  assert.match(quizUploadErrorMessage(apiError(401), 'uploading'), /đăng nhập/);
  assert.match(quizUploadErrorMessage(apiError(404), 'uploading'), /quyền/);
  assert.match(quizUploadErrorMessage(apiError(413), 'uploading'), /1 MB/);
  assert.match(quizUploadErrorMessage(new Error('network'), 'uploading'), /kiểm tra.*trùng/);
});

test('downloadable CSV matches the on-screen example and backend header exactly', async () => {
  const template = await readFile(new URL('../public/templates/vocabulary.csv', import.meta.url), 'utf8');
  assert.equal(template.replace(/^\uFEFF/, ''), QUIZ_CSV_SAMPLE);
  const [header, ...rows] = QUIZ_CSV_SAMPLE.trimEnd().split('\n');
  assert.equal(header, 'word,reading,meaning,example,level');
  assert.equal(rows.length, 2);
  assert.ok(rows.every((row) => row.split(',').length === 5));
});
