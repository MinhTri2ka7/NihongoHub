import { BadRequestException } from '@nestjs/common';
import { describe, it, expect, vi } from 'vitest';
import { AdminVocabularyService } from '../../../../../src/module/vocabulary/admin/admin-vocabulary.service.js';
describe('Admin vocabulary CSV import', () => {
  it('rejects an invalid CSV without submitting any partial rows', () => {
    const repository = { importWords: vi.fn() };
    const service = new AdminVocabularyService(repository as never);
    expect(() =>
      service.importWords(
        Buffer.from(
          'word,reading,meaning,example,level\n学校,がっこう,trường học,,N5\n壊れた,,,,N9',
        ),
      ),
    ).toThrow(BadRequestException);
    expect(repository.importWords).not.toHaveBeenCalled();
  });
  it('parses quoted CSV fields and submits one atomic batch to the public library', async () => {
    const repository = {
      importWords: vi.fn().mockResolvedValue({ importedCount: 1 }),
    };
    const service = new AdminVocabularyService(repository as never);
    await expect(
      service.importWords(
        Buffer.from(
          'word,reading,meaning,example,level\n学校,がっこう,"trường, học",,N5',
        ),
      ),
    ).resolves.toEqual({ importedCount: 1 });
    expect(repository.importWords).toHaveBeenCalledWith([
      expect.objectContaining({
        word: '学校',
        meaning: 'trường, học',
        level: 'N5',
      }),
    ]);
    expect(repository.importWords).toHaveBeenCalledTimes(1);
  });
});
