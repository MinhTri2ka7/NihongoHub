import { index, integer, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { grammarQuestions } from './grammar-questions.schema.js';

export const grammarReorderItems = pgTable(
  'grammar_reorder_items',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    questionId: uuid('question_id')
      .notNull()
      .references(() => grammarQuestions.id, { onDelete: 'cascade' }),
    itemText: text('item_text').notNull(),
    correctPosition: integer('correct_position').notNull(),
  },
  (table) => [
    index('grammar_reorder_question_position_idx').on(
      table.questionId,
      table.correctPosition,
    ),
  ],
);
