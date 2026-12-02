import { sql } from 'drizzle-orm';
import {
  check,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { quizzes } from './quizzes.schema.js';

export const quizQuestions = pgTable(
  'quiz_questions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    quizId: uuid('quiz_id')
      .notNull()
      .references(() => quizzes.id, { onDelete: 'cascade' }),
    questionText: text('question_text').notNull(),
    optionA: text('option_a').notNull(),
    optionB: text('option_b').notNull(),
    optionC: text('option_c').notNull(),
    optionD: text('option_d').notNull(),
    correctAnswer: text('correct_answer').notNull(),
    questionOrder: integer('question_order').notNull(),
    explanation: text('explanation'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex('quiz_questions_quiz_order_unique').on(
      table.quizId,
      table.questionOrder,
    ),
    check(
      'quiz_questions_correct_answer_check',
      sql`${table.correctAnswer} IN ('A', 'B', 'C', 'D')`,
    ),
    check(
      'quiz_questions_order_check',
      sql`${table.questionOrder} > 0`,
    ),
  ],
);
