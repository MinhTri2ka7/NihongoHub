import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { describe, it, expect, vi } from 'vitest';
import { AdminQuizService } from '../../../../../src/module/quiz/admin/admin-quiz.service.js';
const question = {
  questionText: '日本語',
  optionA: 'Một',
  optionB: 'Hai',
  optionC: 'Ba',
  optionD: 'Bốn',
  correctAnswer: 'A',
  explanation: '',
};
const base = {
  title: 'Quiz',
  description: '',
  category: '',
  quizType: 'custom',
  status: 'draft',
  questions: [],
  wordIds: [],
};
describe('Admin quiz authoring service', () => {
  it('allows an empty draft but rejects publishing it before a write', async () => {
    const repository = {
      save: vi.fn().mockResolvedValue({ value: { id: 'quiz' } }),
    };
    const service = new AdminQuizService(repository as never);
    await expect(service.save(undefined, base)).resolves.toEqual({
      id: 'quiz',
    });
    repository.save.mockClear();
    expect(() =>
      service.save(undefined, { ...base, status: 'published' }),
    ).toThrow(BadRequestException);
    expect(repository.save).not.toHaveBeenCalled();
  });
  it('rejects mixed question and vocabulary payloads', () => {
    const service = new AdminQuizService({ save: vi.fn() } as never);
    expect(() =>
      service.save(undefined, {
        ...base,
        questions: [question],
        wordIds: ['word'],
      }),
    ).toThrow(BadRequestException);
    expect(() =>
      service.save(undefined, {
        ...base,
        quizType: 'vocabulary',
        questions: [question],
      }),
    ).toThrow(BadRequestException);
  });
  it('rejects duplicate choices after whitespace and Unicode normalization', () => {
    const service = new AdminQuizService({ save: vi.fn() } as never);
    expect(() =>
      service.save(undefined, {
        ...base,
        questions: [{ ...question, optionB: ' Một ' }],
      }),
    ).toThrow(BadRequestException);
  });
  it('requires a version for updates and maps missing/private and stale results', async () => {
    const repository = {
      save: vi
        .fn()
        .mockResolvedValueOnce({ error: 'missing' })
        .mockResolvedValueOnce({ error: 'conflict' }),
    };
    const service = new AdminQuizService(repository as never);
    expect(() => service.save('id', base)).toThrow(BadRequestException);
    await expect(
      service.save('id', {
        ...base,
        expectedUpdatedAt: new Date().toISOString(),
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      service.save('id', {
        ...base,
        expectedUpdatedAt: new Date().toISOString(),
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });
  it('does not disguise unexpected persistence failures as success', async () => {
    const service = new AdminQuizService({
      save: vi.fn().mockRejectedValue(new Error('offline')),
    } as never);
    await expect(service.save(undefined, base)).rejects.toThrow('offline');
  });
});
