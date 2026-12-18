import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, count, desc, eq, gte, lt, sql } from 'drizzle-orm';
import type { Database } from '../../infrastructure/database/database.types.js';
import { learningActivitySessions } from '../../infrastructure/database/schema/learning-activity-sessions.schema.js';
import type { RecordProgressSessionDto } from './dto/record-progress-session.dto.js';

@Injectable()
export class ProgressRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async recordSession(userId: string, input: RecordProgressSessionDto) {
    const [inserted] = await this.db
      .insert(learningActivitySessions)
      .values({ userId, ...input })
      .onConflictDoNothing()
      .returning({
        clientSessionId: learningActivitySessions.clientSessionId,
        completedAt: learningActivitySessions.completedAt,
      });

    if (inserted) return { ...inserted, recorded: true };

    const [existing] = await this.db
      .select({
        clientSessionId: learningActivitySessions.clientSessionId,
        completedAt: learningActivitySessions.completedAt,
      })
      .from(learningActivitySessions)
      .where(
        and(
          eq(learningActivitySessions.userId, userId),
          eq(learningActivitySessions.clientSessionId, input.clientSessionId),
        ),
      )
      .limit(1);

    return existing ? { ...existing, recorded: false } : null;
  }

  async getWeekDays(userId: string, timeZone: string, weekStart: string) {
    const localCompletedAt = sql`(${learningActivitySessions.completedAt} AT TIME ZONE ${timeZone})`;
    const weekStartLocal = sql`(${weekStart}::date::timestamp)`;
    const nextWeekLocal = sql`((${weekStart}::date + 7)::timestamp)`;
    return this.db
      .select({
        date: sql<string>`to_char(date_trunc('day', ${localCompletedAt}), 'YYYY-MM-DD')`,
        durationSeconds: sql<number>`coalesce(sum(${learningActivitySessions.durationSeconds}), 0)::int`,
        sessionCount: count(),
        answeredCount: sql<number>`coalesce(sum(${learningActivitySessions.answeredCount}), 0)::int`,
        correctCount: sql<number>`coalesce(sum(${learningActivitySessions.correctCount}), 0)::int`,
      })
      .from(learningActivitySessions)
      .where(
        and(
          eq(learningActivitySessions.userId, userId),
          gte(localCompletedAt, weekStartLocal),
          lt(localCompletedAt, nextWeekLocal),
        ),
      )
      .groupBy(sql`date_trunc('day', ${localCompletedAt})`)
      .orderBy(sql`date_trunc('day', ${localCompletedAt})`);
  }

  async listActiveDays(userId: string, timeZone: string, beforeDate: string) {
    const localCompletedAt = sql`(${learningActivitySessions.completedAt} AT TIME ZONE ${timeZone})`;
    const nextDay = sql`((${beforeDate}::date + 1)::timestamp)`;
    return this.db
      .select({
        date: sql<string>`to_char(date_trunc('day', ${localCompletedAt}), 'YYYY-MM-DD')`,
      })
      .from(learningActivitySessions)
      .where(
        and(
          eq(learningActivitySessions.userId, userId),
          lt(localCompletedAt, nextDay),
        ),
      )
      .groupBy(sql`date_trunc('day', ${localCompletedAt})`)
      .orderBy(desc(sql`date_trunc('day', ${localCompletedAt})`));
  }

  listRecentActivities(userId: string) {
    return this.db
      .select({
        id: learningActivitySessions.id,
        activityType: learningActivitySessions.activityType,
        durationSeconds: learningActivitySessions.durationSeconds,
        answeredCount: learningActivitySessions.answeredCount,
        correctCount: learningActivitySessions.correctCount,
        completedAt: learningActivitySessions.completedAt,
      })
      .from(learningActivitySessions)
      .where(eq(learningActivitySessions.userId, userId))
      .orderBy(
        desc(learningActivitySessions.completedAt),
        desc(learningActivitySessions.id),
      )
      .limit(5);
  }
}
