import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, count, eq, ilike, ne, or, sql } from 'drizzle-orm';
import type { Database } from '../../../infrastructure/database/database.types.js';
import { grammarTopics as topics } from '../../../infrastructure/database/schema/grammar-topics.schema.js';
import { grammarStages as stages } from '../../../infrastructure/database/schema/grammar-stages.schema.js';
import { grammarPoints as points } from '../../../infrastructure/database/schema/grammar-points.schema.js';
import { grammarPointSections as sections } from '../../../infrastructure/database/schema/grammar-point-sections.schema.js';
import type { GrammarTheoryBlock } from '../../../infrastructure/database/schema/grammar-point-sections.schema.js';
import { grammarQuestions as questions } from '../../../infrastructure/database/schema/grammar-questions.schema.js';
import { grammarChoiceOptions as choices } from '../../../infrastructure/database/schema/grammar-choice-options.schema.js';
import { grammarReorderItems as reorder } from '../../../infrastructure/database/schema/grammar-reorder-items.schema.js';
import { grammarRewriteAnswers as rewrites } from '../../../infrastructure/database/schema/grammar-rewrite-answers.schema.js';
import {
  contentSearch,
  nextContentTime,
} from '../../../common/admin-content.js';
import type { AdminContentQueryDto } from '../../../common/dto/admin-content.dto.js';
import type {
  SaveGrammarTopicDto,
  SaveGrammarStageDto,
  SaveGrammarPointDto,
  SaveGrammarSectionDto,
  SaveGrammarQuestionDto,
} from './dto/admin-grammar.dto.js';

const topicFields = {
  id: topics.id,
  slug: topics.slug,
  title: topics.title,
  description: topics.description,
  category: topics.category,
  jlptLevel: topics.jlptLevel,
  orderIndex: topics.orderIndex,
  status: topics.status,
  updatedAt: topics.updatedAt,
};
const stageFields = {
  id: stages.id,
  topicId: stages.topicId,
  title: stages.title,
  description: stages.description,
  stageNumber: stages.stageNumber,
  updatedAt: stages.updatedAt,
};
const pointFields = {
  id: points.id,
  stageId: points.stageId,
  title: points.title,
  pattern: points.pattern,
  explanation: points.explanation,
  orderIndex: points.orderIndex,
  updatedAt: points.updatedAt,
};
const sectionFields = {
  id: sections.id,
  grammarPointId: sections.grammarPointId,
  title: sections.title,
  sectionOrder: sections.sectionOrder,
  theoryContent: sections.theoryContent,
  updatedAt: sections.updatedAt,
};
const questionFields = {
  id: questions.id,
  stageId: questions.stageId,
  grammarPointId: questions.grammarPointId,
  sectionId: questions.sectionId,
  typeKey: questions.typeKey,
  prompt: questions.prompt,
  context: questions.context,
  explanation: questions.explanation,
  questionOrder: questions.questionOrder,
  status: questions.status,
  updatedAt: questions.updatedAt,
};

