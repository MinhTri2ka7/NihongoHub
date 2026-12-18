import { BadRequestException, Injectable } from '@nestjs/common';
import { ErrorCode } from '../../common/errors/error-code.js';
import type { ProgressOverviewDto } from './dto/progress-overview.dto.js';
import type {
  ProgressActivityType,
  RecordProgressSessionDto,
} from './dto/record-progress-session.dto.js';
import { ProgressRepository } from './progress.repository.js';

function dateInTimeZone(date: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const values = Object.fromEntries(
    parts.map(({ type, value }) => [type, value]),
  );
  return `${values.year}-${values.month}-${values.day}`;
}

function shiftDate(date: string, amount: number): string {
  const shifted = new Date(`${date}T00:00:00.000Z`);
  shifted.setUTCDate(shifted.getUTCDate() + amount);
  return shifted.toISOString().slice(0, 10);
}

function getWeekStart(date: string): string {
  const weekday = new Date(`${date}T00:00:00.000Z`).getUTCDay();
  return shiftDate(date, -((weekday + 6) % 7));
}

function getCurrentStreak(activeDates: string[], today: string): number {
  const dateSet = new Set(activeDates);
  const anchor = dateSet.has(today)
    ? today
    : dateSet.has(shiftDate(today, -1))
      ? shiftDate(today, -1)
      : null;
  if (!anchor) return 0;

  let streak = 0;
  for (let day = anchor; dateSet.has(day); day = shiftDate(day, -1))
    streak += 1;
  return streak;
}

@Injectable()
export class ProgressService {
  constructor(private readonly repository: ProgressRepository) {}

  async recordSession(userId: string, input: RecordProgressSessionDto) {
    if (input.correctCount > input.answeredCount) {
      throw new BadRequestException(
        'Correct count cannot exceed answered count',
        {
          errorCode: ErrorCode.BAD_REQUEST,
        },
      );
    }
    const result = await this.repository.recordSession(userId, input);
    if (!result) {
      throw new BadRequestException('Unable to confirm recorded session', {
        errorCode: ErrorCode.BAD_REQUEST,
      });
    }
    return result;
  }

  async getOverview(
    userId: string,
    requestedTimeZone?: string,
  ): Promise<ProgressOverviewDto> {
    const timeZone = this.validateTimeZone(requestedTimeZone);
    const today = dateInTimeZone(new Date(), timeZone);
    const weekStart = getWeekStart(today);
    const [rows, activeDays, recentRows] = await Promise.all([
      this.repository.getWeekDays(userId, timeZone, weekStart),
      this.repository.listActiveDays(userId, timeZone, today),
      this.repository.listRecentActivities(userId),
    ]);
    const recentActivities = recentRows.map((row) => ({
      ...row,
      activityType: row.activityType as ProgressActivityType,
    }));
    const daysByDate = new Map(rows.map((row) => [row.date, row]));
    const days = Array.from({ length: 7 }, (_, index) => {
      const date = shiftDate(weekStart, index);
      const row = daysByDate.get(date);
      return {
        date,
        durationSeconds: row?.durationSeconds ?? 0,
        sessionCount: row?.sessionCount ?? 0,
      };
    });
    const todayStats = daysByDate.get(today);

    return {
      today: {
        date: today,
        durationSeconds: todayStats?.durationSeconds ?? 0,
        sessionCount: todayStats?.sessionCount ?? 0,
      },
      days,
      weekDurationSeconds: rows.reduce(
        (sum, row) => sum + row.durationSeconds,
        0,
      ),
      weekSessionCount: rows.reduce((sum, row) => sum + row.sessionCount, 0),
      weekAnsweredCount: rows.reduce((sum, row) => sum + row.answeredCount, 0),
      weekCorrectCount: rows.reduce((sum, row) => sum + row.correctCount, 0),
      activeDaysThisWeek: days.filter((day) => day.sessionCount > 0).length,
      currentStreakDays: getCurrentStreak(
        activeDays.map((row) => row.date),
        today,
      ),
      recentActivities,
    };
  }

  private validateTimeZone(value?: string): string {
    const timeZone = value?.trim() || 'Asia/Ho_Chi_Minh';
    if (timeZone.length > 64) {
      throw new BadRequestException('Invalid time zone', {
        errorCode: ErrorCode.BAD_REQUEST,
      });
    }
    try {
      new Intl.DateTimeFormat('en-US', { timeZone }).format();
    } catch {
      throw new BadRequestException('Invalid time zone', {
        errorCode: ErrorCode.BAD_REQUEST,
      });
    }
    return timeZone;
  }
}
