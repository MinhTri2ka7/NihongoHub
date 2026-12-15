import { BadRequestException } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ProgressService } from '../../../../src/module/progress/progress.service.js';

describe('ProgressService', () => {
  const repository = {
    recordSession: vi.fn(),
    getWeekDays: vi.fn(),
    listActiveDays: vi.fn(),
    listRecentActivities: vi.fn(),
  };
  let service: ProgressService;

  beforeEach(() => {
    vi.resetAllMocks();
    service = new ProgressService(repository as never);
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-12T12:00:00.000Z'));
  });

  afterEach(() => vi.useRealTimers());

  it('rejects impossible answer counts without writing a session', async () => {
    await expect(
      service.recordSession('jwt-user', {
        clientSessionId: '00000000-0000-4000-8000-000000000001',
        activityType: 'custom_quiz',
        durationSeconds: 30,
        answeredCount: 2,
        correctCount: 3,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(repository.recordSession).not.toHaveBeenCalled();
  });

  it('scopes recording to the authenticated user and returns idempotency result', async () => {
    const input = {
      clientSessionId: '00000000-0000-4000-8000-000000000001',
      activityType: 'custom_quiz' as const,
      durationSeconds: 45,
      answeredCount: 3,
      correctCount: 2,
    };
    const recorded = {
      clientSessionId: input.clientSessionId,
      completedAt: new Date('2026-12-12T12:00:00Z'),
      recorded: false,
    };
    repository.recordSession.mockResolvedValue(recorded);

    await expect(service.recordSession('jwt-user', input)).resolves.toEqual(
      recorded,
    );
    expect(repository.recordSession).toHaveBeenCalledWith('jwt-user', input);
  });

  it('rejects invalid time zones without querying activity data', async () => {
    await expect(
      service.getOverview('jwt-user', 'not/a-time-zone'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(repository.getWeekDays).not.toHaveBeenCalled();
  });

  it('aggregates a complete local week and counts a consecutive learning streak', async () => {
    repository.getWeekDays.mockResolvedValue([
      {
        date: '2026-12-11',
        durationSeconds: 120,
        sessionCount: 1,
        answeredCount: 4,
        correctCount: 3,
      },
      {
        date: '2026-12-12',
        durationSeconds: 180,
        sessionCount: 2,
        answeredCount: 8,
        correctCount: 6,
      },
    ]);
    repository.listActiveDays.mockResolvedValue([
      { date: '2026-12-12' },
      { date: '2026-12-11' },
      { date: '2026-12-10' },
    ]);
    repository.listRecentActivities.mockResolvedValue([
      { id: 'activity-id', activityType: 'custom_quiz' },
    ]);

    const result = await service.getOverview('jwt-user', 'Asia/Ho_Chi_Minh');
    expect(result).toMatchObject({
      today: { date: '2026-12-12', durationSeconds: 180, sessionCount: 2 },
      weekDurationSeconds: 300,
      weekSessionCount: 3,
      weekAnsweredCount: 12,
      weekCorrectCount: 9,
      activeDaysThisWeek: 2,
      currentStreakDays: 3,
      recentActivities: [{ id: 'activity-id', activityType: 'custom_quiz' }],
    });
    expect(result.days).toHaveLength(7);
    expect(result.days[0]).toEqual({
      date: '2026-12-07',
      durationSeconds: 0,
      sessionCount: 0,
    });
    expect(repository.getWeekDays).toHaveBeenCalledWith(
      'jwt-user',
      'Asia/Ho_Chi_Minh',
      '2026-12-07',
    );
  });
});
