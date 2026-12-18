import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsInt, IsUUID, Max, Min } from 'class-validator';

export const PROGRESS_ACTIVITY_TYPES = [
  'vocabulary_games',
  'vocabulary_quiz',
  'custom_quiz',
  'grammar_stage',
] as const;

export type ProgressActivityType = (typeof PROGRESS_ACTIVITY_TYPES)[number];

export class RecordProgressSessionDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  clientSessionId!: string;

  @ApiProperty({ enum: PROGRESS_ACTIVITY_TYPES })
  @IsIn(PROGRESS_ACTIVITY_TYPES)
  activityType!: ProgressActivityType;

  @ApiProperty({ minimum: 0, maximum: 86400 })
  @IsInt()
  @Min(0)
  @Max(86400)
  durationSeconds!: number;

  @ApiProperty({ minimum: 0, maximum: 100000 })
  @IsInt()
  @Min(0)
  @Max(100000)
  answeredCount!: number;

  @ApiProperty({ minimum: 0, maximum: 100000 })
  @IsInt()
  @Min(0)
  @Max(100000)
  correctCount!: number;
}

export class ProgressSessionResultDto {
  @ApiProperty({ format: 'uuid' })
  clientSessionId!: string;

  @ApiProperty({
    description: 'False when this idempotency key was recorded before.',
  })
  recorded!: boolean;

  @ApiProperty({ format: 'date-time' })
  completedAt!: Date;
}
