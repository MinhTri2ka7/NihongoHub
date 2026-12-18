import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, eq, gt, ilike, or, sql } from 'drizzle-orm';
import type { Database } from '../../infrastructure/database/database.types.js';
import { quizQuestions } from '../../infrastructure/database/schema/quiz-questions.schema.js';
import { quizzes } from '../../infrastructure/database/schema/quizzes.schema.js';

@Injectable()
export class QuizRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  findAccessibleCustomQuizzes(
    userId: string,
    cursor: { createdAt: string; id: string } | null,
    limit: number,
    search: string,
  ) {
    const searchPattern = search ? `%${search}%` : undefined;
    return this.db
      .select({
        id: quizzes.id,
        title: quizzes.title,
        description: quizzes.description,
        category: quizzes.category,
        questionCount: sql<number>`count(${quizQuestions.id})::int`,
        createdAt: sql<string>`to_char(${quizzes.createdAt} AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`,
      })
      .from(quizzes)
      .leftJoin(quizQuestions, eq(quizQuestions.quizId, quizzes.id))
      .where(
        and(
          eq(quizzes.quizType, 'custom'),
          or(
            eq(quizzes.ownerId, userId),
            and(
              eq(quizzes.visibility, 'public'),
              eq(quizzes.status, 'published'),
            ),
          ),
          cursor
            ? or(
                sql`${quizzes.createdAt} > ${cursor.createdAt}::timestamptz`,
                and(
                  sql`${quizzes.createdAt} = ${cursor.createdAt}::timestamptz`,
                  gt(quizzes.id, cursor.id),
                ),
              )
            : undefined,
          searchPattern
            ? or(
                ilike(quizzes.title, searchPattern),
                ilike(quizzes.description, searchPattern),
                ilike(quizzes.category, searchPattern),
              )
            : undefined,
        ),
      )
      .groupBy(quizzes.id)
      .orderBy(asc(quizzes.createdAt), asc(quizzes.id))
      .limit(limit);
  }

  findAccessibleCustomQuiz(id: string, userId: string) {
    return this.db
      .select({ id: quizzes.id })
      .from(quizzes)
      .where(
        and(
          eq(quizzes.id, id),
          eq(quizzes.quizType, 'custom'),
          or(
            eq(quizzes.ownerId, userId),
            and(
              eq(quizzes.visibility, 'public'),
              eq(quizzes.status, 'published'),
            ),
          ),
        ),
      )
      .limit(1);
  }

  findCustomQuizQuestions(quizId: string, userId: string) {
    return this.db
      .select({
        id: quizQuestions.id,
        prompt: quizQuestions.questionText,
        optionA: quizQuestions.optionA,
        optionB: quizQuestions.optionB,
        optionC: quizQuestions.optionC,
        optionD: quizQuestions.optionD,
        correctAnswer: quizQuestions.correctAnswer,
        explanation: quizQuestions.explanation,
      })
      .from(quizQuestions)
      .innerJoin(quizzes, eq(quizzes.id, quizQuestions.quizId))
      .where(
        and(
          eq(quizzes.id, quizId),
          eq(quizzes.quizType, 'custom'),
          or(
            eq(quizzes.ownerId, userId),
            and(
              eq(quizzes.visibility, 'public'),
              eq(quizzes.status, 'published'),
            ),
          ),
        ),
      )
      .orderBy(asc(quizQuestions.questionOrder), asc(quizQuestions.id));
  }
}
