import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, count, eq, ilike, inArray, or, sql } from 'drizzle-orm';
import type { Database } from '../../../infrastructure/database/database.types.js';
import { vocabularyTopics as topics } from '../../../infrastructure/database/schema/vocabulary-topics.schema.js';
import { vocabularyLessons as stages } from '../../../infrastructure/database/schema/vocabulary-lessons.schema.js';
import { vocabularyWords as words } from '../../../infrastructure/database/schema/vocabulary-words.schema.js';
import { lessonWords as links } from '../../../infrastructure/database/schema/lesson-words.schema.js';
import { quizWords } from '../../../infrastructure/database/schema/quiz-words.schema.js';
import {
  contentSearch,
  nextContentTime,
} from '../../../common/admin-content.js';
import type { AdminContentQueryDto } from '../../../common/dto/admin-content.dto.js';
import type {
  SaveVocabularyStageDto,
  SaveVocabularyTopicDto,
  SaveVocabularyWordDto,
} from './dto/admin-vocabulary.dto.js';
import type { ImportedVocabularyWord } from '../interfaces/vocabulary-import.interface.js';

const wordFields = {
  id: words.id,
  word: words.word,
  reading: words.reading,
  meaning: words.meaning,
  example: words.example,
  level: words.level,
  category: words.category,
  updatedAt: words.updatedAt,
};
const topicFields = {
  id: topics.id,
  slug: topics.slug,
  name: topics.name,
  description: topics.description,
  orderIndex: topics.orderIndex,
  status: topics.status,
  updatedAt: topics.updatedAt,
};
const stageFields = {
  id: stages.id,
  topicId: stages.topicId,
  title: stages.title,
  description: stages.description,
  level: stages.level,
  stageNumber: stages.stageNumber,
  status: stages.status,
  updatedAt: stages.updatedAt,
};

