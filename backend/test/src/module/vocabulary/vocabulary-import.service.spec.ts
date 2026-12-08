import { BadRequestException, NotFoundException } from '@nestjs/common';
import { VocabularyService } from '../../../../src/module/vocabulary/vocabulary.service.js';

describe('Vocabulary import service', () => {
  it('forwards authenticated owner and only the permitted create fields', async () => {
    const repository = {
      createOwnedQuiz: vi.fn().mockResolvedValue({ id: 'quiz' }),
    };
    const service = new VocabularyService(repository as never);
    await expect(
      service.createQuiz('owner', { title: ' Test ', description: ' desc ' }),
    ).resolves.toEqual({ id: 'quiz' });
    expect(repository.createOwnedQuiz).toHaveBeenCalledWith('owner', {
      title: 'Test',
      description: 'desc',
      category: undefined,
    });
  });

  it('maps a successful import to its public response', async () => {
    const repository = {
      importQuizWords: vi
        .fn()
        .mockResolvedValue({ kind: 'imported', importedCount: 2 }),
    };
    const service = new VocabularyService(repository as never);
    await expect(service.importWords('quiz', 'owner', [])).resolves.toEqual({
      quizId: 'quiz',
      importedCount: 2,
    });
    expect(repository.importQuizWords).toHaveBeenCalledWith(
      'quiz',
      'owner',
      [],
    );
  });

  it.each([
    ['not_found', NotFoundException],
    ['limit', BadRequestException],
  ])('maps %s without revealing ownership', async (kind, exception) => {
    const service = new VocabularyService({
      importQuizWords: vi.fn().mockResolvedValue({ kind }),
    } as never);
    await expect(service.importWords('quiz', 'other-user', [])).rejects.toThrow(
      exception,
    );
  });

  it('propagates unexpected DB errors rather than reporting a successful import', async () => {
    const error = new Error('DB failure');
    const service = new VocabularyService({
      importQuizWords: vi.fn().mockRejectedValue(error),
    } as never);
    await expect(service.importWords('quiz', 'owner', [])).rejects.toBe(error);
  });
});
