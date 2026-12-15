import { BadRequestException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QuizService } from '../../../../src/module/quiz/quiz.service.js';

describe('QuizService', () => {
  const repository = {
    findAccessibleCustomQuizzes: vi.fn(),
    findAccessibleCustomQuiz: vi.fn(),
    findCustomQuizQuestions: vi.fn(),
  };
  let service: QuizService;

  beforeEach(() => {
    vi.resetAllMocks();
    service = new QuizService(repository as never);
  });

  it('applies the authenticated owner and bounded keyset page, returning a cursor', async () => {
    const rows = Array.from({ length: 31 }, (_, index) => ({
      id: `00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
      title: `Quiz ${index + 1}`,
      createdAt: `2026-01-01T00:00:${String(index).padStart(2, '0')}.123456Z`,
    }));
    repository.findAccessibleCustomQuizzes.mockResolvedValue(rows);

    const result = await service.listAccessibleCustomQuizzes(
      'jwt-owner',
      undefined,
      '  N5  ',
    );

    expect(repository.findAccessibleCustomQuizzes).toHaveBeenCalledWith(
      'jwt-owner',
      null,
      31,
      'N5',
    );
    expect(result.items).toHaveLength(30);
    expect(result.items[0]).not.toHaveProperty('createdAt');
    expect(result).toMatchObject({ limit: 30, hasMore: true });
    const cursor = JSON.parse(
      Buffer.from(result.nextCursor!, 'base64url').toString(),
    );
    expect(cursor).toMatchObject({
      kind: 'quizzes',
      id: rows[29].id,
      scope: JSON.stringify({ search: 'N5' }),
    });
  });

  it('rejects a cursor reused with a different search before querying', async () => {
    repository.findAccessibleCustomQuizzes.mockResolvedValue(
      Array.from({ length: 31 }, (_, index) => ({
        id: `00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
        createdAt: `2026-01-01T00:00:${String(index).padStart(2, '0')}.123456Z`,
      })),
    );
    const page = await service.listAccessibleCustomQuizzes(
      'owner',
      undefined,
      'one',
    );

    await expect(
      service.listAccessibleCustomQuizzes('owner', page.nextCursor!, 'two'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(repository.findAccessibleCustomQuizzes).toHaveBeenCalledOnce();
  });

  it('rejects malformed IDs and conceals inaccessible quizzes', async () => {
    await expect(
      service.getAccessibleCustomQuizQuestions('not-a-uuid', 'owner'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(repository.findAccessibleCustomQuiz).not.toHaveBeenCalled();

    repository.findAccessibleCustomQuiz.mockResolvedValue([]);
    await expect(
      service.getAccessibleCustomQuizQuestions(
        '00000000-0000-4000-8000-000000000001',
        'jwt-owner',
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(repository.findAccessibleCustomQuiz).toHaveBeenCalledWith(
      '00000000-0000-4000-8000-000000000001',
      'jwt-owner',
    );
    expect(repository.findCustomQuizQuestions).not.toHaveBeenCalled();
  });

  it('returns choices and answer labels in stable order for frontend grading', async () => {
    repository.findAccessibleCustomQuiz.mockResolvedValue([{ id: 'quiz-id' }]);
    repository.findCustomQuizQuestions.mockResolvedValue([
      {
        id: 'question-id',
        prompt: '猫 means?',
        optionA: 'dog',
        optionB: 'cat',
        optionC: 'bird',
        optionD: 'fish',
        correctAnswer: 'B',
        explanation: 'ねこ',
      },
    ]);

    await expect(
      service.getAccessibleCustomQuizQuestions(
        '00000000-0000-4000-8000-000000000001',
        'jwt-owner',
      ),
    ).resolves.toEqual({
      quizId: '00000000-0000-4000-8000-000000000001',
      items: [
        {
          id: 'question-id',
          prompt: '猫 means?',
          options: [
            { id: 'A', text: 'dog' },
            { id: 'B', text: 'cat' },
            { id: 'C', text: 'bird' },
            { id: 'D', text: 'fish' },
          ],
          correctAnswer: 'B',
          explanation: 'ねこ',
        },
      ],
    });
  });
});
