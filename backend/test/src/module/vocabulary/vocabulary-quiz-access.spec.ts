import { drizzle } from 'drizzle-orm/node-postgres';
import { relations } from '../../../../src/infrastructure/database/relations.js';
import { VocabularyRepository } from '../../../../src/module/vocabulary/vocabulary.repository.js';
import { QuizRepository } from '../../../../src/module/quiz/quiz.repository.js';

describe('Quiz read SQL access boundaries', () => {
  const db = drizzle.mock({ relations });
  const vocabulary = new VocabularyRepository(db as never);
  const custom = new QuizRepository(db as never);

  it.each([
    () =>
      vocabulary.findAccessibleVocabularyQuizzes('owner-id', null, 30, {
        search: '',
        level: null,
      }),
    () => vocabulary.findAccessibleVocabularyQuiz('quiz-id', 'owner-id'),
    () => vocabulary.findQuizVocabularyWords('quiz-id', 'owner-id'),
    () => custom.findAccessibleCustomQuizzes('owner-id', null, 30, ''),
    () => custom.findAccessibleCustomQuiz('quiz-id', 'owner-id'),
    () => custom.findCustomQuizQuestions('quiz-id', 'owner-id'),
  ])(
    'scopes list, metadata and final content queries to owner OR public/published',
    (query) => {
      const { sql, params } = query().toSQL();
      expect(sql).toContain('"quizzes"."owner_id" =');
      expect(sql).toContain('"quizzes"."visibility" =');
      expect(sql).toContain('"quizzes"."status" =');
      expect(params).toEqual(
        expect.arrayContaining(['owner-id', 'public', 'published']),
      );
    },
  );

  it('uses quiz_words for vocabulary counts/order and excludes unknown levels from level labels', () => {
    const list = vocabulary
      .findAccessibleVocabularyQuizzes('owner-id', null, 30, {
        search: '',
        level: null,
      })
      .toSQL();
    expect(list.sql).toContain('"quiz_words"');
    expect(list.sql).toContain('"user_quiz_words"');
    expect(list.sql).toContain('"user_vocabulary_words"."user_id" =');
    expect(list.sql).toContain('"quizzes"."owner_id" is null');
    expect(list.sql).toContain(
      'filter (where coalesce("vocabulary_words"."level", "user_vocabulary_words"."level") is not null)',
    );
    const words = vocabulary
      .findQuizVocabularyWords('quiz-id', 'owner-id')
      .toSQL();
    expect(words.sql).toContain(
      'order by coalesce("quiz_words"."position", "user_quiz_words"."position")',
    );
    expect(words.sql).not.toContain('"vocabulary_words"."quiz_id"');
  });
});
