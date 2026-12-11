import { index, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { grammarQuestions } from './grammar-questions.schema.js';

export const grammarRewriteAnswers = pgTable(
  'grammar_rewrite_answers',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    questionId: uuid('question_id')
      .notNull()
      .references(() => grammarQuestions.id, { onDelete: 'cascade' }),
    expectedText: text('expected_text').notNull(),
    matchMode: text('match_mode').notNull().default('normalized'),
  },
  (table) => [
    index('grammar_rewrite_answers_question_idx').on(table.questionId),
  ],
);
