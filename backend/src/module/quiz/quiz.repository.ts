import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, eq, sql } from 'drizzle-orm';
import type { Database } from '../../infrastructure/database/database.types.js';
import { quizQuestions } from '../../infrastructure/database/schema/quiz-questions.schema.js';
import { quizzes } from '../../infrastructure/database/schema/quizzes.schema.js';

@Injectable()
export class QuizRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  findPublishedCustomQuizzes() {
    return this.db
      .select({
        id: quizzes.id,
        title: quizzes.title,
        description: quizzes.description,
        category: quizzes.category,
        questionCount: sql<number>`count(${quizQuestions.id})::int`,
        createdAt: quizzes.createdAt,
      })
      .from(quizzes)
      .leftJoin(quizQuestions, eq(quizQuestions.quizId, quizzes.id))
      .where(
        and(eq(quizzes.quizType, 'custom'), eq(quizzes.status, 'published')),
      )
      .groupBy(quizzes.id)
      .orderBy(asc(quizzes.createdAt), asc(quizzes.id));
  }

  findPublishedCustomQuiz(id: string) {
    return this.db
      .select({ id: quizzes.id })
      .from(quizzes)
      .where(
        and(
          eq(quizzes.id, id),
          eq(quizzes.quizType, 'custom'),
          eq(quizzes.status, 'published'),
        ),
      )
      .limit(1);
  }

  findCustomQuizQuestions(quizId: string) {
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
      .where(eq(quizQuestions.quizId, quizId))
      .orderBy(asc(quizQuestions.questionOrder), asc(quizQuestions.id));
  }
}
