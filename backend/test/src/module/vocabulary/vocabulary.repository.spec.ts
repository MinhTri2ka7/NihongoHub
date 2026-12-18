import { drizzle } from 'drizzle-orm/node-postgres';
import { describe, expect, it } from 'vitest';
import { relations } from '../../../../src/infrastructure/database/relations.js';
import { VocabularyRepository } from '../../../../src/module/vocabulary/vocabulary.repository.js';

describe('VocabularyRepository query construction', () => {
  const repository = new VocabularyRepository(
    drizzle.mock({ relations }) as never,
  );

  it('returns list metadata and progress in one statement without joins', () => {
    const query = repository
      .findTopicsWithProgress('learner-id', null, 30, {
        search: '',
        level: null,
        isStudying: false,
      })
      .toSQL();

    expect(query.sql).toContain('order by "vocabulary_topics"."order_index"');
    expect(query.sql).toContain('limit');
    expect(query.sql).not.toContain('join');
    expect(query.sql).toContain('array_agg(distinct');
    expect(query.sql).toContain('count(distinct');
    expect(query.sql).toContain('jsonb_build_object');
  });

  it('does not add a level lookup when a search term cannot match N1–N5', () => {
    const query = repository
      .findTopicsWithProgress('learner-id', null, 31, {
        search: 'vocabulary 9999',
        level: null,
        isStudying: false,
      })
      .toSQL();

    expect(query.sql).toContain('"vocabulary_topics"."name" ilike');
    expect(query.sql).toContain('"vocabulary_topics"."description" ilike');
    expect(query.sql).not.toContain('"vocabulary_lessons"."level" ilike');
    expect(query.params).not.toContain('N5');
  });

  it('keeps level-name search for a matching supported level', () => {
    const query = repository
      .findTopicsWithProgress('learner-id', null, 31, {
        search: 'n5',
        level: null,
        isStudying: false,
      })
      .toSQL();

    expect(query.sql).toContain('exists');
    expect(query.params).toContain('N5');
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
});
