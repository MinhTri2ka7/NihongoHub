import {
  index,
  integer,
  pgTable,
  text,
  boolean,
  uuid,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import { grammarQuestions } from './grammar-questions.schema.js';

export const grammarChoiceOptions = pgTable(
  'grammar_choice_options',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    questionId: uuid('question_id')
      .notNull()
      .references(() => grammarQuestions.id, { onDelete: 'cascade' }),
    optionText: text('option_text').notNull(),
    isCorrect: boolean('is_correct').notNull().default(false),
    optionOrder: integer('option_order').notNull(),
  },
  (table) => [
    index('grammar_choice_options_question_order_idx').on(
      table.questionId,
      table.optionOrder,
    ),
    uniqueIndex('grammar_choice_options_question_order_unique').on(
      table.questionId,
      table.optionOrder,
    ),
  ],
);
