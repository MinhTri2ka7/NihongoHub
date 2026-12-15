import {
  check,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { grammarStages } from './grammar-stages.schema.js';
import { grammarPoints } from './grammar-points.schema.js';
import { grammarPointSections } from './grammar-point-sections.schema.js';

export const grammarQuestions = pgTable(
  'grammar_questions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    stageId: uuid('stage_id')
      .notNull()
      .references(() => grammarStages.id, { onDelete: 'cascade' }),
    grammarPointId: uuid('grammar_point_id').references(
      () => grammarPoints.id,
      { onDelete: 'set null' },
    ),
    sectionId: uuid('section_id').references(() => grammarPointSections.id, {
      onDelete: 'set null',
    }),
    typeKey: text('type_key').notNull(),
    prompt: text('prompt').notNull(),
    context: text('context'),
    explanation: text('explanation'),
    questionOrder: integer('question_order').notNull(),
    status: text('status').notNull().default('published'),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index('grammar_questions_stage_order_idx').on(
      table.stageId,
      table.questionOrder,
      table.id,
    ),
    index('grammar_questions_section_order_idx').on(
      table.sectionId,
      table.questionOrder,
      table.id,
    ),
    check(
      'grammar_questions_type_check',
      sql`${table.typeKey} IN ('CHOOSE_PATTERN','REORDER_SENTENCE','DIALOGUE_GAP','REWRITE_SENTENCE')`,
    ),
    check(
      'grammar_questions_status_check',
      sql`${table.status} IN ('draft','published')`,
    ),
  ],
);
