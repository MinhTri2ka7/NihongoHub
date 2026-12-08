import { vocabularyWords } from '../../../../src/infrastructure/database/schema/vocabulary-words.schema.js';
import { quizWords } from '../../../../src/infrastructure/database/schema/quiz-words.schema.js';
import { VocabularyRepository } from '../../../../src/module/vocabulary/vocabulary.repository.js';
import { userVocabularyWords } from '../../../../src/infrastructure/database/schema/user-vocabulary-words.schema.js';
import { userQuizWords } from '../../../../src/infrastructure/database/schema/user-quiz-words.schema.js';

const words = [
  {
    id: 'word-id',
    word: '猫',
    reading: 'ねこ',
    meaning: 'mèo',
    example: null,
    level: 'N5',
  },
];

// Callback tests verify orchestration/error propagation; they do not substitute for PostgreSQL rollback tests.
function fixture(owned = true, position = 0, linkError?: Error) {
  const lock = vi.fn().mockResolvedValue(owned ? [{ id: 'quiz-id' }] : []);
  const limit = vi.fn().mockResolvedValue(position ? [{ position }] : []);
  const values = vi.fn().mockResolvedValue(undefined);
  const linkValues = linkError
    ? vi.fn().mockRejectedValue(linkError)
    : vi.fn().mockResolvedValue(undefined);
  const tx = {
    select: vi
      .fn()
      .mockReturnValueOnce({ from: () => ({ where: () => ({ for: lock }) }) })
      .mockReturnValueOnce({
        from: () => ({ where: () => ({ orderBy: () => ({ limit }) }) }),
      }),
    insert: vi.fn().mockImplementation((table) => ({
      values: table === userVocabularyWords ? values : linkValues,
    })),
  };
  const transaction = vi.fn(async (callback: (value: typeof tx) => unknown) =>
    callback(tx),
  );
  const db = { transaction, insert: vi.fn() };
  return {
    repository: new VocabularyRepository(db as never),
    db,
    tx,
    lock,
    values,
    linkValues,
  };
}

describe('Vocabulary import transaction', () => {
  it('locks the quiz and appends all words and links using only tx', async () => {
    const f = fixture(true, 3);
    await expect(
      f.repository.importQuizWords('quiz-id', 'owner-id', words),
    ).resolves.toEqual({ kind: 'imported', importedCount: 1 });
    expect(f.lock).toHaveBeenCalledWith('update');
    expect(f.values).toHaveBeenCalledWith([
      { ...words[0], userId: 'owner-id' },
    ]);
    expect(f.tx.insert).toHaveBeenCalledWith(userQuizWords);
    expect(f.linkValues).toHaveBeenCalledWith([
      { quizId: 'quiz-id', userId: 'owner-id', wordId: 'word-id', position: 4 },
    ]);
    expect(f.db.insert).not.toHaveBeenCalled();
    expect(f.tx.insert).not.toHaveBeenCalledWith(vocabularyWords);
    expect(f.tx.insert).not.toHaveBeenCalledWith(quizWords);
  });

  it('does not insert for a missing or foreign-owned quiz', async () => {
    const f = fixture(false);
    await expect(
      f.repository.importQuizWords('quiz-id', 'other-owner', words),
    ).resolves.toEqual({ kind: 'not_found' });
    expect(f.tx.insert).not.toHaveBeenCalled();
  });

  it('does not insert if the quiz limit would be exceeded', async () => {
    const f = fixture(true, 5000);
    await expect(
      f.repository.importQuizWords('quiz-id', 'owner-id', words),
    ).resolves.toEqual({ kind: 'limit' });
    expect(f.tx.insert).not.toHaveBeenCalled();
  });

  it('lets link insert failure reject the transaction callback for rollback', async () => {
    const error = new Error('link insert failed');
    const f = fixture(true, 0, error);
    await expect(
      f.repository.importQuizWords('quiz-id', 'owner-id', words),
    ).rejects.toBe(error);
  });
});