@Injectable()
export class AdminGrammarRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}
  async listTopics(q: AdminContentQueryDto) {
    const term = contentSearch(q.search);
    const where = and(
      q.status ? eq(topics.status, q.status) : undefined,
      q.level ? eq(topics.jlptLevel, q.level) : undefined,
      term
        ? or(
            ilike(topics.title, `%${term}%`),
            ilike(topics.category, `%${term}%`),
          )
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
  async saveTopic(id: string | undefined, input: SaveGrammarTopicDto) {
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
          .where(eq(stages.topicId, id))
          .limit(1);
        if (!stage) return { error: 'invalid' } as const;
      }
      const values = {
        slug: input.slug,
        title: input.title.trim(),
        description: input.description,
        category: input.category.trim(),
        jlptLevel: input.jlptLevel,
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
          pointCount: sql<number>`(select count(*)::int from ${points} where ${points.stageId}=${stages.id})`,
          questionCount: sql<number>`(select count(*)::int from ${questions} where ${questions.stageId}=${stages.id})`,
        })
        .from(ids)
        .innerJoin(stages, eq(stages.id, ids.id))
        .orderBy(asc(stages.stageNumber), asc(stages.id)),
      this.db.select({ total: count() }).from(stages).where(where),
    ]);
    return { items, total: total.total, page: q.page, pageSize: q.pageSize };
  }
  async findStage(id: string) {
    const [row] = await this.db
      .select(stageFields)
      .from(stages)
      .where(eq(stages.id, id))
      .limit(1);
    return row;
  }
  async saveStage(
    topicId: string,
    id: string | undefined,
    input: SaveGrammarStageDto,
  ) {
    return this.db.transaction(async (tx) => {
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
      const values = {
        topicId,
        title: input.title.trim(),
        description: input.description,
        stageNumber: input.stageNumber,
        updatedAt: nextContentTime(previous),
      };
      const [value] = id
        ? await tx
            .update(stages)
            .set(values)
            .where(eq(stages.id, id))
            .returning(stageFields)
        : await tx.insert(stages).values(values).returning(stageFields);
      return { value } as const;
    });
  }

  async listPoints(stageId: string, q: AdminContentQueryDto) {
    const term = contentSearch(q.search);
    const where = and(
      eq(points.stageId, stageId),
      term
        ? or(
            ilike(points.title, `%${term}%`),
            ilike(points.pattern, `%${term}%`),
          )
        : undefined,
    );
    const ids = this.db
      .select({ id: points.id })
      .from(points)
      .where(where)
      .orderBy(asc(points.orderIndex), asc(points.id))
      .limit(q.pageSize)
      .offset((q.page - 1) * q.pageSize)
      .as('page_ids');
    const [items, [total]] = await Promise.all([
      this.db
        .select(pointFields)
        .from(ids)
        .innerJoin(points, eq(points.id, ids.id))
        .orderBy(asc(points.orderIndex), asc(points.id)),
      this.db.select({ total: count() }).from(points).where(where),
    ]);
    return { items, total: total.total, page: q.page, pageSize: q.pageSize };
  }
  async findPoint(id: string) {
    const [row] = await this.db
      .select(pointFields)
      .from(points)
      .where(eq(points.id, id))
      .limit(1);
    return row;
  }
  async savePoint(
    stageId: string,
    id: string | undefined,
    input: SaveGrammarPointDto,
  ) {
    return this.db.transaction(async (tx) => {
      const [parent] = await tx
        .select({ id: stages.id })
        .from(stages)
        .where(eq(stages.id, stageId))
        .for('update');
      if (!parent) return { error: 'missing' } as const;
      let previous: Date | undefined;
      if (id) {
        const [row] = await tx
          .select({ updatedAt: points.updatedAt })
          .from(points)
          .where(and(eq(points.id, id), eq(points.stageId, stageId)))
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
        stageId,
        title: input.title.trim(),
        pattern: input.pattern,
        explanation: input.explanation,
        orderIndex: input.orderIndex,
        updatedAt: nextContentTime(previous),
      };
      const [value] = id
        ? await tx
            .update(points)
            .set(values)
            .where(eq(points.id, id))
            .returning(pointFields)
        : await tx.insert(points).values(values).returning(pointFields);
      return { value } as const;
    });
  }

  async listSections(pointId: string, q: AdminContentQueryDto) {
    const term = contentSearch(q.search);
    const where = and(
      eq(sections.grammarPointId, pointId),
      term ? ilike(sections.title, `%${term}%`) : undefined,
    );
    const ids = this.db
      .select({ id: sections.id })
      .from(sections)
      .where(where)
      .orderBy(asc(sections.sectionOrder), asc(sections.id))
      .limit(q.pageSize)
      .offset((q.page - 1) * q.pageSize)
      .as('page_ids');
    const [items, [total]] = await Promise.all([
      this.db
        .select(sectionFields)
        .from(ids)
        .innerJoin(sections, eq(sections.id, ids.id))
        .orderBy(asc(sections.sectionOrder), asc(sections.id)),
      this.db.select({ total: count() }).from(sections).where(where),
    ]);
    return { items, total: total.total, page: q.page, pageSize: q.pageSize };
  }
  async findSection(id: string) {
    const [row] = await this.db
      .select(sectionFields)
      .from(sections)
      .where(eq(sections.id, id))
      .limit(1);
    return row;
  }
  async saveSection(
    pointId: string,
    id: string | undefined,
    input: SaveGrammarSectionDto,
  ) {
    return this.db.transaction(async (tx) => {
      const [parent] = await tx
        .select({ id: points.id })
        .from(points)
        .where(eq(points.id, pointId))
        .for('update');
      if (!parent) return { error: 'missing' } as const;
      let previous: Date | undefined;
      if (id) {
        const [row] = await tx
          .select({ updatedAt: sections.updatedAt })
          .from(sections)
          .where(and(eq(sections.id, id), eq(sections.grammarPointId, pointId)))
          .for('update');
        if (!row) return { error: 'missing' } as const;
        if (
          row.updatedAt.getTime() !==
          new Date(input.expectedUpdatedAt!).getTime()
        )
          return { error: 'conflict' } as const;
        previous = row.updatedAt;
      }
      const theoryContent: GrammarTheoryBlock[] = input.theoryContent.map(
        (block) =>
          block.type === 'text'
            ? { type: 'text', text: block.text! }
            : block.type === 'pattern'
              ? {
                  type: 'pattern',
                  pattern: block.pattern!,
                  ...(block.note ? { note: block.note } : {}),
                }
              : {
                  type: 'example',
                  japanese: block.japanese!,
                  reading: block.reading!,
                  meaning: block.meaning!,
                },
      );
      const values = {
        grammarPointId: pointId,
        title: input.title.trim(),
        sectionOrder: input.sectionOrder,
        theoryContent,
        updatedAt: nextContentTime(previous),
      };
      const [value] = id
        ? await tx
            .update(sections)
            .set(values)
            .where(eq(sections.id, id))
            .returning(sectionFields)
        : await tx.insert(sections).values(values).returning(sectionFields);
      return { value } as const;
    });
  }

  async listQuestions(stageId: string, q: AdminContentQueryDto) {
    const term = contentSearch(q.search);
    const where = and(
      eq(questions.stageId, stageId),
      q.status ? eq(questions.status, q.status) : undefined,
      term ? ilike(questions.prompt, `%${term}%`) : undefined,
    );
    const ids = this.db
      .select({ id: questions.id })
      .from(questions)
      .where(where)
      .orderBy(asc(questions.questionOrder), asc(questions.id))
      .limit(q.pageSize)
      .offset((q.page - 1) * q.pageSize)
      .as('page_ids');
    const [items, [total]] = await Promise.all([
      this.db
        .select(questionFields)
        .from(ids)
        .innerJoin(questions, eq(questions.id, ids.id))
        .orderBy(asc(questions.questionOrder), asc(questions.id)),
      this.db.select({ total: count() }).from(questions).where(where),
    ]);
    return { items, total: total.total, page: q.page, pageSize: q.pageSize };
  }
  async findQuestion(stageId: string, id: string) {
    return this.db.transaction(
      async (tx) => {
        const [row] = await tx
          .select(questionFields)
          .from(questions)
          .where(and(eq(questions.id, id), eq(questions.stageId, stageId)))
          .limit(1);
        if (!row) return undefined;
        const options = await tx
          .select({ text: choices.optionText, correct: choices.isCorrect })
          .from(choices)
          .where(eq(choices.questionId, id))
          .orderBy(asc(choices.optionOrder));
        const items = await tx
          .select({ text: reorder.itemText })
          .from(reorder)
          .where(eq(reorder.questionId, id))
          .orderBy(asc(reorder.correctPosition));
        const answers = await tx
          .select({ text: rewrites.expectedText })
          .from(rewrites)
          .where(eq(rewrites.questionId, id))
          .orderBy(asc(rewrites.id));
        return {
          ...row,
          options: options.map((o) => o.text),
          correctOption: Math.max(
            0,
            options.findIndex((o) => o.correct),
          ),
          items: items.map((o) => o.text),
          answers: answers.map((o) => o.text),
        };
      },
      { isolationLevel: 'repeatable read', accessMode: 'read only' },
    );
  }
  async saveQuestion(
    stageId: string,
    id: string | undefined,
    input: SaveGrammarQuestionDto,
  ) {
    return this.db.transaction(async (tx) => {
      const [parent] = await tx
        .select({ id: stages.id })
        .from(stages)
        .where(eq(stages.id, stageId))
        .for('update');
      if (!parent) return { error: 'missing' } as const;
      let previous: Date | undefined;
      if (id) {
        const [row] = await tx
          .select({ updatedAt: questions.updatedAt })
          .from(questions)
          .where(and(eq(questions.id, id), eq(questions.stageId, stageId)))
          .for('update');
        if (!row) return { error: 'missing' } as const;
        if (
          row.updatedAt.getTime() !==
          new Date(input.expectedUpdatedAt!).getTime()
        )
          return { error: 'conflict' } as const;
        previous = row.updatedAt;
      }
      if (input.grammarPointId) {
        const [point] = await tx
          .select({ id: points.id })
          .from(points)
          .where(
            and(
              eq(points.id, input.grammarPointId),
              eq(points.stageId, stageId),
            ),
          );
        if (!point) return { error: 'invalid' } as const;
      }
      if (input.sectionId) {
        if (!input.grammarPointId) return { error: 'invalid' } as const;
        const [section] = await tx
          .select({ id: sections.id })
          .from(sections)
          .where(
            and(
              eq(sections.id, input.sectionId),
              eq(sections.grammarPointId, input.grammarPointId),
            ),
          );
        if (!section) return { error: 'invalid' } as const;
      }
      const [duplicate] = await tx
        .select({ id: questions.id })
        .from(questions)
        .where(
          and(
            eq(questions.stageId, stageId),
            eq(questions.questionOrder, input.questionOrder),
            id ? ne(questions.id, id) : undefined,
          ),
        )
        .limit(1);
      if (duplicate) return { error: 'invalid' } as const;
      const values = {
        stageId,
        grammarPointId: input.grammarPointId ?? null,
        sectionId: input.sectionId ?? null,
        typeKey: input.typeKey,
        prompt: input.prompt.trim(),
        context: input.context,
        explanation: input.explanation,
        questionOrder: input.questionOrder,
        status: input.status,
        updatedAt: nextContentTime(previous),
      };
      const [value] = id
        ? await tx
            .update(questions)
            .set(values)
            .where(eq(questions.id, id))
            .returning(questionFields)
        : await tx.insert(questions).values(values).returning(questionFields);
      await tx.delete(choices).where(eq(choices.questionId, value.id));
      await tx.delete(reorder).where(eq(reorder.questionId, value.id));
      await tx.delete(rewrites).where(eq(rewrites.questionId, value.id));
      if (
        input.typeKey === 'CHOOSE_PATTERN' ||
        input.typeKey === 'DIALOGUE_GAP'
      )
        await tx.insert(choices).values(
          input.options.map((option, index) => ({
            questionId: value.id,
            optionText: option.trim(),
            isCorrect: index === input.correctOption,
            optionOrder: index + 1,
          })),
        );
      if (input.typeKey === 'REORDER_SENTENCE')
        await tx.insert(reorder).values(
          input.items.map((item, index) => ({
            questionId: value.id,
            itemText: item.trim(),
            correctPosition: index + 1,
          })),
        );
      if (input.typeKey === 'REWRITE_SENTENCE')
        await tx.insert(rewrites).values(
          input.answers.map((answer) => ({
            questionId: value.id,
            expectedText: answer.trim(),
            matchMode: 'normalized',
          })),
        );
      return { value } as const;
    });
  }
}
