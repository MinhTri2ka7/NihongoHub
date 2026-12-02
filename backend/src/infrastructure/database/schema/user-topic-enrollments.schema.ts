import {
  index,
  pgTable,
  primaryKey,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { users } from './users.schema.js';
import { vocabularyTopics } from './vocabulary-topics.schema.js';

export const userTopicEnrollments = pgTable(
  'user_topic_enrollments',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    topicId: uuid('topic_id')
      .notNull()
      .references(() => vocabularyTopics.id, { onDelete: 'cascade' }),
    enrolledAt: timestamp('enrolled_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.topicId] }),
    index('user_topic_enrollments_topic_user_idx').on(
      table.topicId,
      table.userId,
    ),
  ],
);
