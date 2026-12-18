import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import {
  and,
  asc,
  count,
  desc,
  eq,
  ilike,
  inArray,
  isNull,
  or,
  sql,
} from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import type { Database } from '../../../infrastructure/database/database.types.js';
import { quizzes } from '../../../infrastructure/database/schema/quizzes.schema.js';
import { quizQuestions as questions } from '../../../infrastructure/database/schema/quiz-questions.schema.js';
import { quizWords } from '../../../infrastructure/database/schema/quiz-words.schema.js';
import { vocabularyWords as words } from '../../../infrastructure/database/schema/vocabulary-words.schema.js';
import {
  contentSearch,
  nextContentTime,
} from '../../../common/admin-content.js';
import type { AdminContentQueryDto } from '../../../common/dto/admin-content.dto.js';
import type { SaveAdminQuizDto } from './dto/admin-quiz.dto.js';

const quizFields = {
  id: quizzes.id,
  title: quizzes.title,
  description: quizzes.description,
  category: quizzes.category,
  quizType: quizzes.quizType,
  status: quizzes.status,
  updatedAt: quizzes.updatedAt,
};
const questionFields = {
  id: questions.id,
  questionText: questions.questionText,
  optionA: questions.optionA,
  optionB: questions.optionB,
  optionC: questions.optionC,
  optionD: questions.optionD,
  correctAnswer: questions.correctAnswer,
  explanation: questions.explanation,
};

@Injectable()
export class AdminQuizRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}
  async list(q: AdminContentQueryDto) {
    const term = contentSearch(q.search);
    const where = and(
      isNull(quizzes.ownerId),
      q.status ? eq(quizzes.status, q.status) : undefined,
      q.quizType ? eq(quizzes.quizType, q.quizType) : undefined,
      term
        ? or(
            ilike(quizzes.title, `%${term}%`),
            ilike(quizzes.category, `%${term}%`),
          )
        : undefined,
    );
    const ids = this.db
      .select({ id: quizzes.id })
      .from(quizzes)
      .where(where)
      .orderBy(desc(quizzes.createdAt), desc(quizzes.id))
      .limit(q.pageSize)
      .offset((q.page - 1) * q.pageSize)
      .as('page_ids');
    const [items, [total]] = await Promise.all([
      this.db
        .select({
          ...quizFields,
          questionCount: sql<number>`(select count(*)::int from ${questions} where ${questions.quizId}=${quizzes.id})`,
          wordCount: sql<number>`(select count(*)::int from ${quizWords} where ${quizWords.quizId}=${quizzes.id})`,
        })
        .from(ids)
        .innerJoin(quizzes, eq(quizzes.id, ids.id))
        .orderBy(desc(quizzes.createdAt), desc(quizzes.id)),
      this.db.select({ total: count() }).from(quizzes).where(where),
    ]);
    return { items, total: total.total, page: q.page, pageSize: q.pageSize };
  }
  async find(id: string) {
    return this.db.transaction(
      async (tx) => {
        const [quiz] = await tx
          .select(quizFields)
          .from(quizzes)
          .where(and(eq(quizzes.id, id), isNull(quizzes.ownerId)))
          .limit(1);
        if (!quiz) return undefined;
        const items = await tx
          .select(questionFields)
          .from(questions)
          .where(eq(questions.quizId, id))
          .orderBy(asc(questions.questionOrder), asc(questions.id));
        const selected = await tx
          .select({
            id: words.id,
            word: words.word,
            reading: words.reading,
            meaning: words.meaning,
            example: words.example,
            level: words.level,
            category: words.category,
          })
          .from(quizWords)
          .innerJoin(words, eq(words.id, quizWords.wordId))
          .where(eq(quizWords.quizId, id))
          .orderBy(asc(quizWords.position));
        return {
          ...quiz,
          questions: items,
          wordIds: selected.map((w) => w.id),
          words: selected,
        };
      },
      { isolationLevel: 'repeatable read', accessMode: 'read only' },
    );
  }
  async save(id: string | undefined, input: SaveAdminQuizDto) {
    return this.db.transaction(async (tx) => {
      let previous: Date | undefined;
      if (id) {
        const [row] = await tx
          .select({ updatedAt: quizzes.updatedAt, quizType: quizzes.quizType })
          .from(quizzes)
          .where(and(eq(quizzes.id, id), isNull(quizzes.ownerId)))
          .for('update');
        if (!row) return { error: 'missing' } as const;
        if (
          row.updatedAt.getTime() !==
          new Date(input.expectedUpdatedAt!).getTime()
        )
          return { error: 'conflict' } as const;
        if (row.quizType !== input.quizType)
          return { error: 'invalid' } as const;
        previous = row.updatedAt;
      }
      const oldQuestions = id
        ? await tx
            .select({ id: questions.id })
            .from(questions)
            .where(eq(questions.quizId, id))
        : [];
      const allowed = new Set(oldQuestions.map((q) => q.id));
      const ids = new Set<string>();
      for (const question of input.questions) {
        if (question.id && (!allowed.has(question.id) || ids.has(question.id)))
          return { error: 'invalid' } as const;
        if (question.id) ids.add(question.id);
      }
      if (input.wordIds.length) {
        const found = await tx
          .select({ id: words.id })
          .from(words)
          .where(inArray(words.id, input.wordIds));
        if (found.length !== input.wordIds.length)
          return { error: 'invalid' } as const;
      }
      const values = {
        title: input.title.trim(),
        description: input.description,
        category: input.category.trim() || null,
        quizType: input.quizType,
        status: input.status,
        visibility: 'public',
        ownerId: null,
        updatedAt: nextContentTime(previous),
      };
      const [value] = id
        ? await tx
            .update(quizzes)
            .set(values)
            .where(eq(quizzes.id, id))
            .returning(quizFields)
        : await tx.insert(quizzes).values(values).returning(quizFields);
      // Recreate ordered rows with their stable IDs under the locked quiz to avoid order collisions.
      await tx.delete(questions).where(eq(questions.quizId, value.id));
      if (input.questions.length)
        await tx.insert(questions).values(
          input.questions.map((question, index) => ({
            id: question.id ?? randomUUID(),
            quizId: value.id,
            questionText: question.questionText.trim(),
            optionA: question.optionA.trim(),
            optionB: question.optionB.trim(),
            optionC: question.optionC.trim(),
            optionD: question.optionD.trim(),
            correctAnswer: question.correctAnswer,
            explanation: question.explanation,
            questionOrder: index + 1,
          })),
        );
      await tx.delete(quizWords).where(eq(quizWords.quizId, value.id));
      if (input.wordIds.length)
        await tx.insert(quizWords).values(
          input.wordIds.map((wordId, index) => ({
            quizId: value.id,
            wordId,
            position: index + 1,
          })),
        );
      return { value } as const;
    });
  }
}