@Injectable()
export class AdminVocabularyRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}
  async listWords(q: AdminContentQueryDto) {
    const term = contentSearch(q.search);
    const where = and(
      q.level ? eq(words.level, q.level) : undefined,
      term
        ? or(
            ilike(words.word, `%${term}%`),
            ilike(words.reading, `%${term}%`),
            ilike(words.meaning, `%${term}%`),
          )
        : undefined,
    );
    const ids = this.db
      .select({ id: words.id })
      .from(words)
      .where(where)
      .orderBy(asc(words.word), asc(words.id))
      .limit(q.pageSize)
      .offset((q.page - 1) * q.pageSize)
      .as('page_ids');
    const [items, [total]] = await Promise.all([
      this.db
        .select({
          ...wordFields,
          stageCount: sql<number>`(select count(*)::int from ${links} where ${links.wordId}=${words.id})`,
          quizCount: sql<number>`(select count(*)::int from ${quizWords} where ${quizWords.wordId}=${words.id})`,
        })
        .from(ids)
        .innerJoin(words, eq(words.id, ids.id))
        .orderBy(asc(words.word), asc(words.id)),
      this.db.select({ total: count() }).from(words).where(where),
    ]);
    return { items, total: total.total, page: q.page, pageSize: q.pageSize };
  }
  async findWord(id: string) {
    const [row] = await this.db
      .select({
        ...wordFields,
        stageCount: sql<number>`(select count(*)::int from ${links} where ${links.wordId}=${words.id})`,
        quizCount: sql<number>`(select count(*)::int from ${quizWords} where ${quizWords.wordId}=${words.id})`,
      })
      .from(words)
      .where(eq(words.id, id))
      .limit(1);
    return row;
  }
  async saveWord(id: string | undefined, input: SaveVocabularyWordDto) {
    return this.db.transaction(async (tx) => {
      let previous: Date | undefined;
      if (id) {
        const [row] = await tx
          .select({ updatedAt: words.updatedAt })
          .from(words)
          .where(eq(words.id, id))
          .for('update');
        if (!row) return { error: 'missing' } as const;
        if (
          row.updatedAt.getTime() !==
          new Date(input.expectedUpdatedAt!).getTime()
        )
          return { error: 'conflict' } as const;
        previous = row.updatedAt;
      }
      const values = {
        word: input.word.trim(),
        reading: input.reading.trim(),
        meaning: input.meaning.trim(),
        example: input.example ?? null,
        level: input.level ?? null,
        category: input.category?.trim() || null,
        updatedAt: nextContentTime(previous),
      };
      const [value] = id
        ? await tx
            .update(words)
            .set(values)
            .where(eq(words.id, id))
            .returning(wordFields)
        : await tx.insert(words).values(values).returning(wordFields);
      return { value } as const;
    });
  }
  async importWords(input: ImportedVocabularyWord[]) {
    return this.db.transaction(async (tx) => {
      const inserted = await tx
        .insert(words)
        .values(input.map((word) => ({ ...word, updatedAt: new Date() })))
        .returning({ id: words.id });
      return { importedCount: inserted.length };
    });
  }
  async listTopics(q: AdminContentQueryDto) {
    const term = contentSearch(q.search);
    const where = and(
      q.status ? eq(topics.status, q.status) : undefined,
      term
        ? or(ilike(topics.name, `%${term}%`), ilike(topics.slug, `%${term}%`))
        : undefined,
    );
    const ids = this.db
      .select({ id: topics.id })
      .from(topics)
      .where(where)
      .orderBy(asc(topics.orderIndex), asc(topics.id))
      .limit(q.pageSize)
      .offset((q.page - 1) * q.pageSize)
      .as('page_ids');
    const [items, [total]] = await Promise.all([
      this.db
        .select({
          ...topicFields,
          stageCount: sql<number>`(select count(*)::int from ${stages} where ${stages.topicId}=${topics.id})`,
        })
        .from(ids)
        .innerJoin(topics, eq(topics.id, ids.id))
        .orderBy(asc(topics.orderIndex), asc(topics.id)),
      this.db.select({ total: count() }).from(topics).where(where),
    ]);
    return { items, total: total.total, page: q.page, pageSize: q.pageSize };
  }
  async findTopic(id: string) {
    const [row] = await this.db
      .select(topicFields)
      .from(topics)
      .where(eq(topics.id, id))
      .limit(1);
    return row;
  }
  async saveTopic(id: string | undefined, input: SaveVocabularyTopicDto) {
    return this.db.transaction(async (tx) => {
      let previous: Date | undefined;
      if (id) {
        const [row] = await tx
          .select({ updatedAt: topics.updatedAt })
          .from(topics)
          .where(eq(topics.id, id))
          .for('update');
        if (!row) return { error: 'missing' } as const;
        if (
          row.updatedAt.getTime() !==
          new Date(input.expectedUpdatedAt!).getTime()
        )
          return { error: 'conflict' } as const;
        previous = row.updatedAt;
      }
      if (input.status === 'published') {
        if (!id) return { error: 'invalid' } as const;
        const [stage] = await tx
          .select({ id: stages.id })
          .from(stages)
          .where(and(eq(stages.topicId, id), eq(stages.status, 'published')))
          .limit(1);
        if (!stage) return { error: 'invalid' } as const;
      }
      const values = {
        slug: input.slug,
        name: input.name.trim(),
        description: input.description,
        orderIndex: input.orderIndex,
        status: input.status,
        updatedAt: nextContentTime(previous),
      };
      const [value] = id
        ? await tx
            .update(topics)
            .set(values)
            .where(eq(topics.id, id))
            .returning(topicFields)
        : await tx.insert(topics).values(values).returning(topicFields);
      return { value } as const;
    });
  }
  async listStages(topicId: string, q: AdminContentQueryDto) {
    const term = contentSearch(q.search);
    const where = and(
      eq(stages.topicId, topicId),
      q.status ? eq(stages.status, q.status) : undefined,
      q.level ? eq(stages.level, q.level) : undefined,
      term ? ilike(stages.title, `%${term}%`) : undefined,
    );
    const ids = this.db
      .select({ id: stages.id })
      .from(stages)
      .where(where)
      .orderBy(asc(stages.stageNumber), asc(stages.id))
      .limit(q.pageSize)
      .offset((q.page - 1) * q.pageSize)
      .as('page_ids');
    const [items, [total]] = await Promise.all([
      this.db
        .select({
          ...stageFields,
          wordCount: sql<number>`(select count(*)::int from ${links} where ${links.lessonId}=${stages.id})`,
        })
        .from(ids)
        .innerJoin(stages, eq(stages.id, ids.id))
        .orderBy(asc(stages.stageNumber), asc(stages.id)),
      this.db.select({ total: count() }).from(stages).where(where),
    ]);
    return { items, total: total.total, page: q.page, pageSize: q.pageSize };
  }
  async findStage(topicId: string, id: string) {
    return this.db.transaction(
      async (tx) => {
        const [row] = await tx
          .select(stageFields)
          .from(stages)
          .where(and(eq(stages.id, id), eq(stages.topicId, topicId)))
          .limit(1);
        if (!row) return undefined;
        const selected = await tx
          .select(wordFields)
          .from(links)
          .innerJoin(words, eq(words.id, links.wordId))
          .where(eq(links.lessonId, id))
          .orderBy(asc(links.wordOrder));
        return {
          ...row,
          words: selected,
          wordIds: selected.map((word) => word.id),
        };
      },
      { isolationLevel: 'repeatable read', accessMode: 'read only' },
    );
  }
  async saveStage(
    topicId: string,
    id: string | undefined,
    input: SaveVocabularyStageDto,
  ) {
    return this.db.transaction(async (tx) => {
      // Parent-first lock also serializes publish validation and nested writes.
      const [parent] = await tx
        .select({ id: topics.id })
        .from(topics)
        .where(eq(topics.id, topicId))
        .for('update');
      if (!parent) return { error: 'missing' } as const;
      let previous: Date | undefined;
      if (id) {
        const [row] = await tx
          .select({ updatedAt: stages.updatedAt })
          .from(stages)
          .where(and(eq(stages.id, id), eq(stages.topicId, topicId)))
          .for('update');
        if (!row) return { error: 'missing' } as const;
        if (
          row.updatedAt.getTime() !==
          new Date(input.expectedUpdatedAt!).getTime()
        )
          return { error: 'conflict' } as const;
        previous = row.updatedAt;
      }
      if (input.status === 'published' && !input.wordIds.length)
        return { error: 'invalid' } as const;
      if (input.wordIds.length) {
        const found = await tx
          .select({ id: words.id })
          .from(words)
          .where(inArray(words.id, input.wordIds));
        if (found.length !== input.wordIds.length)
          return { error: 'invalid' } as const;
      }
      const values = {
        topicId,
        title: input.title.trim(),
        description: input.description,
        level: input.level,
        stageNumber: input.stageNumber,
        status: input.status,
        updatedAt: nextContentTime(previous),
      };
      const [value] = id
        ? await tx
            .update(stages)
            .set(values)
            .where(eq(stages.id, id))
            .returning(stageFields)
        : await tx.insert(stages).values(values).returning(stageFields);
      await tx.delete(links).where(eq(links.lessonId, value.id));
      if (input.wordIds.length)
        await tx.insert(links).values(
          input.wordIds.map((wordId, index) => ({
            lessonId: value.id,
            wordId,
            wordOrder: index + 1,
          })),
        );
      return { value: { ...value, wordIds: input.wordIds } } as const;
    });
  }
}
