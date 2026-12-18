import { ApiProperty } from '@nestjs/swagger';
import type { ProgressActivityType } from './record-progress-session.dto.js';

export class ProgressDayDto {
  @ApiProperty({ example: '2026-12-07' })
  date!: string;

  @ApiProperty({ minimum: 0 })
  durationSeconds!: number;

  @ApiProperty({ minimum: 0 })
  sessionCount!: number;
}

export class ProgressRecentSessionDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({
    enum: [
      'vocabulary_games',
      'vocabulary_quiz',
      'custom_quiz',
      'grammar_stage',
    ],
  })
  activityType!: ProgressActivityType;

  @ApiProperty({ minimum: 0 })
  durationSeconds!: number;

  @ApiProperty({ minimum: 0 })
  answeredCount!: number;

  @ApiProperty({ minimum: 0 })
  correctCount!: number;

  @ApiProperty({ format: 'date-time' })
  completedAt!: Date;
}

export class ProgressOverviewDto {
  @ApiProperty({ type: ProgressDayDto })
  today!: ProgressDayDto;

  @ApiProperty({ type: ProgressDayDto, isArray: true })
  days!: ProgressDayDto[];

  @ApiProperty({ minimum: 0 })
  weekDurationSeconds!: number;

  @ApiProperty({ minimum: 0 })
  weekSessionCount!: number;

  @ApiProperty({ minimum: 0 })
  weekAnsweredCount!: number;

  @ApiProperty({ minimum: 0 })
  weekCorrectCount!: number;

  @ApiProperty({ minimum: 0, maximum: 7 })
  activeDaysThisWeek!: number;

  @ApiProperty({ minimum: 0 })
  currentStreakDays!: number;

  @ApiProperty({ type: ProgressRecentSessionDto, isArray: true })
  recentActivities!: ProgressRecentSessionDto[];
}
