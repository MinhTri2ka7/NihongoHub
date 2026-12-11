import { drizzle } from 'drizzle-orm/node-postgres';
import { describe, expect, it } from 'vitest';
import { relations } from '../../../../src/infrastructure/database/relations.js';
import { VocabularyRepository } from '../../../../src/module/vocabulary/vocabulary.repository.js';

describe('VocabularyRepository query construction', () => {
  const repository = new VocabularyRepository(
    drizzle.mock({ relations }) as never,
  );

  it('scopes topic totals to the learner and orders topics for display', () => {
    const query = repository
      .findTopicsWithProgress('learner-id', null, 30, {
        search: '',
        level: null,
        isStudying: false,
      })
      .toSQL();

    expect(query.sql).toContain('count(distinct');
    expect(query.sql).toContain('"user_word_progress"."user_id"');
    expect(query.sql).toContain('"user_topic_enrollments"."user_id"');
    expect(query.sql).toContain('order by "vocabulary_topics"."order_index"');
    expect(query.params).toContain('learner-id');
  });

  it('scopes stage and word progress to the learner', () => {
    const query = repository
      .findPracticeStagesWithProgress('topic-id', 'learner-id', null, 21)
      .toSQL();

    expect(query.sql).toContain('"user_lesson_progress"."user_id"');
    expect(query.sql).toContain('"user_word_progress"."user_id"');
    expect(query.sql).toContain('order by "vocabulary_lessons"."stage_number"');
    expect(query.params).toContain('learner-id');
    expect(query.params).toContain('topic-id');
  });

  it('selects the first incomplete stage for each enrolled topic in the page', () => {
    const query = repository
      .findCurrentStageRecords('learner-id', ['topic-id'])
      .toSQL();

    expect(query.sql).toContain('"user_topic_enrollments"');
    expect(query.sql).toContain('"vocabulary_lessons"."stage_number"');
    expect(query.sql).toContain('"vocabulary_lessons"."topic_id" in');
    expect(query.params).toContain('learner-id');
  });
});
